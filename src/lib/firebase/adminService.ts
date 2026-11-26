import {
  doc,
  getDocs,
  setDoc,
  updateDoc,
  collection,
  query,
  where,
  orderBy,
  limit,
  runTransaction,
} from 'firebase/firestore';
import { getFirebaseDb } from './config';
import type { CloudTab, TabSummary, CatalogIndexDoc, SongCategory } from './types';
import { CATALOG_CACHE_KEY } from './tabsService';
import { syncDirectoryEntry, toCompactEntry } from './directorySync';
import { toTabSummary } from './catalogSummary';

export async function getPendingSubmissions(): Promise<CloudTab[]> {
  const db = getFirebaseDb();
  if (!db) return [];

  const q = query(
    collection(db, 'tabs'),
    where('status', '==', 'pending_review'),
    orderBy('createdAt', 'desc'),
    limit(50)
  );

  const snap = await getDocs(q);
  return snap.docs.map((d) => d.data() as CloudTab);
}

export async function getAllTabsForAdmin(statusFilter?: string): Promise<CloudTab[]> {
  const db = getFirebaseDb();
  if (!db) return [];

  const baseCol = collection(db, 'tabs');
  const q = statusFilter && statusFilter !== 'all'
    ? query(baseCol, where('status', '==', statusFilter), orderBy('updatedAt', 'desc'), limit(100))
    : query(baseCol, orderBy('updatedAt', 'desc'), limit(100));

  const snap = await getDocs(q);
  return snap.docs.map((d) => d.data() as CloudTab);
}

export async function approveSubmission(tab: CloudTab): Promise<void> {
  const db = getFirebaseDb();
  if (!db) return;

  const now = new Date().toISOString();
  const tabRef = doc(db, 'tabs', tab.id);
  const metaRef = doc(db, 'meta', 'catalog_index');

  const summary = toTabSummary(tab, now);

  const approved = await runTransaction(db, async (txn) => {
    const tabSnap = await txn.get(tabRef);
    if (!tabSnap.exists()) return false;
    const tabData = tabSnap.data() as CloudTab;
    if (tabData.status === 'removed_dmca') {
      throw new Error('Cannot approve a tab that has been removed for DMCA compliance.');
    }

    const metaSnap = await txn.get(metaRef);
    const current = metaSnap.exists()
      ? (metaSnap.data() as CatalogIndexDoc)
      : { lastUpdated: now, totalCount: 0, items: {}, categoryCounts: {} };

    const items = { ...current.items, [tab.id]: summary };
    const categoryCounts: Partial<Record<SongCategory, number>> = {};
    for (const item of Object.values(items)) {
      for (const cat of item.categories || []) {
        categoryCounts[cat] = (categoryCounts[cat] || 0) + 1;
      }
    }

    txn.update(tabRef, { status: 'approved', updatedAt: now });
    txn.set(metaRef, {
      lastUpdated: now,
      totalCount: Object.keys(items).length,
      items,
      categoryCounts,
    });
    return true;
  });

  if (typeof window !== 'undefined') {
    localStorage.removeItem(CATALOG_CACHE_KEY);
  }

  if (approved) await syncDirectoryEntry(db, tab.id, toCompactEntry(tab, now), now);
}

export async function rejectSubmission(tabId: string, reason?: string): Promise<void> {
  const db = getFirebaseDb();
  if (!db) return;

  const now = new Date().toISOString();
  const tabRef = doc(db, 'tabs', tabId);

  await updateDoc(tabRef, {
    status: 'rejected',
    rejectionReason: reason?.trim() || 'Did not meet formatting or quality guidelines',
    updatedAt: now,
  });
}

export async function rebuildCatalogIndex(): Promise<number> {
  const db = getFirebaseDb();
  if (!db) return 0;

  const q = query(
    collection(db, 'tabs'),
    where('status', '==', 'approved'),
    where('visibility', '==', 'public')
  );

  const snap = await getDocs(q);
  const items: Record<string, TabSummary> = {};
  const categoryCounts: Partial<Record<SongCategory, number>> = {};

  snap.docs.forEach((docSnap) => {
    const data = docSnap.data() as CloudTab;
    items[data.id] = toTabSummary(data);

    for (const cat of data.categories || []) {
      categoryCounts[cat] = (categoryCounts[cat] || 0) + 1;
    }
  });

  const now = new Date().toISOString();
  const metaRef = doc(db, 'meta', 'catalog_index');
  await setDoc(metaRef, {
    lastUpdated: now,
    totalCount: Object.keys(items).length,
    items,
    categoryCounts,
  });

  if (typeof window !== 'undefined') {
    localStorage.removeItem(CATALOG_CACHE_KEY);
  }

  return Object.keys(items).length;
}
