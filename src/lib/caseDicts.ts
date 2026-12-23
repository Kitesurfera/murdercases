// Carga, por idioma y bajo demanda, los diccionarios con las traducciones de los casos escritos a mano
// (src/game/cases/i18n/<idioma>/index.ts) y sus titulares para la tele. Cada idioma es un fragmento aparte: solo se descarga el tuyo.
import { useEffect, useState } from 'react';
import { onDicts, registerDicts, type Dict } from '../game/i18n';
import { registerHeadlines, type Heads } from '../game/cases/headlines/index';
import type { Lang } from '../game/types';

const mods = import.meta.glob<{ default: Record<string, Dict>; heads: Heads }>('../game/cases/i18n/*/index.ts');
const loading = new Map<Lang, Promise<void>>();

export function ensureCaseLang(lang: Lang): Promise<void> {
  const known = loading.get(lang);
  if (known) return known;
  const load = Object.entries(mods).find(([path]) => path.includes(`/i18n/${lang}/`))?.[1];
  const p: Promise<void> = load
    ? load().then(
        (m) => {
          registerHeadlines(lang, m.heads);
          registerDicts(lang, m.default);
        },
        () => void loading.delete(lang),
      )
    : Promise.resolve();
  loading.set(lang, p);
  return p;
}

/** Carga el idioma activo y devuelve una versión que cambia cuando llegan traducciones nuevas. */
export function useCaseDicts(lang: Lang): number {
  const [v, setV] = useState(0);
  useEffect(() => onDicts(() => setV((n) => n + 1)), []);
  useEffect(() => {
    ensureCaseLang(lang);
  }, [lang]);
  return v;
}
