// Partida a distancia: lo que en la misma habitación se dice en voz alta, aquí se pasa por la app.
// Quién necesita cada pista 🔒, qué pistas tiene cada jugador y qué peticiones siguen abiertas. Sin React ni DOM,
// para usarlo igual en el servidor y en el móvil.
import { discoveredClues, findTask, normalizeCode } from './engine.js';
import type { Case, ChatMsg, Clue, Mail, Player, RoleId, RoomState, Task } from './types.js';

/** Un jugador cuenta como conectado si su móvil ha dado señal en el último minuto (el móvil la da cada 25 s). */
export const ONLINE_MS = 60_000;
export const isOnline = (p: Pick<Player, 'seenAt'>, now: number) => now - p.seenAt < ONLINE_MS;

const MONTHS = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const pad = (n: number) => String(n).padStart(2, '0');

/** Las fechas «14 de marzo» del texto (en español), como posibles códigos: día-mes y mes-día. */
function dateCodes(text: string): string[] {
  const out: string[] = [];
  const re = /(\d{1,2}) de (enero|febrero|marzo|abril|mayo|junio|julio|agosto|septiembre|octubre|noviembre|diciembre)/gi;
  for (const m of text.matchAll(re)) {
    const d = Number(m[1]);
    const mo = MONTHS.indexOf(m[2].toLowerCase()) + 1;
    out.push(pad(d) + pad(mo), pad(mo) + pad(d));
  }
  return out;
}

/** Casos en los que el dato no está escrito en la pista (la pista dice dónde buscarlo). */
const NEEDS_EXTRA: Record<string, Record<string, string[]>> = {
  'viento-levante': { 'c-pin': ['vl-a2'] },
};

/** Pistas de los casos generados que sirven a un tipo de tarea de otro rol (sin ser un código). */
const NEEDS_BY_KIND: Record<string, Task['kind'][]> = {
  'c-heights': ['frames'],
  'c-cipherkey': ['cipher'],
};

const needsCache = new WeakMap<Case, Needs>();

/**
 * Pista 🔒 → tareas de otros roles que la necesitan: los candados cuyo código sale en la pista (o en una de sus
 * fechas), y unas pocas pistas conocidas de los casos generados (las estaturas para la cámara, la clave del cifrado).
 * Hay que darle el caso en español: los ids no cambian con el idioma, pero las fechas se leen en español.
 */
export function clueNeeds(c: Case): Needs {
  const hit = needsCache.get(c);
  if (hit) return hit;
  const out: Record<string, string[]> = {};
  const source = (id: string) => c.tasks.find((t) => t.reveals.includes(id));
  for (const clue of Object.values(c.clues)) {
    if (!clue.private) continue;
    const from = source(clue.id);
    const text = normalizeCode(clue.text);
    const dates = dateCodes(clue.text);
    const need = new Set<string>();
    for (const t of c.tasks) {
      if (from && t.role === from.role) continue;
      if (t.kind === 'code') {
        const a = normalizeCode(t.answer);
        if (a && (text.includes(a) || dates.includes(a))) need.add(t.id);
      }
      if (NEEDS_BY_KIND[clue.id]?.includes(t.kind)) need.add(t.id);
    }
    for (const id of NEEDS_EXTRA[c.id]?.[clue.id] ?? []) if (findTask(c, id)) need.add(id);
    if (need.size) out[clue.id] = [...need];
  }
  needsCache.set(c, out);
  return out;
}

/** Pista 🔒 → tareas que la necesitan (ver `clueNeeds`, siempre sobre el caso en español). */
export type Needs = Record<string, string[]>;

/** Las pistas 🔒 que necesita una tarea (las que abren su candado). */
export function feedersOf(needs: Needs, taskId: string): string[] {
  return Object.keys(needs).filter((k) => needs[k].includes(taskId));
}

/** ¿Le ha llegado esta pista al jugador (a él o a todo el equipo)? */
export const receivedBy = (state: Pick<RoomState, 'mail'>, playerId: string, clueId: string) =>
  (state.mail ?? []).some((m) => m.kind === 'clue' && m.clue === clueId && (m.to === playerId || m.to === '*') && m.from !== playerId);

/** Una pista 🔒 que tiene un jugador: de sus roles (la encontró él) o pasada por otro. */
export interface HeldClue {
  clue: Clue;
  task: Task;
  /** La encontró uno de sus roles. */
  own: boolean;
  /** Quién se la pasó (la primera vez). */
  from?: string;
  at: number;
}

/** Las pistas 🔒 que tiene un jugador: las que encontraron sus roles y las que le han pasado. */
export function heldClues(c: Case, state: Pick<RoomState, 'solved' | 'players' | 'mail'>, playerId: string): HeldClue[] {
  const roles: RoleId[] = state.players.find((p) => p.id === playerId)?.roles ?? [];
  const out: HeldClue[] = [];
  const seen = new Set<string>();
  for (const d of discoveredClues(c, state)) {
    if (!d.clue.private) continue;
    if (roles.includes(d.task.role)) {
      out.push({ clue: d.clue, task: d.task, own: true, at: d.at });
      seen.add(d.clue.id);
    }
  }
  for (const m of state.mail ?? []) {
    if (m.kind !== 'clue' || !m.clue || seen.has(m.clue) || m.from === playerId || (m.to !== playerId && m.to !== '*')) continue;
    const clue = c.clues[m.clue];
    const task = c.tasks.find((t) => t.reveals.includes(m.clue!));
    if (!clue || !task) continue;
    out.push({ clue, task, own: false, from: m.from, at: m.at });
    seen.add(m.clue);
  }
  return out;
}

/** ¿Tiene el jugador esta pista 🔒 (la encontró o se la pasaron)? */
export const holds = (c: Case, state: Pick<RoomState, 'solved' | 'players' | 'mail'>, playerId: string, clueId: string) =>
  heldClues(c, state, playerId).some((h) => h.clue.id === clueId);

/** ¿Lo que se pasa (`clueId`, de `from` a `to`) contesta a esta petición? */
export function answers(needs: Needs, ask: Mail, clueId: string, from: string, to: string): boolean {
  if (ask.kind !== 'ask' || ask.done || !ask.task) return false;
  if (to !== ask.from && to !== '*') return false;
  const feeders = feedersOf(needs, ask.task);
  // Si no se sabe qué pista abre la tarea, vale cualquier pista que le pase a quien la pidió alguien a quien se la pidió.
  return feeders.length ? feeders.includes(clueId) : ask.to === from || ask.to === '*';
}

/** Peticiones abiertas que puede contestar este jugador (dirigidas a él o a todo el equipo, y que no hizo él). */
export function asksFor(state: Pick<RoomState, 'mail'>, playerId: string): Mail[] {
  return (state.mail ?? []).filter((m) => m.kind === 'ask' && !m.done && m.from !== playerId && (m.to === playerId || m.to === '*'));
}

/** Las pistas de este jugador que contestan a una petición: las que abren la tarea, o todas si no se sabe. */
export function answerCandidates(c: Case, needs: Needs, state: Pick<RoomState, 'solved' | 'players' | 'mail'>, playerId: string, ask: Mail): HeldClue[] {
  const held = heldClues(c, state, playerId);
  if (!ask.task) return [];
  const feeders = feedersOf(needs, ask.task);
  return feeders.length ? held.filter((h) => feeders.includes(h.clue.id)) : held;
}

/** ¿El mensaje de la radio es para este jugador (a todos, a él, o lo mandó él)? */
export const chatFor = (m: Pick<ChatMsg, 'to' | 'by'>, playerId: string) => m.to === '*' || m.to === playerId || m.by === playerId;

/** Para quién es una tarea: el jugador que lleva su rol. */
export const ownerOfRole = (state: Pick<RoomState, 'players'>, role: RoleId) => state.players.find((p) => p.roles.includes(role));

/**
 * Los jugadores que necesitan una pista 🔒 (los que llevan el rol de una tarea que la necesita y aún no la han
 * resuelto), para destacarlos al pasarla.
 */
export function whoNeeds(c: Case, needs: Needs, state: Pick<RoomState, 'solved' | 'players'>, clueId: string): { player: Player; task: Task }[] {
  const out: { player: Player; task: Task }[] = [];
  for (const id of needs[clueId] ?? []) {
    const t = findTask(c, id);
    if (!t || state.solved[t.id]) continue;
    const p = ownerOfRole(state, t.role);
    if (p && !out.some((o) => o.player.id === p.id)) out.push({ player: p, task: t });
  }
  return out;
}

/** Un enlace de videollamada válido: solo https, sin espacios, con un largo razonable. */
export function cleanCallUrl(u: unknown, max: number): string | null {
  if (typeof u !== 'string') return null;
  const t = u.trim();
  if (t.length > max || !/^https:\/\/[^\s<>"'`]+$/i.test(t)) return null;
  try {
    const url = new URL(t);
    return url.protocol === 'https:' && url.hostname.includes('.') ? url.toString() : null;
  } catch {
    return null;
  }
}
