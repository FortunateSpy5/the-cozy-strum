import { REST, MAX_BARS, serializeStrumPatterns, type StrumPattern, type StrumStroke } from './strumPattern';
import { gridForBar, resampleBar, subdivisionsFor, type Meter, type Subdivision } from './strumGrid';

/** Pure editing operations used by the strum pattern editor. */

export function blankPattern(meter: Meter, spb: Subdivision = meter.unit === 8 ? 1 : 2): StrumPattern {
  return { bars: [Array.from({ length: meter.beats * spb }, () => REST)] };
}

/** Current subdivision of a pattern (first bar), or null if it does not fit the meter. */
export function patternSubdivision(p: StrumPattern, meter: Meter): number | null {
  return gridForBar(p.bars[0]?.length ?? 0, meter).slotsPerBeat;
}

export function withSubdivision(p: StrumPattern, meter: Meter, spb: Subdivision): StrumPattern {
  return { ...p, bars: p.bars.map((bar) => resampleBar(bar, gridForBar(bar.length, meter).slotsPerBeat, spb, meter.beats)) };
}

/** Moves a pattern onto a new time signature, keeping its feel where possible. */
export function withMeter(p: StrumPattern, from: Meter, to: Meter): StrumPattern {
  // Keep the note value: eighths in 4/4 (2 per beat) stay eighths in 6/8 (1 per beat).
  const current = patternSubdivision(p, from) ?? 2;
  const allowed = subdivisionsFor(to);
  const sameNote = (from.unit * current) / to.unit;
  const spb = allowed.find((s) => s === sameNote) ?? allowed.find((s) => s === current) ?? allowed[0] ?? 1;
  const target = spb * to.beats;
  return {
    ...p,
    bars: p.bars.map((bar) =>
      spb === sameNote
        ? Array.from({ length: target }, (_, i) => bar[i] ?? REST) // same note value: keep the strokes in order
        : resampleBar(bar, gridForBar(bar.length, from).slotsPerBeat, spb, to.beats)
    ),
  };
}

export function withBarCount(p: StrumPattern, count: number): StrumPattern {
  const n = Math.max(1, Math.min(MAX_BARS, count));
  const last = p.bars[p.bars.length - 1] ?? [];
  const bars = Array.from({ length: n }, (_, i) => p.bars[i] ?? last.map((s) => ({ ...s })));
  return { ...p, bars };
}

export function withSlot(p: StrumPattern, bar: number, slot: number, s: StrumStroke): StrumPattern {
  return { ...p, bars: p.bars.map((b, bi) => (bi === bar ? b.map((old, si) => (si === slot ? s : old)) : b)) };
}

export function hasStrokes(p: StrumPattern): boolean {
  return p.bars.some((bar) => bar.some((s) => s.kind !== 'rest'));
}

/** What the editor stores: only patterns with at least one stroke; undefined when empty. */
export function serializeForStorage(patterns: StrumPattern[]): string | undefined {
  const kept = patterns.filter(hasStrokes);
  return kept.length ? serializeStrumPatterns(kept) : undefined;
}
