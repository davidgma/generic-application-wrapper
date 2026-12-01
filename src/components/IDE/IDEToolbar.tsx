/**
 * Official Documentation:
 * - React Components & Props: https://react.dev/learn/passing-props-to-a-component
 * - Lucide React Icons: https://lucide.dev/guide/packages/lucide-react
 * - Tailwind CSS Styling: https://tailwindcss.com/docs/styling-with-utility-classes
 */

import React, { useMemo } from 'react';
import * as LucideIcons from 'lucide-react';
import type { BuilderToolbarDefPref, BuilderToolbarsPrefs } from '../../utils/builderPreferences';
import {
  IDE_ACTIONS_BY_ID,
  IDEActionDefinition,
  IDEActionId,
  IDEActionRuntimeMap,
  TOOLBAR_COLOR_PRESET_MAP,
} from './ideActions';

export interface IDEToolbarProps {
  /** Active toolbar configuration (rows, visibility, items, icons, colours). */
  config: BuilderToolbarsPrefs;
  /** Current IDE colour theme. */
  isDark: boolean;
  /** Live execution callbacks and disabled/active states mapped by IDEActionId. */
  runtimeMap: IDEActionRuntimeMap;
  /** Resolves the user's effective keyboard shortcut string for tooltips. */
  getShortcutLabel: (action: IDEActionDefinition) => string;
  /** Optional handler for the gear button on the right of the first toolbar row. */
  onOpenToolbarSettings?: () => void;
}

/**
 * Resolves a Lucide icon component dynamically by its export name (e.g. 'Play', 'Eye', 'Trash2').
 * Supports smart Sun/Moon switching when the icon is 'SunMoon' so the theme button always
 * reflects the opposite mode without forcing a custom icon override.
 */
function resolveLucideIcon(
  iconName: string,
  actionId: string,
  isDark: boolean
): React.ComponentType<{ className?: string }> {
  let targetName = iconName;
  if (actionId === 'view.toggleTheme' && iconName === 'SunMoon') {
    targetName = isDark ? 'Sun' : 'Moon';
  }

  const candidate = (LucideIcons as Record<string, unknown>)[targetName];
  if (
    typeof candidate === 'function' ||
    (candidate && typeof candidate === 'object' && Boolean((candidate as any).$$typeof))
  ) {
    return candidate as React.ComponentType<{ className?: string }>;
  }

  return LucideIcons.CircleDot;
}

/**
 * Validates whether a colour value is a safe CSS hex colour string (e.g. '#2563eb' or '#09f').
 */
function isValidHexColor(value?: string): value is string {
  if (!value) return false;
  return /^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.test(value.trim());
}

/**
 * Multi-row configurable IDE toolbar strip rendered directly below the main menubar.
 * Groups visible toolbars by their assigned row index, supports multiple toolbars sharing
 * a row separated by subtle vertical dividers, and applies live enabled/active states
 * from the shared IDE action runtime map.
 */
export const IDEToolbar: React.FC<IDEToolbarProps> = ({
  config,
  isDark,
  runtimeMap,
  getShortcutLabel,
  onOpenToolbarSettings,
}) => {
  // Group visible toolbars that have at least one item by ascending row number
  const rows = useMemo(() => {
    const grouped = new Map<number, BuilderToolbarDefPref[]>();
    for (const toolbar of config.toolbars) {
      if (!toolbar.visible || !toolbar.items || toolbar.items.length === 0) continue;
      const rowNum = Number.isFinite(toolbar.row) ? Math.max(0, Math.floor(toolbar.row)) : 0;
      const bucket = grouped.get(rowNum) || [];
      bucket.push(toolbar);
      grouped.set(rowNum, bucket);
    }

    return Array.from(grouped.entries()).sort((a, b) => a[0] - b[0]);
  }, [config.toolbars]);

  // Reclaim vertical space cleanly when no visible toolbars contain items
  if (rows.length === 0) {
    return null;
  }

  const GearIcon = LucideIcons.Settings2;

  return (
    <div
      role="region"
      aria-label="IDE Toolbars"
      className={`flex flex-col border-b select-text ${
        isDark ? 'bg-[#2a2a2c] border-[#252526]' : 'bg-[#f8f9fa] border-[#e5e5e5]'
      }`}
    >
      {rows.map(([rowIndex, rowToolbars], rowPosition) => (
        <div
          key={`toolbar-row-${rowIndex}`}
          role="toolbar"
          aria-label={`Toolbar row ${rowIndex + 1}`}
          className={`flex items-center justify-between gap-2 px-2.5 py-1 overflow-x-auto ${
            rowPosition > 0
              ? isDark
                ? 'border-t border-[#343438]'
                : 'border-t border-[#e5e5e5]'
              : ''
          }`}
        >
          {/* Left-aligned toolbar groups on this row */}
          <div className="flex items-center flex-wrap gap-y-1">
            {rowToolbars.map((toolbar, tbIdx) => (
              <React.Fragment key={toolbar.id}>
                {/* Vertical group divider between multiple toolbars sharing the same row */}
                {tbIdx > 0 && (
                  <div
                    aria-hidden="true"
                    className={`w-px h-4 mx-2 flex-shrink-0 ${
                      isDark ? 'bg-[#454549]' : 'bg-slate-300'
                    }`}
                  />
                )}

                <div
                  className="flex items-center gap-0.5"
                  title={toolbar.name}
                  data-toolbar-id={toolbar.id}
                >
                  {toolbar.items.map((item) => {
                    if (item.type === 'separator') {
                      return (
                        <div
                          key={item.id}
                          aria-hidden="true"
                          className={`w-px h-3.5 mx-1 flex-shrink-0 ${
                            isDark ? 'bg-[#3f3f44]' : 'bg-slate-300'
                          }`}
                        />
                      );
                    }

                    if (!item.actionId) return null;
                    const actionDef = IDE_ACTIONS_BY_ID[item.actionId as IDEActionId];
                    if (!actionDef) return null;

                    const runtime = runtimeMap[actionDef.id];
                    const isDisabled = !runtime || Boolean(runtime.disabled);
                    const isActive = Boolean(runtime?.active);

                    const iconName = item.icon || actionDef.defaultIcon;
                    const IconComponent = resolveLucideIcon(iconName, actionDef.id, isDark);

                    const colorKey = item.color || actionDef.defaultColor || 'default';
                    const customHex = isValidHexColor(colorKey) ? colorKey : undefined;
                    const preset =
                      TOOLBAR_COLOR_PRESET_MAP[colorKey] || TOOLBAR_COLOR_PRESET_MAP.default;

                    const baseTooltip =
                      item.tooltip || runtime?.tooltipOverride || actionDef.label;
                    const shortcutLabel = getShortcutLabel(actionDef);
                    const fullTooltip = shortcutLabel
                      ? `${baseTooltip} (${shortcutLabel})`
                      : baseTooltip;

                    // Active toggle state uses clear blue highlight; otherwise apply preset or custom hex
                    let colorClasses = '';
                    let inlineColorStyle: React.CSSProperties | undefined;

                    if (isActive) {
                      colorClasses = 'bg-blue-600 text-white hover:bg-blue-500 shadow-xs';
                    } else if (customHex) {
                      colorClasses = isDark
                        ? 'hover:bg-[#3c3c3c]'
                        : 'hover:bg-slate-200';
                      inlineColorStyle = { color: customHex };
                    } else {
                      colorClasses = isDark ? preset.darkClass : preset.lightClass;
                    }

                    const shouldFillPlay =
                      actionDef.id === 'run.runQuery' && iconName === 'Play';

                    return (
                      <button
                        key={item.id}
                        type="button"
                        disabled={isDisabled}
                        onClick={() => {
                          if (!isDisabled) {
                            runtime?.run();
                          }
                        }}
                        title={fullTooltip}
                        aria-label={baseTooltip}
                        aria-pressed={runtime?.active !== undefined ? isActive : undefined}
                        style={isDisabled ? undefined : inlineColorStyle}
                        className={`p-1.5 rounded transition flex items-center justify-center flex-shrink-0 ${
                          isDisabled
                            ? isDark
                              ? 'text-slate-600 opacity-40 cursor-not-allowed'
                              : 'text-slate-400 opacity-45 cursor-not-allowed'
                            : `cursor-pointer ${colorClasses}`
                        }`}
                      >
                        <IconComponent
                          className={`w-3.5 h-3.5 ${shouldFillPlay ? 'fill-current' : ''}`}
                        />
                      </button>
                    );
                  })}
                </div>
              </React.Fragment>
            ))}
          </div>

          {/* Subtle quick link on the first row to open Preferences / Toolbar settings */}
          {rowPosition === 0 && config.showGearButton !== false && onOpenToolbarSettings && (
            <button
              type="button"
              onClick={onOpenToolbarSettings}
              title="Builder Preferences & Toolbar Settings"
              aria-label="Builder Preferences & Toolbar Settings"
              className={`p-1.5 rounded transition flex items-center justify-center flex-shrink-0 cursor-pointer ${
                isDark
                  ? 'text-slate-400 hover:text-slate-100 hover:bg-[#3c3c3c]'
                  : 'text-slate-500 hover:text-slate-900 hover:bg-slate-200'
              }`}
            >
              <GearIcon className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      ))}
    </div>
  );
};
