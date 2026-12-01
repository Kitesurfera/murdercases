import { useMemo } from 'react';
import { useLocal } from '../lib/storage';
import { STRINGS, fmt, type Strings } from './strings';
import type { Lang } from '../game/types';

export function useLang(): Lang {
  return useLocal().profile.lang;
}

export function useT(): { s: Strings; f: typeof fmt; lang: Lang } {
  const lang = useLang();
  return useMemo(() => ({ s: STRINGS[lang] ?? STRINGS.es, f: fmt, lang }), [lang]);
}

export function formatDuration(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const sec = total % 60;
  const mm = String(m).padStart(2, '0');
  const ss = String(sec).padStart(2, '0');
  return h ? `${h}:${mm}:${ss}` : `${mm}:${ss}`;
}
