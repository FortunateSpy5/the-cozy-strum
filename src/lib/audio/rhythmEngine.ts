import type { StrumStroke } from '../music/strumPattern';
import { playStroke } from './strumSynth';

declare global {
  interface Window {
    webkitAudioContext?: typeof AudioContext;
  }
}

export interface RhythmConfig {
  bpm: number;
  beatsPerBar: number;
  /** Ticks per metronome beat (the pattern's subdivision). */
  slotsPerBeat: number;
  /** Beat indexes (0-based) that get the stronger click; beat 0 is always strongest. */
  groupStarts: number[];
  /** Flattened pattern slots; empty plays clicks only. */
  strokes: StrumStroke[];
  click: boolean;
  strum: boolean;
  volume: number;
}

export interface RhythmTick {
  /** Index into `strokes` (or the tick within the bar when there is no pattern). */
  slot: number;
  beat: number;
}

const DEFAULTS: RhythmConfig = {
  bpm: 100, beatsPerBar: 4, slotsPerBeat: 1, groupStarts: [], strokes: [], click: true, strum: false, volume: 0.8,
};

/**
 * Look-ahead Web Audio scheduler: clicks on each beat and, optionally, a
 * synthesized strum on each pattern slot. Calls back on every slot, in time with the audio.
 */
export class RhythmEngine {
  private ctx: AudioContext | null = null;
  private config: RhythmConfig = { ...DEFAULTS };
  private running = false;
  private tick = 0;
  private nextTime = 0;
  private timerId: number | null = null;
  private readonly callbackIds = new Set<number>();

  constructor(private onTick?: (tick: RhythmTick) => void) {}

  configure(next: Partial<RhythmConfig>): void {
    const prevLoop = this.loopLength();
    this.config = { ...this.config, ...next, bpm: Math.max(30, Math.min(300, next.bpm ?? this.config.bpm)) };
    if (this.loopLength() !== prevLoop) this.tick = 0;
  }

  isRunning(): boolean {
    return this.running;
  }

  start(): void {
    if (this.running) return;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) throw new Error('Web Audio API not supported');
    this.ctx ??= new AudioCtx();
    if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
    this.running = true;
    this.tick = 0;
    this.nextTime = this.ctx.currentTime + 0.06;
    this.schedule();
  }

  stop(): void {
    this.running = false;
    if (this.timerId !== null) window.clearTimeout(this.timerId);
    this.timerId = null;
    this.callbackIds.forEach((id) => window.clearTimeout(id));
    this.callbackIds.clear();
  }

  toggle(): boolean {
    if (this.running) this.stop();
    else this.start();
    return this.running;
  }

  dispose(): void {
    this.stop();
    this.onTick = undefined;
    if (this.ctx && this.ctx.state !== 'closed') this.ctx.close().catch(() => {});
    this.ctx = null;
  }

  /** Ticks before the loop repeats: the whole pattern, or one bar of clicks. */
  private loopLength(): number {
    const bar = this.config.beatsPerBar * this.config.slotsPerBeat;
    return this.config.strokes.length || bar || 1;
  }

  private schedule = (): void => {
    const ctx = this.ctx;
    if (!this.running || !ctx) return;
    const { bpm, slotsPerBeat, beatsPerBar } = this.config;
    const slotSeconds = 60 / bpm / slotsPerBeat;
    while (this.nextTime < ctx.currentTime + 0.12) {
      const slot = this.tick % this.loopLength();
      const beat = Math.floor(this.tick / slotsPerBeat) % beatsPerBar;
      const onBeat = this.tick % slotsPerBeat === 0;
      if (onBeat && this.config.click) this.click(this.nextTime, beat);
      const s = this.config.strokes[slot];
      if (this.config.strum && s) playStroke(ctx, this.nextTime, s, this.config.volume, slotSeconds * 1.8);
      this.notify({ slot, beat }, this.nextTime - ctx.currentTime);
      this.nextTime += slotSeconds;
      this.tick += 1;
    }
    this.timerId = window.setTimeout(this.schedule, 40);
  };

  private notify(tick: RhythmTick, delaySeconds: number): void {
    const id = window.setTimeout(() => {
      this.callbackIds.delete(id);
      if (this.running) this.onTick?.(tick);
    }, Math.max(0, delaySeconds * 1000));
    this.callbackIds.add(id);
  }

  private click(time: number, beat: number): void {
    const ctx = this.ctx;
    if (!ctx || this.config.volume <= 0) return;
    const strong = beat === 0;
    const medium = !strong && this.config.groupStarts.includes(beat);
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(strong ? 880 : medium ? 660 : 440, time);
    const duration = strong ? 0.04 : 0.025;
    // Quieter clicks when the strum is playing, so the pattern stays in front.
    const level = this.config.volume * (this.config.strum ? 0.45 : 1);
    gain.gain.setValueAtTime(level, time);
    gain.gain.exponentialRampToValueAtTime(0.001, time + duration);
    osc.connect(gain).connect(ctx.destination);
    osc.onended = () => {
      osc.disconnect();
      gain.disconnect();
    };
    osc.start(time);
    osc.stop(time + duration);
  }
}
