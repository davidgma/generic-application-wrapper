/**
 * Official Documentation:
 * - React Hooks (useState, useMemo, useRef, useEffect, useCallback): https://react.dev/reference/react
 * - MDN Web Storage API (localStorage): https://developer.mozilla.org/en-US/docs/Web/API/Window/localStorage
 * - MDN MouseEvent API (column drag resizing): https://developer.mozilla.org/en-US/docs/Web/API/MouseEvent
 * - MDN Clipboard API (navigator.clipboard.writeText): https://developer.mozilla.org/en-US/docs/Web/API/Clipboard/writeText
 * - MDN CanvasRenderingContext2D.measureText (auto-fit column widths): https://developer.mozilla.org/en-US/docs/Web/API/CanvasRenderingContext2D/measureText
 * - CSS Sticky Positioning (frozen columns): https://developer.mozilla.org/en-US/docs/Web/CSS/position#sticky
 * - CSS Table Layout (table-layout: fixed): https://developer.mozilla.org/en-US/docs/Web/CSS/table-layout
 * - Tailwind CSS v4: https://tailwindcss.com/docs
 */
import React, { useState, useMemo, useRef, useEffect, useCallback } from 'react';
import {
  ArrowDownAZ,
  ArrowUpAZ,
  Copy,
  Download,
  Eye,
  Filter,
  Pin,
  PinOff,
  RotateCcw,
  Search,
  Table as TableIcon,
  X,
  FileSpreadsheet,
} from 'lucide-react';
import { QueryResult } from '../types/sqlite';
import { safeStorage } from '../utils/storage';

// Width bounds (in pixels) used when initializing, dragging, or auto-fitting columns
const ROW_INDEX_COL_WIDTH = 44;
const MIN_COL_WIDTH = 56;
const DEFAULT_MIN_COL_WIDTH = 76;
const DEFAULT_MAX_COL_WIDTH = 320;
const AUTOFIT_MAX_COL_WIDTH = 900;
const MANUAL_MAX_COL_WIDTH = 1400;
const MAX_DISTINCT_FILTER_VALUES = 500;
const COL_WIDTH_STORAGE_PREFIX = 'gaw_grid_col_widths_v1::';

// Shared offscreen canvas context used to accurately measure pixel width of header and cell text
let sharedMeasureCtx: CanvasRenderingContext2D | null = null;
const measureTextPx = (text: string, font: string): number => {
  if (typeof document === 'undefined') return text.length * 7.5;
  try {
    if (!sharedMeasureCtx) {
      const canvas = document.createElement('canvas');
      sharedMeasureCtx = canvas.getContext('2d');
    }
    if (sharedMeasureCtx) {
      sharedMeasureCtx.font = font;
      return sharedMeasureCtx.measureText(text).width;
    }
  } catch {
    // Fallback to approximate character width if canvas is unavailable
  }
  return text.length * 7.5;
};

/**
 * Strictly parses a cell or filter value as a finite number.
 * Returns null for null, undefined, booleans, empty/whitespace strings, or non-numeric strings
 * so blank cells are never mistakenly coerced to 0 during numeric filtering or sorting.
 */
const parseStrictNumber = (val: unknown): number | null => {
  if (val === null || val === undefined || typeof val === 'boolean') return null;
  if (typeof val === 'number') return Number.isFinite(val) ? val : null;
  if (typeof val === 'string') {
    const trimmed = val.trim();
    if (trimmed === '') return null;
    const num = Number(trimmed);
    return Number.isFinite(num) ? num : null;
  }
  return null;
};

/**
 * Compute an appropriate pixel width for a single column by measuring its header text
 * (including room for sort/filter controls) and a sample of its cell values.
 */
const computeOptimalColumnWidth = (
  colLabel: string,
  colIdx: number,
  rows: any[][],
  minWidth: number,
  maxWidth: number,
  maxSampleRows: number
): number => {
  // Header uses 12px semibold sans-serif plus ~58px for padding, sort icon, and filter button
  const headerWidth = measureTextPx(colLabel, '600 12px ui-sans-serif, system-ui, sans-serif') + 58;
  let widest = headerWidth;

  if (colIdx >= 0) {
    const sampleLimit = Math.min(rows.length, maxSampleRows);
    for (let i = 0; i < sampleLimit; i++) {
      const raw = rows[i]?.[colIdx];
      if (raw === null || raw === undefined) continue;
      const text = String(raw);
      // Cap measured slice to avoid unnecessary work on huge multi-kilobyte blobs
      const clipped = text.length > 220 ? text.slice(0, 220) : text;
      const font =
        typeof raw === 'number'
          ? '12px ui-monospace, SFMono-Regular, Menlo, monospace'
          : '12px ui-sans-serif, system-ui, sans-serif';
      const cellWidth = measureTextPx(clipped, font) + 28;
      if (cellWidth > widest) {
        widest = cellWidth;
        if (widest >= maxWidth) break;
      }
    }
  }

  return Math.max(minWidth, Math.min(maxWidth, Math.ceil(widest)));
};

const loadStoredColumnWidths = (storageKey: string): Record<string, number> => {
  if (!storageKey) return {};
  try {
    const raw = safeStorage.getItem(storageKey);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return {};
    const sanitized: Record<string, number> = {};
    for (const [col, val] of Object.entries(parsed)) {
      if (typeof val === 'number' && Number.isFinite(val)) {
        sanitized[col] = Math.max(MIN_COL_WIDTH, Math.min(MANUAL_MAX_COL_WIDTH, Math.round(val)));
      }
    }
    return sanitized;
  } catch {
    return {};
  }
};

const saveStoredColumnWidths = (storageKey: string, widths: Record<string, number>): void => {
  if (!storageKey) return;
  try {
    if (Object.keys(widths).length === 0) {
      safeStorage.removeItem(storageKey);
    } else {
      safeStorage.setItem(storageKey, JSON.stringify(widths));
    }
  } catch {
    // Ignore storage quota or private-browsing errors
  }
};

interface ColumnDescriptor {
  /** Guaranteed unique identifier even when a JOIN returns duplicate column names (e.g. a.id, b.id). */
  key: string;
  /** Original SQL column header label displayed to the user. */
  label: string;
  /** Disambiguated key used when exporting JSON objects so duplicate column names never overwrite each other. */
  exportKey: string;
  /** 0-based index into each SQL result row array. */
  index: number;
}

interface QueryGridProps {
  result: QueryResult;
  onOpenInSpreadsheet?: (data: { columns: string[]; values: any[][] }, title?: string) => void;
  title?: string;
  tableName?: string;
  theme?: 'vs-dark' | 'vs-light';
}

interface ColumnFilterState {
  searchTerm: string;
  /** When true, only values present in selectedValues match (allowing 0 selected values for "Clear"). */
  useDiscreteFilter: boolean;
  selectedValues: Set<string>;
  numericOp: '' | '=' | '>' | '<' | '>=' | '<=' | 'between';
  numVal1: string;
  numVal2: string;
}

const createEmptyFilterState = (): ColumnFilterState => ({
  searchTerm: '',
  useDiscreteFilter: false,
  selectedValues: new Set(),
  numericOp: '',
  numVal1: '',
  numVal2: '',
});

const isFilterStateActive = (state?: ColumnFilterState): boolean => {
  if (!state) return false;
  if (state.searchTerm.trim() !== '') return true;
  if (state.useDiscreteFilter) return true;
  if (state.numericOp !== '' && parseStrictNumber(state.numVal1) !== null) return true;
  return false;
};

export const QueryGrid: React.FC<QueryGridProps> = ({
  result,
  onOpenInSpreadsheet,
  title,
  tableName,
  theme = 'vs-dark',
}) => {
  const { columns, values, execTimeMs, rowsAffected } = result;

  // Normalize SQL column headers into unique descriptors so JOIN queries with duplicate
  // column names (e.g. SELECT a.id, b.id ...) never collide in React keys, filters, sorting, or widths.
  const normalizedColumns = useMemo<ColumnDescriptor[]>(() => {
    const seenCounts = new Map<string, number>();
    return columns.map((rawName, index) => {
      const label = rawName ?? `col_${index + 1}`;
      const count = (seenCounts.get(label) || 0) + 1;
      seenCounts.set(label, count);
      const uniqueKey = count === 1 ? label : `${label}__${count}`;
      const exportKey = count === 1 ? label : `${label}_${count}`;
      return { key: uniqueKey, label, exportKey, index };
    });
  }, [columns]);

  // O(1) lookup map from normalized column key to its descriptor and row index
  const columnMap = useMemo(() => {
    const map = new Map<string, ColumnDescriptor>();
    normalizedColumns.forEach((col) => map.set(col.key, col));
    return map;
  }, [normalizedColumns]);

  // Sorting (keyed by normalized column key)
  const [sortCol, setSortCol] = useState<string | null>(null);
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('asc');

  // Column visibility, freezing & resizable column widths
  const [hiddenCols, setHiddenCols] = useState<Set<string>>(new Set());
  const [frozenColCount, setFrozenColCount] = useState<number>(0);
  const [showColMenu, setShowColMenu] = useState(false);
  const colMenuRef = useRef<HTMLDivElement>(null);

  // Scope persisted column widths by table/view/query identifier so each data view remembers its own layout
  const widthStorageKey = useMemo(() => {
    const scope = (tableName || title || 'query_results').trim();
    return `${COL_WIDTH_STORAGE_PREFIX}${scope}`;
  }, [tableName, title]);

  // User-customized column widths loaded from safeStorage for the active data view
  const [customColWidths, setCustomColWidths] = useState<Record<string, number>>(() =>
    loadStoredColumnWidths(widthStorageKey)
  );
  // Tracks which column divider is currently being dragged (used for active blue highlight)
  const [resizingCol, setResizingCol] = useState<string | null>(null);
  // Holds live drag state across window mousemove/mouseup events without triggering unnecessary re-subscriptions
  const resizeDragRef = useRef<{
    colKey: string;
    startX: number;
    startWidth: number;
    latestWidth: number;
  } | null>(null);
  // Holds the active window listener teardown callback so listeners never leak if QueryGrid unmounts mid-drag
  const activeResizeCleanupRef = useRef<(() => void) | null>(null);

  // Column Filters
  const [filters, setFilters] = useState<Record<string, ColumnFilterState>>({});
  const [openFilterMenuCol, setOpenFilterMenuCol] = useState<string | null>(null);
  const filterMenuRef = useRef<HTMLDivElement>(null);

  // Pagination
  const [page, setPage] = useState<number>(0);
  const [pageSize, setPageSize] = useState<number>(50);

  // Copy feedback notification with unmount-safe timer cleanup
  const [copyStatus, setCopyStatus] = useState<'idle' | 'copied' | 'error'>('idle');
  const copyTimerRef = useRef<number | null>(null);

  // Ensure any in-flight resize listeners or copy feedback timers are detached on unmount
  useEffect(() => {
    return () => {
      activeResizeCleanupRef.current?.();
      activeResizeCleanupRef.current = null;
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
        copyTimerRef.current = null;
      }
    };
  }, []);

  // Reset view-scoped interaction state and reload saved column widths when switching tables/queries
  useEffect(() => {
    setCustomColWidths(loadStoredColumnWidths(widthStorageKey));
    setFilters({});
    setSortCol(null);
    setSortDir('asc');
    setHiddenCols(new Set());
    setFrozenColCount(0);
    setOpenFilterMenuCol(null);
    setShowColMenu(false);
    setPage(0);
  }, [widthStorageKey]);

  // Compute sensible initial column widths from headers and the first 100 rows
  const defaultColWidths = useMemo(() => {
    const map: Record<string, number> = {};
    normalizedColumns.forEach((col) => {
      map[col.key] = computeOptimalColumnWidth(
        col.label,
        col.index,
        values,
        DEFAULT_MIN_COL_WIDTH,
        DEFAULT_MAX_COL_WIDTH,
        100
      );
    });
    return map;
  }, [normalizedColumns, values]);

  // Effective width for a given column: user override first, otherwise smart auto-computed default
  const getColWidth = useCallback(
    (colKey: string): number => {
      const custom = customColWidths[colKey];
      if (typeof custom === 'number' && Number.isFinite(custom)) {
        return custom;
      }
      return defaultColWidths[colKey] ?? 140;
    },
    [customColWidths, defaultColWidths]
  );

  // Start dragging a column divider; binds window mousemove/mouseup listeners until release or unmount
  const handleResizeMouseDown = useCallback(
    (e: React.MouseEvent<HTMLDivElement>, colKey: string) => {
      // Prevent text-drag selection during mouse drag without setting user-select: none in CSS
      e.preventDefault();
      e.stopPropagation();

      // Tear down any prior drag listeners before attaching fresh ones
      activeResizeCleanupRef.current?.();

      const startWidth = getColWidth(colKey);
      resizeDragRef.current = {
        colKey,
        startX: e.clientX,
        startWidth,
        latestWidth: startWidth,
      };
      setResizingCol(colKey);

      const handleMouseMove = (moveEvent: MouseEvent) => {
        const drag = resizeDragRef.current;
        if (!drag) return;
        const delta = moveEvent.clientX - drag.startX;
        const nextWidth = Math.max(
          MIN_COL_WIDTH,
          Math.min(MANUAL_MAX_COL_WIDTH, Math.round(drag.startWidth + delta))
        );
        drag.latestWidth = nextWidth;
        setCustomColWidths((prev) => {
          if (prev[drag.colKey] === nextWidth) return prev;
          return { ...prev, [drag.colKey]: nextWidth };
        });
      };

      const cleanupListeners = () => {
        resizeDragRef.current = null;
        window.removeEventListener('mousemove', handleMouseMove);
        window.removeEventListener('mouseup', handleMouseUp);
        if (activeResizeCleanupRef.current === cleanupListeners) {
          activeResizeCleanupRef.current = null;
        }
      };

      const handleMouseUp = () => {
        const drag = resizeDragRef.current;
        cleanupListeners();
        setResizingCol(null);

        if (drag) {
          setCustomColWidths((prev) => {
            const next = { ...prev, [drag.colKey]: drag.latestWidth };
            saveStoredColumnWidths(widthStorageKey, next);
            return next;
          });
        }
      };

      activeResizeCleanupRef.current = cleanupListeners;
      window.addEventListener('mousemove', handleMouseMove);
      window.addEventListener('mouseup', handleMouseUp);
    },
    [getColWidth, widthStorageKey]
  );

  // Double-clicking a column divider auto-fits that column to its widest header or cell value
  const handleAutoFitColumn = useCallback(
    (col: ColumnDescriptor) => {
      const fitted = computeOptimalColumnWidth(
        col.label,
        col.index,
        values,
        MIN_COL_WIDTH,
        AUTOFIT_MAX_COL_WIDTH,
        2000
      );
      setCustomColWidths((prev) => {
        const next = { ...prev, [col.key]: fitted };
        saveStoredColumnWidths(widthStorageKey, next);
        return next;
      });
    },
    [values, widthStorageKey]
  );

  // Clear all custom column widths for this data view and restore smart auto-calculated defaults
  const handleResetColumnWidths = useCallback(() => {
    setCustomColWidths({});
    saveStoredColumnWidths(widthStorageKey, {});
  }, [widthStorageKey]);

  // Close filter and column visibility popovers on outside click or Escape key
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (filterMenuRef.current && !filterMenuRef.current.contains(e.target as Node)) {
        setOpenFilterMenuCol(null);
      }
      if (colMenuRef.current && !colMenuRef.current.contains(e.target as Node)) {
        setShowColMenu(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpenFilterMenuCol(null);
        setShowColMenu(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  // Compute distinct values lazily ONLY for the currently open filter popover column.
  // This avoids O(rows * cols * log(rows)) work on every query execution when no filter menu is open.
  const openColDistinctMeta = useMemo<{ values: string[]; total: number; truncated: boolean } | null>(() => {
    if (!openFilterMenuCol) return null;
    const colDesc = columnMap.get(openFilterMenuCol);
    if (!colDesc) return null;

    const set = new Set<string>();
    for (let i = 0; i < values.length; i++) {
      const val = values[i]?.[colDesc.index];
      set.add(val === null || val === undefined ? '(Blank)' : String(val));
    }
    const sorted = Array.from(set).sort();
    const truncated = sorted.length > MAX_DISTINCT_FILTER_VALUES;
    return {
      values: truncated ? sorted.slice(0, MAX_DISTINCT_FILTER_VALUES) : sorted,
      total: sorted.length,
      truncated,
    };
  }, [openFilterMenuCol, columnMap, values]);

  // Handle Sort Toggle
  const toggleSort = (colKey: string) => {
    if (sortCol === colKey) {
      if (sortDir === 'asc') {
        setSortDir('desc');
      } else {
        setSortCol(null);
      }
    } else {
      setSortCol(colKey);
      setSortDir('asc');
    }
    setPage(0);
  };

  // Filter & Sort Logic
  const filteredAndSortedRows = useMemo(() => {
    let rows = values.map((valRow, index) => ({ originalIndex: index, row: valRow }));

    // 1. Apply column filters
    Object.entries(filters).forEach(([colKey, state]) => {
      if (!isFilterStateActive(state)) return;
      const colDesc = columnMap.get(colKey);
      if (!colDesc) return;
      const colIdx = colDesc.index;
      const searchNeedle = state.searchTerm.trim().toLowerCase();
      const v1 = state.numericOp ? parseStrictNumber(state.numVal1) : null;
      const v2 = state.numericOp === 'between' ? parseStrictNumber(state.numVal2) : null;

      rows = rows.filter(({ row }) => {
        const rawVal = row[colIdx];
        const strVal = rawVal === null || rawVal === undefined ? '(Blank)' : String(rawVal);

        // A. Search term filter
        if (searchNeedle && !strVal.toLowerCase().includes(searchNeedle)) {
          return false;
        }

        // B. Discrete checkbox multi-select (supports 0 selected values when user clicks "Clear")
        if (state.useDiscreteFilter) {
          if (!state.selectedValues.has(strVal)) {
            return false;
          }
        }

        // C. Numeric comparison (strict parsing so null/blank cells are excluded instead of treated as 0)
        if (state.numericOp && v1 !== null) {
          const num = parseStrictNumber(rawVal);
          if (num === null) return false;

          switch (state.numericOp) {
            case '=':
              if (num !== v1) return false;
              break;
            case '>':
              if (num <= v1) return false;
              break;
            case '<':
              if (num >= v1) return false;
              break;
            case '>=':
              if (num < v1) return false;
              break;
            case '<=':
              if (num > v1) return false;
              break;
            case 'between': {
              // If upper bound is left blank while typing, treat as lower-bound >= v1 instead of <= 0
              if (v2 !== null) {
                const lo = Math.min(v1, v2);
                const hi = Math.max(v1, v2);
                if (num < lo || num > hi) return false;
              } else if (num < v1) {
                return false;
              }
              break;
            }
          }
        }

        return true;
      });
    });

    // 2. Apply Sort (using strict numeric detection so empty strings sort alphabetically, not as 0)
    if (sortCol) {
      const sortDesc = columnMap.get(sortCol);
      if (sortDesc) {
        const sortIdx = sortDesc.index;
        rows.sort((a, b) => {
          const valA = a.row[sortIdx];
          const valB = b.row[sortIdx];

          if (valA === valB) return 0;
          if (valA === null || valA === undefined) return 1;
          if (valB === null || valB === undefined) return -1;

          const numA = parseStrictNumber(valA);
          const numB = parseStrictNumber(valB);

          if (numA !== null && numB !== null) {
            return sortDir === 'asc' ? numA - numB : numB - numA;
          }

          const strA = String(valA).toLowerCase();
          const strB = String(valB).toLowerCase();
          return sortDir === 'asc' ? strA.localeCompare(strB) : strB.localeCompare(strA);
        });
      }
    }

    return rows;
  }, [columnMap, values, filters, sortCol, sortDir]);

  // Paginated Rows with safe clamping so filtering on page > 0 never strands the user on an empty page
  const totalRows = filteredAndSortedRows.length;
  const totalPages = Math.max(1, Math.ceil(totalRows / pageSize));
  const safePage = Math.min(page, totalPages - 1);

  useEffect(() => {
    if (page !== safePage) {
      setPage(safePage);
    }
  }, [page, safePage]);

  const paginatedRows = useMemo(() => {
    const start = safePage * pageSize;
    return filteredAndSortedRows.slice(start, start + pageSize);
  }, [filteredAndSortedRows, safePage, pageSize]);

  // Visible Columns
  const visibleColumns = useMemo(() => {
    return normalizedColumns.filter((col) => !hiddenCols.has(col.key));
  }, [normalizedColumns, hiddenCols]);

  // Effective frozen column count clamped to currently visible columns
  const effectiveFrozenCount = Math.min(frozenColCount, visibleColumns.length);

  // Cumulative pixel left offsets for frozen sticky columns (offset by the sticky '#' row-index gutter)
  const frozenLeftOffsets = useMemo(() => {
    const offsets: number[] = [];
    let runningLeft = ROW_INDEX_COL_WIDTH;
    for (let i = 0; i < effectiveFrozenCount; i++) {
      offsets.push(runningLeft);
      runningLeft += getColWidth(visibleColumns[i].key);
    }
    return offsets;
  }, [effectiveFrozenCount, visibleColumns, getColWidth]);

  // Active filters list (drives the Active Filters chip bar)
  const activeFilters = useMemo(() => {
    return Object.entries(filters).filter(([, state]) => isFilterStateActive(state));
  }, [filters]);

  // Clear Filter helper
  const clearFilter = (colKey: string) => {
    setFilters((prev) => {
      const next = { ...prev };
      delete next[colKey];
      return next;
    });
    setPage(0);
  };

  const clearAllFilters = () => {
    setFilters({});
    setSortCol(null);
    setPage(0);
  };

  // Export CSV (respecting visible columns, active filters, and sort order)
  const handleExportCSV = () => {
    const header = visibleColumns.map((c) => `"${c.label.replace(/"/g, '""')}"`).join(',');
    const body = filteredAndSortedRows
      .map(({ row }) =>
        visibleColumns
          .map((c) => {
            const val = row[c.index];
            if (val === null || val === undefined) return '""';
            return `"${String(val).replace(/"/g, '""')}"`;
          })
          .join(',')
      )
      .join('\n');

    const csvContent = `${header}\n${body}`;
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${tableName || title || 'query_results'}.csv`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 100);
  };

  // Copy JSON with safe Clipboard API error handling and timer cleanup
  const handleCopyJSON = () => {
    const jsonRows = filteredAndSortedRows.map(({ row }) => {
      const obj: Record<string, any> = {};
      visibleColumns.forEach((c) => {
        obj[c.exportKey] = row[c.index];
      });
      return obj;
    });

    const payload = JSON.stringify(jsonRows, null, 2);
    const scheduleReset = () => {
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
      copyTimerRef.current = window.setTimeout(() => {
        setCopyStatus('idle');
        copyTimerRef.current = null;
      }, 2000);
    };

    if (!navigator.clipboard?.writeText) {
      setCopyStatus('error');
      scheduleReset();
      return;
    }

    navigator.clipboard
      .writeText(payload)
      .then(() => {
        setCopyStatus('copied');
        scheduleReset();
      })
      .catch(() => {
        setCopyStatus('error');
        scheduleReset();
      });
  };

  // Open in Spreadsheet
  const handleTransferToSpreadsheet = () => {
    if (onOpenInSpreadsheet) {
      onOpenInSpreadsheet(
        {
          columns: visibleColumns.map((c) => c.label),
          values: filteredAndSortedRows.map(({ row }) =>
            visibleColumns.map((c) => row[c.index])
          ),
        },
        tableName || title || 'Data View'
      );
    }
  };

  const isDark = theme === 'vs-dark';

  // Total fixed table width equals row-number gutter plus all currently visible column widths
  const totalTableWidth = useMemo(() => {
    return (
      ROW_INDEX_COL_WIDTH +
      visibleColumns.reduce((sum, col) => sum + getColWidth(col.key), 0)
    );
  }, [visibleColumns, getColWidth]);

  const hasCustomWidths = Object.keys(customColWidths).length > 0;

  return (
    <div className={`flex flex-col max-h-full min-h-0 border rounded-lg shadow-2xs ${isDark ? 'bg-slate-900 border-slate-800 text-slate-100' : 'bg-white border-slate-200 text-slate-900'} overflow-hidden select-text`}>
      {/* Top Toolbar */}
      <div className={`flex flex-wrap items-center justify-between gap-2 px-3 py-2 border-b flex-shrink-0 ${isDark ? 'bg-slate-950/80 border-slate-800' : 'bg-slate-50 border-slate-200'} text-xs`}>
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-1.5 font-semibold">
            <TableIcon className="w-3.5 h-3.5 text-blue-400" />
            <span>{tableName || title || 'Query Results'}</span>
          </div>
          <span className={`px-2 py-0.5 rounded text-[11px] font-mono ${isDark ? 'bg-slate-800 text-slate-300' : 'bg-slate-200 text-slate-700'}`}>
            {totalRows} rows {filteredAndSortedRows.length !== values.length && `(filtered from ${values.length})`}
          </span>
          {execTimeMs !== undefined && (
            <span className="text-[11px] text-slate-400 font-mono">
              ⚡ {execTimeMs} ms
            </span>
          )}
          {rowsAffected !== undefined && (
            <span className="text-[11px] text-emerald-500 font-mono">
              ✓ {rowsAffected} rows affected
            </span>
          )}
        </div>

        <div className="flex items-center gap-2">
          {/* Quick Unfreeze button whenever one or more columns are pinned */}
          {effectiveFrozenCount > 0 && (
            <button
              type="button"
              onClick={() => setFrozenColCount(0)}
              title="Unfreeze all pinned columns"
              className={`flex items-center gap-1 px-2.5 py-1 rounded border text-xs transition ${
                isDark
                  ? 'border-blue-500/40 bg-blue-500/15 hover:bg-blue-500/25 text-blue-300'
                  : 'border-blue-300 bg-blue-50 hover:bg-blue-100 text-blue-700'
              }`}
            >
              <PinOff className="w-3 h-3" />
              <span>Unfreeze ({effectiveFrozenCount})</span>
            </button>
          )}

          {/* Columns Visibility & Width Reset Dropdown */}
          <div className="relative" ref={colMenuRef}>
            <button
              onClick={() => setShowColMenu(!showColMenu)}
              className={`flex items-center gap-1 px-2.5 py-1 rounded border text-xs transition ${
                isDark ? 'border-slate-700 hover:bg-slate-800 text-slate-300' : 'border-slate-300 hover:bg-slate-100 text-slate-700'
              }`}
            >
              <Eye className="w-3 h-3" />
              <span>Columns ({visibleColumns.length}/{normalizedColumns.length})</span>
            </button>

            {showColMenu && (
              <div className={`absolute right-0 top-full mt-1 w-56 rounded-lg border shadow-xl z-50 p-2 ${isDark ? 'bg-slate-900 border-slate-700' : 'bg-white border-slate-300'}`}>
                <div className={`text-[11px] font-bold pb-1.5 mb-1.5 border-b flex justify-between items-center ${isDark ? 'border-slate-700/50' : 'border-slate-200'}`}>
                  <span>Toggle Columns</span>
                  <button
                    onClick={() => setHiddenCols(new Set())}
                    className="text-blue-500 hover:underline text-[10px]"
                  >
                    Show All
                  </button>
                </div>
                <div className="max-h-48 overflow-auto space-y-1">
                  {normalizedColumns.map((col) => {
                    const isVisible = !hiddenCols.has(col.key);
                    return (
                      <label key={col.key} className={`flex items-center gap-2 px-1 py-0.5 rounded cursor-pointer text-xs ${isDark ? 'hover:bg-slate-800/60' : 'hover:bg-slate-100'}`}>
                        <input
                          type="checkbox"
                          checked={isVisible}
                          onChange={() => {
                            setHiddenCols((prev) => {
                              const next = new Set(prev);
                              if (isVisible) next.add(col.key);
                              else next.delete(col.key);
                              return next;
                            });
                          }}
                          className="rounded text-blue-600 focus:ring-0"
                        />
                        <span className="truncate">{col.label}</span>
                      </label>
                    );
                  })}
                </div>
                <div className={`mt-2 pt-2 border-t ${isDark ? 'border-slate-700/60' : 'border-slate-200'}`}>
                  <button
                    type="button"
                    disabled={!hasCustomWidths}
                    onClick={() => {
                      handleResetColumnWidths();
                      setShowColMenu(false);
                    }}
                    className={`w-full flex items-center justify-center gap-1.5 px-2 py-1 rounded text-xs transition ${
                      hasCustomWidths
                        ? isDark
                          ? 'bg-slate-800 hover:bg-blue-600 text-slate-200 hover:text-white cursor-pointer'
                          : 'bg-slate-100 hover:bg-blue-600 text-slate-700 hover:text-white cursor-pointer'
                        : 'opacity-45 cursor-not-allowed text-slate-500'
                    }`}
                    title="Reset all column widths in this view to their automatic defaults"
                  >
                    <RotateCcw className="w-3 h-3" />
                    <span>Reset column widths</span>
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Action buttons */}
          {onOpenInSpreadsheet && (
            <button
              onClick={handleTransferToSpreadsheet}
              title="Send results into interactive Excel-like spreadsheet"
              className="flex items-center gap-1 px-2.5 py-1 rounded bg-emerald-600 hover:bg-emerald-500 text-white font-medium text-xs shadow-sm transition"
            >
              <FileSpreadsheet className="w-3 h-3" />
              <span>Open in Spreadsheet</span>
            </button>
          )}

          <button
            onClick={handleCopyJSON}
            title="Copy as JSON"
            className={`flex items-center gap-1 px-2.5 py-1 rounded border text-xs transition ${
              isDark ? 'border-slate-700 hover:bg-slate-800 text-slate-300' : 'border-slate-300 hover:bg-slate-100 text-slate-700'
            }`}
          >
            <Copy className="w-3 h-3" />
            <span>
              {copyStatus === 'copied'
                ? 'Copied!'
                : copyStatus === 'error'
                ? 'Copy failed'
                : 'Copy JSON'}
            </span>
          </button>

          <button
            onClick={handleExportCSV}
            title="Download CSV"
            className={`flex items-center gap-1 px-2.5 py-1 rounded border text-xs transition ${
              isDark ? 'border-slate-700 hover:bg-slate-800 text-slate-300' : 'border-slate-300 hover:bg-slate-100 text-slate-700'
            }`}
          >
            <Download className="w-3 h-3" />
            <span>CSV</span>
          </button>
        </div>
      </div>

      {/* Active Filter Chips Bar */}
      {activeFilters.length > 0 && (
        <div className={`flex flex-wrap items-center gap-1.5 px-3 py-1.5 border-b text-[11px] ${isDark ? 'bg-slate-900/90 border-slate-800' : 'bg-slate-100 border-slate-200'}`}>
          <span className="text-slate-400 font-medium mr-1">Active Filters:</span>
          {activeFilters.map(([colKey, state]) => {
            const label = columnMap.get(colKey)?.label || colKey;
            const hasNumeric = state.numericOp !== '' && parseStrictNumber(state.numVal1) !== null;
            return (
              <span
                key={colKey}
                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full border ${
                  isDark
                    ? 'bg-blue-500/20 text-blue-300 border-blue-500/30'
                    : 'bg-blue-100 text-blue-800 border-blue-300'
                }`}
              >
                <strong>{label}:</strong>
                {state.searchTerm.trim() !== '' && <span>"{state.searchTerm}"</span>}
                {state.useDiscreteFilter && (
                  <span>
                    {state.selectedValues.size === 0
                      ? 'none selected'
                      : `${state.selectedValues.size} ${state.selectedValues.size === 1 ? 'value' : 'values'}`}
                  </span>
                )}
                {hasNumeric && (
                  <span>
                    {state.numericOp} {state.numVal1}
                    {state.numericOp === 'between' && state.numVal2.trim() !== '' && ` and ${state.numVal2}`}
                  </span>
                )}
                <button
                  onClick={() => clearFilter(colKey)}
                  className={isDark ? 'hover:text-white p-0.5' : 'hover:text-blue-950 p-0.5'}
                  title={`Clear filter on ${label}`}
                >
                  <X className="w-3 h-3" />
                </button>
              </span>
            );
          })}
          <button
            onClick={clearAllFilters}
            className="text-xs text-red-500 hover:text-red-400 underline ml-2 font-medium"
          >
            Clear all
          </button>
        </div>
      )}

      {/* Data Table with MS Access Grid Styling, Resizable Columns & Sticky Frozen Columns */}
      <div className={`overflow-auto relative min-h-0 ${paginatedRows.length <= 15 ? 'flex-shrink flex-grow-0 max-h-full' : 'flex-1'}`}>
        {/* table-fixed + explicit colgroup widths ensure dragging one column never shifts adjacent column widths */}
        <table
          className="border-collapse text-xs table-fixed"
          style={{ width: `${totalTableWidth}px` }}
        >
          <colgroup>
            <col style={{ width: `${ROW_INDEX_COL_WIDTH}px` }} />
            {visibleColumns.map((col) => (
              <col key={col.key} style={{ width: `${getColWidth(col.key)}px` }} />
            ))}
          </colgroup>
          <thead className={`sticky top-0 z-20 ${isDark ? 'bg-slate-800 text-slate-200 border-b border-slate-700' : 'bg-slate-100 text-slate-800 border-b border-slate-300'}`}>
            <tr>
              {/* Row index header (sticks to left edge whenever columns are frozen) */}
              <th
                className={`px-2 py-1.5 text-center font-mono text-[10px] border-r ${
                  isDark ? 'border-slate-700 bg-slate-800 text-slate-500' : 'border-slate-200 bg-slate-200 text-slate-500'
                } ${effectiveFrozenCount > 0 ? 'sticky left-0 z-30' : ''}`}
              >
                #
              </th>
              {visibleColumns.map((col, idx) => {
                const colFilter = filters[col.key];
                const hasFilter = isFilterStateActive(colFilter);
                const isSorted = sortCol === col.key;
                const isFrozen = idx < effectiveFrozenCount;
                const isLastFrozen = isFrozen && idx === effectiveFrozenCount - 1;
                const isResizing = resizingCol === col.key;
                // Anchor popover to the right edge on the rightmost columns so it stays inside the viewport
                const alignPopoverRight = visibleColumns.length > 2 && idx >= visibleColumns.length - 2;

                return (
                  <th
                    key={col.key}
                    style={isFrozen ? { left: `${frozenLeftOffsets[idx]}px` } : undefined}
                    className={`relative py-1.5 pl-3 pr-2 text-left font-semibold border-r transition ${
                      isDark ? 'border-slate-700 hover:bg-slate-700/80' : 'border-slate-200 hover:bg-slate-200'
                    } ${
                      isFrozen
                        ? `sticky z-30 ${isDark ? 'bg-slate-800' : 'bg-slate-100'} ${
                            isLastFrozen ? 'shadow-[2px_0_4px_-1px_rgba(0,0,0,0.28)]' : ''
                          }`
                        : ''
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1 group min-w-0">
                      <div
                        onClick={() => toggleSort(col.key)}
                        className="flex items-center gap-1.5 cursor-pointer flex-1 min-w-0 truncate"
                        title={`${col.label} — Click to sort column`}
                      >
                        {isFrozen && <Pin className="w-3 h-3 text-blue-400 flex-shrink-0" />}
                        <span className="truncate">{col.label}</span>
                        {isSorted && (
                          sortDir === 'asc' ? (
                            <ArrowUpAZ className="w-3.5 h-3.5 text-blue-400 flex-shrink-0" />
                          ) : (
                            <ArrowDownAZ className="w-3.5 h-3.5 text-blue-400 flex-shrink-0" />
                          )
                        )}
                      </div>

                      {/* Filter Popover Trigger */}
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          setOpenFilterMenuCol(openFilterMenuCol === col.key ? null : col.key);
                        }}
                        className={`p-1 rounded transition flex-shrink-0 ${
                          isDark ? 'hover:bg-slate-600/50' : 'hover:bg-slate-300/60'
                        } ${
                          hasFilter
                            ? 'text-blue-500'
                            : isDark
                            ? 'text-slate-400 group-hover:text-slate-200'
                            : 'text-slate-400 group-hover:text-slate-700'
                        }`}
                        title="Filter, sort, or freeze column"
                      >
                        <Filter className={`w-3 h-3 ${hasFilter ? 'fill-blue-500' : ''}`} />
                      </button>
                    </div>

                    {/* Column Resize Handle: drag horizontally to resize, double-click to auto-fit */}
                    <div
                      role="separator"
                      aria-orientation="vertical"
                      aria-label={`Resize ${col.label} column`}
                      title="Drag to resize column • Double-click to auto-fit"
                      onMouseDown={(e) => handleResizeMouseDown(e, col.key)}
                      onDoubleClick={(e) => {
                        e.stopPropagation();
                        handleAutoFitColumn(col);
                      }}
                      onClick={(e) => e.stopPropagation()}
                      className="absolute top-0 right-0 bottom-0 w-2 -mr-1 z-30 cursor-col-resize flex items-center justify-center group/resizer"
                    >
                      <span
                        className={`w-[2px] h-full transition-colors ${
                          isResizing
                            ? 'bg-blue-500'
                            : 'bg-transparent group-hover/resizer:bg-blue-400'
                        }`}
                      />
                    </div>

                    {/* MS Access Filter & Pin Dropdown Menu */}
                    {openFilterMenuCol === col.key && (
                      <div
                        ref={filterMenuRef}
                        className={`absolute ${alignPopoverRight ? 'right-0' : 'left-0'} top-full mt-1 w-64 rounded-lg shadow-2xl border z-50 p-3 text-xs font-normal ${
                          isDark ? 'bg-slate-900 border-slate-700 text-slate-200' : 'bg-white border-slate-300 text-slate-800'
                        }`}
                        onClick={(e) => e.stopPropagation()}
                      >
                        {/* Sort & Freeze actions */}
                        <div className={`space-y-1 pb-2 border-b ${isDark ? 'border-slate-700/50' : 'border-slate-200'}`}>
                          <button
                            onClick={() => {
                              setSortCol(col.key);
                              setSortDir('asc');
                              setPage(0);
                              setOpenFilterMenuCol(null);
                            }}
                            className="w-full flex items-center gap-2 px-2 py-1 rounded hover:bg-blue-600 hover:text-white transition"
                          >
                            <ArrowUpAZ className="w-3.5 h-3.5" />
                            <span>Sort Ascending (A to Z / 0 to 9)</span>
                          </button>
                          <button
                            onClick={() => {
                              setSortCol(col.key);
                              setSortDir('desc');
                              setPage(0);
                              setOpenFilterMenuCol(null);
                            }}
                            className="w-full flex items-center gap-2 px-2 py-1 rounded hover:bg-blue-600 hover:text-white transition"
                          >
                            <ArrowDownAZ className="w-3.5 h-3.5" />
                            <span>Sort Descending (Z to A / 9 to 0)</span>
                          </button>
                          <button
                            onClick={() => {
                              // Pin through this column, or unfreeze if this is already the last frozen column
                              setFrozenColCount(isLastFrozen ? 0 : idx + 1);
                              setOpenFilterMenuCol(null);
                            }}
                            className="w-full flex items-center gap-2 px-2 py-1 rounded hover:bg-blue-600 hover:text-white transition"
                          >
                            {isLastFrozen ? (
                              <>
                                <PinOff className="w-3.5 h-3.5" />
                                <span>Unfreeze columns</span>
                              </>
                            ) : (
                              <>
                                <Pin className="w-3.5 h-3.5" />
                                <span>
                                  {idx === 0 ? 'Freeze first column' : `Freeze up to column ${idx + 1}`}
                                </span>
                              </>
                            )}
                          </button>
                        </div>

                        {/* Text Search in Column */}
                        <div className="mt-2.5">
                          <div className="relative">
                            <Search className="w-3.5 h-3.5 absolute left-2 top-2 text-slate-400" />
                            <input
                              type="text"
                              placeholder="Search in column..."
                              value={colFilter?.searchTerm || ''}
                              onChange={(e) => {
                                const val = e.target.value;
                                setFilters((prev) => ({
                                  ...prev,
                                  [col.key]: {
                                    ...(prev[col.key] || createEmptyFilterState()),
                                    searchTerm: val,
                                  },
                                }));
                                setPage(0);
                              }}
                              className={`w-full pl-7 pr-2 py-1 rounded border text-xs focus:outline-none focus:border-blue-500 ${
                                isDark ? 'bg-slate-950 border-slate-700 text-slate-100' : 'bg-slate-50 border-slate-300'
                              }`}
                            />
                          </div>
                        </div>

                        {/* Distinct Value Checkbox List (computed lazily for this column only) */}
                        <div className="mt-2">
                          <div className="flex justify-between items-center text-[10px] text-slate-400 pb-1">
                            <span>Distinct Values ({(openColDistinctMeta?.total || 0).toLocaleString()})</span>
                            <div className="flex gap-2">
                              <button
                                onClick={() => {
                                  setFilters((prev) => ({
                                    ...prev,
                                    [col.key]: {
                                      ...(prev[col.key] || createEmptyFilterState()),
                                      useDiscreteFilter: false,
                                      selectedValues: new Set(),
                                    },
                                  }));
                                  setPage(0);
                                }}
                                className="text-blue-500 hover:underline"
                              >
                                All
                              </button>
                              <button
                                onClick={() => {
                                  // Select zero values explicitly so rows are filtered to empty until user checks values
                                  setFilters((prev) => ({
                                    ...prev,
                                    [col.key]: {
                                      ...(prev[col.key] || createEmptyFilterState()),
                                      useDiscreteFilter: true,
                                      selectedValues: new Set(),
                                    },
                                  }));
                                  setPage(0);
                                }}
                                className="text-blue-500 hover:underline"
                              >
                                Clear
                              </button>
                            </div>
                          </div>

                          {openColDistinctMeta?.truncated && (
                            <div
                              className={`mb-1 px-2 py-1 rounded text-[10px] border ${
                                isDark
                                  ? 'bg-blue-950/50 border-blue-800/60 text-blue-300'
                                  : 'bg-blue-50 border-blue-200 text-blue-700'
                              }`}
                            >
                              Showing first {MAX_DISTINCT_FILTER_VALUES} of{' '}
                              {openColDistinctMeta.total.toLocaleString()} values — use Search above.
                            </div>
                          )}

                          <div className={`max-h-32 overflow-auto border rounded p-1 space-y-0.5 ${isDark ? 'border-slate-700/60 bg-slate-950/40' : 'border-slate-200 bg-slate-50'}`}>
                            {(openColDistinctMeta?.values || []).map((val) => {
                              const isChecked = !colFilter?.useDiscreteFilter || colFilter.selectedValues.has(val);

                              return (
                                <label
                                  key={val}
                                  className={`flex items-center gap-1.5 px-1 py-0.5 rounded cursor-pointer text-[11px] ${
                                    isDark ? 'hover:bg-slate-800' : 'hover:bg-slate-200/70'
                                  }`}
                                >
                                  <input
                                    type="checkbox"
                                    checked={isChecked}
                                    onChange={() => {
                                      const allShown = openColDistinctMeta?.values || [];
                                      setFilters((prev) => {
                                        const existing = prev[col.key] || createEmptyFilterState();
                                        const nextSet = new Set(
                                          existing.useDiscreteFilter ? existing.selectedValues : allShown
                                        );

                                        if (isChecked) {
                                          nextSet.delete(val);
                                        } else {
                                          nextSet.add(val);
                                        }

                                        // If every distinct value is checked again (and list is not truncated), disable discrete filter
                                        const allReSelected =
                                          !openColDistinctMeta?.truncated &&
                                          allShown.length > 0 &&
                                          nextSet.size === allShown.length;

                                        return {
                                          ...prev,
                                          [col.key]: {
                                            ...existing,
                                            useDiscreteFilter: !allReSelected,
                                            selectedValues: allReSelected ? new Set() : nextSet,
                                          },
                                        };
                                      });
                                      setPage(0);
                                    }}
                                    className="rounded text-blue-600 focus:ring-0"
                                  />
                                  <span className="truncate">{val}</span>
                                </label>
                              );
                            })}
                          </div>
                        </div>

                        {/* Numeric Comparison Section */}
                        <div className={`mt-2.5 pt-2 border-t ${isDark ? 'border-slate-700/50' : 'border-slate-200'}`}>
                          <span className="text-[10px] text-slate-400 font-semibold block mb-1">Numeric Comparison</span>
                          <div className="flex gap-1.5">
                            <select
                              value={colFilter?.numericOp || ''}
                              onChange={(e) => {
                                const op = e.target.value as ColumnFilterState['numericOp'];
                                setFilters((prev) => ({
                                  ...prev,
                                  [col.key]: {
                                    ...(prev[col.key] || createEmptyFilterState()),
                                    numericOp: op,
                                  },
                                }));
                                setPage(0);
                              }}
                              className={`px-1.5 py-1 rounded border text-xs ${isDark ? 'bg-slate-950 border-slate-700' : 'bg-slate-50 border-slate-300'}`}
                            >
                              <option value="">None</option>
                              <option value="=">=</option>
                              <option value=">">&gt;</option>
                              <option value="<">&lt;</option>
                              <option value=">=">&gt;=</option>
                              <option value="<=">&lt;=</option>
                              <option value="between">Between</option>
                            </select>

                            <input
                              type="number"
                              placeholder="Value"
                              value={colFilter?.numVal1 || ''}
                              onChange={(e) => {
                                const v1 = e.target.value;
                                setFilters((prev) => {
                                  const existing = prev[col.key] || createEmptyFilterState();
                                  return {
                                    ...prev,
                                    [col.key]: {
                                      ...existing,
                                      numericOp: existing.numericOp || '=',
                                      numVal1: v1,
                                    },
                                  };
                                });
                                setPage(0);
                              }}
                              className={`w-20 px-1.5 py-1 rounded border text-xs ${isDark ? 'bg-slate-950 border-slate-700' : 'bg-slate-50 border-slate-300'}`}
                            />

                            {colFilter?.numericOp === 'between' && (
                              <input
                                type="number"
                                placeholder="To"
                                value={colFilter?.numVal2 || ''}
                                onChange={(e) => {
                                  const v2 = e.target.value;
                                  setFilters((prev) => ({
                                    ...prev,
                                    [col.key]: {
                                      ...(prev[col.key] || { ...createEmptyFilterState(), numericOp: 'between' }),
                                      numVal2: v2,
                                    },
                                  }));
                                  setPage(0);
                                }}
                                className={`w-20 px-1.5 py-1 rounded border text-xs ${isDark ? 'bg-slate-950 border-slate-700' : 'bg-slate-50 border-slate-300'}`}
                              />
                            )}
                          </div>
                        </div>

                        {/* Clear column filter */}
                        <div className={`mt-3 pt-2 border-t flex justify-end ${isDark ? 'border-slate-700/50' : 'border-slate-200'}`}>
                          <button
                            onClick={() => {
                              clearFilter(col.key);
                              setOpenFilterMenuCol(null);
                            }}
                            className={`px-2.5 py-1 text-xs rounded transition ${
                              isDark
                                ? 'bg-slate-800 hover:bg-slate-700 text-slate-300'
                                : 'bg-slate-100 hover:bg-slate-200 text-slate-700'
                            }`}
                          >
                            Reset Filter
                          </button>
                        </div>
                      </div>
                    )}
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody className={`divide-y ${isDark ? 'divide-slate-800 text-slate-300' : 'divide-slate-200 text-slate-700'}`}>
            {paginatedRows.map(({ row, originalIndex }, rowIdx) => (
              <tr
                key={originalIndex}
                className={`transition ${isDark ? 'hover:bg-slate-800/40' : 'hover:bg-slate-50'}`}
              >
                <td
                  className={`px-2 py-1.5 text-center font-mono text-[10px] border-r ${
                    isDark ? 'border-slate-800 text-slate-500 bg-slate-900' : 'border-slate-200 text-slate-400 bg-slate-50'
                  } ${effectiveFrozenCount > 0 ? 'sticky left-0 z-10' : ''}`}
                >
                  {safePage * pageSize + rowIdx + 1}
                </td>
                {visibleColumns.map((col, idx) => {
                  const val = row[col.index];
                  const isNull = val === null || val === undefined;
                  const isNumber = typeof val === 'number';
                  const displayText = isNull ? 'NULL' : String(val);
                  const isFrozen = idx < effectiveFrozenCount;
                  const isLastFrozen = isFrozen && idx === effectiveFrozenCount - 1;

                  return (
                    <td
                      key={col.key}
                      title={displayText}
                      style={isFrozen ? { left: `${frozenLeftOffsets[idx]}px` } : undefined}
                      className={`px-3 py-1.5 border-r truncate ${isDark ? 'border-slate-800' : 'border-slate-200'} ${
                        isNumber ? 'text-right font-mono' : ''
                      } ${
                        isFrozen
                          ? `sticky z-10 ${isDark ? 'bg-slate-900' : 'bg-white'} ${
                              isLastFrozen ? 'shadow-[2px_0_4px_-1px_rgba(0,0,0,0.22)]' : ''
                            }`
                          : ''
                      }`}
                    >
                      {isNull ? (
                        <span className="italic text-slate-500 text-[11px]">NULL</span>
                      ) : (
                        displayText
                      )}
                    </td>
                  );
                })}
              </tr>
            ))}
            {paginatedRows.length === 0 && (
              <tr>
                <td
                  colSpan={visibleColumns.length + 1}
                  className="py-12 text-center text-slate-500 text-xs italic"
                >
                  No rows found matching the current query criteria.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {/* Pagination Footer */}
      <div className={`flex flex-wrap items-center justify-between gap-2 px-3 py-1.5 border-t text-xs ${isDark ? 'bg-slate-950/80 border-slate-800 text-slate-400' : 'bg-slate-50 border-slate-200 text-slate-600'}`}>
        <div className="flex items-center gap-2">
          <span>Rows per page:</span>
          <select
            value={pageSize}
            onChange={(e) => {
              setPageSize(Number(e.target.value));
              setPage(0);
            }}
            className={`px-1.5 py-0.5 rounded border text-xs ${isDark ? 'bg-slate-900 border-slate-700 text-slate-200' : 'bg-white border-slate-300'}`}
          >
            <option value={25}>25</option>
            <option value={50}>50</option>
            <option value={100}>100</option>
            <option value={500}>500</option>
          </select>
          <span className="ml-2 font-mono text-[11px]">
            Showing {totalRows === 0 ? 0 : safePage * pageSize + 1}–{Math.min((safePage + 1) * pageSize, totalRows)} of {totalRows}
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            disabled={safePage === 0}
            onClick={() => setPage((p) => Math.max(0, p - 1))}
            className={`px-2.5 py-1 rounded border text-xs disabled:opacity-40 transition ${
              isDark ? 'border-slate-700 hover:bg-slate-800' : 'border-slate-300 hover:bg-slate-100'
            }`}
          >
            Previous
          </button>
          <span className="font-mono text-[11px] px-1">
            {safePage + 1} / {totalPages}
          </span>
          <button
            disabled={safePage >= totalPages - 1}
            onClick={() => setPage((p) => Math.min(totalPages - 1, p + 1))}
            className={`px-2.5 py-1 rounded border text-xs disabled:opacity-40 transition ${
              isDark ? 'border-slate-700 hover:bg-slate-800' : 'border-slate-300 hover:bg-slate-100'
            }`}
          >
            Next
          </button>
        </div>
      </div>
    </div>
  );
};
