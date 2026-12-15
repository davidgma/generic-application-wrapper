/**
 * Official Documentation:
 * - React Hooks (useState, useEffect, useRef, useCallback): https://react.dev/reference/react
 * - MDN Pointer & Touch Events: https://developer.mozilla.org/en-US/docs/Web/API/Touch_events
 * - CSS Container Queries (MDN): https://developer.mozilla.org/en-US/docs/Web/CSS/CSS_containment/Container_queries
 * - Tailwind CSS v4: https://tailwindcss.com/docs
 */
import React, { useState, useEffect, useRef, useCallback } from 'react';

export interface FiveRegionLayoutProps {
  topContent?: React.ReactNode;
  bottomContent?: React.ReactNode;
  leftContent?: React.ReactNode;
  rightContent?: React.ReactNode;
  middleContent?: React.ReactNode;
  initialTopHeight?: number;
  initialBottomHeight?: number;
  initialLeftWidth?: number;
  initialRightWidth?: number;
  topHeight?: number;
  bottomHeight?: number;
  leftWidth?: number;
  rightWidth?: number;
  onDimensionsChange?: (dims: { topHeight: number; bottomHeight: number; leftWidth: number; rightWidth: number }) => void;
  minTopHeight?: number;
  maxTopHeight?: number;
  minBottomHeight?: number;
  maxBottomHeight?: number;
  minLeftWidth?: number;
  maxLeftWidth?: number;
  minRightWidth?: number;
  maxRightWidth?: number;
  theme?: 'vs-dark' | 'vs-light';
  className?: string;
}

export const FiveRegionLayout: React.FC<FiveRegionLayoutProps> = ({
  topContent,
  bottomContent,
  leftContent,
  rightContent,
  middleContent,
  initialTopHeight = 96,
  initialBottomHeight = 28,
  initialLeftWidth = 280,
  initialRightWidth = 300,
  topHeight: controlledTopHeight,
  bottomHeight: controlledBottomHeight,
  leftWidth: controlledLeftWidth,
  rightWidth: controlledRightWidth,
  onDimensionsChange,
  minTopHeight = 40,
  maxTopHeight = 400,
  minBottomHeight = 20,
  maxBottomHeight = 300,
  minLeftWidth = 160,
  maxLeftWidth = 600,
  minRightWidth = 160,
  maxRightWidth = 600,
  theme = 'vs-dark',
  className = '',
}) => {
  const isDark = theme === 'vs-dark';

  // Heights and widths state
  const [topHeight, setTopHeight] = useState<number>(controlledTopHeight ?? initialTopHeight);
  const [bottomHeight, setBottomHeight] = useState<number>(controlledBottomHeight ?? initialBottomHeight);
  const [leftWidth, setLeftWidth] = useState<number>(controlledLeftWidth ?? initialLeftWidth);
  const [rightWidth, setRightWidth] = useState<number>(controlledRightWidth ?? initialRightWidth);

  useEffect(() => {
    if (controlledTopHeight !== undefined) setTopHeight(controlledTopHeight);
  }, [controlledTopHeight]);

  useEffect(() => {
    if (controlledBottomHeight !== undefined) setBottomHeight(controlledBottomHeight);
  }, [controlledBottomHeight]);

  useEffect(() => {
    if (controlledLeftWidth !== undefined) setLeftWidth(controlledLeftWidth);
  }, [controlledLeftWidth]);

  useEffect(() => {
    if (controlledRightWidth !== undefined) setRightWidth(controlledRightWidth);
  }, [controlledRightWidth]);

  // Active dragging handle state
  const [activeDrag, setActiveDrag] = useState<'top' | 'bottom' | 'left' | 'right' | null>(null);

  // Screen size check for mobile stack layout
  const [isMobile, setIsMobile] = useState<boolean>(() => {
    if (typeof window !== 'undefined') {
      return window.innerWidth < 768;
    }
    return false;
  });

  useEffect(() => {
    const handleResize = () => {
      setIsMobile(window.innerWidth < 768);
    };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  // Refs holding latest dimensions and callback so drag listeners never emit stale values
  const dimsRef = useRef({ topHeight, bottomHeight, leftWidth, rightWidth });
  dimsRef.current = { topHeight, bottomHeight, leftWidth, rightWidth };

  const onDimensionsChangeRef = useRef(onDimensionsChange);
  onDimensionsChangeRef.current = onDimensionsChange;

  // References for mouse/touch drag starting position
  const dragRef = useRef<{
    startX: number;
    startY: number;
    startDimension: number;
  }>({ startX: 0, startY: 0, startDimension: 0 });

  // Start drag handlers (with defensive touch-list guards)
  const handleStartDragTop = useCallback((e: React.MouseEvent | React.TouchEvent) => {
    e.preventDefault();
    const clientY = 'touches' in e ? e.touches?.[0]?.clientY : e.clientY;
    if (clientY === undefined) return;
    dragRef.current = { startX: 0, startY: clientY, startDimension: dimsRef.current.topHeight };
    setActiveDrag('top');
  }, []);

  const handleStartDragBottom = useCallback((e: React.MouseEvent | React.TouchEvent) => {
    e.preventDefault();
    const clientY = 'touches' in e ? e.touches?.[0]?.clientY : e.clientY;
    if (clientY === undefined) return;
    dragRef.current = { startX: 0, startY: clientY, startDimension: dimsRef.current.bottomHeight };
    setActiveDrag('bottom');
  }, []);

  const handleStartDragLeft = useCallback((e: React.MouseEvent | React.TouchEvent) => {
    e.preventDefault();
    const clientX = 'touches' in e ? e.touches?.[0]?.clientX : e.clientX;
    if (clientX === undefined) return;
    dragRef.current = { startX: clientX, startY: 0, startDimension: dimsRef.current.leftWidth };
    setActiveDrag('left');
  }, []);

  const handleStartDragRight = useCallback((e: React.MouseEvent | React.TouchEvent) => {
    e.preventDefault();
    const clientX = 'touches' in e ? e.touches?.[0]?.clientX : e.clientX;
    if (clientX === undefined) return;
    dragRef.current = { startX: clientX, startY: 0, startDimension: dimsRef.current.rightWidth };
    setActiveDrag('right');
  }, []);

  // Global mousemove & touchmove listeners during dragging
  useEffect(() => {
    if (!activeDrag) return;

    const handlePointerMove = (e: MouseEvent | TouchEvent) => {
      const touch = 'touches' in e ? e.touches?.[0] : null;
      if ('touches' in e && !touch) return;
      const clientX = touch ? touch.clientX : (e as MouseEvent).clientX;
      const clientY = touch ? touch.clientY : (e as MouseEvent).clientY;

      let { topHeight: nextTop, bottomHeight: nextBottom, leftWidth: nextLeft, rightWidth: nextRight } =
        dimsRef.current;

      if (activeDrag === 'top') {
        const deltaY = clientY - dragRef.current.startY;
        nextTop = Math.max(minTopHeight, Math.min(maxTopHeight, dragRef.current.startDimension + deltaY));
        setTopHeight(nextTop);
      } else if (activeDrag === 'bottom') {
        const deltaY = dragRef.current.startY - clientY;
        nextBottom = Math.max(minBottomHeight, Math.min(maxBottomHeight, dragRef.current.startDimension + deltaY));
        setBottomHeight(nextBottom);
      } else if (activeDrag === 'left') {
        const deltaX = clientX - dragRef.current.startX;
        nextLeft = Math.max(minLeftWidth, Math.min(maxLeftWidth, dragRef.current.startDimension + deltaX));
        setLeftWidth(nextLeft);
      } else if (activeDrag === 'right') {
        const deltaX = dragRef.current.startX - clientX;
        nextRight = Math.max(minRightWidth, Math.min(maxRightWidth, dragRef.current.startDimension + deltaX));
        setRightWidth(nextRight);
      }

      const nextDims = {
        topHeight: nextTop,
        bottomHeight: nextBottom,
        leftWidth: nextLeft,
        rightWidth: nextRight,
      };
      dimsRef.current = nextDims;
      onDimensionsChangeRef.current?.(nextDims);
    };

    const handlePointerUp = () => {
      setActiveDrag(null);
    };

    window.addEventListener('mousemove', handlePointerMove);
    window.addEventListener('mouseup', handlePointerUp);
    window.addEventListener('touchmove', handlePointerMove);
    window.addEventListener('touchend', handlePointerUp);

    return () => {
      window.removeEventListener('mousemove', handlePointerMove);
      window.removeEventListener('mouseup', handlePointerUp);
      window.removeEventListener('touchmove', handlePointerMove);
      window.removeEventListener('touchend', handlePointerUp);
    };
  }, [
    activeDrag,
    minTopHeight,
    maxTopHeight,
    minBottomHeight,
    maxBottomHeight,
    minLeftWidth,
    maxLeftWidth,
    minRightWidth,
    maxRightWidth,
  ]);

  // Handle dividers styling
  const dividerColor = isDark ? 'bg-slate-800 hover:bg-blue-500/80 border-slate-700/60' : 'bg-slate-200 hover:bg-blue-400 border-slate-300';
  const activeDividerColor = 'bg-blue-500';

  // Mobile layout: Stack areas in order Top, Left, Middle, Right, Bottom
  if (isMobile) {
    return (
      <div className={`flex flex-col w-full h-full min-h-0 overflow-y-auto ${isDark ? 'bg-slate-900 text-slate-100' : 'bg-slate-50 text-slate-900'} ${className}`}>
        {topContent && <div className="w-full flex-shrink-0">{topContent}</div>}
        {leftContent && <div className="w-full flex-shrink-0 border-b border-slate-800">{leftContent}</div>}
        {middleContent && <div className="w-full flex-1 min-h-0">{middleContent}</div>}
        {rightContent && <div className="w-full flex-shrink-0 border-t border-slate-800">{rightContent}</div>}
        {bottomContent && <div className="w-full flex-shrink-0 border-t border-slate-800">{bottomContent}</div>}
      </div>
    );
  }

  // Desktop / Tablet Grid Layout (never uses user-select: none so text always remains selectable)
  return (
    <div
      className={`flex flex-col h-screen w-screen overflow-hidden select-text relative ${isDark ? 'bg-slate-900 text-slate-100' : 'bg-slate-50 text-slate-900'} ${className}`}
    >
      {/* 1. TOP AREA */}
      {topContent && (
        <div className="relative flex-shrink-0 flex flex-col w-full overflow-hidden" style={{ height: `${topHeight}px` }}>
          <div className="@container plugin-container flex-1 overflow-hidden">{topContent}</div>

          {/* Top-to-Bottom Horizontal Resize Handle */}
          <div
            onMouseDown={handleStartDragTop}
            onTouchStart={handleStartDragTop}
            className={`h-1.5 cursor-row-resize flex-shrink-0 transition-colors z-30 group relative flex items-center justify-center ${
              activeDrag === 'top' ? activeDividerColor : dividerColor
            }`}
            title="Drag to resize top panel height"
          >
            <div className={`w-8 h-1 rounded-full opacity-0 group-hover:opacity-100 transition-opacity ${isDark ? 'bg-slate-400' : 'bg-slate-600'}`} />
          </div>
        </div>
      )}

      {/* 2. MIDDLE ROW (LEFT, MIDDLE, RIGHT) */}
      <div className="flex-1 flex flex-row overflow-hidden min-h-0 min-w-0 w-full relative">
        {/* LEFT AREA */}
        {leftContent && (
          <div
            className="relative flex-shrink-0 flex flex-row h-full overflow-hidden"
            style={{ width: `${leftWidth}px` }}
          >
            <div className="@container plugin-container flex-1 h-full overflow-hidden">{leftContent}</div>

            {/* Left-to-Middle Vertical Resize Handle */}
            <div
              onMouseDown={handleStartDragLeft}
              onTouchStart={handleStartDragLeft}
              className={`w-1.5 cursor-col-resize flex-shrink-0 transition-colors z-30 group relative flex items-center justify-center ${
                activeDrag === 'left' ? activeDividerColor : dividerColor
              }`}
              title="Drag to resize left panel width"
            >
              <div className={`h-8 w-1 rounded-full opacity-0 group-hover:opacity-100 transition-opacity ${isDark ? 'bg-slate-400' : 'bg-slate-600'}`} />
            </div>
          </div>
        )}

        {/* MIDDLE AREA */}
        {middleContent && (
          <div className="flex-1 flex flex-col h-full min-w-0 min-h-0 overflow-hidden relative">
            <div className="@container plugin-container w-full h-full flex-1 flex flex-col min-w-0 min-h-0 overflow-hidden relative">
              {middleContent}
            </div>
          </div>
        )}

        {/* RIGHT AREA */}
        {rightContent && (
          <div
            className="relative flex-shrink-0 flex flex-row h-full overflow-hidden"
            style={{ width: `${rightWidth}px` }}
          >
            {/* Right-to-Middle Vertical Resize Handle */}
            <div
              onMouseDown={handleStartDragRight}
              onTouchStart={handleStartDragRight}
              className={`w-1.5 cursor-col-resize flex-shrink-0 transition-colors z-30 group relative flex items-center justify-center ${
                activeDrag === 'right' ? activeDividerColor : dividerColor
              }`}
              title="Drag to resize right panel width"
            >
              <div className={`h-8 w-1 rounded-full opacity-0 group-hover:opacity-100 transition-opacity ${isDark ? 'bg-slate-400' : 'bg-slate-600'}`} />
            </div>

            <div className="@container plugin-container flex-1 h-full overflow-hidden">{rightContent}</div>
          </div>
        )}
      </div>

      {/* 3. BOTTOM AREA */}
      {bottomContent && (
        <div className="relative flex-shrink-0 flex flex-col w-full overflow-hidden" style={{ height: `${bottomHeight}px` }}>
          {/* Bottom-to-Middle Horizontal Resize Handle */}
          <div
            onMouseDown={handleStartDragBottom}
            onTouchStart={handleStartDragBottom}
            className={`h-1.5 cursor-row-resize flex-shrink-0 transition-colors z-30 group relative flex items-center justify-center ${
              activeDrag === 'bottom' ? activeDividerColor : dividerColor
            }`}
            title="Drag to resize bottom panel height"
          >
            <div className={`w-8 h-1 rounded-full opacity-0 group-hover:opacity-100 transition-opacity ${isDark ? 'bg-slate-400' : 'bg-slate-600'}`} />
          </div>

          <div className="@container plugin-container flex-1 overflow-hidden">{bottomContent}</div>
        </div>
      )}
    </div>
  );
};
