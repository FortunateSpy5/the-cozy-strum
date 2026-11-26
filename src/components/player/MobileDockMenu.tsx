import React, { useEffect, useRef, useState } from 'react';
import { SlidersHorizontal, Guitar, Music, Clock, Sun, SunDim } from 'lucide-react';
import type { Instrument } from '../../lib/types';

interface MobileDockMenuProps {
  instrument: Instrument;
  fontSize: 'sm' | 'base' | 'lg' | 'xl';
  isWakeLockSupported: boolean;
  isWakeLockActive: boolean;
  onToggleInstrument: () => void;
  onChangeFontSize: (larger: boolean) => void;
  onOpenMetronome: () => void;
  onToggleWakeLock: () => void;
}

const ROW_BTN =
  'w-full min-h-[44px] px-3 flex items-center gap-2.5 rounded-xl text-sm text-espresso hover:bg-canvas focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-terracotta';
const SIZE_BTN =
  'min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl bg-canvas border border-warm font-mono font-bold text-espresso hover:border-terracotta focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-terracotta';

/** Phone-only overflow menu for the practice dock: secondary tools that don't fit in one row. */
export function MobileDockMenu(props: MobileDockMenuProps): React.JSX.Element {
  const { instrument, fontSize, isWakeLockSupported, isWakeLockActive } = props;
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onPointer = (e: PointerEvent): void => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent): void => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('pointerdown', onPointer);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onPointer);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const run = (fn: () => void) => () => {
    fn();
    setOpen(false);
  };

  return (
    <div ref={rootRef} className="relative sm:hidden shrink-0">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-haspopup="true"
        aria-label="More practice tools"
        className={`p-2 min-h-[44px] min-w-[44px] rounded-xl bg-canvas border flex items-center justify-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-terracotta ${
          open ? 'border-terracotta text-terracotta' : 'border-warm text-espresso'
        }`}
      >
        <SlidersHorizontal className="w-4 h-4" aria-hidden="true" />
      </button>

      {open && (
        <div
          role="group"
          aria-label="More practice tools"
          className="absolute right-0 bottom-full mb-3 w-60 p-1.5 rounded-2xl bg-surface border border-warm shadow-xl space-y-1"
        >
          <button type="button" className={ROW_BTN} onClick={run(props.onToggleInstrument)}>
            {instrument === 'guitar' ? <Music className="w-4 h-4" aria-hidden="true" /> : <Guitar className="w-4 h-4" aria-hidden="true" />}
            <span>Show {instrument === 'guitar' ? 'ukulele' : 'guitar'} chords</span>
          </button>
          <button type="button" className={ROW_BTN} onClick={run(props.onOpenMetronome)}>
            <Clock className="w-4 h-4" aria-hidden="true" />
            <span>Metronome</span>
          </button>
          {isWakeLockSupported && (
            <button type="button" className={ROW_BTN} onClick={props.onToggleWakeLock} aria-pressed={isWakeLockActive}>
              {isWakeLockActive ? <Sun className="w-4 h-4 text-amber-600" aria-hidden="true" /> : <SunDim className="w-4 h-4" aria-hidden="true" />}
              <span>Keep screen awake: {isWakeLockActive ? 'On' : 'Off'}</span>
            </button>
          )}
          <div role="group" aria-label="Text size" className="flex items-center justify-between px-3 pt-1">
            <span className="text-sm text-walnut">Text size</span>
            <div className="flex items-center gap-1.5">
              <button type="button" className={`${SIZE_BTN} text-xs`} onClick={() => props.onChangeFontSize(false)} aria-label="Decrease text size">A-</button>
              <span className="w-8 text-center text-[11px] font-mono uppercase text-walnut">{fontSize}</span>
              <button type="button" className={`${SIZE_BTN} text-sm`} onClick={() => props.onChangeFontSize(true)} aria-label="Increase text size">A+</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
