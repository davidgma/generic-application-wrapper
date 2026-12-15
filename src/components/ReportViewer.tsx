/**
 * Official Documentation:
 * - React useMemo & useState: https://react.dev/reference/react/useMemo
 * - CSS Paged Media (@media print): https://developer.mozilla.org/en-US/docs/Web/CSS/@media#print
 * - Tailwind CSS v4: https://tailwindcss.com/docs
 */
import React, { useMemo, useState } from 'react';
import { Printer, Edit3, RefreshCw, ChevronLeft, Code2, AlertCircle } from 'lucide-react';
import { SQLiteEngine } from '../engine/sqliteEngine';
import { SavedReport, ReportConfig, ReportChartConfig } from '../types/report';
import { QueryResult } from '../types/sqlite';

interface ReportViewerProps {
  report: SavedReport;
  onEdit?: () => void;
  onOpenInIDE?: (tab?: { type: 'report'; id: string; name: string }) => void;
  onBack?: () => void;
  theme?: 'vs-dark' | 'vs-light';
}

/**
 * Strictly parses a SQL value into a finite number, returning null for null/blank/non-numeric values
 * so KPI cards and charts never display "$NaN" or "NaN%".
 */
const parseFiniteNumber = (val: unknown): number | null => {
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
 * Formats a chart bar value without hardcoding a currency prefix unless explicitly configured.
 */
const formatChartValue = (value: number, chart: ReportChartConfig): string => {
  if (!Number.isFinite(value)) return '0';
  let core: string;
  if (chart.format === 'currency') {
    core = `$${value.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  } else if (chart.format === 'percent') {
    core = `${(value * 100).toFixed(1)}%`;
  } else {
    core = value.toLocaleString();
  }
  return `${chart.valuePrefix ?? ''}${core}${chart.valueSuffix ?? ''}`;
};

export const ReportViewer: React.FC<ReportViewerProps> = ({
  report,
  onEdit,
  onOpenInIDE,
  onBack,
  theme = 'vs-dark',
}) => {
  const isDark = theme === 'vs-dark';
  const engine = SQLiteEngine.getInstance();
  const [refreshKey, setRefreshKey] = useState(0);

  // Parse config
  const config: ReportConfig = useMemo(() => {
    try {
      return JSON.parse(report.config);
    } catch {
      return {
        companyName: 'Company Name',
        reportTitle: report.name,
        subtitle: report.description,
        preparedBy: 'GAW Analytics',
        kpiCards: [],
        charts: [],
        tables: [],
      };
    }
  }, [report.config, report.name, report.description]);

  // Execute report queries and capture any SQL execution errors separately so they render visibly
  const { queryResults, queryErrors } = useMemo(() => {
    let sqlToRun = report.custom_sql;
    if (!sqlToRun && report.query_id) {
      const savedQueries = engine.getSavedQueries();
      const q = savedQueries.find((sq) => sq.id === report.query_id);
      if (q) sqlToRun = q.query;
    }

    if (!sqlToRun) {
      return { queryResults: [] as QueryResult[], queryErrors: [] as string[] };
    }

    try {
      const results = engine.exec(sqlToRun);
      const errors: string[] = [];
      results.forEach((res, idx) => {
        if (res.error) {
          errors.push(`Statement #${idx + 1}: ${res.error}`);
        } else if (res.columns.length === 1 && res.columns[0] === 'error' && res.values?.[0]?.[0]) {
          errors.push(`Statement #${idx + 1}: ${String(res.values[0][0])}`);
        }
      });
      return { queryResults: results, queryErrors: errors };
    } catch (err: any) {
      return {
        queryResults: [] as QueryResult[],
        queryErrors: [err?.message || 'Failed to execute report SQL query.'],
      };
    }
  }, [report, refreshKey, engine]);

  const handlePrint = () => {
    window.print();
  };

  return (
    <div
      className={`flex flex-col h-full overflow-y-auto print:h-auto print:overflow-visible ${
        isDark ? 'bg-slate-900 text-slate-100' : 'bg-slate-100 text-slate-900'
      }`}
    >
      {/* Non-printing Control Bar */}
      <div
        className={`print:hidden print-hidden flex items-center justify-between px-6 py-3 border-b sticky top-0 z-30 backdrop-blur ${
          isDark
            ? 'border-slate-800 bg-slate-950/85 text-slate-100'
            : 'border-slate-200 bg-white/90 text-slate-900'
        }`}
      >
        <div className="flex items-center gap-3">
          {onBack && (
            <button
              onClick={onBack}
              className={`p-1 rounded transition ${
                isDark
                  ? 'text-slate-400 hover:text-white hover:bg-slate-800'
                  : 'text-slate-500 hover:text-slate-900 hover:bg-slate-100'
              }`}
              title="Back"
            >
              <ChevronLeft className="w-5 h-5" />
            </button>
          )}
          <div>
            <h1 className={`text-sm font-bold ${isDark ? 'text-white' : 'text-slate-900'}`}>
              {report.name}
            </h1>
            <p className={`text-[11px] ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
              {report.description}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => setRefreshKey((k) => k + 1)}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded border text-xs transition ${
              isDark
                ? 'border-slate-700 hover:bg-slate-800 text-slate-300'
                : 'border-slate-300 hover:bg-slate-100 text-slate-700 bg-white'
            }`}
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Refresh Data</span>
          </button>
          {onEdit && (
            <button
              onClick={onEdit}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded border text-xs transition ${
                isDark
                  ? 'border-slate-700 hover:bg-slate-800 text-slate-300'
                  : 'border-slate-300 hover:bg-slate-100 text-slate-700 bg-white'
              }`}
            >
              <Edit3 className="w-3.5 h-3.5" />
              <span>Customize Report</span>
            </button>
          )}
          {onOpenInIDE && (
            <button
              onClick={() => onOpenInIDE({ type: 'report', id: report.id, name: report.name })}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded bg-blue-600 hover:bg-blue-500 text-white font-medium text-xs shadow-sm transition active:scale-95"
              title="Edit report definition in IDE Mode (Ctrl+Shift+F)"
            >
              <Code2 className="w-3.5 h-3.5" />
              <span>Edit in IDE</span>
              <kbd className="opacity-80 text-[10px] px-1 bg-black/30 rounded border border-white/20 font-mono ml-0.5">
                Ctrl+Shift+F
              </kbd>
            </button>
          )}
          <button
            onClick={handlePrint}
            className="flex items-center gap-1.5 px-4 py-1.5 rounded bg-blue-600 hover:bg-blue-500 text-white font-semibold text-xs shadow-md transition"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>Print / Save as PDF</span>
          </button>
        </div>
      </div>

      {/* Printable Report Canvas (always white paper surface for readability and print accuracy) */}
      <div className="flex-1 p-6 sm:p-10 flex justify-center print:p-0">
        <div
          className={`w-full max-w-4xl bg-white text-slate-900 rounded-xl p-8 sm:p-12 print:p-0 print:shadow-none print:w-full print:max-w-none print:rounded-none ${
            isDark ? 'shadow-2xl' : 'shadow-lg border border-slate-200 print:border-none'
          }`}
        >
          {/* Header Branding */}
          <div className="border-b-2 border-slate-900 pb-6 mb-8 flex flex-wrap justify-between items-start gap-4">
            <div>
              <div className="text-xs font-extrabold tracking-widest text-blue-700">
                {config.companyName || 'Northwind Global Corp'}
              </div>
              <h1 className="text-2xl sm:text-3xl font-black text-slate-900 mt-1 tracking-tight">
                {config.reportTitle || report.name}
              </h1>
              {config.subtitle && (
                <p className="text-sm text-slate-600 mt-1 font-medium">{config.subtitle}</p>
              )}
            </div>

            <div className="text-right text-xs text-slate-600 space-y-1">
              <div>
                <span className="text-slate-400">Date Generated: </span>
                <span className="font-semibold text-slate-800">
                  {new Date().toLocaleDateString(undefined, {
                    year: 'numeric',
                    month: 'short',
                    day: 'numeric',
                  })}
                </span>
              </div>
              {config.periodText && (
                <div>
                  <span className="text-slate-400">Reporting Period: </span>
                  <span className="font-semibold text-slate-800">{config.periodText}</span>
                </div>
              )}
              {config.preparedBy && (
                <div>
                  <span className="text-slate-400">Prepared by: </span>
                  <span className="font-semibold text-slate-800">{config.preparedBy}</span>
                </div>
              )}
              <div>
                <span className="inline-block px-2 py-0.5 text-[10px] font-bold rounded bg-slate-100 text-slate-700 border border-slate-300 tracking-wider">
                  Official Record
                </span>
              </div>
            </div>
          </div>

          {/* SQL Query Error Banner */}
          {queryErrors.length > 0 && (
            <div
              role="alert"
              className="mb-8 p-4 rounded-lg bg-red-50 border border-red-200 border-l-4 border-l-red-600 text-red-900 text-xs"
            >
              <div className="flex items-start gap-2.5">
                <AlertCircle className="w-4 h-4 text-red-600 flex-shrink-0 mt-0.5" />
                <div className="space-y-1 min-w-0">
                  <div className="font-bold text-red-800">Report Query Error</div>
                  {queryErrors.map((errMsg, idx) => (
                    <div key={idx} className="font-mono break-words text-red-700">
                      {errMsg}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* KPI Highlight Cards */}
          {config.kpiCards && config.kpiCards.length > 0 && (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-8">
              {config.kpiCards.map((kpi) => {
                const targetRes = queryResults[kpi.queryIndex || 0];
                let displayVal = '—';

                if (targetRes && !targetRes.error && targetRes.values.length > 0) {
                  const colIdx = targetRes.columns.indexOf(kpi.valueColumn);
                  if (colIdx !== -1) {
                    const raw = targetRes.values[0][colIdx];
                    if (raw !== null && raw !== undefined && raw !== '') {
                      const num = parseFiniteNumber(raw);
                      if (kpi.format === 'currency') {
                        displayVal =
                          num !== null
                            ? `$${num.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
                            : '—';
                      } else if (kpi.format === 'percent') {
                        displayVal = num !== null ? `${(num * 100).toFixed(1)}%` : '—';
                      } else if (kpi.format === 'number') {
                        displayVal = num !== null ? num.toLocaleString() : '—';
                      } else {
                        displayVal = String(raw);
                      }
                      if (displayVal !== '—' && (kpi.prefix || kpi.suffix)) {
                        displayVal = `${kpi.prefix ?? ''}${displayVal}${kpi.suffix ?? ''}`;
                      }
                    }
                  }
                }

                return (
                  <div
                    key={kpi.id}
                    className="p-4 rounded-lg bg-slate-50 border border-slate-200 shadow-sm print:border-slate-300"
                  >
                    <span className="text-xs font-bold text-slate-500 tracking-wider">
                      {kpi.title}
                    </span>
                    <div className="text-2xl font-black text-slate-900 mt-1">
                      {displayVal}
                    </div>
                    {kpi.subtitle && (
                      <p className="text-[11px] text-slate-500 mt-1">{kpi.subtitle}</p>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {/* Summary Bar Charts */}
          {config.charts && config.charts.length > 0 && (
            <div className="space-y-6 mb-8">
              {config.charts.map((chart) => {
                const targetRes = queryResults[chart.queryIndex || 0];
                if (!targetRes || targetRes.error || targetRes.values.length === 0) return null;

                const labelIdx = targetRes.columns.indexOf(chart.labelColumn);
                const valIdx = targetRes.columns.indexOf(chart.valueColumn);
                if (labelIdx === -1 || valIdx === -1) return null;

                const chartData = targetRes.values.map((row) => ({
                  label: row[labelIdx] === null || row[labelIdx] === undefined ? '—' : String(row[labelIdx]),
                  value: parseFiniteNumber(row[valIdx]) ?? 0,
                }));

                const maxVal = Math.max(...chartData.map((d) => Math.abs(d.value)), 1);

                return (
                  <div key={chart.id} className="p-5 rounded-lg border border-slate-200 bg-slate-50/50">
                    <h3 className="text-sm font-bold text-slate-800 mb-4 tracking-wider">
                      {chart.title}
                    </h3>

                    <div className="space-y-2.5">
                      {chartData.map((item, idx) => {
                        const pct = Math.round((Math.max(item.value, 0) / maxVal) * 100);
                        return (
                          <div key={idx} className="space-y-1">
                            <div className="flex justify-between text-xs font-semibold text-slate-700">
                              <span>{item.label}</span>
                              <span className="font-mono">{formatChartValue(item.value, chart)}</span>
                            </div>
                            <div className="w-full h-3 bg-slate-200 rounded-full overflow-hidden">
                              <div
                                className="h-full rounded-full transition-all duration-500"
                                style={{
                                  width: `${Math.max(pct, 2)}%`,
                                  backgroundColor: chart.color || '#2563eb',
                                }}
                              />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Report Data Tables */}
          {config.tables && config.tables.length > 0 && (
            <div className="space-y-8 mb-8">
              {config.tables.map((tableCfg) => {
                const targetRes = queryResults[tableCfg.queryIndex || 0];
                if (!targetRes || targetRes.error) return null;
                if (targetRes.columns.length === 1 && targetRes.columns[0] === 'error') return null;

                const colsToRender = tableCfg.columns || targetRes.columns;

                return (
                  <div key={tableCfg.id}>
                    <h3 className="text-sm font-bold text-slate-900 mb-2 tracking-wider">
                      {tableCfg.title || 'Data Breakdown'}
                    </h3>
                    <div className="overflow-x-auto border border-slate-300 rounded">
                      <table className="w-full text-left text-xs border-collapse">
                        <thead className="bg-slate-100 text-slate-800 border-b border-slate-300 font-semibold">
                          <tr>
                            {colsToRender.map((c, idx) => (
                              <th key={`${c}_${idx}`} className="py-2 px-3 border-r border-slate-200 last:border-r-0">
                                {c}
                              </th>
                            ))}
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-200 text-slate-800">
                          {targetRes.values.map((row, rIdx) => (
                            <tr key={rIdx} className="hover:bg-slate-50">
                              {colsToRender.map((c, idx) => {
                                const cIdx = tableCfg.columns ? targetRes.columns.indexOf(c) : idx;
                                const val = cIdx >= 0 ? row[cIdx] : undefined;
                                const isNum = typeof val === 'number';
                                return (
                                  <td
                                    key={`${c}_${idx}`}
                                    className={`py-2 px-3 border-r border-slate-200 last:border-r-0 ${isNum ? 'text-right font-mono' : ''}`}
                                  >
                                    {val === null || val === undefined ? '—' : String(val)}
                                  </td>
                                );
                              })}
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Commentary & Notes */}
          {config.notes && (
            <div className="p-4 rounded-lg bg-blue-50 border border-blue-200 text-xs text-blue-900 mb-8">
              <strong className="block font-semibold mb-1">Executive Notes:</strong>
              <p className="whitespace-pre-wrap">{config.notes}</p>
            </div>
          )}

          {/* Footer Branding & Disclaimer */}
          <div className="border-t border-slate-300 pt-4 mt-8 flex justify-between items-center text-[10px] text-slate-500">
            <span>Generated securely via Gawkyy • Embedded SQLite</span>
            <span>Confidential & Proprietary</span>
          </div>
        </div>
      </div>
    </div>
  );
};
