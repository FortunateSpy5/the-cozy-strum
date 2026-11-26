import React from 'react';
import { Gauge } from 'lucide-react';
import type { SongMetadata } from '../../lib/types';
import { StrumChip } from '../strum/StrumChip';

/** Tuning / capo / BPM / strum chips plus the desktop Report link under the song title. */
interface SongSpecStripProps {
  metadata: SongMetadata;
  reportId: string;
  /** Opens the metronome, where the pattern plays with a playhead. */
  onOpenStrum?: () => void;
}

export function SongSpecStrip({ metadata, reportId, onOpenStrum }: SongSpecStripProps): React.JSX.Element {
  return (
    <div className="flex flex-wrap items-center gap-x-2 gap-y-1 sm:gap-3 text-[11px] sm:text-xs font-mono text-walnut pt-1 border-t border-warm/60">
      <span className="px-2 py-0.5 rounded bg-surface border border-warm"><span className="hidden sm:inline">Tuning: </span>{metadata.tuning}</span>
      {metadata.capo > 0 && (
        <span className="px-2 py-0.5 rounded bg-surface border border-warm font-semibold text-terracotta">
          Capo: Fret {metadata.capo}
        </span>
      )}
      {metadata.timeSignature && metadata.timeSignature !== '4/4' && (
        <span className="px-2 py-0.5 rounded bg-surface border border-warm">{metadata.timeSignature}</span>
      )}
      {metadata.bpm && (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-surface border border-warm">
          <Gauge className="w-3 h-3" aria-hidden="true" />
          {metadata.bpm} BPM
        </span>
      )}
      {metadata.strummingPattern && (
        <StrumChip pattern={metadata.strummingPattern} timeSignature={metadata.timeSignature} onOpen={onOpenStrum} />
      )}
      <a
        href={`/dmca?tabId=${encodeURIComponent(reportId)}&title=${encodeURIComponent(metadata.title)}`}
        className="ml-auto min-h-[44px] hidden sm:inline-flex items-center px-2.5 py-1 text-xs text-walnut hover:text-terracotta underline decoration-dotted transition-colors rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-terracotta"
        title="Report copyright infringement or request DMCA removal"
        aria-label={`Report copyright infringement or request DMCA removal for ${metadata.title}`}
      >
        Report / DMCA
      </a>
    </div>
  );
}
