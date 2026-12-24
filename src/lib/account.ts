// Sesión de la cuenta de detective y sincronización automática del progreso con el servidor.
import { useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import type { AccountView } from '../game/account';
import { teamLevel } from '../game/adapt';
import { CHAPTER_IDS } from '../game/campaign';
import { avatarOf, buildDossier, lookOf } from '../game/dossier';
import type { CourseId } from '../game/diplomas';
import type { Case, Difficulty } from '../game/types';
import { local, useLocal } from './storage';
import { migrateKey } from './keys';

export interface Session {
  token?: string;
  user?: string;
  /** Eligió jugar sin cuenta en este navegador. */
  guest?: boolean;
}

interface ApiResult {
  ok: boolean;
  error?: string;
  token?: string;
  account?: AccountView;
}

const KEY = 'murdercase:session';
const listeners = new Set<() => void>();

function load(): Session {
  try {
    migrateKey('expediente-nocturno:session', KEY);
    const s = JSON.parse(localStorage.getItem(KEY) ?? '{}');
    return typeof s === 'object' && s ? s : {};
  } catch {
    return {};
  }
}
let session: Session = typeof localStorage === 'undefined' ? {} : load();

function setSession(s: Session) {
  session = s;
  try {
    localStorage.setItem(KEY, JSON.stringify(s));
  } catch {
    /* almacenamiento bloqueado: la sesión dura lo que la pestaña */
  }
  listeners.forEach((l) => l());
}

export function useSession(): Session {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => session,
    () => session,
  );
}

async function api(body: Record<string, unknown>, token?: string): Promise<ApiResult> {
  try {
    const res = await fetch('/api/account', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      body: JSON.stringify(body),
    });
    return (await res.json()) as ApiResult;
  } catch {
    return { ok: false, error: 'offline' };
  }
}

let lastSent = '';
function apply(acc: AccountView) {
  local.applyAccount(acc.playerId, acc.data);
  lastSent = JSON.stringify(local.syncData());
}

async function enter(op: 'login' | 'register', user: string, password: string): Promise<ApiResult> {
  const r = await api({ op, user, password, playerId: local.get().profile.playerId, data: local.syncData() });
  if (r.ok && r.token && r.account) {
    apply(r.account);
    setSession({ token: r.token, user: r.account.user });
  }
  return r;
}

export const register = (user: string, password: string) => enter('register', user, password);
export const login = (user: string, password: string) => enter('login', user, password);

export function playAsGuest() {
  setSession({ guest: true });
}

/** Vuelve a la pantalla de acceso (desde el modo sin cuenta). */
export function showAuth() {
  setSession({});
}

export async function logout() {
  const t = session.token;
  setSession({});
  local.wipe();
  lastSent = '';
  if (t) await api({ op: 'logout' }, t);
}

/**
 * Rango del Expediente que este móvil manda a la sala (campañas adaptativas). Solo con cuenta: los invitados no
 * cuentan para el nivel del equipo.
 */
export function myRank(): number | undefined {
  if (!session.token) return undefined;
  const d = local.get();
  return buildDossier(d.records, d.badges, d.diplomas).rank.index;
}

/** El mismo rango, como hook (se recalcula al cambiar la sesión o el Expediente). */
export function useMyRank(): number | undefined {
  const s = useSession();
  const { records, badges, diplomas } = useLocal();
  return useMemo(() => (s.token ? buildDossier(records, badges, diplomas).rank.index : undefined), [s.token, records, badges, diplomas]);
}

/**
 * Nivel al que este jugador jugaría un caso si abriera la sala él solo: el adaptado a su rango en los capítulos de
 * campaña (con cuenta y en modo adaptativo); el escrito en todo lo demás.
 */
export function useChapterLevel(c: Case | undefined): Difficulty | undefined {
  const levelFor = useLevelFor();
  return c ? levelFor(c) : undefined;
}

/** La misma cuenta para muchos casos a la vez (listas de capítulos). */
export function useLevelFor(): (c: Case) => Difficulty {
  const rank = useMyRank();
  const { profile } = useLocal();
  const fixed = profile.campaignLevel === 'written';
  return (c: Case) => (rank === undefined || fixed || !CHAPTER_IDS.has(c.id) ? c.difficulty : teamLevel(c.difficulty, [rank]));
}

/** Lo que manda este móvil al crear una sala: su rango y si quiere los capítulos «como está escrito». */
export function levelOpts(): { rank?: number; fixed?: boolean } {
  const rank = myRank();
  return { ...(rank !== undefined ? { rank } : {}), ...(local.get().profile.campaignLevel === 'written' ? { fixed: true } : {}) };
}

/** Los cursos de la Academia aprobados que este móvil manda a la sala, para que salgan junto a su nombre (también
 *  los invitados: el diploma se ganó en este móvil). */
export function myDiplomas(): { dipl?: CourseId[] } {
  const ids = local.get().diplomas.map((d) => d.id);
  return ids.length ? { dipl: ids } : {};
}

/** El avatar que este móvil manda a la sala (fase 51). */
export function myAvatar(): { av: string } {
  const { profile } = local.get();
  return { av: avatarOf(lookOf(profile.look, profile.playerId)) };
}

/** Sube lo que haya cambiado en este móvil y baja lo que venga de otros (se fusiona, no se pisa). */
async function sync(force = false) {
  const t = session.token;
  if (!t) return;
  const data = local.syncData();
  const raw = JSON.stringify(data);
  if (!force && raw === lastSent) return;
  lastSent = raw;
  const r = await api({ op: 'sync', data }, t);
  if (r.ok && r.account) apply(r.account);
  else if (r.error === 'no-session') setSession({});
  else lastSent = ''; // sin conexión: se reintenta en el próximo cambio
}

let timer: ReturnType<typeof setTimeout> | undefined;
let started = false;

/** Arranca la sincronización: al abrir la app, tras cada cambio y al volver a primer plano. */
export function startAccountSync() {
  if (started || typeof window === 'undefined') return;
  started = true;
  local.subscribe(() => {
    if (!session.token) return;
    clearTimeout(timer);
    timer = setTimeout(() => sync(), 700);
  });
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') sync(true);
  });
  sync(true);
}

export interface ServerHealth {
  persistent: boolean;
  hosted: boolean;
}
let health: Promise<ServerHealth | null> | undefined;

/** ¿El servidor tiene base de datos? Sin ella (en Vercel), salas y cuentas se pierden al recargar. */
export function useServerHealth(): ServerHealth | null {
  const [h, setH] = useState<ServerHealth | null>(null);
  useEffect(() => {
    health ??= fetch('/api/account?health')
      .then((r) => r.json() as Promise<ServerHealth>)
      .catch(() => null);
    let alive = true;
    health.then((x) => alive && setH(x));
    return () => {
      alive = false;
    };
  }, []);
  return h;
}
