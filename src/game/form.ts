// Fase 80: «Informe con huecos». Antes de acusar, el equipo completa el informe del caso: quién, cómo, por qué, la prueba
// que le señala y qué deja fuera a cada sospechoso. Comisaría lo lee y solo dice si tiene dos fallos o menos.
// Sale de los datos del informe final (fase 42), así que vale para los casos escritos, los generados y los que vengan.
import { discoveredClues } from './engine.js';
import { reportData } from './reportData.js';
import { hashString, rng } from './rng.js';
import type { Case, RoomState, Task } from './types.js';

/** «Nada le deja fuera»: lo que toca poner en quien lo hizo. */
export const NOTHING = '-';
/** Con estos fallos o menos, el informe pasa. */
export const FEW = 2;
/** Veces que lo leen (una más por cada acusación fallida). */
export const READS = 3;
/** Puntos por cada hueco bien puesto, si se llegó a presentar. */
export const FORM_POINTS = 25;

export type BlankId = 'who' | 'how' | 'why' | 'proof' | `out:${string}`;
export interface Blank {
  id: BlankId;
  /** El hueco de «qué le deja fuera»: de quién. */
  suspect?: string;
  options: string[];
  /** Las que valen (una pista puede dejar fuera a varios). */
  right: string[];
}
export interface CaseForm {
  blanks: Blank[];
  /** Pistas que hacen falta para que se pueda completar. */
  need: string[];
}
export interface FormState {
  picks: Partial<Record<BlankId, { v: string; by: string }>>;
  /** Las veces que se ha presentado. */
  reads: number;
  last?: { at: number; by: string; few: boolean };
}

type C = Pick<Case, 'id' | 'tasks' | 'clues' | 'suspects' | 'methods' | 'motives' | 'solution' | 'difficulty' | 'tutorial' | 'express' | 'report'>;

const memo = new WeakMap<object, CaseForm | null>();
/** El informe de un caso, siempre igual; null si no da para uno (y en el tutorial). */
export function formOf(c: C): CaseForm | null {
  const hit = memo.get(c.clues);
  if (hit !== undefined) return hit;
  const f = make(c);
  memo.set(c.clues, f);
  return f;
}
function make(c: C): CaseForm | null {
  if (c.tutorial || c.express) return null;
  const data = reportData(c as Case);
  const r = rng(hashString(`form:${c.id}`));
  const told = new Set(c.tasks.flatMap((t) => t.reveals ?? []));
  // Las privadas se quedan con quien las tiene: aquí, solo lo que está en el tablón.
  const usable = (id: string) => !c.clues[id].private && told.has(id);
  const first = (id: string) => c.suspects.find((x) => x.id === id)!.name.split(' ')[0];
  const names = (clue: string, sid: string) => c.clues[clue].text.includes(first(sid));
  const hard = c.difficulty >= 3;
  const innocent = c.suspects.filter((x) => x.id !== c.solution.suspectId);
  const clears = (sid: string) => (data.clears[sid] ?? []).filter(usable);
  const used = new Set<string>();
  for (const x of r.shuffle(innocent)) {
    // Cada cual con su prueba, y que en los difíciles no lleve escrito el nombre.
    const cost = (id: string) => (used.has(id) ? 4 : 0) + (names(id, x.id) === hard ? 2 : 0) + innocent.filter((y) => y !== x && clears(y.id).includes(id)).length;
    const best = r.shuffle(clears(x.id)).sort((a, b) => cost(a) - cost(b))[0];
    if (!best) return null;
    used.add(best);
  }
  const someone = (id: string) => innocent.some((x) => clears(x.id).includes(id));
  const proof = r
    .shuffle(data.key.filter(usable))
    .sort((a, b) => Number(someone(a)) - Number(someone(b)) || (Number(names(a, c.solution.suspectId)) - Number(names(b, c.solution.suspectId))) * (hard ? 1 : -1))[0];
  if (!proof) return null;
  const need = [...new Set([...used, proof])];
  // Señuelos: apuntan a alguien, pero ni prueban nada ni dejan fuera a nadie.
  const bait = r.shuffle(Object.keys(data.decoys ?? {}).filter((id) => usable(id) && !need.includes(id) && !data.key.includes(id) && !someone(id))).slice(0, hard ? 2 : 1);
  const pool = r.shuffle([...need, ...bait]);
  return {
    need,
    blanks: [
      { id: 'who', options: c.suspects.map((x) => x.id), right: [c.solution.suspectId] },
      { id: 'how', options: c.methods.map((x) => x.id), right: [c.solution.methodId] },
      { id: 'why', options: c.motives.map((x) => x.id), right: [c.solution.motiveId] },
      { id: 'proof', options: pool, right: pool.filter((id) => data.key.includes(id)) },
      ...c.suspects.map((x): Blank => ({
        id: `out:${x.id}`,
        suspect: x.id,
        options: [...pool, NOTHING],
        right: x.id === c.solution.suspectId ? [NOTHING] : pool.filter((id) => (data.clears[x.id] ?? []).includes(id)),
      })),
    ],
  };
}

type S = Pick<RoomState, 'solved' | 'form' | 'accusations'>;
/** Las tareas que faltan para poder completarlo (vacío: ya está abierto). */
export function formNeeds(c: Case, state: Pick<RoomState, 'solved'>): Task[] {
  const f = formOf(c);
  if (!f) return [];
  const got = new Set(discoveredClues(c, state).map((x) => x.clue.id));
  const left = f.need.filter((id) => !got.has(id));
  return c.tasks.filter((t) => !state.solved[t.id] && left.some((id) => (t.reveals ?? []).includes(id)));
}
/** Lo que se puede poner en un hueco: los señuelos, solo cuando han salido. */
export function blankOptions(c: Case, state: Pick<RoomState, 'solved'>, b: Blank): string[] {
  if (b.id === 'who' || b.id === 'how' || b.id === 'why') return b.options;
  const got = new Set(discoveredClues(c, state).map((x) => x.clue.id));
  return b.options.filter((id) => id === NOTHING || got.has(id));
}
export const formFull = (state: Pick<RoomState, 'form'>, f: CaseForm) => f.blanks.every((b) => state.form?.picks[b.id]);
export const formWrong = (state: Pick<RoomState, 'form'>, f: CaseForm): BlankId[] => f.blanks.filter((b) => !b.right.includes(state.form?.picks[b.id]?.v ?? '')).map((b) => b.id);
/** Las veces que aún se puede presentar. */
export const readsLeft = (state: S) => Math.max(0, READS + state.accusations.filter((a) => !a.correct).length - (state.form?.reads ?? 0));
/** Los puntos del informe: solo si se presentó. */
export function formPoints(c: Case, state: Pick<RoomState, 'form'>): number {
  const f = state.form?.reads ? formOf(c) : null;
  return f ? (f.blanks.length - formWrong(state, f).length) * FORM_POINTS : 0;
}
