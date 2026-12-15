/**
 * Official Documentation:
 * - React Hooks (useState, useEffect, useCallback, useMemo, useRef): https://react.dev/reference/react
 * - TypeScript Discriminated Unions: https://www.typescriptlang.org/docs/handbook/2/narrowing.html#discriminated-unions
 * - Lucide React Icons: https://lucide.dev/guide/packages/lucide-react
 * - Tailwind CSS Styling: https://tailwindcss.com/docs
 */
import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import {
  Folder,
  FileText,
  Cloud,
  HardDrive,
  RefreshCw,
  ChevronRight,
  ArrowUp,
  Search,
  X,
  FolderPlus,
  AlertCircle,
  Check,
  WifiOff,
  Loader2,
  Save,
  FolderOpen,
} from 'lucide-react';
import { H2BridgeEngine, formatProviderLabel } from '../engine/h2Bridge';
import {
  H2BridgeState,
  H2Provider,
  H2PickFileOptions,
  H2PickedFile,
  H2PickSaveFileOptions,
  H2PickedSaveTarget,
} from '../types/storage';

// Discriminated union describing either an Open ("pickFile") or Save ("pickSaveFile") modal request
export type H2FilePickerRequest =
  | {
      mode: 'open';
      options: H2PickFileOptions;
      resolve: (result: H2PickedFile | null) => void;
    }
  | {
      mode: 'save';
      options: H2PickSaveFileOptions;
      resolve: (result: H2PickedSaveTarget | null) => void;
    };

interface H2FilePickerModalProps {
  request: H2FilePickerRequest;
  theme: 'vs-dark' | 'vs-light';
  onClose: () => void;
}

// Normalized representation of a single folder or file returned by Clockie H2 listFolder
interface NormalizedEntry {
  name: string;
  isFolder: boolean;
  relativePath: string;
  fileId?: string;
  folderId?: string;
  sizeBytes?: number;
  modifiedMs?: number;
  revision?: string;
  mimeType?: string;
}

// Single breadcrumb entry representing one folder level in the current navigation path
interface BreadcrumbStep {
  name: string;
  path: string;
  folderId?: string;
}

const PROVIDER_ORDER: H2Provider[] = ['pcloud', 'gdrive', 'dropbox', 'local'];

// In-memory cache of the most recent drive and folder visited so subsequent picker calls reopen conveniently
let lastVisitedLocation: {
  provider: H2Provider;
  path: string;
  folderId?: string;
} | null = null;

/**
 * Normalizes a relative path by stripping leading/trailing slashes and collapsing duplicates.
 */
function normalizeRelativePath(raw?: string): string {
  if (!raw) return '';
  return raw
    .replace(/\\/g, '/')
    .replace(/^\/+|\/+$/g, '')
    .replace(/\/{2,}/g, '/');
}

/**
 * Normalizes an extensions array (e.g. ['xml', '.KMY']) into deduplicated lowercase dot-prefixed extensions.
 */
function normalizeExtensions(extensions?: string[]): string[] {
  if (!Array.isArray(extensions)) return [];
  const seen = new Set<string>();
  const result: string[] = [];
  for (const raw of extensions) {
    const cleaned = String(raw || '').trim().toLowerCase();
    if (!cleaned) continue;
    const withDot = cleaned.startsWith('.') ? cleaned : `.${cleaned}`;
    if (!seen.has(withDot)) {
      seen.add(withDot);
      result.push(withDot);
    }
  }
  return result;
}

/**
 * Resiliently determines whether a raw Clockie H2 listFolder / tree entry represents a folder.
 * Handles all known Clockie H2 v1.6 and cloud-provider shapes (pCloud, Google Drive, Dropbox, Local):
 * - Explicit type/itemType/kind/entryType strings ('folder', 'directory', 'dir')
 * - Boolean flags (isFolder, isDirectory, isDir)
 * - Google Drive folder MIME type ('application/vnd.google-apps.folder')
 * - Structural hints (folderId without fileId, or children array) when not explicitly typed as 'file'
 */
function isH2FolderNode(node: any): boolean {
  if (!node || typeof node !== 'object') return false;

  const typeCandidates = [node.type, node.itemType, node.kind, node.entryType]
    .filter((v): v is string => typeof v === 'string')
    .map((v) => v.trim().toLowerCase());

  if (typeCandidates.some((t) => t === 'folder' || t === 'directory' || t === 'dir')) {
    return true;
  }

  if (node.isFolder === true || node.isDirectory === true || node.isDir === true) {
    return true;
  }

  if (typeof node.mimeType === 'string' && node.mimeType.trim().toLowerCase() === 'application/vnd.google-apps.folder') {
    return true;
  }

  const explicitlyFile = typeCandidates.includes('file') || node.isFile === true;
  if (!explicitlyFile) {
    if (node.folderId && !node.fileId) return true;
    if (Array.isArray(node.children)) return true;
  }

  return false;
}

/**
 * Extracts and normalizes file/folder nodes from any Clockie H2 listFolder / tree response shape.
 */
function parseListFolderResponse(res: any, currentPath: string): NormalizedEntry[] {
  const rawChildren: any[] = Array.isArray(res?.nodes)
    ? res.nodes
    : Array.isArray(res?.tree?.children)
    ? res.tree.children
    : Array.isArray(res?.children)
    ? res.children
    : Array.isArray(res?.entries)
    ? res.entries
    : Array.isArray(res?.items)
    ? res.items
    : [];

  return rawChildren
    .filter((node) => node && typeof node.name === 'string' && node.name.length > 0)
    .map((node) => {
      const isFolder = isH2FolderNode(node);
      const fallbackPath = currentPath ? `${currentPath}/${node.name}` : node.name;
      const relativePath = normalizeRelativePath(node.relativePath || node.path || fallbackPath);
      const sizeValue = typeof node.sizeBytes === 'number'
        ? node.sizeBytes
        : typeof node.size === 'number'
        ? node.size
        : undefined;
      const modifiedValue = typeof node.modifiedMs === 'number'
        ? node.modifiedMs
        : typeof node.mtimeMs === 'number'
        ? node.mtimeMs
        : typeof node.modifiedAt === 'number'
        ? node.modifiedAt
        : undefined;

      return {
        name: node.name,
        isFolder,
        relativePath,
        fileId: !isFolder ? node.fileId || node.id || undefined : undefined,
        folderId: isFolder ? node.folderId || node.id || undefined : undefined,
        sizeBytes: sizeValue,
        modifiedMs: modifiedValue,
        revision: typeof node.revision === 'string' ? node.revision : undefined,
        mimeType: typeof node.mimeType === 'string' ? node.mimeType : undefined,
      };
    })
    .sort((a, b) => {
      // List folders before files, then alphabetically (case-insensitive)
      if (a.isFolder !== b.isFolder) return a.isFolder ? -1 : 1;
      return a.name.localeCompare(b.name, undefined, { sensitivity: 'base' });
    });
}

/**
 * Formats byte counts into readable units (B, KB, MB, GB) for the file list.
 */
function formatFileSize(bytes?: number): string {
  if (bytes === undefined || bytes === null || Number.isNaN(bytes)) return '—';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}

/**
 * Formats an epoch millisecond timestamp into a compact local date/time string.
 */
function formatModifiedDate(ms?: number): string {
  if (!ms || Number.isNaN(ms)) return '—';
  try {
    return new Date(ms).toLocaleString(undefined, {
      year: 'numeric',
      month: 'short',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return '—';
  }
}

/**
 * Chooses the best initial drive provider based on explicit caller option, last visited folder,
 * active Gawkyy database file, launched scope, or the first connected drive.
 */
function pickInitialProvider(
  state: H2BridgeState,
  requestedProvider?: H2Provider
): H2Provider | null {
  const isConnected = (p?: H2Provider | null): p is H2Provider =>
    Boolean(p && state.drives?.[p]?.connected);

  if (isConnected(requestedProvider)) return requestedProvider;
  if (isConnected(lastVisitedLocation?.provider)) return lastVisitedLocation!.provider;
  if (isConnected(state.activeFile?.provider)) return state.activeFile!.provider;
  if (isConnected(state.launchedScope?.provider)) return state.launchedScope!.provider;

  for (const p of PROVIDER_ORDER) {
    if (isConnected(p)) return p;
  }
  return null;
}

export const H2FilePickerModal: React.FC<H2FilePickerModalProps> = ({
  request,
  theme,
  onClose,
}) => {
  const isDark = theme === 'vs-dark';
  const isSaveMode = request.mode === 'save';
  const engine = useMemo(() => H2BridgeEngine.getInstance(), []);

  // Normalized extension filter list (e.g. ['.xml', '.kmy'] or ['.csv'])
  const normalizedExtensions = useMemo(
    () => normalizeExtensions(request.options.extensions),
    [request.options.extensions]
  );

  // Live Clockie H2 connection state
  const [bridgeState, setBridgeState] = useState<H2BridgeState>(() => engine.getState());
  const [connecting, setConnecting] = useState(false);

  // Connected providers derived from live bridge state
  const connectedProviders = useMemo(
    () => PROVIDER_ORDER.filter((p) => Boolean(bridgeState.drives?.[p]?.connected)),
    [bridgeState.drives]
  );

  // Active drive and breadcrumb navigation stack (index 0 is always drive root)
  const [activeProvider, setActiveProvider] = useState<H2Provider | null>(() =>
    pickInitialProvider(engine.getState(), request.options.initialProvider)
  );
  const [breadcrumbs, setBreadcrumbs] = useState<BreadcrumbStep[]>([
    { name: 'Root', path: '', folderId: undefined },
  ]);

  // Folder contents, loading state, and user-facing error or info banners
  const [entries, setEntries] = useState<NormalizedEntry[]>([]);
  const [loadingFolder, setLoadingFolder] = useState(false);
  const [folderError, setFolderError] = useState<string | null>(null);
  const [infoBanner, setInfoBanner] = useState<string | null>(null);

  // Search filter and "Show all files" toggle for extension filtering
  const [searchQuery, setSearchQuery] = useState('');
  const [showAllFiles, setShowAllFiles] = useState(false);

  // Open mode selection state and single-click folder highlight state (for Enter-to-open)
  const [selectedFile, setSelectedFile] = useState<NormalizedEntry | null>(null);
  const [highlightedFolder, setHighlightedFolder] = useState<NormalizedEntry | null>(null);

  // Save mode filename input, overwrite confirmation, and inline New folder creation state
  const [fileNameInput, setFileNameInput] = useState<string>(() =>
    request.mode === 'save' ? request.options.defaultFileName || '' : ''
  );
  const [saveValidationError, setSaveValidationError] = useState<string | null>(null);
  const [pendingOverwrite, setPendingOverwrite] = useState<{
    fileName: string;
    existing: NormalizedEntry;
  } | null>(null);

  const [creatingFolder, setCreatingFolder] = useState(false);
  const [newFolderName, setNewFolderName] = useState('');
  const [creatingFolderBusy, setCreatingFolderBusy] = useState(false);

  // Ref to discard out-of-order listFolder responses when switching folders rapidly
  const loadSeqRef = useRef(0);
  // Ref ensuring the promise is resolved exactly once even on double clicks or Escape
  const resolvedRef = useRef(false);
  // Tracks whether initial folder positioning has run for the current connected session
  const initializedNavRef = useRef(false);

  // Reset per-request lifecycle guards whenever a fresh open/save request is supplied
  useEffect(() => {
    initializedNavRef.current = false;
    resolvedRef.current = false;
    setPendingOverwrite(null);
    setCreatingFolder(false);
    setSaveValidationError(null);
    setInfoBanner(null);
    setSelectedFile(null);
    setHighlightedFolder(null);
    setFileNameInput(request.mode === 'save' ? request.options.defaultFileName || '' : '');
  }, [request]);

  const currentStep = breadcrumbs[breadcrumbs.length - 1] || {
    name: 'Root',
    path: '',
    folderId: undefined,
  };

  // Subscribe to live Clockie H2 bridge state updates
  useEffect(() => {
    const unsub = engine.subscribe((next) => {
      setBridgeState(next);
    });
    return () => unsub();
  }, [engine]);

  // Auto-select a connected provider if the user connects while the modal is open
  useEffect(() => {
    if (bridgeState.status !== 'connected') return;
    if (!activeProvider || !bridgeState.drives?.[activeProvider]?.connected) {
      const nextProvider = pickInitialProvider(bridgeState, request.options.initialProvider);
      if (nextProvider) {
        setActiveProvider(nextProvider);
      }
    }
  }, [bridgeState, activeProvider, request.options.initialProvider]);

  /**
   * Loads the immediate children of a folder on the specified drive provider.
   */
  const loadFolder = useCallback(
    async (provider: H2Provider, path: string, folderId?: string) => {
      const seq = ++loadSeqRef.current;
      setLoadingFolder(true);
      setFolderError(null);
      setSelectedFile(null);
      setHighlightedFolder(null);
      setPendingOverwrite(null);

      try {
        const res = await engine.getClient().listFolder({
          provider,
          driveRoot: true,
          basePath: path || '',
          baseFolderId: folderId || undefined,
          maxDepth: 1,
        });

        if (seq !== loadSeqRef.current) return;
        const parsed = parseListFolderResponse(res, path);
        setEntries(parsed);
        lastVisitedLocation = { provider, path, folderId };
      } catch (err: any) {
        if (seq !== loadSeqRef.current) return;
        setEntries([]);
        setFolderError(err?.message || 'Unable to list folder contents.');
      } finally {
        if (seq === loadSeqRef.current) {
          setLoadingFolder(false);
        }
      }
    },
    [engine]
  );

  /**
   * Navigates to the requested initialPath / initialFolderId (or remembered folder) once connected.
   * For Google Drive where only initialPath was provided without initialFolderId, walks segments from root.
   */
  useEffect(() => {
    if (bridgeState.status !== 'connected' || !activeProvider) return;
    if (initializedNavRef.current) return;
    initializedNavRef.current = true;

    const opts = request.options;
    const useExplicitStart =
      opts.initialProvider !== undefined ||
      opts.initialPath !== undefined ||
      opts.initialFolderId !== undefined;

    const rawStartPath = useExplicitStart
      ? opts.initialPath
      : lastVisitedLocation?.provider === activeProvider
      ? lastVisitedLocation.path
      : '';
    const startFolderId = useExplicitStart
      ? opts.initialFolderId
      : lastVisitedLocation?.provider === activeProvider
      ? lastVisitedLocation.folderId
      : undefined;

    const cleanedPath = normalizeRelativePath(rawStartPath);

    const openInitialFolder = async () => {
      // Case 1: Root folder
      if (!cleanedPath && !startFolderId) {
        const rootStack: BreadcrumbStep[] = [{ name: 'Root', path: '', folderId: undefined }];
        setBreadcrumbs(rootStack);
        await loadFolder(activeProvider, '', undefined);
        return;
      }

      // Case 2: Explicit folderId supplied (works directly for Google Drive and all providers)
      if (startFolderId) {
        const segments = cleanedPath ? cleanedPath.split('/') : ['Folder'];
        const stack: BreadcrumbStep[] = [{ name: 'Root', path: '', folderId: undefined }];
        let accum = '';
        segments.forEach((seg, idx) => {
          accum = accum ? `${accum}/${seg}` : seg;
          stack.push({
            name: seg,
            path: cleanedPath ? accum : '',
            folderId: idx === segments.length - 1 ? startFolderId : undefined,
          });
        });
        setBreadcrumbs(stack);
        await loadFolder(activeProvider, cleanedPath, startFolderId);
        return;
      }

      // Case 3: Google Drive with path only — walk folder segments from root to resolve folderIds
      if (activeProvider === 'gdrive' && cleanedPath) {
        const seq = ++loadSeqRef.current;
        setLoadingFolder(true);
        setFolderError(null);
        const segments = cleanedPath.split('/');
        const stack: BreadcrumbStep[] = [{ name: 'Root', path: '', folderId: undefined }];
        let walkPath = '';
        let walkFolderId: string | undefined = undefined;
        let unresolved = false;

        try {
          for (const segment of segments) {
            const res = await engine.getClient().listFolder({
              provider: activeProvider,
              driveRoot: true,
              basePath: walkPath,
              baseFolderId: walkFolderId,
              maxDepth: 1,
            });
            if (seq !== loadSeqRef.current) return;
            const list = parseListFolderResponse(res, walkPath);
            const match = list.find(
              (item) => item.isFolder && item.name.toLowerCase() === segment.toLowerCase()
            );
            if (!match) {
              unresolved = true;
              setBreadcrumbs(stack);
              setEntries(list);
              setInfoBanner(`Initial folder "${cleanedPath}" was not found; showing closest parent folder.`);
              setLoadingFolder(false);
              return;
            }
            walkPath = match.relativePath;
            walkFolderId = match.folderId;
            stack.push({ name: match.name, path: walkPath, folderId: walkFolderId });
          }

          if (!unresolved && seq === loadSeqRef.current) {
            setBreadcrumbs(stack);
            await loadFolder(activeProvider, walkPath, walkFolderId);
          }
        } catch {
          if (seq === loadSeqRef.current) {
            setBreadcrumbs([{ name: 'Root', path: '', folderId: undefined }]);
            await loadFolder(activeProvider, '', undefined);
          }
        }
        return;
      }

      // Case 4: Path-based drives (pCloud, Dropbox, Local) — navigate directly and fall back to root if missing
      const segments = cleanedPath.split('/');
      const stack: BreadcrumbStep[] = [{ name: 'Root', path: '', folderId: undefined }];
      let accum = '';
      segments.forEach((seg) => {
        accum = accum ? `${accum}/${seg}` : seg;
        stack.push({ name: seg, path: accum, folderId: undefined });
      });
      setBreadcrumbs(stack);

      const seq = ++loadSeqRef.current;
      setLoadingFolder(true);
      setFolderError(null);
      try {
        const res = await engine.getClient().listFolder({
          provider: activeProvider,
          driveRoot: true,
          basePath: cleanedPath,
          maxDepth: 1,
        });
        if (seq !== loadSeqRef.current) return;
        setEntries(parseListFolderResponse(res, cleanedPath));
        lastVisitedLocation = { provider: activeProvider, path: cleanedPath };
        setLoadingFolder(false);
      } catch {
        if (seq !== loadSeqRef.current) return;
        setInfoBanner(`Initial folder "${cleanedPath}" could not be opened; showing drive root.`);
        setBreadcrumbs([{ name: 'Root', path: '', folderId: undefined }]);
        await loadFolder(activeProvider, '', undefined);
      }
    };

    openInitialFolder();
  }, [bridgeState.status, activeProvider, request.options, engine, loadFolder]);

  // Helper to resolve once and close the modal
  const finishWithCancel = useCallback(() => {
    if (resolvedRef.current) return;
    resolvedRef.current = true;
    request.resolve(null);
    onClose();
  }, [request, onClose]);

  // Switch active cloud drive and reset breadcrumbs to that drive's root
  const handleSwitchProvider = (provider: H2Provider) => {
    if (provider === activeProvider) return;
    setInfoBanner(null);
    setSaveValidationError(null);
    setPendingOverwrite(null);
    setCreatingFolder(false);
    setActiveProvider(provider);
    const rootStack: BreadcrumbStep[] = [{ name: 'Root', path: '', folderId: undefined }];
    setBreadcrumbs(rootStack);
    loadFolder(provider, '', undefined);
  };

  // Enter a child folder (memoized with fresh breadcrumbs & activeProvider to prevent stale closures)
  const handleOpenFolder = useCallback(
    (folder: NormalizedEntry) => {
      if (!activeProvider) return;
      setInfoBanner(null);
      setSaveValidationError(null);
      setPendingOverwrite(null);
      setCreatingFolder(false);
      const nextStack: BreadcrumbStep[] = [
        ...breadcrumbs,
        { name: folder.name, path: folder.relativePath, folderId: folder.folderId },
      ];
      setBreadcrumbs(nextStack);
      loadFolder(activeProvider, folder.relativePath, folder.folderId);
    },
    [activeProvider, breadcrumbs, loadFolder]
  );

  // Jump to any ancestor folder via breadcrumb bar or Up button
  const handleJumpBreadcrumb = (index: number) => {
    if (!activeProvider || index < 0 || index >= breadcrumbs.length) return;
    setInfoBanner(null);
    setSaveValidationError(null);
    setPendingOverwrite(null);
    setCreatingFolder(false);
    const target = breadcrumbs[index];
    setBreadcrumbs(breadcrumbs.slice(0, index + 1));
    loadFolder(activeProvider, target.path, target.folderId);
  };

  const handleGoUp = () => {
    if (breadcrumbs.length <= 1) return;
    handleJumpBreadcrumb(breadcrumbs.length - 2);
  };

  const handleRefresh = () => {
    if (!activeProvider) return;
    setInfoBanner(null);
    loadFolder(activeProvider, currentStep.path, currentStep.folderId);
  };

  // Attempt to connect or reconnect to the Clockie H2 extension directly from the modal
  const handleReconnect = async () => {
    setConnecting(true);
    setFolderError(null);
    try {
      await engine.reconnect();
      initializedNavRef.current = false;
    } catch (err: any) {
      setFolderError(err?.message || 'Unable to connect to Clockie H2.');
    } finally {
      setConnecting(false);
    }
  };

  // Create a new subfolder inside the current directory (Save mode)
  const handleCreateFolder = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!activeProvider) return;
    const trimmed = newFolderName.trim();
    if (!trimmed) return;
    if (trimmed.includes('/') || trimmed.includes('\\')) {
      setFolderError('Folder names cannot contain slashes (/ or \\).');
      return;
    }

    setCreatingFolderBusy(true);
    setFolderError(null);
    try {
      const targetRelativePath = currentStep.path ? `${currentStep.path}/${trimmed}` : trimmed;
      await engine.getClient().createFolder({
        provider: activeProvider,
        driveRoot: true,
        parentRelativePath: currentStep.path || '',
        parentFolderId: currentStep.folderId || undefined,
        relativePath: targetRelativePath,
        folderName: trimmed,
      });
      setNewFolderName('');
      setCreatingFolder(false);
      await loadFolder(activeProvider, currentStep.path, currentStep.folderId);
    } catch (err: any) {
      setFolderError(err?.message || `Failed to create folder "${trimmed}".`);
    } finally {
      setCreatingFolderBusy(false);
    }
  };

  // Confirm an Open-mode file selection and resolve H2PickedFile
  const confirmOpenSelection = useCallback(
    (file: NormalizedEntry) => {
      if (request.mode !== 'open' || !activeProvider || resolvedRef.current) return;
      resolvedRef.current = true;
      lastVisitedLocation = {
        provider: activeProvider,
        path: currentStep.path,
        folderId: currentStep.folderId,
      };
      request.resolve({
        provider: activeProvider,
        relativePath: file.relativePath,
        driveRoot: true,
        name: file.name,
        fileId: file.fileId,
        parentPath: currentStep.path,
        parentFolderId: currentStep.folderId,
        sizeBytes: file.sizeBytes,
        modifiedMs: file.modifiedMs,
        revision: file.revision,
        mimeType: file.mimeType,
      });
      onClose();
    },
    [request, activeProvider, currentStep, onClose]
  );

  // Finalize Save-mode destination (called directly or after confirming overwrite)
  const finalizeSaveSelection = useCallback(
    (finalName: string, existingMatch?: NormalizedEntry) => {
      if (request.mode !== 'save' || !activeProvider || resolvedRef.current) return;
      resolvedRef.current = true;
      const relativePath = currentStep.path ? `${currentStep.path}/${finalName}` : finalName;
      lastVisitedLocation = {
        provider: activeProvider,
        path: currentStep.path,
        folderId: currentStep.folderId,
      };
      request.resolve({
        provider: activeProvider,
        relativePath,
        driveRoot: true,
        name: finalName,
        parentPath: currentStep.path,
        parentFolderId: currentStep.folderId,
        fileId: existingMatch?.fileId,
        existingRevision: existingMatch?.revision,
        overwriting: Boolean(existingMatch),
      });
      onClose();
    },
    [request, activeProvider, currentStep, onClose]
  );

  // Validate filename, optionally auto-append default extension, and check for overwrite in Save mode
  const handleAttemptSave = useCallback(() => {
    if (request.mode !== 'save' || !activeProvider) return;
    setSaveValidationError(null);

    let finalName = fileNameInput.trim();
    if (!finalName) {
      setSaveValidationError('Please enter a file name.');
      return;
    }
    if (finalName.includes('/') || finalName.includes('\\')) {
      setSaveValidationError('File name cannot contain slashes (/ or \\). Navigate to the destination folder instead.');
      return;
    }

    // Auto-append the first preferred extension if user omitted one and "Show all files" is off
    const hasExtension = /\.[^.\s]+$/.test(finalName);
    if (!hasExtension && normalizedExtensions.length > 0 && !showAllFiles) {
      finalName = `${finalName.replace(/\.+$/, '')}${normalizedExtensions[0]}`;
      setFileNameInput(finalName);
    }

    // Check all files in the current folder (even if hidden by filter) for an existing file collision
    const filesInFolder = entries.filter((item) => !item.isFolder);
    const exactMatch = filesInFolder.find((item) => item.name === finalName);
    const caseInsensitiveMatch =
      exactMatch || filesInFolder.find((item) => item.name.toLowerCase() === finalName.toLowerCase());

    const shouldConfirmOverwrite = request.options.confirmOverwrite !== false;
    if (caseInsensitiveMatch && shouldConfirmOverwrite) {
      setPendingOverwrite({ fileName: finalName, existing: caseInsensitiveMatch });
      return;
    }

    finalizeSaveSelection(finalName, caseInsensitiveMatch);
  }, [
    request,
    activeProvider,
    fileNameInput,
    normalizedExtensions,
    showAllFiles,
    entries,
    finalizeSaveSelection,
  ]);

  // Filter visible entries by search query and extension filter (folders always remain visible)
  const visibleEntries = useMemo(() => {
    const needle = searchQuery.trim().toLowerCase();
    return entries.filter((item) => {
      if (needle && !item.name.toLowerCase().includes(needle)) {
        return false;
      }
      if (item.isFolder) return true;
      if (normalizedExtensions.length === 0 || showAllFiles) return true;
      const lower = item.name.toLowerCase();
      return normalizedExtensions.some((ext) => lower.endsWith(ext));
    });
  }, [entries, searchQuery, normalizedExtensions, showAllFiles]);

  // Keyboard handling (capture phase so Escape closes the picker before underlying IDE/app shortcuts):
  // - Escape closes nested inline forms first, then cancels the modal
  // - ArrowUp / ArrowDown moves selection across visible folders and files
  // - Enter opens the highlighted folder or confirms the selected file in Open mode
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        if (pendingOverwrite) {
          setPendingOverwrite(null);
        } else if (creatingFolder) {
          setCreatingFolder(false);
        } else {
          finishWithCancel();
        }
        return;
      }

      if (creatingFolder || pendingOverwrite) return;

      const activeTag = (document.activeElement?.tagName || '').toLowerCase();
      const isTypingInInput = activeTag === 'input' || activeTag === 'textarea';

      if ((e.key === 'ArrowDown' || e.key === 'ArrowUp') && !isTypingInInput && visibleEntries.length > 0) {
        e.preventDefault();
        const activeEntry = highlightedFolder || selectedFile;
        const currentIdx = activeEntry
          ? visibleEntries.findIndex(
              (item) =>
                item.relativePath === activeEntry.relativePath && item.isFolder === activeEntry.isFolder
            )
          : -1;
        const delta = e.key === 'ArrowDown' ? 1 : -1;
        const nextIdx =
          currentIdx === -1
            ? delta > 0
              ? 0
              : visibleEntries.length - 1
            : (currentIdx + delta + visibleEntries.length) % visibleEntries.length;
        const nextItem = visibleEntries[nextIdx];
        if (nextItem) {
          if (nextItem.isFolder) {
            setHighlightedFolder(nextItem);
            setSelectedFile(null);
          } else {
            setSelectedFile(nextItem);
            setHighlightedFolder(null);
            if (isSaveMode) {
              setFileNameInput(nextItem.name);
              setSaveValidationError(null);
            }
          }
        }
        return;
      }

      if (e.key === 'Enter' && !isTypingInInput && activeTag !== 'button') {
        if (highlightedFolder) {
          e.preventDefault();
          handleOpenFolder(highlightedFolder);
        } else if (!isSaveMode && selectedFile) {
          e.preventDefault();
          confirmOpenSelection(selectedFile);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [
    pendingOverwrite,
    creatingFolder,
    finishWithCancel,
    highlightedFolder,
    selectedFile,
    visibleEntries,
    isSaveMode,
    handleOpenFolder,
    confirmOpenSelection,
  ]);

  // Count how many files in the current folder are hidden by the extension filter
  const hiddenByExtensionCount = useMemo(() => {
    if (normalizedExtensions.length === 0 || showAllFiles) return 0;
    return entries.filter((item) => {
      if (item.isFolder) return false;
      const lower = item.name.toLowerCase();
      return !normalizedExtensions.some((ext) => lower.endsWith(ext));
    }).length;
  }, [entries, normalizedExtensions, showAllFiles]);

  const modalTitle =
    request.options.title || (isSaveMode ? 'Save file to Clockie H2' : 'Select file from Clockie H2');
  const isConnected = bridgeState.status === 'connected';

  return (
    <div
      onClick={finishWithCancel}
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-xs select-text"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className={`w-full max-w-3xl max-h-[85vh] rounded-xl shadow-2xl border flex flex-col overflow-hidden ${
          isDark
            ? 'bg-[#252526] border-[#454545] text-slate-200'
            : 'bg-white border-slate-300 text-slate-800'
        }`}
      >
        {/* Modal Header */}
        <div
          className={`flex items-center justify-between gap-3 px-5 py-3.5 border-b ${
            isDark ? 'bg-[#1e1e1e] border-[#3c3c3c]' : 'bg-slate-50 border-slate-200'
          }`}
        >
          <div className="flex items-center gap-3 min-w-0">
            <div
              className={`p-2 rounded-lg border flex-shrink-0 ${
                isSaveMode
                  ? isDark
                    ? 'bg-emerald-600/20 text-emerald-400 border-emerald-500/30'
                    : 'bg-emerald-50 text-emerald-700 border-emerald-200'
                  : isDark
                  ? 'bg-blue-600/20 text-blue-400 border-blue-500/30'
                  : 'bg-blue-50 text-blue-700 border-blue-200'
              }`}
            >
              {isSaveMode ? <Save className="w-4 h-4" /> : <FolderOpen className="w-4 h-4" />}
            </div>
            <div className="min-w-0">
              <h3 className={`text-sm font-bold truncate ${isDark ? 'text-white' : 'text-slate-900'}`}>
                {modalTitle}
              </h3>
              <p className={`text-[11px] truncate ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                Clockie H2 Bridge v1.6
                {normalizedExtensions.length > 0 && (
                  <span> • Filter: {normalizedExtensions.join(', ')}</span>
                )}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={finishWithCancel}
            className={`p-1.5 rounded-lg transition cursor-pointer ${
              isDark
                ? 'text-slate-400 hover:text-white hover:bg-slate-700'
                : 'text-slate-500 hover:text-slate-900 hover:bg-slate-200'
            }`}
            title="Cancel (Esc)"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Disconnected / No Connected Drives State */}
        {!isConnected || connectedProviders.length === 0 ? (
          <div className="flex-1 flex flex-col items-center justify-center p-10 text-center space-y-4">
            <div
              className={`w-12 h-12 rounded-xl border flex items-center justify-center ${
                isDark
                  ? 'bg-red-950/40 border-red-700/50 text-red-400'
                  : 'bg-red-50 border-red-200 text-red-600'
              }`}
            >
              <WifiOff className="w-6 h-6" />
            </div>
            <div className="space-y-1 max-w-md">
              <h4 className={`text-sm font-bold ${isDark ? 'text-white' : 'text-slate-900'}`}>
                {!isConnected ? 'Clockie H2 Bridge is not connected' : 'No connected cloud or local drives'}
              </h4>
              <p className={`text-xs leading-relaxed ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
                {!isConnected
                  ? bridgeState.error ||
                    'Make sure the Clockie H2 browser extension is installed, unlocked, and authorized for this origin.'
                  : 'Open the Clockie H2 extension and connect at least one drive (pCloud, Google Drive, Dropbox, or Local Folder), then click Reconnect.'}
              </p>
            </div>
            <div className="flex items-center gap-2 pt-1">
              <button
                type="button"
                onClick={handleReconnect}
                disabled={connecting}
                className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-500 disabled:opacity-60 text-white text-xs font-semibold flex items-center gap-1.5 transition cursor-pointer"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${connecting ? 'animate-spin' : ''}`} />
                <span>{connecting ? 'Connecting...' : 'Connect / Reconnect'}</span>
              </button>
              <button
                type="button"
                onClick={finishWithCancel}
                className={`px-4 py-2 rounded-lg text-xs font-semibold border transition cursor-pointer ${
                  isDark
                    ? 'bg-[#1e1e1e] border-[#454545] text-slate-300 hover:bg-[#333]'
                    : 'bg-slate-100 border-slate-300 text-slate-700 hover:bg-slate-200'
                }`}
              >
                Cancel
              </button>
            </div>
          </div>
        ) : (
          <>
            {/* Drive Provider Tabs */}
            <div
              className={`px-5 py-2.5 border-b flex flex-wrap items-center justify-between gap-2 ${
                isDark ? 'bg-[#252526] border-[#3c3c3c]' : 'bg-white border-slate-200'
              }`}
            >
              <div className="flex items-center gap-1.5 flex-wrap">
                {connectedProviders.map((provider) => {
                  const isActive = provider === activeProvider;
                  return (
                    <button
                      key={provider}
                      type="button"
                      onClick={() => handleSwitchProvider(provider)}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border transition cursor-pointer ${
                        isActive
                          ? 'bg-blue-600 border-blue-500 text-white shadow-xs'
                          : isDark
                          ? 'bg-[#1e1e1e] border-[#3c3c3c] text-slate-300 hover:bg-[#333]'
                          : 'bg-slate-100 border-slate-200 text-slate-700 hover:bg-slate-200'
                      }`}
                    >
                      {provider === 'local' ? (
                        <HardDrive className="w-3.5 h-3.5" />
                      ) : (
                        <Cloud className="w-3.5 h-3.5" />
                      )}
                      <span>{formatProviderLabel(provider)}</span>
                    </button>
                  );
                })}
              </div>

              <div className="flex items-center gap-2">
                {isSaveMode && (
                  <button
                    type="button"
                    onClick={() => {
                      setCreatingFolder((prev) => !prev);
                      setNewFolderName('');
                      setFolderError(null);
                    }}
                    className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold border transition cursor-pointer ${
                      isDark
                        ? 'bg-[#1e1e1e] border-[#454545] text-slate-200 hover:bg-[#333]'
                        : 'bg-slate-50 border-slate-300 text-slate-700 hover:bg-slate-100'
                    }`}
                    title="Create a new subfolder inside the current folder"
                  >
                    <FolderPlus className="w-3.5 h-3.5 text-emerald-500" />
                    <span>New folder</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={handleRefresh}
                  disabled={loadingFolder}
                  className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold border transition cursor-pointer disabled:opacity-50 ${
                    isDark
                      ? 'bg-[#1e1e1e] border-[#454545] text-slate-300 hover:bg-[#333]'
                      : 'bg-slate-50 border-slate-300 text-slate-700 hover:bg-slate-100'
                  }`}
                  title="Refresh current folder"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${loadingFolder ? 'animate-spin' : ''}`} />
                  <span>Refresh</span>
                </button>
              </div>
            </div>

            {/* Breadcrumbs, Search, and Extension Filter Bar */}
            <div
              className={`px-5 py-2 border-b flex flex-wrap items-center justify-between gap-2 ${
                isDark ? 'bg-[#1e1e1e] border-[#3c3c3c]' : 'bg-slate-50 border-slate-200'
              }`}
            >
              <div className="flex items-center gap-1 min-w-0 flex-wrap text-xs">
                <button
                  type="button"
                  onClick={handleGoUp}
                  disabled={breadcrumbs.length <= 1 || loadingFolder}
                  className={`p-1 rounded border transition cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
                    isDark
                      ? 'bg-[#252526] border-[#454545] text-slate-300 hover:bg-[#333]'
                      : 'bg-white border-slate-300 text-slate-700 hover:bg-slate-100'
                  }`}
                  title="Go up one folder"
                >
                  <ArrowUp className="w-3.5 h-3.5" />
                </button>

                {breadcrumbs.map((crumb, idx) => {
                  const isCurrent = idx === breadcrumbs.length - 1;
                  return (
                    <React.Fragment key={`${crumb.path}_${idx}`}>
                      {idx > 0 && <ChevronRight className="w-3 h-3 text-slate-500 flex-shrink-0" />}
                      <button
                        type="button"
                        onClick={() => handleJumpBreadcrumb(idx)}
                        disabled={isCurrent}
                        className={`px-1.5 py-0.5 rounded truncate max-w-[160px] transition ${
                          isCurrent
                            ? isDark
                              ? 'font-semibold text-white'
                              : 'font-semibold text-slate-900'
                            : isDark
                            ? 'text-blue-400 hover:bg-[#333] cursor-pointer'
                            : 'text-blue-700 hover:bg-slate-200 cursor-pointer'
                        }`}
                        title={crumb.path || 'Drive root'}
                      >
                        {crumb.name}
                      </button>
                    </React.Fragment>
                  );
                })}
              </div>

              <div className="flex items-center gap-3 flex-wrap">
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Filter folder..."
                    className={`pl-8 pr-3 py-1 rounded-lg text-xs border w-44 focus:outline-none ${
                      isDark
                        ? 'bg-[#252526] border-[#454545] text-white placeholder-slate-500 focus:border-blue-500'
                        : 'bg-white border-slate-300 text-slate-900 placeholder-slate-400 focus:border-blue-600'
                    }`}
                  />
                </div>

                {normalizedExtensions.length > 0 && (
                  <label className="inline-flex items-center gap-1.5 text-xs cursor-pointer">
                    <input
                      type="checkbox"
                      checked={showAllFiles}
                      onChange={(e) => setShowAllFiles(e.target.checked)}
                      className="rounded border-slate-400 text-blue-600 focus:ring-blue-500"
                    />
                    <span className={isDark ? 'text-slate-300' : 'text-slate-700'}>
                      Show all files
                    </span>
                  </label>
                )}
              </div>
            </div>

            {/* Inline New Folder Creation Row (Save Mode) */}
            {creatingFolder && (
              <form
                onSubmit={handleCreateFolder}
                className={`px-5 py-2.5 border-b flex items-center gap-2 ${
                  isDark ? 'bg-emerald-950/20 border-emerald-800/40' : 'bg-emerald-50 border-emerald-200'
                }`}
              >
                <FolderPlus className="w-4 h-4 text-emerald-500 flex-shrink-0" />
                <input
                  type="text"
                  autoFocus
                  value={newFolderName}
                  onChange={(e) => setNewFolderName(e.target.value)}
                  placeholder="New folder name..."
                  className={`flex-1 px-2.5 py-1 rounded-lg text-xs border focus:outline-none ${
                    isDark
                      ? 'bg-[#1e1e1e] border-[#454545] text-white placeholder-slate-500 focus:border-emerald-500'
                      : 'bg-white border-slate-300 text-slate-900 placeholder-slate-400 focus:border-emerald-600'
                  }`}
                />
                <button
                  type="submit"
                  disabled={creatingFolderBusy || !newFolderName.trim()}
                  className="px-3 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-xs font-semibold cursor-pointer"
                >
                  {creatingFolderBusy ? 'Creating...' : 'Create'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setCreatingFolder(false);
                    setNewFolderName('');
                  }}
                  className={`px-2.5 py-1 rounded-lg text-xs font-medium cursor-pointer ${
                    isDark ? 'text-slate-300 hover:bg-slate-700' : 'text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  Cancel
                </button>
              </form>
            )}

            {/* Info or Error Banner */}
            {(folderError || infoBanner) && (
              <div
                className={`px-5 py-2 border-b text-xs flex items-center justify-between gap-2 ${
                  folderError
                    ? isDark
                      ? 'bg-red-950/35 border-red-800/50 text-red-300'
                      : 'bg-red-50 border-red-200 text-red-700'
                    : isDark
                    ? 'bg-blue-950/35 border-blue-800/50 text-blue-300'
                    : 'bg-blue-50 border-blue-200 text-blue-800'
                }`}
              >
                <div className="flex items-center gap-2 min-w-0">
                  <AlertCircle className="w-3.5 h-3.5 flex-shrink-0" />
                  <span className="truncate">{folderError || infoBanner}</span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setFolderError(null);
                    setInfoBanner(null);
                  }}
                  className="p-0.5 rounded hover:bg-black/10 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            )}

            {/* File and Folder List */}
            <div className="flex-1 overflow-y-auto min-h-[260px]">
              {loadingFolder ? (
                <div className="py-16 flex flex-col items-center justify-center gap-2 text-xs text-slate-400">
                  <Loader2 className="w-5 h-5 animate-spin text-blue-500" />
                  <span>Loading folder contents...</span>
                </div>
              ) : visibleEntries.length === 0 ? (
                <div className="py-14 px-6 text-center space-y-1.5 text-xs">
                  <p className={`font-semibold ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>
                    {entries.length === 0
                      ? 'This folder is empty.'
                      : 'No files or folders match the current filter.'}
                  </p>
                  {hiddenByExtensionCount > 0 && (
                    <p className={isDark ? 'text-slate-400' : 'text-slate-500'}>
                      {hiddenByExtensionCount}{' '}
                      {hiddenByExtensionCount === 1 ? 'file is' : 'files are'} hidden by the{' '}
                      <span className="font-mono">{normalizedExtensions.join(', ')}</span> filter.
                      Enable <strong>Show all files</strong> above to view them.
                    </p>
                  )}
                </div>
              ) : (
                <table className="w-full text-xs border-collapse">
                  <thead
                    className={`sticky top-0 z-10 border-b text-left ${
                      isDark
                        ? 'bg-[#1e1e1e] border-[#3c3c3c] text-slate-400'
                        : 'bg-slate-50 border-slate-200 text-slate-500'
                    }`}
                  >
                    <tr>
                      <th className="py-2 pl-5 pr-3 font-semibold">Name</th>
                      <th className="py-2 px-3 font-semibold w-28 text-right">Size</th>
                      <th className="py-2 pl-3 pr-5 font-semibold w-44 text-right">Modified</th>
                    </tr>
                  </thead>
                  <tbody className={`divide-y ${isDark ? 'divide-[#303031]' : 'divide-slate-100'}`}>
                    {visibleEntries.map((item) => {
                      const isFolderHighlighted =
                        item.isFolder && highlightedFolder?.relativePath === item.relativePath;
                      const isSelected =
                        isFolderHighlighted ||
                        (!item.isFolder &&
                          ((!isSaveMode && selectedFile?.relativePath === item.relativePath) ||
                            (isSaveMode &&
                              fileNameInput.trim().toLowerCase() === item.name.toLowerCase())));

                      return (
                        <tr
                          key={`${item.isFolder ? 'd' : 'f'}:${item.relativePath}:${item.fileId || item.folderId || ''}`}
                          onClick={() => {
                            if (item.isFolder) {
                              setHighlightedFolder(item);
                              if (!isSaveMode) setSelectedFile(null);
                              return;
                            }
                            setHighlightedFolder(null);
                            if (isSaveMode) {
                              setFileNameInput(item.name);
                              setSaveValidationError(null);
                              setPendingOverwrite(null);
                            } else {
                              setSelectedFile(item);
                            }
                          }}
                          onDoubleClick={() => {
                            if (item.isFolder) {
                              handleOpenFolder(item);
                            } else if (!isSaveMode) {
                              confirmOpenSelection(item);
                            } else {
                              setFileNameInput(item.name);
                              setSaveValidationError(null);
                            }
                          }}
                          className={`transition cursor-pointer ${
                            isSelected
                              ? isDark
                                ? 'bg-blue-600/25 text-white'
                                : 'bg-blue-100 text-blue-950'
                              : isDark
                              ? 'hover:bg-[#2f2f31]'
                              : 'hover:bg-slate-100'
                          }`}
                        >
                          <td className="py-2 pl-5 pr-3">
                            <div className="flex items-center gap-2.5 min-w-0">
                              {item.isFolder ? (
                                <Folder
                                  className={`w-4 h-4 flex-shrink-0 ${
                                    isDark ? 'text-blue-400' : 'text-blue-600'
                                  }`}
                                />
                              ) : (
                                <FileText
                                  className={`w-4 h-4 flex-shrink-0 ${
                                    isSelected
                                      ? isDark
                                        ? 'text-blue-300'
                                        : 'text-blue-700'
                                      : isDark
                                      ? 'text-emerald-400'
                                      : 'text-emerald-600'
                                  }`}
                                />
                              )}
                              <span className="truncate font-medium">{item.name}</span>
                              {item.isFolder && (
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    handleOpenFolder(item);
                                  }}
                                  className={`ml-auto px-2 py-0.5 rounded text-[11px] font-medium transition cursor-pointer ${
                                    isDark
                                      ? 'text-blue-400 hover:bg-blue-500/20'
                                      : 'text-blue-700 hover:bg-blue-100'
                                  }`}
                                >
                                  Open
                                </button>
                              )}
                            </div>
                          </td>
                          <td
                            className={`py-2 px-3 text-right font-mono text-[11px] ${
                              isDark ? 'text-slate-400' : 'text-slate-500'
                            }`}
                          >
                            {item.isFolder ? 'Folder' : formatFileSize(item.sizeBytes)}
                          </td>
                          <td
                            className={`py-2 pl-3 pr-5 text-right font-mono text-[11px] ${
                              isDark ? 'text-slate-400' : 'text-slate-500'
                            }`}
                          >
                            {formatModifiedDate(item.modifiedMs)}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              )}
            </div>

            {/* Footer Actions */}
            <div
              className={`px-5 py-3.5 border-t space-y-2.5 ${
                isDark ? 'bg-[#1e1e1e] border-[#3c3c3c]' : 'bg-slate-50 border-slate-200'
              }`}
            >
              {/* Inline Overwrite Confirmation Banner (Save Mode) */}
              {isSaveMode && pendingOverwrite && (
                <div
                  className={`p-3 rounded-lg border flex flex-wrap items-center justify-between gap-2 text-xs ${
                    isDark
                      ? 'bg-red-950/35 border-red-700/60 text-red-200'
                      : 'bg-red-50 border-red-300 text-red-900'
                  }`}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <AlertCircle className="w-4 h-4 text-red-500 flex-shrink-0" />
                    <span>
                      <strong>{pendingOverwrite.fileName}</strong> already exists in this folder.
                      Overwrite it?
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setPendingOverwrite(null)}
                      className={`px-2.5 py-1 rounded-md text-xs font-semibold border cursor-pointer ${
                        isDark
                          ? 'bg-[#252526] border-[#454545] text-slate-300 hover:bg-[#333]'
                          : 'bg-white border-slate-300 text-slate-700 hover:bg-slate-100'
                      }`}
                    >
                      Keep editing
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        finalizeSaveSelection(pendingOverwrite.fileName, pendingOverwrite.existing)
                      }
                      className="px-3 py-1 rounded-md bg-red-600 hover:bg-red-500 text-white text-xs font-semibold cursor-pointer"
                    >
                      Overwrite file
                    </button>
                  </div>
                </div>
              )}

              {/* Save Mode Filename Input */}
              {isSaveMode && (
                <div className="space-y-1">
                  <div className="flex items-center gap-2.5">
                    <label
                      htmlFor="h2-picker-filename"
                      className={`text-xs font-semibold whitespace-nowrap ${
                        isDark ? 'text-slate-300' : 'text-slate-700'
                      }`}
                    >
                      File name:
                    </label>
                    <input
                      id="h2-picker-filename"
                      type="text"
                      value={fileNameInput}
                      onChange={(e) => {
                        setFileNameInput(e.target.value);
                        setSaveValidationError(null);
                        setPendingOverwrite(null);
                      }}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          handleAttemptSave();
                        }
                      }}
                      placeholder={
                        normalizedExtensions.length > 0
                          ? `example${normalizedExtensions[0]}`
                          : 'filename.txt'
                      }
                      className={`flex-1 px-3 py-1.5 rounded-lg text-xs border font-mono focus:outline-none ${
                        isDark
                          ? 'bg-[#252526] border-[#454545] text-white placeholder-slate-500 focus:border-emerald-500'
                          : 'bg-white border-slate-300 text-slate-900 placeholder-slate-400 focus:border-emerald-600'
                      }`}
                    />
                  </div>
                  {saveValidationError && (
                    <p className="text-[11px] text-red-400 pl-[68px]">{saveValidationError}</p>
                  )}
                </div>
              )}

              {/* Summary + Cancel / Confirm Buttons */}
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className={`text-[11px] truncate max-w-md ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
                  {isSaveMode ? (
                    <span>
                      Folder:{' '}
                      <span className="font-mono">
                        {activeProvider ? `${formatProviderLabel(activeProvider)}/` : ''}
                        {currentStep.path || ''}
                      </span>
                    </span>
                  ) : selectedFile ? (
                    <span>
                      Selected: <strong className={isDark ? 'text-white' : 'text-slate-900'}>{selectedFile.name}</strong>
                      {selectedFile.sizeBytes !== undefined && ` (${formatFileSize(selectedFile.sizeBytes)})`}
                    </span>
                  ) : (
                    <span>Click a file to select it, or double-click a folder to open it.</span>
                  )}
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={finishWithCancel}
                    className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold border transition cursor-pointer ${
                      isDark
                        ? 'bg-[#252526] border-[#454545] text-slate-300 hover:bg-[#333]'
                        : 'bg-white border-slate-300 text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    Cancel
                  </button>

                  {isSaveMode ? (
                    <button
                      type="button"
                      onClick={handleAttemptSave}
                      disabled={!fileNameInput.trim() || loadingFolder}
                      className="px-4 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 disabled:cursor-not-allowed text-white text-xs font-semibold inline-flex items-center gap-1.5 shadow-xs transition cursor-pointer"
                    >
                      <Check className="w-3.5 h-3.5" />
                      <span>Save here</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => selectedFile && confirmOpenSelection(selectedFile)}
                      disabled={!selectedFile || loadingFolder}
                      className="px-4 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 disabled:opacity-50 disabled:cursor-not-allowed text-white text-xs font-semibold inline-flex items-center gap-1.5 shadow-xs transition cursor-pointer"
                    >
                      <Check className="w-3.5 h-3.5" />
                      <span>Select file</span>
                    </button>
                  )}
                </div>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
};
