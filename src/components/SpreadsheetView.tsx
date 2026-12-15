/**
 * Official Documentation:
 * - React Hooks (useState, useMemo, useEffect, useRef, useCallback): https://react.dev/reference/react
 * - write-excel-file (Browser .xlsx export): https://gitlab.com/catamphetamine/write-excel-file
 * - read-excel-file (Browser .xlsx import): https://gitlab.com/catamphetamine/read-excel-file
 * - RFC 4180 CSV Format Specification: https://datatracker.ietf.org/doc/html/rfc4180
 * - MDN KeyboardEvent API (grid navigation): https://developer.mozilla.org/en-US/docs/Web/API/KeyboardEvent
 * - Tailwind CSS v4: https://tailwindcss.com/docs
 */
import React, { useState, useMemo, useEffect, useRef, useCallback } from 'react';
import writeXlsxFile from 'write-excel-file/browser';
import readXlsxFile from 'read-excel-file/browser';
import {
  AlertCircle,
  ArrowLeft,
  Bold,
  DollarSign,
  Download,
  FileSpreadsheet,
  Italic,
  Percent,
  Plus,
  Upload,
  X,
} from 'lucide-react';

export interface SpreadsheetCell {
  raw: string | number | null;
  formatted?: string;
  formula?: string;
  isBold?: boolean;
  isItalic?: boolean;
  textColor?: string;
  bgColor?: string;
  formatType?: 'text' | 'currency' | 'percent' | 'decimal';
}

export interface SheetData {
  id: string;
  name: string;
  rows: number;
  cols: number;
  data: Record<string, SpreadsheetCell>; // key: "row_col", e.g. "0_0" for A1
}

export interface InitialSpreadsheetSheet {
  name: string;
  columns: string[];
  values: any[][];
}

interface SpreadsheetViewProps {
  initialSheets?: InitialSpreadsheetSheet[];
  sourceInfo?: {
    type: 'query' | 'table';
    id?: string;
    name: string;
  } | null;
  onReturnToSource?: () => void;
  onClose?: () => void;
  theme?: 'vs-dark' | 'vs-light';
}

// Convert column index (0-based) to letter (A, B, ..., Z, AA, AB...)
function colToLetter(colIndex: number): string {
  let letter = '';
  let temp = colIndex;
  while (temp >= 0) {
    letter = String.fromCharCode((temp % 26) + 65) + letter;
    temp = Math.floor(temp / 26) - 1;
  }
  return letter;
}

// Convert letter (A, B, C...) to 0-based column index
function letterToCol(letter: string): number {
  let col = 0;
  for (let i = 0; i < letter.length; i++) {
    col = col * 26 + (letter.charCodeAt(i) - 64);
  }
  return col - 1;
}

/**
 * Strictly parses a value into a finite number, returning null for blanks/nulls/non-numbers.
 */
function parseStrictNumeric(val: unknown): number | null {
  if (val === null || val === undefined || typeof val === 'boolean') return null;
  if (typeof val === 'number') return Number.isFinite(val) ? val : null;
  if (typeof val === 'string') {
    const trimmed = val.trim();
    if (trimmed === '') return null;
    const num = Number(trimmed);
    return Number.isFinite(num) ? num : null;
  }
  return null;
}

/**
 * Converts optional initial query/table sheets into editable SheetData structures.
 */
function buildSheetsFromInitial(initialSheets?: InitialSpreadsheetSheet[]): SheetData[] {
  if (initialSheets && initialSheets.length > 0) {
    return initialSheets.map((s, sIdx) => {
      const sheetData: Record<string, SpreadsheetCell> = {};
      const colCount = Math.max(s.columns.length, 12);
      const rowCount = Math.max(s.values.length + 1, 30);

      // Header row (row 0)
      s.columns.forEach((colName, cIdx) => {
        sheetData[`0_${cIdx}`] = {
          raw: colName,
          isBold: true,
          bgColor: '#1e293b',
          textColor: '#f8fafc',
        };
      });

      // Data rows (rows 1..N)
      s.values.forEach((row, rIdx) => {
        row.forEach((cellVal, cIdx) => {
          const num = parseStrictNumeric(cellVal);
          sheetData[`${rIdx + 1}_${cIdx}`] = {
            raw: num !== null ? num : cellVal,
            formatType: num !== null ? 'decimal' : 'text',
          };
        });
      });

      return {
        id: `sheet_${sIdx}`,
        name: s.name || `Sheet${sIdx + 1}`,
        rows: rowCount,
        cols: colCount,
        data: sheetData,
      };
    });
  }

  // Default blank workbook
  return [
    {
      id: 'sheet_1',
      name: 'Sheet1',
      rows: 40,
      cols: 16,
      data: {},
    },
  ];
}

/**
 * RFC 4180 compliant CSV parser supporting quoted fields, embedded commas, escaped quotes (""),
 * and CRLF/LF newlines inside quoted strings.
 */
function parseCsvText(text: string): string[][] {
  const rows: string[][] = [];
  let currentRow: string[] = [];
  let currentField = '';
  let inQuotes = false;

  // Strip UTF-8 BOM if present
  const input = text.charCodeAt(0) === 0xfeff ? text.slice(1) : text;

  for (let i = 0; i < input.length; i++) {
    const ch = input[i];
    if (inQuotes) {
      if (ch === '"') {
        if (input[i + 1] === '"') {
          currentField += '"';
          i += 1;
        } else {
          inQuotes = false;
        }
      } else {
        currentField += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      currentRow.push(currentField);
      currentField = '';
    } else if (ch === '\r') {
      if (input[i + 1] === '\n') i += 1;
      currentRow.push(currentField);
      rows.push(currentRow);
      currentRow = [];
      currentField = '';
    } else if (ch === '\n') {
      currentRow.push(currentField);
      rows.push(currentRow);
      currentRow = [];
      currentField = '';
    } else {
      currentField += ch;
    }
  }

  // Push trailing row if non-empty
  if (currentField !== '' || currentRow.length > 0) {
    currentRow.push(currentField);
    rows.push(currentRow);
  }

  return rows.filter((row) => row.some((cell) => cell.trim() !== ''));
}

type EvaluatedRawValue = number | string | null;

/**
 * Recursively evaluates a cell on a specific sheet, supporting chained formulas
 * (e.g. =A6*1.2 where A6 is =SUM(A1:A5)) and detecting circular references (#CYCLE!).
 */
function evaluateCellRaw(
  key: string,
  sheet: SheetData,
  visited: Set<string>,
  memo: Map<string, EvaluatedRawValue>
): EvaluatedRawValue {
  if (memo.has(key)) return memo.get(key) ?? null;
  if (visited.has(key)) return '#CYCLE!';

  const cell = sheet.data[key];
  if (!cell || cell.raw === null || cell.raw === undefined) {
    memo.set(key, null);
    return null;
  }

  const rawStr = String(cell.raw);
  if (!rawStr.startsWith('=')) {
    memo.set(key, cell.raw);
    return cell.raw;
  }

  const nextVisited = new Set(visited);
  nextVisited.add(key);

  let computed: EvaluatedRawValue = '#VALUE!';
  try {
    const formula = rawStr.slice(1).toUpperCase().trim();

    // 1. Range aggregate functions: SUM, AVERAGE, AVG, COUNT, MIN, MAX
    const rangeMatch = formula.match(/^(SUM|AVERAGE|AVG|COUNT|MIN|MAX)\(([A-Z]+)(\d+):([A-Z]+)(\d+)\)$/);
    if (rangeMatch) {
      const [, func, startColLetter, startRowStr, endColLetter, endRowStr] = rangeMatch;
      const startC = letterToCol(startColLetter);
      const endC = letterToCol(endColLetter);
      const startR = parseInt(startRowStr, 10) - 1;
      const endR = parseInt(endRowStr, 10) - 1;

      const numbers: number[] = [];
      let propagatedError: string | null = null;

      outer: for (let r = Math.min(startR, endR); r <= Math.max(startR, endR); r++) {
        for (let c = Math.min(startC, endC); c <= Math.max(startC, endC); c++) {
          const depKey = `${r}_${c}`;
          const depVal = evaluateCellRaw(depKey, sheet, nextVisited, memo);
          if (typeof depVal === 'string' && depVal.startsWith('#')) {
            propagatedError = depVal;
            break outer;
          }
          const num = parseStrictNumeric(depVal);
          if (num !== null) {
            numbers.push(num);
          }
        }
      }

      if (propagatedError) {
        computed = propagatedError;
      } else {
        let result = 0;
        if (func === 'SUM') {
          result = numbers.reduce((a, b) => a + b, 0);
        } else if (func === 'AVERAGE' || func === 'AVG') {
          result = numbers.length > 0 ? numbers.reduce((a, b) => a + b, 0) / numbers.length : 0;
        } else if (func === 'COUNT') {
          result = numbers.length;
        } else if (func === 'MIN') {
          result = numbers.length > 0 ? Math.min(...numbers) : 0;
        } else if (func === 'MAX') {
          result = numbers.length > 0 ? Math.max(...numbers) : 0;
        }
        computed = Math.round(result * 1000) / 1000;
      }
    } else {
      // 2. Arithmetic expressions referencing other cells (supports chained formulas)
      let propagatedError: string | null = null;
      const parsedExpr = formula.replace(/([A-Z]+)(\d+)/g, (_match, colLet, rowStr) => {
        const c = letterToCol(colLet);
        const r = parseInt(rowStr, 10) - 1;
        const depVal = evaluateCellRaw(`${r}_${c}`, sheet, nextVisited, memo);
        if (typeof depVal === 'string' && depVal.startsWith('#')) {
          propagatedError = depVal;
          return '0';
        }
        const num = parseStrictNumeric(depVal);
        return num === null ? '0' : String(num);
      });

      if (propagatedError) {
        computed = propagatedError;
      } else if (/^[0-9+\-*/().\s]+$/.test(parsedExpr)) {
        // Safely evaluate validated arithmetic-only expression
        const calc = Function(`'use strict'; return (${parsedExpr})`)();
        const numCalc = Number(calc);
        if (!Number.isFinite(numCalc)) {
          computed = '#DIV/0!';
        } else {
          computed = Math.round(numCalc * 1000) / 1000;
        }
      } else {
        computed = '#VALUE!';
      }
    }
  } catch {
    computed = '#ERR!';
  }

  memo.set(key, computed);
  return computed;
}

/**
 * Formats an evaluated cell value according to its display formatType (currency, percent, etc.).
 */
function formatCellDisplay(cell: SpreadsheetCell | undefined, evaluated: EvaluatedRawValue): string {
  if (evaluated === null || evaluated === undefined) return '';
  if (typeof evaluated === 'string' && evaluated.startsWith('#')) return evaluated;

  if (cell?.formatType === 'currency') {
    const num = parseStrictNumeric(evaluated);
    return num === null
      ? String(evaluated)
      : `$${num.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  }
  if (cell?.formatType === 'percent') {
    const num = parseStrictNumeric(evaluated);
    return num === null ? String(evaluated) : `${(num * 100).toFixed(1)}%`;
  }
  return String(evaluated);
}

/**
 * Evaluates all populated cells in a sheet once and returns both raw and formatted lookup maps.
 */
function evaluateSheet(sheet: SheetData): {
  rawMap: Map<string, EvaluatedRawValue>;
  displayMap: Map<string, string>;
} {
  const rawMap = new Map<string, EvaluatedRawValue>();
  const displayMap = new Map<string, string>();
  const keys = Object.keys(sheet.data);
  for (let i = 0; i < keys.length; i++) {
    const key = keys[i];
    const evaluated = evaluateCellRaw(key, sheet, new Set(), rawMap);
    displayMap.set(key, formatCellDisplay(sheet.data[key], evaluated));
  }
  return { rawMap, displayMap };
}

/**
 * Builds a safe .xlsx download filename from the active table or query name.
 */
function buildExportFileName(sourceName?: string): string {
  if (!sourceName || !sourceName.trim()) return 'gaw_workbook.xlsx';
  const cleaned = sourceName
    .replace(/\.sql$/i, '')
    .trim()
    .replace(/[^a-zA-Z0-9._-]+/g, '_')
    .replace(/^_+|_+$/g, '');
  return cleaned ? `${cleaned}.xlsx` : 'gaw_workbook.xlsx';
}

export const SpreadsheetView: React.FC<SpreadsheetViewProps> = ({
  initialSheets,
  sourceInfo,
  onReturnToSource,
  onClose,
  theme = 'vs-dark',
}) => {
  const [sheets, setSheets] = useState<SheetData[]>(() => buildSheetsFromInitial(initialSheets));
  const [activeSheetIndex, setActiveSheetIndex] = useState(0);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);
  const isFirstMountRef = useRef(true);

  // Selection & editing state
  const [selectedCell, setSelectedCell] = useState<{ row: number; col: number }>({ row: 0, col: 0 });
  const [editingCell, setEditingCell] = useState<{ row: number; col: number } | null>(null);
  const [editValue, setEditValue] = useState<string>('');
  const editInputRef = useRef<HTMLInputElement>(null);
  const gridContainerRef = useRef<HTMLDivElement>(null);

  // Sync workbook whenever a new initialSheets prop is passed into an already-mounted SpreadsheetView
  useEffect(() => {
    if (isFirstMountRef.current) {
      isFirstMountRef.current = false;
      return;
    }
    if (initialSheets && initialSheets.length > 0) {
      setSheets(buildSheetsFromInitial(initialSheets));
      setActiveSheetIndex(0);
      setSelectedCell({ row: 0, col: 0 });
      setEditingCell(null);
      setErrorBanner(null);
    }
  }, [initialSheets]);

  const safeSheetIndex = Math.min(activeSheetIndex, Math.max(0, sheets.length - 1));
  const activeSheet = sheets[safeSheetIndex] || sheets[0];

  // Focus inline cell input when editing starts inside the grid
  useEffect(() => {
    if (editingCell && editInputRef.current) {
      editInputRef.current.focus();
    }
  }, [editingCell]);

  // Memoize evaluated display values for the active sheet so formula-bar typing or selection
  // changes never re-evaluate the entire sheet on every keystroke.
  const evaluatedDisplayMap = useMemo(() => {
    return evaluateSheet(activeSheet).displayMap;
  }, [activeSheet]);

  // Selected cell metadata
  const selectedKey = `${selectedCell.row}_${selectedCell.col}`;
  const currentCellObj = activeSheet.data[selectedKey] || { raw: '' };

  // Commit Cell Edit
  const commitEdit = useCallback(
    (row: number, col: number, value: string) => {
      const key = `${row}_${col}`;
      setSheets((prev) => {
        const next = [...prev];
        const targetIdx = Math.min(activeSheetIndex, next.length - 1);
        const curSheet = { ...next[targetIdx] };
        const currentCell = curSheet.data[key] || { raw: '' };

        let parsedRaw: string | number = value;
        if (!value.startsWith('=')) {
          const num = parseStrictNumeric(value);
          if (num !== null) {
            parsedRaw = num;
          }
        }

        curSheet.data = {
          ...curSheet.data,
          [key]: {
            ...currentCell,
            raw: parsedRaw,
          },
        };
        next[targetIdx] = curSheet;
        return next;
      });
      setEditingCell(null);
    },
    [activeSheetIndex]
  );

  // Format toggles
  const updateSelectedCellFormat = (updates: Partial<SpreadsheetCell>) => {
    setSheets((prev) => {
      const next = [...prev];
      const targetIdx = Math.min(activeSheetIndex, next.length - 1);
      const curSheet = { ...next[targetIdx] };
      const cur = curSheet.data[selectedKey] || { raw: '' };

      curSheet.data = {
        ...curSheet.data,
        [selectedKey]: {
          ...cur,
          ...updates,
        },
      };
      next[targetIdx] = curSheet;
      return next;
    });
  };

  // Add sheet
  const addSheet = () => {
    if (editingCell) {
      commitEdit(editingCell.row, editingCell.col, editValue);
    }
    const newIdx = sheets.length + 1;
    const newSheet: SheetData = {
      id: `sheet_${Date.now()}`,
      name: `Sheet${newIdx}`,
      rows: 40,
      cols: 16,
      data: {},
    };
    setSheets([...sheets, newSheet]);
    setActiveSheetIndex(sheets.length);
    setSelectedCell({ row: 0, col: 0 });
  };

  // Add Row
  const addRow = () => {
    setSheets((prev) => {
      const next = [...prev];
      const targetIdx = Math.min(activeSheetIndex, next.length - 1);
      next[targetIdx] = { ...next[targetIdx], rows: next[targetIdx].rows + 5 };
      return next;
    });
  };

  // Add Column
  const addCol = () => {
    setSheets((prev) => {
      const next = [...prev];
      const targetIdx = Math.min(activeSheetIndex, next.length - 1);
      next[targetIdx] = { ...next[targetIdx], cols: next[targetIdx].cols + 3 };
      return next;
    });
  };

  // Keyboard navigation on the spreadsheet grid (Arrows, Tab, Enter, Delete/Backspace, type-to-edit)
  const handleGridKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    // Let active inline cell input handle its own keys
    if (editingCell) return;

    const { row, col } = selectedCell;
    const maxRow = activeSheet.rows - 1;
    const maxCol = activeSheet.cols - 1;

    if (e.key === 'ArrowUp') {
      e.preventDefault();
      setSelectedCell({ row: Math.max(0, row - 1), col });
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      setSelectedCell({ row: Math.min(maxRow, row + 1), col });
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      setSelectedCell({ row, col: Math.max(0, col - 1) });
    } else if (e.key === 'ArrowRight') {
      e.preventDefault();
      setSelectedCell({ row, col: Math.min(maxCol, col + 1) });
    } else if (e.key === 'Tab') {
      e.preventDefault();
      const nextCol = e.shiftKey ? Math.max(0, col - 1) : Math.min(maxCol, col + 1);
      setSelectedCell({ row, col: nextCol });
    } else if (e.key === 'Enter' || e.key === 'F2') {
      e.preventDefault();
      setEditingCell({ row, col });
      setEditValue(String(activeSheet.data[`${row}_${col}`]?.raw ?? ''));
    } else if (e.key === 'Delete' || e.key === 'Backspace') {
      e.preventDefault();
      commitEdit(row, col, '');
    } else if (e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) {
      // Typing any printable character immediately begins editing with that character
      e.preventDefault();
      setEditingCell({ row, col });
      setEditValue(e.key);
    }
  };

  // Export to Excel (.xlsx) — evaluates each sheet against its OWN cell data
  const exportToExcel = async () => {
    setErrorBanner(null);
    if (editingCell) {
      commitEdit(editingCell.row, editingCell.col, editValue);
    }
    try {
      const sheetsData = sheets.map((sheet) => {
        const { rawMap } = evaluateSheet(sheet);
        const rows: any[][] = [];
        for (let r = 0; r < sheet.rows; r++) {
          const row: any[] = [];
          let hasContent = false;
          for (let c = 0; c < sheet.cols; c++) {
            const key = `${r}_${c}`;
            const cell = sheet.data[key];
            const evaluated = rawMap.has(key) ? rawMap.get(key) ?? null : cell?.raw ?? null;
            if (evaluated !== null && evaluated !== '') hasContent = true;

            const num = parseStrictNumeric(evaluated);
            let exportVal: string | number | null;
            if (num !== null) {
              exportVal = num;
            } else if (evaluated !== null && evaluated !== '') {
              exportVal = String(evaluated);
            } else {
              exportVal = null;
            }

            row.push({
              value: exportVal,
              fontWeight: cell?.isBold ? 'bold' : undefined,
            });
          }
          if (hasContent || r < 10) {
            rows.push(row);
          }
        }
        return {
          sheet: sheet.name.slice(0, 31),
          data: rows,
        };
      });

      await writeXlsxFile(sheetsData).toFile(buildExportFileName(sourceInfo?.name));
    } catch (err: any) {
      setErrorBanner(`Export failed: ${err?.message || 'Unable to generate .xlsx workbook.'}`);
    }
  };

  // Import Excel (.xlsx) or RFC 4180 CSV
  const importExcel = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setErrorBanner(null);

    try {
      const lowerName = file.name.toLowerCase();

      if (lowerName.endsWith('.csv')) {
        const text = await file.text();
        const parsedRows = parseCsvText(text);
        const sheetData: Record<string, SpreadsheetCell> = {};
        let maxCol = 12;

        parsedRows.forEach((parts, rIdx) => {
          if (parts.length > maxCol) maxCol = parts.length;
          parts.forEach((cellVal, cIdx) => {
            const trimmed = cellVal.trim();
            const num = parseStrictNumeric(trimmed);
            sheetData[`${rIdx}_${cIdx}`] = {
              raw: num !== null ? num : trimmed,
              isBold: rIdx === 0,
            };
          });
        });

        const newSheet: SheetData = {
          id: `sheet_imp_${Date.now()}`,
          name: file.name.replace(/\.csv$/i, '').slice(0, 31) || 'Imported CSV',
          rows: Math.max(parsedRows.length + 10, 30),
          cols: Math.max(maxCol + 4, 16),
          data: sheetData,
        };
        setSheets([newSheet]);
        setActiveSheetIndex(0);
        setSelectedCell({ row: 0, col: 0 });
        setEditingCell(null);
        return;
      }

      if (lowerName.endsWith('.xls')) {
        setErrorBanner(
          'Legacy binary .xls files are not supported in the browser. Please re-save the file as .xlsx or .csv and import again.'
        );
        return;
      }

      // Read .xlsx file (read-excel-file/browser v9+ returns Sheet[] with { sheet, data })
      const rawResult: unknown = await readXlsxFile(file);
      const importedSheets: SheetData[] = [];

      if (Array.isArray(rawResult) && rawResult.length > 0) {
        const isMultiSheet =
          typeof rawResult[0] === 'object' &&
          rawResult[0] !== null &&
          !Array.isArray(rawResult[0]) &&
          'data' in (rawResult[0] as Record<string, unknown>);

        const normalizedList: Array<{ sheet: string; data: any[][] }> = isMultiSheet
          ? (rawResult as Array<{ sheet?: string; data?: any[][] }>).map((item, idx) => ({
              sheet: item.sheet || `Sheet ${idx + 1}`,
              data: Array.isArray(item.data) ? item.data : [],
            }))
          : [
              {
                sheet: file.name.replace(/\.xlsx$/i, '').slice(0, 31) || 'Sheet 1',
                data: rawResult as any[][],
              },
            ];

        normalizedList.forEach((sheetObj, sIdx) => {
          const sheetRows = sheetObj.data;
          const sheetData: Record<string, SpreadsheetCell> = {};
          let maxCol = 12;

          sheetRows.forEach((row: any[], rIdx: number) => {
            if (!Array.isArray(row)) return;
            if (row.length > maxCol) maxCol = row.length;
            row.forEach((cellVal: any, cIdx: number) => {
              if (cellVal !== null && cellVal !== undefined) {
                sheetData[`${rIdx}_${cIdx}`] = {
                  raw: cellVal instanceof Date ? cellVal.toISOString().split('T')[0] : cellVal,
                  isBold: rIdx === 0,
                };
              }
            });
          });

          importedSheets.push({
            id: `sheet_imp_${sIdx}_${Date.now()}`,
            name: sheetObj.sheet.slice(0, 31),
            rows: Math.max(sheetRows.length + 10, 30),
            cols: Math.max(maxCol + 4, 16),
            data: sheetData,
          });
        });
      }

      if (importedSheets.length > 0) {
        setSheets(importedSheets);
        setActiveSheetIndex(0);
        setSelectedCell({ row: 0, col: 0 });
        setEditingCell(null);
      } else {
        setErrorBanner('The selected spreadsheet file did not contain any readable sheets.');
      }
    } catch (err: any) {
      setErrorBanner(`Import failed: ${err?.message || 'Unable to parse spreadsheet file.'}`);
    } finally {
      // Reset file input so selecting the same file again still fires onChange
      e.target.value = '';
    }
  };

  const isDark = theme === 'vs-dark';

  return (
    <div className={`flex flex-col h-full ${isDark ? 'bg-slate-900 text-slate-100' : 'bg-white text-slate-900'} overflow-hidden select-text`}>
      {/* Top Toolbar */}
      <div className={`flex flex-wrap items-center justify-between gap-2 px-3 py-2 border-b ${isDark ? 'bg-slate-950 border-slate-800' : 'bg-slate-100 border-slate-300'} text-xs`}>
        <div className="flex items-center gap-2">
          <FileSpreadsheet className="w-4 h-4 text-emerald-500" />
          <span className="font-bold text-sm">Gawkyy Interactive Spreadsheet</span>
        </div>

        {/* Formatting controls */}
        <div className="flex items-center gap-1">
          <button
            onClick={() => updateSelectedCellFormat({ isBold: !currentCellObj.isBold })}
            className={`p-1.5 rounded transition ${currentCellObj.isBold ? 'bg-blue-600 text-white' : isDark ? 'hover:bg-slate-800 text-slate-300' : 'hover:bg-slate-200'}`}
            title="Bold"
          >
            <Bold className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={() => updateSelectedCellFormat({ isItalic: !currentCellObj.isItalic })}
            className={`p-1.5 rounded transition ${currentCellObj.isItalic ? 'bg-blue-600 text-white' : isDark ? 'hover:bg-slate-800 text-slate-300' : 'hover:bg-slate-200'}`}
            title="Italic"
          >
            <Italic className="w-3.5 h-3.5" />
          </button>
          <div className={`h-4 w-px mx-1 ${isDark ? 'bg-slate-700' : 'bg-slate-300'}`} />

          {/* Number Formats */}
          <button
            onClick={() => updateSelectedCellFormat({ formatType: currentCellObj.formatType === 'currency' ? 'text' : 'currency' })}
            className={`p-1.5 rounded transition ${currentCellObj.formatType === 'currency' ? 'bg-emerald-600 text-white' : isDark ? 'hover:bg-slate-800 text-slate-300' : 'hover:bg-slate-200'}`}
            title="Currency Format ($)"
          >
            <DollarSign className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={() => updateSelectedCellFormat({ formatType: currentCellObj.formatType === 'percent' ? 'text' : 'percent' })}
            className={`p-1.5 rounded transition ${currentCellObj.formatType === 'percent' ? 'bg-blue-600 text-white' : isDark ? 'hover:bg-slate-800 text-slate-300' : 'hover:bg-slate-200'}`}
            title="Percentage Format (%)"
          >
            <Percent className="w-3.5 h-3.5" />
          </button>
          <div className={`h-4 w-px mx-1 ${isDark ? 'bg-slate-700' : 'bg-slate-300'}`} />

          {/* Add Rows / Columns */}
          <button
            onClick={addRow}
            className={`px-2 py-1 rounded border text-xs ${isDark ? 'border-slate-700 hover:bg-slate-800' : 'border-slate-300 hover:bg-slate-200'}`}
            title="Add 5 more rows"
          >
            + Row
          </button>
          <button
            onClick={addCol}
            className={`px-2 py-1 rounded border text-xs ${isDark ? 'border-slate-700 hover:bg-slate-800' : 'border-slate-300 hover:bg-slate-200'}`}
            title="Add 3 more columns"
          >
            + Col
          </button>
        </div>

        {/* Import, Export & Return Controls */}
        <div className="flex items-center gap-2">
          {onReturnToSource && (
            <button
              onClick={onReturnToSource}
              className="flex items-center gap-1.5 px-3 py-1 rounded bg-blue-600 hover:bg-blue-500 text-white font-semibold text-xs shadow-sm transition active:scale-95 cursor-pointer"
              title={`Return to ${sourceInfo?.type === 'table' ? 'Table' : sourceInfo?.type === 'query' ? 'Query' : 'Query or Table'} View (${sourceInfo?.name || 'View'})`}
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>
                Return to {sourceInfo?.type === 'table' ? 'Table View' : sourceInfo?.type === 'query' ? 'Query View' : 'Query or Table View'} {sourceInfo?.name ? `(${sourceInfo.name.replace(/\.sql$/i, '')})` : ''}
              </span>
            </button>
          )}

          <label className={`flex items-center gap-1 px-2.5 py-1 rounded border text-xs cursor-pointer ${isDark ? 'border-slate-700 hover:bg-slate-800 text-slate-300' : 'border-slate-300 hover:bg-slate-200'}`}>
            <Upload className="w-3 h-3" />
            <span>Import .xlsx / .csv</span>
            <input type="file" accept=".xlsx,.csv" onChange={importExcel} className="hidden" />
          </label>

          <button
            onClick={exportToExcel}
            className="flex items-center gap-1 px-2.5 py-1 rounded bg-emerald-600 hover:bg-emerald-500 text-white font-medium text-xs shadow-sm transition"
          >
            <Download className="w-3 h-3" />
            <span>Export .xlsx</span>
          </button>

          {onClose && (
            <button
              onClick={onClose}
              className={`p-1 rounded ml-1 ${isDark ? 'text-slate-400 hover:text-white hover:bg-slate-800' : 'text-slate-500 hover:text-slate-900 hover:bg-slate-200'}`}
              title="Close Spreadsheet"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* Inline Import / Export Error Banner */}
      {errorBanner && (
        <div
          role="alert"
          className={`flex items-center justify-between gap-2 px-3 py-2 border-b text-xs ${
            isDark
              ? 'bg-red-950/60 border-red-800/70 text-red-200'
              : 'bg-red-50 border-red-200 text-red-800'
          }`}
        >
          <div className="flex items-center gap-2 min-w-0">
            <AlertCircle className="w-4 h-4 text-red-500 flex-shrink-0" />
            <span className="truncate">{errorBanner}</span>
          </div>
          <button
            type="button"
            onClick={() => setErrorBanner(null)}
            className={`p-0.5 rounded ${isDark ? 'hover:bg-red-900/60 text-red-300' : 'hover:bg-red-100 text-red-700'}`}
            title="Dismiss error"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Formula Bar */}
      <div className={`flex items-center gap-2 px-3 py-1.5 border-b text-xs ${isDark ? 'bg-slate-900 border-slate-800' : 'bg-slate-50 border-slate-200'}`}>
        <span
          className={`font-mono font-bold w-12 text-blue-500 px-1 text-center py-0.5 rounded border ${
            isDark ? 'bg-slate-800/80 border-slate-700' : 'bg-white border-slate-300'
          }`}
        >
          {colToLetter(selectedCell.col)}{selectedCell.row + 1}
        </span>
        <span className="text-slate-500 font-mono">fx</span>
        <input
          type="text"
          value={editingCell ? editValue : String(currentCellObj.raw ?? '')}
          onChange={(e) => {
            if (!editingCell) {
              setEditingCell(selectedCell);
            }
            setEditValue(e.target.value);
          }}
          onBlur={() => {
            if (editingCell) {
              commitEdit(editingCell.row, editingCell.col, editValue);
            }
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              commitEdit(selectedCell.row, selectedCell.col, editingCell ? editValue : String(currentCellObj.raw ?? ''));
              gridContainerRef.current?.focus();
            } else if (e.key === 'Escape') {
              setEditingCell(null);
              gridContainerRef.current?.focus();
            }
          }}
          placeholder="Enter formula e.g. =SUM(A1:A10), =A1*1.2 or plain value"
          className={`flex-1 px-2.5 py-0.5 rounded border text-xs font-mono focus:outline-none focus:border-blue-500 ${isDark ? 'bg-slate-950 border-slate-700 text-slate-100' : 'bg-white border-slate-300'}`}
        />
      </div>

      {/* Grid Canvas (focusable for Arrow/Tab/Enter/Delete keyboard navigation) */}
      <div
        ref={gridContainerRef}
        tabIndex={0}
        onKeyDown={handleGridKeyDown}
        className="flex-1 overflow-auto relative focus:outline-none"
      >
        <table className="border-collapse text-xs table-fixed">
          <thead>
            <tr className={`sticky top-0 z-20 ${isDark ? 'bg-slate-800 text-slate-300' : 'bg-slate-200 text-slate-700'}`}>
              {/* Corner */}
              <th className={`w-12 h-6 border-b border-r text-center text-[10px] font-mono sticky left-0 z-30 ${isDark ? 'border-slate-700 bg-slate-800' : 'border-slate-300 bg-slate-200'}`}></th>
              {Array.from({ length: activeSheet.cols }).map((_, cIdx) => (
                <th
                  key={cIdx}
                  className={`w-28 h-6 border-b border-r text-center font-mono text-[11px] font-semibold ${isDark ? 'border-slate-700' : 'border-slate-300'}`}
                >
                  {colToLetter(cIdx)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {Array.from({ length: activeSheet.rows }).map((_, rIdx) => (
              <tr key={rIdx}>
                {/* Row Header */}
                <td className={`w-12 h-6 border-b border-r text-center font-mono text-[10px] sticky left-0 z-10 ${isDark ? 'border-slate-800 bg-slate-800/90 text-slate-400' : 'border-slate-300 bg-slate-100 text-slate-500'}`}>
                  {rIdx + 1}
                </td>
                {/* Data Cells */}
                {Array.from({ length: activeSheet.cols }).map((_, cIdx) => {
                  const key = `${rIdx}_${cIdx}`;
                  const cell = activeSheet.data[key];
                  const isSelected = selectedCell.row === rIdx && selectedCell.col === cIdx;
                  const isEditing = editingCell?.row === rIdx && editingCell?.col === cIdx;
                  const displayValue = evaluatedDisplayMap.get(key) ?? '';

                  return (
                    <td
                      key={cIdx}
                      onClick={() => {
                        // Commit any pending edit in another cell before switching selection
                        if (editingCell && (editingCell.row !== rIdx || editingCell.col !== cIdx)) {
                          commitEdit(editingCell.row, editingCell.col, editValue);
                        }
                        setSelectedCell({ row: rIdx, col: cIdx });
                        if (!editingCell || editingCell.row !== rIdx || editingCell.col !== cIdx) {
                          setEditingCell(null);
                        }
                        gridContainerRef.current?.focus();
                      }}
                      onDoubleClick={() => {
                        setSelectedCell({ row: rIdx, col: cIdx });
                        setEditingCell({ row: rIdx, col: cIdx });
                        setEditValue(String(cell?.raw ?? ''));
                      }}
                      className={`w-28 h-6 px-2 border-b border-r truncate relative transition-colors ${
                        isDark ? 'border-slate-800' : 'border-slate-200'
                      } ${isSelected ? (isDark ? 'ring-2 ring-blue-500 z-10 bg-blue-950/30' : 'ring-2 ring-blue-500 z-10 bg-blue-50') : ''}`}
                      style={{
                        fontWeight: cell?.isBold ? 'bold' : 'normal',
                        fontStyle: cell?.isItalic ? 'italic' : 'normal',
                        backgroundColor: cell?.bgColor || undefined,
                        color: cell?.textColor || undefined,
                      }}
                    >
                      {isEditing ? (
                        <input
                          ref={editInputRef}
                          type="text"
                          value={editValue}
                          onChange={(e) => setEditValue(e.target.value)}
                          onBlur={() => commitEdit(rIdx, cIdx, editValue)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              e.preventDefault();
                              commitEdit(rIdx, cIdx, editValue);
                              setSelectedCell({ row: Math.min(rIdx + 1, activeSheet.rows - 1), col: cIdx });
                              gridContainerRef.current?.focus();
                            } else if (e.key === 'Tab') {
                              e.preventDefault();
                              commitEdit(rIdx, cIdx, editValue);
                              const nextCol = e.shiftKey
                                ? Math.max(0, cIdx - 1)
                                : Math.min(activeSheet.cols - 1, cIdx + 1);
                              setSelectedCell({ row: rIdx, col: nextCol });
                              gridContainerRef.current?.focus();
                            } else if (e.key === 'Escape') {
                              e.preventDefault();
                              setEditingCell(null);
                              gridContainerRef.current?.focus();
                            }
                          }}
                          className={`absolute inset-0 w-full h-full px-2 text-xs font-mono border-none outline-none ${isDark ? 'bg-slate-900 text-white' : 'bg-white text-black'}`}
                        />
                      ) : (
                        <span>{displayValue}</span>
                      )}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Sheet Tabs Bar */}
      <div className={`flex items-center justify-between px-2 py-1 border-t text-xs ${isDark ? 'bg-slate-950 border-slate-800' : 'bg-slate-200 border-slate-300'}`}>
        <div className="flex items-center gap-1 overflow-x-auto">
          {sheets.map((s, idx) => (
            <button
              key={s.id}
              onClick={() => {
                if (editingCell) {
                  commitEdit(editingCell.row, editingCell.col, editValue);
                }
                setActiveSheetIndex(idx);
                setSelectedCell({ row: 0, col: 0 });
                setEditingCell(null);
              }}
              className={`px-3 py-1 rounded-t text-xs font-medium border-t border-x transition ${
                safeSheetIndex === idx
                  ? isDark
                    ? 'bg-slate-900 text-white border-slate-700 shadow-sm'
                    : 'bg-white text-slate-900 border-slate-300 shadow-sm'
                  : isDark
                  ? 'bg-slate-950 text-slate-400 border-transparent hover:text-slate-200'
                  : 'bg-slate-200 text-slate-600 border-transparent hover:text-slate-800'
              }`}
            >
              {s.name}
            </button>
          ))}
          <button
            onClick={addSheet}
            className={`p-1 rounded ${isDark ? 'hover:bg-slate-800 text-slate-400 hover:text-white' : 'hover:bg-slate-300 text-slate-600 hover:text-slate-900'}`}
            title="Add Sheet Tab"
          >
            <Plus className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className={`text-[11px] font-mono pr-2 ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
          {activeSheet.rows} R × {activeSheet.cols} C
        </div>
      </div>
    </div>
  );
};
