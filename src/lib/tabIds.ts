/**
 * Catalog songs used to have ids like `seed-hotel-california`; they are now keyed by
 * their slug (`hotel-california`). Old ids live on in bookmarks, setlists and
 * recently-played lists, so every read path maps them through `normalizeTabId`. Pure.
 */
const LEGACY_PREFIX = 'seed-';

/** The three early seed ids whose slug was not simply the id minus the prefix. */
const LEGACY_ALIASES: Readonly<Record<string, string>> = {
  'seed-acoustic-strumming': 'wonderwall-acoustic',
  'seed-fingerstyle-blues': 'dust-in-the-wind',
  'seed-ukulele-island': 'riptide-ukulele',
};

export function isLegacyTabId(id: string): boolean {
  return id.startsWith(LEGACY_PREFIX);
}

export function normalizeTabId(id: string): string {
  const alias = LEGACY_ALIASES[id];
  if (alias) return alias;
  return isLegacyTabId(id) ? id.slice(LEGACY_PREFIX.length) : id;
}

/** Normalizes and de-duplicates a list of ids, keeping first-seen order. */
export function normalizeTabIds(ids: readonly string[]): string[] {
  return Array.from(new Set(ids.map(normalizeTabId)));
}
