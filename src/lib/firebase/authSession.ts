import { onAuthStateChanged, type User } from 'firebase/auth';
import { getFirebaseAuth } from './authClient';
import type { UserProfile } from './types';

/**
 * One auth listener and one cached profile per page, shared by every island.
 *
 * - The last signed-in profile is kept in localStorage, so the header can show the
 *   avatar immediately on every page instead of waiting for Firebase + a network read.
 * - `users/{uid}` is read from the server at most once per PROFILE_TTL_MS (stale-while-
 *   revalidate). The app's own profile writes update the cache via USER_PROFILE_EVENT.
 */
export const USER_PROFILE_EVENT = 'cozy:user-profile-updated';
const CACHE_KEY = 'cozy_strum_session_v1';
const PROFILE_TTL_MS = 6 * 60 * 60 * 1000; // 6 hours

export type AuthCallback = (user: User | null, profile: UserProfile | null, loading: boolean) => void;

interface CachedSession {
  uid: string;
  profile: UserProfile;
  fetchedAt: number;
}

interface SessionState {
  user: User | null;
  profile: UserProfile | null;
  loading: boolean;
}

let state: SessionState = { user: null, profile: null, loading: true };
let started = false;
const listeners = new Set<AuthCallback>();

function readCache(): CachedSession | null {
  try {
    const parsed = JSON.parse(localStorage.getItem(CACHE_KEY) ?? 'null') as CachedSession | null;
    return parsed?.uid && parsed.profile ? parsed : null;
  } catch {
    return null;
  }
}

function writeCache(uid: string, profile: UserProfile, fetchedAt = Date.now()): void {
  try {
    localStorage.setItem(CACHE_KEY, JSON.stringify({ uid, profile, fetchedAt }));
  } catch {
    // Storage full or blocked: the session still works, just without the cache.
  }
}

function clearCache(): void {
  try {
    localStorage.removeItem(CACHE_KEY);
  } catch {
    // ignore
  }
}

function setState(next: SessionState): void {
  state = next;
  listeners.forEach((cb) => cb(state.user, state.profile, state.loading));
}

function start(loadProfile: (user: User) => Promise<UserProfile>): void {
  if (started || typeof window === 'undefined') return;
  started = true;

  // Optimistic: show the last known profile while Firebase restores the session.
  const cached = readCache();
  if (cached) state = { user: null, profile: cached.profile, loading: true };

  const auth = getFirebaseAuth();
  if (!auth) {
    state = { user: null, profile: null, loading: false };
    return;
  }

  onAuthStateChanged(auth, async (user) => {
    if (!user) {
      clearCache();
      setState({ user: null, profile: null, loading: false });
      return;
    }
    const current = readCache();
    const mine = current?.uid === user.uid ? current : null;
    if (mine) {
      setState({ user, profile: mine.profile, loading: false });
      if (Date.now() - mine.fetchedAt < PROFILE_TTL_MS) return; // fresh: zero reads
    }
    try {
      const profile = await loadProfile(user);
      writeCache(user.uid, profile);
      setState({ user, profile, loading: false });
    } catch (err) {
      console.error('[The Cozy Strum] Error fetching user profile:', err);
      setState({ user, profile: mine?.profile ?? null, loading: false });
    }
  });

  window.addEventListener(USER_PROFILE_EVENT, (event) => {
    const profile = (event as CustomEvent<UserProfile>).detail;
    if (!profile || !state.user || profile.uid !== state.user.uid) return;
    writeCache(profile.uid, profile, readCache()?.fetchedAt ?? Date.now());
    setState({ ...state, profile });
  });
}

/** Subscribe to the shared session. Calls back immediately with the current state. */
export function subscribeSession(cb: AuthCallback, loadProfile: (user: User) => Promise<UserProfile>): () => void {
  if (typeof window === 'undefined') {
    cb(null, null, false);
    return () => {};
  }
  start(loadProfile);
  listeners.add(cb);
  cb(state.user, state.profile, state.loading);
  return () => {
    listeners.delete(cb);
  };
}

/** Forget the cached profile (sign-out, or to force a refetch on next load). */
export function clearSessionCache(): void {
  clearCache();
}
