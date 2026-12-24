// Perfil, chapas y casos asignados: viven en este dispositivo (localStorage).
import { useSyncExternalStore } from 'react';
import { CATALOG, isHidden, type AssignedCase, type BadgeEntry, type LastRoom, type Profile, type SyncData } from '../game/account';
import { mergeRecords, recordKey, type PlayRecord } from '../game/dossier';
import { mergeDiplomas, sanitizeDiplomas, type CourseId, type Diploma } from '../game/diplomas';
import { LANGS, type CaseRef, type Lang } from '../game/types';
import { migrateKey } from './keys';

export type { AssignedCase, BadgeEntry, Profile } from '../game/account';

export interface LocalData {
  profile: Profile;
  /** Cuándo se cambió el perfil por última vez (para sincronizar con la cuenta). */
  profileAt: number;
  badges: BadgeEntry[];
  assigned: AssignedCase[];
  lastRoom?: LastRoom;
  /** Expediente: las partidas terminadas, resueltas o no. */
  records: PlayRecord[];
  /** Academia: diplomas de las técnicas aprobadas. */
  diplomas: Diploma[];
}

const KEY = 'murdercase:v1';
/** El recorrido por la pantalla de la partida ya se ha visto en este móvil (ui/Coach.tsx). */
export const TOUR_KEY = 'mc:coach:tour';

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
  return { profile: { playerId: randomId(), name: '', lang: detectLang(), vibrate: true, sound: true }, profileAt: 0, badges: [], assigned: [], records: [], diplomas: [] };
}

function load(): LocalData {
  migrateKey('expediente-nocturno:v1', KEY);
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return fresh();
    const d = JSON.parse(raw) as Partial<LocalData>;
    const base = fresh();
    return {
      profile: { ...base.profile, ...(d.profile ?? {}) },
      profileAt: typeof d.profileAt === 'number' ? d.profileAt : 0,
      badges: Array.isArray(d.badges) ? d.badges : [],
      assigned: Array.isArray(d.assigned) ? d.assigned : [],
      lastRoom: d.lastRoom,
      records: Array.isArray(d.records) ? d.records : [],
      diplomas: sanitizeDiplomas(d.diplomas),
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
    data = { ...data, profile: { ...data.profile, ...p }, profileAt: Date.now() };
    save();
  },
  addBadge(b: BadgeEntry): boolean {
    if (data.badges.some((x) => x.room === b.room && x.caseRef.id === b.caseRef.id)) return false;
    data = { ...data, badges: [b, ...data.badges] };
    save();
    return true;
  },
  /** Guarda la partida en el expediente (una vez por sala y caso). */
  addRecord(r: PlayRecord): boolean {
    if (data.records.some((x) => recordKey(x) === recordKey(r))) return false;
    data = { ...data, records: mergeRecords([r], data.records) };
    save();
    return true;
  },
  /** Diploma de la Academia (uno por técnica: si ya lo tenía, se queda el primero). */
  addDiploma(id: CourseId, at = Date.now()): boolean {
    if (data.diplomas.some((d) => d.id === id)) return false;
    data = { ...data, diplomas: mergeDiplomas(data.diplomas, [{ id, at }]) };
    save();
    return true;
  },
  addAssigned(a: AssignedCase): boolean {
    if (data.assigned.some((x) => x.ref.id === a.ref.id)) return false;
    data = { ...data, assigned: [a, ...data.assigned] };
    save();
    return true;
  },
  /** Elimina un caso de la lista, generado o escrito: va a la papelera (y no vuelve al sincronizar). */
  hideCase(ref: CaseRef) {
    const old = data.assigned.find((x) => x.ref.id === ref.id);
    if (old && isHidden(old)) return;
    const at = Math.max(Date.now(), (old?.back ?? 0) + 1);
    data = {
      ...data,
      assigned: old ? data.assigned.map((x) => (x === old ? { ...x, hidden: at } : x)) : [{ ref, from: { id: CATALOG }, createdAt: at, hidden: at }, ...data.assigned],
    };
    save();
  },
  /** Lo saca de la papelera. */
  restoreCase(id: string) {
    if (!data.assigned.some((x) => x.ref.id === id && isHidden(x))) return;
    data = { ...data, assigned: data.assigned.map((x) => (x.ref.id === id ? { ...x, back: Math.max(Date.now(), (x.hidden ?? 0) + 1) } : x)) };
    save();
  },
  setLastRoom(code: string | null) {
    if ((data.lastRoom?.code || null) === code) return;
    data = { ...data, lastRoom: { code: code ?? '', at: Date.now() } };
    save();
  },
  /** Borra chapas y casos, pero no el perfil. */
  reset() {
    const keep = data.profile;
    data = { ...fresh(), profile: keep, profileAt: data.profileAt };
    save();
  },
  /** Cerrar sesión: el dispositivo vuelve a estar limpio (otra persona puede usarlo). */
  wipe() {
    const lang = data.profile.lang;
    data = fresh();
    data.profile.lang = lang;
    try {
      localStorage.removeItem(TOUR_KEY);
    } catch {
      /* sin almacenamiento */
    }
    save();
  },
  /** Lo que se sincroniza con la cuenta. */
  syncData(): SyncData {
    const { playerId: _id, ...profile } = data.profile;
    return {
      profile: { ...profile, at: data.profileAt },
      badges: data.badges,
      assigned: data.assigned,
      ...(data.lastRoom ? { lastRoom: data.lastRoom } : {}),
      ...(data.records.length ? { records: data.records } : {}),
      ...(data.diplomas.length ? { diplomas: data.diplomas } : {}),
    };
  },
  /** Aplica el progreso de la cuenta (ya fusionado) y el playerId de la cuenta. */
  applyAccount(playerId: string, d: SyncData) {
    const { at, ...profile } = d.profile;
    const next: LocalData = {
      profile: { ...data.profile, ...profile, lang: (LANGS as readonly string[]).includes(profile.lang) ? (profile.lang as Lang) : data.profile.lang, playerId },
      profileAt: at,
      badges: d.badges,
      assigned: d.assigned,
      ...(d.lastRoom ? { lastRoom: d.lastRoom } : {}),
      records: d.records ?? [],
      diplomas: d.diplomas ?? [],
    };
    if (JSON.stringify(next) === JSON.stringify(data)) return;
    data = next;
    save();
  },
};

export function useLocal(): LocalData {
  return useSyncExternalStore(local.subscribe, local.get, local.get);
}
