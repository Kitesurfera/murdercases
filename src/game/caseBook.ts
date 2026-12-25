import { withHome } from './home.js';
import { sealDoor } from './seal.js';
import type { Case, CaseRef, Difficulty, L, Lang } from './types.js';
import { withHeadlines } from './cases/headlines/index.js';
import { CHAPTER_IDS } from './campaign.js';
import { adaptCase } from './adapt.js';
import { generateCase } from './gen/index.js';
import { dictFor, localizeCase, onDicts } from './i18n.js';
import { withStory } from './story.js';
import { withCall } from './call.js';

/**
 * Los casos escritos a mano. En el servidor y en las pruebas están todos (`catalog.ts`); en el móvil, cada uno se carga
 * cuando hace falta (`lib/caseFiles.ts`) y hasta entonces `buildCase` no lo da.
 */
const BUILTIN: Record<string, (lang: Lang) => Case> = {};
export function registerCase(id: string, make: (lang: Lang) => Case) {
  BUILTIN[id] = make;
}
export const hasCase = (id: string) => !!BUILTIN[id];

/** Todos, en el orden en que aparecen. */
export const BUILTIN_IDS = [
  'ascensor-7',
  'ultimo-brindis',
  'chef-cocina',
  'funcion-continuar',
  'sala-12',
  'carnaval',
  'punta-negra',
  'codigo-medianoche',
  'vhs-1987',
  'ultimo-tren',
  'jaque-mate',
  'viento-levante',
  'ventisca',
  'relojero-1',
  'relojero-2',
  'relojero-3',
  'relojero-4',
  'relojero-5',
  'belenista-1',
  'belenista-2',
  'belenista-3',
  'belenista-4',
  'cupido-1',
  'cupido-2',
  'cupido-3',
  'compana-1',
  'compana-2',
  'compana-3',
  'compana-4',
  'europa-1',
  'europa-2',
  'europa-3',
  'europa-4',
  'europa-5',
  'barcelona-1',
  'barcelona-2',
  'barcelona-3',
  'barcelona-4',
  'barcelona-5',
] as const;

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
  'belenista-1': ['es'],
  'belenista-2': ['es'],
  'belenista-3': ['es'],
  'belenista-4': ['es'],
  'cupido-1': ['es'],
  'cupido-2': ['es'],
  'cupido-3': ['es'],
  'compana-1': ['es'],
  'compana-2': ['es'],
  'compana-3': ['es'],
  'compana-4': ['es'],
  'europa-1': ['es'],
  'europa-2': ['es'],
  'europa-3': ['es'],
  'europa-4': ['es'],
  'europa-5': ['es'],
  'barcelona-1': ['es'],
  'barcelona-2': ['es'],
  'barcelona-3': ['es'],
  'barcelona-4': ['es'],
  'barcelona-5': ['es'],
};
const NATIVE_DEFAULT: readonly Lang[] = ['es', 'en', 'fr', 'pt'];

const cache = new Map<string, Case>();
// Si llegan diccionarios nuevos (el cliente los carga por idioma), los casos se vuelven a construir.
onDicts(() => cache.clear());

function builtin(id: string, lang: Lang): Case {
  const make = BUILTIN[id];
  // Los titulares de la tele (fase 47) van aparte y se añaden en el idioma en que se juega.
  if ((NATIVE[id] ?? NATIVE_DEFAULT).includes(lang)) return withHeadlines(make(lang), id, lang);
  const dict = dictFor(lang, id);
  // Sin traducción a este idioma (todavía): se juega en español y la ficha lo avisa.
  return dict ? withHeadlines(localizeCase(make('es'), dict), id, lang) : { ...withHeadlines(make('es'), id, 'es'), onlyLang: 'es' };
}

/** ¿Está este caso traducido (o escrito) en este idioma? */
export function caseHasLang(id: string, lang: Lang): boolean {
  return (NATIVE[id] ?? NATIVE_DEFAULT).includes(lang) || !!dictFor(lang, id);
}

/** El caso tal como está escrito, traducido o generado, antes de montarlo para jugar (las pruebas de las traducciones). */
export function rawCase(ref: CaseRef, lang: Lang): Case | undefined {
  if (ref.gen) return generateCase(ref.gen, lang);
  if (!BUILTIN[ref.id]) return undefined;
  const c = builtin(ref.id, lang);
  // Capítulo adaptado al nivel del equipo (campañas adaptativas).
  return ref.lvl ? adaptCase(c, ref.lvl) : c;
}

export function buildCase(ref: CaseRef, lang: Lang): Case | undefined {
  const key = `${ref.id}|${ref.gen ? JSON.stringify(ref.gen) : ''}|${lang}|${ref.lvl ?? ''}|${ref.call ? 'call' : ''}|${ref.home ? 'home' : ''}`;
  const hit = cache.get(key);
  if (hit) return hit;
  const raw = rawCase(ref, lang);
  if (!raw) return undefined;
  const told = withStory(sealDoor(raw, lang), lang, ref.gen);
  const rung = ref.call ? withCall(told, lang, ref) : told;
  const c = ref.home ? withHome(rung, lang, ref) : rung;
  if (cache.size > 64) cache.clear();
  cache.set(key, c);
  return c;
}

/** Casos escritos a mano, en el orden en que aparecen (incluidos los capítulos de la campaña). */
export const BUILTIN_REFS: CaseRef[] = BUILTIN_IDS.map((id) => ({ id }));

/** Casos sueltos de la lista «Casos disponibles». Los capítulos de las campañas se juegan desde su sección (ver campaign.ts). */
export const CATALOG_REFS: CaseRef[] = BUILTIN_REFS.filter((r) => !CHAPTER_IDS.has(r.id));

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
