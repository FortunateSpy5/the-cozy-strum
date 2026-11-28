# AGENTS.md: The Cozy Strum Agent Constitution

The single source of instructions for AI coding agents (Claude Code, Gemini, Codex, Cursor, …) working in this repository. `CLAUDE.md` imports this file. Edit here, not there.

## 1. Mission & Cozy Ecosystem

**The Cozy Strum** is a personal, ad-free guitar and ukulele chord & ASCII tablature sanctuary. It is part of the "Cozy" web suite:
- **The Cozy Skillet**: [FortunateSpy5/the-cozy-skillet](https://github.com/FortunateSpy5/the-cozy-skillet), a distraction-free recipe collection.
- **The Cozy Cart**: [FortunateSpy5/the-cozy-cart](https://github.com/FortunateSpy5/the-cozy-cart), mindful grocery planning.
- **The Cozy Strum**: [FortunateSpy5/the-cozy-strum](https://github.com/FortunateSpy5/the-cozy-strum), a practice environment for string players.

### Core Philosophy
1. **Zero distraction practice**: no paywalls, popups, auto-playing ads, subscription banners, or telemetry.
2. **Static shell, near-zero reads**: Astro pre-renders a static shell. Song data comes from Cloud Firestore, and Firestore reads are treated as a scarce budget (Spark free tier).
3. **Parchment & campfire aesthetic**: warm tones, serif headings, sans-serif UI, rock-solid monospace tab alignment.
4. **Cloud catalog + local agility**: the approved catalog lives in Firestore. Only song *lists* (titles and summaries) ship in the bundle as offline fallbacks, never song content. Quick pastes live in `localStorage` with JSON/ZIP/Markdown export.

---

## 2. Commands

```bash
npm run dev        # Astro dev server at http://localhost:4321
npm run build      # astro check (must be 0 errors) && astro build -> dist/
npm run preview    # serve the static build
npm test           # tsx --test tests/**/*.test.ts (Node built-in runner)
npx tsx --test tests/music_tab_audit.test.ts                                   # one file
npx tsx --test --test-name-pattern="transposes C" tests/music_tab_audit.test.ts # one test
```

There is no separate lint step. `astro check` inside `npm run build` is the type gate. Run `npm test` and `npm run build` before you call work done.

Firestore admin scripts need `serviceAccountKey.json` in the repo root. It is gitignored, so never commit it.
- `npx tsx scripts/seed_firestore.ts` writes `src/lib/firebase/catalogSeedData.json` to `tabs/*`. It then rebuilds `meta/catalog_index` and `meta/song_directory` from **every approved public tab in Firestore**, so community-approved songs survive a reseed.
- `npx tsx scripts/verify_firestore.ts` checks what is live.
- `npx tsx scripts/migrate_legacy_ids.ts [--apply]` was a one-off cleanup of the old `seed-<slug>` tab ids (catalog ids are now the slug). Without `--apply` it only prints what it would change. With `--apply` it backs up to `firestore-backups/` (gitignored), then deletes the replaced docs and rewrites ids in favorites and setlists. Old ids still arrive from bookmarks and browser storage, so read paths map them through `normalizeTabId` (`src/lib/tabIds.ts`).

`tools/chord-sync/` is a standalone offline Python CLI (LRCLIB synced lyrics + local audio chord detection → ASCII tabs, with an optional Firestore upload). It is not part of the web build. See its README.

---

## 3. Tech Stack

| Layer | Technology |
|---|---|
| Framework | Astro 5 (`output: 'static'`, strict TS) |
| Islands | React 19 (`@astrojs/react`) |
| Backend | Firebase JS SDK: Firestore (IndexedDB persistent cache) + Google Auth |
| Styling | Tailwind CSS v4 (`@tailwindcss/vite`). The palette (`canvas`, `surface`, `warm`, `espresso`, `walnut`, `terracotta`, plus fixed `cream` and `ink` for scrims) is registered in `@theme inline` in `src/styles/global.css`, bound to light/dark custom properties, so any utility or opacity works (`ring-terracotta`, `border-warm/60`, `bg-ink/50`). Add new colors there; a hand-written `.bg-x` class would beat Tailwind's `hover:`/`dark:` variants. |
| Icons | `lucide-react` |
| Typography | Fraunces (headings), Plus Jakarta Sans (UI), JetBrains Mono (tabs) |
| Tests | Node `node:test` + `node:assert/strict` via `tsx` |
| Deployment | Netlify static hosting (`netlify.toml`; `public/_redirects` mirrors the redirects) |

---

## 4. Architecture

**Pages are thin.** Each `src/pages/*.astro` file is a `BaseLayout` wrapper that mounts one `*Island.tsx` with `client:load`. The only exception is `UserMenuIsland`, which loads in the Header with `client:idle`.

| Route | Island | Purpose |
|---|---|---|
| `/` | `home/PracticeDeskIsland` | Search, recently played, hub cards (0 Firestore reads on mount) |
| `/explore` | `explore/ExploreDirectoryIsland` | Full song directory with language chips (`?lang=hindi`), filters, pagination, and per-row add-to-list |
| `/tab?id=…` | `player/CloudTabLoaderIsland` → `TabPlayerIsland` | Cloud song player. Netlify rewrites `/tabs/*` here. |
| `/player?slug=…` | `player/CustomTabLoaderIsland` → `TabPlayerIsland` | Player for tabs saved in `localStorage` |
| `/import` | `import/TabImporterIsland` | Quick Paste Studio with backup/restore |
| `/submit` | `submit/SongSubmissionIsland` | Community submission with LRCLIB lyrics lookup |
| `/setlists` | `setlists/SetlistsManagerIsland` | Setlists |
| `/admin`, `/dmca` | `admin/AdminDashboardIsland`, `dmca/DmcaFormIsland` | Moderation, catalog index rebuild, DMCA queue |

**Near-zero-read data tiers.** These are the core design constraint (details in `docs/ARCHITECTURE.md` and `docs/ZERO_READ_UX_PLAN.md`):
- `meta/song_directory` is one compact document (short keys `i,t,a,ins,d,f,l,u`, where `l` is the language code) used for search and `/explore`. `songDirectoryService.ts` caches it in `localStorage` (`cozy_strum_dir_v2`, 24h TTL) and falls back to the bundled `songDirectoryFallback.json`. It loads only when the user focuses search or opens `/explore`.
- **Cache keys are versioned.** Bump the `_vN` suffix whenever cached data changes shape or ids, so stale browser caches are ignored rather than misread. v2 was introduced when ids dropped the `seed-` prefix.
- `meta/catalog_index` is a richer summary map (`tabsService.ts`, `cozy_strum_catalog_cache_v2`, 15-minute TTL), with the bundled `catalogSummaryData.json` as fallback.
- `tabs/{id}` holds full content. `getTabById` trusts `getDocFromCache` only when the catalog vouches for the tab (passes `expectedUpdatedAt`) and the cached copy is fresh. Otherwise it reads from the server. There is deliberately **no bundled content fallback**, so DMCA takedowns and visibility rules always apply. Never import `catalogSeedData.json` from `src/` (a test enforces this).
- **Languages** (`src/lib/language.ts`: English, Hindi, Bengali, Misc) are the top-level browse dimension, separate from genre `categories`. Tabs store `language`. Older docs without it fall back to `resolveLanguage` (inferred from genre and title script), and older directory entries get `l` from the bundled fallback (`withLanguages`).
- **Lists** are setlists (`setlistService.ts`, with a `localStorage` fallback when signed out). Setlist `tabIds` hold catalog **ids**, not slugs. `components/setlists/setlistStore.ts` shares one lazily loaded copy across every `AddToListButton` on a page.
- **Auth session** (`firebase/authSession.ts`) is a single shared listener for all islands. The last profile is cached in `localStorage` (`cozy_strum_session_v1`) and shown immediately, so the header never waits on the network. `users/{uid}` is read at most once every 6 hours; the app's own profile writes update the cache through `USER_PROFILE_EVENT`. `subscribeToAuth` first calls back with `(null, cachedProfile, loading=true)`, so ignore `loading` emissions when you need a definite signed-in or signed-out answer. Callbacks also fire on profile-only changes, so guard any per-user fetch by uid.
- **Setlists** for signed-in users are cached per tab in `sessionStorage` (`firebase/setlistCache.ts`, 10 minutes) and invalidated on every write. Signed-out users never query Firestore for lists.
- **Recently played** lives only in `localStorage`. Never write to Firestore on a page view.
- **Bundle boundaries:** `firebase/app.ts` (app/env), `firebase/authClient.ts` (`initializeAuth` with IndexedDB persistence; the popup resolver is passed only at sign-in), and `firebase/config.ts` (Firestore). Code that runs on every page (header, home) must not statically import `config.ts` or `firebase/firestore`; use `import()` inside the function that needs it (see `ensureUserProfileDoc`, `getSongDirectory`). Pages are prefetched on hover (`prefetch` in `astro.config.mjs`).
- Player preferences (capo, transpose, scroll speed) are written to `users/{uid}` with a debounce, and only when they differ from the stored values.
- New features must not add per-page-view collection queries. Read from these tiers or from `localStorage`.
- `catalogSeedData.json` (full content) is read only by `scripts/seed_firestore.ts` and tests. `catalogSummaryData.json` and `songDirectoryFallback.json` are the client's offline list fallbacks. Keep all three consistent when you add songs.
- Moderation keeps the indexes in sync. `approveSubmission` (`adminService.ts`) upserts into `meta/catalog_index` and `meta/song_directory`. A DMCA `approved_removed` resolution (`dmcaService.ts`) marks the tab `removed_dmca` and drops it from both. The directory helpers are in `directorySync.ts`.

**Collections and security.** The collections are `users`, `tabs`, `setlists`, `dmca_requests`, and `meta/*`. Tab lifecycle: `tabs.status` is `draft | pending_review | approved | rejected | removed_dmca`, and `visibility` is `private | public`. `firestore.rules` is the real authorization layer, because client-side gating (`AdminAuthGate`) is only UX. Admin = `users/{uid}.role == 'admin'`, which can be bootstrapped only for the allow-listed emails in the rules and in `PUBLIC_SUPERADMIN_EMAIL`. Any new collection or field needs a rule change.

**Pure rendering pipeline.** Raw text goes through these stages:
1. `parser/classifier.ts` (`classifyLine`: section header, chord line, ASCII tab line, or lyric)
2. `parser/chordExtractor.ts` (chord tokens with column positions; `reconstructChordLine` re-pads after transposing)
3. `parser/songParser.ts` (`parseSongText` → `SongAst`)
4. `parser/lineWrap.ts` (`wrapChordLyricPair`: on narrow screens a chord line and its lyric wrap together at the same column. `TabRenderer` pairs the lines, `useMonoColumns` measures how many characters fit, and `ChordLyricBlock` renders them.)

The music code lives in `src/lib/music/`:
- `transpose.ts`: semitone shifts, enharmonics, slash chords, capo math
- `capoOptimizer.ts`: suggests a capo position
- `chordVoicings.ts`: builds guitar/ukulele voicings from `chords/*Data.json`, with `chords/movableShapes.ts` (CAGED) and `chords/slashChords.ts` filling gaps

`ChordDiagramSvg.tsx` renders the diagrams.

**Player.** `TabPlayerIsland` composes these hooks:
- `useAutoScroller` (requestAnimationFrame with subpixel accumulation)
- `usePlayerShortcuts`
- `useWakeLock`
- `usePerSongPracticeMemory`

The metronome uses Web Audio (`lib/audio/rhythmEngine.ts`, a look-ahead scheduler that ticks per pattern slot, plus `lib/audio/strumSynth.ts` for a synthesized strum). `lib/audio/` is the browser-only home for audio. Keep it out of the pure `lib/music/` folder.

**Strumming patterns.** `strummingPattern` is one canonical, human-readable string, e.g. `>D - D U - U D U | D - D U - U X U` or `Verse: D - D U; Chorus: D D D D`. Tokens are `D` down, `U` up, `X` chuck, `B` bass note, and `-` miss; `>` accents the next stroke, `|` separates bars, `;` separates named sections. Rules:
- Parse and serialize only through `lib/music/strumPattern.ts`. `canonicalStrumPattern` normalizes loose input; submit rejects invalid input, and backup restore keeps legacy free text.
- Beats, counts and grouping come from `lib/music/strumGrid.ts` and the song's `timeSignature`. A metronome beat is the signature's lower note, so 6/8 counts 1–6 in two groups of three. Patterns whose slot count doesn't fit a whole bar render in a free layout.
- UI lives in `components/strum/`: `StrumPatternView` (arrow grid with a playhead), `StrumChip` (in the song header; opens the metronome), and `StrumPatternEditor` (presets, a tap grid per section, typed notation, and Listen), used by `/submit` and `/import`. Presets are in `lib/music/strumPresets.ts`, and a test checks that each one fills whole bars.

**Directory map.** `src/components/<feature>/` holds UI. `src/lib/{music,parser}/` holds pure logic. `src/lib/firebase/` has one `*Service.ts` per collection, plus `config.ts`, `auth.ts`, and `types.ts`. `src/lib/storage/` wraps `localStorage` and handles export (backup JSON, ZIP, Markdown). `src/lib/lyrics/lrclibService.ts` is the LRCLIB client. Shared types live in `src/lib/types.ts` and `src/lib/firebase/types.ts`.

---

## 5. Strict Coding Rules

### Rule 1: The 200-line limit
- Every source file in `src/` must stay under 200 lines. Once a file passes about 180 lines, split it into single-responsibility subcomponents, hooks (`use*.ts`), or helpers. `TabPlayerIsland.tsx` is the model: it coordinates state and delegates to `SongHeader`, `ChordStrip`, `TabRenderer`, `StickyPracticeDock`, and hooks.
- Tests enforce this for some files.

### Rule 2: Zero `any` and strict types
- Never use `any`, unasserted `unknown`, or `as unknown as T`.
- Data structures (ChordToken, ParsedLine, SongAst, ChordVoicing, CloudTab, TabSummary, CompactSongEntry, …) get explicit exported interfaces in `src/lib/`.

### Rule 3: Pure music-theory and parser isolation
- `src/lib/music/` and `src/lib/parser/` contain only pure, deterministic functions. They never touch the DOM, `window`, `localStorage`, or Firebase.
- Every change there needs a test in `tests/`.

### Rule 4: Strict hydration boundaries
- Pages, `BaseLayout`, `Header`, and `Footer` stay zero-JS `.astro` files. Interactivity belongs in React islands, mounted with `client:load`, or with `client:idle` for anything not needed at first paint.
- Keep Firebase out of islands that do not need it. Load heavy data with dynamic `import()`. Never bundle full song content (`catalogSeedData.json`) at all.
- Phone navigation is a zero-JS `<details>` menu (`common/MobileNavMenu.astro`). Secondary player tools on phones live in the dock's "More" menu (`player/MobileDockMenu.tsx`).

### Rule 5: Scope boundaries
- The app supports chords over lyrics, ChordPro `[Am]`, and ASCII monospace tabs (`e|---0---|`).
- Do not add Guitar Pro or other binary parsers (`.gp3`, `.gp5`, alphatab, soundfonts). Tabs are text, and chord diagrams are generated SVG.

### Rule 6: Monospace tab safety
- ASCII tab and chord lines render inside `font-mono whitespace-pre` containers with `font-variant-ligatures: none`, so chords, lyrics, and fret numbers stay aligned.

### Rule 7: Tests and imports
- Tests are `node:test` suites in `tests/*.test.ts` that import from `src/` with relative paths. Use relative imports everywhere, because the `@/*` tsconfig alias is not wired into the test runner.

### Rule 8: Secrets
- `.env`, `serviceAccountKey.json`, and any `*.pem` or `*.key` file stay gitignored. Only `PUBLIC_*` Firebase web config may appear in client code or `netlify.toml`.

---

## 6. Agent Skills

Project skills live in `.agents/skills/` (listed in `.agents/config.json`). Load the relevant one before working in its area:
- `cozy-strum-brand`: palette, typography, and tone (also see `docs/DESIGN_SPEC.md`)
- `ascii-chord-tab-engine`: parser, classifier, and transposition rules
- `fretboard-chord-diagrams`: SVG chord diagram geometry
- `frontend-design`, `web-design-guidelines`, `vercel-react-best-practices`: general UI and React guidance
