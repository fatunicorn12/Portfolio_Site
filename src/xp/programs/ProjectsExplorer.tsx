import React, { useRef, useState } from 'react';
import { projects } from '../../data/projects';
import type { Project } from '../../components/ProjectCard';
import { ExplorerShell, TaskLink, TaskPaneCard, useIconActivation, type ViewMode } from '../chrome';
import { GITHUB_URL, type DesktopActions } from '../config';
import { XpIcon } from '../icons';
import {
  EMPTY_SELECTION,
  MarqueeBox,
  SELECT_KEY_ATTR,
  clickSelection,
  modifiersOf,
  selectAll,
  useMarquee,
  type Selection,
} from '../selection';

const STATUS_ORDER: Project['status'][] = ['In Progress', 'Completed', 'Archived'];

/** Projects grouped by status, in the order they are drawn. */
const GROUPS = STATUS_ORDER.map((status) => ({
  status,
  items: projects
    .map((project, index) => ({ project, index, key: String(index) }))
    .filter(({ project }) => project.status === status),
})).filter((group) => group.items.length > 0);

/** Every item's selection key in visual order, for Shift ranges and Ctrl+A. */
const ORDER = GROUPS.flatMap((group) => group.items.map((item) => item.key));

function linkSummary(p: Project) {
  return [p.githubUrl && 'Source code', p.liveUrl && (p.liveLabel ?? 'Live Demo')].filter(Boolean).join(', ');
}

function isTextField(el: EventTarget) {
  return el instanceof HTMLElement && (el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName));
}

export function ProjectsExplorer({ actions }: { actions: DesktopActions }) {
  const [selection, setSelection] = useState<Selection>(EMPTY_SELECTION);
  const [view, setView] = useState<ViewMode>('tiles');
  const activation = useIconActivation({ enterOpens: false });
  const contentRef = useRef<HTMLDivElement>(null);
  const marquee = useMarquee({ containerRef: contentRef, selection, onChange: setSelection });

  /** Selected project indices, in visual order. */
  const selected = ORDER.filter((key) => selection.keys.includes(key)).map(Number);
  const current = selected.length === 1 ? projects[selected[0]] : null;
  const openSelected = () => selected.forEach((index) => actions.openProject(index));

  const onKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (isTextField(e.target)) return;
    const mods = modifiersOf(e);
    if (mods.ctrl && !e.altKey && e.key.toLowerCase() === 'a') {
      e.preventDefault();
      setSelection(selectAll(ORDER));
    } else if (e.key === 'Enter' && !e.altKey) {
      // Also stops a focused tile turning Enter into a click.
      e.preventDefault();
      if (selected.length > 0) {
        openSelected();
        return;
      }
      // Nothing selected: open the tile that has keyboard focus.
      const key = (e.target as HTMLElement).closest(`[${SELECT_KEY_ATTR}]`)?.getAttribute(SELECT_KEY_ATTR);
      if (key != null && ORDER.includes(key)) {
        setSelection({ keys: [key], anchor: key });
        actions.openProject(Number(key));
      }
    } else if (e.key === 'Escape' && selection.keys.length > 0) {
      setSelection(EMPTY_SELECTION);
    }
  };

  const taskPane = (
    <>
      <TaskPaneCard title="Project Tasks" special>
        {current ? (
          <>
            <TaskLink icon="folder" onClick={() => actions.openProject(selected[0])}>
              Open project details
            </TaskLink>
            {current.githubUrl && (
              <TaskLink icon="github" onClick={() => actions.openExternal(current.githubUrl!)}>
                View the source code
              </TaskLink>
            )}
            {current.liveUrl && (
              <TaskLink icon="globe" onClick={() => actions.openExternal(current.liveUrl!)}>
                {current.liveLabel ?? 'Live Demo'}
              </TaskLink>
            )}
          </>
        ) : selected.length > 1 ? (
          <>
            <TaskLink icon="folder" onClick={openSelected}>
              Open project details
            </TaskLink>
            <TaskLink icon="github" onClick={() => actions.openExternal(GITHUB_URL)}>
              Browse all my repositories
            </TaskLink>
          </>
        ) : (
          <TaskLink icon="github" onClick={() => actions.openExternal(GITHUB_URL)}>
            Browse all my repositories
          </TaskLink>
        )}
      </TaskPaneCard>
      <TaskPaneCard title="Other Places">
        <TaskLink icon="notepad" onClick={() => actions.open('about')}>
          About Me.txt
        </TaskLink>
        <TaskLink icon="computer" onClick={() => actions.open('skills')}>
          My Skills
        </TaskLink>
        <TaskLink icon="pdf" onClick={() => actions.open('resume')}>
          Resume.pdf
        </TaskLink>
        <TaskLink icon="mail" onClick={() => actions.open('contact')}>
          Contact Me
        </TaskLink>
      </TaskPaneCard>
      <TaskPaneCard title="Details">
        {current ? (
          <>
            <span className="xp-tp-details-name">{current.title}</span>
            <span>Status: {current.status}</span>
            <span>{current.description}</span>
            <span>Built with: {current.technologies.join(', ')}</span>
          </>
        ) : selected.length > 1 ? (
          <span>{selected.length} items selected</span>
        ) : (
          <>
            <span className="xp-tp-details-name">My Projects</span>
            <span>File Folder</span>
            <span>{projects.length} projects</span>
          </>
        )}
      </TaskPaneCard>
    </>
  );

  const status = current
    ? `${current.title} | ${current.status} | ${current.technologies.join(', ')}`
    : selected.length > 1
      ? `${selected.length} objects selected`
      : `${projects.length} objects`;

  return (
    <ExplorerShell
      address="C:\Documents and Settings\Will\My Documents\My Projects"
      addressIcon="folder"
      taskPane={taskPane}
      status={status}
      onToggleView={() => setView((v) => (v === 'tiles' ? 'icons' : 'tiles'))}
      contentRef={contentRef}
      onContentPointerDown={marquee.onPointerDown}
      onContentKeyDown={onKeyDown}
      contentOverlay={<MarqueeBox box={marquee.box} />}
    >
      {GROUPS.map((group) => (
        <section key={group.status}>
          <div className="xp-group-head">{group.status}</div>
          <div className={view === 'tiles' ? 'xp-tiles' : 'xp-iconview'}>
            {group.items.map(({ project, index, key }) => (
              <button
                key={project.title}
                type="button"
                className={`${view === 'tiles' ? 'xp-tile' : 'xp-iconview-item'}${
                  selection.keys.includes(key) ? ' is-selected' : ''
                }`}
                {...{ [SELECT_KEY_ATTR]: key }}
                {...activation(
                  (e) => setSelection((sel) => clickSelection(sel, key, ORDER, modifiersOf(e))),
                  () => actions.openProject(index),
                )}
              >
                <span className="xp-tile__img" data-select-hit="">
                  <XpIcon name="folder" size={view === 'tiles' ? 48 : 32} />
                </span>
                <span className="xp-tile__text" data-select-hit="">
                  <span className="xp-tile__name">{project.title}</span>
                  {view === 'tiles' && (
                    <>
                      <span className="xp-tile__meta">{project.technologies.slice(0, 3).join(', ')}</span>
                      <span className="xp-tile__meta">{linkSummary(project)}</span>
                    </>
                  )}
                </span>
              </button>
            ))}
          </div>
        </section>
      ))}
    </ExplorerShell>
  );
}
