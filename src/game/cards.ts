import { hashString, rng } from './rng.js';
import type { Case, CaseRef, SearchTask } from './types.js';

/**
 * Tarjetas impresas: cada prueba de las escenas (tareas «search») va en una tarjeta con un código QR,
 * más dos tarjetas vacías de despiste. La tarjeta solo lleva un número y el código: no destripa nada.
 * Las tarjetas dependen del caso (no de la sala), así que sirven para jugarlo otra vez.
 */
export interface CaseCard {
  /** Número impreso en la tarjeta (1…n), barajado para que no delate el orden de las pruebas. */
  n: number;
  /** Lo que lleva el QR. */
  payload: string;
  /** Prueba que revela; sin ella, es una tarjeta de despiste. */
  taskId?: string;
  itemId?: string;
}

export const DECOY_CARDS = 2;
const PREFIX = 'MURDERCASE';

/** Identificador estable del caso (los generados, por su semilla). */
export function caseKey(ref: CaseRef): string {
  const g = ref.gen;
  return g ? `${ref.id}:${g.seed}.${g.difficulty}.${g.minutes}.${g.v}${g.express ? 'x' : ''}` : ref.id;
}

/** Etiqueta corta del caso que va dentro de cada QR, para rechazar tarjetas de otro caso. */
export function cardTag(ref: CaseRef): string {
  return hashString(`cards:${caseKey(ref)}`).toString(36).slice(0, 5).toUpperCase().padStart(5, '0');
}

const memo = new WeakMap<Case, CaseCard[]>();

/** Tarjetas del caso. Siempre la misma lista para el mismo caso (se guarda), así sirve de dependencia en React. */
export function caseCards(c: Case, ref: CaseRef): CaseCard[] {
  const hit = memo.get(c);
  if (hit) return hit;
  const out = buildCards(c, ref);
  memo.set(c, out);
  return out;
}

function buildCards(c: Case, ref: CaseRef): CaseCard[] {
  const tag = cardTag(ref);
  const evidence = c.tasks
    .filter((t): t is SearchTask => t.kind === 'search')
    .flatMap((t) => t.scene.items.map((it) => ({ taskId: t.id, itemId: it.id })));
  const slots: { taskId?: string; itemId?: string }[] = [...evidence, ...Array.from({ length: DECOY_CARDS }, () => ({}))];
  const numbers = rng(hashString(tag)).shuffle(slots.map((_, i) => i + 1));
  return slots
    .map((slot, i) => ({ n: numbers[i], payload: `${PREFIX}:${tag}:${numbers[i]}`, ...slot }))
    .sort((a, b) => a.n - b.n);
}

/** Lee el contenido de un QR. `null` si no es una tarjeta de Murdercase. */
export function parseCard(text: string): { tag: string; n: number } | null {
  const m = /^MURDERCASE:([0-9A-Z]{5}):(\d{1,2})$/.exec(text.trim());
  return m ? { tag: m[1], n: Number(m[2]) } : null;
}

/** Números de las tarjetas que esconden las pruebas de una tarea (para la ayuda final). */
export function cardsOfTask(cards: CaseCard[], taskId: string): number[] {
  return cards.filter((k) => k.taskId === taskId).map((k) => k.n);
}
