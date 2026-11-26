import type { RecentSongItem } from '../firebase/types';
import { normalizeTabId } from '../tabIds';

const RECENT_SONGS_KEY = 'cozy_strum_recent_songs';
const MAX_RECENT_SONGS = 8;

export const STARTER_PRACTICE_SONGS: RecentSongItem[] = [
  {
    id: 'wonderwall-acoustic',
    title: 'Wonderwall',
    artist: 'Oasis',
    instrument: 'guitar',
    openedAt: 1700000000000,
  },
  {
    id: 'dust-in-the-wind',
    title: 'Dust in the Wind',
    artist: 'Kansas',
    instrument: 'guitar',
    openedAt: 1700000001000,
  },
  {
    id: 'riptide-ukulele',
    title: 'Riptide (Ukulele Edition)',
    artist: 'Vance Joy',
    instrument: 'ukulele',
    openedAt: 1700000002000,
  },
];

export function getRecentSongs(): RecentSongItem[] {
  if (typeof window === 'undefined') return STARTER_PRACTICE_SONGS;
  try {
    const raw = localStorage.getItem(RECENT_SONGS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const valid = parsed.filter((item): item is RecentSongItem => {
      return Boolean(
        item &&
        typeof item.id === 'string' &&
        typeof item.title === 'string' &&
        typeof item.artist === 'string' &&
        (item.instrument === 'guitar' || item.instrument === 'ukulele')
      );
    });
    // Upgrade legacy `seed-…` ids and drop duplicates they collapse into.
    const seen = new Set<string>();
    return valid
      .map((item) => ({ ...item, id: normalizeTabId(item.id) }))
      .filter((item) => !seen.has(item.id) && Boolean(seen.add(item.id)));
  } catch {
    return [];
  }
}

export function recordRecentSong(song: Omit<RecentSongItem, 'openedAt'>): void {
  if (typeof window === 'undefined') return;
  try {
    const current = getRecentSongs();
    const updated: RecentSongItem[] = [
      { ...song, openedAt: Date.now() },
      ...current.filter((s) => s.id !== song.id),
    ].slice(0, MAX_RECENT_SONGS);
    localStorage.setItem(RECENT_SONGS_KEY, JSON.stringify(updated));
  } catch {
    // Ignore storage quota error
  }
}

export function clearRecentSongs(): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.removeItem(RECENT_SONGS_KEY);
  } catch {
    // Ignore
  }
}
