import React, { useState } from 'react';
import { MenuBar, ToolbarButton } from '../chrome';
import { EMAIL, GITHUB_URL, LINKEDIN_URL, type DesktopActions } from '../config';
import { XpIcon } from '../icons';

export function ContactMail({ actions }: { actions: DesktopActions }) {
  const [subject, setSubject] = useState('Hello from your portfolio');
  const [body, setBody] = useState('');

  const send = () => {
    const params = new URLSearchParams({ subject, body });
    // URLSearchParams encodes spaces as '+', which mail clients show literally.
    window.location.href = `mailto:${EMAIL}?${params.toString().replace(/\+/g, '%20')}`;
  };

  return (
    <div className="xp-mail">
      <MenuBar rebar items={['File', 'Edit', 'View', 'Insert', 'Format', 'Tools', 'Message', 'Help']} />
      <div className="xp-toolbar xp-toolbar--tall">
        <ToolbarButton tall icon="send" label="Send" onClick={send} />
        <span className="xp-toolbar__sep" />
        <ToolbarButton tall icon="github" label="GitHub" onClick={() => actions.openExternal(GITHUB_URL)} />
        <ToolbarButton tall icon="linkedin" label="LinkedIn" onClick={() => actions.openExternal(LINKEDIN_URL)} />
        <ToolbarButton tall icon="pdf" label="Resume" onClick={() => actions.open('resume')} />
      </div>
      <div className="xp-mail__fields">
        <span className="xp-mail__label">
          <XpIcon name="mail" size={16} />
          To:
        </span>
        <input className="xp-input" value={EMAIL} readOnly aria-label="To" />
        <span className="xp-mail__label">
          <span style={{ width: 16 }} />
          Subject:
        </span>
        <input
          className="xp-input"
          value={subject}
          onChange={(e) => setSubject(e.target.value)}
          aria-label="Subject"
        />
      </div>
      <textarea
        className="xp-textarea xp-mail__body"
        value={body}
        onChange={(e) => setBody(e.target.value)}
        placeholder="I'm always excited to work on interesting projects and meet fellow developers! Write a message here, then click Send to open it in your e-mail program."
        aria-label="Message"
      />
    </div>
  );
}
