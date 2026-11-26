import { doc, getDoc, setDoc } from 'firebase/firestore';
import type { Firestore } from 'firebase/firestore';
import type { CloudTab, CompactSongEntry, SongDirectoryDoc } from './types';
import { DIRECTORY_CACHE_KEY } from './songDirectoryService';
import { resolveLanguage, toLanguageCode } from '../language';

type DirectorySource = Pick<CloudTab, 'id' | 'title' | 'artist' | 'instrument' | 'difficulty' | 'isFingerstyle'> &
  Partial<Pick<CloudTab, 'language' | 'categories'>>;

const DIFFICULTY_CODE: Record<CloudTab['difficulty'], CompactSongEntry['d']> = {
  Beginner: 1,
  Intermediate: 2,
  Advanced: 3,
};

function toEpochSeconds(iso: string): number {
  return Math.floor(new Date(iso).getTime() / 1000);
}

/** Pure: builds the compact `meta/song_directory` entry for a tab. */
export function toCompactEntry(tab: DirectorySource, updatedAtIso: string): CompactSongEntry {
  return {
    i: tab.id,
    t: tab.title,
    a: tab.artist,
    ins: tab.instrument === 'ukulele' ? 'u' : 'g',
    d: DIFFICULTY_CODE[tab.difficulty] ?? 1,
    ...(tab.isFingerstyle ? { f: 1 as const } : {}),
    l: toLanguageCode(resolveLanguage(tab)),
    u: toEpochSeconds(updatedAtIso),
  };
}

/** Pure: returns a new directory with `tabId` removed and, if given, `entry` inserted. */
export function applyDirectoryChange(
  current: SongDirectoryDoc,
  tabId: string,
  entry: CompactSongEntry | null,
  nowIso: string
): SongDirectoryDoc {
  const songs = current.songs.filter((s) => s.i !== tabId);
  if (entry) songs.push(entry);
  return {
    version: current.version,
    lastUpdated: toEpochSeconds(nowIso),
    totalCount: songs.length,
    songs,
  };
}

/** Adds/updates (entry) or removes (null) a tab in `meta/song_directory`. Admin-only per firestore.rules. */
export async function syncDirectoryEntry(
  db: Firestore,
  tabId: string,
  entry: CompactSongEntry | null,
  nowIso: string
): Promise<void> {
  const ref = doc(db, 'meta', 'song_directory');
  const snap = await getDoc(ref);
  const current: SongDirectoryDoc = snap.exists()
    ? (snap.data() as SongDirectoryDoc)
    : { version: 1, lastUpdated: 0, totalCount: 0, songs: [] };

  await setDoc(ref, applyDirectoryChange(current, tabId, entry, nowIso));

  if (typeof window !== 'undefined') {
    localStorage.removeItem(DIRECTORY_CACHE_KEY);
  }
}
