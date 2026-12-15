/**
 * Official Documentation:
 * - React Hooks (useEffect, useMemo, useRef, useState): https://react.dev/reference/react
 * - Tailwind CSS v4 Utility Classes: https://tailwindcss.com/docs/styling-with-utility-classes
 * - CSS Container Queries (MDN): https://developer.mozilla.org/en-US/docs/Web/CSS/CSS_containment/Container_queries
 */
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { PluginEngine, PluginErrorBoundary } from '../engine/pluginEngine';
import {
  ensureDynamicTailwindForSource,
  observeDynamicTailwindContainer,
} from '../engine/dynamicTailwind';
import { GAWContext } from '../types/plugin';
import { SQLiteEngine } from '../engine/sqliteEngine';
import {
  DEFAULT_HELP_PLUGIN_CODE,
  DEFAULT_PLUGIN_MANAGER_CODE,
  DEFAULT_CLOCKIE_H2_PLUGIN_CODE,
  DEFAULT_LOCAL_STORAGE_PLUGIN_CODE,
  DEFAULT_FILE_MANAGER_PLUGIN_CODE,
  DEFAULT_DATABASE_MANAGEMENT_PLUGIN_CODE,
  DEFAULT_HELLO_WORLD_PLUGIN_CODE,
  DEFAULT_HEADER_NAVBAR_PLUGIN_CODE,
  DEFAULT_COMPONENTS_LIST_PLUGIN_CODE,
  DEFAULT_FOOTER_STATUS_PLUGIN_CODE,
  DEFAULT_SETTINGS_PLUGIN_CODE,
  DEFAULT_SHORTCUTS_PLUGIN_CODE,
  DEFAULT_TOOLBARS_PLUGIN_CODE,
  DEFAULT_NEW_COMPONENT_PLUGIN_CODE,
  DEFAULT_DEBUGGING_PLUGIN_CODE,
  DEFAULT_AI_SPEC_GENERATOR_PLUGIN_CODE,
  DEFAULT_SPREADSHEET_STUDIO_PLUGIN_CODE,
} from '../engine/defaultPlugins';

const DEFAULT_PLUGIN_REGISTRY: Record<string, string> = {
  plugin_help: DEFAULT_HELP_PLUGIN_CODE,
  plugin_manager: DEFAULT_PLUGIN_MANAGER_CODE,
  plugin_clockie_h2: DEFAULT_CLOCKIE_H2_PLUGIN_CODE,
  plugin_local_storage: DEFAULT_LOCAL_STORAGE_PLUGIN_CODE,
  plugin_file_manager: DEFAULT_FILE_MANAGER_PLUGIN_CODE,
  plugin_database_management: DEFAULT_DATABASE_MANAGEMENT_PLUGIN_CODE,
  plugin_hello_world: DEFAULT_HELLO_WORLD_PLUGIN_CODE,
  plugin_header_navbar: DEFAULT_HEADER_NAVBAR_PLUGIN_CODE,
  plugin_components_list: DEFAULT_COMPONENTS_LIST_PLUGIN_CODE,
  plugin_footer_status: DEFAULT_FOOTER_STATUS_PLUGIN_CODE,
  plugin_settings: DEFAULT_SETTINGS_PLUGIN_CODE,
  plugin_shortcuts: DEFAULT_SHORTCUTS_PLUGIN_CODE,
  plugin_toolbars: DEFAULT_TOOLBARS_PLUGIN_CODE,
  plugin_new_component: DEFAULT_NEW_COMPONENT_PLUGIN_CODE,
  plugin_debugging: DEFAULT_DEBUGGING_PLUGIN_CODE,
  plugin_ai_spec_generator: DEFAULT_AI_SPEC_GENERATOR_PLUGIN_CODE,
  plugin_spreadsheet_studio: DEFAULT_SPREADSHEET_STUDIO_PLUGIN_CODE,
};

interface PluginHostProps {
  code: string;
  pluginName: string;
  pluginId: string;
  theme?: 'vs-dark' | 'vs-light';
  gawContext: GAWContext;
  onOpenInIDE?: () => void;
}

export const PluginHost: React.FC<PluginHostProps> = ({
  code,
  pluginName,
  pluginId,
  theme = 'vs-dark',
  gawContext,
  onOpenInIDE,
}) => {
  const [restoredCode, setRestoredCode] = useState<string | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);

  // Clear local restoredCode override whenever the host switches to a different plugin or receives updated code
  useEffect(() => {
    setRestoredCode(null);
  }, [pluginId, code]);

  const effectiveCode = restoredCode ?? code;
  // Built-in unmodified system components already have their classes statically compiled by Vite.
  // Custom or edited components run through Gawkyy's offline dynamic Tailwind v4 compiler so
  // any Tailwind utility, shade, opacity, variant, or arbitrary value renders reliably.
  const needsDynamicTailwind = DEFAULT_PLUGIN_REGISTRY[pluginId] !== effectiveCode;

  // Proactively compile any Tailwind v4 utilities referenced in custom/edited TSX source
  useEffect(() => {
    if (!needsDynamicTailwind || !effectiveCode) return;
    ensureDynamicTailwindForSource(effectiveCode);
  }, [needsDynamicTailwind, effectiveCode]);

  // Observe live DOM class mutations inside the plugin container (catches template-interpolated classes)
  useEffect(() => {
    if (!needsDynamicTailwind) return;
    return observeDynamicTailwindContainer(containerRef.current);
  }, [needsDynamicTailwind, pluginId, effectiveCode]);

  // Pure compilation of TSX source into an executable React component (no database side effects during render)
  const { success, component: Component, error, autoRepairFactoryCode } = useMemo(() => {
    const res = PluginEngine.compile(effectiveCode, pluginId);
    // If a core system plugin fails to compile, fall back to its factory source and flag it for repair in useEffect
    if (!res.success && DEFAULT_PLUGIN_REGISTRY[pluginId]) {
      const factory = DEFAULT_PLUGIN_REGISTRY[pluginId];
      const fallback = PluginEngine.compile(factory, pluginId);
      if (fallback.success) {
        return { ...fallback, autoRepairFactoryCode: factory };
      }
    }
    return { ...res, autoRepairFactoryCode: null as string | null };
  }, [effectiveCode, pluginId]);

  // Persist auto-repaired core plugin code to SQLite inside useEffect (safe outside render)
  useEffect(() => {
    if (!autoRepairFactoryCode) return;
    try {
      const engine = SQLiteEngine.getInstance();
      const tbl = engine.getSysTableName('plugins');
      engine.run(`UPDATE ${tbl} SET code = ?, updated_at = ? WHERE id = ?;`, [
        autoRepairFactoryCode,
        new Date().toISOString(),
        pluginId,
      ]);
      PluginEngine.clearCache(pluginId);
      gawContext.eventBus?.emit?.('db_changed', { source: 'plugin_auto_repair', pluginId });
    } catch {
      // Ignore repair persistence errors (fallback component still renders)
    }
  }, [autoRepairFactoryCode, pluginId, gawContext]);

  const handleRestoreDefault = () => {
    const factory = DEFAULT_PLUGIN_REGISTRY[pluginId];
    if (factory) {
      PluginEngine.clearCache(pluginId);
      setRestoredCode(factory);
      try {
        const engine = SQLiteEngine.getInstance();
        const tbl = engine.getSysTableName('plugins');
        engine.run(`UPDATE ${tbl} SET code = ?, updated_at = ? WHERE id = ?;`, [
          factory,
          new Date().toISOString(),
          pluginId,
        ]);
        gawContext.eventBus?.emit?.('db_changed', { source: 'plugin_restore_default', pluginId });
        gawContext.toast?.success?.('Plugin restored to factory default successfully.');
      } catch {
        // Ignore persistence error if database is unavailable
      }
    }
  };

  const isComponentValid =
    success &&
    Component &&
    (typeof Component === 'function' ||
      React.isValidElement(Component) ||
      (typeof Component === 'object' && Boolean((Component as any).$$typeof)));

  if (!isComponentValid) {
    return (
      <div className="flex flex-col items-center justify-center h-full p-8 bg-slate-900 text-slate-100">
        <div className="max-w-md w-full bg-slate-950 border border-red-500/40 rounded-xl p-6 shadow-2xl">
          <h2 className="text-base font-bold text-red-400 mb-2">Plugin Compilation Error</h2>
          <p className="text-xs text-slate-400 mb-4">
            The TypeScript / TSX source code for <strong>{pluginName}</strong> contains syntax errors.
          </p>
          <pre className="bg-slate-900 p-3 rounded text-red-400 font-mono text-xs overflow-auto max-h-40 border border-slate-800">
            {error || 'Plugin must export a default React component function'}
          </pre>
          <div className="flex flex-col gap-2 mt-4">
            {DEFAULT_PLUGIN_REGISTRY[pluginId] && (
              <button
                onClick={handleRestoreDefault}
                className="w-full py-2 rounded bg-emerald-600 hover:bg-emerald-500 text-xs font-semibold text-white transition shadow"
              >
                Restore Factory Default Code
              </button>
            )}
            {onOpenInIDE && (
              <button
                onClick={onOpenInIDE}
                className="w-full py-2 rounded bg-blue-600 hover:bg-blue-500 text-xs font-semibold text-white transition"
              >
                Open in Gawkyy IDE to Fix
              </button>
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <PluginErrorBoundary pluginName={pluginName} onOpenInIDE={onOpenInIDE}>
      <div
        ref={containerRef}
        className={`@container plugin-container w-full h-full flex-1 min-h-0 overflow-y-auto overflow-x-hidden ${theme === 'vs-dark' ? 'bg-slate-900 text-slate-100' : 'bg-slate-100 text-slate-900'}`}
      >
        {React.isValidElement(Component) ? (
          Component
        ) : typeof Component === 'function' || typeof Component === 'object' ? (
          <Component gaw={gawContext} />
        ) : null}
      </div>
    </PluginErrorBoundary>
  );
};
