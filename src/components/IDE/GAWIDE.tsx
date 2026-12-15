/**
 * Official Documentation:
 * - Monaco Editor React: https://github.com/suren-atoyan/monaco-editor-react
 * - React Hooks (useState, useEffect, useCallback, useMemo, useRef): https://react.dev/reference/react
 * - sql.js (SQLite WebAssembly): https://sql.js.org/
 */
import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import Editor, { OnMount } from '@monaco-editor/react';
import {
  Play,
  Save,
  Plus,
  X,
  Code2,
  Database,
  FileCode,
  Sparkles,
  CheckCircle,
  AlertCircle,
  AlertTriangle,
  Eye,
  FolderOpen,
  ChevronDown,
  ChevronRight,
  Table as TableIcon,
  FileText,
  Search,
  Files,
  Puzzle,
  Settings,
  Terminal,
  Check,
  Maximize2,
  Minimize2,
  Command,
  Sliders,
  ExternalLink,
  RefreshCw,
  Folder,
  ArrowRight,
  Sun,
  Moon,
  Undo,
  Redo,
  Info,
  HelpCircle,
  Key,
  Trash2,
  Copy,
  Pencil,
  HardDrive,
  Keyboard,
  Activity,
} from 'lucide-react';

const SaveAsIcon: React.FC<{ className?: string }> = ({ className = 'w-3.5 h-3.5' }) => (
  <span className="relative inline-flex items-center justify-center flex-shrink-0">
    <Save className={className} />
    <Pencil className="w-2 h-2 absolute -bottom-0.5 -right-0.5 text-sky-400 stroke-[2.5] bg-slate-900 rounded-full p-[0.5px]" />
  </span>
);
import { SQLiteEngine } from '../../engine/sqliteEngine';
import { PluginEngine } from '../../engine/pluginEngine';
import { FileStorageEngine } from '../../engine/fileStorage';
import { H2BridgeEngine, formatProviderLabel } from '../../engine/h2Bridge';
import { RecentFilesManager } from '../../engine/recentFiles';
import { QueryResult, SavedQuery, TableSchema } from '../../types/sqlite';
import { PluginRecord, SYSTEM_PLUGIN_IDS, isSystemPlugin } from '../../types/plugin';
import { SavedReport } from '../../types/report';
import { H2Provider, RecentFileItem, StorageMetadata } from '../../types/storage';
import { safeStorage } from '../../utils/storage';
import { QueryGrid } from '../QueryGrid';
import { PluginHost } from '../PluginHost';
import { ReportViewer } from '../ReportViewer';
import { MultiQueryResultsView } from '../MultiQueryResultsView';
import { CodeFormatter } from '../../engine/formatter';
import { GAW_TYPES_DECLARATION } from './gawTypesDeclaration';
import {
  REACT_TYPES_DECLARATION,
  REACT_DOM_TYPES_DECLARATION,
  LUCIDE_TYPES_DECLARATION,
} from './vendorTypesDeclaration';
import {
  CustomShortcutOverrides,
  ShortcutActionId,
  buildShortcutLookup,
  formatBindingsForMenu,
  getEffectiveBindings,
  keyboardEventToKeyToken,
  keyboardEventToStepString,
  loadCustomShortcuts,
} from './ideShortcuts';
import {
  IDEActionDefinition,
  IDEActionId,
  IDEActionRuntimeMap,
  loadToolbarsConfig,
  sanitizeToolbarsConfig,
} from './ideActions';
import { IDEToolbar } from './IDEToolbar';
import type { BuilderToolbarsPrefs } from '../../utils/builderPreferences';
import { BridgeInteractionsModal } from './BridgeInteractionsModal';
import {
  ObjectNameDialog,
  IDEObjectKind,
  SqlReferenceSummary,
} from './ObjectNameDialog';
import {
  ExplorerContextMenu,
  ExplorerContextMenuItem,
} from './ExplorerContextMenu';

export interface TabItem {
  id: string;
  title: string;
  type: 'sql' | 'plugin' | 'table' | 'query' | 'report' | 'types' | 'json';
  content: string;
  savedContent?: string;
  isDirty?: boolean;
  pluginId?: string;
  queryId?: string;
  tableName?: string;
  reportId?: string;
}

export interface TargetTabInfo {
  type: 'sql' | 'plugin' | 'table' | 'query' | 'report';
  id?: string;
  name?: string;
  code?: string;
  timestamp?: number;
  openInView?: boolean;
}

interface GAWIDEProps {
  initialTab?: TargetTabInfo;
  targetTab?: TargetTabInfo | null;
  onClearTargetTab?: () => void;
  onOpenSpreadsheet?: (data: { columns: string[]; values: any[][] }, sheetName?: string) => void;
  onRegisterSaveDirtyHandler?: (fn: () => Promise<void>) => void;
  theme?: 'vs-dark' | 'vs-light';
  onToggleTheme?: () => void;
  mode?: 'ide' | 'app';
  onToggleMode?: (mode: 'ide' | 'app') => void;
  gawContext?: any;
  onActiveTabChange?: (target: TargetTabInfo | null) => void;
  onDeleteObject?: (type: 'plugin' | 'table' | 'query' | 'report', id: string, name: string) => void;
}

export type MenuKey =
  | 'File'
  | 'Edit'
  | 'Bridge'
  | 'View'
  | 'Go'
  | 'Run'
  | 'Tools'
  | 'Help';

interface MenuItemDef {
  label: string;
  shortcut?: string;
  mnemonic?: string;
  title?: string;
  action?: () => void;
  divider?: boolean;
  disabled?: boolean;
  children?: MenuItemDef[];
}

// Ordered top-level menu definitions and Alt+<key> keyboard accelerators.
// Tools uses Alt+L so Alt+T remains free for standardized tab chords (Alt+T N/C/W/A/Q/U).
const MENU_ORDER: MenuKey[] = [
  'File',
  'Edit',
  'Bridge',
  'View',
  'Go',
  'Run',
  'Tools',
  'Help',
];

const MENU_SHORTCUTS: Record<MenuKey, string> = {
  File: 'Alt+F',
  Edit: 'Alt+E',
  Bridge: 'Alt+B',
  View: 'Alt+V',
  Go: 'Alt+G',
  Run: 'Alt+R',
  Tools: 'Alt+L',
  Help: 'Alt+H',
};

const ALT_STEP_TO_MENU: Record<string, MenuKey> = {
  'Alt+F': 'File',
  'Alt+E': 'Edit',
  'Alt+B': 'Bridge',
  'Alt+V': 'View',
  'Alt+G': 'Go',
  'Alt+R': 'Run',
  'Alt+L': 'Tools',
  'Alt+H': 'Help',
};

const MENU_MNEMONICS: Record<MenuKey, string> = {
  File: 'F',
  Edit: 'E',
  Bridge: 'B',
  View: 'V',
  Go: 'G',
  Run: 'R',
  Tools: 'L',
  Help: 'H',
};

const findFirstEnabledIndex = (items: MenuItemDef[]): number =>
  items.findIndex((item) => !item.disabled);

const findLastEnabledIndex = (items: MenuItemDef[]): number => {
  for (let i = items.length - 1; i >= 0; i--) {
    if (!items[i].disabled) return i;
  }
  return -1;
};

const findNextEnabledIndex = (
  items: MenuItemDef[],
  current: number,
  delta: 1 | -1
): number => {
  if (items.length === 0) return -1;
  for (let step = 1; step <= items.length; step++) {
    const idx = (current + delta * step + items.length) % items.length;
    if (!items[idx].disabled) return idx;
  }
  return -1;
};

const renderMnemonicLabel = (label: string, mnemonic?: string): React.ReactNode => {
  if (!mnemonic) return label;
  const idx = label.toLowerCase().indexOf(mnemonic.toLowerCase());
  if (idx === -1) return label;
  return (
    <>
      {label.slice(0, idx)}
      <span className="underline underline-offset-2">{label[idx]}</span>
      {label.slice(idx + 1)}
    </>
  );
};

// Format a plugin name as a filename without appending a duplicate extension
const formatPluginFilename = (name: string): string =>
  /\.(tsx|ts|jsx|js)$/i.test(name) ? name : `${name}.tsx`;

type ActivityBarTab = 'explorer' | 'search' | 'extensions';

export const GAWIDE: React.FC<GAWIDEProps> = ({
  initialTab,
  targetTab,
  onClearTargetTab,
  onOpenSpreadsheet,
  onRegisterSaveDirtyHandler,
  theme = 'vs-dark',
  onToggleTheme,
  mode = 'ide',
  onToggleMode,
  gawContext,
  onActiveTabChange,
  onDeleteObject,
}) => {
  const engine = SQLiteEngine.getInstance();
  const storageEngine = useMemo(() => FileStorageEngine.getInstance(), []);
  const h2BridgeEngine = useMemo(() => H2BridgeEngine.getInstance(), []);
  const [storageMeta, setStorageMeta] = useState<StorageMetadata>(() => storageEngine.getMetadata());
  const editorRef = useRef<any>(null);
  const isDark = theme === 'vs-dark';

  // Subscribe to storage metadata updates for live database filename, size, and sync indicator
  useEffect(() => {
    const unsub = storageEngine.onStatusChange((meta) => {
      setStorageMeta(meta);
    });
    return () => {
      unsub();
    };
  }, [storageEngine]);

  // Live-synced list of recently opened databases for File -> Database -> Open Recent...
  const [recentFiles, setRecentFiles] = useState<RecentFileItem[]>(() =>
    gawContext?.workspace?.getRecentFiles?.() || RecentFilesManager.getRecentFiles()
  );

  useEffect(() => {
    const refreshRecent = () => {
      const list = gawContext?.workspace?.getRecentFiles?.() || RecentFilesManager.getRecentFiles();
      setRecentFiles(Array.isArray(list) ? list : []);
    };
    refreshRecent();
    const unsubRecent = gawContext?.eventBus?.on('recent_files_changed', refreshRecent);
    const unsubStorage = gawContext?.eventBus?.on('storage_changed', refreshRecent);
    const unsubDb = gawContext?.eventBus?.on('db_changed', refreshRecent);
    return () => {
      unsubRecent?.();
      unsubStorage?.();
      unsubDb?.();
    };
  }, [gawContext?.eventBus, gawContext?.workspace]);

  // Open a database selected from File -> Database -> Open Recent...
  const handleOpenRecentDatabase = useCallback(
    async (file: RecentFileItem) => {
      const hasDirtyTabs = tabsRef.current.some((t) => {
        if (t.isDirty) return true;
        if (t.id === activeTabIdRef.current && editorRef.current && !isViewToggledRef.current) {
          const savedBaseline = t.savedContent !== undefined ? t.savedContent : t.content;
          return editorRef.current.getValue() !== savedBaseline;
        }
        return false;
      });
      if (storageEngine.getMetadata().syncStatus === 'dirty' || hasDirtyTabs) {
        const proceed = gawContext?.dialog?.confirm
          ? await gawContext.dialog.confirm({
              title: 'Discard Unsaved Changes?',
              message:
                'You have unsaved changes in the currently open database or editor tabs. Opening a recent database will discard them. Continue?',
              confirmLabel: 'Open Recent Database',
              cancelLabel: 'Cancel',
            })
          : true;
        if (!proceed) return;
      }

      if (file.source === 'demo') {
        gawContext?.workspace?.loadNorthwindDemo?.();
        return;
      }

      if (file.source === 'h2') {
        const bridgeState = h2BridgeEngine.getState();
        if (bridgeState.status !== 'connected') {
          gawContext?.toast?.warning?.(
            'Clockie H2 Bridge is not connected. Opening Clockie H2 Drives…'
          );
          gawContext?.navigation?.openPlugin?.('plugin_clockie_h2');
          return;
        }
        try {
          await gawContext?.bridge?.openDatabase?.({
            provider: file.provider || 'dropbox',
            relativePath: file.path || file.name,
            driveRoot: file.driveRoot ?? true,
            fileId: file.fileId,
            name: file.name,
          });
        } catch (err: any) {
          gawContext?.toast?.error?.(
            `Could not open Clockie H2 database: ${err?.message || 'File not found'}`
          );
        }
        return;
      }

      // Local files cannot be silently reopened from a stored path due to browser sandbox security;
      // invoke the native file picker so the user can re-select the local .db file.
      try {
        await gawContext?.storage?.openFile?.();
      } catch (err: any) {
        gawContext?.toast?.error?.(
          `Failed to open local database: ${err?.message || 'Unknown error'}`
        );
      }
    },
    [storageEngine, h2BridgeEngine, gawContext]
  );

  // Clear all entries from the recent databases history after confirmation
  const handleClearRecentDatabases = useCallback(async () => {
    const confirmed = gawContext?.dialog?.confirm
      ? await gawContext.dialog.confirm({
          title: 'Clear Recent Databases?',
          message:
            'This will remove all entries from the recent databases list. Your actual database files will not be affected.',
          confirmLabel: 'Clear List',
          cancelLabel: 'Cancel',
        })
      : true;
    if (!confirmed) return;

    if (gawContext?.workspace?.clearRecentFiles) {
      gawContext.workspace.clearRecentFiles();
    } else {
      RecentFilesManager.clearRecentFiles();
    }
    setRecentFiles([]);
    gawContext?.toast?.info?.('Cleared recent databases list.');
  }, [gawContext]);

  // Monaco IDE Layout state
  const [activeActivity, setActiveActivity] = useState<ActivityBarTab>('explorer');
  const [isPrimarySidebarOpen, setIsPrimarySidebarOpen] = useState(true);

  useEffect(() => {
    const unsub = gawContext?.eventBus?.on('ide_toggle_sidebar', () => {
      setIsPrimarySidebarOpen((prev) => !prev);
    });
    return () => {
      unsub?.();
    };
  }, [gawContext?.eventBus]);
  const [showCommandPalette, setShowCommandPalette] = useState(false);
  const [commandPaletteQuery, setCommandPaletteQuery] = useState('');
  const [paletteSelectedIndex, setPaletteSelectedIndex] = useState(0);
  const [activeMenu, setActiveMenu] = useState<MenuKey | null>(null);
  const [openSubmenuKey, setOpenSubmenuKey] = useState<string | null>(null);
  const [openNestedSubmenuKey, setOpenNestedSubmenuKey] = useState<string | null>(null);
  const [focusedMenuIndex, setFocusedMenuIndex] = useState<number>(-1);
  const [focusedSubmenuIndex, setFocusedSubmenuIndex] = useState<number>(-1);
  const [focusedNestedSubmenuIndex, setFocusedNestedSubmenuIndex] = useState<number>(-1);
  const [showAboutModal, setShowAboutModal] = useState(false);

  // Refs synced on every render so the capture-phase keydown handler always sees current menu state
  const menuDefinitionsRef = useRef<Record<MenuKey, MenuItemDef[]>>({} as Record<MenuKey, MenuItemDef[]>);
  const openSubmenuKeyRef = useRef<string | null>(null);
  const openNestedSubmenuKeyRef = useRef<string | null>(null);
  const focusedMenuIndexRef = useRef<number>(-1);
  const focusedSubmenuIndexRef = useRef<number>(-1);
  const focusedNestedSubmenuIndexRef = useRef<number>(-1);
  openSubmenuKeyRef.current = openSubmenuKey;
  openNestedSubmenuKeyRef.current = openNestedSubmenuKey;
  focusedMenuIndexRef.current = focusedMenuIndex;
  focusedSubmenuIndexRef.current = focusedSubmenuIndex;
  focusedNestedSubmenuIndexRef.current = focusedNestedSubmenuIndex;

  // Standardized IDE shortcuts, chord state, and Bridge Interactions Log modal
  const [customShortcuts, setCustomShortcuts] = useState<CustomShortcutOverrides>(() =>
    loadCustomShortcuts()
  );
  const [isRecordingShortcut, setIsRecordingShortcut] = useState(false);
  const [showBridgeLogModal, setShowBridgeLogModal] = useState(false);
  const [pendingChordPrefix, setPendingChordPrefix] = useState<string | null>(null);
  const pendingChordPrefixRef = useRef<string | null>(null);
  const pendingChordTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const shortcutLookup = useMemo(() => buildShortcutLookup(customShortcuts), [customShortcuts]);
  const getMenuShortcut = useCallback(
    (actionId: ShortcutActionId): string =>
      formatBindingsForMenu(getEffectiveBindings(actionId, customShortcuts)),
    [customShortcuts]
  );

  const clearPendingChord = useCallback(() => {
    if (pendingChordTimerRef.current) {
      clearTimeout(pendingChordTimerRef.current);
      pendingChordTimerRef.current = null;
    }
    pendingChordPrefixRef.current = null;
    setPendingChordPrefix(null);
  }, []);

  const openTopMenu = useCallback((mKey: MenuKey) => {
    const items = menuDefinitionsRef.current[mKey] || [];
    setActiveMenu(mKey);
    setOpenSubmenuKey(null);
    setOpenNestedSubmenuKey(null);
    setFocusedSubmenuIndex(-1);
    setFocusedNestedSubmenuIndex(-1);
    setFocusedMenuIndex(findFirstEnabledIndex(items));
  }, []);

  const closeAllMenus = useCallback((refocusEditor = false) => {
    setActiveMenu(null);
    setOpenSubmenuKey(null);
    setOpenNestedSubmenuKey(null);
    setFocusedMenuIndex(-1);
    setFocusedSubmenuIndex(-1);
    setFocusedNestedSubmenuIndex(-1);
    if (refocusEditor) {
      setTimeout(() => editorRef.current?.focus(), 10);
    }
  }, []);

  useEffect(() => {
    return () => {
      if (pendingChordTimerRef.current) {
        clearTimeout(pendingChordTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    setOpenSubmenuKey(null);
    setFocusedSubmenuIndex(-1);
  }, [activeMenu]);

  // Keep IDE shortcut overrides & recording lock synced with the Keyboard Shortcuts system component
  useEffect(() => {
    const bus = gawContext?.eventBus;
    if (!bus) return;
    const unsubChanged = bus.on('ide_shortcuts_changed', (next: CustomShortcutOverrides) => {
      setCustomShortcuts(next && typeof next === 'object' ? next : loadCustomShortcuts());
    });
    const unsubRecording = bus.on('ide_shortcut_recording', (recording: boolean) => {
      setIsRecordingShortcut(Boolean(recording));
    });
    return () => {
      unsubChanged?.();
      unsubRecording?.();
    };
  }, [gawContext?.eventBus]);

  const menubarRef = useRef<HTMLDivElement>(null);
  const monacoRef = useRef<any>(null);
  const handleSaveActiveTabRef = useRef<(silent?: boolean) => Promise<boolean>>(async () => false);
  const handleSaveSpecificTabRef = useRef<(tabId: string) => Promise<boolean>>(async () => false);
  const saveDirtyTabsRef = useRef<() => Promise<void>>(async () => {});
  const handleDeleteActiveItemRef = useRef<() => void>(() => {});
  const handleToggleCommentsRef = useRef<() => void>(() => {});
  const handleToggleViewInIDERef = useRef<() => void>(() => {});
  const handleOpenSaveAsRef = useRef<() => void>(() => {});
  const handleOpenRenameRef = useRef<() => void>(() => {});
  const shortcutActionHandlersRef = useRef<Partial<Record<ShortcutActionId, () => void>>>({});
  const savedCursorPosRef = useRef<Record<string, { lineNumber: number; column: number }>>({});
  const pendingRevealLineRef = useRef<{ tabId: string; line: number } | null>(null);
  const sqlCompletionProviderRef = useRef<any>(null);
  const markerListenerRef = useRef<any>(null);
  const updateMarkersRef = useRef<() => void>(() => {});
  const deletedQueriesUndoStackRef = useRef<
    Array<{
      id: string;
      name: string;
      description: string;
      query: string;
      params?: string;
      layout?: string;
      created_at?: string;
    }>
  >([]);
  const [deletedQueriesCount, setDeletedQueriesCount] = useState(0);
  const closedTabsStackRef = useRef<
    Array<{
      tab: TabItem;
      index: number;
      wasViewToggled: boolean;
    }>
  >([]);
  const [closedTabsCount, setClosedTabsCount] = useState(0);
  // Confirmation modal state shown before closing one or all dirty IDE tabs
  const [pendingCloseTabs, setPendingCloseTabs] = useState<
    | { mode: 'single'; tabId: string; tabTitle: string }
    | { mode: 'all'; dirtyCount: number }
    | null
  >(null);

  const [formatOnSave, setFormatOnSave] = useState(() => {
    return safeStorage.getItem('gaw_format_on_save') !== 'false';
  });
  const [editorFontSize, setEditorFontSize] = useState(() => {
    const parsed = Number(safeStorage.getItem('gaw_editor_font_size'));
    return [12, 13, 14, 16].includes(parsed) ? parsed : 13;
  });
  const [editorTabSize, setEditorTabSize] = useState(() => {
    const parsed = Number(safeStorage.getItem('gaw_editor_tab_size'));
    return parsed === 2 || parsed === 4 ? parsed : 2;
  });
  const [showMinimap, setShowMinimap] = useState(() => {
    return safeStorage.getItem('gaw_editor_minimap') === 'true';
  });
  // Builder Preference: when true (default), clicking an unopened Explorer item opens Code View;
  // when false, newly opened Explorer tabs start in Alternate View (Live UI / Data / Results / Report).
  const [defaultCodeView, setDefaultCodeView] = useState(() => {
    return safeStorage.getItem('gaw_default_code_view') !== 'false';
  });
  const defaultCodeViewRef = useRef<boolean>(defaultCodeView);
  defaultCodeViewRef.current = defaultCodeView;
  const [toolbarsConfig, setToolbarsConfig] = useState<BuilderToolbarsPrefs>(() =>
    loadToolbarsConfig()
  );
  const actionRuntimeMapRef = useRef<IDEActionRuntimeMap>({});
  const [isFormatting, setIsFormatting] = useState(false);
  const [cursorPos, setCursorPos] = useState({ line: 1, col: 1 });

  // Sync Monaco editor, IDE layout, toolbar layout, and external action calls live via eventBus
  useEffect(() => {
    const unsubEditor = gawContext?.eventBus?.on('ide_editor_prefs_changed', (prefs: any) => {
      if (!prefs || typeof prefs !== 'object') return;
      if (typeof prefs.fontSize === 'number') setEditorFontSize(prefs.fontSize);
      if (typeof prefs.tabSize === 'number') setEditorTabSize(prefs.tabSize);
      if (typeof prefs.formatOnSave === 'boolean') setFormatOnSave(prefs.formatOnSave);
      if (typeof prefs.showMinimap === 'boolean') setShowMinimap(prefs.showMinimap);
      if (typeof prefs.defaultCodeView === 'boolean') setDefaultCodeView(prefs.defaultCodeView);
    });
    const unsubLayout = gawContext?.eventBus?.on('ide_layout_prefs_changed', (layout: any) => {
      if (!layout || typeof layout !== 'object') return;
      if (typeof layout.ideSidebarWidth === 'number') {
        const clamped = Math.max(180, Math.min(650, Math.round(layout.ideSidebarWidth)));
        setSidebarWidth(clamped);
      }
    });
    const unsubToolbars = gawContext?.eventBus?.on('ide_toolbars_changed', (nextToolbars: any) => {
      if (nextToolbars && typeof nextToolbars === 'object' && Array.isArray(nextToolbars.toolbars)) {
        setToolbarsConfig(sanitizeToolbarsConfig(nextToolbars));
      } else {
        setToolbarsConfig(loadToolbarsConfig());
      }
    });
    const unsubBuilderPrefs = gawContext?.eventBus?.on('builder_prefs_changed', () => {
      setToolbarsConfig(loadToolbarsConfig());
      setDefaultCodeView(safeStorage.getItem('gaw_default_code_view') !== 'false');
    });
    const unsubExecuteAction = gawContext?.eventBus?.on(
      'ide_execute_action',
      (actionId: IDEActionId) => {
        const runtime = actionRuntimeMapRef.current[actionId];
        if (runtime && !runtime.disabled) {
          runtime.run();
        }
      }
    );
    return () => {
      unsubEditor?.();
      unsubLayout?.();
      unsubToolbars?.();
      unsubBuilderPrefs?.();
      unsubExecuteAction?.();
    };
  }, [gawContext?.eventBus]);

  const handleToggleMinimap = useCallback(() => {
    setShowMinimap((prev) => {
      const next = !prev;
      safeStorage.setItem('gaw_editor_minimap', String(next));
      gawContext?.eventBus?.emit?.('ide_editor_prefs_changed', { showMinimap: next });
      return next;
    });
  }, [gawContext?.eventBus]);

  const handleToggleDefaultCodeView = useCallback(() => {
    setDefaultCodeView((prev) => {
      const next = !prev;
      safeStorage.setItem('gaw_default_code_view', String(next));
      gawContext?.eventBus?.emit?.('ide_editor_prefs_changed', { defaultCodeView: next });
      gawContext?.toast?.info?.(
        next
          ? 'Default Code View: On (new Explorer tabs open in Code / SQL / JSON).'
          : 'Default Code View: Off (new Explorer tabs open in Live UI / Data / Results / Report).'
      );
      return next;
    });
  }, [gawContext]);

  // Explorer Tree Expansion with persistence across leaving/returning to IDE
  const [expandedFolders, setExpandedFolders] = useState<Record<string, boolean>>(() => {
    const defaults: Record<string, boolean> = {
      plugins: true,
      pluginsUser: true,
      pluginsSystem: true,
      tables: true,
      tablesUser: true,
      tablesSystem: false,
      views: true,
      viewsUser: true,
      viewsSystem: false,
      queries: true,
      reports: true,
    };
    try {
      const saved = safeStorage.getItem('gaw_ide_expanded_folders');
      if (saved) {
        return { ...defaults, ...JSON.parse(saved) };
      }
    } catch (e) {
      console.warn('Error reading gaw_ide_expanded_folders:', e);
    }
    return defaults;
  });

  const toggleFolder = useCallback((folder: string) => {
    setExpandedFolders((prev) => {
      const next = { ...prev, [folder]: !prev[folder] };
      try {
        safeStorage.setItem('gaw_ide_expanded_folders', JSON.stringify(next));
      } catch (e) {
        console.warn('Error saving gaw_ide_expanded_folders:', e);
      }
      return next;
    });
  }, []);

  // Primary Sidebar Scroll Position Persistence across leaving/returning to IDE (debounced to avoid per-frame storage writes)
  const sidebarContentRef = useRef<HTMLDivElement>(null);
  const sidebarScrollTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    const savedScroll = safeStorage.getItem('gaw_ide_sidebar_scroll');
    if (savedScroll && sidebarContentRef.current) {
      sidebarContentRef.current.scrollTop = Number(savedScroll) || 0;
    }
    return () => {
      if (sidebarScrollTimerRef.current) {
        clearTimeout(sidebarScrollTimerRef.current);
      }
    };
  }, []);

  const handleSidebarScroll = useCallback((e: React.UIEvent<HTMLDivElement>) => {
    const scrollTop = e.currentTarget.scrollTop;
    if (sidebarScrollTimerRef.current) {
      clearTimeout(sidebarScrollTimerRef.current);
    }
    sidebarScrollTimerRef.current = setTimeout(() => {
      safeStorage.setItem('gaw_ide_sidebar_scroll', String(scrollTop));
      sidebarScrollTimerRef.current = null;
    }, 200);
  }, []);

  // Primary Sidebar adjustable width state with persistence
  const [sidebarWidth, setSidebarWidth] = useState<number>(() => {
    const saved = safeStorage.getItem('gaw_ide_sidebar_width');
    return saved ? Math.max(180, Math.min(650, parseInt(saved, 10))) : 260;
  });
  const [isResizingSidebar, setIsResizingSidebar] = useState(false);
  const sidebarContainerRef = useRef<HTMLDivElement>(null);
  const sidebarWidthRef = useRef(sidebarWidth);
  sidebarWidthRef.current = sidebarWidth;

  useEffect(() => {
    if (!isResizingSidebar) return;
    document.body.style.cursor = 'col-resize';

    const handleMouseMove = (e: MouseEvent) => {
      const containerLeft = sidebarContainerRef.current?.getBoundingClientRect().left ?? 48;
      const newWidth = Math.max(180, Math.min(650, e.clientX - containerLeft));
      setSidebarWidth(newWidth);
    };

    const handleMouseUp = () => {
      setIsResizingSidebar(false);
      safeStorage.setItem('gaw_ide_sidebar_width', sidebarWidthRef.current.toString());
      gawContext?.eventBus?.emit?.('ide_layout_prefs_changed', {
        ideSidebarWidth: sidebarWidthRef.current,
      });
      document.body.style.cursor = '';
    };

    window.addEventListener('mousemove', handleMouseMove);
    window.addEventListener('mouseup', handleMouseUp);
    return () => {
      document.body.style.cursor = '';
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', handleMouseUp);
    };
  }, [isResizingSidebar, gawContext?.eventBus]);

  // Full-Text Search in Files State
  const [searchQuery, setSearchQuery] = useState('');
  const [searchMatchCase, setSearchMatchCase] = useState(false);

  // Tab management
  const [tabs, setTabs] = useState<TabItem[]>(() => {
    let initialList: TabItem[] = [];
    if (initialTab?.type === 'sql') {
      const cleanName = initialTab.name ? initialTab.name.replace(/\.sql$/i, '') : 'Query';
      initialList = [
        {
          id: 'tab_sql_1',
          title: cleanName,
          type: 'sql',
          content:
            initialTab.code ||
            'SELECT ship_country, COUNT(id) AS total_orders, ROUND(SUM(total_amount), 2) AS total_revenue\nFROM orders\nGROUP BY ship_country\nORDER BY total_revenue DESC;',
        },
      ];
    } else if (initialTab?.type === 'query') {
      const q = engine.getSavedQueries().find((x) => x.id === initialTab.id || x.name === initialTab.name);
      const cleanName = (initialTab.name || (q ? q.name : 'Query')).replace(/\.sql$/i, '');
      initialList = [
        {
          id: `tab_query_${initialTab.id || (q ? q.id : Date.now())}`,
          title: cleanName,
          type: 'query',
          content: initialTab.code || (q ? q.query : 'SELECT 1;'),
          queryId: initialTab.id || (q ? q.id : undefined),
        },
      ];
    } else if (initialTab?.type === 'table' && initialTab.name) {
      const cleanName = initialTab.name.replace(/\.sql$/i, '');
      initialList = [
        {
          id: `tab_table_${cleanName}`,
          title: cleanName,
          type: 'table',
          content: engine.getTableIDEScript(cleanName),
          tableName: cleanName,
        },
      ];
    } else if (initialTab?.type === 'plugin' && initialTab.id) {
      const plugins = engine.getPlugins();
      const p = plugins.find((item) => item.id === initialTab.id);
      if (p) {
        initialList = [
          {
            id: `tab_plugin_${p.id}`,
            title: formatPluginFilename(p.name),
            type: 'plugin',
            content: p.code,
            pluginId: p.id,
          },
        ];
      }
    }
    if (initialList.length === 0) {
      const defaultPlugins = engine.getPlugins();
      const helloPlugin = defaultPlugins.find((p) => p.id === 'plugin_hello_world') || defaultPlugins[0];
      initialList = [
        ...(helloPlugin
          ? [
              {
                id: `tab_plugin_${helloPlugin.id}`,
                title: formatPluginFilename(helloPlugin.name),
                type: 'plugin' as const,
                content: helloPlugin.code,
                pluginId: helloPlugin.id,
              },
            ]
          : []),
      ];
    }
    return initialList.map((t) => ({
      ...t,
      savedContent: t.content,
      isDirty: false,
    }));
  });

  const [activeTabId, setActiveTabId] = useState<string>(tabs[0]?.id || '');
  const activeTab = tabs.find((t) => t.id === activeTabId) || tabs[0];
  const activeTabIdRef = useRef<string>(activeTabId);
  activeTabIdRef.current = activeTabId;
  const tabsRef = useRef<TabItem[]>(tabs);
  tabsRef.current = tabs;

  // Toggle View inside IDE (Ctrl+Shift+K) - Code <-> Preview/Data/Results/Report
  const [toggledTabIds, setToggledTabIds] = useState<Record<string, boolean>>({});
  const toggledTabIdsRef = useRef<Record<string, boolean>>(toggledTabIds);
  toggledTabIdsRef.current = toggledTabIds;
  const isViewToggled = !!(activeTabId && toggledTabIds[activeTabId]);
  const isViewToggledRef = useRef<boolean>(isViewToggled);
  isViewToggledRef.current = isViewToggled;
  const isEditingCode = Boolean(activeTab && !isViewToggled);

  // Clear editorRef whenever Monaco unmounts (no active tab or switched to alternate/live view)
  // so save/format handlers never read stale text from a disposed Monaco instance.
  useEffect(() => {
    if (!activeTab || isViewToggled) {
      editorRef.current = null;
    }
  }, [activeTab, isViewToggled]);

  // Checks whether a tab has unsaved edits, including live uncommitted text in Monaco for the active tab
  const isTabDirtyLive = useCallback((tab: TabItem): boolean => {
    if (tab.isDirty) return true;
    if (tab.id === activeTabIdRef.current && editorRef.current && !isViewToggledRef.current) {
      const savedBaseline = tab.savedContent !== undefined ? tab.savedContent : tab.content;
      try {
        return editorRef.current.getValue() !== savedBaseline;
      } catch {
        return Boolean(tab.isDirty);
      }
    }
    return false;
  }, []);

  // Warn the user before closing/reloading the browser tab if any open IDE tab has unsaved edits
  useEffect(() => {
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      if (tabsRef.current.some((t) => isTabDirtyLive(t))) {
        e.preventDefault();
        e.returnValue = '';
      }
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [isTabDirtyLive]);

  const handleToggleViewInIDE = useCallback(() => {
    if (!activeTabId) return;
    setToggledTabIds((prev) => ({
      ...prev,
      [activeTabId]: !prev[activeTabId],
    }));
  }, [activeTabId]);

  // Immediately closes a single tab (optionally recording it on the Undo Close Tab stack)
  const forceCloseTab = useCallback((idToClose: string, recordInHistory: boolean = true) => {
    const currentTabs = tabsRef.current;
    const idx = currentTabs.findIndex((t) => t.id === idToClose);
    if (idx === -1) return;

    const closingTab = currentTabs[idx];
    if (recordInHistory) {
      closedTabsStackRef.current.push({
        tab: closingTab,
        index: idx,
        wasViewToggled: Boolean(toggledTabIdsRef.current[closingTab.id]),
      });
      if (closedTabsStackRef.current.length > 25) {
        closedTabsStackRef.current.shift();
      }
      setClosedTabsCount(closedTabsStackRef.current.length);
    }

    const nextTabs = currentTabs.filter((t) => t.id !== idToClose);
    setTabs(nextTabs);
    setActiveTabId((currentActive) => {
      if (currentActive === idToClose) {
        const fallback = nextTabs[Math.min(idx, nextTabs.length - 1)];
        return fallback ? fallback.id : '';
      }
      return currentActive;
    });
  }, []);

  // Immediately closes all open tabs (optionally recording them on the Undo Close Tab stack)
  const forceCloseAllTabs = useCallback((recordInHistory: boolean = true) => {
    const currentTabs = tabsRef.current;
    if (currentTabs.length === 0) return;

    if (recordInHistory) {
      const curActive = activeTabIdRef.current;
      const inactiveEntries = currentTabs
        .map((tab, index) => ({
          tab,
          index,
          wasViewToggled: Boolean(toggledTabIdsRef.current[tab.id]),
        }))
        .filter((entry) => entry.tab.id !== curActive);

      const activeEntry = currentTabs
        .map((tab, index) => ({
          tab,
          index,
          wasViewToggled: Boolean(toggledTabIdsRef.current[tab.id]),
        }))
        .find((entry) => entry.tab.id === curActive);

      const orderedToPush = activeEntry ? [...inactiveEntries, activeEntry] : inactiveEntries;
      closedTabsStackRef.current.push(...orderedToPush);
      if (closedTabsStackRef.current.length > 25) {
        closedTabsStackRef.current = closedTabsStackRef.current.slice(-25);
      }
      setClosedTabsCount(closedTabsStackRef.current.length);
    }

    setTabs([]);
    setActiveTabId('');
  }, []);

  // Close a single tab: prompts with Save & Close / Discard / Cancel when the tab has unsaved changes
  const closeTab = useCallback(
    (idToClose: string) => {
      const targetTab = tabsRef.current.find((t) => t.id === idToClose);
      if (!targetTab) return;
      if (isTabDirtyLive(targetTab)) {
        setPendingCloseTabs({
          mode: 'single',
          tabId: targetTab.id,
          tabTitle: targetTab.title,
        });
        return;
      }
      forceCloseTab(idToClose, true);
    },
    [isTabDirtyLive, forceCloseTab]
  );

  // Close all open tabs: prompts when any open tab has unsaved edits
  const closeAllTabs = useCallback(() => {
    const currentTabs = tabsRef.current;
    if (currentTabs.length === 0) return;
    const dirtyCount = currentTabs.filter((t) => isTabDirtyLive(t)).length;
    if (dirtyCount > 0) {
      setPendingCloseTabs({ mode: 'all', dirtyCount });
      return;
    }
    forceCloseAllTabs(true);
  }, [isTabDirtyLive, forceCloseAllTabs]);

  // Restore the most recently closed IDE tab in its previous slot and view-toggle state
  const handleUndoCloseTab = useCallback(() => {
    const entry = closedTabsStackRef.current.pop();
    setClosedTabsCount(closedTabsStackRef.current.length);
    if (!entry) {
      gawContext?.toast?.info?.('No recently closed tabs to restore.');
      return;
    }

    setTabs((prev) => {
      if (prev.some((t) => t.id === entry.tab.id)) {
        return prev;
      }
      const next = [...prev];
      const insertAt = Math.max(0, Math.min(entry.index, next.length));
      next.splice(insertAt, 0, entry.tab);
      return next;
    });
    if (entry.wasViewToggled) {
      setToggledTabIds((prev) => ({
        ...prev,
        [entry.tab.id]: true,
      }));
    }
    setActiveTabId(entry.tab.id);
  }, [gawContext]);

  // Keep IDE tabs, undo stacks, and cached results cleanly synchronized when the active database
  // is replaced/reloaded/closed or when an object is deleted externally via App.tsx.
  useEffect(() => {
    const bus = gawContext?.eventBus;
    if (!bus) return;

    const unsubDbSwitched = bus.on('db_switched', () => {
      closedTabsStackRef.current = [];
      setClosedTabsCount(0);
      deletedQueriesUndoStackRef.current = [];
      setDeletedQueriesCount(0);
      savedCursorPosRef.current = {};
      lastExecutedTabContentRef.current = '';
      queryResultsTabIdRef.current = '';
      setQueryResults([]);
      setFullLoadedTables({});
      setToggledTabIds({});
      setPendingCloseTabs(null);

      // Reset open tabs to the newly loaded database's default starting component
      const freshPlugins = engine.getPlugins();
      const defaultPlugin =
        freshPlugins.find((p) => p.id === 'plugin_hello_world') ||
        freshPlugins.find((p) => !isSystemPlugin(p)) ||
        freshPlugins[0];
      if (defaultPlugin) {
        const nextTab: TabItem = {
          id: `tab_plugin_${defaultPlugin.id}`,
          title: formatPluginFilename(defaultPlugin.name),
          type: 'plugin',
          content: defaultPlugin.code,
          savedContent: defaultPlugin.code,
          isDirty: false,
          pluginId: defaultPlugin.id,
        };
        setTabs([nextTab]);
        setActiveTabId(nextTab.id);
      } else {
        setTabs([]);
        setActiveTabId('');
      }
      setDbVersion((v) => v + 1);
    });

    const unsubObjectDeleted = bus.on(
      'object_deleted',
      (payload?: { type: 'plugin' | 'table' | 'query' | 'report'; id?: string; name?: string; deletedQuery?: any }) => {
        if (!payload) return;
        const { type, id, name, deletedQuery } = payload;

        // If a query was deleted via App.tsx, capture its snapshot for Edit -> Restore Deleted Query
        if (type === 'query' && deletedQuery && deletedQuery.id) {
          const alreadyTracked = deletedQueriesUndoStackRef.current.some((q) => q.id === deletedQuery.id);
          if (!alreadyTracked) {
            deletedQueriesUndoStackRef.current.push({
              id: deletedQuery.id,
              name: deletedQuery.name,
              description: deletedQuery.description || '',
              query: deletedQuery.query,
              params: deletedQuery.params,
              layout: deletedQuery.layout,
              created_at: deletedQuery.created_at,
            });
            setDeletedQueriesCount(deletedQueriesUndoStackRef.current.length);
          }
        }

        const matchesTab = (t: TabItem) => {
          if (type === 'plugin') return t.type === 'plugin' && Boolean(id) && t.pluginId === id;
          if (type === 'report') return t.type === 'report' && Boolean(id) && t.reportId === id;
          if (type === 'query') {
            return (t.type === 'query' || t.type === 'sql') && Boolean(id) && t.queryId === id;
          }
          if (type === 'table' && name) {
            const tabTbl = (t.tableName || t.title).replace(/\.sql$/i, '').toLowerCase();
            return t.type === 'table' && tabTbl === name.toLowerCase();
          }
          return false;
        };

        // Prune matching entries from Undo Close Tab history so deleted objects cannot be ghost-restored
        const beforeCount = closedTabsStackRef.current.length;
        closedTabsStackRef.current = closedTabsStackRef.current.filter((entry) => !matchesTab(entry.tab));
        if (closedTabsStackRef.current.length !== beforeCount) {
          setClosedTabsCount(closedTabsStackRef.current.length);
        }

        // Remove matching open tabs cleanly without prompting
        const currentTabs = tabsRef.current;
        const remainingTabs = currentTabs.filter((t) => !matchesTab(t));
        if (remainingTabs.length !== currentTabs.length) {
          setTabs(remainingTabs);
          setActiveTabId((curActive) => {
            if (remainingTabs.some((t) => t.id === curActive)) return curActive;
            return remainingTabs[0]?.id || '';
          });
        }
        setDbVersion((v) => v + 1);
      }
    );

    return () => {
      unsubDbSwitched?.();
      unsubObjectDeleted?.();
    };
  }, [gawContext?.eventBus, engine]);

  const getTargetFromTab = useCallback((tab?: TabItem | null): TargetTabInfo | null => {
    if (!tab) return null;
    if (tab.type === 'table') {
      const name = tab.tableName || tab.title.replace(/\.sql$/i, '');
      return { type: 'table', name };
    }
    if (tab.type === 'query' || tab.type === 'sql') {
      const qId = tab.queryId;
      const name = tab.title.replace(/\.sql$/i, '');
      return { type: 'query', id: qId, name };
    }
    if (tab.type === 'plugin') {
      const pId = tab.pluginId;
      const name = tab.title.replace(/\.tsx$/i, '');
      return { type: 'plugin', id: pId, name };
    }
    if (tab.type === 'report') {
      const rId = tab.reportId;
      const name = tab.title.replace(/\.json$/i, '');
      return { type: 'report', id: rId, name };
    }
    return null;
  }, []);

  const currentTargetInfo = useMemo(() => getTargetFromTab(activeTab), [activeTab, getTargetFromTab]);
  const lastNotifiedTargetKeyRef = useRef<string | null>(null);

  useEffect(() => {
    if (!currentTargetInfo) {
      if (lastNotifiedTargetKeyRef.current !== null) {
        lastNotifiedTargetKeyRef.current = null;
        onActiveTabChange?.(null);
      }
      return;
    }
    const key = `${currentTargetInfo.type}:${currentTargetInfo.id || ''}:${currentTargetInfo.name || ''}`;
    if (lastNotifiedTargetKeyRef.current !== key) {
      lastNotifiedTargetKeyRef.current = key;
      onActiveTabChange?.(currentTargetInfo);
    }
  }, [currentTargetInfo, onActiveTabChange]);

  // Switch from IDE mode to App mode (App.handleToggleMode automatically flushes dirty IDE tabs once)
  const handleSwitchToAppMode = useCallback(() => {
    onToggleMode?.('app');
  }, [onToggleMode]);

  // Execution outputs for SQL
  const [queryResults, setQueryResults] = useState<QueryResult[]>([]);
  const [activeResultIndex, setActiveResultIndex] = useState<number>(0);
  const [isExecuting, setIsExecuting] = useState<boolean>(false);

  // Live compilation status for TSX plugins
  const [compileStatus, setCompileStatus] = useState<{
    valid: boolean;
    error?: string;
  }>({ valid: true });

  // Monaco diagnostic marker statistics (errors & warnings) for the active code tab
  const [markerStats, setMarkerStats] = useState({ errors: 0, warnings: 0 });

  // Helper that computes error/warning totals from a Monaco IMarker[] array
  const countMarkers = useCallback(
    (markers: any[]) => {
      const errorSeverity = monacoRef.current?.MarkerSeverity?.Error ?? 8;
      const warningSeverity = monacoRef.current?.MarkerSeverity?.Warning ?? 4;
      let errors = 0;
      let warnings = 0;

      for (const m of markers || []) {
        const severity = m?.severity;
        if (severity === errorSeverity || severity === 8) {
          errors++;
        } else if (severity === warningSeverity || severity === 4) {
          warnings++;
        }
      }

      // If Sucrase compilation failed on a plugin tab and Monaco didn't flag a syntax error, still count 1 error
      if (activeTab?.type === 'plugin' && !compileStatus.valid && compileStatus.error && errors === 0) {
        errors = 1;
      }

      setMarkerStats((prev) =>
        prev.errors === errors && prev.warnings === warnings ? prev : { errors, warnings }
      );
    },
    [compileStatus, activeTab?.type]
  );

  // Query Monaco for the active model's diagnostics using model.uri (property, not method)
  const updateMarkers = useCallback(() => {
    if (!activeTab || isViewToggled) {
      setMarkerStats((prev) => (prev.errors === 0 && prev.warnings === 0 ? prev : { errors: 0, warnings: 0 }));
      return;
    }
    if (!monacoRef.current || !editorRef.current) return;
    const model = editorRef.current.getModel?.();
    if (!model) {
      setMarkerStats((prev) => (prev.errors === 0 && prev.warnings === 0 ? prev : { errors: 0, warnings: 0 }));
      return;
    }
    try {
      // Monaco ITextModel exposes `uri` as a property (not `getUri()`).
      const resource = model.uri;
      const markers = monacoRef.current.editor.getModelMarkers({ resource });
      countMarkers(markers);
    } catch {
      // ignore transient model disposal races
    }
  }, [activeTab, isViewToggled, countMarkers]);

  updateMarkersRef.current = updateMarkers;

  // Dispose global Monaco listeners when GAWIDE unmounts so toggled/closed views never leak handlers
  useEffect(() => {
    return () => {
      try {
        markerListenerRef.current?.dispose?.();
      } catch {
        // ignore
      }
      try {
        sqlCompletionProviderRef.current?.dispose?.();
      } catch {
        // ignore
      }
    };
  }, []);

  // Preview panel toggle for plugins
  const [showLivePreview, setShowLivePreview] = useState<boolean>(false);

  // Open Modal / Dropdown State in standard mode
  const [showOpenMenu, setShowOpenMenu] = useState(false);
  const [openSearch, setOpenSearch] = useState('');
  const [openFilter, setOpenFilter] = useState<'all' | 'plugins' | 'tables' | 'queries' | 'reports'>('all');
  const openMenuRef = useRef<HTMLDivElement>(null);

  // Close Open menu when clicking outside
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (openMenuRef.current && !openMenuRef.current.contains(e.target as Node)) {
        setShowOpenMenu(false);
      }
    };
    if (showOpenMenu) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [showOpenMenu]);

  // Database reactive version
  const [dbVersion, setDbVersion] = useState(0);
  useEffect(() => {
    return engine.subscribe(() => {
      setDbVersion((v) => v + 1);
    });
  }, [engine]);

  // Asynchronous query/view result computation for toggled view in IDE (Code <-> Preview/Data/Results/Report)
  // Table/View previews default to 5,000 rows so large databases open instantaneously; users can load all rows on demand.
  const IDE_TABLE_PREVIEW_LIMIT = 5000;
  const [toggledResultsState, setToggledResultsState] = useState<QueryResult[]>([]);
  const [tablePreviewTruncated, setTablePreviewTruncated] = useState<boolean>(false);
  const [fullLoadedTables, setFullLoadedTables] = useState<Record<string, boolean>>({});
  const lastExecutedTabContentRef = useRef<string>('');
  const queryResultsTabIdRef = useRef<string>('');

  useEffect(() => {
    if (!isViewToggled || !activeTab) {
      setToggledResultsState([]);
      setTablePreviewTruncated(false);
      lastExecutedTabContentRef.current = '';
      return;
    }

    const activeTableName =
      activeTab.type === 'table' ? (activeTab.tableName || activeTab.title).replace(/\.sql$/i, '') : '';
    const isFullTableLoad = activeTab.type === 'table' ? Boolean(fullLoadedTables[activeTableName]) : false;
    // Include dbVersion for read-only table/view previews so mutations refresh the grid automatically,
    // while keeping query/sql tabs keyed without dbVersion so DDL queries do not loop.
    const currentTabKey =
      activeTab.type === 'table'
        ? `${activeTab.id}:${activeTab.type}:full=${isFullTableLoad}:db=${dbVersion}`
        : `${activeTab.id}:${activeTab.type}:${activeTab.content}`;

    // Only reuse queryResults from runCurrentQuery if they belong to this exact active tab
    if (
      (activeTab.type === 'query' || activeTab.type === 'sql') &&
      queryResults.length > 0 &&
      queryResultsTabIdRef.current === activeTab.id
    ) {
      const formatted = queryResults.map((r) => {
        if (!r.columns || r.columns.length === 0 || (r.columns.length === 2 && r.columns[0] === 'status')) {
          return { ...r, columns: ['Status'], values: [['Sql statement ran successfully']] };
        }
        return r;
      });
      setTablePreviewTruncated(false);
      setToggledResultsState(formatted);
      return;
    }

    // Skip re-executing identical tab content when dbVersion updates due to DDL mutations (prevents infinite CPU loops)
    if (lastExecutedTabContentRef.current === currentTabKey) {
      return;
    }
    lastExecutedTabContentRef.current = currentTabKey;

    try {
      if (activeTab.type === 'table') {
        const tableName = activeTableName;
        const qTable = SQLiteEngine.quoteIdent(tableName);

        // Strictly use a read-only SELECT * query for table/view preview grids so toggling views
        // never accidentally executes destructive DDL/DML from the editor buffer.
        try {
          const previewSql = isFullTableLoad
            ? `SELECT * FROM ${qTable};`
            : `SELECT * FROM ${qTable} LIMIT ${IDE_TABLE_PREVIEW_LIMIT + 1};`;
          const { columns, values } = engine.query(previewSql);
          if (!columns || columns.length === 0) {
            setTablePreviewTruncated(false);
            setToggledResultsState([{ columns: ['Status'], values: [['Table or view returned no columns']] }]);
          } else if (!isFullTableLoad && values.length > IDE_TABLE_PREVIEW_LIMIT) {
            setTablePreviewTruncated(true);
            setToggledResultsState([{ columns, values: values.slice(0, IDE_TABLE_PREVIEW_LIMIT) }]);
          } else {
            setTablePreviewTruncated(false);
            setToggledResultsState([{ columns, values }]);
          }
        } catch (selectErr: any) {
          setTablePreviewTruncated(false);
          const msg = selectErr?.message || String(selectErr);
          setToggledResultsState([
            {
              columns: ['Error'],
              values: [[`Unable to preview "${tableName}": ${msg}`]],
              error: msg,
            },
          ]);
        }
      } else if (activeTab.type === 'query' || activeTab.type === 'sql') {
        setTablePreviewTruncated(false);
        if (!activeTab.content || !activeTab.content.trim()) {
          setToggledResultsState([{ columns: ['Status'], values: [['Sql statement ran successfully']] }]);
          return;
        }

        const execRes = engine.exec(activeTab.content);
        if (!execRes || execRes.length === 0) {
          setToggledResultsState([{ columns: ['Status'], values: [['Sql statement ran successfully']] }]);
        } else {
          const formatted = execRes.map((r) => {
            if (!r.columns || r.columns.length === 0 || (r.columns.length === 2 && r.columns[0] === 'status')) {
              return { ...r, columns: ['Status'], values: [['Sql statement ran successfully']] };
            }
            return r;
          });
          setToggledResultsState(formatted);
        }
      }
    } catch (err: any) {
      setTablePreviewTruncated(false);
      setToggledResultsState([{ columns: ['Error'], values: [[err.message || String(err)]], error: err.message }]);
    }
  }, [isViewToggled, activeTabId, activeTab?.type, activeTab?.content, activeTab?.tableName, activeTab?.title, queryResults, dbVersion, engine, fullLoadedTables]);

  // Unified Rename & Save As Dialog State (supports Components, Tables, Views, Queries, Reports)
  interface IDEObjectTarget {
    kind: IDEObjectKind;
    id?: string;
    name: string;
    isSystem: boolean;
    tabId?: string;
    content?: string;
    description?: string;
    isUnsavedScratchpad?: boolean;
  }

  const [objectDialogState, setObjectDialogState] = useState<{
    mode: 'rename' | 'saveAs';
    target: IDEObjectTarget;
    initialName: string;
    initialDescription: string;
    references?: SqlReferenceSummary;
  } | null>(null);

  // Floating Right-Click Context Menu State for the Workspace Explorer
  const [explorerContextMenu, setExplorerContextMenu] = useState<{
    x: number;
    y: number;
    headerLabel: string;
    headerSublabel?: string;
    items: ExplorerContextMenuItem[];
  } | null>(null);

  // Schema state for autocompletion and explorer (depends on dbVersion only so typing in Monaco never re-queries SQLite)
  const schema = useMemo(() => engine.getSchema(), [engine, dbVersion]);
  const allPlugins = useMemo(() => engine.getPlugins(), [engine, dbVersion]);
  const userPlugins = useMemo(() => allPlugins.filter((p) => !isSystemPlugin(p)).sort((a, b) => (a.name || '').localeCompare(b.name || '')), [allPlugins]);
  const systemPlugins = useMemo(() => allPlugins.filter((p) => isSystemPlugin(p)).sort((a, b) => (a.name || '').localeCompare(b.name || '')), [allPlugins]);

  // Pre-compute table & view column metadata once per schema change (instead of issuing
  // synchronous PRAGMA table_info queries during every React render of the Explorer tree)
  const tableColumnsMap = useMemo(() => {
    const map = new Map<string, TableSchema['columns']>();
    for (const table of schema) {
      if (table.columns && table.columns.length > 0) {
        map.set(table.name.toLowerCase(), table.columns);
        continue;
      }
      try {
        const res = engine.query(`PRAGMA table_info(${SQLiteEngine.quoteIdent(table.name)});`);
        if (res && res.values) {
          map.set(
            table.name.toLowerCase(),
            res.values.map((c: any) => ({
              cid: Number(c[0]),
              name: String(c[1]),
              type: String(c[2] || 'TEXT'),
              notnull: Number(c[3]),
              dflt_value: c[4],
              pk: Number(c[5]),
            }))
          );
          continue;
        }
      } catch {
        // ignore PRAGMA errors on broken/unreadable views
      }
      map.set(table.name.toLowerCase(), []);
    }
    return map;
  }, [schema, engine]);

  // O(1) helper to retrieve memoized columns for a table or view schema
  const getTableColumns = useCallback(
    (table: TableSchema) => tableColumnsMap.get(table.name.toLowerCase()) || [],
    [tableColumnsMap]
  );

  const userTables = useMemo(
    () => schema.filter((t) => t.type !== 'view' && !t.isSystem && !engine.isSystemTable(t.name)),
    [schema, engine]
  );
  const systemTables = useMemo(
    () => schema.filter((t) => t.type !== 'view' && (t.isSystem || engine.isSystemTable(t.name))),
    [schema, engine]
  );
  const userViews = useMemo(
    () => schema.filter((t) => t.type === 'view' && !t.isSystem && !engine.isSystemTable(t.name)),
    [schema, engine]
  );
  const systemViews = useMemo(
    () => schema.filter((t) => t.type === 'view' && (t.isSystem || engine.isSystemTable(t.name))),
    [schema, engine]
  );
  const allTables = useMemo(() => [...userTables, ...systemTables], [userTables, systemTables]);
  const allViews = useMemo(() => [...userViews, ...systemViews], [userViews, systemViews]);
  const allQueries = useMemo(() => engine.getSavedQueries(), [engine, dbVersion]);
  const allReports = useMemo(() => engine.getSavedReports(), [engine, dbVersion]);

  // Active item highlighting helper for Explorer Tree
  const isItemActive = useCallback(
    (type: 'plugin' | 'table' | 'query' | 'report' | 'types' | 'json', id?: string, name?: string) => {
      if (!activeTab) return false;
      if (type === 'types') return activeTab.type === 'types';
      if (type === 'json') return activeTab.type === 'json' && activeTab.title === 'package.json';

      const cleanActiveTitle = (activeTab.type === 'table' || activeTab.type === 'query' || activeTab.type === 'sql')
        ? activeTab.title.replace(/\.sql$/i, '')
        : activeTab.title.replace(/\.(tsx|json)$/i, '');
      const cleanInputName = name ? name.replace(/\.(sql|tsx|json)$/i, '') : undefined;

      if (type === 'plugin') {
        if (activeTab.type !== 'plugin') return false;
        return (id && activeTab.pluginId === id) || (cleanInputName && cleanActiveTitle === cleanInputName);
      }
      if (type === 'table') {
        if (activeTab.type !== 'table') return false;
        const activeTableName = activeTab.tableName || cleanActiveTitle;
        return cleanInputName ? activeTableName.toLowerCase() === cleanInputName.toLowerCase() : false;
      }
      if (type === 'query') {
        if (activeTab.type !== 'query' && activeTab.type !== 'sql') return false;
        return (id && activeTab.queryId === id) || (cleanInputName && cleanActiveTitle === cleanInputName);
      }
      if (type === 'report') {
        if (activeTab.type !== 'report') return false;
        return (id && activeTab.reportId === id) || (cleanInputName && cleanActiveTitle === cleanInputName);
      }
      return false;
    },
    [activeTab]
  );

  const getItemClass = useCallback(
    (
      type: 'plugin' | 'table' | 'query' | 'report' | 'types' | 'json',
      id?: string,
      name?: string,
      baseDarkColor = 'text-[#569cd6]',
      baseLightColor = 'text-[#0000ff]'
    ) => {
      const active = isItemActive(type, id, name);
      if (active) {
        return isDark
          ? 'bg-[#094771] text-white font-bold border-l-2 border-l-blue-400 shadow-2xs'
          : 'bg-[#e8f0fe] text-blue-900 font-bold border-l-2 border-l-blue-600 shadow-2xs';
      }
      return isDark
        ? `${baseDarkColor} hover:text-white hover:bg-[#2a2d2e]`
        : `${baseLightColor} hover:text-black hover:bg-slate-100 font-medium`;
    },
    [isItemActive, isDark]
  );

  // Open or Activate an item in a tab.
  // - source: 'explorer' preserves existing tab view state when already open, and applies the
  //   Default Code View builder preference when opening a brand-new tab.
  // - source: 'forceView' always displays the Alternate/Live View (used by menu-launched System UIs & hover Play).
  // - source: 'forceCode' always displays Code View (used by Search-in-Files matches & hover Code icon).
  const openOrActivateItem = useCallback(
    (
      item: TargetTabInfo | { type: 'types' | 'json'; id?: string; name?: string },
      options?: { source?: 'explorer' | 'forceCode' | 'forceView' }
    ) => {
      let tabId = '';
      let title = '';
      let content = '';
      let resolvedQueryId: string | undefined = item.type === 'query' ? item.id : undefined;

      if (item.type === 'plugin' && item.id) {
        const plugins = engine.getPlugins();
        const p = plugins.find((x) => x.id === item.id) || plugins.find((x) => x.name === item.name);
        if (p) {
          tabId = `tab_plugin_${p.id}`;
          title = formatPluginFilename(p.name);
          content = p.code;
        }
      } else if (item.type === 'table' && item.name) {
        const cleanName = item.name.replace(/\.sql$/i, '');
        tabId = `tab_table_${cleanName}`;
        title = cleanName;
        content = engine.getTableIDEScript(cleanName);
      } else if (item.type === 'query') {
        const queries = engine.getSavedQueries();
        const q = queries.find((x) => x.id === item.id || x.name === item.name);
        const cleanName = (item.name || (q ? q.name : 'Query')).replace(/\.sql$/i, '');
        resolvedQueryId = item.id || q?.id;
        tabId = resolvedQueryId ? `tab_query_${resolvedQueryId}` : `tab_query_${Date.now()}`;
        title = cleanName;
        content = item.code || (q ? q.query : 'SELECT 1;');
      } else if (item.type === 'report') {
        const reports = engine.getSavedReports();
        const r = reports.find((x) => x.id === item.id || x.name === item.name);
        if (r) {
          tabId = `tab_report_${r.id}`;
          title = `${r.name}.json`;
          let parsedConfig = {};
          try {
            parsedConfig = typeof r.config === 'string' ? JSON.parse(r.config) : r.config;
          } catch {
            parsedConfig = {};
          }
          content = JSON.stringify(
            {
              id: r.id,
              name: r.name,
              description: r.description,
              query_id: r.query_id,
              custom_sql: r.custom_sql || '',
              config: parsedConfig,
            },
            null,
            2
          );
        }
      } else if (item.type === 'types') {
        tabId = 'tab_types_gaw';
        title = 'gaw.d.ts';
        content = GAW_TYPES_DECLARATION;
      } else if (item.type === 'json' && item.name === 'package.json') {
        tabId = 'tab_package_json';
        title = 'package.json';
        const runtimePkg = gawContext?.reference?.getRuntimePackageInfo?.()?.packageJson;
        content = JSON.stringify(
          runtimePkg || {
            name: 'gawkyy-studio-app',
            version: '1.5.6',
            private: true,
            type: 'module',
            description:
              'Gawkyy Studio in-browser SQLite and React TSX runtime environment for dynamic components.',
            dependencies: {
              react: '^19.0.1',
              'react-dom': '^19.0.1',
              'lucide-react': '^0.546.0',
              'sql.js': '^1.14.2',
              sucrase: '^3.35.1',
              prettier: '^3.9.9',
              tailwindcss: '^4.3.3',
            },
          },
          null,
          2
        );
      } else if (item.type === 'sql') {
        if (!item.id && !item.name && !item.code) {
          // General switch to SQL tab: activate existing SQL tab if one exists
          const existingSql = tabsRef.current.find((t) => t.type === 'sql');
          if (existingSql) {
            setActiveTabId(existingSql.id);
            setShowOpenMenu(false);
            setShowCommandPalette(false);
            if (onClearTargetTab) onClearTargetTab();
            return;
          }
          tabId = `tab_sql_${Date.now()}`;
          title = 'Query';
          content = '-- SQL Query\nSELECT 1;\n';
        } else {
          tabId = item.id || (item.name ? `tab_sql_${item.name}` : `tab_sql_${Date.now()}`);
          title = item.name ? item.name.replace(/\.sql$/i, '') : 'Query';
          content = item.code || 'SELECT * FROM customers LIMIT 25;';
        }
      }

      if (!tabId) return;

      const cleanTableName = item.type === 'table' && item.name ? item.name.replace(/\.sql$/i, '') : undefined;
      const cleanTableLower = cleanTableName?.toLowerCase();
      const cleanQueryName = (item.type === 'query' || item.type === 'sql') && item.name ? item.name.replace(/\.sql$/i, '') : undefined;

      const matchesExistingTab = (t: TabItem) =>
        t.id === tabId ||
        (item.type === 'plugin' && Boolean(item.id) && t.pluginId === item.id) ||
        (item.type === 'table' &&
          Boolean(cleanTableLower) &&
          ((t.tableName && t.tableName.toLowerCase() === cleanTableLower) ||
            t.title.replace(/\.sql$/i, '').toLowerCase() === cleanTableLower)) ||
        (item.type === 'query' &&
          ((Boolean(resolvedQueryId) && t.queryId === resolvedQueryId) ||
            (!resolvedQueryId && Boolean(cleanQueryName) && t.title.replace(/\.sql$/i, '') === cleanQueryName))) ||
        (item.type === 'report' && Boolean(item.id) && t.reportId === item.id);

      const existingMatch = tabsRef.current.find(matchesExistingTab);
      const resolvedTabId = existingMatch ? existingMatch.id : tabId;
      const supportsAlternateView =
        item.type === 'plugin' ||
        item.type === 'table' ||
        item.type === 'query' ||
        item.type === 'report';
      const source = options?.source;

      if (resolvedTabId) {
        if (existingMatch) {
          // Existing open tab: preserve its current Code/Alternate state on Explorer clicks;
          // only force a switch when explicitly requested by a menu UI action or hover quick-button.
          if (source === 'forceView' || (!source && (item as TargetTabInfo).openInView)) {
            setToggledTabIds((prev) => ({
              ...prev,
              [resolvedTabId]: true,
            }));
          } else if (source === 'forceCode') {
            setToggledTabIds((prev) => ({
              ...prev,
              [resolvedTabId]: false,
            }));
          }
        } else {
          // Brand-new tab: explicitly initialize toggled state (clearing any stale closed-tab flag).
          let openAlternate = false;
          if (supportsAlternateView) {
            if (source === 'forceView' || (!source && (item as TargetTabInfo).openInView)) {
              openAlternate = true;
            } else if (source === 'forceCode') {
              openAlternate = false;
            } else if (source === 'explorer') {
              openAlternate = !defaultCodeViewRef.current;
            }
          }
          setToggledTabIds((prev) => ({
            ...prev,
            [resolvedTabId]: openAlternate,
          }));
        }
      }

      if (!existingMatch) {
        const cleanDisplayTitle =
          item.type === 'table'
            ? cleanTableName || title.replace(/\.sql$/i, '')
            : item.type === 'query' || item.type === 'sql'
            ? title.replace(/\.sql$/i, '')
            : title;

        const newTab: TabItem = {
          id: tabId,
          title: cleanDisplayTitle,
          type: item.type as any,
          content,
          savedContent: content,
          isDirty: false,
          pluginId: item.type === 'plugin' ? item.id : undefined,
          tableName: cleanTableName,
          queryId: item.type === 'query' ? resolvedQueryId : undefined,
          reportId: item.type === 'report' ? item.id : undefined,
        };
        setTabs((prev) => (prev.some(matchesExistingTab) ? prev : [...prev, newTab]));
      }

      setActiveTabId(resolvedTabId);
      setShowOpenMenu(false);
      setShowCommandPalette(false);
      if (onClearTargetTab) onClearTargetTab();
    },
    [engine, gawContext?.reference, onClearTargetTab]
  );

  const lastTargetTimestampRef = useRef<number | null>(null);

  const handleCloseCommandPalette = useCallback(() => {
    setShowCommandPalette(false);
    setCommandPaletteQuery('');
    setPaletteSelectedIndex(0);
    setTimeout(() => {
      editorRef.current?.focus();
    }, 20);
  }, []);

  // Reset selected command palette index when query changes
  useEffect(() => {
    setPaletteSelectedIndex(0);
  }, [commandPaletteQuery]);

  // Click outside listener for menubar
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (menubarRef.current && !menubarRef.current.contains(e.target as Node)) {
        closeAllMenus();
      }
    };
    if (activeMenu) {
      document.addEventListener('mousedown', handleClickOutside);
      return () => document.removeEventListener('mousedown', handleClickOutside);
    }
  }, [activeMenu, closeAllMenus]);

  // Unified capture-phase keyboard shortcut, menubar navigation & two-step chord engine (IDE Mode).
  // Supports desktop-style Alt+<key> menus with arrow navigation and indefinite follow-on keys
  // (no timeout while a menu is open), plus physical KeyboardEvent.code chord matching via ideShortcuts.ts.
  useEffect(() => {
    const handleGlobalKeyDown = (e: KeyboardEvent) => {
      // Pause IDE shortcut dispatching while the user is recording a custom shortcut
      if (isRecordingShortcut) {
        return;
      }

      // Escape cancels an active chord first, then closes submenus, menus, or modals
      if (e.key === 'Escape') {
        if (pendingChordPrefixRef.current) {
          e.preventDefault();
          e.stopPropagation();
          clearPendingChord();
          return;
        }
        if (showBridgeLogModal) {
          e.preventDefault();
          e.stopPropagation();
          setShowBridgeLogModal(false);
          setTimeout(() => editorRef.current?.focus(), 10);
          return;
        }
        if (showCommandPalette) {
          e.preventDefault();
          e.stopPropagation();
          handleCloseCommandPalette();
          return;
        }
        if (activeMenu) {
          e.preventDefault();
          e.stopPropagation();
          if (openNestedSubmenuKeyRef.current) {
            setOpenNestedSubmenuKey(null);
            setFocusedNestedSubmenuIndex(-1);
          } else if (openSubmenuKeyRef.current) {
            setOpenSubmenuKey(null);
            setFocusedSubmenuIndex(-1);
          } else {
            closeAllMenus(true);
          }
          return;
        }
        if (showAboutModal) {
          e.preventDefault();
          e.stopPropagation();
          setShowAboutModal(false);
          setTimeout(() => editorRef.current?.focus(), 10);
          return;
        }
        if (pendingCloseTabs) {
          e.preventDefault();
          e.stopPropagation();
          setPendingCloseTabs(null);
          setTimeout(() => editorRef.current?.focus(), 10);
          return;
        }
        if (objectDialogState) {
          e.preventDefault();
          e.stopPropagation();
          setObjectDialogState(null);
          setTimeout(() => editorRef.current?.focus(), 10);
          return;
        }
        if (explorerContextMenu) {
          e.preventDefault();
          e.stopPropagation();
          setExplorerContextMenu(null);
          return;
        }
      }

      // Do not trigger background IDE shortcuts while a modal dialog is open
      if (
        showCommandPalette ||
        Boolean(objectDialogState) ||
        Boolean(pendingCloseTabs) ||
        showBridgeLogModal ||
        showAboutModal
      ) {
        return;
      }

      // 0. Full desktop-style keyboard navigation & indefinite follow-on keys when a top-level menu is open
      // Supports top-level dropdown -> 1st-level flyout (e.g. Database) -> 2nd-level flyout (e.g. Open Recent...)
      if (activeMenu) {
        const items = menuDefinitionsRef.current[activeMenu] || [];
        const curIdx = focusedMenuIndexRef.current;
        const curItem = curIdx >= 0 ? items[curIdx] : undefined;
        const curSubKey = openSubmenuKeyRef.current;
        const subChildren =
          curSubKey &&
          curItem?.children &&
          curSubKey === `${activeMenu}:${curIdx}`
            ? curItem.children
            : null;
        const curSubIdx = focusedSubmenuIndexRef.current;
        const curSubItem = subChildren && curSubIdx >= 0 ? subChildren[curSubIdx] : undefined;
        const curNestedKey = openNestedSubmenuKeyRef.current;
        const nestedChildren =
          subChildren &&
          curNestedKey &&
          curSubItem?.children &&
          curNestedKey === `${curSubKey}:${curSubIdx}`
            ? curSubItem.children
            : null;
        const curNestedIdx = focusedNestedSubmenuIndexRef.current;

        if (e.key === 'ArrowDown') {
          e.preventDefault();
          e.stopPropagation();
          if (nestedChildren) {
            setFocusedNestedSubmenuIndex(
              findNextEnabledIndex(
                nestedChildren,
                curNestedIdx < 0 ? nestedChildren.length - 1 : curNestedIdx,
                1
              )
            );
          } else if (subChildren) {
            setOpenNestedSubmenuKey(null);
            setFocusedNestedSubmenuIndex(-1);
            setFocusedSubmenuIndex(
              findNextEnabledIndex(subChildren, curSubIdx < 0 ? subChildren.length - 1 : curSubIdx, 1)
            );
          } else {
            setOpenSubmenuKey(null);
            setOpenNestedSubmenuKey(null);
            setFocusedSubmenuIndex(-1);
            setFocusedNestedSubmenuIndex(-1);
            setFocusedMenuIndex(
              findNextEnabledIndex(items, curIdx < 0 ? items.length - 1 : curIdx, 1)
            );
          }
          return;
        }

        if (e.key === 'ArrowUp') {
          e.preventDefault();
          e.stopPropagation();
          if (nestedChildren) {
            setFocusedNestedSubmenuIndex(
              findNextEnabledIndex(nestedChildren, curNestedIdx < 0 ? 0 : curNestedIdx, -1)
            );
          } else if (subChildren) {
            setOpenNestedSubmenuKey(null);
            setFocusedNestedSubmenuIndex(-1);
            setFocusedSubmenuIndex(
              findNextEnabledIndex(subChildren, curSubIdx < 0 ? 0 : curSubIdx, -1)
            );
          } else {
            setOpenSubmenuKey(null);
            setOpenNestedSubmenuKey(null);
            setFocusedSubmenuIndex(-1);
            setFocusedNestedSubmenuIndex(-1);
            setFocusedMenuIndex(
              findNextEnabledIndex(items, curIdx < 0 ? 0 : curIdx, -1)
            );
          }
          return;
        }

        if (e.key === 'Home') {
          e.preventDefault();
          e.stopPropagation();
          if (nestedChildren) {
            setFocusedNestedSubmenuIndex(findFirstEnabledIndex(nestedChildren));
          } else if (subChildren) {
            setOpenNestedSubmenuKey(null);
            setFocusedNestedSubmenuIndex(-1);
            setFocusedSubmenuIndex(findFirstEnabledIndex(subChildren));
          } else {
            setOpenSubmenuKey(null);
            setOpenNestedSubmenuKey(null);
            setFocusedSubmenuIndex(-1);
            setFocusedNestedSubmenuIndex(-1);
            setFocusedMenuIndex(findFirstEnabledIndex(items));
          }
          return;
        }

        if (e.key === 'End') {
          e.preventDefault();
          e.stopPropagation();
          if (nestedChildren) {
            setFocusedNestedSubmenuIndex(findLastEnabledIndex(nestedChildren));
          } else if (subChildren) {
            setOpenNestedSubmenuKey(null);
            setFocusedNestedSubmenuIndex(-1);
            setFocusedSubmenuIndex(findLastEnabledIndex(subChildren));
          } else {
            setOpenSubmenuKey(null);
            setOpenNestedSubmenuKey(null);
            setFocusedSubmenuIndex(-1);
            setFocusedNestedSubmenuIndex(-1);
            setFocusedMenuIndex(findLastEnabledIndex(items));
          }
          return;
        }

        if (e.key === 'ArrowRight') {
          e.preventDefault();
          e.stopPropagation();
          if (
            subChildren &&
            !nestedChildren &&
            curSubItem &&
            !curSubItem.disabled &&
            curSubItem.children &&
            curSubItem.children.length > 0
          ) {
            setOpenNestedSubmenuKey(`${curSubKey}:${curSubIdx}`);
            setFocusedNestedSubmenuIndex(findFirstEnabledIndex(curSubItem.children));
          } else if (
            !subChildren &&
            curItem &&
            !curItem.disabled &&
            curItem.children &&
            curItem.children.length > 0
          ) {
            setOpenSubmenuKey(`${activeMenu}:${curIdx}`);
            setOpenNestedSubmenuKey(null);
            setFocusedSubmenuIndex(findFirstEnabledIndex(curItem.children));
            setFocusedNestedSubmenuIndex(-1);
          } else {
            const nextMenu =
              MENU_ORDER[(MENU_ORDER.indexOf(activeMenu) + 1) % MENU_ORDER.length];
            openTopMenu(nextMenu);
          }
          return;
        }

        if (e.key === 'ArrowLeft') {
          e.preventDefault();
          e.stopPropagation();
          if (nestedChildren) {
            setOpenNestedSubmenuKey(null);
            setFocusedNestedSubmenuIndex(-1);
          } else if (subChildren) {
            setOpenSubmenuKey(null);
            setFocusedSubmenuIndex(-1);
          } else {
            const prevMenu =
              MENU_ORDER[(MENU_ORDER.indexOf(activeMenu) - 1 + MENU_ORDER.length) % MENU_ORDER.length];
            openTopMenu(prevMenu);
          }
          return;
        }

        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          e.stopPropagation();
          if (
            nestedChildren &&
            curNestedIdx >= 0 &&
            nestedChildren[curNestedIdx] &&
            !nestedChildren[curNestedIdx].disabled
          ) {
            const chosenNested = nestedChildren[curNestedIdx];
            closeAllMenus();
            chosenNested.action?.();
          } else if (
            subChildren &&
            curSubIdx >= 0 &&
            subChildren[curSubIdx] &&
            !subChildren[curSubIdx].disabled
          ) {
            const chosenChild = subChildren[curSubIdx];
            if (chosenChild.children && chosenChild.children.length > 0) {
              setOpenNestedSubmenuKey(`${curSubKey}:${curSubIdx}`);
              setFocusedNestedSubmenuIndex(findFirstEnabledIndex(chosenChild.children));
            } else {
              closeAllMenus();
              chosenChild.action?.();
            }
          } else if (curItem && !curItem.disabled) {
            if (curItem.children && curItem.children.length > 0) {
              setOpenSubmenuKey(`${activeMenu}:${curIdx}`);
              setOpenNestedSubmenuKey(null);
              setFocusedSubmenuIndex(findFirstEnabledIndex(curItem.children));
              setFocusedNestedSubmenuIndex(-1);
            } else {
              closeAllMenus();
              curItem.action?.();
            }
          }
          return;
        }

        const menuStep = keyboardEventToStepString(e);
        if (!menuStep) return;

        // Pressing a top-level menu's Alt+<key> toggles it closed (if same) or switches directly to that menu
        const switchedMenu = ALT_STEP_TO_MENU[menuStep];
        if (switchedMenu) {
          e.preventDefault();
          e.stopPropagation();
          if (switchedMenu === activeMenu) {
            closeAllMenus(true);
          } else {
            openTopMenu(switchedMenu);
          }
          return;
        }

        // Indefinite follow-on key matching while menu is open (no timeout!):
        // Works for bare letter keys (e.g. Alt+E then P) and ergonomic held-Alt keys.
        if (!e.ctrlKey && !e.metaKey && !e.shiftKey) {
          const bareToken = keyboardEventToKeyToken(e);
          if (bareToken) {
            // 1) If a 2nd-level nested flyout submenu is open, match its mnemonics first
            if (nestedChildren) {
              const matchedNested = nestedChildren.find(
                (child) =>
                  !child.disabled &&
                  child.mnemonic &&
                  child.mnemonic.toUpperCase() === bareToken.toUpperCase()
              );
              if (matchedNested) {
                e.preventDefault();
                e.stopPropagation();
                closeAllMenus();
                matchedNested.action?.();
                return;
              }
            }

            // 2) If a 1st-level flyout submenu is open, match submenu child mnemonic next
            if (subChildren) {
              const matchedChildIdx = subChildren.findIndex(
                (child) =>
                  !child.disabled &&
                  child.mnemonic &&
                  child.mnemonic.toUpperCase() === bareToken.toUpperCase()
              );
              if (matchedChildIdx !== -1) {
                e.preventDefault();
                e.stopPropagation();
                const matchedChild = subChildren[matchedChildIdx];
                if (matchedChild.children && matchedChild.children.length > 0) {
                  setFocusedSubmenuIndex(matchedChildIdx);
                  setOpenNestedSubmenuKey(`${curSubKey}:${matchedChildIdx}`);
                  setFocusedNestedSubmenuIndex(findFirstEnabledIndex(matchedChild.children));
                } else {
                  closeAllMenus();
                  matchedChild.action?.();
                }
                return;
              }
            }

            // 3) Match standardized two-step chords anchored on this menu's Alt+<key>
            // (e.g. Alt+E -> P for Preferences, Alt+E -> I for Invert Selection,
            //  Alt+B -> I for Interactions Log, Alt+V -> R/S/C, Alt+H -> A)
            const menuChordPrefix = MENU_SHORTCUTS[activeMenu];
            const chordAction = shortcutLookup.chordMap.get(menuChordPrefix)?.get(bareToken);
            if (chordAction) {
              e.preventDefault();
              e.stopPropagation();
              closeAllMenus();
              shortcutActionHandlersRef.current[chordAction]?.();
              return;
            }

            // 4) Match explicit mnemonic letter on items inside the active dropdown
            const matchIdx = items.findIndex(
              (item) =>
                !item.disabled &&
                item.mnemonic &&
                item.mnemonic.toUpperCase() === bareToken.toUpperCase()
            );
            if (matchIdx !== -1) {
              e.preventDefault();
              e.stopPropagation();
              const matchedItem = items[matchIdx];
              if (matchedItem.children && matchedItem.children.length > 0) {
                setFocusedMenuIndex(matchIdx);
                setOpenSubmenuKey(`${activeMenu}:${matchIdx}`);
                setOpenNestedSubmenuKey(null);
                setFocusedSubmenuIndex(findFirstEnabledIndex(matchedItem.children));
                setFocusedNestedSubmenuIndex(-1);
              } else {
                closeAllMenus();
                matchedItem.action?.();
              }
              return;
            }
          }

          // Swallow unmatched unmodified keys while a menu is open so they never leak into Monaco
          if (!e.altKey) {
            e.preventDefault();
            e.stopPropagation();
            return;
          }
        }
      }

      const step = keyboardEventToStepString(e);
      if (!step) return;

      // 1. If waiting for the second key of a two-step chord (e.g. "Alt+N" -> "C")
      const activePrefix = pendingChordPrefixRef.current;
      if (activePrefix) {
        e.preventDefault();
        e.stopPropagation();
        clearPendingChord();

        const secondMap = shortcutLookup.chordMap.get(activePrefix);
        let matchedAction = secondMap?.get(step);
        // Ergonomic fallback: if user kept Alt held for the second key (e.g. Alt+N then Alt+C),
        // also match against the bare key token so fast chord typing works smoothly.
        if (!matchedAction && e.altKey && !e.ctrlKey && !e.metaKey && !e.shiftKey) {
          const bareToken = keyboardEventToKeyToken(e);
          if (bareToken) {
            matchedAction = secondMap?.get(bareToken);
          }
        }
        if (matchedAction) {
          closeAllMenus();
          shortcutActionHandlersRef.current[matchedAction]?.();
        }
        return;
      }

      // 2. Skip unmodified keys when focused inside plain form inputs (Search box, etc.) outside Monaco
      const target = e.target as HTMLElement | null;
      const isMonacoInput = Boolean(target?.closest?.('.monaco-editor'));
      const isPlainFormField =
        !isMonacoInput &&
        Boolean(target) &&
        (target!.tagName === 'INPUT' ||
          target!.tagName === 'TEXTAREA' ||
          target!.tagName === 'SELECT' ||
          target!.isContentEditable);
      if (isPlainFormField && !e.ctrlKey && !e.metaKey && !e.altKey) {
        return;
      }

      // 3. Check if this Alt+<key> opens a top-level menu (stays open indefinitely for arrows or follow-on keys)
      const topMenuTarget = ALT_STEP_TO_MENU[step];
      if (topMenuTarget) {
        e.preventDefault();
        e.stopPropagation();
        clearPendingChord();
        openTopMenu(topMenuTarget);
        return;
      }

      // 4. Check if this step initiates a non-menu two-step chord (e.g. Alt+N, Alt+T, Alt+O)
      if (shortcutLookup.chordMap.has(step)) {
        e.preventDefault();
        e.stopPropagation();
        pendingChordPrefixRef.current = step;
        setPendingChordPrefix(step);
        if (pendingChordTimerRef.current) {
          clearTimeout(pendingChordTimerRef.current);
        }
        pendingChordTimerRef.current = setTimeout(() => {
          pendingChordPrefixRef.current = null;
          setPendingChordPrefix(null);
          pendingChordTimerRef.current = null;
        }, 1800);
        return;
      }

      // 5. Check single-step shortcuts (Ctrl+S, Alt+Shift+S, Alt+A, Ctrl+Shift+P, Ctrl+Shift+F, etc.)
      const singleAction = shortcutLookup.singleStepMap.get(step);
      if (singleAction) {
        e.preventDefault();
        e.stopPropagation();
        closeAllMenus();
        shortcutActionHandlersRef.current[singleAction]?.();
      }
    };

    window.addEventListener('keydown', handleGlobalKeyDown, true);
    return () => window.removeEventListener('keydown', handleGlobalKeyDown, true);
  }, [
    isRecordingShortcut,
    showBridgeLogModal,
    showCommandPalette,
    activeMenu,
    showAboutModal,
    objectDialogState,
    explorerContextMenu,
    pendingCloseTabs,
    handleCloseCommandPalette,
    shortcutLookup,
    clearPendingChord,
    openTopMenu,
    closeAllMenus,
  ]);

  // Sync external targetTab request (from Sidebar edit options)
  const lastProcessedTargetKeyRef = useRef<string | null>(null);

  useEffect(() => {
    if (!targetTab) {
      lastProcessedTargetKeyRef.current = null;
      return;
    }
    const key = `${targetTab.type}:${targetTab.id || ''}:${targetTab.name || ''}:${targetTab.timestamp || ''}`;
    if (lastProcessedTargetKeyRef.current === key) {
      return;
    }
    lastProcessedTargetKeyRef.current = key;
    openOrActivateItem(targetTab);
  }, [targetTab, openOrActivateItem]);

  // Debounced compilation status check on plugin edit (avoids synchronous Sucrase
  // transpilation on every single keystroke while typing in Monaco)
  useEffect(() => {
    if (activeTab?.type !== 'plugin') return;
    const codeSnapshot = activeTab.content;
    const pluginIdSnapshot = activeTab.pluginId || 'temp';
    const timer = setTimeout(() => {
      const res = PluginEngine.compile(codeSnapshot, pluginIdSnapshot);
      setCompileStatus({
        valid: res.success,
        error: res.error,
      });
    }, 300);
    return () => clearTimeout(timer);
  }, [activeTab?.content, activeTab?.type, activeTab?.pluginId]);

  // Debounced code feed for the Split Live Preview pane so typing smoothly batches preview refreshes
  const [debouncedPreviewCode, setDebouncedPreviewCode] = useState<string>('');
  const lastPreviewTabIdRef = useRef<string>('');

  useEffect(() => {
    if (!showLivePreview || activeTab?.type !== 'plugin') return;
    const code = activeTab.content;
    // Update immediately when switching to a different plugin tab; debounce while typing in the same tab
    if (lastPreviewTabIdRef.current !== activeTab.id) {
      lastPreviewTabIdRef.current = activeTab.id;
      setDebouncedPreviewCode(code);
      return;
    }
    const timer = setTimeout(() => {
      setDebouncedPreviewCode(code);
    }, 300);
    return () => clearTimeout(timer);
  }, [showLivePreview, activeTab?.id, activeTab?.type, activeTab?.content]);

  // Update diagnostic marker counts (errors & warnings) when switching tabs, editing, or toggling Code <-> Preview
  useEffect(() => {
    if (!activeTab || isViewToggled) {
      setMarkerStats({ errors: 0, warnings: 0 });
      return;
    }
    const timer = setTimeout(() => {
      updateMarkersRef.current();
    }, 150);
    return () => clearTimeout(timer);
  }, [activeTabId, activeTab?.content, isViewToggled, compileStatus, updateMarkers]);

  // Replaces Monaco editor content via executeEdits + pushUndoStop so Ctrl+Z cleanly undoes
  // Prettier formatting instead of wiping the undo history (which editor.setValue() would do).
  const applyFormattedValuePreservingUndo = useCallback((editor: any, formatted: string) => {
    const model = editor?.getModel?.();
    if (!model) return;
    if (model.getValue() === formatted) return;
    const prevPos = editor.getPosition?.();
    const prevScrollTop = editor.getScrollTop?.();
    editor.pushUndoStop?.();
    editor.executeEdits('prettier', [
      {
        range: model.getFullModelRange(),
        text: formatted,
        forceMoveMarkers: true,
      },
    ]);
    editor.pushUndoStop?.();
    if (prevPos) {
      const clampedLine = Math.min(prevPos.lineNumber, model.getLineCount());
      const clampedCol = Math.min(prevPos.column, model.getLineMaxColumn(clampedLine));
      editor.setPosition?.({ lineNumber: clampedLine, column: clampedCol });
    }
    if (typeof prevScrollTop === 'number') {
      editor.setScrollTop?.(prevScrollTop);
    }
  }, []);

  // Prettier Formatting Handler (guarded against re-entry and concurrent tab switches/edits)
  const handleFormatDocument = async () => {
    if (isFormatting || !activeTab || activeTab.type === 'types') return;
    const targetTabId = activeTab.id;
    const targetTabType = activeTab.type;
    const originalContent =
      editorRef.current && !isViewToggledRef.current ? editorRef.current.getValue() : activeTab.content;

    setIsFormatting(true);
    try {
      const lang =
        targetTabType === 'plugin'
          ? 'typescript'
          : targetTabType === 'report' || targetTabType === 'json'
          ? 'json'
          : 'sql';
      const formatted = await CodeFormatter.format(originalContent, lang);
      if (!formatted || formatted === originalContent) return;

      // Only apply to the live Monaco editor if the user is still on the same tab with the same text
      if (activeTabIdRef.current === targetTabId && editorRef.current && !isViewToggledRef.current) {
        if (editorRef.current.getValue() !== originalContent) {
          // User continued typing during async format; abort rather than overwriting their edits
          return;
        }
        applyFormattedValuePreservingUndo(editorRef.current, formatted);
      }

      setTabs((prev) =>
        prev.map((t) => {
          if (t.id !== targetTabId) return t;
          // If the tab's content mutated concurrently while Prettier ran, keep the newer text
          if (t.content !== originalContent && activeTabIdRef.current !== targetTabId) return t;
          return {
            ...t,
            content: formatted,
            isDirty: formatted !== (t.savedContent !== undefined ? t.savedContent : t.content),
          };
        })
      );
    } catch (e) {
      console.warn('Format error:', e);
    } finally {
      setIsFormatting(false);
    }
  };

  // Toggle line comments using Monaco's native language-aware action (uses // for TSX/JS,
  // -- for SQL via setLanguageConfiguration, and preserves the native undo stack)
  const handleToggleComments = useCallback(() => {
    if (!editorRef.current || isViewToggledRef.current) return;
    editorRef.current.focus();
    editorRef.current.getAction('editor.action.commentLine')?.run();
  }, []);

  handleToggleCommentsRef.current = handleToggleComments;

  // Setup Monaco completion providers and cursor tracking on mount
  const handleEditorDidMount: OnMount = (editor, monaco) => {
    editorRef.current = editor;
    monacoRef.current = monaco;

    // Configure SQL line comments in Monaco language registry
    try {
      monaco.languages.setLanguageConfiguration('sql', {
        comments: {
          lineComment: '--',
        },
      });
    } catch {
      // ignore
    }

    // Track Cursor Position for VS Code Status Bar and store per-tab using live activeTabIdRef
    editor.onDidChangeCursorPosition((e) => {
      setCursorPos({ line: e.position.lineNumber, col: e.position.column });
      const currentId = activeTabIdRef.current;
      if (currentId) {
        savedCursorPosRef.current[currentId] = {
          lineNumber: e.position.lineNumber,
          column: e.position.column,
        };
      }
    });

    // Apply any pending search-result line jump or restore saved cursor position on mount
    const currentIdOnMount = activeTabIdRef.current;
    const pendingReveal = pendingRevealLineRef.current;
    if (pendingReveal && (!pendingReveal.tabId || pendingReveal.tabId === currentIdOnMount)) {
      const targetPos = { lineNumber: Math.max(1, pendingReveal.line), column: 1 };
      pendingRevealLineRef.current = null;
      setTimeout(() => {
        try {
          editor.setPosition(targetPos);
          editor.revealPositionInCenter(targetPos);
          editor.focus();
        } catch {
          // ignore
        }
      }, 30);
    } else if (currentIdOnMount && savedCursorPosRef.current[currentIdOnMount]) {
      const savedPos = savedCursorPosRef.current[currentIdOnMount];
      setTimeout(() => {
        try {
          editor.setPosition(savedPos);
          editor.revealPositionInCenter(savedPos);
          editor.focus();
        } catch {
          // ignore
        }
      }, 30);
    }

    // Track Diagnostic Markers (Errors & Warnings) with clean disposal to prevent duplicate/stale listeners
    try {
      if (markerListenerRef.current) {
        markerListenerRef.current.dispose();
        markerListenerRef.current = null;
      }
      markerListenerRef.current = monaco.editor.onDidChangeMarkers(() => {
        updateMarkersRef.current();
      });
      // Immediately sync any markers already cached on the mounted model
      setTimeout(() => updateMarkersRef.current(), 50);
    } catch {
      // ignore
    }

    // All customizable IDE shortcuts (Ctrl+Shift+K, Ctrl+Shift+S, Ctrl+/, Ctrl+Shift+F, etc.)
    // are dispatched centrally by the capture-phase chord engine so user shortcut overrides
    // always take precedence without duplicate Monaco bindings.

    // 1. Register TypeScript & JavaScript extra libs idempotently via setExtraLibs
    // so toggling between Code View and Preview View never duplicates virtual .d.ts files.
    const extraLibs = [
      { content: GAW_TYPES_DECLARATION, filePath: 'file:///node_modules/@types/gaw/index.d.ts' },
      { content: REACT_TYPES_DECLARATION, filePath: 'file:///node_modules/@types/react/index.d.ts' },
      { content: REACT_DOM_TYPES_DECLARATION, filePath: 'file:///node_modules/@types/react-dom/index.d.ts' },
      { content: LUCIDE_TYPES_DECLARATION, filePath: 'file:///node_modules/@types/lucide-react/index.d.ts' },
    ];
    monaco.languages.typescript.typescriptDefaults.setExtraLibs(extraLibs);
    monaco.languages.typescript.javascriptDefaults.setExtraLibs(extraLibs);
    const compilerOptions = {
      target: monaco.languages.typescript.ScriptTarget.ESNext,
      allowNonTextExtensions: true,
      moduleResolution: monaco.languages.typescript.ModuleResolutionKind.NodeJs,
      module: monaco.languages.typescript.ModuleKind.CommonJS,
      noEmit: true,
      esModuleInterop: true,
      allowSyntheticDefaultImports: true,
      jsx: monaco.languages.typescript.JsxEmit.React,
      reactNamespace: 'React',
      allowJs: true,
    };
    monaco.languages.typescript.typescriptDefaults.setCompilerOptions(compilerOptions);
    monaco.languages.typescript.javascriptDefaults.setCompilerOptions(compilerOptions);

    const diagnosticsOptions = {
      noSemanticValidation: false,
      noSyntaxValidation: false,
      diagnosticCodesToIgnore: [
        2305, // Module '...' has no exported member '...'
        2307, // Cannot find module '...'
        2614, // Module '...' has no exported member '...'. Did you mean to use 'import ... from "..."' instead?
        2724, // '...' has no exported member named '...'. Did you mean '...'?
        17016, // The 'jsxFragmentFactory' compiler option must be provided
        7016, // Could not find a declaration file for module
        7006, // Parameter implicitly has an 'any' type
      ],
    };
    monaco.languages.typescript.typescriptDefaults.setDiagnosticsOptions(diagnosticsOptions);
    monaco.languages.typescript.javascriptDefaults.setDiagnosticsOptions(diagnosticsOptions);

    // 2. Schema-aware SQL Autocomplete (queries engine.getSchema() dynamically so newly created
    // tables, views, and columns appear immediately without remounting Monaco)
    if (sqlCompletionProviderRef.current) {
      try {
        sqlCompletionProviderRef.current.dispose();
      } catch (e) {}
    }

    sqlCompletionProviderRef.current = monaco.languages.registerCompletionItemProvider('sql', {
      provideCompletionItems: (model: any, position: any) => {
        const word = model.getWordUntilPosition(position);
        const range = {
          startLineNumber: position.lineNumber,
          endLineNumber: position.lineNumber,
          startColumn: word.startColumn,
          endColumn: word.endColumn,
        };

        const suggestions: any[] = [];
        const seenLabels = new Set<string>();
        const liveSchema = engine.getSchema();

        liveSchema.forEach((t) => {
          if (!seenLabels.has(`table:${t.name}`)) {
            seenLabels.add(`table:${t.name}`);
            suggestions.push({
              label: t.name,
              kind: monaco.languages.CompletionItemKind.Class,
              insertText: t.name,
              detail: t.rowCount !== undefined ? `Table (${t.rowCount} rows)` : `${t.type === 'view' ? 'View' : 'Table'}`,
              range,
            });
          }

          t.columns.forEach((col) => {
            const colKey = `field:${t.name}.${col.name}`;
            if (!seenLabels.has(colKey)) {
              seenLabels.add(colKey);
              suggestions.push({
                label: col.name,
                kind: monaco.languages.CompletionItemKind.Field,
                insertText: col.name,
                detail: `${t.name}.${col.name} (${col.type || 'TEXT'})`,
                range,
              });
            }
          });
        });

        const keywords = [
          'SELECT', 'FROM', 'WHERE', 'JOIN', 'LEFT JOIN', 'INNER JOIN', 'GROUP BY', 'ORDER BY',
          'LIMIT', 'INSERT INTO', 'UPDATE', 'DELETE FROM', 'ALTER TABLE', 'ADD COLUMN', 'CREATE TABLE',
          'CREATE INDEX', 'DROP TABLE', 'COUNT', 'SUM', 'AVG', 'ROUND', 'CASE', 'WHEN', 'THEN', 'ELSE', 'END',
        ];
        keywords.forEach((kw) => {
          if (!seenLabels.has(`kw:${kw}`)) {
            seenLabels.add(`kw:${kw}`);
            suggestions.push({
              label: kw,
              kind: monaco.languages.CompletionItemKind.Keyword,
              insertText: kw,
              range,
            });
          }
        });

        return { suggestions };
      },
    });

    // Keep native Monaco Undo / Redo bindings; all customizable IDE shortcuts and Alt+ chords
    // are dispatched centrally by the capture-phase chord engine so user overrides work inside Monaco.
    editor.addCommand(monaco.KeyMod.CtrlCmd | monaco.KeyCode.KeyZ, () => {
      editor.trigger('keyboard', 'undo', null);
    });
    editor.addCommand(monaco.KeyMod.CtrlCmd | monaco.KeyCode.KeyY, () => {
      editor.trigger('keyboard', 'redo', null);
    });
    editor.addCommand(monaco.KeyMod.CtrlCmd | monaco.KeyMod.Shift | monaco.KeyCode.KeyZ, () => {
      editor.trigger('keyboard', 'redo', null);
    });
  };

  // Apply pending search-result line jumps when switching tabs while Monaco stays mounted
  useEffect(() => {
    const pending = pendingRevealLineRef.current;
    if (!pending || isViewToggled || !editorRef.current) return;
    if (pending.tabId && pending.tabId !== activeTabId) return;
    const editor = editorRef.current;
    const targetPos = { lineNumber: Math.max(1, pending.line), column: 1 };
    pendingRevealLineRef.current = null;
    const timer = setTimeout(() => {
      try {
        editor.setPosition(targetPos);
        editor.revealPositionInCenter(targetPos);
        editor.focus();
      } catch {
        // ignore
      }
    }, 30);
    return () => clearTimeout(timer);
  }, [activeTabId, isViewToggled]);

  // Run Query or Compile Plugin or Validate Report
  const runCurrentQuery = () => {
    if (!activeTab) return;
    setIsExecuting(true);

    setTimeout(() => {
      try {
        if (activeTab.type === 'sql' || activeTab.type === 'table' || activeTab.type === 'query') {
          const rawResults = engine.exec(activeTab.content);
          const results = (!rawResults || rawResults.length === 0)
            ? [{ columns: ['Status'], values: [['Sql statement ran successfully']] }]
            : rawResults.map((r) => {
                if (!r.columns || r.columns.length === 0 || (r.columns.length === 2 && r.columns[0] === 'status')) {
                  return { ...r, columns: ['Status'], values: [['Sql statement ran successfully']] };
                }
                return r;
              });
          queryResultsTabIdRef.current = activeTab.id;
          setQueryResults(results);
          setActiveResultIndex(0);
          engine.notifyChange(true);
        } else if (activeTab.type === 'report') {
          try {
            const parsed = JSON.parse(activeTab.content);
            let sqlToRun = parsed.custom_sql;
            if (!sqlToRun && parsed.query_id) {
              const q = engine.getSavedQueries().find((sq) => sq.id === parsed.query_id);
              if (q) sqlToRun = q.query;
            }
            if (sqlToRun) {
              const rawResults = engine.exec(sqlToRun);
              const results = (!rawResults || rawResults.length === 0)
                ? [{ columns: ['Status'], values: [['Sql statement ran successfully']] }]
                : rawResults.map((r) => {
                    if (!r.columns || r.columns.length === 0 || (r.columns.length === 2 && r.columns[0] === 'status')) {
                      return { ...r, columns: ['Status'], values: [['Sql statement ran successfully']] };
                    }
                    return r;
                  });
              queryResultsTabIdRef.current = activeTab.id;
              setQueryResults(results);
              setActiveResultIndex(0);
              engine.notifyChange(true);
            } else {
              queryResultsTabIdRef.current = activeTab.id;
              setQueryResults([
                {
                  columns: ['status', 'message'],
                  values: [['Report JSON Valid', 'No underlying SQL configured for preview.']],
                },
              ]);
            }
          } catch (e: any) {
            queryResultsTabIdRef.current = activeTab.id;
            setQueryResults([
              {
                columns: ['json_error'],
                values: [[e.message]],
                error: e.message,
              },
            ]);
          }
        } else if (activeTab.type === 'plugin') {
          const res = PluginEngine.compile(activeTab.content, activeTab.pluginId || 'preview');
          setCompileStatus({ valid: res.success, error: res.error });
          setShowLivePreview(true);
        }
      } catch (err: any) {
        queryResultsTabIdRef.current = activeTab.id;
        setQueryResults([
          {
            columns: ['error'],
            values: [[err.message || String(err)]],
            error: err.message || String(err),
          },
        ]);
      } finally {
        setIsExecuting(false);
      }
    }, 10);
  };

  // Save Plugin, Table DDL, View, Query, or Report (with undo-preserving Format on Save)
  // Returns true when the tab was saved cleanly, false if aborted due to validation/protection errors.
  const handleSaveActiveTab = async (silent: boolean = false): Promise<boolean> => {
    const currentTab = tabsRef.current.find((t) => t.id === activeTabIdRef.current) || activeTab;
    if (!currentTab) return false;

    const targetTabId = currentTab.id;
    const originalContent =
      editorRef.current && !isViewToggledRef.current ? editorRef.current.getValue() : currentTab.content;
    let contentToSave = originalContent;

    // Optional Format on Save with Prettier (applied via executeEdits so Ctrl+Z stays intact)
    if (formatOnSave && currentTab.type !== 'types') {
      try {
        const lang =
          currentTab.type === 'plugin'
            ? 'typescript'
            : currentTab.type === 'report' || currentTab.type === 'json'
            ? 'json'
            : 'sql';
        const formatted = await CodeFormatter.format(originalContent, lang);
        if (formatted) {
          const stillActiveInCode =
            activeTabIdRef.current === targetTabId && editorRef.current && !isViewToggledRef.current;
          if (stillActiveInCode) {
            // Only apply formatted result if the user did not edit concurrently while Prettier ran
            if (editorRef.current.getValue() === originalContent) {
              contentToSave = formatted;
              if (formatted !== originalContent) {
                applyFormattedValuePreservingUndo(editorRef.current, formatted);
              }
            } else {
              contentToSave = editorRef.current.getValue();
            }
          } else {
            contentToSave = formatted;
          }
        }
      } catch {
        // ignore format failure on save
      }
    }

    if (currentTab.type === 'plugin' && currentTab.pluginId) {
      const isSystem = SYSTEM_PLUGIN_IDS.has(currentTab.pluginId);
      if (isSystem) {
        // System plugins are updated in-memory for this session only (not saved to database)
        engine.savePlugin({
          id: currentTab.pluginId,
          name: currentTab.title.replace(/\.(tsx|jsx|ts|js)$/i, ''),
          code: contentToSave,
        });
        PluginEngine.clearCache(currentTab.pluginId);
        setTabs((prev) =>
          prev.map((t) => (t.id === currentTab.id ? { ...t, content: contentToSave, savedContent: contentToSave, isDirty: false } : t))
        );
        if (!silent) gawContext?.toast?.success?.(`Saved ${currentTab.title} (temporary in-memory for this session)`);
      } else {
        engine.savePlugin({
          id: currentTab.pluginId,
          name: currentTab.title.replace(/\.(tsx|jsx|ts|js)$/i, ''),
          code: contentToSave,
        });
        PluginEngine.clearCache(currentTab.pluginId);
        setTabs((prev) =>
          prev.map((t) => (t.id === currentTab.id ? { ...t, content: contentToSave, savedContent: contentToSave, isDirty: false } : t))
        );
        if (!silent) gawContext?.toast?.success?.(`Saved ${currentTab.title}`);
      }
      return true;
    } else if (currentTab.type === 'table') {
      const cleanTitle = (currentTab.tableName || currentTab.title).replace(/\.sql$/i, '');
      const schemaEntry = engine
        .getSchema()
        .find((s) => s.name.toLowerCase() === cleanTitle.toLowerCase());
      const isViewInDb = schemaEntry?.type === 'view';

      // Strip SQL comments to check whether the editor contains an active CREATE VIEW definition.
      // Views update in place atomically inside SQLite; tables (and uncommented DROP scripts)
      // continue to save as a new query so table data is never modified accidentally.
      const uncommentedSql = contentToSave
        .replace(/--.*$/gm, '')
        .replace(/\/\*[\s\S]*?\*\//g, '')
        .trim();

      if (isViewInDb && /\bCREATE\s+(?:TEMP(?:ORARY)?\s+)?VIEW\b/i.test(uncommentedSql)) {
        if (engine.isSystemTable(cleanTitle)) {
          if (!silent) {
            gawContext?.toast?.warning?.(
              `System view "${cleanTitle}" is protected and cannot be modified directly.`
            );
          }
          return false;
        }

        const updateRes = engine.updateViewInPlace(cleanTitle, contentToSave);
        if (!updateRes.ok) {
          if (!silent) {
            gawContext?.toast?.error?.(`Could not update view "${cleanTitle}": ${updateRes.error}`);
          }
          return false;
        }

        const nextViewName = updateRes.viewName;
        const nextTabId =
          nextViewName !== cleanTitle ? `tab_table_${nextViewName}` : currentTab.id;

        setTabs((prev) =>
          prev.map((t) =>
            t.id === currentTab.id
              ? {
                  ...t,
                  id: nextTabId,
                  title: nextViewName,
                  tableName: nextViewName,
                  content: contentToSave,
                  savedContent: contentToSave,
                  isDirty: false,
                }
              : t
          )
        );
        if (nextTabId !== currentTab.id) {
          // Migrate per-tab toggled view and saved cursor position to the renamed tab ID
          setToggledTabIds((prev) => {
            if (!(currentTab.id in prev)) return prev;
            const next = { ...prev, [nextTabId]: prev[currentTab.id] };
            delete next[currentTab.id];
            return next;
          });
          if (savedCursorPosRef.current[currentTab.id]) {
            savedCursorPosRef.current[nextTabId] = savedCursorPosRef.current[currentTab.id];
            delete savedCursorPosRef.current[currentTab.id];
          }
          setActiveTabId(nextTabId);
        }
        setDbVersion((v) => v + 1);
        gawContext?.eventBus?.emit?.('db_changed');
        if (!silent) {
          gawContext?.toast?.success?.(`Updated view "${nextViewName}" in SQLite.`);
        }
        return true;
      }

      const existingQueries = engine.getSavedQueries().map((q) => q.name);
      let baseQueryName = `${cleanTitle}_query`;
      let counter = 1;
      while (existingQueries.includes(baseQueryName)) {
        counter++;
        baseQueryName = `${cleanTitle}_query_${counter}`;
      }
      const newQueryId = `q_${cleanTitle.toLowerCase()}_${Date.now()}`;
      const now = new Date().toISOString();

      engine.saveQuery({
        id: newQueryId,
        name: baseQueryName,
        description: `Saved query for ${isViewInDb ? 'view' : 'table'} "${cleanTitle}"`,
        query: contentToSave,
        params: '{}',
        layout: '{}',
        created_at: now,
      });
      setDbVersion((v) => v + 1);

      // Keep table tab marked saved
      setTabs((prev) =>
        prev.map((t) => (t.id === currentTab.id ? { ...t, content: contentToSave, savedContent: contentToSave, isDirty: false } : t))
      );

      // Automatically expand queries folder in explorer and move to the newly created query in queries section
      setExpandedFolders((prev) => {
        const next = { ...prev, queries: true };
        safeStorage.setItem('gaw_ide_expanded_folders', JSON.stringify(next));
        return next;
      });

      openOrActivateItem({
        type: 'query',
        id: newQueryId,
        name: baseQueryName,
        code: contentToSave,
      });

      if (!silent) gawContext?.toast?.success?.(`Created new query "${baseQueryName}" with table SQL. Press Ctrl+Enter to run or Ctrl+Shift+K to view results.`);
      return true;
    } else if (currentTab.type === 'report' && currentTab.reportId) {
      try {
        const parsed = JSON.parse(contentToSave);
        engine.saveReport({
          id: currentTab.reportId,
          name: parsed.name || currentTab.title.replace(/\.json$/i, ''),
          description: parsed.description || '',
          query_id: parsed.query_id || '',
          custom_sql: parsed.custom_sql || '',
          config: typeof parsed.config === 'string' ? parsed.config : JSON.stringify(parsed.config || {}),
          created_at: parsed.created_at || new Date().toISOString(),
        });
        setTabs((prev) =>
          prev.map((t) => (t.id === currentTab.id ? { ...t, content: contentToSave, savedContent: contentToSave, isDirty: false } : t))
        );
        if (!silent) gawContext?.toast?.success?.(`Saved ${currentTab.title}`);
        return true;
      } catch (err: any) {
        gawContext?.toast?.error?.('Invalid JSON in Report configuration: ' + (err?.message || String(err)));
        return false;
      }
    } else if (currentTab.type === 'sql' || currentTab.type === 'query') {
      const queryName = currentTab.title.replace(/\.sql$/i, '');
      const existingQueries = engine.getSavedQueries();
      const existing = existingQueries.find((q) => q.name === queryName || q.id === currentTab.queryId);

      const now = new Date().toISOString();
      let queryId = currentTab.queryId || (existing ? existing.id : `q_${Date.now()}`);
      engine.saveQuery({
        id: queryId,
        name: queryName,
        description: existing?.description || 'Custom Query saved from IDE',
        query: contentToSave,
        params: existing?.params || '{}',
        layout: existing?.layout || '{}',
        created_at: existing?.created_at || now,
      });
      setTabs((prev) =>
        prev.map((t) => (t.id === currentTab.id ? { ...t, content: contentToSave, savedContent: contentToSave, isDirty: false, queryId } : t))
      );
      if (!silent) gawContext?.toast?.success?.(`Saved query "${queryName}"`);
      return true;
    } else {
      setTabs((prev) =>
        prev.map((t) => (t.id === currentTab.id ? { ...t, content: contentToSave, savedContent: contentToSave, isDirty: false } : t))
      );
      if (!silent) gawContext?.toast?.success?.(`Saved ${currentTab.title}`);
      return true;
    }
  };

  // Auto-save all dirty editable tabs (plugin, query, sql, report) to in-memory SQLite before switching to App mode
  const saveDirtyTabs = useCallback(async () => {
    const activeEditorVal =
      editorRef.current && !isViewToggled ? editorRef.current.getValue() : null;

    let anyUserMutation = false;
    let savedCount = 0;
    const updatedQueryIds = new Map<string, string>();
    const updatedContents = new Map<string, string>();

    const existingQueries = engine.getSavedQueries();
    const now = new Date().toISOString();

    for (const tab of tabs) {
      const latestContent =
        tab.id === activeTabId && activeEditorVal !== null ? activeEditorVal : tab.content;
      const savedBaseline = tab.savedContent !== undefined ? tab.savedContent : tab.content;
      const dirty = Boolean(tab.isDirty) || latestContent !== savedBaseline;
      if (!dirty) continue;

      if (tab.type === 'plugin' && tab.pluginId) {
        const isSystem = SYSTEM_PLUGIN_IDS.has(tab.pluginId);
        if (isSystem) {
          engine.savePlugin({
            id: tab.pluginId,
            name: tab.title.replace(/\.(tsx|jsx|ts|js)$/i, ''),
            code: latestContent,
          });
        } else {
          engine.savePlugin({
            id: tab.pluginId,
            name: tab.title.replace(/\.(tsx|jsx|ts|js)$/i, ''),
            code: latestContent,
          });
          anyUserMutation = true;
        }
        PluginEngine.clearCache(tab.pluginId);
        updatedContents.set(tab.id, latestContent);
        savedCount++;
      } else if (tab.type === 'query' || tab.type === 'sql') {
        const queryName = tab.title.replace(/\.sql$/i, '');
        const existing = existingQueries.find((q) => q.id === tab.queryId || q.name === queryName);
        const queryId = tab.queryId || (existing ? existing.id : `q_${Date.now()}_${savedCount}`);
        engine.saveQuery({
          id: queryId,
          name: queryName,
          description: existing?.description || 'Custom Query saved from IDE',
          query: latestContent,
          params: existing?.params || '{}',
          layout: existing?.layout || '{}',
          created_at: existing?.created_at || now,
        });
        updatedQueryIds.set(tab.id, queryId);
        updatedContents.set(tab.id, latestContent);
        anyUserMutation = true;
        savedCount++;
      } else if (tab.type === 'table') {
        const cleanViewName = (tab.tableName || tab.title).replace(/\.sql$/i, '');
        const schemaObj = engine
          .getSchema()
          .find((s) => s.name.toLowerCase() === cleanViewName.toLowerCase());
        const uncommentedSql = latestContent
          .replace(/--.*$/gm, '')
          .replace(/\/\*[\s\S]*?\*\//g, '')
          .trim();

        if (
          schemaObj?.type === 'view' &&
          !engine.isSystemTable(cleanViewName) &&
          /\bCREATE\s+(?:TEMP(?:ORARY)?\s+)?VIEW\b/i.test(uncommentedSql)
        ) {
          const updateRes = engine.updateViewInPlace(cleanViewName, latestContent);
          if (updateRes.ok) {
            updatedContents.set(tab.id, latestContent);
            anyUserMutation = true;
            savedCount++;
          } else {
            gawContext?.toast?.warning?.(
              `Skipped auto-saving view "${cleanViewName}": ${updateRes.error}`
            );
          }
        }
      } else if (tab.type === 'report' && tab.reportId) {
        try {
          const parsed = JSON.parse(latestContent);
          engine.saveReport({
            id: tab.reportId,
            name: parsed.name || tab.title.replace(/\.json$/i, ''),
            description: parsed.description || '',
            query_id: parsed.query_id || '',
            custom_sql: parsed.custom_sql || '',
            config: typeof parsed.config === 'string' ? parsed.config : JSON.stringify(parsed.config || {}),
            created_at: parsed.created_at || now,
          });
          updatedContents.set(tab.id, latestContent);
          anyUserMutation = true;
          savedCount++;
        } catch (err: any) {
          gawContext?.toast?.warning?.(`Skipped auto-saving report "${tab.title}": invalid JSON (${err.message})`);
        }
      }
    }

    if (savedCount > 0) {
      setTabs((prev) =>
        prev.map((t) => {
          if (!updatedContents.has(t.id)) return t;
          const nextContent = updatedContents.get(t.id)!;
          return {
            ...t,
            content: nextContent,
            savedContent: nextContent,
            isDirty: false,
            queryId: updatedQueryIds.get(t.id) || t.queryId,
          };
        })
      );
      if (anyUserMutation) {
        engine.notifyChange(true);
      }
      gawContext?.toast?.info?.(`Auto-saved ${savedCount} modified IDE ${savedCount === 1 ? 'tab' : 'tabs'} to SQLite.`);
    }
  }, [tabs, activeTabId, isViewToggled, engine, gawContext]);

  saveDirtyTabsRef.current = saveDirtyTabs;

  // Register stable auto-save callback with App.tsx so Ctrl+Shift+F always saves dirty IDE edits first
  useEffect(() => {
    if (onRegisterSaveDirtyHandler) {
      onRegisterSaveDirtyHandler(async () => {
        await saveDirtyTabsRef.current();
      });
    }
  }, [onRegisterSaveDirtyHandler]);

  // Explicit action to restore the most recently deleted SQL query from the session stack
  const handleRestoreDeletedQuery = useCallback(() => {
    if (deletedQueriesUndoStackRef.current.length === 0) {
      gawContext?.toast?.info?.('No deleted queries to restore in this session.');
      return;
    }
    const lastDeleted = deletedQueriesUndoStackRef.current.pop()!;
    setDeletedQueriesCount(deletedQueriesUndoStackRef.current.length);
    try {
      engine.saveQuery({
        id: lastDeleted.id,
        name: lastDeleted.name,
        description: lastDeleted.description || `Query ${lastDeleted.name}`,
        query: lastDeleted.query,
        params: lastDeleted.params || '{}',
        layout: lastDeleted.layout || '{}',
        created_at: lastDeleted.created_at || new Date().toISOString(),
      });
      engine.notifyChange(true);
      setDbVersion((v) => v + 1);
      gawContext?.eventBus?.emit?.('db_changed');
      openOrActivateItem({
        type: 'query',
        id: lastDeleted.id,
        name: lastDeleted.name,
        code: lastDeleted.query,
      });
      gawContext?.toast?.success?.(`Restored query "${lastDeleted.name}"`);
    } catch (err: any) {
      gawContext?.toast?.error?.(`Failed to restore query: ${err.message}`);
    }
  }, [engine, openOrActivateItem, gawContext]);

  // Handle Edit -> Undo: always performs Monaco text undo when a code editor is visible;
  // only falls back to restoring a deleted query when no code editor is active.
  const handleUndo = useCallback(() => {
    if (isEditingCode && editorRef.current) {
      editorRef.current.trigger('keyboard', 'undo', null);
      editorRef.current.focus();
      return;
    }
    if (deletedQueriesUndoStackRef.current.length > 0) {
      handleRestoreDeletedQuery();
    }
  }, [isEditingCode, handleRestoreDeletedQuery]);

  // Delete active item (query, table, plugin, report), protecting core system tables and components
  const handleDeleteActiveItem = useCallback(() => {
    const currentTab = tabs.find((t) => t.id === activeTabId) || activeTab;
    if (!currentTab) return;

    if (currentTab.type === 'types' || currentTab.type === 'json') {
      gawContext?.toast?.warning?.('Built-in workspace reference files cannot be deleted.');
      return;
    }

    const cleanTitle = (currentTab.type === 'table' ? (currentTab.tableName || currentTab.title) : currentTab.title).replace(/\.sql$/i, '');

    if (currentTab.type === 'query' || currentTab.type === 'sql') {
      const existingQueries = engine.getSavedQueries();
      const existing = existingQueries.find((q) => q.id === currentTab.queryId || q.name === cleanTitle);
      if (existing) {
        deletedQueriesUndoStackRef.current.push({
          id: existing.id,
          name: existing.name,
          description: existing.description || '',
          query: existing.query,
          params: existing.params,
          layout: existing.layout,
          created_at: existing.created_at,
        });
        setDeletedQueriesCount(deletedQueriesUndoStackRef.current.length);
        engine.deleteQuery(existing.id);
        forceCloseTab(currentTab.id, false);
        setDbVersion((v) => v + 1);
        gawContext?.eventBus?.emit?.('db_changed');
        gawContext?.toast?.info?.(
          `Deleted query "${existing.name}". Use Edit -> Restore Deleted Query to restore.`
        );
      } else {
        closeTab(currentTab.id);
        gawContext?.toast?.info?.(`Closed unsaved query tab "${cleanTitle}"`);
      }
    } else if (currentTab.type === 'table') {
      const tableName = currentTab.tableName || cleanTitle;
      if (engine.isSystemTable(tableName)) {
        gawContext?.toast?.warning?.(`System object "${tableName}" is protected and cannot be deleted.`);
        return;
      }
      const dropScript = engine.getTableDropScript(tableName);

      if (editorRef.current && !isViewToggledRef.current) {
        editorRef.current.setValue(dropScript);
      }

      setTabs((prev) =>
        prev.map((t) =>
          t.id === currentTab.id
            ? { ...t, content: dropScript, savedContent: dropScript, isDirty: false }
            : t
        )
      );

      const isViewObj = schema.find((s) => s.name.toLowerCase() === tableName.toLowerCase())?.type === 'view';
      gawContext?.toast?.info?.(
        `Loaded DROP statement for ${isViewObj ? 'view' : 'table'} "${tableName}". Press Ctrl+/ to uncomment, then Save to create a query.`
      );
      return;
    } else if (currentTab.type === 'plugin' && currentTab.pluginId) {
      if (isSystemPlugin({ id: currentTab.pluginId })) {
        gawContext?.toast?.warning?.(`System component "${cleanTitle}" is protected and cannot be deleted.`);
        return;
      }
      if (onDeleteObject) {
        onDeleteObject('plugin', currentTab.pluginId, cleanTitle);
      } else {
        engine.deletePlugin(currentTab.pluginId);
        forceCloseTab(currentTab.id, false);
        setDbVersion((v) => v + 1);
      }
    } else if (currentTab.type === 'report' && currentTab.reportId) {
      if (onDeleteObject) {
        onDeleteObject('report', currentTab.reportId, cleanTitle);
      } else {
        engine.deleteReport(currentTab.reportId);
        forceCloseTab(currentTab.id, false);
        setDbVersion((v) => v + 1);
      }
    }
  }, [tabs, activeTabId, activeTab, schema, engine, onDeleteObject, closeTab, forceCloseTab, gawContext]);

  // --- Unified Object Target Resolution (Active Tab or Explorer Right-Click Item) ---

  const resolveTargetFromTab = useCallback(
    (tab?: TabItem | null): IDEObjectTarget | null => {
      if (!tab) return null;
      if (tab.type === 'types' || tab.type === 'json') return null;

      const liveContent =
        tab.id === activeTabId && editorRef.current && !isViewToggled
          ? editorRef.current.getValue()
          : tab.content;

      if (tab.type === 'plugin') {
        const plugin = tab.pluginId
          ? allPlugins.find((p) => p.id === tab.pluginId)
          : undefined;
        const cleanName = (plugin?.name || tab.title).replace(/\.(tsx|ts|jsx|js)$/i, '');
        return {
          kind: 'component',
          id: tab.pluginId,
          name: cleanName,
          isSystem: Boolean(tab.pluginId && isSystemPlugin({ id: tab.pluginId })),
          tabId: tab.id,
          content: liveContent,
          description: plugin?.description || '',
        };
      }

      if (tab.type === 'table') {
        const objName = (tab.tableName || tab.title).replace(/\.sql$/i, '');
        const schemaEntry = schema.find((s) => s.name.toLowerCase() === objName.toLowerCase());
        const kind: IDEObjectKind = schemaEntry?.type === 'view' ? 'view' : 'table';
        const isSys = Boolean(schemaEntry?.isSystem || engine.isSystemTable(objName));
        return {
          kind,
          name: schemaEntry?.name || objName,
          isSystem: isSys,
          tabId: tab.id,
          content: liveContent,
        };
      }

      if (tab.type === 'query' || tab.type === 'sql') {
        const cleanName = tab.title.replace(/\.sql$/i, '');
        const saved = allQueries.find(
          (q) => (tab.queryId && q.id === tab.queryId) || q.name === cleanName
        );
        return {
          kind: 'query',
          id: saved?.id || tab.queryId,
          name: saved?.name || cleanName,
          isSystem: false,
          tabId: tab.id,
          content: liveContent,
          description: saved?.description || '',
          isUnsavedScratchpad: !saved,
        };
      }

      if (tab.type === 'report') {
        const cleanName = tab.title.replace(/\.json$/i, '');
        const saved = allReports.find(
          (r) => (tab.reportId && r.id === tab.reportId) || r.name === cleanName
        );
        return {
          kind: 'report',
          id: saved?.id || tab.reportId,
          name: saved?.name || cleanName,
          isSystem: false,
          tabId: tab.id,
          content: liveContent,
          description: saved?.description || '',
        };
      }

      return null;
    },
    [activeTabId, isViewToggled, allPlugins, schema, allQueries, allReports, engine]
  );

  // Find an open tab corresponding to a specific Explorer object so we know its dirty state & live content
  const findOpenTabForTarget = useCallback(
    (kind: IDEObjectKind, id: string | undefined, name: string): TabItem | undefined => {
      const cleanName = name.replace(/\.(tsx|ts|jsx|js|sql|json)$/i, '').toLowerCase();
      return tabs.find((t) => {
        if (kind === 'component') {
          return t.type === 'plugin' && ((id && t.pluginId === id) || t.title.replace(/\.(tsx|ts|jsx|js)$/i, '').toLowerCase() === cleanName);
        }
        if (kind === 'table' || kind === 'view') {
          return t.type === 'table' && (t.tableName || t.title.replace(/\.sql$/i, '')).toLowerCase() === cleanName;
        }
        if (kind === 'query') {
          return (t.type === 'query' || t.type === 'sql') && ((id && t.queryId === id) || t.title.replace(/\.sql$/i, '').toLowerCase() === cleanName);
        }
        if (kind === 'report') {
          return t.type === 'report' && ((id && t.reportId === id) || t.title.replace(/\.json$/i, '').toLowerCase() === cleanName);
        }
        return false;
      });
    },
    [tabs]
  );

  // Evaluates whether Rename is permitted for a given target and returns a clear tooltip reason when disabled
  const getRenamePermission = useCallback(
    (target: IDEObjectTarget | null): { allowed: boolean; label: string; reason?: string } => {
      if (!target) {
        return {
          allowed: false,
          label: 'Rename…',
          reason: 'Open or select a user component, table, view, query, or report to rename.',
        };
      }
      const kindTitle =
        target.kind === 'component'
          ? 'Component'
          : target.kind === 'table'
          ? 'Table'
          : target.kind === 'view'
          ? 'View'
          : target.kind === 'query'
          ? 'Query'
          : 'Report';

      if (target.isSystem) {
        return {
          allowed: false,
          label: `Rename ${kindTitle}…`,
          reason: `System ${kindTitle.toLowerCase()}s cannot be renamed — use Save As… to create a user copy.`,
        };
      }
      if (target.isUnsavedScratchpad) {
        return {
          allowed: false,
          label: `Rename ${kindTitle}…`,
          reason: 'Save this scratchpad first (or use Save As…) before renaming.',
        };
      }
      return {
        allowed: true,
        label: `Rename ${kindTitle}…`,
      };
    },
    []
  );

  // Suggest a unique, non-colliding copy name for Save As across all 5 object types
  const suggestCopyName = useCallback(
    (target: IDEObjectTarget): string => {
      if (target.kind === 'table' || target.kind === 'view') {
        // Strip reserved system prefixes so copying a System table/view starts with a valid User name
        const stripped = target.name
          .replace(/^t_gaw_ext_/i, '')
          .replace(/^t_gaw_/i, '')
          .replace(/^v_gaw_/i, '')
          .replace(/^sqlite_/i, '')
          .replace(/[^A-Za-z0-9_]+/g, '_');
        const safeBase = /^[A-Za-z_]/.test(stripped) ? stripped : `user_${stripped || target.kind}`;
        const existingLower = new Set(schema.map((s) => s.name.toLowerCase()));
        let candidate = `${safeBase}_copy`;
        let counter = 2;
        while (existingLower.has(candidate.toLowerCase()) || engine.isSystemTable(candidate)) {
          candidate = `${safeBase}_copy_${counter++}`;
        }
        return candidate;
      }

      if (target.kind === 'component') {
        const existingLower = new Set(allPlugins.map((p) => (p.name || '').trim().toLowerCase()));
        let candidate = `${target.name} Copy`;
        let counter = 2;
        while (existingLower.has(candidate.toLowerCase())) {
          candidate = `${target.name} Copy ${counter++}`;
        }
        return candidate;
      }

      if (target.kind === 'query') {
        if (target.isUnsavedScratchpad) return target.name;
        const existingLower = new Set(allQueries.map((q) => (q.name || '').trim().toLowerCase()));
        let candidate = `${target.name} Copy`;
        let counter = 2;
        while (existingLower.has(candidate.toLowerCase())) {
          candidate = `${target.name} Copy ${counter++}`;
        }
        return candidate;
      }

      const existingLower = new Set(allReports.map((r) => (r.name || '').trim().toLowerCase()));
      let candidate = `${target.name} Copy`;
      let counter = 2;
      while (existingLower.has(candidate.toLowerCase())) {
        candidate = `${target.name} Copy ${counter++}`;
      }
      return candidate;
    },
    [schema, allPlugins, allQueries, allReports, engine]
  );

  // Open the type-aware Save As modal (always creates a new copy, leaving the original untouched)
  const handleOpenSaveAs = useCallback(
    (explicitTarget?: IDEObjectTarget | null) => {
      const resolved = explicitTarget || resolveTargetFromTab(activeTab);
      if (!resolved) {
        gawContext?.toast?.warning?.(
          'This workspace reference file is read-only and cannot be saved under a new name.'
        );
        return;
      }
      setObjectDialogState({
        mode: 'saveAs',
        target: resolved,
        initialName: suggestCopyName(resolved),
        initialDescription: resolved.description || '',
      });
    },
    [activeTab, resolveTargetFromTab, suggestCopyName, gawContext]
  );

  // Open the type-aware Rename modal (disallows System objects and unsaved scratchpads)
  const handleOpenRename = useCallback(
    (explicitTarget?: IDEObjectTarget | null) => {
      const resolved = explicitTarget || resolveTargetFromTab(activeTab);
      const perm = getRenamePermission(resolved);
      if (!resolved || !perm.allowed) {
        if (perm.reason) {
          gawContext?.toast?.warning?.(perm.reason);
        }
        return;
      }

      const references =
        resolved.kind === 'table' || resolved.kind === 'view'
          ? engine.findSqlObjectReferences(resolved.name)
          : undefined;

      setObjectDialogState({
        mode: 'rename',
        target: resolved,
        initialName: resolved.name,
        initialDescription: resolved.description || '',
        references,
      });
    },
    [activeTab, resolveTargetFromTab, getRenamePermission, engine, gawContext]
  );

  // Live name validator shared by Rename and Save As dialogs
  const validateDialogName = useCallback(
    (proposedName: string): string | null => {
      if (!objectDialogState) return null;
      const { mode, target } = objectDialogState;

      if (target.kind === 'table' || target.kind === 'view') {
        const res = engine.validateSqlObjectName(proposedName, {
          allowExistingName: mode === 'rename' ? target.name : undefined,
        });
        return res.valid ? null : res.error || 'Invalid SQLite name.';
      }

      if (target.kind === 'component') {
        const clean = proposedName.trim().replace(/\.(tsx|ts|jsx|js)$/i, '');
        if (!clean) return 'Component name cannot be empty.';
        const dup = allPlugins.find(
          (p) =>
            (mode === 'saveAs' || p.id !== target.id) &&
            (p.name || '').trim().toLowerCase() === clean.toLowerCase()
        );
        return dup ? `A component named "${dup.name}" already exists.` : null;
      }

      if (target.kind === 'query') {
        const clean = proposedName.trim().replace(/\.sql$/i, '');
        if (!clean) return 'Query name cannot be empty.';
        const dup = allQueries.find(
          (q) =>
            (mode === 'saveAs' || q.id !== target.id) &&
            (q.name || '').trim().toLowerCase() === clean.toLowerCase()
        );
        return dup ? `A query named "${dup.name}" already exists.` : null;
      }

      const clean = proposedName.trim().replace(/\.json$/i, '');
      if (!clean) return 'Report name cannot be empty.';
      const dup = allReports.find(
        (r) =>
          (mode === 'saveAs' || r.id !== target.id) &&
          (r.name || '').trim().toLowerCase() === clean.toLowerCase()
      );
      return dup ? `A report named "${dup.name}" already exists.` : null;
    },
    [objectDialogState, engine, allPlugins, allQueries, allReports]
  );

  // Execute confirmed Rename or Save As across SQLiteEngine, open tabs, Explorer, and eventBus
  const handleConfirmObjectDialog = useCallback(
    ({ name, description, copyData }: { name: string; description: string; copyData: boolean }) => {
      if (!objectDialogState) return;
      const { mode, target } = objectDialogState;

      // Capture the latest live text from Monaco if this target is the active open tab
      const liveContent =
        target.tabId && target.tabId === activeTabId && editorRef.current && !isViewToggled
          ? editorRef.current.getValue()
          : target.content;

      try {
        if (mode === 'rename') {
          if (target.kind === 'component' && target.id) {
            const updated = engine.renamePlugin(target.id, name);
            PluginEngine.clearCache(target.id);
            const nextTitle = formatPluginFilename(updated.name);
            setTabs((prev) =>
              prev.map((t) =>
                t.type === 'plugin' && t.pluginId === target.id
                  ? { ...t, title: nextTitle }
                  : t
              )
            );
            setDbVersion((v) => v + 1);
            gawContext?.eventBus?.emit?.('db_changed');
            gawContext?.toast?.success?.(`Renamed component to "${nextTitle}".`);
          } else if (target.kind === 'table' || target.kind === 'view') {
            const oldName = target.name;
            const cleanNew = name.trim();
            if (target.kind === 'view') {
              engine.renameView(oldName, cleanNew);
            } else {
              engine.renameTable(oldName, cleanNew);
            }

            const newTabId = `tab_table_${cleanNew}`;
            const refreshedScript = engine.getTableIDEScript(cleanNew);
            let matchedOldTabId: string | null = null;
            let matchedWasClean = true;

            setTabs((prev) =>
              prev.map((t) => {
                if (
                  t.type === 'table' &&
                  (t.tableName || t.title.replace(/\.sql$/i, '')).toLowerCase() ===
                    oldName.toLowerCase()
                ) {
                  matchedOldTabId = t.id;
                  matchedWasClean = !t.isDirty;
                  return {
                    ...t,
                    id: newTabId,
                    title: cleanNew,
                    tableName: cleanNew,
                    // Preserve unsaved edits if the tab was dirty; otherwise refresh generated DDL script
                    content: t.isDirty ? t.content : refreshedScript,
                    savedContent: refreshedScript,
                  };
                }
                return t;
              })
            );

            if (matchedOldTabId) {
              const oldId = matchedOldTabId;
              if (activeTabId === oldId) {
                setActiveTabId(newTabId);
                if (matchedWasClean && editorRef.current && !isViewToggled) {
                  editorRef.current.setValue(refreshedScript);
                }
              }
              setToggledTabIds((prev) => {
                if (!(oldId in prev)) return prev;
                const next = { ...prev };
                next[newTabId] = next[oldId];
                delete next[oldId];
                return next;
              });
              if (savedCursorPosRef.current[oldId]) {
                savedCursorPosRef.current[newTabId] = savedCursorPosRef.current[oldId];
                delete savedCursorPosRef.current[oldId];
              }
            }

            // Keep Explorer column-expansion state aligned with the renamed table/view
            const folderPrefix = target.kind === 'view' ? 'view_' : 'table_';
            setExpandedFolders((prev) => {
              const oldKey = `${folderPrefix}${oldName}`;
              if (!(oldKey in prev)) return prev;
              const next = { ...prev, [`${folderPrefix}${cleanNew}`]: prev[oldKey] };
              delete next[oldKey];
              safeStorage.setItem('gaw_ide_expanded_folders', JSON.stringify(next));
              return next;
            });

            lastExecutedTabContentRef.current = '';
            setDbVersion((v) => v + 1);
            gawContext?.eventBus?.emit?.('db_changed');
            gawContext?.toast?.success?.(
              `Renamed ${target.kind} "${oldName}" to "${cleanNew}".`
            );
          } else if (target.kind === 'query' && target.id) {
            const updated = engine.renameQuery(target.id, name);
            setTabs((prev) =>
              prev.map((t) =>
                (t.type === 'query' || t.type === 'sql') && t.queryId === target.id
                  ? { ...t, title: updated.name }
                  : t
              )
            );
            setDbVersion((v) => v + 1);
            gawContext?.eventBus?.emit?.('db_changed');
            gawContext?.toast?.success?.(`Renamed query to "${updated.name}".`);
          } else if (target.kind === 'report' && target.id) {
            const updated = engine.renameReport(target.id, name);
            const nextTitle = `${updated.name}.json`;
            let updatedActiveEditorJson: string | null = null;

            setTabs((prev) =>
              prev.map((t) => {
                if (t.type !== 'report' || t.reportId !== target.id) return t;
                let nextContent = t.content;
                try {
                  const parsed = JSON.parse(t.content);
                  parsed.name = updated.name;
                  nextContent = JSON.stringify(parsed, null, 2);
                } catch {
                  // Preserve invalid JSON edits as-is while still updating the tab title
                }
                if (t.id === activeTabId) {
                  updatedActiveEditorJson = nextContent;
                }
                return {
                  ...t,
                  title: nextTitle,
                  content: nextContent,
                  savedContent: t.isDirty ? t.savedContent : nextContent,
                };
              })
            );

            if (updatedActiveEditorJson !== null && editorRef.current && !isViewToggled) {
              editorRef.current.setValue(updatedActiveEditorJson);
            }

            setDbVersion((v) => v + 1);
            gawContext?.eventBus?.emit?.('db_changed');
            gawContext?.toast?.success?.(`Renamed report to "${nextTitle}".`);
          }
        } else {
          // --- SAVE AS (always creates a brand-new copy, leaving the original untouched) ---
          if (target.kind === 'component') {
            const created = engine.duplicatePlugin(target.id, {
              name,
              description,
              code: liveContent,
            });
            setExpandedFolders((prev) => {
              const next = { ...prev, plugins: true, pluginsUser: true };
              safeStorage.setItem('gaw_ide_expanded_folders', JSON.stringify(next));
              return next;
            });
            setDbVersion((v) => v + 1);
            gawContext?.eventBus?.emit?.('db_changed');
            openOrActivateItem({ type: 'plugin', id: created.id, name: created.name });
            gawContext?.toast?.success?.(
              `Saved copy as "${formatPluginFilename(created.name)}" under User components.`
            );
          } else if (target.kind === 'table') {
            const cleanNew = name.trim();
            const { rowCount } = engine.duplicateTable(target.name, cleanNew, copyData);
            setExpandedFolders((prev) => {
              const next = { ...prev, tables: true, tablesUser: true };
              safeStorage.setItem('gaw_ide_expanded_folders', JSON.stringify(next));
              return next;
            });
            setDbVersion((v) => v + 1);
            gawContext?.eventBus?.emit?.('db_changed');
            openOrActivateItem({ type: 'table', name: cleanNew });
            gawContext?.toast?.success?.(
              copyData
                ? `Saved table copy "${cleanNew}" (${rowCount} ${rowCount === 1 ? 'row' : 'rows'} copied).`
                : `Saved empty table structure copy "${cleanNew}".`
            );
          } else if (target.kind === 'view') {
            const cleanNew = name.trim();
            engine.duplicateView(target.name, cleanNew);
            setExpandedFolders((prev) => {
              const next = { ...prev, views: true, viewsUser: true };
              safeStorage.setItem('gaw_ide_expanded_folders', JSON.stringify(next));
              return next;
            });
            setDbVersion((v) => v + 1);
            gawContext?.eventBus?.emit?.('db_changed');
            openOrActivateItem({ type: 'table', name: cleanNew });
            gawContext?.toast?.success?.(`Saved view copy "${cleanNew}".`);
          } else if (target.kind === 'query') {
            const created = engine.duplicateQuery(target.id, {
              name,
              description,
              query: liveContent,
            });
            setExpandedFolders((prev) => {
              const next = { ...prev, queries: true };
              safeStorage.setItem('gaw_ide_expanded_folders', JSON.stringify(next));
              return next;
            });
            if (target.isUnsavedScratchpad && target.tabId) {
              const nextTabId = `tab_query_${created.id}`;
              setTabs((prev) =>
                prev.map((t) =>
                  t.id === target.tabId
                    ? {
                        ...t,
                        id: nextTabId,
                        type: 'query',
                        title: created.name,
                        queryId: created.id,
                        content: created.query,
                        savedContent: created.query,
                        isDirty: false,
                      }
                    : t
                )
              );
              if (activeTabId === target.tabId) {
                setActiveTabId(nextTabId);
              }
            } else {
              openOrActivateItem({
                type: 'query',
                id: created.id,
                name: created.name,
                code: created.query,
              });
            }
            setDbVersion((v) => v + 1);
            gawContext?.eventBus?.emit?.('db_changed');
            gawContext?.toast?.success?.(`Saved query copy "${created.name}".`);
          } else if (target.kind === 'report') {
            const created = engine.duplicateReport(target.id, {
              name,
              description,
              rawJson: liveContent,
            });
            setExpandedFolders((prev) => {
              const next = { ...prev, reports: true };
              safeStorage.setItem('gaw_ide_expanded_folders', JSON.stringify(next));
              return next;
            });
            setDbVersion((v) => v + 1);
            gawContext?.eventBus?.emit?.('db_changed');
            openOrActivateItem({ type: 'report', id: created.id, name: created.name });
            gawContext?.toast?.success?.(`Saved report copy "${created.name}.json".`);
          }
        }

        setObjectDialogState(null);
        setTimeout(() => editorRef.current?.focus(), 20);
      } catch (err: any) {
        gawContext?.toast?.error?.(err?.message || 'Operation failed.');
      }
    },
    [objectDialogState, activeTabId, isViewToggled, engine, gawContext, openOrActivateItem]
  );

  // Save a specific open tab (invoked by the Explorer right-click menu or Dirty Tab Close confirmation)
  // Returns true on save success and false if aborted due to validation/protection errors.
  const handleSaveSpecificTab = useCallback(
    async (tabId: string): Promise<boolean> => {
      if (tabId === activeTabIdRef.current) {
        return (await handleSaveActiveTabRef.current?.()) ?? false;
      }
      const targetTab = tabsRef.current.find((t) => t.id === tabId);
      if (!targetTab) return false;

      if (targetTab.type === 'plugin' && targetTab.pluginId) {
        engine.savePlugin({
          id: targetTab.pluginId,
          name: targetTab.title.replace(/\.(tsx|ts|jsx|js)$/i, ''),
          code: targetTab.content,
        });
        PluginEngine.clearCache(targetTab.pluginId);
        setTabs((prev) =>
          prev.map((t) =>
            t.id === tabId ? { ...t, savedContent: t.content, isDirty: false } : t
          )
        );
        gawContext?.toast?.success?.(`Saved ${targetTab.title}`);
        return true;
      } else if (targetTab.type === 'query' || targetTab.type === 'sql') {
        const cleanName = targetTab.title.replace(/\.sql$/i, '');
        const existing = engine.getSavedQueries().find((q) => q.id === targetTab.queryId || q.name === cleanName);
        const queryId = targetTab.queryId || existing?.id || `q_${Date.now()}`;
        engine.saveQuery({
          id: queryId,
          name: cleanName,
          description: existing?.description || 'Custom Query saved from IDE',
          query: targetTab.content,
          params: existing?.params || '{}',
          layout: existing?.layout || '{}',
          created_at: existing?.created_at || new Date().toISOString(),
        });
        setTabs((prev) =>
          prev.map((t) =>
            t.id === tabId ? { ...t, savedContent: t.content, isDirty: false, queryId } : t
          )
        );
        gawContext?.toast?.success?.(`Saved query "${cleanName}"`);
        return true;
      } else if (targetTab.type === 'table') {
        const cleanViewName = (targetTab.tableName || targetTab.title).replace(/\.sql$/i, '');
        const schemaObj = engine
          .getSchema()
          .find((s) => s.name.toLowerCase() === cleanViewName.toLowerCase());
        const isViewInDb = schemaObj?.type === 'view';
        const uncommentedSql = targetTab.content
          .replace(/--.*$/gm, '')
          .replace(/\/\*[\s\S]*?\*\//g, '')
          .trim();

        if (isViewInDb && /\bCREATE\s+(?:TEMP(?:ORARY)?\s+)?VIEW\b/i.test(uncommentedSql)) {
          if (engine.isSystemTable(cleanViewName)) {
            gawContext?.toast?.warning?.(
              `System view "${cleanViewName}" is protected and cannot be modified directly.`
            );
            return false;
          }
          const updateRes = engine.updateViewInPlace(cleanViewName, targetTab.content);
          if (!updateRes.ok) {
            gawContext?.toast?.error?.(
              `Could not update view "${cleanViewName}": ${updateRes.error}`
            );
            return false;
          }
          const nextViewName = updateRes.viewName;
          const nextTabId =
            nextViewName !== cleanViewName ? `tab_table_${nextViewName}` : tabId;
          setTabs((prev) =>
            prev.map((t) =>
              t.id === tabId
                ? {
                    ...t,
                    id: nextTabId,
                    title: nextViewName,
                    tableName: nextViewName,
                    savedContent: t.content,
                    isDirty: false,
                  }
                : t
            )
          );
          if (nextTabId !== tabId) {
            setToggledTabIds((prev) => {
              if (!(tabId in prev)) return prev;
              const next = { ...prev, [nextTabId]: prev[tabId] };
              delete next[tabId];
              return next;
            });
            if (savedCursorPosRef.current[tabId]) {
              savedCursorPosRef.current[nextTabId] = savedCursorPosRef.current[tabId];
              delete savedCursorPosRef.current[tabId];
            }
          }
          setDbVersion((v) => v + 1);
          gawContext?.eventBus?.emit?.('db_changed');
          gawContext?.toast?.success?.(`Updated view "${nextViewName}" in SQLite.`);
          return true;
        }

        // Non-view table tab edits save as a new query (matching handleSaveActiveTab)
        const existingQueries = engine.getSavedQueries().map((q) => q.name);
        let baseQueryName = `${cleanViewName}_query`;
        let counter = 1;
        while (existingQueries.includes(baseQueryName)) {
          counter++;
          baseQueryName = `${cleanViewName}_query_${counter}`;
        }
        const newQueryId = `q_${cleanViewName.toLowerCase()}_${Date.now()}`;
        engine.saveQuery({
          id: newQueryId,
          name: baseQueryName,
          description: `Saved query for ${isViewInDb ? 'view' : 'table'} "${cleanViewName}"`,
          query: targetTab.content,
          params: '{}',
          layout: '{}',
          created_at: new Date().toISOString(),
        });
        setTabs((prev) =>
          prev.map((t) =>
            t.id === tabId ? { ...t, savedContent: t.content, isDirty: false } : t
          )
        );
        setDbVersion((v) => v + 1);
        gawContext?.eventBus?.emit?.('db_changed');
        gawContext?.toast?.success?.(`Created new query "${baseQueryName}" with table SQL.`);
        return true;
      } else if (targetTab.type === 'report' && targetTab.reportId) {
        try {
          const parsed = JSON.parse(targetTab.content);
          engine.saveReport({
            id: targetTab.reportId,
            name: parsed.name || targetTab.title.replace(/\.json$/i, ''),
            description: parsed.description || '',
            query_id: parsed.query_id || '',
            custom_sql: parsed.custom_sql || '',
            config: typeof parsed.config === 'string' ? parsed.config : JSON.stringify(parsed.config || {}),
            created_at: parsed.created_at || new Date().toISOString(),
          });
          setTabs((prev) =>
            prev.map((t) =>
              t.id === tabId ? { ...t, savedContent: t.content, isDirty: false } : t
            )
          );
          gawContext?.toast?.success?.(`Saved ${targetTab.title}`);
          return true;
        } catch (err: any) {
          gawContext?.toast?.error?.(`Invalid JSON in report "${targetTab.title}": ${err.message}`);
          return false;
        }
      }
      return true;
    },
    [engine, gawContext]
  );

  // Delete an item directly from the Explorer right-click menu (protects System objects)
  const handleDeleteExplorerTarget = useCallback(
    (target: IDEObjectTarget) => {
      if (target.isSystem) {
        gawContext?.toast?.warning?.(
          `System ${target.kind} "${target.name}" is protected and cannot be deleted.`
        );
        return;
      }

      if (target.kind === 'component' && target.id) {
        if (onDeleteObject) {
          onDeleteObject('plugin', target.id, target.name);
        } else {
          engine.deletePlugin(target.id);
          if (target.tabId) forceCloseTab(target.tabId, false);
          setDbVersion((v) => v + 1);
          gawContext?.eventBus?.emit?.('db_changed');
          gawContext?.toast?.info?.(`Deleted component "${formatPluginFilename(target.name)}".`);
        }
      } else if (target.kind === 'query' && target.id) {
        const existing = engine.getSavedQueries().find((q) => q.id === target.id);
        if (existing) {
          deletedQueriesUndoStackRef.current.push({
            id: existing.id,
            name: existing.name,
            description: existing.description || '',
            query: existing.query,
            params: existing.params,
            layout: existing.layout,
            created_at: existing.created_at,
          });
          setDeletedQueriesCount(deletedQueriesUndoStackRef.current.length);
          engine.deleteQuery(existing.id);
          if (target.tabId) forceCloseTab(target.tabId, false);
          setDbVersion((v) => v + 1);
          gawContext?.eventBus?.emit?.('db_changed');
          gawContext?.toast?.info?.(
            `Deleted query "${existing.name}". Use Edit -> Restore Deleted Query to restore.`
          );
        }
      } else if (target.kind === 'report' && target.id) {
        if (onDeleteObject) {
          onDeleteObject('report', target.id, target.name);
        } else {
          engine.deleteReport(target.id);
          if (target.tabId) forceCloseTab(target.tabId, false);
          setDbVersion((v) => v + 1);
          gawContext?.eventBus?.emit?.('db_changed');
          gawContext?.toast?.info?.(`Deleted report "${target.name}.json".`);
        }
      } else if (target.kind === 'table' || target.kind === 'view') {
        // Open the table/view tab in code view and load its safe commented DROP script
        openOrActivateItem({ type: 'table', name: target.name }, { source: 'forceCode' });
        const dropScript = engine.getTableDropScript(target.name);
        const tabId = `tab_table_${target.name}`;
        setTabs((prev) =>
          prev.map((t) =>
            t.id === tabId || (t.type === 'table' && (t.tableName || t.title) === target.name)
              ? { ...t, content: dropScript, savedContent: dropScript, isDirty: false }
              : t
          )
        );
        setTimeout(() => {
          if (editorRef.current && !isViewToggledRef.current) editorRef.current.setValue(dropScript);
        }, 30);
        gawContext?.toast?.info?.(
          `Loaded DROP statement for ${target.kind} "${target.name}". Press Ctrl+/ to uncomment, then Save to create a query.`
        );
      }
    },
    [engine, onDeleteObject, forceCloseTab, openOrActivateItem, gawContext]
  );

  handleSaveActiveTabRef.current = handleSaveActiveTab;
  handleSaveSpecificTabRef.current = handleSaveSpecificTab;
  handleDeleteActiveItemRef.current = handleDeleteActiveItem;
  handleToggleViewInIDERef.current = handleToggleViewInIDE;
  handleOpenSaveAsRef.current = () => handleOpenSaveAs();
  handleOpenRenameRef.current = () => handleOpenRename();

  // Component creation and cloud/local import are handled by the 'New Component' system component (plugin_new_component)

  // Handler: Add New Table via pro-forma SQL query
  const handleAddNewTable = useCallback(() => {
    const existingTables = engine.getSchema().map((s) => s.name);
    let baseName = 'new_table';
    let counter = 1;
    while (existingTables.includes(baseName)) {
      counter++;
      baseName = `new_table_${counter}`;
    }
    const qTable = SQLiteEngine.quoteIdent(baseName);
    const proFormaSql = `-- Pro-forma statement to create a new table\nDROP TABLE IF EXISTS ${qTable};\n\nCREATE TABLE ${qTable} (\n  id INTEGER PRIMARY KEY AUTOINCREMENT,\n  name TEXT NOT NULL,\n  description TEXT,\n  created_at DATETIME DEFAULT CURRENT_TIMESTAMP\n);\n`;

    const newId = `q_create_${baseName}_${Date.now()}`;
    const queryName = `Create ${baseName} Table`;
    const now = new Date().toISOString();

    engine.saveQuery({
      id: newId,
      name: queryName,
      description: `Pro-forma query to create table "${baseName}"`,
      query: proFormaSql,
      params: '{}',
      layout: '{}',
      created_at: now,
    });
    setExpandedFolders((prev) => {
      const next = { ...prev, queries: true };
      safeStorage.setItem('gaw_ide_expanded_folders', JSON.stringify(next));
      return next;
    });
    openOrActivateItem({ type: 'query', id: newId, name: queryName, code: proFormaSql });
    gawContext?.toast?.info?.(`Opened table creation query "${queryName}". Review and press Ctrl+Enter to execute or Ctrl+Shift+K to view results.`);
  }, [engine, gawContext, openOrActivateItem]);

  // Handler: Add New View directly in SQLite under Explorer -> Views
  const handleAddNewView = useCallback(() => {
    const schema = engine.getSchema();
    const existingLower = new Set(schema.map((s) => s.name.toLowerCase()));
    let baseName = 'new_view';
    let counter = 1;
    while (existingLower.has(baseName.toLowerCase())) {
      counter++;
      baseName = `new_view_${counter}`;
    }

    // Prefer the first user table as a sensible starting SELECT source; fall back to a
    // self-contained constant SELECT so creating a view succeeds even in an empty database.
    const firstUserTable = schema.find(
      (t) => t.type !== 'view' && !t.isSystem && !engine.isSystemTable(t.name)
    )?.name;
    const qView = SQLiteEngine.quoteIdent(baseName);
    const createViewSql = firstUserTable
      ? `CREATE VIEW ${qView} AS\nSELECT *\nFROM ${SQLiteEngine.quoteIdent(firstUserTable)};`
      : `CREATE VIEW ${qView} AS\nSELECT 1 AS id, 'Sample row' AS label;`;

    try {
      const results = engine.exec(createViewSql);
      const firstError = results.find((r) => r.error)?.error;
      if (firstError) {
        gawContext?.toast?.error?.(`Could not create view "${baseName}": ${firstError}`);
        return;
      }

      engine.notifyChange(true);
      setDbVersion((v) => v + 1);
      gawContext?.eventBus?.emit?.('db_changed');

      // Expand Views -> User in Explorer (not Queries) so the new view is immediately visible
      setExpandedFolders((prev) => {
        const next = { ...prev, views: true, viewsUser: true };
        safeStorage.setItem('gaw_ide_expanded_folders', JSON.stringify(next));
        return next;
      });

      openOrActivateItem({ type: 'table', name: baseName }, { source: 'forceCode' });
      gawContext?.toast?.success?.(
        `Created view "${baseName}" under Views. Edit the SQL and press Ctrl+S to save changes, or Ctrl+Shift+K to view results.`
      );
    } catch (err: any) {
      gawContext?.toast?.error?.(
        `Could not create view "${baseName}": ${err?.message || 'Unknown SQL error'}`
      );
    }
  }, [engine, gawContext, openOrActivateItem]);

  // Handler: Add New Query
  const handleAddNewQuery = useCallback(() => {
    const existingQueries = engine.getSavedQueries().map((q) => q.name);
    let baseName = 'New_Query';
    let counter = 1;
    while (existingQueries.includes(baseName)) {
      counter++;
      baseName = `New_Query_${counter}`;
    }
    const newId = `q_${baseName.toLowerCase()}_${Date.now()}`;
    const firstTable = engine.getSchema().find((t) => !t.isSystem && !engine.isSystemTable(t.name))?.name || 'customers';
    const querySql = `-- SQL Query\nSELECT * FROM ${SQLiteEngine.quoteIdent(firstTable)} LIMIT 25;\n`;
    const now = new Date().toISOString();

    engine.saveQuery({
      id: newId,
      name: baseName,
      description: `Custom query ${baseName}`,
      query: querySql,
      params: '{}',
      layout: '{}',
      created_at: now,
    });
    engine.notifyChange(true);
    setExpandedFolders((prev) => {
      const next = { ...prev, queries: true };
      safeStorage.setItem('gaw_ide_expanded_folders', JSON.stringify(next));
      return next;
    });
    openOrActivateItem({ type: 'query', id: newId, name: baseName, code: querySql });
    gawContext?.toast?.success?.(`Created new query "${baseName}"`);
  }, [engine, gawContext, openOrActivateItem]);

  // Handler: Add New Report (.json)
  const handleAddNewReport = useCallback(() => {
    const existingReports = engine.getSavedReports().map((r) => r.name);
    let baseName = 'New_Report';
    let counter = 1;
    while (existingReports.includes(baseName)) {
      counter++;
      baseName = `New_Report_${counter}`;
    }
    const newId = `r_${baseName.toLowerCase()}_${Date.now()}`;
    const firstQuery = engine.getSavedQueries()[0];
    const initialConfig = {
      title: baseName.replace(/_/g, ' '),
      subtitle: 'Executive Summary Briefing',
      columns: ['id', 'company_name', 'contact_name', 'city', 'country'],
      showKpi: true,
      showChart: false,
    };
    const now = new Date().toISOString();

    engine.saveReport({
      id: newId,
      name: baseName,
      description: `Executive publication brief ${baseName}`,
      query_id: firstQuery?.id || '',
      custom_sql: 'SELECT * FROM customers LIMIT 25;',
      config: JSON.stringify(initialConfig),
      created_at: now,
    });
    engine.notifyChange(true);
    setExpandedFolders((prev) => {
      const next = { ...prev, reports: true };
      safeStorage.setItem('gaw_ide_expanded_folders', JSON.stringify(next));
      return next;
    });
    openOrActivateItem({ type: 'report', id: newId, name: baseName });
    gawContext?.toast?.success?.(`Created new report "${baseName}.json"`);
  }, [engine, gawContext, openOrActivateItem]);

  // Open plugin tab and immediately force Live UI view (used by menu-launched System UIs)
  const openAndTogglePlugin = useCallback(
    (pluginId: string, name: string) => {
      openOrActivateItem({ type: 'plugin', id: pluginId, name, openInView: true }, { source: 'forceView' });
    },
    [openOrActivateItem]
  );

  // Open the unified New Component system component (create blank TSX or import from Clockie H2 / local)
  const handleOpenNewComponent = useCallback(() => {
    openAndTogglePlugin('plugin_new_component', 'New Component');
  }, [openAndTogglePlugin]);

  // --- Explorer Right-Click Context Menu Builders ---

  const handleOpenExplorerFolderContextMenu = useCallback(
    (e: React.MouseEvent, kind: IDEObjectKind, folderTitle: string) => {
      e.preventDefault();
      e.stopPropagation();
      closeAllMenus();

      const newActionMap: Record<
        IDEObjectKind,
        { label: string; shortcut: string; run: () => void }
      > = {
        component: {
          label: 'New Component…',
          shortcut: getMenuShortcut('file.new.component'),
          run: () => handleOpenNewComponent(),
        },
        table: {
          label: 'New Table…',
          shortcut: getMenuShortcut('file.new.table'),
          run: () => handleAddNewTable(),
        },
        view: {
          label: 'New View…',
          shortcut: getMenuShortcut('file.new.view'),
          run: () => handleAddNewView(),
        },
        query: {
          label: 'New Query',
          shortcut: getMenuShortcut('file.new.query'),
          run: () => handleAddNewQuery(),
        },
        report: {
          label: 'New Report',
          shortcut: getMenuShortcut('file.new.report'),
          run: () => handleAddNewReport(),
        },
      };

      const info = newActionMap[kind];
      setExplorerContextMenu({
        x: e.clientX,
        y: e.clientY,
        headerLabel: folderTitle,
        headerSublabel: 'Explorer Folder',
        items: [
          {
            id: `ctx_new_${kind}`,
            label: info.label,
            shortcut: info.shortcut,
            icon: 'new',
            onSelect: info.run,
          },
        ],
      });
    },
    [
      closeAllMenus,
      getMenuShortcut,
      handleOpenNewComponent,
      handleAddNewTable,
      handleAddNewView,
      handleAddNewQuery,
      handleAddNewReport,
    ]
  );

  const handleOpenExplorerItemContextMenu = useCallback(
    (
      e: React.MouseEvent,
      rawTarget: {
        kind: IDEObjectKind;
        id?: string;
        name: string;
        isSystem: boolean;
        content?: string;
        description?: string;
      }
    ) => {
      e.preventDefault();
      e.stopPropagation();
      closeAllMenus();

      const openTab = findOpenTabForTarget(rawTarget.kind, rawTarget.id, rawTarget.name);
      const isOpenDirty = Boolean(
        openTab &&
          (openTab.isDirty ||
            (openTab.id === activeTabId &&
              editorRef.current &&
              !isViewToggled &&
              editorRef.current.getValue() !== (openTab.savedContent ?? openTab.content)))
      );

      const resolvedContent =
        openTab
          ? openTab.id === activeTabId && editorRef.current && !isViewToggled
            ? editorRef.current.getValue()
            : openTab.content
          : rawTarget.content;

      const target: IDEObjectTarget = {
        kind: rawTarget.kind,
        id: rawTarget.id,
        name: rawTarget.name,
        isSystem: rawTarget.isSystem,
        tabId: openTab?.id,
        content: resolvedContent,
        description: rawTarget.description,
      };

      const renamePerm = getRenamePermission(target);

      const kindDisplay =
        target.kind === 'component'
          ? 'Component'
          : target.kind === 'table'
          ? 'Table'
          : target.kind === 'view'
          ? 'View'
          : target.kind === 'query'
          ? 'Query'
          : 'Report';

      const displayFileName =
        target.kind === 'component'
          ? target.isSystem
            ? target.name
            : formatPluginFilename(target.name)
          : target.kind === 'report'
          ? `${target.name}.json`
          : target.name;

      const openTabPayload: TargetTabInfo =
        target.kind === 'component'
          ? { type: 'plugin', id: target.id, name: target.name }
          : target.kind === 'table' || target.kind === 'view'
          ? { type: 'table', name: target.name }
          : target.kind === 'query'
          ? { type: 'query', id: target.id, name: target.name }
          : { type: 'report', id: target.id, name: target.name };

      const altViewLabel =
        target.kind === 'component'
          ? 'Open Live UI'
          : target.kind === 'table' || target.kind === 'view'
          ? 'Open Data Grid'
          : target.kind === 'query'
          ? 'Open Results'
          : 'Open Report Preview';

      const newSiblingAction =
        target.kind === 'component'
          ? { label: 'New Component…', run: () => handleOpenNewComponent() }
          : target.kind === 'table'
          ? { label: 'New Table…', run: () => handleAddNewTable() }
          : target.kind === 'view'
          ? { label: 'New View…', run: () => handleAddNewView() }
          : target.kind === 'query'
          ? { label: 'New Query', run: () => handleAddNewQuery() }
          : { label: 'New Report', run: () => handleAddNewReport() };

      const items: ExplorerContextMenuItem[] = [
        {
          id: 'ctx_open_code',
          label: target.kind === 'component' ? 'Open Code (.tsx)' : 'Open Code / SQL',
          icon: 'open',
          onSelect: () => openOrActivateItem(openTabPayload, { source: 'forceCode' }),
        },
        {
          id: 'ctx_open_alt',
          label: altViewLabel,
          icon: 'openAlt',
          onSelect: () => openOrActivateItem(openTabPayload, { source: 'forceView' }),
        },
        {
          id: 'ctx_save',
          label: 'Save',
          shortcut: getMenuShortcut('file.save'),
          icon: 'save',
          dividerBefore: true,
          disabled: !openTab || !isOpenDirty,
          tooltip: !openTab
            ? 'Open this item in an editor tab to save changes.'
            : !isOpenDirty
            ? 'No unsaved changes for this item.'
            : `Save changes to "${displayFileName}"`,
          onSelect: () => {
            if (openTab) {
              void handleSaveSpecificTab(openTab.id);
            }
          },
        },
        {
          id: 'ctx_save_as',
          label: target.isSystem ? 'Save As User Copy…' : 'Save As…',
          shortcut: getMenuShortcut('file.saveAs'),
          icon: 'saveAs',
          tooltip: target.isSystem
            ? `Create an editable User copy of System ${kindDisplay.toLowerCase()} "${target.name}"`
            : `Save a copy of "${displayFileName}" under a new name`,
          onSelect: () => handleOpenSaveAs(target),
        },
        {
          id: 'ctx_rename',
          label: 'Rename…',
          shortcut: getMenuShortcut('file.rename'),
          icon: 'rename',
          disabled: !renamePerm.allowed,
          tooltip: renamePerm.allowed
            ? `Rename "${displayFileName}" in place`
            : renamePerm.reason,
          onSelect: () => handleOpenRename(target),
        },
        {
          id: 'ctx_new',
          label: newSiblingAction.label,
          icon: 'new',
          dividerBefore: true,
          onSelect: newSiblingAction.run,
        },
        {
          id: 'ctx_delete',
          label:
            target.kind === 'table' || target.kind === 'view'
              ? `Delete ${kindDisplay} (DROP Script)`
              : `Delete ${kindDisplay}`,
          icon: 'delete',
          danger: true,
          dividerBefore: true,
          disabled: target.isSystem,
          tooltip: target.isSystem
            ? `System ${kindDisplay.toLowerCase()}s are protected and cannot be deleted.`
            : `Delete "${displayFileName}"`,
          onSelect: () => handleDeleteExplorerTarget(target),
        },
      ];

      setExplorerContextMenu({
        x: e.clientX,
        y: e.clientY,
        headerLabel: displayFileName,
        headerSublabel: `${target.isSystem ? 'System' : 'User'} ${kindDisplay}`,
        items,
      });
    },
    [
      closeAllMenus,
      findOpenTabForTarget,
      activeTabId,
      isViewToggled,
      getRenamePermission,
      getMenuShortcut,
      openOrActivateItem,
      handleSaveSpecificTab,
      handleOpenSaveAs,
      handleOpenRename,
      handleOpenNewComponent,
      handleAddNewTable,
      handleAddNewView,
      handleAddNewQuery,
      handleAddNewReport,
      handleDeleteExplorerTarget,
    ]
  );

  // Open Keyboard Shortcuts system component on either System or Custom tab
  const handleOpenShortcutsComponent = useCallback(
    (tab: 'system' | 'custom') => {
      if (gawContext) {
        (gawContext as any).shortcutsPendingTab = tab;
        gawContext.eventBus?.emit?.('shortcuts_select_tab', tab);
      }
      openAndTogglePlugin('plugin_shortcuts', 'Keyboard Shortcuts');
    },
    [gawContext, openAndTogglePlugin]
  );

  // Open AI Spec and API Reference directly on Prompt Builder, API Types (gaw.d.ts), or Runtime Stack tab
  const handleOpenAISpecTab = useCallback(
    (tab: 'prompt' | 'types' | 'runtime' = 'prompt') => {
      if (gawContext) {
        (gawContext as any).aiSpecPendingTab = tab;
        gawContext.eventBus?.emit?.('ai_spec_select_tab', tab);
      }
      openAndTogglePlugin('plugin_ai_spec_generator', 'AI Spec and API Reference');
    },
    [gawContext, openAndTogglePlugin]
  );

  // Open spreadsheet in IDE main panel
  const handleIDEOpenSpreadsheet = useCallback(
    (data: { columns: string[]; values: any[][] }, sheetName?: string) => {
      if (gawContext) {
        (gawContext as any).spreadsheetPendingData = {
          columns: data.columns,
          values: data.values,
          sheetName: sheetName || activeTab?.title?.replace(/\.sql$/i, '') || 'Query Result',
          returnTabId: activeTabId,
        };
      }
      openAndTogglePlugin('plugin_spreadsheet_studio', 'Spreadsheet Studio');
    },
    [gawContext, activeTabId, activeTab, openAndTogglePlugin]
  );

  useEffect(() => {
    if (gawContext) {
      (gawContext as any).returnToPreviousIDETab = (tabId: string) => {
        if (tabId && tabs.some((t) => t.id === tabId)) {
          setActiveTabId(tabId);
        }
      };
      if (gawContext.navigation) {
        (gawContext.navigation as any).openPreviousTab = () => {
          const pending = (gawContext as any).spreadsheetPendingData;
          if (pending?.returnTabId && tabs.some((t) => t.id === pending.returnTabId)) {
            setActiveTabId(pending.returnTabId);
          } else if (tabs.length > 1) {
            const prev = tabs.find((t) => t.id !== 'tab_plugin_plugin_spreadsheet_studio');
            if (prev) setActiveTabId(prev.id);
          }
        };
      }
    }
  }, [gawContext, tabs]);

  // Add new SQL tab
  const addSqlTab = () => {
    const id = `tab_sql_${Date.now()}`;
    const content = 'SELECT * FROM customers LIMIT 25;';
    const newTab: TabItem = {
      id,
      title: `Query_${tabs.length + 1}`,
      type: 'sql',
      content,
      savedContent: content,
      isDirty: false,
    };
    setTabs([...tabs, newTab]);
    setActiveTabId(id);
  };

  // Edit -> Invert Selection (Alt+E I): replaces Monaco's current selections with their exact text complement
  const handleInvertSelection = useCallback(() => {
    const editor = editorRef.current;
    const monaco = monacoRef.current;
    if (!editor || !monaco) return;
    const model = editor.getModel();
    if (!model) return;

    const fullLen = model.getValueLength();
    const selections = editor.getSelections() || [];

    // Convert each non-empty selection to a sorted [start, end] offset range and merge overlaps
    const intervals: Array<[number, number]> = selections
      .map((sel: any): [number, number] => {
        const a = model.getOffsetAt({ lineNumber: sel.startLineNumber, column: sel.startColumn });
        const b = model.getOffsetAt({ lineNumber: sel.endLineNumber, column: sel.endColumn });
        return a <= b ? [a, b] : [b, a];
      })
      .filter(([a, b]: [number, number]) => b > a)
      .sort((x: [number, number], y: [number, number]) => x[0] - y[0]);

    if (intervals.length === 0) {
      editor.setSelection(model.getFullModelRange());
      editor.focus();
      return;
    }

    const merged: Array<[number, number]> = [];
    for (const [start, end] of intervals) {
      if (merged.length === 0 || start > merged[merged.length - 1][1]) {
        merged.push([start, end]);
      } else {
        merged[merged.length - 1][1] = Math.max(merged[merged.length - 1][1], end);
      }
    }

    // If the entire file is selected, inverting clears selection to the top of the document
    if (merged.length === 1 && merged[0][0] === 0 && merged[0][1] === fullLen) {
      editor.setSelection(new monaco.Selection(1, 1, 1, 1));
      editor.focus();
      return;
    }

    const complements: Array<[number, number]> = [];
    let cursor = 0;
    for (const [start, end] of merged) {
      if (start > cursor) {
        complements.push([cursor, start]);
      }
      cursor = end;
    }
    if (cursor < fullLen) {
      complements.push([cursor, fullLen]);
    }

    if (complements.length === 0) {
      editor.setSelection(new monaco.Selection(1, 1, 1, 1));
    } else {
      const nextSelections = complements.map(([start, end]) => {
        const startPos = model.getPositionAt(start);
        const endPos = model.getPositionAt(end);
        return new monaco.Selection(
          startPos.lineNumber,
          startPos.column,
          endPos.lineNumber,
          endPos.column
        );
      });
      editor.setSelections(nextSelections);
    }
    editor.focus();
  }, []);

  // File -> Open Drive -> pCloud / Google Drive / Dropbox / Local
  const handleOpenDrive = useCallback(
    (provider: H2Provider) => {
      if (gawContext) {
        (gawContext as any).clockieH2PendingProvider = provider;
        gawContext.eventBus?.emit?.('clockie_h2_select_provider', provider);
      }
      openAndTogglePlugin('plugin_clockie_h2', 'Clockie H2 Drives');
    },
    [gawContext, openAndTogglePlugin]
  );

  // Opens File & Workspace Manager and activates the targeted whole-database card
  const openFileManagerWithAction = useCallback(
    (action: 'open' | 'save' | 'saveAs' | 'rename' | 'close') => {
      try {
        window.sessionStorage.setItem('gaw_fm_pending_action', action);
      } catch {
        // ignore sessionStorage errors
      }
      openAndTogglePlugin('plugin_file_manager', 'File & Workspace Manager');
      gawContext?.eventBus?.emit?.('file_manager_action', { action });
    },
    [gawContext, openAndTogglePlugin]
  );

  // File -> Database -> Save: first flushes all dirty IDE tabs into SQLite, then saves the
  // database to its bound Clockie H2 or Local Disk target (or opens Save As when unbound).
  const handleDatabaseSave = useCallback(async () => {
    await saveDirtyTabsRef.current?.();

    const h2State = h2BridgeEngine.getState();
    if (h2BridgeEngine.isConnected() && h2State.activeFile && gawContext?.bridge?.saveDatabase) {
      try {
        await gawContext.bridge.saveDatabase();
      } catch (err: any) {
        gawContext?.toast?.error?.(`Failed to save database: ${err?.message || 'Unknown error'}`);
      }
      return;
    }

    const meta = gawContext?.storage?.getMetadata?.();
    if (meta?.hasFileHandle && gawContext?.storage?.save) {
      try {
        await gawContext.storage.save();
      } catch (err: any) {
        gawContext?.toast?.error?.(`Failed to save local database: ${err?.message || 'Unknown error'}`);
      }
      return;
    }

    gawContext?.toast?.info?.('Choose a file name and save destination to save this database.');
    openFileManagerWithAction('saveAs');
  }, [gawContext, h2BridgeEngine, openFileManagerWithAction]);

  // View -> Refresh (Alt+V R): refresh DB schema/Explorer, clear compiled plugin cache,
  // reset toggled view cache, and verify active Clockie H2 file revision via lightweight statFile
  const handleRefreshView = useCallback(async () => {
    PluginEngine.clearCache();
    lastExecutedTabContentRef.current = '';
    setDbVersion((v) => v + 1);
    gawContext?.eventBus?.emit?.('storage_changed');

    const h2State = h2BridgeEngine.getState();
    const activeH2 = h2State.activeFile;
    if (activeH2 && h2BridgeEngine.isConnected()) {
      try {
        const stat = await h2BridgeEngine.getClient().statFile({
          provider: activeH2.provider,
          driveRoot: activeH2.driveRoot,
          relativePath: activeH2.relativePath,
          fileId: activeH2.fileId,
        });
        if (!stat.exists) {
          gawContext?.toast?.warning?.(
            `Workspace refreshed. Remote file "${activeH2.name}" was not found on ${activeH2.provider}.`
          );
        } else if (stat.revision && activeH2.revision && stat.revision !== activeH2.revision) {
          gawContext?.toast?.info?.(
            `Workspace refreshed. Remote revision of "${activeH2.name}" has updated on ${activeH2.provider}.`
          );
        } else {
          gawContext?.toast?.success?.(
            `Workspace refreshed and "${activeH2.name}" is up to date.`
          );
        }
        return;
      } catch (err: any) {
        gawContext?.toast?.warning?.(
          `Workspace refreshed locally (Clockie H2 stat check failed: ${err?.message || 'unknown error'}).`
        );
        return;
      }
    }

    gawContext?.toast?.success?.('Workspace schema, Explorer, and component caches refreshed.');
  }, [gawContext, h2BridgeEngine]);

  // Go -> Go to Line / Column... (focus Monaco on next frame after menu closes so Quick Input opens reliably)
  const handleGoToLine = useCallback(() => {
    if (!activeTab || isViewToggled) return;
    requestAnimationFrame(() => {
      editorRef.current?.focus();
      editorRef.current?.getAction('editor.action.gotoLine')?.run();
    });
  }, [activeTab, isViewToggled]);

  // Go -> Next Tab (Alt+Down) and Previous Tab (Alt+Up)
  const handleNextTab = useCallback(() => {
    if (tabs.length < 2) return;
    const idx = tabs.findIndex((t) => t.id === activeTabId);
    if (idx !== -1) {
      setActiveTabId(tabs[(idx + 1) % tabs.length].id);
    }
  }, [tabs, activeTabId]);

  const handlePrevTab = useCallback(() => {
    if (tabs.length < 2) return;
    const idx = tabs.findIndex((t) => t.id === activeTabId);
    if (idx !== -1) {
      setActiveTabId(tabs[(idx - 1 + tabs.length) % tabs.length].id);
    }
  }, [tabs, activeTabId]);

  // Go -> Move Line Up (Ctrl+Shift+Up) and Move Line Down (Ctrl+Shift+Down)
  const handleMoveLineUp = useCallback(() => {
    if (!activeTab || isViewToggled) return;
    editorRef.current?.focus();
    editorRef.current?.getAction('editor.action.moveLinesUpAction')?.run();
  }, [activeTab, isViewToggled]);

  const handleMoveLineDown = useCallback(() => {
    if (!activeTab || isViewToggled) return;
    editorRef.current?.focus();
    editorRef.current?.getAction('editor.action.moveLinesDownAction')?.run();
  }, [activeTab, isViewToggled]);

  // Keep latest action closures wired into the unified capture-phase shortcut dispatcher
  shortcutActionHandlersRef.current = {
    'file.new.component': () => handleOpenNewComponent(),
    'file.new.query': () => handleAddNewQuery(),
    'file.new.table': () => handleAddNewTable(),
    'file.new.view': () => handleAddNewView(),
    'file.new.report': () => handleAddNewReport(),
    'file.newTab': () => addSqlTab(),
    'file.closeTab': () => {
      if (activeTabId) closeTab(activeTabId);
    },
    'file.closeAllTabs': () => closeAllTabs(),
    'file.undoCloseTab': () => handleUndoCloseTab(),
    'file.open': () => openFileManagerWithAction('open'),
    'file.database.save': () => {
      void handleDatabaseSave();
    },
    'file.database.saveAs': () => openFileManagerWithAction('saveAs'),
    'file.database.rename': () => openFileManagerWithAction('rename'),
    'file.database.close': () => openFileManagerWithAction('close'),
    'file.openDrive.pcloud': () => handleOpenDrive('pcloud'),
    'file.openDrive.gdrive': () => handleOpenDrive('gdrive'),
    'file.openDrive.dropbox': () => handleOpenDrive('dropbox'),
    'file.openDrive.local': () => handleOpenDrive('local'),
    'file.save': () => handleSaveActiveTabRef.current?.(),
    'file.saveAs': () => handleOpenSaveAsRef.current?.(),
    'file.rename': () => handleOpenRenameRef.current?.(),
    'file.saveAll': () => {
      saveDirtyTabsRef.current?.();
    },
    'edit.invertSelection': () => handleInvertSelection(),
    'edit.preferences': () =>
      openAndTogglePlugin('plugin_settings', 'Settings & Workspace Preferences'),
    'bridge.interactionsLog': () => setShowBridgeLogModal(true),
    'view.refresh': () => {
      void handleRefreshView();
    },
    'view.shortcuts.system': () => handleOpenShortcutsComponent('system'),
    'view.shortcuts.custom': () => handleOpenShortcutsComponent('custom'),
    'view.toggleLivePreview': () => setShowLivePreview((p) => !p),
    'view.toggleMinimap': () => handleToggleMinimap(),
    'go.nextTab': () => handleNextTab(),
    'go.prevTab': () => handlePrevTab(),
    'go.moveLineUp': () => handleMoveLineUp(),
    'go.moveLineDown': () => handleMoveLineDown(),
    'help.about': () => setShowAboutModal(true),
    'ide.commandPalette': () => setShowCommandPalette(true),
    'ide.toggleSidebar': () => setIsPrimarySidebarOpen((prev) => !prev),
    'ide.toggleMode': () => {
      void handleSwitchToAppMode();
    },
    'ide.toggleView': () => handleToggleViewInIDERef.current?.(),
    'ide.formatDocument': () => {
      void handleFormatDocument();
    },
    'ide.runQuery': () => runCurrentQuery(),
    'ide.toggleComment': () => handleToggleCommentsRef.current?.(),
  };


  // Opens a target item in Code View and jumps the Monaco cursor directly to the matched line
  const openItemAtLine = useCallback(
    (tabItem: TargetTabInfo, line: number) => {
      let expectedTabId = '';
      if (tabItem.type === 'plugin' && tabItem.id) {
        expectedTabId = `tab_plugin_${tabItem.id}`;
      } else if (tabItem.type === 'query' && tabItem.id) {
        expectedTabId = `tab_query_${tabItem.id}`;
      } else if (tabItem.type === 'report' && tabItem.id) {
        expectedTabId = `tab_report_${tabItem.id}`;
      } else if (tabItem.type === 'table' && tabItem.name) {
        expectedTabId = `tab_table_${tabItem.name.replace(/\.sql$/i, '')}`;
      }

      // If already on this tab in Code View, jump immediately without waiting for a tab switch
      if (
        expectedTabId &&
        activeTabIdRef.current === expectedTabId &&
        !isViewToggledRef.current &&
        editorRef.current
      ) {
        const targetPos = { lineNumber: Math.max(1, line), column: 1 };
        editorRef.current.setPosition(targetPos);
        editorRef.current.revealPositionInCenter(targetPos);
        editorRef.current.focus();
        return;
      }

      pendingRevealLineRef.current = { tabId: expectedTabId, line: Math.max(1, line) };
      openOrActivateItem(tabItem, { source: 'forceCode' });
    },
    [openOrActivateItem]
  );

  // Search in Files Results (overlays unsaved open-tab edits and covers Plugins, Queries, Views, and Reports)
  const searchResults = useMemo(() => {
    if (!searchQuery.trim()) return [];
    const q = searchMatchCase ? searchQuery : searchQuery.toLowerCase();
    const results: Array<{
      file: string;
      tabItem: TargetTabInfo;
      line: number;
      text: string;
    }> = [];

    const scanLines = (text: string, file: string, tabItem: TargetTabInfo) => {
      if (results.length >= 50 || !text) return;
      const lines = text.split('\n');
      for (let idx = 0; idx < lines.length; idx++) {
        const lineText = lines[idx];
        const cmp = searchMatchCase ? lineText : lineText.toLowerCase();
        if (cmp.includes(q)) {
          results.push({
            file,
            tabItem,
            line: idx + 1,
            text: lineText.trim(),
          });
          if (results.length >= 50) return;
        }
      }
    };

    // Index open tabs so unsaved edits in Monaco are searched in real time
    const openPluginTabs = new Map<string, string>();
    const openQueryTabs = new Map<string, string>();
    const openTableTabs = new Map<string, string>();
    const openReportTabs = new Map<string, string>();
    tabs.forEach((t) => {
      if (t.type === 'plugin' && t.pluginId) openPluginTabs.set(t.pluginId, t.content);
      else if ((t.type === 'query' || t.type === 'sql') && t.queryId) openQueryTabs.set(t.queryId, t.content);
      else if (t.type === 'table' && (t.tableName || t.title)) {
        openTableTabs.set((t.tableName || t.title).replace(/\.sql$/i, '').toLowerCase(), t.content);
      } else if (t.type === 'report' && t.reportId) openReportTabs.set(t.reportId, t.content);
    });

    // 1. Search in Plugins
    allPlugins.forEach((p) => {
      const code = openPluginTabs.has(p.id) ? openPluginTabs.get(p.id)! : p.code;
      scanLines(code, formatPluginFilename(p.name), { type: 'plugin', id: p.id, name: p.name });
    });

    // 2. Search in Saved Queries
    allQueries.forEach((query) => {
      const sql = openQueryTabs.has(query.id) ? openQueryTabs.get(query.id)! : query.query;
      scanLines(sql, query.name.replace(/\.sql$/i, ''), { type: 'query', id: query.id, name: query.name });
    });

    // 3. Search in SQLite Views (DDL)
    allViews.forEach((view) => {
      const key = view.name.toLowerCase();
      const ddl = openTableTabs.has(key) ? openTableTabs.get(key)! : engine.getTableIDEScript(view.name);
      scanLines(ddl, `${view.name} (View)`, { type: 'table', name: view.name });
    });

    // 4. Search in Reports (.json)
    allReports.forEach((report) => {
      const jsonText = openReportTabs.has(report.id)
        ? openReportTabs.get(report.id)!
        : JSON.stringify(
            {
              id: report.id,
              name: report.name,
              description: report.description,
              query_id: report.query_id,
              custom_sql: report.custom_sql,
              config: (() => {
                try {
                  return JSON.parse(report.config || '{}');
                } catch {
                  return report.config;
                }
              })(),
            },
            null,
            2
          );
      scanLines(jsonText, `${report.name}.json`, { type: 'report', id: report.id, name: report.name });
    });

    return results;
  }, [searchQuery, searchMatchCase, allPlugins, allQueries, allViews, allReports, tabs, engine]);

  // Command Palette Items (live custom shortcuts + ref-backed handlers + full object quick-open)
  const commandPaletteItems = useMemo(() => {
    const list = [
      {
        id: 'cmd_format',
        title: 'Prettier: Format Document',
        shortcut: getMenuShortcut('ide.formatDocument'),
        action: () => {
          void handleFormatDocument();
        },
      },
      {
        id: 'cmd_run',
        title: 'Run: Execute Active Document / Query',
        shortcut: getMenuShortcut('ide.runQuery'),
        action: () => runCurrentQuery(),
      },
      {
        id: 'cmd_undo',
        title: 'Edit: Undo',
        shortcut: getMenuShortcut('edit.undo'),
        action: () => handleUndo(),
      },
      {
        id: 'cmd_redo',
        title: 'Edit: Redo',
        shortcut: getMenuShortcut('edit.redo'),
        action: () => {
          editorRef.current?.trigger('commandPalette', 'redo', null);
          editorRef.current?.focus();
        },
      },
      ...(deletedQueriesCount > 0
        ? [
            {
              id: 'cmd_restore_deleted_query',
              title: `Edit: Restore Deleted Query (${deletedQueriesCount} available)`,
              shortcut: '',
              action: () => handleRestoreDeletedQuery(),
            },
          ]
        : []),
      {
        id: 'cmd_save',
        title: 'File: Save Current File',
        shortcut: getMenuShortcut('file.save'),
        action: () => {
          void handleSaveActiveTabRef.current?.();
        },
      },
      {
        id: 'cmd_save_as',
        title: 'File: Save As…',
        shortcut: getMenuShortcut('file.saveAs'),
        action: () => handleOpenSaveAsRef.current?.(),
      },
      {
        id: 'cmd_db_open',
        title: 'File: Database — Open',
        shortcut: getMenuShortcut('file.open'),
        action: () => openFileManagerWithAction('open'),
      },
      {
        id: 'cmd_db_save',
        title: 'File: Database — Save',
        shortcut: getMenuShortcut('file.database.save'),
        action: () => {
          void handleDatabaseSave();
        },
      },
      {
        id: 'cmd_db_save_as',
        title: 'File: Database — Save As…',
        shortcut: getMenuShortcut('file.database.saveAs'),
        action: () => openFileManagerWithAction('saveAs'),
      },
      {
        id: 'cmd_db_rename',
        title: 'File: Database — Rename…',
        shortcut: getMenuShortcut('file.database.rename'),
        action: () => openFileManagerWithAction('rename'),
      },
      {
        id: 'cmd_db_close',
        title: 'File: Database — Close',
        shortcut: getMenuShortcut('file.database.close'),
        action: () => openFileManagerWithAction('close'),
      },
      {
        id: 'cmd_rename',
        title: 'File: Rename Active Item…',
        shortcut: getMenuShortcut('file.rename'),
        action: () => handleOpenRenameRef.current?.(),
      },
      {
        id: 'cmd_toggle_theme',
        title: `Preferences: Color Theme (Switch to ${isDark ? 'Light' : 'Dark'} Mode)`,
        shortcut: '',
        action: () => onToggleTheme?.(),
      },
      {
        id: 'cmd_toggle_sidebar',
        title: 'View: Toggle Primary Side Bar',
        shortcut: getMenuShortcut('ide.toggleSidebar'),
        action: () => setIsPrimarySidebarOpen((prev) => !prev),
      },
      {
        id: 'cmd_switch_app_mode',
        title: 'View: Switch to App Mode (Auto-saves dirty tabs)',
        shortcut: getMenuShortcut('ide.toggleMode'),
        action: () => handleSwitchToAppMode(),
      },
      {
        id: 'cmd_toggle_view',
        title: 'View: Toggle View in IDE (Code <-> Live Preview / Data Grid / Report)',
        shortcut: getMenuShortcut('ide.toggleView'),
        action: () => handleToggleViewInIDE(),
      },
      {
        id: 'cmd_new_sql',
        title: 'File: New SQL Query File',
        shortcut: getMenuShortcut('file.newTab'),
        action: () => addSqlTab(),
      },
      {
        id: 'cmd_new_report',
        title: 'File: New Report (.json)',
        shortcut: getMenuShortcut('file.new.report'),
        action: () => handleAddNewReport(),
      },
      {
        id: 'cmd_new_component',
        title: 'File: New Component (Blank or Import from Cloud / Local)...',
        shortcut: getMenuShortcut('file.new.component'),
        action: () => handleOpenNewComponent(),
      },
      {
        id: 'cmd_ai_spec',
        title: 'Tools: AI Spec and API Reference',
        shortcut: '',
        action: () => handleOpenAISpecTab('prompt'),
      },
      {
        id: 'cmd_toggle_default_code_view',
        title: `View: Toggle Default Code View (${defaultCodeView ? 'On' : 'Off'})`,
        shortcut: '',
        action: () => handleToggleDefaultCodeView(),
      },
      {
        id: 'cmd_toggle_minimap',
        title: 'View: Toggle Minimap',
        shortcut: getMenuShortcut('view.toggleMinimap'),
        action: () => handleToggleMinimap(),
      },
      {
        id: 'cmd_shortcuts_system',
        title: 'View: Keyboard Shortcuts (System)',
        shortcut: getMenuShortcut('view.shortcuts.system'),
        action: () => handleOpenShortcutsComponent('system'),
      },
      {
        id: 'cmd_shortcuts_custom',
        title: 'View: Keyboard Shortcuts (Custom)',
        shortcut: getMenuShortcut('view.shortcuts.custom'),
        action: () => handleOpenShortcutsComponent('custom'),
      },
      {
        id: 'cmd_toolbars_manager',
        title: 'View: Toolbars… (Toolbar Manager)',
        shortcut: '',
        action: () => openAndTogglePlugin('plugin_toolbars', 'Toolbar Manager'),
      },
      {
        id: 'cmd_about',
        title: 'Help: About Gawkyy IDE',
        shortcut: '',
        action: () => setShowAboutModal(true),
      },
      {
        id: 'cmd_file_manager',
        title: 'System UI: Open File & Workspace Manager',
        shortcut: '',
        action: () => openAndTogglePlugin('plugin_file_manager', 'File & Workspace Manager'),
      },
      {
        id: 'cmd_db_management',
        title: 'System UI: Open Database Management',
        shortcut: '',
        action: () => openAndTogglePlugin('plugin_database_management', 'Database Management'),
      },
      {
        id: 'cmd_components_manager',
        title: 'System UI: Open Components Manager',
        shortcut: '',
        action: () => openAndTogglePlugin('plugin_manager', 'Components Manager'),
      },
      {
        id: 'cmd_clockie_h2',
        title: 'System UI: Open Clockie H2 Drives',
        shortcut: '',
        action: () => openAndTogglePlugin('plugin_clockie_h2', 'Clockie H2 Drives'),
      },
      {
        id: 'cmd_local_storage',
        title: 'System UI: Open Local Storage & Persistence',
        shortcut: '',
        action: () => openAndTogglePlugin('plugin_local_storage', 'Local Storage & Persistence'),
      },
      {
        id: 'cmd_spreadsheet_studio',
        title: 'System UI: Open Spreadsheet Studio',
        shortcut: '',
        action: () => openAndTogglePlugin('plugin_spreadsheet_studio', 'Spreadsheet Studio'),
      },
      {
        id: 'cmd_app_settings',
        title: 'System UI: Open Application Settings',
        shortcut: '',
        action: () => openAndTogglePlugin('plugin_settings', 'Settings & Workspace Preferences'),
      },
      {
        id: 'cmd_debugging',
        title: 'System UI: Open Startup Debugging & Diagnostics',
        shortcut: '',
        action: () => openAndTogglePlugin('plugin_debugging', 'Debugging & Diagnostics'),
      },
      {
        id: 'cmd_help',
        title: 'Help: Open Help & System Guide',
        shortcut: '',
        action: () => openAndTogglePlugin('plugin_help', 'Help & System Guide'),
      },
      {
        id: 'cmd_open_types',
        title: 'Reference: Open Gawkyy API Types (gaw.d.ts)',
        shortcut: '',
        action: () => handleOpenAISpecTab('types'),
      },
      {
        id: 'cmd_open_pkg',
        title: 'Reference: Open Runtime Stack (package.json)',
        shortcut: '',
        action: () => handleOpenAISpecTab('runtime'),
      },
    ];

    // Quick-open entries across Components, Tables, Views, Queries, and Reports
    allPlugins.forEach((p) => {
      list.push({
        id: `file_plugin_${p.id}`,
        title: `Go to File: ${formatPluginFilename(p.name)}`,
        shortcut: 'Component',
        action: () => openOrActivateItem({ type: 'plugin', id: p.id, name: p.name }),
      });
    });

    allTables.forEach((t) => {
      list.push({
        id: `file_table_${t.name}`,
        title: `Go to File: ${t.name} (Schema DDL)`,
        shortcut: 'Table',
        action: () => openOrActivateItem({ type: 'table', name: t.name }),
      });
    });

    allViews.forEach((v) => {
      list.push({
        id: `file_view_${v.name}`,
        title: `Go to File: ${v.name} (View SQL)`,
        shortcut: 'View',
        action: () => openOrActivateItem({ type: 'table', name: v.name }),
      });
    });

    allQueries.forEach((q) => {
      list.push({
        id: `file_query_${q.id}`,
        title: `Go to File: ${q.name.replace(/\.sql$/i, '')}`,
        shortcut: 'Query',
        action: () => openOrActivateItem({ type: 'query', id: q.id, name: q.name }),
      });
    });

    allReports.forEach((r) => {
      list.push({
        id: `file_report_${r.id}`,
        title: `Go to File: ${r.name}.json`,
        shortcut: 'Report',
        action: () => openOrActivateItem({ type: 'report', id: r.id, name: r.name }),
      });
    });

    const q = commandPaletteQuery.toLowerCase().trim();
    if (!q) return list;
    return list.filter((item) => item.title.toLowerCase().includes(q));
  }, [
    allPlugins,
    allTables,
    allViews,
    allQueries,
    allReports,
    deletedQueriesCount,
    commandPaletteQuery,
    isDark,
    onToggleTheme,
    handleUndo,
    handleRestoreDeletedQuery,
    handleSwitchToAppMode,
    handleToggleViewInIDE,
    handleAddNewReport,
    handleOpenNewComponent,
    handleOpenShortcutsComponent,
    handleOpenAISpecTab,
    handleToggleMinimap,
    handleToggleDefaultCodeView,
    defaultCodeView,
    getMenuShortcut,
    openAndTogglePlugin,
    openFileManagerWithAction,
    handleDatabaseSave,
    openOrActivateItem,
  ]);

  // Tab editor language
  const editorLanguage = useMemo(() => {
    if (activeTab?.type === 'plugin' || activeTab?.type === 'types') return 'typescript';
    if (activeTab?.type === 'report' || activeTab?.type === 'json') return 'json';
    return 'sql';
  }, [activeTab?.type]);

  // Active query result to render
  const currentResult = queryResults[activeResultIndex] || queryResults[0];

  // Active tab object metadata & context-dependent Rename / Save As / Delete eligibility
  const activeObjectTarget = useMemo(
    () => resolveTargetFromTab(activeTab),
    [activeTab, resolveTargetFromTab]
  );

  const activeRenameStatus = useMemo(
    () => getRenamePermission(activeObjectTarget),
    [activeObjectTarget, getRenamePermission]
  );

  // Determines whether the currently active tab can be deleted (protects system plugins, system tables/views, and virtual files)
  const canDeleteActiveTab = useMemo(() => {
    if (!activeTab) return false;
    if (activeTab.type === 'types' || activeTab.type === 'json') return false;
    if (activeTab.type === 'plugin' && activeTab.pluginId && isSystemPlugin({ id: activeTab.pluginId })) {
      return false;
    }
    if (activeTab.type === 'table') {
      const tableName = (activeTab.tableName || activeTab.title || '').replace(/\.sql$/i, '');
      if (engine.isSystemTable(tableName)) return false;
    }
    return true;
  }, [activeTab, engine]);

  // Resolves the live shortcut string displayed in toolbar tooltips for any catalogued IDE action
  const getToolbarShortcutLabel = useCallback(
    (action: IDEActionDefinition): string => {
      if (action.shortcutActionId) {
        return getMenuShortcut(action.shortcutActionId);
      }
      return action.staticShortcut || '';
    },
    [getMenuShortcut]
  );

  // Unified live action map shared by the main menubar, configurable multi-row toolbars, and gaw.ideActions.executeAction
  const actionRuntimeMap: Record<
    IDEActionId,
    { run: () => void; disabled?: boolean; active?: boolean; tooltipOverride?: string }
  > = {
    // --- File ---
    'file.new.component': { run: () => handleOpenNewComponent() },
    'file.new.query': { run: () => handleAddNewQuery() },
    'file.new.table': { run: () => handleAddNewTable() },
    'file.new.view': { run: () => handleAddNewView() },
    'file.new.report': { run: () => handleAddNewReport() },
    'file.newTab': { run: () => addSqlTab() },
    'file.closeTab': {
      disabled: !activeTabId,
      run: () => {
        if (activeTabId) closeTab(activeTabId);
      },
    },
    'file.closeAllTabs': {
      disabled: tabs.length === 0,
      run: () => closeAllTabs(),
    },
    'file.undoCloseTab': {
      disabled: closedTabsCount === 0,
      run: () => handleUndoCloseTab(),
    },
    'file.open': {
      run: () => openFileManagerWithAction('open'),
    },
    'file.database.save': {
      run: () => {
        void handleDatabaseSave();
      },
    },
    'file.database.saveAs': {
      run: () => openFileManagerWithAction('saveAs'),
    },
    'file.database.rename': {
      run: () => openFileManagerWithAction('rename'),
    },
    'file.database.close': {
      run: () => openFileManagerWithAction('close'),
    },
    'file.openDrive.pcloud': { run: () => handleOpenDrive('pcloud') },
    'file.openDrive.gdrive': { run: () => handleOpenDrive('gdrive') },
    'file.openDrive.dropbox': { run: () => handleOpenDrive('dropbox') },
    'file.openDrive.local': { run: () => handleOpenDrive('local') },
    'file.save': {
      disabled: !activeTab,
      run: () => handleSaveActiveTabRef.current?.(),
    },
    'file.saveAs': {
      disabled: !activeObjectTarget,
      tooltipOverride: activeObjectTarget
        ? `Save ${
            activeObjectTarget.kind === 'component'
              ? 'Component'
              : activeObjectTarget.kind === 'table'
              ? 'Table'
              : activeObjectTarget.kind === 'view'
              ? 'View'
              : activeObjectTarget.kind === 'query'
              ? 'Query'
              : 'Report'
          } As…`
        : 'Save As…',
      run: () => handleOpenSaveAsRef.current?.(),
    },
    'file.rename': {
      disabled: !activeRenameStatus.allowed,
      tooltipOverride: activeRenameStatus.allowed
        ? activeRenameStatus.label
        : activeRenameStatus.reason || 'Rename…',
      run: () => handleOpenRenameRef.current?.(),
    },
    'file.saveAll': {
      run: () => {
        saveDirtyTabsRef.current?.();
      },
    },
    'file.deleteActive': {
      disabled: !canDeleteActiveTab,
      tooltipOverride:
        activeTab?.type === 'table'
          ? `Delete Active ${activeObjectTarget?.kind === 'view' ? 'View' : 'Table'} (Load DROP Script)`
          : 'Delete Active Item',
      run: () => handleDeleteActiveItemRef.current?.(),
    },
    'file.switchToAppMode': {
      run: () => handleSwitchToAppMode(),
    },

    // --- Edit ---
    'edit.undo': { run: () => handleUndo() },
    'edit.redo': {
      run: () => {
        editorRef.current?.trigger('menu', 'redo', null);
        editorRef.current?.focus();
      },
    },
    'edit.cut': {
      run: () => {
        editorRef.current?.focus();
        document.execCommand('cut');
      },
    },
    'edit.copy': {
      run: () => {
        editorRef.current?.focus();
        document.execCommand('copy');
      },
    },
    'edit.paste': {
      run: () => {
        if (!navigator.clipboard?.readText) {
          gawContext?.toast?.warning?.(
            'Clipboard read is unavailable in this browser. Press Ctrl+V to paste directly into the editor.'
          );
          return;
        }
        navigator.clipboard
          .readText()
          .then((text) => {
            if (text && editorRef.current) {
              editorRef.current.trigger('menu', 'type', { text });
              editorRef.current.focus();
            }
          })
          .catch(() => {
            gawContext?.toast?.warning?.(
              'Clipboard access was blocked by the browser. Press Ctrl+V to paste directly into the editor.'
            );
          });
      },
    },
    'edit.select.all': {
      disabled: !isEditingCode,
      run: () => {
        if (editorRef.current) {
          const model = editorRef.current.getModel();
          if (model) {
            editorRef.current.setSelection(model.getFullModelRange());
            editorRef.current.focus();
          }
        }
      },
    },
    'edit.select.invert': {
      disabled: !isEditingCode,
      run: () => handleInvertSelection(),
    },
    'edit.select.expand': {
      disabled: !isEditingCode,
      run: () => {
        editorRef.current?.focus();
        editorRef.current?.getAction('editor.action.smartSelect.expand')?.run();
      },
    },
    'edit.select.shrink': {
      disabled: !isEditingCode,
      run: () => {
        editorRef.current?.focus();
        editorRef.current?.getAction('editor.action.smartSelect.shrink')?.run();
      },
    },
    'edit.find': {
      disabled: !isEditingCode,
      run: () => {
        editorRef.current?.getAction('actions.find')?.run();
        editorRef.current?.focus();
      },
    },
    'edit.replace': {
      disabled: !isEditingCode,
      run: () => {
        editorRef.current?.getAction('editor.action.startFindReplaceAction')?.run();
        editorRef.current?.focus();
      },
    },
    'edit.toggleComment': {
      disabled: !isEditingCode,
      run: () => {
        editorRef.current?.focus();
        handleToggleCommentsRef.current?.();
      },
    },
    'edit.formatDocument': {
      disabled: isFormatting || !isEditingCode,
      run: () => handleFormatDocument(),
    },
    'edit.preferences': {
      run: () => openAndTogglePlugin('plugin_settings', 'Settings & Workspace Preferences'),
    },

    // --- Bridge ---
    'bridge.interactionsLog': { run: () => setShowBridgeLogModal(true) },
    'bridge.openDrives': {
      run: () => openAndTogglePlugin('plugin_clockie_h2', 'Clockie H2 Drives'),
    },
    'bridge.reconnect': {
      run: () => {
        h2BridgeEngine
          .reconnect()
          .then((ok) => {
            if (ok) {
              gawContext?.toast?.success?.('Connected to Clockie H2 Bridge v1.6.');
            } else {
              gawContext?.toast?.warning?.(
                h2BridgeEngine.getState().error || 'Clockie H2 extension did not respond.'
              );
            }
          })
          .catch((err: any) => {
            gawContext?.toast?.error?.(`Bridge reconnect failed: ${err?.message || String(err)}`);
          });
      },
    },
    'bridge.disconnect': {
      run: () => {
        h2BridgeEngine.disconnect().then(() => {
          gawContext?.toast?.info?.('Disconnected from Clockie H2 Bridge.');
        });
      },
    },

    // --- View ---
    'view.refresh': {
      run: () => {
        void handleRefreshView();
      },
    },
    'view.shortcuts.system': { run: () => handleOpenShortcutsComponent('system') },
    'view.shortcuts.custom': { run: () => handleOpenShortcutsComponent('custom') },
    'view.toolbars': {
      run: () => openAndTogglePlugin('plugin_toolbars', 'Toolbar Manager'),
    },
    'view.commandPalette': { run: () => setShowCommandPalette(true) },
    'view.explorer': {
      run: () => {
        setActiveActivity('explorer');
        setIsPrimarySidebarOpen(true);
      },
    },
    'view.search': {
      run: () => {
        setActiveActivity('search');
        setIsPrimarySidebarOpen(true);
      },
    },
    'view.extensions': {
      run: () => {
        setActiveActivity('extensions');
        setIsPrimarySidebarOpen(true);
      },
    },
    'view.toggleSidebar': {
      active: isPrimarySidebarOpen,
      run: () => setIsPrimarySidebarOpen((p) => !p),
    },
    'view.toggleLivePreview': {
      active: showLivePreview,
      run: () => setShowLivePreview((p) => !p),
    },
    'view.toggleView': {
      disabled: !activeTab,
      active: isViewToggled,
      run: () => handleToggleViewInIDE(),
    },
    'view.toggleDefaultCodeView': {
      active: defaultCodeView,
      tooltipOverride: defaultCodeView
        ? 'Default Code View: On (new Explorer tabs open in Code View — click to switch to Alternate View)'
        : 'Default Code View: Off (new Explorer tabs open in Alternate View — click to switch to Code View)',
      run: () => handleToggleDefaultCodeView(),
    },
    'view.toggleMinimap': {
      active: showMinimap,
      run: () => handleToggleMinimap(),
    },
    'view.toggleTheme': {
      disabled: !onToggleTheme,
      tooltipOverride: isDark ? 'Switch to Light Theme' : 'Switch to Dark Theme',
      run: () => onToggleTheme?.(),
    },

    // --- Go ---
    'go.goToLine': {
      disabled: !isEditingCode,
      run: () => handleGoToLine(),
    },
    'go.nextTab': {
      disabled: tabs.length < 2,
      run: () => handleNextTab(),
    },
    'go.prevTab': {
      disabled: tabs.length < 2,
      run: () => handlePrevTab(),
    },
    'go.moveLineUp': {
      disabled: !isEditingCode,
      run: () => handleMoveLineUp(),
    },
    'go.moveLineDown': {
      disabled: !isEditingCode,
      run: () => handleMoveLineDown(),
    },
    'go.copyLineUp': {
      disabled: !isEditingCode,
      run: () => {
        editorRef.current?.focus();
        editorRef.current?.getAction('editor.action.copyLinesUpAction')?.run();
      },
    },
    'go.copyLineDown': {
      disabled: !isEditingCode,
      run: () => {
        editorRef.current?.focus();
        editorRef.current?.getAction('editor.action.copyLinesDownAction')?.run();
      },
    },

    // --- Run ---
    'run.runQuery': {
      disabled: !activeTab,
      run: () => runCurrentQuery(),
    },
    'run.validateTsx': {
      disabled: activeTab?.type !== 'plugin',
      run: () => {
        if (activeTab?.type === 'plugin') {
          const res = PluginEngine.compile(activeTab.content, activeTab.pluginId || 'test');
          setCompileStatus({ valid: res.success, error: res.error });
          if (res.success) {
            gawContext?.toast?.success?.('TSX Syntax Valid: No compilation errors found.');
          } else {
            gawContext?.toast?.error?.('TSX Syntax Error: ' + (res.error || 'Unknown error'));
          }
        }
      },
    },
    'run.clearResults': {
      run: () => setQueryResults([]),
    },

    // --- Tools ---
    'tools.aiSpecGenerator': {
      run: () => handleOpenAISpecTab('prompt'),
    },
    'tools.databaseManagement': {
      run: () => openAndTogglePlugin('plugin_database_management', 'Database Management'),
    },
    'tools.componentsManager': {
      run: () => openAndTogglePlugin('plugin_manager', 'Components Manager'),
    },
    'tools.spreadsheetStudio': {
      run: () => openAndTogglePlugin('plugin_spreadsheet_studio', 'Spreadsheet Studio'),
    },
    'tools.localStorage': {
      run: () => openAndTogglePlugin('plugin_local_storage', 'Local Storage & Persistence'),
    },
    'tools.debugging': {
      run: () => openAndTogglePlugin('plugin_debugging', 'Debugging & Diagnostics'),
    },

    // --- Help ---
    'help.guide': {
      run: () => openAndTogglePlugin('plugin_help', 'Help & System Guide'),
    },
    'help.about': {
      run: () => setShowAboutModal(true),
    },
  };

  // Keep latest runtime map accessible to eventBus action invocations
  actionRuntimeMapRef.current = actionRuntimeMap;

  // Standardized Gawkyy IDE menubar definitions backed by the shared action runtime map
  const menuDefinitions: Record<MenuKey, MenuItemDef[]> = {
    File: [
      {
        label: 'New',
        mnemonic: 'N',
        children: [
          {
            label: 'Component',
            mnemonic: 'C',
            shortcut: getMenuShortcut('file.new.component'),
            action: () => actionRuntimeMap['file.new.component'].run(),
          },
          {
            label: 'Query',
            mnemonic: 'Q',
            shortcut: getMenuShortcut('file.new.query'),
            action: () => actionRuntimeMap['file.new.query'].run(),
          },
          {
            label: 'Table',
            mnemonic: 'T',
            shortcut: getMenuShortcut('file.new.table'),
            action: () => actionRuntimeMap['file.new.table'].run(),
          },
          {
            label: 'View',
            mnemonic: 'V',
            shortcut: getMenuShortcut('file.new.view'),
            action: () => actionRuntimeMap['file.new.view'].run(),
          },
          {
            label: 'Report',
            mnemonic: 'R',
            shortcut: getMenuShortcut('file.new.report'),
            action: () => actionRuntimeMap['file.new.report'].run(),
          },
        ],
        divider: true,
      },
      {
        label: 'New tab',
        shortcut: getMenuShortcut('file.newTab'),
        action: () => actionRuntimeMap['file.newTab'].run(),
      },
      {
        label: 'Close tab',
        shortcut: getMenuShortcut('file.closeTab'),
        disabled: actionRuntimeMap['file.closeTab'].disabled,
        action: () => actionRuntimeMap['file.closeTab'].run(),
      },
      {
        label: 'Close all tabs',
        shortcut: getMenuShortcut('file.closeAllTabs'),
        disabled: actionRuntimeMap['file.closeAllTabs'].disabled,
        action: () => actionRuntimeMap['file.closeAllTabs'].run(),
      },
      {
        label: 'Undo close tab',
        shortcut: getMenuShortcut('file.undoCloseTab'),
        disabled: actionRuntimeMap['file.undoCloseTab'].disabled,
        action: () => actionRuntimeMap['file.undoCloseTab'].run(),
        divider: true,
      },
      {
        label: 'Database',
        mnemonic: 'B',
        children: [
          {
            label: 'Open',
            mnemonic: 'O',
            shortcut: getMenuShortcut('file.open'),
            action: () => actionRuntimeMap['file.open'].run(),
          },
          {
            label: 'Open Recent…',
            mnemonic: 'E',
            children: [
              ...(recentFiles.length > 0
                ? recentFiles.slice(0, 10).map((file, rIdx, arr) => {
                    const sourceLabel =
                      file.source === 'demo'
                        ? 'Demo'
                        : file.source === 'h2'
                        ? formatProviderLabel(file.provider || 'dropbox')
                        : 'Local';
                    const tooltip =
                      file.source === 'h2'
                        ? `${sourceLabel}: ${file.path || file.name}`
                        : file.source === 'demo'
                        ? `Northwind Modern Commerce Demo (${file.path || 'northwind_commerce.db'})`
                        : `${file.name} — Opens local file picker`;
                    return {
                      label: file.name,
                      shortcut: sourceLabel,
                      title: tooltip,
                      action: () => {
                        void handleOpenRecentDatabase(file);
                      },
                      divider: rIdx === arr.length - 1,
                    };
                  })
                : [
                    {
                      label: '(No recent databases)',
                      disabled: true,
                      divider: true,
                    },
                  ]),
              {
                label: 'Clear Recent List',
                mnemonic: 'L',
                disabled: recentFiles.length === 0,
                action: () => {
                  void handleClearRecentDatabases();
                },
              },
            ],
            divider: true,
          },
          {
            label: 'Save',
            mnemonic: 'S',
            shortcut: getMenuShortcut('file.database.save'),
            action: () => actionRuntimeMap['file.database.save'].run(),
          },
          {
            label: 'Save As…',
            mnemonic: 'A',
            shortcut: getMenuShortcut('file.database.saveAs'),
            action: () => actionRuntimeMap['file.database.saveAs'].run(),
          },
          {
            label: 'Rename…',
            mnemonic: 'R',
            shortcut: getMenuShortcut('file.database.rename'),
            action: () => actionRuntimeMap['file.database.rename'].run(),
            divider: true,
          },
          {
            label: 'Close',
            mnemonic: 'C',
            shortcut: getMenuShortcut('file.database.close'),
            action: () => actionRuntimeMap['file.database.close'].run(),
          },
        ],
      },
      {
        label: 'Open Drive',
        mnemonic: 'D',
        children: [
          {
            label: 'pCloud',
            mnemonic: 'P',
            shortcut: getMenuShortcut('file.openDrive.pcloud'),
            action: () => actionRuntimeMap['file.openDrive.pcloud'].run(),
          },
          {
            label: 'Google Drive',
            mnemonic: 'G',
            shortcut: getMenuShortcut('file.openDrive.gdrive'),
            action: () => actionRuntimeMap['file.openDrive.gdrive'].run(),
          },
          {
            label: 'Dropbox',
            mnemonic: 'D',
            shortcut: getMenuShortcut('file.openDrive.dropbox'),
            action: () => actionRuntimeMap['file.openDrive.dropbox'].run(),
          },
          {
            label: 'Local',
            mnemonic: 'L',
            shortcut: getMenuShortcut('file.openDrive.local'),
            action: () => actionRuntimeMap['file.openDrive.local'].run(),
          },
        ],
        divider: true,
      },
      {
        label: 'Save',
        mnemonic: 'S',
        shortcut: getMenuShortcut('file.save'),
        disabled: actionRuntimeMap['file.save'].disabled,
        action: () => actionRuntimeMap['file.save'].run(),
      },
      {
        label: 'Save As…',
        shortcut: getMenuShortcut('file.saveAs'),
        disabled: actionRuntimeMap['file.saveAs'].disabled,
        action: () => actionRuntimeMap['file.saveAs'].run(),
      },
      {
        label: activeRenameStatus.label,
        mnemonic: 'R',
        shortcut: getMenuShortcut('file.rename'),
        disabled: actionRuntimeMap['file.rename'].disabled,
        action: () => actionRuntimeMap['file.rename'].run(),
      },
      {
        label: 'Save All',
        mnemonic: 'A',
        shortcut: getMenuShortcut('file.saveAll'),
        action: () => actionRuntimeMap['file.saveAll'].run(),
      },
      {
        label: 'Delete Active Item',
        disabled: actionRuntimeMap['file.deleteActive'].disabled,
        action: () => actionRuntimeMap['file.deleteActive'].run(),
        divider: true,
      },
      {
        label: 'Switch to App Mode',
        shortcut: getMenuShortcut('ide.toggleMode'),
        action: () => actionRuntimeMap['file.switchToAppMode'].run(),
      },
    ],
    Edit: [
      {
        label: 'Undo',
        shortcut: getMenuShortcut('edit.undo'),
        action: () => actionRuntimeMap['edit.undo'].run(),
      },
      {
        label: 'Redo',
        shortcut: getMenuShortcut('edit.redo'),
        action: () => actionRuntimeMap['edit.redo'].run(),
      },
      {
        label:
          deletedQueriesCount > 0
            ? `Restore Deleted Query (${deletedQueriesCount})`
            : 'Restore Deleted Query',
        disabled: deletedQueriesCount === 0,
        action: () => handleRestoreDeletedQuery(),
        divider: true,
      },
      {
        label: 'Cut',
        shortcut: getMenuShortcut('edit.cut'),
        action: () => actionRuntimeMap['edit.cut'].run(),
      },
      {
        label: 'Copy',
        shortcut: getMenuShortcut('edit.copy'),
        action: () => actionRuntimeMap['edit.copy'].run(),
      },
      {
        label: 'Paste',
        shortcut: getMenuShortcut('edit.paste'),
        action: () => actionRuntimeMap['edit.paste'].run(),
        divider: true,
      },
      {
        label: 'Select',
        mnemonic: 'S',
        children: [
          {
            label: 'Select All',
            mnemonic: 'A',
            shortcut: getMenuShortcut('edit.selectAll'),
            disabled: actionRuntimeMap['edit.select.all'].disabled,
            action: () => actionRuntimeMap['edit.select.all'].run(),
          },
          {
            label: 'Invert Selection',
            mnemonic: 'I',
            shortcut: getMenuShortcut('edit.invertSelection'),
            disabled: actionRuntimeMap['edit.select.invert'].disabled,
            action: () => actionRuntimeMap['edit.select.invert'].run(),
          },
          {
            label: 'Expand Selection',
            mnemonic: 'E',
            shortcut: 'Shift+Alt+Right',
            disabled: actionRuntimeMap['edit.select.expand'].disabled,
            action: () => actionRuntimeMap['edit.select.expand'].run(),
          },
          {
            label: 'Shrink Selection',
            mnemonic: 'S',
            shortcut: 'Shift+Alt+Left',
            disabled: actionRuntimeMap['edit.select.shrink'].disabled,
            action: () => actionRuntimeMap['edit.select.shrink'].run(),
          },
        ],
        divider: true,
      },
      {
        label: 'Find in File',
        shortcut: 'Ctrl+F',
        disabled: actionRuntimeMap['edit.find'].disabled,
        action: () => actionRuntimeMap['edit.find'].run(),
      },
      {
        label: 'Replace in File',
        shortcut: 'Ctrl+H',
        disabled: actionRuntimeMap['edit.replace'].disabled,
        action: () => actionRuntimeMap['edit.replace'].run(),
        divider: true,
      },
      {
        label: 'Toggle Line Comment',
        shortcut: getMenuShortcut('ide.toggleComment'),
        disabled: actionRuntimeMap['edit.toggleComment'].disabled,
        action: () => actionRuntimeMap['edit.toggleComment'].run(),
      },
      {
        label: 'Format Document (Prettier)',
        shortcut: getMenuShortcut('ide.formatDocument'),
        disabled: actionRuntimeMap['edit.formatDocument'].disabled,
        action: () => actionRuntimeMap['edit.formatDocument'].run(),
        divider: true,
      },
      {
        label: 'Preferences',
        mnemonic: 'P',
        shortcut: getMenuShortcut('edit.preferences'),
        action: () => actionRuntimeMap['edit.preferences'].run(),
      },
    ],
    Bridge: [
      {
        label: 'Show Interactions Log',
        mnemonic: 'I',
        shortcut: getMenuShortcut('bridge.interactionsLog'),
        action: () => actionRuntimeMap['bridge.interactionsLog'].run(),
        divider: true,
      },
      {
        label: 'Open Clockie H2 Drives',
        mnemonic: 'O',
        action: () => actionRuntimeMap['bridge.openDrives'].run(),
      },
      {
        label: 'Reconnect Bridge',
        mnemonic: 'R',
        action: () => actionRuntimeMap['bridge.reconnect'].run(),
      },
      {
        label: 'Disconnect Bridge',
        mnemonic: 'D',
        action: () => actionRuntimeMap['bridge.disconnect'].run(),
      },
    ],
    View: [
      {
        label: 'Refresh',
        mnemonic: 'R',
        shortcut: getMenuShortcut('view.refresh'),
        action: () => actionRuntimeMap['view.refresh'].run(),
      },
      {
        label: 'Shortcuts',
        children: [
          {
            label: 'System shortcuts',
            mnemonic: 'S',
            shortcut: getMenuShortcut('view.shortcuts.system'),
            action: () => actionRuntimeMap['view.shortcuts.system'].run(),
          },
          {
            label: 'Custom shortcuts',
            mnemonic: 'C',
            shortcut: getMenuShortcut('view.shortcuts.custom'),
            action: () => actionRuntimeMap['view.shortcuts.custom'].run(),
          },
        ],
      },
      {
        label: 'Toolbars…',
        mnemonic: 'T',
        action: () => actionRuntimeMap['view.toolbars'].run(),
        divider: true,
      },
      {
        label: 'Command Palette...',
        shortcut: getMenuShortcut('ide.commandPalette'),
        action: () => actionRuntimeMap['view.commandPalette'].run(),
        divider: true,
      },
      {
        label: 'Explorer',
        mnemonic: 'E',
        action: () => actionRuntimeMap['view.explorer'].run(),
      },
      {
        label: 'Search in Files',
        action: () => actionRuntimeMap['view.search'].run(),
      },
      {
        label: 'Extensions / Components',
        action: () => actionRuntimeMap['view.extensions'].run(),
        divider: true,
      },
      {
        label: 'Toggle Primary Side Bar',
        shortcut: getMenuShortcut('ide.toggleSidebar'),
        action: () => actionRuntimeMap['view.toggleSidebar'].run(),
      },
      {
        label: 'Toggle Live TSX Preview',
        mnemonic: 'P',
        shortcut: getMenuShortcut('view.toggleLivePreview'),
        action: () => actionRuntimeMap['view.toggleLivePreview'].run(),
      },
      {
        label: 'Toggle View (Code <-> Preview/Data/Report)',
        shortcut: getMenuShortcut('ide.toggleView'),
        disabled: actionRuntimeMap['view.toggleView'].disabled,
        action: () => actionRuntimeMap['view.toggleView'].run(),
      },
      {
        label: `Toggle Default Code View (${defaultCodeView ? 'On' : 'Off'})`,
        mnemonic: 'D',
        action: () => actionRuntimeMap['view.toggleDefaultCodeView'].run(),
      },
      {
        label: 'Toggle Minimap',
        mnemonic: 'M',
        shortcut: getMenuShortcut('view.toggleMinimap'),
        action: () => actionRuntimeMap['view.toggleMinimap'].run(),
        divider: true,
      },
      {
        label: `Color Theme: ${isDark ? 'Switch to Light' : 'Switch to Dark'}`,
        disabled: actionRuntimeMap['view.toggleTheme'].disabled,
        action: () => actionRuntimeMap['view.toggleTheme'].run(),
      },
    ],
    Go: [
      {
        label: 'Go to Line / Column...',
        mnemonic: 'G',
        shortcut: 'Ctrl+G',
        disabled: actionRuntimeMap['go.goToLine'].disabled,
        action: () => actionRuntimeMap['go.goToLine'].run(),
        divider: true,
      },
      {
        label: 'Next Tab',
        mnemonic: 'N',
        shortcut: getMenuShortcut('go.nextTab'),
        disabled: actionRuntimeMap['go.nextTab'].disabled,
        action: () => actionRuntimeMap['go.nextTab'].run(),
      },
      {
        label: 'Previous Tab',
        mnemonic: 'P',
        shortcut: getMenuShortcut('go.prevTab'),
        disabled: actionRuntimeMap['go.prevTab'].disabled,
        action: () => actionRuntimeMap['go.prevTab'].run(),
        divider: true,
      },
      {
        label: 'Move Line Up',
        mnemonic: 'U',
        shortcut: getMenuShortcut('go.moveLineUp'),
        disabled: actionRuntimeMap['go.moveLineUp'].disabled,
        action: () => actionRuntimeMap['go.moveLineUp'].run(),
      },
      {
        label: 'Move Line Down',
        mnemonic: 'D',
        shortcut: getMenuShortcut('go.moveLineDown'),
        disabled: actionRuntimeMap['go.moveLineDown'].disabled,
        action: () => actionRuntimeMap['go.moveLineDown'].run(),
        divider: true,
      },
      {
        label: 'Copy Line Up',
        shortcut: 'Shift+Alt+Up',
        disabled: actionRuntimeMap['go.copyLineUp'].disabled,
        action: () => actionRuntimeMap['go.copyLineUp'].run(),
      },
      {
        label: 'Copy Line Down',
        shortcut: 'Shift+Alt+Down',
        disabled: actionRuntimeMap['go.copyLineDown'].disabled,
        action: () => actionRuntimeMap['go.copyLineDown'].run(),
      },
    ],
    Run: [
      {
        label: 'Run Current Query / Document',
        mnemonic: 'R',
        shortcut: getMenuShortcut('ide.runQuery'),
        disabled: actionRuntimeMap['run.runQuery'].disabled,
        action: () => actionRuntimeMap['run.runQuery'].run(),
      },
      {
        label: 'Validate TSX Component Syntax',
        mnemonic: 'V',
        disabled: actionRuntimeMap['run.validateTsx'].disabled,
        action: () => actionRuntimeMap['run.validateTsx'].run(),
        divider: true,
      },
      {
        label: 'Clear Results',
        mnemonic: 'C',
        action: () => actionRuntimeMap['run.clearResults'].run(),
      },
    ],
    Tools: [
      {
        label: 'AI Spec and API Reference',
        mnemonic: 'A',
        action: () => actionRuntimeMap['tools.aiSpecGenerator'].run(),
        divider: true,
      },
      {
        label: 'Database Management',
        mnemonic: 'D',
        action: () => actionRuntimeMap['tools.databaseManagement'].run(),
      },
      {
        label: 'Components Manager',
        mnemonic: 'C',
        action: () => actionRuntimeMap['tools.componentsManager'].run(),
      },
      {
        label: 'Spreadsheet Studio',
        mnemonic: 'S',
        action: () => actionRuntimeMap['tools.spreadsheetStudio'].run(),
      },
      {
        label: 'Local Storage & Persistence',
        mnemonic: 'L',
        action: () => actionRuntimeMap['tools.localStorage'].run(),
      },
      {
        label: 'Startup Debugging & Benchmarks',
        mnemonic: 'B',
        action: () => actionRuntimeMap['tools.debugging'].run(),
      },
    ],
    Help: [
      {
        label: 'Help & System Guide',
        mnemonic: 'H',
        action: () => actionRuntimeMap['help.guide'].run(),
        divider: true,
      },
      {
        label: 'About',
        mnemonic: 'A',
        shortcut: getMenuShortcut('help.about'),
        action: () => actionRuntimeMap['help.about'].run(),
      },
    ],
  };

  // Sync latest menu definitions into ref for keyboard menu navigation
  menuDefinitionsRef.current = menuDefinitions;

  const renderMenuDropdown = (mKey: MenuKey) => {
    const items = menuDefinitions[mKey] || [];
    return (
      <div
        role="menu"
        className={`absolute left-0 top-full mt-1 min-w-[248px] rounded-lg shadow-2xl py-1.5 z-50 select-text border backdrop-blur-md ${
          isDark
            ? 'bg-[#252526] border-[#454545] text-slate-200'
            : 'bg-white border-[#d4d4d4] text-slate-800'
        }`}
      >
        {items.map((item, idx) => {
          const subKey = `${mKey}:${idx}`;
          const hasChildren = Boolean(item.children && item.children.length > 0);
          const isSubOpen = openSubmenuKey === subKey;
          const isItemFocused = !item.disabled && (focusedMenuIndex === idx || isSubOpen);

          return (
            <React.Fragment key={subKey}>
              <div
                className="relative"
                onMouseEnter={() => {
                  if (!item.disabled) {
                    setFocusedMenuIndex(idx);
                  }
                  setOpenSubmenuKey(hasChildren && !item.disabled ? subKey : null);
                  setOpenNestedSubmenuKey(null);
                  setFocusedSubmenuIndex(-1);
                  setFocusedNestedSubmenuIndex(-1);
                }}
              >
                <button
                  type="button"
                  role="menuitem"
                  disabled={item.disabled}
                  title={item.title}
                  onClick={() => {
                    if (item.disabled) return;
                    if (hasChildren) {
                      setFocusedMenuIndex(idx);
                      setOpenSubmenuKey((prev) => (prev === subKey ? null : subKey));
                      setOpenNestedSubmenuKey(null);
                      setFocusedSubmenuIndex(
                        item.children ? findFirstEnabledIndex(item.children) : -1
                      );
                      setFocusedNestedSubmenuIndex(-1);
                      return;
                    }
                    closeAllMenus();
                    item.action?.();
                  }}
                  className={`w-full flex items-center justify-between px-3 py-1.5 text-left text-xs transition ${
                    item.disabled
                      ? 'opacity-40 cursor-not-allowed'
                      : isDark
                      ? isItemFocused
                        ? 'bg-[#094771] text-white cursor-pointer'
                        : 'hover:bg-[#094771] hover:text-white cursor-pointer'
                      : isItemFocused
                      ? 'bg-[#e8f0fe] text-blue-900 cursor-pointer'
                      : 'hover:bg-[#e8f0fe] hover:text-blue-900 cursor-pointer'
                  }`}
                >
                  <span className="truncate">
                    {renderMnemonicLabel(item.label, item.mnemonic)}
                  </span>
                  {hasChildren ? (
                    <ChevronRight className="w-3.5 h-3.5 ml-4 opacity-75 flex-shrink-0" />
                  ) : (
                    item.shortcut && (
                      <span
                        className={`text-[10px] font-mono ml-5 whitespace-nowrap flex-shrink-0 ${
                          isItemFocused
                            ? isDark
                              ? 'text-blue-100'
                              : 'text-blue-700'
                            : isDark
                            ? 'text-slate-400'
                            : 'text-slate-500'
                        }`}
                      >
                        {item.shortcut}
                      </span>
                    )
                  )}
                </button>

                {/* 1st-Level Flyout Submenu (e.g. File -> New, File -> Database, View -> Shortcuts) */}
                {hasChildren && isSubOpen && item.children && (
                  <div
                    role="menu"
                    className={`absolute left-full top-0 ml-0.5 min-w-[235px] rounded-lg shadow-2xl py-1.5 z-50 select-text border backdrop-blur-md ${
                      isDark
                        ? 'bg-[#252526] border-[#454545] text-slate-200'
                        : 'bg-white border-[#d4d4d4] text-slate-800'
                    }`}
                  >
                    {item.children.map((child, cIdx) => {
                      const nestedKey = `${subKey}:${cIdx}`;
                      const childHasChildren = Boolean(child.children && child.children.length > 0);
                      const isNestedOpen = openNestedSubmenuKey === nestedKey;
                      const isChildFocused =
                        !child.disabled && (focusedSubmenuIndex === cIdx || isNestedOpen);

                      return (
                        <React.Fragment key={nestedKey}>
                          <div
                            className="relative"
                            onMouseEnter={() => {
                              if (!child.disabled) setFocusedSubmenuIndex(cIdx);
                              setOpenNestedSubmenuKey(
                                childHasChildren && !child.disabled ? nestedKey : null
                              );
                              setFocusedNestedSubmenuIndex(-1);
                            }}
                          >
                            <button
                              type="button"
                              role="menuitem"
                              disabled={child.disabled}
                              title={child.title}
                              onClick={() => {
                                if (child.disabled) return;
                                if (childHasChildren) {
                                  setFocusedSubmenuIndex(cIdx);
                                  setOpenNestedSubmenuKey((prev) =>
                                    prev === nestedKey ? null : nestedKey
                                  );
                                  setFocusedNestedSubmenuIndex(
                                    child.children ? findFirstEnabledIndex(child.children) : -1
                                  );
                                  return;
                                }
                                closeAllMenus();
                                child.action?.();
                              }}
                              className={`w-full flex items-center justify-between px-3 py-1.5 text-left text-xs transition ${
                                child.disabled
                                  ? 'opacity-40 cursor-not-allowed'
                                  : isDark
                                  ? isChildFocused
                                    ? 'bg-[#094771] text-white cursor-pointer'
                                    : 'hover:bg-[#094771] hover:text-white cursor-pointer'
                                  : isChildFocused
                                  ? 'bg-[#e8f0fe] text-blue-900 cursor-pointer'
                                  : 'hover:bg-[#e8f0fe] hover:text-blue-900 cursor-pointer'
                              }`}
                            >
                              <span className="truncate">
                                {renderMnemonicLabel(child.label, child.mnemonic)}
                              </span>
                              {childHasChildren ? (
                                <ChevronRight className="w-3.5 h-3.5 ml-4 opacity-75 flex-shrink-0" />
                              ) : (
                                child.shortcut && (
                                  <span
                                    className={`text-[10px] font-mono ml-5 whitespace-nowrap flex-shrink-0 ${
                                      isChildFocused
                                        ? isDark
                                          ? 'text-blue-100'
                                          : 'text-blue-700'
                                        : isDark
                                        ? 'text-slate-400'
                                        : 'text-slate-500'
                                    }`}
                                  >
                                    {child.shortcut}
                                  </span>
                                )
                              )}
                            </button>

                            {/* 2nd-Level Nested Flyout Submenu (e.g. File -> Database -> Open Recent...) */}
                            {childHasChildren && isNestedOpen && child.children && (
                              <div
                                role="menu"
                                className={`absolute left-full top-0 ml-0.5 min-w-[260px] max-w-[360px] rounded-lg shadow-2xl py-1.5 z-50 select-text border backdrop-blur-md ${
                                  isDark
                                    ? 'bg-[#252526] border-[#454545] text-slate-200'
                                    : 'bg-white border-[#d4d4d4] text-slate-800'
                                }`}
                              >
                                {child.children.map((grandChild, gIdx) => {
                                  const isGrandFocused =
                                    !grandChild.disabled && focusedNestedSubmenuIndex === gIdx;
                                  return (
                                    <React.Fragment key={`${nestedKey}:${gIdx}`}>
                                      <button
                                        type="button"
                                        role="menuitem"
                                        disabled={grandChild.disabled}
                                        title={grandChild.title}
                                        onMouseEnter={() => {
                                          if (!grandChild.disabled) {
                                            setFocusedNestedSubmenuIndex(gIdx);
                                          }
                                        }}
                                        onClick={() => {
                                          if (grandChild.disabled) return;
                                          closeAllMenus();
                                          grandChild.action?.();
                                        }}
                                        className={`w-full flex items-center justify-between px-3 py-1.5 text-left text-xs transition ${
                                          grandChild.disabled
                                            ? 'opacity-40 cursor-not-allowed'
                                            : isDark
                                            ? isGrandFocused
                                              ? 'bg-[#094771] text-white cursor-pointer'
                                              : 'hover:bg-[#094771] hover:text-white cursor-pointer'
                                            : isGrandFocused
                                            ? 'bg-[#e8f0fe] text-blue-900 cursor-pointer'
                                            : 'hover:bg-[#e8f0fe] hover:text-blue-900 cursor-pointer'
                                        }`}
                                      >
                                        <span className="truncate">
                                          {renderMnemonicLabel(
                                            grandChild.label,
                                            grandChild.mnemonic
                                          )}
                                        </span>
                                        {grandChild.shortcut && (
                                          <span
                                            className={`text-[10px] font-mono ml-4 whitespace-nowrap flex-shrink-0 ${
                                              isGrandFocused
                                                ? isDark
                                                  ? 'text-blue-100'
                                                  : 'text-blue-700'
                                                : isDark
                                                ? 'text-slate-400'
                                                : 'text-slate-500'
                                            }`}
                                          >
                                            {grandChild.shortcut}
                                          </span>
                                        )}
                                      </button>
                                      {grandChild.divider && (
                                        <div
                                          className={`my-1 border-t ${
                                            isDark ? 'border-[#3c3c3c]' : 'border-[#e5e5e5]'
                                          }`}
                                        />
                                      )}
                                    </React.Fragment>
                                  );
                                })}
                              </div>
                            )}
                          </div>
                          {child.divider && (
                            <div
                              className={`my-1 border-t ${
                                isDark ? 'border-[#3c3c3c]' : 'border-[#e5e5e5]'
                              }`}
                            />
                          )}
                        </React.Fragment>
                      );
                    })}
                  </div>
                )}
              </div>
              {item.divider && (
                <div
                  className={`my-1 border-t ${
                    isDark ? 'border-[#3c3c3c]' : 'border-[#e5e5e5]'
                  }`}
                />
              )}
            </React.Fragment>
          );
        })}
      </div>
    );
  };

  return (
    <div className={`flex flex-col h-full ${isDark ? 'bg-[#1e1e1e] text-slate-200' : 'bg-white text-slate-800'} overflow-hidden select-text font-sans`}>
      {/* 1. VS CODE TITLE BAR & MENUBAR */}
      <div
        ref={menubarRef}
          className={`flex items-center justify-between px-3 py-1 text-xs border-b select-text ${
            isDark ? 'bg-[#323233] text-slate-200 border-[#252526]' : 'bg-[#f3f3f3] text-slate-800 border-[#e5e5e5]'
          }`}
        >
          {/* Left Menus */}
          <div className="flex items-center gap-1.5">
            <div className="flex items-center gap-0.5 font-medium text-[11px]" role="menubar">
              {MENU_ORDER.map((mKey) => (
                <div key={mKey} className="relative">
                  <button
                    type="button"
                    role="menuitem"
                    aria-haspopup="menu"
                    aria-expanded={activeMenu === mKey}
                    title={`${mKey} (${MENU_SHORTCUTS[mKey]})`}
                    onClick={() => {
                      if (activeMenu === mKey) {
                        closeAllMenus();
                      } else {
                        openTopMenu(mKey);
                      }
                    }}
                    onMouseEnter={() => {
                      if (activeMenu && activeMenu !== mKey) {
                        openTopMenu(mKey);
                      }
                    }}
                    className={`px-2 py-0.5 rounded transition cursor-pointer ${
                      activeMenu === mKey
                        ? isDark
                          ? 'bg-[#3c3c3c] text-white'
                          : 'bg-slate-300 text-slate-900 font-semibold'
                        : isDark
                        ? 'hover:bg-[#3c3c3c] text-slate-200'
                        : 'hover:bg-slate-200 text-slate-800'
                    }`}
                  >
                    {renderMnemonicLabel(mKey, MENU_MNEMONICS[mKey])}
                  </button>
                  {activeMenu === mKey && renderMenuDropdown(mKey)}
                </div>
              ))}
            </div>
          </div>

          {/* Center Command Palette Quick Search Box */}
          <div
            onClick={() => setShowCommandPalette(true)}
            className={`flex items-center justify-between w-80 max-w-sm px-3 py-1 rounded text-[11px] cursor-pointer shadow-inner border transition ${
              isDark
                ? 'bg-[#1e1e1e] hover:bg-[#2a2d2e] border-[#3c3c3c] text-slate-400'
                : 'bg-white hover:bg-slate-50 border-slate-300 text-slate-600'
            }`}
            title="Open Command Palette (Ctrl+Shift+P)"
          >
            <div className="flex items-center gap-2 truncate">
              <Search className="w-3.5 h-3.5 text-slate-400" />
              <span className="truncate">gaw-workspace &gt; {activeTab?.title || 'search...'}</span>
            </div>
            <kbd
              className={`px-1.5 py-0.2 rounded text-[10px] font-mono border ${
                isDark
                  ? 'bg-[#2d2d2d] border-[#3e3e3e] text-slate-300'
                  : 'bg-slate-100 border-slate-300 text-slate-600'
              }`}
            >
              Ctrl+Shift+P
            </kbd>
          </div>

          {/* Right Mode Switcher (Quick action icons now live on the configurable toolbar below) */}
          <div className="flex items-center gap-1.5">
            {onToggleMode && (
              <div
                className={`flex items-center rounded border p-0.5 text-xs font-semibold ${
                  isDark ? 'bg-[#1e1e1e] border-[#3c3c3c]' : 'bg-slate-200 border-slate-300'
                }`}
                title="Switch between IDE Mode and App Mode (Ctrl+Shift+F)"
              >
                <button
                  type="button"
                  onClick={() => onToggleMode('ide')}
                  className={`px-2 py-0.5 rounded transition text-[11px] font-bold cursor-pointer ${
                    mode === 'ide'
                      ? isDark
                        ? 'bg-blue-600 text-white shadow-xs'
                        : 'bg-blue-600 text-white shadow-xs'
                      : isDark
                      ? 'text-slate-400 hover:text-white'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                  title="IDE Mode (Ctrl+Shift+F)"
                >
                  IDE Mode
                </button>
                <button
                  type="button"
                  onClick={() => handleSwitchToAppMode()}
                  className={`flex items-center gap-1 px-2 py-0.5 rounded transition text-[11px] font-bold cursor-pointer ${
                    mode === 'app'
                      ? 'bg-emerald-600 text-white shadow-xs'
                      : isDark
                      ? 'text-emerald-300 hover:text-white hover:bg-emerald-700/60'
                      : 'text-emerald-700 hover:text-slate-900 hover:bg-emerald-100'
                  }`}
                  title="Auto-save dirty tabs and switch to App Mode (Ctrl+Shift+F)"
                >
                  <span>App Mode</span>
                  <kbd className="opacity-80 text-[9px] px-1 bg-black/25 rounded border border-white/15 font-mono">
                    Ctrl+Shift+F
                  </kbd>
                </button>
              </div>
            )}
          </div>
        </div>

      {/* 1b. CONFIGURABLE MULTI-ROW IDE TOOLBAR STRIP */}
      <IDEToolbar
        config={toolbarsConfig}
        isDark={isDark}
        runtimeMap={actionRuntimeMap}
        getShortcutLabel={getToolbarShortcutLabel}
        onOpenToolbarSettings={() => actionRuntimeMap['view.toolbars'].run()}
      />

      {/* 2. HORIZONTAL BODY (Activity Bar + Primary Side Bar + Monaco Canvas) */}
      <div className="flex-1 flex overflow-hidden min-h-0">
        {/* MONACO IDE ACTIVITY BAR (Vertical Strip, 48px) */}
        <div
          className={`w-12 border-r flex flex-col items-center justify-between py-2 select-text z-10 ${
            isDark ? 'bg-[#333333] border-[#252526]' : 'bg-[#f8f8f8] border-[#e5e5e5]'
          }`}
        >
          <div className="flex flex-col items-center gap-3 w-full">
            {[
              { id: 'explorer', icon: Files, title: 'Explorer (Ctrl+Shift+E)' },
              { id: 'search', icon: Search, title: 'Search in Files' },
              { id: 'extensions', icon: Puzzle, title: 'Extensions: Prettier, Themes, SQLite (Ctrl+Shift+X)' },
            ].map(({ id, icon: Icon, title }) => (
              <button
                key={id}
                onClick={() => {
                  setActiveActivity(id as ActivityBarTab);
                  setIsPrimarySidebarOpen(true);
                }}
                className={`p-2.5 rounded transition ${
                  activeActivity === id && isPrimarySidebarOpen
                    ? isDark
                      ? 'border-l-2 border-white text-white bg-[#252526]'
                      : 'border-l-2 border-blue-600 text-blue-600 bg-white shadow-xs'
                    : isDark
                    ? 'text-slate-400 hover:text-white'
                    : 'text-slate-500 hover:text-slate-900'
                }`}
                title={title}
              >
                <Icon className="w-5 h-5" />
              </button>
            ))}
          </div>

          <div className="flex flex-col items-center gap-2">
            <button
              type="button"
              onClick={() => openAndTogglePlugin('plugin_settings', 'Settings & Workspace Preferences')}
              className={`p-2 rounded transition cursor-pointer ${
                activeTab?.pluginId === 'plugin_settings'
                  ? isDark
                    ? 'text-white bg-[#252526]'
                    : 'text-blue-600 bg-white shadow-xs'
                  : isDark
                  ? 'text-slate-400 hover:text-white'
                  : 'text-slate-500 hover:text-slate-900'
              }`}
              title={`Application & Editor Settings (${getMenuShortcut('edit.preferences')})`}
            >
              <Settings className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* PRIMARY SIDE BAR (Explorer, Search, Extensions) */}
        {isPrimarySidebarOpen && (
          <div
            ref={sidebarContainerRef}
            style={{ width: `${sidebarWidth}px` }}
            className={`relative border-r flex flex-col text-xs select-text overflow-hidden flex-shrink-0 ${
              isDark ? 'bg-[#252526] border-[#1e1e1e] text-slate-300' : 'bg-white border-slate-200 text-slate-900'
            }`}
          >
            {/* Header of Primary Sidebar */}
            <div
              className={`flex items-center justify-between px-4 py-2.5 tracking-wide text-[11px] font-bold border-b ${
                isDark ? 'text-slate-300 border-[#333333]' : 'text-slate-950 border-slate-200 bg-slate-100/90'
              }`}
            >
              <span>
                {activeActivity === 'explorer' && 'Explorer: Workspace'}
                {activeActivity === 'search' && 'Search in Files'}
                {activeActivity === 'extensions' && 'Extensions'}
              </span>
              <button
                onClick={() => setIsPrimarySidebarOpen(false)}
                className={`p-0.5 rounded transition ${
                  isDark ? 'text-slate-400 hover:text-white' : 'text-slate-600 hover:text-black hover:bg-slate-200/80'
                }`}
                title="Close Side Bar"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>

            {/* Content for Activity */}
            <div
              ref={sidebarContentRef}
              onScroll={(e) => {
                handleSidebarScroll(e);
                if (explorerContextMenu) setExplorerContextMenu(null);
              }}
              className="flex-1 overflow-y-auto p-2 space-y-3"
            >
              {/* TAB A: EXPLORER */}
              {activeActivity === 'explorer' && (
                <div className="space-y-2 text-xs">
                  {/* Folder: COMPONENTS */}
                  <div>
                    <div
                      onClick={() => toggleFolder('plugins')}
                      onContextMenu={(e) => handleOpenExplorerFolderContextMenu(e, 'component', 'Components')}
                      className={`flex items-center justify-between px-2 py-1 font-bold cursor-pointer rounded transition group ${
                        isDark ? 'text-slate-300 hover:text-white hover:bg-[#2a2d2e]' : 'text-slate-950 font-extrabold hover:text-black hover:bg-slate-100'
                      }`}
                    >
                      <div className="flex items-center gap-1.5 min-w-0">
                        {expandedFolders.plugins ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />}
                        <Folder className="w-3.5 h-3.5" />
                        <span>components ({allPlugins.length})</span>
                      </div>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleOpenNewComponent();
                          }}
                          className={`p-0.5 rounded transition cursor-pointer ${
                            isDark ? 'hover:bg-slate-700 text-slate-400 hover:text-white' : 'hover:bg-slate-200 text-slate-600 hover:text-black'
                          }`}
                          title="New / Import Component (Alt+N C)"
                        >
                          <Plus className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    {expandedFolders.plugins && (
                      <div className="pl-4 space-y-1.5 mt-0.5">
                        {/* Subfolder: System Components (styled with Monaco TS keyword blue: #569CD6 dark / #0000FF light) */}
                        <div>
                          <div
                            onClick={() => toggleFolder('pluginsSystem')}
                            className={`flex items-center justify-between px-2 py-0.5 text-[11px] font-semibold cursor-pointer rounded transition ${
                              isDark ? 'text-[#569cd6] hover:text-[#7ab6e8]' : 'text-[#0000ff] hover:text-[#0000cc]'
                            }`}
                          >
                            <div className="flex items-center gap-1.5 min-w-0">
                              {expandedFolders.pluginsSystem ? <ChevronDown className="w-3 h-3" /> : <ChevronRight className="w-3 h-3" />}
                              <Folder className={`w-3 h-3 ${isDark ? 'text-[#569cd6]' : 'text-[#0000ff]'}`} />
                              <span>System ({systemPlugins.length})</span>
                            </div>
                          </div>
                          {expandedFolders.pluginsSystem && (
                            <div className={`pl-4 space-y-0.5 mt-0.5 border-l ml-2 ${isDark ? 'border-[#569cd6]/25' : 'border-[#0000ff]/20'}`}>
                              {systemPlugins.map((p) => (
                                <div
                                  key={p.id}
                                  onClick={() => openOrActivateItem({ type: 'plugin', id: p.id, name: p.name }, { source: 'explorer' })}
                                  onContextMenu={(e) =>
                                    handleOpenExplorerItemContextMenu(e, {
                                      kind: 'component',
                                      id: p.id,
                                      name: p.name,
                                      isSystem: true,
                                      content: p.code,
                                      description: p.description,
                                    })
                                  }
                                  title={
                                    defaultCodeView
                                      ? `Open "${p.name}" in Code View (or activate existing tab; Ctrl+Shift+K for Live UI)`
                                      : `Open "${p.name}" in Live UI View (or activate existing tab; Ctrl+Shift+K for Code)`
                                  }
                                  className={`group flex items-center justify-between gap-1.5 px-2 py-1 rounded cursor-pointer transition truncate ${getItemClass(
                                    'plugin',
                                    p.id,
                                    p.name,
                                    'text-[#569cd6]',
                                    'text-[#0000ff]'
                                  )}`}
                                >
                                  <div className="flex items-center gap-1.5 min-w-0 truncate">
                                    {defaultCodeView ? (
                                      <FileCode className={`w-3.5 h-3.5 flex-shrink-0 ${isDark ? 'text-[#569cd6]' : 'text-[#0000ff]'}`} />
                                    ) : (
                                      <Play className={`w-3 h-3 flex-shrink-0 ${isDark ? 'text-[#569cd6]' : 'text-[#0000ff]'}`} />
                                    )}
                                    <span className="truncate">{p.name}</span>
                                  </div>
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      openOrActivateItem(
                                        { type: 'plugin', id: p.id, name: p.name },
                                        { source: defaultCodeView ? 'forceView' : 'forceCode' }
                                      );
                                    }}
                                    className={`p-0.5 rounded opacity-0 group-hover:opacity-100 transition flex-shrink-0 cursor-pointer ${
                                      isDark ? 'hover:bg-slate-700 text-slate-300 hover:text-white' : 'hover:bg-slate-200 text-slate-600 hover:text-black'
                                    }`}
                                    title={defaultCodeView ? 'Open Live UI View (Ctrl+Shift+K)' : 'Open TSX Source Code (Ctrl+Shift+K)'}
                                  >
                                    {defaultCodeView ? <Play className="w-3 h-3" /> : <Code2 className="w-3 h-3" />}
                                  </button>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>

                        {/* Subfolder: User Components */}
                        <div>
                          <div
                            onClick={() => toggleFolder('pluginsUser')}
                            onContextMenu={(e) => handleOpenExplorerFolderContextMenu(e, 'component', 'User Components')}
                            className={`flex items-center justify-between px-2 py-0.5 text-[11px] font-semibold cursor-pointer rounded transition ${
                              isDark ? 'text-emerald-300 hover:text-emerald-200' : 'text-emerald-500 hover:text-emerald-600'
                            }`}
                          >
                            <div className="flex items-center gap-1.5 min-w-0">
                              {expandedFolders.pluginsUser ? <ChevronDown className="w-3 h-3" /> : <ChevronRight className="w-3 h-3" />}
                              <Folder className={`w-3 h-3 ${isDark ? 'text-emerald-400' : 'text-emerald-500'}`} />
                              <span>User ({userPlugins.length})</span>
                            </div>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleOpenNewComponent();
                              }}
                              className={`p-0.5 rounded transition cursor-pointer ${
                                isDark ? 'hover:bg-slate-700 text-emerald-400 hover:text-white' : 'hover:bg-emerald-100 text-emerald-600 hover:text-black'
                              }`}
                              title="New / Import Component (Alt+N C)"
                            >
                              <Plus className="w-3 h-3" />
                            </button>
                          </div>
                          {expandedFolders.pluginsUser && (
                            <div className="pl-4 space-y-0.5 mt-0.5 border-l ml-2 border-emerald-500/20">
                              {userPlugins.length === 0 && (
                                <div className="px-2 py-0.5 text-[10px] text-slate-500 italic">No user components</div>
                              )}
                              {userPlugins.map((p) => (
                                <div
                                  key={p.id}
                                  onClick={() => openOrActivateItem({ type: 'plugin', id: p.id, name: p.name }, { source: 'explorer' })}
                                  onContextMenu={(e) =>
                                    handleOpenExplorerItemContextMenu(e, {
                                      kind: 'component',
                                      id: p.id,
                                      name: p.name,
                                      isSystem: false,
                                      content: p.code,
                                      description: p.description,
                                    })
                                  }
                                  title={
                                    defaultCodeView
                                      ? `Open "${formatPluginFilename(p.name)}" in Code View (or activate existing tab; Ctrl+Shift+K for Live UI)`
                                      : `Open "${formatPluginFilename(p.name)}" in Live UI View (or activate existing tab; Ctrl+Shift+K for Code)`
                                  }
                                  className={`group flex items-center justify-between gap-1.5 px-2 py-1 rounded cursor-pointer transition truncate ${getItemClass(
                                    'plugin',
                                    p.id,
                                    p.name,
                                    'text-emerald-300',
                                    'text-emerald-600'
                                  )}`}
                                >
                                  <div className="flex items-center gap-1.5 min-w-0 truncate">
                                    {defaultCodeView ? (
                                      <FileCode className={`w-3.5 h-3.5 flex-shrink-0 ${isDark ? 'text-emerald-400' : 'text-emerald-500'}`} />
                                    ) : (
                                      <Play className={`w-3 h-3 flex-shrink-0 ${isDark ? 'text-emerald-400' : 'text-emerald-500'}`} />
                                    )}
                                    <span className="truncate">{formatPluginFilename(p.name)}</span>
                                  </div>
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      openOrActivateItem(
                                        { type: 'plugin', id: p.id, name: p.name },
                                        { source: defaultCodeView ? 'forceView' : 'forceCode' }
                                      );
                                    }}
                                    className={`p-0.5 rounded opacity-0 group-hover:opacity-100 transition flex-shrink-0 cursor-pointer ${
                                      isDark ? 'hover:bg-emerald-800 text-emerald-300 hover:text-white' : 'hover:bg-emerald-100 text-emerald-700 hover:text-black'
                                    }`}
                                    title={defaultCodeView ? 'Run / Open Live UI View (Ctrl+Shift+K)' : 'Open TSX Source Code (Ctrl+Shift+K)'}
                                  >
                                    {defaultCodeView ? <Play className="w-3 h-3" /> : <Code2 className="w-3 h-3" />}
                                  </button>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Folder: TABLES */}
                  <div>
                    <div
                      onClick={() => toggleFolder('tables')}
                      onContextMenu={(e) => handleOpenExplorerFolderContextMenu(e, 'table', 'Tables')}
                      className={`flex items-center justify-between px-2 py-1 font-bold cursor-pointer rounded transition group ${
                        isDark ? 'text-slate-300 hover:text-white hover:bg-[#2a2d2e]' : 'text-slate-950 font-extrabold hover:text-black hover:bg-slate-100'
                      }`}
                    >
                      <div className="flex items-center gap-1.5 min-w-0">
                        {expandedFolders.tables ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />}
                        <Folder className="w-3.5 h-3.5" />
                        <span>tables ({allTables.length})</span>
                      </div>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleAddNewTable();
                        }}
                        className={`p-0.5 rounded transition ${
                          isDark ? 'hover:bg-slate-700 text-slate-400 hover:text-white' : 'hover:bg-slate-200 text-slate-600 hover:text-black'
                        }`}
                        title="Add New Table (Creates pro-forma CREATE TABLE query)"
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    {expandedFolders.tables && (
                      <div className="pl-4 space-y-1.5 mt-0.5">
                        {/* Subfolder: User Tables */}
                        <div>
                          <div
                            onClick={() => toggleFolder('tablesUser')}
                            onContextMenu={(e) => handleOpenExplorerFolderContextMenu(e, 'table', 'User Tables')}
                            className={`flex items-center justify-between px-2 py-0.5 text-[11px] font-semibold cursor-pointer rounded transition ${
                              isDark ? 'text-emerald-300 hover:text-emerald-200' : 'text-emerald-500 hover:text-emerald-600'
                            }`}
                          >
                            <div className="flex items-center gap-1.5 min-w-0">
                              {expandedFolders.tablesUser ? <ChevronDown className="w-3 h-3" /> : <ChevronRight className="w-3 h-3" />}
                              <Folder className={`w-3 h-3 ${isDark ? 'text-emerald-400' : 'text-emerald-500'}`} />
                              <span>User ({userTables.length})</span>
                            </div>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleAddNewTable();
                              }}
                              className={`p-0.5 rounded transition ${
                                isDark ? 'hover:bg-slate-700 text-emerald-400 hover:text-white' : 'hover:bg-emerald-100 text-emerald-600 hover:text-black'
                              }`}
                              title="Add New Table (Creates pro-forma CREATE TABLE query)"
                            >
                              <Plus className="w-3 h-3" />
                            </button>
                          </div>
                          {expandedFolders.tablesUser && (
                            <div className="pl-4 space-y-0.5 mt-0.5 border-l ml-2 border-emerald-500/20">
                              {userTables.length === 0 && (
                                <div className="px-2 py-0.5 text-[10px] text-slate-500 italic">No user tables</div>
                              )}
                               {userTables.map((t) => {
                                const isExpanded = !!expandedFolders[`table_${t.name}`];
                                const cols = getTableColumns(t);
                                return (
                                  <div key={t.name} className="space-y-0.5">
                                    <div
                                      onContextMenu={(e) =>
                                        handleOpenExplorerItemContextMenu(e, {
                                          kind: 'table',
                                          name: t.name,
                                          isSystem: false,
                                        })
                                      }
                                      className={`flex items-center justify-between gap-1 px-1.5 py-1 rounded cursor-pointer transition select-text group ${getItemClass(
                                        'table',
                                        undefined,
                                        t.name,
                                        'text-emerald-300',
                                        'text-emerald-600'
                                      )}`}
                                      title={`Table: ${t.name} (Click name to view DDL, click arrow to view columns)`}
                                    >
                                      <div
                                        className="flex items-center gap-1 min-w-0 flex-1 truncate"
                                        onClick={() => openOrActivateItem({ type: 'table', name: t.name }, { source: 'explorer' })}
                                      >
                                        <button
                                          type="button"
                                          onClick={(e) => {
                                            e.stopPropagation();
                                            toggleFolder(`table_${t.name}`);
                                          }}
                                          className={`p-0.5 -ml-0.5 rounded transition hover:bg-black/20 flex-shrink-0 ${
                                            isDark ? 'text-emerald-400 hover:text-white' : 'text-emerald-600 hover:text-black'
                                          }`}
                                          title={isExpanded ? `Collapse ${t.name} columns` : `Expand ${t.name} columns`}
                                        >
                                          {isExpanded ? <ChevronDown className="w-3 h-3" /> : <ChevronRight className="w-3 h-3" />}
                                        </button>
                                        <TableIcon className={`w-3.5 h-3.5 flex-shrink-0 ${isDark ? 'text-emerald-400' : 'text-emerald-500'}`} />
                                        <span className="truncate">{t.name}</span>
                                      </div>
                                      <span
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          toggleFolder(`table_${t.name}`);
                                        }}
                                        className={`text-[10px] font-mono px-1 rounded opacity-75 hover:opacity-100 flex-shrink-0 ${
                                          isDark ? 'text-emerald-400/80 hover:bg-slate-700/50' : 'text-emerald-700/80 hover:bg-emerald-100'
                                        }`}
                                        title={`${cols.length} columns (Click to toggle)`}
                                      >
                                        {cols.length} cols
                                      </span>
                                    </div>

                                    {/* Expanded Field Names and Types */}
                                    {isExpanded && (
                                      <div className="pl-3.5 space-y-0.5 mt-0.5 border-l ml-3 border-emerald-500/20">
                                        {cols.length === 0 ? (
                                          <div className="px-2 py-0.5 text-[10px] text-slate-500 italic">No columns found</div>
                                        ) : (
                                          cols.map((col) => (
                                            <div
                                              key={col.name}
                                              className={`flex items-center justify-between gap-1.5 px-2 py-0.5 rounded text-[11px] select-text transition ${
                                                isDark
                                                  ? 'hover:bg-slate-800/60 text-slate-300'
                                                  : 'hover:bg-emerald-50/70 text-slate-700'
                                              }`}
                                              title={`Field: ${col.name}\nType: ${col.type || 'TEXT'}${col.pk ? ' (Primary Key)' : ''}${col.notnull ? ' (NOT NULL)' : ''}`}
                                            >
                                              <div className="flex items-center gap-1.5 min-w-0 truncate">
                                                {col.pk ? (
                                                  <span
                                                    className="text-[9px] font-bold font-mono px-1 rounded bg-blue-500/20 text-blue-400 border border-blue-500/30 flex-shrink-0"
                                                    title="Primary Key"
                                                  >
                                                    PK
                                                  </span>
                                                ) : (
                                                  <span className={`w-1.5 h-1.5 rounded-full flex-shrink-0 ${isDark ? 'bg-slate-500' : 'bg-slate-400'}`} />
                                                )}
                                                <span className={`truncate font-mono text-[11px] font-medium ${isDark ? 'text-slate-200' : 'text-slate-800'}`}>
                                                  {col.name}
                                                </span>
                                              </div>
                                              <span className={`text-[10px] font-mono flex-shrink-0 ${
                                                isDark ? 'text-slate-400' : 'text-slate-500'
                                              }`}>
                                                {col.type || 'TEXT'}
                                              </span>
                                            </div>
                                          ))
                                        )}
                                      </div>
                                    )}
                                  </div>
                                );
                              })}
                            </div>
                          )}
                        </div>

                        {/* Subfolder: System Tables (styled with Monaco TS keyword blue: #569CD6 dark / #0000FF light) */}
                        {systemTables.length > 0 && (
                          <div>
                            <div
                              onClick={() => toggleFolder('tablesSystem')}
                              className={`flex items-center justify-between px-2 py-0.5 text-[11px] font-semibold cursor-pointer rounded transition ${
                                isDark ? 'text-[#569cd6] hover:text-[#7ab6e8]' : 'text-[#0000ff] hover:text-[#0000cc]'
                              }`}
                            >
                              <div className="flex items-center gap-1.5 min-w-0">
                                {expandedFolders.tablesSystem ? <ChevronDown className="w-3 h-3" /> : <ChevronRight className="w-3 h-3" />}
                                <Folder className={`w-3 h-3 ${isDark ? 'text-[#569cd6]' : 'text-[#0000ff]'}`} />
                                <span>System ({systemTables.length})</span>
                              </div>
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleAddNewTable();
                                }}
                                className={`p-0.5 rounded transition ${
                                  isDark ? 'hover:bg-slate-700 text-[#569cd6] hover:text-white' : 'hover:bg-slate-200 text-[#0000ff] hover:text-black'
                                }`}
                                title="Add New System Table (Creates pro-forma CREATE TABLE query)"
                              >
                                <Plus className="w-3 h-3" />
                              </button>
                            </div>
                            {expandedFolders.tablesSystem && (
                              <div className={`pl-4 space-y-0.5 mt-0.5 border-l ml-2 ${isDark ? 'border-[#569cd6]/25' : 'border-[#0000ff]/20'}`}>
                                {systemTables.map((t) => {
                                  const isExpanded = !!expandedFolders[`table_${t.name}`];
                                  const cols = getTableColumns(t);
                                  return (
                                    <div key={t.name} className="space-y-0.5">
                                      <div
                                        onContextMenu={(e) =>
                                          handleOpenExplorerItemContextMenu(e, {
                                            kind: 'table',
                                            name: t.name,
                                            isSystem: true,
                                          })
                                        }
                                        className={`flex items-center justify-between gap-1 px-1.5 py-1 rounded cursor-pointer transition select-text group ${getItemClass(
                                          'table',
                                          undefined,
                                          t.name,
                                          'text-[#569cd6]',
                                          'text-[#0000ff]'
                                        )}`}
                                        title={`System Table: ${t.name} (Click name to view DDL, click arrow to view columns)`}
                                      >
                                        <div
                                          className="flex items-center gap-1 min-w-0 flex-1 truncate"
                                          onClick={() => openOrActivateItem({ type: 'table', name: t.name }, { source: 'explorer' })}
                                        >
                                          <button
                                            type="button"
                                            onClick={(e) => {
                                              e.stopPropagation();
                                              toggleFolder(`table_${t.name}`);
                                            }}
                                            className={`p-0.5 -ml-0.5 rounded transition hover:bg-black/20 flex-shrink-0 ${
                                              isDark ? 'text-[#569cd6] hover:text-white' : 'text-[#0000ff] hover:text-black'
                                            }`}
                                            title={isExpanded ? `Collapse ${t.name} columns` : `Expand ${t.name} columns`}
                                          >
                                            {isExpanded ? <ChevronDown className="w-3 h-3" /> : <ChevronRight className="w-3 h-3" />}
                                          </button>
                                          <TableIcon className={`w-3.5 h-3.5 flex-shrink-0 ${isDark ? 'text-[#569cd6]' : 'text-[#0000ff]'}`} />
                                          <span className="truncate">{t.name}</span>
                                        </div>
                                        <span
                                          onClick={(e) => {
                                            e.stopPropagation();
                                            toggleFolder(`table_${t.name}`);
                                          }}
                                          className={`text-[10px] font-mono px-1 rounded opacity-75 hover:opacity-100 flex-shrink-0 ${
                                            isDark ? 'text-[#569cd6]/85 hover:bg-slate-700/50' : 'text-[#0000ff]/80 hover:bg-blue-50'
                                          }`}
                                          title={`${cols.length} columns (Click to toggle)`}
                                        >
                                          {cols.length} cols
                                        </span>
                                      </div>

                                      {/* Expanded Field Names and Types */}
                                      {isExpanded && (
                                        <div className={`pl-3.5 space-y-0.5 mt-0.5 border-l ml-3 ${isDark ? 'border-[#569cd6]/25' : 'border-[#0000ff]/20'}`}>
                                          {cols.length === 0 ? (
                                            <div className="px-2 py-0.5 text-[10px] text-slate-500 italic">No columns found</div>
                                          ) : (
                                            cols.map((col) => (
                                              <div
                                                key={col.name}
                                                className={`flex items-center justify-between gap-1.5 px-2 py-0.5 rounded text-[11px] select-text transition ${
                                                  isDark
                                                    ? 'hover:bg-slate-800/60 text-slate-300'
                                                    : 'hover:bg-blue-50/70 text-slate-700'
                                                }`}
                                                title={`Field: ${col.name}\nType: ${col.type || 'TEXT'}${col.pk ? ' (Primary Key)' : ''}${col.notnull ? ' (NOT NULL)' : ''}`}
                                              >
                                                <div className="flex items-center gap-1.5 min-w-0 truncate">
                                                  {col.pk ? (
                                                    <span
                                                      className="text-[9px] font-bold font-mono px-1 rounded bg-blue-500/20 text-blue-400 border border-blue-500/30 flex-shrink-0"
                                                      title="Primary Key"
                                                    >
                                                      PK
                                                    </span>
                                                  ) : (
                                                    <span className={`w-1.5 h-1.5 rounded-full flex-shrink-0 ${isDark ? 'bg-slate-500' : 'bg-slate-400'}`} />
                                                  )}
                                                  <span className={`truncate font-mono text-[11px] font-medium ${isDark ? 'text-slate-200' : 'text-slate-800'}`}>
                                                    {col.name}
                                                  </span>
                                                </div>
                                                <span className={`text-[10px] font-mono flex-shrink-0 ${
                                                  isDark ? 'text-slate-400' : 'text-slate-500'
                                                }`}>
                                                  {col.type || 'TEXT'}
                                                </span>
                                              </div>
                                            ))
                                          )}
                                        </div>
                                      )}
                                    </div>
                                  );
                                })}
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    )}
                  </div>

                  {/* Folder: VIEWS */}
                  <div>
                    <div
                      onClick={() => toggleFolder('views')}
                      onContextMenu={(e) => handleOpenExplorerFolderContextMenu(e, 'view', 'Views')}
                      className={`flex items-center justify-between px-2 py-1 font-bold cursor-pointer rounded transition group ${
                        isDark ? 'text-slate-300 hover:text-white hover:bg-[#2a2d2e]' : 'text-slate-950 font-extrabold hover:text-black hover:bg-slate-100'
                      }`}
                    >
                      <div className="flex items-center gap-1.5 min-w-0">
                        {expandedFolders.views ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />}
                        <Folder className="w-3.5 h-3.5" />
                        <span>views ({allViews.length})</span>
                      </div>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleAddNewView();
                        }}
                        className={`p-0.5 rounded transition ${
                          isDark ? 'hover:bg-slate-700 text-slate-400 hover:text-white' : 'hover:bg-slate-200 text-slate-600 hover:text-black'
                        }`}
                        title="Add New View (Creates a new SQLite view under Views)"
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    {expandedFolders.views && (
                      <div className="pl-4 space-y-1.5 mt-0.5">
                        {/* Subfolder: User Views */}
                        <div>
                          <div
                            onClick={() => toggleFolder('viewsUser')}
                            onContextMenu={(e) => handleOpenExplorerFolderContextMenu(e, 'view', 'User Views')}
                            className={`flex items-center justify-between px-2 py-0.5 text-[11px] font-semibold cursor-pointer rounded transition ${
                              isDark ? 'text-emerald-300 hover:text-emerald-200' : 'text-emerald-500 hover:text-emerald-600'
                            }`}
                          >
                            <div className="flex items-center gap-1.5 min-w-0">
                              {expandedFolders.viewsUser ? <ChevronDown className="w-3 h-3" /> : <ChevronRight className="w-3 h-3" />}
                              <Folder className={`w-3 h-3 ${isDark ? 'text-emerald-400' : 'text-emerald-500'}`} />
                              <span>User ({userViews.length})</span>
                            </div>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleAddNewView();
                              }}
                              className={`p-0.5 rounded transition ${
                                isDark ? 'hover:bg-slate-700 text-emerald-400 hover:text-white' : 'hover:bg-emerald-100 text-emerald-600 hover:text-black'
                              }`}
                              title="Add New View (Creates a new SQLite view under Views)"
                            >
                              <Plus className="w-3 h-3" />
                            </button>
                          </div>
                          {expandedFolders.viewsUser && (
                            <div className="pl-4 space-y-0.5 mt-0.5 border-l ml-2 border-emerald-500/20">
                              {userViews.length === 0 && (
                                <div className="px-2 py-0.5 text-[10px] text-slate-500 italic">No user views</div>
                              )}
                              {userViews.map((v) => {
                                const isExpanded = !!expandedFolders[`view_${v.name}`];
                                const cols = getTableColumns(v);
                                return (
                                  <div key={v.name} className="space-y-0.5">
                                    <div
                                      onContextMenu={(e) =>
                                        handleOpenExplorerItemContextMenu(e, {
                                          kind: 'view',
                                          name: v.name,
                                          isSystem: false,
                                        })
                                      }
                                      className={`flex items-center justify-between gap-1 px-1.5 py-1 rounded cursor-pointer transition select-text group ${getItemClass(
                                        'table',
                                        undefined,
                                        v.name,
                                        'text-emerald-300',
                                        'text-emerald-600'
                                      )}`}
                                      title={`View: ${v.name} (Click name to view DDL, click arrow to view columns)`}
                                    >
                                      <div
                                        className="flex items-center gap-1 min-w-0 flex-1 truncate"
                                        onClick={() => openOrActivateItem({ type: 'table', name: v.name }, { source: 'explorer' })}
                                      >
                                        <button
                                          type="button"
                                          onClick={(e) => {
                                            e.stopPropagation();
                                            toggleFolder(`view_${v.name}`);
                                          }}
                                          className={`p-0.5 -ml-0.5 rounded transition hover:bg-black/20 flex-shrink-0 ${
                                            isDark ? 'text-emerald-400 hover:text-white' : 'text-emerald-600 hover:text-black'
                                          }`}
                                          title={isExpanded ? `Collapse ${v.name} columns` : `Expand ${v.name} columns`}
                                        >
                                          {isExpanded ? <ChevronDown className="w-3 h-3" /> : <ChevronRight className="w-3 h-3" />}
                                        </button>
                                        <Eye className={`w-3.5 h-3.5 flex-shrink-0 ${isDark ? 'text-emerald-400' : 'text-emerald-500'}`} />
                                        <span className="truncate">{v.name}</span>
                                      </div>
                                      <span
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          toggleFolder(`view_${v.name}`);
                                        }}
                                        className={`text-[10px] font-mono px-1 rounded opacity-75 hover:opacity-100 flex-shrink-0 ${
                                          isDark ? 'text-emerald-400/80 hover:bg-slate-700/50' : 'text-emerald-700/80 hover:bg-emerald-100'
                                        }`}
                                        title={`${cols.length} columns (Click to toggle)`}
                                      >
                                        {cols.length} cols
                                      </span>
                                    </div>

                                    {/* Expanded Field Names and Types */}
                                    {isExpanded && (
                                      <div className="pl-3.5 space-y-0.5 mt-0.5 border-l ml-3 border-emerald-500/20">
                                        {cols.length === 0 ? (
                                          <div className="px-2 py-0.5 text-[10px] text-slate-500 italic">No columns found</div>
                                        ) : (
                                          cols.map((col) => (
                                            <div
                                              key={col.name}
                                              className={`flex items-center justify-between gap-1.5 px-2 py-0.5 rounded text-[11px] select-text transition ${
                                                isDark
                                                  ? 'hover:bg-slate-800/60 text-slate-300'
                                                  : 'hover:bg-emerald-50/70 text-slate-700'
                                              }`}
                                              title={`Field: ${col.name}\nType: ${col.type || 'TEXT'}`}
                                            >
                                              <div className="flex items-center gap-1.5 min-w-0 truncate">
                                                <span className={`w-1.5 h-1.5 rounded-full flex-shrink-0 ${isDark ? 'bg-slate-500' : 'bg-slate-400'}`} />
                                                <span className={`truncate font-mono text-[11px] font-medium ${isDark ? 'text-slate-200' : 'text-slate-800'}`}>
                                                  {col.name}
                                                </span>
                                              </div>
                                              <span className={`text-[10px] font-mono flex-shrink-0 ${
                                                isDark ? 'text-slate-400' : 'text-slate-500'
                                              }`}>
                                                {col.type || 'TEXT'}
                                              </span>
                                            </div>
                                          ))
                                        )}
                                      </div>
                                    )}
                                  </div>
                                );
                              })}
                            </div>
                          )}
                        </div>

                        {/* Subfolder: System Views (styled with Monaco TS keyword blue: #569CD6 dark / #0000FF light) */}
                        {systemViews.length > 0 && (
                          <div>
                            <div
                              onClick={() => toggleFolder('viewsSystem')}
                              className={`flex items-center justify-between px-2 py-0.5 text-[11px] font-semibold cursor-pointer rounded transition ${
                                isDark ? 'text-[#569cd6] hover:text-[#7ab6e8]' : 'text-[#0000ff] hover:text-[#0000cc]'
                              }`}
                            >
                              <div className="flex items-center gap-1.5 min-w-0">
                                {expandedFolders.viewsSystem ? <ChevronDown className="w-3 h-3" /> : <ChevronRight className="w-3 h-3" />}
                                <Folder className={`w-3 h-3 ${isDark ? 'text-[#569cd6]' : 'text-[#0000ff]'}`} />
                                <span>System ({systemViews.length})</span>
                              </div>
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleAddNewView();
                                }}
                                className={`p-0.5 rounded transition ${
                                  isDark ? 'hover:bg-slate-700 text-[#569cd6] hover:text-white' : 'hover:bg-slate-200 text-[#0000ff] hover:text-black'
                                }`}
                                title="Add New View (Creates a new SQLite view under Views)"
                              >
                                <Plus className="w-3 h-3" />
                              </button>
                            </div>
                            {expandedFolders.viewsSystem && (
                              <div className={`pl-4 space-y-0.5 mt-0.5 border-l ml-2 ${isDark ? 'border-[#569cd6]/25' : 'border-[#0000ff]/20'}`}>
                                {systemViews.map((v) => {
                                  const isExpanded = !!expandedFolders[`view_${v.name}`];
                                  const cols = getTableColumns(v);
                                  return (
                                    <div key={v.name} className="space-y-0.5">
                                      <div
                                        onContextMenu={(e) =>
                                          handleOpenExplorerItemContextMenu(e, {
                                            kind: 'view',
                                            name: v.name,
                                            isSystem: true,
                                          })
                                        }
                                        className={`flex items-center justify-between gap-1 px-1.5 py-1 rounded cursor-pointer transition select-text group ${getItemClass(
                                          'table',
                                          undefined,
                                          v.name,
                                          'text-[#569cd6]',
                                          'text-[#0000ff]'
                                        )}`}
                                        title={`System View: ${v.name} (Click name to view DDL, click arrow to view columns)`}
                                      >
                                        <div
                                          className="flex items-center gap-1 min-w-0 flex-1 truncate"
                                          onClick={() => openOrActivateItem({ type: 'table', name: v.name }, { source: 'explorer' })}
                                        >
                                          <button
                                            type="button"
                                            onClick={(e) => {
                                              e.stopPropagation();
                                              toggleFolder(`view_${v.name}`);
                                            }}
                                            className={`p-0.5 -ml-0.5 rounded transition hover:bg-black/20 flex-shrink-0 ${
                                              isDark ? 'text-[#569cd6] hover:text-white' : 'text-[#0000ff] hover:text-black'
                                            }`}
                                            title={isExpanded ? `Collapse ${v.name} columns` : `Expand ${v.name} columns`}
                                          >
                                            {isExpanded ? <ChevronDown className="w-3 h-3" /> : <ChevronRight className="w-3 h-3" />}
                                          </button>
                                          <Eye className={`w-3.5 h-3.5 flex-shrink-0 ${isDark ? 'text-[#569cd6]' : 'text-[#0000ff]'}`} />
                                          <span className="truncate">{v.name}</span>
                                        </div>
                                        <span
                                          onClick={(e) => {
                                            e.stopPropagation();
                                            toggleFolder(`view_${v.name}`);
                                          }}
                                          className={`text-[10px] font-mono px-1 rounded opacity-75 hover:opacity-100 flex-shrink-0 ${
                                            isDark ? 'text-[#569cd6]/85 hover:bg-slate-700/50' : 'text-[#0000ff]/80 hover:bg-blue-50'
                                          }`}
                                          title={`${cols.length} columns (Click to toggle)`}
                                        >
                                          {cols.length} cols
                                        </span>
                                      </div>

                                      {/* Expanded Field Names and Types */}
                                      {isExpanded && (
                                        <div className={`pl-3.5 space-y-0.5 mt-0.5 border-l ml-3 ${isDark ? 'border-[#569cd6]/25' : 'border-[#0000ff]/20'}`}>
                                          {cols.length === 0 ? (
                                            <div className="px-2 py-0.5 text-[10px] text-slate-500 italic">No columns found</div>
                                          ) : (
                                            cols.map((col) => (
                                              <div
                                                key={col.name}
                                                className={`flex items-center justify-between gap-1.5 px-2 py-0.5 rounded text-[11px] select-text transition ${
                                                  isDark
                                                    ? 'hover:bg-slate-800/60 text-slate-300'
                                                    : 'hover:bg-blue-50/70 text-slate-700'
                                                }`}
                                                title={`Field: ${col.name}\nType: ${col.type || 'TEXT'}`}
                                              >
                                                <div className="flex items-center gap-1.5 min-w-0 truncate">
                                                  <span className={`w-1.5 h-1.5 rounded-full flex-shrink-0 ${isDark ? 'bg-slate-500' : 'bg-slate-400'}`} />
                                                  <span className={`truncate font-mono text-[11px] font-medium ${isDark ? 'text-slate-200' : 'text-slate-800'}`}>
                                                    {col.name}
                                                  </span>
                                                </div>
                                                <span className={`text-[10px] font-mono flex-shrink-0 ${
                                                  isDark ? 'text-slate-400' : 'text-slate-500'
                                                }`}>
                                                  {col.type || 'TEXT'}
                                                </span>
                                              </div>
                                            ))
                                          )}
                                        </div>
                                      )}
                                    </div>
                                  );
                                })}
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    )}
                  </div>

                  {/* Folder: QUERIES */}
                  <div>
                    <div
                      onClick={() => toggleFolder('queries')}
                      onContextMenu={(e) => handleOpenExplorerFolderContextMenu(e, 'query', 'Queries')}
                      className={`flex items-center justify-between px-2 py-1 font-bold cursor-pointer rounded transition group ${
                        isDark ? 'text-slate-300 hover:text-white hover:bg-[#2a2d2e]' : 'text-slate-950 font-extrabold hover:text-black hover:bg-slate-100'
                      }`}
                    >
                      <div className="flex items-center gap-1.5 min-w-0">
                        {expandedFolders.queries ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />}
                        <Folder className="w-3.5 h-3.5" />
                        <span>queries ({allQueries.length})</span>
                      </div>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleAddNewQuery();
                        }}
                        className={`p-0.5 rounded transition ${
                          isDark ? 'hover:bg-slate-700 text-slate-400 hover:text-white' : 'hover:bg-slate-200 text-slate-600 hover:text-black'
                        }`}
                        title="Add New Query"
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    {expandedFolders.queries && (
                      <div className="pl-6 space-y-0.5 mt-0.5">
                        {allQueries.map((q) => (
                          <div
                            key={q.id}
                            onClick={() => openOrActivateItem({ type: 'query', id: q.id, name: q.name }, { source: 'explorer' })}
                            onContextMenu={(e) =>
                              handleOpenExplorerItemContextMenu(e, {
                                kind: 'query',
                                id: q.id,
                                name: q.name.replace(/\.sql$/i, ''),
                                isSystem: false,
                                content: q.query,
                                description: q.description,
                              })
                            }
                            className={`group flex items-center justify-between px-2 py-1 rounded cursor-pointer transition select-text ${getItemClass(
                              'query',
                              q.id,
                              q.name,
                              'text-cyan-300',
                              'text-cyan-700'
                            )}`}
                          >
                            <div className="flex items-center gap-1.5 min-w-0 truncate">
                              <Database className="w-3.5 h-3.5 text-cyan-500 flex-shrink-0" />
                              <span className="truncate">{q.name.replace(/\.sql$/i, '')}</span>
                            </div>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                const openTab = findOpenTabForTarget('query', q.id, q.name);
                                handleOpenSaveAs({
                                  kind: 'query',
                                  id: q.id,
                                  name: q.name.replace(/\.sql$/i, ''),
                                  isSystem: false,
                                  tabId: openTab?.id,
                                  content: openTab ? openTab.content : q.query,
                                  description: q.description,
                                });
                              }}
                              className={`p-0.5 rounded opacity-0 group-hover:opacity-100 transition flex-shrink-0 ${
                                isDark ? 'hover:bg-slate-700 text-slate-400 hover:text-white' : 'hover:bg-slate-200 text-slate-600 hover:text-black'
                              }`}
                              title="Save Copy As…"
                            >
                              <SaveAsIcon className="w-3 h-3" />
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Folder: REPORTS */}
                  <div>
                    <div
                      onClick={() => toggleFolder('reports')}
                      onContextMenu={(e) => handleOpenExplorerFolderContextMenu(e, 'report', 'Reports')}
                      className={`flex items-center justify-between px-2 py-1 font-bold cursor-pointer rounded transition group ${
                        isDark ? 'text-slate-300 hover:text-white hover:bg-[#2a2d2e]' : 'text-slate-950 font-extrabold hover:text-black hover:bg-slate-100'
                      }`}
                    >
                      <div className="flex items-center gap-1.5 min-w-0">
                        {expandedFolders.reports ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />}
                        <Folder className="w-3.5 h-3.5" />
                        <span>reports ({allReports.length})</span>
                      </div>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleAddNewReport();
                          }}
                          className={`p-0.5 rounded transition cursor-pointer ${
                            isDark ? 'hover:bg-slate-700 text-slate-400 hover:text-white' : 'hover:bg-slate-200 text-slate-600 hover:text-black'
                          }`}
                          title="New Report (.json) (Alt+N R)"
                        >
                          <Plus className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                    {expandedFolders.reports && (
                      <div className={`pl-6 space-y-0.5 mt-0.5 border-l ml-3 ${isDark ? 'border-emerald-500/30' : 'border-emerald-300'}`}>
                        {allReports.map((r) => (
                          <div
                            key={r.id}
                            onClick={() => openOrActivateItem({ type: 'report', id: r.id, name: r.name }, { source: 'explorer' })}
                            onContextMenu={(e) =>
                              handleOpenExplorerItemContextMenu(e, {
                                kind: 'report',
                                id: r.id,
                                name: r.name.replace(/\.json$/i, ''),
                                isSystem: false,
                                description: r.description,
                              })
                            }
                            className={`flex items-center gap-1.5 px-2 py-1 rounded cursor-pointer transition truncate ${getItemClass(
                              'report',
                              r.id,
                              r.name,
                              'text-emerald-300',
                              'text-emerald-600'
                            )}`}
                          >
                            <FileText className={`w-3.5 h-3.5 flex-shrink-0 ${isDark ? 'text-emerald-400' : 'text-emerald-500'}`} />
                            <span className="truncate">{r.name}.json</span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* TAB B: SEARCH */}
              {activeActivity === 'search' && (
                <div className="space-y-3">
                  <div className="relative">
                    <input
                      type="text"
                      placeholder="Search across files..."
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      autoFocus
                      className={`w-full px-2.5 py-1.5 rounded text-xs focus:outline-none border ${
                        isDark ? 'bg-[#3c3c3c] border-[#555] text-slate-100 placeholder:text-slate-400' : 'bg-white border-slate-300 text-slate-900 placeholder:text-slate-500 shadow-2xs'
                      }`}
                    />
                  </div>
                  <div className={`text-[11px] font-medium ${isDark ? 'text-slate-400' : 'text-slate-950 font-bold'}`}>
                    {searchQuery ? `${searchResults.length} matches found` : 'Type a query to search codebase'}
                  </div>
                  <div className="space-y-1">
                    {searchResults.map((res, i) => (
                      <div
                        key={i}
                        onClick={() => openItemAtLine(res.tabItem, res.line)}
                        className={`p-2 rounded border cursor-pointer text-xs space-y-0.5 transition ${
                          isDark ? 'bg-[#1e1e1e] hover:bg-[#2a2d2e] border-[#333]' : 'bg-white hover:bg-slate-100 border-slate-200 text-slate-950 shadow-2xs'
                        }`}
                      >
                        <div className="font-bold text-blue-500 flex items-center justify-between">
                          <span>{res.file}</span>
                          <span className={`text-[10px] font-mono ${isDark ? 'text-slate-500' : 'text-slate-700 font-bold'}`}>Ln {res.line}</span>
                        </div>
                        <p className={`font-mono text-[11px] truncate ${isDark ? 'text-slate-300' : 'text-slate-950 font-medium'}`}>{res.text}</p>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* TAB C: EXTENSIONS */}
              {activeActivity === 'extensions' && (
                <div className="space-y-3">
                  {/* Prettier Extension */}
                  <div className={`p-3 rounded-xl space-y-2 border ${
                    isDark ? 'bg-[#1e1e1e] border-blue-700/60' : 'bg-white border-blue-200 shadow-2xs'
                  }`}>
                    <div className="flex items-start justify-between">
                      <div>
                        <div className={`flex items-center gap-1.5 font-bold ${isDark ? 'text-white' : 'text-slate-950'}`}>
                          <Sparkles className="w-3.5 h-3.5 text-blue-500" />
                          <span>Prettier Formatter</span>
                        </div>
                        <p className={`text-[10px] font-mono ${isDark ? 'text-emerald-400' : 'text-emerald-700 font-bold'}`}>v3.9.9 Installed & Active</p>
                      </div>
                      <span className={`px-1.5 py-0.5 rounded text-[9px] font-medium border ${
                        isDark ? 'bg-blue-950 border-blue-700/50 text-blue-300' : 'bg-blue-50 border-blue-200 text-blue-700 font-bold'
                      }`}>
                        Default
                      </span>
                    </div>
                    <p className={`text-[11px] ${isDark ? 'text-slate-300' : 'text-slate-900'}`}>
                      Standard opinionated code formatter for TypeScript, TSX, SQL, and JSON.
                    </p>
                    <div className={`pt-2 border-t flex flex-col gap-2 ${isDark ? 'border-[#333]' : 'border-slate-200'}`}>
                      <label className={`flex items-center gap-2 text-[11px] cursor-pointer ${isDark ? 'text-slate-300' : 'text-slate-950 font-semibold'}`}>
                        <input
                          type="checkbox"
                          checked={formatOnSave}
                          onChange={(e) => {
                            const next = e.target.checked;
                            setFormatOnSave(next);
                            safeStorage.setItem('gaw_format_on_save', String(next));
                            gawContext?.eventBus?.emit?.('ide_editor_prefs_changed', { formatOnSave: next });
                          }}
                          className="rounded text-blue-500 focus:ring-0"
                        />
                        <span>Format On Save</span>
                      </label>
                      <button
                        onClick={handleFormatDocument}
                        disabled={isFormatting}
                        className="w-full py-1.5 rounded bg-blue-600 hover:bg-blue-500 text-white font-semibold text-xs shadow transition active:scale-95 cursor-pointer"
                      >
                        Format Document (Shift+Alt+F)
                      </button>
                    </div>
                  </div>

                  {/* ESLint Extension */}
                  <div className={`p-3 rounded-xl space-y-1.5 border ${
                    isDark ? 'bg-[#1e1e1e] border-[#333]' : 'bg-white border-slate-200 shadow-2xs'
                  }`}>
                    <div className={`font-bold flex items-center justify-between ${isDark ? 'text-white' : 'text-slate-950'}`}>
                      <span>ESLint & TS Diagnostics</span>
                      <span className={`text-[10px] font-mono ${isDark ? 'text-emerald-400' : 'text-emerald-700 font-bold'}`}>Active</span>
                    </div>
                    <p className={`text-[11px] ${isDark ? 'text-slate-400' : 'text-slate-800'}`}>
                      Real-time syntax validator and React TSX compiler lint checks.
                    </p>
                  </div>

                  {/* SQLite Tools Extension */}
                  <div className={`p-3 rounded-xl space-y-1.5 border ${
                    isDark ? 'bg-[#1e1e1e] border-[#333]' : 'bg-white border-slate-200 shadow-2xs'
                  }`}>
                    <div className={`font-bold flex items-center justify-between ${isDark ? 'text-white' : 'text-slate-950'}`}>
                      <span>SQLite WASM Inspector</span>
                      <span className={`text-[10px] font-mono ${isDark ? 'text-blue-400' : 'text-blue-700 font-bold'}`}>Active</span>
                    </div>
                    <p className={`text-[11px] ${isDark ? 'text-slate-400' : 'text-slate-800'}`}>
                      Direct engine schema query introspection & performance profiling.
                    </p>
                  </div>
                </div>
              )}
            </div>

            {/* Resize Handle on Right Edge */}
            <div
              onMouseDown={(e) => {
                e.preventDefault();
                setIsResizingSidebar(true);
              }}
              className={`hidden md:block absolute right-0 top-0 bottom-0 w-1.5 cursor-col-resize hover:bg-blue-500/80 transition-colors z-30 ${
                isResizingSidebar ? 'bg-blue-500 w-2 shadow-lg shadow-blue-500/50' : 'bg-transparent'
              }`}
              title="Drag left or right to adjust sidebar width"
            />
          </div>
        )}
        {isResizingSidebar && (
          <div className="fixed inset-0 z-50 cursor-col-resize pointer-events-auto" />
        )}

        {/* 3. CENTER MONACO EDITOR CANVAS & TABS */}
        <div className={`flex-1 flex flex-col min-w-0 overflow-hidden ${isDark ? 'bg-[#1e1e1e]' : 'bg-white'}`}>
          {/* VS Code Tab Bar */}
          <div
            className={`flex items-center border-b overflow-x-auto text-xs select-text ${
              isDark ? 'bg-[#252526] border-[#1e1e1e]' : 'bg-[#f3f3f3] border-[#e5e5e5]'
            }`}
          >
              {tabs.map((tab) => {
                const isActive = tab.id === activeTabId;
                const displayTitle = (tab.type === 'table' || tab.type === 'query' || tab.type === 'sql')
                  ? tab.title.replace(/\.sql$/i, '')
                  : tab.title;
                return (
                  <div
                    key={tab.id}
                    onClick={() => setActiveTabId(tab.id)}
                    className={`group flex items-center gap-2 px-3 py-2 border-r cursor-pointer transition ${
                      isDark ? 'border-[#1e1e1e]' : 'border-[#e5e5e5]'
                    } ${
                      isActive
                        ? isDark
                          ? 'bg-[#1e1e1e] text-white border-t-2 border-t-blue-500 font-medium'
                          : 'bg-white text-slate-900 border-t-2 border-t-blue-600 font-semibold shadow-xs'
                        : isDark
                        ? 'bg-[#2d2d2d] text-slate-400 hover:bg-[#252526] hover:text-slate-200'
                        : 'bg-[#ececec] text-slate-600 hover:bg-[#e0e0e0] hover:text-slate-900'
                    }`}
                  >
                    {tab.type === 'plugin' ? (
                      <FileCode className="w-3.5 h-3.5 text-emerald-400" />
                    ) : tab.type === 'table' ? (
                      <TableIcon className="w-3.5 h-3.5 text-emerald-400" />
                    ) : tab.type === 'report' ? (
                      <FileText className="w-3.5 h-3.5 text-emerald-400" />
                    ) : (
                      <Database className="w-3.5 h-3.5 text-blue-400" />
                    )}
                    <span className="truncate max-w-[140px]">
                      {displayTitle}
                    </span>
                    {tab.isDirty && <span className="w-1.5 h-1.5 rounded-full bg-red-400" />}
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        closeTab(tab.id);
                      }}
                      className="opacity-0 group-hover:opacity-100 hover:text-red-400 transition cursor-pointer"
                      title={`Close tab (${getMenuShortcut('file.closeTab')})`}
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </div>
                );
              })}
              <button
                onClick={addSqlTab}
                className={`p-2 transition ${
                  isDark ? 'text-slate-400 hover:text-white hover:bg-[#333333]' : 'text-slate-500 hover:text-slate-900 hover:bg-slate-200'
                }`}
                title="New Query Tab"
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
            </div>

          {/* Main Panel Content: Monaco Editor Frame OR Toggled View Panel */}
          {isViewToggled && activeTab ? (
            <div className={`flex-1 flex flex-col overflow-hidden min-h-0 ${isDark ? 'bg-[#1e1e1e]' : 'bg-white'}`}>
              {activeTab.type === 'plugin' && (
                <div className={`flex-1 flex flex-col overflow-hidden h-full ${
                  isDark ? 'bg-slate-900 text-slate-100' : 'bg-slate-50 text-slate-900'
                }`}>
                  <div className={`flex items-center justify-between px-4 py-2 border-b text-xs flex-shrink-0 ${
                    isDark ? 'bg-slate-950 border-slate-800 text-white' : 'bg-white border-slate-200 text-slate-800 shadow-2xs'
                  }`}>
                    <div className="flex items-center gap-2 font-bold">
                      <FileCode className="w-4 h-4 text-emerald-400" />
                      <span>Component Live View: {activeTab.title.replace(/\.tsx$/i, '')}</span>
                    </div>
                    <button
                      type="button"
                      onClick={handleToggleViewInIDE}
                      className={`px-2.5 py-1 rounded text-xs font-semibold border transition cursor-pointer ${
                        isDark ? 'bg-slate-800 border-slate-700 text-blue-300 hover:bg-slate-700 hover:text-white' : 'bg-slate-100 border-slate-300 text-blue-700 hover:bg-slate-200'
                      }`}
                      title="Toggle View (ctrl+shift+K)"
                    >
                      Switch to Code (Ctrl+Shift+K)
                    </button>
                  </div>
                  <div className="flex-1 overflow-auto p-2">
                    <PluginHost
                      code={activeTab.content}
                      pluginName={activeTab.title}
                      pluginId={activeTab.pluginId || activeTab.id}
                      theme={theme}
                      gawContext={gawContext}
                    />
                  </div>
                </div>
              )}

              {activeTab.type === 'table' && (() => {
                const tableName = (activeTab.tableName || activeTab.title).replace(/\.sql$/i, '');
                const schemaObj = schema.find((t) => t.name.toLowerCase() === tableName.toLowerCase());
                const isViewInDb = schemaObj?.type === 'view';

                return (
                  <div className={`flex-1 flex flex-col overflow-hidden h-full ${
                    isDark ? 'bg-[#181818] text-slate-100' : 'bg-white text-slate-900'
                  }`}>
                    <div className={`flex items-center justify-between px-4 py-2 border-b text-xs flex-shrink-0 ${
                      isDark ? 'bg-[#252526] border-[#333333] text-white' : 'bg-[#f3f3f3] border-[#e5e5e5] text-slate-800 shadow-2xs'
                    }`}>
                      <div className="flex items-center gap-2 font-bold">
                        <TableIcon className="w-4 h-4 text-emerald-400" />
                        <span>{isViewInDb ? 'SQL View Results' : 'Table Data Grid'}: {tableName}</span>
                      </div>
                      <button
                        type="button"
                        onClick={handleToggleViewInIDE}
                        className={`px-2.5 py-1 rounded text-xs font-semibold border transition cursor-pointer ${
                          isDark ? 'bg-slate-800 border-slate-700 text-blue-300 hover:bg-slate-700 hover:text-white' : 'bg-slate-100 border-slate-300 text-blue-700 hover:bg-slate-200'
                        }`}
                        title="Toggle View (ctrl+shift+K)"
                      >
                        Switch to {isViewInDb ? 'View SQL' : 'Table DDL'} (Ctrl+Shift+K)
                      </button>
                    </div>
                    {tablePreviewTruncated && (
                      <div
                        className={`flex flex-wrap items-center justify-between gap-2 px-4 py-2 border-b text-xs flex-shrink-0 ${
                          isDark
                            ? 'bg-blue-950/50 border-blue-800/60 text-blue-200'
                            : 'bg-blue-50 border-blue-200 text-blue-800'
                        }`}
                      >
                        <span>
                          Showing the first {IDE_TABLE_PREVIEW_LIMIT.toLocaleString()} rows for a fast preview.
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            setFullLoadedTables((prev) => ({
                              ...prev,
                              [tableName]: true,
                            }))
                          }
                          className="px-2.5 py-1 rounded bg-blue-600 hover:bg-blue-500 text-white font-semibold text-xs transition cursor-pointer"
                        >
                          Load all rows
                        </button>
                      </div>
                    )}
                    <div className="flex-1 min-h-0 p-3 overflow-y-auto">
                      <QueryGrid
                        result={toggledResultsState[0] || { columns: [], values: [] }}
                        onOpenInSpreadsheet={handleIDEOpenSpreadsheet}
                        title={tableName}
                        tableName={tableName}
                        theme={theme}
                      />
                    </div>
                  </div>
                );
              })()}

              {(activeTab.type === 'query' || activeTab.type === 'sql') && (() => {
                const queryName = activeTab.title.replace(/\.sql$/i, '');
                const resList = toggledResultsState;

                return (
                  <div className={`flex-1 flex flex-col overflow-hidden h-full ${
                    isDark ? 'bg-[#181818] text-slate-100' : 'bg-white text-slate-900'
                  }`}>
                    <div className={`flex items-center justify-between px-4 py-2 border-b text-xs flex-shrink-0 ${
                      isDark ? 'bg-[#252526] border-[#333333] text-white' : 'bg-[#f3f3f3] border-[#e5e5e5] text-slate-800 shadow-2xs'
                    }`}>
                      <div className="flex items-center gap-2 font-bold">
                        <Database className="w-4 h-4 text-blue-400" />
                        <span>Query Results: {queryName}</span>
                      </div>
                      <button
                        type="button"
                        onClick={handleToggleViewInIDE}
                        className={`px-2.5 py-1 rounded text-xs font-semibold border transition cursor-pointer ${
                          isDark ? 'bg-slate-800 border-slate-700 text-blue-300 hover:bg-slate-700 hover:text-white' : 'bg-slate-100 border-slate-300 text-blue-700 hover:bg-slate-200'
                        }`}
                        title="Toggle View (ctrl+shift+K)"
                      >
                        Switch to Query SQL (Ctrl+Shift+K)
                      </button>
                    </div>
                    <div className="flex-1 min-h-0 overflow-hidden">
                      {resList.length > 1 ? (
                        <MultiQueryResultsView
                          savedQuery={null}
                          results={resList}
                          title={queryName}
                          theme={theme}
                          onOpenInIDE={undefined}
                          onOpenSpreadsheet={(data, sheetName) => handleIDEOpenSpreadsheet(data || { columns: [], values: [] }, sheetName)}
                          onBackToView={handleToggleViewInIDE}
                        />
                      ) : (
                        <div className="h-full flex flex-col p-3 overflow-y-auto min-h-0">
                          <QueryGrid
                            result={resList[0] || { columns: [], values: [] }}
                            onOpenInSpreadsheet={handleIDEOpenSpreadsheet}
                            title={queryName}
                            theme={theme}
                          />
                        </div>
                      )}
                    </div>
                  </div>
                );
              })()}

              {activeTab.type === 'report' && (() => {
                let currentReportObj: SavedReport | null = null;
                if (activeTab.reportId) {
                  currentReportObj = engine.getSavedReports().find((r) => r.id === activeTab.reportId) || null;
                }
                if (!currentReportObj) {
                  try {
                    const parsed = JSON.parse(activeTab.content);
                    currentReportObj = {
                      id: parsed.id || 'report_temp',
                      name: parsed.name || activeTab.title.replace(/\.json$/i, ''),
                      description: parsed.description || '',
                      query_id: parsed.query_id || '',
                      custom_sql: parsed.custom_sql || '',
                      config: typeof parsed.config === 'string' ? parsed.config : JSON.stringify(parsed.config || {}),
                      created_at: new Date().toISOString(),
                    };
                  } catch {
                    currentReportObj = {
                      id: activeTab.reportId || 'report_temp',
                      name: activeTab.title.replace(/\.json$/i, ''),
                      description: '',
                      query_id: '',
                      custom_sql: '',
                      config: '{}',
                      created_at: new Date().toISOString(),
                    };
                  }
                }

                return (
                  <div className={`flex-1 flex flex-col overflow-hidden h-full ${
                    isDark ? 'bg-slate-900 text-slate-100' : 'bg-slate-50 text-slate-900'
                  }`}>
                    <div className={`flex items-center justify-between px-4 py-2 border-b text-xs flex-shrink-0 ${
                      isDark ? 'bg-slate-950 border-slate-800 text-white' : 'bg-white border-slate-200 text-slate-800 shadow-2xs'
                    }`}>
                      <div className="flex items-center gap-2 font-bold">
                        <FileText className="w-4 h-4 text-emerald-400" />
                        <span>Report Display: {currentReportObj.name}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={handleToggleViewInIDE}
                          className={`px-2.5 py-1 rounded text-xs font-semibold border transition cursor-pointer ${
                            isDark ? 'bg-slate-800 border-slate-700 text-blue-300 hover:bg-slate-700 hover:text-white' : 'bg-slate-100 border-slate-300 text-blue-700 hover:bg-slate-200'
                          }`}
                          title="Toggle View (Ctrl+Shift+K)"
                        >
                          Switch to Report JSON Code (Ctrl+Shift+K)
                        </button>
                      </div>
                    </div>
                    <div className="flex-1 overflow-auto p-4">
                      <ReportViewer
                        report={currentReportObj}
                        theme={theme}
                        onBack={handleToggleViewInIDE}
                      />
                    </div>
                  </div>
                );
              })()}

              {(activeTab.type === 'types' || activeTab.type === 'json') && (
                <div className="flex-1 flex flex-col items-center justify-center p-8 text-center text-xs text-slate-400 space-y-3">
                  <p>Toggle View is active. Switch back to Code view using Ctrl+Shift+K.</p>
                  <button
                    type="button"
                    onClick={handleToggleViewInIDE}
                    className="px-3 py-1.5 rounded bg-blue-600 text-white font-semibold shadow hover:bg-blue-500 transition"
                  >
                    Switch to Code (Ctrl+Shift+K)
                  </button>
                </div>
              )}
            </div>
          ) : !activeTab ? (
            /* Empty Workspace Prompt when all tabs are closed */
            <div
              className={`flex-1 flex flex-col items-center justify-center p-8 text-center ${
                isDark ? 'bg-[#1e1e1e] text-slate-300' : 'bg-slate-50 text-slate-700'
              }`}
            >
              <div className="p-3.5 rounded-2xl bg-blue-600/15 border border-blue-500/30 text-blue-400 mb-4">
                <Code2 className="w-8 h-8" />
              </div>
              <h3 className={`text-base font-bold mb-1 ${isDark ? 'text-white' : 'text-slate-900'}`}>
                No open tabs
              </h3>
              <p className={`text-xs max-w-md mb-5 ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
                Select a component, table, query, or report from the Explorer sidebar, or use one of the standardized IDE actions below.
              </p>
              <div className="flex flex-wrap items-center justify-center gap-2 text-xs">
                <button
                  type="button"
                  onClick={addSqlTab}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-blue-600 hover:bg-blue-500 text-white font-semibold transition cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>New tab ({getMenuShortcut('file.newTab')})</span>
                </button>
                {closedTabsCount > 0 && (
                  <button
                    type="button"
                    onClick={handleUndoCloseTab}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded border font-semibold transition cursor-pointer ${
                      isDark
                        ? 'bg-[#252526] border-emerald-500/40 text-emerald-300 hover:bg-emerald-900/30'
                        : 'bg-emerald-50 border-emerald-300 text-emerald-700 hover:bg-emerald-100'
                    }`}
                  >
                    <Undo className="w-3.5 h-3.5" />
                    <span>Undo close tab ({getMenuShortcut('file.undoCloseTab')})</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => openAndTogglePlugin('plugin_file_manager', 'File & Workspace Manager')}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded border font-semibold transition cursor-pointer ${
                    isDark
                      ? 'bg-[#252526] border-[#454545] text-slate-200 hover:bg-[#333]'
                      : 'bg-white border-slate-300 text-slate-800 hover:bg-slate-100'
                  }`}
                >
                  <FolderOpen className="w-3.5 h-3.5 text-blue-400" />
                  <span>Open ({getMenuShortcut('file.open')})</span>
                </button>
                <button
                  type="button"
                  onClick={() => setShowBridgeLogModal(true)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded border font-semibold transition cursor-pointer ${
                    isDark
                      ? 'bg-[#252526] border-[#454545] text-slate-200 hover:bg-[#333]'
                      : 'bg-white border-slate-300 text-slate-800 hover:bg-slate-100'
                  }`}
                >
                  <Activity className="w-3.5 h-3.5 text-emerald-400" />
                  <span>Bridge log ({getMenuShortcut('bridge.interactionsLog')})</span>
                </button>
              </div>
            </div>
          ) : (
            /* Monaco Editor Frame */
            <div className="flex-1 flex overflow-hidden min-h-0">
            <div className={`flex-1 flex flex-col overflow-hidden ${showLivePreview ? 'w-1/2 border-r border-slate-800' : 'w-full'}`}>
              <div className="flex-1 min-h-0">
                <Editor
                  height="100%"
                  language={editorLanguage}
                  theme={isDark ? 'vs-dark' : 'vs'}
                  path={activeTab ? `file:///${activeTab.id}.${editorLanguage === 'typescript' ? 'tsx' : editorLanguage === 'json' ? 'json' : 'sql'}` : undefined}
                  value={activeTab?.content || ''}
                  onChange={(value) => {
                    const newContent = value ?? '';
                    setTabs((prev) =>
                      prev.map((t) => {
                        if (t.id !== activeTabId) return t;
                        const saved = t.savedContent !== undefined ? t.savedContent : t.content;
                        const isDirty = newContent !== saved;
                        return { ...t, content: newContent, savedContent: saved, isDirty };
                      })
                    );
                  }}
                  onMount={handleEditorDidMount}
                  onValidate={(markers) => {
                    countMarkers(markers);
                  }}
                  options={{
                    fontSize: editorFontSize,
                    minimap: { enabled: showMinimap },
                    scrollBeyondLastLine: false,
                    automaticLayout: true,
                    wordWrap: 'on',
                    tabSize: editorTabSize,
                    suggestOnTriggerCharacters: true,
                  }}
                />
              </div>

              {/* Output Panel for SQL & Execution results */}
              {(activeTab?.type === 'sql' || activeTab?.type === 'table' || activeTab?.type === 'query' || activeTab?.type === 'report') &&
                queryResults.length > 0 && (
                  <div
                    className={`h-60 border-t flex flex-col ${
                      isDark ? 'border-[#333333] bg-[#181818]' : 'border-[#e5e5e5] bg-white'
                    }`}
                  >
                    <div
                      className={`flex flex-wrap items-center justify-between gap-2 px-3 py-1 border-b text-xs ${
                        isDark ? 'bg-[#252526] border-[#333333] text-slate-200' : 'bg-[#f3f3f3] border-[#e5e5e5] text-slate-800'
                      }`}
                    >
                      <div className="flex items-center gap-2 flex-wrap">
                        <Terminal className="w-3.5 h-3.5 text-blue-400" />
                        <span className="font-semibold">Terminal / SQL Output</span>
                        {queryResults.length > 1 && (
                          <div className="flex items-center gap-1 ml-1">
                            {queryResults.map((_, idx) => (
                              <button
                                key={idx}
                                type="button"
                                onClick={() => setActiveResultIndex(idx)}
                                className={`px-2 py-0.5 rounded text-[10px] font-mono transition cursor-pointer ${
                                  idx === activeResultIndex
                                    ? 'bg-blue-600 text-white font-semibold'
                                    : isDark
                                    ? 'bg-[#1e1e1e] text-slate-300 hover:bg-slate-700'
                                    : 'bg-white text-slate-700 border border-slate-300 hover:bg-slate-100'
                                }`}
                              >
                                Stmt {idx + 1}
                              </button>
                            ))}
                          </div>
                        )}
                      </div>
                      <button
                        onClick={() => setQueryResults([])}
                        className={`hover:text-red-400 p-0.5 rounded transition ${
                          isDark ? 'text-slate-400 hover:text-white' : 'text-slate-500 hover:text-slate-900'
                        }`}
                        title="Clear output"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    <div className="flex-1 min-h-0">
                      {currentResult.error ? (
                        <div className="p-4 text-xs font-mono text-red-400 bg-red-950/20 h-full overflow-auto">
                          <strong>Execution Error:</strong>
                          <p className="mt-1">{currentResult.error}</p>
                        </div>
                      ) : (
                        <QueryGrid
                          result={currentResult}
                          onOpenInSpreadsheet={handleIDEOpenSpreadsheet}
                          title={activeTab.title}
                          theme={theme}
                        />
                      )}
                    </div>
                  </div>
                )}
            </div>

            {/* Split Live Preview for Plugins */}
            {activeTab?.type === 'plugin' && showLivePreview && (
              <div
                className={`flex-1 flex flex-col border-l overflow-hidden ${
                  isDark ? 'bg-slate-900 border-slate-800' : 'bg-slate-50 border-slate-200'
                }`}
              >
                <div
                  className={`flex items-center justify-between px-4 py-2 border-b text-xs ${
                    isDark ? 'border-slate-800 bg-slate-950 text-white' : 'border-slate-200 bg-white text-slate-800'
                  }`}
                >
                  <span className="font-bold flex items-center gap-1.5">
                    <Eye className="w-3.5 h-3.5 text-blue-400" />
                    <span>Live Sandboxed Component Preview</span>
                  </span>
                  <button
                    onClick={() => setShowLivePreview(false)}
                    className={`hover:text-red-400 ${isDark ? 'text-slate-400' : 'text-slate-500'}`}
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
                <div className="flex-1 overflow-auto">
                  <PluginHost
                    code={debouncedPreviewCode || activeTab.content}
                    pluginName={activeTab.title}
                    pluginId={activeTab.pluginId || 'preview'}
                    theme={theme}
                    gawContext={gawContext}
                  />
                </div>
              </div>
            )}
          </div>
        )}
        </div>
      </div>

      {/* 4. THEME-ADAPTIVE IDE STATUS BAR */}
      {(() => {
        const isCodeEditorVisible = Boolean(activeTab && !isViewToggled);
        const hasH2File = Boolean(storageMeta.h2Provider && storageMeta.h2RelativePath);
        const hasLocalFile = Boolean(storageMeta.hasFileHandle);
        const isPersistedBacking = hasH2File || hasLocalFile;
        const sourceLabel = hasH2File
          ? formatProviderLabel(storageMeta.h2Provider)
          : hasLocalFile
          ? 'Local'
          : null;

        return (
          <div
            className={`flex items-center justify-between px-3 py-1 border-t text-[11px] font-sans select-text flex-shrink-0 z-20 transition-colors ${
              isDark
                ? 'bg-[#323233] text-slate-200 border-[#252526]'
                : 'bg-[#f3f3f3] text-slate-800 border-[#d4d4d4]'
            }`}
          >
            <div className="flex items-center gap-2.5 min-w-0">
              {/* Active Database File and Persistence Status */}
              <div
                className={`hidden sm:flex items-center gap-1.5 px-2 py-0.5 rounded border font-mono text-[10px] flex-shrink-0 ${
                  isDark
                    ? 'bg-[#252526] border-[#3c3c3c] text-slate-200'
                    : 'bg-white border-[#d4d4d4] text-slate-800'
                }`}
              >
                <HardDrive
                  className={`w-3 h-3 flex-shrink-0 ${
                    isDark ? 'text-sky-400' : 'text-blue-600'
                  }`}
                />
                <span
                  className="font-semibold truncate max-w-[140px] md:max-w-[220px]"
                  title={storageMeta.filePath || storageMeta.fileName || 'new_database.sqlite'}
                >
                  {storageMeta.fileName || 'new_database.sqlite'}
                </span>
                <span className={isDark ? 'text-slate-400' : 'text-slate-500'}>
                  ({((storageMeta.fileSize || 0) / 1024).toFixed(1)} KB)
                </span>
                {sourceLabel && (
                  <span className={isDark ? 'text-slate-400' : 'text-slate-500'}>
                    · {sourceLabel}
                  </span>
                )}

                {storageMeta.syncStatus === 'saving' ? (
                  <span
                    className={`inline-flex items-center gap-1 ml-1 font-semibold ${
                      isDark ? 'text-sky-300' : 'text-blue-700'
                    }`}
                    title="Saving database file..."
                  >
                    <span
                      className={`w-1.5 h-1.5 rounded-full animate-pulse ${
                        isDark ? 'bg-sky-400' : 'bg-blue-600'
                      }`}
                    />
                    <span>Saving...</span>
                  </span>
                ) : storageMeta.syncStatus === 'dirty' ? (
                  <button
                    type="button"
                    onClick={() => {
                      void handleDatabaseSave();
                    }}
                    className="inline-flex items-center gap-1 ml-1 px-1.5 py-0.2 rounded bg-red-600 hover:bg-red-500 text-white font-semibold transition cursor-pointer"
                    title="Unsaved database changes — click to flush modified tabs and save database file"
                  >
                    <span className="w-1.5 h-1.5 rounded-full bg-white animate-pulse" />
                    <span>Unsaved</span>
                  </button>
                ) : isPersistedBacking ? (
                  <span
                    className={`inline-flex items-center gap-1 ml-1 font-semibold ${
                      isDark ? 'text-emerald-400' : 'text-emerald-700'
                    }`}
                    title={`Saved to ${sourceLabel}${
                      hasH2File && storageMeta.h2AutoSaveEnabled ? ' (Auto-Save enabled)' : ''
                    }`}
                  >
                    <span
                      className={`w-1.5 h-1.5 rounded-full ${
                        isDark ? 'bg-emerald-400' : 'bg-emerald-600'
                      }`}
                    />
                    <span>Saved</span>
                  </span>
                ) : (
                  <span
                    className={`inline-flex items-center gap-1 ml-1 font-semibold ${
                      isDark ? 'text-sky-300' : 'text-blue-700'
                    }`}
                    title="Database is currently in browser memory only — use File → Save As to save to disk or Clockie H2"
                  >
                    <span
                      className={`w-1.5 h-1.5 rounded-full ${
                        isDark ? 'bg-sky-400' : 'bg-blue-600'
                      }`}
                    />
                    <span>In-Memory</span>
                  </span>
                )}
              </div>

              {/* Full name of currently-active item being edited */}
              {activeTab && (() => {
                const displayTitle = (activeTab.type === 'table' || activeTab.type === 'query' || activeTab.type === 'sql')
                  ? activeTab.title.replace(/\.sql$/i, '')
                  : activeTab.title;
                return (
                  <div
                    className={`flex items-center gap-1.5 px-2 py-0.5 rounded border font-mono text-[11px] min-w-0 ${
                      isDark
                        ? 'bg-[#252526] border-[#3c3c3c] text-slate-100'
                        : 'bg-white border-[#d4d4d4] text-slate-900'
                    }`}
                    title={`Active item: ${displayTitle}`}
                  >
                    {activeTab.type === 'plugin' ? (
                      <FileCode className={`w-3.5 h-3.5 flex-shrink-0 ${isDark ? 'text-emerald-400' : 'text-emerald-600'}`} />
                    ) : activeTab.type === 'table' ? (
                      <TableIcon className={`w-3.5 h-3.5 flex-shrink-0 ${isDark ? 'text-sky-400' : 'text-blue-600'}`} />
                    ) : activeTab.type === 'report' ? (
                      <FileText className={`w-3.5 h-3.5 flex-shrink-0 ${isDark ? 'text-emerald-400' : 'text-emerald-600'}`} />
                    ) : (
                      <Database className={`w-3.5 h-3.5 flex-shrink-0 ${isDark ? 'text-sky-400' : 'text-blue-600'}`} />
                    )}
                    {/* Full name without truncation */}
                    <span
                      className="font-semibold whitespace-nowrap overflow-x-auto max-w-[240px] sm:max-w-[380px] md:max-w-[500px] scrollbar-none"
                      title={displayTitle}
                    >
                      {displayTitle}
                    </span>
                    {/* Tab Saved / Unsaved Status (relative to in-memory SQLite DB) */}
                    {activeTab.isDirty ? (
                      <span
                        className={`inline-flex items-center gap-1 ml-1 font-bold text-[10px] flex-shrink-0 ${
                          isDark ? 'text-red-400' : 'text-red-600'
                        }`}
                        title="Unsaved changes in active tab"
                      >
                        <span className="w-1.5 h-1.5 rounded-full bg-red-500 animate-pulse" />
                        Unsaved
                      </span>
                    ) : (
                      <span
                        className={`inline-flex items-center gap-1 ml-1 text-[10px] flex-shrink-0 ${
                          isDark ? 'text-emerald-400' : 'text-emerald-700'
                        }`}
                        title="Tab saved"
                      >
                        <Check className="w-3 h-3" />
                        Saved
                      </span>
                    )}
                  </div>
                );
              })()}

              {/* Pending two-step chord prompt (e.g. Alt+N waiting for C/Q/T/V/R) */}
              {pendingChordPrefix && (
                <div className="flex items-center gap-1.5 px-2.5 py-0.5 rounded bg-emerald-700 border border-emerald-400/60 text-white font-mono text-[10px] font-semibold flex-shrink-0 shadow-xs">
                  <Keyboard className="w-3 h-3 text-emerald-200" />
                  <span>Chord: {pendingChordPrefix} — press next key (Esc to cancel)</span>
                </div>
              )}

              {/* Editor diagnostics count — shown only while Monaco code editor is visible */}
              {isCodeEditorVisible && (
                <button
                  type="button"
                  onClick={() => {
                    editorRef.current?.getAction('editor.action.marker.next')?.run();
                    editorRef.current?.focus();
                  }}
                  className={`hidden md:flex items-center gap-1.5 px-1.5 py-0.5 rounded transition cursor-pointer text-[11px] flex-shrink-0 ${
                    isDark ? 'hover:bg-[#3c3c3c]' : 'hover:bg-slate-200'
                  }`}
                  title="Click to jump to next diagnostic error/warning in active file"
                >
                  <span
                    className={`flex items-center gap-1 ${
                      markerStats.errors > 0
                        ? isDark
                          ? 'text-red-400 font-bold'
                          : 'text-red-600 font-bold'
                        : isDark
                        ? 'text-slate-400'
                        : 'text-slate-600'
                    }`}
                  >
                    <AlertCircle
                      className={`w-3.5 h-3.5 ${
                        markerStats.errors > 0
                          ? isDark
                            ? 'text-red-400'
                            : 'text-red-600'
                          : isDark
                          ? 'text-slate-400'
                          : 'text-slate-500'
                      }`}
                    />
                    {markerStats.errors} {markerStats.errors === 1 ? 'error' : 'errors'}
                  </span>
                  <span className={isDark ? 'text-slate-500' : 'text-slate-400'}>,</span>
                  <span
                    className={`flex items-center gap-1 ${
                      markerStats.warnings > 0
                        ? isDark
                          ? 'text-sky-400 font-bold'
                          : 'text-blue-700 font-bold'
                        : isDark
                        ? 'text-slate-400'
                        : 'text-slate-600'
                    }`}
                  >
                    <AlertTriangle
                      className={`w-3.5 h-3.5 ${
                        markerStats.warnings > 0
                          ? isDark
                            ? 'text-sky-400'
                            : 'text-blue-700'
                          : isDark
                          ? 'text-slate-400'
                          : 'text-slate-500'
                      }`}
                    />
                    {markerStats.warnings} {markerStats.warnings === 1 ? 'warning' : 'warnings'}
                  </span>
                </button>
              )}
            </div>

            {/* Editor-only status items on the right — hidden when viewing alternate/live panels */}
            {isCodeEditorVisible && (
              <div
                className={`flex items-center gap-3 sm:gap-4 flex-shrink-0 ${
                  isDark ? 'text-slate-300' : 'text-slate-700'
                }`}
              >
                <button
                  type="button"
                  onClick={handleFormatDocument}
                  className={`flex items-center gap-1 px-1.5 py-0.5 rounded transition cursor-pointer ${
                    isDark
                      ? 'hover:bg-[#3c3c3c] hover:text-sky-300'
                      : 'hover:bg-slate-200 hover:text-blue-700'
                  }`}
                  title="Click to format document with Prettier"
                >
                  <Sparkles className={`w-3 h-3 ${isDark ? 'text-sky-400' : 'text-blue-600'}`} />
                  <span className="hidden sm:inline">Prettier: ✓</span>
                </button>

                <span>
                  Ln {cursorPos.line}, Col {cursorPos.col}
                </span>
                <span className="hidden sm:inline">Spaces: {editorTabSize}</span>
              </div>
            )}
          </div>
        );
      })()}

      {/* 5. MONACO IDE COMMAND PALETTE OVERLAY (Ctrl+Shift+P) */}
      {showCommandPalette && (
        <div
          onClick={handleCloseCommandPalette}
          className="fixed inset-0 z-50 flex items-start justify-center pt-16 bg-black/60 backdrop-blur-xs select-text"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className={`w-full max-w-xl rounded-lg shadow-2xl overflow-hidden flex flex-col text-xs border ${
              isDark
                ? 'bg-[#252526] border-[#454545] text-slate-200'
                : 'bg-white border-[#d4d4d4] text-slate-800'
            }`}
          >
            <div
              className={`p-2 border-b ${
                isDark ? 'border-[#3c3c3c] bg-[#1e1e1e]' : 'border-[#e5e5e5] bg-[#fafafa]'
              }`}
            >
              <input
                type="text"
                autoFocus
                placeholder="> Type a command or file name... (Esc to return to editor)"
                value={commandPaletteQuery}
                onChange={(e) => setCommandPaletteQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Escape') {
                    e.preventDefault();
                    handleCloseCommandPalette();
                    return;
                  }
                  if (e.key === 'ArrowDown') {
                    e.preventDefault();
                    setPaletteSelectedIndex((prev) =>
                      commandPaletteItems.length > 0 ? (prev + 1) % commandPaletteItems.length : 0
                    );
                    return;
                  }
                  if (e.key === 'ArrowUp') {
                    e.preventDefault();
                    setPaletteSelectedIndex((prev) =>
                      commandPaletteItems.length > 0
                        ? (prev - 1 + commandPaletteItems.length) % commandPaletteItems.length
                        : 0
                    );
                    return;
                  }
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    const selected = commandPaletteItems[paletteSelectedIndex];
                    if (selected) {
                      selected.action();
                      handleCloseCommandPalette();
                    }
                    return;
                  }
                }}
                className={`w-full px-3 py-1.5 rounded text-xs focus:outline-none border ${
                  isDark
                    ? 'bg-[#3c3c3c] border-[#555] text-white placeholder-slate-400'
                    : 'bg-white border-[#ccc] text-slate-900 placeholder-slate-500'
                }`}
              />
            </div>
            <div
              className={`max-h-80 overflow-y-auto p-1 divide-y ${
                isDark ? 'divide-[#333]' : 'divide-[#f0f0f0]'
              }`}
            >
              {commandPaletteItems.map((cmd, idx) => (
                <button
                  key={cmd.id}
                  onClick={() => {
                    cmd.action();
                    handleCloseCommandPalette();
                  }}
                  onMouseEnter={() => setPaletteSelectedIndex(idx)}
                  className={`w-full flex items-center justify-between px-3 py-2 text-left transition group ${
                    idx === paletteSelectedIndex
                      ? isDark
                        ? 'bg-[#094771] text-white font-medium'
                        : 'bg-[#e8f0fe] text-blue-900 font-medium'
                      : isDark
                      ? 'hover:bg-[#2a2d2e] text-slate-200'
                      : 'hover:bg-[#f5f5f5] text-slate-800'
                  }`}
                >
                  <span className="truncate">{cmd.title}</span>
                  {cmd.shortcut && (
                    <kbd
                      className={`px-1.5 py-0.5 rounded text-[10px] font-mono border ${
                        idx === paletteSelectedIndex
                          ? isDark
                            ? 'bg-[#005a9e] border-[#007acc] text-white'
                            : 'bg-blue-100 border-blue-300 text-blue-900'
                          : isDark
                          ? 'bg-[#333] border-[#444] text-slate-300'
                          : 'bg-slate-100 border-slate-300 text-slate-600'
                      }`}
                    >
                      {cmd.shortcut}
                    </kbd>
                  )}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* 6. ABOUT GAWKYY IDE MODAL */}
      {showAboutModal && (
        <div
          onClick={() => {
            setShowAboutModal(false);
            setTimeout(() => editorRef.current?.focus(), 10);
          }}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs select-text"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className={`w-full max-w-md rounded-xl p-6 shadow-2xl border ${
              isDark
                ? 'bg-[#252526] border-[#454545] text-slate-200'
                : 'bg-white border-[#d4d4d4] text-slate-800'
            }`}
          >
            <div className="flex items-center gap-3 mb-4">
              <div className="p-2.5 rounded-xl bg-blue-600/20 text-blue-400 border border-blue-500/30">
                <Code2 className="w-6 h-6" />
              </div>
              <div>
                <h3 className="text-base font-bold">Gawkyy IDE Studio</h3>
                <p className={`text-xs ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                  Monaco IDE In-Browser Environment
                </p>
              </div>
            </div>

            <div className={`space-y-2 text-xs mb-6 ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>
              <p>
                <strong>Version</strong>: 1.56 (Gawkyy Studio Edition)
              </p>
              <p>
                <strong>Component API</strong>: gaw.d.ts v{gawContext.apiVersion || '1.0.1'}
              </p>
              <p>
                <strong>Editor Engine</strong>: Monaco IDE (Browser-based code editor engine)
              </p>
              <p>
                <strong>Database Engine</strong>: SQLite WebAssembly via sql.js
              </p>
              <p>
                <strong>Component Transpiler</strong>: Sucrase TSX / React 19 in-browser compiler
              </p>
              <p>
                <strong>Code Formatter</strong>: Prettier In-Browser Standalone Formatter
              </p>
              <p>
                <strong>Theme Integration</strong>: Linked with Gawkyy application theme ({theme})
              </p>
            </div>

            <div className="flex justify-end gap-2">
              <button
                onClick={() => {
                  setShowAboutModal(false);
                  setTimeout(() => editorRef.current?.focus(), 10);
                }}
                className="px-4 py-1.5 rounded bg-blue-600 hover:bg-blue-500 text-white font-semibold text-xs shadow transition active:scale-95 cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 7. TYPE-AWARE RENAME & SAVE AS DIALOG */}
      {objectDialogState && (
        <ObjectNameDialog
          isOpen={true}
          mode={objectDialogState.mode}
          objectType={objectDialogState.target.kind}
          sourceName={objectDialogState.target.name}
          isSourceSystem={objectDialogState.target.isSystem}
          initialName={objectDialogState.initialName}
          initialDescription={objectDialogState.initialDescription}
          defaultCopyData={true}
          references={objectDialogState.references}
          isDark={isDark}
          validateName={validateDialogName}
          onCancel={() => {
            setObjectDialogState(null);
            setTimeout(() => editorRef.current?.focus(), 10);
          }}
          onConfirm={handleConfirmObjectDialog}
        />
      )}

      {/* 8. WORKSPACE EXPLORER RIGHT-CLICK CONTEXT MENU */}
      {explorerContextMenu && (
        <ExplorerContextMenu
          x={explorerContextMenu.x}
          y={explorerContextMenu.y}
          headerLabel={explorerContextMenu.headerLabel}
          headerSublabel={explorerContextMenu.headerSublabel}
          items={explorerContextMenu.items}
          isDark={isDark}
          onClose={() => setExplorerContextMenu(null)}
        />
      )}

      {/* 9. CLOCKIE H2 BRIDGE INTERACTIONS LOG MODAL (Bridge -> Show Interactions Log) */}
      {showBridgeLogModal && (
        <BridgeInteractionsModal
          isDark={isDark}
          onClose={() => {
            setShowBridgeLogModal(false);
            setTimeout(() => editorRef.current?.focus(), 10);
          }}
        />
      )}

      {/* 10. DIRTY TAB CLOSE CONFIRMATION MODAL (Save & Close / Discard Changes / Cancel) */}
      {pendingCloseTabs && (
        <div
          onClick={() => setPendingCloseTabs(null)}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs select-text"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
            aria-label="Unsaved Tab Changes"
            className={`w-full max-w-md rounded-xl p-6 shadow-2xl border select-text ${
              isDark
                ? 'bg-[#252526] border-[#454545] text-slate-200'
                : 'bg-white border-[#d4d4d4] text-slate-800'
            }`}
          >
            <div className="flex items-start gap-3 mb-4">
              <div
                className={`p-2.5 rounded-xl border flex items-center justify-center flex-shrink-0 ${
                  isDark
                    ? 'bg-red-950/50 text-red-400 border-red-500/35'
                    : 'bg-red-50 text-red-600 border-red-200'
                }`}
              >
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <h3 className="text-base font-bold leading-snug">
                  {pendingCloseTabs.mode === 'single'
                    ? 'Save changes before closing?'
                    : 'Save modified tabs before closing all?'}
                </h3>
                <p className={`text-xs mt-1 leading-relaxed ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
                  {pendingCloseTabs.mode === 'single' ? (
                    <>
                      <strong className={isDark ? 'text-slate-100' : 'text-slate-900'}>
                        {pendingCloseTabs.tabTitle}
                      </strong>{' '}
                      has unsaved edits. Closing without saving will discard those changes.
                    </>
                  ) : (
                    <>
                      {pendingCloseTabs.dirtyCount}{' '}
                      {pendingCloseTabs.dirtyCount === 1 ? 'open tab has' : 'open tabs have'}{' '}
                      unsaved edits. Choose whether to save them to SQLite before closing all tabs.
                    </>
                  )}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => {
                  setPendingCloseTabs(null);
                  setTimeout(() => editorRef.current?.focus(), 10);
                }}
                className={`px-3.5 py-1.5 rounded text-xs font-medium transition cursor-pointer ${
                  isDark
                    ? 'hover:bg-slate-700 text-slate-300'
                    : 'hover:bg-slate-200 text-slate-700'
                }`}
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  const target = pendingCloseTabs;
                  setPendingCloseTabs(null);
                  if (target.mode === 'single') {
                    forceCloseTab(target.tabId, true);
                  } else {
                    forceCloseAllTabs(true);
                  }
                }}
                className="px-3.5 py-1.5 rounded bg-red-600 hover:bg-red-500 text-white font-semibold text-xs shadow transition active:scale-95 cursor-pointer"
              >
                {pendingCloseTabs.mode === 'single' ? 'Discard Changes' : 'Discard All & Close'}
              </button>
              <button
                type="button"
                onClick={async () => {
                  const target = pendingCloseTabs;
                  setPendingCloseTabs(null);
                  if (target.mode === 'single') {
                    const saved = await handleSaveSpecificTabRef.current(target.tabId);
                    if (saved) {
                      forceCloseTab(target.tabId, true);
                    }
                  } else {
                    await saveDirtyTabsRef.current?.();
                    const stillDirty = tabsRef.current.filter((t) => isTabDirtyLive(t));
                    if (stillDirty.length === 0) {
                      forceCloseAllTabs(true);
                    } else {
                      // Close every clean tab and keep only tabs that could not be saved
                      const dirtyIds = new Set(stillDirty.map((t) => t.id));
                      tabsRef.current
                        .filter((t) => !dirtyIds.has(t.id))
                        .forEach((t) => forceCloseTab(t.id, true));
                    }
                  }
                }}
                className="px-4 py-1.5 rounded bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-xs shadow transition active:scale-95 cursor-pointer"
              >
                {pendingCloseTabs.mode === 'single' ? 'Save & Close' : 'Save All & Close'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
