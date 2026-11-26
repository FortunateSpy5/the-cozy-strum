import type { ChordToken } from '../types';

/** One visual row of a wrapped chord-over-lyric pair. Chord cols are relative to the row start. */
export interface WrappedPairRow {
  chords: ChordToken[];
  lyric: string;
}

/**
 * Pure: shifts chord columns right so (possibly transposed, longer) chord names never
 * overlap, keeping at least one space between neighbours. Mirrors reconstructChordLine.
 */
export function resolveChordColumns(tokens: ChordToken[]): ChordToken[] {
  const out: ChordToken[] = [];
  let end = 0;
  for (const t of tokens) {
    const col = out.length === 0 ? Math.max(t.col, 0) : Math.max(t.col, end + 1);
    out.push({ chord: t.chord, col });
    end = col + t.chord.length;
  }
  return out;
}

function lineLength(chords: ChordToken[], lyric: string): number {
  const last = chords[chords.length - 1];
  return Math.max(lyric.length, last ? last.col + last.chord.length : 0);
}

/** A break column is unsafe if it would split a chord name. */
function splitsChord(chords: ChordToken[], brk: number): ChordToken | undefined {
  return chords.find((c) => c.col < brk && brk < c.col + c.chord.length);
}

/**
 * Pure: wraps a chord line and its lyric line together so they stay column-aligned
 * on narrow screens. Breaks at the last lyric space that fits, never inside a chord name.
 * `chords` must already have resolved (non-overlapping) columns.
 */
export function wrapChordLyricPair(chords: ChordToken[], lyric: string, width: number): WrappedPairRow[] {
  const total = lineLength(chords, lyric);
  if (!Number.isFinite(width) || width < 8 || total <= width) {
    return [{ chords, lyric }];
  }

  const rows: WrappedPairRow[] = [];
  let start = 0;
  while (start < total) {
    let brk = start + width;
    if (brk < total) {
      const space = lyric.lastIndexOf(' ', brk);
      if (space > start + Math.floor(width / 3)) brk = space;
      const spanning = splitsChord(chords, brk);
      if (spanning && spanning.col > start) brk = spanning.col;
    } else {
      brk = total;
    }

    rows.push({
      chords: chords
        .filter((c) => c.col >= start && c.col < brk)
        .map((c) => ({ chord: c.chord, col: c.col - start })),
      lyric: lyric.slice(start, brk).trimEnd(),
    });

    // Swallow the single space we broke on, unless a chord sits on it.
    const skip = lyric[brk] === ' ' && !chords.some((c) => c.col === brk) ? 1 : 0;
    start = Math.max(brk + skip, start + 1);
  }
  return rows;
}
