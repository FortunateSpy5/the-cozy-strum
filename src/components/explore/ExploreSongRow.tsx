import React, { useState } from 'react';
import { Guitar, Music } from 'lucide-react';
import type { CompactSongEntry } from '../../lib/firebase/types';
import { difficultyLabel } from '../../lib/firebase/songDirectoryService';
import { fromLanguageCode, LANGUAGE_LABELS } from '../../lib/language';
import { AddToListButton } from '../setlists/AddToListButton';

const TAG = 'font-mono text-[10px] px-1.5 py-0.5 rounded bg-canvas border border-warm text-walnut';

/** One directory entry: the whole card opens the song; the list button sits beside the link. */
export function ExploreSongRow({ song }: { song: CompactSongEntry }): React.JSX.Element {
  const isUke = song.ins === 'u';
  const language = fromLanguageCode(song.l);
  const [menuOpen, setMenuOpen] = useState(false);

  return (
    <div className="group relative p-3.5 rounded-xl bg-surface border border-warm hover:border-terracotta hover:shadow-xs transition-all flex items-center justify-between gap-3 focus-within:border-terracotta">
      <a
        href={`/tab?id=${encodeURIComponent(song.i)}`}
        className="flex items-center gap-3 min-w-0 flex-1 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-terracotta after:absolute after:inset-0 after:rounded-xl"
      >
        <span className="w-8 h-8 rounded-lg bg-canvas border border-warm flex items-center justify-center text-terracotta shrink-0 group-hover:scale-105 transition-transform">
          {isUke ? <Music className="w-4 h-4" aria-hidden="true" /> : <Guitar className="w-4 h-4" aria-hidden="true" />}
        </span>
        <span className="min-w-0">
          <span className="block font-serif font-bold text-sm text-espresso group-hover:text-terracotta transition-colors truncate">
            {song.t}
          </span>
          <span className="block text-xs text-walnut truncate">{song.a}</span>
        </span>
      </a>

      {/* Above the card's stretched link; raised further while its list menu is open so it overlays later rows. */}
      <div className={`relative ${menuOpen ? 'z-30' : 'z-10'} flex items-center gap-1.5 shrink-0`}>
        <span className="hidden sm:flex items-center gap-1.5">
          {language && language !== 'english' && <span className={TAG}>{LANGUAGE_LABELS[language]}</span>}
          <span className={TAG}>{difficultyLabel(song.d)}</span>
          {song.f === 1 && (
            <span className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-700 dark:text-amber-300 font-semibold">
              Fingerstyle
            </span>
          )}
        </span>
        <AddToListButton tabId={song.i} songTitle={song.t} onOpenChange={setMenuOpen} />
      </div>
    </div>
  );
}
