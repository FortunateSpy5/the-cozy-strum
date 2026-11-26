import React from 'react';
import type { StrumPattern, StrumStroke } from '../../lib/music/strumPattern';
import { describeStrumPattern } from '../../lib/music/strumPattern';
import { gridForBar, naturalDirection, type Meter } from '../../lib/music/strumGrid';
import { StrokeGlyph } from './StrokeGlyph';

interface StrumPatternViewProps {
  pattern: StrumPattern;
  meter: Meter;
  /** Flat slot index (across bars) to highlight as the playhead. */
  activeSlot?: number | null;
  size?: 'sm' | 'md';
}

const SIZES = {
  sm: { glyph: 'w-2.5 h-[18px]', slot: 'px-px', group: 'gap-px', groups: 'gap-1', bars: 'gap-1.5' },
  md: { glyph: 'w-5 h-9 sm:w-6 sm:h-11', slot: 'px-0.5 py-1', group: 'gap-0.5', groups: 'gap-2 sm:gap-3', bars: 'gap-3' },
};

function chunk<T>(items: T[], size: number): T[][] {
  if (size <= 0) return [items];
  const out: T[][] = [];
  for (let i = 0; i < items.length; i += size) out.push(items.slice(i, i + size));
  return out;
}

function Bar({ bar, offset, meter, activeSlot, size }: { bar: StrumStroke[]; offset: number; meter: Meter; activeSlot: number | null; size: 'sm' | 'md' }): React.JSX.Element {
  const grid = gridForBar(bar.length, meter);
  const s = SIZES[size];
  const indexed = bar.map((stroke, i) => ({ stroke, i }));
  return (
    <div className={`flex items-end ${s.groups}`}>
      {chunk(indexed, grid.groupSize).map((group, g) => (
        <div key={`g-${g}`} className={`flex ${s.group}`}>
          {group.map(({ stroke, i }) => {
            const count = grid.counts[i] ?? '';
            const isBeat = /^\d+$/.test(count);
            const active = activeSlot === offset + i;
            return (
              <div
                key={`s-${i}`}
                className={`flex flex-col items-center rounded-md transition-[background-color,transform] duration-75 motion-reduce:transition-none ${s.slot} ${
                  active ? 'bg-amber-500/25 ring-1 ring-amber-500/60 scale-110' : ''
                }`}
              >
                <StrokeGlyph stroke={stroke} ghost={naturalDirection(i, grid.slotsPerBeat)} className={s.glyph} />
                {size === 'md' && (
                  <span className={`font-mono text-[10px] sm:text-[11px] leading-none mt-1 ${isBeat ? 'font-bold text-espresso' : 'text-walnut/70'}`}>
                    {count || ' '}
                  </span>
                )}
              </div>
            );
          })}
        </div>
      ))}
    </div>
  );
}

/** Arrow-grid rendering of a strumming pattern, grouped by beat, with optional playhead. */
export function StrumPatternView({ pattern, meter, activeSlot = null, size = 'md' }: StrumPatternViewProps): React.JSX.Element {
  let offset = 0;
  return (
    <div role="img" aria-label={`Strumming pattern: ${describeStrumPattern(pattern)}`} className={`flex flex-wrap items-end ${SIZES[size].bars}`}>
      {pattern.bars.map((bar, b) => {
        const start = offset;
        offset += bar.length;
        return (
          <React.Fragment key={`bar-${b}`}>
            {b > 0 && <span aria-hidden="true" className={`self-stretch w-px bg-warm ${size === 'md' ? 'mb-4' : ''}`} />}
            <Bar bar={bar} offset={start} meter={meter} activeSlot={activeSlot} size={size} />
          </React.Fragment>
        );
      })}
    </div>
  );
}
