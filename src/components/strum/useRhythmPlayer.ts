import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { StrumPattern } from '../../lib/music/strumPattern';
import { playbackLayout, type Meter } from '../../lib/music/strumGrid';
import { RhythmEngine, type RhythmTick } from '../../lib/audio/rhythmEngine';

interface RhythmPlayerOptions {
  bpm: number;
  meter: Meter;
  pattern: StrumPattern | null;
  click: boolean;
  strum: boolean;
  volume: number;
}

export interface RhythmPlayer {
  playing: boolean;
  tick: RhythmTick | null;
  toggle: () => void;
  stop: () => void;
  beatsPerBar: number;
}

/**
 * Drives a RhythmEngine from React state. The AudioContext is created on the
 * first play (browsers only allow audio after a user gesture).
 */
export function useRhythmPlayer({ bpm, meter, pattern, click, strum, volume }: RhythmPlayerOptions): RhythmPlayer {
  const engineRef = useRef<RhythmEngine | null>(null);
  const [playing, setPlaying] = useState(false);
  const [tick, setTick] = useState<RhythmTick | null>(null);
  const layout = useMemo(() => playbackLayout(pattern?.bars ?? null, meter), [pattern, meter]);

  const config = useMemo(
    () => ({ bpm, ...layout, click, strum: strum && layout.strokes.length > 0, volume }),
    [bpm, layout, click, strum, volume]
  );
  const configRef = useRef(config);
  configRef.current = config;

  useEffect(() => {
    engineRef.current?.configure(config);
  }, [config]);

  useEffect(() => () => engineRef.current?.dispose(), []);

  const stop = useCallback(() => {
    engineRef.current?.stop();
    setPlaying(false);
    setTick(null);
  }, []);

  const toggle = useCallback(() => {
    engineRef.current ??= new RhythmEngine(setTick);
    const engine = engineRef.current;
    engine.configure(configRef.current);
    try {
      const running = engine.toggle();
      setPlaying(running);
      if (!running) setTick(null);
    } catch {
      setPlaying(false);
    }
  }, []);

  return { playing, tick, toggle, stop, beatsPerBar: layout.beatsPerBar };
}
