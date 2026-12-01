import React, { useState } from 'react';
import { projects } from '../../data/projects';
import type { Project } from '../../components/ProjectCard';
import { ExplorerShell, TaskLink, TaskPaneCard, useIconActivation, type ViewMode } from '../chrome';
import { GITHUB_URL, type DesktopActions } from '../config';
import { XpIcon } from '../icons';

const STATUS_ORDER: Project['status'][] = ['In Progress', 'Completed', 'Archived'];

function linkSummary(p: Project) {
  return [p.githubUrl && 'Source code', p.liveUrl && (p.liveLabel ?? 'Live Demo')].filter(Boolean).join(', ');
}

export function ProjectsExplorer({ actions }: { actions: DesktopActions }) {
  const [selected, setSelected] = useState<number | null>(null);
  const [view, setView] = useState<ViewMode>('tiles');
  const activation = useIconActivation();
  const current = selected === null ? null : projects[selected];

  const taskPane = (
    <>
      <TaskPaneCard title="Project Tasks" special>
        {current ? (
          <>
            <TaskLink icon="folder" onClick={() => actions.openProject(selected!)}>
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
    : `${projects.length} objects`;

  return (
    <ExplorerShell
      address="C:\Documents and Settings\Will\My Documents\My Projects"
      addressIcon="folder"
      taskPane={taskPane}
      status={status}
      onToggleView={() => setView((v) => (v === 'tiles' ? 'icons' : 'tiles'))}
      onContentPointerDown={(e) => {
        if (e.target === e.currentTarget) setSelected(null);
      }}
    >
      {STATUS_ORDER.map((status) => {
        const items = projects
          .map((project, index) => ({ project, index }))
          .filter(({ project }) => project.status === status);
        if (items.length === 0) return null;
        return (
          <section key={status}>
            <div className="xp-group-head">{status}</div>
            <div
              className={view === 'tiles' ? 'xp-tiles' : 'xp-iconview'}
              onPointerDown={(e) => {
                if (e.target === e.currentTarget) setSelected(null);
              }}
            >
              {items.map(({ project, index }) => (
                <button
                  key={project.title}
                  type="button"
                  className={`${view === 'tiles' ? 'xp-tile' : 'xp-iconview-item'}${
                    selected === index ? ' is-selected' : ''
                  }`}
                  {...activation(
                    () => setSelected(index),
                    () => actions.openProject(index),
                  )}
                >
                  <span className="xp-tile__img">
                    <XpIcon name="folder" size={view === 'tiles' ? 48 : 32} />
                  </span>
                  <span className="xp-tile__text">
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
        );
      })}
    </ExplorerShell>
  );
}
