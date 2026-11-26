import { REST, type StrokeKind, type StrumStroke } from './strumPattern';

/**
 * Rhythmic grid for strumming patterns (pure): how a bar's slots map onto beats,
 * what to count out loud, and which direction the hand naturally moves.
 *
 * The metronome beat is always the time signature's lower note (quarter in 4/4,
 * eighth in 6/8), so 6/8 counts "1 2 3 4 5 6" and groups beats in threes.
 */

export interface Meter {
  beats: number;
  unit: number;
  /** 6/8, 9/8, 12/8: beats are felt in groups of three. */
  compound: boolean;
}

export interface StrumGrid {
  beatsPerBar: number;
  /** Slots per metronome beat, or null when the slot count does not fit the meter. */
  slotsPerBeat: number | null;
  /** Slots per visual group (one beat, or three beats in compound time). */
  groupSize: number;
  /** Count syllable under each slot of one bar ("1", "&", "e", "a", or ""). */
  counts: string[];
}

export const TIME_SIGNATURES = ['4/4', '3/4', '2/4', '6/8', '12/8'] as const;
export const SUBDIVISIONS = [1, 2, 3, 4] as const;
export type Subdivision = (typeof SUBDIVISIONS)[number];

export function parseTimeSignature(ts: string | undefined | null): Meter {
  const match = /^\s*(\d{1,2})\s*\/\s*(\d{1,2})\s*$/.exec(ts ?? '');
  const beats = match ? Number(match[1]) : 4;
  const unit = match ? Number(match[2]) : 4;
  if (!(beats >= 1 && beats <= 16) || ![2, 4, 8, 16].includes(unit)) return { beats: 4, unit: 4, compound: false };
  return { beats, unit, compound: unit === 8 && beats > 3 && beats % 3 === 0 };
}

const SYLLABLES: Record<number, string[]> = { 1: [''], 2: ['', '&'], 3: ['', '&', 'a'], 4: ['', 'e', '&', 'a'] };

export function subdivisionLabel(spb: Subdivision, meter: Meter): string {
  const note = meter.unit * spb;
  if (spb === 3) return 'Triplets';
  return note === 4 ? 'Quarter notes' : note === 8 ? 'Eighth notes' : note === 16 ? 'Sixteenth notes' : `1/${note} notes`;
}

/** Subdivisions that make sense for a meter (compound time skips triplets). */
export function subdivisionsFor(meter: Meter): Subdivision[] {
  return meter.compound || meter.unit === 8 ? [1, 2] : [1, 2, 3, 4];
}

export function gridForBar(slotCount: number, meter: Meter): StrumGrid {
  const spb = slotCount % meter.beats === 0 ? slotCount / meter.beats : null;
  const fits = spb !== null && (SUBDIVISIONS as readonly number[]).includes(spb);
  if (!fits || spb === null) {
    return { beatsPerBar: meter.beats, slotsPerBeat: null, groupSize: 0, counts: Array.from({ length: slotCount }, (_, i) => String(i + 1)) };
  }
  const syllables = SYLLABLES[spb] ?? [''];
  const counts: string[] = [];
  for (let beat = 0; beat < meter.beats; beat++) {
    syllables.forEach((s, i) => counts.push(i === 0 ? String(beat + 1) : s));
  }
  return { beatsPerBar: meter.beats, slotsPerBeat: spb, groupSize: meter.compound ? spb * 3 : spb, counts };
}

/** The stroke a steady down-up hand would play at a slot (used for rests and clicks). */
export function naturalDirection(slotIndex: number, slotsPerBeat: number | null): 'down' | 'up' {
  if (slotsPerBeat === 1) return 'down';
  return slotIndex % 2 === 0 ? 'down' : 'up';
}

/** Re-grids one bar to a new subdivision, keeping strokes that land on shared positions. */
export function resampleBar(bar: StrumStroke[], fromSpb: number | null, toSpb: number, beats: number): StrumStroke[] {
  const target = toSpb * beats;
  if (fromSpb === null) {
    // Free-form input: keep the strokes in order, padded or trimmed to the new grid.
    return Array.from({ length: target }, (_, i) => bar[i] ?? REST);
  }
  return Array.from({ length: target }, (_, i) => {
    const pos = (i / toSpb) * fromSpb;
    return Number.isInteger(pos) ? bar[pos] ?? REST : REST;
  });
}

export interface PlaybackLayout {
  beatsPerBar: number;
  slotsPerBeat: number;
  /** Beats that open a group (compound time), for a medium-accent click. */
  groupStarts: number[];
  strokes: StrumStroke[];
}

/** How a pattern plays against the metronome. Free-form patterns tick in eighths. */
export function playbackLayout(bars: StrumStroke[][] | null, meter: Meter): PlaybackLayout {
  const groupStarts = meter.compound ? Array.from({ length: meter.beats / 3 }, (_, i) => i * 3).slice(1) : [];
  if (!bars?.length) return { beatsPerBar: meter.beats, slotsPerBeat: 1, groupStarts, strokes: [] };
  const grid = gridForBar(bars[0]?.length ?? 0, meter);
  return { beatsPerBar: meter.beats, slotsPerBeat: grid.slotsPerBeat ?? 2, groupStarts, strokes: bars.flat() };
}

/** Next stroke when a grid slot is tapped: rest → natural → opposite → chuck → rest. */
export function cycleStroke(current: StrumStroke, slotIndex: number, slotsPerBeat: number | null): StrumStroke {
  const natural = naturalDirection(slotIndex, slotsPerBeat);
  const opposite: StrokeKind = natural === 'down' ? 'up' : 'down';
  const order: StrokeKind[] = ['rest', natural, opposite, 'mute'];
  const idx = order.indexOf(current.kind);
  const next = order[(idx + 1) % order.length] ?? 'rest';
  return { kind: next, accent: next === 'rest' ? false : current.accent };
}
