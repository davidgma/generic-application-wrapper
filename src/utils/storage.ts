/**
 * Official Documentation:
 * - Web Storage API (MDN): https://developer.mozilla.org/en-US/docs/Web/API/Web_Storage_API
 * - Window.localStorage (MDN): https://developer.mozilla.org/en-US/docs/Web/API/Window/localStorage
 * - Window.sessionStorage (MDN): https://developer.mozilla.org/en-US/docs/Web/API/Window/sessionStorage
 */
// Safe localStorage / sessionStorage wrapper with in-memory fallback
// Prevents DOMException in sandboxed iframes, partitioned cookies, or private browsing modes.

const inMemoryStore: Record<string, string> = {};

export const safeStorage = {
  getItem(key: string): string | null {
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        return window.localStorage.getItem(key);
      }
    } catch {
      // Access denied or sandboxed
    }
    return inMemoryStore[key] ?? null;
  },

  setItem(key: string, value: string): void {
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        window.localStorage.setItem(key, value);
        return;
      }
    } catch {
      // Access denied or sandboxed
    }
    inMemoryStore[key] = value;
  },

  removeItem(key: string): void {
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        window.localStorage.removeItem(key);
        return;
      }
    } catch {
      // Access denied or sandboxed
    }
    delete inMemoryStore[key];
  },

  clear(): void {
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        window.localStorage.clear();
      }
    } catch {
      // Access denied
    }
    for (const k of Object.keys(inMemoryStore)) {
      delete inMemoryStore[k];
    }
  },
};

export const safeSessionStorage = {
  getItem(key: string): string | null {
    try {
      if (typeof window !== 'undefined' && window.sessionStorage) {
        return window.sessionStorage.getItem(key);
      }
    } catch {}
    return null;
  },

  setItem(key: string, value: string): void {
    try {
      if (typeof window !== 'undefined' && window.sessionStorage) {
        window.sessionStorage.setItem(key, value);
      }
    } catch {}
  },

  removeItem(key: string): void {
    try {
      if (typeof window !== 'undefined' && window.sessionStorage) {
        window.sessionStorage.removeItem(key);
      }
    } catch {}
  },
};
