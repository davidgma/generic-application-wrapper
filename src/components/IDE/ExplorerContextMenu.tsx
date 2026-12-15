/**
 * Official Documentation:
 * - React Portals & MouseEvent Context Menu (MDN): https://developer.mozilla.org/en-US/docs/Web/API/Element/contextmenu_event
 * - React Hooks (useEffect, useLayoutEffect, useRef, useState): https://react.dev/reference/react
 * - Lucide React Icons: https://lucide.dev/guide/packages/lucide-react
 * - Tailwind CSS Styling: https://tailwindcss.com/docs/styling-with-utility-classes
 */

import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import {
  Code2,
  CopyPlus,
  Eye,
  Pencil,
  Plus,
  Save,
  Trash2,
} from 'lucide-react';

export type ExplorerContextActionIcon =
  | 'open'
  | 'openAlt'
  | 'save'
  | 'saveAs'
  | 'rename'
  | 'new'
  | 'delete';

export interface ExplorerContextMenuItem {
  id: string;
  label: string;
  shortcut?: string;
  icon: ExplorerContextActionIcon;
  disabled?: boolean;
  danger?: boolean;
  dividerBefore?: boolean;
  tooltip?: string;
  onSelect: () => void;
}

export interface ExplorerContextMenuProps {
  /** Viewport X coordinate from MouseEvent.clientX. */
  x: number;
  /** Viewport Y coordinate from MouseEvent.clientY. */
  y: number;
  /** Short header displaying the clicked item or folder name. */
  headerLabel: string;
  /** Subtle badge text (e.g. "User Component", "System Table", "Folder"). */
  headerSublabel?: string;
  /** Ordered context menu actions. */
  items: ExplorerContextMenuItem[];
  /** Current IDE theme. */
  isDark: boolean;
  /** Called whenever the menu should dismiss. */
  onClose: () => void;
}

const renderActionIcon = (icon: ExplorerContextActionIcon, danger?: boolean) => {
  const cls = `w-3.5 h-3.5 flex-shrink-0 ${danger ? 'text-red-500' : ''}`;
  switch (icon) {
    case 'open':
      return <Code2 className={cls} />;
    case 'openAlt':
      return <Eye className={cls} />;
    case 'save':
      return <Save className={cls} />;
    case 'saveAs':
      return <CopyPlus className={cls} />;
    case 'rename':
      return <Pencil className={cls} />;
    case 'new':
      return <Plus className={cls} />;
    case 'delete':
      return <Trash2 className={cls} />;
  }
};

/**
 * Floating right-click context menu for the IDE Workspace Explorer.
 * Automatically clamps itself inside the browser viewport and dismisses cleanly on outside click,
 * Escape key, window resize, or scroll.
 */
export const ExplorerContextMenu: React.FC<ExplorerContextMenuProps> = ({
  x,
  y,
  headerLabel,
  headerSublabel,
  items,
  isDark,
  onClose,
}) => {
  const menuRef = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState({ left: x, top: y });
  // Tracks which menu item is highlighted via keyboard arrows or mouse hover (-1 = none)
  const [focusedIndex, setFocusedIndex] = useState<number>(-1);

  // Reset keyboard focus whenever the menu opens at a new coordinate or with new items
  useEffect(() => {
    setFocusedIndex(-1);
  }, [x, y, items]);

  // Measure rendered menu size and clamp within the viewport so it never clips off-screen
  useLayoutEffect(() => {
    const el = menuRef.current;
    if (!el) {
      setPos({ left: x, top: y });
      return;
    }
    const rect = el.getBoundingClientRect();
    const margin = 8;
    const maxLeft = Math.max(margin, window.innerWidth - rect.width - margin);
    const maxTop = Math.max(margin, window.innerHeight - rect.height - margin);
    setPos({
      left: Math.min(Math.max(margin, x), maxLeft),
      top: Math.min(Math.max(margin, y), maxTop),
    });
  }, [x, y, items.length]);

  // Dismiss on outside click, outside scroll/wheel, Escape, resize, or blur; support Arrow/Home/End/Enter/Space navigation
  useEffect(() => {
    const findNextEnabledIndex = (start: number, delta: 1 | -1): number => {
      if (items.length === 0) return -1;
      for (let step = 0; step < items.length; step++) {
        const idx = (start + delta * (step + 1) + items.length * 2) % items.length;
        if (!items[idx].disabled) return idx;
      }
      return -1;
    };

    const handleMouseDown = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        onClose();
      }
    };

    // Dismiss when scrolling or wheeling anywhere outside the menu itself
    const handleOutsideScroll = (e: Event) => {
      if (menuRef.current && e.target instanceof Node && menuRef.current.contains(e.target)) {
        return;
      }
      onClose();
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        onClose();
        return;
      }
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        e.stopPropagation();
        setFocusedIndex((prev) => findNextEnabledIndex(prev < 0 ? -1 : prev, 1));
        return;
      }
      if (e.key === 'ArrowUp') {
        e.preventDefault();
        e.stopPropagation();
        setFocusedIndex((prev) => findNextEnabledIndex(prev < 0 ? 0 : prev, -1));
        return;
      }
      if (e.key === 'Home') {
        e.preventDefault();
        e.stopPropagation();
        setFocusedIndex(findNextEnabledIndex(-1, 1));
        return;
      }
      if (e.key === 'End') {
        e.preventDefault();
        e.stopPropagation();
        setFocusedIndex(findNextEnabledIndex(0, -1));
        return;
      }
      if ((e.key === 'Enter' || e.key === ' ') && focusedIndex >= 0 && focusedIndex < items.length) {
        const chosen = items[focusedIndex];
        if (chosen && !chosen.disabled) {
          e.preventDefault();
          e.stopPropagation();
          onClose();
          chosen.onSelect();
        }
      }
    };
    const handleDismiss = () => onClose();

    document.addEventListener('mousedown', handleMouseDown, true);
    window.addEventListener('scroll', handleOutsideScroll, true);
    window.addEventListener('wheel', handleOutsideScroll, { capture: true, passive: true });
    window.addEventListener('keydown', handleKeyDown, true);
    window.addEventListener('resize', handleDismiss);
    window.addEventListener('blur', handleDismiss);
    return () => {
      document.removeEventListener('mousedown', handleMouseDown, true);
      window.removeEventListener('scroll', handleOutsideScroll, true);
      window.removeEventListener('wheel', handleOutsideScroll, true);
      window.removeEventListener('keydown', handleKeyDown, true);
      window.removeEventListener('resize', handleDismiss);
      window.removeEventListener('blur', handleDismiss);
    };
  }, [onClose, items, focusedIndex]);

  return (
    <div
      ref={menuRef}
      role="menu"
      aria-label={`Actions for ${headerLabel}`}
      onContextMenu={(e) => e.preventDefault()}
      style={{ left: pos.left, top: pos.top }}
      className={`fixed z-50 min-w-[220px] max-w-[280px] rounded-lg border shadow-2xl py-1.5 text-xs select-text ${
        isDark
          ? 'bg-[#252526] border-[#454545] text-slate-200'
          : 'bg-white border-slate-300 text-slate-800'
      }`}
    >
      {/* Target header */}
      <div
        className={`px-3 py-1.5 mb-1 border-b ${
          isDark ? 'border-[#3a3a3d]' : 'border-slate-200'
        }`}
      >
        <div className="font-semibold truncate">{headerLabel}</div>
        {headerSublabel && (
          <div className={`text-[11px] truncate ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
            {headerSublabel}
          </div>
        )}
      </div>

      {/* Action buttons */}
      {items.map((item, idx) => {
        const isFocused = !item.disabled && idx === focusedIndex;
        return (
          <React.Fragment key={item.id}>
            {item.dividerBefore && (
              <div
                className={`my-1 border-t ${isDark ? 'border-[#3a3a3d]' : 'border-slate-200'}`}
              />
            )}
            <button
              type="button"
              role="menuitem"
              disabled={item.disabled}
              title={item.tooltip || item.label}
              onMouseEnter={() => {
                if (!item.disabled) setFocusedIndex(idx);
              }}
              onClick={() => {
                if (item.disabled) return;
                onClose();
                item.onSelect();
              }}
              className={`w-full flex items-center justify-between gap-3 px-3 py-1.5 text-left transition ${
                item.disabled
                  ? isDark
                    ? 'text-slate-500 opacity-50 cursor-not-allowed'
                    : 'text-slate-400 opacity-60 cursor-not-allowed'
                  : item.danger
                  ? isFocused
                    ? isDark
                      ? 'bg-red-950/60 text-red-200 cursor-pointer'
                      : 'bg-red-50 text-red-700 cursor-pointer'
                    : isDark
                    ? 'text-red-400 hover:bg-red-950/60 hover:text-red-200 cursor-pointer'
                    : 'text-red-600 hover:bg-red-50 hover:text-red-700 cursor-pointer'
                  : isFocused
                  ? isDark
                    ? 'bg-[#094771] text-white cursor-pointer'
                    : 'bg-blue-50 text-blue-900 cursor-pointer'
                  : isDark
                  ? 'text-slate-200 hover:bg-[#094771] hover:text-white cursor-pointer'
                  : 'text-slate-800 hover:bg-blue-50 hover:text-blue-900 cursor-pointer'
              }`}
            >
              <span className="flex items-center gap-2 min-w-0 truncate">
                {renderActionIcon(item.icon, item.danger && !item.disabled)}
                <span className="truncate">{item.label}</span>
              </span>
              {item.shortcut && (
                <span
                  className={`text-[10px] font-mono flex-shrink-0 ${
                    isFocused && !item.danger && isDark
                      ? 'text-blue-100'
                      : isDark
                      ? 'text-slate-400'
                      : 'text-slate-500'
                  }`}
                >
                  {item.shortcut}
                </span>
              )}
            </button>
          </React.Fragment>
        );
      })}
    </div>
  );
};
