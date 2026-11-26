import React from 'react';
import type { ParsedLine } from '../../lib/types';
import { transposeChord } from '../../lib/music/transpose';
import { ChordLyricBlock } from './ChordLyricBlock';
import { useMonoColumns } from './useMonoColumns';

interface TabRendererProps {
  lines: ParsedLine[];
  semitones: number;
  fontSize: 'sm' | 'base' | 'lg' | 'xl';
  columnMode?: 'single' | 'two-column' | 'three-column';
  onChordClick?: (chord: string) => void;
}

const FONT_SIZE_CLASSES: Record<string, string> = {
  sm: 'text-xs leading-5',
  base: 'text-sm leading-6',
  lg: 'text-base leading-7',
  xl: 'text-lg leading-8'
};

export const TabRenderer: React.FC<TabRendererProps> = ({
  lines,
  semitones,
  fontSize,
  onChordClick
}) => {
  const fontClass = FONT_SIZE_CLASSES[fontSize] ?? 'text-sm leading-6';
  const [sheetRef, columns] = useMonoColumns<HTMLDivElement>(fontSize);

  const getContainerLayout = () => {
    return 'w-full';
  };

  return (
    <div ref={sheetRef} className={`tab-sheet pb-48 ${getContainerLayout()}`}>
      <span data-mono-sample className={`absolute invisible ${fontClass}`} aria-hidden="true" />
      {lines.map((line, idx) => {
        if (line.type === 'section-header') {
          const rawText = line.text.replace(/^\[|\]$/g, '').trim();
          const baseSlug = rawText.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'section';
          const uniqueId = `section-${idx}-${baseSlug}`;
          return (
            <div
              id={uniqueId}
              key={`section-block-${idx}`}
              className="mt-6 mb-2 pt-2 border-t border-warm/40 first:border-0 first:mt-0 break-inside-avoid scroll-mt-28"
            >
              <h3 className="font-serif font-bold text-terracotta tracking-wide text-sm sm:text-base">
                {line.text}
              </h3>
            </div>
          );
        }

        if (line.type === 'chord-line') {
          // Pair a chord line with the lyric line directly under it so they wrap together.
          const next = lines[idx + 1];
          const lyric = next?.type === 'lyric-line' ? next.text : null;
          const chords = line.chords.map((c) => ({ chord: transposeChord(c.chord, semitones), col: c.col }));
          return (
            <ChordLyricBlock
              key={`chord-${idx}`} chords={chords} lyric={lyric}
              columns={columns} fontClass={fontClass} onChordClick={onChordClick}
            />
          );
        }

        if (line.type === 'lyric-line') {
          if (lines[idx - 1]?.type === 'chord-line') return null; // rendered with its chord line
          return (
            <ChordLyricBlock
              key={`lyric-${idx}`} chords={[]} lyric={line.text}
              columns={columns} fontClass={fontClass}
            />
          );
        }

        if (line.type === 'ascii-tab') {
          return (
            <div
              key={`ascii-${idx}`}
              tabIndex={0}
              role="region"
              aria-label="ASCII tablature. Use horizontal arrow keys to scroll."
              className="my-3 p-3 rounded-xl bg-canvas border border-warm/80 overflow-x-auto scrollbar-thin break-inside-avoid focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-terracotta"
            >
              <pre className="tab-monospace text-espresso/90 text-xs sm:text-sm leading-5">
                {line.lines.join('\n')}
              </pre>
            </div>
          );
        }

        return <div key={`empty-${idx}`} className="h-3" />;
      })}
    </div>
  );
};
