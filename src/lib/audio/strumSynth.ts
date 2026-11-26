import type { StrumStroke } from '../music/strumPattern';

/**
 * Tiny synthesized guitar strum (Web Audio, no samples). A strum is six plucked
 * "strings" fired a few milliseconds apart: low → high for a down stroke,
 * high → low (top strings only) for an up stroke. A chuck is a short noise burst.
 */

// Open-position G chord, low to high (Hz). Pleasant and neutral for practice.
const STRINGS = [98.0, 123.47, 146.83, 196.0, 246.94, 392.0];
const STRING_GAP_S = 0.009;

let noiseBuffer: AudioBuffer | null = null;

function getNoise(ctx: BaseAudioContext): AudioBuffer {
  if (noiseBuffer && noiseBuffer.sampleRate === ctx.sampleRate) return noiseBuffer;
  const buffer = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 0.25), ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  noiseBuffer = buffer;
  return buffer;
}

function pluck(ctx: AudioContext, time: number, freq: number, level: number, decay: number): void {
  const osc = ctx.createOscillator();
  const filter = ctx.createBiquadFilter();
  const gain = ctx.createGain();
  osc.type = 'sawtooth';
  osc.frequency.setValueAtTime(freq, time);
  filter.type = 'lowpass';
  filter.frequency.setValueAtTime(Math.min(freq * 8, 6000), time);
  filter.frequency.exponentialRampToValueAtTime(Math.max(freq * 1.5, 200), time + decay);
  gain.gain.setValueAtTime(0.0001, time);
  gain.gain.exponentialRampToValueAtTime(level, time + 0.004);
  gain.gain.exponentialRampToValueAtTime(0.0001, time + decay);
  osc.connect(filter).connect(gain).connect(ctx.destination);
  osc.onended = () => {
    osc.disconnect();
    filter.disconnect();
    gain.disconnect();
  };
  osc.start(time);
  osc.stop(time + decay + 0.02);
}

function chuck(ctx: AudioContext, time: number, level: number): void {
  const src = ctx.createBufferSource();
  const filter = ctx.createBiquadFilter();
  const gain = ctx.createGain();
  src.buffer = getNoise(ctx);
  filter.type = 'bandpass';
  filter.frequency.setValueAtTime(1800, time);
  filter.Q.setValueAtTime(0.9, time);
  gain.gain.setValueAtTime(level, time);
  gain.gain.exponentialRampToValueAtTime(0.0001, time + 0.06);
  src.connect(filter).connect(gain).connect(ctx.destination);
  src.onended = () => {
    src.disconnect();
    filter.disconnect();
    gain.disconnect();
  };
  src.start(time);
  src.stop(time + 0.08);
}

/** Schedules one stroke at `time`. `ring` is how long strummed strings sustain (s). */
export function playStroke(ctx: AudioContext, time: number, s: StrumStroke, volume: number, ring: number): void {
  if (s.kind === 'rest' || volume <= 0) return;
  const level = volume * (s.accent ? 0.22 : 0.13);
  const decay = Math.max(0.12, Math.min(ring, 1.2));
  if (s.kind === 'mute') return chuck(ctx, time, level * 2.2);
  if (s.kind === 'bass') return pluck(ctx, time, STRINGS[0] ?? 98, level * 1.6, decay);
  const order = s.kind === 'down' ? STRINGS : STRINGS.slice(2).reverse();
  order.forEach((freq, i) => pluck(ctx, time + i * STRING_GAP_S, freq, s.kind === 'up' ? level * 0.8 : level, decay));
}
