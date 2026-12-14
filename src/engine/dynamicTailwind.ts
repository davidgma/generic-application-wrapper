/**
 * Official Documentation:
 * - Tailwind CSS v4 Programmatic Compiler: https://tailwindcss.com/docs/installation/using-vite
 * - CSS Cascade Layers (@layer, MDN): https://developer.mozilla.org/en-US/docs/Web/CSS/@layer
 * - MutationObserver API (MDN): https://developer.mozilla.org/en-US/docs/Web/API/MutationObserver
 * - Vite Raw Asset Imports (?raw): https://vite.dev/guide/assets.html#importing-asset-as-string
 */

/**
 * Offline, bundled runtime Tailwind CSS v4 compiler for dynamically compiled TSX plugins.
 *
 * Why this exists:
 * Gawkyy builds its static stylesheet at Vite build time, which only emits Tailwind classes
 * present in Gawkyy's own source files (plus the core safelist in src/index.css). When a user
 * pastes a dynamic React component containing additional Tailwind utilities (e.g. arbitrary
 * values like `w-[380px]`, `bg-[#1e293b]`, `grid-cols-[200px_1fr]`, extra colours like `teal`
 * or `amber`, custom opacity modifiers like `/15`, or variants like `group-hover:` / `odd:`),
 * this engine compiles ONLY those utility rules locally in the browser using the already-installed
 * browser-pure `tailwindcss` v4 compiler — with zero external CDN requests and without re-emitting
 * Preflight resets.
 */

const STYLE_ELEMENT_ID = 'gaw-dynamic-tailwind-css';

// Base Tailwind v4 entry stylesheet for dynamic plugins:
// - Declares standard cascade layers matching src/index.css
// - Loads theme tokens into @layer theme (only emitting variables actually referenced)
// - Loads utilities engine into @layer utilities (omits preflight.css to avoid double resets)
// - Binds dark: variant to Gawkyy's .dark class on <html>
const DYNAMIC_TAILWIND_ENTRY_CSS = [
  '@layer theme, base, components, utilities;',
  '@import "tailwindcss/theme.css" layer(theme);',
  '@import "tailwindcss/utilities.css" layer(utilities);',
  '@custom-variant dark (&:where(.dark, .dark *));',
].join('\n');

interface TailwindCompilerHandle {
  build(candidates: string[]): string;
}

// Singleton lazy-loaded compiler instance and bounded cumulative caches
let compilerPromise: Promise<TailwindCompilerHandle> | null = null;
const compiledCandidates = new Set<string>();
const scannedSourceHashes = new Set<string>();
const MAX_SCANNED_SOURCES = 200;
let pendingRebuildTimer: number | null = null;
let lastWrittenCss = '';

/**
 * Computes a fast, compact fingerprint (length + dual FNV-1a 32-bit hashes) so
 * dynamicTailwind does not retain full historical TSX source strings in memory.
 */
function fingerprintSource(source: string): string {
  let h1 = 0x811c9dc5;
  let h2 = 0x01000193;
  for (let i = 0; i < source.length; i++) {
    const c = source.charCodeAt(i);
    h1 ^= c;
    h1 = Math.imul(h1, 0x01000193);
    h2 ^= c ^ (i & 0xff);
    h2 = Math.imul(h2, 0x85ebca6b);
  }
  return `${source.length}:${(h1 >>> 0).toString(36)}:${(h2 >>> 0).toString(36)}`;
}

/**
 * Lazily loads Tailwind CSS v4's browser-pure compiler and raw theme/utilities stylesheets.
 * Vite splits this into its own cacheable offline chunk (`vendor-tailwindcss`).
 */
function getTailwindCompiler(): Promise<TailwindCompilerHandle> {
  if (!compilerPromise) {
    compilerPromise = (async () => {
      const [{ compile }, themeMod, utilitiesMod] = await Promise.all([
        import('tailwindcss'),
        import('tailwindcss/theme.css?raw'),
        import('tailwindcss/utilities.css?raw'),
      ]);

      const themeCss = themeMod.default;
      const utilitiesCss = utilitiesMod.default;

      return compile(DYNAMIC_TAILWIND_ENTRY_CSS, {
        loadStylesheet: async (id: string) => {
          if (id === 'tailwindcss/theme.css') {
            return { path: id, base: '/', content: themeCss };
          }
          if (id === 'tailwindcss/utilities.css') {
            return { path: id, base: '/', content: utilitiesCss };
          }
          throw new Error(`Dynamic Tailwind compiler received unsupported stylesheet: ${id}`);
        },
      });
    })().catch((err) => {
      // Allow retry if a transient dynamic import failure occurred
      compilerPromise = null;
      throw err;
    });
  }
  return compilerPromise;
}

/**
 * Lightweight heuristic filter to skip obvious non-class tokens (URLs, punctuation, huge strings)
 * before handing candidate tokens to Tailwind v4's compiler.
 */
function isPlausibleTailwindToken(token: string): boolean {
  if (!token || token.length > 120) return false;
  // Skip URLs, paths, or pure numbers
  if (token.includes('://') || token.startsWith('//') || /^\d+$/.test(token)) return false;
  // Tailwind utilities start with a letter, '-', '!', '[', '@', or '*'
  const first = token.charCodeAt(0);
  const validStart =
    (first >= 97 && first <= 122) || // a-z
    (first >= 65 && first <= 90) || // A-Z
    first === 45 || // -
    first === 33 || // !
    first === 91 || // [
    first === 64 || // @
    first === 42; // *
  if (!validStart) return false;
  // Must not contain whitespace or quotes
  if (/[\s"'`<>]/.test(token)) return false;
  return true;
}

/**
 * Extracts plausible Tailwind class tokens from a raw TSX component source string.
 * Captures classes inside quoted strings, template literals, and JSX className attributes
 * so utilities are compiled proactively alongside component execution.
 */
export function extractTailwindCandidatesFromSource(sourceCode: string): string[] {
  if (!sourceCode) return [];
  const found = new Set<string>();

  // Split by whitespace and common JSX/JS delimiters while keeping Tailwind syntax chars
  // (colons, slashes, brackets, dots, %, #, _, -, !, @, *, commas inside arbitrary values)
  const rawTokens = sourceCode.split(/[\s"'`{}();<>]+/);
  for (let i = 0; i < rawTokens.length; i++) {
    let token = rawTokens[i];
    if (!token) continue;
    // Strip trailing commas/periods/colons left over from JS syntax
    token = token.replace(/^[,.:;]+|[,.:;]+$/g, '');
    if (isPlausibleTailwindToken(token)) {
      found.add(token);
    }
  }

  return Array.from(found);
}

/**
 * Collects all class tokens currently attached to DOM elements inside a mounted plugin container.
 * Catches dynamically computed class strings such as `` `bg-${tone}-600` `` that do not appear
 * verbatim in static TSX source code.
 */
function collectClassTokensFromElementTree(root: Element): string[] {
  const tokens: string[] = [];

  const readNodeClasses = (el: Element) => {
    const cls = el.getAttribute('class');
    if (!cls) return;
    const parts = cls.split(/\s+/);
    for (let i = 0; i < parts.length; i++) {
      const token = parts[i];
      if (isPlausibleTailwindToken(token)) {
        tokens.push(token);
      }
    }
  };

  readNodeClasses(root);
  const descendants = root.querySelectorAll('[class]');
  for (let i = 0; i < descendants.length; i++) {
    readNodeClasses(descendants[i]);
  }

  return tokens;
}

/**
 * Rebuilds the cumulative dynamic Tailwind <style> element in document.head whenever new
 * candidates have been discovered.
 */
async function flushDynamicTailwindCss(): Promise<void> {
  if (typeof document === 'undefined' || compiledCandidates.size === 0) return;

  try {
    const compiler = await getTailwindCompiler();
    const css = compiler.build(Array.from(compiledCandidates));
    if (!css || css === lastWrittenCss) return;

    let styleEl = document.getElementById(STYLE_ELEMENT_ID) as HTMLStyleElement | null;
    if (!styleEl) {
      styleEl = document.createElement('style');
      styleEl.id = STYLE_ELEMENT_ID;
      styleEl.setAttribute('data-engine', 'tailwindcss-v4');
      document.head.appendChild(styleEl);
    }
    styleEl.textContent = css;
    lastWrittenCss = css;
  } catch (err) {
    console.warn('[DynamicTailwind] Unable to compile dynamic component utilities:', err);
  }
}

/**
 * Registers newly discovered candidate tokens and schedules a micro-batched CSS rebuild.
 */
function registerCandidates(candidates: string[]): void {
  let added = false;
  for (let i = 0; i < candidates.length; i++) {
    const token = candidates[i];
    if (!compiledCandidates.has(token)) {
      compiledCandidates.add(token);
      added = true;
    }
  }
  if (!added || typeof window === 'undefined') return;

  if (pendingRebuildTimer !== null) {
    window.clearTimeout(pendingRebuildTimer);
  }
  pendingRebuildTimer = window.setTimeout(() => {
    pendingRebuildTimer = null;
    void flushDynamicTailwindCss();
  }, 16);
}

/**
 * Scans a dynamic component's TSX source code and ensures any Tailwind v4 utilities it uses
 * are compiled into Gawkyy's offline runtime stylesheet.
 */
export function ensureDynamicTailwindForSource(tsxSource: string): void {
  if (!tsxSource || typeof document === 'undefined') return;
  const sig = fingerprintSource(tsxSource);
  if (scannedSourceHashes.has(sig)) return;
  if (scannedSourceHashes.size >= MAX_SCANNED_SOURCES) {
    // Evict oldest entry (Set preserves insertion order) to keep memory bounded
    const oldest = scannedSourceHashes.values().next().value;
    if (oldest !== undefined) scannedSourceHashes.delete(oldest);
  }
  scannedSourceHashes.add(sig);

  const candidates = extractTailwindCandidatesFromSource(tsxSource);
  if (candidates.length > 0) {
    registerCandidates(candidates);
  }
}

/**
 * Observes a rendered `.plugin-container` DOM subtree for dynamically added or toggled class
 * attributes (e.g. template-interpolated colours or conditional hover states) and compiles
 * any newly encountered Tailwind v4 utilities offline.
 *
 * Returns a cleanup callback suitable for React's `useEffect`.
 */
export function observeDynamicTailwindContainer(container: HTMLElement | null): () => void {
  if (!container || typeof MutationObserver === 'undefined') {
    return () => {};
  }

  // Initial scan of already-rendered elements inside this plugin container
  registerCandidates(collectClassTokensFromElementTree(container));

  const observer = new MutationObserver((mutations) => {
    const discovered: string[] = [];

    for (let i = 0; i < mutations.length; i++) {
      const mutation = mutations[i];
      if (mutation.type === 'attributes' && mutation.target instanceof Element) {
        const cls = mutation.target.getAttribute('class');
        if (cls) {
          const parts = cls.split(/\s+/);
          for (let j = 0; j < parts.length; j++) {
            if (isPlausibleTailwindToken(parts[j])) {
              discovered.push(parts[j]);
            }
          }
        }
      } else if (mutation.type === 'childList') {
        for (let j = 0; j < mutation.addedNodes.length; j++) {
          const node = mutation.addedNodes[j];
          if (node instanceof Element) {
            const tokens = collectClassTokensFromElementTree(node);
            for (let k = 0; k < tokens.length; k++) {
              discovered.push(tokens[k]);
            }
          }
        }
      }
    }

    if (discovered.length > 0) {
      registerCandidates(discovered);
    }
  });

  observer.observe(container, {
    subtree: true,
    childList: true,
    attributes: true,
    attributeFilter: ['class'],
  });

  return () => {
    observer.disconnect();
  };
}
