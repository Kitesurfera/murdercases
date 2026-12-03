// Datos de progreso que se guardan en la cuenta (y en el navegador). Compartido por cliente y servidor.
import { LANGS, type CaseRef, type Difficulty, type Lang, type RoleId } from './types.js';

export interface Profile {
  playerId: string;
  name: string;
  lang: Lang;
  vibrate: boolean;
  sound: boolean;
  /** Votación antes de acusar que abre este jugador: secreta (sin valor) o en equipo. */
  voteMode?: 'secret' | 'team';
}

export interface BadgeEntry {
  room: string;
  caseRef: CaseRef;
  difficulty: Difficulty;
  minutes: number;
  stars: number;
  timeMs: number;
  hints: number;
  mistakes: number;
  roles: RoleId[];
  team: string[];
  solvedAt: number;
  score?: number;
}

export interface AssignedCase {
  ref: CaseRef;
  from: CaseRef;
  createdAt: number;
}

/** Última sala. `code: ''` significa «ya no hay partida en curso» (así el borrado también se sincroniza). */
export interface LastRoom {
  code: string;
  at: number;
}

/** Lo que se sincroniza con la cuenta. El playerId lo fija la propia cuenta. */
export interface SyncData {
  profile: Omit<Profile, 'playerId'> & { at: number };
  badges: BadgeEntry[];
  assigned: AssignedCase[];
  lastRoom?: LastRoom;
}

export interface AccountView {
  user: string;
  playerId: string;
  data: SyncData;
}

export const USER_RE = /^[\p{L}\p{N}][\p{L}\p{N} ._-]{1,22}[\p{L}\p{N}]$/u;
export const MIN_PASSWORD = 6;

export const normalizeUser = (u: string) => u.normalize('NFKC').trim().replace(/\s+/g, ' ').toLowerCase();

const badgeKey = (b: BadgeEntry) => `${b.room}|${b.caseRef.id}`;

/** Une dos copias del progreso sin perder nada: chapas y casos de ambas; perfil y última sala, el más reciente. */
export function mergeData(a: SyncData, b: SyncData): SyncData {
  const badges = new Map<string, BadgeEntry>();
  for (const x of [...a.badges, ...b.badges]) if (!badges.has(badgeKey(x))) badges.set(badgeKey(x), x);
  const assigned = new Map<string, AssignedCase>();
  for (const x of [...a.assigned, ...b.assigned]) if (!assigned.has(x.ref.id)) assigned.set(x.ref.id, x);
  const lastRoom = !a.lastRoom ? b.lastRoom : !b.lastRoom ? a.lastRoom : b.lastRoom.at >= a.lastRoom.at ? b.lastRoom : a.lastRoom;
  return {
    profile: b.profile.at >= a.profile.at ? b.profile : a.profile,
    badges: [...badges.values()].sort((x, y) => y.solvedAt - x.solvedAt),
    assigned: [...assigned.values()].sort((x, y) => y.createdAt - x.createdAt),
    ...(lastRoom ? { lastRoom } : {}),
  };
}

const isObj = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null && !Array.isArray(x);
const isRef = (x: unknown): x is CaseRef => isObj(x) && typeof x.id === 'string' && x.id.length <= 64;

/** Valida y recorta lo que llega del cliente (el servidor no se fía). */
export function sanitizeData(x: unknown): SyncData | null {
  if (!isObj(x) || !isObj(x.profile)) return null;
  const p = x.profile;
  const profile = {
    name: typeof p.name === 'string' ? p.name.slice(0, 24) : '',
    lang: (LANGS as readonly string[]).includes(p.lang as string) ? (p.lang as Lang) : 'es',
    vibrate: p.vibrate !== false,
    sound: p.sound !== false,
    voteMode: p.voteMode === 'team' ? ('team' as const) : ('secret' as const),
    at: typeof p.at === 'number' ? p.at : 0,
  };
  const badges = (Array.isArray(x.badges) ? x.badges : [])
    .filter((b): b is BadgeEntry => isObj(b) && typeof b.room === 'string' && isRef(b.caseRef) && typeof b.solvedAt === 'number' && typeof b.stars === 'number')
    .slice(0, 500);
  const assigned = (Array.isArray(x.assigned) ? x.assigned : [])
    .filter((a): a is AssignedCase => isObj(a) && isRef(a.ref) && isRef(a.from) && typeof a.createdAt === 'number')
    .slice(0, 300);
  const lr = x.lastRoom;
  const lastRoom = isObj(lr) && typeof lr.code === 'string' && /^[A-Z]{0,4}$/.test(lr.code) && typeof lr.at === 'number' ? { code: lr.code, at: lr.at } : undefined;
  return { profile, badges, assigned, ...(lastRoom ? { lastRoom } : {}) };
}
