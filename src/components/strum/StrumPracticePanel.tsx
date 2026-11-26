import React from 'react';
import type { StrumPattern } from '../../lib/music/strumPattern';
import type { Meter } from '../../lib/music/strumGrid';
import { StrumPatternView } from './StrumPatternView';
import { StrumLegend } from './StrumLegend';

interface StrumPracticePanelProps {
  patterns: StrumPattern[];
  selected: number;
  onSelect: (index: number) => void;
  meter: Meter;
  activeSlot: number | null;
  strum: boolean;
  onStrumChange: (on: boolean) => void;
}

const TAB = 'min-h-[36px] px-3 rounded-full text-xs font-semibold border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-terracotta';

/** Metronome section: pick a section's pattern, watch the playhead, optionally hear the strum. */
export function StrumPracticePanel(props: StrumPracticePanelProps): React.JSX.Element {
  const { patterns, selected, onSelect, meter, activeSlot, strum, onStrumChange } = props;
  const pattern = patterns[selected] ?? patterns[0];
  return (
    <section aria-labelledby="strum-panel-title" className="p-3 sm:p-4 rounded-2xl bg-canvas border border-warm space-y-3">
      <div className="flex items-center justify-between gap-2">
        <h4 id="strum-panel-title" className="text-[11px] font-mono uppercase text-walnut">Strumming pattern</h4>
        <label className="inline-flex items-center gap-2 text-xs text-espresso cursor-pointer select-none">
          <input
            type="checkbox"
            checked={strum}
            onChange={(e) => onStrumChange(e.target.checked)}
            className="w-4 h-4 accent-terracotta focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-terracotta"
          />
          Hear the strum
        </label>
      </div>

      {patterns.length > 1 && (
        <div role="group" aria-label="Song section" className="flex flex-wrap gap-1.5">
          {patterns.map((p, i) => (
            <button
              key={`${p.label ?? 'pattern'}-${i}`}
              type="button"
              aria-pressed={i === selected}
              onClick={() => onSelect(i)}
              className={`${TAB} ${i === selected ? 'bg-terracotta text-white border-terracotta' : 'bg-surface text-walnut border-warm hover:border-terracotta'}`}
            >
              {p.label ?? `Pattern ${i + 1}`}
            </button>
          ))}
        </div>
      )}

      {pattern && (
        <div className="flex justify-center overflow-x-auto scrollbar-thin py-1">
          <StrumPatternView pattern={pattern} meter={meter} activeSlot={activeSlot} />
        </div>
      )}
      <StrumLegend />
    </section>
  );
}
