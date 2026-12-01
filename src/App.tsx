import React, { Suspense, lazy, useCallback, useState } from 'react';
import { XpDesktop } from './xp/XpDesktop';

// The terminal version pulls in three.js, so it is only downloaded when a
// visitor switches to it.
const TerminalSite = lazy(() => import('./TerminalSite'));

type SiteMode = 'xp' | 'terminal';

const MODE_KEY = 'portfolio-mode';

function readSavedMode(): SiteMode {
  try {
    const saved = localStorage.getItem(MODE_KEY);
    if (saved === 'xp' || saved === 'terminal') return saved;
  } catch {
    // Storage can be unavailable (private mode, blocked cookies).
  }
  return 'xp';
}

function saveMode(mode: SiteMode) {
  try {
    localStorage.setItem(MODE_KEY, mode);
  } catch {
    // Not fatal: the choice just won't be remembered.
  }
}

export default function App() {
  const [mode, setMode] = useState<SiteMode>(readSavedMode);

  const switchTo = useCallback((next: SiteMode) => {
    saveMode(next);
    setMode(next);
    window.scrollTo(0, 0);
  }, []);

  if (mode === 'xp') {
    return <XpDesktop onSwitchToTerminal={() => switchTo('terminal')} />;
  }

  return (
    <Suspense fallback={<div style={{ minHeight: '100vh', background: '#111827' }} />}>
      <TerminalSite onSwitchToXp={() => switchTo('xp')} />
    </Suspense>
  );
}
