/**
 * Official Documentation:
 * - Lucide React Icons: https://lucide.dev/guide/packages/lucide-react
 * - TypeScript Handbook (Union & Mapped Types): https://www.typescriptlang.org/docs/handbook/2/everyday-types.html
 * - Web Storage API (MDN): https://developer.mozilla.org/en-US/docs/Web/API/Web_Storage_API
 */

import { safeStorage } from '../../utils/storage';
import {
  TOOLBARS_STORAGE_KEY,
  BuilderToolbarsPrefs,
  BuilderToolbarDefPref,
  BuilderToolbarItemPref,
} from '../../utils/builderPreferences';
import type { ShortcutActionId } from './ideShortcuts';

/**
 * Top-level menu categories matching the Gawkyy IDE menubar order.
 */
export type IDEActionCategory =
  | 'File'
  | 'Edit'
  | 'Bridge'
  | 'View'
  | 'Go'
  | 'Run'
  | 'Tools'
  | 'Help';

/**
 * Stable identifiers for every leaf command exposed in the Gawkyy IDE main menu.
 * Both the main menubar and configurable toolbars dispatch through these IDs so
 * menu commands, toolbar buttons, and Stage 3's Toolbar Manager always stay in sync.
 */
export type IDEActionId =
  // File
  | 'file.new.component'
  | 'file.new.query'
  | 'file.new.table'
  | 'file.new.view'
  | 'file.new.report'
  | 'file.newTab'
  | 'file.closeTab'
  | 'file.closeAllTabs'
  | 'file.undoCloseTab'
  | 'file.open'
  | 'file.database.save'
  | 'file.database.saveAs'
  | 'file.database.rename'
  | 'file.database.close'
  | 'file.openDrive.pcloud'
  | 'file.openDrive.gdrive'
  | 'file.openDrive.dropbox'
  | 'file.openDrive.local'
  | 'file.save'
  | 'file.saveAs'
  | 'file.rename'
  | 'file.saveAll'
  | 'file.deleteActive'
  | 'file.switchToAppMode'
  // Edit
  | 'edit.undo'
  | 'edit.redo'
  | 'edit.cut'
  | 'edit.copy'
  | 'edit.paste'
  | 'edit.select.all'
  | 'edit.select.invert'
  | 'edit.select.expand'
  | 'edit.select.shrink'
  | 'edit.find'
  | 'edit.replace'
  | 'edit.toggleComment'
  | 'edit.formatDocument'
  | 'edit.preferences'
  // Bridge
  | 'bridge.interactionsLog'
  | 'bridge.openDrives'
  | 'bridge.reconnect'
  | 'bridge.disconnect'
  // View
  | 'view.refresh'
  | 'view.shortcuts.system'
  | 'view.shortcuts.custom'
  | 'view.toolbars'
  | 'view.commandPalette'
  | 'view.explorer'
  | 'view.search'
  | 'view.extensions'
  | 'view.toggleSidebar'
  | 'view.toggleLivePreview'
  | 'view.toggleView'
  | 'view.toggleDefaultCodeView'
  | 'view.toggleMinimap'
  | 'view.toggleTheme'
  // Go
  | 'go.goToLine'
  | 'go.nextTab'
  | 'go.prevTab'
  | 'go.moveLineUp'
  | 'go.moveLineDown'
  | 'go.copyLineUp'
  | 'go.copyLineDown'
  // Run
  | 'run.runQuery'
  | 'run.validateTsx'
  | 'run.clearResults'
  // Tools
  | 'tools.aiSpecGenerator'
  | 'tools.databaseManagement'
  | 'tools.componentsManager'
  | 'tools.spreadsheetStudio'
  | 'tools.localStorage'
  | 'tools.debugging'
  // Help
  | 'help.guide'
  | 'help.about';

/**
 * Metadata describing a single IDE command in the shared action catalogue.
 */
export interface IDEActionDefinition {
  id: IDEActionId;
  label: string;
  menuPath: string;
  category: IDEActionCategory;
  /** Default Lucide icon component name (e.g. 'Save', 'Play', 'Eye', 'Trash2'). */
  defaultIcon: string;
  /** Semantic preset key ('default' | 'blue' | 'sky' | 'green' | 'emerald' | 'red' | 'rose' | 'slate') or custom #hex. */
  defaultColor: string;
  /** Links to ideShortcuts.ts so tooltips display the user's live effective shortcut. */
  shortcutActionId?: ShortcutActionId;
  /** Fixed Monaco / browser shortcut displayed when not mapped in ideShortcuts.ts. */
  staticShortcut?: string;
  description: string;
}

/**
 * Live runtime state and executor supplied by GAWIDE for each action ID.
 */
export interface IDEActionRuntimeState {
  run: () => void;
  disabled?: boolean;
  /** Highlights toggle-style toolbar buttons (e.g. Toggle View, Toggle Sidebar, Toggle Live Preview). */
  active?: boolean;
  /** Optional dynamic tooltip override (e.g. showing whether theme switches to Dark or Light). */
  tooltipOverride?: string;
}

export type IDEActionRuntimeMap = Partial<Record<IDEActionId, IDEActionRuntimeState>>;

/**
 * Curated toolbar icon colour presets favouring blue, green, red, and clean neutrals.
 * Custom hex colours (e.g. '#2563eb') are also supported by IDEToolbar for Stage 3's colour picker.
 */
export interface ToolbarColorPreset {
  id: string;
  label: string;
  swatchHex: string;
  darkClass: string;
  lightClass: string;
}

export const TOOLBAR_COLOR_PRESETS: ToolbarColorPreset[] = [
  {
    id: 'default',
    label: 'Theme Default',
    swatchHex: '#94a3b8',
    darkClass: 'text-slate-300 hover:text-white hover:bg-[#3c3c3c]',
    lightClass: 'text-slate-700 hover:text-slate-950 hover:bg-slate-200',
  },
  {
    id: 'blue',
    label: 'Blue',
    swatchHex: '#3b82f6',
    darkClass: 'text-blue-400 hover:text-blue-300 hover:bg-blue-950/50',
    lightClass: 'text-blue-600 hover:text-blue-700 hover:bg-blue-100/80',
  },
  {
    id: 'sky',
    label: 'Sky Blue',
    swatchHex: '#0ea5e9',
    darkClass: 'text-sky-400 hover:text-sky-300 hover:bg-sky-950/50',
    lightClass: 'text-sky-600 hover:text-sky-700 hover:bg-sky-100/80',
  },
  {
    id: 'green',
    label: 'Green',
    swatchHex: '#22c55e',
    darkClass: 'text-emerald-400 hover:text-emerald-300 hover:bg-emerald-950/50',
    lightClass: 'text-emerald-600 hover:text-emerald-700 hover:bg-emerald-100/80',
  },
  {
    id: 'emerald',
    label: 'Deep Green',
    swatchHex: '#10b981',
    darkClass: 'text-green-400 hover:text-green-300 hover:bg-green-950/50',
    lightClass: 'text-green-700 hover:text-green-800 hover:bg-green-100/80',
  },
  {
    id: 'red',
    label: 'Red',
    swatchHex: '#ef4444',
    darkClass: 'text-rose-400 hover:text-rose-300 hover:bg-rose-950/50',
    lightClass: 'text-red-600 hover:text-red-700 hover:bg-red-100/80',
  },
  {
    id: 'rose',
    label: 'Crimson',
    swatchHex: '#e11d48',
    darkClass: 'text-red-400 hover:text-red-300 hover:bg-red-950/50',
    lightClass: 'text-rose-700 hover:text-rose-800 hover:bg-rose-100/80',
  },
  {
    id: 'slate',
    label: 'Muted Neutral',
    swatchHex: '#64748b',
    darkClass: 'text-slate-400 hover:text-slate-200 hover:bg-[#3c3c3c]',
    lightClass: 'text-slate-500 hover:text-slate-800 hover:bg-slate-200',
  },
];

export const TOOLBAR_COLOR_PRESET_MAP: Record<string, ToolbarColorPreset> = Object.fromEntries(
  TOOLBAR_COLOR_PRESETS.map((preset) => [preset.id, preset])
);

/**
 * Complete shared catalogue of every Gawkyy IDE main menu command.
 * Exposed to System Components via gaw.ideActions.getCatalogue() so Stage 3's
 * Toolbar Manager can browse, search, and assign any menu command to any toolbar row.
 */
export const IDE_ACTIONS_CATALOGUE: IDEActionDefinition[] = [
  // --- File ---
  {
    id: 'file.new.component',
    label: 'New Component',
    menuPath: 'File → New → Component',
    category: 'File',
    defaultIcon: 'FileCode2',
    defaultColor: 'blue',
    shortcutActionId: 'file.new.component',
    description: 'Create a new TSX component or import one from a cloud or local drive.',
  },
  {
    id: 'file.new.query',
    label: 'New Query',
    menuPath: 'File → New → Query',
    category: 'File',
    defaultIcon: 'FilePlus2',
    defaultColor: 'green',
    shortcutActionId: 'file.new.query',
    description: 'Create and save a new SQL query in the active database.',
  },
  {
    id: 'file.new.table',
    label: 'New Table',
    menuPath: 'File → New → Table',
    category: 'File',
    defaultIcon: 'Table2',
    defaultColor: 'blue',
    shortcutActionId: 'file.new.table',
    description: 'Open a pro-forma CREATE TABLE script in the editor.',
  },
  {
    id: 'file.new.view',
    label: 'New View',
    menuPath: 'File → New → View',
    category: 'File',
    defaultIcon: 'Layers',
    defaultColor: 'sky',
    shortcutActionId: 'file.new.view',
    description: 'Open a pro-forma CREATE VIEW script in the editor.',
  },
  {
    id: 'file.new.report',
    label: 'New Report',
    menuPath: 'File → New → Report',
    category: 'File',
    defaultIcon: 'FileJson',
    defaultColor: 'green',
    shortcutActionId: 'file.new.report',
    description: 'Create a new JSON report definition and open it in the editor.',
  },
  {
    id: 'file.newTab',
    label: 'New Tab',
    menuPath: 'File → New tab',
    category: 'File',
    defaultIcon: 'PlusSquare',
    defaultColor: 'default',
    shortcutActionId: 'file.newTab',
    description: 'Open a fresh SQL scratchpad tab in the IDE.',
  },
  {
    id: 'file.closeTab',
    label: 'Close Tab',
    menuPath: 'File → Close tab',
    category: 'File',
    defaultIcon: 'X',
    defaultColor: 'default',
    shortcutActionId: 'file.closeTab',
    description: 'Close the currently active editor tab.',
  },
  {
    id: 'file.closeAllTabs',
    label: 'Close All Tabs',
    menuPath: 'File → Close all tabs',
    category: 'File',
    defaultIcon: 'XCircle',
    defaultColor: 'red',
    shortcutActionId: 'file.closeAllTabs',
    description: 'Close all open tabs in the IDE.',
  },
  {
    id: 'file.undoCloseTab',
    label: 'Undo Close Tab',
    menuPath: 'File → Undo close tab',
    category: 'File',
    defaultIcon: 'RotateCcw',
    defaultColor: 'default',
    shortcutActionId: 'file.undoCloseTab',
    description: 'Reopen the most recently closed IDE tab.',
  },
  {
    id: 'file.open',
    label: 'Open Database',
    menuPath: 'File → Database → Open',
    category: 'File',
    defaultIcon: 'FolderOpen',
    defaultColor: 'blue',
    shortcutActionId: 'file.open',
    description: 'Open File & Workspace Manager and activate the Open Database card.',
  },
  {
    id: 'file.database.save',
    label: 'Save Database',
    menuPath: 'File → Database → Save',
    category: 'File',
    defaultIcon: 'Save',
    defaultColor: 'green',
    shortcutActionId: 'file.database.save',
    description: 'Save the active SQLite database to its bound Clockie H2 or Local Disk target.',
  },
  {
    id: 'file.database.saveAs',
    label: 'Save Database As…',
    menuPath: 'File → Database → Save As…',
    category: 'File',
    defaultIcon: 'FilePlus2',
    defaultColor: 'blue',
    shortcutActionId: 'file.database.saveAs',
    description: 'Open File & Workspace Manager to save the active database under a new name or drive location.',
  },
  {
    id: 'file.database.rename',
    label: 'Rename Database…',
    menuPath: 'File → Database → Rename…',
    category: 'File',
    defaultIcon: 'Pencil',
    defaultColor: 'blue',
    shortcutActionId: 'file.database.rename',
    description: 'Open File & Workspace Manager and activate the Database File Name rename editor.',
  },
  {
    id: 'file.database.close',
    label: 'Close Database',
    menuPath: 'File → Database → Close',
    category: 'File',
    defaultIcon: 'XCircle',
    defaultColor: 'red',
    shortcutActionId: 'file.database.close',
    description: 'Open File & Workspace Manager and activate the Close Database card.',
  },
  {
    id: 'file.openDrive.pcloud',
    label: 'Open Drive: pCloud',
    menuPath: 'File → Open Drive → pCloud',
    category: 'File',
    defaultIcon: 'Cloud',
    defaultColor: 'sky',
    shortcutActionId: 'file.openDrive.pcloud',
    description: 'Open Clockie H2 Drives focused on pCloud.',
  },
  {
    id: 'file.openDrive.gdrive',
    label: 'Open Drive: Google Drive',
    menuPath: 'File → Open Drive → Google Drive',
    category: 'File',
    defaultIcon: 'Cloud',
    defaultColor: 'green',
    shortcutActionId: 'file.openDrive.gdrive',
    description: 'Open Clockie H2 Drives focused on Google Drive.',
  },
  {
    id: 'file.openDrive.dropbox',
    label: 'Open Drive: Dropbox',
    menuPath: 'File → Open Drive → Dropbox',
    category: 'File',
    defaultIcon: 'Cloud',
    defaultColor: 'blue',
    shortcutActionId: 'file.openDrive.dropbox',
    description: 'Open Clockie H2 Drives focused on Dropbox.',
  },
  {
    id: 'file.openDrive.local',
    label: 'Open Drive: Local',
    menuPath: 'File → Open Drive → Local',
    category: 'File',
    defaultIcon: 'HardDrive',
    defaultColor: 'default',
    shortcutActionId: 'file.openDrive.local',
    description: 'Open Clockie H2 Drives focused on your local drive.',
  },
  {
    id: 'file.save',
    label: 'Save',
    menuPath: 'File → Save',
    category: 'File',
    defaultIcon: 'Save',
    defaultColor: 'default',
    shortcutActionId: 'file.save',
    description: 'Save the active editor tab to the SQLite database.',
  },
  {
    id: 'file.saveAs',
    label: 'Save As…',
    menuPath: 'File → Save As…',
    category: 'File',
    defaultIcon: 'FilePenLine',
    defaultColor: 'default',
    shortcutActionId: 'file.saveAs',
    description: 'Save a copy of the active component, table, view, query, or report under a new name.',
  },
  {
    id: 'file.rename',
    label: 'Rename…',
    menuPath: 'File → Rename…',
    category: 'File',
    defaultIcon: 'Pencil',
    defaultColor: 'blue',
    shortcutActionId: 'file.rename',
    description: 'Rename the active user component, table, view, query, or report in place.',
  },
  {
    id: 'file.saveAll',
    label: 'Save All',
    menuPath: 'File → Save All',
    category: 'File',
    defaultIcon: 'SaveAll',
    defaultColor: 'default',
    shortcutActionId: 'file.saveAll',
    description: 'Save every modified tab in the IDE.',
  },
  {
    id: 'file.deleteActive',
    label: 'Delete Active Item',
    menuPath: 'File → Delete Active Item',
    category: 'File',
    defaultIcon: 'Trash2',
    defaultColor: 'red',
    description: 'Delete the active query, component, report, or load a DROP script for a user table.',
  },
  {
    id: 'file.switchToAppMode',
    label: 'Switch to App Mode',
    menuPath: 'File → Switch to App Mode',
    category: 'File',
    defaultIcon: 'AppWindow',
    defaultColor: 'green',
    shortcutActionId: 'ide.toggleMode',
    description: 'Auto-save dirty tabs and switch from IDE Mode to App Mode.',
  },

  // --- Edit ---
  {
    id: 'edit.undo',
    label: 'Undo',
    menuPath: 'Edit → Undo',
    category: 'Edit',
    defaultIcon: 'Undo2',
    defaultColor: 'default',
    shortcutActionId: 'edit.undo',
    description: 'Undo the last edit or restore a recently deleted query.',
  },
  {
    id: 'edit.redo',
    label: 'Redo',
    menuPath: 'Edit → Redo',
    category: 'Edit',
    defaultIcon: 'Redo2',
    defaultColor: 'default',
    shortcutActionId: 'edit.redo',
    description: 'Redo the last undone edit in the editor.',
  },
  {
    id: 'edit.cut',
    label: 'Cut',
    menuPath: 'Edit → Cut',
    category: 'Edit',
    defaultIcon: 'Scissors',
    defaultColor: 'default',
    shortcutActionId: 'edit.cut',
    description: 'Cut the selected text to the clipboard.',
  },
  {
    id: 'edit.copy',
    label: 'Copy',
    menuPath: 'Edit → Copy',
    category: 'Edit',
    defaultIcon: 'Copy',
    defaultColor: 'default',
    shortcutActionId: 'edit.copy',
    description: 'Copy the selected text to the clipboard.',
  },
  {
    id: 'edit.paste',
    label: 'Paste',
    menuPath: 'Edit → Paste',
    category: 'Edit',
    defaultIcon: 'ClipboardPaste',
    defaultColor: 'default',
    shortcutActionId: 'edit.paste',
    description: 'Paste clipboard text at the cursor.',
  },
  {
    id: 'edit.select.all',
    label: 'Select All',
    menuPath: 'Edit → Select → Select All',
    category: 'Edit',
    defaultIcon: 'BoxSelect',
    defaultColor: 'default',
    shortcutActionId: 'edit.selectAll',
    description: 'Select all text in the active editor.',
  },
  {
    id: 'edit.select.invert',
    label: 'Invert Selection',
    menuPath: 'Edit → Select → Invert Selection',
    category: 'Edit',
    defaultIcon: 'Contrast',
    defaultColor: 'default',
    shortcutActionId: 'edit.invertSelection',
    description: 'Invert the current line or character selection.',
  },
  {
    id: 'edit.select.expand',
    label: 'Expand Selection',
    menuPath: 'Edit → Select → Expand Selection',
    category: 'Edit',
    defaultIcon: 'Maximize2',
    defaultColor: 'default',
    staticShortcut: 'Shift+Alt+Right',
    description: 'Expand smart syntax selection outward in Monaco.',
  },
  {
    id: 'edit.select.shrink',
    label: 'Shrink Selection',
    menuPath: 'Edit → Select → Shrink Selection',
    category: 'Edit',
    defaultIcon: 'Minimize2',
    defaultColor: 'default',
    staticShortcut: 'Shift+Alt+Left',
    description: 'Shrink smart syntax selection inward in Monaco.',
  },
  {
    id: 'edit.find',
    label: 'Find in File',
    menuPath: 'Edit → Find in File',
    category: 'Edit',
    defaultIcon: 'Search',
    defaultColor: 'default',
    staticShortcut: 'Ctrl+F',
    description: 'Open Monaco Find widget inside the active document.',
  },
  {
    id: 'edit.replace',
    label: 'Replace in File',
    menuPath: 'Edit → Replace in File',
    category: 'Edit',
    defaultIcon: 'Replace',
    defaultColor: 'default',
    staticShortcut: 'Ctrl+H',
    description: 'Open Monaco Find & Replace widget inside the active document.',
  },
  {
    id: 'edit.toggleComment',
    label: 'Toggle Line Comment',
    menuPath: 'Edit → Toggle Line Comment',
    category: 'Edit',
    defaultIcon: 'MessageSquareCode',
    defaultColor: 'default',
    shortcutActionId: 'ide.toggleComment',
    description: 'Comment or uncomment the current line or selection.',
  },
  {
    id: 'edit.formatDocument',
    label: 'Format Document (Prettier)',
    menuPath: 'Edit → Format Document (Prettier)',
    category: 'Edit',
    defaultIcon: 'Wand2',
    defaultColor: 'sky',
    shortcutActionId: 'ide.formatDocument',
    description: 'Format the active TSX, SQL, or JSON file with Prettier.',
  },
  {
    id: 'edit.preferences',
    label: 'Preferences',
    menuPath: 'Edit → Preferences',
    category: 'Edit',
    defaultIcon: 'SlidersHorizontal',
    defaultColor: 'default',
    shortcutActionId: 'edit.preferences',
    description: 'Open App Preferences and Gawkyy Builder Preferences.',
  },

  // --- Bridge ---
  {
    id: 'bridge.interactionsLog',
    label: 'Show Bridge Interactions Log',
    menuPath: 'Bridge → Show Interactions Log',
    category: 'Bridge',
    defaultIcon: 'ScrollText',
    defaultColor: 'default',
    shortcutActionId: 'bridge.interactionsLog',
    description: 'Inspect Clockie H2 Bridge message logs and diagnostics.',
  },
  {
    id: 'bridge.openDrives',
    label: 'Open Clockie H2 Drives',
    menuPath: 'Bridge → Open Clockie H2 Drives',
    category: 'Bridge',
    defaultIcon: 'HardDriveDownload',
    defaultColor: 'blue',
    description: 'Open Clockie H2 cloud and local drive browser.',
  },
  {
    id: 'bridge.reconnect',
    label: 'Reconnect Bridge',
    menuPath: 'Bridge → Reconnect Bridge',
    category: 'Bridge',
    defaultIcon: 'Link2',
    defaultColor: 'green',
    description: 'Reconnect to the Clockie H2 Chrome extension bridge.',
  },
  {
    id: 'bridge.disconnect',
    label: 'Disconnect Bridge',
    menuPath: 'Bridge → Disconnect Bridge',
    category: 'Bridge',
    defaultIcon: 'Unlink2',
    defaultColor: 'red',
    description: 'Disconnect from the Clockie H2 bridge.',
  },

  // --- View ---
  {
    id: 'view.refresh',
    label: 'Refresh',
    menuPath: 'View → Refresh',
    category: 'View',
    defaultIcon: 'RefreshCw',
    defaultColor: 'default',
    shortcutActionId: 'view.refresh',
    description: 'Refresh workspace metadata, tables, and active preview.',
  },
  {
    id: 'view.shortcuts.system',
    label: 'System Shortcuts',
    menuPath: 'View → Shortcuts → System shortcuts',
    category: 'View',
    defaultIcon: 'Keyboard',
    defaultColor: 'default',
    shortcutActionId: 'view.shortcuts.system',
    description: 'View the built-in Gawkyy keyboard shortcuts reference.',
  },
  {
    id: 'view.shortcuts.custom',
    label: 'Custom Shortcuts',
    menuPath: 'View → Shortcuts → Custom shortcuts',
    category: 'View',
    defaultIcon: 'Keyboard',
    defaultColor: 'blue',
    shortcutActionId: 'view.shortcuts.custom',
    description: 'Customize or remap Gawkyy keyboard shortcuts.',
  },
  {
    id: 'view.toolbars',
    label: 'Toolbar Manager',
    menuPath: 'View → Toolbars…',
    category: 'View',
    defaultIcon: 'Wrench',
    defaultColor: 'blue',
    description: 'Add, hide, reorder, and customize IDE toolbar rows, icons, and colours.',
  },
  {
    id: 'view.commandPalette',
    label: 'Command Palette',
    menuPath: 'View → Command Palette...',
    category: 'View',
    defaultIcon: 'Command',
    defaultColor: 'default',
    shortcutActionId: 'ide.commandPalette',
    description: 'Open the quick search Command Palette.',
  },
  {
    id: 'view.explorer',
    label: 'Explorer Sidebar',
    menuPath: 'View → Explorer',
    category: 'View',
    defaultIcon: 'FolderTree',
    defaultColor: 'default',
    description: 'Focus the Workspace Explorer sidebar.',
  },
  {
    id: 'view.search',
    label: 'Search in Files',
    menuPath: 'View → Search in Files',
    category: 'View',
    defaultIcon: 'FileSearch',
    defaultColor: 'default',
    description: 'Open workspace-wide search in the sidebar.',
  },
  {
    id: 'view.extensions',
    label: 'Extensions / Components',
    menuPath: 'View → Extensions / Components',
    category: 'View',
    defaultIcon: 'Blocks',
    defaultColor: 'default',
    description: 'Focus the Extensions & Components sidebar panel.',
  },
  {
    id: 'view.toggleSidebar',
    label: 'Toggle Primary Side Bar',
    menuPath: 'View → Toggle Primary Side Bar',
    category: 'View',
    defaultIcon: 'PanelLeft',
    defaultColor: 'default',
    shortcutActionId: 'ide.toggleSidebar',
    description: 'Show or hide the left workspace sidebar.',
  },
  {
    id: 'view.toggleLivePreview',
    label: 'Toggle Live TSX Preview',
    menuPath: 'View → Toggle Live TSX Preview',
    category: 'View',
    defaultIcon: 'Columns2',
    defaultColor: 'blue',
    shortcutActionId: 'view.toggleLivePreview',
    description: 'Show or hide the side-by-side live TSX preview pane.',
  },
  {
    id: 'view.toggleView',
    label: 'Toggle View (Code ↔ Preview/Data/Report)',
    menuPath: 'View → Toggle View (Code <-> Preview/Data/Report)',
    category: 'View',
    defaultIcon: 'Eye',
    defaultColor: 'blue',
    shortcutActionId: 'ide.toggleView',
    description: 'Switch the active tab between source code and rendered preview/data/report.',
  },
  {
    id: 'view.toggleDefaultCodeView',
    label: 'Toggle Default Code View',
    menuPath: 'View → Toggle Default Code View',
    category: 'View',
    defaultIcon: 'FileCode',
    defaultColor: 'blue',
    description: 'Toggle whether newly opened Explorer items start in Code View or Alternate View (Live UI / Data / Results / Report).',
  },
  {
    id: 'view.toggleMinimap',
    label: 'Toggle Minimap',
    menuPath: 'View → Toggle Minimap',
    category: 'View',
    defaultIcon: 'Map',
    defaultColor: 'default',
    shortcutActionId: 'view.toggleMinimap',
    description: 'Show or hide the Monaco editor code minimap.',
  },
  {
    id: 'view.toggleTheme',
    label: 'Toggle Color Theme (Dark / Light)',
    menuPath: 'View → Color Theme',
    category: 'View',
    defaultIcon: 'SunMoon',
    defaultColor: 'sky',
    description: 'Switch between Dark Mode and Light Mode.',
  },

  // --- Go ---
  {
    id: 'go.goToLine',
    label: 'Go to Line / Column…',
    menuPath: 'Go → Go to Line / Column...',
    category: 'Go',
    defaultIcon: 'Hash',
    defaultColor: 'default',
    staticShortcut: 'Ctrl+G',
    description: 'Jump directly to a specific line and column in the editor.',
  },
  {
    id: 'go.nextTab',
    label: 'Next Tab',
    menuPath: 'Go → Next Tab',
    category: 'Go',
    defaultIcon: 'ChevronRight',
    defaultColor: 'default',
    shortcutActionId: 'go.nextTab',
    description: 'Switch to the next open IDE tab.',
  },
  {
    id: 'go.prevTab',
    label: 'Previous Tab',
    menuPath: 'Go → Previous Tab',
    category: 'Go',
    defaultIcon: 'ChevronLeft',
    defaultColor: 'default',
    shortcutActionId: 'go.prevTab',
    description: 'Switch to the previous open IDE tab.',
  },
  {
    id: 'go.moveLineUp',
    label: 'Move Line Up',
    menuPath: 'Go → Move Line Up',
    category: 'Go',
    defaultIcon: 'ArrowUp',
    defaultColor: 'default',
    shortcutActionId: 'go.moveLineUp',
    description: 'Move the current line or selection up by one line.',
  },
  {
    id: 'go.moveLineDown',
    label: 'Move Line Down',
    menuPath: 'Go → Move Line Down',
    category: 'Go',
    defaultIcon: 'ArrowDown',
    defaultColor: 'default',
    shortcutActionId: 'go.moveLineDown',
    description: 'Move the current line or selection down by one line.',
  },
  {
    id: 'go.copyLineUp',
    label: 'Copy Line Up',
    menuPath: 'Go → Copy Line Up',
    category: 'Go',
    defaultIcon: 'ArrowUpFromLine',
    defaultColor: 'default',
    staticShortcut: 'Shift+Alt+Up',
    description: 'Duplicate the current line or selection above.',
  },
  {
    id: 'go.copyLineDown',
    label: 'Copy Line Down',
    menuPath: 'Go → Copy Line Down',
    category: 'Go',
    defaultIcon: 'ArrowDownFromLine',
    defaultColor: 'default',
    staticShortcut: 'Shift+Alt+Down',
    description: 'Duplicate the current line or selection below.',
  },

  // --- Run ---
  {
    id: 'run.runQuery',
    label: 'Run Current Query / Document',
    menuPath: 'Run → Run Current Query / Document',
    category: 'Run',
    defaultIcon: 'Play',
    defaultColor: 'green',
    shortcutActionId: 'ide.runQuery',
    description: 'Execute the active SQL query, DDL script, or validate/run the current document.',
  },
  {
    id: 'run.validateTsx',
    label: 'Validate TSX Component Syntax',
    menuPath: 'Run → Validate TSX Component Syntax',
    category: 'Run',
    defaultIcon: 'CheckCircle2',
    defaultColor: 'green',
    description: 'Compile and validate the active TSX component without leaving the editor.',
  },
  {
    id: 'run.clearResults',
    label: 'Clear Query Results',
    menuPath: 'Run → Clear Results',
    category: 'Run',
    defaultIcon: 'Eraser',
    defaultColor: 'default',
    description: 'Clear the SQL query results output panel.',
  },

  // --- Tools ---
  {
    id: 'tools.aiSpecGenerator',
    label: 'AI Spec and API Reference',
    menuPath: 'Tools → AI Spec and API Reference',
    category: 'Tools',
    defaultIcon: 'Sparkles',
    defaultColor: 'sky',
    description: 'Open AI Spec and API Reference (Prompt Builder, gaw.d.ts API types, and Runtime Stack).',
  },
  {
    id: 'tools.databaseManagement',
    label: 'Database Management',
    menuPath: 'Tools → Database Management',
    category: 'Tools',
    defaultIcon: 'Database',
    defaultColor: 'blue',
    description: 'Open Database Management system component.',
  },
  {
    id: 'tools.componentsManager',
    label: 'Components Manager',
    menuPath: 'Tools → Components Manager',
    category: 'Tools',
    defaultIcon: 'Cpu',
    defaultColor: 'blue',
    description: 'Open Components Manager to enable, arrange, or inspect components.',
  },
  {
    id: 'tools.spreadsheetStudio',
    label: 'Spreadsheet Studio',
    menuPath: 'Tools → Spreadsheet Studio',
    category: 'Tools',
    defaultIcon: 'FileSpreadsheet',
    defaultColor: 'green',
    description: 'Open Spreadsheet Studio for grid analysis and CSV/Excel work.',
  },
  {
    id: 'tools.localStorage',
    label: 'Local Storage & Persistence',
    menuPath: 'Tools → Local Storage & Persistence',
    category: 'Tools',
    defaultIcon: 'Archive',
    defaultColor: 'default',
    description: 'Inspect browser localStorage and persistence status.',
  },
  {
    id: 'tools.debugging',
    label: 'Startup Debugging & Benchmarks',
    menuPath: 'Tools → Startup Debugging & Benchmarks',
    category: 'Tools',
    defaultIcon: 'Bug',
    defaultColor: 'red',
    description: 'Inspect startup timing benchmarks and diagnostic logs.',
  },

  // --- Help ---
  {
    id: 'help.guide',
    label: 'Help & System Guide',
    menuPath: 'Help → Help & System Guide',
    category: 'Help',
    defaultIcon: 'HelpCircle',
    defaultColor: 'blue',
    description: 'Open the built-in Gawkyy Help & System Guide.',
  },
  {
    id: 'help.about',
    label: 'About Gawkyy',
    menuPath: 'Help → About',
    category: 'Help',
    defaultIcon: 'Info',
    defaultColor: 'default',
    shortcutActionId: 'help.about',
    description: 'Display version and application details.',
  },
];

/**
 * Fast O(1) lookup map from IDEActionId to its catalogue definition.
 */
export const IDE_ACTIONS_BY_ID: Record<IDEActionId, IDEActionDefinition> = Object.fromEntries(
  IDE_ACTIONS_CATALOGUE.map((def) => [def.id, def])
) as Record<IDEActionId, IDEActionDefinition>;

/**
 * Factory default toolbar layout rendered directly below the IDE menubar.
 * Row 0 ships with two cleanly grouped toolbars covering all previously scattered
 * tab-bar actions (Save, Save As, Run, Toggle View, Delete) and menubar quick actions
 * (Prettier, Toggle Sidebar, Theme, AI Spec) in a familiar IDE layout.
 */
export const DEFAULT_IDE_TOOLBARS_CONFIG: BuilderToolbarsPrefs = {
  version: 2,
  showGearButton: true,
  toolbars: [
    {
      id: 'tb_file_run',
      name: 'File & Run',
      visible: true,
      row: 0,
      items: [
        { id: 'item_save', type: 'action', actionId: 'file.save' },
        { id: 'item_save_as', type: 'action', actionId: 'file.saveAs' },
        { id: 'item_rename', type: 'action', actionId: 'file.rename', color: 'blue' },
        { id: 'item_save_all', type: 'action', actionId: 'file.saveAll' },
        { id: 'item_sep_1', type: 'separator' },
        { id: 'item_run', type: 'action', actionId: 'run.runQuery', color: 'green' },
        { id: 'item_toggle_view', type: 'action', actionId: 'view.toggleView', color: 'blue' },
        { id: 'item_delete', type: 'action', actionId: 'file.deleteActive', color: 'red' },
      ],
    },
    {
      id: 'tb_editor_tools',
      name: 'Editor & Tools',
      visible: true,
      row: 0,
      items: [
        { id: 'item_format', type: 'action', actionId: 'edit.formatDocument', color: 'sky' },
        { id: 'item_sidebar', type: 'action', actionId: 'view.toggleSidebar' },
        { id: 'item_live_preview', type: 'action', actionId: 'view.toggleLivePreview', color: 'blue' },
        { id: 'item_theme', type: 'action', actionId: 'view.toggleTheme', color: 'sky' },
        { id: 'item_sep_2', type: 'separator' },
        { id: 'item_ai_spec', type: 'action', actionId: 'tools.aiSpecGenerator', color: 'sky' },
        { id: 'item_prefs', type: 'action', actionId: 'edit.preferences' },
      ],
    },
  ],
};

/**
 * Returns a fresh deep clone of the default toolbar configuration so callers
 * can mutate drafts without ever corrupting the factory defaults constant.
 */
export function cloneDefaultToolbarsConfig(): BuilderToolbarsPrefs {
  return {
    version: DEFAULT_IDE_TOOLBARS_CONFIG.version,
    showGearButton: DEFAULT_IDE_TOOLBARS_CONFIG.showGearButton,
    toolbars: DEFAULT_IDE_TOOLBARS_CONFIG.toolbars.map((tb) => ({
      ...tb,
      items: tb.items.map((item) => ({ ...item })),
    })),
  };
}

/**
 * Validates and normalizes any toolbar configuration object loaded from localStorage
 * or imported from a Builder Preferences JSON file.
 */
export function sanitizeToolbarsConfig(raw: unknown): BuilderToolbarsPrefs {
  if (!raw || typeof raw !== 'object' || !Array.isArray((raw as any).toolbars)) {
    return cloneDefaultToolbarsConfig();
  }

  const src = raw as Partial<BuilderToolbarsPrefs>;
  const toolbars: BuilderToolbarDefPref[] = (src.toolbars || [])
    .filter((tb): tb is BuilderToolbarDefPref => Boolean(tb && typeof tb === 'object' && typeof tb.id === 'string'))
    .map((tb, idx) => ({
      id: String(tb.id),
      name: typeof tb.name === 'string' && tb.name.trim() ? tb.name.trim() : `Toolbar ${idx + 1}`,
      visible: tb.visible !== false,
      row: Number.isFinite(Number(tb.row)) ? Math.max(0, Math.floor(Number(tb.row))) : 0,
      items: Array.isArray(tb.items)
        ? tb.items
            .filter(
              (item): item is BuilderToolbarItemPref =>
                Boolean(item && typeof item === 'object' && typeof item.id === 'string')
            )
            .map((item) => ({
              id: String(item.id),
              type: item.type === 'separator' ? 'separator' : 'action',
              ...(typeof item.actionId === 'string' ? { actionId: item.actionId } : {}),
              ...(typeof item.icon === 'string' && item.icon.trim() ? { icon: item.icon.trim() } : {}),
              ...(typeof item.color === 'string' && item.color.trim() ? { color: item.color.trim() } : {}),
              ...(typeof item.tooltip === 'string' && item.tooltip.trim() ? { tooltip: item.tooltip.trim() } : {}),
            }))
        : [],
    }));

  return {
    version: Number(src.version) || 1,
    showGearButton: src.showGearButton !== false,
    toolbars,
  };
}

/**
 * Loads the user's saved toolbar configuration from localStorage, falling back
 * to the factory default layout if none has been saved yet.
 */
export function loadToolbarsConfig(): BuilderToolbarsPrefs {
  try {
    const raw = safeStorage.getItem(TOOLBARS_STORAGE_KEY);
    if (!raw) return cloneDefaultToolbarsConfig();
    const parsed = sanitizeToolbarsConfig(JSON.parse(raw));
    // One-time non-destructive upgrade from toolbar layout v1 -> v2:
    // insert the context-dependent Rename icon right after Save As in File & Run if absent.
    if (parsed.version < 2) {
      const hasRenameAnywhere = parsed.toolbars.some((tb) =>
        tb.items.some((item) => item.actionId === 'file.rename')
      );
      if (!hasRenameAnywhere) {
        const fileToolbar = parsed.toolbars.find((tb) => tb.id === 'tb_file_run');
        if (fileToolbar) {
          const saveAsIdx = fileToolbar.items.findIndex((item) => item.actionId === 'file.saveAs');
          const renameItem: BuilderToolbarItemPref = {
            id: 'item_rename',
            type: 'action',
            actionId: 'file.rename',
            color: 'blue',
          };
          if (saveAsIdx >= 0) {
            fileToolbar.items.splice(saveAsIdx + 1, 0, renameItem);
          } else {
            fileToolbar.items.unshift(renameItem);
          }
        }
      }
      parsed.version = 2;
      saveToolbarsConfig(parsed);
    }
    return parsed;
  } catch {
    return cloneDefaultToolbarsConfig();
  }
}

/**
 * Persists a sanitized toolbar configuration to localStorage under TOOLBARS_STORAGE_KEY.
 */
export function saveToolbarsConfig(config: BuilderToolbarsPrefs): BuilderToolbarsPrefs {
  const sanitized = sanitizeToolbarsConfig(config);
  safeStorage.setItem(TOOLBARS_STORAGE_KEY, JSON.stringify(sanitized));
  return sanitized;
}

/**
 * Removes custom toolbar storage and restores the factory default layout.
 */
export function resetToolbarsConfig(): BuilderToolbarsPrefs {
  safeStorage.removeItem(TOOLBARS_STORAGE_KEY);
  return cloneDefaultToolbarsConfig();
}
