import { useSyncExternalStore } from 'react';
import { subscribeToAuth } from '../../lib/firebase/auth';
import type { Setlist } from '../../lib/firebase/types';
import {
  getUserSetlists,
  createSetlist,
  addTabToSetlist,
  removeTabFromSetlist,
} from '../../lib/firebase/setlistService';

/**
 * One shared, lazily-loaded copy of the viewer's setlists, so every "Add to list"
 * button on a page reads the same data with a single fetch (signed-out users get
 * browser-local lists via setlistService's fallback).
 */
interface SetlistState {
  loaded: boolean;
  uid: string;
  ownerName: string;
  lists: Setlist[];
}

let state: SetlistState = { loaded: false, uid: 'local-user', ownerName: 'Musician', lists: [] };
let loading: Promise<void> | null = null;
const listeners = new Set<() => void>();

function setState(next: Partial<SetlistState>): void {
  state = { ...state, ...next };
  listeners.forEach((l) => l());
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function ensureSetlistsLoaded(): Promise<void> {
  if (loading) return loading;
  loading = new Promise((resolve) => {
    // Stays subscribed so lists follow sign-in / sign-out.
    subscribeToAuth((user, profile, authLoading) => {
      if (authLoading) return; // wait for a definite signed-in / signed-out state
      const uid = user?.uid || 'local-user';
      const ownerName = profile?.displayName || user?.displayName || 'Musician';
      if (state.loaded && uid === state.uid) return; // profile-only update: lists unchanged
      getUserSetlists(uid)
        .then((lists) => setState({ loaded: true, uid, ownerName, lists }))
        .catch(() => setState({ loaded: true, uid, ownerName, lists: [] }))
        .finally(resolve);
    });
  });
  return loading;
}

export function useSetlists(): SetlistState {
  return useSyncExternalStore(subscribe, () => state, () => state);
}

/** Adds or removes a song, updating the UI first and the backend after. */
export async function toggleSongInSetlist(setlistId: string, tabId: string): Promise<void> {
  const target = state.lists.find((s) => s.id === setlistId);
  if (!target) return;
  const isIn = target.tabIds.includes(tabId);
  const tabIds = isIn ? target.tabIds.filter((id) => id !== tabId) : [...target.tabIds, tabId];
  setState({ lists: state.lists.map((s) => (s.id === setlistId ? { ...s, tabIds } : s)) });
  try {
    await (isIn ? removeTabFromSetlist(setlistId, tabId) : addTabToSetlist(setlistId, tabId));
  } catch {
    setState({ lists: state.lists.map((s) => (s.id === setlistId ? target : s)) });
  }
}

/** Creates a new list that already contains the song. */
export async function createSetlistWithSong(title: string, tabId: string): Promise<void> {
  const created = await createSetlist(state.uid, state.ownerName, title, '', [tabId]);
  setState({ lists: [created, ...state.lists] });
}
