/**
 * Official Documentation:
 * - TypeScript Handbook (Interfaces & Utility Types): https://www.typescriptlang.org/docs/handbook/utility-types.html
 * - Web Storage API (MDN): https://developer.mozilla.org/en-US/docs/Web/API/Web_Storage_API
 * - Blob & Object URLs for JSON Download (MDN): https://developer.mozilla.org/en-US/docs/Web/API/Blob
 */

import { safeStorage } from './storage';
import {
  CUSTOM_SHORTCUTS_STORAGE_KEY,
  CustomShortcutOverrides,
  SYSTEM_SHORTCUTS,
  ShortcutActionId,
  loadCustomShortcuts,
  normalizeBinding,
  resetCustomShortcuts,
  saveCustomShortcuts,
} from '../components/IDE/ideShortcuts';

/**
 * Schema identifier and version embedded in exported Builder Preferences JSON files.
 * Keeping the serializer and parser pure string functions allows the exact same format
 * to be used for local browser download/upload now and Clockie H2 cloud drives later.
 */
export const BUILDER_PREFS_FORMAT = 'gawkyy-builder-preferences' as const;
export const BUILDER_PREFS_SCHEMA_VERSION = 1;
export const TOOLBARS_STORAGE_KEY = 'gaw_ide_toolbars_v1';

export type BuilderPrefSectionKey =
  | 'appearance'
  | 'editor'
  | 'layout'
  | 'shortcuts'
  | 'diagnostics'
  | 'toolbars';

export const ALL_BUILDER_PREF_SECTIONS: BuilderPrefSectionKey[] = [
  'appearance',
  'editor',
  'layout',
  'shortcuts',
  'diagnostics',
  'toolbars',
];

export interface BuilderAppearancePrefs {
  theme: 'vs-dark' | 'vs-light';
}

export interface BuilderEditorPrefs {
  fontSize: 12 | 13 | 14 | 16;
  tabSize: 2 | 4;
  formatOnSave: boolean;
  showMinimap: boolean;
  defaultCodeView: boolean;
}

export interface BuilderLayoutPrefs {
  ideSidebarWidth: number;
}

export interface BuilderDiagnosticsPrefs {
  startupDebuggingEnabled: boolean;
}

/**
 * Forward-compatible toolbar item & row structures used by Stages 2 & 3 (Toolbar Strip & Toolbar Manager).
 * Declaring them here ensures Stage 1 exports/imports already preserve custom toolbars seamlessly.
 */
export interface BuilderToolbarItemPref {
  id: string;
  type: 'action' | 'separator';
  actionId?: string;
  icon?: string;
  color?: string;
  tooltip?: string;
}

export interface BuilderToolbarDefPref {
  id: string;
  name: string;
  visible: boolean;
  row: number;
  items: BuilderToolbarItemPref[];
}

export interface BuilderToolbarsPrefs {
  version: number;
  showGearButton?: boolean;
  toolbars: BuilderToolbarDefPref[];
}

export interface BuilderPreferencesSections {
  appearance: BuilderAppearancePrefs;
  editor: BuilderEditorPrefs;
  layout: BuilderLayoutPrefs;
  shortcuts: CustomShortcutOverrides;
  diagnostics: BuilderDiagnosticsPrefs;
  toolbars?: BuilderToolbarsPrefs | null;
}

export interface BuilderPreferencesFile {
  format: typeof BUILDER_PREFS_FORMAT;
  schemaVersion: number;
  exportedAt: string;
  appVersion: string;
  sections: Partial<BuilderPreferencesSections>;
}

export interface BuilderPreferencesParseSuccess {
  ok: true;
  data: BuilderPreferencesFile;
  availableSections: BuilderPrefSectionKey[];
  sectionSummaries: Partial<Record<BuilderPrefSectionKey, string>>;
}

export interface BuilderPreferencesParseFailure {
  ok: false;
  error: string;
}

export type BuilderPreferencesParseResult =
  | BuilderPreferencesParseSuccess
  | BuilderPreferencesParseFailure;

export const DEFAULT_BUILDER_PREFERENCES: BuilderPreferencesSections = {
  appearance: {
    theme: 'vs-dark',
  },
  editor: {
    fontSize: 13,
    tabSize: 2,
    formatOnSave: true,
    showMinimap: false,
    defaultCodeView: true,
  },
  layout: {
    ideSidebarWidth: 260,
  },
  shortcuts: {},
  diagnostics: {
    startupDebuggingEnabled: true,
  },
  toolbars: null,
};

const VALID_FONT_SIZES = new Set([12, 13, 14, 16]);
const VALID_SHORTCUT_IDS = new Set<string>(SYSTEM_SHORTCUTS.map((s) => s.id));

const clampSidebarWidth = (val: unknown): number => {
  const num = Number(val);
  if (!Number.isFinite(num)) return DEFAULT_BUILDER_PREFERENCES.layout.ideSidebarWidth;
  return Math.max(180, Math.min(650, Math.round(num)));
};

/**
 * Reads all personal Gawkyy Builder Preferences currently saved in browser localStorage.
 * App-specific values (like app_name, app_description, initial_plugin) are intentionally
 * excluded because those live inside each app's SQLite database (t_gaw_settings).
 */
export function getBuilderPreferencesSnapshot(
  appVersion = '1.58',
  fallbackToolbars?: BuilderToolbarsPrefs | null
): BuilderPreferencesFile {
  const rawTheme = safeStorage.getItem('gaw_theme');
  const theme: 'vs-dark' | 'vs-light' = rawTheme === 'vs-light' ? 'vs-light' : 'vs-dark';

  const rawFont = Number(safeStorage.getItem('gaw_editor_font_size'));
  const fontSize = (VALID_FONT_SIZES.has(rawFont) ? rawFont : 13) as 12 | 13 | 14 | 16;

  const rawTab = Number(safeStorage.getItem('gaw_editor_tab_size'));
  const tabSize: 2 | 4 = rawTab === 4 ? 4 : 2;

  const formatOnSave = safeStorage.getItem('gaw_format_on_save') !== 'false';
  const showMinimap = safeStorage.getItem('gaw_editor_minimap') === 'true';
  const defaultCodeView = safeStorage.getItem('gaw_default_code_view') !== 'false';

  const ideSidebarWidth = clampSidebarWidth(safeStorage.getItem('gaw_ide_sidebar_width'));

  const rawDebug = safeStorage.getItem('gaw_debugging_enabled');
  const startupDebuggingEnabled = rawDebug === null ? true : rawDebug === 'true';

  const shortcuts = loadCustomShortcuts();

  let toolbars: BuilderToolbarsPrefs | null = null;
  try {
    const rawToolbars = safeStorage.getItem(TOOLBARS_STORAGE_KEY);
    if (rawToolbars) {
      const parsed = JSON.parse(rawToolbars);
      if (parsed && typeof parsed === 'object' && Array.isArray(parsed.toolbars)) {
        toolbars = parsed as BuilderToolbarsPrefs;
      }
    }
  } catch {
    toolbars = null;
  }

  // Fall back to the active default toolbars layout when provided so every JSON export
  // includes a complete toolbar layout for predictable cross-machine syncing.
  if (!toolbars && fallbackToolbars && Array.isArray(fallbackToolbars.toolbars)) {
    toolbars = fallbackToolbars;
  }

  return {
    format: BUILDER_PREFS_FORMAT,
    schemaVersion: BUILDER_PREFS_SCHEMA_VERSION,
    exportedAt: new Date().toISOString(),
    appVersion,
    sections: {
      appearance: { theme },
      editor: { fontSize, tabSize, formatOnSave, showMinimap, defaultCodeView },
      layout: { ideSidebarWidth },
      shortcuts,
      diagnostics: { startupDebuggingEnabled },
      ...(toolbars ? { toolbars } : {}),
    },
  };
}

/**
 * Serializes current Builder Preferences into a readable, indented JSON string.
 */
export function serializeBuilderPreferencesJson(
  appVersion = '1.58',
  fallbackToolbars?: BuilderToolbarsPrefs | null
): string {
  return JSON.stringify(getBuilderPreferencesSnapshot(appVersion, fallbackToolbars), null, 2);
}

/**
 * Validates and sanitizes an imported Builder Preferences JSON string.
 * Returns the sanitized sections plus human-readable summaries so the user
 * can choose which sections to apply before overwriting any local settings.
 */
export function parseBuilderPreferencesJson(rawText: string): BuilderPreferencesParseResult {
  if (!rawText || !rawText.trim()) {
    return { ok: false, error: 'The selected file is empty.' };
  }

  let parsed: any;
  try {
    parsed = JSON.parse(rawText);
  } catch (err: any) {
    return { ok: false, error: `Invalid JSON syntax: ${err?.message || 'Unable to parse file.'}` };
  }

  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return { ok: false, error: 'Preferences file must contain a JSON object.' };
  }

  // Accept either the versioned envelope ({ format, sections }) or a bare sections object
  const rawSections: Record<string, any> =
    parsed.sections && typeof parsed.sections === 'object' && !Array.isArray(parsed.sections)
      ? parsed.sections
      : parsed;

  if (parsed.format && parsed.format !== BUILDER_PREFS_FORMAT) {
    return {
      ok: false,
      error: `Unrecognized preferences format "${String(parsed.format)}". Expected "${BUILDER_PREFS_FORMAT}".`,
    };
  }

  const sanitized: Partial<BuilderPreferencesSections> = {};
  const availableSections: BuilderPrefSectionKey[] = [];
  const sectionSummaries: Partial<Record<BuilderPrefSectionKey, string>> = {};

  // 1. Appearance
  if (rawSections.appearance && typeof rawSections.appearance === 'object') {
    const rawTheme = rawSections.appearance.theme;
    if (rawTheme === 'vs-dark' || rawTheme === 'vs-light') {
      sanitized.appearance = { theme: rawTheme };
      availableSections.push('appearance');
      sectionSummaries.appearance = rawTheme === 'vs-dark' ? 'Dark Mode (vs-dark)' : 'Light Mode (vs-light)';
    }
  }

  // 2. Monaco Editor
  if (rawSections.editor && typeof rawSections.editor === 'object') {
    const ed = rawSections.editor;
    const rawFont = Number(ed.fontSize);
    const fontSize = (VALID_FONT_SIZES.has(rawFont) ? rawFont : 13) as 12 | 13 | 14 | 16;
    const tabSize: 2 | 4 = Number(ed.tabSize) === 4 ? 4 : 2;
    const formatOnSave = ed.formatOnSave !== false;
    const showMinimap = Boolean(ed.showMinimap);
    const defaultCodeView = ed.defaultCodeView !== false;

    sanitized.editor = { fontSize, tabSize, formatOnSave, showMinimap, defaultCodeView };
    availableSections.push('editor');
    sectionSummaries.editor = `${fontSize}px font, ${tabSize}-space indent, format-on-save ${
      formatOnSave ? 'on' : 'off'
    }, minimap ${showMinimap ? 'on' : 'off'}, default explorer view ${
      defaultCodeView ? 'code' : 'alternate'
    }`;
  }

  // 3. IDE Layout
  if (rawSections.layout && typeof rawSections.layout === 'object') {
    const ideSidebarWidth = clampSidebarWidth(rawSections.layout.ideSidebarWidth);
    sanitized.layout = { ideSidebarWidth };
    availableSections.push('layout');
    sectionSummaries.layout = `IDE sidebar width ${ideSidebarWidth}px`;
  }

  // 4. Custom Keyboard Shortcuts
  if (rawSections.shortcuts && typeof rawSections.shortcuts === 'object' && !Array.isArray(rawSections.shortcuts)) {
    const cleanShortcuts: CustomShortcutOverrides = {};
    for (const [actionId, bindings] of Object.entries(rawSections.shortcuts)) {
      if (!VALID_SHORTCUT_IDS.has(actionId) || !Array.isArray(bindings)) continue;
      const cleanedBindings = bindings
        .map((b) => (typeof b === 'string' ? normalizeBinding(b) : ''))
        .filter(Boolean);
      if (cleanedBindings.length > 0) {
        cleanShortcuts[actionId as ShortcutActionId] = cleanedBindings;
      }
    }
    sanitized.shortcuts = cleanShortcuts;
    availableSections.push('shortcuts');
    const overrideCount = Object.keys(cleanShortcuts).length;
    sectionSummaries.shortcuts =
      overrideCount === 0
        ? 'Default shortcuts (0 custom overrides)'
        : `${overrideCount} custom shortcut ${overrideCount === 1 ? 'override' : 'overrides'}`;
  }

  // 5. Startup Diagnostics
  if (rawSections.diagnostics && typeof rawSections.diagnostics === 'object') {
    const enabled = rawSections.diagnostics.startupDebuggingEnabled !== false;
    sanitized.diagnostics = { startupDebuggingEnabled: enabled };
    availableSections.push('diagnostics');
    sectionSummaries.diagnostics = enabled ? 'Startup diagnostics enabled' : 'Startup diagnostics disabled';
  }

  // 6. Custom Toolbars (forward-compatible with Stages 2 & 3)
  if (
    rawSections.toolbars &&
    typeof rawSections.toolbars === 'object' &&
    Array.isArray(rawSections.toolbars.toolbars)
  ) {
    const tb = rawSections.toolbars;
    const validToolbars: BuilderToolbarDefPref[] = tb.toolbars
      .filter((t: any) => t && typeof t === 'object' && typeof t.id === 'string')
      .map((t: any, idx: number) => ({
        id: String(t.id),
        name: typeof t.name === 'string' && t.name.trim() ? t.name.trim() : `Toolbar ${idx + 1}`,
        visible: t.visible !== false,
        row: Number.isFinite(Number(t.row)) ? Math.max(0, Math.floor(Number(t.row))) : 0,
        items: Array.isArray(t.items)
          ? t.items
              .filter((item: any) => item && typeof item === 'object' && typeof item.id === 'string')
              .map((item: any) => ({
                id: String(item.id),
                type: item.type === 'separator' ? 'separator' : 'action',
                ...(typeof item.actionId === 'string' && item.actionId.trim()
                  ? { actionId: item.actionId.trim() }
                  : {}),
                ...(typeof item.icon === 'string' && item.icon.trim() ? { icon: item.icon.trim() } : {}),
                ...(typeof item.color === 'string' && item.color.trim() ? { color: item.color.trim() } : {}),
                ...(typeof item.tooltip === 'string' && item.tooltip.trim()
                  ? { tooltip: item.tooltip.trim() }
                  : {}),
              }))
          : [],
      }));

    sanitized.toolbars = {
      version: Number(tb.version) || 1,
      showGearButton: tb.showGearButton !== false,
      toolbars: validToolbars,
    };
    availableSections.push('toolbars');
    sectionSummaries.toolbars = `${validToolbars.length} ${
      validToolbars.length === 1 ? 'toolbar' : 'toolbars'
    } configured`;
  }

  if (availableSections.length === 0) {
    return {
      ok: false,
      error: 'No valid Gawkyy builder preference sections were found in this JSON file.',
    };
  }

  return {
    ok: true,
    data: {
      format: BUILDER_PREFS_FORMAT,
      schemaVersion: Number(parsed.schemaVersion) || BUILDER_PREFS_SCHEMA_VERSION,
      exportedAt: typeof parsed.exportedAt === 'string' ? parsed.exportedAt : '',
      appVersion: typeof parsed.appVersion === 'string' ? parsed.appVersion : 'unknown',
      sections: sanitized,
    },
    availableSections,
    sectionSummaries,
  };
}

/**
 * Persists selected preference sections into browser localStorage.
 * Returns the applied sections so the host application can immediately synchronize
 * React state and broadcast eventBus notifications without requiring a page reload.
 */
export function applyBuilderPreferencesToStorage(
  data: BuilderPreferencesFile,
  selectedSections: BuilderPrefSectionKey[]
): Partial<BuilderPreferencesSections> {
  const applied: Partial<BuilderPreferencesSections> = {};
  const selectedSet = new Set(selectedSections);

  if (selectedSet.has('appearance') && data.sections.appearance) {
    const theme = data.sections.appearance.theme === 'vs-light' ? 'vs-light' : 'vs-dark';
    safeStorage.setItem('gaw_theme', theme);
    applied.appearance = { theme };
  }

  if (selectedSet.has('editor') && data.sections.editor) {
    const ed = data.sections.editor;
    // Re-validate and clamp editor settings so programmatic callers cannot persist invalid values
    const rawFont = Number(ed.fontSize);
    const fontSize = (VALID_FONT_SIZES.has(rawFont) ? rawFont : DEFAULT_BUILDER_PREFERENCES.editor.fontSize) as
      | 12
      | 13
      | 14
      | 16;
    const tabSize: 2 | 4 = Number(ed.tabSize) === 4 ? 4 : 2;
    const formatOnSave = ed.formatOnSave !== false;
    const showMinimap = Boolean(ed.showMinimap);
    const defaultCodeView = ed.defaultCodeView !== false;
    safeStorage.setItem('gaw_editor_font_size', String(fontSize));
    safeStorage.setItem('gaw_editor_tab_size', String(tabSize));
    safeStorage.setItem('gaw_format_on_save', String(formatOnSave));
    safeStorage.setItem('gaw_editor_minimap', String(showMinimap));
    safeStorage.setItem('gaw_default_code_view', String(defaultCodeView));
    applied.editor = { fontSize, tabSize, formatOnSave, showMinimap, defaultCodeView };
  }

  if (selectedSet.has('layout') && data.sections.layout) {
    const width = clampSidebarWidth(data.sections.layout.ideSidebarWidth);
    safeStorage.setItem('gaw_ide_sidebar_width', String(width));
    applied.layout = { ideSidebarWidth: width };
  }

  if (selectedSet.has('shortcuts') && data.sections.shortcuts) {
    saveCustomShortcuts(data.sections.shortcuts);
    applied.shortcuts = { ...data.sections.shortcuts };
  }

  if (selectedSet.has('diagnostics') && data.sections.diagnostics) {
    const enabled = Boolean(data.sections.diagnostics.startupDebuggingEnabled);
    safeStorage.setItem('gaw_debugging_enabled', String(enabled));
    if (typeof window !== 'undefined' && (window as any).__GAW_SET_DEBUGGING_ENABLED__) {
      (window as any).__GAW_SET_DEBUGGING_ENABLED__(enabled);
    }
    applied.diagnostics = { startupDebuggingEnabled: enabled };
  }

  if (selectedSet.has('toolbars') && data.sections.toolbars) {
    safeStorage.setItem(TOOLBARS_STORAGE_KEY, JSON.stringify(data.sections.toolbars));
    applied.toolbars = data.sections.toolbars;
  }

  return applied;
}

/**
 * Resets selected (or all) Builder Preferences sections back to factory defaults in localStorage.
 */
export function resetBuilderPreferencesInStorage(
  selectedSections: BuilderPrefSectionKey[] = ALL_BUILDER_PREF_SECTIONS
): Partial<BuilderPreferencesSections> {
  const selectedSet = new Set(selectedSections);
  const reset: Partial<BuilderPreferencesSections> = {};

  if (selectedSet.has('appearance')) {
    safeStorage.setItem('gaw_theme', DEFAULT_BUILDER_PREFERENCES.appearance.theme);
    reset.appearance = { ...DEFAULT_BUILDER_PREFERENCES.appearance };
  }

  if (selectedSet.has('editor')) {
    const ed = DEFAULT_BUILDER_PREFERENCES.editor;
    safeStorage.setItem('gaw_editor_font_size', String(ed.fontSize));
    safeStorage.setItem('gaw_editor_tab_size', String(ed.tabSize));
    safeStorage.setItem('gaw_format_on_save', String(ed.formatOnSave));
    safeStorage.setItem('gaw_editor_minimap', String(ed.showMinimap));
    safeStorage.setItem('gaw_default_code_view', String(ed.defaultCodeView));
    reset.editor = { ...ed };
  }

  if (selectedSet.has('layout')) {
    const w = DEFAULT_BUILDER_PREFERENCES.layout.ideSidebarWidth;
    safeStorage.setItem('gaw_ide_sidebar_width', String(w));
    reset.layout = { ideSidebarWidth: w };
  }

  if (selectedSet.has('shortcuts')) {
    resetCustomShortcuts();
    safeStorage.removeItem(CUSTOM_SHORTCUTS_STORAGE_KEY);
    reset.shortcuts = {};
  }

  if (selectedSet.has('diagnostics')) {
    const enabled = DEFAULT_BUILDER_PREFERENCES.diagnostics.startupDebuggingEnabled;
    safeStorage.setItem('gaw_debugging_enabled', String(enabled));
    if (typeof window !== 'undefined' && (window as any).__GAW_SET_DEBUGGING_ENABLED__) {
      (window as any).__GAW_SET_DEBUGGING_ENABLED__(enabled);
    }
    reset.diagnostics = { startupDebuggingEnabled: enabled };
  }

  if (selectedSet.has('toolbars')) {
    safeStorage.removeItem(TOOLBARS_STORAGE_KEY);
    reset.toolbars = null;
  }

  return reset;
}

/**
 * Triggers a browser download of the current Builder Preferences as a formatted .json file.
 */
export function downloadBuilderPreferencesJson(
  filename?: string,
  appVersion = '1.58',
  fallbackToolbars?: BuilderToolbarsPrefs | null
): string {
  const today = new Date().toISOString().slice(0, 10);
  // Sanitize custom filenames and always guarantee a .json extension
  const rawName = (filename?.trim() || `gawkyy-builder-preferences-${today}.json`)
    .replace(/[<>:"/\\|?*\u0000-\u001F]+/g, '_')
    .replace(/^\.+/, '');
  const baseName = rawName || `gawkyy-builder-preferences-${today}`;
  const resolvedName = /\.json$/i.test(baseName) ? baseName : `${baseName}.json`;
  const jsonText = serializeBuilderPreferencesJson(appVersion, fallbackToolbars);

  if (typeof document !== 'undefined') {
    const blob = new Blob([jsonText], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = resolvedName;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  return resolvedName;
}
