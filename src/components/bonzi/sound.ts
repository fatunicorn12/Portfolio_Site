import { useSyncExternalStore } from 'react';

/** Bonzi's voice and sound effects play well below full volume. */
export const SPEECH_VOLUME = 0.25;
export const EFFECTS_VOLUME = 0.12;

const MUTED_KEY = 'bonzi-muted';

interface SoundState {
  muted: boolean;
  /** Whether Bonzi is on screen (the taskbar only shows his mute button then). */
  present: boolean;
}

let state: SoundState = { muted: readMuted(), present: false };
const listeners = new Set<() => void>();

function update(next: Partial<SoundState>) {
  state = { ...state, ...next };
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** Shared between Bonzi and the taskbar's mute button. */
export function useBonziSound(): SoundState {
  return useSyncExternalStore(subscribe, () => state);
}

export function setBonziMuted(muted: boolean) {
  try {
    localStorage.setItem(MUTED_KEY, muted ? '1' : '0');
  } catch {
    // Not fatal: the choice just won't be remembered.
  }
  update({ muted });
}

export function setBonziPresent(present: boolean) {
  if (state.present !== present) update({ present });
}

function readMuted(): boolean {
  try {
    return localStorage.getItem(MUTED_KEY) === '1';
  } catch {
    return false;
  }
}
