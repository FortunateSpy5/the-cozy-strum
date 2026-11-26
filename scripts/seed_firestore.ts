import { initializeApp, cert } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
import fs from 'fs';
import path from 'path';
import type { CloudTab, SongCategory } from '../src/lib/firebase/types';
import { toTabSummary } from '../src/lib/firebase/catalogSummary';
import { toCompactEntry } from '../src/lib/firebase/directorySync';


const serviceAccountPath = path.resolve('serviceAccountKey.json');
if (!fs.existsSync(serviceAccountPath)) {
  console.error('Error: serviceAccountKey.json not found in project root.');
  process.exit(1);
}

const serviceAccount = JSON.parse(fs.readFileSync(serviceAccountPath, 'utf8'));

const app = initializeApp({
  credential: cert(serviceAccount),
});

const db = getFirestore(app);
db.settings({ ignoreUndefinedProperties: true });

async function seedFirestore() {
  const seedPath = path.resolve('src/lib/firebase/catalogSeedData.json');
  const tabs: CloudTab[] = JSON.parse(fs.readFileSync(seedPath, 'utf8'));

  console.log(`\n======================================================`);
  console.log(`THE COZY STRUM — FIRESTORE CATALOG SEEDER`);
  console.log(`Target Project: ${serviceAccount.project_id}`);
  console.log(`Total Tabs to Upload: ${tabs.length}`);
  console.log(`======================================================\n`);

  // Upload in chunks of 200 documents
  const CHUNK_SIZE = 200;
  for (let i = 0; i < tabs.length; i += CHUNK_SIZE) {
    const chunk = tabs.slice(i, i + CHUNK_SIZE);
    const batch = db.batch();

    for (const tab of chunk) {
      const docRef = db.collection('tabs').doc(tab.id);
      batch.set(docRef, tab);
    }

    console.log(`Uploading batch ${Math.floor(i / CHUNK_SIZE) + 1}: documents ${i + 1} to ${Math.min(i + CHUNK_SIZE, tabs.length)}...`);
    await batch.commit();
    console.log(`✓ Batch committed successfully.`);
  }

  // Rebuild both meta docs from EVERY approved public tab in Firestore (not just the bundled
  // seed), so a reseed never drops community-approved songs from search or the catalog.
  const liveSnap = await db.collection('tabs')
    .where('status', '==', 'approved')
    .where('visibility', '==', 'public')
    .get();
  const live = liveSnap.docs.map((d) => ({ ...(d.data() as CloudTab), id: d.id }));

  const categoryCounts: Partial<Record<SongCategory, number>> = {};
  for (const tab of live) {
    for (const cat of tab.categories || []) categoryCounts[cat] = (categoryCounts[cat] || 0) + 1;
  }
  const now = new Date();
  const catalogIndex = {
    lastUpdated: now.toISOString(),
    totalCount: live.length,
    items: Object.fromEntries(live.map((tab) => [tab.id, toTabSummary(tab)])),
    categoryCounts,
  };
  console.log(`
Uploading catalog summary (${live.length} approved public tabs) to meta/catalog_index...`);
  await db.collection('meta').doc('catalog_index').set(catalogIndex);

  const songDirDoc = {
    version: 1,
    lastUpdated: Math.floor(now.getTime() / 1000),
    totalCount: live.length,
    songs: live.map((tab) => toCompactEntry(tab, tab.updatedAt)),
  };
  console.log(`Uploading compact song directory to meta/song_directory...`);
  await db.collection('meta').doc('song_directory').set(songDirDoc);
  console.log(`Meta docs rebuilt.`);

  console.log(`\n======================================================`);
  console.log(`ALL ${tabs.length} SONGS SUCCESSFULLY SEEDED TO FIRESTORE!`);
  console.log(`======================================================\n`);
}

seedFirestore().catch((err) => {
  console.error('Fatal seeding error:', err);
  process.exit(1);
});
