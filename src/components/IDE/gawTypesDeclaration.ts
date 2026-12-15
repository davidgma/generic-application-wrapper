/**
 * Official Documentation:
 * - Monaco Editor TypeScript Extra Libs: https://microsoft.github.io/monaco-editor/typedoc/interfaces/languages.typescript.LanguageServiceDefaults.html
 * - TypeScript Handbook (Global Augmentation & Declaration Merging): https://www.typescriptlang.org/docs/handbook/declaration-merging.html#global-augmentation
 * - TypeScript Handbook (Type-Only Imports and Exports): https://www.typescriptlang.org/docs/handbook/release-notes/typescript-3-8.html#type-only-imports-and-exports
 * - Semantic Versioning Specification: https://semver.org/
 */
import { GAW_API_VERSION } from '../../types/plugin';

export const GAW_TYPES_DECLARATION = `
/**
 * Generic Application Wrapper (Gawkyy) Plugin API and Runtime Global Definitions.
 *
 * @apiVersion ${GAW_API_VERSION}
 *
 * Semantic API versioning (independent of Gawkyy UI release numbers):
 * - Patch (1.0.x): documentation or type accuracy fixes with no runtime API change.
 * - Minor (1.x.0): backwards-compatible additions (new methods or optional properties).
 * - Major (x.0.0): breaking API changes.
 *
 * All Gawkyy types below are declared inside \`declare global\` so components can use them
 * directly (e.g. \`GAWContext\`, \`H2Provider\`, \`H2PickedFile\`) without any import statement,
 * and are also re-exported via \`export type\` so \`import type { ... } from 'gaw'\` works too.
 */

declare global {
  interface ColumnInfo {
    cid: number;
    name: string;
    type: string;
    notnull: number;
    dflt_value: any;
    pk: number;
  }

  interface TableSchema {
    name: string;
    type: 'table' | 'view';
    columns: ColumnInfo[];
    rowCount?: number;
    isSystem: boolean;
  }

  interface QueryResult {
    columns: string[];
    values: any[][];
    execTimeMs?: number;
    rowsAffected?: number;
    sqlQuery?: string;
    error?: string;
  }

  // --- Clockie H2 Bridge v1.6 Types ---

  type H2Provider = 'pcloud' | 'gdrive' | 'dropbox' | 'local';
  type H2ProviderFilter = H2Provider | 'all';
  type H2WatchQuality = 'cloud-push' | 'cloud-poll' | 'native' | 'local-poll';
  type H2ReasonCode =
    | 'ORIGIN_NOT_AUTHORIZED'
    | 'ORIGIN_DISABLED'
    | 'BRIDGE_DISABLED'
    | 'UNSUPPORTED_VERSION'
    | 'PRERENDERING'
    | 'SESSION_EXPIRED'
    | 'CONFLICT'
    | 'PAYLOAD_TOO_LARGE'
    | 'TIMEOUT'
    | string;

  interface H2DriveInfo {
    connected: boolean;
    visible: boolean;
  }

  interface H2Capabilities {
    lazyTree?: boolean;
    lazyRead?: boolean;
    listFolder?: boolean;
    workspaceTreeDepth?: boolean;
    statFile?: boolean;
    observeFiles?: boolean;
    observeFolders?: boolean;
    expectedRevision?: boolean;
    binaryBase64?: boolean;
    maxPayloadBytes?: number;
    multiDrive?: boolean;
    driveRootSwitch?: boolean;
    save?: boolean;
    createFiles?: boolean;
    createFolders?: boolean;
    deleteFiles?: boolean;
    deleteFolders?: boolean;
    moveFiles?: boolean;
    moveFolders?: boolean;
    nativeMove?: boolean;
    crossDriveMove?: boolean;
    trashByDefault?: boolean;
  }

  interface H2LaunchedScope {
    provider: H2Provider;
    rootName: string;
    rootFolderId?: string;
    rootPath?: string;
    launchedItemType: 'file' | 'folder' | 'workspace';
    primaryRelativePath?: string;
  }

  interface H2ActiveFile {
    provider: H2Provider;
    relativePath: string;
    driveRoot: boolean;
    name: string;
    fileId?: string;
    revision: string | null;
    modifiedMs: number | null;
    sizeBytes: number | null;
    observationId: string | null;
    watchQuality: H2WatchQuality | null;
  }

  interface H2BridgeState {
    status: 'disconnected' | 'connecting' | 'connected' | 'unavailable' | 'refused';
    sessionId: string | null;
    sessionMode: 'launched' | 'direct' | null;
    accessMode: 'readwrite' | 'readonly';
    launchedScope: H2LaunchedScope | null;
    drives: Partial<Record<H2Provider, H2DriveInfo>>;
    capabilities: H2Capabilities;
    activeFile: H2ActiveFile | null;
    autoSaveEnabled: boolean;
    lastSyncTime: Date | null;
    error: string | null;
    reasonCode: H2ReasonCode | null;
  }

  interface H2TreeNode {
    name: string;
    type: 'file' | 'folder' | 'directory';
    provider?: H2Provider;
    relativePath: string;
    id?: string;
    fileId?: string;
    folderId?: string;
    sizeBytes?: number;
    size?: number;
    modifiedMs?: number;
    revision?: string;
    mimeType?: string;
    childrenLoaded?: boolean;
    children?: H2TreeNode[];
  }

  interface H2ListFolderResponse {
    success?: boolean;
    provider?: H2Provider;
    nodes?: H2TreeNode[];
    children?: H2TreeNode[];
    tree?: {
      children?: H2TreeNode[];
      [key: string]: any;
    };
    error?: string | null;
    [key: string]: any;
  }

  interface H2StatResponse {
    success: boolean;
    exists: boolean;
    itemType?: 'file' | 'folder';
    provider?: H2Provider;
    fileId?: string;
    parentFolderId?: string;
    name?: string;
    relativePath?: string;
    mimeType?: string;
    contentType?: string;
    encoding?: string;
    revision?: string | null;
    sizeBytes?: number;
    modifiedMs?: number;
    error?: string | null;
  }

  interface H2ReadResponse {
    success: boolean;
    provider?: H2Provider;
    fileId?: string;
    name?: string;
    relativePath?: string;
    contentType?: 'text' | 'binary';
    encoding?: 'utf-8' | 'base64';
    mimeType?: string;
    content?: string;
    bytes?: Uint8Array;
    revision?: string | null;
    sizeBytes?: number;
    modifiedMs?: number;
    error?: string | null;
  }

  interface H2SaveResponse {
    success: boolean;
    provider?: H2Provider;
    fileId?: string;
    relativePath?: string;
    revision?: string | null;
    sizeBytes?: number;
    modifiedMs?: number;
    reasonCode?: string | null;
    currentRevision?: string | null;
    exists?: boolean;
    error?: string | null;
  }

  interface H2ObserveFileResponse {
    success: boolean;
    observationId: string;
    provider: H2Provider;
    relativePath: string;
    fileId?: string;
    exists?: boolean;
    revision?: string | null;
    modifiedMs?: number;
    sizeBytes?: number;
    watchQuality?: H2WatchQuality;
    pollIntervalMs?: number;
    debounceMs?: number;
    error?: string | null;
  }

  interface H2ObserveFolderResponse {
    success: boolean;
    observationId: string;
    provider: H2Provider;
    relativePath: string;
    folderId?: string;
    recursive?: boolean;
    watchQuality?: H2WatchQuality;
    pollIntervalMs?: number;
    debounceMs?: number;
    error?: string | null;
  }

  interface H2FileChangedEvent {
    protocol: 'H2_CLOUD_BRIDGE';
    protocolVersion: string;
    type: 'H2_FILE_CHANGED_EVENT';
    sessionId?: string;
    observationId: string;
    eventType: 'modified' | 'created' | 'deleted' | 'moved' | 'renamed' | 'resync_required' | 'watch_error';
    provider: H2Provider;
    relativePath: string;
    newRelativePath?: string;
    fileId?: string;
    revision?: string | null;
    modifiedMs?: number;
    sizeBytes?: number;
    originSessionId?: string | null;
    originClientName?: string | null;
    timestampMs?: number;
    error?: string;
  }

  interface H2FolderChangedEvent {
    protocol: 'H2_CLOUD_BRIDGE';
    protocolVersion: string;
    type: 'H2_FOLDER_CHANGED_EVENT';
    sessionId?: string;
    observationId: string;
    eventType: 'created' | 'modified' | 'deleted' | 'moved' | 'renamed' | 'resync_required' | 'watch_error';
    itemType?: 'file' | 'folder';
    provider: H2Provider;
    watchedRelativePath: string;
    relativePath: string;
    newRelativePath?: string;
    fileId?: string;
    revision?: string | null;
    modifiedMs?: number;
    sizeBytes?: number;
    originSessionId?: string | null;
    originClientName?: string | null;
    timestampMs?: number;
    error?: string;
  }

  /** Options passed to gaw.bridge.pickFile(...) */
  interface H2PickFileOptions {
    /** Modal heading (e.g. "Select KMyMoney file"). Defaults to "Select file from Clockie H2". */
    title?: string;
    /** Allowed file extensions (e.g. ['.xml', '.kmy']); users can still toggle "Show all files". */
    extensions?: string[];
    /** Optional initial drive provider to open on. */
    initialProvider?: H2Provider;
    /** Optional initial folder relative path to reopen on. */
    initialPath?: string;
    /** Optional initial folder ID (recommended for reopening nested Google Drive folders). */
    initialFolderId?: string;
  }

  /** File selection returned by gaw.bridge.pickFile(...); pass directly into readFile() or readBinaryFile(). */
  interface H2PickedFile {
    provider: H2Provider;
    relativePath: string;
    driveRoot: boolean;
    name: string;
    fileId?: string;
    parentPath?: string;
    parentFolderId?: string;
    sizeBytes?: number;
    modifiedMs?: number;
    revision?: string;
    mimeType?: string;
  }

  /** Options passed to gaw.bridge.pickSaveFile(...) */
  interface H2PickSaveFileOptions {
    /** Modal heading (e.g. "Export transactions CSV"). Defaults to "Save file to Clockie H2". */
    title?: string;
    /** Pre-filled filename in the Save modal (e.g. "transactions.csv"). */
    defaultFileName?: string;
    /** Preferred extensions (e.g. ['.csv']); auto-appended when omitted unless "Show all files" is checked. */
    extensions?: string[];
    /** Optional initial drive provider to open on. */
    initialProvider?: H2Provider;
    /** Optional initial folder relative path to reopen on. */
    initialPath?: string;
    /** Optional initial folder ID (recommended for reopening nested Google Drive folders). */
    initialFolderId?: string;
    /** Prompt before overwriting an existing file in the folder. Defaults to true. */
    confirmOverwrite?: boolean;
  }

  /** Save target returned by gaw.bridge.pickSaveFile(...); pass directly into saveFile() or saveBinaryFile(). */
  interface H2PickedSaveTarget {
    provider: H2Provider;
    relativePath: string;
    driveRoot: boolean;
    name: string;
    parentPath: string;
    parentFolderId?: string;
    /** Existing file ID when overwriting so Google Drive updates the file in place. */
    fileId?: string;
    /** Revision of the existing file being overwritten, if available. */
    existingRevision?: string;
    /** True when the chosen filename already existed in the folder. */
    overwriting: boolean;
  }

  interface PluginRecord {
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

  interface GAWToastApi {
    /** Display a success notification */
    success: (message: string) => void;
    /** Display an error notification */
    error: (message: string) => void;
    /** Display an informational banner */
    info: (message: string) => void;
    /** Display a warning alert */
    warning: (message: string) => void;
  }

  interface GAWDialogApi {
    /** Open a confirmation prompt modal, returns boolean */
    confirm: (message: string) => Promise<boolean>;
    /** Open an alert modal */
    alert: (message: string) => Promise<void>;
    /** Open a text input prompt modal */
    prompt: (message: string, defaultValue?: string) => Promise<string | null>;
  }

  interface GAWDatabaseApi {
    /** Execute a SELECT query and return column names and 2D values array */
    query: (sql: string, params?: any[]) => { columns: string[]; values: any[][] };
    /** Execute a SELECT query and return an array of strongly-typed JavaScript objects */
    queryObjects: <T = Record<string, any>>(sql: string, params?: any[]) => T[];
    /** Run an INSERT, UPDATE, or DELETE statement, returns affected row count */
    run: (sql: string, params?: any[]) => { rowsAffected: number };
    /** Execute multi-statement SQL strings and return timing and results */
    exec: (sql: string) => QueryResult[];
    /** List all table names */
    getTables: () => string[];
    /** Retrieve live database schema with column types, primary keys, and row counts */
    getSchema: () => TableSchema[];
    /** Convenience method to inspect table data with optional limit */
    getTableData: (tableName: string, limit?: number) => QueryResult;
  }

  interface GAWNavigationApi {
    /** Navigate to an internal route */
    navigate: (route: string) => void;
    /** Select an active view in App Mode */
    selectView?: (view: string) => void;
    /** Open a SQL query in the IDE */
    openQuery: (sql: string) => void;
    /** Open data in the embedded interactive spreadsheet (data is optional when opening an empty workbook) */
    openSpreadsheet: (data?: { columns: string[]; values: any[][] }, sheetName?: string) => void;
    /** Return to the previously active IDE tab (for example from Spreadsheet Studio) */
    openPreviousTab?: () => void;
    /** Open a publication report by ID */
    openReport: (reportId: string) => void;
    /** Open a dynamic plugin view by ID */
    openPlugin: (pluginId: string) => void;
    /** Open a specific object in the Gawkyy IDE */
    openIDE?: (tab?: { type: 'plugin' | 'table' | 'query' | 'report' | 'sql'; id?: string; name?: string }) => void;
    /** Open AI Spec and API Reference */
    openAI?: () => void;
    /** Open Application and System Settings */
    openSettings?: () => void;
    /** Toggle or explicitly set the active UI theme */
    toggleTheme?: (forcedTheme?: 'vs-dark' | 'vs-light') => void;
    /** Switch between IDE Mode and App Mode */
    setMode?: (mode: 'ide' | 'app' | 'dev') => void;
  }

  interface GAWEventBusApi {
    /** Subscribe to internal application events ('db_changed', 'theme_changed', 'sidebar_changed', etc.) */
    on: (event: string, callback: (...args: any[]) => void) => () => void;
    /** Emit an internal application event */
    emit: (event: string, ...args: any[]) => void;
  }

  interface GAWStorageApi {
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

  interface GAWBridgeApi {
    /** Get current Clockie H2 Bridge v1.6 connection, drives, and active observed file state */
    getState: () => H2BridgeState;
    /** Subscribe to Clockie H2 state changes */
    subscribe: (listener: (state: H2BridgeState) => void) => () => void;
    /** Connect to the Clockie H2 browser extension */
    connect?: () => Promise<boolean>;
    /** Reconnect to Clockie H2 extension */
    reconnect: () => Promise<boolean>;
    /** Disconnect from Clockie H2 extension */
    disconnect?: () => Promise<void>;
    /** Enable or disable debounced Clockie H2 auto-save */
    setAutoSaveEnabled?: (enabled: boolean) => void;
    /** Open the reusable Clockie H2 file browser modal to pick a file (returns null if cancelled) */
    pickFile: (options?: H2PickFileOptions) => Promise<H2PickedFile | null>;
    /** Open the reusable Clockie H2 save modal to choose a destination folder and filename (returns null if cancelled) */
    pickSaveFile: (options?: H2PickSaveFileOptions) => Promise<H2PickedSaveTarget | null>;
    /** Request folder tree from a Clockie H2 drive */
    requestTree?: (opts?: { provider?: H2ProviderFilter; driveRoot?: boolean; basePath?: string; baseFolderId?: string; maxDepth?: number }) => Promise<H2ListFolderResponse>;
    /** Switch drive root and return the top-level folder tree */
    switchDriveRoot: (provider: H2Provider, maxDepth?: number) => Promise<H2ListFolderResponse>;
    /** List a folder on any connected drive ('pcloud' | 'gdrive' | 'dropbox' | 'local') */
    listFolder: (opts?: { provider?: H2ProviderFilter; driveRoot?: boolean; basePath?: string; baseFolderId?: string; maxDepth?: number }) => Promise<H2ListFolderResponse>;
    /** Check file metadata and revision without downloading file bytes */
    statFile: (opts: { provider: H2Provider; relativePath: string; driveRoot?: boolean; fileId?: string }) => Promise<H2StatResponse>;
    /** Read a UTF-8 or Base64 file from a Clockie H2 drive */
    readFile: (opts: { provider: H2Provider; relativePath: string; driveRoot?: boolean; fileId?: string; encoding?: 'utf-8' | 'base64' }) => Promise<H2ReadResponse>;
    /** Read a binary file as Uint8Array from a Clockie H2 drive (returns { ...H2ReadResponse, bytes: Uint8Array }) */
    readBinaryFile: (opts: { provider: H2Provider; relativePath: string; driveRoot?: boolean; fileId?: string }) => Promise<H2ReadResponse & { bytes: Uint8Array }>;
    /** Save a text or binary file with optional expectedRevision optimistic concurrency check */
    saveFile: (opts: { provider: H2Provider; relativePath: string; driveRoot?: boolean; fileId?: string; content: string; contentType?: 'text' | 'binary'; encoding?: 'utf-8' | 'base64'; mimeType?: string; expectedRevision?: string }) => Promise<H2SaveResponse>;
    /** Save binary Uint8Array bytes to a Clockie H2 drive */
    saveBinaryFile: (opts: { provider: H2Provider; relativePath: string; driveRoot?: boolean; fileId?: string; bytes: Uint8Array; mimeType?: string; expectedRevision?: string }) => Promise<H2SaveResponse>;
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
    observeFile: (opts: { provider: H2Provider; relativePath: string; driveRoot?: boolean; fileId?: string; pollIntervalMs?: number; debounceMs?: number }) => Promise<H2ObserveFileResponse>;
    /** Subscribe to live folder change push events via Clockie H2 v1.6 */
    observeFolder: (opts: { provider: H2Provider; relativePath?: string; driveRoot?: boolean; folderId?: string; recursive?: boolean; pollIntervalMs?: number; debounceMs?: number }) => Promise<H2ObserveFolderResponse>;
    /** Cancel one observation by ID or all observations */
    unobserve: (observationIdOrOptions?: string | { observationId?: string; all?: boolean }) => Promise<any>;
    /** Listen for incoming H2_FILE_CHANGED_EVENT notifications */
    onFileChanged: (handler: (event: H2FileChangedEvent) => void) => () => void;
    /** Listen for incoming H2_FOLDER_CHANGED_EVENT notifications */
    onFolderChanged: (handler: (event: H2FolderChangedEvent) => void) => () => void;
    /** Open a SQLite database stored on any Clockie H2 drive */
    openDatabase: (opts: { provider: H2Provider; relativePath: string; driveRoot?: boolean; fileId?: string; name?: string }) => Promise<boolean>;
    /** Save the active SQLite database back to Clockie H2 with conflict protection */
    saveDatabase: () => Promise<boolean>;
    /** Save the active SQLite database to a specific Clockie H2 path */
    saveDatabaseAs?: (opts: { provider: H2Provider; relativePath: string; driveRoot?: boolean; overwrite?: boolean }) => Promise<boolean>;
    /** Rename the active Clockie H2 SQLite database file in place */
    renameDatabase?: (newFileName: string) => Promise<boolean>;
  }

  interface GAWPluginsApi {
    getAll: () => PluginRecord[];
    toggleEnabled: (pluginId: string, enabled: boolean) => void;
    delete: (pluginId: string) => void;
    importPlugin: (plugin: Partial<PluginRecord>) => void;
    setTargetArea: (pluginId: string, area: 'top' | 'bottom' | 'left' | 'right' | 'middle' | 'not_shown') => void;
    openInIDE: (pluginId: string, name?: string) => void;
    openAddModal: () => void;
  }

  interface GAWWorkspaceApi {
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

  interface GAWShortcutDefinition {
    id: string;
    label: string;
    description: string;
    category: 'File' | 'Edit' | 'Bridge' | 'View' | 'Go' | 'Help' | 'IDE' | string;
    defaultBindings: string[];
    customizable: boolean;
  }

  interface GAWShortcutsApi {
    /** Returns the full list of built-in IDE keyboard shortcut definitions */
    getSystemShortcuts: () => GAWShortcutDefinition[];
    /** Loads the user's saved custom keyboard shortcut overrides */
    getCustomOverrides: () => Record<string, string[]>;
    /** Persists custom keyboard shortcut overrides and notifies the IDE */
    saveCustomOverrides: (next: Record<string, string[]>) => void;
    /** Clears all custom keyboard shortcut overrides back to defaults */
    resetCustomOverrides: () => void;
    /** Resolves effective bindings for a specific shortcut action ID */
    getEffectiveBindings: (actionId: string, overrides?: Record<string, string[]>) => string[];
    /** Detects conflicting key bindings across all active IDE actions */
    detectConflicts: (overrides?: Record<string, string[]>) => Array<{ binding: string; actionIds: string[] }>;
    /** Formats a browser KeyboardEvent into a normalized shortcut step string */
    keyboardEventToStepString: (e: KeyboardEvent) => string | null;
    /** Normalizes a shortcut or two-step chord string */
    normalizeBinding: (binding: string) => string;
    /** Pauses or resumes global IDE shortcut dispatch while recording a key combo */
    setRecording: (isRecording: boolean) => void;
  }

  interface GAWPreferencesApi {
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

  interface GAWIDEActionsApi {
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

  interface GAWRuntimePackageEntry {
    name: string;
    version: string;
    role: string;
  }

  interface GAWRuntimePackageInfo {
    name: string;
    version: string;
    description: string;
    runtimeStack: GAWRuntimePackageEntry[];
    packageJson: Record<string, any>;
  }

  interface GAWReferenceApi {
    /** Returns the semantic API version of this gaw.d.ts contract (e.g. '${GAW_API_VERSION}') */
    getApiVersion: () => string;
    /** Returns the live TypeScript declaration source (gaw.d.ts) injected into Monaco IDE */
    getGawTypesDeclaration: () => string;
    /** Returns the live Gawkyy runtime stack and package.json manifest available to components */
    getRuntimePackageInfo: () => GAWRuntimePackageInfo;
  }

  interface GAWContext {
    /** Semantic API version of the Gawkyy component contract (e.g. '${GAW_API_VERSION}') */
    readonly apiVersion: string;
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
    shortcuts?: GAWShortcutsApi;
    /** Builder Preferences export/import/reset and App Layout API */
    preferences?: GAWPreferencesApi;
    /** Shared IDE Main Menu Action Catalogue and Toolbar Manager API */
    ideActions?: GAWIDEActionsApi;
    /** Live Gawkyy API type definitions (gaw.d.ts) and runtime stack reference */
    reference?: GAWReferenceApi;
    /** Optional runtime handoff and UI helpers */
    [key: string]: any;
  }

  interface GAWDebugLogEntry {
    id: string;
    stage: string;
    /** Elapsed milliseconds since page navigation start (performance.now()) */
    startTimeMs: number;
    /** Elapsed milliseconds since page navigation start (performance.now()) */
    endTimeMs: number;
    /** Stage execution duration in milliseconds */
    durationMs: number;
    /** Rounded duration formatted to the nearest 0.1s (e.g. "0.2s") */
    durationSecFormatted: string;
    category: 'wasm' | 'database' | 'storage' | 'plugins' | 'app' | 'system' | string;
    details?: string;
    timestampISO: string;
    [key: string]: any;
  }

  /**
   * Ambient global declarations for Gawkyy's browser runtime hooks and standard
   * File System Access API helpers so Monaco does not flag valid runtime globals.
   */
  interface Window {
    /** High-resolution timestamp captured at initial bootstrap */
    __GAW_START_TIME__?: number;
    /** Whether startup performance debugging is currently active */
    __GAW_IS_DEBUGGING_ENABLED__?: boolean;
    /** Toggle startup and runtime performance debugging telemetry */
    __GAW_SET_DEBUGGING_ENABLED__?: (enabled: boolean) => void;
    /** In-memory startup/runtime debug log buffer populated by debugLogger */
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
 * Re-export all Gawkyy types from the virtual 'gaw' module so components that
 * prefer explicit \`import type { GAWContext, H2Provider } from 'gaw'\` also work seamlessly.
 */
export type {
  ColumnInfo,
  TableSchema,
  QueryResult,
  H2Provider,
  H2ProviderFilter,
  H2WatchQuality,
  H2ReasonCode,
  H2DriveInfo,
  H2Capabilities,
  H2LaunchedScope,
  H2ActiveFile,
  H2BridgeState,
  H2TreeNode,
  H2ListFolderResponse,
  H2StatResponse,
  H2ReadResponse,
  H2SaveResponse,
  H2ObserveFileResponse,
  H2ObserveFolderResponse,
  H2FileChangedEvent,
  H2FolderChangedEvent,
  H2PickFileOptions,
  H2PickedFile,
  H2PickSaveFileOptions,
  H2PickedSaveTarget,
  PluginRecord,
  GAWToastApi,
  GAWDialogApi,
  GAWDatabaseApi,
  GAWNavigationApi,
  GAWEventBusApi,
  GAWStorageApi,
  GAWBridgeApi,
  GAWPluginsApi,
  GAWWorkspaceApi,
  GAWShortcutDefinition,
  GAWShortcutsApi,
  GAWPreferencesApi,
  GAWIDEActionsApi,
  GAWRuntimePackageEntry,
  GAWRuntimePackageInfo,
  GAWReferenceApi,
  GAWContext,
  GAWDebugLogEntry,
};

/**
 * Standard GAW Plugin Component Signature (API v${GAW_API_VERSION})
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
