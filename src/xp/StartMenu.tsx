import React, { useState } from 'react';
import faceUrl from '../../face.png';
import { EMAIL, GITHUB_URL, LINKEDIN_URL, OWNER_NAME, type AppId, type DesktopActions } from './config';
import { XpIcon, type IconName } from './icons';

function Item({
  icon,
  title,
  sub,
  bold = false,
  iconSize = 30,
  onClick,
}: {
  icon: IconName;
  title: string;
  sub?: string;
  bold?: boolean;
  iconSize?: number;
  onClick: () => void;
}) {
  return (
    <button type="button" role="menuitem" className={`xp-sm-item${bold ? ' xp-sm-item--bold' : ''}`} onClick={onClick}>
      <XpIcon name={icon} size={iconSize} />
      <span className="xp-sm-item__text">
        <span className="xp-sm-item__title">{title}</span>
        {sub && <span className="xp-sm-item__sub">{sub}</span>}
      </span>
    </button>
  );
}

const ALL_PROGRAMS: { id: AppId; title: string; icon: IconName }[] = [
  { id: 'welcome', title: 'Welcome', icon: 'help' },
  { id: 'projects', title: 'My Projects', icon: 'folder' },
  { id: 'about', title: 'About Me.txt', icon: 'notepad' },
  { id: 'skills', title: 'My Skills', icon: 'computer' },
  { id: 'resume', title: 'Resume.pdf', icon: 'pdf' },
  { id: 'contact', title: 'Contact Me', icon: 'mail' },
  { id: 'recycle', title: 'Recycle Bin', icon: 'recycle' },
];

export function StartMenu({
  actions,
  onDone,
  onTurnOff,
}: {
  actions: DesktopActions;
  /** Called after any item is chosen so the menu can close. */
  onDone: () => void;
  onTurnOff: () => void;
}) {
  const [allOpen, setAllOpen] = useState(false);
  const run = (fn: () => void) => () => {
    fn();
    onDone();
  };

  return (
    <div className="xp-startmenu" role="menu">
      <div className="xp-startmenu__head">
        <img className="xp-startmenu__avatar" src={faceUrl} alt="" draggable={false} />
        <span className="xp-startmenu__user">{OWNER_NAME}</span>
      </div>

      <div className="xp-startmenu__menu">
        <div className="xp-startmenu__left">
          <Item bold icon="folder" title="My Projects" sub="Explorer" onClick={run(() => actions.open('projects'))} />
          <Item bold icon="mail" title="Contact Me" sub="E-mail" onClick={run(() => actions.open('contact'))} />
          <div className="xp-sm-sep" />
          <Item icon="notepad" title="About Me.txt" onClick={run(() => actions.open('about'))} />
          <Item icon="pdf" title="Resume.pdf" onClick={run(() => actions.open('resume'))} />
          <Item icon="computer" title="My Skills" onClick={run(() => actions.open('skills'))} />
          <Item icon="cmd" title="Terminal Version" onClick={run(actions.switchToTerminal)} />
          <div className="xp-sm-spacer" />
          <div
            className="xp-sm-all"
            onMouseEnter={() => setAllOpen(true)}
            onMouseLeave={() => setAllOpen(false)}
          >
            <div className="xp-sm-sep" />
            <button
              type="button"
              role="menuitem"
              aria-haspopup="menu"
              aria-expanded={allOpen}
              className={`xp-sm-item${allOpen ? ' is-hot' : ''}`}
              onClick={() => setAllOpen((o) => !o)}
            >
              All Programs
              <XpIcon name="allprograms" size={22} />
            </button>
            {allOpen && (
              <div className="xp-sm-flyout" role="menu">
                {ALL_PROGRAMS.map((p) => (
                  <Item key={p.id} icon={p.icon} title={p.title} iconSize={16} onClick={run(() => actions.open(p.id))} />
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="xp-startmenu__right">
          <Item bold icon="github" title="GitHub" iconSize={22} onClick={run(() => actions.openExternal(GITHUB_URL))} />
          <Item
            bold
            icon="linkedin"
            title="LinkedIn"
            iconSize={22}
            onClick={run(() => actions.openExternal(LINKEDIN_URL))}
          />
          <Item
            bold
            icon="mail"
            title="E-mail Me"
            iconSize={22}
            onClick={run(() => {
              window.location.href = `mailto:${EMAIL}`;
            })}
          />
          <div className="xp-sm-sep" />
          <Item icon="recycle" title="Recycle Bin" iconSize={22} onClick={run(() => actions.open('recycle'))} />
          <div className="xp-sm-sep" />
          <Item icon="help" title="Help and Support" iconSize={22} onClick={run(() => actions.open('welcome'))} />
        </div>
      </div>

      <div className="xp-startmenu__foot">
        <button
          type="button"
          className="xp-sm-foot-btn"
          title="Switch to the terminal version of this site"
          onClick={run(actions.switchToTerminal)}
        >
          <XpIcon name="logoff" size={22} />
          Log Off
        </button>
        <button type="button" className="xp-sm-foot-btn" title="Close all windows" onClick={run(onTurnOff)}>
          <XpIcon name="power" size={22} />
          Turn Off Computer
        </button>
      </div>
    </div>
  );
}
