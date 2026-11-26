import {
  initializeAuth,
  getAuth,
  indexedDBLocalPersistence,
  browserLocalPersistence,
  type Auth,
} from 'firebase/auth';
import { getFirebaseApp } from './app';

let authInstance: Auth | null = null;

/**
 * Auth with only the dependencies this site uses (Firebase "custom dependencies" guidance):
 * IndexedDB persistence with a localStorage fallback, and no popup/redirect resolver at
 * startup. The resolver is passed to signInWithPopup only when the user actually signs in.
 */
export function getFirebaseAuth(): Auth | null {
  if (typeof window === 'undefined') return null;
  const app = getFirebaseApp();
  if (!app) return null;

  if (!authInstance) {
    try {
      authInstance = initializeAuth(app, {
        persistence: [indexedDBLocalPersistence, browserLocalPersistence],
      });
    } catch {
      authInstance = getAuth(app); // already initialized (e.g. HMR)
    }
  }
  return authInstance;
}
