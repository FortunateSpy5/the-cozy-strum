import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { parseStrumPattern, MAX_PATTERNS, type StrumPattern } from '../../lib/music/strumPattern';
import { parseTimeSignature } from '../../lib/music/strumGrid';
import { blankPattern, serializeForStorage, withMeter } from '../../lib/music/strumEdit';

export interface StrumFieldUpdates {
  strummingPattern?: string;
  timeSignature?: string;
}

function parsePatterns(value: string | undefined): StrumPattern[] {
  const parsed = parseStrumPattern(value);
  return parsed.ok ? parsed.patterns : [];
}

/**
 * Editor state for the strumming field. The grid, the text box and presets all
 * edit the same pattern list; only the canonical string is emitted to the form.
 */
export function useStrumEditorState(value: string | undefined, timeSignature: string | undefined, onChange: (u: StrumFieldUpdates) => void) {
  const meter = useMemo(() => parseTimeSignature(timeSignature), [timeSignature]);
  const [patterns, setPatterns] = useState<StrumPattern[]>(() => parsePatterns(value));
  const [focused, setFocused] = useState(0);
  const [draft, setDraft] = useState(value ?? '');
  const [error, setError] = useState<string | null>(() => (value && !parseStrumPattern(value).ok ? 'Saved pattern is not in strum notation.' : null));
  const emitted = useRef(value);

  // The form can replace the value (loading a saved tab, reset after submit).
  useEffect(() => {
    if (value === emitted.current) return;
    emitted.current = value;
    setPatterns(parsePatterns(value));
    setDraft(value ?? '');
    setError(null);
    setFocused(0);
  }, [value]);

  const commit = useCallback(
    (next: StrumPattern[], extra: StrumFieldUpdates = {}, syncDraft = true) => {
      setPatterns(next);
      const out = serializeForStorage(next);
      emitted.current = out;
      if (syncDraft) setDraft(out ?? '');
      setError(null);
      onChange({ strummingPattern: out, ...extra });
    },
    [onChange]
  );

  const updatePattern = (index: number, next: StrumPattern) => commit(patterns.map((p, i) => (i === index ? next : p)));

  const removePattern = (index: number) => {
    commit(patterns.filter((_, i) => i !== index));
    setFocused(0);
  };

  const addPattern = () => {
    if (patterns.length >= MAX_PATTERNS) return;
    const next = [...patterns, blankPattern(meter)];
    commit(next);
    setFocused(next.length - 1);
  };

  const applyPreset = (preset: string) => {
    const parsed = parsePatterns(preset)[0];
    if (!parsed) return;
    if (!patterns.length) return commit([parsed]);
    const target = Math.min(focused, patterns.length - 1);
    commit(patterns.map((p, i) => (i === target ? { ...parsed, label: p.label } : p)));
  };

  const changeMeter = (ts: string) => {
    const to = parseTimeSignature(ts);
    commit(patterns.map((p) => withMeter(p, meter, to)), { timeSignature: ts });
  };

  const typeText = (text: string) => {
    setDraft(text);
    const parsed = parseStrumPattern(text);
    if (!parsed.ok) return setError(parsed.error);
    commit(parsed.patterns, {}, false);
  };

  const tidyText = () => {
    if (!error) setDraft(serializeForStorage(patterns) ?? '');
  };

  return { meter, patterns, focused, setFocused, draft, error, updatePattern, removePattern, addPattern, applyPreset, changeMeter, typeText, tidyText };
}
