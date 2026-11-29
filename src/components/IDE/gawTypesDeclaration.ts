/**
 * Official Documentation:
 * - Monaco Editor TypeScript Extra Libs: https://microsoft.github.io/monaco-editor/typedoc/interfaces/languages.typescript.LanguageServiceDefaults.html
 */

export const GAW_TYPES_DECLARATION = `
/**
 * Generic Application Wrapper (Gawkyy) Plugin API Definitions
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
  /** Open a SQL query in the IDE */
  openQuery: (sql: string) => void;
  /** Open data in the embedded interactive spreadsheet */
  openSpreadsheet: (data: { columns: string[]; values: any[][] }, sheetName?: string) => void;
  /** Open a publication report by ID */
  openReport: (reportId: string) => void;
  /** Open a dynamic plugin view by ID */
  openPlugin: (pluginId: string) => void;
}

export interface GAWEventBusApi {
  /** Subscribe to internal application events ('db_changed', etc.) */
  on: (event: string, callback: (...args: any[]) => void) => () => void;
  /** Emit an internal application event */
  emit: (event: string, ...args: any[]) => void;
}

export interface GAWBridgeApi {
  /** Get current Clockie H2 Bridge v1.6 connection, drives, and active observed file state */
  getState: () => any;
  /** Subscribe to Clockie H2 state changes */
  subscribe: (listener: (state: any) => void) => () => void;
  /** Reconnect to Clockie H2 extension */
  reconnect: () => Promise<boolean>;
  /** Switch drive root and return the top-level folder tree */
  switchDriveRoot: (provider: H2Provider, maxDepth?: number) => Promise<any>;
  /** List a folder on any connected drive ('pcloud' | 'gdrive' | 'dropbox' | 'local') */
  listFolder: (opts?: { provider?: H2Provider | 'all'; driveRoot?: boolean; basePath?: string; maxDepth?: number }) => Promise<any>;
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
  /** Delete a file or folder (moves to trash by default unless permanent: true) */
  deleteItem: (opts: { provider: H2Provider; itemType?: 'file' | 'folder'; relativePath: string; driveRoot?: boolean; fileId?: string; folderId?: string; permanent?: boolean }) => Promise<any>;
  /** Subscribe to live file change push events via Clockie H2 v1.6 */
  observeFile: (opts: { provider: H2Provider; relativePath: string; driveRoot?: boolean; fileId?: string; pollIntervalMs?: number; debounceMs?: number }) => Promise<any>;
  /** Subscribe to live folder change push events via Clockie H2 v1.6 */
  observeFolder: (opts: { provider: H2Provider; relativePath?: string; driveRoot?: boolean; folderId?: string; recursive?: boolean }) => Promise<any>;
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
  /** Clockie H2 Extension Bridge v1.6 (pCloud, Google Drive, Dropbox, Local) */
  bridge: GAWBridgeApi;
  /** Active UI color scheme ('vs-dark' or 'vs-light') */
  theme: 'vs-dark' | 'vs-light';
  /** IDE Keyboard Shortcuts inspection and customization API */
  shortcuts?: any;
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
