import React from 'react';
import type { Project } from '../../components/ProjectCard';
import type { DesktopActions } from '../config';
import { XpIcon } from '../icons';

export function ProjectProperties({
  project,
  actions,
  windowId,
}: {
  project: Project;
  actions: DesktopActions;
  windowId: string;
}) {
  const close = () => actions.close(windowId);

  return (
    <div className="xp-dialog">
      <div className="xp-tabs" role="tablist">
        <button type="button" role="tab" aria-selected className="xp-tab is-active">
          General
        </button>
      </div>

      <div className="xp-tabpanel" role="tabpanel">
        <div className="xp-props-name">
          <XpIcon name="folder" size={32} />
          <input className="xp-input" value={project.title} readOnly aria-label="Project name" />
        </div>

        <div className="xp-etched" />

        <div className="xp-props-row">
          <span>Type:</span>
          <span>Project folder</span>
        </div>
        <div className="xp-props-row">
          <span>Status:</span>
          <span>{project.status}</span>
        </div>
        <div className="xp-props-row">
          <span>Built with:</span>
          <span>{project.technologies.join(', ')}</span>
        </div>

        <div className="xp-etched" />

        <div className="xp-props-row">
          <span>Description:</span>
          <span>{project.description}</span>
        </div>

        {(project.githubUrl || project.liveUrl) && (
          <>
            <div className="xp-etched" />
            <div className="xp-props-row">
              <span>Links:</span>
              <div className="xp-props-links">
                {project.githubUrl && (
                  <button type="button" className="xp-button" onClick={() => actions.openExternal(project.githubUrl!)}>
                    <XpIcon name="github" size={16} />
                    View Code
                  </button>
                )}
                {project.liveUrl && (
                  <button type="button" className="xp-button" onClick={() => actions.openExternal(project.liveUrl!)}>
                    <XpIcon name="globe" size={16} />
                    {project.liveLabel ?? 'Live Demo'}
                  </button>
                )}
              </div>
            </div>
          </>
        )}
      </div>

      <div className="xp-dialog__buttons">
        <button type="button" className="xp-button xp-button--default" onClick={close}>
          OK
        </button>
        <button type="button" className="xp-button" onClick={close}>
          Cancel
        </button>
        <button type="button" className="xp-button" disabled>
          Apply
        </button>
      </div>
    </div>
  );
}
