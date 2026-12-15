/**
 * Official Documentation:
 * - React Hooks (useState, useEffect, useMemo, useRef): https://react.dev/reference/react
 * - Lucide React Icons: https://lucide.dev/guide/packages/lucide-react
 * - Tailwind CSS Styling: https://tailwindcss.com/docs/styling-with-utility-classes
 * - SQLite ALTER TABLE & DDL Syntax: https://www.sqlite.org/lang_altertable.html
 */

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  CopyPlus,
  Database,
  Eye,
  FileCode,
  FileText,
  Info,
  Pencil,
  Table as TableIcon,
  X,
} from 'lucide-react';

/**
 * The five IDE workspace object types supported by Rename and Save As.
 */
export type IDEObjectKind = 'component' | 'table' | 'view' | 'query' | 'report';

/**
 * Optional reference list returned by SQLiteEngine.findSqlObjectReferences when renaming
 * a table or view so users receive a clear non-blocking heads-up before committing.
 */
export interface SqlReferenceSummary {
  queries: string[];
  reports: string[];
  views: string[];
}

export interface ObjectNameDialogProps {
  /** Whether the modal is visible. */
  isOpen: boolean;
  /** 'rename' renames the object in place; 'saveAs' creates a brand-new copy leaving the original intact. */
  mode: 'rename' | 'saveAs';
  /** The workspace object category being renamed or copied. */
  objectType: IDEObjectKind;
  /** Original name of the item (without file extension). */
  sourceName: string;
  /** True when copying a System component, System table, or System view into a new User copy. */
  isSourceSystem?: boolean;
  /** Pre-filled name shown when the modal opens. */
  initialName: string;
  /** Pre-filled optional description (shown on Save As for components, queries, and reports). */
  initialDescription?: string;
  /** Whether "Copy table rows (data)" starts checked when saving a copy of a table. */
  defaultCopyData?: boolean;
  /** Non-blocking impact scan for Table and View renames. */
  references?: SqlReferenceSummary;
  /** Current IDE theme. */
  isDark: boolean;
  /** Live validator returning an error message string if invalid, or null if valid. */
  validateName: (proposedName: string) => string | null;
  /** Called when the user cancels or clicks outside. */
  onCancel: () => void;
  /** Called with validated values when the user confirms. */
  onConfirm: (payload: { name: string; description: string; copyData: boolean }) => void;
}

const KIND_META: Record<
  IDEObjectKind,
  {
    singular: string;
    fieldLabel: string;
    placeholder: string;
    extensionHint?: string;
  }
> = {
  component: {
    singular: 'Component',
    fieldLabel: 'Component name (.tsx)',
    placeholder: 'e.g. Sales Dashboard',
    extensionHint: '.tsx',
  },
  table: {
    singular: 'Table',
    fieldLabel: 'Table name (SQLite)',
    placeholder: 'e.g. customers_archive',
  },
  view: {
    singular: 'View',
    fieldLabel: 'View name (SQLite)',
    placeholder: 'e.g. active_orders_view',
  },
  query: {
    singular: 'Query',
    fieldLabel: 'Query name',
    placeholder: 'e.g. Monthly Revenue Summary',
  },
  report: {
    singular: 'Report',
    fieldLabel: 'Report name (.json)',
    placeholder: 'e.g. Executive Summary',
    extensionHint: '.json',
  },
};

/**
 * Type-aware modal dialog shared by File -> Rename, File -> Save As, the IDE toolbar,
 * and the Explorer right-click context menu.
 *
 * Keeps all text selectable (never uses user-select: none) and avoids block capitals.
 */
export const ObjectNameDialog: React.FC<ObjectNameDialogProps> = ({
  isOpen,
  mode,
  objectType,
  sourceName,
  isSourceSystem = false,
  initialName,
  initialDescription = '',
  defaultCopyData = true,
  references,
  isDark,
  validateName,
  onCancel,
  onConfirm,
}) => {
  const [name, setName] = useState(initialName);
  const [description, setDescription] = useState(initialDescription);
  const [copyData, setCopyData] = useState(defaultCopyData);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  // Reset form values whenever the dialog opens for a new target
  useEffect(() => {
    if (!isOpen) return;
    setName(initialName);
    setDescription(initialDescription);
    setCopyData(defaultCopyData);
    setSubmitError(null);
    // Focus and select the name field on the next frame for fast keyboard workflow
    const timer = setTimeout(() => {
      inputRef.current?.focus();
      inputRef.current?.select();
    }, 20);
    return () => clearTimeout(timer);
  }, [isOpen, initialName, initialDescription, defaultCopyData]);

  // Close cleanly on Escape key
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        onCancel();
      }
    };
    window.addEventListener('keydown', handleKeyDown, true);
    return () => window.removeEventListener('keydown', handleKeyDown, true);
  }, [isOpen, onCancel]);

  const meta = KIND_META[objectType];

  // Run live validation so the user gets immediate feedback before clicking confirm
  const liveValidationError = useMemo(() => {
    if (!isOpen) return null;
    return validateName(name);
  }, [isOpen, name, validateName]);

  const displayedError = submitError || liveValidationError;
  const isUnchangedRename =
    mode === 'rename' && name.trim() === sourceName.trim();

  const totalReferences =
    (references?.queries.length || 0) +
    (references?.views.length || 0) +
    (references?.reports.length || 0);

  if (!isOpen) return null;

  const showDescriptionField =
    mode === 'saveAs' &&
    (objectType === 'component' || objectType === 'query' || objectType === 'report');

  const showCopyDataCheckbox = mode === 'saveAs' && objectType === 'table';

  const heading =
    mode === 'rename'
      ? `Rename ${meta.singular}`
      : isSourceSystem
      ? `Save System ${meta.singular} As User Copy`
      : `Save ${meta.singular} As…`;

  const subtitle =
    mode === 'rename'
      ? `Renaming "${sourceName}" in place across the database and Explorer.`
      : isSourceSystem
      ? `Creates a standalone editable User copy of "${sourceName}". The original System ${meta.singular.toLowerCase()} remains unchanged.`
      : `Creates a new copy of "${sourceName}" under a new name, leaving the original untouched.`;

  const confirmLabel =
    mode === 'rename'
      ? `Rename ${meta.singular}`
      : `Save Copy`;

  const renderObjectIcon = () => {
    const iconCls = 'w-5 h-5';
    if (mode === 'rename') return <Pencil className={iconCls} />;
    switch (objectType) {
      case 'component':
        return <FileCode className={iconCls} />;
      case 'table':
        return <TableIcon className={iconCls} />;
      case 'view':
        return <Eye className={iconCls} />;
      case 'query':
        return <Database className={iconCls} />;
      case 'report':
        return <FileText className={iconCls} />;
      default:
        return <CopyPlus className={iconCls} />;
    }
  };

  const handleSubmit = () => {
    const validationErr = validateName(name);
    if (validationErr) {
      setSubmitError(validationErr);
      return;
    }
    if (isUnchangedRename) {
      onCancel();
      return;
    }
    setSubmitError(null);
    onConfirm({
      name: name.trim(),
      description: description.trim(),
      copyData,
    });
  };

  return (
    <div
      onClick={onCancel}
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs select-text"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-label={heading}
        className={`w-full max-w-md rounded-xl p-6 shadow-2xl border select-text ${
          isDark
            ? 'bg-[#252526] border-[#454545] text-slate-200'
            : 'bg-white border-[#d4d4d4] text-slate-800'
        }`}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3 mb-4">
          <div className="flex items-center gap-3 min-w-0">
            <div
              className={`p-2.5 rounded-xl border flex items-center justify-center flex-shrink-0 ${
                mode === 'rename'
                  ? isDark
                    ? 'bg-blue-600/20 text-blue-400 border-blue-500/30'
                    : 'bg-blue-50 text-blue-600 border-blue-200'
                  : isDark
                  ? 'bg-emerald-600/20 text-emerald-400 border-emerald-500/30'
                  : 'bg-emerald-50 text-emerald-700 border-emerald-200'
              }`}
            >
              {renderObjectIcon()}
            </div>
            <div className="min-w-0">
              <h3 className="text-base font-bold leading-snug">{heading}</h3>
              <p className={`text-xs mt-0.5 ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                {subtitle}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onCancel}
            aria-label="Close dialog"
            className={`p-1 rounded transition cursor-pointer flex-shrink-0 ${
              isDark
                ? 'text-slate-400 hover:text-white hover:bg-slate-700'
                : 'text-slate-500 hover:text-slate-900 hover:bg-slate-100'
            }`}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Form Body */}
        <div className="space-y-4 mb-5">
          {/* Name Input */}
          <div>
            <label
              className={`block text-xs font-semibold mb-1.5 ${
                isDark ? 'text-slate-300' : 'text-slate-700'
              }`}
            >
              {meta.fieldLabel}
            </label>
            <div className="relative flex items-center">
              <input
                ref={inputRef}
                type="text"
                value={name}
                onChange={(e) => {
                  setName(e.target.value);
                  setSubmitError(null);
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleSubmit();
                  }
                }}
                placeholder={meta.placeholder}
                className={`w-full px-3 py-2 rounded text-xs focus:outline-none border ${
                  displayedError
                    ? isDark
                      ? 'bg-[#1e1e1e] border-red-500/70 text-white placeholder-slate-500 focus:border-red-400'
                      : 'bg-white border-red-400 text-slate-900 placeholder-slate-400 focus:border-red-500'
                    : isDark
                    ? 'bg-[#1e1e1e] border-[#454545] text-white placeholder-slate-500 focus:border-blue-500'
                    : 'bg-white border-slate-300 text-slate-900 placeholder-slate-400 focus:border-blue-600'
                }`}
              />
              {meta.extensionHint && (
                <span
                  className={`ml-2 text-xs font-mono flex-shrink-0 ${
                    isDark ? 'text-slate-400' : 'text-slate-500'
                  }`}
                >
                  {meta.extensionHint}
                </span>
              )}
            </div>

            {displayedError && (
              <div
                className={`mt-2 flex items-start gap-1.5 text-xs rounded-md px-2.5 py-2 border ${
                  isDark
                    ? 'bg-red-950/40 border-red-500/40 text-red-300'
                    : 'bg-red-50 border-red-200 text-red-700'
                }`}
              >
                <AlertCircle className="w-3.5 h-3.5 mt-0.5 flex-shrink-0" />
                <span>{displayedError}</span>
              </div>
            )}

            {/* Inform the user when the rename input still matches the original name */}
            {!displayedError && isUnchangedRename && (
              <p className={`mt-1.5 text-[11px] ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                Enter a different name to rename.
              </p>
            )}
          </div>

          {/* Optional Description Input on Save As */}
          {showDescriptionField && (
            <div>
              <label
                className={`block text-xs font-semibold mb-1.5 ${
                  isDark ? 'text-slate-300' : 'text-slate-700'
                }`}
              >
                Description (optional)
              </label>
              <input
                type="text"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleSubmit();
                  }
                }}
                placeholder={`Enter ${meta.singular.toLowerCase()} description...`}
                className={`w-full px-3 py-2 rounded text-xs focus:outline-none border ${
                  isDark
                    ? 'bg-[#1e1e1e] border-[#454545] text-white placeholder-slate-500 focus:border-blue-500'
                    : 'bg-white border-slate-300 text-slate-900 placeholder-slate-400 focus:border-blue-600'
                }`}
              />
            </div>
          )}

          {/* Table Save As Option: Copy Data Rows */}
          {showCopyDataCheckbox && (
            <label
              className={`flex items-start gap-2.5 p-3 rounded-lg border cursor-pointer ${
                isDark
                  ? 'bg-[#1e1e1e] border-[#3d3d40] hover:border-blue-500/50'
                  : 'bg-slate-50 border-slate-200 hover:border-blue-300'
              }`}
            >
              <input
                type="checkbox"
                checked={copyData}
                onChange={(e) => setCopyData(e.target.checked)}
                className="mt-0.5 h-3.5 w-3.5 accent-blue-600 cursor-pointer"
              />
              <div className="text-xs leading-relaxed">
                <div className="font-semibold">Copy table rows (data)</div>
                <div className={isDark ? 'text-slate-400' : 'text-slate-500'}>
                  Clones the full table schema (primary keys, column types, defaults, and constraints).
                  Uncheck to create an empty table with the same structure.
                </div>
              </div>
            </label>
          )}

          {/* System -> User Copy Information Banner */}
          {mode === 'saveAs' && isSourceSystem && (
            <div
              className={`flex items-start gap-2 p-3 rounded-lg border text-xs ${
                isDark
                  ? 'bg-blue-950/35 border-blue-500/35 text-blue-200'
                  : 'bg-blue-50 border-blue-200 text-blue-800'
              }`}
            >
              <Info className="w-4 h-4 mt-0.5 flex-shrink-0 text-blue-500" />
              <span>
                The copy will appear under <strong>User</strong> in the Explorer so you can edit,
                rename, or delete it safely without modifying the built-in System{' '}
                {meta.singular.toLowerCase()}.
              </span>
            </div>
          )}

          {/* Non-blocking Reference Warning for Table / View Renames */}
          {mode === 'rename' &&
            (objectType === 'table' || objectType === 'view') &&
            totalReferences > 0 && (
              <div
                className={`p-3 rounded-lg border text-xs space-y-1.5 ${
                  isDark
                    ? 'bg-red-950/30 border-red-500/35 text-red-200'
                    : 'bg-red-50 border-red-200 text-red-800'
                }`}
              >
                <div className="flex items-center gap-1.5 font-semibold">
                  <AlertTriangle className="w-4 h-4 flex-shrink-0 text-red-500" />
                  <span>
                    References found ({totalReferences}{' '}
                    {totalReferences === 1 ? 'item' : 'items'})
                  </span>
                </div>
                <p className={isDark ? 'text-red-200/90' : 'text-red-700'}>
                  The following SQL definitions mention <strong>{sourceName}</strong> and may need
                  to be updated after renaming:
                </p>
                <ul className="list-disc pl-5 space-y-0.5">
                  {references?.views.map((v) => (
                    <li key={`ref-view-${v}`}>
                      View: <span className="font-mono">{v}</span>
                    </li>
                  ))}
                  {references?.queries.map((q) => (
                    <li key={`ref-query-${q}`}>
                      Query: <span className="font-mono">{q}</span>
                    </li>
                  ))}
                  {references?.reports.map((r) => (
                    <li key={`ref-report-${r}`}>
                      Report: <span className="font-mono">{r}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
        </div>

        {/* Action Buttons */}
        <div className="flex justify-end gap-2">
          <button
            type="button"
            onClick={onCancel}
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
            onClick={handleSubmit}
            disabled={Boolean(displayedError) || !name.trim() || isUnchangedRename}
            className={`px-4 py-1.5 rounded text-white font-semibold text-xs shadow transition active:scale-95 disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer ${
              mode === 'rename'
                ? 'bg-blue-600 hover:bg-blue-500'
                : 'bg-emerald-600 hover:bg-emerald-500'
            }`}
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
};
