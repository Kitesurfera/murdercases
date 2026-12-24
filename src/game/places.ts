// Fase 52: el lugar propio de cada crimen. En vez de una habitación cualquiera, la escena 3D es el coche cama, la
// bodega o el escenario del caso, con lo que tienen alrededor. Aquí solo se dice qué lugar toca (sin three ni DOM);
// cómo es cada uno está en ar/places. Un caso sin lugar propio sigue con la habitación de siempre.
import type { Case } from './types.js';

export type PlaceId = 'train' | 'cellar' | 'theatre' | 'study' | 'lodge' | 'museum' | 'works' | 'plant' | 'salon' | 'set' | 'deck' | 'terrace' | 'plaza' | 'shore';

export interface PlaceRef {
  id: PlaceId;
  /** Variante: la obra que se representa, el destino del tren, la piedra de la bodega… */
  v: string;
}

/** Los casos escritos. */
const CASES: Record<string, PlaceRef> = {
  'ultimo-tren': { id: 'train', v: 'galicia' },
  'europa-3': { id: 'train', v: 'venezia' },
  'europa-5': { id: 'train', v: 'istanbul' },
  'ultimo-brindis': { id: 'cellar', v: 'brick' },
  'belenista-1': { id: 'cellar', v: 'brick' },
  'compana-1': { id: 'cellar', v: 'granite' },
  'funcion-continuar': { id: 'theatre', v: 'salon' },
  'barcelona-2': { id: 'theatre', v: 'tosca' },
  carnaval: { id: 'study', v: 'library' },
  'jaque-mate': { id: 'study', v: 'chess' },
  'barcelona-3': { id: 'study', v: 'cabaret' },
  'compana-4': { id: 'study', v: 'pazo' },
  'relojero-4': { id: 'study', v: 'casino' },
  ventisca: { id: 'lodge', v: 'refuge' },
  'sala-12': { id: 'museum', v: 'egypt' },
  'barcelona-5': { id: 'museum', v: 'oval' },
  'relojero-1': { id: 'works', v: 'pyro' },
  'relojero-3': { id: 'works', v: 'forge' },
  'relojero-5': { id: 'works', v: 'tower' },
  'cupido-1': { id: 'works', v: 'florist' },
  'europa-1': { id: 'works', v: 'lamps' },
  'chef-cocina': { id: 'plant', v: 'cold' },
  'codigo-medianoche': { id: 'plant', v: 'servers' },
  'barcelona-1': { id: 'plant', v: 'pumps' },
  'relojero-2': { id: 'salon', v: 'cave' },
  'belenista-2': { id: 'salon', v: 'nativity' },
  'europa-2': { id: 'salon', v: 'bleu' },
  'belenista-3': { id: 'set', v: 'dressing' },
  'europa-4': { id: 'deck', v: 'panorama' },
  'compana-3': { id: 'deck', v: 'sluice' },
  'barcelona-4': { id: 'terrace', v: 'florida' },
  'cupido-2': { id: 'terrace', v: 'cel' },
  'cupido-3': { id: 'plaza', v: 'cloister' },
  'belenista-4': { id: 'plaza', v: 'float' },
  'compana-2': { id: 'plaza', v: 'crossroads' },
  'punta-negra': { id: 'shore', v: 'lantern' },
  'vhs-1987': { id: 'shore', v: 'boathouse' },
  'viento-levante': { id: 'shore', v: 'tent' },
};

/** Los generados: por su escenario; la variante sale de la semilla de la habitación. */
const SETTINGS: Record<string, { id: PlaceId; v: string[] }> = {
  train: { id: 'train', v: ['express', 'galicia', 'venezia'] },
  mansion: { id: 'study', v: ['mansion', 'library'] },
  lodge: { id: 'lodge', v: ['chalet', 'refuge'] },
  museum: { id: 'museum', v: ['fine', 'egypt'] },
  theater: { id: 'theatre', v: ['salon', 'forest', 'tosca'] },
  hotel: { id: 'salon', v: ['hotel'] },
  yacht: { id: 'deck', v: ['yacht'] },
  studio: { id: 'set', v: ['studio'] },
};

export function placeOf(c: Pick<Case, 'id' | 'setting' | 'tasks'>): PlaceRef | undefined {
  if (CASES[c.id]) return CASES[c.id];
  const st = c.setting ? SETTINGS[c.setting] : undefined;
  if (!st) return undefined;
  const t = c.tasks.find((x) => x.kind === 'diorama');
  const seed = t?.kind === 'diorama' ? t.scene.seed : 0;
  return { id: st.id, v: st.v[Math.abs(seed) % st.v.length] };
}

/** Lo que el lugar no tiene y por tanto no suena: el reloj de pared o la estufa. */
export const PLACE_MUTE: Record<PlaceId, readonly ('clock' | 'fire')[]> = {
  train: ['clock', 'fire'],
  cellar: ['clock', 'fire'],
  theatre: ['clock', 'fire'],
  study: ['clock', 'fire'],
  lodge: ['clock'],
  museum: ['clock', 'fire'],
  works: ['clock', 'fire'],
  plant: ['clock', 'fire'],
  // La chimenea del pazo y el brasero de la cueva sí se oyen
  salon: ['clock'],
  set: ['clock', 'fire'],
  deck: ['clock', 'fire'],
  terrace: ['clock', 'fire'],
  plaza: ['clock', 'fire'],
  shore: ['clock', 'fire'],
};
