import React, { useState } from 'react';
import { skills, skillCategories } from '../../data/skills';
import { OWNER_NAME, type DesktopActions } from '../config';
import { XpIcon } from '../icons';

type Tab = 'general' | 'skills';

export function SkillsProperties({ actions, windowId }: { actions: DesktopActions; windowId: string }) {
  const [tab, setTab] = useState<Tab>('skills');
  const close = () => actions.close(windowId);

  return (
    <div className="xp-dialog">
      <div className="xp-tabs" role="tablist">
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'general'}
          className={`xp-tab${tab === 'general' ? ' is-active' : ''}`}
          onClick={() => setTab('general')}
        >
          General
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'skills'}
          className={`xp-tab${tab === 'skills' ? ' is-active' : ''}`}
          onClick={() => setTab('skills')}
        >
          Skills
        </button>
      </div>

      <div className="xp-tabpanel" role="tabpanel">
        {tab === 'general' ? (
          <div className="xp-props-general">
            <div className="xp-props-general__art">
              <XpIcon name="computer" size={96} />
            </div>
            <div className="xp-props-general__info">
              <div>
                System:
                <div>{OWNER_NAME}</div>
                <div>Full-Stack Developer</div>
                <div>Version 5+ years</div>
              </div>
              <div>
                Registered to:
                <div>{OWNER_NAME}</div>
                <div>Los Angeles, CA</div>
              </div>
              <div>
                Computer:
                <div>B.S. in Computer Science</div>
                <div>Minor in Mathematics</div>
                <div>Current focus: Leetcode Grind :-)</div>
              </div>
            </div>
          </div>
        ) : (
          <div className="xp-skill-groups">
            {skillCategories.map((category) => {
              const items = skills.filter((s) => s.category === category);
              if (items.length === 0) return null;
              return (
                <fieldset key={category} className="xp-fieldset">
                  <legend>{category}</legend>
                  {items.map((skill) => (
                    <div key={skill.name} className="xp-skill-item">
                      <span className="xp-check is-checked" aria-hidden="true" />
                      {skill.name}
                    </div>
                  ))}
                </fieldset>
              );
            })}
          </div>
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
