import React from 'react';
import { XpIcon, type IconName } from './icons';

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface WindowState extends Rect {
  id: string;
  z: number;
  minimized: boolean;
  maximized: boolean;
}

type Edge = 'n' | 's' | 'e' | 'w' | 'ne' | 'nw' | 'se' | 'sw';
const EDGES: Edge[] = ['n', 's', 'e', 'w', 'ne', 'nw', 'se', 'sw'];

/** Keep at least this much of a window's title bar on screen. */
const GRAB_MARGIN = 80;

interface XpWindowProps {
  state: WindowState;
  title: string;
  icon: IconName;
  active: boolean;
  /** Property sheets and dialogs: close button only, fixed size. */
  dialog?: boolean;
  minWidth?: number;
  minHeight?: number;
  scale: number;
  deskWidth: number;
  deskHeight: number;
  onFocus: () => void;
  onClose: () => void;
  onMinimize: () => void;
  onToggleMaximize: () => void;
  onRectChange: (rect: Rect) => void;
  onDragChange: (dragging: boolean) => void;
  children: React.ReactNode;
}

function CaptionGlyph({ kind }: { kind: 'min' | 'max' | 'restore' | 'close' }) {
  if (kind === 'min') {
    return (
      <svg width="21" height="21" viewBox="0 0 21 21" aria-hidden="true" shapeRendering="crispEdges">
        <rect x="5" y="13" width="7" height="3" fill="#fff" />
      </svg>
    );
  }
  if (kind === 'max') {
    return (
      <svg width="21" height="21" viewBox="0 0 21 21" aria-hidden="true" shapeRendering="crispEdges">
        <path d="M5 5h10v10H5z M6 8v6h8V8z" fill="#fff" fillRule="evenodd" />
      </svg>
    );
  }
  if (kind === 'restore') {
    return (
      <svg width="21" height="21" viewBox="0 0 21 21" aria-hidden="true" shapeRendering="crispEdges">
        <path d="M8 4h8v8h-2v-1h1V7H9v1H8z" fill="#fff" fillRule="evenodd" />
        <path d="M5 8h8v8H5z M6 10v5h6v-5z" fill="#fff" fillRule="evenodd" />
      </svg>
    );
  }
  return (
    <svg width="21" height="21" viewBox="0 0 21 21" aria-hidden="true">
      <path d="M6 6l9 9M15 6l-9 9" stroke="#fff" strokeWidth="2.2" strokeLinecap="square" />
    </svg>
  );
}

export function XpWindow({
  state,
  title,
  icon,
  active,
  dialog = false,
  minWidth = 200,
  minHeight = 120,
  scale,
  deskWidth,
  deskHeight,
  onFocus,
  onClose,
  onMinimize,
  onToggleMaximize,
  onRectChange,
  onDragChange,
  children,
}: XpWindowProps) {
  // Where the window is drawn. Maximized windows fill the desktop; normal
  // windows are nudged back on screen if the browser got smaller.
  const rect: Rect = state.maximized
    ? { x: 0, y: 0, w: deskWidth, h: deskHeight }
    : {
        w: state.w,
        h: state.h,
        x: Math.min(Math.max(state.x, GRAB_MARGIN - state.w), deskWidth - GRAB_MARGIN),
        y: Math.min(Math.max(state.y, 0), deskHeight - 30),
      };

  const beginPointerOp = (e: React.PointerEvent, edge: Edge | 'move') => {
    if (e.button !== 0) return;
    if (edge === 'move' && (e.target as HTMLElement).closest('button')) return;
    if (state.maximized) return;
    e.preventDefault();
    e.stopPropagation();
    onFocus();

    const el = e.currentTarget as HTMLElement;
    const pointerId = e.pointerId;
    const startX = e.clientX;
    const startY = e.clientY;
    const start = { ...rect };
    el.setPointerCapture(pointerId);
    onDragChange(true);

    const handleMove = (ev: PointerEvent) => {
      if (ev.pointerId !== pointerId) return;
      // Pointer coordinates are in real pixels; the XP screen is scaled.
      const dx = (ev.clientX - startX) / scale;
      const dy = (ev.clientY - startY) / scale;
      if (edge === 'move') {
        onRectChange({
          ...start,
          x: Math.round(Math.min(Math.max(start.x + dx, GRAB_MARGIN - start.w), deskWidth - GRAB_MARGIN)),
          y: Math.round(Math.min(Math.max(start.y + dy, 0), deskHeight - 30)),
        });
        return;
      }
      let { x, y, w, h } = start;
      if (edge.includes('e')) w = Math.max(minWidth, start.w + dx);
      if (edge.includes('s')) h = Math.max(minHeight, start.h + dy);
      if (edge.includes('w')) {
        w = Math.max(minWidth, start.w - dx);
        x = start.x + (start.w - w);
      }
      if (edge.includes('n')) {
        h = Math.max(minHeight, start.h - dy);
        y = start.y + (start.h - h);
        if (y < 0) {
          h += y;
          y = 0;
        }
      }
      onRectChange({ x: Math.round(x), y: Math.round(y), w: Math.round(w), h: Math.round(h) });
    };

    const finish = (ev: PointerEvent) => {
      if (ev.pointerId !== pointerId) return;
      el.removeEventListener('pointermove', handleMove);
      el.removeEventListener('pointerup', finish);
      el.removeEventListener('pointercancel', finish);
      onDragChange(false);
    };

    el.addEventListener('pointermove', handleMove);
    el.addEventListener('pointerup', finish);
    el.addEventListener('pointercancel', finish);
  };

  const classes = [
    'xp-window',
    active ? '' : 'is-inactive',
    state.minimized ? 'is-minimized' : '',
    state.maximized ? 'is-maximized' : '',
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <div
      className={classes}
      role="dialog"
      aria-label={title}
      aria-hidden={state.minimized || undefined}
      style={{ left: rect.x, top: rect.y, width: rect.w, height: rect.h, zIndex: state.z }}
      onPointerDownCapture={onFocus}
    >
      <div
        className="xp-titlebar"
        onPointerDown={(e) => beginPointerOp(e, 'move')}
        onDoubleClick={(e) => {
          if (dialog || (e.target as HTMLElement).closest('button')) return;
          onToggleMaximize();
        }}
      >
        <XpIcon name={icon} size={16} className="xp-titlebar__icon" />
        <div className="xp-titlebar__text">{title}</div>
        <div className="xp-caption-buttons">
          {!dialog && (
            <>
              <button type="button" className="xp-caption-btn" aria-label="Minimize" onClick={onMinimize}>
                <CaptionGlyph kind="min" />
              </button>
              <button
                type="button"
                className="xp-caption-btn"
                aria-label={state.maximized ? 'Restore' : 'Maximize'}
                onClick={onToggleMaximize}
              >
                <CaptionGlyph kind={state.maximized ? 'restore' : 'max'} />
              </button>
            </>
          )}
          <button type="button" className="xp-caption-btn xp-caption-btn--close" aria-label="Close" onClick={onClose}>
            <CaptionGlyph kind="close" />
          </button>
        </div>
      </div>

      <div className="xp-window__body">{children}</div>

      {!dialog &&
        !state.maximized &&
        EDGES.map((edge) => (
          <div
            key={edge}
            className={`xp-resize xp-resize--${edge}`}
            onPointerDown={(e) => beginPointerOp(e, edge)}
          />
        ))}
    </div>
  );
}
