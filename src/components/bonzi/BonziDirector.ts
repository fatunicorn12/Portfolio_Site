import type { SpriteAnimator } from './SpriteAnimator';
import { SPEECH_VOLUME } from './sound';

export interface SpeechSegment {
  text: string;
  start: number;
  end: number;
}

export interface SpeechAction {
  name: string;
  start: number;
  end: number;
}

export interface SpeechClip {
  segments: SpeechSegment[];
  actions: SpeechAction[];
  duration: number;
  /** Absent when the voice hasn't been rendered for the current text. */
  audioUrl?: string;
}

export interface BalloonState {
  /** Changes whenever the balloon shows a different line. */
  key: string;
  text: string;
  /** How many words of `text` are visible so far. */
  revealed: number;
}

/** The area Bonzi may roam, in the same pixels as his position. */
export interface Bounds {
  width: number;
  height: number;
}

/** Where Bonzi's body sits inside his 200x160 sprite frame. */
export const BODY = { left: 55, top: 36, right: 145, bottom: 155 };

interface DirectorOptions {
  el: HTMLElement;
  animator: SpriteAnimator;
  loadSpeech: () => Promise<SpeechClip>;
  onBalloon: (balloon: BalloonState | null) => void;
  onHidden: () => void;
  bounds: () => Bounds;
  /** False when the visitor prefers reduced motion: idle in place instead. */
  wander: boolean;
  muted: boolean;
  /** Give the speech as soon as he has arrived. */
  autoSpeak?: boolean;
}

interface PlayOptions {
  /** How long to hold an exit-branching pose before unwinding it. */
  hold?: number;
  /** Whether a click/drag may cut this animation short. */
  cuttable?: boolean;
  shouldStop?: () => boolean;
}

type Direction = 'Left' | 'Right' | 'Up' | 'Down';

// Microsoft Agent names directions from the character's point of view, so
// "MoveLeft" travels toward the right of the screen.
const SCREEN_DELTA: Record<Direction, [number, number]> = {
  Left: [1, 0],
  Right: [-1, 0],
  Up: [0, -1],
  Down: [0, 1],
};

const IDLES = ['Idle1_1', 'Idle1_2', 'Idle1_3', 'Idle1_4', 'Idle1_5', 'Idle1_6', 'Blink', 'Blink'];
const GESTURES = [
  'Wave',
  'GetAttention',
  'GetAttention2',
  'Congratulate',
  'Pleased',
  'Search',
  'Searching',
  'Think',
  'Confused',
  'Uncertain',
  'LookLeft',
  'LookRight',
  'LookUp',
  'LookDown',
  'Greet',
  'Idle2_1',
];
const TALKING = ['Explain', 'Explain', 'GestureLeft', 'GestureRight', 'GestureUp', 'Pleased'];

/** Everything a click cycles through once the speech has been given. */
const SHOWCASE = [
  'Wave',
  'Search',
  'Congratulate',
  'GetAttention',
  'Greet',
  'Pleased',
  'Explain',
  'Think',
  'Confused',
  'Uncertain',
  'Searching',
  'GetAttention2',
  'Sad',
  'Idle2_1',
  'Acknowledge',
  'LookLeft',
  'LookRight',
  'LookUp',
  'LookDown',
  'GestureLeft',
  'GestureRight',
  'GestureUp',
  'GestureDown',
  'MoveLeft',
  'MoveRight',
  'MoveUp',
  'MoveDown',
  'Hide',
  'Idle1_1',
  'Idle1_2',
  'Idle1_3',
  'Idle1_4',
  'Idle1_5',
  'Idle1_6',
  'Blink',
];
const rand = (min: number, max: number) => min + Math.random() * (max - min);
const clamp = (value: number, min: number, max: number) => Math.min(Math.max(value, min), Math.max(min, max));

function pick<T>(items: T[], avoid?: T): T {
  const pool = items.length > 1 && avoid !== undefined ? items.filter((item) => item !== avoid) : items;
  return pool[Math.floor(Math.random() * pool.length)];
}

/** Drives Bonzi: entrance, idling, wandering, dragging, the speech and the showcase. */
export class BonziDirector {
  x = 0;
  y = 0;
  private alive = true;
  private dragging = false;
  private speaking = false;
  private spoke = false;
  private speakRequested = false;
  private showcaseRequested = false;
  private dismissRequested = false;
  private speechOver = true;
  private pendingCue?: string;
  private showcaseIndex = 0;
  private readonly interrupters = new Set<() => void>();
  private audio?: HTMLAudioElement;
  private clip?: SpeechClip;
  private clipPromise?: Promise<SpeechClip>;
  private syncTimer?: number;
  private balloonTimer?: number;
  private lastAnimation?: string;
  private muted: boolean;

  constructor(private readonly opts: DirectorOptions) {
    this.muted = opts.muted;
    opts.animator.muted = opts.muted;
  }

  start(): void {
    const { width, height } = this.opts.bounds();
    // Bottom-right, just left of the Recycle Bin so he doesn't cover it.
    this.setPosition(width - BODY.right - 90, height);
    this.clipPromise = this.opts
      .loadSpeech()
      .catch((): SpeechClip => ({ segments: [], actions: [], duration: 0 }))
      .then((clip) => {
        this.clip = clip;
        if (clip.audioUrl) {
          this.audio = new Audio(clip.audioUrl);
          this.audio.preload = 'auto';
          this.audio.volume = SPEECH_VOLUME;
          this.audio.muted = this.muted;
        }
        return clip;
      });
    void this.run();
  }

  dispose(): void {
    this.alive = false;
    this.stopSpeech();
    this.interrupt();
    window.clearTimeout(this.balloonTimer);
    this.opts.animator.dispose();
  }

  // ---- input -------------------------------------------------------------

  /**
   * A click on Bonzi: the first one gives the speech, later ones cycle through
   * his animations. Called from the click handler itself, because some
   * browsers (Safari) only allow audio that starts inside a user gesture.
   */
  handleClick(): void {
    if (!this.alive || this.dismissRequested || this.speaking) return;
    if (!this.spoke) {
      this.requestSpeech();
      return;
    }
    this.showcaseRequested = true;
    this.interrupt();
  }

  /** Give the speech (again). */
  requestSpeech(): void {
    if (!this.alive || this.speaking || this.dismissRequested) return;
    this.speaking = true;
    this.spoke = true;
    this.speechOver = false;
    this.showcaseRequested = false;
    window.clearTimeout(this.balloonTimer);
    if (this.clip) {
      this.startSpeech(this.clip);
    } else {
      void this.clipPromise?.then((clip) => {
        if (this.alive && this.speaking && !this.speechOver) this.startSpeech(clip);
      });
    }
    this.speakRequested = true;
    this.interrupt();
  }

  requestDismiss(): void {
    if (!this.alive || this.dismissRequested) return;
    this.dismissRequested = true;
    this.stopSpeech();
    this.interrupt();
  }

  /** Clicking the balloon closes it, like the original. */
  stopSpeech(): void {
    this.audio?.pause();
    this.endSpeech();
    window.clearTimeout(this.balloonTimer);
    this.opts.onBalloon(null);
  }

  /** Mutes the voice and sound effects; a muted speech still plays its balloon. */
  setMuted(muted: boolean): void {
    this.muted = muted;
    this.opts.animator.muted = muted;
    if (this.audio) this.audio.muted = muted;
  }

  beginDrag(): void {
    this.dragging = true;
    this.interrupt();
  }

  dragTo(x: number, y: number): void {
    this.setPosition(x, y);
  }

  endDrag(): void {
    this.dragging = false;
  }

  /** Keep Bonzi inside the desktop after it is resized. */
  clampToBounds(): void {
    this.setPosition(this.x, this.y);
  }

  // ---- behaviour loop ----------------------------------------------------

  private async run(): Promise<void> {
    await this.play('Show', { cuttable: false });
    if (this.opts.autoSpeak) this.requestSpeech();
    else await this.play('Wave');
    let nextWander = performance.now() + rand(5000, 9000);

    while (this.alive) {
      if (this.dismissRequested) {
        await this.play('Hide', { cuttable: false });
        if (this.alive) this.opts.onHidden();
        return;
      }
      if (this.dragging) {
        await this.waitWhile(() => this.dragging);
        continue;
      }
      if (this.speakRequested) {
        this.speakRequested = false;
        await this.talk();
        nextWander = performance.now() + rand(4000, 8000);
        continue;
      }
      if (this.showcaseRequested) {
        this.showcaseRequested = false;
        await this.showcaseNext();
        nextWander = performance.now() + rand(6000, 10000);
        continue;
      }
      if (this.opts.wander && performance.now() >= nextWander) {
        await this.wander();
        nextWander = performance.now() + rand(8000, 16000);
        continue;
      }
      if (Math.random() < 0.25) await this.play(pick(GESTURES, this.lastAnimation), { hold: rand(900, 1800) });
      else await this.play(pick(IDLES, this.lastAnimation));
      await this.sleep(rand(1200, 3500));
    }
  }

  private async wander(): Promise<void> {
    const target = this.randomTarget();
    const dx = target.x - this.x;
    const dy = target.y - this.y;
    if (Math.hypot(dx, dy) < 120) return;
    const direction: Direction =
      Math.abs(dy) > Math.abs(dx) * 1.5 ? (dy < 0 ? 'Up' : 'Down') : dx > 0 ? 'Left' : 'Right';
    await this.travel(direction, target);
  }

  /** Hop on the surfboard (or take off), glide to the target, and land. */
  private async travel(direction: Direction, target: { x: number; y: number }): Promise<void> {
    // Only "Goodbye" cuts the take-off and landing short; clicks wait for them.
    const onlyForGoodbye = { shouldStop: () => this.dismissRequested || !this.alive };
    await this.play(`Move${direction}`, onlyForGoodbye);
    await this.glideTo(target.x, target.y);
    if (!this.dismissRequested) await this.play(`Move${direction}Return`, onlyForGoodbye);
  }

  private randomTarget(): { x: number; y: number } {
    const { width, height } = this.opts.bounds();
    let best = { x: this.x, y: this.y };
    for (let i = 0; i < 6; i++) {
      const candidate = this.clamp(this.x + rand(-0.45, 0.45) * width, this.y + rand(-0.4, 0.4) * height);
      best = candidate;
      if (Math.hypot(candidate.x - this.x, candidate.y - this.y) > 180) break;
    }
    return best;
  }

  // ---- speech ------------------------------------------------------------

  private startSpeech(clip: SpeechClip): void {
    if (clip.segments.length === 0) {
      this.endSpeech();
      return;
    }
    const audio = clip.audioUrl ? this.audio : undefined;
    const begin = (audioPlaying: boolean) => {
      if (!this.alive || this.speechOver) {
        audio?.pause();
        return;
      }
      const startedAt = performance.now();
      const elapsed = () => (audioPlaying && audio ? audio.currentTime : (performance.now() - startedAt) / 1000);
      const cued = new Set<number>();
      let lastKey = '';

      const sync = () => {
        const t = elapsed();
        if (t >= clip.duration || (audioPlaying && audio?.ended)) {
          this.endSpeech();
          this.balloonTimer = window.setTimeout(() => this.opts.onBalloon(null), 2000);
          return;
        }
        clip.actions.forEach((action, i) => {
          if (cued.has(i) || t < action.start) return;
          cued.add(i);
          this.pendingCue = action.name;
          this.interrupt();
        });

        // The line being spoken, or the last one while Bonzi performs a cue.
        let index = -1;
        clip.segments.forEach((segment, i) => {
          if (segment.start <= t) index = i;
        });
        if (index < 0) return;
        const segment = clip.segments[index];
        const words = segment.text.split(' ');
        // Finish writing each line slightly before its audio ends.
        const span = Math.max(segment.end - segment.start - 0.25, 0.1);
        const progress = clamp((t - segment.start) / span, 0, 1);
        const revealed = Math.max(1, Math.ceil(progress * words.length));
        const key = `speech-${index}`;
        if (`${key}:${revealed}` !== lastKey) {
          lastKey = `${key}:${revealed}`;
          this.opts.onBalloon({ key, text: segment.text, revealed });
        }
      };
      window.clearInterval(this.syncTimer);
      this.syncTimer = window.setInterval(sync, 50);
      sync();
    };

    if (audio) {
      audio.currentTime = 0;
      audio.play().then(
        () => begin(true),
        (err: unknown) => {
          // Blocked by the browser's autoplay rules: still show the balloon, and
          // let the next click on Bonzi give the speech again with sound.
          if (err instanceof DOMException && err.name === 'NotAllowedError') this.spoke = false;
          begin(false);
        },
      );
    } else {
      begin(false);
    }
  }

  /** Gesture along while the speech plays, and perform its cues. */
  private async talk(): Promise<void> {
    while (this.alive && !this.speechOver) {
      if (this.dragging) {
        await this.waitWhile(() => this.dragging && !this.speechOver);
        continue;
      }
      if (this.pendingCue) {
        const cue = this.pendingCue;
        this.pendingCue = undefined;
        await this.play(cue, {
          hold: 600,
          shouldStop: () => this.speechOver || this.dragging || this.dismissRequested,
        });
        continue;
      }
      await this.play(pick(TALKING, this.lastAnimation), {
        hold: rand(1200, 2400),
        shouldStop: () => this.speechOver || this.dragging || this.dismissRequested || !!this.pendingCue,
      });
    }
    this.pendingCue = undefined;
  }

  private endSpeech(): void {
    window.clearInterval(this.syncTimer);
    this.syncTimer = undefined;
    this.speaking = false;
    if (this.speechOver) return;
    this.speechOver = true;
    this.interrupt();
  }

  // ---- showcase ----------------------------------------------------------

  private async showcaseNext(): Promise<void> {
    const { animator } = this.opts;
    const list = SHOWCASE.filter((name) => animator.has(name));
    if (list.length === 0) return;
    const name = list[this.showcaseIndex % list.length];
    this.showcaseIndex++;

    const stop = () => this.showcaseRequested || this.speakRequested || this.dragging || this.dismissRequested;
    if (name.startsWith('Move')) {
      const direction = name.slice(4) as Direction;
      const [ux, uy] = SCREEN_DELTA[direction];
      await this.travel(direction, this.clamp(this.x + ux * 220, this.y + uy * 160));
    } else if (name === 'Hide') {
      await this.play('Hide', { cuttable: false });
      await this.play('Show', { cuttable: false });
    } else {
      await this.play(name, { hold: 1500, shouldStop: stop });
    }
  }

  // ---- primitives --------------------------------------------------------

  private pendingInterrupt(): boolean {
    return (
      this.speakRequested || this.showcaseRequested || this.dragging || this.dismissRequested || !this.alive
    );
  }

  private interrupt(): void {
    for (const callback of [...this.interrupters]) callback();
  }

  /** Play an animation; resolves when it has finished (or been cut short). */
  private play(name: string, options: PlayOptions = {}): Promise<void> {
    const { hold = 1200, cuttable = true, shouldStop = () => this.pendingInterrupt() } = options;
    const { animator } = this.opts;
    return new Promise<void>((resolve) => {
      if (!this.alive || !animator.has(name)) {
        resolve();
        return;
      }
      this.lastAnimation = name;
      let done = false;
      let holdTimer: number | undefined;
      let cutTimer: number | undefined;
      let safetyTimer: number | undefined;
      const finish = () => {
        if (done) return;
        done = true;
        window.clearTimeout(holdTimer);
        window.clearTimeout(cutTimer);
        window.clearTimeout(safetyTimer);
        this.interrupters.delete(onInterrupt);
        resolve();
      };
      const onInterrupt = () => {
        if (!this.alive) return finish();
        if (!cuttable || !shouldStop()) return;
        // Held poses unwind through their exit frames; anything else is cut so
        // Bonzi reacts right away.
        animator.exit();
        window.clearTimeout(cutTimer);
        cutTimer = window.setTimeout(finish, 350);
      };
      this.interrupters.add(onInterrupt);
      safetyTimer = window.setTimeout(() => {
        animator.exit();
        window.setTimeout(finish, 1500);
      }, 20000);

      const started = animator.play(name, (state) => {
        if (state === 'exited') finish();
        else if (cuttable && shouldStop()) animator.exit();
        else holdTimer = window.setTimeout(() => animator.exit(), hold);
      });
      if (!started) finish();
      else if (cuttable && shouldStop()) onInterrupt();
    });
  }

  private sleep(ms: number): Promise<void> {
    return new Promise<void>((resolve) => {
      if (!this.alive) {
        resolve();
        return;
      }
      const done = () => {
        window.clearTimeout(timer);
        this.interrupters.delete(done);
        resolve();
      };
      const timer = window.setTimeout(done, ms);
      this.interrupters.add(done);
    });
  }

  private async waitWhile(condition: () => boolean): Promise<void> {
    while (this.alive && condition()) await this.sleep(150);
  }

  private glideTo(targetX: number, targetY: number): Promise<void> {
    return new Promise<void>((resolve) => {
      const startX = this.x;
      const startY = this.y;
      const distance = Math.hypot(targetX - startX, targetY - startY);
      const duration = clamp(distance / 0.3, 700, 3500);
      const startedAt = performance.now();
      let frame = 0;
      const done = () => {
        cancelAnimationFrame(frame);
        this.interrupters.delete(done);
        resolve();
      };
      const tick = (now: number) => {
        const p = Math.min((now - startedAt) / duration, 1);
        const eased = 0.5 - Math.cos(p * Math.PI) / 2;
        this.setPosition(startX + (targetX - startX) * eased, startY + (targetY - startY) * eased);
        if (p < 1) frame = requestAnimationFrame(tick);
        else done();
      };
      this.interrupters.add(done);
      if (this.pendingInterrupt()) done();
      else frame = requestAnimationFrame(tick);
    });
  }

  private clamp(x: number, y: number): { x: number; y: number } {
    const { width, height } = this.opts.bounds();
    const margin = 4;
    return {
      x: clamp(x, margin - BODY.left, width - BODY.right - margin),
      y: clamp(y, margin - BODY.top, height - BODY.bottom - margin),
    };
  }

  private setPosition(x: number, y: number): void {
    const next = this.clamp(x, y);
    this.x = next.x;
    this.y = next.y;
    this.opts.el.style.transform = `translate(${Math.round(next.x)}px, ${Math.round(next.y)}px)`;
  }
}
