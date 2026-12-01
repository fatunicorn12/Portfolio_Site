import React, { useId } from 'react';

/*
 * XP-style icons drawn as SVG (no Microsoft artwork is used).
 * Every icon is authored on a 32x32 grid and scaled by `size`.
 * Gradient ids are made unique per instance so hidden windows never
 * break gradients in visible ones.
 */

export type IconName =
  | 'folder'
  | 'notepad'
  | 'pdf'
  | 'mail'
  | 'computer'
  | 'cmd'
  | 'recycle'
  | 'github'
  | 'linkedin'
  | 'back'
  | 'forward'
  | 'up'
  | 'search'
  | 'folders'
  | 'views'
  | 'go'
  | 'logoff'
  | 'power'
  | 'help'
  | 'save'
  | 'globe'
  | 'send'
  | 'allprograms'
  | 'volume'
  | 'volumeMuted';

function useUid() {
  return useId().replace(/[^a-zA-Z0-9_-]/g, '');
}

type Draw = (id: (name: string) => string, url: (name: string) => string) => React.ReactNode;

const page = (fill: string) => (
  <>
    <path d="M6.5 2.5h14l6 6v21h-20z" fill={fill} stroke="#7b8aa3" />
    <path d="M20.5 2.5v6h6" fill="#e7ecf4" stroke="#7b8aa3" strokeLinejoin="round" />
  </>
);

const greenCircleArrow = (id: (n: string) => string, url: (n: string) => string, flip: boolean) => (
  <>
    <defs>
      <radialGradient id={id('g')} cx="0.35" cy="0.3" r="0.75">
        <stop offset="0" stopColor="#c9f5b0" />
        <stop offset="0.45" stopColor="#5cc43f" />
        <stop offset="1" stopColor="#21861a" />
      </radialGradient>
    </defs>
    <circle cx="16" cy="16" r="13.5" fill={url('g')} stroke="#1b6b14" />
    <g transform={flip ? 'translate(32 0) scale(-1 1)' : undefined}>
      <path
        d="M18.5 8.5 11 16l7.5 7.5M11.5 16H23"
        fill="none"
        stroke="#fff"
        strokeWidth="3.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </g>
  </>
);

const speaker = (id: (n: string) => string, url: (n: string) => string) => (
  <>
    <defs>
      <linearGradient id={id('s')} x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#ffffff" />
        <stop offset="0.5" stopColor="#d4dae4" />
        <stop offset="1" stopColor="#8e9bb0" />
      </linearGradient>
    </defs>
    <path d="M3.5 11.5h6l8-7v23l-8-7h-6z" fill={url('s')} stroke="#2f3c52" strokeLinejoin="round" />
  </>
);

const DRAW: Record<IconName, Draw> = {
  folder: (id, url) => (
    <>
      <defs>
        <linearGradient id={id('b')} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#f8dc7e" />
          <stop offset="1" stopColor="#d9a334" />
        </linearGradient>
        <linearGradient id={id('f')} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fff3c4" />
          <stop offset="0.45" stopColor="#fcdb72" />
          <stop offset="1" stopColor="#eab042" />
        </linearGradient>
      </defs>
      <path
        d="M2.5 7.2c0-.9.6-1.5 1.5-1.5h7l2.4 2.6h14.1c.9 0 1.5.6 1.5 1.5v16.4c0 .7-.5 1.3-1.3 1.3H3.8c-.8 0-1.3-.5-1.3-1.3z"
        fill={url('b')}
        stroke="#a87a1c"
      />
      <path
        d="M5 12.5h24.6c.6 0 1 .5.9 1.1L29 26.3c-.1.7-.6 1.2-1.3 1.2H3.7c-.7 0-1.2-.6-1-1.3L4 13.4c.1-.5.5-.9 1-.9z"
        fill={url('f')}
        stroke="#bf8d26"
      />
      <path d="M5.4 13.6h24" stroke="#fff" strokeOpacity="0.8" />
    </>
  ),
  notepad: (id, url) => (
    <>
      <defs>
        <linearGradient id={id('p')} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#ffffff" />
          <stop offset="1" stopColor="#dfe6f1" />
        </linearGradient>
      </defs>
      {page(url('p'))}
      {[12, 15, 18, 21, 24].map((y) => (
        <path key={y} d={`M9.5 ${y}.5h14`} stroke="#8fb0e2" />
      ))}
      <path d="M9.5 9.5h8" stroke="#4d74c3" />
    </>
  ),
  pdf: (id, url) => (
    <>
      <defs>
        <linearGradient id={id('p')} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#ffffff" />
          <stop offset="1" stopColor="#e3e7ee" />
        </linearGradient>
        <linearGradient id={id('r')} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#f0553f" />
          <stop offset="1" stopColor="#b3170b" />
        </linearGradient>
      </defs>
      {page(url('p'))}
      {[11, 14].map((y) => (
        <path key={y} d={`M9.5 ${y}.5h13`} stroke="#b8c2d3" />
      ))}
      <rect x="3.5" y="17.5" width="21" height="9" rx="1.5" fill={url('r')} stroke="#8a1207" />
      <text
        x="14"
        y="24.6"
        textAnchor="middle"
        fontFamily="Tahoma, Verdana, sans-serif"
        fontWeight="bold"
        fontSize="7.2"
        fill="#fff"
      >
        PDF
      </text>
    </>
  ),
  mail: (id, url) => (
    <>
      <defs>
        <linearGradient id={id('e')} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#ffffff" />
          <stop offset="1" stopColor="#d9e2f0" />
        </linearGradient>
      </defs>
      <rect x="2.5" y="7.5" width="27" height="18" rx="1.5" fill={url('e')} stroke="#556a92" />
      <path d="M3.5 24.5 13 16.2M28.5 24.5 19 16.2" stroke="#9aaccc" />
      <path d="M3 8.5 16 18.5 29 8.5" fill="none" stroke="#556a92" strokeLinejoin="round" />
    </>
  ),
  computer: (id, url) => (
    <>
      <defs>
        <linearGradient id={id('c')} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#f6f4ec" />
          <stop offset="1" stopColor="#cbc5ad" />
        </linearGradient>
        <linearGradient id={id('s')} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#6fb0ff" />
          <stop offset="0.6" stopColor="#2a68dc" />
          <stop offset="1" stopColor="#1846b0" />
        </linearGradient>
        <linearGradient id={id('h')} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#7fd35a" />
          <stop offset="1" stopColor="#3c9a2a" />
        </linearGradient>
      </defs>
      <rect x="3.5" y="2.5" width="25" height="19" rx="2" fill={url('c')} stroke="#7c7560" />
      <rect x="6.5" y="5.5" width="19" height="13" fill={url('s')} stroke="#5b5642" />
      <path d="M7 18c4-3.2 9-4.2 18.5-2.6V18z" fill={url('h')} />
      <path d="M12.5 21.5h7l1 3h-9z" fill="#bdb69d" stroke="#7c7560" strokeLinejoin="round" />
      <rect x="6.5" y="24.5" width="19" height="4" rx="1" fill={url('c')} stroke="#7c7560" />
    </>
  ),
  cmd: (id, url) => (
    <>
      <defs>
        <linearGradient id={id('t')} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#4a8cf3" />
          <stop offset="1" stopColor="#0b3fb7" />
        </linearGradient>
      </defs>
      <rect x="2.5" y="4.5" width="27" height="23" rx="1.5" fill="#000" stroke="#3b3b3b" />
      <rect x="3" y="5" width="26" height="5" rx="1" fill={url('t')} />
      <text x="5.5" y="19.5" fontFamily="'Lucida Console', Consolas, monospace" fontSize="7.5" fill="#c0c0c0">
        C:\
      </text>
      <rect x="17" y="18.5" width="4.5" height="1.6" fill="#c0c0c0" />
    </>
  ),
  recycle: (id, url) => (
    <>
      <defs>
        <linearGradient id={id('b')} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#c7d0dd" />
          <stop offset="0.45" stopColor="#f6f8fb" />
          <stop offset="1" stopColor="#aeb9cb" />
        </linearGradient>
      </defs>
      <path d="M7.5 9.5h17l-2 19h-13z" fill={url('b')} stroke="#5f6d86" strokeLinejoin="round" />
      <path d="M12 12v14M16 12v14M20 12v14" stroke="#8d9ab0" />
      <rect x="5.5" y="6.5" width="21" height="3.5" rx="1.5" fill="#e4e9f1" stroke="#5f6d86" />
      <path d="M13 3.8h6" stroke="#5f6d86" strokeWidth="2" strokeLinecap="round" />
      <path
        d="M16 15.5a3.2 3.2 0 1 1-3 2.2m0 0-1.6-.4m1.6.4.4-1.7"
        fill="none"
        stroke="#2f9d2a"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
    </>
  ),
  github: () => (
    <>
      <circle cx="16" cy="16" r="14.5" fill="#fff" stroke="#6b6b6b" />
      <path
        transform="translate(4 4)"
        fill="#181717"
        d="M12 .297c-6.63 0-12 5.373-12 12 0 5.303 3.438 9.8 8.205 11.385.6.113.82-.258.82-.577 0-.285-.01-1.04-.015-2.04-3.338.724-4.042-1.61-4.042-1.61C4.422 18.07 3.633 17.7 3.633 17.7c-1.087-.744.084-.729.084-.729 1.205.084 1.838 1.236 1.838 1.236 1.07 1.835 2.809 1.305 3.495.998.108-.776.417-1.305.76-1.605-2.665-.3-5.466-1.332-5.466-5.93 0-1.31.465-2.38 1.235-3.22-.135-.303-.54-1.523.105-3.176 0 0 1.005-.322 3.3 1.23.96-.267 1.98-.399 3-.405 1.02.006 2.04.138 3 .405 2.28-1.552 3.285-1.23 3.285-1.23.645 1.653.24 2.873.12 3.176.765.84 1.23 1.91 1.23 3.22 0 4.61-2.805 5.625-5.475 5.92.42.36.81 1.096.81 2.22 0 1.606-.015 2.896-.015 3.286 0 .315.21.69.825.57C20.565 22.092 24 17.592 24 12.297c0-6.627-5.373-12-12-12"
      />
    </>
  ),
  linkedin: () => (
    <>
      <rect x="2.5" y="2.5" width="27" height="27" rx="4" fill="#0a66c2" stroke="#06478a" />
      <circle cx="9.8" cy="9.6" r="2.2" fill="#fff" />
      <rect x="8" y="13" width="3.6" height="11" fill="#fff" />
      <path
        d="M14.4 13h3.4v1.6c.6-1 1.8-1.9 3.6-1.9 3.2 0 3.9 2 3.9 4.7V24h-3.6v-5.4c0-1.3-.1-2.9-1.8-2.9-1.8 0-2 1.3-2 2.8V24h-3.5z"
        fill="#fff"
      />
    </>
  ),
  back: (id, url) => greenCircleArrow(id, url, false),
  forward: (id, url) => greenCircleArrow(id, url, true),
  up: (id, url) => (
    <>
      {DRAW.folder(id, url)}
      <path
        d="M20 25v-9m-4.2 4 4.2-4.3 4.2 4.3"
        fill="none"
        stroke="#1d7a14"
        strokeWidth="4.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M20 25v-9m-4.2 4 4.2-4.3 4.2 4.3"
        fill="none"
        stroke="#6fd34e"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </>
  ),
  search: () => (
    <>
      <path d="M19 19l8 8" stroke="#6a4a22" strokeWidth="5" strokeLinecap="round" />
      <path d="M19 19l8 8" stroke="#b07b3c" strokeWidth="3" strokeLinecap="round" />
      <circle cx="13" cy="13" r="8" fill="#d6ecff" fillOpacity="0.85" stroke="#3a5d8f" strokeWidth="2.4" />
      <path d="M9 11a4.5 4.5 0 0 1 4-3.5" fill="none" stroke="#fff" strokeWidth="1.6" strokeLinecap="round" />
    </>
  ),
  folders: (id, url) => (
    <>
      <g transform="translate(9 9) scale(0.72)">{DRAW.folder(id, url)}</g>
      <path d="M4.5 4v18.5H9M4.5 12H9" fill="none" stroke="#6b7a96" strokeDasharray="1 1" />
      <rect x="2" y="2" width="5" height="4" fill="#f3cd5e" stroke="#a87a1c" />
    </>
  ),
  views: () => (
    <>
      <rect x="3.5" y="3.5" width="11" height="11" fill="#5d93e8" stroke="#2c5aa8" />
      <rect x="17.5" y="3.5" width="11" height="11" fill="#79c35d" stroke="#3f7f2c" />
      <rect x="3.5" y="17.5" width="11" height="11" fill="#f5c24b" stroke="#a87a1c" />
      <rect x="17.5" y="17.5" width="11" height="11" fill="#e8685a" stroke="#a5352a" />
    </>
  ),
  go: (id, url) => (
    <>
      <defs>
        <linearGradient id={id('g')} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#8fe075" />
          <stop offset="1" stopColor="#2c8f22" />
        </linearGradient>
      </defs>
      <rect x="2.5" y="2.5" width="27" height="27" rx="5" fill={url('g')} stroke="#1d6b15" />
      <path
        d="M10 16h12m-5-6 6 6-6 6"
        fill="none"
        stroke="#fff"
        strokeWidth="4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </>
  ),
  logoff: (id, url) => (
    <>
      <defs>
        <linearGradient id={id('o')} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fbd35a" />
          <stop offset="1" stopColor="#e2840c" />
        </linearGradient>
      </defs>
      <rect x="2.5" y="2.5" width="27" height="27" rx="5" fill={url('o')} stroke="#ffffff" strokeWidth="1.6" />
      <circle cx="11.5" cy="16" r="4.4" fill="none" stroke="#fff" strokeWidth="2.6" />
      <path d="M15.6 16H25m-3 0v4m-3-4v3" fill="none" stroke="#fff" strokeWidth="2.6" strokeLinecap="round" />
    </>
  ),
  power: (id, url) => (
    <>
      <defs>
        <linearGradient id={id('r')} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#f8805e" />
          <stop offset="1" stopColor="#c8300f" />
        </linearGradient>
      </defs>
      <rect x="2.5" y="2.5" width="27" height="27" rx="5" fill={url('r')} stroke="#ffffff" strokeWidth="1.6" />
      <path d="M11.2 10.5a7.5 7.5 0 1 0 9.6 0" fill="none" stroke="#fff" strokeWidth="2.8" strokeLinecap="round" />
      <path d="M16 7.5v8.5" stroke="#fff" strokeWidth="2.8" strokeLinecap="round" />
    </>
  ),
  help: (id, url) => (
    <>
      <defs>
        <radialGradient id={id('h')} cx="0.35" cy="0.3" r="0.8">
          <stop offset="0" stopColor="#9cc8ff" />
          <stop offset="0.55" stopColor="#2f73e2" />
          <stop offset="1" stopColor="#1546a8" />
        </radialGradient>
      </defs>
      <circle cx="16" cy="16" r="13.5" fill={url('h')} stroke="#123d92" />
      <path
        d="M12 12.3c.3-2.4 2-3.8 4.3-3.8 2.4 0 4.2 1.5 4.2 3.6 0 3.3-4.2 3.2-4.2 6.4"
        fill="none"
        stroke="#fff"
        strokeWidth="3"
        strokeLinecap="round"
      />
      <circle cx="16.3" cy="23.3" r="1.9" fill="#fff" />
    </>
  ),
  save: () => (
    <>
      <path d="M3.5 3.5h22l3 3v22h-25z" fill="#3a6dd6" stroke="#1c3d8c" strokeLinejoin="round" />
      <rect x="8.5" y="3.5" width="14" height="9" fill="#dde4ee" stroke="#1c3d8c" />
      <rect x="18" y="5" width="3" height="6" fill="#3a6dd6" />
      <rect x="7.5" y="17.5" width="17" height="11" fill="#fff" stroke="#1c3d8c" />
      <path d="M10 21.5h12M10 24.5h12" stroke="#b5c3dc" />
    </>
  ),
  globe: (id, url) => (
    <>
      <defs>
        <radialGradient id={id('w')} cx="0.35" cy="0.3" r="0.8">
          <stop offset="0" stopColor="#c6e6ff" />
          <stop offset="0.5" stopColor="#3d8ee8" />
          <stop offset="1" stopColor="#174fad" />
        </radialGradient>
      </defs>
      <circle cx="16" cy="16" r="13.5" fill={url('w')} stroke="#173f8a" />
      <path
        d="M8 9c2 .3 3.4 1.7 3 3.6-.3 1.6 1.6 2 1.4 3.8-.2 1.8-2.6 2.2-2.4 4.4.1 1.4-.8 2.6-2.2 2.6M18.5 5.5c-.5 1.7.6 2.6 2.2 2.5 1.6-.1 2.4 1.4 1.6 2.7-.8 1.4.2 2.7 1.9 2.6 1.7-.1 2.6 1.3 3.2 2.5M17 20c1.6-.4 3 .5 3.2 2 .2 1.6-1 2.8-.4 4.3"
        fill="none"
        stroke="#4fae3a"
        strokeWidth="2.6"
        strokeLinecap="round"
      />
    </>
  ),
  send: (id, url) => (
    <>
      {DRAW.mail(id, url)}
      <path d="M17 26.5h9m-3.5-3.8 4 3.8-4 3.8" fill="none" stroke="#1d6b15" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M17 26.5h9m-3.5-3.8 4 3.8-4 3.8" fill="none" stroke="#5fcf41" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </>
  ),
  allprograms: (id, url) => (
    <>
      <defs>
        <linearGradient id={id('a')} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#7ed461" />
          <stop offset="1" stopColor="#2d8f22" />
        </linearGradient>
      </defs>
      <rect x="3.5" y="3.5" width="25" height="25" rx="5" fill={url('a')} stroke="#1f6d17" />
      <path d="M12 9.5 21 16l-9 6.5z" fill="#fff" />
    </>
  ),
  volume: (id, url) => (
    <>
      {speaker(id, url)}
      <path d="M21 11.5c2 2.6 2 6.4 0 9M24.5 8c4 4.6 4 11.4 0 16" fill="none" stroke="#fff" strokeWidth="2.2" strokeLinecap="round" />
      <path d="M21 11.5c2 2.6 2 6.4 0 9M24.5 8c4 4.6 4 11.4 0 16" fill="none" stroke="#1d3f8a" strokeWidth="1.3" strokeLinecap="round" />
    </>
  ),
  volumeMuted: (id, url) => (
    <>
      {speaker(id, url)}
      <circle cx="23" cy="22" r="7" fill="#e3261f" stroke="#fff" strokeWidth="1.5" />
      <path d="M18.6 26.4 27.4 17.6" stroke="#fff" strokeWidth="2.4" strokeLinecap="round" />
    </>
  ),
};

/** The small arrow XP draws in the corner of shortcut icons. */
function ShortcutOverlay() {
  return (
    <g>
      <rect x="1.5" y="20.5" width="10" height="10" fill="#fff" stroke="#000" strokeWidth="0.8" />
      <path d="M4 29c0-3.6 1.8-5.2 5-5.2" fill="none" stroke="#1546c9" strokeWidth="1.8" />
      <path d="M7.6 21.4 10.4 23.8 7.6 26.2z" fill="#1546c9" />
    </g>
  );
}

interface XpIconProps {
  name: IconName;
  size?: number;
  shortcut?: boolean;
  className?: string;
}

export function XpIcon({ name, size = 32, shortcut = false, className }: XpIconProps) {
  const uid = useUid();
  const id = (n: string) => `${uid}-${n}`;
  const url = (n: string) => `url(#${uid}-${n})`;
  return (
    <svg
      className={className}
      width={size}
      height={size}
      viewBox="0 0 32 32"
      aria-hidden="true"
      focusable="false"
      style={{ display: 'block', flex: 'none', overflow: 'visible' }}
    >
      {DRAW[name](id, url)}
      {shortcut && <ShortcutOverlay />}
    </svg>
  );
}
