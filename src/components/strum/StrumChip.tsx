import React, { useMemo } from 'react';
import { parseStrumPattern } from '../../lib/music/strumPattern';
import { parseTimeSignature } from '../../lib/music/strumGrid';
import { StrumPatternView } from './StrumPatternView';

interface StrumChipProps {
  pattern: string;
  timeSignature?: string;
  onOpen?: () => void;
}

const CHIP = 'inline-flex items-center gap-1.5 px-2 py-0.5 rounded bg-surface border border-warm';

/** Compact arrow preview of the song's first pattern; tapping it opens the metronome to practise it. */
export function StrumChip({ pattern, timeSignature, onOpen }: StrumChipProps): React.JSX.Element {
  const meter = useMemo(() => parseTimeSignature(timeSignature), [timeSignature]);
  const parsed = useMemo(() => parseStrumPattern(pattern), [pattern]);

  // Legacy free text that is not valid notation: show it as written.
  if (!parsed.ok || !parsed.patterns[0]) {
    return (
      <span className={CHIP}>
        Strum: <strong className="text-espresso font-semibold">{pattern}</strong>
      </span>
    );
  }

  const first = parsed.patterns[0];
  const more = parsed.patterns.length - 1;
  const body = (
    <>
      <span>Strum{first.label ? ` (${first.label})` : ''}:</span>
      <StrumPatternView pattern={first} meter={meter} size="sm" />
      {more > 0 && <span className="text-walnut">+{more}</span>}
    </>
  );

  if (!onOpen) return <span className={CHIP}>{body}</span>;
  return (
    <button
      type="button"
      onClick={onOpen}
      title="Practise this strum with the metronome (M)"
      aria-label={`Strumming pattern ${pattern}. Open the metronome to practise it.`}
      className={`${CHIP} min-h-[28px] cursor-pointer hover:border-terracotta transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-terracotta`}
    >
      {body}
    </button>
  );
}
