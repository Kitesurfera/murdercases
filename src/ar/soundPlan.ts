// Qué se oye en la habitación 3D y desde dónde (fase 43). Puro: lo decide el caso (su ambiente, su época y su
// semilla); la habitación (diorama.ts) pone los puntos de donde sale cada sonido y sceneSound.ts los toca con
// grabaciones de verdad (public/scene) en 3D: al girar la maqueta, la lluvia sigue en la ventana.
import type { Ambience, Case } from '../game/types';
import { PLACE_MUTE, type PlaceRef, placeOf } from '../game/places';
import type { Era } from './era';

export type SceneSoundId = 'rain' | 'sea' | 'wind' | 'traffic' | 'crowd' | 'hum' | 'train' | 'night' | 'fire' | 'clock' | 'drip' | 'steps' | 'thunder' | 'rumble';

/**
 * De dónde sale: la ventana; el otro lado de la puerta (o de la pared, si no hay puerta); el reloj de pared; la
 * estufa; el techo (la maquinaria del ascensor); o todo el cuarto, sin dirección (el traqueteo del tren, el
 * zumbido de las máquinas).
 */
export type SoundSpot = 'window' | 'door' | 'clock' | 'stove' | 'ceiling' | 'room';

export interface SoundSource {
  id: SceneSoundId;
  at: SoundSpot;
  /** Volumen relativo, en dB. */
  gain: number;
  /** Lo que tapa (la puerta cerrada, el cristal): por encima de esta frecuencia (Hz) apenas pasa nada. */
  muffle?: number;
  /** De vez en cuando, no seguido (alguien que pasa por el pasillo): cada cuántos segundos, de tal a tal. */
  every?: [number, number];
  /** Velocidad: el reloj antiguo va algo más lento y suena más grave. */
  rate?: number;
}

export interface SoundPlan {
  sources: SoundSource[];
  /** Hay un reloj de pared que se ve (y hace tic-tac). */
  clock: boolean;
  /** Hay una estufa de leña encendida (casas de piedra y el refugio). */
  stove: boolean;
  /** Tormenta (fase 44): con la lluvia caen rayos; se ve el relámpago y luego se oye el trueno. */
  storm: boolean;
}

export interface PlanInput {
  ambience?: Ambience;
  era: Era;
  kind: 'room' | 'elevator';
  seed: number;
  /** El lugar propio (fase 52): lo que no tiene, no suena. */
  place?: PlaceRef;
}

/** Lo que entra por la ventana cerrada, según el ambiente del caso. */
function outside(a: Ambience | undefined, era: Era): SoundSource[] {
  const old = era === 'old' || era === 'rustic';
  switch (a) {
    case 'rain':
      // La lluvia golpea el cristal: suena en la ventana misma, sin tapar.
      return [{ id: 'rain', at: 'window', gain: 0 }];
    case 'sea':
      return [{ id: 'sea', at: 'window', gain: -1, muffle: 3200 }];
    case 'wind':
      return [{ id: 'wind', at: 'window', gain: -1, muffle: 2600 }];
    case 'night':
      // De noche: grillos en el campo; en la ciudad, el tráfico lejano.
      return era === 'rustic' ? [{ id: 'night', at: 'window', gain: -4, muffle: 4500 }] : [{ id: 'traffic', at: 'window', gain: -9, muffle: 1600 }];
    case 'crowd':
      // La fiesta (o el público) está al otro lado de la puerta.
      return [{ id: 'crowd', at: 'door', gain: -1, muffle: 900 }, ...(old ? [] : [{ id: 'traffic', at: 'window', gain: -13, muffle: 1500 } as SoundSource])];
    case 'hum':
      return [{ id: 'hum', at: 'room', gain: -9 }, ...(era === 'rustic' ? [] : [{ id: 'traffic', at: 'window', gain: -14, muffle: 1500 } as SoundSource])];
    case 'train':
      return [{ id: 'train', at: 'room', gain: -2 }];
    default:
      return era === 'rustic' ? [{ id: 'night', at: 'window', gain: -8, muffle: 4000 }] : [{ id: 'traffic', at: 'window', gain: -11, muffle: 1500 }];
  }
}

export function soundPlan({ ambience, era, kind, seed, place }: PlanInput): SoundPlan {
  // El ascensor: la maquinaria arriba, en el foso del techo. Nada más.
  if (kind === 'elevator') return { sources: [{ id: 'hum', at: 'ceiling', gain: -4, muffle: 2500 }], clock: false, stove: false, storm: false };
  const s = Math.abs(seed | 0);
  const old = era === 'old' || era === 'rustic';
  const sources = outside(ambience, era);
  // Reloj de pared: en las casas antiguas siempre; hoy, en las salas en silencio y en algunas más. En el tren, no.
  const mute = place ? PLACE_MUTE[place.id] : [];
  const clock = !mute.includes('clock') && ambience !== 'train' && (old || ambience === 'night' || s % 3 === 0);
  if (clock) sources.push({ id: 'clock', at: 'clock', gain: old ? -2 : -5, rate: old ? 0.9 : 1 });
  // Estufa de leña en las casas de piedra y el refugio de montaña.
  const stove = era === 'rustic' && !mute.includes('fire');
  if (stove) sources.push({ id: 'fire', at: 'stove', gain: -3 });
  // Un grifo que gotea al otro lado de la puerta: en las casas viejas y en algunas noches de lluvia.
  if (era === 'rustic' || (ambience === 'rain' && s % 2 === 0)) sources.push({ id: 'drip', at: 'door', gain: -8, muffle: 1800 });
  // Alguien que pasa por el pasillo de vez en cuando (hoteles, fiestas, el museo de noche, el tren).
  if (ambience === 'crowd' || ambience === 'rain' || ambience === 'night' || ambience === 'hum' || ambience === 'train')
    sources.push({ id: 'steps', at: 'door', gain: -5, muffle: 1400, every: [35, 80] });
  return { sources, clock, stove, storm: ambience === 'rain' };
}

/** Los archivos que hacen falta para este plan (para descargarlos o guardarlos sin red). */
export function planSounds(p: SoundPlan): SceneSoundId[] {
  const ids = new Set(p.sources.map((x) => x.id));
  if (p.storm) for (const id of ['thunder', 'rumble'] as const) ids.add(id);
  return [...ids];
}

/** La habitación de la escena del caso (la de la maqueta; si no hay, la de la sangre o la balística). */
export function caseRoom(c: Pick<Case, 'id' | 'tasks'>): { kind: 'room' | 'elevator'; seed: number } {
  for (const t of c.tasks) if (t.kind === 'diorama') return { kind: t.scene.kind, seed: t.scene.seed };
  for (const t of c.tasks) if (t.kind === 'blood' || t.kind === 'trajectory') return { kind: t.room.kind, seed: t.room.seed };
  // Sin habitación 3D: una semilla fija por caso
  let h = 0x811c9dc5;
  for (const ch of c.id) h = Math.imul(h ^ ch.charCodeAt(0), 0x01000193);
  return { kind: 'room', seed: h >>> 1 };
}

/** Los sonidos de todas las habitaciones 3D de un caso (maqueta, sangre, balística, fotos y la lente RA), para guardarlos al entrar. */
export function caseSounds(c: Pick<Case, 'id' | 'ambience' | 'tasks' | 'setting'>, era: Era): SceneSoundId[] {
  const place = placeOf(c);
  const ids = new Set<SceneSoundId>();
  for (const t of c.tasks) {
    const spec = t.kind === 'diorama' ? t.scene : t.kind === 'blood' || t.kind === 'trajectory' || t.kind === 'photo' ? t.room : null;
    if (!spec) continue;
    for (const id of planSounds(soundPlan({ ambience: c.ambience, era, kind: spec.kind, seed: spec.seed, place }))) ids.add(id);
    // A tamaño real se oyen los pasos propios
    ids.add('steps');
  }
  // La lente RA suena como la habitación de la escena
  if (c.tasks.some((t) => t.kind === 'search')) for (const id of planSounds(soundPlan({ ambience: c.ambience, era, ...caseRoom(c), place }))) ids.add(id);
  return [...ids];
}

/** Un sitio alrededor de quien mira por la lente: rumbo (grados, desde donde miraba al abrirla), distancia y altura (m). */
export interface LensPlace {
  yaw: number;
  dist: number;
  h: number;
}

/**
 * En la lente RA no hay paredes: la escena está en el suelo de tu casa, con el cuerpo delante. Cada sonido queda en
 * un sitio fijo a tu alrededor, como si las paredes del cuarto estuvieran ahí: la ventana a tu espalda, la puerta a
 * un lado, el reloj y la estufa al otro. Al girar el móvil, todo se queda en su sitio.
 */
export function lensPlaces(seed: number): Record<Exclude<SoundSpot, 'room'>, LensPlace> {
  const s = Math.abs(seed | 0);
  const side = s % 2 ? 1 : -1;
  const jit = (k: number, span: number) => ((((s >>> k) % 21) - 10) / 10) * span;
  return {
    window: { yaw: 180 + jit(1, 25), dist: 2.6, h: 1.6 },
    door: { yaw: -side * (95 + jit(4, 15)), dist: 2.5, h: 1.2 },
    clock: { yaw: side * (70 + jit(7, 15)), dist: 2.2, h: 1.95 },
    stove: { yaw: side * (135 + jit(10, 12)), dist: 2.3, h: 0.45 },
    ceiling: { yaw: 0, dist: 0, h: 2.6 },
  };
}
