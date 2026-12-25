// Carga, por idioma y bajo demanda, todo lo que cambia con el idioma menos los casos (src/lib/langs/<idioma>.ts): textos de
// la app, titulares de la tele, generador y portada. El español va siempre dentro. Las traducciones de cada caso llegan
// con el propio caso (ver caseFiles.ts).
import { useEffect, useState } from 'react';
import { registerHeadlines, type Heads } from '../game/cases/headlines/index';
import { registerGenText } from '../game/gen/index';
import type { GenText } from '../game/gen/text/types';
import type { Cards } from '../game/cases/cards/card';
import type { Lang } from '../game/types';
import { LOADED, registerStrings, type Strings } from '../i18n/base';
import { registerCards } from './caseFiles';

const mods = import.meta.glob<{ strings: Strings; genText: GenText; heads: Heads; cards: Cards }>('./langs/*.ts');
const loading = new Map<Lang, Promise<void>>();
const listeners = new Set<() => void>();

export function ensureCaseLang(lang: Lang): Promise<void> {
  const known = loading.get(lang);
  if (known) return known;
  const load = mods[`./langs/${lang}.ts`];
  const p: Promise<void> = load
    ? load().then(
        (m) => {
          registerHeadlines(lang, m.heads);
          registerGenText(lang, m.genText);
          registerCards(lang, m.cards);
          registerStrings(lang, m.strings);
          listeners.forEach((l) => l());
        },
        () => void loading.delete(lang),
      )
    : Promise.resolve();
  loading.set(lang, p);
  return p;
}

/** Carga el idioma activo y devuelve una versión que cambia cuando llega. */
export function useCaseDicts(lang: Lang): number {
  const [v, setV] = useState(0);
  useEffect(() => {
    const l = () => setV((n) => n + 1);
    listeners.add(l);
    return () => void listeners.delete(l);
  }, []);
  useEffect(() => {
    if (!LOADED[lang]) ensureCaseLang(lang);
  }, [lang]);
  return v;
}
