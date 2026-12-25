// Fase 62: la calle de la llegada y de la detención, decidida a partir del caso (sin three ni DOM). Vale para cualquier
// caso, también los que se generen en el futuro: la fachada sale del lugar, y la hora, el tiempo y la época, del caso.
import { placeOf } from '../game/places';
import type { Case, Lang } from '../game/types';
import { type Era, era } from './era';
import { type Sky, caseSky, skyOf } from './sky';

/** Tipos de fachada. */
export type FrontId = 'grand' | 'station' | 'theatre' | 'stone' | 'manor' | 'chalet' | 'works' | 'modern' | 'shop' | 'gate';
/** Lo que asoma detrás de la verja o a los lados. */
export type BackId = 'city' | 'trees' | 'sea' | 'lighthouse' | 'tents' | 'mountains';

export interface StreetSpec {
  front: FrontId;
  back: BackId;
  /** El rótulo de la fachada (el nombre del sitio), si es corto. */
  sign?: string;
  sky: Sky;
  era: Era;
  seed: number;
  /** Nieve en el suelo y en los tejados. */
  snow: boolean;
}

/** Por caso, cuando el lugar no basta (una bodega y un bar comparten el mismo sótano). */
const BY_CASE: Record<string, FrontId> = {
  'chef-cocina': 'shop',
  'belenista-1': 'shop',
  'relojero-5': 'shop',
  'cupido-1': 'shop',
  'codigo-medianoche': 'modern',
  'belenista-3': 'modern',
  'cupido-2': 'modern',
  'cupido-3': 'stone',
  'relojero-2': 'stone',
  'europa-1': 'station',
  'europa-2': 'station',
  'europa-4': 'chalet',
  'barcelona-1': 'grand',
  'barcelona-3': 'theatre',
  'compana-3': 'works',
};
const BY_PLACE: Record<string, FrontId> = {
  train: 'station',
  cellar: 'stone',
  theatre: 'theatre',
  study: 'manor',
  lodge: 'chalet',
  museum: 'grand',
  works: 'works',
  plant: 'works',
  salon: 'manor',
  set: 'works',
  deck: 'gate',
  terrace: 'manor',
  plaza: 'gate',
  shore: 'gate',
};

const MAX_SIGN = 32;
/** El nombre del sitio, sin la ciudad ni el detalle: lo que pondría en la fachada. */
export function signOf(place: string): string | undefined {
  const t = place.split(/\s*[,(·–:]\s*/)[0].trim();
  return t && t.length <= MAX_SIGN ? t.toLocaleUpperCase() : undefined;
}

/** Un número estable a partir del caso: la misma calle siempre. */
function seedOf(c: Pick<Case, 'id'>): number {
  let h = 2166136261;
  for (const x of c.id) h = Math.imul(h ^ x.charCodeAt(0), 16777619);
  return (h >>> 0) % 2147483646 || 1;
}

export function streetOf(c: Case): StreetSpec {
  const p = placeOf(c);
  const e = era(c.id);
  const seed = seedOf(c);
  const sky = skyOf(caseSky(c, e), c.ambience, seed);
  const front = BY_CASE[c.id] ?? (p ? (BY_PLACE[p.id] ?? 'manor') : 'modern');
  const back: BackId =
    p?.v === 'lantern' ? 'lighthouse' : p?.v === 'tent' ? 'tents' : p?.id === 'shore' || p?.v === 'yacht' ? 'sea' : sky.view === 'snow' || front === 'chalet' ? 'mountains' : sky.view === 'country' || front === 'gate' ? 'trees' : 'city';
  // Un tren no tiene fachada: se sale por una estación cualquiera, sin rótulo.
  const sign = p?.id === 'train' || c.id === 'europa-4' ? undefined : signOf(c.place);
  return { front, back, sign, sky, era: e, seed, snow: sky.snow };
}

/** Lo que pone en el coche y en la cinta. */
export const POLICE: Record<Lang, [car: string, tape: string]> = {
  es: ['POLICÍA', 'NO PASAR'],
  en: ['POLICE', 'DO NOT CROSS'],
  fr: ['POLICE', 'NE PAS FRANCHIR'],
  pt: ['POLÍCIA', 'NÃO PASSAR'],
  it: ['POLIZIA', 'NON OLTREPASSARE'],
  de: ['POLIZEI', 'KEIN ZUTRITT'],
};

/** La foto fija de la calle, para las teles en modo ligero o sin gráfica (`tools/street/stills.mjs` las hace todas):
 *  una por caso escrito; en los generados, una por lugar y momento del día. */
export function stillOf(c: Case): string {
  if (!/^gen/.test(c.id)) return c.id;
  const p = placeOf(c);
  const sp = streetOf(c);
  return ['gen', p?.id ?? 'room', p?.v, sp.sky.phase].filter(Boolean).join('-');
}
