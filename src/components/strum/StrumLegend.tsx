import React from 'react';
import { stroke, type StrokeKind } from '../../lib/music/strumPattern';
import { StrokeGlyph } from './StrokeGlyph';

const ITEMS: { kind: StrokeKind; label: string; key: string; accent?: boolean }[] = [
  { kind: 'down', label: 'Down', key: 'D' },
  { kind: 'up', label: 'Up', key: 'U' },
  { kind: 'rest', label: 'Miss (keep moving)', key: '-' },
  { kind: 'mute', label: 'Chuck / mute', key: 'X' },
  { kind: 'bass', label: 'Bass note', key: 'B' },
  { kind: 'down', label: 'Accent', key: '>', accent: true },
];

/** Key for the strum glyphs, with the letter used to type each one. */
export function StrumLegend({ showKeys = false }: { showKeys?: boolean }): React.JSX.Element {
  return (
    <ul className="flex flex-wrap justify-center gap-x-3 gap-y-1 text-[11px] text-walnut" aria-label="Strum symbols">
      {ITEMS.map((item) => (
        <li key={item.label} className="inline-flex items-center gap-1">
          <StrokeGlyph stroke={stroke(item.kind, item.accent)} ghost="down" className="w-2.5 h-[18px]" />
          <span>{item.label}</span>
          {showKeys && <kbd className="font-mono text-[10px] px-1 rounded border border-warm bg-surface text-espresso">{item.key}</kbd>}
        </li>
      ))}
    </ul>
  );
}
