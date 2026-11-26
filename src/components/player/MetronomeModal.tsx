import React, { useMemo, useState } from 'react';
import { Play, Square, X, Plus, Minus, Volume2 } from 'lucide-react';
import { useModalA11y } from '../common/useModalA11y';
import { parseStrumPattern } from '../../lib/music/strumPattern';
import { parseTimeSignature } from '../../lib/music/strumGrid';
import { useRhythmPlayer } from '../strum/useRhythmPlayer';
import { StrumPracticePanel } from '../strum/StrumPracticePanel';

interface MetronomeModalProps {
  initialBpm?: number;
  strummingPattern?: string;
  timeSignature?: string;
  onClose: () => void;
}

const ROUND_BTN =
  'w-11 h-11 min-w-[44px] min-h-[44px] rounded-full bg-canvas border border-warm flex items-center justify-center hover:border-terracotta text-espresso focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-terracotta';

export const MetronomeModal: React.FC<MetronomeModalProps> = ({ initialBpm = 100, strummingPattern, timeSignature, onClose }) => {
  const [bpm, setBpm] = useState(initialBpm);
  const [volume, setVolume] = useState(0.8);
  const [selected, setSelected] = useState(0);
  const [strum, setStrum] = useState(false);
  // Handles focus trap, Tab cycling, backdrop click, and Escape key dismissal
  const dialogRef = useModalA11y({ isOpen: true, onClose });

  const meter = useMemo(() => parseTimeSignature(timeSignature), [timeSignature]);
  const patterns = useMemo(() => {
    const parsed = parseStrumPattern(strummingPattern);
    return parsed.ok ? parsed.patterns : [];
  }, [strummingPattern]);
  const pattern = patterns[selected] ?? patterns[0] ?? null;

  const player = useRhythmPlayer({ bpm, meter, pattern, click: true, strum, volume });
  const activeBeat = player.tick?.beat ?? 0;
  const beatDots = Math.min(player.beatsPerBar, 12);
  const groupStarts = meter.compound ? new Set(Array.from({ length: meter.beats / 3 }, (_, i) => i * 3)) : new Set([0]);

  const clampBpm = (value: number) => setBpm(Math.max(40, Math.min(240, value)));

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="metronome-title"
      ref={dialogRef}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-50 flex items-center justify-center bg-espresso/40 backdrop-blur-xs p-4 [overscroll-behavior:contain]"
    >
      <div className="w-full max-w-md max-h-[calc(100dvh-2rem)] overflow-y-auto rounded-3xl bg-surface border border-warm shadow-2xl p-5 sm:p-6 relative">
        <button
          onClick={onClose}
          type="button"
          aria-label="Close metronome modal"
          className="absolute top-4 right-4 min-w-[44px] min-h-[44px] flex items-center justify-center rounded-full hover:bg-canvas text-walnut transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-terracotta"
        >
          <X className="w-5 h-5" aria-hidden="true" />
        </button>
        <h3 id="metronome-title" className="font-serif text-xl font-bold text-espresso mb-1">Cozy Metronome</h3>
        <p className="text-xs text-walnut mb-5">
          {meter.beats}/{meter.unit} time{pattern ? ' · the playhead follows the strumming pattern' : ''}
        </p>

        <div className="flex items-center justify-center gap-4 mb-4">
          <button onClick={() => clampBpm(bpm - 5)} type="button" aria-label="Decrease BPM by 5" className={ROUND_BTN}>
            <Minus className="w-4 h-4" aria-hidden="true" />
          </button>
          <div className="text-center min-w-[100px]">
            <span className="font-mono text-4xl font-extrabold text-espresso tracking-tight">{bpm}</span>
            <span className="block text-[11px] font-mono text-walnut uppercase">BPM</span>
          </div>
          <button onClick={() => clampBpm(bpm + 5)} type="button" aria-label="Increase BPM by 5" className={ROUND_BTN}>
            <Plus className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <input
          type="range"
          min="40"
          max="240"
          value={bpm}
          aria-label="Metronome tempo slider in beats per minute"
          aria-valuenow={bpm}
          aria-valuemin={40}
          aria-valuemax={240}
          onChange={(e) => clampBpm(Number(e.target.value))}
          className="w-full accent-terracotta mb-5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-terracotta rounded"
        />

        <div
          className="flex justify-center items-center gap-2.5 mb-5"
          role="status"
          aria-label={`Beat indicator: ${player.playing ? `beat ${activeBeat + 1} of ${player.beatsPerBar}` : 'stopped'}`}
        >
          <span className="sr-only">{player.playing ? `Beat ${activeBeat + 1} of ${player.beatsPerBar}` : 'Metronome stopped'}</span>
          {Array.from({ length: beatDots }, (_, b) => (
            <div
              key={`beat-${b}`}
              aria-hidden="true"
              className={`w-3.5 h-3.5 rounded-full transition-[transform,background-color] duration-75 motion-reduce:transition-none ${
                player.playing && activeBeat === b
                  ? groupStarts.has(b) ? 'bg-terracotta scale-125 shadow-md shadow-terracotta/40' : 'bg-amber-500 scale-110'
                  : groupStarts.has(b) ? 'bg-canvas border-2 border-warm' : 'bg-canvas border border-warm'
              }`}
            />
          ))}
        </div>

        {patterns.length > 0 && (
          <div className="mb-5">
            <StrumPracticePanel
              patterns={patterns}
              selected={selected}
              onSelect={setSelected}
              meter={meter}
              activeSlot={player.playing ? player.tick?.slot ?? null : null}
              strum={strum}
              onStrumChange={setStrum}
            />
          </div>
        )}
        {patterns.length === 0 && strummingPattern && (
          <p className="mb-5 p-3 rounded-2xl bg-canvas border border-warm text-center font-mono text-sm text-espresso">{strummingPattern}</p>
        )}

        <div className="flex items-center gap-3 mb-5 px-1">
          <Volume2 className="w-4 h-4 text-walnut shrink-0" aria-hidden="true" />
          <input
            type="range"
            min="0"
            max="1"
            step="0.05"
            value={volume}
            aria-label="Metronome click volume"
            aria-valuenow={Math.round(volume * 100)}
            aria-valuemin={0}
            aria-valuemax={100}
            onChange={(e) => setVolume(parseFloat(e.target.value))}
            className="w-full accent-terracotta focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-terracotta rounded"
            title="Metronome Click Volume"
          />
          <span className="text-[11px] font-mono text-walnut w-8 text-right" aria-hidden="true">
            {Math.round(volume * 100)}%
          </span>
        </div>

        <button
          onClick={player.toggle}
          type="button"
          aria-label={player.playing ? 'Stop metronome' : 'Start metronome'}
          className={`w-full min-h-[44px] py-3 rounded-2xl font-medium text-sm flex items-center justify-center gap-2 transition-colors shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-terracotta focus-visible:ring-offset-2 ${
            player.playing ? 'bg-red-700 text-white hover:bg-red-800' : 'bg-terracotta text-white hover:opacity-90'
          }`}
        >
          {player.playing ? <Square className="w-4 h-4 fill-white" aria-hidden="true" /> : <Play className="w-4 h-4 fill-white" aria-hidden="true" />}
          <span>{player.playing ? 'Stop Metronome' : 'Start Metronome'}</span>
        </button>
      </div>
    </div>
  );
};
