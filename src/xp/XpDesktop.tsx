import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import './xp.css';
import { projects } from '../data/projects';
import { useIconActivation } from './chrome';
import {
  GITHUB_URL,
  LINKEDIN_URL,
  WALLPAPER_URL,
  type AppId,
  type DesktopActions,
} from './config';
import { BonziBuddy, preloadBonzi } from '../components/bonzi/BonziBuddy';
import { DesktopContextMenu } from './DesktopContextMenu';
import { XpIcon, type IconName } from './icons';
import { StartMenu } from './StartMenu';
import { Taskbar } from './Taskbar';
import { useScreenScale } from './useScreenScale';
import { XpWindow, type Rect, type WindowState } from './XpWindow';
import { AboutNotepad } from './programs/AboutNotepad';
import { ContactMail } from './programs/ContactMail';
import { ProjectProperties } from './programs/ProjectProperties';
import { ProjectsExplorer } from './programs/ProjectsExplorer';
import { RecycleBin } from './programs/RecycleBin';
import { ResumeViewer } from './programs/ResumeViewer';
import { SkillsProperties } from './programs/SkillsProperties';
import { Welcome } from './programs/Welcome';

const TASKBAR_HEIGHT = 30;

interface WindowDef {
  title: string;
  icon: IconName;
  width: number;
  height: number;
  dialog?: boolean;
  minWidth?: number;
  minHeight?: number;
}

const APPS: Record<AppId, WindowDef> = {
  welcome: { title: 'Welcome', icon: 'help', width: 560, height: 400, minWidth: 320, minHeight: 300 },
  about: { title: 'About Me.txt - Notepad', icon: 'notepad', width: 560, height: 380, minWidth: 240 },
  projects: { title: 'My Projects', icon: 'folder', width: 800, height: 540, minWidth: 300, minHeight: 240 },
  skills: { title: 'System Properties', icon: 'computer', width: 420, height: 440, dialog: true },
  resume: { title: 'Resume.pdf', icon: 'pdf', width: 700, height: 640, minWidth: 300, minHeight: 240 },
  contact: { title: 'New Message', icon: 'mail', width: 540, height: 420, minWidth: 320, minHeight: 280 },
  recycle: { title: 'Recycle Bin', icon: 'recycle', width: 640, height: 420, minWidth: 300, minHeight: 220 },
};

const PROJECT_PREFIX = 'project:';

function windowDef(id: string): WindowDef {
  if (id.startsWith(PROJECT_PREFIX)) {
    const project = projects[Number(id.slice(PROJECT_PREFIX.length))];
    return { title: `${project.title} Properties`, icon: 'folder', width: 380, height: 460, dialog: true };
  }
  return APPS[id as AppId];
}

interface DesktopIconDef {
  id: string;
  label: string;
  icon: IconName;
  shortcut?: boolean;
  open: (actions: DesktopActions) => void;
}

const DESKTOP_ICONS: DesktopIconDef[] = [
  { id: 'projects', label: 'My Projects', icon: 'folder', open: (a) => a.open('projects') },
  { id: 'about', label: 'About Me.txt', icon: 'notepad', open: (a) => a.open('about') },
  { id: 'resume', label: 'Resume.pdf', icon: 'pdf', open: (a) => a.open('resume') },
  { id: 'skills', label: 'My Skills', icon: 'computer', open: (a) => a.open('skills') },
  { id: 'contact', label: 'Contact Me', icon: 'mail', open: (a) => a.open('contact') },
  { id: 'github', label: 'GitHub', icon: 'github', shortcut: true, open: (a) => a.openExternal(GITHUB_URL) },
  { id: 'linkedin', label: 'LinkedIn', icon: 'linkedin', shortcut: true, open: (a) => a.openExternal(LINKEDIN_URL) },
  { id: 'terminal', label: 'Terminal Version', icon: 'cmd', shortcut: true, open: (a) => a.switchToTerminal() },
];

const RECYCLE_ICON: DesktopIconDef = { id: 'recycle', label: 'Recycle Bin', icon: 'recycle', open: (a) => a.open('recycle') };

/** Initial placement: centered if it is the first window, else cascaded. */
function placeWindow(def: WindowDef, count: number, deskW: number, deskH: number): Rect {
  const w = Math.min(def.width, deskW);
  const h = Math.min(def.height, deskH);
  if (count === 0) {
    return { x: Math.max(0, Math.round((deskW - w) / 2)), y: Math.max(0, Math.round((deskH - h) / 2.4)), w, h };
  }
  const step = 26 * (count % 8);
  return {
    x: Math.max(0, Math.min(90 + step, deskW - w)),
    y: Math.max(0, Math.min(30 + step, deskH - h)),
    w,
    h,
  };
}

export function XpDesktop({ onSwitchToTerminal }: { onSwitchToTerminal: () => void }) {
  const viewport = useScreenScale();
  const deskW = viewport.width;
  const deskH = viewport.height - TASKBAR_HEIGHT;

  const [windows, setWindowsState] = useState<WindowState[]>(() => [
    { id: 'welcome', ...placeWindow(APPS.welcome, 0, deskW, deskH), z: 1, minimized: false, maximized: viewport.phone },
  ]);
  // Mirror of `windows` so stable callbacks always see the latest list.
  const windowsRef = useRef(windows);
  const setWindows = useCallback((next: WindowState[]) => {
    windowsRef.current = next;
    setWindowsState(next);
  }, []);

  const [activeId, setActiveId] = useState<string | null>('welcome');
  const [selectedIcon, setSelectedIcon] = useState<string | null>(null);
  const [startOpen, setStartOpen] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [contextMenu, setContextMenu] = useState<{ x: number; y: number } | null>(null);
  const closeContextMenu = useCallback(() => setContextMenu(null), []);
  // BonziBUDDY is an easter egg: right-click the desktop > New > BonziBUDDY.
  const [bonziSummons, setBonziSummons] = useState(0);
  const [bonziHere, setBonziHere] = useState(false);
  const activation = useIconActivation();

  // Lock page scrolling while the desktop is shown.
  useEffect(() => {
    document.documentElement.classList.add('xp-mode');
    return () => document.documentElement.classList.remove('xp-mode');
  }, []);

  const topZ = (ws: WindowState[]) => ws.reduce((m, w) => Math.max(m, w.z), 0);

  /** Bring a window to the front, restoring it if minimized. */
  const focus = useCallback(
    (id: string) => {
      const ws = windowsRef.current;
      const target = ws.find((w) => w.id === id);
      if (!target) return;
      setActiveId(id);
      if (target.z === topZ(ws) && !target.minimized) return;
      const z = topZ(ws) + 1;
      setWindows(ws.map((w) => (w.id === id ? { ...w, z, minimized: false } : w)));
    },
    [setWindows],
  );

  const openWindow = useCallback(
    (id: string) => {
      setStartOpen(false);
      const ws = windowsRef.current;
      if (ws.some((w) => w.id === id)) {
        focus(id);
        return;
      }
      const rect = placeWindow(windowDef(id), ws.length, deskW, deskH);
      setWindows([...ws, { id, ...rect, z: topZ(ws) + 1, minimized: false, maximized: viewport.phone }]);
      setActiveId(id);
    },
    [deskW, deskH, viewport.phone, focus, setWindows],
  );

  /** Replace the window list and hand focus to the top-most visible window. */
  const setWindowsAndActivateTop = useCallback(
    (next: WindowState[]) => {
      setWindows(next);
      const top = next.filter((w) => !w.minimized).sort((a, b) => b.z - a.z)[0];
      setActiveId(top ? top.id : null);
    },
    [setWindows],
  );

  const closeWindow = useCallback(
    (id: string) => setWindowsAndActivateTop(windowsRef.current.filter((w) => w.id !== id)),
    [setWindowsAndActivateTop],
  );

  const minimizeWindow = (id: string) =>
    setWindowsAndActivateTop(windowsRef.current.map((w) => (w.id === id ? { ...w, minimized: true } : w)));

  const toggleMaximize = (id: string) =>
    setWindows(windowsRef.current.map((w) => (w.id === id ? { ...w, maximized: !w.maximized } : w)));

  const setRect = (id: string, rect: Rect) =>
    setWindows(windowsRef.current.map((w) => (w.id === id ? { ...w, ...rect } : w)));

  const actions: DesktopActions = useMemo(
    () => ({
      open: (id) => openWindow(id),
      openProject: (index) => openWindow(`${PROJECT_PREFIX}${index}`),
      close: closeWindow,
      openExternal: (url) => {
        setStartOpen(false);
        window.open(url, '_blank', 'noopener,noreferrer');
      },
      switchToTerminal: onSwitchToTerminal,
    }),
    [openWindow, closeWindow, onSwitchToTerminal],
  );

  const handleTaskbarClick = (id: string) => {
    const win = windows.find((w) => w.id === id);
    if (!win) return;
    if (!win.minimized && activeId === id) {
      minimizeWindow(id);
    } else {
      focus(id);
    }
  };

  const renderContent = (id: string) => {
    if (id.startsWith(PROJECT_PREFIX)) {
      const project = projects[Number(id.slice(PROJECT_PREFIX.length))];
      return <ProjectProperties project={project} actions={actions} windowId={id} />;
    }
    switch (id as AppId) {
      case 'welcome':
        return <Welcome actions={actions} windowId={id} />;
      case 'about':
        return <AboutNotepad />;
      case 'projects':
        return <ProjectsExplorer actions={actions} />;
      case 'skills':
        return <SkillsProperties actions={actions} windowId={id} />;
      case 'resume':
        return <ResumeViewer />;
      case 'contact':
        return <ContactMail actions={actions} />;
      case 'recycle':
        return <RecycleBin actions={actions} />;
      default:
        return null;
    }
  };

  const renderDesktopIcon = (icon: DesktopIconDef, corner = false) => (
    <button
      key={icon.id}
      type="button"
      className={`xp-desk-icon${corner ? ' xp-desk-icon--corner' : ''}${selectedIcon === icon.id ? ' is-selected' : ''}`}
      {...activation(
        () => setSelectedIcon(icon.id),
        () => icon.open(actions),
      )}
    >
      <span className="xp-desk-icon__img">
        <XpIcon name={icon.icon} size={32} shortcut={icon.shortcut} />
      </span>
      <span className="xp-desk-icon__label">{icon.label}</span>
    </button>
  );

  const taskbarItems = windows.map((w) => {
    const def = windowDef(w.id);
    return { id: w.id, title: def.title, icon: def.icon, active: activeId === w.id && !w.minimized };
  });

  return (
    <div className="xp-root">
      {/* Blue overlay used to tint selected icons, as XP does. */}
      <svg width="0" height="0" style={{ position: 'absolute' }} aria-hidden="true">
        <filter id="xp-selected-tint" colorInterpolationFilters="sRGB">
          <feFlood floodColor="#316ac5" floodOpacity="0.55" />
          <feComposite in2="SourceAlpha" operator="in" />
          <feComposite in2="SourceGraphic" operator="over" />
        </filter>
      </svg>

      <div
        className={`xp-screen${dragging ? ' is-dragging' : ''}`}
        style={
          {
            width: viewport.width,
            height: viewport.height,
            transform: `scale(${viewport.scale})`,
            // Lets embedded documents undo the zoom and render at full resolution.
            '--xp-scale': viewport.scale,
            '--xp-unscale': 1 / viewport.scale,
          } as React.CSSProperties
        }
        onPointerDown={(e) => {
          const target = e.target as HTMLElement;
          if (startOpen && !target.closest('.xp-startmenu, .xp-start')) setStartOpen(false);
        }}
      >
        <div
          className="xp-desktop"
          style={{ backgroundImage: `url(${WALLPAPER_URL})` }}
          onPointerDown={(e) => {
            const target = e.target as HTMLElement;
            if (!target.closest('.xp-desk-icon')) setSelectedIcon(null);
            if (target === e.currentTarget || target.classList.contains('xp-desk-icons')) setActiveId(null);
          }}
          onContextMenu={(e) => {
            const target = e.target as HTMLElement;
            const onEmptyDesktop = target === e.currentTarget || target.classList.contains('xp-desk-icons');
            if (!onEmptyDesktop || viewport.phone) return;
            e.preventDefault();
            setStartOpen(false);
            setSelectedIcon(null);
            const screen = e.currentTarget.getBoundingClientRect();
            setContextMenu({
              x: (e.clientX - screen.left) / viewport.scale,
              y: (e.clientY - screen.top) / viewport.scale,
            });
            preloadBonzi();
          }}
        >
          <div className="xp-desk-icons">{DESKTOP_ICONS.map((icon) => renderDesktopIcon(icon))}</div>
          {renderDesktopIcon(RECYCLE_ICON, true)}

          {windows.map((w) => {
            const def = windowDef(w.id);
            return (
              <XpWindow
                key={w.id}
                state={w}
                title={def.title}
                icon={def.icon}
                dialog={def.dialog}
                minWidth={def.minWidth}
                minHeight={def.minHeight}
                active={activeId === w.id}
                scale={viewport.scale}
                deskWidth={deskW}
                deskHeight={deskH}
                onFocus={() => focus(w.id)}
                onClose={() => closeWindow(w.id)}
                onMinimize={() => minimizeWindow(w.id)}
                onToggleMaximize={() => toggleMaximize(w.id)}
                onRectChange={(rect) => setRect(w.id, rect)}
                onDragChange={setDragging}
              >
                {renderContent(w.id)}
              </XpWindow>
            );
          })}
        </div>

        {bonziHere && !viewport.phone && (
          <BonziBuddy
            width={deskW}
            height={deskH}
            scale={viewport.scale}
            summons={bonziSummons}
            onGone={() => setBonziHere(false)}
          />
        )}

        {contextMenu && (
          <DesktopContextMenu
            x={contextMenu.x}
            y={contextMenu.y}
            deskWidth={deskW}
            deskHeight={deskH}
            onClose={closeContextMenu}
            onSummonBonzi={() => {
              setBonziSummons((n) => n + 1);
              setBonziHere(true);
            }}
          />
        )}

        {startOpen && (
          <StartMenu
            actions={actions}
            onDone={() => setStartOpen(false)}
            onTurnOff={() => {
              setWindowsAndActivateTop([]);
            }}
          />
        )}

        <Taskbar
          items={taskbarItems}
          startOpen={startOpen}
          onStartClick={() => setStartOpen((o) => !o)}
          onItemClick={handleTaskbarClick}
          onTerminalClick={onSwitchToTerminal}
        />
      </div>
    </div>
  );
}
