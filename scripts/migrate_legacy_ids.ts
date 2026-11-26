/**
 * One-off migration after catalog ids changed from `seed-<slug>` to `<slug>`.
 * Run AFTER `scripts/seed_firestore.ts` has written the new docs:
 *
 *   npx tsx scripts/migrate_legacy_ids.ts            # dry run, prints what would change
 *   npx tsx scripts/migrate_legacy_ids.ts --apply    # backs up, then deletes/rewrites
 *
 * - Deletes `tabs/seed-*` docs only when the matching new doc exists.
 * - Rewrites legacy ids in users' favoriteTabIds and in setlists' tabIds.
 * - Writes a JSON backup of every legacy tab doc to firestore-backups/ first.
 */
import { initializeApp, cert } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
import fs from 'fs';
import path from 'path';
import { isLegacyTabId, normalizeTabId, normalizeTabIds } from '../src/lib/tabIds';

const apply = process.argv.includes('--apply');
const serviceAccount = JSON.parse(fs.readFileSync('serviceAccountKey.json', 'utf8'));
const db = getFirestore(initializeApp({ credential: cert(serviceAccount) }));

async function migrate(): Promise<void> {
  console.log(`Project: ${serviceAccount.project_id}  Mode: ${apply ? 'APPLY' : 'dry run'}`);

  // 1. Legacy tab docs
  const tabs = await db.collection('tabs').get();
  const legacy = tabs.docs.filter((d) => isLegacyTabId(d.id));
  const currentIds = new Set(tabs.docs.filter((d) => !isLegacyTabId(d.id)).map((d) => d.id));
  const deletable = legacy.filter((d) => currentIds.has(normalizeTabId(d.id)));
  const orphans = legacy.filter((d) => !currentIds.has(normalizeTabId(d.id)));
  console.log(`tabs: ${legacy.length} legacy, ${deletable.length} replaced by new docs, ${orphans.length} without a replacement (kept)`);
  orphans.forEach((d) => console.log(`  kept (no new doc): ${d.id}`));

  // 2. Users' favorites
  const users = await db.collection('users').get();
  const userFixes = users.docs
    .map((d) => ({ ref: d.ref, before: (d.get('favoriteTabIds') as string[] | undefined) ?? [] }))
    .map((u) => ({ ...u, after: normalizeTabIds(u.before) }))
    .filter((u) => u.before.some(isLegacyTabId));
  console.log(`users: ${userFixes.length} with legacy favorite ids`);

  // 3. Setlists
  const setlists = await db.collection('setlists').get();
  const setlistFixes = setlists.docs
    .map((d) => ({ ref: d.ref, before: (d.get('tabIds') as string[] | undefined) ?? [] }))
    .map((s) => ({ ...s, after: normalizeTabIds(s.before) }))
    .filter((s) => s.before.some(isLegacyTabId));
  console.log(`setlists: ${setlistFixes.length} with legacy song ids`);

  if (!apply) {
    console.log('\nDry run only. Re-run with --apply to make these changes.');
    return;
  }

  const backupDir = path.resolve('firestore-backups');
  fs.mkdirSync(backupDir, { recursive: true });
  const backupFile = path.join(backupDir, `legacy-seed-tabs-${Date.now()}.json`);
  fs.writeFileSync(backupFile, JSON.stringify(legacy.map((d) => ({ id: d.id, ...d.data() })), null, 2));
  console.log(`\nBacked up ${legacy.length} legacy tab docs to ${backupFile}`);

  const writes = [
    ...deletable.map((d) => (b: FirebaseFirestore.WriteBatch) => b.delete(d.ref)),
    ...userFixes.map((u) => (b: FirebaseFirestore.WriteBatch) => b.update(u.ref, { favoriteTabIds: u.after })),
    ...setlistFixes.map((s) => (b: FirebaseFirestore.WriteBatch) => b.update(s.ref, { tabIds: s.after })),
  ];
  for (let i = 0; i < writes.length; i += 400) {
    const batch = db.batch();
    writes.slice(i, i + 400).forEach((w) => w(batch));
    await batch.commit();
  }
  console.log(`Applied ${writes.length} writes (${deletable.length} deletes).`);
}

migrate()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error('Migration failed:', err);
    process.exit(1);
  });
