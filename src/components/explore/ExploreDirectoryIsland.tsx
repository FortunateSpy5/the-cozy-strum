import React, { useState, useEffect, useMemo } from 'react';
import {
  getSongDirectory,
  getFallbackSongDirectory,
  syncSongDirectory,
  filterSongDirectory,
  withLanguages,
  countByLanguage,
  DIRECTORY_CACHE_KEY,
} from '../../lib/firebase/songDirectoryService';
import type { CompactSongEntry } from '../../lib/firebase/types';
import { ExploreFilterBar } from './ExploreFilterBar';
import { ExplorePagination } from './ExplorePagination';
import { ExploreSongRow } from './ExploreSongRow';
import { LanguageFilterChips } from './LanguageFilterChips';
import { isSongLanguage, type SongLanguage } from '../../lib/language';

const PAGE_SIZE = 24;

export function ExploreDirectoryIsland(): React.JSX.Element {
  // Server and first client render both use the bundled list (no hydration mismatch); cache/network follow.
  const [songs, setSongs] = useState<CompactSongEntry[]>(() => getFallbackSongDirectory().songs);
  const [isSyncing, setIsSyncing] = useState(false);
  const [query, setQuery] = useState('');
  const [instrument, setInstrument] = useState<'all' | 'guitar' | 'ukulele'>('all');
  const [fingerstyleOnly, setFingerstyleOnly] = useState(false);
  const [language, setLanguage] = useState<SongLanguage | 'all'>('all');
  const [sortBy, setSortBy] = useState<'title' | 'artist'>('title');
  const [page, setPage] = useState(1);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      const initialQuery = params.get('q');
      if (initialQuery) {
        setQuery(initialQuery);
      }
      const initialLang = params.get('lang');
      if (isSongLanguage(initialLang)) setLanguage(initialLang);
    }
    try {
      const cached = JSON.parse(localStorage.getItem(DIRECTORY_CACHE_KEY) ?? 'null');
      if (cached?.data?.songs?.length > 0) setSongs(withLanguages(cached.data.songs));
    } catch {
      // Ignore unreadable cache
    }
    getSongDirectory().then((doc) => {
      if (doc?.songs?.length) setSongs(withLanguages(doc.songs));
    });
  }, []);

  const syncUrlParam = (key: string, value: string) => {
    if (typeof window === 'undefined') return;
    const url = new URL(window.location.href);
    if (value) url.searchParams.set(key, value);
    else url.searchParams.delete(key);
    window.history.replaceState({}, '', url.toString());
  };

  const handleQueryChange = (newQuery: string) => {
    setQuery(newQuery);
    syncUrlParam('q', newQuery.trim() ? newQuery : '');
  };

  const handleLanguageChange = (next: SongLanguage | 'all') => {
    setLanguage(next);
    syncUrlParam('lang', next === 'all' ? '' : next);
  };

  const handleSync = async () => {
    setIsSyncing(true);
    try {
      const doc = await syncSongDirectory();
      if (doc?.songs?.length) setSongs(withLanguages(doc.songs));
    } finally {
      setIsSyncing(false);
    }
  };

  // Language counts follow the other filters, so chips show what each language would return.
  const baseSongs = useMemo(
    () => filterSongDirectory(songs, query, instrument, fingerstyleOnly),
    [songs, query, instrument, fingerstyleOnly]
  );
  const languageCounts = useMemo(() => countByLanguage(baseSongs), [baseSongs]);

  const filteredSongs = useMemo(() => {
    const list = language === 'all' ? [...baseSongs] : filterSongDirectory(baseSongs, '', 'all', false, language);
    return list.sort((a, b) => {
      if (sortBy === 'artist') {
        const cmp = a.a.localeCompare(b.a);
        return cmp !== 0 ? cmp : a.t.localeCompare(b.t);
      }
      return a.t.localeCompare(b.t);
    });
  }, [baseSongs, language, sortBy]);

  useEffect(() => {
    setPage(1);
  }, [query, instrument, fingerstyleOnly, language, sortBy]);

  const totalPages = Math.max(1, Math.ceil(filteredSongs.length / PAGE_SIZE));
  const paginatedSongs = useMemo(() => {
    const start = (page - 1) * PAGE_SIZE;
    return filteredSongs.slice(start, start + PAGE_SIZE);
  }, [filteredSongs, page]);

  return (
    <div className="space-y-6 max-w-5xl mx-auto">
      <ExploreFilterBar
        query={query} onQueryChange={handleQueryChange}
        instrument={instrument} onInstrumentChange={setInstrument}
        fingerstyleOnly={fingerstyleOnly} onFingerstyleChange={setFingerstyleOnly}
        sortBy={sortBy} onSortChange={setSortBy}
        isSyncing={isSyncing} onSync={handleSync}
      />

      <LanguageFilterChips
        value={language} counts={languageCounts} total={baseSongs.length} onChange={handleLanguageChange}
      />

      <div className="flex items-center justify-between text-xs text-walnut px-1">
        <span>
          Showing <strong className="text-espresso font-semibold">{filteredSongs.length}</strong> songs
          {totalPages > 1 && ` (Page ${page} of ${totalPages})`}
        </span>
      </div>

      {paginatedSongs.length === 0 ? (
        <div className="p-12 text-center rounded-2xl bg-surface border border-warm">
          <p className="font-serif text-base font-bold text-espresso">
            {query ? <>No songs matched &ldquo;{query}&rdquo;</> : 'No songs match these filters'}
          </p>
          <p className="text-xs text-walnut mt-1">Try clearing your search, language, or instrument filters.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {paginatedSongs.map((song) => <ExploreSongRow key={song.i} song={song} />)}
        </div>
      )}

      <ExplorePagination
        page={page}
        totalPages={totalPages}
        onPageChange={setPage}
      />
    </div>
  );
}
