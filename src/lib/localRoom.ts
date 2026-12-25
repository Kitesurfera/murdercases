// Partidas en un solo móvil: la misma lógica que el servidor (server/game.ts), pero la sala vive en este
// teléfono. Funcionan sin conexión (con la app ya guardada por el service worker) y sin cuenta.
// El jugador lleva los seis papeles; vale para jugar solo o pasándose el móvil.
import { applyAction, freezeLevel, GameError, newRoom, setCall, setHome } from '../../server/game';
import { ROLE_IDS, type Action, type ActionResponse, type CaseRef, type RoomState } from '../game/types';
import type { CourseId } from '../game/diplomas';
import { callsOn } from './callsOn';
import { local } from './storage';

const KEY = 'mc:local:';
/** Las salas del servidor son 4 letras; las de este móvil, 4 cifras. */
export const isLocalCode = (code: string) => /^\d{4}$/.test(code);

export function loadLocalRoom(code: string): RoomState | null {
  try {
    const raw = localStorage.getItem(KEY + code);
    return raw ? (JSON.parse(raw) as RoomState) : null;
  } catch {
    return null;
  }
}

function save(s: RoomState) {
  try {
    localStorage.setItem(KEY + s.code, JSON.stringify(s));
  } catch {
    /* sin almacenamiento: la partida dura lo que la pestaña */
  }
}

/**
 * Crea la sala en este móvil y la deja ya en juego, con todos los papeles para el jugador. Un capítulo de campaña
 * se adapta a su rango (si juega con cuenta y no lo quiere «como está escrito»).
 */
export function createLocalRoom(caseRef: CaseRef, name: string, opts: { rank?: number; fixed?: boolean; dipl?: CourseId[]; av?: string } = {}): string {
  let code = '';
  do code = String(1000 + Math.floor(Math.random() * 9000));
  while (loadLocalRoom(code));
  const now = Date.now();
  const playerId = local.get().profile.playerId;
  const s = newRoom(code, playerId, { type: 'create', caseRef, name, ...opts }, now);
  s.players[0].roles = [...ROLE_IDS];
  freezeLevel(s);
  if (callsOn()) {
    setCall(s);
    setHome(s);
  }
  s.phase = 'playing';
  s.startedAt = now;
  s.log.push({ at: now, kind: 'start', by: playerId });
  save(s);
  return code;
}

export function localAct(code: string, action: Action): ActionResponse {
  const now = Date.now();
  const prev = loadLocalRoom(code);
  if (!prev) return { ok: false, error: 'not-found', now };
  try {
    const r = applyAction(prev, local.get().profile.playerId, action, now);
    if (r.dirty) save(r.state);
    return { ok: true, state: r.state, correct: r.correct, now };
  } catch (e) {
    if (e instanceof GameError) return { ok: false, error: e.message, now };
    throw e;
  }
}

/** Borra las partidas de este móvil que terminaron hace más de una semana o llevan un mes paradas. */
export function purgeLocalRooms() {
  try {
    for (let i = localStorage.length - 1; i >= 0; i--) {
      const k = localStorage.key(i);
      if (!k?.startsWith(KEY)) continue;
      const s = JSON.parse(localStorage.getItem(k) ?? 'null') as RoomState | null;
      const age = Date.now() - (s?.updatedAt ?? 0);
      if (!s || (s.phase === 'ended' && age > 7 * 86400_000) || age > 30 * 86400_000) localStorage.removeItem(k);
    }
  } catch {
    /* nada */
  }
}
