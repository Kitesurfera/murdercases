import { useMemo } from 'react';
import { useLocal } from '../lib/storage';
import { STRINGS, fmt, type Strings } from './strings';
import type { Lang } from '../game/types';

export function useLang(): Lang {
  return useLocal().profile.lang;
}

/** El idioma de unos textos (para lo que tiene los suyos aparte). */
export const langOf = (s: Strings): Lang => (Object.keys(STRINGS) as Lang[]).find((k) => STRINGS[k] === s) ?? 'es';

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

export type CampaignStrings = Strings['campaigns']['relojero'];

/** Textos propios de una campaña (nombre, expediente…). */
export function campaignText(s: Strings, id: string): CampaignStrings {
  return (s.campaigns as Record<string, CampaignStrings>)[id] ?? s.campaigns.relojero;
}

const LOCALES: Record<Lang, string> = { es: 'es-ES', en: 'en-GB', fr: 'fr-FR', pt: 'pt-PT', it: 'it-IT', de: 'de-DE' };

/** «7 de enero», «7 January», «7. Januar»… */
export function formatDay(d: Date, lang: Lang): string {
  return new Intl.DateTimeFormat(LOCALES[lang], { day: 'numeric', month: 'long' }).format(d);
}
