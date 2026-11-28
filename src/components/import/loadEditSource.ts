import type { SongMetadata, UserTab } from '../../lib/types';
import type { CloudTab } from '../../lib/firebase/types';
import { getUserTabBySlug } from '../../lib/storage/tabStorage';

export interface EditSource {
  content: string;
  metadata: SongMetadata;
}

function fromUserTab(t: UserTab): EditSource {
  return {
    content: t.content,
    metadata: {
      title: t.title, artist: t.artist, instrument: t.instrument, tuning: t.tuning,
      capo: t.capo, bpm: t.bpm, difficulty: t.difficulty, strummingPattern: t.strummingPattern,
      timeSignature: t.timeSignature, tags: t.tags, isFingerstyle: t.isFingerstyle,
      key: t.key, createdAt: t.createdAt,
    },
  };
}

function fromCloudTab(t: CloudTab): EditSource {
  const difficulty = t.difficulty.toLowerCase();
  return {
    content: t.content,
    metadata: {
      title: t.title, artist: t.artist, instrument: t.instrument, tuning: t.tuning,
      capo: t.capo, bpm: t.bpm,
      difficulty: difficulty === 'intermediate' || difficulty === 'advanced' ? difficulty : 'beginner',
      strummingPattern: t.strummingPattern, timeSignature: t.timeSignature, key: t.key,
      tags: [t.instrument, difficulty], isFingerstyle: t.isFingerstyle,
      createdAt: new Date().toISOString(),
    },
  };
}

/** Loads a catalog song for copying. Firebase is imported only when a copy is asked for. */
async function loadCloud(idOrSlug: string): Promise<EditSource | null> {
  const [{ getTabById, getCatalogIndex }, { normalizeTabId }] = await Promise.all([
    import('../../lib/firebase/tabsService'),
    import('../../lib/tabIds'),
  ]);
  const wanted = normalizeTabId(idOrSlug);
  let docId = wanted;
  let expectedUpdatedAt: string | undefined;
  try {
    const catalog = await getCatalogIndex();
    const summary = catalog.items[wanted] ?? Object.values(catalog.items).find((s) => s.slug === wanted);
    if (summary) {
      docId = normalizeTabId(summary.id);
      expectedUpdatedAt = summary.updatedAt;
    }
  } catch {
    // Catalog unavailable: try the id as given.
  }
  const tab = await getTabById(docId, expectedUpdatedAt);
  return tab ? fromCloudTab(tab) : null;
}

/**
 * Resolves `/import?edit=<slug>` (a song saved in this browser) or `/import?copy=<id>`
 * (a catalog song). An `edit` value with no local match falls back to the catalog,
 * so older links keep working.
 */
export async function loadEditSource(params: URLSearchParams): Promise<EditSource | null> {
  const copyId = params.get('copy');
  if (copyId) return loadCloud(copyId);
  const editSlug = params.get('edit');
  if (!editSlug) return null;
  const local = getUserTabBySlug(editSlug);
  return local ? fromUserTab(local) : loadCloud(editSlug);
}
