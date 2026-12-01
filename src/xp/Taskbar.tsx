import React, { useEffect, useState } from 'react';
import faceUrl from '../../face.png';
import { XpIcon, type IconName } from './icons';
import { setBonziMuted, useBonziSound } from '../components/bonzi/sound';

export interface TaskbarItem {
  id: string;
  title: string;
  icon: IconName;
  active: boolean;
}

function Clock() {
  const format = () => new Date().toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
  const [time, setTime] = useState(format);
  useEffect(() => {
    const timer = window.setInterval(() => setTime(format()), 5000);
    return () => window.clearInterval(timer);
  }, []);
  return <span>{time}</span>;
}

export function Taskbar({
  items,
  startOpen,
  onStartClick,
  onItemClick,
  onTerminalClick,
}: {
  items: TaskbarItem[];
  startOpen: boolean;
  onStartClick: () => void;
  onItemClick: (id: string) => void;
  onTerminalClick: () => void;
}) {
  const bonzi = useBonziSound();
  return (
    <div className="xp-taskbar">
      <button
        type="button"
        className={`xp-start${startOpen ? ' is-open' : ''}`}
        onClick={onStartClick}
        aria-expanded={startOpen}
        aria-haspopup="menu"
      >
        <img className="xp-start__logo" src={faceUrl} alt="" draggable={false} />
        start
      </button>
      <div className="xp-tasks">
        {items.map((item) => (
          <button
            key={item.id}
            type="button"
            className={`xp-task${item.active ? ' is-active' : ''}`}
            onClick={() => onItemClick(item.id)}
            title={item.title}
          >
            <XpIcon name={item.icon} size={16} />
            <span className="xp-task__label">{item.title}</span>
          </button>
        ))}
      </div>
      <div className="xp-tray">
        {bonzi.present && (
          <button
            type="button"
            className="xp-tray__icon"
            onClick={() => setBonziMuted(!bonzi.muted)}
            title={bonzi.muted ? 'Unmute Bonzi' : 'Mute Bonzi'}
            aria-label={bonzi.muted ? 'Unmute Bonzi' : 'Mute Bonzi'}
            aria-pressed={bonzi.muted}
          >
            <XpIcon name={bonzi.muted ? 'volumeMuted' : 'volume'} size={16} />
          </button>
        )}
        <button
          type="button"
          className="xp-tray__icon"
          onClick={onTerminalClick}
          title="Switch to the terminal version of this site"
        >
          <XpIcon name="cmd" size={16} />
        </button>
        <Clock />
      </div>
    </div>
  );
}
