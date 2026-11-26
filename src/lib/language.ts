/** Song languages shown as top-level browse categories. Pure, no DOM/Firebase. */
export const SONG_LANGUAGES = ['english', 'hindi', 'bengali', 'misc'] as const;
export type SongLanguage = typeof SONG_LANGUAGES[number];

/** Compact codes used in `meta/song_directory` entries (key `l`). */
export type LanguageCode = 'en' | 'hi' | 'bn' | 'mx';

export const LANGUAGE_LABELS: Record<SongLanguage, string> = {
  english: 'English',
  hindi: 'Hindi',
  bengali: 'Bengali',
  misc: 'Misc.',
};

const TO_CODE: Record<SongLanguage, LanguageCode> = { english: 'en', hindi: 'hi', bengali: 'bn', misc: 'mx' };
const FROM_CODE: Record<LanguageCode, SongLanguage> = { en: 'english', hi: 'hindi', bn: 'bengali', mx: 'misc' };

export function toLanguageCode(language: SongLanguage): LanguageCode {
  return TO_CODE[language];
}

export function fromLanguageCode(code: string | undefined): SongLanguage | undefined {
  return code && code in FROM_CODE ? FROM_CODE[code as LanguageCode] : undefined;
}

export function isSongLanguage(value: unknown): value is SongLanguage {
  return typeof value === 'string' && (SONG_LANGUAGES as readonly string[]).includes(value);
}

const BENGALI_CATEGORIES = ['Bengali Modern', 'Rabindrasangeet'];
const HINDI_CATEGORIES = ['Bollywood', 'Hindi Indie'];
/** Bengali script, Devanagari, or CJK/kana in the title means it is not an English song. */
const BENGALI_SCRIPT = /[ঀ-৿]/;
const DEVANAGARI_SCRIPT = /[ऀ-ॿ]/;
const OTHER_SCRIPT = /[぀-ヿ一-鿿가-힯Ѐ-ӿ]/;

/**
 * Best-effort language for songs saved before `language` existed:
 * genre categories first, then the title's script, then English.
 */
export function inferLanguage(categories: readonly string[] | undefined, title = ''): SongLanguage {
  const cats = categories ?? [];
  if (cats.some((c) => BENGALI_CATEGORIES.includes(c)) || BENGALI_SCRIPT.test(title)) return 'bengali';
  if (cats.some((c) => HINDI_CATEGORIES.includes(c)) || DEVANAGARI_SCRIPT.test(title)) return 'hindi';
  if (OTHER_SCRIPT.test(title)) return 'misc';
  return 'english';
}

/** The stored language if valid, otherwise an inferred one. */
export function resolveLanguage(
  song: { language?: unknown; categories?: readonly string[]; title?: string }
): SongLanguage {
  return isSongLanguage(song.language) ? song.language : inferLanguage(song.categories, song.title);
}
