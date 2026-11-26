/**
 * Strumming pattern notation (pure).
 *
 * Stored as one canonical, human-readable string in `strummingPattern`, e.g.
 *   "D - D U - U D U"                         one bar
 *   ">D - D U - U D U | D - D U - U X U"      two bars, accent on beat 1, a chuck
 *   "Verse: D - D U - U D U; Chorus: D D D D" named patterns for song sections
 *
 * Slot tokens: D down, U up, X muted chuck, B bass note (thumb), - rest (the hand
 * keeps moving but misses the strings). `>` before a stroke accents it. The parser
 * also accepts loose input (lowercase, arrows ↓ ↑, commas, "DDUUDU") and always
 * serializes back to the canonical spaced form.
 */

export type StrokeKind = 'down' | 'up' | 'mute' | 'bass' | 'rest';

export interface StrumStroke {
  kind: StrokeKind;
  accent: boolean;
}

export interface StrumPattern {
  /** Optional section name, e.g. "Verse". */
  label?: string;
  bars: StrumStroke[][];
}

export type StrumParseResult = { ok: true; patterns: StrumPattern[] } | { ok: false; error: string };

export const MAX_PATTERNS = 4;
export const MAX_BARS = 4;
export const MAX_SLOTS_PER_BAR = 32;
export const MAX_LABEL_LENGTH = 20;
export const MAX_STORED_LENGTH = 400;

const TOKEN_OF: Record<StrokeKind, string> = { down: 'D', up: 'U', mute: 'X', bass: 'B', rest: '-' };

const KIND_OF_CHAR: Record<string, StrokeKind> = {
  d: 'down', '↓': 'down', v: 'down',
  u: 'up', '↑': 'up', '^': 'up',
  x: 'mute', '*': 'mute',
  b: 'bass', t: 'bass',
  '-': 'rest', '.': 'rest', _: 'rest', '·': 'rest',
};

export const REST: StrumStroke = { kind: 'rest', accent: false };

export function stroke(kind: StrokeKind, accent = false): StrumStroke {
  return { kind, accent: kind === 'rest' ? false : accent };
}

function parseBar(text: string): { strokes: StrumStroke[] } | { error: string } {
  const strokes: StrumStroke[] = [];
  let pendingAccent = false;
  for (const ch of text) {
    if (/[\s,]/.test(ch)) continue;
    if (ch === '>' || ch === '!') {
      // `>` binds to the next stroke; `!` (or a trailing `>`) to the previous one.
      if (ch === '!') {
        const prev = strokes[strokes.length - 1];
        if (prev && prev.kind !== 'rest') prev.accent = true;
      } else pendingAccent = true;
      continue;
    }
    const kind = KIND_OF_CHAR[ch.toLowerCase()];
    if (!kind) return { error: `Unknown symbol "${ch}". Use D, U, X, B, - and >.` };
    strokes.push(stroke(kind, pendingAccent));
    pendingAccent = false;
  }
  if (pendingAccent) {
    const prev = strokes[strokes.length - 1];
    if (prev && prev.kind !== 'rest') prev.accent = true;
  }
  if (strokes.length > MAX_SLOTS_PER_BAR) return { error: `A bar can hold at most ${MAX_SLOTS_PER_BAR} slots.` };
  return { strokes };
}

function parseSection(text: string): StrumPattern | { error: string } | null {
  let body = text.trim();
  let label: string | undefined;
  const colon = body.indexOf(':');
  if (colon >= 0) {
    label = body.slice(0, colon).trim().slice(0, MAX_LABEL_LENGTH) || undefined;
    body = body.slice(colon + 1).trim();
  }
  if (!body) return label ? { error: `"${label}" has no strokes.` } : null;
  const bars: StrumStroke[][] = [];
  for (const barText of body.split('|')) {
    if (!barText.trim()) continue;
    const parsed = parseBar(barText);
    if ('error' in parsed) return parsed;
    if (parsed.strokes.length) bars.push(parsed.strokes);
  }
  if (!bars.length) return null;
  if (bars.length > MAX_BARS) return { error: `A pattern can have at most ${MAX_BARS} bars.` };
  if (!bars.some((bar) => bar.some((s) => s.kind !== 'rest'))) return { error: 'The pattern only has rests.' };
  return label ? { label, bars } : { bars };
}

/** Parses loose or canonical notation. An empty string parses to zero patterns. */
export function parseStrumPattern(raw: string | undefined | null): StrumParseResult {
  const patterns: StrumPattern[] = [];
  for (const section of (raw ?? '').split(/[;\n]/)) {
    const parsed = parseSection(section);
    if (!parsed) continue;
    if ('error' in parsed) return { ok: false, error: parsed.error };
    patterns.push(parsed);
  }
  if (patterns.length > MAX_PATTERNS) return { ok: false, error: `Add at most ${MAX_PATTERNS} patterns.` };
  return { ok: true, patterns };
}

export function strokeToken(s: StrumStroke): string {
  return `${s.accent ? '>' : ''}${TOKEN_OF[s.kind]}`;
}

/** Canonical storage form. */
export function serializeStrumPatterns(patterns: StrumPattern[]): string {
  return patterns
    .map((p) => {
      const label = p.label?.replace(/[:;|]/g, '').trim();
      const body = p.bars.map((bar) => bar.map(strokeToken).join(' ')).join(' | ');
      return label ? `${label}: ${body}` : body;
    })
    .join('; ');
}

/**
 * Canonical form of a user-supplied pattern for storage: `undefined` when empty,
 * `null` when it cannot be parsed (callers decide whether to reject or keep raw).
 */
export function canonicalStrumPattern(raw: string | undefined | null): string | undefined | null {
  const parsed = parseStrumPattern(raw);
  if (!parsed.ok) return null;
  if (!parsed.patterns.length) return undefined;
  const out = serializeStrumPatterns(parsed.patterns);
  return out.length <= MAX_STORED_LENGTH ? out : null;
}

const SPOKEN: Record<StrokeKind, string> = { down: 'down', up: 'up', mute: 'chuck', bass: 'bass', rest: 'rest' };

/** Screen-reader description, e.g. "down, rest, down, up (accent on 1)". */
export function describeStrumPattern(p: StrumPattern): string {
  const bars = p.bars.map((bar) => bar.map((s) => (s.accent ? `accented ${SPOKEN[s.kind]}` : SPOKEN[s.kind])).join(', '));
  const body = bars.length > 1 ? bars.map((b, i) => `bar ${i + 1}: ${b}`).join('; ') : bars[0] ?? '';
  return p.label ? `${p.label}: ${body}` : body;
}
