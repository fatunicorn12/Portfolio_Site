import React from 'react';
import faceUrl from '../../../face.png';
import { TaskLink } from '../chrome';
import { OWNER_NAME, OWNER_ROLE, type DesktopActions } from '../config';

export function Welcome({ actions, windowId }: { actions: DesktopActions; windowId: string }) {
  return (
    <div className="xp-wizard">
      <div className="xp-wizard__main">
        <div className="xp-wizard__banner">
          <img className="xp-wizard__avatar" src={faceUrl} alt={OWNER_NAME} draggable={false} />
        </div>
        <div className="xp-wizard__content">
          <h1 className="xp-wizard__title">Hello, I'm {OWNER_NAME}</h1>
          <p>
            <b>{OWNER_ROLE}.</b>
          </p>
          <p>
            I like clean code, good user experiences, hard problems, and a well-brewed cup of coffee.
          </p>
          <p>Double-click an icon on the desktop to look around, or pick a shortcut:</p>
          <div className="xp-wizard__links">
            <TaskLink icon="folder" onClick={() => actions.open('projects')}>
              Browse my projects
            </TaskLink>
            <TaskLink icon="notepad" onClick={() => actions.open('about')}>
              Read about me
            </TaskLink>
            <TaskLink icon="computer" onClick={() => actions.open('skills')}>
              See my skills
            </TaskLink>
            <TaskLink icon="pdf" onClick={() => actions.open('resume')}>
              Open my resume
            </TaskLink>
            <TaskLink icon="mail" onClick={() => actions.open('contact')}>
              Get in touch
            </TaskLink>
          </div>
        </div>
      </div>
      <div className="xp-wizard__foot">
        <button type="button" className="xp-button xp-button--default" onClick={() => actions.open('projects')}>
          View My Work
        </button>
        <button type="button" className="xp-button" onClick={() => actions.close(windowId)}>
          Close
        </button>
      </div>
    </div>
  );
}
