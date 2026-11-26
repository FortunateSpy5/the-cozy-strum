import {
  doc,
  getDoc,
  getDocFromCache,
} from 'firebase/firestore';
import { getFirebaseDb } from './config';
import type { CloudTab, CatalogIndexDoc, TabSummary, SongCategory } from './types';
import rawSummary from './catalogSummaryData.json';

// v2: catalog ids lost their `seed-` prefix; older caches hold the old ids.
export const CATALOG_CACHE_KEY = 'cozy_strum_catalog_cache_v2';
const TTL_MS = 15 * 60 * 1000; // 15 minutes

interface CachedCatalog {
  timestamp: number;
  data: CatalogIndexDoc;
}

export function createFallbackCatalogIndex(): CatalogIndexDoc {
  const items: Record<string, TabSummary> = {};
  const categoryCounts: Partial<Record<SongCategory, number>> = {};

  for (const s of rawSummary as TabSummary[]) {
    items[s.id] = s;
    for (const cat of s.categories) {
      categoryCounts[cat] = (categoryCounts[cat] || 0) + 1;
    }
  }

  return {
    lastUpdated: '2026-11-10T00:00:00.000Z',
    totalCount: (rawSummary as TabSummary[]).length,
    items,
    categoryCounts,
  };
}

export function catalogToTabItems(catalog: CatalogIndexDoc): import('../types').TabItem[] {
  return Object.values(catalog.items).map((s) => ({
    id: s.id, slug: s.slug, title: s.title, artist: s.artist, album: s.album,
    releaseYear: s.releaseYear, category: s.category, categories: s.categories || [],
    instrument: s.instrument, tuning: s.tuning, capo: s.capo, bpm: s.bpm,
    difficulty: s.difficulty.toLowerCase() as import('../types').Difficulty,
    tags: [s.instrument, ...(s.categories || [])], isFingerstyle: s.isFingerstyle,
    createdAt: s.updatedAt, isCustom: false,
  }));
}

export async function getCatalogIndex(forceRefresh = false): Promise<CatalogIndexDoc> {
  if (typeof window !== 'undefined' && !forceRefresh) {
    try {
      const raw = localStorage.getItem(CATALOG_CACHE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as CachedCatalog;
        if (Date.now() - parsed.timestamp < TTL_MS) {
          return parsed.data;
        }
      }
    } catch {
      // LocalStorage access issue, proceed to fetch
    }
  }

  const db = getFirebaseDb();
  if (!db) {
    return createFallbackCatalogIndex();
  }

  try {
    const metaRef = doc(db, 'meta', 'catalog_index');
    const snap = await getDoc(metaRef);

    if (snap.exists()) {
      const data = snap.data() as CatalogIndexDoc;
      if (typeof window !== 'undefined') {
        localStorage.setItem(CATALOG_CACHE_KEY, JSON.stringify({ timestamp: Date.now(), data }));
      }
      return data;
    }
  } catch (err) {
    console.warn('[The Cozy Strum] Error fetching catalog_index, using fallback:', err);
  }

  const fallback = createFallbackCatalogIndex();
  if (typeof window !== 'undefined') {
    localStorage.setItem(CATALOG_CACHE_KEY, JSON.stringify({ timestamp: Date.now(), data: fallback }));
  }
  return fallback;
}

export async function getTabById(tabId: string, expectedUpdatedAt?: string): Promise<CloudTab | null> {
  if (!tabId || typeof tabId !== 'string' || tabId.includes('/')) {
    return null;
  }
  const db = getFirebaseDb();
  if (db) {
    const tabRef = doc(db, 'tabs', tabId);

    // 1. Cache-first (0 reads), but only when the catalog vouches for this tab.
    // Without a catalog entry the tab may have been taken down (DMCA) since it was
    // cached, so the server (and firestore.rules) must decide.
    if (expectedUpdatedAt) {
      try {
        const cachedSnap = await getDocFromCache(tabRef);
        if (cachedSnap.exists()) {
          const cachedTab = cachedSnap.data() as CloudTab;
          if (cachedTab.status !== 'removed_dmca' && cachedTab.updatedAt >= expectedUpdatedAt) {
            return cachedTab;
          }
        }
      } catch {
        // Cache miss is normal on first visit
      }
    }

    // 2. Fetch from server if not cached or cache is stale
    try {
      const serverSnap = await getDoc(tabRef);
      if (serverSnap.exists()) {
        const serverTab = serverSnap.data() as CloudTab;
        return serverTab.status === 'removed_dmca' ? null : serverTab;
      }
    } catch (err) {
      console.warn('[The Cozy Strum] Error loading tab from server:', err);
    }
  }

  // No bundled full-content fallback: song content is served only by Firestore,
  // so takedowns and visibility rules always apply.
  return null;
}
