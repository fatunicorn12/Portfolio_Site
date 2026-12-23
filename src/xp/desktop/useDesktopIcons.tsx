/**
 * Desktop icons that behave like XP's: a snap-to grid, click / Ctrl /
 * Shift selection, the blue drag-to-select rectangle, dragging icons
 * (translucent copies follow the pointer), the right-click menus, and
 * positions remembered per browser.
 */
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { XpIcon, type IconName } from '../icons';
import {
  DRAG_THRESHOLD,
  EMPTY_SELECTION,
  MarqueeBox,
  clickSelection,
  modifiersOf,
  selectAll,
  useMarquee,
  zoomOf,
  type Modifiers,
  type Selection,
} from '../selection';
import { ContextMenu, type MenuEntry } from './ContextMenu';
import {
  arrangeByName,
  cellKey,
  cellPos,
  dropCells,
  makeGrid,
  nearestCell,
  positionOrder,
  resolveLayout,
  type Layout,
} from './grid';
import { loadLayout, saveLayout } from './storage';

export interface DesktopIcon {
  id: string;
  label: string;
  icon: IconName;
  shortcut?: boolean;
}

interface DesktopIconsOptions {
  /** Every icon, in default order. Must be a stable array. */
  icons: DesktopIcon[];
  /** The icon that lives in the bottom-right corner (Recycle Bin). */
  cornerId: string;
  /** Desktop size (above the taskbar) in 1x XP pixels. */
  deskW: number;
  deskH: number;
  /** Whole XP screen size, for keeping menus on screen. */
  screenW: number;
  screenH: number;
  desktopRef: React.RefObject<HTMLDivElement | null>;
  /** True while no window is active, i.e. the desktop has the focus. */
  desktopActive: boolean;
  /** Turns the keyboard shortcuts off (e.g. while the Start menu is open). */
  keyboardBlocked: boolean;
  /** Called when the desktop itself is pressed: windows become inactive. */
  onActivateDesktop: () => void;
  onOpen: (ids: string[]) => void;
  /** Tells the screen a drag is running, so iframes don't swallow the pointer. */
  setDragging: (dragging: boolean) => void;
  /** Items of the desktop menu's New submenu (greyed out when there are none). */
  newMenu?: MenuEntry[];
  /** Called each time the desktop's right-click menu opens. */
  onDesktopMenu?: () => void;
}

interface DragState {
  ids: string[];
  dx: number;
  dy: number;
}

interface MenuState {
  kind: 'desktop' | 'icon';
  x: number;
  y: number;
}

const NO_MODS: Modifiers = { ctrl: false, shift: false };
const REFRESH_MS = 150;

export function useDesktopIcons(options: DesktopIconsOptions) {
  const { icons, cornerId, deskW, deskH, desktopRef, newMenu = [] } = options;

  const ids = useMemo(() => icons.map((i) => i.id), [icons]);
  const byId = useMemo(() => new Map(icons.map((i) => [i.id, i])), [icons]);
  const grid = useMemo(() => makeGrid(deskW, deskH), [deskW, deskH]);
  // The visitor's saved cells (their intent); null = default layout.
  const [saved, setSaved] = useState<Layout | null>(loadLayout);
  const layout = useMemo(() => resolveLayout(ids, saved ?? {}, grid, cornerId), [ids, saved, grid, cornerId]);
  const order = useMemo(() => positionOrder(layout), [layout]);

  const [selection, setSelectionState] = useState<Selection>(EMPTY_SELECTION);
  const [drag, setDrag] = useState<DragState | null>(null);
  const [menu, setMenu] = useState<MenuState | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  // Latest values for DOM listeners that outlive a render.
  const live = useRef({ ...options, ids, layout, grid, order, saved, selection, menuOpen: false });
  live.current = { ...options, ids, layout, grid, order, saved, selection, menuOpen: menu !== null };

  const setSelection = useCallback((next: Selection) => {
    live.current.selection = next;
    setSelectionState(next);
  }, []);

  const commit = useCallback((next: Layout | null) => {
    live.current.saved = next;
    setSaved(next);
    saveLayout(next);
  }, []);

  const selectedInOrder = () => {
    const { order: o, selection: s } = live.current;
    return o.filter((k) => s.keys.includes(k));
  };

  // ---------------------------------------------------------------- marquee

  const idSet = useMemo(() => new Set(ids), [ids]);
  const marquee = useMarquee({
    containerRef: desktopRef,
    selection,
    onChange: (next) => {
      // The desktop also contains windows; ignore any items inside them.
      const keys = next.keys.filter((k) => idSet.has(k));
      const anchor = next.anchor !== null && idSet.has(next.anchor) ? next.anchor : (keys[0] ?? null);
      setSelection({ keys, anchor });
    },
  });
  const marqueeActive = marquee.box !== null;
  const { setDragging } = options;
  useEffect(() => {
    if (marqueeActive) {
      setDragging(true);
      return () => setDragging(false);
    }
  }, [marqueeActive, setDragging]);

  // ---------------------------------------------------------------- icon dragging

  const gesture = useRef<(() => void) | null>(null);
  const pointerKind = useRef('mouse');
  // Set when a drag ends, so the click/double-click that follows is ignored.
  const suppressDouble = useRef(false);

  useEffect(() => () => gesture.current?.(), []);

  /** Can icons be dropped at this client point? Not on windows, taskbar or menus. */
  const droppableAt = (clientX: number, clientY: number) => {
    const desk = desktopRef.current;
    const hit = document.elementFromPoint(clientX, clientY) as HTMLElement | null;
    if (!desk || !hit) return false;
    if (hit.closest('.xp-window, .xp-taskbar, .xp-startmenu, .xp-ctxmenu')) return false;
    const r = desk.getBoundingClientRect();
    return clientX >= r.left && clientX < r.right && clientY >= r.top && clientY < r.bottom;
  };

  /** Snap the dragged icons (pressed one first) to the grid and save. */
  const dropIcons = (moving: string[], dx: number, dy: number) => {
    const { layout: lay, grid: g, saved: base, ids: all } = live.current;
    const from = lay[moving[0]];
    const p = cellPos(g, from);
    const to = nearestCell(g, p.x + dx, p.y + dy);
    const cells = dropCells(lay, g, moving, to[0] - from[0], to[1] - from[1]);
    if (moving.every((id) => cellKey(cells[id]) === cellKey(lay[id]))) return;
    // Keep everyone else's saved intent; icons never saved are pinned where
    // they are now, except the Recycle Bin, which keeps following its corner.
    const next: Layout = {};
    for (const id of all) {
      const s = base?.[id];
      if (s) next[id] = s;
      else if (id !== cornerId) next[id] = lay[id];
    }
    Object.assign(next, cells);
    commit(next);
  };

  const onIconPointerDown = (e: React.PointerEvent<HTMLButtonElement>, id: string) => {
    pointerKind.current = e.pointerType;
    suppressDouble.current = false;
    // Touch keeps today's tap-to-open (see onIconClick); right button -> onContextMenu.
    if (e.pointerType === 'touch' || e.button !== 0 || gesture.current) return;
    const desk = desktopRef.current;
    if (!desk) return;
    const el = e.currentTarget;
    // The press activates the desktop. (The browser focuses the button by
    // itself; calling focus() here would make Chrome draw the focus ring.)
    live.current.onActivateDesktop();

    // Selection on press. Pressing an icon that is already selected keeps the
    // group (so it can be dragged); a click without a drag collapses it later.
    const mods = modifiersOf(e);
    const cur = live.current.selection;
    let pending: Modifiers | null = null;
    if (cur.keys.includes(id) && !mods.shift) pending = mods;
    else setSelection(clickSelection(cur, id, live.current.order, mods));

    const pointerId = e.pointerId;
    const startX = e.clientX;
    const startY = e.clientY;
    const scale = zoomOf(desk);
    let moving: string[] | null = null;

    const finish = () => {
      el.removeEventListener('pointermove', onMove);
      el.removeEventListener('pointerup', onUp);
      el.removeEventListener('pointercancel', onCancel);
      el.removeEventListener('lostpointercapture', onCancel);
      window.removeEventListener('keydown', onKey, true);
      try {
        if (el.hasPointerCapture(pointerId)) el.releasePointerCapture(pointerId);
      } catch {
        // already released
      }
      gesture.current = null;
      if (moving) {
        suppressDouble.current = true;
        setDrag(null);
        live.current.setDragging(false);
      }
    };

    function onCancel(ev: Event) {
      if ((ev as PointerEvent).pointerId !== pointerId) return;
      finish();
    }

    function onKey(ev: KeyboardEvent) {
      if (ev.key !== 'Escape') return;
      ev.preventDefault();
      ev.stopPropagation();
      finish();
    }

    function onMove(ev: PointerEvent) {
      if (ev.pointerId !== pointerId) return;
      const dx = (ev.clientX - startX) / scale;
      const dy = (ev.clientY - startY) / scale;
      if (!moving) {
        if (Math.hypot(dx, dy) <= DRAG_THRESHOLD) return;
        let sel = live.current.selection;
        if (!sel.keys.includes(id)) {
          sel = mods.ctrl ? { keys: [...sel.keys, id], anchor: id } : { keys: [id], anchor: id };
          setSelection(sel);
        }
        pending = null;
        moving = [id, ...live.current.order.filter((k) => k !== id && sel.keys.includes(k))];
        live.current.setDragging(true);
        window.addEventListener('keydown', onKey, true);
        setMenu(null);
      }
      setDrag({ ids: moving, dx, dy });
    }

    function onUp(ev: PointerEvent) {
      if (ev.pointerId !== pointerId) return;
      const dragged = moving;
      // Hit-test before `finish` re-enables iframes.
      const ok = dragged !== null && droppableAt(ev.clientX, ev.clientY);
      finish();
      if (!dragged) {
        if (pending) setSelection(clickSelection(live.current.selection, id, live.current.order, pending));
        return;
      }
      if (ok) dropIcons(dragged, (ev.clientX - startX) / scale, (ev.clientY - startY) / scale);
    }

    try {
      el.setPointerCapture(pointerId);
    } catch {
      // Pointer already gone; the gesture still ends on pointerup.
    }
    el.addEventListener('pointermove', onMove);
    el.addEventListener('pointerup', onUp);
    el.addEventListener('pointercancel', onCancel);
    el.addEventListener('lostpointercapture', onCancel);
    gesture.current = finish;
  };

  const onIconClick = (e: React.MouseEvent, id: string) => {
    e.stopPropagation();
    if (e.detail === 0) {
      // Keyboard (Space) on a focused icon.
      setSelection(clickSelection(live.current.selection, id, live.current.order, NO_MODS));
    } else if (pointerKind.current === 'touch') {
      // Phones and tablets: a tap selects and opens, as before.
      setSelection({ keys: [id], anchor: id });
      live.current.onOpen([id]);
    }
  };

  const onIconDoubleClick = (id: string) => {
    if (pointerKind.current === 'touch' || suppressDouble.current) return;
    live.current.onOpen([id]);
  };

  // ---------------------------------------------------------------- menus

  const openMenu = (kind: MenuState['kind'], clientX: number, clientY: number) => {
    const desk = desktopRef.current;
    if (!desk) return;
    const r = desk.getBoundingClientRect();
    const s = zoomOf(desk);
    setMenu({ kind, x: (clientX - r.left) / s, y: (clientY - r.top) / s });
  };

  const onIconContextMenu = (e: React.MouseEvent<HTMLButtonElement>, id: string) => {
    e.preventDefault();
    e.stopPropagation();
    if (gesture.current) return;
    live.current.onActivateDesktop();
    if (!live.current.selection.keys.includes(id)) setSelection({ keys: [id], anchor: id });
    openMenu('icon', e.clientX, e.clientY);
  };

  // Close menus when the screen size changes.
  useEffect(() => setMenu(null), [deskW, deskH]);

  const refreshTimer = useRef(0);
  useEffect(() => () => window.clearTimeout(refreshTimer.current), []);

  const desktopMenu: MenuEntry[] = [
    {
      label: 'Arrange Icons By',
      submenu: [
        {
          label: 'Name',
          onSelect: () => commit(arrangeByName(icons, live.current.grid, cornerId)),
        },
        // "Type" puts everything back the way it ships.
        { label: 'Type', onSelect: () => commit(null) },
        { separator: true },
        { label: 'Align to Grid', checked: true, disabled: true },
      ],
    },
    {
      label: 'Refresh',
      onSelect: () => {
        // XP redraws the desktop: the icons blink off and back on.
        setRefreshing(true);
        window.clearTimeout(refreshTimer.current);
        refreshTimer.current = window.setTimeout(() => setRefreshing(false), REFRESH_MS);
      },
    },
    { separator: true },
    { label: 'Paste', disabled: true },
    { label: 'Paste Shortcut', disabled: true },
    { separator: true },
    { label: 'New', disabled: newMenu.length === 0, submenu: newMenu },
    { separator: true },
    { label: 'Properties', disabled: true },
  ];

  const iconMenu: MenuEntry[] = [
    { label: 'Open', bold: true, onSelect: () => live.current.onOpen(selectedInOrder()) },
    { separator: true },
    { label: 'Cut', disabled: true },
    { label: 'Copy', disabled: true },
    { separator: true },
    { label: 'Create Shortcut', disabled: true },
    { label: 'Delete', disabled: true },
    { label: 'Rename', disabled: true },
    { separator: true },
    { label: 'Properties', disabled: true },
  ];

  // ---------------------------------------------------------------- keyboard

  useEffect(() => {
    /** Keyboard focus is on the desktop: an icon, or nothing while no window is active. */
    const desktopHasFocus = () => {
      const desk = live.current.desktopRef.current;
      const ae = document.activeElement as HTMLElement | null;
      if (ae && desk?.contains(ae) && ae.hasAttribute('data-select-key')) return true;
      if (!ae || ae === document.body || ae === document.documentElement || ae === desk) {
        return live.current.desktopActive;
      }
      return false;
    };
    const onKey = (e: KeyboardEvent) => {
      const L = live.current;
      if (e.defaultPrevented || e.altKey || L.keyboardBlocked || L.menuOpen || gesture.current) return;
      if (!desktopHasFocus()) return;
      const ctrl = e.ctrlKey || e.metaKey;
      if (ctrl && !e.shiftKey && e.key.toLowerCase() === 'a') {
        e.preventDefault();
        setSelection(selectAll(L.order));
      } else if (!ctrl && !e.shiftKey && e.key === 'Enter') {
        let targets = selectedInOrder();
        const ae = document.activeElement as HTMLElement | null;
        const focused = ae?.getAttribute('data-select-key');
        if (!targets.length && focused && L.ids.includes(focused)) targets = [focused];
        if (!targets.length) return;
        e.preventDefault();
        if (!e.repeat) L.onOpen(targets);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [setSelection]);

  // ---------------------------------------------------------------- desktop events

  const onPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    const target = e.target as HTMLElement;
    if (target === e.currentTarget) {
      // Empty desktop: windows go inactive; right-press clears the selection;
      // left-press starts the drag-to-select rectangle.
      live.current.onActivateDesktop();
      const mods = modifiersOf(e);
      if (e.button === 2 && !mods.ctrl && !mods.shift && live.current.selection.keys.length) {
        setSelection(EMPTY_SELECTION);
      }
      marquee.onPointerDown(e);
    } else if (target.closest('.xp-window') && live.current.selection.keys.length) {
      setSelection(EMPTY_SELECTION);
    }
  };

  const onContextMenu = (e: React.MouseEvent<HTMLDivElement>) => {
    const target = e.target as HTMLElement;
    // Right-clicks inside windows keep the browser's own menu.
    if (target.closest('.xp-window')) return;
    e.preventDefault();
    if (target !== e.currentTarget || gesture.current) return;
    openMenu('desktop', e.clientX, e.clientY);
    live.current.onDesktopMenu?.();
  };

  // ---------------------------------------------------------------- rendering

  const renderIcon = (icon: DesktopIcon) => (
    <>
      <span className="xp-desk-icon__img" data-select-hit="">
        <XpIcon name={icon.icon} size={32} shortcut={icon.shortcut} />
      </span>
      <span className="xp-desk-icon__label" data-select-hit="">
        {icon.label}
      </span>
    </>
  );

  const iconNodes = icons.map((icon) => {
    const p = cellPos(grid, layout[icon.id]);
    const selected = selection.keys.includes(icon.id);
    return (
      <button
        key={icon.id}
        type="button"
        data-select-key={icon.id}
        className={`xp-desk-icon${selected ? ' is-selected' : ''}`}
        style={{ left: p.x, top: p.y, visibility: refreshing ? 'hidden' : undefined }}
        onPointerDown={(e) => onIconPointerDown(e, icon.id)}
        onClick={(e) => onIconClick(e, icon.id)}
        onDoubleClick={() => onIconDoubleClick(icon.id)}
        onContextMenu={(e) => onIconContextMenu(e, icon.id)}
      >
        {renderIcon(icon)}
      </button>
    );
  });

  // Translucent copies that follow the pointer; the icons themselves stay put.
  const dragNode = drag && (
    <div className="xp-desk-drag" aria-hidden="true" style={{ transform: `translate(${drag.dx}px, ${drag.dy}px)` }}>
      {drag.ids.map((id) => {
        const icon = byId.get(id);
        if (!icon) return null;
        const p = cellPos(grid, layout[id]);
        return (
          <div key={id} className="xp-desk-icon is-selected" style={{ left: p.x, top: p.y }}>
            {renderIcon(icon)}
          </div>
        );
      })}
    </div>
  );

  const menuNode = menu && (
    <ContextMenu
      key={`${menu.kind}:${menu.x}:${menu.y}`}
      items={menu.kind === 'icon' ? iconMenu : desktopMenu}
      x={menu.x}
      y={menu.y}
      bounds={{ width: options.screenW, height: options.screenH }}
      onClose={() => setMenu(null)}
    />
  );

  return {
    /** Spread onto the `.xp-desktop` element. */
    desktopProps: { onPointerDown, onContextMenu },
    /** Render first inside the desktop. */
    icons: iconNodes,
    /** Render after the icons and before the windows. */
    marquee: <MarqueeBox box={marquee.box} />,
    /** Render after the windows (drag copies and menus sit above them). */
    overlay: (
      <>
        {dragNode}
        {menuNode}
      </>
    ),
  };
}
