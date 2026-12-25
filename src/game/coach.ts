// Guía para jugadores nuevos en cualquier caso (el tutorial lleva la suya, en tutorial.ts): quien no ha terminado
// nunca un caso va de la mano hasta resolver la primera tarea de cada uno de sus roles, aunque el resto del equipo
// ya sepa jugar. Sin React, para poder probarlo.
import { tasksInPlay } from './call.js';
import type { SyncData } from './account.js';
import type { Needs } from './remote.js';
import { guideStep, type GuideStep } from './tutorial.js';
import type { Case, RoleId, RoomState } from './types.js';

export type CoachStep = GuideStep | { kind: 'graduate' };

/** Nadie ha visto a este jugador terminar un caso: ni chapas ni partidas en su expediente. */
export const isNewcomer = (d: Pick<SyncData, 'badges' | 'records'>) => !d.badges.length && !(d.records ?? []).length;

/** ¿Se le guía? Por defecto, solo a los nuevos; en Ajustes puede pedirla siempre o quitarla. */
export function wantsCoach(d: Pick<SyncData, 'badges' | 'records'> & { profile: { guide?: 'on' | 'off' } }): boolean {
  return d.profile.guide === 'on' || (d.profile.guide !== 'off' && isNewcomer(d));
}

type State = Pick<RoomState, 'solved' | 'players'>;

/** Los roles de este jugador en los que aún no ha resuelto nada él mismo (y en los que queda algo por resolver). */
export function rolesToLearn(c: Case, state: State, playerId: string): RoleId[] {
  const roles = state.players.find((p) => p.id === playerId)?.roles ?? [];
  return roles.filter((r) => {
    const mine = tasksInPlay(c, state).filter((t) => t.role === r);
    return mine.some((t) => !state.solved[t.id]) && !mine.some((t) => state.solved[t.id]?.by === playerId);
  });
}

/** Cuántos de sus roles ha estrenado ya. */
export function coachProgress(c: Case, state: State, playerId: string): { done: number; total: number } {
  const total = state.players.find((p) => p.id === playerId)?.roles.length ?? 0;
  return { done: total - rolesToLearn(c, state, playerId).length, total };
}

/**
 * Lo que le toca ahora. Mientras le quede algún rol por estrenar, van primero sus tareas; cuando los ha estrenado
 * todos, «ya te manejas» (`graduate`), y si pide seguir (`more`), la guía completa hasta acusar.
 */
export function coachStep(c: Case, state: State, playerId: string, opts: { shared?: ReadonlySet<string>; needs?: Needs; more?: boolean } = {}): CoachStep {
  const learn = rolesToLearn(c, state, playerId);
  const step = guideStep(c, state, playerId, opts.shared, opts.needs ?? {}, learn);
  // Aunque ya se maneje, si acaba de encontrar algo que otro necesita, se le dice antes.
  return learn.length || opts.more || step.kind === 'share' ? step : { kind: 'graduate' };
}
