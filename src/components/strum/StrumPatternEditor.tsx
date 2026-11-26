import React from 'react';
import { Play, Plus, Square } from 'lucide-react';
import { MAX_PATTERNS } from '../../lib/music/strumPattern';
import { TIME_SIGNATURES } from '../../lib/music/strumGrid';
import { presetsFor } from '../../lib/music/strumPresets';
import { useStrumEditorState, type StrumFieldUpdates } from './useStrumEditorState';
import { useRhythmPlayer } from './useRhythmPlayer';
import { StrumPatternCard } from './StrumPatternCard';
import { StrumLegend } from './StrumLegend';

interface StrumPatternEditorProps {
  value?: string;
  timeSignature?: string;
  bpm?: number;
  onChange: (updates: StrumFieldUpdates) => void;
  /** Distinguishes ids when two editors could share a page. */
  idPrefix: string;
}

const LABEL = 'block text-xs font-semibold text-walnut uppercase tracking-wider mb-1';
const FIELD =
  'min-h-[44px] px-2.5 py-2 rounded-xl bg-canvas border border-warm text-xs sm:text-sm text-espresso focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-terracotta';
const CHIP =
  'min-h-[36px] px-3 rounded-full border border-warm bg-canvas text-xs text-espresso hover:border-terracotta transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-terracotta';

/** Strumming field for submit/import: time signature, presets, tap grid per section, live listen. */
export function StrumPatternEditor({ value, timeSignature, bpm, onChange, idPrefix }: StrumPatternEditorProps): React.JSX.Element {
  const s = useStrumEditorState(value, timeSignature, onChange);
  const focusedPattern = s.patterns[s.focused] ?? s.patterns[0] ?? null;
  const player = useRhythmPlayer({ bpm: bpm ?? 90, meter: s.meter, pattern: focusedPattern, click: true, strum: true, volume: 0.8 });
  const presets = presetsFor(`${s.meter.beats}/${s.meter.unit}`);
  const ts = timeSignature?.trim() || '4/4';
  const tsOptions: string[] = (TIME_SIGNATURES as readonly string[]).includes(ts) ? [...TIME_SIGNATURES] : [ts, ...TIME_SIGNATURES];

  return (
    <fieldset className="space-y-3">
      <legend className="font-serif text-base font-bold text-espresso mb-2">Strumming pattern (optional)</legend>

      <div className="flex flex-wrap items-end gap-3">
        <div>
          <label htmlFor={`${idPrefix}-ts`} className={LABEL}>Time signature</label>
          <select id={`${idPrefix}-ts`} name="timeSignature" value={ts} onChange={(e) => s.changeMeter(e.target.value)} className={FIELD}>
            {tsOptions.map((opt) => (
              <option key={opt} value={opt}>{opt}</option>
            ))}
          </select>
        </div>
        {s.patterns.length > 0 && (
          <button
            type="button"
            onClick={player.toggle}
            className={`${FIELD} inline-flex items-center gap-2 font-semibold cursor-pointer hover:border-terracotta`}
            aria-label={player.playing ? 'Stop listening' : `Listen to the pattern at ${bpm ?? 90} BPM`}
          >
            {player.playing ? <Square className="w-4 h-4" aria-hidden="true" /> : <Play className="w-4 h-4" aria-hidden="true" />}
            {player.playing ? 'Stop' : `Listen (${bpm ?? 90} BPM)`}
          </button>
        )}
      </div>

      {presets.length > 0 && (
        <div>
          <span className={LABEL}>{s.patterns.length ? 'Replace with a common pattern' : 'Start from a common pattern'}</span>
          <div className="flex flex-wrap gap-1.5">
            {presets.map((p) => (
              <button key={p.name} type="button" onClick={() => s.applyPreset(p.pattern)} className={CHIP} title={p.pattern}>
                {p.name}
              </button>
            ))}
          </div>
        </div>
      )}

      {s.patterns.map((p, i) => (
        <StrumPatternCard
          key={`pattern-${i}`}
          index={i}
          pattern={p}
          meter={s.meter}
          activeSlot={player.playing && i === s.focused ? player.tick?.slot ?? null : null}
          canRemove
          showLabel={s.patterns.length > 1 || Boolean(p.label)}
          onChange={(next) => s.updatePattern(i, next)}
          onRemove={() => {
            player.stop();
            s.removePattern(i);
          }}
          onFocus={() => s.setFocused(i)}
        />
      ))}

      {s.patterns.length < MAX_PATTERNS && (
        <button type="button" onClick={s.addPattern} className={`${CHIP} inline-flex items-center gap-1.5`}>
          <Plus className="w-3.5 h-3.5" aria-hidden="true" />
          {s.patterns.length ? 'Add a pattern for another section (e.g. Chorus)' : 'Draw a pattern from scratch'}
        </button>
      )}

      <div>
        <label htmlFor={`${idPrefix}-text`} className={LABEL}>Or type it</label>
        <input
          id={`${idPrefix}-text`}
          name="strummingPattern"
          type="text"
          autoComplete="off"
          spellCheck={false}
          value={s.draft}
          onChange={(e) => s.typeText(e.target.value)}
          onBlur={s.tidyText}
          placeholder="e.g. D - D U - U D U   or   Verse: D D U | Chorus: D - D U"
          aria-invalid={Boolean(s.error)}
          aria-describedby={`${idPrefix}-help`}
          className={`${FIELD} w-full font-mono`}
        />
        <p id={`${idPrefix}-help`} className={`mt-1 text-[11px] ${s.error ? 'text-red-700 dark:text-red-400' : 'text-walnut'}`} role={s.error ? 'alert' : undefined}>
          {s.error ?? 'Tap a slot to cycle down → up → chuck → rest. Shift+click or press > to accent. On a focused slot, type D U X B or -. Separate bars with | and sections with ;'}
        </p>
      </div>

      <StrumLegend showKeys />
    </fieldset>
  );
}
