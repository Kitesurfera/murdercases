// Expediente del detective (fase 18): lo que se guarda de cada partida de un jugador y lo que se calcula con
// ello en Logros: experiencia y rango, especialidades por tipo de tarea, estadísticas por rol, récords de cada
// caso, rachas, distinciones y casos que se escaparon. Puro: lo usan el cliente, el servidor y los tests.
import { tasksInPlay } from './call.js';
import type { BadgeEntry, Look, LookOutfit } from './account.js';
import { encodeAvatar, randomAvatar } from './avatar.js';
import { hashString, rng } from './rng.js';
import { DIPLOMA_XP, mergeDiplomas, type Diploma } from './diplomas.js';
import { ROLE_IDS, type AwardId, type Case, type CaseRef, type Difficulty, type Person, type RoleId, type RoomState, type Task } from './types.js';

export type TaskKind = Task['kind'];

/** Lo que hizo un jugador en los roles que llevaba: tareas resueltas, errores y niveles de ayuda pedidos. */
export interface RoleTally {
  t: number;
  e: number;
  h: number;
}

/** Una partida terminada (resuelta o no) vista desde un jugador. */
export interface PlayRecord {
  room: string;
  caseRef: CaseRef;
  difficulty: Difficulty;
  minutes: number;
  solved: boolean;
  stars: number;
  timeMs: number;
  score?: number;
  /** Ayudas y errores de todo el equipo (como en la chapa). */
  hints: number;
  mistakes: number;
  roles: RoleId[];
  /** Tareas que resolvió este jugador, por tipo. */
  tasks: Partial<Record<TaskKind, number>>;
  /** Por rol que llevaba: tareas de ese rol resueltas por el equipo, errores y ayudas en ellas. */
  perRole: Partial<Record<RoleId, RoleTally>>;
  /** Distinciones de sus roles y las de todo el equipo (rapidez). */
  awards: AwardId[];
  at: number;
  /** Sacado de una chapa anterior al expediente: no tiene el detalle de tareas ni distinciones. */
  legacy?: boolean;
}

/** El registro de un jugador al terminar una partida (null si no jugó en ella o no ha terminado). */
export function recordFrom(state: RoomState, c: Case, playerId: string): PlayRecord | null {
  const me = state.players.find((p) => p.id === playerId);
  const r = state.result;
  if (!me || state.phase !== 'ended' || !r) return null;
  const tasks: Partial<Record<TaskKind, number>> = {};
  for (const [id, s] of Object.entries(state.solved)) {
    if (s.by !== playerId) continue;
    const t = c.tasks.find((x) => x.id === id);
    if (t) tasks[t.kind] = (tasks[t.kind] ?? 0) + 1;
  }
  const perRole: Partial<Record<RoleId, RoleTally>> = {};
  for (const role of me.roles) {
    const mine = tasksInPlay(c, state).filter((t) => t.role === role);
    perRole[role] = {
      t: mine.filter((t) => state.solved[t.id]).length,
      e: mine.reduce((a, t) => a + (state.errs?.[t.id] ?? 0), 0),
      h: [...state.hints, ...(state.live?.assist ?? [])].filter((h) => mine.some((t) => t.id === h)).length,
    };
  }
  const awards = (r.score?.awards ?? []).filter((a) => !a.role || me.roles.includes(a.role)).map((a) => a.id);
  return {
    room: state.code,
    caseRef: state.caseRef,
    difficulty: c.difficulty,
    minutes: c.minutes,
    solved: r.solved,
    stars: r.stars,
    timeMs: r.timeMs,
    ...(r.score ? { score: r.score.total } : {}),
    hints: r.hints,
    mistakes: r.mistakes,
    roles: me.roles,
    tasks,
    perRole,
    awards,
    at: state.endedAt ?? Date.now(),
  };
}

/** Partidas que se guardan en la cuenta (las más recientes). */
export const MAX_RECORDS = 400;

export const recordKey = (x: { room: string; caseRef: CaseRef }) => `${x.room}|${x.caseRef.id}`;

/** Registros más las chapas antiguas que no tienen registro (resueltas, sin detalle), del más reciente al más antiguo. */
export function allRecords(records: PlayRecord[], badges: BadgeEntry[]): PlayRecord[] {
  const out = new Map<string, PlayRecord>();
  for (const r of records) if (!out.has(recordKey(r))) out.set(recordKey(r), r);
  for (const b of badges) {
    if (out.has(recordKey(b))) continue;
    out.set(recordKey(b), {
      room: b.room,
      caseRef: b.caseRef,
      difficulty: b.difficulty,
      minutes: b.minutes,
      solved: true,
      stars: b.stars,
      timeMs: b.timeMs,
      ...(b.score !== undefined ? { score: b.score } : {}),
      hints: b.hints,
      mistakes: b.mistakes,
      roles: b.roles,
      tasks: {},
      perRole: {},
      awards: [],
      at: b.solvedAt,
      legacy: true,
    });
  }
  return [...out.values()].sort((a, b) => b.at - a.at);
}

// ---------- Experiencia y rango ----------

/** Experiencia base de un caso resuelto según la dificultad. */
export const DIFF_XP: Record<Difficulty, number> = { 1: 100, 2: 160, 3: 250, 4: 400 };
export const AWARD_XP = 20;

/**
 * Experiencia de una partida. Resuelta: la base de su dificultad, un 15 % más por estrella, un 30 % más si el
 * equipo no pidió ayudas y 20 por distinción. Sin resolver: un 20 % de la base (también se aprende).
 */
export function xpOf(r: Pick<PlayRecord, 'difficulty' | 'solved' | 'stars' | 'hints' | 'awards'>): number {
  const base = DIFF_XP[r.difficulty] ?? DIFF_XP[1];
  if (!r.solved) return Math.round(base * 0.2);
  return base + r.stars * Math.round(base * 0.15) + (r.hints === 0 ? Math.round(base * 0.3) : 0) + r.awards.length * AWARD_XP;
}

/** Experiencia mínima de cada rango (Cadete, Agente, Detective, Subinspector… Leyenda: ver strings). */
export const RANK_XP = [0, 100, 400, 900, 1700, 2800, 4500, 7000, 11000];

export function rankOf(xp: number): { index: number; next?: number; floor: number; progress: number } {
  let index = 0;
  RANK_XP.forEach((t, i) => xp >= t && (index = i));
  const floor = RANK_XP[index];
  const next = RANK_XP[index + 1];
  return { index, floor, ...(next !== undefined ? { next } : {}), progress: next === undefined ? 1 : (xp - floor) / (next - floor) };
}

// ---------- Especialidades ----------

export type SpecialtyId = 'autopsy' | 'clock' | 'digital' | 'interview' | 'prints' | 'scene' | 'blood' | 'ballistics' | 'cctv' | 'codes' | 'threads' | 'docs';

/** Cada especialidad suma las tareas de unos tipos. Las de lectura y las de elegir una opción no cuentan. */
export const SPECIALTIES: { id: SpecialtyId; icon: string; kinds: TaskKind[] }[] = [
  { id: 'autopsy', icon: '🩻', kinds: ['body', 'gunshot', 'tox', 'dna'] },
  { id: 'clock', icon: '🌡️', kinds: ['deathtime', 'insects'] },
  { id: 'digital', icon: '💾', kinds: ['pattern', 'recover', 'exif', 'antenna', 'enf'] },
  { id: 'docs', icon: '🖋️', kinds: ['signature', 'uvdoc', 'printdots', 'typewriter'] },
  { id: 'interview', icon: '🎙️', kinds: ['interview', 'confront', 'composite'] },
  { id: 'prints', icon: '🖐️', kinds: ['prints'] },
  { id: 'scene', icon: '🔦', kinds: ['search', 'diorama', 'shoe', 'fibres', 'toolmark', 'photo'] },
  { id: 'blood', icon: '🩸', kinds: ['blood'] },
  { id: 'ballistics', icon: '🎯', kinds: ['trajectory', 'microscope'] },
  { id: 'cctv', icon: '📹', kinds: ['frames'] },
  { id: 'codes', icon: '🔐', kinds: ['cipher', 'code'] },
  { id: 'threads', icon: '🧵', kinds: ['order', 'match'] },
];

/** Tareas para cada grado de una especialidad: I, II y III. */
export const TIERS = [5, 15, 40];

export interface Specialty {
  id: SpecialtyId;
  icon: string;
  count: number;
  /** 0 = aún sin grado; 1–3 = grado I–III. */
  tier: number;
  /** Tareas para el siguiente grado (sin valor: grado máximo). */
  next?: number;
}

export function specialties(records: PlayRecord[]): Specialty[] {
  return SPECIALTIES.map(({ id, icon, kinds }) => {
    const count = records.reduce((a, r) => a + kinds.reduce((b, k) => b + (r.tasks[k] ?? 0), 0), 0);
    const tier = TIERS.filter((t) => count >= t).length;
    return { id, icon, count, tier, ...(tier < TIERS.length ? { next: TIERS[tier] } : {}) };
  });
}

// ---------- Por rol ----------

export interface RoleStats {
  role: RoleId;
  /** Partidas con ese rol, resueltas o no. */
  games: number;
  solved: number;
  tasks: number;
  mistakes: number;
  hints: number;
  /** Aciertos / (aciertos + errores), con el detalle de las partidas que lo tienen; sin valor si no hay datos. */
  accuracy?: number;
}

export function roleStats(records: PlayRecord[]): RoleStats[] {
  return ROLE_IDS.map((role) => {
    const mine = records.filter((r) => r.roles.includes(role));
    const tallies = mine.map((r) => r.perRole[role]).filter((x): x is RoleTally => !!x);
    const tasks = tallies.reduce((a, x) => a + x.t, 0);
    const mistakes = tallies.reduce((a, x) => a + x.e, 0);
    const hints = tallies.reduce((a, x) => a + x.h, 0);
    return {
      role,
      games: mine.length,
      solved: mine.filter((r) => r.solved).length,
      tasks,
      mistakes,
      hints,
      ...(tasks + mistakes > 0 ? { accuracy: tasks / (tasks + mistakes) } : {}),
    };
  });
}

/** El rol con más partidas (a igualdad, el de más tareas); sin valor si aún no hay partidas. */
export function favouriteRole(stats: RoleStats[]): RoleId | undefined {
  const best = [...stats].sort((a, b) => b.games - a.games || b.tasks - a.tasks)[0];
  return best && best.games > 0 ? best.role : undefined;
}

// ---------- Récords, rachas, distinciones y casos que se escaparon ----------

export interface CaseBest {
  caseRef: CaseRef;
  difficulty: Difficulty;
  plays: number;
  solves: number;
  /** Mejor tiempo y puntuación entre las partidas resueltas. */
  bestTimeMs?: number;
  bestScore?: number;
  bestStars: number;
  lastAt: number;
}

/** Récord de cada caso jugado, del jugado más recientemente al más antiguo. */
export function caseBests(records: PlayRecord[]): CaseBest[] {
  const map = new Map<string, CaseBest>();
  for (const r of records) {
    const id = r.caseRef.id;
    const b = map.get(id) ?? { caseRef: r.caseRef, difficulty: r.difficulty, plays: 0, solves: 0, bestStars: 0, lastAt: 0 };
    b.plays++;
    b.lastAt = Math.max(b.lastAt, r.at);
    if (r.solved) {
      b.solves++;
      b.bestStars = Math.max(b.bestStars, r.stars);
      if (b.bestTimeMs === undefined || r.timeMs < b.bestTimeMs) b.bestTimeMs = r.timeMs;
      if (r.score !== undefined && (b.bestScore === undefined || r.score > b.bestScore)) b.bestScore = r.score;
    }
    map.set(id, b);
  }
  return [...map.values()].sort((a, b) => b.lastAt - a.lastAt);
}

/** Casos resueltos seguidos: la racha que llevas ahora y la mejor. */
export function streaks(records: PlayRecord[]): { current: number; best: number } {
  const byTime = [...records].sort((a, b) => a.at - b.at);
  let run = 0;
  let best = 0;
  for (const r of byTime) {
    run = r.solved ? run + 1 : 0;
    best = Math.max(best, run);
  }
  return { current: run, best };
}

export const AWARD_IDS: AwardId[] = ['mvp', 'flawless', 'sharp', 'speed', 'closer'];

export function awardCounts(records: PlayRecord[]): Record<AwardId, number> {
  const out = Object.fromEntries(AWARD_IDS.map((a) => [a, 0])) as Record<AwardId, number>;
  for (const r of records) for (const a of r.awards) if (a in out) out[a]++;
  return out;
}

/** Casos que se escaparon y no se han resuelto después, del más reciente al más antiguo. */
export function missedCases(records: PlayRecord[]): PlayRecord[] {
  const out: PlayRecord[] = [];
  const seen = new Set<string>();
  for (const r of [...records].sort((a, b) => b.at - a.at)) {
    const id = r.caseRef.id;
    if (seen.has(id)) continue;
    seen.add(id);
    if (!r.solved) out.push(r);
  }
  return out;
}

export interface Dossier {
  records: PlayRecord[];
  /** Experiencia total: partidas y diplomas de la Academia. */
  xp: number;
  /** La parte de la experiencia que viene de los diplomas. */
  academyXp: number;
  diplomas: Diploma[];
  rank: ReturnType<typeof rankOf>;
  solved: number;
  played: number;
  stars: number;
  bestScore: number;
  /** Tiempo total de investigación (todas las partidas). */
  dutyMs: number;
  streak: { current: number; best: number };
  specialties: Specialty[];
  roles: RoleStats[];
  favourite?: RoleId;
  awards: Record<AwardId, number>;
  cases: CaseBest[];
  missed: PlayRecord[];
}

export function buildDossier(recordsIn: PlayRecord[], badges: BadgeEntry[], diplomasIn: Diploma[] = []): Dossier {
  const records = allRecords(recordsIn, badges);
  const diplomas = mergeDiplomas(diplomasIn);
  const academyXp = diplomas.length * DIPLOMA_XP;
  const xp = records.reduce((a, r) => a + xpOf(r), 0) + academyXp;
  const roles = roleStats(records);
  const fav = favouriteRole(roles);
  return {
    records,
    xp,
    academyXp,
    diplomas,
    rank: rankOf(xp),
    solved: records.filter((r) => r.solved).length,
    played: records.length,
    stars: records.reduce((a, r) => a + (r.solved ? r.stars : 0), 0),
    bestScore: records.reduce((a, r) => Math.max(a, r.score ?? 0), 0),
    dutyMs: records.reduce((a, r) => a + r.timeMs, 0),
    streak: streaks(records),
    specialties: specialties(records),
    roles,
    ...(fav ? { favourite: fav } : {}),
    awards: awardCounts(records),
    cases: caseBests(records),
    missed: missedCases(records),
  };
}

// ---------- Validación (el servidor no se fía de lo que llega) ----------

const isObj = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null && !Array.isArray(x);
const num = (x: unknown, lo: number, hi: number) => (typeof x === 'number' && Number.isFinite(x) ? Math.min(hi, Math.max(lo, x)) : lo);
const TASK_KINDS = new Set<string>(['read', 'code', 'call', 'home', 'choice', 'search', 'confront', 'order', 'match', 'body', 'prints', 'cipher', 'frames', 'interview', 'diorama', 'blood', 'trajectory', 'gunshot', 'deathtime', 'insects', 'tox', 'shoe', 'dna', 'fibres', 'microscope', 'toolmark', 'antenna', 'enf', 'composite', 'pattern', 'recover', 'exif', 'signature', 'uvdoc', 'printdots', 'typewriter', 'photo']);

/** Tipos de tarea que acepta el registro. Las fases nuevas añaden los suyos aquí. */
export function addTaskKinds(...kinds: string[]) {
  kinds.forEach((k) => TASK_KINDS.add(k));
}

export function sanitizeRecord(x: unknown): PlayRecord | null {
  if (!isObj(x) || typeof x.room !== 'string' || x.room.length > 8 || !isObj(x.caseRef) || typeof x.caseRef.id !== 'string' || x.caseRef.id.length > 64) return null;
  if (typeof x.at !== 'number' || typeof x.solved !== 'boolean') return null;
  const d = num(x.difficulty, 1, 4);
  const roles = (Array.isArray(x.roles) ? x.roles : []).filter((r): r is RoleId => (ROLE_IDS as readonly string[]).includes(r as string)).slice(0, 6);
  const tasks: Partial<Record<TaskKind, number>> = {};
  if (isObj(x.tasks)) for (const [k, v] of Object.entries(x.tasks)) if (TASK_KINDS.has(k)) tasks[k as TaskKind] = Math.round(num(v, 0, 99));
  const perRole: Partial<Record<RoleId, RoleTally>> = {};
  if (isObj(x.perRole))
    for (const [k, v] of Object.entries(x.perRole))
      if ((ROLE_IDS as readonly string[]).includes(k) && isObj(v)) perRole[k as RoleId] = { t: Math.round(num(v.t, 0, 99)), e: Math.round(num(v.e, 0, 999)), h: Math.round(num(v.h, 0, 999)) };
  const awards = (Array.isArray(x.awards) ? x.awards : []).filter((a): a is AwardId => (AWARD_IDS as string[]).includes(a as string)).slice(0, 10);
  const ref = x.caseRef as Record<string, unknown>;
  const gen = isObj(ref.gen) ? ref.gen : undefined;
  const caseRef: CaseRef = gen
    ? { id: ref.id as string, gen: { seed: num(gen.seed, 0, 2 ** 32), difficulty: num(gen.difficulty, 1, 4) as Difficulty, minutes: num(gen.minutes, 5, 200), v: num(gen.v, 1, 99), ...(gen.express === true ? { express: true as const } : {}) } }
    : { id: ref.id as string, ...([1, 2, 3, 4].includes(ref.lvl as number) ? { lvl: ref.lvl as Difficulty } : {}) };
  return {
    room: x.room,
    caseRef,
    difficulty: Math.round(d) as Difficulty,
    minutes: Math.round(num(x.minutes, 5, 200)),
    solved: x.solved,
    stars: Math.round(num(x.stars, 0, 3)),
    timeMs: Math.round(num(x.timeMs, 0, 24 * 3600_000)),
    ...(typeof x.score === 'number' ? { score: Math.round(num(x.score, 0, 1e6)) } : {}),
    hints: Math.round(num(x.hints, 0, 999)),
    mistakes: Math.round(num(x.mistakes, 0, 999)),
    roles,
    tasks,
    perRole,
    awards,
    at: x.at,
    ...(x.legacy === true ? { legacy: true } : {}),
  };
}

/** Une dos listas de registros sin repetir partidas, del más reciente al más antiguo (como mucho `max`). */
export function mergeRecords(a: PlayRecord[] = [], b: PlayRecord[] = [], max = MAX_RECORDS): PlayRecord[] {
  const map = new Map<string, PlayRecord>();
  for (const r of [...a, ...b]) if (!map.has(recordKey(r))) map.set(recordKey(r), r);
  return [...map.values()].sort((x, y) => y.at - x.at).slice(0, max);
}

// ---------- El retrato del expediente ----------

/** El retrato elegido o, si aún no hay, uno que sale del playerId (con gabardina y sombrero). */
export function lookOf(look: Look | undefined, playerId: string): Look {
  if (look) return look;
  const h = hashString(`look:${playerId}`);
  return { seed: h % 100000, g: (h >>> 17) & 1 ? 'f' : 'm', outfit: 'detective' };
}

/** El código del avatar: el que se ha hecho el jugador o, si aún no ha tocado nada, uno a partir de su retrato de siempre. */
export function avatarOf(look: Look): string {
  if (look.av) return look.av;
  const r = rng(look.seed * 31 + 7);
  const trench = look.outfit === 'detective';
  return encodeAvatar(
    randomAvatar(() => r.next(), { body: look.g, wear: look.outfit, hat: trench ? 'fedora' : 'none', ...(trench ? { wearC: 'camel' as const, hatC: 'brown' as const } : {}), bg: 'office', pose: 'calm' }),
  );
}

/** El avatar de alguien de la sala: el que mandó al entrar o, si no lo mandó (una app antigua), el que le toca por su id. */
export const avatarOfPlayer = (p: { id: string; av?: string }): string => p.av ?? avatarOf(lookOf(undefined, p.id));

/** El jugador como personaje, para dibujar su ficha con el mismo retrato que los sospechosos. */
export function lookPerson(look: Look, name: string): Person {
  return { id: 'me', name, role: '', bio: '', gender: look.g, avatar: look.seed, age: 30 + (look.seed % 26), outfit: look.outfit as LookOutfit, look: avatarOf(look) };
}
