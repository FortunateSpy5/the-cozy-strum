# The Cozy Strum — System Architecture & Data Flow

This document details the complete database-backed architecture, data structures, caching tiers, and deployment pipelines for **The Cozy Strum**.

---

## 1. High-Level System Architecture

```mermaid
flowchart TD
    subgraph CloudStorage ["Cloud Firestore (Persistent Backend)"]
        CatalogIndex["meta/catalog_index<br/>(Lightweight Catalog Index Document)"]
        TabDocs["tabs/{tabId}<br/>(Full ASCII Tab & Lyric Content)"]
        UserProfiles["users/{uid}<br/>(Favorites, Preferences, Roles)"]
        SetlistDocs["setlists/{setlistId}<br/>(Ordered Custom Setlists)"]
        DmcaDocs["dmca_requests/{requestId}<br/>(DMCA Takedown Notices)"]
    end

    subgraph ClientCache ["Near-Zero Read Multi-Layer Cache"]
        LocalTtl["localStorage Caches<br/>(catalog 15 min: cozy_strum_catalog_cache_v2<br/>directory 24 h: cozy_strum_dir_v2)"]
        IndexedDb["IndexedDB persistentLocalCache<br/>(Firestore Tab Documents)"]
    end

    subgraph ClientRuntime ["Client Runtime (Browser Islands)"]
        UserMenu["UserMenuIsland.tsx<br/>(client:idle)"]
        ExploreIsland["ExploreDirectoryIsland.tsx<br/>(client:load)"]
        PlayerIsland["TabPlayerIsland.tsx<br/>(client:load)"]
        ImporterIsland["TabImporterIsland.tsx<br/>(client:load)"]
    end

    subgraph AudioEngine ["Web Audio & Animation"]
        WebAudio["Web Audio API<br/>Synthetic Click Metronome"]
        AutoScroller["requestAnimationFrame<br/>Variable Speed Scroller"]
    end

    CatalogIndex -.->|1 read every 15 min| LocalTtl
    LocalTtl --> ExploreIsland
    TabDocs -.->|getDocFromCache First| IndexedDb
    IndexedDb --> PlayerIsland
    UserProfiles <--> UserMenu
    UserProfiles <--> PlayerIsland
    PlayerIsland --> WebAudio
    PlayerIsland --> AutoScroller
```

---

## 2. Near-Zero Read Optimization Architecture

To prevent expensive Firestore document reads on high-traffic static deployments, four caching and aggregation strategies operate in tandem:

| Layer | Implementation | Read Impact |
|---|---|---|
| **1. Catalog Index Document (`meta/catalog_index`)** | A single document stores summaries of all approved public songs (`id`, `title`, `artist`, `instrument`, `tuning`, `capo`, `difficulty`, `isFingerstyle`, `chordsUsed`, `updatedAt`). The homepage loads in **1 single read** regardless of catalog size. | Reduces homepage cost from $N$ reads to 1 read. |
| **2. `localStorage` TTL Caching** | The parsed `meta/catalog_index` is stored in browser `localStorage` (`cozy_strum_catalog_cache_v2`) with a 15-minute expiration timestamp. The compact `meta/song_directory` used by search and `/explore` is cached for 24 hours (`cozy_strum_dir_v2`). Keys are versioned so caches from older id/data formats are ignored. | **0 reads** on page refreshes and repeat homepage visits within 15 minutes. |
| **3. `getDocFromCache` First** | When navigating to `/tab?id=xyz`, the client calls `getDocFromCache(docRef)` only if the catalog index vouches for the tab. If the cached `updatedAt` is current, Firestore is never queried. There is no bundled content fallback, so DMCA takedowns always apply. | **0 reads** on repeat practice sessions for songs in local cache. |
| **4. Debounced User Preference Writes** | Real-time adjustments to Transpose or Capo in the player UI update local memory instantly and debounce updates to `users/{uid}` by 2500ms. | Prevents write spikes during rapid key transpositions. |

---

## 3. Data Model Specifications

### 3.1 `meta/catalog_index`
```typescript
import type { SongCategory } from '../src/lib/types';

export interface TabSummary {
  id: string;
  slug: string;
  title: string;
  artist: string;
  album?: string;
  releaseYear?: number;
  category?: string;
  categories: SongCategory[];
  language?: 'english' | 'hindi' | 'bengali' | 'misc'; // browse language; inferred if missing
  instrument: 'guitar' | 'ukulele';
  tuning: string;
  capo: number;
  bpm?: number;
  difficulty: 'Beginner' | 'Intermediate' | 'Advanced';
  isFingerstyle: boolean;
  chordsUsed: string[];
  updatedAt: string;
}

export interface CatalogIndexDoc {
  lastUpdated: string;
  totalCount: number;
  items: Record<string, TabSummary>;
  categoryCounts?: Partial<Record<SongCategory, number>>;
  decadeCounts?: Record<string, number>;
}
```

### 3.2 `tabs/{tabId}`

Catalog tab ids equal their slug (e.g. `hotel-california`). Ids used to be `seed-<slug>`. Legacy ids from bookmarks, setlists, and recently-played lists are mapped by `normalizeTabId` (`src/lib/tabIds.ts`).

```typescript
export interface CloudTab extends TabSummary {
  content: string; // Full raw tab and lyric text
  strummingPattern?: string; // Canonical strum notation, e.g. "Verse: >D - D U - U D U; Chorus: D D D D" (see lib/music/strumPattern.ts)
  timeSignature?: string; // e.g. "4/4", "6/8"; sets the strum grid and metronome beats
  lrclibId?: number;
  authorUid: string;
  authorName: string;
  visibility: 'private' | 'public';
  status: 'draft' | 'pending_review' | 'approved' | 'rejected' | 'removed_dmca';
  rejectionReason?: string;
  favoritesCount: number;
  viewsCount: number;
  createdAt: string;
}
```

---

### 3.3 `meta/song_directory`
```typescript
interface CompactSongEntry {
  i: string;            // tab id (slug)
  t: string;            // title
  a: string;            // artist
  ins: 'g' | 'u';       // guitar / ukulele
  d: 1 | 2 | 3;         // difficulty
  f?: 1;                // fingerstyle
  l?: 'en' | 'hi' | 'bn' | 'mx'; // language
  u: number;            // updatedAt, epoch seconds
}
```
Rebuilt by `scripts/seed_firestore.ts` from all approved public tabs. Kept in sync on approval and DMCA removal by `src/lib/firebase/directorySync.ts`.

### 3.4 `setlists/{setlistId}`
Ordered `tabIds` (catalog ids) owned by `ownerUid`. Signed-out users get the same shape in `localStorage` (`cozy_strum_local_setlists`). The "Add to list" menu (`components/setlists/AddToListButton.tsx`) loads lists only when first opened.

---

## 4. Netlify Deployment & Dynamic Tab Routing

The site builds as a 100% static shell (`output: 'static'`) on Netlify with client-side hydration:

```toml
# netlify.toml
[build]
  command = "npm run build"
  publish = "dist"

[[headers]]
  for = "/*"
  [headers.values]
    X-Frame-Options = "DENY"
    X-Content-Type-Options = "nosniff"
    Referrer-Policy = "strict-origin-when-cross-origin"
    Permissions-Policy = "microphone=(), camera=(), geolocation=(), screen-wake-lock=(self)"

[[redirects]]
  from = "/tabs/*"
  to = "/tab?id=:splat"
  status = 200
```

---

## 5. Local Offline Audio-to-Chord Pipeline (`tools/chord-sync/`)

To populate chords automatically without manual transcription or speech-to-text AI:
1. **Host Environment:** Runs 100% locally on the creator's PC as an offline Python CLI. Never loaded in browser bundles.
2. **LRCLIB Ingestion:** Fetches millisecond-synced lyrics (`.lrc`) from `https://lrclib.net/api/get` based on song title and artist.
3. **Harmony Stem Isolation & Audio Estimation:** Uses `demucs` or `librosa` to separate audio stems and extracts timestamped chord changes via `chord-extractor`.
4. **Deterministic Colocation:** `sync_generator.py` maps chords into precise monospace column positions above lyrics based on shared millisecond timestamps.
5. **Output / Firestore Ingestion:** Outputs clean ASCII tabs or directly uploads to Firestore via `firebase-admin` with `status: 'draft'` or `status: 'pending_review'`.

