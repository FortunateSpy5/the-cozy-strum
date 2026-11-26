import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import { inferLanguage, resolveLanguage, toLanguageCode, fromLanguageCode } from '../src/lib/language';
import { filterSongDirectory, withLanguages, countByLanguage, getFallbackSongDirectory } from '../src/lib/firebase/songDirectoryService';
import summary from '../src/lib/firebase/catalogSummaryData.json';
import type { CompactSongEntry } from '../src/lib/firebase/types';

describe('Song languages', () => {
  it('infers language from genre categories', () => {
    assert.equal(inferLanguage(['Acoustic', 'Bengali Modern']), 'bengali');
    assert.equal(inferLanguage(['Rabindrasangeet']), 'bengali');
    assert.equal(inferLanguage(['Bollywood', 'Ballad']), 'hindi');
    assert.equal(inferLanguage(['Hindi Indie']), 'hindi');
    assert.equal(inferLanguage(['Classic Rock']), 'english');
  });

  it('falls back to the title script', () => {
    assert.equal(inferLanguage([], 'আমি'), 'bengali');
    assert.equal(inferLanguage([], 'तुम हो'), 'hindi');
    assert.equal(inferLanguage(['Pop'], 'キラメキ Kirameki'), 'misc');
  });

  it('prefers a stored language over inference', () => {
    assert.equal(resolveLanguage({ language: 'misc', categories: ['Bollywood'] }), 'misc');
    assert.equal(resolveLanguage({ language: 'klingon', categories: ['Bollywood'] }), 'hindi');
  });

  it('round-trips compact codes', () => {
    for (const lang of ['english', 'hindi', 'bengali', 'misc'] as const) {
      assert.equal(fromLanguageCode(toLanguageCode(lang)), lang);
    }
    assert.equal(fromLanguageCode('xx'), undefined);
  });

  it('every bundled song has a language, and the directory matches the catalog', () => {
    const byId = new Map(summary.map((s) => [s.id, s.language]));
    for (const s of summary) assert.ok(s.language, `${s.id} missing language`);
    for (const entry of getFallbackSongDirectory().songs) {
      const lang = byId.get(entry.i);
      if (lang) assert.equal(entry.l, toLanguageCode(lang as 'english'), entry.i);
    }
  });

  it('filters and counts the directory by language', () => {
    const songs: CompactSongEntry[] = [
      { i: 'a', t: 'A', a: 'X', ins: 'g', d: 1, l: 'hi', u: 1 },
      { i: 'b', t: 'B', a: 'X', ins: 'g', d: 1, l: 'bn', u: 1 },
      { i: 'c', t: 'C', a: 'X', ins: 'g', d: 1, u: 1 }, // legacy entry, no language
    ];
    assert.deepEqual(filterSongDirectory(songs, '', 'all', false, 'hindi').map((s) => s.i), ['a']);
    assert.deepEqual(filterSongDirectory(songs, '', 'all', false, 'english').map((s) => s.i), ['c']);
    assert.deepEqual(countByLanguage(songs), { en: 1, hi: 1, bn: 1, mx: 0 });
  });

  it('backfills missing languages on legacy directory docs from the bundled data', () => {
    const legacy = getFallbackSongDirectory().songs.map(({ l: _l, ...rest }) => rest as CompactSongEntry);
    const filled = withLanguages(legacy);
    assert.ok(filled.every((s) => s.l));
    assert.ok(filled.filter((s) => s.l === 'bn').length > 0);
  });
});
