import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import { normalizeTabId, normalizeTabIds, isLegacyTabId } from '../src/lib/tabIds';
import seed from '../src/lib/firebase/catalogSeedData.json';
import summary from '../src/lib/firebase/catalogSummaryData.json';
import directory from '../src/lib/firebase/songDirectoryFallback.json';

describe('Catalog ids without the legacy seed- prefix', () => {
  it('maps legacy ids to the current slug-based ids', () => {
    assert.equal(normalizeTabId('seed-hotel-california'), 'hotel-california');
    assert.equal(normalizeTabId('seed-acoustic-strumming'), 'wonderwall-acoustic');
    assert.equal(normalizeTabId('seed-fingerstyle-blues'), 'dust-in-the-wind');
    assert.equal(normalizeTabId('seed-ukulele-island'), 'riptide-ukulele');
    assert.equal(normalizeTabId('hotel-california'), 'hotel-california');
    assert.equal(isLegacyTabId('seed-x'), true);
  });

  it('de-duplicates lists that mix old and new ids', () => {
    assert.deepEqual(normalizeTabIds(['seed-husn', 'husn', 'perfect']), ['husn', 'perfect']);
  });

  it('bundled data uses clean ids that equal the slug', () => {
    for (const s of seed) {
      assert.ok(!isLegacyTabId(s.id), s.id);
      assert.equal(s.id, s.slug);
    }
    for (const s of summary) assert.ok(!isLegacyTabId(s.id), s.id);
    for (const s of directory.songs) assert.ok(!isLegacyTabId(s.i), s.i);
  });

  it('every legacy id resolves to a song that exists', () => {
    const ids = new Set(seed.map((s) => s.id));
    for (const s of seed) assert.ok(ids.has(normalizeTabId(`seed-${s.slug}`)));
  });
});
