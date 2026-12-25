// «Vuestra comisaría» (fase 88), sin three ni DOM: qué objeto se lleva a la vitrina por cada caso resuelto, qué muebles
// van llegando según se resuelven casos, quién sale en la foto del equipo y el plano del despacho. En metros; −z, el fondo.
import type { BadgeEntry } from './account.js';
import { cleanAvatar } from './avatar.js';
import type { Piece } from './homePlan.js';
import { placed, rectOf } from './homePlan.js';
import { hashString } from './rng.js';
import { type Ground, type Pose, look } from './walk.js';

/** El recuerdo de cada caso escrito: una prueba de su escena o algo de su historia. */
const SOUVENIRS: Record<string, string> = {
  'ascensor-7': '⚓',
  'ultimo-brindis': '🍾',
  'chef-cocina': '🔪',
  'funcion-continuar': '🔫',
  'sala-12': '🏺',
  carnaval: '🎭',
  'punta-negra': '🗼',
  'codigo-medianoche': '🤖',
  'vhs-1987': '📼',
  'ultimo-tren': '🚂',
  'jaque-mate': '♟️',
  'viento-levante': '🪁',
  ventisca: '🏔️',
  'relojero-1': '🎆',
  'relojero-2': '🪭',
  'relojero-3': '🗡️',
  'relojero-4': '🎰',
  'relojero-5': '🕰️',
  'belenista-1': '🎫',
  'belenista-2': '🥣',
  'belenista-3': '🪆',
  'belenista-4': '👑',
  'cupido-1': '🌹',
  'cupido-2': '🥂',
  'cupido-3': '🏹',
  'compana-1': '🕯️',
  'compana-2': '📜',
  'compana-3': '📁',
  'compana-4': '✝️',
  'europa-1': '🏮',
  'europa-2': '☕',
  'europa-3': '🧳',
  'europa-4': '🔔',
  'europa-5': '📒',
  'barcelona-1': '♠️',
  'barcelona-2': '🎻',
  'barcelona-3': '🍸',
  'barcelona-4': '🎡',
  'barcelona-5': '🎩',
};

/** Los que tienen modelo propio y lucen en una vitrina (los rastros, los cables y lo que va en bolsa, no). */
export const SHOWABLE = ['🔫', '🍾', '🗿', '🌹', '🗝️', '🔑', '🍸', '🎬', '💄', '🛎️', '🎻', '🧤', '🕰️', '🗡️', '🔪', '🍷', '🥂', '📜', '🧳', '💼', '🧭', '🎤', '📼', '🏺', '🫖', '🕯️', '🏆', '🔨', '👓', '📕', '📒', '📓', '📁', '💍', '💌', '⚙️', '♠️', '🪢', '🐑', '🧺', '🪆', '👑', '🔧', '🖋️', '🏅', '🥣', '🗺️', '⛏️', '🏮', '👛', '✝️', '📷', '🎩', '🎸', '🏹', '🧿', '⚓', '👠', '☕', '🍵', '🎫', '🗒️'] as const;
const OK = new Set<string>(SHOWABLE);

/** El objeto que trae un caso. En los generados, una prueba de su propia escena; si ninguna luce, una fija por su código. */
export function souvenirOf(id: string, scene: readonly string[] = []): string {
  const own = SOUVENIRS[id];
  if (own) return own;
  const h = hashString(`station:${id}`);
  const list = scene.filter((e) => OK.has(e));
  return list.length ? list[h % list.length] : SHOWABLE[h % SHOWABLE.length];
}

export interface Souvenir {
  /** El caso (sus repeticiones cuentan una vez). */
  id: string;
  /** La mejor vez que se resolvió. */
  best: BadgeEntry;
  /** La primera: decide su sitio, que ya no cambia. */
  first: number;
  times: number;
}

/** Los huecos de la vitrina: cuatro baldas de doce. */
export const SHELF = { cols: 12, rows: [0.36, 0.8, 1.24, 1.68], top: 2.12, w: 4.32, d: 0.36 } as const;
export const SLOTS = SHELF.cols * SHELF.rows.length;

/** Un recuerdo por caso, por orden de llegada; si no caben, los últimos. */
export function souvenirs(badges: readonly BadgeEntry[]): Souvenir[] {
  const by = new Map<string, Souvenir>();
  for (const b of badges) {
    const s = by.get(b.caseRef.id);
    if (!s) by.set(b.caseRef.id, { id: b.caseRef.id, best: b, first: b.solvedAt, times: 1 });
    else {
      s.times++;
      s.first = Math.min(s.first, b.solvedAt);
      if (b.stars > s.best.stars || (b.stars === s.best.stars && b.timeMs < s.best.timeMs)) s.best = b;
    }
  }
  const all = [...by.values()].sort((a, b) => a.first - b.first || (a.id < b.id ? -1 : 1));
  // Al llenarse, el nuevo ocupa el sitio del más antiguo: los demás no se mueven
  const out: Souvenir[] = [];
  all.forEach((s, i) => (out[i % SLOTS] = s));
  return out;
}

/** El hueco número `i`: primero la balda a la altura de los ojos, y en cada una, del centro hacia los lados. */
export function slotAt(i: number): { x: number; y: number; row: number } {
  const row = [2, 1, 3, 0][Math.floor(i / SHELF.cols) % 4];
  const k = i % SHELF.cols;
  const col = SHELF.cols / 2 + (k % 2 ? -1 - (k >> 1) : k >> 1);
  return { x: ((col + 0.5) / SHELF.cols - 0.5) * (SHELF.w - 0.08), y: SHELF.rows[row], row };
}

/** Lo que va llegando al despacho, y con cuántos casos distintos. */
export const PERKS = [
  { id: 'coffee', at: 3, icon: '☕' },
  { id: 'plant', at: 5, icon: '🪴' },
  { id: 'rug', at: 8, icon: '💡' },
  { id: 'fish', at: 12, icon: '🐠' },
  { id: 'sofa', at: 16, icon: '🛋️' },
  { id: 'darts', at: 22, icon: '🎯' },
  { id: 'neon', at: 30, icon: '🚨' },
] as const;
export type PerkId = (typeof PERKS)[number]['id'];
export const perksFor = (n: number): PerkId[] => PERKS.filter((p) => n >= p.at).map((p) => p.id);
export const nextPerk = (n: number) => PERKS.find((p) => p.at > n);

export interface Mate {
  name: string;
  /** Casos resueltos juntos. */
  n: number;
  av?: string;
}

const fold = (s: string) => s.trim().toLowerCase();

/** Quién ha resuelto casos aquí, de más a menos; en una partida en solitario también cuenta. */
export function mates(badges: readonly BadgeEntry[], max = 8): Mate[] {
  const by = new Map<string, Mate & { at: number }>();
  for (const b of badges)
    (Array.isArray(b.team) ? b.team : []).forEach((name, i) => {
      if (typeof name !== 'string' || !name.trim()) return;
      const k = fold(name);
      const av = cleanAvatar(b.looks?.[i]);
      const m = by.get(k);
      if (!m) by.set(k, { name: name.trim(), n: 1, at: b.solvedAt, ...(av ? { av } : {}) });
      else {
        m.n++;
        // El último aspecto que tuvo
        if (av && (!m.av || b.solvedAt >= m.at)) m.av = av;
        m.at = Math.max(m.at, b.solvedAt);
      }
    });
  return [...by.values()]
    .sort((a, b) => b.n - a.n || a.name.localeCompare(b.name))
    .slice(0, max)
    .map(({ at: _, ...m }) => m);
}

/** El puesto de cada quien en una fila de la foto: el primero, en el centro, y los demás a los lados. */
export const photoPlace = (i: number) => (i % 2 ? -((i + 1) >> 1) : i >> 1);
/** Los nombres al pie, de izquierda a derecha como las caras: primero la fila de delante. */
export function photoNames(list: readonly Mate[], front: number): string[] {
  const row = (r: readonly Mate[]) => r.map((m, i) => ({ m, k: photoPlace(i) })).sort((a, b) => a.k - b.k).map((x) => x.m.name);
  return [...row(list.slice(0, front)), ...row(list.slice(front))];
}

// ——— El plano ———

export const ROOM = { x0: -3.2, x1: 3.2, z0: -2.4, z1: 2.4, h: 2.75, door: -0.7, win: 0.85, winW: 1.5 } as const;

export const DESKS = {
  shelf: { x: ROOM.x0 + SHELF.d / 2, z: 0, rot: Math.PI / 2, w: SHELF.w, d: SHELF.d },
  desk: { x: 0.85, z: -1.5, rot: Math.PI, w: 1.5, d: 0.7 },
  files: { x: 2.93, z: -1.05, rot: -Math.PI / 2, w: 1.44, d: 0.54 },
  sofa: { x: -1.45, z: -1.96, rot: 0, w: 1.7, d: 0.84 },
  boxes: { x: -1.45, z: -2.05, rot: 0, w: 0.9, d: 0.55 },
  tank: { x: 2.96, z: 1.2, rot: -Math.PI / 2, w: 1.1, d: 0.42 },
  plant: { x: 2.85, z: 2.08, rot: 0, w: 0.34, d: 0.34 },
  lamp: { x: -2.6, z: -2.12, rot: 0, w: 0.34, d: 0.34 },
} as const satisfies Record<string, Piece>;
export type DeskId = keyof typeof DESKS;

/** Los muebles que hay con `n` casos. Donde irá el sofá, al principio están las cajas de la mudanza. */
export function pieces(n: number): DeskId[] {
  const p = new Set(perksFor(n));
  return ['shelf', 'desk', 'files', p.has('sofa') ? 'sofa' : 'boxes', ...(p.has('fish') ? ['tank' as const] : []), ...(p.has('plant') ? ['plant' as const] : []), ...(p.has('rug') ? ['lamp' as const] : [])];
}

/** El corcho con la foto del equipo (pared del fondo), y los marcos de diplomas y campañas (pared de la derecha). */
export const CORK = { x: -1.45, y: 1.62, w: 1.6, h: 0.98 } as const;
export const frameAt = (i: number) => ({ z: -1.77 + (i % 5) * 0.36, y: i < 5 ? 2.02 : 1.74 });
export const medalAt = (i: number) => ({ z: 0.42 + (i % 3) * 0.44, y: i < 3 ? 2.0 : 1.62 });

/** Dónde queda en la habitación el objeto del hueco `i`. */
export function souvenirAt(i: number): { x: number; y: number; z: number } {
  const s = slotAt(i);
  return { ...placed(DESKS.shelf, s.x, 0.02), y: s.y + 0.1 };
}

export function stationGround(n: number): Ground {
  const H = ROOM.x1;
  return {
    half: H,
    rects: [
      ...pieces(n).map((k) => rectOf(DESKS[k])),
      // La silla, detrás de la mesa
      [0.85, 1.32, -2.0, -1.8],
      [-H - 1, H + 1, -H - 1, ROOM.z0],
      [-H - 1, H + 1, ROOM.z1, H + 1],
    ],
    body: { x0: 99, z0: 99, x1: 99, z1: 99, r: 0.1 },
  };
}

/** Recién entrado: a unos pasos de la vitrina y mirando al objeto del hueco `i` (el nuevo, si lo hay). */
export function stationStart(i = 0): Pose {
  const p = { x: -0.55, z: 1.15 };
  return { ...p, ...look(p.x, p.z, souvenirAt(i)) };
}
