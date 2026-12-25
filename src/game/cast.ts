// «Enviar a la tele» (Tele 2), sin React para poder probarlo: qué tareas se pueden enseñar en la tele,
// si hay una tele abierta en la sala y qué está enseñando ahora.
import { simulateInterview } from './engine.js';
import type { Cast, InterviewTask, RoomState, Task } from './types.js';

/** La tele avisa cada 20 s; si no se sabe nada de ella en un minuto, se da por apagada. */
export const TV_BEAT_MS = 20_000;
export const TV_FRESH_MS = 60_000;
/** Un envío deja de verse si el móvil que lo mandó lleva un minuto y medio sin dar señales. */
export const CAST_STALE_MS = 90_000;
/** Sugerencias que se guardan a la vez en un interrogatorio en directo. */
export const TIPS_MAX = 6;

const CASTABLE: ReadonlySet<Task['kind']> = new Set(['read', 'choice', 'match', 'order', 'body', 'prints', 'cipher', 'frames', 'interview', 'confront', 'search', 'home']);

/** Tareas que tiene sentido ver en grande: documentos, pruebas, cámaras e interrogatorios y la escena del crimen por la cámara de pecho (no candados ni RA). */
export const castable = (t: Task) => CASTABLE.has(t.kind);

export const tvPresent = (s: RoomState, now: number) => !!s.tvAt && now - s.tvAt < TV_FRESH_MS;

/** Lo que se ve en la tele: vale mientras la partida siga y quien lo mandó siga en la sala y conectado. */
export function liveCast(s: RoomState, now: number): Cast | null {
  const c = s.cast;
  if (!c || s.phase !== 'playing') return null;
  const p = s.players.find((x) => x.id === c.by);
  if (!p || now - p.seenAt > CAST_STALE_MS) return null;
  return c;
}

/** Preguntas que aún se pueden hacer en un interrogatorio (las que se pueden sugerir). */
export function openQuestions(task: InterviewTask, asked: string[]) {
  const run = simulateInterview(task, asked);
  if (run.failed || run.ok) return [];
  return task.questions.filter((q) => !run.asked.includes(q.id) && (!q.after || run.asked.includes(q.after)));
}
