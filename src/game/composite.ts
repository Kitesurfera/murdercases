// Retrato robot (fase 28): el testigo que vio huir a alguien describe cuatro rasgos de la cara (pelo, ojos, nariz y un
// detalle como gafas o barba). El interrogador arma el montaje a partir de esos rasgos; si el culpable es el único
// sospechoso que encaja en los cuatro, el retrato lo señala. Modelo puro: la cara (geometría, piel, pelo…) sale de
// `faceOf`, igual que las fichas policiales, para que el montaje se parezca a la ficha del culpable.
import type { Rng } from './rng.js';
import type { CompositeSlot, Option, Person } from './types.js';
import { NEUTRAL_INK, NEUTRAL_IRIS, faceOf, type Face } from '../ui/face.js';

export type { CompositeSlot };

export const SLOTS: readonly CompositeSlot[] = ['hair', 'eyes', 'nose', 'extra'];

/** Las cuatro opciones (claves de rasgo) de cada ranura. */
export const VALUES: Record<CompositeSlot, readonly string[]> = {
  hair: ['curly', 'short', 'long', 'bald'],
  eyes: ['almond', 'round', 'hooded', 'narrow'],
  nose: ['straight', 'wide', 'hooked', 'button'],
  extra: ['glasses', 'beard', 'mustache', 'none'],
};

/** El pelo del testigo es más tosco que el de `faceOf`: rizado, corto, largo o calvo. */
export function hairValue(f: Face): string {
  if (f.hair === 'bald') return 'bald';
  if (f.hair === 'curly' || f.hair === 'afro') return 'curly';
  if (f.hair === 'long' || f.hair === 'bob' || f.hair === 'waves' || f.hair === 'bun') return 'long';
  return 'short';
}

/** El detalle que recuerda el testigo: gafas, barba, bigote o nada (una sombra de barba no cuenta). */
export function extraValue(f: Face): string {
  if (f.glasses) return 'glasses';
  if (f.beard === 'beard' || f.beard === 'goatee') return 'beard';
  if (f.beard === 'mustache') return 'mustache';
  return 'none';
}

export function slotValue(f: Face, slot: CompositeSlot): string {
  switch (slot) {
    case 'hair':
      return hairValue(f);
    case 'eyes':
      return f.eye;
    case 'nose':
      return f.nose;
    case 'extra':
      return extraValue(f);
  }
}

/** Los cuatro rasgos del testigo, en el orden de SLOTS, unidos por «|». */
export function faceCode(f: Face): string {
  return SLOTS.map((s) => slotValue(f, s)).join('|');
}

const HAIR_OF: Record<string, Face['hair']> = { curly: 'curly', short: 'crop', long: 'long', bald: 'bald' };

/** Aplica los rasgos elegidos sobre la cara base para dibujar el montaje. Lo que no se elige se deja de la base. */
export function applyComposite(base: Face, picks: Partial<Record<CompositeSlot, string | null>>): Face {
  const hair = picks.hair ?? hairValue(base);
  const extra = picks.extra ?? extraValue(base);
  return {
    ...base,
    hair: HAIR_OF[hair] ?? 'crop',
    // A lápiz: ni el corte exacto ni los colores, que delatarían al culpable (el testigo no los da aquí).
    cut: undefined,
    ink: NEUTRAL_INK,
    iris: NEUTRAL_IRIS,
    mark: undefined,
    eye: (picks.eyes ?? base.eye) as Face['eye'],
    nose: (picks.nose ?? base.nose) as Face['nose'],
    glasses: extra === 'glasses' ? base.glasses ?? 'round' : null,
    beard: extra === 'beard' ? 'beard' : extra === 'mustache' ? 'mustache' : 'none',
  };
}

export interface CompositePlanSlot {
  key: CompositeSlot;
  /** Las cuatro opciones (claves de rasgo), barajadas. */
  options: string[];
  /** La clave que vio el testigo (la del culpable). */
  answer: string;
}

export interface CompositePlan {
  /** La cara del culpable. */
  base: Face;
  slots: CompositePlanSlot[];
  /** Código montado correcto: slots.map(answer).join('|'). */
  answer: string;
}

type SusFace = Pick<Person, 'id' | 'gender' | 'avatar' | 'age' | 'outfit'>;

/**
 * Arma el retrato robot del culpable si sus cuatro rasgos lo distinguen de todos los demás sospechosos; si no (cara
 * muy parecida a otro, o pocos sospechosos), devuelve null y el caso no lleva retrato. No dibuja nada: solo decide los
 * rasgos y baraja las opciones con la secuencia `r`.
 */
export function compositePlan(r: Rng, suspects: SusFace[], culpritId: string, opts: { minSuspects?: number } = {}): CompositePlan | null {
  if (suspects.length < (opts.minSuspects ?? 3)) return null;
  if (!suspects.some((x) => x.id === culpritId)) return null;
  const faces = new Map(suspects.map((x) => [x.id, faceOf(x)]));
  const base = faces.get(culpritId)!;
  const mine = SLOTS.map((s) => slotValue(base, s));
  // Probatorio: el culpable tiene que ser el único que encaja en los cuatro rasgos.
  const fits = suspects.filter((x) => SLOTS.every((s, i) => slotValue(faces.get(x.id)!, s) === mine[i]));
  if (fits.length !== 1) return null;
  const slots: CompositePlanSlot[] = SLOTS.map((key, i) => ({ key, options: r.shuffle([...VALUES[key]]), answer: mine[i] }));
  return { base, slots, answer: mine.join('|') };
}

export function compositeAnswer(slots: { answer: string }[]): string {
  return slots.map((s) => s.answer).join('|');
}

/** Comprobaciones de estructura del retrato robot (sin mirar la cara): cuatro ranuras en orden, opciones completas y
 *  respuesta válida. La parte de «el culpable es único» se garantiza al generar (compositePlan). */
export function compositeErrors(task: { slots: { key: string; options: Option[]; answer: string }[]; answer: string }): string[] {
  const e: string[] = [];
  if (task.slots.length !== SLOTS.length) e.push(`needs ${SLOTS.length} slots`);
  SLOTS.forEach((key, i) => {
    const slot = task.slots[i];
    if (!slot || slot.key !== key) {
      e.push(`slot ${i} must be ${key}`);
      return;
    }
    const ids = slot.options.map((o) => o.id);
    if (ids.length !== VALUES[key].length) e.push(`${key} needs ${VALUES[key].length} options`);
    if (new Set(ids).size !== ids.length) e.push(`${key} options repeat`);
    if ([...VALUES[key]].some((v) => !ids.includes(v))) e.push(`${key} options must be its values`);
    if (!ids.includes(slot.answer)) e.push(`${key} answer not in options`);
  });
  if (task.answer !== compositeAnswer(task.slots)) e.push('answer code mismatch');
  return e;
}
