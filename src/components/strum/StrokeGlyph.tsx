import React from 'react';
import type { StrumStroke } from '../../lib/music/strumPattern';

interface StrokeGlyphProps {
  stroke: StrumStroke;
  /** Direction the hand is moving on a rest, drawn as a faint ghost arrow. */
  ghost: 'down' | 'up';
  className?: string;
}

export const STROKE_COLOR: Record<StrumStroke['kind'], string> = {
  down: 'text-amber-700 dark:text-amber-300',
  up: 'text-emerald-700 dark:text-emerald-300',
  mute: 'text-rose-700 dark:text-rose-300',
  bass: 'text-terracotta',
  rest: 'text-walnut/35',
};

function Arrow({ dir, width, dashed }: { dir: 'down' | 'up'; width: number; dashed?: boolean }): React.JSX.Element {
  const [tail, head] = dir === 'down' ? [12, 42] : [42, 12];
  const wing = dir === 'down' ? head - 9 : head + 9;
  return (
    <g strokeWidth={width} strokeLinecap="round" strokeLinejoin="round" strokeDasharray={dashed ? '3 5' : undefined}>
      <line x1="12" y1={tail} x2="12" y2={head} />
      {!dashed && <polyline points={`4,${wing} 12,${head} 20,${wing}`} fill="none" />}
    </g>
  );
}

/** SVG for one strum slot: down/up arrow, chuck ✕, bass note, or ghost rest. Accent adds a ">" mark. */
export function StrokeGlyph({ stroke, ghost, className = '' }: StrokeGlyphProps): React.JSX.Element {
  const width = stroke.accent ? 4.5 : 3;
  return (
    <svg viewBox="0 0 24 46" className={`${STROKE_COLOR[stroke.kind]} ${className}`} aria-hidden="true" stroke="currentColor" fill="none">
      {stroke.accent && <polyline points="7,1 17,4.5 7,8" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />}
      {stroke.kind === 'down' && <Arrow dir="down" width={width} />}
      {stroke.kind === 'up' && <Arrow dir="up" width={width} />}
      {stroke.kind === 'rest' && <Arrow dir={ghost} width={2} dashed />}
      {stroke.kind === 'mute' && (
        <g strokeWidth={width} strokeLinecap="round">
          <line x1="5" y1="20" x2="19" y2="34" />
          <line x1="19" y1="20" x2="5" y2="34" />
        </g>
      )}
      {stroke.kind === 'bass' && (
        <g>
          <line x1="17" y1="12" x2="17" y2="35" strokeWidth="2.4" strokeLinecap="round" />
          <ellipse cx="11.5" cy="36" rx="6.5" ry="5" fill="currentColor" stroke="none" transform="rotate(-20 11.5 36)" />
        </g>
      )}
    </svg>
  );
}
