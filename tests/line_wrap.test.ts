import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import { resolveChordColumns, wrapChordLyricPair } from '../src/lib/parser/lineWrap';
import { extractChordTokens } from '../src/lib/parser/chordExtractor';

const CHORDS = 'Am                    E7';
const LYRIC = 'On a dark desert highway, cool wind in my hair';

/** Re-renders rows as plain text to check alignment the way the player draws them. */
function render(rows: ReturnType<typeof wrapChordLyricPair>): string[] {
  return rows.flatMap((r) => {
    let line = '';
    for (const c of r.chords) line = line.padEnd(c.col) + c.chord;
    return [line, r.lyric];
  });
}

describe('Chord-over-lyric wrapping for narrow screens', () => {
  it('leaves lines that fit untouched', () => {
    const chords = extractChordTokens(CHORDS);
    const rows = wrapChordLyricPair(chords, LYRIC, 80);
    assert.equal(rows.length, 1);
    assert.equal(rows[0]?.lyric, LYRIC);
  });

  it('never wraps when width is unknown (Infinity)', () => {
    assert.equal(wrapChordLyricPair([], LYRIC, Number.POSITIVE_INFINITY).length, 1);
  });

  it('breaks at a lyric space and keeps every row within width', () => {
    const rows = wrapChordLyricPair(extractChordTokens(CHORDS), LYRIC, 30);
    assert.ok(rows.length >= 2);
    for (const line of render(rows)) assert.ok(line.length <= 30, `"${line}" exceeds width`);
    assert.equal(rows.map((r) => r.lyric).join(' '), LYRIC, 'no lyric text is lost');
  });

  it('keeps chords above the same syllable after wrapping', () => {
    const chords = extractChordTokens('C                       G');
    const lyric = 'Welcome to the Hotel California';
    const gCol = chords[1]?.col ?? -1;
    const rows = wrapChordLyricPair(chords, lyric, 20);
    let offset = 0;
    for (const row of rows) {
      for (const c of row.chords) {
        assert.equal(lyric[offset + c.col], lyric[c.chord === 'G' ? gCol : 0]);
      }
      offset += row.lyric.length + 1;
    }
  });

  it('never splits a chord name across rows', () => {
    const chords = resolveChordColumns([{ chord: 'Cmaj7', col: 8 }]);
    const rows = wrapChordLyricPair(chords, 'aaaaaaaaaaaaaaaaaaaa', 10);
    const names = rows.flatMap((r) => r.chords.map((c) => c.chord));
    assert.deepEqual(names, ['Cmaj7']);
  });

  it('wraps chord-only lines too', () => {
    const chords = extractChordTokens('Am  E7  G  D  F  C  Dm  E7  Am  E7');
    const rows = wrapChordLyricPair(chords, '', 12);
    assert.ok(rows.length > 1);
    assert.equal(rows.flatMap((r) => r.chords).length, chords.length);
  });

  it('pushes longer transposed chords apart instead of overlapping', () => {
    const resolved = resolveChordColumns([{ chord: 'C#m7', col: 0 }, { chord: 'G#', col: 3 }]);
    assert.deepEqual(resolved.map((c) => c.col), [0, 5]);
  });
});
