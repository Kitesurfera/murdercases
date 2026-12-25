// Fase 84: avisos de «Algo va mal». La app recuerda en qué pantalla está y los últimos errores; al avisar, lo manda todo
// junto. Sin conexión, el aviso espera en el móvil y sale solo al volver.
import { scrub, type FaultInfo, type FaultKind, type FaultReport, type FaultWhere } from '../game/fault';
import { local } from './storage';

const SENT = 'murdercase:faults';
const QUEUE = 'murdercase:faults:queue';
const errors: string[] = [];
let ctx: Partial<FaultInfo> = {};
let names: string[] = [];
let auto = 0;

/** Cada pantalla dice dónde está la partida; al salir, se borra lo suyo. */
export function faultContext(c: Partial<FaultInfo>, people?: string[]) {
  ctx = { ...ctx, ...c };
  if (people) names = people;
  return () => {
    for (const k of Object.keys(c)) delete ctx[k as keyof FaultInfo];
  };
}

function note(e: unknown) {
  const x = e as { message?: string; stack?: string } | undefined;
  const line = String(x?.stack || x?.message || e).replace(/https?:\/\/[^/\s)]+/g, '').slice(0, 400);
  if (errors.at(-1) !== line) errors.push(line);
  if (errors.length > 5) errors.shift();
}

export function watchErrors() {
  window.addEventListener('error', (e) => note(e.error ?? e.message));
  window.addEventListener('unhandledrejection', (e) => note(e.reason));
  window.addEventListener('online', () => void flush());
  void flush();
}

/** La pantalla en palabras, sin el código de la sala. */
const screenName = () => {
  const p = location.pathname;
  return /^\/(room|join)\//.test(p) ? 'room' : p.startsWith('/tv') ? 'tv' : p === '/' ? 'home' : p.slice(0, 40);
};

const roomCode = () => /^\/(?:room|join|tv)\/([A-Za-z0-9-]+)/.exec(location.pathname)?.[1] ?? '';

/** Lo que se lee ahora en la pantalla (la hoja abierta o, si no, la página). El bloc de notas no se mira. */
function onScreen(): string {
  // La radio es la conversación del equipo: tampoco.
  if (ctx.tab === 'radio') return '';
  const sheets = [...document.querySelectorAll<HTMLElement>('.sheet')].filter((x) => !x.closest('.fault-layer') && !x.querySelector('.my-notes, .team-notes-wrap'));
  const el = sheets.at(-1) ?? document.querySelector<HTMLElement>('main, .tv');
  return (el?.innerText ?? '').replace(/\n{2,}/g, '\n').slice(0, 1500);
}

export function buildFault(kind: FaultKind, where: FaultWhere, text?: string): FaultReport {
  const { profile } = local.get();
  const words = [...names, profile.name, roomCode()];
  const src = document.querySelector<HTMLScriptElement>('script[type="module"][src]')?.src.split('/').pop();
  return {
    kind,
    where,
    info: {
      screen: screenName(),
      ...ctx,
      lang: profile.lang,
      view: `${innerWidth}×${innerHeight} @${Math.round(devicePixelRatio * 100) / 100}${matchMedia('(display-mode: standalone)').matches ? ' app' : ''}`,
      device: navigator.userAgent,
      app: src,
      online: navigator.onLine,
      ...(errors.length ? { errors: errors.map((e) => scrub(e, words)) } : {}),
    },
    ...(text?.trim() ? { text: scrub(text.trim(), words) } : {}),
    seen: scrub(onScreen(), words),
  };
}

const readList = <T>(key: string): T[] => {
  try {
    const v = JSON.parse(localStorage.getItem(key) ?? '[]');
    return Array.isArray(v) ? v : [];
  } catch {
    return [];
  }
};
const writeList = (key: string, v: unknown[]) => {
  try {
    localStorage.setItem(key, JSON.stringify(v));
  } catch {
    /* sin sitio: no pasa nada */
  }
};

/** Códigos de los avisos mandados desde este móvil. */
export const sentFaults = () => readList<string>(SENT);

const sentListeners = new Set<() => void>();
export function onFaultSent(fn: () => void) {
  sentListeners.add(fn);
  return () => void sentListeners.delete(fn);
}

async function post(f: FaultReport): Promise<string | null | 'drop'> {
  try {
    const res = await fetch('/api/fault', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(f) });
    if (res.status === 400) return 'drop';
    const j = await res.json();
    if (!j.ok) return null;
    writeList(SENT, [...sentFaults(), j.code].slice(-20));
    sentListeners.forEach((l) => l());
    return j.code as string;
  } catch {
    return null;
  }
}

/** Manda un aviso. Devuelve su código, o null si se queda esperando a que vuelva la conexión. */
export async function sendFault(f: FaultReport): Promise<string | null> {
  const code = await post(f);
  if (code && code !== 'drop') return code;
  writeList(QUEUE, [...readList<FaultReport>(QUEUE), f].slice(-5));
  return null;
}

let flushing = false;
async function flush() {
  if (flushing || !navigator.onLine) return;
  flushing = true;
  let q = readList<FaultReport>(QUEUE);
  while (q.length && (await post(q[0]))) {
    q = readList<FaultReport>(QUEUE).slice(1);
    writeList(QUEUE, q);
  }
  flushing = false;
}

/** Algo se ha roto de verdad: el aviso sale solo (tres veces por visita como mucho). */
export function reportCrash(e: unknown) {
  note(e);
  if (auto++ < 3) void sendFault(buildFault('crash', screenName() === 'tv' ? 'tv' : 'phone'));
}

// ---------- Abrir la hoja desde cualquier sitio ----------
const openers = new Set<() => void>();
export const openFault = () => openers.forEach((o) => o());
export function onOpenFault(fn: () => void) {
  openers.add(fn);
  return () => void openers.delete(fn);
}
