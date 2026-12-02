import type { Case, CaseRef, Difficulty, L, Lang } from './types.js';
import { ascensor7 } from './cases/ascensor7.js';
import { carnaval } from './cases/carnaval.js';
import { chefCocina } from './cases/chefCocina.js';
import { codigoMedianoche } from './cases/codigoMedianoche.js';
import { vhs1987 } from './cases/vhs1987.js';
import { ultimoTren } from './cases/ultimoTren.js';
import { jaqueMate } from './cases/jaqueMate.js';
import { vientoLevante } from './cases/vientoLevante.js';
import { ventisca } from './cases/ventisca.js';
import { funcionContinuar } from './cases/funcionContinuar.js';
import { puntaNegra } from './cases/puntaNegra.js';
import { sala12 } from './cases/sala12.js';
import { ultimoBrindis } from './cases/ultimoBrindis.js';
import { relojero1 } from './cases/relojero1.js';
import { relojero2 } from './cases/relojero2.js';
import { relojero3 } from './cases/relojero3.js';
import { relojero4 } from './cases/relojero4.js';
import { relojero5 } from './cases/relojero5.js';
import { generateCase } from './gen/index.js';
import { dictFor, localizeCase, onDicts } from './i18n.js';

const BUILTIN: Record<string, (lang: Lang) => Case> = {
  'ascensor-7': ascensor7,
  'ultimo-brindis': ultimoBrindis,
  'chef-cocina': chefCocina,
  'funcion-continuar': funcionContinuar,
  'sala-12': sala12,
  carnaval,
  'punta-negra': puntaNegra,
  'codigo-medianoche': codigoMedianoche,
  'vhs-1987': vhs1987,
  // Escritos en español; los demás idiomas, con diccionario (src/game/cases/i18n)
  'ultimo-tren': ultimoTren,
  'jaque-mate': jaqueMate,
  'viento-levante': vientoLevante,
  ventisca: ventisca,
  // Campaña «La firma del Relojero» (escrita en español)
  'relojero-1': relojero1,
  'relojero-2': relojero2,
  'relojero-3': relojero3,
  'relojero-4': relojero4,
  'relojero-5': relojero5,
};

/** Idiomas que cada caso trae escritos en su propio archivo (el resto sale de los diccionarios). */
const NATIVE: Record<string, readonly Lang[]> = {
  'ultimo-tren': ['es'],
  'jaque-mate': ['es'],
  'viento-levante': ['es'],
  ventisca: ['es'],
  'relojero-1': ['es'],
  'relojero-2': ['es'],
  'relojero-3': ['es'],
  'relojero-4': ['es'],
  'relojero-5': ['es'],
};
const NATIVE_DEFAULT: readonly Lang[] = ['es', 'en', 'fr', 'pt'];

const cache = new Map<string, Case>();
// Si llegan diccionarios nuevos (el cliente los carga por idioma), los casos se vuelven a construir.
onDicts(() => cache.clear());

function builtin(id: string, lang: Lang): Case {
  const make = BUILTIN[id];
  if ((NATIVE[id] ?? NATIVE_DEFAULT).includes(lang)) return make(lang);
  const base = make('es');
  const dict = dictFor(lang, id);
  // Sin traducción a este idioma (todavía): se juega en español y la ficha lo avisa.
  return dict ? localizeCase(base, dict) : { ...base, onlyLang: 'es' };
}

/** ¿Está este caso traducido (o escrito) en este idioma? */
export function caseHasLang(id: string, lang: Lang): boolean {
  return (NATIVE[id] ?? NATIVE_DEFAULT).includes(lang) || !!dictFor(lang, id);
}

export function buildCase(ref: CaseRef, lang: Lang): Case | undefined {
  const key = `${ref.id}|${ref.gen ? JSON.stringify(ref.gen) : ''}|${lang}`;
  const hit = cache.get(key);
  if (hit) return hit;
  let c: Case | undefined;
  if (ref.gen) c = generateCase(ref.gen, lang);
  else if (BUILTIN[ref.id]) c = builtin(ref.id, lang);
  if (c) {
    if (cache.size > 64) cache.clear();
    cache.set(key, c);
  }
  return c;
}

/** Casos escritos a mano, en el orden en que aparecen (incluidos los capítulos de la campaña). */
export const BUILTIN_REFS: CaseRef[] = Object.keys(BUILTIN).map((id) => ({ id }));

/** Campaña «La firma del Relojero»: capítulos en orden. Se juegan desde su sección, no desde la lista de casos. */
export const CAMPAIGN = { id: 'relojero', chapters: ['relojero-1', 'relojero-2', 'relojero-3', 'relojero-4', 'relojero-5'] } as const;
export const CAMPAIGN_REFS: CaseRef[] = CAMPAIGN.chapters.map((id) => ({ id }));

/** Casos sueltos de la lista «Casos disponibles» (sin los capítulos de la campaña). */
export const CATALOG_REFS: CaseRef[] = BUILTIN_REFS.filter((r) => !(CAMPAIGN.chapters as readonly string[]).includes(r.id));

export interface UpcomingCase {
  id: string;
  emoji: string;
  difficulty: Difficulty;
  minutes: number;
  title: L;
  tagline: L;
}

/** Casos escritos a mano que llegarán en la fase de contenido. */
export const UPCOMING: UpcomingCase[] = [];
