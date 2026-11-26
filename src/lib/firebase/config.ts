import {
  initializeFirestore,
  persistentLocalCache,
  persistentMultipleTabManager,
  getFirestore,
  type Firestore,
} from 'firebase/firestore';
import { getFirebaseApp } from './app';

// Re-exported for existing imports; new code should import from './app' or './authClient'
// directly so it doesn't pull in Firestore.
export {
  DEFAULT_FIREBASE_CONFIG, DEFAULT_SUPERADMIN_EMAIL, getEnvVar, getFirebaseConfig,
  isFirebaseConfigured, getFirebaseApp,
} from './app';
export { getFirebaseAuth } from './authClient';

let dbInstance: Firestore | null = null;

export function getFirebaseDb(): Firestore | null {
  if (typeof window === 'undefined') return null;
  const app = getFirebaseApp();
  if (!app) return null;

  if (!dbInstance) {
    try {
      dbInstance = initializeFirestore(app, {
        localCache: persistentLocalCache({
          tabManager: persistentMultipleTabManager(),
        }),
        ignoreUndefinedProperties: true,
      });
    } catch {
      dbInstance = getFirestore(app);
    }
  }
  return dbInstance;
}
