/**
 * Shared XP selection behaviour, used by the desktop and by Explorer
 * windows: click / Ctrl+click / Shift+click rules, and the translucent
 * blue drag-to-select rectangle (the "marquee").
 *
 * Selectable items are plain DOM elements carrying a `data-select-key`
 * attribute; keys are strings.
 */
import React, { useCallback, useEffect, useRef, useState } from 'react';

export interface Selection {
  /** Selected item keys, in no particular order. */
  keys: string[];
  /** Item that Shift+click ranges start from (the last plain or Ctrl click). */
  anchor: string | null;
}

export const EMPTY_SELECTION: Selection = { keys: [], anchor: null };

export interface Modifiers {
  /** Ctrl on Windows/Linux, Cmd on macOS. */
  ctrl: boolean;
  shift: boolean;
}

export function modifiersOf(e: { ctrlKey: boolean; metaKey: boolean; shiftKey: boolean }): Modifiers {
  return { ctrl: e.ctrlKey || e.metaKey, shift: e.shiftKey };
}

/** Attribute that marks an element as a selectable item. */
export const SELECT_KEY_ATTR = 'data-select-key';
const ITEM_SELECTOR = `[${SELECT_KEY_ATTR}]`;
/**
 * Optional, on an item's children: only these parts count when the
 * rectangle touches the item (XP counts the picture and the label, not the
 * empty space around them). Without any, the whole item counts.
 */
export const SELECT_HIT_ATTR = 'data-select-hit';

/**
 * XP's click rules.
 * - plain click: select only `key`
 * - Ctrl+click: toggle `key`, keep the rest
 * - Shift+click: select the run from the anchor to `key` in `order`
 * - Ctrl+Shift+click: add that run to the current selection
 * `order` is the visual reading order of all items.
 */
export function clickSelection(sel: Selection, key: string, order: string[], mods: Modifiers): Selection {
  if (mods.shift && sel.anchor !== null && order.includes(sel.anchor)) {
    const a = order.indexOf(sel.anchor);
    const b = order.indexOf(key);
    const run = order.slice(Math.min(a, b), Math.max(a, b) + 1);
    const keys = mods.ctrl ? union(sel.keys, run) : run;
    return { keys, anchor: sel.anchor };
  }
  if (mods.ctrl) {
    const keys = sel.keys.includes(key) ? sel.keys.filter((k) => k !== key) : [...sel.keys, key];
    return { keys, anchor: key };
  }
  return { keys: [key], anchor: key };
}

export function selectAll(order: string[]): Selection {
  return { keys: [...order], anchor: order[0] ?? null };
}

export function isSelected(sel: Selection, key: string) {
  return sel.keys.includes(key);
}

export function sameKeys(a: string[], b: string[]) {
  if (a.length !== b.length) return false;
  const set = new Set(a);
  return b.every((k) => set.has(k));
}

function union(a: string[], b: string[]) {
  return [...a, ...b.filter((k) => !a.includes(k))];
}

function xor(a: string[], b: string[]) {
  return [...a.filter((k) => !b.includes(k)), ...b.filter((k) => !a.includes(k))];
}

/** Rectangle in the container's content coordinates, in 1x XP pixels. */
export interface BoxRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

/**
 * The XP screen is drawn at 1x and zoomed with a CSS transform, so pointer
 * coordinates (real pixels) must be divided by this to get XP pixels.
 */
export function zoomOf(el: HTMLElement) {
  const w = el.offsetWidth;
  return w > 0 ? el.getBoundingClientRect().width / w : 1;
}

/** Pointer moves smaller than this (in XP pixels) are still a click. */
export const DRAG_THRESHOLD = 4;

/** Distance from a scrolling container's edge that starts auto-scrolling. */
const AUTOSCROLL_EDGE = 16;
const AUTOSCROLL_SPEED = 12;

interface MarqueeOptions {
  /**
   * The element the rectangle is drawn in. It must be positioned
   * (relative/absolute) and contain the items; if it scrolls, the
   * rectangle scrolls with the content and dragging near an edge
   * auto-scrolls it.
   */
  containerRef: React.RefObject<HTMLElement | null>;
  selection: Selection;
  onChange: (next: Selection) => void;
}

/**
 * Drag-to-select. Wire `onPointerDown` to the container and render
 * <MarqueeBox box={box} /> inside it, after the items.
 *
 * A press on empty space clears the selection (unless Ctrl/Shift is
 * held); dragging then draws the rectangle and selects every item it
 * touches. Shift adds to the earlier selection, Ctrl toggles against it.
 * Presses that start on an item are ignored, so item handlers can run.
 * Touch input only clears the selection: dragging a finger is left to
 * the browser for scrolling.
 */
export function useMarquee({ containerRef, selection, onChange }: MarqueeOptions) {
  const [box, setBox] = useState<BoxRect | null>(null);
  const latest = useRef({ selection, onChange });
  latest.current = { selection, onChange };
  const cleanupRef = useRef<(() => void) | null>(null);

  useEffect(() => () => cleanupRef.current?.(), []);

  const onPointerDown = useCallback(
    (e: React.PointerEvent) => {
      const container = containerRef.current;
      if (!container || e.button !== 0) return;
      const target = e.target as HTMLElement;
      if (target.closest(ITEM_SELECTOR)) return;
      // Ignore presses on scrollbars (outside the client area).
      const cr = container.getBoundingClientRect();
      const s = zoomOf(container);
      const localX = (e.clientX - cr.left) / s - container.clientLeft;
      const localY = (e.clientY - cr.top) / s - container.clientTop;
      if (localX > container.clientWidth || localY > container.clientHeight) return;

      const mods = modifiersOf(e);
      const base = mods.ctrl || mods.shift ? latest.current.selection : EMPTY_SELECTION;
      if (!mods.ctrl && !mods.shift && latest.current.selection.keys.length > 0) {
        latest.current.onChange(EMPTY_SELECTION);
      }
      if (e.pointerType === 'touch') return;

      cleanupRef.current?.();
      const pointerId = e.pointerId;
      const el = e.currentTarget as HTMLElement;
      el.setPointerCapture?.(pointerId);

      /** Client point -> container content coordinates. */
      const toContent = (clientX: number, clientY: number) => {
        const r = container.getBoundingClientRect();
        const sc = zoomOf(container);
        return {
          x: (clientX - r.left) / sc - container.clientLeft + container.scrollLeft,
          y: (clientY - r.top) / sc - container.clientTop + container.scrollTop,
        };
      };

      const start = toContent(e.clientX, e.clientY);
      let last = { x: e.clientX, y: e.clientY };
      let started = false;
      let raf = 0;

      const update = () => {
        const p = toContent(last.x, last.y);
        const maxX = container.scrollWidth;
        const maxY = container.scrollHeight;
        const x1 = Math.max(0, Math.min(start.x, p.x));
        const y1 = Math.max(0, Math.min(start.y, p.y));
        const x2 = Math.min(maxX, Math.max(start.x, p.x));
        const y2 = Math.min(maxY, Math.max(start.y, p.y));
        if (!started) {
          if (Math.abs(p.x - start.x) < DRAG_THRESHOLD && Math.abs(p.y - start.y) < DRAG_THRESHOLD) return;
          started = true;
        }
        const rect = { x: x1, y: y1, w: x2 - x1, h: y2 - y1 };
        setBox(rect);

        // Hit-test every item against the rectangle, in content coordinates.
        const cr2 = container.getBoundingClientRect();
        const sc = zoomOf(container);
        const hits: string[] = [];
        container.querySelectorAll<HTMLElement>(ITEM_SELECTOR).forEach((item) => {
          const key = item.getAttribute(SELECT_KEY_ATTR);
          if (key === null) return;
          const parts = item.querySelectorAll<HTMLElement>(`[${SELECT_HIT_ATTR}]`);
          const touched = (parts.length > 0 ? Array.from(parts) : [item]).some((part) => {
            const ir = part.getBoundingClientRect();
            const ix = (ir.left - cr2.left) / sc - container.clientLeft + container.scrollLeft;
            const iy = (ir.top - cr2.top) / sc - container.clientTop + container.scrollTop;
            const iw = ir.width / sc;
            const ih = ir.height / sc;
            return ix < rect.x + rect.w && ix + iw > rect.x && iy < rect.y + rect.h && iy + ih > rect.y;
          });
          if (touched) hits.push(key);
        });
        const keys = mods.shift ? union(base.keys, hits) : mods.ctrl ? xor(base.keys, hits) : hits;
        const { selection: cur, onChange: emit } = latest.current;
        if (!sameKeys(keys, cur.keys)) emit({ keys, anchor: cur.anchor ?? keys[0] ?? null });
      };

      // Auto-scroll when the pointer sits near the edge of a scrolling container.
      const tick = () => {
        raf = 0;
        const r = container.getBoundingClientRect();
        const edge = AUTOSCROLL_EDGE * zoomOf(container);
        let dx = 0;
        let dy = 0;
        if (last.y < r.top + edge) dy = -AUTOSCROLL_SPEED;
        else if (last.y > r.bottom - edge) dy = AUTOSCROLL_SPEED;
        if (last.x < r.left + edge) dx = -AUTOSCROLL_SPEED;
        else if (last.x > r.right - edge) dx = AUTOSCROLL_SPEED;
        const beforeX = container.scrollLeft;
        const beforeY = container.scrollTop;
        if (dx) container.scrollLeft += dx;
        if (dy) container.scrollTop += dy;
        if (container.scrollLeft !== beforeX || container.scrollTop !== beforeY) {
          update();
          raf = requestAnimationFrame(tick);
        }
      };

      const handleMove = (ev: PointerEvent) => {
        if (ev.pointerId !== pointerId) return;
        last = { x: ev.clientX, y: ev.clientY };
        update();
        if (started && !raf) raf = requestAnimationFrame(tick);
      };

      const cleanup = () => {
        el.removeEventListener('pointermove', handleMove);
        el.removeEventListener('pointerup', finish);
        el.removeEventListener('pointercancel', finish);
        if (raf) cancelAnimationFrame(raf);
        cleanupRef.current = null;
        setBox(null);
      };

      function finish(ev: PointerEvent) {
        if (ev.pointerId !== pointerId) return;
        cleanup();
      }

      el.addEventListener('pointermove', handleMove);
      el.addEventListener('pointerup', finish);
      el.addEventListener('pointercancel', finish);
      cleanupRef.current = cleanup;
    },
    [containerRef],
  );

  return { box, onPointerDown };
}

/** The translucent blue selection rectangle. */
export function MarqueeBox({ box }: { box: BoxRect | null }) {
  if (!box) return null;
  return (
    <div
      className="xp-marquee"
      aria-hidden="true"
      style={{ left: box.x, top: box.y, width: box.w, height: box.h }}
    />
  );
}
