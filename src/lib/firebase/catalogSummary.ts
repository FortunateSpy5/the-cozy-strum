import type { CloudTab, TabSummary } from './types';
import { resolveLanguage } from '../language';

/** Pure: the `meta/catalog_index` summary for a tab (no content, no moderation fields). */
export function toTabSummary(tab: CloudTab, updatedAt: string = tab.updatedAt): TabSummary {
  return {
    id: tab.id,
    slug: tab.slug,
    title: tab.title,
    artist: tab.artist,
    categories: tab.categories || [],
    language: resolveLanguage(tab),
    instrument: tab.instrument,
    tuning: tab.tuning,
    capo: tab.capo,
    difficulty: tab.difficulty,
    isFingerstyle: tab.isFingerstyle,
    chordsUsed: tab.chordsUsed || [],
    updatedAt,
    ...(tab.album ? { album: tab.album } : {}),
    ...(tab.releaseYear ? { releaseYear: tab.releaseYear } : {}),
    ...(tab.category ? { category: tab.category } : {}),
    ...(tab.bpm ? { bpm: tab.bpm } : {}),
    ...(tab.key ? { key: tab.key } : {}),
    ...(tab.timeSignature ? { timeSignature: tab.timeSignature } : {}),
  };
}
