// Época de la escena, para vestir la habitación 3D (suelo, paredes, muebles y lo que hay encima del
// escritorio). Va fuera de los casos: solo cambia el aspecto de la maqueta, no el caso.
import { createContext } from 'react';
import type { Ambience, BodyMark, Case, SearchTask, Task } from '../game/types';
import { type SkyIn, caseSky } from './sky';
import { caseRoom } from './soundPlan';

export type Era = 'old' | '80s' | 'rustic' | 'modern';

/** Casos escritos que no pasan en la actualidad. Los generados y el resto son de hoy. */
const ERA: Record<string, Era> = {
  // Barcelona, 1929
  'barcelona-1': 'old',
  'barcelona-2': 'old',
  'barcelona-3': 'old',
  'barcelona-4': 'old',
  'barcelona-5': 'old',
  'vhs-1987': '80s',
  // Casas de piedra de Galicia y el refugio de montaña: madera vieja, yeso basto.
  'compana-1': 'rustic',
  'compana-2': 'rustic',
  'compana-3': 'rustic',
  'compana-4': 'rustic',
  'belenista-2': 'rustic',
  ventisca: 'rustic',
};

export function era(caseId?: string | null): Era {
  return (caseId && ERA[caseId]) || 'modern';
}

/** Dónde sangró la víctima: la cabeza (golpe, caída), el tronco (arma blanca, disparo) o nada. */
export type Bleed = 'head' | 'torso' | null;

/** La sangre que se ve en la escena sale de las marcas de la autopsia (las mismas que dibuja el cadáver). */
export function bleedOf(marks?: BodyMark[]): Bleed {
  if (!marks) return 'head';
  const k = new Set(marks.map((m) => m.kind));
  if (k.has('stab') || k.has('gunshot')) return 'torso';
  if (k.has('chemical')) return null;
  if (marks.some((m) => m.kind === 'contusion' && m.zone === 'head') || k.has('fracture')) return 'head';
  return null;
}

/** Lo que la maqueta sabe del caso: la época, la víctima, dónde sangró y las pruebas ya encontradas. */
export interface SceneInfo {
  era: Era;
  victim?: { gender: 'f' | 'm'; avatar: number; age?: number; outfit?: Case['victim']['outfit'] };
  bleed?: Bleed;
  evidence?: { emoji: string; label: string; uv?: boolean }[];
  /** El ambiente del caso: lo que se oye en la habitación 3D (fase 43). */
  ambience?: Ambience;
  /** La habitación de la escena (la lente RA suena como ella). */
  room?: { kind: 'room' | 'elevator'; seed: number };
  /** La hora del crimen y el paisaje de la ventana (fase 44). */
  sky?: SkyIn;
}

/** Casos con más de una búsqueda: cuál es la de la habitación de la maqueta (por defecto, la primera). */
const SCENE_SEARCH: Record<string, number> = { ventisca: 1 };

const infoCache = new WeakMap<Case, Map<string, SceneInfo>>();

/**
 * La escena de un caso. Las pruebas solo salen cuando la búsqueda de la científica está resuelta (entonces
 * todo el equipo las tiene en el tablón): en la maqueta no se adelanta nada.
 */
export function sceneInfo(c: Case, isSolved: (t: Task) => boolean): SceneInfo {
  const searches = c.tasks.filter((t): t is SearchTask => t.kind === 'search');
  const search = searches[SCENE_SEARCH[c.id] ?? 0] ?? searches[0];
  const found = !!search && isSolved(search);
  const key = found ? 'found' : 'none';
  let byKey = infoCache.get(c);
  if (!byKey) infoCache.set(c, (byKey = new Map()));
  const hit = byKey.get(key);
  if (hit) return hit;
  const body = c.tasks.find((t) => t.kind === 'body');
  const info: SceneInfo = {
    era: era(c.id),
    victim: c.victim,
    bleed: bleedOf(body?.kind === 'body' ? body.marks : undefined),
    evidence: found ? search.scene.items.map((i) => ({ emoji: i.emoji, label: i.label, uv: i.uv })) : undefined,
    ambience: c.ambience,
    room: caseRoom(c),
    sky: caseSky(c, era(c.id)),
  };
  byKey.set(key, info);
  return info;
}

/** La pantalla de la tarea dice cómo es la escena (DioramaView la lee). */
export const SceneCase = createContext<SceneInfo>({ era: 'modern' });
