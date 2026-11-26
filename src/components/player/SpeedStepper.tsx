import React from 'react';
import { STEP_BTN } from './dockStyles';

/** Auto-scroll speed − / value / + control in the practice dock. */
export function SpeedStepper({ scrollSpeed, onChangeSpeed }: { scrollSpeed: number; onChangeSpeed: (delta: number) => void }): React.JSX.Element {
  return (
    <div role="group" aria-label="Auto-scroll speed" className="inline-flex items-center rounded-xl bg-canvas border border-warm p-0.5 text-xs font-mono">
      <button
        onClick={() => onChangeSpeed(-0.5)}
        type="button"
        className={STEP_BTN}
        title="Slower speed (Down Arrow)"
        aria-label="Decrease scroll speed"
      >
        -
      </button>
      <span className="px-0.5 sm:px-1 font-bold text-espresso min-w-[30px] sm:min-w-[40px] text-center" aria-label={`Current speed ${scrollSpeed.toFixed(1)}x`}>
        {scrollSpeed.toFixed(1)}x
      </span>
      <button
        onClick={() => onChangeSpeed(0.5)}
        type="button"
        className={STEP_BTN}
        title="Faster speed (Up Arrow)"
        aria-label="Increase scroll speed"
      >
        +
      </button>
    </div>
  );
}
