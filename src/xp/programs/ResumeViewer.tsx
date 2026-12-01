import React from 'react';
import { MenuBar } from '../chrome';
import { RESUME_DOWNLOAD_NAME, RESUME_URL } from '../config';
import { XpIcon } from '../icons';

export function ResumeViewer() {
  return (
    <div className="xp-viewer">
      <MenuBar rebar items={['File', 'Edit', 'View', 'Document', 'Tools', 'Window', 'Help']} />
      <div className="xp-toolbar">
        <a className="xp-toolbar__btn" href={RESUME_URL} download={RESUME_DOWNLOAD_NAME} title="Save a Copy">
          <XpIcon name="save" size={24} />
          <span>Save a Copy</span>
        </a>
        <span className="xp-toolbar__sep" />
        <a
          className="xp-toolbar__btn"
          href={RESUME_URL}
          target="_blank"
          rel="noopener noreferrer"
          title="Open in a new browser tab"
        >
          <XpIcon name="globe" size={24} />
          <span>Open in New Window</span>
        </a>
      </div>
      <div className="xp-viewer__body">
        <iframe className="xp-viewer__frame" src={RESUME_URL} title="Resume" />
      </div>
    </div>
  );
}
