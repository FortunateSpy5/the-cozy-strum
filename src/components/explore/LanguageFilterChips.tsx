import React from 'react';
import { Languages } from 'lucide-react';
import { SONG_LANGUAGES, LANGUAGE_LABELS, toLanguageCode, type SongLanguage, type LanguageCode } from '../../lib/language';

interface LanguageFilterChipsProps {
  value: SongLanguage | 'all';
  counts: Record<LanguageCode, number>;
  total: number;
  onChange: (value: SongLanguage | 'all') => void;
}

/** Top-level language browse chips with song counts. */
export function LanguageFilterChips({ value, counts, total, onChange }: LanguageFilterChipsProps): React.JSX.Element {
  const options: { id: SongLanguage | 'all'; label: string; count: number }[] = [
    { id: 'all', label: 'All languages', count: total },
    ...SONG_LANGUAGES.map((lang) => ({ id: lang, label: LANGUAGE_LABELS[lang], count: counts[toLanguageCode(lang)] })),
  ];

  return (
    <div role="group" aria-label="Filter by language" className="flex items-center gap-1.5 overflow-x-auto scrollbar-none -mx-1 px-1 py-0.5">
      <Languages className="w-4 h-4 text-terracotta shrink-0 mr-0.5" aria-hidden="true" />
      {options.map((opt) => {
        const active = value === opt.id;
        return (
          <button
            key={opt.id}
            type="button"
            aria-pressed={active}
            onClick={() => onChange(opt.id)}
            className={`min-h-[44px] px-3.5 py-2 rounded-full text-xs font-medium whitespace-nowrap inline-flex items-center gap-1.5 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-terracotta ${
              active ? 'bg-terracotta text-white font-semibold shadow-xs' : 'bg-surface text-walnut hover:text-espresso border border-warm'
            }`}
          >
            <span>{opt.label}</span>
            <span className={`font-mono text-[10px] ${active ? 'text-white/80' : 'text-walnut/70'}`}>{opt.count}</span>
          </button>
        );
      })}
    </div>
  );
}
