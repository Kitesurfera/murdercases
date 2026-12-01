// Perfil, chapas y casos asignados: viven en este dispositivo (localStorage).
import { useSyncExternalStore } from 'react';
import { LANGS, type CaseRef, type Difficulty, type Lang, type RoleId } from '../game/types';

export interface Profile {
  playerId: string;
  name: string;
  lang: Lang;
  vibrate: boolean;
  sound: boolean;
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

export interface LocalData {
  profile: Profile;
  badges: BadgeEntry[];
  assigned: AssignedCase[];
  lastRoom?: { code: string; at: number };
}

const KEY = 'expediente-nocturno:v1';

function randomId() {
  const c = (globalThis as any).crypto;
  if (c?.randomUUID) return c.randomUUID() as string;
  return `p-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

function detectLang(): Lang {
  const nav = (typeof navigator !== 'undefined' ? navigator.language : 'es').slice(0, 2).toLowerCase();
  return (LANGS as readonly string[]).includes(nav) ? (nav as Lang) : 'es';
}

function fresh(): LocalData {
  return { profile: { playerId: randomId(), name: '', lang: detectLang(), vibrate: true, sound: true }, badges: [], assigned: [] };
}

function load(): LocalData {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return fresh();
    const d = JSON.parse(raw) as Partial<LocalData>;
    const base = fresh();
    return {
      profile: { ...base.profile, ...(d.profile ?? {}) },
      badges: Array.isArray(d.badges) ? d.badges : [],
      assigned: Array.isArray(d.assigned) ? d.assigned : [],
      lastRoom: d.lastRoom,
    };
  } catch {
    return fresh();
  }
}

let data: LocalData = load();
const listeners = new Set<() => void>();

function save() {
  try {
    localStorage.setItem(KEY, JSON.stringify(data));
  } catch {
    /* modo privado o almacenamiento bloqueado: seguimos en memoria */
  }
  listeners.forEach((l) => l());
}

// Asegura que el playerId persiste desde la primera visita.
save();

export const local = {
  get: () => data,
  subscribe(l: () => void) {
    listeners.add(l);
    return () => listeners.delete(l);
  },
  setProfile(p: Partial<Profile>) {
    data = { ...data, profile: { ...data.profile, ...p } };
    save();
  },
  addBadge(b: BadgeEntry): boolean {
    if (data.badges.some((x) => x.room === b.room && x.caseRef.id === b.caseRef.id)) return false;
    data = { ...data, badges: [b, ...data.badges] };
    save();
    return true;
  },
  addAssigned(a: AssignedCase): boolean {
    if (data.assigned.some((x) => x.ref.id === a.ref.id)) return false;
    data = { ...data, assigned: [a, ...data.assigned] };
    save();
    return true;
  },
  setLastRoom(code: string | null) {
    if ((data.lastRoom?.code ?? null) === code) return;
    data = { ...data, lastRoom: code ? { code, at: Date.now() } : undefined };
    save();
  },
  reset() {
    const keep = data.profile;
    data = { ...fresh(), profile: keep };
    save();
  },
};

export function useLocal(): LocalData {
  return useSyncExternalStore(local.subscribe, local.get, local.get);
}

export function rankIndex(solved: number): number {
  const thresholds = [0, 1, 3, 6, 10, 20];
  let r = 0;
  thresholds.forEach((t, i) => solved >= t && (r = i));
  return r;
}
export const RANK_THRESHOLDS = [0, 1, 3, 6, 10, 20];
