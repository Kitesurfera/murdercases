// Tutorial guiado («Ascensor 7»): qué le toca hacer ahora a cada jugador, para que el caso vaya llevando
// de la mano. Sin React, para poder probarlo.
import { findTask, privateCluesFor, roleOwner, taskStatus, timelineUnlocked } from './engine.js';
import type { Case, Player, RoleId, RoomState, Task } from './types.js';

/**
 * Pistas 🔒 que alguien tiene que decir en voz alta y la tarea de otro rol que las necesita: la fecha de
 * nacimiento abre el móvil de la víctima.
 */
const SHARES: Record<string, Record<string, string[]>> = {
  'ascensor-7': { 'c-birth': ['t-a1'] },
};

export type GuideStep =
  /** Has encontrado algo que solo ves tú y otro lo necesita: díselo. */
  | { kind: 'share'; clueId: string; text: string; task: Task; to?: Player }
  /** Tu tarea se abre con un dato que encuentra otro: pídeselo. */
  | { kind: 'ask'; task: Task; from?: Player }
  /** Abre esta tarea. */
  | { kind: 'task'; task: Task }
  /** Lo que te queda espera a que otros terminen lo suyo. */
  | { kind: 'wait'; task: Task; needs: { task: Task; who?: Player }[] }
  /** Has terminado: al tablón, a relacionar pistas. */
  | { kind: 'board' }
  /** La noche está reconstruida: votad y acusad. */
  | { kind: 'accuse' };

/** ¿Este caso tiene tutorial guiado? */
export const isGuided = (c: Pick<Case, 'tutorial'>) => !!c.tutorial;

/**
 * El siguiente paso de un jugador. `shared` son las pistas 🔒 que ya ha dicho en voz alta (lo marca él).
 * Orden: primero decir lo que otro necesita; luego sus tareas abiertas (antes las que dan un dato a otro o
 * abren tareas ajenas, y al final las que esperan un código que aún no tiene); si no le queda nada abierto,
 * qué está esperando y de quién; y al terminar, al tablón o, si es el inspector y ya está la cronología, a acusar.
 * `shares` dice qué tareas necesitan cada pista 🔒 (fuera del tutorial, `clueNeeds`) y `focus`, los roles que van antes.
 */
export function guideStep(
  c: Case,
  state: Pick<RoomState, 'solved' | 'players'>,
  playerId: string,
  shared: ReadonlySet<string> = new Set(),
  shares: Record<string, string[]> = SHARES[c.id] ?? {},
  focus: readonly RoleId[] = [],
): GuideStep {
  const roles: RoleId[] = state.players.find((p) => p.id === playerId)?.roles ?? [];
  const mine = c.tasks.filter((t) => roles.includes(t.role));

  // 1. Lo que solo veo yo y le hace falta a otro.
  for (const d of privateCluesFor(c, state, roles)) {
    const need = (shares[d.clue.id] ?? []).map((id) => findTask(c, id)).find((t) => t && !state.solved[t.id] && !roles.includes(t.role));
    if (!need || shared.has(d.clue.id)) continue;
    return { kind: 'share', clueId: d.clue.id, text: d.clue.text, task: need, to: roleOwner(state, need.role) };
  }

  // 2. Mis tareas abiertas, en un orden que ayude al equipo.
  const clueFor = (t: Task) => Object.keys(shares).find((k) => shares[k].includes(t.id));
  const sourceOf = (clue: string) => c.tasks.find((x) => x.reveals.includes(clue));
  const waitsCode = (t: Task) => {
    const clue = clueFor(t);
    const src = clue ? sourceOf(clue) : undefined;
    return !!src && !state.solved[src.id];
  };
  const givesShare = (t: Task) => t.reveals.some((r) => shares[r]);
  const opensOthers = (t: Task) => c.tasks.some((x) => !roles.includes(x.role) && (x.requires ?? []).includes(t.id));
  // La puerta precintada va antes que nada: hasta que se abre, nadie entra en la escena.
  const gives = (t: Task) => (t.kind === 'diorama' ? -1 : givesShare(t) ? 0 : opensOthers(t) ? 1 : 2);
  const rank = (t: Task) => (waitsCode(t) ? 20 : 0) + (focus.length && !focus.includes(t.role) ? 10 : 0) + gives(t);
  const open = mine.filter((t) => taskStatus(c, state, t) === 'open').sort((a, b) => rank(a) - rank(b) || mine.indexOf(a) - mine.indexOf(b));
  if (open.length) {
    const t = open[0];
    const clue = clueFor(t);
    const src = clue ? sourceOf(clue) : undefined;
    if (src && !roles.includes(src.role)) return { kind: 'ask', task: t, from: roleOwner(state, src.role) };
    return { kind: 'task', task: t };
  }

  // 3. Lo que me queda está bloqueado: qué falta y quién lo tiene.
  const blocked = mine.filter((t) => taskStatus(c, state, t) === 'locked');
  const locked = blocked.find((t) => focus.includes(t.role)) ?? blocked[0];
  if (locked) {
    const needs = (locked.requires ?? [])
      .filter((r) => !state.solved[r])
      .map((r) => findTask(c, r))
      .filter((x): x is Task => !!x)
      .map((x) => ({ task: x, who: roleOwner(state, x.role) }));
    return { kind: 'wait', task: locked, needs };
  }

  // 4. He terminado.
  return roles.includes('inspector') && timelineUnlocked(c, state) ? { kind: 'accuse' } : { kind: 'board' };
}

/** Cuántas tareas de mis roles llevo (para el «Tus tareas: 3 de 6»). */
export function guideProgress(c: Case, state: Pick<RoomState, 'solved' | 'players'>, playerId: string): { done: number; total: number } {
  const roles = state.players.find((p) => p.id === playerId)?.roles ?? [];
  const mine = c.tasks.filter((t) => roles.includes(t.role));
  return { done: mine.filter((t) => state.solved[t.id]).length, total: mine.length };
}

/** El consejo de la tele en el tutorial, según cómo va la partida. */
export type TvTip = 'start' | 'private' | 'pins' | 'timeline' | 'accuse';
export function tvTip(c: Case, state: Pick<RoomState, 'solved' | 'pins'>): TvTip {
  const solved = Object.keys(state.solved);
  if (!solved.length) return 'start';
  if (timelineUnlocked(c, state)) return 'accuse';
  const shares = SHARES[c.id] ?? {};
  const pending = Object.entries(shares).some(([clue, needs]) => {
    const src = c.tasks.find((t) => t.reveals.includes(clue));
    return !!src && !!state.solved[src.id] && needs.some((t) => !state.solved[t]);
  });
  if (pending) return 'private';
  if (!Object.keys(state.pins ?? {}).length) return 'pins';
  return 'timeline';
}
