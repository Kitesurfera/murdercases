// Datos de progreso que se guardan en la cuenta (y en el navegador). Compartido por cliente y servidor.
import { MAX_RECORDS, mergeRecords, sanitizeRecord, type PlayRecord } from './dossier.js';
import { mergeDiplomas, sanitizeDiplomas, type Diploma } from './diplomas.js';
import { cleanAvatar } from './avatar.js';
import { LANGS, type CaseRef, type Difficulty, type Lang, type RoleId } from './types.js';

/** Ropa que se puede elegir para el retrato del expediente. */
export const LOOK_OUTFITS = ['detective', 'suit', 'uniform', 'casual', 'press', 'doctor'] as const;
export type LookOutfit = (typeof LOOK_OUTFITS)[number];

/** El retrato del jugador en su expediente: el avatar que se ha hecho (fase 51) o, si no, uno a partir de la semilla. */
export interface Look {
  seed: number;
  g: 'f' | 'm';
  outfit: LookOutfit;
  /** Código del avatar (game/avatar.ts). */
  av?: string;
}

export interface Profile {
  playerId: string;
  name: string;
  lang: Lang;
  vibrate: boolean;
  sound: boolean;
  /** Votación antes de acusar que abre este jugador: secreta (sin valor) o en equipo. */
  voteMode?: 'secret' | 'team';
  /** Nivel de los capítulos de campaña que abre este jugador: adaptado al equipo (sin valor) o como está escrito. */
  campaignLevel?: 'adaptive' | 'written';
  /** Guía dentro de los casos: solo a los nuevos (sin valor), siempre o nunca. */
  guide?: 'on' | 'off';
  /** Retrato del expediente (sin valor: uno que sale del playerId). */
  look?: Look;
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
  /** Los avatares del equipo, en el mismo orden (desde la fase 88: para la foto de la comisaría). */
  looks?: string[];
  solvedAt: number;
  score?: number;
}

export interface AssignedCase {
  ref: CaseRef;
  /** De qué caso salió (los antiguos, asignados al resolver otro) o `{ id: 'generator' }` si se pidió al generador. */
  from: CaseRef;
  createdAt: number;
  /** Cuándo lo eliminó el jugador (se guarda para que no vuelva al sincronizar con otro móvil). */
  hidden?: number;
  /** Cuándo lo sacó de la papelera: manda lo último que hizo. */
  back?: number;
}

/** `from` de los casos escritos que están aquí solo porque se eliminaron alguna vez. */
export const CATALOG = 'catalog';
/** ¿Está en la papelera? */
export const isHidden = (a: Pick<AssignedCase, 'hidden' | 'back'>) => (a.hidden ?? 0) > (a.back ?? 0);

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
  /** Expediente: cada partida terminada, resuelta o no (las chapas antiguas no lo tienen). */
  records?: PlayRecord[];
  /** Academia: un diploma por técnica aprobada (fase 38). */
  diplomas?: Diploma[];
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
  // De eliminar y recuperar un caso, en cada copia, vale lo más reciente.
  for (const x of [...a.assigned, ...b.assigned]) {
    const old = assigned.get(x.ref.id);
    const hidden = Math.max(old?.hidden ?? 0, x.hidden ?? 0);
    const back = Math.max(old?.back ?? 0, x.back ?? 0);
    const { hidden: _h, back: _b, ...base } = old ?? x;
    assigned.set(x.ref.id, { ...base, ...(hidden ? { hidden } : {}), ...(back ? { back } : {}) });
  }
  const lastRoom = !a.lastRoom ? b.lastRoom : !b.lastRoom ? a.lastRoom : b.lastRoom.at >= a.lastRoom.at ? b.lastRoom : a.lastRoom;
  const records = mergeRecords(a.records, b.records);
  const diplomas = mergeDiplomas(a.diplomas, b.diplomas);
  return {
    profile: b.profile.at >= a.profile.at ? b.profile : a.profile,
    badges: [...badges.values()].sort((x, y) => y.solvedAt - x.solvedAt),
    assigned: [...assigned.values()].sort((x, y) => y.createdAt - x.createdAt),
    ...(lastRoom ? { lastRoom } : {}),
    ...(records.length ? { records } : {}),
    ...(diplomas.length ? { diplomas } : {}),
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
    campaignLevel: p.campaignLevel === 'written' ? ('written' as const) : ('adaptive' as const),
    ...(p.guide === 'on' || p.guide === 'off' ? { guide: p.guide as 'on' | 'off' } : {}),
    ...(sanitizeLook(p.look) ? { look: sanitizeLook(p.look)! } : {}),
    at: typeof p.at === 'number' ? p.at : 0,
  };
  const badges = (Array.isArray(x.badges) ? x.badges : [])
    .filter((b): b is BadgeEntry => isObj(b) && typeof b.room === 'string' && isRef(b.caseRef) && typeof b.solvedAt === 'number' && typeof b.stars === 'number')
    .slice(0, 500);
  const assigned = (Array.isArray(x.assigned) ? x.assigned : [])
    .filter((a): a is AssignedCase => isObj(a) && isRef(a.ref) && isRef(a.from) && typeof a.createdAt === 'number')
    .map((a) => ({ ref: a.ref, from: a.from, createdAt: a.createdAt, ...(typeof a.hidden === 'number' ? { hidden: a.hidden } : {}), ...(typeof a.back === 'number' ? { back: a.back } : {}) }))
    .slice(0, 300);
  const lr = x.lastRoom;
  const lastRoom = isObj(lr) && typeof lr.code === 'string' && /^[A-Z]{0,4}$/.test(lr.code) && typeof lr.at === 'number' ? { code: lr.code, at: lr.at } : undefined;
  const records = (Array.isArray(x.records) ? x.records : []).slice(0, MAX_RECORDS).map(sanitizeRecord).filter((r): r is PlayRecord => !!r);
  const diplomas = sanitizeDiplomas(x.diplomas);
  return { profile, badges, assigned, ...(lastRoom ? { lastRoom } : {}), ...(records.length ? { records } : {}), ...(diplomas.length ? { diplomas } : {}) };
}

export function sanitizeLook(x: unknown): Look | null {
  if (!isObj(x) || typeof x.seed !== 'number' || !Number.isFinite(x.seed)) return null;
  const outfit = (LOOK_OUTFITS as readonly string[]).includes(x.outfit as string) ? (x.outfit as LookOutfit) : 'detective';
  const av = cleanAvatar(x.av);
  return { seed: Math.abs(Math.round(x.seed)) % 100000, g: x.g === 'f' ? 'f' : 'm', outfit, ...(av ? { av } : {}) };
}
