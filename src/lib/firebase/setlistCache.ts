import type { Setlist } from './types';

/** Signed-in users' cloud lists, cached briefly so page-to-page navigation costs no reads. */
const CLOUD_CACHE_KEY = 'cozy_strum_setlists_cache_v1';
const CLOUD_CACHE_TTL_MS = 10 * 60 * 1000;

export function readCloudCache(uid: string): Setlist[] | null {
  if (typeof window === 'undefined') return null;
  try {
    const c = JSON.parse(sessionStorage.getItem(CLOUD_CACHE_KEY) ?? 'null') as { uid: string; at: number; lists: Setlist[] } | null;
    return c && c.uid === uid && Date.now() - c.at < CLOUD_CACHE_TTL_MS ? c.lists : null;
  } catch {
    return null;
  }
}

export function writeCloudCache(uid: string, lists: Setlist[]): void {
  try {
    sessionStorage.setItem(CLOUD_CACHE_KEY, JSON.stringify({ uid, at: Date.now(), lists }));
  } catch {
    // ignore
  }
}

/** Any write invalidates the cache; the next read refetches. */
export function invalidateCloudCache(): void {
  try {
    sessionStorage.removeItem(CLOUD_CACHE_KEY);
  } catch {
    // ignore
  }
}

/** A setlist from the cache by id (any owner), e.g. for the gig dock's prev/next links. */
export function findCachedSetlist(setlistId: string): Setlist | null {
  if (typeof window === 'undefined') return null;
  try {
    const c = JSON.parse(sessionStorage.getItem(CLOUD_CACHE_KEY) ?? 'null') as { at: number; lists: Setlist[] } | null;
    if (!c || Date.now() - c.at >= CLOUD_CACHE_TTL_MS) return null;
    return c.lists.find((s) => s.id === setlistId) ?? null;
  } catch {
    return null;
  }
}
