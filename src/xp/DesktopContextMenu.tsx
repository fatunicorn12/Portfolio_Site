import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { XpIcon, type IconName } from './icons';

type MenuEntry =
  | { separator: true }
  | {
      separator?: false;
      label: string;
      icon?: IconName | 'bonzi';
      disabled?: boolean;
      submenu?: MenuEntry[];
      onSelect?: () => void;
    };

const SEPARATOR: MenuEntry = { separator: true };

/** XP's desktop right-click menu. BonziBUDDY hides in New ▸. */
export function DesktopContextMenu({
  x,
  y,
  deskWidth,
  deskHeight,
  onClose,
  onSummonBonzi,
}: {
  x: number;
  y: number;
  deskWidth: number;
  deskHeight: number;
  onClose: () => void;
  onSummonBonzi: () => void;
}) {
  const close = () => onClose();
  const arrange = ['Name', 'Size', 'Type', 'Modified'].map((label) => ({ label, onSelect: close }));
  const entries: MenuEntry[] = [
    { label: 'Arrange Icons By', submenu: arrange },
    { label: 'Refresh', onSelect: close },
    SEPARATOR,
    { label: 'Paste', disabled: true },
    { label: 'Paste Shortcut', disabled: true },
    SEPARATOR,
    {
      label: 'New',
      submenu: [
        { label: 'Folder', icon: 'folder', disabled: true },
        { label: 'Shortcut', disabled: true },
        SEPARATOR,
        { label: 'Bitmap Image', disabled: true },
        {
          label: 'BonziBUDDY',
          icon: 'bonzi',
          onSelect: () => {
            onClose();
            onSummonBonzi();
          },
        },
        { label: 'Text Document', icon: 'notepad', disabled: true },
        { label: 'Compressed (zipped) Folder', disabled: true },
      ],
    },
    SEPARATOR,
    { label: 'Properties', disabled: true },
  ];

  // Close on any click outside the menu, Escape, or the window losing focus.
  useEffect(() => {
    const onPointerDown = (e: PointerEvent) => {
      if (!(e.target as HTMLElement).closest('.xp-ctx')) onClose();
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('pointerdown', onPointerDown, true);
    window.addEventListener('keydown', onKey);
    window.addEventListener('blur', onClose);
    return () => {
      window.removeEventListener('pointerdown', onPointerDown, true);
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('blur', onClose);
    };
  }, [onClose]);

  return (
    <Menu entries={entries} x={x} y={y} deskWidth={deskWidth} deskHeight={deskHeight} autoFocus />
  );
}

function Menu({
  entries,
  x,
  y,
  deskWidth,
  deskHeight,
  autoFocus = false,
}: {
  entries: MenuEntry[];
  x: number;
  y: number;
  deskWidth: number;
  deskHeight: number;
  autoFocus?: boolean;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState({ x, y });
  const [openIndex, setOpenIndex] = useState<number | null>(null);
  const [subAnchor, setSubAnchor] = useState<{ x: number; y: number; flipX: number } | null>(null);

  // Keep the menu on the desktop, like XP does near the screen edges.
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    setPos({
      x: x + el.offsetWidth > deskWidth ? Math.max(0, x - el.offsetWidth) : x,
      y: y + el.offsetHeight > deskHeight ? Math.max(0, deskHeight - el.offsetHeight) : y,
    });
    if (autoFocus) el.querySelector<HTMLButtonElement>('button:not(:disabled)')?.focus({ preventScroll: true });
  }, [x, y, deskWidth, deskHeight, autoFocus]);

  const openSubmenu = (index: number, button: HTMLElement) => {
    const menu = ref.current;
    if (!menu) return;
    setOpenIndex(index);
    setSubAnchor({
      x: pos.x + menu.offsetWidth - 3,
      y: pos.y + button.offsetTop - 3,
      flipX: pos.x + 3,
    });
  };

  return (
    <>
      <div
        ref={ref}
        className="xp-ctx"
        role="menu"
        style={{ left: pos.x, top: pos.y }}
        onContextMenu={(e) => e.preventDefault()}
      >
        {entries.map((entry, i) => {
          if (entry.separator) return <div key={`sep-${i}`} className="xp-ctx__sep" role="separator" />;
          const hasSub = !!entry.submenu;
          return (
            <button
              key={entry.label}
              type="button"
              role="menuitem"
              className={`xp-ctx__item${openIndex === i ? ' is-open' : ''}`}
              disabled={entry.disabled}
              aria-haspopup={hasSub ? 'menu' : undefined}
              aria-expanded={hasSub ? openIndex === i : undefined}
              onPointerEnter={(e) => {
                if (hasSub) openSubmenu(i, e.currentTarget);
                else setOpenIndex(null);
              }}
              onClick={(e) => {
                if (hasSub) openSubmenu(i, e.currentTarget);
                else entry.onSelect?.();
              }}
              onKeyDown={(e) => {
                if (hasSub && (e.key === 'ArrowRight' || e.key === 'Enter')) {
                  e.preventDefault();
                  openSubmenu(i, e.currentTarget);
                }
              }}
            >
              <span className="xp-ctx__icon">{entry.icon && <MenuIcon name={entry.icon} />}</span>
              <span className="xp-ctx__label">{entry.label}</span>
              {hasSub && <span className="xp-ctx__arrow" aria-hidden="true" />}
            </button>
          );
        })}
      </div>
      {openIndex !== null && subAnchor && (() => {
        const entry = entries[openIndex];
        if (entry.separator || !entry.submenu) return null;
        return (
          <SubmenuAt
            key={openIndex}
            entries={entry.submenu}
            anchor={subAnchor}
            deskWidth={deskWidth}
            deskHeight={deskHeight}
          />
        );
      })()}
    </>
  );
}

/** A submenu opens to the right of its item, or to the left if there's no room. */
function SubmenuAt({
  entries,
  anchor,
  deskWidth,
  deskHeight,
}: {
  entries: MenuEntry[];
  anchor: { x: number; y: number; flipX: number };
  deskWidth: number;
  deskHeight: number;
}) {
  const probe = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState<number | null>(null);
  useLayoutEffect(() => {
    if (probe.current) setWidth(probe.current.offsetWidth);
  }, []);
  if (width === null) {
    // Measure once off-screen, then place.
    return (
      <div ref={probe} className="xp-ctx" style={{ left: -9999, top: 0, visibility: 'hidden' }} aria-hidden="true">
        {entries.map((entry, i) =>
          entry.separator ? (
            <div key={i} className="xp-ctx__sep" />
          ) : (
            <div key={i} className="xp-ctx__item">
              <span className="xp-ctx__icon" />
              <span className="xp-ctx__label">{entry.label}</span>
            </div>
          ),
        )}
      </div>
    );
  }
  const x = anchor.x + width > deskWidth ? Math.max(0, anchor.flipX - width) : anchor.x;
  return <Menu entries={entries} x={x} y={anchor.y} deskWidth={deskWidth} deskHeight={deskHeight} />;
}

function MenuIcon({ name }: { name: IconName | 'bonzi' }) {
  if (name !== 'bonzi') return <XpIcon name={name} size={16} />;
  // A tiny purple gorilla.
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true" style={{ display: 'block' }}>
      <circle cx="8" cy="8" r="7" fill="#7a4fc9" stroke="#4b2a8a" />
      <ellipse cx="8" cy="10" rx="4.6" ry="3.6" fill="#c9b0f2" />
      <circle cx="5.8" cy="6.4" r="1.7" fill="#fff" />
      <circle cx="10.2" cy="6.4" r="1.7" fill="#fff" />
      <circle cx="6.1" cy="6.6" r="0.8" fill="#000" />
      <circle cx="9.9" cy="6.6" r="0.8" fill="#000" />
      <path d="M6 11.2q2 1.4 4 0" fill="none" stroke="#4b2a8a" strokeWidth="0.9" strokeLinecap="round" />
    </svg>
  );
}
