import React, { useCallback, useRef, useState } from 'react';
import { XpIcon, type IconName } from './icons';

/* Menu bar: the menus are part of the look; they highlight but do not open. */
export function MenuBar({ items, rebar = false }: { items: string[]; rebar?: boolean }) {
  return (
    <div className={`xp-menubar${rebar ? ' xp-menubar--rebar' : ''}`} role="menubar">
      {items.map((item) => (
        <button key={item} type="button" className="xp-menubar__item" role="menuitem" tabIndex={-1}>
          {item}
        </button>
      ))}
    </div>
  );
}

function Chevron({ collapsed, light }: { collapsed: boolean; light: boolean }) {
  const color = light ? '#2c72f3' : '#215dc6';
  return (
    <span className="xp-tp-card__chevron" aria-hidden="true">
      <svg width="10" height="10" viewBox="0 0 10 10" style={{ transform: collapsed ? 'rotate(180deg)' : undefined }}>
        <path d="M1.5 4.5 5 1l3.5 3.5M1.5 8.5 5 5l3.5 3.5" fill="none" stroke={color} strokeWidth="1.6" />
      </svg>
    </span>
  );
}

/* One collapsible box in the blue Explorer task pane. */
export function TaskPaneCard({
  title,
  special = false,
  children,
}: {
  title: string;
  special?: boolean;
  children: React.ReactNode;
}) {
  const [collapsed, setCollapsed] = useState(false);
  return (
    <div className={`xp-tp-card${special ? ' xp-tp-card--special' : ''}`}>
      <button
        type="button"
        className="xp-tp-card__head"
        aria-expanded={!collapsed}
        onClick={() => setCollapsed((c) => !c)}
      >
        <span className="xp-tp-card__title">{title}</span>
        <Chevron collapsed={collapsed} light={special} />
      </button>
      {!collapsed && <div className="xp-tp-card__body">{children}</div>}
    </div>
  );
}

export function TaskLink({
  icon,
  children,
  onClick,
  disabled = false,
}: {
  icon: IconName;
  children: React.ReactNode;
  onClick?: () => void;
  disabled?: boolean;
}) {
  return (
    <button type="button" className="xp-link" onClick={onClick} disabled={disabled}>
      <XpIcon name={icon} size={16} />
      <span>{children}</span>
    </button>
  );
}

export function ToolbarButton({
  icon,
  label,
  disabled = false,
  tall = false,
  iconSize,
  onClick,
  title,
}: {
  icon: IconName;
  label?: string;
  disabled?: boolean;
  tall?: boolean;
  iconSize?: number;
  onClick?: () => void;
  title?: string;
}) {
  return (
    <button
      type="button"
      className={`xp-toolbar__btn${tall ? ' xp-toolbar__btn--tall' : ''}${disabled ? ' is-disabled' : ''}`}
      onClick={disabled ? undefined : onClick}
      aria-disabled={disabled || undefined}
      title={title ?? label}
    >
      <XpIcon name={icon} size={iconSize ?? (tall ? 24 : 24)} />
      {label && <span>{label}</span>}
    </button>
  );
}

export type ViewMode = 'tiles' | 'icons';

/* Explorer window frame: menus, toolbar, address bar, task pane, status bar. */
export function ExplorerShell({
  address,
  addressIcon,
  taskPane,
  status,
  onToggleView,
  onContentPointerDown,
  children,
}: {
  address: string;
  addressIcon: IconName;
  taskPane: React.ReactNode;
  status: string;
  onToggleView?: () => void;
  onContentPointerDown?: (e: React.PointerEvent<HTMLDivElement>) => void;
  children: React.ReactNode;
}) {
  return (
    <div className="xp-explorer">
      <MenuBar rebar items={['File', 'Edit', 'View', 'Favorites', 'Tools', 'Help']} />
      <div className="xp-toolbar">
        <ToolbarButton icon="back" label="Back" disabled iconSize={30} />
        <ToolbarButton icon="forward" disabled iconSize={30} title="Forward" />
        <ToolbarButton icon="up" disabled title="Up" />
        <span className="xp-toolbar__sep" />
        <ToolbarButton icon="search" label="Search" />
        <ToolbarButton icon="folders" label="Folders" />
        <span className="xp-toolbar__sep" />
        <ToolbarButton icon="views" title="Views" onClick={onToggleView} />
      </div>
      <div className="xp-addressbar">
        <span className="xp-addressbar__label">Address</span>
        <div className="xp-addressbar__field">
          <XpIcon name={addressIcon} size={14} />
          <span className="xp-addressbar__text">{address}</span>
          <span className="xp-combo-arrow" />
        </div>
        <span className="xp-addressbar__go">
          <XpIcon name="go" size={20} />
          Go
        </span>
      </div>
      <div className="xp-explorer__main">
        <div className="xp-taskpane">{taskPane}</div>
        <div className="xp-explorer__content" onPointerDown={onContentPointerDown}>
          {children}
        </div>
      </div>
      <div className="xp-statusbar">
        <span className="xp-statusbar__cell">{status}</span>
      </div>
    </div>
  );
}

/**
 * XP selection behaviour for icons: a mouse click selects and a double
 * click opens; on touch screens a single tap opens.
 */
export function useIconActivation() {
  const pointerKind = useRef('mouse');
  return useCallback(
    (select: () => void, open: () => void) => ({
      onPointerDown: (e: React.PointerEvent) => {
        pointerKind.current = e.pointerType;
      },
      onClick: (e: React.MouseEvent) => {
        e.stopPropagation();
        select();
        if (pointerKind.current === 'touch') open();
      },
      onDoubleClick: () => {
        if (pointerKind.current !== 'touch') open();
      },
      onKeyDown: (e: React.KeyboardEvent) => {
        if (e.key === 'Enter') open();
      },
    }),
    [],
  );
}
