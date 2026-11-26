import React from 'react';
import type { ChordToken } from '../../lib/types';
import { resolveChordColumns, wrapChordLyricPair } from '../../lib/parser/lineWrap';

interface ChordLyricBlockProps {
  /** Already-transposed chords with their source columns. Empty for lyric-only lines. */
  chords: ChordToken[];
  /** Lyric text under the chords, or null for a chord-only line. */
  lyric: string | null;
  columns: number;
  fontClass: string;
  onChordClick?: (chord: string) => void;
}

const CHORD_ROW = 'tab-monospace font-bold text-amber-800 dark:text-amber-300 select-text';
const LYRIC_ROW = 'tab-monospace text-espresso select-text';
const CHORD_BTN =
  'inline bg-transparent border-0 p-0 font-inherit font-bold cursor-pointer hover:underline hover:text-terracotta rounded-xs focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-terracotta transition-colors text-inherit';

function ChordRow({ chords, onChordClick }: { chords: ChordToken[]; onChordClick?: (c: string) => void }): React.JSX.Element {
  let pos = 0;
  return (
    <>
      {chords.map((token, i) => {
        const padding = ' '.repeat(Math.max(token.col - pos, 0));
        pos = token.col + token.chord.length;
        return (
          <React.Fragment key={`c-${i}`}>
            {padding}
            <button
              type="button"
              aria-label={`Inspect ${token.chord} chord`}
              onClick={() => onChordClick?.(token.chord)}
              className={CHORD_BTN}
            >
              {token.chord}
            </button>
          </React.Fragment>
        );
      })}
    </>
  );
}

/**
 * Renders a chord line and/or its lyric line, wrapping both together at the same
 * column so chords stay above the right syllable on narrow (phone) screens.
 */
export function ChordLyricBlock({ chords, lyric, columns, fontClass, onChordClick }: ChordLyricBlockProps): React.JSX.Element {
  const resolved = resolveChordColumns(chords);
  const rows = wrapChordLyricPair(resolved, lyric ?? '', columns);
  const hasChords = chords.length > 0;

  return (
    <div className="break-inside-avoid" role={hasChords ? 'group' : undefined} aria-label={hasChords ? `Chords: ${chords.map((c) => c.chord).join(', ')}` : undefined}>
      {rows.map((row, i) => (
        <React.Fragment key={`row-${i}`}>
          {hasChords && (row.chords.length > 0 || i === 0) && (
            <div className={`${CHORD_ROW} ${fontClass}`}>
              <ChordRow chords={row.chords} onChordClick={onChordClick} />
            </div>
          )}
          {lyric !== null && <div className={`${LYRIC_ROW} ${fontClass}`}>{row.lyric || ' '}</div>}
        </React.Fragment>
      ))}
    </div>
  );
}
