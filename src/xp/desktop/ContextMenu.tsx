import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';

export type MenuEntry =
  | { separator: true }
  | {
      separator?: false;
      label: string;
      disabled?: boolean;
      /** The default command (drawn bold), e.g. "Open". */
      bold?: boolean;
      checked?: boolean;
      /** A 16px icon in the left column; menus with icons get XP's taller rows. */
      icon?: React.ReactNode;
      submenu?: MenuEntry[];
      onSelect?: () => void;
    };

type Item = Exclude<MenuEntry, { separator: true }>;

interface ContextMenuProps {
  items: MenuEntry[];
  /** Where the menu was asked for, in 1x XP pixels of the screen. */
  x: number;
  y: number;
  /** Screen size; menus flip and shift to stay inside it. */
  bounds: { width: number; height: number };
  onClose: () => void;
}

const isItem = (e: MenuEntry | undefined): e is Item => !!e && !e.separator;
const opensSubmenu = (e: MenuEntry | undefined) => isItem(e) && !!e.submenu && !e.disabled;

function CheckGlyph() {
  return (
    <svg width="7" height="7" viewBox="0 0 7 7" aria-hidden="true" shapeRendering="crispEdges">
      <path
        d="M6 0h1v1H6zM5 1h2v1H5zM0 2h1v1H0zM4 2h3v1H4zM0 3h2v1H0zM3 3h3v1H3zM0 4h5v1H0zM1 5h3v1H1zM2 6h1v1H2z"
        fill="currentColor"
      />
    </svg>
  );
}

function ArrowGlyph() {
  return (
    <svg width="4" height="7" viewBox="0 0 4 7" aria-hidden="true" shapeRendering="crispEdges">
      <path d="M0 0h1v7H0zM1 1h1v5H1zM2 2h1v3H2zM3 3h1v1H3z" fill="currentColor" />
    </svg>
  );
}

/**
 * An XP (Luna, flat style) popup menu with optional submenus. Rendered
 * inside the zoomed XP screen; positions are in 1x pixels.
 * Closes on a press outside it, Escape, window blur, or after a command.
 */
export function ContextMenu({ items, x, y, bounds, onClose }: ContextMenuProps) {
  // open[L] = index of the item at level L whose submenu is showing.
  const [open, setOpen] = useState<number[]>([]);
  // hot[L] = highlighted item at level L (-1: none).
  const [hot, setHot] = useState<number[]>([-1]);
  const rootRef = useRef<HTMLDivElement>(null);
  const panelRefs = useRef<(HTMLDivElement | null)[]>([]);
  const itemRefs = useRef(new Map<string, HTMLElement>());

  const levels: MenuEntry[][] = [items];
  for (const i of open) {
    const parent = levels[levels.length - 1][i];
    if (!isItem(parent) || !parent.submenu) break;
    levels.push(parent.submenu);
  }

  const live = useRef({ levels, open, hot, onClose });
  live.current = { levels, open, hot, onClose };

  /** Highlight item `i` at `level`, opening its submenu if it has one. */
  const hover = (level: number, i: number, keyboard = false) => {
    const entry = live.current.levels[level][i];
    const nextOpen = live.current.open.slice(0, level);
    const nextHot = live.current.hot.slice(0, level + 1);
    nextHot[level] = i;
    if (opensSubmenu(entry) && isItem(entry)) {
      nextOpen.push(i);
      nextHot.push(keyboard ? firstSelectable(entry.submenu ?? [], 0, 1) : -1);
    }
    setOpen(nextOpen);
    setHot(nextHot);
  };

  const activate = (level: number, i: number, keyboard = false) => {
    const entry = live.current.levels[level][i];
    if (!isItem(entry) || entry.disabled) return;
    if (entry.submenu) {
      hover(level, i, keyboard);
      return;
    }
    live.current.onClose();
    entry.onSelect?.();
  };

  // Close on outside press, blur; keyboard navigation while open.
  useEffect(() => {
    const onPointerDown = (e: PointerEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) live.current.onClose();
    };
    const onBlur = () => live.current.onClose();
    const onKey = (e: KeyboardEvent) => {
      const { levels: lv, open: op, hot: ht } = live.current;
      const depth = op.length;
      const list = lv[depth];
      const cur = ht[depth] ?? -1;
      let handled = true;
      switch (e.key) {
        case 'Escape':
          if (depth > 0) {
            setOpen(op.slice(0, depth - 1));
            setHot(ht.slice(0, depth));
          } else {
            live.current.onClose();
          }
          break;
        case 'ArrowDown':
        case 'ArrowUp': {
          const step = e.key === 'ArrowDown' ? 1 : -1;
          const start = cur === -1 ? (step === 1 ? 0 : list.length - 1) : cur + step;
          const next = firstSelectable(list, start, step);
          if (next !== -1) {
            setOpen(op.slice(0, depth));
            const h = ht.slice(0, depth + 1);
            h[depth] = next;
            setHot(h);
          }
          break;
        }
        case 'ArrowRight':
          if (cur !== -1 && opensSubmenu(list[cur])) hover(depth, cur, true);
          break;
        case 'ArrowLeft':
          if (depth > 0) {
            setOpen(op.slice(0, depth - 1));
            setHot(ht.slice(0, depth));
          }
          break;
        case 'Enter':
        case ' ':
          if (cur !== -1) activate(depth, cur, true);
          break;
        case 'Tab':
          break;
        default:
          handled = false;
      }
      if (handled) {
        e.preventDefault();
        e.stopPropagation();
      }
    };
    window.addEventListener('pointerdown', onPointerDown, true);
    window.addEventListener('keydown', onKey, true);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('pointerdown', onPointerDown, true);
      window.removeEventListener('keydown', onKey, true);
      window.removeEventListener('blur', onBlur);
    };
  }, []);

  // Place each panel: the root at the pointer, flipped left/up near the
  // right/bottom edges; submenus beside their item, flipped to the left
  // side of the parent if they would leave the screen.
  useLayoutEffect(() => {
    let prev: { x: number; y: number; w: number } | null = null;
    levels.forEach((_, level) => {
      const el = panelRefs.current[level];
      if (!el) return;
      const w = el.offsetWidth;
      const h = el.offsetHeight;
      let px: number;
      let py: number;
      if (level === 0 || !prev) {
        px = x + w > bounds.width ? x - w : x;
        py = y + h > bounds.height ? y - h : y;
      } else {
        const item = itemRefs.current.get(`${level - 1}:${open[level - 1]}`);
        px = prev.x + prev.w - 3;
        py = prev.y + (item ? item.offsetTop : 0) - 3;
        if (px + w > bounds.width) px = prev.x - w + 3;
        if (py + h > bounds.height) py = bounds.height - h;
      }
      px = Math.max(0, Math.min(px, bounds.width - w));
      py = Math.max(0, Math.min(py, bounds.height - h));
      el.style.left = `${Math.round(px)}px`;
      el.style.top = `${Math.round(py)}px`;
      el.style.visibility = 'visible';
      prev = { x: px, y: py, w };
    });
  });

  return (
    <div
      ref={rootRef}
      className="xp-ctxmenu-layer"
      // Keep keyboard focus where it was (e.g. on the icon).
      onMouseDown={(e) => e.preventDefault()}
      onContextMenu={(e) => e.preventDefault()}
    >
      {levels.map((list, level) => (
        <div
          key={level}
          ref={(el) => {
            panelRefs.current[level] = el;
          }}
          className={`xp-ctxmenu${list.some((e) => isItem(e) && e.icon) ? ' xp-ctxmenu--icons' : ''}`}
          role="menu"
          onPointerLeave={() => {
            // Leaving a menu drops its highlight unless that item's submenu is open.
            const h = live.current.hot.slice();
            if (live.current.open[level] === undefined && h[level] !== -1) {
              h[level] = -1;
              setHot(h);
            }
          }}
        >
          {list.map((entry, i) => {
            if (!isItem(entry)) return <div key={i} className="xp-ctxmenu__sep" role="separator" />;
            const classes = [
              'xp-ctxmenu__item',
              hot[level] === i ? 'is-hot' : '',
              entry.disabled ? 'is-disabled' : '',
              entry.bold ? 'is-default' : '',
            ]
              .filter(Boolean)
              .join(' ');
            return (
              <button
                key={i}
                ref={(el) => {
                  if (el) itemRefs.current.set(`${level}:${i}`, el);
                  else itemRefs.current.delete(`${level}:${i}`);
                }}
                type="button"
                tabIndex={-1}
                className={classes}
                role={entry.checked !== undefined ? 'menuitemcheckbox' : 'menuitem'}
                aria-checked={entry.checked}
                aria-disabled={entry.disabled || undefined}
                aria-haspopup={entry.submenu ? 'menu' : undefined}
                aria-expanded={entry.submenu ? open[level] === i : undefined}
                onPointerEnter={() => hover(level, i)}
                onClick={() => activate(level, i)}
              >
                <span className="xp-ctxmenu__check">
                  {entry.icon ? <span className="xp-ctxmenu__icon">{entry.icon}</span> : entry.checked && <CheckGlyph />}
                </span>
                <span className="xp-ctxmenu__label">{entry.label}</span>
                {entry.submenu && (
                  <span className="xp-ctxmenu__arrow">
                    <ArrowGlyph />
                  </span>
                )}
              </button>
            );
          })}
        </div>
      ))}
    </div>
  );
}

/** Next item (not separator) from `start` going `step`, or -1. */
function firstSelectable(list: MenuEntry[], start: number, step: 1 | -1) {
  for (let i = start; i >= 0 && i < list.length; i += step) {
    if (isItem(list[i])) return i;
  }
  return -1;
}
