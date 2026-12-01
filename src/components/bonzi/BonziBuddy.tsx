/// <reference types="vite/client" />
import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import BonziAgent from 'clippyjs/agents/bonzi';
import speechText from './speech.txt?raw';
import { estimateTimeline, parseSpeech } from './speechSegments.mjs';
import { SpriteAnimator, type AgentData } from './SpriteAnimator';
import { BODY, BonziDirector, type BalloonState, type Bounds, type SpeechClip } from './BonziDirector';
import { EFFECTS_VOLUME, setBonziMuted, setBonziPresent, useBonziSound } from './sound';
import './bonzi.css';

const POINTER_QUERY = '(hover: hover) and (pointer: fine)';
const DISMISSED_KEY = 'bonzi-dismissed';
const ASSET_BASE = `${import.meta.env.BASE_URL}bonzi/`;
const DRAG_THRESHOLD = 5;

interface BonziBuddyProps {
  /** Size of the area he may roam (the XP desktop above the taskbar), in its own pixels. */
  width: number;
  height: number;
  /** How much the surrounding screen is zoomed, to convert mouse movement. */
  scale: number;
}

/**
 * BonziBUDDY for the XP desktop: wanders around, gives a speech on the first
 * click, then cycles through his animations on later clicks. Mouse-driven
 * desktops only. Render it inside the (scaled) XP screen.
 */
export function BonziBuddy(props: BonziBuddyProps) {
  const hasMouse = useMediaQuery(POINTER_QUERY);
  const [dismissed, setDismissed] = useState(readDismissed);

  if (!hasMouse || dismissed) return null;
  return (
    <Bonzi
      {...props}
      onDismissed={() => {
        writeDismissed();
        setDismissed(true);
      }}
    />
  );
}

function Bonzi({ width, height, scale, onDismissed }: BonziBuddyProps & { onDismissed: () => void }) {
  const layerRefs = [useRef<HTMLDivElement>(null), useRef<HTMLDivElement>(null)];
  const rootRef = useRef<HTMLDivElement>(null);
  const balloonRef = useRef<HTMLDivElement>(null);
  const tailRef = useRef<HTMLDivElement>(null);
  const directorRef = useRef<BonziDirector | null>(null);
  const dragRef = useRef<DragState | null>(null);
  const suppressClickRef = useRef(false);

  // Values the long-lived director reads through callbacks.
  const live = useRef({ bounds: { width, height } as Bounds, scale, onDismissed });
  live.current = { bounds: { width, height }, scale, onDismissed };

  const [ready, setReady] = useState(false);
  const [balloon, setBalloon] = useState<BalloonState | null>(null);
  const [menu, setMenu] = useState<{ x: number; y: number } | null>(null);
  const { muted } = useBonziSound();
  const mutedRef = useRef(muted);
  mutedRef.current = muted;

  // Tells the taskbar to show its mute button once Bonzi is on screen.
  useEffect(() => {
    if (!ready) return;
    setBonziPresent(true);
    return () => setBonziPresent(false);
  }, [ready]);

  useEffect(() => {
    directorRef.current?.setMuted(muted);
  }, [muted]);

  // Load the sprites a moment after the desktop so they don't compete with it.
  useEffect(() => {
    let cancelled = false;
    let director: BonziDirector | undefined;
    let mapUrl: string | undefined;

    const boot = async () => {
      const [{ default: data }, { default: map }, { default: sounds }] = await Promise.all([
        BonziAgent.agent(),
        BonziAgent.map(),
        BonziAgent.sound(),
      ]);
      mapUrl = URL.createObjectURL(await (await fetch(map as string)).blob());
      await preloadImage(mapUrl);
      const root = rootRef.current;
      const layers = layerRefs.map((ref) => ref.current);
      if (cancelled || !root || layers.some((layer) => !layer)) return;

      const animator = new SpriteAnimator(
        layers as HTMLDivElement[],
        mapUrl,
        data as unknown as AgentData,
        sounds as Record<string, string>,
        EFFECTS_VOLUME,
      );
      director = new BonziDirector({
        el: root,
        animator,
        loadSpeech,
        onBalloon: setBalloon,
        onHidden: () => live.current.onDismissed(),
        bounds: () => live.current.bounds,
        wander: !window.matchMedia('(prefers-reduced-motion: reduce)').matches,
        muted: mutedRef.current,
      });
      directorRef.current = director;
      setReady(true);
      director.start();
    };

    const timer = window.setTimeout(() => {
      boot().catch((err) => console.warn('[Bonzi] could not load:', err));
    }, 1200);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
      director?.dispose();
      directorRef.current = null;
      if (mapUrl) URL.revokeObjectURL(mapUrl);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /** Put the balloon above Bonzi's head (or below if there's no room), kept on the desktop. */
  const placeBalloon = useCallback(() => {
    const el = balloonRef.current;
    const tail = tailRef.current;
    const director = directorRef.current;
    if (!el || !tail || !director) return;
    const { width: areaWidth } = live.current.bounds;
    const w = el.offsetWidth;
    const h = el.offsetHeight;
    const headX = director.x + (BODY.left + BODY.right) / 2;
    const above = director.y + BODY.top - h - 14 >= 4;
    const left = clamp(headX - w / 2, 6, areaWidth - w - 6);
    el.style.left = `${left - director.x}px`;
    el.style.top = above ? `${BODY.top - h - 14}px` : `${BODY.bottom + 14}px`;
    tail.dataset.dir = above ? 'down' : 'up';
    tail.style.left = `${clamp(headX - left - 9, 10, w - 28)}px`;
  }, []);

  useLayoutEffect(placeBalloon, [placeBalloon, balloon?.key, balloon?.text]);

  // Keep him on the desktop when the window (and so the desktop) is resized.
  useEffect(() => {
    directorRef.current?.clampToBounds();
    placeBalloon();
  }, [width, height, placeBalloon]);

  // Close the right-click menu on any outside click or Escape.
  useEffect(() => {
    if (!menu) return;
    const close = () => setMenu(null);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') close();
    };
    window.addEventListener('pointerdown', close);
    window.addEventListener('keydown', onKey);
    window.addEventListener('blur', close);
    return () => {
      window.removeEventListener('pointerdown', close);
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('blur', close);
    };
  }, [menu]);

  const onPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    const director = directorRef.current;
    if (!director || e.button !== 0) return;
    e.preventDefault();
    e.stopPropagation();
    setMenu(null);
    e.currentTarget.setPointerCapture(e.pointerId);
    dragRef.current = {
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      originX: director.x,
      originY: director.y,
      moved: false,
    };
  };

  const onPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    const director = directorRef.current;
    if (!drag || !director || drag.pointerId !== e.pointerId) return;
    const dx = e.clientX - drag.startX;
    const dy = e.clientY - drag.startY;
    if (!drag.moved) {
      if (Math.hypot(dx, dy) < DRAG_THRESHOLD) return;
      drag.moved = true;
      director.beginDrag();
    }
    const { scale: s } = live.current;
    director.dragTo(drag.originX + dx / s, drag.originY + dy / s);
    placeBalloon();
  };

  const endDrag = (e: React.PointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== e.pointerId) return;
    dragRef.current = null;
    suppressClickRef.current = drag.moved;
    if (drag.moved) {
      directorRef.current?.endDrag();
      placeBalloon();
    }
  };

  // Clicks are handled in the click event itself so browsers allow the audio.
  const onClick = () => {
    if (suppressClickRef.current) {
      suppressClickRef.current = false;
      return;
    }
    directorRef.current?.handleClick();
  };

  const onKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      directorRef.current?.handleClick();
    }
  };

  const onContextMenu = (e: React.MouseEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    // The menu lives in the zoomed XP screen: convert from page pixels.
    const container = rootRef.current?.parentElement?.getBoundingClientRect();
    const { scale: s, bounds } = live.current;
    const x = (e.clientX - (container?.left ?? 0)) / s;
    const y = (e.clientY - (container?.top ?? 0)) / s;
    setMenu({ x: Math.min(x, bounds.width - 150), y: Math.min(y, bounds.height - 80) });
  };

  const words = balloon ? balloon.text.split(' ') : [];

  return (
    <>
      <div ref={rootRef} className="bonzi" aria-hidden={!ready}>
        <div ref={layerRefs[0]} className="bonzi-layer" />
        <div ref={layerRefs[1]} className="bonzi-layer" />
        {ready && (
          <div
            className="bonzi-hit"
            style={{
              left: BODY.left,
              top: BODY.top,
              width: BODY.right - BODY.left,
              height: BODY.bottom - BODY.top,
            }}
            role="button"
            tabIndex={0}
            aria-label="Bonzi. Click to hear what he has to say."
            title="Click me! (Drag to move, right-click for options)"
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={endDrag}
            onPointerCancel={endDrag}
            onClick={onClick}
            onKeyDown={onKeyDown}
            onContextMenu={onContextMenu}
          />
        )}
        {balloon && (
          <div
            ref={balloonRef}
            className="bonzi-balloon"
            title="Click to close"
            onPointerDown={(e) => e.stopPropagation()}
            onClick={() => directorRef.current?.stopSpeech()}
          >
            {words.map((word, i) => (
              <span key={`${balloon.key}-${i}`} style={{ visibility: i < balloon.revealed ? 'visible' : 'hidden' }}>
                {word}{' '}
              </span>
            ))}
            <div ref={tailRef} className="bonzi-tail" data-dir="down" />
          </div>
        )}
      </div>

      {menu && (
        <div
          className="bonzi-menu"
          role="menu"
          style={{ left: menu.x, top: menu.y }}
          onPointerDown={(e) => e.stopPropagation()}
        >
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              setMenu(null);
              directorRef.current?.requestSpeech();
            }}
          >
            Speak
          </button>
          <button
            type="button"
            role="menuitemcheckbox"
            aria-checked={muted}
            onClick={() => {
              setMenu(null);
              setBonziMuted(!muted);
            }}
          >
            {muted ? 'Unmute' : 'Mute'}
          </button>
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              setMenu(null);
              directorRef.current?.requestDismiss();
            }}
          >
            Goodbye, Bonzi
          </button>
        </div>
      )}
    </>
  );
}

interface DragState {
  pointerId: number;
  startX: number;
  startY: number;
  originX: number;
  originY: number;
  moved: boolean;
}

const normalize = (text: string) => text.replace(/\s+/g, ' ').trim();

/** Speech text plus the rendered voice, if it matches the current speech.txt. */
async function loadSpeech(): Promise<SpeechClip> {
  const text = normalize(speechText);
  const textOnly: SpeechClip = estimateTimeline(parseSpeech(text));
  try {
    const res = await fetch(`${ASSET_BASE}speech.json`, { cache: 'no-cache' });
    if (!res.ok) return textOnly;
    const manifest = await res.json();
    if (normalize(manifest.text ?? '') !== text) {
      console.info('[Bonzi] speech.txt changed since the voice was rendered. Run `npm run bonzi:voice`.');
      return textOnly;
    }
    return {
      segments: manifest.segments,
      actions: manifest.actions ?? [],
      duration: manifest.duration,
      audioUrl: `${ASSET_BASE}${manifest.audio}`,
    };
  } catch {
    return textOnly;
  }
}

function preloadImage(src: string): Promise<void> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve();
    img.onerror = () => resolve();
    img.src = src;
  });
}

function useMediaQuery(query: string): boolean {
  const [matches, setMatches] = useState(() => window.matchMedia(query).matches);
  useEffect(() => {
    const mql = window.matchMedia(query);
    const update = () => setMatches(mql.matches);
    update();
    mql.addEventListener('change', update);
    return () => mql.removeEventListener('change', update);
  }, [query]);
  return matches;
}

function readDismissed(): boolean {
  try {
    return sessionStorage.getItem(DISMISSED_KEY) === '1';
  } catch {
    return false;
  }
}

function writeDismissed(): void {
  try {
    sessionStorage.setItem(DISMISSED_KEY, '1');
  } catch {
    // storage unavailable: he'll just come back on reload
  }
}

const clamp = (value: number, min: number, max: number) => Math.min(Math.max(value, min), Math.max(min, max));
