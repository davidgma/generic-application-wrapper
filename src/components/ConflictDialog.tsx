/**
 * Official Documentation:
 * - React Functional Components: https://react.dev/learn/your-first-component
 * - WAI-ARIA Dialog Pattern: https://www.w3.org/WAI/ARIA/apg/patterns/dialog-modal/
 * - Lucide React Icons: https://lucide.dev/guide/packages/lucide-react
 * - Tailwind CSS v4: https://tailwindcss.com/docs
 */
import React from 'react';
import { AlertTriangle, Clock, RefreshCw, Copy, Save } from 'lucide-react';
import { ConflictDetails } from '../types/storage';
import { formatProviderLabel } from '../engine/h2Bridge';

interface ConflictDialogProps {
  conflict: ConflictDetails;
  onKeepLocal: () => void;
  onReloadDisk: () => void;
  onSaveCopy: () => void;
  theme?: 'vs-dark' | 'vs-light';
}

export const ConflictDialog: React.FC<ConflictDialogProps> = ({
  conflict,
  onKeepLocal,
  onReloadDisk,
  onSaveCopy,
  theme = 'vs-dark',
}) => {
  const isDark = theme === 'vs-dark';
  const isH2 = conflict.source === 'h2';
  const externalLabel = isH2
    ? `${formatProviderLabel(conflict.provider)} (Clockie H2)`
    : 'Local Disk';

  // Intentionally non-dismissible via backdrop click or Escape so users must make an explicit
  // data-safety decision before resuming database operations.
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="conflict-dialog-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4"
    >
      <div
        className={`w-full max-w-lg rounded-xl shadow-2xl p-6 border ${
          isDark
            ? 'bg-slate-900 border-red-500/50 text-slate-100'
            : 'bg-white border-red-300 text-slate-900'
        }`}
      >
        <div className={`flex items-center gap-3 mb-3 ${isDark ? 'text-red-400' : 'text-red-600'}`}>
          <AlertTriangle className="w-6 h-6 flex-shrink-0" />
          <h2 id="conflict-dialog-title" className={`text-base font-bold ${isDark ? 'text-white' : 'text-slate-900'}`}>
            External File Conflict Detected
          </h2>
        </div>

        <p className={`text-xs mb-4 leading-relaxed ${isDark ? 'text-slate-300' : 'text-slate-600'}`}>
          The database file{' '}
          <strong className={`font-mono ${isDark ? 'text-white' : 'text-slate-900'}`}>{conflict.fileName}</strong>{' '}
          was modified on{' '}
          <strong className={isDark ? 'text-blue-300' : 'text-blue-700'}>{externalLabel}</strong> while you also had
          unsaved changes in Gawkyy, and the changes could not be merged automatically.
        </p>

        {/* Visual Comparison Box */}
        <div
          className={`grid grid-cols-2 gap-3 p-3 rounded-lg border text-xs mb-5 ${
            isDark ? 'bg-slate-950 border-slate-800' : 'bg-slate-50 border-slate-200'
          }`}
        >
          <div
            className={`p-2.5 rounded border ${
              isDark ? 'bg-slate-900/80 border-blue-500/30' : 'bg-white border-blue-200'
            }`}
          >
            <span className={`text-[11px] font-bold block mb-1 ${isDark ? 'text-blue-400' : 'text-blue-700'}`}>
              Local Gawkyy Memory
            </span>
            <div className={`font-semibold ${isDark ? 'text-slate-200' : 'text-slate-900'}`}>
              {(conflict.localSize / 1024).toFixed(1)} KB
            </div>
            <div className={`text-[11px] mt-1 flex items-center gap-1 ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
              <Clock className="w-3 h-3 text-slate-400" />
              <span>{conflict.localModifiedAt.toLocaleTimeString()}</span>
            </div>
          </div>

          <div
            className={`p-2.5 rounded border ${
              isDark ? 'bg-slate-900/80 border-red-500/30' : 'bg-white border-red-200'
            }`}
          >
            <span className={`text-[11px] font-bold block mb-1 ${isDark ? 'text-red-400' : 'text-red-700'}`}>
              Modified on {externalLabel}
            </span>
            <div className={`font-semibold ${isDark ? 'text-slate-200' : 'text-slate-900'}`}>
              {(conflict.diskSize / 1024).toFixed(1)} KB
            </div>
            <div className={`text-[11px] mt-1 flex items-center gap-1 ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
              <Clock className="w-3 h-3 text-slate-400" />
              <span>{conflict.diskModifiedAt.toLocaleTimeString()}</span>
            </div>
          </div>
        </div>

        <div className="space-y-2 text-xs">
          <button
            onClick={onKeepLocal}
            className={`w-full flex items-center justify-between p-3 rounded-lg border text-left transition cursor-pointer ${
              isDark
                ? 'bg-blue-600/20 hover:bg-blue-600/30 border-blue-500/40'
                : 'bg-blue-50 hover:bg-blue-100 border-blue-200'
            }`}
          >
            <div>
              <strong className={`block font-semibold ${isDark ? 'text-white' : 'text-blue-950'}`}>
                Keep Local Memory (Overwrite {externalLabel})
              </strong>
              <span className={`text-[11px] ${isDark ? 'text-blue-200' : 'text-blue-700'}`}>
                Forces writing your current in-memory SQLite state over the external version.
              </span>
            </div>
            <Save className={`w-4 h-4 flex-shrink-0 ${isDark ? 'text-blue-400' : 'text-blue-600'}`} />
          </button>

          <button
            onClick={onReloadDisk}
            className={`w-full flex items-center justify-between p-3 rounded-lg border text-left transition cursor-pointer ${
              isDark
                ? 'bg-red-950/40 hover:bg-red-950/60 border-red-700/50'
                : 'bg-red-50 hover:bg-red-100 border-red-200'
            }`}
          >
            <div>
              <strong className={`block font-semibold ${isDark ? 'text-white' : 'text-red-950'}`}>
                Reload from {externalLabel} (Discard Local)
              </strong>
              <span className={`text-[11px] ${isDark ? 'text-red-200' : 'text-red-700'}`}>
                Replaces the active database with the latest external version.
              </span>
            </div>
            <RefreshCw className={`w-4 h-4 flex-shrink-0 ${isDark ? 'text-red-400' : 'text-red-600'}`} />
          </button>

          <button
            onClick={onSaveCopy}
            className={`w-full flex items-center justify-between p-3 rounded-lg border text-left transition cursor-pointer ${
              isDark
                ? 'bg-emerald-950/40 hover:bg-emerald-950/60 border-emerald-700/50'
                : 'bg-emerald-50 hover:bg-emerald-100 border-emerald-200'
            }`}
          >
            <div>
              <strong className={`block font-semibold ${isDark ? 'text-white' : 'text-emerald-950'}`}>
                Save as New Copy (Keep Both)
              </strong>
              <span className={`text-[11px] ${isDark ? 'text-emerald-200' : 'text-emerald-700'}`}>
                Preserves the external file and saves your local edits into a new .sqlite copy.
              </span>
            </div>
            <Copy className={`w-4 h-4 flex-shrink-0 ${isDark ? 'text-emerald-400' : 'text-emerald-600'}`} />
          </button>
        </div>
      </div>
    </div>
  );
};
