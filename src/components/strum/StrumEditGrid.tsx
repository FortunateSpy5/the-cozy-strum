import React, { useRef } from 'react';
import { stroke, type StrokeKind, type StrumPattern, type StrumStroke } from '../../lib/music/strumPattern';
import { cycleStroke, gridForBar, naturalDirection, type Meter } from '../../lib/music/strumGrid';
import { StrokeGlyph } from './StrokeGlyph';

interface StrumEditGridProps {
  pattern: StrumPattern;
  meter: Meter;
  activeSlot: number | null;
  onSlot: (bar: number, slot: number, next: StrumStroke) => void;
  /** Prefix for slot labels, e.g. "Verse". */
  name: string;
}

const KEY_KIND: Record<string, StrokeKind> = {
  d: 'down', u: 'up', x: 'mute', b: 'bass', '-': 'rest', backspace: 'rest', delete: 'rest', '0': 'rest',
};

const SPOKEN: Record<StrokeKind, string> = { down: 'down', up: 'up', mute: 'chuck', bass: 'bass note', rest: 'rest' };

/** Tap-to-cycle grid for one pattern. Keys: D U X B - on a slot, > or A to accent, arrows to move. */
export function StrumEditGrid({ pattern, meter, activeSlot, onSlot, name }: StrumEditGridProps): React.JSX.Element {
  const rootRef = useRef<HTMLDivElement>(null);

  const focusSlot = (flat: number) => {
    rootRef.current?.querySelector<HTMLButtonElement>(`[data-slot="${flat}"]`)?.focus();
  };

  let offset = 0;
  return (
    <div ref={rootRef} className="flex flex-wrap items-end gap-x-3 gap-y-2" role="group" aria-label={`${name} strum grid`}>
      {pattern.bars.map((bar, b) => {
        const start = offset;
        offset += bar.length;
        const grid = gridForBar(bar.length, meter);
        return (
          <div key={`bar-${b}`} className="flex items-end gap-x-2 gap-y-2 flex-wrap">
            {b > 0 && <span aria-hidden="true" className="self-stretch w-px bg-warm mb-5" />}
            {bar.map((s, i) => {
              const flat = start + i;
              const count = grid.counts[i] ?? '';
              const isBeat = /^\d+$/.test(count);
              const groupStart = grid.groupSize > 0 && i % grid.groupSize === 0 && i > 0;
              const set = (next: StrumStroke) => onSlot(b, i, next);
              return (
                <button
                  key={`slot-${i}`}
                  type="button"
                  data-slot={flat}
                  aria-label={`${name}, bar ${b + 1}, count ${count || i + 1}: ${s.accent ? 'accented ' : ''}${SPOKEN[s.kind]}`}
                  onClick={(e) => set(e.shiftKey && s.kind !== 'rest' ? { ...s, accent: !s.accent } : cycleStroke(s, i, grid.slotsPerBeat))}
                  onKeyDown={(e) => {
                    const key = e.key.toLowerCase();
                    if (key === 'arrowright' || key === 'arrowleft') {
                      e.preventDefault();
                      const next = flat + (key === 'arrowright' ? 1 : -1);
                      if (next >= 0) focusSlot(next);
                      return;
                    }
                    if (key === '>' || key === 'a') {
                      e.preventDefault();
                      if (s.kind !== 'rest') set({ ...s, accent: !s.accent });
                      return;
                    }
                    const kind = KEY_KIND[key];
                    if (!kind) return;
                    e.preventDefault();
                    set(stroke(kind, s.accent));
                    if (kind !== 'rest' || key === '-') focusSlot(flat + 1);
                  }}
                  className={`flex flex-col items-center justify-end w-8 sm:w-9 h-16 rounded-lg border transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-terracotta ${
                    groupStart ? 'ml-1.5' : ''
                  } ${activeSlot === flat ? 'bg-amber-500/25 border-amber-500/60' : s.kind === 'rest' ? 'bg-canvas border-dashed border-warm hover:border-terracotta' : 'bg-surface border-warm hover:border-terracotta'}`}
                >
                  <StrokeGlyph stroke={s} ghost={naturalDirection(i, grid.slotsPerBeat)} className="w-5 h-9" />
                  <span className={`font-mono text-[10px] leading-none mt-1 mb-1 ${isBeat ? 'font-bold text-espresso' : 'text-walnut/70'}`}>
                    {count || ' '}
                  </span>
                </button>
              );
            })}
          </div>
        );
      })}
    </div>
  );
}
