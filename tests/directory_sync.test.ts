import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'fs';
import path from 'path';

import { toCompactEntry, applyDirectoryChange } from '../src/lib/firebase/directorySync';
import type { SongDirectoryDoc } from '../src/lib/firebase/types';

const NOW = '2026-11-26T00:00:00.000Z';
const NOW_S = Math.floor(new Date(NOW).getTime() / 1000);

const baseDir: SongDirectoryDoc = {
  version: 1,
  lastUpdated: 0,
  totalCount: 2,
  songs: [
    { i: 'a', t: 'Song A', a: 'Artist', ins: 'g', d: 1, u: 1 },
    { i: 'b', t: 'Song B', a: 'Artist', ins: 'u', d: 2, u: 1 },
  ],
};

describe('Song directory sync (approve / DMCA takedown)', () => {
  it('builds compact entries with short codes', () => {
    const entry = toCompactEntry(
      { id: 'x', title: 'T', artist: 'A', instrument: 'ukulele', difficulty: 'Advanced', isFingerstyle: true },
      NOW
    );
    assert.deepEqual(entry, { i: 'x', t: 'T', a: 'A', ins: 'u', d: 3, f: 1, l: 'en', u: NOW_S });
  });

  it('omits the fingerstyle flag when false', () => {
    const entry = toCompactEntry(
      { id: 'x', title: 'T', artist: 'A', instrument: 'guitar', difficulty: 'Beginner', isFingerstyle: false },
      NOW
    );
    assert.equal('f' in entry, false);
  });

  it('removes a taken-down tab and recounts', () => {
    const next = applyDirectoryChange(baseDir, 'a', null, NOW);
    assert.deepEqual(next.songs.map((s) => s.i), ['b']);
    assert.equal(next.totalCount, 1);
    assert.equal(next.lastUpdated, NOW_S);
    assert.equal(baseDir.songs.length, 2, 'input must not be mutated');
  });

  it('upserts an approved tab without duplicating it', () => {
    const entry = { i: 'b', t: 'Song B v2', a: 'Artist', ins: 'u' as const, d: 2 as const, u: NOW_S };
    const next = applyDirectoryChange(baseDir, 'b', entry, NOW);
    assert.equal(next.songs.filter((s) => s.i === 'b').length, 1);
    assert.equal(next.songs.find((s) => s.i === 'b')?.t, 'Song B v2');
    assert.equal(next.totalCount, 2);
  });
});

describe('Bundled content safety', () => {
  it('never ships full tab content in client code', () => {
    const files = fs.readdirSync(path.resolve('src'), { recursive: true }) as string[];
    const offenders = files
      .filter((f) => /\.(ts|tsx|astro)$/.test(f))
      .filter((f) => fs.readFileSync(path.resolve('src', f), 'utf-8').includes('catalogSeedData'));
    assert.deepEqual(offenders, [], 'catalogSeedData.json is seed-script only');
  });
});
