import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import {
  parseStrumPattern,
  serializeStrumPatterns,
  canonicalStrumPattern,
  describeStrumPattern,
  stroke,
} from '../src/lib/music/strumPattern';
import {
  blankPattern,
  patternSubdivision,
  withSubdivision,
  withMeter,
  withBarCount,
  withSlot,
  serializeForStorage,
} from '../src/lib/music/strumEdit';
import {
  parseTimeSignature,
  gridForBar,
  naturalDirection,
  resampleBar,
  cycleStroke,
  playbackLayout,
} from '../src/lib/music/strumGrid';
import { STRUM_PRESETS, presetsFor } from '../src/lib/music/strumPresets';

function canon(raw: string): string | undefined | null {
  return canonicalStrumPattern(raw);
}

describe('strum notation parsing', () => {
  it('keeps canonical input unchanged', () => {
    assert.equal(canon('D - D U - U D U'), 'D - D U - U D U');
  });

  it('normalizes loose input: lowercase, compact, arrows, commas', () => {
    assert.equal(canon('ddudu'), 'D D U D U');
    assert.equal(canon('↓ ↓↑ ↑↓↑'), 'D D U U D U');
    assert.equal(canon('D,-,D,U'), 'D - D U');
    assert.equal(canon('  d  .  x  u '), 'D - X U');
  });

  it('handles accents before or after a stroke', () => {
    assert.equal(canon('>D - D U'), '>D - D U');
    assert.equal(canon('D! - D U'), '>D - D U');
    assert.equal(canon('D - D U>'), 'D - D >U');
  });

  it('splits bars and named sections', () => {
    const result = parseStrumPattern('Verse: D - D U | D U D U; Chorus: d d d d');
    assert.ok(result.ok);
    if (!result.ok) return;
    assert.equal(result.patterns.length, 2);
    assert.equal(result.patterns[0]?.label, 'Verse');
    assert.equal(result.patterns[0]?.bars.length, 2);
    assert.equal(serializeStrumPatterns(result.patterns), 'Verse: D - D U | D U D U; Chorus: D D D D');
  });

  it('treats empty input as no pattern, and rejects junk', () => {
    assert.equal(canon(''), undefined);
    assert.equal(canon('   '), undefined);
    assert.equal(canon('strum along'), null);
    assert.equal(canon('- - - -'), null);
    assert.equal(canon('Verse:'), null);
  });

  it('enforces size limits', () => {
    assert.equal(canon('D '.repeat(33)), null);
    assert.equal(canon('D | D | D | D | D'), null);
    assert.equal(canon('a:D; b:D; c:D; d:D; e:D'), null);
  });

  it('describes patterns for screen readers', () => {
    const result = parseStrumPattern('>D - X U');
    assert.ok(result.ok && result.patterns[0]);
    if (!result.ok || !result.patterns[0]) return;
    assert.equal(describeStrumPattern(result.patterns[0]), 'accented down, rest, chuck, up');
  });
});

describe('strum grid', () => {
  it('parses time signatures with a 4/4 fallback', () => {
    assert.deepEqual(parseTimeSignature('6/8'), { beats: 6, unit: 8, compound: true });
    assert.deepEqual(parseTimeSignature('3/4'), { beats: 3, unit: 4, compound: false });
    assert.deepEqual(parseTimeSignature('banana'), { beats: 4, unit: 4, compound: false });
    assert.deepEqual(parseTimeSignature(undefined), { beats: 4, unit: 4, compound: false });
  });

  it('counts eighths, sixteenths and triplets in 4/4', () => {
    const m = parseTimeSignature('4/4');
    assert.deepEqual(gridForBar(8, m).counts, ['1', '&', '2', '&', '3', '&', '4', '&']);
    assert.equal(gridForBar(16, m).counts.slice(0, 4).join(' '), '1 e & a');
    assert.equal(gridForBar(12, m).counts.slice(0, 3).join(' '), '1 & a');
    assert.equal(gridForBar(8, m).groupSize, 2);
  });

  it('groups compound time in threes', () => {
    const grid = gridForBar(6, parseTimeSignature('6/8'));
    assert.equal(grid.slotsPerBeat, 1);
    assert.equal(grid.groupSize, 3);
    assert.deepEqual(grid.counts, ['1', '2', '3', '4', '5', '6']);
  });

  it('falls back to free layout when the slots do not fit the meter', () => {
    const grid = gridForBar(6, parseTimeSignature('4/4'));
    assert.equal(grid.slotsPerBeat, null);
    assert.equal(grid.counts.length, 6);
  });

  it('knows the natural hand direction', () => {
    assert.equal(naturalDirection(0, 2), 'down');
    assert.equal(naturalDirection(1, 2), 'up');
    assert.equal(naturalDirection(3, 1), 'down');
  });

  it('resamples a bar between subdivisions', () => {
    const parsed = parseStrumPattern('D - D U - U D U');
    assert.ok(parsed.ok);
    if (!parsed.ok || !parsed.patterns[0]) return;
    const bar = parsed.patterns[0].bars[0] ?? [];
    const sixteenths = resampleBar(bar, 2, 4, 4);
    assert.equal(serializeStrumPatterns([{ bars: [sixteenths] }]), 'D - - - D - U - - - U - D - U -');
    const back = resampleBar(sixteenths, 4, 2, 4);
    assert.equal(serializeStrumPatterns([{ bars: [back] }]), 'D - D U - U D U');
  });

  it('cycles a slot through natural direction, opposite, chuck and rest', () => {
    let s = { kind: 'rest' as const, accent: false } as Parameters<typeof cycleStroke>[0];
    const seen: string[] = [];
    for (let i = 0; i < 4; i++) {
      s = cycleStroke(s, 1, 2);
      seen.push(s.kind);
    }
    assert.deepEqual(seen, ['up', 'down', 'mute', 'rest']);
  });
});

describe('strum playback layout', () => {
  it('ticks at the pattern subdivision and marks compound groups', () => {
    const parsed = parseStrumPattern('D - D U D U');
    assert.ok(parsed.ok && parsed.patterns[0]);
    if (!parsed.ok || !parsed.patterns[0]) return;
    const six = playbackLayout(parsed.patterns[0].bars, parseTimeSignature('6/8'));
    assert.deepEqual([six.beatsPerBar, six.slotsPerBeat, six.groupStarts, six.strokes.length], [6, 1, [3], 6]);
    const free = playbackLayout(parsed.patterns[0].bars, parseTimeSignature('4/4'));
    assert.equal(free.slotsPerBeat, 2);
    assert.equal(playbackLayout(null, parseTimeSignature('3/4')).strokes.length, 0);
  });
});

describe('strum presets', () => {
  it('are canonical and fill whole bars of their meter', () => {
    for (const preset of STRUM_PRESETS) {
      assert.equal(canon(preset.pattern), preset.pattern, preset.name);
      const parsed = parseStrumPattern(preset.pattern);
      assert.ok(parsed.ok && parsed.patterns[0], preset.name);
      if (!parsed.ok || !parsed.patterns[0]) continue;
      const bar = parsed.patterns[0].bars[0] ?? [];
      assert.notEqual(gridForBar(bar.length, parseTimeSignature(preset.timeSignature)).slotsPerBeat, null, preset.name);
    }
    assert.ok(presetsFor('6/8').length >= 2);
    assert.ok(presetsFor(undefined).every((p) => p.timeSignature === '4/4'));
  });
});

describe('strum editing helpers', () => {
  const four = parseTimeSignature('4/4');
  const six = parseTimeSignature('6/8');

  function one(raw: string) {
    const parsed = parseStrumPattern(raw);
    assert.ok(parsed.ok && parsed.patterns[0]);
    if (!parsed.ok || !parsed.patterns[0]) throw new Error('unparsed');
    return parsed.patterns[0];
  }

  it('creates a blank bar that fits the meter', () => {
    assert.equal(blankPattern(four).bars[0]?.length, 8);
    assert.equal(blankPattern(six).bars[0]?.length, 6);
    assert.equal(serializeForStorage([blankPattern(four)]), undefined);
  });

  it('changes subdivision and meter', () => {
    const p = one('D - D U - U D U');
    assert.equal(patternSubdivision(p, four), 2);
    assert.equal(withSubdivision(p, four, 1).bars[0]?.map((s) => s.kind).join(','), 'down,down,rest,down');
    const waltz = withMeter(p, four, parseTimeSignature('3/4'));
    assert.equal(serializeStrumPatterns([waltz]), 'D - D U - U');
    assert.equal(serializeStrumPatterns([withMeter(p, four, six)]), 'D - D U - U');
    assert.equal(serializeStrumPatterns([withMeter(withMeter(p, four, six), six, four)]), 'D - D U - U - -');
  });

  it('adds bars by copying the last one and edits a slot', () => {
    const p = withBarCount(one('D - D U'), 2);
    assert.equal(serializeStrumPatterns([p]), 'D - D U | D - D U');
    const edited = withSlot(p, 1, 3, stroke('mute'));
    assert.equal(serializeStrumPatterns([edited]), 'D - D U | D - D X');
    assert.equal(serializeForStorage([edited, blankPattern(four)]), 'D - D U | D - D X');
  });
});
