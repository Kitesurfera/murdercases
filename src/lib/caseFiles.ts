// Los casos escritos, cada uno en su archivo: se carga el de la sala (o el de la ficha que se abre), con su traducción, y no
// los 39. Mientras tanto, las listas usan la ficha de portada (game/cases/cards).
import { useSyncExternalStore } from 'react';
import { buildCase, hasCase, registerCase, BUILTIN_IDS } from '../game/caseBook';
import type { Card, Cards } from '../game/cases/cards/card';
import es from '../game/cases/cards/es';
import { registerDicts, type Dict } from '../game/i18n';
import type { Case, CaseRef, Lang } from '../game/types';

const files = import.meta.glob<Record<string, (lang: Lang) => Case>>(['../game/cases/*.ts', '!../game/cases/{report,strikes}.ts']);
const dicts = import.meta.glob<{ default: Dict }>(['../game/cases/i18n/*/*.ts', '!../game/cases/i18n/*/index.ts']);
/** «jaque-mate» → «jaqueMate», «sala-12» → «sala12». */
const camel = (id: string) => id.replace(/-(.)/g, (_, x: string) => x.toUpperCase());

const cards: Partial<Record<Lang, Cards>> = { es };
export function registerCards(lang: Lang, c: Cards) {
  cards[lang] = c;
}

const done = new Set<string>();
const loading = new Map<string, Promise<void>>();
const listeners = new Set<() => void>();
let version = 0;

/** ¿Se puede montar ya este caso en este idioma? */
export const caseReady = (ref: CaseRef, lang: Lang) => !!ref.gen || !files[`../game/cases/${camel(ref.id)}.ts`] || (hasCase(ref.id) && done.has(`${ref.id}|${lang}`));

export function ensureCase(ref: CaseRef, lang: Lang): Promise<void> {
  if (caseReady(ref, lang)) return Promise.resolve();
  const key = `${ref.id}|${lang}`;
  const known = loading.get(key);
  if (known) return known;
  const dict = dicts[`../game/cases/i18n/${lang}/${ref.id}.ts`];
  const p = Promise.all([files[`../game/cases/${camel(ref.id)}.ts`](), dict?.()]).then(
    ([m, d]) => {
      registerCase(ref.id, m[camel(ref.id)]);
      if (d) registerDicts(lang, { [ref.id]: d.default });
      done.add(key);
      version++;
      listeners.forEach((l) => l());
    },
  );
  loading.set(key, p);
  // Sin red: se vuelve a probar la próxima vez que haga falta.
  p.catch(() => loading.delete(key));
  return p;
}

/** Todos, en segundo plano. */
export const ensureAllCases = (lang: Lang) => Promise.allSettled(BUILTIN_IDS.map((id) => ensureCase({ id }, lang)));

/** Vuelve a pintar cuando llega un caso. */
export function useCaseFiles(): number {
  return useSyncExternalStore(
    (l) => (listeners.add(l), () => void listeners.delete(l)),
    () => version,
  );
}

const light = new Map<string, Case>();
/** El caso si ya está; si no, su ficha de portada (sin sospechosos, tareas ni pistas): para listas y rótulos. */
export function cardCase(ref: CaseRef, lang: Lang): Case | undefined {
  if (caseReady(ref, lang)) return buildCase(ref, lang);
  const card: Card | undefined = cards[lang]?.[ref.id] ?? es[ref.id];
  if (!card) return undefined;
  const key = `${ref.id}|${cards[lang] ? lang : 'es'}`;
  let c = light.get(key);
  if (!c) light.set(key, (c = { ...card, id: ref.id, intro: [], suspects: [], tasks: [], clues: {}, methods: [], motives: [] } as unknown as Case));
  return c;
}
