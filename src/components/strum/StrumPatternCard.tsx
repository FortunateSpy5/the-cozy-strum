import React from 'react';
import { Trash2 } from 'lucide-react';
import { MAX_BARS, MAX_LABEL_LENGTH, type StrumPattern } from '../../lib/music/strumPattern';
import { subdivisionLabel, subdivisionsFor, type Meter } from '../../lib/music/strumGrid';
import { patternSubdivision, withBarCount, withSlot, withSubdivision } from '../../lib/music/strumEdit';
import { StrumEditGrid } from './StrumEditGrid';

interface StrumPatternCardProps {
  index: number;
  pattern: StrumPattern;
  meter: Meter;
  activeSlot: number | null;
  canRemove: boolean;
  showLabel: boolean;
  onChange: (next: StrumPattern) => void;
  onRemove: () => void;
  onFocus: () => void;
}

const FIELD =
  'min-h-[36px] px-2 py-1 rounded-lg bg-surface border border-warm text-xs text-espresso focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-terracotta';

/** One editable pattern: optional section name, feel, bar count and the tap grid. */
export function StrumPatternCard(props: StrumPatternCardProps): React.JSX.Element {
  const { index, pattern, meter, activeSlot, canRemove, showLabel, onChange, onRemove, onFocus } = props;
  const spb = patternSubdivision(pattern, meter);
  const name = pattern.label || `Pattern ${index + 1}`;
  const id = `strum-${index}`;

  return (
    <div className="p-3 rounded-xl bg-canvas border border-warm space-y-3" onFocusCapture={onFocus}>
      <div className="flex flex-wrap items-end gap-2">
        {showLabel && (
          <div>
            <label htmlFor={`${id}-label`} className="block text-[11px] font-semibold text-walnut uppercase tracking-wider mb-1">Section</label>
            <input
              id={`${id}-label`}
              type="text"
              autoComplete="off"
              maxLength={MAX_LABEL_LENGTH}
              placeholder="e.g. Verse"
              value={pattern.label ?? ''}
              onChange={(e) => onChange({ ...pattern, label: e.target.value.replace(/[:;|]/g, '') || undefined })}
              className={`${FIELD} w-28`}
            />
          </div>
        )}
        <div>
          <label htmlFor={`${id}-feel`} className="block text-[11px] font-semibold text-walnut uppercase tracking-wider mb-1">Feel</label>
          <select
            id={`${id}-feel`}
            value={spb ?? ''}
            onChange={(e) => {
              const next = subdivisionsFor(meter).find((s) => s === Number(e.target.value));
              if (next) onChange(withSubdivision(pattern, meter, next));
            }}
            className={FIELD}
          >
            {spb === null && <option value="">Doesn't fit {meter.beats}/{meter.unit}: pick a feel</option>}
            {subdivisionsFor(meter).map((s) => (
              <option key={s} value={s}>{subdivisionLabel(s, meter)}</option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor={`${id}-bars`} className="block text-[11px] font-semibold text-walnut uppercase tracking-wider mb-1">Bars</label>
          <select id={`${id}-bars`} value={pattern.bars.length} onChange={(e) => onChange(withBarCount(pattern, Number(e.target.value)))} className={FIELD}>
            {Array.from({ length: MAX_BARS }, (_, i) => i + 1).map((n) => (
              <option key={n} value={n}>{n}</option>
            ))}
          </select>
        </div>
        {canRemove && (
          <button
            type="button"
            onClick={onRemove}
            aria-label={`Remove ${name}`}
            className="ml-auto min-w-[36px] min-h-[36px] inline-flex items-center justify-center rounded-lg text-walnut hover:text-red-700 hover:bg-surface focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-terracotta"
          >
            <Trash2 className="w-4 h-4" aria-hidden="true" />
          </button>
        )}
      </div>
      <div className="overflow-x-auto scrollbar-thin pb-1">
        <StrumEditGrid
          pattern={pattern}
          meter={meter}
          activeSlot={activeSlot}
          name={name}
          onSlot={(bar, slot, next) => onChange(withSlot(pattern, bar, slot, next))}
        />
      </div>
    </div>
  );
}
