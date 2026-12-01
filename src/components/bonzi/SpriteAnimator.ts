// Frame player for Microsoft Agent character data (as unpacked by clippy.js).
// Ported from clippyjs's Animator (MIT, https://github.com/pi0/clippyjs) with
// fixes for re-entrant callbacks and exiting from held poses.

export interface AgentFrame {
  duration: number;
  images?: number[][];
  sound?: string;
  exitBranch?: number;
  branching?: { branches: { frameIndex: number; weight: number }[] };
}

export interface AgentAnimation {
  frames: AgentFrame[];
  useExitBranching?: boolean;
}

export interface AgentData {
  overlayCount: number;
  sounds: string[];
  framesize: number[];
  animations: Record<string, AgentAnimation>;
}

/**
 * `waiting`: an exit-branching animation reached its held pose and will stay
 * there until exit() is called. `exited`: the animation finished.
 */
export type AnimationState = 'waiting' | 'exited';

export class SpriteAnimator {
  private anim?: AgentAnimation;
  private frame?: AgentFrame;
  private index = 0;
  private exiting = false;
  private callback?: (state: AnimationState) => void;
  private timer?: number;
  private epoch = 0;
  private readonly sounds: Record<string, HTMLAudioElement> = {};
  muted = false;

  constructor(
    private readonly layers: HTMLElement[],
    mapUrl: string,
    private readonly data: AgentData,
    soundUrls: Record<string, string>,
    volume = 1,
  ) {
    const [w, h] = data.framesize;
    for (const layer of layers) {
      Object.assign(layer.style, {
        width: `${w}px`,
        height: `${h}px`,
        background: `url('${mapUrl}') no-repeat`,
        display: 'none',
      });
    }
    for (const name of data.sounds) {
      if (!soundUrls[name]) continue;
      const audio = new Audio(soundUrls[name]);
      audio.volume = volume;
      this.sounds[name] = audio;
    }
  }

  has(name: string): boolean {
    return name in this.data.animations;
  }

  names(): string[] {
    return Object.keys(this.data.animations);
  }

  /** Start an animation immediately, replacing whatever is playing. */
  play(name: string, callback?: (state: AnimationState) => void): boolean {
    const anim = this.data.animations[name];
    if (!anim) return false;
    window.clearTimeout(this.timer);
    this.epoch++;
    this.anim = anim;
    this.frame = undefined;
    this.index = 0;
    this.exiting = false;
    this.callback = callback;
    this.step();
    return true;
  }

  /** Ask the current animation to finish via its exit branches. */
  exit(): void {
    this.exiting = true;
  }

  dispose(): void {
    window.clearTimeout(this.timer);
    this.epoch++;
    this.anim = undefined;
    this.callback = undefined;
    for (const audio of Object.values(this.sounds)) {
      audio.pause();
      audio.src = '';
    }
  }

  private step = (): void => {
    const anim = this.anim;
    if (!anim) return;
    const epoch = this.epoch;
    const last = anim.frames.length - 1;
    const next = Math.min(this.nextIndex(), last);
    const changed = this.frame === undefined || next !== this.index;
    this.index = next;
    const atLast = next >= last;

    // Exit-branching animations end on an empty marker frame: keep showing the
    // previous pose while "waiting" there.
    if (!(atLast && anim.useExitBranching) || !this.frame) this.frame = anim.frames[next];
    if (changed) {
      this.draw();
      this.playSound();
    }

    if (atLast && (changed || this.exiting)) {
      if (anim.useExitBranching && !this.exiting) {
        if (changed) this.callback?.('waiting');
      } else {
        const callback = this.callback;
        this.callback = undefined;
        callback?.('exited');
        return; // park on the final frame unless the callback started something new
      }
    }
    if (epoch !== this.epoch) return; // a callback started another animation
    this.timer = window.setTimeout(this.step, Math.max(this.frame?.duration ?? 100, 10));
  };

  private nextIndex(): number {
    const frame = this.frame;
    if (!frame) return 0;
    if (this.exiting && frame.exitBranch !== undefined) return frame.exitBranch;
    if (frame.branching) {
      let roll = Math.random() * 100;
      for (const branch of frame.branching.branches) {
        if (roll <= branch.weight) return branch.frameIndex;
        roll -= branch.weight;
      }
    }
    return this.index + 1;
  }

  private draw(): void {
    const images = this.frame?.images ?? [];
    this.layers.forEach((layer, i) => {
      const image = images[i];
      if (image) {
        layer.style.backgroundPosition = `${-image[0]}px ${-image[1]}px`;
        layer.style.display = 'block';
      } else {
        layer.style.display = 'none';
      }
    });
  }

  private playSound(): void {
    const name = this.frame?.sound;
    const audio = name ? this.sounds[name] : undefined;
    if (!audio || this.muted) return;
    audio.currentTime = 0;
    // Browsers block audio until the visitor has interacted with the page.
    audio.play().catch(() => {});
  }
}
