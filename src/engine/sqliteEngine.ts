/**
 * Official Documentation:
 * - sql.js (SQLite compiled to WebAssembly): https://sql.js.org/
 * - SQLite SQL Syntax & PRAGMA Statements: https://www.sqlite.org/lang.html
 * - IndexedDB API (MDN): https://developer.mozilla.org/en-US/docs/Web/API/IndexedDB_API
 */
import rawInitSqlJs, { Database, SqlJsStatic } from 'sql.js';

const initSqlJs = (config?: Parameters<typeof rawInitSqlJs>[0]): Promise<SqlJsStatic> => {
  const fn = typeof rawInitSqlJs === 'function'
    ? rawInitSqlJs
    : (rawInitSqlJs as any)?.default || (window as any)?.initSqlJs;
  return fn(config);
};
import { ColumnInfo, QueryResult, TableSchema, SavedQuery } from '../types/sqlite';
import { PluginRecord, SYSTEM_PLUGIN_IDS, DEPRECATED_SYSTEM_PLUGIN_IDS } from '../types/plugin';
import { SavedReport } from '../types/report';
import { logDebugStage } from '../utils/debugLogger';
import { PluginEngine } from './pluginEngine';
import {
  DEFAULT_CRM_PLUGIN_CODE,
  DEFAULT_INVENTORY_PLUGIN_CODE,
  DEFAULT_EXECUTIVE_PLUGIN_CODE,
  DEFAULT_HELLO_WORLD_PLUGIN_CODE,
  DEFAULT_CLOCKIE_H2_PLUGIN_CODE,
  DEFAULT_LOCAL_STORAGE_PLUGIN_CODE,
  DEFAULT_HELP_PLUGIN_CODE,
  DEFAULT_PLUGIN_MANAGER_CODE,
  DEFAULT_FILE_MANAGER_PLUGIN_CODE,
  DEFAULT_DATABASE_MANAGEMENT_PLUGIN_CODE,
  DEFAULT_HEADER_NAVBAR_PLUGIN_CODE,
  DEFAULT_COMPONENTS_LIST_PLUGIN_CODE,
  DEFAULT_FOOTER_STATUS_PLUGIN_CODE,
  DEFAULT_SETTINGS_PLUGIN_CODE,
  DEFAULT_SHORTCUTS_PLUGIN_CODE,
  DEFAULT_TOOLBARS_PLUGIN_CODE,
  DEFAULT_NEW_COMPONENT_PLUGIN_CODE,
  DEFAULT_DEBUGGING_PLUGIN_CODE,
  DEFAULT_AI_SPEC_GENERATOR_PLUGIN_CODE,
  DEFAULT_SPREADSHEET_STUDIO_PLUGIN_CODE,
} from './defaultPlugins';

const WASM_IDB_NAME = 'gaw_sqlite_cache';
const WASM_STORE_NAME = 'binaries';
const WASM_KEY = 'sql_wasm_binary_v2';

/**
 * Reads the cached sql.js WebAssembly binary from IndexedDB and closes the
 * database handle once the transaction finishes to prevent open-handle leaks.
 */
async function getCachedWasmBinary(): Promise<ArrayBuffer | null> {
  if (typeof window === 'undefined' || !window.indexedDB) return null;
  return new Promise((resolve) => {
    try {
      const req = indexedDB.open(WASM_IDB_NAME, 1);
      req.onupgradeneeded = () => {
        if (!req.result.objectStoreNames.contains(WASM_STORE_NAME)) {
          req.result.createObjectStore(WASM_STORE_NAME);
        }
      };
      req.onsuccess = () => {
        const db = req.result;
        let settled = false;
        const finish = (val: ArrayBuffer | null) => {
          if (!settled) {
            settled = true;
            resolve(val);
          }
          try {
            db.close();
          } catch {
            // Ignore close errors
          }
        };
        try {
          const tx = db.transaction(WASM_STORE_NAME, 'readonly');
          const getReq = tx.objectStore(WASM_STORE_NAME).get(WASM_KEY);
          getReq.onsuccess = () => finish(getReq.result || null);
          getReq.onerror = () => finish(null);
          tx.onerror = () => finish(null);
          tx.onabort = () => finish(null);
        } catch {
          finish(null);
        }
      };
      req.onerror = () => resolve(null);
      req.onblocked = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

/**
 * Persists the fetched sql.js WebAssembly binary into IndexedDB and closes
 * the database connection when the write transaction completes.
 */
async function setCachedWasmBinary(buffer: ArrayBuffer): Promise<void> {
  if (typeof window === 'undefined' || !window.indexedDB) return;
  try {
    const req = indexedDB.open(WASM_IDB_NAME, 1);
    req.onupgradeneeded = () => {
      if (!req.result.objectStoreNames.contains(WASM_STORE_NAME)) {
        req.result.createObjectStore(WASM_STORE_NAME);
      }
    };
    req.onsuccess = () => {
      const db = req.result;
      const closeDb = () => {
        try {
          db.close();
        } catch {
          // Ignore close errors
        }
      };
      try {
        const tx = db.transaction(WASM_STORE_NAME, 'readwrite');
        tx.objectStore(WASM_STORE_NAME).put(buffer, WASM_KEY);
        tx.oncomplete = closeDb;
        tx.onerror = closeDb;
        tx.onabort = closeDb;
      } catch {
        closeDb();
      }
    };
  } catch {
    // Ignore cache persistence errors
  }
}

async function fetchWasmBinary(): Promise<ArrayBuffer> {
  // 1. Fast path: IndexedDB cache (instant 0ms network latency on reload)
  try {
    const cached = await getCachedWasmBinary();
    if (cached && cached.byteLength > 100000) {
      return cached;
    }
  } catch {
    // Continue to network fetch
  }

  // 2. Parallel network candidate retrieval with instant winner cancellation
  const base = typeof import.meta !== 'undefined' && import.meta.env?.BASE_URL ? import.meta.env.BASE_URL : './';
  const cleanBase = base.endsWith('/') ? base : `${base}/`;
  const rawCandidates = [
    '/sql-wasm.wasm',
    `${cleanBase}sql-wasm.wasm`,
    './sql-wasm.wasm',
  ];
  const candidates = Array.from(new Set(rawCandidates));

  const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;

  const fetchCandidate = async (url: string): Promise<ArrayBuffer> => {
    const res = await fetch(url, controller ? { signal: controller.signal } : undefined);
    if (!res.ok) {
      throw new Error(`HTTP ${res.status} for ${url}`);
    }
    const buffer = await res.arrayBuffer();
    if (!buffer || buffer.byteLength < 100000) {
      throw new Error(`Invalid binary length for ${url}`);
    }
    return buffer;
  };

  try {
    // Fire all candidate requests simultaneously in parallel.
    // Promise.any resolves as soon as the VERY FIRST request succeeds!
    const winningBuffer = await Promise.any(candidates.map((url) => fetchCandidate(url)));

    // Immediately abort/cancel all other slower or pending candidate network calls
    if (controller) {
      controller.abort();
    }

    // Persist the winning WASM binary buffer to IndexedDB cache
    setCachedWasmBinary(winningBuffer);

    return winningBuffer;
  } catch (err: any) {
    if (controller) {
      controller.abort();
    }
    throw new Error(`Failed to load sql-wasm.wasm from candidates: ${err?.message || err}`);
  }
}

// Eagerly initiate WASM binary loading the moment this module is imported in browser
const eagerWasmStartMs = typeof performance !== 'undefined' ? performance.now() : Date.now();
const eagerSqlJsPromise: Promise<SqlJsStatic> = (async () => {
  if (typeof window === 'undefined') return Promise.reject('SSR');
  try {
    const wasmBinary = await fetchWasmBinary();
    const sqlInstance = await initSqlJs({ wasmBinary });
    const eagerWasmEndMs = typeof performance !== 'undefined' ? performance.now() : Date.now();
    logDebugStage('SQLite WASM Binary Load & Instantiation', eagerWasmStartMs, eagerWasmEndMs, 'wasm', 'sql.js WebAssembly runtime ready');
    return sqlInstance;
  } catch (err) {
    console.warn('Direct wasmBinary load failed, falling back to locateFile:', err);
    const sqlInstance = await initSqlJs({
      locateFile: (file) => (file.endsWith('.wasm') ? '/sql-wasm.wasm' : file),
    });
    const eagerWasmEndMs = typeof performance !== 'undefined' ? performance.now() : Date.now();
    logDebugStage('SQLite WASM Binary Load & Instantiation (Fallback)', eagerWasmStartMs, eagerWasmEndMs, 'wasm', 'sql.js locateFile fallback runtime ready');
    return sqlInstance;
  }
})();

export class SQLiteEngine {
  private static instance: SQLiteEngine | null = null;
  private sqlJs: SqlJsStatic | null = null;
  private db: Database | null = null;
  private listeners: Set<(isUserMutation?: boolean) => void> = new Set();
  private isInitializing: Promise<void> | null = null;
  private resetListeners: Set<(dbName: string) => void> = new Set();
  public activeDbName: string = 'new_database.sqlite';
  private systemPlugins: Map<string, PluginRecord> = new Map();

  public setOnDatabaseReset(handler: (dbName: string) => void): () => void {
    this.resetListeners.add(handler);
    return () => this.resetListeners.delete(handler);
  }

  public notifyDatabaseReset(dbName: string): void {
    this.resetListeners.forEach((fn) => {
      try {
        fn(dbName);
      } catch (e) {
        console.error('Reset listener error:', e);
      }
    });
  }

  private constructor() {
    this.resetSystemPlugins();
  }

  public resetSystemPlugins(): void {
    this.systemPlugins.clear();
    const now = new Date().toISOString();
    const defaults: PluginRecord[] = [
      {
        id: 'plugin_clockie_h2',
        name: 'Clockie H2 Drives',
        version: '1.6.0',
        enabled: 1,
        icon: 'Cloud',
        menu_category: 'System & Storage',
        route: '/clockie-h2',
        description: 'Connect to Clockie H2 Bridge v1.6 to browse pCloud, Google Drive, Dropbox, and Local drives with real-time file observation, automatic session recovery, and clash-free saving.',
        code: DEFAULT_CLOCKIE_H2_PLUGIN_CODE,
        created_at: now,
        updated_at: now,
        is_system: true,
        isSystem: true,
        target_area: 'middle',
        targetArea: 'middle',
      },
      {
        id: 'plugin_local_storage',
        name: 'Local File Storage',
        version: '1.0.0',
        enabled: 1,
        icon: 'HardDrive',
        menu_category: 'System & Storage',
        route: '/local-storage',
        description: 'Standalone manual Open, Save, Save As, and .db binary export for browsers without the Clockie H2 extension.',
        code: DEFAULT_LOCAL_STORAGE_PLUGIN_CODE,
        created_at: now,
        updated_at: now,
        is_system: true,
        isSystem: true,
        target_area: 'middle',
        targetArea: 'middle',
      },
      {
        id: 'plugin_manager',
        name: 'React Components Manager',
        version: '1.0.0',
        enabled: 1,
        icon: 'Puzzle',
        menu_category: 'System & Components',
        route: '/plugin-manager',
        description: 'Manage dynamic TSX components: toggle active/inactive, import new components from Clockie H2 drives, local disk, or blank template, open in IDE, and remove components safely.',
        code: DEFAULT_PLUGIN_MANAGER_CODE,
        created_at: now,
        updated_at: now,
        is_system: true,
        isSystem: true,
        target_area: 'middle',
        targetArea: 'middle',
      },
      {
        id: 'plugin_file_manager',
        name: 'File & Workspace Manager',
        version: '1.0.0',
        enabled: 1,
        icon: 'FolderOpen',
        menu_category: 'System & Storage',
        route: '/files',
        description: 'Manage active SQLite databases, Clockie H2 multi-drive sync, standalone local files, recent files log, and workspace templates.',
        code: DEFAULT_FILE_MANAGER_PLUGIN_CODE,
        created_at: now,
        updated_at: now,
        is_system: true,
        isSystem: true,
        target_area: 'middle',
        targetArea: 'middle',
      },
      {
        id: 'plugin_database_management',
        name: 'Database Engine & SQL Management',
        version: '1.0.0',
        enabled: 1,
        icon: 'Database',
        menu_category: 'System & Database',
        route: '/database-management',
        description: 'Embedded SQLite (sql.js WebAssembly) runtime management: execute queries, inspect PRAGMA diagnostics, export binary .db, and review active tables.',
        code: DEFAULT_DATABASE_MANAGEMENT_PLUGIN_CODE,
        created_at: now,
        updated_at: now,
        is_system: true,
        isSystem: true,
        target_area: 'middle',
        targetArea: 'middle',
      },
      {
        id: 'plugin_help',
        name: 'Help & System Guide',
        version: '1.0.0',
        enabled: 1,
        icon: 'HelpCircle',
        menu_category: 'System & Documentation',
        route: '/help',
        description: 'Comprehensive user manual, complete technology stack catalog with documentation links, plugin authoring guide, and application walkthrough.',
        code: DEFAULT_HELP_PLUGIN_CODE,
        created_at: now,
        updated_at: now,
        is_system: true,
        isSystem: true,
        target_area: 'middle',
        targetArea: 'middle',
      },
      {
        id: 'plugin_header_navbar',
        name: 'Header and Navbar',
        version: '1.0.0',
        enabled: 1,
        icon: 'Layout',
        menu_category: 'System & Layout',
        route: '/header-navbar',
        description: 'Top area layout plugin displaying app header, main navigation tabs, mode selector, and settings.',
        code: DEFAULT_HEADER_NAVBAR_PLUGIN_CODE,
        created_at: now,
        updated_at: now,
        is_system: true,
        isSystem: true,
        target_area: 'top',
        targetArea: 'top',
      },
      {
        id: 'plugin_components_list',
        name: 'Components List',
        version: '1.0.0',
        enabled: 1,
        icon: 'Sidebar',
        menu_category: 'System & Layout',
        route: '/components-list',
        description: 'Left area layout plugin displaying navigation sidebar, database tables, queries, reports, and plugins catalog.',
        code: DEFAULT_COMPONENTS_LIST_PLUGIN_CODE,
        created_at: now,
        updated_at: now,
        is_system: true,
        isSystem: true,
        target_area: 'left',
        targetArea: 'left',
      },
      {
        id: 'plugin_footer_status',
        name: 'Footer and Status',
        version: '1.0.0',
        enabled: 1,
        icon: 'PanelBottom',
        menu_category: 'System & Layout',
        route: '/footer-status',
        description: 'Bottom area layout plugin displaying real-time database status, storage sync indicator, and system statistics.',
        code: DEFAULT_FOOTER_STATUS_PLUGIN_CODE,
        created_at: now,
        updated_at: now,
        is_system: true,
        isSystem: true,
        target_area: 'bottom',
        targetArea: 'bottom',
      },
      {
        id: 'plugin_settings',
        name: 'Application & System Settings',
        version: '1.0.0',
        enabled: 1,
        icon: 'Settings',
        menu_category: 'System & Settings',
        route: '/settings',
        description: 'Configure database application parameters (app_name, app_description, initial_plugin in t_settings) and visual appearance theme.',
        code: DEFAULT_SETTINGS_PLUGIN_CODE,
        created_at: now,
        updated_at: now,
        is_system: true,
        isSystem: true,
        target_area: 'middle',
        targetArea: 'middle',
      },
      {
        id: 'plugin_shortcuts',
        name: 'Keyboard Shortcuts',
        version: '1.0.0',
        enabled: 1,
        icon: 'Keyboard',
        menu_category: 'System & Settings',
        route: '/shortcuts',
        description: 'View all standardized IDE Mode keyboard shortcuts and record custom single-key or two-step chord bindings.',
        code: DEFAULT_SHORTCUTS_PLUGIN_CODE,
        created_at: now,
        updated_at: now,
        is_system: true,
        isSystem: true,
        target_area: 'middle',
        targetArea: 'middle',
      },
      {
        id: 'plugin_toolbars',
        name: 'Toolbar Manager',
        version: '1.0.0',
        enabled: 1,
        icon: 'Wrench',
        menu_category: 'System & Settings',
        route: '/toolbars',
        description: 'Add, hide, arrange, and customize multi-row IDE toolbars, including choosing Lucide icons and colours for any main menu command.',
        code: DEFAULT_TOOLBARS_PLUGIN_CODE,
        created_at: now,
        updated_at: now,
        is_system: true,
        isSystem: true,
        target_area: 'middle',
        targetArea: 'middle',
      },
      {
        id: 'plugin_new_component',
        name: 'New Component',
        version: '1.0.0',
        enabled: 1,
        icon: 'FilePlus',
        menu_category: 'System & Tools',
        route: '/new-component',
        description: 'Create a new blank TSX component or import one from Clockie H2 cloud drives (pCloud, Google Drive, Dropbox, Local) or your computer.',
        code: DEFAULT_NEW_COMPONENT_PLUGIN_CODE,
        created_at: now,
        updated_at: now,
        is_system: true,
        isSystem: true,
        target_area: 'middle',
        targetArea: 'middle',
      },
      {
        id: 'plugin_debugging',
        name: 'Startup Performance & Diagnostics',
        version: '1.0.0',
        enabled: 1,
        icon: 'Bug',
        menu_category: 'System & Diagnostics',
        route: '/debugging',
        description: 'Application startup performance logger and diagnostic tool. Tracks WASM load time, schema initialization, and subsystem timings to the nearest 0.1s.',
        code: DEFAULT_DEBUGGING_PLUGIN_CODE,
        created_at: now,
        updated_at: now,
        is_system: true,
        isSystem: true,
        target_area: 'middle',
        targetArea: 'middle',
      },
      {
        id: 'plugin_ai_spec_generator',
        name: 'AI Spec and API Reference',
        version: '1.1.0',
        enabled: 1,
        icon: 'Bot',
        menu_category: 'System & Tools',
        route: '/ai-spec-generator',
        description: 'Generate schema-aware AI prompts and inspect live Gawkyy API types (gaw.d.ts) and runtime stack packages.',
        code: DEFAULT_AI_SPEC_GENERATOR_PLUGIN_CODE,
        created_at: now,
        updated_at: now,
        is_system: true,
        isSystem: true,
        target_area: 'middle',
        targetArea: 'middle',
      },
      {
        id: 'plugin_spreadsheet_studio',
        name: 'Spreadsheet Studio',
        version: '1.0.0',
        enabled: 1,
        icon: 'Grid',
        menu_category: 'System & Tools',
        route: '/spreadsheet-studio',
        description: 'Interactive spreadsheet workspace with custom formula calculation, CSV import/export, and live database grid syncing.',
        code: DEFAULT_SPREADSHEET_STUDIO_PLUGIN_CODE,
        created_at: now,
        updated_at: now,
        is_system: true,
        isSystem: true,
        target_area: 'middle',
        targetArea: 'middle',
      },
    ];
    for (const p of defaults) {
      this.systemPlugins.set(p.id, p);
    }
  }

  public static getInstance(): SQLiteEngine {
    if (!SQLiteEngine.instance) {
      SQLiteEngine.instance = new SQLiteEngine();
    }
    return SQLiteEngine.instance;
  }

  private static sqlJsPromise: Promise<any> | null = null;

  public isReady(): boolean {
    return Boolean(this.sqlJs && this.db);
  }

  public async init(binaryData?: Uint8Array, dbName?: string): Promise<void> {
    if (this.isInitializing) {
      await this.isInitializing;
      if (binaryData && this.sqlJs) {
        this.loadBinary(binaryData, dbName);
      }
      return;
    }

    this.isInitializing = (async () => {
      const dbInitStartMs = typeof performance !== 'undefined' ? performance.now() : Date.now();

      // Granular Sub-Stage 1: SQL.js WASM Instance Verification
      const step1StartMs = typeof performance !== 'undefined' ? performance.now() : Date.now();
      if (!this.sqlJs) {
        if (!SQLiteEngine.sqlJsPromise) {
          SQLiteEngine.sqlJsPromise = eagerSqlJsPromise.catch((err) => {
            console.warn('eagerSqlJsPromise failed in init, retrying fallback fetch:', err);
            return fetchWasmBinary()
              .then((wasmBinary) => initSqlJs({ wasmBinary }))
              .catch((fetchErr) => {
                console.warn('WASM binary direct fetch failed, using locateFile fallback:', fetchErr);
                return initSqlJs({
                  locateFile: (file) => (file.endsWith('.wasm') ? '/sql-wasm.wasm' : file),
                });
              });
          });
        }
        this.sqlJs = await SQLiteEngine.sqlJsPromise;
      }
      const step1EndMs = typeof performance !== 'undefined' ? performance.now() : Date.now();
      logDebugStage('SQLite Init 1: Await SQL.js Engine Promise', step1StartMs, step1EndMs, 'wasm', 'SQL.js WebAssembly engine instance verified');

      // Granular Sub-Stage 2: Database Instance Creation or Binary Load
      const step2StartMs = typeof performance !== 'undefined' ? performance.now() : Date.now();
      if (binaryData) {
        this.loadBinary(binaryData, dbName);
      } else if (!this.db) {
        this.createMinimalDatabase('new_database.sqlite', 'New Application', 'None');
      }
      const step2EndMs = typeof performance !== 'undefined' ? performance.now() : Date.now();
      logDebugStage('SQLite Init 2: Database Creation & Memory Allocation', step2StartMs, step2EndMs, 'database', `Database instance ready (${this.activeDbName})`);

      // Granular Sub-Stage 3: System DDL Schema Verification
      const step3StartMs = typeof performance !== 'undefined' ? performance.now() : Date.now();
      this.ensureSystemTables();
      const step3EndMs = typeof performance !== 'undefined' ? performance.now() : Date.now();
      logDebugStage('SQLite Init 3: System DDL Schema Verification', step3StartMs, step3EndMs, 'database', 'System tables t_settings, t_plugins, t_sql_queries, t_reports checked');

      // Granular Sub-Stage 4: In-Memory System Plugins Registration
      const step4StartMs = typeof performance !== 'undefined' ? performance.now() : Date.now();
      this.resetSystemPlugins();
      const step4EndMs = typeof performance !== 'undefined' ? performance.now() : Date.now();
      logDebugStage('SQLite Init 4: Core System Plugins Registration', step4StartMs, step4EndMs, 'plugins', `${this.systemPlugins.size} system plugins registered`);

      const dbInitEndMs = typeof performance !== 'undefined' ? performance.now() : Date.now();
      logDebugStage('SQLite Engine Initialization & System Schema', dbInitStartMs, dbInitEndMs, 'database', `Active DB: "${this.activeDbName}"`);
    })().catch((err) => {
      // Clear cached initialization promises on failure so subsequent retries can succeed cleanly
      this.isInitializing = null;
      SQLiteEngine.sqlJsPromise = null;
      throw err;
    });

    await this.isInitializing;
  }

  /**
   * Safely wraps a SQLite identifier (table, view, or column name) in double quotes,
   * escaping any embedded double-quote characters per SQLite identifier rules.
   * Reference: https://www.sqlite.org/lang_keywords.html
   */
  public static quoteIdent(ident: string): string {
    return `"${String(ident).replace(/"/g, '""')}"`;
  }

  public quoteIdent(ident: string): string {
    return SQLiteEngine.quoteIdent(ident);
  }

  public subscribe(listener: (isUserMutation?: boolean) => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  private isNotifying: boolean = false;

  public notifyChange(isUserMutation: boolean = false): void {
    // Invalidate cached export byte size whenever database contents mutate
    if (isUserMutation) {
      this.cachedByteSize = 0;
    }
    if (this.isNotifying) return;
    this.isNotifying = true;
    try {
      this.listeners.forEach((fn) => {
        try {
          fn(isUserMutation);
        } catch (err) {
          console.error('SQLiteEngine listener error:', err);
        }
      });
    } finally {
      this.isNotifying = false;
    }
  }

  /**
   * Creates the standardized t_gaw_ext_* system tables on a freshly allocated database.
   * All new databases (Empty, Minimal, and Northwind Demo) use this single schema so
   * opened and newly created databases behave identically without migration discrepancies.
   */
  private createStandardSystemTables(): void {
    if (!this.db) return;
    this.db.run(`
      CREATE TABLE IF NOT EXISTS t_gaw_ext_settings (
        key TEXT PRIMARY KEY,
        value TEXT,
        updated_at TEXT
      );

      CREATE TABLE IF NOT EXISTS t_gaw_ext_plugins (
        id TEXT PRIMARY KEY,
        name TEXT,
        version TEXT,
        enabled INTEGER,
        icon TEXT,
        menu_category TEXT,
        route TEXT,
        description TEXT,
        code TEXT,
        target_area TEXT DEFAULT 'middle',
        created_at TEXT,
        updated_at TEXT
      );

      CREATE TABLE IF NOT EXISTS t_gaw_ext_sql_queries (
        id TEXT PRIMARY KEY,
        name TEXT,
        description TEXT,
        query TEXT,
        params TEXT,
        layout TEXT,
        created_at TEXT
      );

      CREATE TABLE IF NOT EXISTS t_gaw_ext_reports (
        id TEXT PRIMARY KEY,
        name TEXT,
        description TEXT,
        query_id TEXT,
        custom_sql TEXT,
        config TEXT,
        created_at TEXT
      );
    `);
  }

  public createEmptyDatabase(dbName: string = 'untitled.db'): void {
    if (!this.sqlJs) throw new Error('SQL.js not initialized');
    if (this.db) {
      try {
        this.db.close();
      } catch (e) {
        // ignore
      }
    }

    PluginEngine.clearCache();
    this.cachedByteSize = 0;
    this.db = new this.sqlJs.Database();
    this.activeDbName = dbName;

    this.createStandardSystemTables();
    this.ensureSystemTables();
    this.notifyDatabaseReset(dbName);
    this.notifyChange(false);
  }

  public createMinimalDatabase(
    dbName: string = 'new_database.sqlite',
    appTitle: string = 'New Application',
    companyName: string = 'None'
  ): void {
    if (!this.sqlJs) throw new Error('SQL.js not initialized');
    if (this.db) {
      try {
        this.db.close();
      } catch (e) {
        // ignore
      }
    }

    PluginEngine.clearCache();
    this.cachedByteSize = 0;
    this.db = new this.sqlJs.Database();
    this.activeDbName = dbName;

    // 1. Create standardized system tables
    this.createStandardSystemTables();

    // 2. Insert Settings
    const now = new Date().toISOString();
    const settings = [
      ['app_name', 'New App', now],
      ['app_description', '', now],
      ['app_descripton', '', now],
      ['initial_plugin', 'main', now],
      ['app_title', appTitle, now],
      ['auto_sync_interval', '0', now],
      ['version', '1.0.0', now],
      ['company_name', companyName, now],
      ['author', 'Gawkyy User', now],
    ];

    for (const [k, v, u] of settings) {
      this.db.run('INSERT INTO t_gaw_ext_settings (key, value, updated_at) VALUES (?, ?, ?)', [k, v, u]);
    }

    // 3. Seed minimal starter plugin
    this.seedMinimalPlugins();

    // 4. Seed 1 example query on t_gaw_ext_plugins
    this.seedMinimalQueries();

    // 5. Seed 1 sample report on t_gaw_ext_plugins
    this.seedMinimalReports(companyName);

    this.notifyDatabaseReset(dbName);
    this.notifyChange(false);
  }

  public createNorthwindDemoDatabase(): void {
    if (!this.sqlJs) throw new Error('SQL.js not initialized');
    if (this.db) {
      try {
        this.db.close();
      } catch (e) {
        // ignore
      }
    }

    PluginEngine.clearCache();
    this.cachedByteSize = 0;
    this.db = new this.sqlJs.Database();
    this.activeDbName = 'northwind_commerce.db';

    // 1. Create standardized system tables
    this.createStandardSystemTables();

    // 2. Insert Settings
    const now = new Date().toISOString();
    const settings = [
      ['app_name', 'Northwind Modern Commerce', now],
      ['app_description', 'Modern Sales & Inventory Suite', now],
      ['app_descripton', 'Modern Sales & Inventory Suite', now],
      ['initial_plugin', 'plugin_crm', now],
      ['app_title', 'Northwind Modern Commerce', now],
      ['auto_sync_interval', '0', now],
      ['version', '1.0.0', now],
      ['company_name', 'Northwind Global Corp', now],
      ['author', 'Gawkyy Studio', now],
    ];

    for (const [k, v, u] of settings) {
      this.db.run('INSERT INTO t_gaw_ext_settings (key, value, updated_at) VALUES (?, ?, ?)', [k, v, u]);
    }

    // 3. Create Sample Business Schema & Populate Data
    this.seedBusinessData();

    // 4. Seed Saved Queries
    this.seedSavedQueries();

    // 5. Seed Reports
    this.seedSavedReports();

    // 6. Seed Built-In TSX Plugins
    this.seedPlugins();

    this.notifyDatabaseReset('northwind_commerce.db');
    this.notifyChange(false);
  }

  public createDefaultDatabase(): void {
    this.createNorthwindDemoDatabase();
  }

  private seedMinimalPlugins(): void {
    if (!this.db) return;
    const now = new Date().toISOString();

    const plugins = [
      {
        id: 'plugin_hello_world',
        name: 'Hello World Starter',
        version: '1.0.0',
        enabled: 1,
        icon: 'Sparkles',
        menu_category: 'Examples',
        route: '/hello-world',
        description: 'Clean starter plugin demonstrating how to query SQLite, show notifications, and use React state in Gawkyy.',
        code: DEFAULT_HELLO_WORLD_PLUGIN_CODE,
      },
    ];

    for (const p of plugins) {
      this.db.run(
        "INSERT INTO t_gaw_ext_plugins (id, name, version, enabled, icon, menu_category, route, description, code, target_area, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'middle', ?, ?)",
        [p.id, p.name, p.version, p.enabled, p.icon, p.menu_category, p.route, p.description, p.code, now, now]
      );
    }
  }

  private seedMinimalQueries(): void {
    if (!this.db) return;
    const now = new Date().toISOString();
    this.db.run(
      'INSERT INTO t_gaw_ext_sql_queries (id, name, description, query, params, layout, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
      [
        'q_plugins_overview',
        'Plugins Registry Summary',
        'Example query extracting registered dynamic TSX plugins, system extensions, version numbers, and descriptions from the t_gaw_ext_plugins table.',
        'SELECT id, name, version, enabled, menu_category, description, updated_at FROM t_gaw_ext_plugins ORDER BY name ASC;',
        '[]',
        '{"density":"compact"}',
        now,
      ]
    );
  }

  private seedMinimalReports(companyName: string = 'None'): void {
    if (!this.db) return;
    const now = new Date().toISOString();
    const config = {
      companyName,
      reportTitle: 'Dynamic Plugins Registry Report',
      subtitle: 'Installed Extensions, TSX Modules & Status Overview',
      preparedBy: 'Gawkyy System',
      periodText: 'System Manifest',
      notes: 'This report lists all registered client-side TypeScript micro-apps and dynamic plugins compiled in this database.',
      kpiCards: [
        { id: 'kpi-p-1', title: 'Total Plugins', queryIndex: 0, valueColumn: 'id', format: 'number', subtitle: 'Registered modules' },
      ],
      tables: [
        { id: 'tb-p-1', title: 'Installed Plugins Directory', queryIndex: 0, showTotalRow: false },
      ],
    };

    this.db.run(
      'INSERT INTO t_gaw_ext_reports (id, name, description, query_id, custom_sql, config, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
      [
        'report_plugins_catalog',
        'Plugins Registry Report',
        'Sample report displaying the details and registry information of the t_gaw_ext_plugins table.',
        'q_plugins_overview',
        '',
        JSON.stringify(config),
        now,
      ]
    );
  }

  private seedBusinessData(): void {
    if (!this.db) return;

    this.db.run(`
      CREATE TABLE categories (
        id INTEGER PRIMARY KEY,
        name TEXT NOT NULL,
        description TEXT
      );

      CREATE TABLE products (
        id INTEGER PRIMARY KEY,
        name TEXT NOT NULL,
        sku TEXT UNIQUE,
        category_id INTEGER,
        unit_price REAL NOT NULL,
        units_in_stock INTEGER NOT NULL,
        reorder_level INTEGER NOT NULL,
        is_discontinued INTEGER DEFAULT 0,
        FOREIGN KEY (category_id) REFERENCES categories(id)
      );

      CREATE TABLE customers (
        id TEXT PRIMARY KEY,
        company_name TEXT NOT NULL,
        contact_name TEXT,
        contact_title TEXT,
        city TEXT,
        country TEXT,
        phone TEXT,
        credit_limit REAL DEFAULT 5000,
        status TEXT DEFAULT 'ACTIVE',
        created_at TEXT
      );

      CREATE TABLE orders (
        id TEXT PRIMARY KEY,
        customer_id TEXT NOT NULL,
        order_date TEXT NOT NULL,
        required_date TEXT,
        shipped_date TEXT,
        ship_country TEXT,
        ship_city TEXT,
        total_amount REAL NOT NULL,
        status TEXT DEFAULT 'COMPLETED',
        FOREIGN KEY (customer_id) REFERENCES customers(id)
      );

      CREATE TABLE order_items (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        order_id TEXT NOT NULL,
        product_id INTEGER NOT NULL,
        unit_price REAL NOT NULL,
        quantity INTEGER NOT NULL,
        discount REAL DEFAULT 0,
        FOREIGN KEY (order_id) REFERENCES orders(id),
        FOREIGN KEY (product_id) REFERENCES products(id)
      );
    `);

    // Insert categories
    const categories = [
      [1, 'Beverages', 'Soft drinks, coffees, teas, beers, and ales'],
      [2, 'Condiments', 'Sweet and savory sauces, relishes, spreads, and seasonings'],
      [3, 'Confections', 'Desserts, candies, and sweet breads'],
      [4, 'Dairy Products', 'Cheeses and artisanal butter'],
      [5, 'Grains & Cereals', 'Breads, crackers, pasta, and cereal'],
    ];
    for (const cat of categories) {
      this.db.run('INSERT INTO categories VALUES (?, ?, ?)', cat);
    }

    // Insert products
    const products = [
      [1, 'Chai Tea Latte Blend', 'BEV-001', 1, 18.00, 39, 10, 0],
      [2, 'Chang Artisan Beer', 'BEV-002', 1, 19.00, 17, 25, 0],
      [3, 'Aniseed Organic Syrup', 'CON-001', 2, 10.00, 13, 25, 0],
      [4, 'Chef Anton Cajun Seasoning', 'CON-002', 2, 22.00, 53, 10, 0],
      [5, 'Chef Anton Gumbo Mix', 'CON-003', 2, 21.35, 8, 20, 0],
      [6, "Grandma's Boysenberry Spread", 'CON-004', 2, 25.00, 120, 25, 0],
      [7, "Uncle Bob's Organic Dried Pears", 'CON-005', 3, 30.00, 15, 10, 0],
      [8, 'Northwoods Cranberry Sauce', 'CON-006', 2, 40.00, 6, 15, 0],
      [9, 'Mishi Kobe A5 Beef Jerky', 'CON-007', 3, 97.00, 29, 30, 0],
      [10, 'Ikura Alaskan Salmon Caviar', 'BEV-003', 1, 31.00, 31, 0, 0],
      [11, 'Queso Cabrales Blue', 'DAI-001', 4, 21.00, 22, 30, 0],
      [12, 'Queso Manchego La Pastora', 'DAI-002', 4, 38.00, 86, 20, 0],
      [13, 'Konbu Dried Kelp Strips', 'CON-008', 2, 6.00, 24, 5, 0],
      [14, 'Tofu Fresh Organic Silk', 'CON-009', 2, 23.25, 35, 10, 0],
      [15, 'Genen Shouyu Low Sodium Soy', 'CON-010', 2, 15.50, 39, 5, 0],
      [16, 'Pavlova Australian Meringue', 'CON-011', 3, 17.45, 29, 10, 0],
      [17, 'Alice Springs Lamb Cuts', 'CON-012', 3, 39.00, 0, 10, 1],
      [18, 'Carnarvon Tiger Prawns', 'BEV-004', 1, 62.50, 42, 15, 0],
      [19, 'Teatime Crisp Biscuits', 'CON-013', 3, 9.20, 25, 10, 0],
      [20, "Sir Rodney's Marmalade", 'CON-014', 3, 81.00, 40, 15, 0],
      [21, 'Gustaf Knäckebröd Rye Crisp', 'GRA-001', 5, 21.00, 104, 25, 0],
      [22, 'Tunnbröd Soft Flatbread', 'GRA-002', 5, 9.00, 61, 15, 0],
    ];
    for (const prod of products) {
      this.db.run('INSERT INTO products VALUES (?, ?, ?, ?, ?, ?, ?, ?)', prod);
    }

    // Insert customers
    const customers = [
      ['ALFKI', 'Alfreds Futterkiste', 'Maria Anders', 'Sales Representative', 'Berlin', 'Germany', '030-0074321', 15000, 'ACTIVE', '2025-01-10'],
      ['ANATR', 'Ana Trujillo Emparedados', 'Ana Trujillo', 'Owner', 'México D.F.', 'Mexico', '(5) 555-4729', 8000, 'ACTIVE', '2025-01-15'],
      ['ANTON', 'Antonio Moreno Taquería', 'Antonio Moreno', 'Owner', 'México D.F.', 'Mexico', '(5) 555-3932', 12000, 'VIP', '2025-01-20'],
      ['AROUT', 'Around the Horn', 'Thomas Hardy', 'Sales Representative', 'London', 'UK', '(171) 555-7788', 25000, 'ACTIVE', '2025-01-22'],
      ['BERGS', 'Berglunds snabbköp', 'Christina Berglund', 'Order Administrator', 'Luleå', 'Sweden', '0921-12 34 65', 18000, 'ACTIVE', '2025-02-01'],
      ['BLAUS', 'Blauer See Delikatessen', 'Hanna Moos', 'Sales Representative', 'Mannheim', 'Germany', '0621-08460', 10000, 'HOLD', '2025-02-05'],
      ['BLONP', 'Blondel père et fils', 'Frédérique Citeaux', 'Marketing Manager', 'Strasbourg', 'France', '88.60.15.31', 22000, 'ACTIVE', '2025-02-12'],
      ['BOLID', 'Bólido Comidas preparadas', 'Martín Sommer', 'Owner', 'Madrid', 'Spain', '(91) 555 22 82', 14000, 'ACTIVE', '2025-02-18'],
      ['BONAP', 'Bon app\'', 'Laurence Lebihan', 'Owner', 'Marseille', 'France', '91.24.45.40', 35000, 'VIP', '2025-03-01'],
      ['BOTTM', 'Bottom-Dollar Markets', 'Elizabeth Lincoln', 'Accounting Manager', 'Tsawwassen', 'Canada', '(604) 555-4729', 28000, 'ACTIVE', '2025-03-05'],
      ['BSBEV', 'B\'s Beverages', 'Victoria Ashworth', 'Sales Representative', 'London', 'UK', '(171) 555-1212', 11000, 'ACTIVE', '2025-03-10'],
      ['CACTU', 'Cactus Comidas para llevar', 'Patricio Simpson', 'Sales Agent', 'Buenos Aires', 'Argentina', '(1) 135-5555', 7500, 'ACTIVE', '2025-03-14'],
      ['COMMI', 'Comércio Mineiro', 'Pedro Afonso', 'Sales Associate', 'São Paulo', 'Brazil', '(11) 555-7640', 9500, 'HOLD', '2025-03-20'],
      ['CONSH', 'Consolidated Holdings', 'Elizabeth Brown', 'Sales Representative', 'London', 'UK', '(171) 555-2282', 40000, 'VIP', '2025-03-25'],
      ['DRACD', 'Drachenblut Delikatessen', 'Sven Ottlieb', 'Order Administrator', 'Aachen', 'Germany', '0241-039123', 19000, 'ACTIVE', '2025-04-02'],
    ];
    for (const cust of customers) {
      this.db.run('INSERT INTO customers VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)', cust);
    }

    // Insert orders & order items
    const orders = [
      ['ORD-10248', 'ALFKI', '2026-08-04', '2026-09-01', '2026-08-16', 'Germany', 'Berlin', 440.00, 'COMPLETED'],
      ['ORD-10249', 'ANATR', '2026-08-05', '2026-09-02', '2026-08-10', 'Mexico', 'México D.F.', 1863.40, 'COMPLETED'],
      ['ORD-10250', 'ANTON', '2026-08-08', '2026-09-05', '2026-08-12', 'Mexico', 'México D.F.', 1553.00, 'COMPLETED'],
      ['ORD-10251', 'AROUT', '2026-08-08', '2026-09-05', '2026-08-15', 'UK', 'London', 654.06, 'COMPLETED'],
      ['ORD-10252', 'BERGS', '2026-08-09', '2026-09-06', '2026-08-11', 'Sweden', 'Luleå', 3597.90, 'COMPLETED'],
      ['ORD-10253', 'BLONP', '2026-08-10', '2026-08-24', '2026-08-16', 'France', 'Strasbourg', 1444.80, 'COMPLETED'],
      ['ORD-10254', 'BOLID', '2026-08-11', '2026-09-08', '2026-08-23', 'Spain', 'Madrid', 617.60, 'COMPLETED'],
      ['ORD-10255', 'BONAP', '2026-08-12', '2026-09-09', '2026-08-15', 'France', 'Marseille', 2490.50, 'COMPLETED'],
      ['ORD-10256', 'BOTTM', '2026-08-15', '2026-09-12', '2026-08-17', 'Canada', 'Tsawwassen', 517.80, 'COMPLETED'],
      ['ORD-10257', 'BSBEV', '2026-08-16', '2026-09-13', '2026-08-22', 'UK', 'London', 1119.90, 'COMPLETED'],
      ['ORD-10258', 'CACTU', '2026-08-17', '2026-09-14', '2026-08-23', 'Argentina', 'Buenos Aires', 2018.60, 'PROCESSING'],
      ['ORD-10259', 'CONSH', '2026-08-18', '2026-09-15', '2026-08-25', 'UK', 'London', 4385.20, 'PROCESSING'],
      ['ORD-10260', 'DRACD', '2026-08-19', '2026-09-16', '2026-08-29', 'Germany', 'Aachen', 1504.65, 'SHIPPED'],
      ['ORD-10261', 'ALFKI', '2026-08-20', '2026-09-17', null, 'Germany', 'Berlin', 872.00, 'PENDING'],
      ['ORD-10262', 'BONAP', '2026-08-22', '2026-09-19', null, 'France', 'Marseille', 3120.00, 'PENDING'],
    ];
    for (const ord of orders) {
      this.db.run('INSERT INTO orders VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)', ord);
    }

    const items = [
      ['ORD-10248', 1, 14.00, 12, 0],
      ['ORD-10248', 2, 9.80, 10, 0],
      ['ORD-10249', 4, 18.60, 40, 0],
      ['ORD-10249', 6, 25.00, 45, 0.05],
      ['ORD-10250', 10, 31.00, 35, 0.15],
      ['ORD-10250', 11, 21.00, 15, 0.15],
      ['ORD-10251', 13, 6.00, 6, 0.05],
      ['ORD-10251', 14, 23.25, 20, 0],
      ['ORD-10252', 9, 97.00, 25, 0.20],
      ['ORD-10252', 12, 38.00, 30, 0.05],
      ['ORD-10253', 2, 19.00, 40, 0],
      ['ORD-10254', 16, 17.45, 20, 0.10],
      ['ORD-10255', 18, 62.50, 30, 0],
      ['ORD-10256', 21, 21.00, 15, 0],
      ['ORD-10257', 3, 10.00, 20, 0],
      ['ORD-10258', 20, 81.00, 18, 0.05],
      ['ORD-10259', 18, 62.50, 50, 0.10],
      ['ORD-10260', 11, 21.00, 45, 0],
      ['ORD-10261', 1, 18.00, 24, 0],
      ['ORD-10262', 9, 97.00, 30, 0.05],
    ];
    for (const itm of items) {
      this.db.run('INSERT INTO order_items (order_id, product_id, unit_price, quantity, discount) VALUES (?, ?, ?, ?, ?)', itm);
    }
  }

  private seedSavedQueries(): void {
    if (!this.db) return;
    const queries = [
      {
        id: 'q_active_customers',
        name: 'All Active Customers',
        description: 'Complete listing of customers with verified credit limits and statuses.',
        query: `SELECT id, company_name, contact_name, contact_title, city, country, phone, credit_limit, status FROM customers ORDER BY company_name ASC;`,
      },
      {
        id: 'q_revenue_by_country',
        name: 'Revenue by Ship Country',
        description: 'Aggregated total sales volume, order count, and average order value by shipping destination.',
        query: `SELECT ship_country, COUNT(id) AS total_orders, ROUND(SUM(total_amount), 2) AS total_revenue, ROUND(AVG(total_amount), 2) AS avg_order_value FROM orders GROUP BY ship_country ORDER BY total_revenue DESC;`,
      },
      {
        id: 'q_top_products',
        name: 'Top Selling Products & Margins',
        description: 'Product velocity, total units sold, and aggregate gross revenue per SKU.',
        query: `SELECT p.name AS product_name, c.name AS category, p.unit_price, p.units_in_stock, SUM(oi.quantity) AS units_sold, ROUND(SUM(oi.quantity * oi.unit_price), 2) AS total_sales FROM order_items oi JOIN products p ON oi.product_id = p.id JOIN categories c ON p.category_id = c.id GROUP BY p.id ORDER BY total_sales DESC;`,
      },
      {
        id: 'q_low_stock',
        name: 'Low Stock Inventory Alert',
        description: 'Critical stock levels where inventory is at or below recommended reorder threshold.',
        query: `SELECT id, name, sku, units_in_stock, reorder_level, unit_price FROM products WHERE units_in_stock <= reorder_level ORDER BY units_in_stock ASC;`,
      },
      {
        id: 'q_multi_exec_overview',
        name: 'Multi-Table Executive Overview',
        description: 'Multi-part SQL query returning 3 separate analytical tables in a single transaction.',
        query: `SELECT COUNT(*) AS total_customers, (SELECT COUNT(*) FROM orders) AS total_orders, (SELECT ROUND(SUM(total_amount), 2) FROM orders) AS gross_revenue FROM customers;\n\nSELECT status, COUNT(*) AS order_count, ROUND(SUM(total_amount), 2) AS status_revenue FROM orders GROUP BY status;\n\nSELECT c.name AS category_name, COUNT(p.id) AS product_count, SUM(p.units_in_stock) AS total_inventory FROM categories c LEFT JOIN products p ON c.id = p.category_id GROUP BY c.id;`,
      },
      {
        id: 'q_plugins_overview',
        name: 'Plugins Registry Summary',
        description: 'Summary of all registered dynamic TSX plugins, system extensions, version numbers, and active status.',
        query: `SELECT id, name, version, enabled, menu_category, description, updated_at FROM t_gaw_ext_plugins ORDER BY name ASC;`,
      },
    ];

    const now = new Date().toISOString();
    for (const q of queries) {
      this.db.run(
        'INSERT INTO t_gaw_ext_sql_queries (id, name, description, query, params, layout, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
        [q.id, q.name, q.description, q.query, '{}', '{}', now]
      );
    }
  }

  private seedSavedReports(): void {
    if (!this.db) return;
    const now = new Date().toISOString();

    const execReportConfig = {
      companyName: 'Northwind Global Enterprises',
      reportTitle: 'Executive Performance & Sales Brief',
      subtitle: 'Q3 Financial Snapshot & Territory Distribution',
      preparedBy: 'GAW Analytics Engine',
      periodText: 'Trailing 90 Days',
      notes: 'All currency figures represent completed and pipeline orders recorded in local SQLite database store.',
      kpiCards: [
        { id: 'kpi-1', title: 'Gross Bookings', queryIndex: 0, valueColumn: 'gross_revenue', format: 'currency' },
        { id: 'kpi-2', title: 'Total Invoices', queryIndex: 0, valueColumn: 'total_orders', format: 'number' },
        { id: 'kpi-3', title: 'Corporate Clients', queryIndex: 0, valueColumn: 'total_customers', format: 'number' },
      ],
      charts: [
        { id: 'ch-1', title: 'Revenue Distribution by Order Status', chartType: 'bar', queryIndex: 1, labelColumn: 'status', valueColumn: 'status_revenue', color: '#2563eb' },
      ],
      tables: [
        { id: 'tb-1', title: 'Order Status Breakdown', queryIndex: 1, showTotalRow: true },
        { id: 'tb-2', title: 'Inventory Distribution by Category', queryIndex: 2, showTotalRow: true },
      ],
    };

    this.db.run(
      'INSERT INTO t_gaw_ext_reports (id, name, description, query_id, custom_sql, config, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
      [
        'report_exec_overview',
        'Executive Sales & Operations Report',
        'Publication-ready executive memo with KPI cards, revenue charts, and inventory summaries.',
        'q_multi_exec_overview',
        '',
        JSON.stringify(execReportConfig),
        now,
      ]
    );

    const inventoryReportConfig = {
      companyName: 'Northwind Supply Chain Desk',
      reportTitle: 'Warehouse Inventory & Reorder Notice',
      subtitle: 'Critical Low Stock and Discontinued Product Review',
      preparedBy: 'Operations & Fulfillment',
      periodText: 'Immediate Action Required',
      notes: 'Procurement team should execute purchase orders for all line items highlighted below.',
      kpiCards: [
        { id: 'kpi-inv-1', title: 'Critical Line Items', queryIndex: 0, valueColumn: 'id', format: 'number', subtitle: 'SKUs at or below reorder mark' },
      ],
      charts: [
        { id: 'ch-inv-1', title: 'Units in Stock by Critical SKU', chartType: 'bar', queryIndex: 0, labelColumn: 'name', valueColumn: 'units_in_stock', color: '#16a34a' },
      ],
      tables: [
        { id: 'tb-inv-1', title: 'Low Stock Item Master List', queryIndex: 0, showTotalRow: false },
      ],
    };

    this.db.run(
      'INSERT INTO t_gaw_ext_reports (id, name, description, query_id, custom_sql, config, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
      [
        'report_inventory_reorder',
        'Inventory Valuation & Reorder Notice',
        'Stock reorder report showing critical warehouse thresholds and replacement costs.',
        'q_low_stock',
        '',
        JSON.stringify(inventoryReportConfig),
        now,
      ]
    );

    const pluginsReportConfig = {
      companyName: 'Northwind Global Corp',
      reportTitle: 'Dynamic Plugins Registry Report',
      subtitle: 'Installed Extensions, TSX Modules & Status Overview',
      preparedBy: 'GAW Analytics Engine',
      periodText: 'System Manifest',
      notes: 'This report lists all registered client-side TypeScript micro-apps and dynamic plugins compiled in this database.',
      kpiCards: [
        { id: 'kpi-p-1', title: 'Total Plugins', queryIndex: 0, valueColumn: 'id', format: 'number', subtitle: 'Registered modules' },
      ],
      tables: [
        { id: 'tb-p-1', title: 'Installed Plugins Directory', queryIndex: 0, showTotalRow: false },
      ],
    };

    this.db.run(
      'INSERT INTO t_gaw_ext_reports (id, name, description, query_id, custom_sql, config, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
      [
        'report_plugins_catalog',
        'Plugins Registry Report',
        'Detailed report displaying the catalog of registered dynamic plugins.',
        'q_plugins_overview',
        '',
        JSON.stringify(pluginsReportConfig),
        now,
      ]
    );
  }

  private seedPlugins(): void {
    if (!this.db) return;
    const now = new Date().toISOString();

    const plugins = [
      {
        id: 'plugin_crm',
        name: 'Customer Directory & CRM',
        version: '1.2.0',
        enabled: 1,
        icon: 'Users',
        menu_category: 'Commercial',
        route: '/crm',
        description: 'Interactive account manager with live SQLite search, credit limit controls, and account dossier.',
        code: DEFAULT_CRM_PLUGIN_CODE,
      },
      {
        id: 'plugin_inventory',
        name: 'Inventory Valuation & Reorder Desk',
        version: '1.1.0',
        enabled: 1,
        icon: 'Boxes',
        menu_category: 'Logistics',
        route: '/inventory',
        description: 'Warehouse asset monitoring, threshold sliders, batch restock actions, and spreadsheet exports.',
        code: DEFAULT_INVENTORY_PLUGIN_CODE,
      },
      {
        id: 'plugin_executive',
        name: 'Executive Pulse & Financial Overview',
        version: '1.0.0',
        enabled: 1,
        icon: 'TrendingUp',
        menu_category: 'Analytics',
        route: '/pulse',
        description: 'High-level business telemetry, order velocity, and recent transactions view.',
        code: DEFAULT_EXECUTIVE_PLUGIN_CODE,
      },
      {
        id: 'plugin_hello_world',
        name: 'Hello World Starter',
        version: '1.0.0',
        enabled: 1,
        icon: 'Sparkles',
        menu_category: 'Examples',
        route: '/hello-world',
        description: 'Clean starter plugin demonstrating how to query SQLite, show notifications, and use React state in GAW.',
        code: DEFAULT_HELLO_WORLD_PLUGIN_CODE,
      },
    ];

    for (const p of plugins) {
      this.db.run(
        "INSERT INTO t_gaw_ext_plugins (id, name, version, enabled, icon, menu_category, route, description, code, target_area, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'middle', ?, ?)",
        [p.id, p.name, p.version, p.enabled, p.icon, p.menu_category, p.route, p.description, p.code, now, now]
      );
    }
  }

  public query(sql: string, params?: any[]): { columns: string[]; values: any[][] } {
    if (!this.db) throw new Error('Database not initialized');
    const stmt = this.db.prepare(sql);
    try {
      if (params && params.length > 0) {
        stmt.bind(params);
      }
      const values: any[][] = [];
      const columns = stmt.getColumnNames();
      while (stmt.step()) {
        values.push(stmt.get());
      }
      return { columns, values };
    } finally {
      stmt.free();
    }
  }

  public queryObjects<T = Record<string, any>>(sql: string, params?: any[]): T[] {
    const { columns, values } = this.query(sql, params);
    return values.map((row) => {
      const obj: any = {};
      columns.forEach((col, idx) => {
        obj[col] = row[idx];
      });
      return obj as T;
    });
  }

  public run(sql: string, params?: any[]): { rowsAffected: number } {
    if (!this.db) throw new Error('Database not initialized');
    this.db.run(sql, params);
    const affected = this.db.getRowsModified();
    this.notifyChange(affected > 0);
    return { rowsAffected: affected };
  }

  /**
   * Split SQL statements by semicolon (ignoring semicolons inside strings, quoted identifiers,
   * comments, and CREATE TRIGGER ... BEGIN ... END blocks) and execute each statement,
   * collecting result rows and mutation flags (including WITH/RETURNING statements).
   */
  public exec(sql: string): QueryResult[] {
    if (!this.db) throw new Error('Database not initialized');

    const statements = this.splitSqlStatements(sql);
    const results: QueryResult[] = [];

    let hasMutations = false;

    for (const stmtStr of statements) {
      const trimmed = stmtStr.trim();
      if (!trimmed) continue;

      const startTime = performance.now();
      try {
        // Strip SQL comments before classifying the statement
        const cleanForCheck = trimmed.replace(/--.*$/gm, '').replace(/\/\*[\s\S]*?\*\//g, '').trim();
        if (!cleanForCheck) continue;

        // Detect statements that return rows: SELECT, PRAGMA, EXPLAIN, WITH, or DML with RETURNING
        const returnsRows =
          /^\s*(SELECT|PRAGMA|EXPLAIN|WITH)\b/i.test(cleanForCheck) ||
          /\bRETURNING\b/i.test(cleanForCheck);

        // Detect whether a WITH / RETURNING / PRAGMA statement can also mutate database state
        const mayMutate =
          /^\s*(INSERT|UPDATE|DELETE|REPLACE|CREATE|DROP|ALTER|VACUUM|REINDEX)\b/i.test(cleanForCheck) ||
          (/^\s*WITH\b/i.test(cleanForCheck) && /\b(INSERT|UPDATE|DELETE|REPLACE)\b/i.test(cleanForCheck)) ||
          (/^\s*PRAGMA\b/i.test(cleanForCheck) && /=/.test(cleanForCheck));

        if (returnsRows) {
          const { columns, values } = this.query(trimmed);
          const execTimeMs = Math.round((performance.now() - startTime) * 100) / 100;
          const rowsAffected = mayMutate ? this.db.getRowsModified() : 0;
          if (mayMutate || rowsAffected > 0) {
            hasMutations = true;
          }
          results.push({
            columns,
            values,
            execTimeMs,
            rowsAffected: mayMutate ? rowsAffected : undefined,
            sqlQuery: trimmed,
          });
        } else {
          this.db.run(trimmed);
          const execTimeMs = Math.round((performance.now() - startTime) * 100) / 100;
          const rowsAffected = this.db.getRowsModified();
          hasMutations = true;
          results.push({
            columns: ['status', 'rows_affected'],
            values: [['Executed successfully', rowsAffected]],
            execTimeMs,
            rowsAffected,
            sqlQuery: trimmed,
          });
        }
      } catch (err: any) {
        const execTimeMs = Math.round((performance.now() - startTime) * 100) / 100;
        results.push({
          columns: ['error'],
          values: [[err.message || String(err)]],
          execTimeMs,
          sqlQuery: trimmed,
          error: err.message || String(err),
        });
      }
    }

    if (hasMutations) {
      this.notifyChange(true);
    }

    return results;
  }

  /**
   * Splits a multi-statement SQL script on top-level semicolons while respecting:
   * - Single-quoted string literals with '' escapes
   * - Double-quoted, backtick-quoted, and [bracketed] identifiers
   * - Line comments (-- ...) and block comments (/* ... *\/)
   * - CREATE TRIGGER ... BEGIN ...; END; blocks (including nested CASE ... END expressions)
   */
  private splitSqlStatements(sql: string): string[] {
    const statements: string[] = [];
    let current = '';
    let inSingleQuote = false;
    let inDoubleQuote = false;
    let inBacktick = false;
    let inBracket = false;
    let inLineComment = false;
    let inBlockComment = false;
    let triggerBlockDepth = 0;

    const isWordBoundary = (ch: string | undefined): boolean => !ch || !/[A-Za-z0-9_]/.test(ch);
    const readKeywordAt = (pos: number): string | null => {
      if (!isWordBoundary(sql[pos - 1])) return null;
      let end = pos;
      while (end < sql.length && /[A-Za-z0-9_]/.test(sql[end])) end++;
      if (end === pos) return null;
      return sql.slice(pos, end).toUpperCase();
    };
    const isCurrentCreateTrigger = (): boolean => {
      const stripped = current.replace(/--.*$/gm, '').replace(/\/\*[\s\S]*?\*\//g, '').trim();
      return /^CREATE\s+(?:TEMP(?:ORARY)?\s+)?TRIGGER\b/i.test(stripped);
    };

    for (let i = 0; i < sql.length; i++) {
      const char = sql[i];
      const nextChar = sql[i + 1] || '';

      if (inLineComment) {
        if (char === '\n') inLineComment = false;
        current += char;
        continue;
      }

      if (inBlockComment) {
        if (char === '*' && nextChar === '/') {
          inBlockComment = false;
          current += '*/';
          i++;
          continue;
        }
        current += char;
        continue;
      }

      if (inSingleQuote) {
        if (char === "'" && nextChar === "'") {
          current += "''";
          i++;
          continue;
        }
        if (char === "'") inSingleQuote = false;
        current += char;
        continue;
      }

      if (inDoubleQuote) {
        if (char === '"' && nextChar === '"') {
          current += '""';
          i++;
          continue;
        }
        if (char === '"') inDoubleQuote = false;
        current += char;
        continue;
      }

      if (inBacktick) {
        if (char === '`' && nextChar === '`') {
          current += '``';
          i++;
          continue;
        }
        if (char === '`') inBacktick = false;
        current += char;
        continue;
      }

      if (inBracket) {
        if (char === ']') inBracket = false;
        current += char;
        continue;
      }

      if (char === '-' && nextChar === '-') {
        inLineComment = true;
        current += '--';
        i++;
        continue;
      }

      if (char === '/' && nextChar === '*') {
        inBlockComment = true;
        current += '/*';
        i++;
        continue;
      }

      if (char === "'") {
        inSingleQuote = true;
        current += char;
        continue;
      }

      if (char === '"') {
        inDoubleQuote = true;
        current += char;
        continue;
      }

      if (char === '`') {
        inBacktick = true;
        current += char;
        continue;
      }

      if (char === '[') {
        inBracket = true;
        current += char;
        continue;
      }

      // Track CREATE TRIGGER ... BEGIN ... END blocks (and nested CASE ... END inside triggers)
      if (/[A-Za-z]/.test(char)) {
        const kw = readKeywordAt(i);
        if (kw === 'BEGIN' && isCurrentCreateTrigger()) {
          triggerBlockDepth++;
        } else if (kw === 'CASE' && triggerBlockDepth > 0) {
          triggerBlockDepth++;
        } else if (kw === 'END' && triggerBlockDepth > 0) {
          triggerBlockDepth--;
        }
      }

      if (char === ';' && triggerBlockDepth === 0) {
        if (current.trim()) {
          statements.push(current.trim());
        }
        current = '';
        continue;
      }

      current += char;
    }

    if (current.trim()) {
      statements.push(current.trim());
    }

    return statements;
  }

  public getSchema(): TableSchema[] {
    if (!this.db) return [];
    try {
      const tablesResult = this.query(
        "SELECT name, type FROM sqlite_master WHERE type IN ('table', 'view') AND name NOT LIKE 'sqlite_%' ORDER BY name ASC;"
      );

      const schemas: TableSchema[] = [];
      const GAWKYY_SYSTEM_TABLES = new Set([
        't_gaw_settings',
        't_gaw_plugins',
        't_gaw_sql_queries',
        't_gaw_reports',
        't_gaw_ext_settings',
        't_gaw_ext_plugins',
        't_gaw_ext_sql_queries',
        't_gaw_ext_reports',
        't_settings',
        't_plugins',
        't_sql_queries',
        't_reports',
      ]);

      for (const row of tablesResult.values) {
        const name = String(row[0]);
        const type = (row[1] === 'view' ? 'view' : 'table') as 'table' | 'view';
        const isSystem = this.isSystemTable(name);

        // Column info via PRAGMA (identifier safely double-quote escaped)
        const colRes = this.query(`PRAGMA table_info(${SQLiteEngine.quoteIdent(name)});`);
        const columns: ColumnInfo[] = colRes.values.map((c) => ({
          cid: Number(c[0]),
          name: String(c[1]),
          type: String(c[2] || 'TEXT'),
          notnull: Number(c[3]),
          dflt_value: c[4],
          pk: Number(c[5]),
        }));

        schemas.push({
          name,
          type,
          columns,
          isSystem,
        });
      }

      return schemas;
    } catch (err) {
      console.error('getSchema error:', err);
      return [];
    }
  }

  private cachedByteSize: number = 0;

  public getByteSize(): number {
    if (this.cachedByteSize > 0) return this.cachedByteSize;
    if (!this.db) return 0;
    try {
      const bin = this.db.export();
      this.cachedByteSize = bin.byteLength;
      return this.cachedByteSize;
    } catch {
      return 0;
    }
  }

  public exportBinary(): Uint8Array {
    if (!this.db) throw new Error('Database not initialized');
    const bin = this.db.export();
    this.cachedByteSize = bin.byteLength;
    return bin;
  }

  public loadBinary(
    data: Uint8Array,
    dbName?: string,
    options?: { preserveExternalBinding?: boolean }
  ): void {
    if (!this.sqlJs) throw new Error('SQL.js not initialized');

    // Validate the incoming SQLite binary BEFORE closing the active database so a corrupt
    // or non-SQLite file never leaves the user with a closed/dead active database.
    let nextDb: Database | null = null;
    try {
      nextDb = new this.sqlJs.Database(data);
      nextDb.exec('SELECT count(*) FROM sqlite_master;');
    } catch (err) {
      if (nextDb) {
        try {
          nextDb.close();
        } catch {
          // ignore
        }
      }
      throw new Error(
        `Unable to open SQLite database${dbName ? ` "${dbName}"` : ''}: the file is not a valid SQLite database or is corrupted.`
      );
    }

    if (this.db) {
      try {
        this.db.close();
      } catch (e) {
        // ignore
      }
    }

    PluginEngine.clearCache();
    this.cachedByteSize = data.byteLength;
    this.db = nextDb;
    if (dbName) {
      this.activeDbName = dbName;
    }
    // Always refresh built-in system plugins from the current app bundle and purge legacy embedded copies
    this.resetSystemPlugins();
    this.ensureSystemTables();
    if (!options?.preserveExternalBinding) {
      this.notifyDatabaseReset(this.activeDbName);
    }
    this.notifyChange(false);
  }

  public getSysTableName(baseName: 'plugins' | 'reports' | 'settings' | 'sql_queries'): string {
    const extName = `t_gaw_ext_${baseName}`;
    const mainName = `t_gaw_${baseName}`;
    if (this.tableExists(extName)) return extName;
    return mainName;
  }

  private tableExists(tableName: string): boolean {
    if (!this.db) return false;
    try {
      const res = this.query("SELECT name FROM sqlite_master WHERE type = 'table' AND name = ?;", [tableName]);
      return res.values.length > 0;
    } catch {
      return false;
    }
  }

  /**
   * Checks whether a given table contains a specific column using PRAGMA table_info.
   * Used during legacy table migrations so missing optional columns (like target_area)
   * default safely instead of failing the migration.
   */
  private tableHasColumn(tableName: string, columnName: string): boolean {
    if (!this.db) return false;
    try {
      const res = this.query(`PRAGMA table_info(${SQLiteEngine.quoteIdent(tableName)});`);
      return res.values.some((row) => String(row[1]).toLowerCase() === columnName.toLowerCase());
    } catch {
      return false;
    }
  }

  private ensureSystemTables(): void {
    if (!this.db) return;
    try {
      this.db.run('BEGIN TRANSACTION;');

      // 1. Create external system config tables using t_gaw_ext_ prefix
      this.db.run(`
        CREATE TABLE IF NOT EXISTS t_gaw_ext_settings (key TEXT PRIMARY KEY, value TEXT, updated_at TEXT);
        CREATE TABLE IF NOT EXISTS t_gaw_ext_plugins (id TEXT PRIMARY KEY, name TEXT, version TEXT, enabled INTEGER, icon TEXT, menu_category TEXT, route TEXT, description TEXT, code TEXT, target_area TEXT DEFAULT 'middle', created_at TEXT, updated_at TEXT);
        CREATE TABLE IF NOT EXISTS t_gaw_ext_sql_queries (id TEXT PRIMARY KEY, name TEXT, description TEXT, query TEXT, params TEXT, layout TEXT, created_at TEXT);
        CREATE TABLE IF NOT EXISTS t_gaw_ext_reports (id TEXT PRIMARY KEY, name TEXT, description TEXT, query_id TEXT, custom_sql TEXT, config TEXT, created_at TEXT);
      `);

      if (!this.tableHasColumn('t_gaw_ext_plugins', 'target_area')) {
        try {
          this.db.run("ALTER TABLE t_gaw_ext_plugins ADD COLUMN target_area TEXT DEFAULT 'middle';");
        } catch (e) {
          console.warn('Could not add target_area column to t_gaw_ext_plugins:', e);
        }
      }

      // 2. Migration: Copy any legacy t_gaw_* or t_* rows to t_gaw_ext_* tables and remove non-ext tables
      try {
        if (this.tableExists('t_gaw_settings')) {
          this.db.run('INSERT OR IGNORE INTO t_gaw_ext_settings SELECT * FROM t_gaw_settings;');
          this.db.run('DROP TABLE IF EXISTS t_gaw_settings;');
        }
        if (this.tableExists('t_settings')) {
          this.db.run('INSERT OR IGNORE INTO t_gaw_ext_settings SELECT * FROM t_settings;');
          this.db.run('DROP TABLE IF EXISTS t_settings;');
        }
      } catch (e) {
        console.warn('Legacy settings table migration warning:', e);
      }

      try {
        if (this.tableExists('t_gaw_plugins')) {
          // Older databases (including pre-v1.55 Northwind/Minimal templates) lack target_area on t_gaw_plugins
          const targetAreaExpr = this.tableHasColumn('t_gaw_plugins', 'target_area')
            ? "COALESCE(target_area, 'middle')"
            : "'middle'";
          this.db.run(
            `INSERT OR IGNORE INTO t_gaw_ext_plugins (id, name, version, enabled, icon, menu_category, route, description, code, target_area, created_at, updated_at) SELECT id, name, version, enabled, icon, menu_category, route, description, code, ${targetAreaExpr}, created_at, updated_at FROM t_gaw_plugins;`
          );
          this.db.run('DROP TABLE IF EXISTS t_gaw_plugins;');
        }
        if (this.tableExists('t_plugins')) {
          const targetAreaExpr = this.tableHasColumn('t_plugins', 'target_area')
            ? "COALESCE(target_area, 'middle')"
            : "'middle'";
          this.db.run(
            `INSERT OR IGNORE INTO t_gaw_ext_plugins (id, name, version, enabled, icon, menu_category, route, description, code, target_area, created_at, updated_at) SELECT id, name, version, enabled, icon, menu_category, route, description, code, ${targetAreaExpr}, created_at, updated_at FROM t_plugins;`
          );
          this.db.run('DROP TABLE IF EXISTS t_plugins;');
        }
      } catch (e) {
        console.warn('Legacy plugins table migration warning:', e);
      }

      try {
        if (this.tableExists('t_gaw_sql_queries')) {
          this.db.run('INSERT OR IGNORE INTO t_gaw_ext_sql_queries SELECT * FROM t_gaw_sql_queries;');
          this.db.run('DROP TABLE IF EXISTS t_gaw_sql_queries;');
        }
        if (this.tableExists('t_sql_queries')) {
          this.db.run('INSERT OR IGNORE INTO t_gaw_ext_sql_queries SELECT * FROM t_sql_queries;');
          this.db.run('DROP TABLE IF EXISTS t_sql_queries;');
        }
        // Keep bundled sample query working after migrating t_gaw_plugins -> t_gaw_ext_plugins
        this.db.run(
          "UPDATE t_gaw_ext_sql_queries SET query = REPLACE(query, 'FROM t_gaw_plugins', 'FROM t_gaw_ext_plugins') WHERE id = 'q_plugins_overview' AND query LIKE '%FROM t_gaw_plugins%';"
        );
      } catch (e) {
        console.warn('Legacy queries table migration warning:', e);
      }

      try {
        if (this.tableExists('t_gaw_reports')) {
          this.db.run('INSERT OR IGNORE INTO t_gaw_ext_reports SELECT * FROM t_gaw_reports;');
          this.db.run('DROP TABLE IF EXISTS t_gaw_reports;');
        }
        if (this.tableExists('t_reports')) {
          this.db.run('INSERT OR IGNORE INTO t_gaw_ext_reports SELECT * FROM t_reports;');
          this.db.run('DROP TABLE IF EXISTS t_reports;');
        }
      } catch (e) {
        console.warn('Legacy reports table migration warning:', e);
      }

      // Automatically purge any older/deprecated embedded system plugins from opened databases
      // so Gawkyy always serves the latest built-in system plugins fresh from memory
      const allSystemIds = [
        ...Array.from(SYSTEM_PLUGIN_IDS),
        ...Array.from(DEPRECATED_SYSTEM_PLUGIN_IDS),
      ];
      if (allSystemIds.length > 0) {
        const placeholders = allSystemIds.map(() => '?').join(', ');
        this.db.run(`DELETE FROM t_gaw_ext_plugins WHERE id IN (${placeholders});`, allSystemIds);
      }

      // Migrate legacy initial_plugin setting if it pointed to the removed Dropbox plugin
      this.db.run(
        "UPDATE t_gaw_ext_settings SET value = 'plugin_clockie_h2' WHERE key = 'initial_plugin' AND value = 'plugin_dropbox_sync';"
      );

      // Ensure default settings exist
      const now = new Date().toISOString();
      this.db.run(
        "INSERT OR IGNORE INTO t_gaw_ext_settings (key, value, updated_at) VALUES ('app_name', 'New App', ?), ('app_description', '', ?), ('app_descripton', '', ?), ('initial_plugin', 'main', ?);",
        [now, now, now, now]
      );

      const checkStarter = this.db.exec("SELECT id FROM t_gaw_ext_plugins WHERE id = 'plugin_hello_world';");
      if (!checkStarter || checkStarter.length === 0 || !checkStarter[0].values || checkStarter[0].values.length === 0) {
        this.db.run(
          'INSERT OR IGNORE INTO t_gaw_ext_plugins (id, name, version, enabled, icon, menu_category, route, description, code, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
          [
            'plugin_hello_world',
            'Hello World Starter',
            '1.0.0',
            1,
            'Sparkles',
            'Examples',
            '/hello-world',
            'Clean starter plugin demonstrating how to query SQLite, show notifications, and use React state in GAW.',
            DEFAULT_HELLO_WORLD_PLUGIN_CODE,
            now,
            now,
          ]
        );
      }

      this.db.run('COMMIT;');
    } catch (err) {
      try {
        this.db.run('ROLLBACK;');
      } catch (_) {}
      console.error('ensureSystemTables error:', err);
    }
  }

  public getPlugins(): PluginRecord[] {
    const sysList = Array.from(this.systemPlugins.values());
    try {
      const tbl = this.getSysTableName('plugins');
      const userList = this.queryObjects<PluginRecord>(`SELECT * FROM ${tbl} ORDER BY name ASC;`)
        .filter((p) => !SYSTEM_PLUGIN_IDS.has(p.id) && !DEPRECATED_SYSTEM_PLUGIN_IDS.has(p.id))
        .map((p) => ({
          ...p,
          target_area: p.target_area || (p as any).targetArea || 'middle',
          targetArea: p.target_area || (p as any).targetArea || 'middle',
          is_system: false,
          isSystem: false,
        }));
      return [...sysList, ...userList];
    } catch (e) {
      return sysList;
    }
  }

  public setPluginEnabled(pluginId: string, enabled: boolean): void {
    if (SYSTEM_PLUGIN_IDS.has(pluginId)) {
      if (
        (pluginId === 'plugin_manager' ||
          pluginId === 'plugin_local_storage' ||
          pluginId === 'plugin_clockie_h2' ||
          pluginId === 'plugin_file_manager' ||
          pluginId === 'plugin_database_management') &&
        !enabled
      ) {
        console.warn('Cannot disable core system plugin:', pluginId);
        return;
      }
      const sys = this.systemPlugins.get(pluginId);
      if (sys) {
        sys.enabled = enabled ? 1 : 0;
        this.notifyChange(false);
      }
      return;
    }
    if (!this.db) return;
    const tbl = this.getSysTableName('plugins');
    this.run(`UPDATE ${tbl} SET enabled = ?, updated_at = ? WHERE id = ?;`, [
      enabled ? 1 : 0,
      new Date().toISOString(),
      pluginId,
    ]);
  }

  public deletePlugin(pluginId: string): void {
    if (SYSTEM_PLUGIN_IDS.has(pluginId)) {
      console.warn('Cannot delete core system plugin:', pluginId);
      return;
    }
    if (!this.db) return;
    const tbl = this.getSysTableName('plugins');
    this.run(`DELETE FROM ${tbl} WHERE id = ?;`, [pluginId]);
  }

  public setPluginTargetArea(pluginId: string, area: string): void {
    const validArea = ['top', 'bottom', 'left', 'right', 'middle', 'not_shown'].includes(area) ? area : 'middle';
    if (SYSTEM_PLUGIN_IDS.has(pluginId)) {
      const sys = this.systemPlugins.get(pluginId);
      if (sys) {
        sys.target_area = validArea;
        sys.targetArea = validArea;
        this.notifyChange(false);
      }
      return;
    }
    if (!this.db) return;
    const tbl = this.getSysTableName('plugins');
    if (!this.tableHasColumn(tbl, 'target_area')) {
      try {
        this.db.run(`ALTER TABLE ${tbl} ADD COLUMN target_area TEXT DEFAULT 'middle';`);
      } catch (e) {}
    }
    this.run(`UPDATE ${tbl} SET target_area = ?, updated_at = ? WHERE id = ?;`, [
      validArea,
      new Date().toISOString(),
      pluginId,
    ]);
  }

  public savePlugin(plugin: Partial<PluginRecord> & { id: string; name: string; code: string }): void {
    if (SYSTEM_PLUGIN_IDS.has(plugin.id)) {
      const existing = this.systemPlugins.get(plugin.id);
      if (existing) {
        this.systemPlugins.set(plugin.id, {
          ...existing,
          ...plugin,
          updated_at: new Date().toISOString(),
          is_system: true,
          isSystem: true,
        });
      }
      this.notifyChange(false);
      return;
    }

    if (!this.db) return;
    const tbl = this.getSysTableName('plugins');
    const now = new Date().toISOString();
    const existing = this.queryObjects<PluginRecord>(`SELECT * FROM ${tbl} WHERE id = ? LIMIT 1;`, [plugin.id]);
    if (existing && existing.length > 0) {
      this.run(
        `UPDATE ${tbl} SET
           name = ?,
           version = ?,
           enabled = ?,
           icon = ?,
           menu_category = ?,
           route = ?,
           description = ?,
           code = ?,
           target_area = ?,
           updated_at = ?
         WHERE id = ?;`,
        [
          plugin.name || existing[0].name,
          plugin.version || existing[0].version || '1.0.0',
          plugin.enabled !== undefined ? (plugin.enabled ? 1 : 0) : existing[0].enabled,
          plugin.icon || existing[0].icon || 'Puzzle',
          plugin.menu_category || existing[0].menu_category || 'Custom',
          plugin.route || existing[0].route || ('/' + plugin.id),
          plugin.description || existing[0].description || '',
          plugin.code,
          plugin.target_area || plugin.targetArea || existing[0].target_area || 'middle',
          now,
          plugin.id,
        ]
      );
    } else {
      this.run(
        `INSERT INTO ${tbl} (id, name, version, enabled, icon, menu_category, route, description, code, target_area, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?);`,
        [
          plugin.id,
          plugin.name,
          plugin.version || '1.0.0',
          plugin.enabled !== undefined ? (plugin.enabled ? 1 : 0) : 1,
          plugin.icon || 'Puzzle',
          plugin.menu_category || 'Custom',
          plugin.route || ('/' + plugin.id),
          plugin.description || '',
          plugin.code,
          plugin.target_area || plugin.targetArea || 'middle',
          now,
          now,
        ]
      );
    }
  }

  public getSavedQueries(): SavedQuery[] {
    try {
      const tbl = this.getSysTableName('sql_queries');
      return this.queryObjects<SavedQuery>(`SELECT * FROM ${tbl} ORDER BY name ASC;`);
    } catch (e) {
      return [];
    }
  }

  public getSavedReports(): SavedReport[] {
    try {
      const tbl = this.getSysTableName('reports');
      return this.queryObjects<SavedReport>(`SELECT * FROM ${tbl} ORDER BY name ASC;`);
    } catch (e) {
      return [];
    }
  }

  public getSetting(key: string, defaultValue: string = ''): string {
    try {
      const tbl = this.getSysTableName('settings');
      const res = this.queryObjects<{ value: string }>(`SELECT value FROM ${tbl} WHERE key = ? LIMIT 1;`, [key]);
      return res.length > 0 ? res[0].value : defaultValue;
    } catch (e) {
      return defaultValue;
    }
  }

  public setSetting(key: string, value: string): void {
    if (!this.db) return;
    try {
      const now = new Date().toISOString();
      const tbl = this.getSysTableName('settings');
      // Route through this.run() so dirty-state tracking and cachedByteSize invalidation stay in sync
      this.run(`INSERT OR REPLACE INTO ${tbl} (key, value, updated_at) VALUES (?, ?, ?);`, [key, value, now]);
    } catch (e) {
      console.error('setSetting error:', e);
    }
  }

  public isSystemTable(tableName: string): boolean {
    const GAWKYY_SYSTEM_TABLES = new Set([
      't_gaw_settings',
      't_gaw_plugins',
      't_gaw_sql_queries',
      't_gaw_reports',
      't_gaw_ext_settings',
      't_gaw_ext_plugins',
      't_gaw_ext_sql_queries',
      't_gaw_ext_reports',
      't_settings',
      't_plugins',
      't_sql_queries',
      't_reports',
    ]);
    const lower = tableName.toLowerCase();
    return (
      GAWKYY_SYSTEM_TABLES.has(lower) ||
      lower.startsWith('sqlite_') ||
      lower.startsWith('t_gaw_') ||
      lower.startsWith('v_gaw_')
    );
  }

  /**
   * Escapes a SQLite identifier for safe use inside double quotes (RFC / SQLite quoting rule:
   * double any embedded double-quote character).
   */
  private escapeIdentifier(name: string): string {
    return name.replace(/"/g, '""');
  }

  /**
   * Builds a URL-friendly slug from a display name (used for component routes and IDs).
   */
  private slugifyName(name: string, separator: '-' | '_' = '-'): string {
    const cleaned = name
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, separator)
      .replace(new RegExp(`^${separator}+|${separator}+$`, 'g'), '');
    return cleaned || 'item';
  }

  /**
   * Validates a proposed SQLite user table or view name.
   * Ensures clean SQLite identifiers and prevents colliding with protected system prefixes.
   */
  public validateSqlObjectName(
    proposedName: string,
    options?: { allowExistingName?: string }
  ): { valid: boolean; error?: string } {
    const trimmed = proposedName.trim();
    if (!trimmed) {
      return { valid: false, error: 'Name cannot be empty.' };
    }
    if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(trimmed)) {
      return {
        valid: false,
        error: 'SQLite table and view names must start with a letter or underscore and contain only letters, numbers, and underscores.',
      };
    }
    if (this.isSystemTable(trimmed)) {
      return {
        valid: false,
        error: 'Names starting with "t_gaw_", "v_gaw_", or "sqlite_" (and reserved system names) cannot be used for user tables or views.',
      };
    }

    const existingSchema = this.getSchema();
    const allowLower = options?.allowExistingName?.toLowerCase();
    const duplicate = existingSchema.find(
      (item) =>
        item.name.toLowerCase() === trimmed.toLowerCase() &&
        item.name.toLowerCase() !== allowLower
    );
    if (duplicate) {
      return {
        valid: false,
        error: `A ${duplicate.type} named "${duplicate.name}" already exists in this database.`,
      };
    }
    return { valid: true };
  }

  /**
   * Scans saved queries, saved reports, and other SQLite views for whole-word mentions of a
   * table or view name so the Rename dialog can warn the user before committing a rename.
   */
  public findSqlObjectReferences(objectName: string): {
    queries: string[];
    reports: string[];
    views: string[];
  } {
    const trimmed = objectName.trim();
    if (!trimmed || !this.db) {
      return { queries: [], reports: [], views: [] };
    }

    const escaped = trimmed.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const pattern = new RegExp(`(?<![A-Za-z0-9_])${escaped}(?![A-Za-z0-9_])`, 'i');

    const queries = this.getSavedQueries()
      .filter((q) => pattern.test(q.query || ''))
      .map((q) => q.name);

    const reports = this.getSavedReports()
      .filter((r) => {
        const cfg = typeof r.config === 'string' ? r.config : JSON.stringify(r.config || '');
        return pattern.test(r.custom_sql || '') || pattern.test(cfg);
      })
      .map((r) => r.name);

    const views: string[] = [];
    try {
      const res = this.query(
        "SELECT name, sql FROM sqlite_master WHERE type = 'view' AND name != ?;",
        [trimmed]
      );
      for (const row of res.values) {
        const viewName = String(row[0] || '');
        const viewSql = String(row[1] || '');
        if (viewName && pattern.test(viewSql)) {
          views.push(viewName);
        }
      }
    } catch {
      // ignore read errors on sqlite_master
    }

    return { queries, reports, views };
  }

  /**
   * Rewrites the object name inside a CREATE TABLE or CREATE VIEW DDL statement header while
   * preserving column definitions, constraints, primary keys, defaults, and SELECT bodies.
   */
  private rewriteCreateDdlName(
    ddl: string,
    kind: 'table' | 'view',
    newName: string
  ): string {
    const keyword = kind === 'view' ? 'VIEW' : 'TABLE';
    // Match optional TEMP/TEMPORARY, optional IF NOT EXISTS, optional schema qualifier, and
    // quoted ("...", `...`, [...]) or unquoted object name at the start of the CREATE statement.
    const headerRegex = new RegExp(
      `^(\\s*CREATE\\s+(?:TEMP(?:ORARY)?\\s+)?${keyword}\\s+(?:IF\\s+NOT\\s+EXISTS\\s+)?)(?:(?:"[^"]+"|\`[^\`]+\`|\\[[^\\]]+\\]|[A-Za-z_][A-Za-z0-9_]*)\\s*\\.\\s*)?(?:"(?:""|[^"])+"|\`(?:\`\`|[^\`])+\`|\\[[^\\]]+\\]|[A-Za-z_][A-Za-z0-9_]*)`,
      'i'
    );
    const quotedNew = `"${this.escapeIdentifier(newName)}"`;
    if (!headerRegex.test(ddl)) {
      throw new Error(`Unable to parse original CREATE ${keyword} statement.`);
    }
    return ddl.replace(headerRegex, `$1${quotedNew}`);
  }

  /**
   * Renames a user SQLite table in-place via ALTER TABLE ... RENAME TO ...
   * Blocks system tables to protect Gawkyy metadata integrity.
   */
  public renameTable(oldName: string, newName: string): void {
    if (!this.db) throw new Error('Database not initialized.');
    if (this.isSystemTable(oldName)) {
      throw new Error(`System table "${oldName}" cannot be renamed.`);
    }
    const cleanNew = newName.trim();
    if (cleanNew === oldName) return;

    const validation = this.validateSqlObjectName(cleanNew, { allowExistingName: oldName });
    if (!validation.valid) {
      throw new Error(validation.error || 'Invalid table name.');
    }

    const oldEsc = this.escapeIdentifier(oldName);
    const newEsc = this.escapeIdentifier(cleanNew);
    this.run(`ALTER TABLE "${oldEsc}" RENAME TO "${newEsc}";`);
    this.notifyChange(true);
  }

  /**
   * Creates a brand-new user copy of any table (user or system) by cloning its CREATE TABLE DDL
   * (preserving primary keys, defaults, and column constraints) and optionally copying all rows.
   */
  public duplicateTable(
    sourceName: string,
    newName: string,
    copyData: boolean = true
  ): { rowCount: number } {
    if (!this.db) throw new Error('Database not initialized.');
    const cleanNew = newName.trim();
    const validation = this.validateSqlObjectName(cleanNew);
    if (!validation.valid) {
      throw new Error(validation.error || 'Invalid table name.');
    }

    const ddlRes = this.query(
      "SELECT sql FROM sqlite_master WHERE type = 'table' AND name = ? LIMIT 1;",
      [sourceName]
    );
    const originalDdl =
      ddlRes.values.length > 0 && ddlRes.values[0][0] ? String(ddlRes.values[0][0]).trim() : '';
    if (!originalDdl) {
      throw new Error(`Source table "${sourceName}" was not found.`);
    }

    const createCopySql = this.rewriteCreateDdlName(originalDdl, 'table', cleanNew);
    const srcEsc = this.escapeIdentifier(sourceName);
    const dstEsc = this.escapeIdentifier(cleanNew);

    // Fetch column names so INSERT INTO ... (cols) SELECT (cols) FROM ... stays exact
    const colInfo = this.query(`PRAGMA table_info("${srcEsc}");`);
    const colNames = colInfo.values.map((c) => `"${this.escapeIdentifier(String(c[1]))}"`);

    let rowCount = 0;
    this.db.run('BEGIN TRANSACTION;');
    try {
      this.db.run(createCopySql);
      if (copyData && colNames.length > 0) {
        const colList = colNames.join(', ');
        this.db.run(`INSERT INTO "${dstEsc}" (${colList}) SELECT ${colList} FROM "${srcEsc}";`);
        const countRes = this.db.exec(`SELECT COUNT(*) FROM "${dstEsc}";`);
        rowCount = Number(countRes[0]?.values?.[0]?.[0] || 0);
      }
      this.db.run('COMMIT;');
    } catch (err) {
      try {
        this.db.run('ROLLBACK;');
      } catch {
        // ignore rollback error
      }
      throw err;
    }

    this.notifyChange(true);
    return { rowCount };
  }

  /**
   * Renames a user SQLite view atomically inside a transaction (since SQLite has no ALTER VIEW RENAME).
   * Creates the new view first so any SQL error rolls back safely without dropping the original view.
   */
  public renameView(oldName: string, newName: string): void {
    if (!this.db) throw new Error('Database not initialized.');
    if (this.isSystemTable(oldName)) {
      throw new Error(`System view "${oldName}" cannot be renamed.`);
    }
    const cleanNew = newName.trim();
    if (cleanNew === oldName) return;

    const validation = this.validateSqlObjectName(cleanNew, { allowExistingName: oldName });
    if (!validation.valid) {
      throw new Error(validation.error || 'Invalid view name.');
    }

    const ddlRes = this.query(
      "SELECT sql FROM sqlite_master WHERE type = 'view' AND name = ? LIMIT 1;",
      [oldName]
    );
    const originalDdl =
      ddlRes.values.length > 0 && ddlRes.values[0][0] ? String(ddlRes.values[0][0]).trim() : '';
    if (!originalDdl) {
      throw new Error(`Source view "${oldName}" was not found.`);
    }

    const createRenamedSql = this.rewriteCreateDdlName(originalDdl, 'view', cleanNew);
    const oldEsc = this.escapeIdentifier(oldName);

    this.db.run('BEGIN TRANSACTION;');
    try {
      this.db.run(createRenamedSql);
      this.db.run(`DROP VIEW "${oldEsc}";`);
      this.db.run('COMMIT;');
    } catch (err) {
      try {
        this.db.run('ROLLBACK;');
      } catch {
        // ignore rollback error
      }
      throw err;
    }

    this.notifyChange(true);
  }

  /**
   * Creates a brand-new user copy of any SQLite view (user or system) under a new name,
   * leaving the original view untouched.
   */
  public duplicateView(sourceName: string, newName: string): void {
    if (!this.db) throw new Error('Database not initialized.');
    const cleanNew = newName.trim();
    const validation = this.validateSqlObjectName(cleanNew);
    if (!validation.valid) {
      throw new Error(validation.error || 'Invalid view name.');
    }

    const ddlRes = this.query(
      "SELECT sql FROM sqlite_master WHERE type = 'view' AND name = ? LIMIT 1;",
      [sourceName]
    );
    const originalDdl =
      ddlRes.values.length > 0 && ddlRes.values[0][0] ? String(ddlRes.values[0][0]).trim() : '';
    if (!originalDdl) {
      throw new Error(`Source view "${sourceName}" was not found.`);
    }

    const createCopySql = this.rewriteCreateDdlName(originalDdl, 'view', cleanNew);
    this.run(createCopySql);
    this.notifyChange(true);
  }

  /**
   * Renames a user component in-place while preserving its internal ID so React Components Manager,
   * startup settings (initial_plugin), and internal links keep working automatically.
   * Updates the component's route only if it still matches the auto-generated slug of the old name.
   */
  public renamePlugin(pluginId: string, newName: string): PluginRecord {
    if (!this.db) throw new Error('Database not initialized.');
    if (SYSTEM_PLUGIN_IDS.has(pluginId)) {
      throw new Error('System components cannot be renamed. Use Save As to create a user copy.');
    }

    const cleanNew = newName.trim().replace(/\.(tsx|ts|jsx|js)$/i, '');
    if (!cleanNew) {
      throw new Error('Component name cannot be empty.');
    }

    const allPlugins = this.getPlugins();
    const existing = allPlugins.find((p) => p.id === pluginId);
    if (!existing) {
      throw new Error('Component not found in database.');
    }

    const duplicate = allPlugins.find(
      (p) => p.id !== pluginId && (p.name || '').trim().toLowerCase() === cleanNew.toLowerCase()
    );
    if (duplicate) {
      throw new Error(`A component named "${duplicate.name}" already exists.`);
    }

    // Preserve any custom route the user configured; only update default auto-generated routes.
    const oldDefaultRoute = `/${this.slugifyName(existing.name || '', '-')}`;
    const legacyIdRoute = `/${existing.id}`;
    let nextRoute = existing.route || oldDefaultRoute;
    if (!existing.route || existing.route === oldDefaultRoute || existing.route === legacyIdRoute) {
      const candidateBase = `/${this.slugifyName(cleanNew, '-')}`;
      let candidate = candidateBase;
      let suffix = 2;
      const usedRoutes = new Set(
        allPlugins.filter((p) => p.id !== pluginId).map((p) => (p.route || '').toLowerCase())
      );
      while (usedRoutes.has(candidate.toLowerCase())) {
        candidate = `${candidateBase}-${suffix++}`;
      }
      nextRoute = candidate;
    }

    const tbl = this.getSysTableName('plugins');
    const now = new Date().toISOString();
    this.run(`UPDATE ${tbl} SET name = ?, route = ?, updated_at = ? WHERE id = ?;`, [
      cleanNew,
      nextRoute,
      now,
      pluginId,
    ]);
    this.notifyChange(true);

    return {
      ...existing,
      name: cleanNew,
      route: nextRoute,
      updated_at: now,
    };
  }

  /**
   * Creates a brand-new user copy of any component (including System components) with a fresh ID,
   * fresh route, and Custom category so it is immediately editable while leaving the original untouched.
   */
  public duplicatePlugin(
    sourcePluginId: string | undefined,
    options: { name: string; description?: string; code?: string }
  ): PluginRecord {
    if (!this.db) throw new Error('Database not initialized.');
    const cleanNew = options.name.trim().replace(/\.(tsx|ts|jsx|js)$/i, '');
    if (!cleanNew) {
      throw new Error('Component name cannot be empty.');
    }

    const allPlugins = this.getPlugins();
    const duplicate = allPlugins.find(
      (p) => (p.name || '').trim().toLowerCase() === cleanNew.toLowerCase()
    );
    if (duplicate) {
      throw new Error(`A component named "${duplicate.name}" already exists.`);
    }

    const source = sourcePluginId ? allPlugins.find((p) => p.id === sourcePluginId) : undefined;
    const slugUnderscore = this.slugifyName(cleanNew, '_');
    const newId = `plugin_${slugUnderscore}_${Date.now()}`;

    const routeBase = `/${this.slugifyName(cleanNew, '-')}`;
    let newRoute = routeBase;
    let suffix = 2;
    const usedRoutes = new Set(allPlugins.map((p) => (p.route || '').toLowerCase()));
    while (usedRoutes.has(newRoute.toLowerCase())) {
      newRoute = `${routeBase}-${suffix++}`;
    }

    const now = new Date().toISOString();
    const newRecord: PluginRecord = {
      id: newId,
      name: cleanNew,
      version: source?.version || '1.0.0',
      enabled: 1,
      icon: source?.icon || 'Puzzle',
      menu_category: 'Custom',
      route: newRoute,
      description:
        options.description !== undefined && options.description.trim() !== ''
          ? options.description.trim()
          : source?.description || `Custom component ${cleanNew}`,
      code: options.code !== undefined ? options.code : source?.code || '',
      target_area: source?.target_area || source?.targetArea || 'middle',
      targetArea: source?.target_area || source?.targetArea || 'middle',
      created_at: now,
      updated_at: now,
      is_system: false,
      isSystem: false,
    };

    this.savePlugin(newRecord);
    return newRecord;
  }

  /**
   * Renames a saved SQL query in-place while preserving its ID so linked reports keep working.
   */
  public renameQuery(queryId: string, newName: string): SavedQuery {
    if (!this.db) throw new Error('Database not initialized.');
    const cleanNew = newName.trim().replace(/\.sql$/i, '');
    if (!cleanNew) {
      throw new Error('Query name cannot be empty.');
    }

    const allQueries = this.getSavedQueries();
    const existing = allQueries.find((q) => q.id === queryId);
    if (!existing) {
      throw new Error('Saved query not found.');
    }

    const duplicate = allQueries.find(
      (q) => q.id !== queryId && (q.name || '').trim().toLowerCase() === cleanNew.toLowerCase()
    );
    if (duplicate) {
      throw new Error(`A query named "${duplicate.name}" already exists.`);
    }

    const tbl = this.getSysTableName('sql_queries');
    this.run(`UPDATE ${tbl} SET name = ? WHERE id = ?;`, [cleanNew, queryId]);
    this.notifyChange(true);

    return {
      ...existing,
      name: cleanNew,
    };
  }

  /**
   * Creates a brand-new saved SQL query copy under a new name, leaving the original untouched.
   */
  public duplicateQuery(
    sourceQueryId: string | undefined,
    options: { name: string; description?: string; query?: string }
  ): SavedQuery {
    if (!this.db) throw new Error('Database not initialized.');
    const cleanNew = options.name.trim().replace(/\.sql$/i, '');
    if (!cleanNew) {
      throw new Error('Query name cannot be empty.');
    }

    const allQueries = this.getSavedQueries();
    const duplicate = allQueries.find(
      (q) => (q.name || '').trim().toLowerCase() === cleanNew.toLowerCase()
    );
    if (duplicate) {
      throw new Error(`A query named "${duplicate.name}" already exists.`);
    }

    const source = sourceQueryId ? allQueries.find((q) => q.id === sourceQueryId) : undefined;
    const now = new Date().toISOString();
    const newQuery: SavedQuery = {
      id: `q_${this.slugifyName(cleanNew, '_')}_${Date.now()}`,
      name: cleanNew,
      description:
        options.description !== undefined && options.description.trim() !== ''
          ? options.description.trim()
          : source?.description || `Saved query ${cleanNew}`,
      query: options.query !== undefined ? options.query : source?.query || '',
      params: source?.params || '{}',
      layout: source?.layout || '{}',
      created_at: now,
    };

    this.saveQuery(newQuery);
    return newQuery;
  }

  /**
   * Renames a saved JSON report in-place while preserving its ID.
   */
  public renameReport(reportId: string, newName: string): SavedReport {
    if (!this.db) throw new Error('Database not initialized.');
    const cleanNew = newName.trim().replace(/\.json$/i, '');
    if (!cleanNew) {
      throw new Error('Report name cannot be empty.');
    }

    const allReports = this.getSavedReports();
    const existing = allReports.find((r) => r.id === reportId);
    if (!existing) {
      throw new Error('Saved report not found.');
    }

    const duplicate = allReports.find(
      (r) => r.id !== reportId && (r.name || '').trim().toLowerCase() === cleanNew.toLowerCase()
    );
    if (duplicate) {
      throw new Error(`A report named "${duplicate.name}" already exists.`);
    }

    const tbl = this.getSysTableName('reports');
    this.run(`UPDATE ${tbl} SET name = ? WHERE id = ?;`, [cleanNew, reportId]);
    this.notifyChange(true);

    return {
      ...existing,
      name: cleanNew,
    };
  }

  /**
   * Creates a brand-new copy of a saved report under a new name, leaving the original untouched.
   */
  public duplicateReport(
    sourceReportId: string | undefined,
    options: { name: string; description?: string; rawJson?: string }
  ): SavedReport {
    if (!this.db) throw new Error('Database not initialized.');
    const cleanNew = options.name.trim().replace(/\.json$/i, '');
    if (!cleanNew) {
      throw new Error('Report name cannot be empty.');
    }

    const allReports = this.getSavedReports();
    const duplicate = allReports.find(
      (r) => (r.name || '').trim().toLowerCase() === cleanNew.toLowerCase()
    );
    if (duplicate) {
      throw new Error(`A report named "${duplicate.name}" already exists.`);
    }

    const source = sourceReportId ? allReports.find((r) => r.id === sourceReportId) : undefined;
    let parsedFromEditor: any = null;
    if (options.rawJson && options.rawJson.trim()) {
      try {
        parsedFromEditor = JSON.parse(options.rawJson);
      } catch {
        parsedFromEditor = null;
      }
    }

    const now = new Date().toISOString();
    const newId = `r_${this.slugifyName(cleanNew, '_')}_${Date.now()}`;
    const resolvedConfig =
      parsedFromEditor && parsedFromEditor.config !== undefined
        ? typeof parsedFromEditor.config === 'string'
          ? parsedFromEditor.config
          : JSON.stringify(parsedFromEditor.config)
        : source
        ? typeof source.config === 'string'
          ? source.config
          : JSON.stringify(source.config || {})
        : '{}';

    const newReport: SavedReport = {
      id: newId,
      name: cleanNew,
      description:
        options.description !== undefined && options.description.trim() !== ''
          ? options.description.trim()
          : parsedFromEditor?.description || source?.description || `Report ${cleanNew}`,
      query_id: parsedFromEditor?.query_id ?? source?.query_id ?? '',
      custom_sql: parsedFromEditor?.custom_sql ?? source?.custom_sql ?? '',
      config: resolvedConfig,
      created_at: now,
    };

    this.saveReport(newReport);
    return newReport;
  }

  public getTableDDL(tableName: string): string {
    if (!this.db) return '';
    try {
      const res = this.query("SELECT sql FROM sqlite_master WHERE (type='table' OR type='view') AND name = ?;", [tableName]);
      if (res.values.length > 0 && res.values[0][0]) {
        return String(res.values[0][0]);
      }
    } catch (e) {
      console.error('getTableDDL error:', e);
    }
    return `-- Table schema definition for "${tableName}" not found.`;
  }

  public getRecreateTableSQL(tableName: string): string {
    const qTable = SQLiteEngine.quoteIdent(tableName);
    if (!this.db) return `DROP TABLE IF EXISTS ${qTable};\n\nCREATE TABLE ${qTable} (\n  "id" TEXT PRIMARY KEY\n);\n`;
    try {
      const res = this.query("SELECT type, sql FROM sqlite_master WHERE (type='table' OR type='view') AND name = ?;", [tableName]);
      let createDdl = '';
      let isView = false;
      if (res.values.length > 0 && res.values[0][1]) {
        if (res.values[0][0] === 'view') isView = true;
        createDdl = String(res.values[0][1]).trim();
      } else {
        const colRes = this.query(`PRAGMA table_info(${qTable});`);
        if (colRes.values.length > 0) {
          const colDefs = colRes.values.map((col: any[]) => {
            const name = col[1];
            const type = col[2] || 'TEXT';
            const notNull = col[3] ? ' NOT NULL' : '';
            const dflt = col[4] !== null && col[4] !== undefined ? ` DEFAULT ${col[4]}` : '';
            const pk = col[5] ? ' PRIMARY KEY' : '';
            return `  ${SQLiteEngine.quoteIdent(name)} ${type}${pk}${notNull}${dflt}`;
          });
          createDdl = `CREATE TABLE ${qTable} (\n${colDefs.join(',\n')}\n);`;
        } else {
          createDdl = `CREATE TABLE IF NOT EXISTS ${qTable} (\n  "id" TEXT PRIMARY KEY\n);`;
        }
      }
      if (!createDdl.endsWith(';')) {
        createDdl += ';';
      }
      return `DROP ${isView ? 'VIEW' : 'TABLE'} IF EXISTS ${qTable};\n\n${createDdl}\n`;
    } catch (e) {
      console.error('getRecreateTableSQL error:', e);
      return `DROP TABLE IF EXISTS ${qTable};\n\nCREATE TABLE ${qTable} (\n  "id" TEXT PRIMARY KEY\n);\n`;
    }
  }

  public getTableIDEScript(tableName: string): string {
    const qTable = SQLiteEngine.quoteIdent(tableName);
    const isSystem = this.isSystemTable(tableName);
    let createSql = '';
    let isView = false;
    try {
      const res = this.query("SELECT type, sql FROM sqlite_master WHERE (type='table' OR type='view') AND name = ?;", [tableName]);
      if (res.values.length > 0 && res.values[0][1]) {
        if (res.values[0][0] === 'view') isView = true;
        createSql = String(res.values[0][1]).trim();
      } else {
        const colRes = this.query(`PRAGMA table_info(${qTable});`);
        if (colRes.values.length > 0) {
          const colDefs = colRes.values.map((col: any[]) => {
            const name = col[1];
            const type = col[2] || 'TEXT';
            const notNull = col[3] ? ' NOT NULL' : '';
            const dflt = col[4] !== null && col[4] !== undefined ? ` DEFAULT ${col[4]}` : '';
            const pk = col[5] ? ' PRIMARY KEY' : '';
            return `  ${SQLiteEngine.quoteIdent(name)} ${type}${pk}${notNull}${dflt}`;
          });
          createSql = `CREATE TABLE ${qTable} (\n${colDefs.join(',\n')}\n);`;
        } else {
          createSql = `CREATE TABLE IF NOT EXISTS ${qTable} (\n  "id" TEXT PRIMARY KEY\n);`;
        }
      }
    } catch (e) {
      createSql = `CREATE TABLE ${qTable} (\n  "id" TEXT PRIMARY KEY\n);`;
    }
    if (!createSql.endsWith(';')) {
      createSql += ';';
    }

    const commentLines = (text: string): string => {
      return text
        .split('\n')
        .map((line) => (line.trim().length > 0 ? `-- ${line}` : '--'))
        .join('\n');
    };

    // User views hold no stored data (only a saved SELECT definition), so open them
    // directly editable without leading "-- " comments; Ctrl+S updates the view in place.
    if (isView && !isSystem) {
      const viewHeader = [
        '-- ==============================================================================',
        `-- View definition: "${tableName}"`,
        '-- ==============================================================================',
        '-- • Edit the CREATE VIEW SQL below and press Ctrl+S to update this view in SQLite.',
        '-- • Press Ctrl+Shift+K to switch to the view data grid inside the IDE.',
        '-- • Use File → Rename… or File → Save As… to rename or duplicate this view.',
        '-- ==============================================================================',
      ];
      return `${viewHeader.join('\n')}\n\n${createSql}\n`;
    }

    const objectKind = isView ? 'View' : 'Table';
    const header = [
      '-- ==============================================================================',
      `-- ${objectKind} schema definition: "${tableName}"`,
      '-- ==============================================================================',
      '-- All SQL statements below are commented out by default with "-- " to prevent',
      '-- unintended modifications or execution.',
      '--',
      '-- How to use this editor:',
      '-- • Press Ctrl+/ to toggle comments ON or OFF for any selected lines.',
      `-- • Press Ctrl+Shift+K to switch to the ${isView ? 'view' : 'table'} data grid inside the IDE without running any SQL.`,
      '-- • Click the Save icon to save this SQL as a new user query in Queries.',
      `-- • Note: The Run icon is disabled in ${isView ? 'View' : 'Table'} view to protect your database.`,
    ];

    if (isSystem) {
      header.push(
        '--',
        `-- Warning: "${tableName}" is an internal system ${isView ? 'view' : 'table'}!`,
        `-- Changing, dropping, or altering this ${isView ? 'view' : 'table'} could cause the program to stop`,
        '-- working or behave erratically!'
      );
    }
    header.push('-- ==============================================================================');

    const qBackup = SQLiteEngine.quoteIdent(`${tableName}_backup`);
    const dropStatement = `-- DROP ${isView ? 'VIEW' : 'TABLE'} IF EXISTS ${qTable};`;
    const createStatement = commentLines(createSql);
    const alterStatement = isView
      ? [
          `-- To modify or recreate this view:`,
          `-- DROP VIEW IF EXISTS ${qTable};`,
          `-- ${createSql}`,
        ].join('\n')
      : [
          `-- ALTER TABLE ${qTable} ADD COLUMN "new_column" TEXT;`,
          '--',
          `-- ALTER TABLE ${qTable} RENAME TO ${qBackup};`,
        ].join('\n');

    return `${header.join('\n')}\n\n${dropStatement}\n\n${createStatement}\n\n${alterStatement}\n`;
  }

  /**
   * Atomically updates an existing SQLite view inside a transaction.
   * If the edited SQL contains a syntax error or fails to create a view, the transaction
   * is rolled back so the original view definition remains intact.
   *
   * Reference: https://www.sqlite.org/lang_createview.html
   * Reference: https://www.sqlite.org/lang_transaction.html
   */
  public updateViewInPlace(
    existingViewName: string,
    sqlScript: string
  ): { ok: boolean; viewName: string; error?: string } {
    if (!this.db) {
      return { ok: false, viewName: existingViewName, error: 'Database is not initialized.' };
    }

    // Strip SQL comments to verify the script contains an active CREATE VIEW statement
    const strippedSql = sqlScript
      .replace(/--.*$/gm, '')
      .replace(/\/\*[\s\S]*?\*\//g, '')
      .trim();

    if (!/\bCREATE\s+(?:TEMP(?:ORARY)?\s+)?VIEW\b/i.test(strippedSql)) {
      return {
        ok: false,
        viewName: existingViewName,
        error: 'The view editor must contain an active CREATE VIEW statement.',
      };
    }

    // Snapshot all existing view names so we can detect if the user renamed the view in SQL
    const existingViewsRes = this.query(`SELECT name FROM sqlite_master WHERE type = 'view';`);
    const existingViewNames = new Set(existingViewsRes.values.map((r) => String(r[0])));

    const escapedOldName = existingViewName.replace(/"/g, '""');
    const statements = this.splitSqlStatements(sqlScript)
      .map((s) => s.trim())
      .filter((s) => {
        const clean = s.replace(/--.*$/gm, '').replace(/\/\*[\s\S]*?\*\//g, '').trim();
        return clean.length > 0;
      });

    try {
      this.db.run('BEGIN TRANSACTION;');
      this.db.run(`DROP VIEW IF EXISTS "${escapedOldName}";`);

      for (const stmt of statements) {
        this.db.run(stmt);
      }

      // Verify that either the original view name was recreated or a new view name was created
      const afterViewsRes = this.query(`SELECT name FROM sqlite_master WHERE type = 'view';`);
      const afterViewNames = afterViewsRes.values.map((r) => String(r[0]));
      let resultViewName = existingViewName;

      if (afterViewNames.some((n) => n.toLowerCase() === existingViewName.toLowerCase())) {
        resultViewName =
          afterViewNames.find((n) => n.toLowerCase() === existingViewName.toLowerCase()) ||
          existingViewName;
      } else {
        const newlyCreated = afterViewNames.find((n) => !existingViewNames.has(n));
        if (newlyCreated) {
          resultViewName = newlyCreated;
        } else {
          throw new Error('The executed SQL did not create a view.');
        }
      }

      this.db.run('COMMIT;');
      this.notifyChange(true);
      return { ok: true, viewName: resultViewName };
    } catch (err: any) {
      try {
        this.db.run('ROLLBACK;');
      } catch {
        // Ignore rollback error if transaction was already closed by SQLite
      }
      return {
        ok: false,
        viewName: existingViewName,
        error: err?.message || 'Failed to update view definition.',
      };
    }
  }

  public getTableDropScript(tableName: string): string {
    let isView = false;
    const isSystem = this.isSystemTable(tableName);
    try {
      const res = this.query("SELECT type FROM sqlite_master WHERE (type='table' OR type='view') AND name = ?;", [tableName]);
      if (res.values.length > 0 && res.values[0][0] === 'view') {
        isView = true;
      }
    } catch (e) {}

    const objectKindLabel = isView ? 'View' : 'Table';
    const qTable = SQLiteEngine.quoteIdent(tableName);
    const header = [
      '-- ==============================================================================',
      `-- ${objectKindLabel} Deletion Template: ${qTable}`,
      '-- ==============================================================================',
      `-- To permanently delete/drop this ${isView ? 'view' : 'table'} from the database:`,
      '-- 1. Highlight all text below (or press Ctrl+A to select all).',
      '-- 2. Press Ctrl+/ to uncomment the DROP statement.',
      '-- 3. Click the Save icon to save this as a new query and move to it in Queries.',
      '-- 4. Click the Run icon or press Ctrl+Enter (or Ctrl+Shift+K) in the query to execute the drop.',
    ];

    if (isSystem) {
      header.push(
        '--',
        `-- Warning: ${qTable} is a protected system ${isView ? 'view' : 'table'}!`,
        `-- Dropping this ${isView ? 'view' : 'table'} could cause the program to stop working or behave erratically!`
      );
    }
    header.push('-- ==============================================================================');

    const dropStatement = `-- DROP ${isView ? 'VIEW' : 'TABLE'} IF EXISTS ${qTable};`;
    return `${header.join('\n')}\n\n${dropStatement}\n`;
  }

  public deleteTable(tableName: string): void {
    if (!this.db) throw new Error('Database not initialized');
    if (this.isSystemTable(tableName)) {
      throw new Error(`Cannot delete system table: ${tableName}`);
    }
    let isView = false;
    try {
      const res = this.query("SELECT type FROM sqlite_master WHERE (type='table' OR type='view') AND name = ?;", [tableName]);
      if (res.values.length > 0 && res.values[0][0] === 'view') {
        isView = true;
      }
    } catch (e) {}

    const qTable = SQLiteEngine.quoteIdent(tableName);
    // Execute DDL directly and emit a single user-mutation notification (sqlite3_changes() is 0 for DROP DDL)
    if (isView) {
      this.db.run(`DROP VIEW IF EXISTS ${qTable};`);
    } else {
      this.db.run(`DROP TABLE IF EXISTS ${qTable};`);
    }
    this.notifyChange(true);
  }

  public saveQuery(savedQuery: SavedQuery): void {
    if (!this.db) return;
    const now = new Date().toISOString();
    const tbl = this.getSysTableName('sql_queries');
    const existing = this.queryObjects<SavedQuery>(`SELECT * FROM ${tbl} WHERE id = ? LIMIT 1;`, [savedQuery.id]);
    if (existing && existing.length > 0) {
      this.run(
        `UPDATE ${tbl} SET name = ?, description = ?, query = ?, params = ?, layout = ? WHERE id = ?;`,
        [
          savedQuery.name || existing[0].name,
          savedQuery.description || existing[0].description || '',
          savedQuery.query,
          savedQuery.params || existing[0].params || '{}',
          savedQuery.layout || existing[0].layout || '{}',
          savedQuery.id,
        ]
      );
    } else {
      this.run(
        `INSERT INTO ${tbl} (id, name, description, query, params, layout, created_at) VALUES (?, ?, ?, ?, ?, ?, ?);`,
        [
          savedQuery.id,
          savedQuery.name,
          savedQuery.description || '',
          savedQuery.query,
          savedQuery.params || '{}',
          savedQuery.layout || '{}',
          savedQuery.created_at || now,
        ]
      );
    }
  }

  public deleteQuery(id: string): void {
    const tbl = this.getSysTableName('sql_queries');
    this.run(`DELETE FROM ${tbl} WHERE id = ?;`, [id]);
  }

  public deleteReport(id: string): void {
    const tbl = this.getSysTableName('reports');
    this.run(`DELETE FROM ${tbl} WHERE id = ?;`, [id]);
  }

  public saveReport(report: SavedReport): void {
    const now = new Date().toISOString();
    const tbl = this.getSysTableName('reports');
    this.run(
      `INSERT OR REPLACE INTO ${tbl} (id, name, description, query_id, custom_sql, config, created_at) VALUES (?, ?, ?, ?, ?, ?, ?);`,
      [
        report.id,
        report.name,
        report.description || '',
        report.query_id || '',
        report.custom_sql || '',
        typeof report.config === 'string' ? report.config : JSON.stringify(report.config),
        report.created_at || now,
      ]
    );
  }

  /**
   * Accurate type-aware equality helper for SQLite cell values (null, numbers, strings, Uint8Array blobs).
   */
  private static sqlValuesEqual(a: any, b: any): boolean {
    if (a === b) return true;
    if (a == null || b == null) return false;
    if (a instanceof Uint8Array && b instanceof Uint8Array) {
      if (a.byteLength !== b.byteLength) return false;
      for (let i = 0; i < a.byteLength; i++) {
        if (a[i] !== b[i]) return false;
      }
      return true;
    }
    return false;
  }

  /**
   * Builds a deterministic serialized key for a row so keyless/composite-key tables can be
   * checked for exact equality without silently dropping concurrent differences.
   */
  private static serializeRowForComparison(row: any[]): string {
    return JSON.stringify(
      row.map((cell) => {
        if (cell === null || cell === undefined) return { t: 'null' };
        if (cell instanceof Uint8Array) {
          let hex = '';
          for (let i = 0; i < cell.byteLength; i++) {
            hex += cell[i].toString(16).padStart(2, '0');
          }
          return { t: 'blob', v: hex };
        }
        return { t: typeof cell, v: cell };
      })
    );
  }

  public attemptReconcile(externalBinary: Uint8Array): { success: boolean; message?: string } {
    if (!this.sqlJs || !this.db) {
      return { success: false, message: 'SQLite engine not ready' };
    }

    try {
      const extDb = new this.sqlJs.Database(externalBinary);

      // 1. Get tables from external and internal
      const extTablesRes = extDb.exec("SELECT name, sql FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%';");
      const intTablesRes = this.db.exec("SELECT name, sql FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%';");

      const extTableMap = new Map<string, string>();
      if (extTablesRes.length > 0 && extTablesRes[0].values) {
        for (const row of extTablesRes[0].values) {
          extTableMap.set(row[0] as string, row[1] as string);
        }
      }

      const intTableMap = new Map<string, string>();
      if (intTablesRes.length > 0 && intTablesRes[0].values) {
        for (const row of intTablesRes[0].values) {
          intTableMap.set(row[0] as string, row[1] as string);
        }
      }

      // Check for any conflicting schemas on shared tables
      for (const [tblName] of extTableMap.entries()) {
        if (intTableMap.has(tblName)) {
          const qTbl = SQLiteEngine.quoteIdent(tblName);
          const extCols = extDb.exec(`PRAGMA table_info(${qTbl});`);
          const intCols = this.db.exec(`PRAGMA table_info(${qTbl});`);
          const extColNames = (extCols[0]?.values || []).map((r) => r[1] as string);
          const intColNames = (intCols[0]?.values || []).map((r) => r[1] as string);

          if (extColNames.sort().join(',') !== intColNames.sort().join(',')) {
            extDb.close();
            return {
              success: false,
              message: `Table "${tblName}" has conflicting column structures between internal and external files.`,
            };
          }
        }
      }

      // 2. Begin transaction in internal database to merge non-conflicting records
      this.db.run('BEGIN TRANSACTION;');

      try {
        // A. Import any tables present in externalDb but missing in internalDb
        for (const [tblName, createSql] of extTableMap.entries()) {
          if (!intTableMap.has(tblName)) {
            const qTbl = SQLiteEngine.quoteIdent(tblName);
            this.db.run(createSql);
            const rows = extDb.exec(`SELECT * FROM ${qTbl};`);
            if (rows.length > 0 && rows[0].values) {
              const cols = rows[0].columns.map((c) => SQLiteEngine.quoteIdent(c)).join(', ');
              const placeholders = rows[0].columns.map(() => '?').join(', ');
              const insertStmt = this.db.prepare(`INSERT INTO ${qTbl} (${cols}) VALUES (${placeholders});`);
              for (const v of rows[0].values) {
                insertStmt.run(v);
              }
              insertStmt.free();
            }
          }
        }

        // B. Reconcile shared tables (system config tables and user tables)
        for (const [tblName] of extTableMap.entries()) {
          if (intTableMap.has(tblName)) {
            const qTbl = SQLiteEngine.quoteIdent(tblName);
            const pkInfo = this.db.exec(`PRAGMA table_info(${qTbl});`);
            const pks = (pkInfo[0]?.values || []).filter((r) => Number(r[5]) > 0).map((r) => r[1] as string);

            if (pks.length === 1) {
              const pkCol = pks[0];
              const qPkCol = SQLiteEngine.quoteIdent(pkCol);
              const extRows = extDb.exec(`SELECT * FROM ${qTbl};`);
              if (extRows.length > 0 && extRows[0].values) {
                const colNames = extRows[0].columns;
                const pkIdx = colNames.indexOf(pkCol);
                const selectCols = colNames.map((c) => SQLiteEngine.quoteIdent(c)).join(', ');

                for (const extRow of extRows[0].values) {
                  const pkVal = extRow[pkIdx];
                  const existing = this.db.exec(`SELECT ${selectCols} FROM ${qTbl} WHERE ${qPkCol} = ?;`, [pkVal]);
                  if (existing.length === 0 || existing[0].values.length === 0) {
                    const placeholders = colNames.map(() => '?').join(', ');
                    const stmt = this.db.prepare(`INSERT INTO ${qTbl} (${selectCols}) VALUES (${placeholders});`);
                    stmt.run(extRow);
                    stmt.free();
                  } else {
                    const intRow = existing[0].values[0];
                    const differs = colNames.some((_, i) => !SQLiteEngine.sqlValuesEqual(intRow[i], extRow[i]));
                    if (differs) {
                      const updatedIdx = colNames.indexOf('updated_at');
                      if (updatedIdx !== -1 && extRow[updatedIdx] != null && intRow[updatedIdx] != null) {
                        const extUp = String(extRow[updatedIdx]);
                        const intUp = String(intRow[updatedIdx]);
                        if (extUp > intUp) {
                          const sets = colNames.map((c) => `${SQLiteEngine.quoteIdent(c)} = ?`).join(', ');
                          const stmt = this.db.prepare(`UPDATE ${qTbl} SET ${sets} WHERE ${qPkCol} = ?;`);
                          stmt.run([...extRow, pkVal]);
                          stmt.free();
                        }
                      } else {
                        throw new Error(`Conflicting modifications detected for key "${pkVal}" in table "${tblName}".`);
                      }
                    }
                  }
                }
              }
            } else {
              // For tables with composite primary keys or no primary key, verify whether the rows are
              // identical; if they differ, abort automatic merge so the user gets the Conflict Dialog.
              const colNames = (pkInfo[0]?.values || []).map((r) => r[1] as string).sort();
              const selectCols = colNames.map((c) => SQLiteEngine.quoteIdent(c)).join(', ');
              const extRes = extDb.exec(`SELECT ${selectCols} FROM ${qTbl};`);
              const intRes = this.db.exec(`SELECT ${selectCols} FROM ${qTbl};`);
              const extSerialized = (extRes[0]?.values || [])
                .map((r) => SQLiteEngine.serializeRowForComparison(r))
                .sort();
              const intSerialized = (intRes[0]?.values || [])
                .map((r) => SQLiteEngine.serializeRowForComparison(r))
                .sort();
              const sameRows =
                extSerialized.length === intSerialized.length &&
                extSerialized.every((rowStr, idx) => rowStr === intSerialized[idx]);

              if (!sameRows) {
                throw new Error(
                  `Table "${tblName}" does not have a single primary key and has differing rows that require manual conflict resolution.`
                );
              }
            }
          }
        }

        this.db.run('COMMIT;');
        extDb.close();
        this.cachedByteSize = 0;
        this.notifyChange(false);
        return { success: true };
      } catch (err: any) {
        try {
          this.db.run('ROLLBACK;');
        } catch (_) {}
        extDb.close();
        return {
          success: false,
          message: err.message || 'Conflicting changes could not be automatically reconciled.',
        };
      }
    } catch (e: any) {
      return { success: false, message: e.message || 'Failed to read external database for reconciliation.' };
    }
  }
}

