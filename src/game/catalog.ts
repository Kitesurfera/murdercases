import { sealDoor } from './seal.js';
import type { Case, CaseRef, Difficulty, L, Lang } from './types.js';
import { withHeadlines } from './cases/headlines/index.js';
import { CHAPTER_IDS } from './campaign.js';
import { adaptCase } from './adapt.js';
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
import { belenista1 } from './cases/belenista1.js';
import { belenista2 } from './cases/belenista2.js';
import { belenista3 } from './cases/belenista3.js';
import { belenista4 } from './cases/belenista4.js';
import { cupido1 } from './cases/cupido1.js';
import { compana1 } from './cases/compana1.js';
import { compana2 } from './cases/compana2.js';
import { compana3 } from './cases/compana3.js';
import { compana4 } from './cases/compana4.js';
import { cupido2 } from './cases/cupido2.js';
import { cupido3 } from './cases/cupido3.js';
import { europa1 } from './cases/europa1.js';
import { europa2 } from './cases/europa2.js';
import { europa3 } from './cases/europa3.js';
import { europa4 } from './cases/europa4.js';
import { europa5 } from './cases/europa5.js';
import { barcelona1 } from './cases/barcelona1.js';
import { barcelona2 } from './cases/barcelona2.js';
import { barcelona3 } from './cases/barcelona3.js';
import { barcelona4 } from './cases/barcelona4.js';
import { barcelona5 } from './cases/barcelona5.js';
import { generateCase } from './gen/index.js';
import { dictFor, localizeCase, onDicts } from './i18n.js';
import { withStory } from './story.js';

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
  // Campaña especial de Navidad «El Belenista» (escrita en español; solo se juega en su temporada)
  'belenista-1': belenista1,
  'belenista-2': belenista2,
  'belenista-3': belenista3,
  'belenista-4': belenista4,
  'cupido-1': cupido1,
  'cupido-2': cupido2,
  'cupido-3': cupido3,
  // Campaña especial de Difuntos «La Santa Compaña» (escrita en español; solo se juega en su temporada)
  'compana-1': compana1,
  'compana-2': compana2,
  'compana-3': compana3,
  'compana-4': compana4,
  // Campaña «Europa Express» (escrita en español)
  'europa-1': europa1,
  'europa-2': europa2,
  'europa-3': europa3,
  'europa-4': europa4,
  'europa-5': europa5,
  // Campaña «Barcelona, 1929» (escrita en español)
  'barcelona-1': barcelona1,
  'barcelona-2': barcelona2,
  'barcelona-3': barcelona3,
  'barcelona-4': barcelona4,
  'barcelona-5': barcelona5,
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
  const key = `${ref.id}|${ref.gen ? JSON.stringify(ref.gen) : ''}|${lang}|${ref.lvl ?? ''}`;
  const hit = cache.get(key);
  if (hit) return hit;
  const raw = rawCase(ref, lang);
  if (!raw) return undefined;
  const c = withStory(sealDoor(raw, lang), lang, ref.gen);
  if (cache.size > 64) cache.clear();
  cache.set(key, c);
  return c;
}

/** Casos escritos a mano, en el orden en que aparecen (incluidos los capítulos de la campaña). */
export const BUILTIN_REFS: CaseRef[] = Object.keys(BUILTIN).map((id) => ({ id }));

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
