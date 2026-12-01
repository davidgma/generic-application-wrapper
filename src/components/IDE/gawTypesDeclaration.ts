/**
 * Official Documentation:
 * - Monaco Editor TypeScript Extra Libs: https://microsoft.github.io/monaco-editor/typedoc/interfaces/languages.typescript.LanguageServiceDefaults.html
 * - TypeScript Handbook (Global Augmentation & Declaration Merging): https://www.typescriptlang.org/docs/handbook/declaration-merging.html#global-augmentation
 */

export const GAW_TYPES_DECLARATION = `
/**
 * Generic Application Wrapper (Gawkyy) Plugin API & Runtime Global Definitions.
 * Injected into the Monaco IDE TypeScript/JavaScript language services so components
 * get accurate IntelliSense and zero false-positive errors on Gawkyy APIs and globals.
 */

export interface ColumnInfo {
  cid: number;
  name: string;
  type: string;
  notnull: number;
  dflt_value: any;
  pk: number;
}

export interface TableSchema {
  name: string;
  type: 'table' | 'view';
  columns: ColumnInfo[];
  rowCount: number;
  isSystem: boolean;
}

export interface QueryResult {
  columns: string[];
  values: any[][];
  execTimeMs?: number;
  rowsAffected?: number;
  sqlQuery?: string;
  error?: string;
}

export type H2Provider = 'pcloud' | 'gdrive' | 'dropbox' | 'local';
export type H2ProviderFilter = H2Provider | 'all';

export interface PluginRecord {
  id: string;
  name: string;
  version: string;
  enabled: number;
  icon: string;
  menu_category: string;
  route: string;
  description: string;
  code: string;
  created_at?: string;
  updated_at?: string;
  is_system?: boolean;
  isSystem?: boolean;
  target_area?: 'top' | 'bottom' | 'left' | 'right' | 'middle' | 'not_shown' | string;
  targetArea?: 'top' | 'bottom' | 'left' | 'right' | 'middle' | 'not_shown' | string;
}

export interface GAWToastApi {
  /** Display a success notification */
  success: (message: string) => void;
  /** Display an error notification */
  error: (message: string) => void;
  /** Display an informational banner */
  info: (message: string) => void;
  /** Display a warning alert */
  warning: (message: string) => void;
}

export interface GAWDialogApi {
  /** Open a confirmation prompt modal, returns boolean */
  confirm: (message: string) => Promise<boolean>;
  /** Open an alert modal */
  alert: (message: string) => Promise<void>;
  /** Open a text input prompt modal */
  prompt: (message: string, defaultValue?: string) => Promise<string | null>;
}

export interface GAWDatabaseApi {
  /** Execute a SELECT query and return column names and 2D values array */
  query: (sql: string, params?: any[]) => { columns: string[]; values: any[][] };
  /** Execute a SELECT query and return an array of strongly-typed JavaScript objects */
  queryObjects: <T = Record<string, any>>(sql: string, params?: any[]) => T[];
  /** Run an INSERT, UPDATE, or DELETE statement, returns affected row count */
  run: (sql: string, params?: any[]) => { rowsAffected: number };
  /** Execute multi-statement SQL strings and return timing & results */
  exec: (sql: string) => QueryResult[];
  /** List all table names */
  getTables: () => string[];
  /** Retrieve live database schema with column types, primary keys, and row counts */
  getSchema: () => TableSchema[];
  /** Convenience method to inspect table data with optional limit */
  getTableData: (tableName: string, limit?: number) => QueryResult;
}

export interface GAWNavigationApi {
  /** Navigate to an internal route */
  navigate: (route: string) => void;
  /** Select an active view in App Mode */
  selectView?: (view: string) => void;
  /** Open a SQL query in the IDE */
  openQuery: (sql: string) => void;
  /** Open data in the embedded interactive spreadsheet */
  openSpreadsheet: (data: { columns: string[]; values: any[][] }, sheetName?: string) => void;
  /** Open a publication report by ID */
  openReport: (reportId: string) => void;
  /** Open a dynamic plugin view by ID */
  openPlugin: (pluginId: string) => void;
  /** Open a specific object in the Gawkyy IDE */
  openIDE?: (tab?: { type: 'plugin' | 'table' | 'query' | 'report' | 'sql'; id?: string; name?: string }) => void;
  /** Open AI Spec and API Reference */
  openAI?: () => void;
  /** Open Application & System Settings */
  openSettings?: () => void;
  /** Toggle or explicitly set the active UI theme */
  toggleTheme?: (forcedTheme?: 'vs-dark' | 'vs-light') => void;
  /** Switch between IDE Mode and App Mode */
  setMode?: (mode: 'ide' | 'app' | 'dev') => void;
}

export interface GAWEventBusApi {
  /** Subscribe to internal application events ('db_changed', 'theme_changed', etc.) */
  on: (event: string, callback: (...args: any[]) => void) => () => void;
  /** Emit an internal application event */
  emit: (event: string, ...args: any[]) => void;
}

export interface GAWStorageApi {
  /** Get current database file metadata and sync status */
  getMetadata: () => any;
  /** Save the active database file */
  save: () => Promise<boolean>;
  /** Save the active database file under a new filename */
  saveAs: (suggestedName?: string) => Promise<boolean>;
  /** Update the displayed database filename */
  setFileName?: (fileName: string) => void;
  /** Mark the database as having unsaved changes */
  markDirty?: () => void;
  /** Open a local SQLite database file */
  openFile: () => Promise<boolean>;
  /** Export and download the active SQLite database */
  exportDownload: (fileName?: string) => void;
  /** Set the active storage target */
  setActiveTarget: (target: any) => void;
  /** Subscribe to database storage metadata changes */
  onStatusChange: (listener: (meta: any) => void) => () => void;
}

export interface GAWBridgeApi {
  /** Get current Clockie H2 Bridge v1.6 connection, drives, and active observed file state */
  getState: () => any;
  /** Subscribe to Clockie H2 state changes */
  subscribe: (listener: (state: any) => void) => () => void;
  /** Connect to the Clockie H2 browser extension */
  connect?: () => Promise<boolean>;
  /** Reconnect to Clockie H2 extension */
  reconnect: () => Promise<boolean>;
  /** Disconnect from Clockie H2 extension */
  disconnect?: () => Promise<void>;
  /** Enable or disable debounced Clockie H2 auto-save */
  setAutoSaveEnabled?: (enabled: boolean) => void;
  /** Request folder tree from a Clockie H2 drive */
  requestTree?: (opts?: { provider?: H2ProviderFilter; driveRoot?: boolean; basePath?: string; baseFolderId?: string; maxDepth?: number }) => Promise<any>;
  /** Switch drive root and return the top-level folder tree */
  switchDriveRoot: (provider: H2Provider, maxDepth?: number) => Promise<any>;
  /** List a folder on any connected drive ('pcloud' | 'gdrive' | 'dropbox' | 'local') */
  listFolder: (opts?: { provider?: H2ProviderFilter; driveRoot?: boolean; basePath?: string; baseFolderId?: string; maxDepth?: number }) => Promise<any>;
  /** Check file metadata and revision without downloading file bytes */
  statFile: (opts: { provider: H2Provider; relativePath: string; driveRoot?: boolean; fileId?: string }) => Promise<any>;
  /** Read a UTF-8 or Base64 file from a Clockie H2 drive */
  readFile: (opts: { provider: H2Provider; relativePath: string; driveRoot?: boolean; fileId?: string; encoding?: 'utf-8' | 'base64' }) => Promise<any>;
  /** Read a binary file as Uint8Array from a Clockie H2 drive */
  readBinaryFile: (opts: { provider: H2Provider; relativePath: string; driveRoot?: boolean; fileId?: string }) => Promise<any>;
  /** Save a text or binary file with optional expectedRevision optimistic concurrency check */
  saveFile: (opts: { provider: H2Provider; relativePath: string; driveRoot?: boolean; fileId?: string; content: string; contentType?: 'text' | 'binary'; encoding?: 'utf-8' | 'base64'; mimeType?: string; expectedRevision?: string }) => Promise<any>;
  /** Save binary Uint8Array bytes to a Clockie H2 drive */
  saveBinaryFile: (opts: { provider: H2Provider; relativePath: string; driveRoot?: boolean; fileId?: string; bytes: Uint8Array; mimeType?: string; expectedRevision?: string }) => Promise<any>;
  /** Create a folder on a Clockie H2 drive */
  createFolder?: (opts: { provider: H2Provider; relativePath?: string; parentRelativePath?: string; parentFolderId?: string; folderName?: string; driveRoot?: boolean }) => Promise<any>;
  /** Delete a file on a Clockie H2 drive */
  deleteFile?: (opts: { provider: H2Provider; relativePath: string; driveRoot?: boolean; fileId?: string; permanent?: boolean }) => Promise<any>;
  /** Delete a folder on a Clockie H2 drive */
  deleteFolder?: (opts: { provider: H2Provider; relativePath: string; driveRoot?: boolean; folderId?: string; permanent?: boolean }) => Promise<any>;
  /** Delete a file or folder (moves to trash by default unless permanent: true) */
  deleteItem: (opts: { provider: H2Provider; itemType?: 'file' | 'folder'; relativePath: string; driveRoot?: boolean; fileId?: string; folderId?: string; permanent?: boolean }) => Promise<any>;
  /** Move or rename a file on a Clockie H2 drive */
  moveFile?: (opts: { provider: H2Provider; targetProvider?: H2Provider; relativePath: string; targetRelativePath?: string; targetParentPath?: string; newName?: string; driveRoot?: boolean; fileId?: string; overwrite?: boolean }) => Promise<any>;
  /** Move or rename a folder on a Clockie H2 drive */
  moveFolder?: (opts: { provider: H2Provider; targetProvider?: H2Provider; relativePath: string; targetRelativePath?: string; targetParentPath?: string; newName?: string; driveRoot?: boolean; folderId?: string; overwrite?: boolean }) => Promise<any>;
  /** Subscribe to live file change push events via Clockie H2 v1.6 */
  observeFile: (opts: { provider: H2Provider; relativePath: string; driveRoot?: boolean; fileId?: string; pollIntervalMs?: number; debounceMs?: number }) => Promise<any>;
  /** Subscribe to live folder change push events via Clockie H2 v1.6 */
  observeFolder: (opts: { provider: H2Provider; relativePath?: string; driveRoot?: boolean; folderId?: string; recursive?: boolean; pollIntervalMs?: number; debounceMs?: number }) => Promise<any>;
  /** Cancel one observation by ID or all observations */
  unobserve: (observationIdOrOptions?: string | { observationId?: string; all?: boolean }) => Promise<any>;
  /** Listen for incoming H2_FILE_CHANGED_EVENT notifications */
  onFileChanged: (handler: (event: any) => void) => () => void;
  /** Listen for incoming H2_FOLDER_CHANGED_EVENT notifications */
  onFolderChanged: (handler: (event: any) => void) => () => void;
  /** Open a SQLite database stored on any Clockie H2 drive */
  openDatabase: (opts: { provider: H2Provider; relativePath: string; driveRoot?: boolean; fileId?: string; name?: string }) => Promise<boolean>;
  /** Save the active SQLite database back to Clockie H2 with conflict protection */
  saveDatabase: () => Promise<boolean>;
  /** Save the active SQLite database to a specific Clockie H2 path */
  saveDatabaseAs?: (opts: { provider: H2Provider; relativePath: string; driveRoot?: boolean; overwrite?: boolean }) => Promise<boolean>;
}

export interface GAWPluginsApi {
  getAll: () => PluginRecord[];
  toggleEnabled: (pluginId: string, enabled: boolean) => void;
  delete: (pluginId: string) => void;
  importPlugin: (plugin: Partial<PluginRecord>) => void;
  setTargetArea: (pluginId: string, area: 'top' | 'bottom' | 'left' | 'right' | 'middle' | 'not_shown') => void;
  openInIDE: (pluginId: string, name?: string) => void;
  openAddModal: () => void;
}

export interface GAWWorkspaceApi {
  toggleSidebar: () => void;
  openSidebar: () => void;
  setSidebarOpen: (open: boolean) => void;
  isSidebarOpen: () => boolean;
  getTables?: () => TableSchema[];
  getQueries?: () => any[];
  getReports?: () => any[];
  getPlugins?: () => PluginRecord[];
  newTable?: () => void;
  newView?: () => void;
  newQuery?: () => void;
  newReport?: () => void;
  deleteObject?: (type: 'plugin' | 'table' | 'query' | 'report', id: string, name: string) => void;
  getRecentFiles: () => any[];
  addRecentFile: (item: any) => void;
  removeRecentFile: (id: string) => void;
  clearRecentFiles: () => void;
  loadNorthwindDemo: () => void;
  closeDatabase: () => Promise<void>;
  createNewDatabase?: (name?: string, title?: string, company?: string) => void;
  getSetting?: (key: string, defaultValue?: string) => string;
  setSetting?: (key: string, value: string) => void;
}

export interface GAWPreferencesApi {
  /** Capture a JSON-ready snapshot of all Gawkyy Builder Preferences */
  getSnapshot: () => any;
  /** Serialize Builder Preferences to formatted JSON */
  serializeJson: () => string;
  /** Parse and validate an imported Builder Preferences JSON string */
  parseJson: (rawText: string) => any;
  /** Apply selected sections from an imported Builder Preferences snapshot */
  applySnapshot: (data: any, selectedSections: string[]) => any;
  /** Reset selected or all Builder Preferences sections to factory defaults */
  resetToDefaults: (selectedSections?: string[]) => any;
  /** Download Builder Preferences as a .json file */
  downloadJson: (filename?: string) => string;
  /** Read App-mode panel layout dimensions stored in the SQLite database */
  getAppLayoutDimensions: () => { topHeight: number; bottomHeight: number; leftWidth: number; rightWidth: number };
  /** Persist App-mode panel layout dimensions to the SQLite database */
  setAppLayoutDimensions: (dims: { topHeight: number; bottomHeight: number; leftWidth: number; rightWidth: number }) => void;
}

export interface GAWIDEActionsApi {
  /** Returns the complete shared catalogue of IDE main menu commands */
  getCatalogue: () => any[];
  /** Loads the active multi-row toolbar layout configuration */
  getToolbarsConfig: () => any;
  /** Saves and broadcasts an updated toolbar configuration immediately */
  saveToolbarsConfig: (config: any) => any;
  /** Restores the factory default toolbar layout and broadcasts the update */
  resetToolbarsConfig: () => any;
  /** Returns a fresh copy of the factory default toolbar configuration */
  getDefaultToolbarsConfig: () => any;
  /** Invokes any catalogued IDE action by ID inside the active IDE workspace */
  executeAction: (actionId: string) => boolean;
  /** Returns curated toolbar icon colour presets */
  getColorPresets: () => any[];
}

export interface GAWRuntimePackageEntry {
  name: string;
  version: string;
  role: string;
}

export interface GAWRuntimePackageInfo {
  name: string;
  version: string;
  description: string;
  runtimeStack: GAWRuntimePackageEntry[];
  packageJson: Record<string, any>;
}

export interface GAWReferenceApi {
  /** Returns the live TypeScript declaration source (gaw.d.ts) injected into Monaco IDE */
  getGawTypesDeclaration: () => string;
  /** Returns the live Gawkyy runtime stack and package.json manifest available to components */
  getRuntimePackageInfo: () => GAWRuntimePackageInfo;
}

export interface GAWContext {
  /** Full SQLite database operations */
  db: GAWDatabaseApi;
  /** Toast alerts */
  toast: GAWToastApi;
  /** Dialog modals */
  dialog: GAWDialogApi;
  /** Navigation between IDE, grids, spreadsheet, and reports */
  navigation: GAWNavigationApi;
  /** Inter-plugin pub-sub event bus */
  eventBus: GAWEventBusApi;
  /** Local database file storage operations */
  storage?: GAWStorageApi;
  /** Clockie H2 Extension Bridge v1.6 (pCloud, Google Drive, Dropbox, Local) */
  bridge: GAWBridgeApi;
  /** Dynamic component / plugin management API */
  plugins?: GAWPluginsApi;
  /** Workspace layout, recent files, and database settings API */
  workspace?: GAWWorkspaceApi;
  /** Active UI color scheme ('vs-dark' or 'vs-light') */
  theme: 'vs-dark' | 'vs-light';
  /** Active application mode ('ide' or 'app') */
  mode?: 'ide' | 'app';
  /** Active route or view identifiers */
  activeRoute?: string;
  activeView?: string;
  appName?: string;
  appDescription?: string;
  plugin?: PluginRecord;
  /** IDE Keyboard Shortcuts inspection and customization API */
  shortcuts?: any;
  /** Builder Preferences export/import/reset & App Layout API */
  preferences?: GAWPreferencesApi;
  /** Shared IDE Main Menu Action Catalogue & Toolbar Manager API */
  ideActions?: GAWIDEActionsApi;
  /** Live Gawkyy API type definitions (gaw.d.ts) and runtime stack reference */
  reference?: GAWReferenceApi;
  /** Optional runtime handoff & UI helpers */
  [key: string]: any;
}

export interface GAWDebugLogEntry {
  id?: string | number;
  timestamp?: string;
  elapsedMs?: number;
  category?: string;
  message?: string;
  details?: any;
  [key: string]: any;
}

/**
 * Ambient global declarations for Gawkyy's browser runtime hooks and standard
 * File System Access API helpers so Monaco does not flag valid runtime globals.
 */
declare global {
  interface Window {
    /** Toggle startup and runtime performance debugging telemetry */
    __GAW_SET_DEBUGGING_ENABLED__?: (enabled: boolean) => void;
    /** In-memory startup/runtime debug log buffer populated by index.html */
    __GAW_DEBUG_LOGS__?: GAWDebugLogEntry[];
    /** Clear the in-memory debug log buffer */
    __GAW_CLEAR_DEBUG_LOGS__?: () => void;
    /** Optional global reference to the SQLiteEngine singleton for reactive listeners */
    SQLiteEngine?: {
      getInstance: () => {
        subscribe: (listener: () => void) => () => void;
        [key: string]: any;
      };
    };
    /** Browser File System Access API pickers */
    showOpenFilePicker?: (options?: any) => Promise<any[]>;
    showSaveFilePicker?: (options?: any) => Promise<any>;
  }
}

/**
 * Standard GAW Plugin Component Signature
 *
 * Example:
 * \`\`\`tsx
 * import React, { useState, useEffect } from 'react';
 *
 * export default function MyPlugin({ gaw }: { gaw: GAWContext }) {
 *   const [rows, setRows] = useState([]);
 *   useEffect(() => {
 *     const data = gaw.db.queryObjects('SELECT * FROM customers LIMIT 10;');
 *     setRows(data);
 *   }, []);
 *   return <div>Total: {rows.length}</div>;
 * }
 * \`\`\`
 */
`;
