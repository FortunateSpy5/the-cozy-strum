import type { CompactSongEntry, SongDirectoryDoc } from './types';
import { toLanguageCode, type SongLanguage, type LanguageCode } from '../language';
import { normalizeTabId } from '../tabIds';
import fallbackDirectoryData from './songDirectoryFallback.json';

// v2: catalog ids lost their `seed-` prefix; v1 caches hold the old ids.
export const DIRECTORY_CACHE_KEY = 'cozy_strum_dir_v2';
export const DIRECTORY_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours

interface CachedDirectory {
  timestamp: number;
  data: SongDirectoryDoc;
}

export function getFallbackSongDirectory(): SongDirectoryDoc {
  return fallbackDirectoryData as SongDirectoryDoc;
}

export async function getSongDirectory(forceRefresh = false): Promise<SongDirectoryDoc> {
  // 1. Check 24-hour localStorage cache first (0 DB reads!)
  if (typeof window !== 'undefined' && !forceRefresh) {
    try {
      const raw = localStorage.getItem(DIRECTORY_CACHE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as CachedDirectory;
        if (Date.now() - parsed.timestamp < DIRECTORY_TTL_MS && parsed.data?.songs?.length > 0) {
          return parsed.data;
        }
      }
    } catch {
      // Storage access error, continue to fetch
    }
  }

  // 2. Fetch single compact document from Firestore (1 DB read). Firestore is imported
  //    here, not at module load, so the home page doesn't download it until search is used.
  const [{ getFirebaseDb }, { doc, getDoc }] = await Promise.all([import('./config'), import('firebase/firestore')]);
  const db = getFirebaseDb();
  if (db) {
    try {
      const metaRef = doc(db, 'meta', 'song_directory');
      const snap = await getDoc(metaRef);
      if (snap.exists()) {
        const data = snap.data() as SongDirectoryDoc;
        if (typeof window !== 'undefined') {
          try {
            localStorage.setItem(DIRECTORY_CACHE_KEY, JSON.stringify({ timestamp: Date.now(), data }));
          } catch {
            // Quota or storage error ignored
          }
        }
        return data;
      }
    } catch (err) {
      console.warn('[The Cozy Strum] Error fetching meta/song_directory, using fallback:', err);
    }
  }

  // 3. Fallback to bundled directory
  const fallback = getFallbackSongDirectory();
  if (typeof window !== 'undefined') {
    try {
      localStorage.setItem(DIRECTORY_CACHE_KEY, JSON.stringify({ timestamp: Date.now(), data: fallback }));
    } catch {
      // Ignore
    }
  }
  return fallback;
}

export async function syncSongDirectory(): Promise<SongDirectoryDoc> {
  return getSongDirectory(true);
}

export function filterSongDirectory(
  songs: CompactSongEntry[],
  query: string,
  instrument: 'all' | 'guitar' | 'ukulele' = 'all',
  fingerstyleOnly = false,
  language: SongLanguage | 'all' = 'all'
): CompactSongEntry[] {
  const langCode = language === 'all' ? null : toLanguageCode(language);
  if (!songs || !Array.isArray(songs)) return [];
  const rawQ = query.trim().toLowerCase();
  const terms = rawQ.split(/\s+/).filter(Boolean);

  return songs.filter((s) => {
    if (instrument !== 'all') {
      const expectedIns = instrument === 'guitar' ? 'g' : 'u';
      if (s.ins !== expectedIns) return false;
    }
    if (fingerstyleOnly && !s.f) return false;
    if (langCode && (s.l ?? 'en') !== langCode) return false;
    if (terms.length === 0) return true;

    const title = typeof s?.t === 'string' ? s.t.toLowerCase() : '';
    const artist = typeof s?.a === 'string' ? s.a.toLowerCase() : '';
    const combined = `${title} ${artist}`;
    const cleanCombined = combined.replace(/[^\w\s\u00C0-\u024F\u0980-\u09FF\u3040-\u30FF\u4E00-\u9FFF]/g, ' ');

    return terms.every(
      (term) => combined.includes(term) || cleanCombined.includes(term)
    );
  });
}

/**
 * Directory docs written before languages existed have no `l`. Fill it from the bundled
 * fallback (same ids), so filtering works without re-seeding Firestore.
 */
export function withLanguages(songs: CompactSongEntry[]): CompactSongEntry[] {
  if (songs.every((s) => s.l)) return songs;
  const known = new Map(getFallbackSongDirectory().songs.map((s) => [s.i, s.l]));
  return songs.map((s) => (s.l ? s : { ...s, l: known.get(normalizeTabId(s.i)) ?? 'en' }));
}

/** Song counts per language code, for filter chips. */
export function countByLanguage(songs: CompactSongEntry[]): Record<LanguageCode, number> {
  const counts: Record<LanguageCode, number> = { en: 0, hi: 0, bn: 0, mx: 0 };
  for (const s of songs) counts[s.l ?? 'en'] += 1;
  return counts;
}

export function difficultyLabel(d: 1 | 2 | 3): 'Beginner' | 'Intermediate' | 'Advanced' {
  switch (d) {
    case 3: return 'Advanced';
    case 2: return 'Intermediate';
    default: return 'Beginner';
  }
}
