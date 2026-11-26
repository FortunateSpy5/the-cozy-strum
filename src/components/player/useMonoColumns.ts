import { useEffect, useRef, useState } from 'react';

const SAMPLE = 'MMMMMMMMMMMMMMMMMMMM'; // 20 monospace glyphs

/**
 * Measures how many monospace characters fit across the referenced element
 * at its current font size. Returns Infinity until measured (so SSR/first paint never wraps).
 */
export function useMonoColumns<T extends HTMLElement>(fontKey: string): [React.RefObject<T | null>, number] {
  const ref = useRef<T | null>(null);
  const [columns, setColumns] = useState(Number.POSITIVE_INFINITY);

  useEffect(() => {
    const el = ref.current;
    if (!el || typeof ResizeObserver === 'undefined') return;

    const probe = document.createElement('span');
    probe.className = 'tab-monospace';
    probe.setAttribute('aria-hidden', 'true');
    probe.style.cssText = 'position:absolute;visibility:hidden;pointer-events:none;';
    probe.textContent = SAMPLE;

    const measure = (): void => {
      const sample = el.querySelector<HTMLElement>('[data-mono-sample]') ?? el;
      probe.style.fontSize = getComputedStyle(sample).fontSize;
      el.appendChild(probe);
      const charWidth = probe.getBoundingClientRect().width / SAMPLE.length;
      el.removeChild(probe);
      if (charWidth > 0) setColumns(Math.floor(el.clientWidth / charWidth));
    };

    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    if (document.fonts) document.fonts.ready.then(measure).catch(() => undefined);
    return () => observer.disconnect();
  }, [fontKey]);

  return [ref, columns];
}
