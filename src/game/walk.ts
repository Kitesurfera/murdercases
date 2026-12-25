// Pasear por la escena en primera persona (fase 59), sin three ni DOM para poder probarlo: por dónde se puede andar,
// dónde se empieza, qué prueba se tiene delante y lo que se manda a la tele (la cámara de pecho).
import { WALL_T, type RoomLayout } from './roomLayout.js';

export type Rect = readonly [number, number, number, number];
export interface Pose {
  x: number;
  z: number;
  /** Rumbo (rad): 0 mira hacia el fondo (−z) y crece hacia la izquierda. */
  yaw: number;
  /** Hacia arriba (+) o hacia abajo (−), en radianes. */
  pitch: number;
}

/** Medio cuerpo de quien anda, altura de los ojos, y hasta dónde alcanza a examinar (m). */
export const WALKER = { r: 0.2, eye: 1.6, reach: 1.7, cone: 0.42, speed: 1.35, pitchMax: 1.35 } as const;

export interface Ground {
  half: number;
  /** Lo que estorba el paso. */
  rects: Rect[];
  /** La víctima: de la cabeza a los pies. */
  body: { x0: number; z0: number; x1: number; z1: number; r: number };
}

export function ground(L: RoomLayout, extra: readonly Rect[] = []): Ground {
  return { half: L.half, rects: [...L.props.map((p) => p.rect), ...extra], body: { x0: L.head.x, z0: L.head.z, x1: L.feet.x, z1: L.feet.z, r: 0.17 } };
}

function toBody(g: Ground, x: number, z: number) {
  const b = g.body;
  const dx = b.x1 - b.x0;
  const dz = b.z1 - b.z0;
  const t = Math.max(0, Math.min(1, ((x - b.x0) * dx + (z - b.z0) * dz) / (dx * dx + dz * dz || 1)));
  return Math.hypot(x - b.x0 - t * dx, z - b.z0 - t * dz);
}

/** Si cabe alguien de pie en (x, z). `r`: su medio cuerpo. */
export function free(g: Ground, x: number, z: number, r: number = WALKER.r): boolean {
  const lo = -g.half + WALL_T + r;
  const hi = g.half - r;
  if (x < lo || x > hi || z < lo || z > hi) return false;
  if (g.rects.some(([a, b, c, d]) => Math.hypot(Math.max(a - x, 0, x - b), Math.max(c - z, 0, z - d)) < r)) return false;
  return toBody(g, x, z) >= g.body.r + r * 0.5;
}

/** Un paso: si topa con algo, resbala por el borde en vez de pararse en seco. */
export function step(g: Ground, x: number, z: number, dx: number, dz: number): { x: number; z: number } {
  // En trozos cortos, para no atravesar nada con un fotograma largo.
  const n = Math.max(1, Math.ceil(Math.hypot(dx, dz) / 0.05));
  const sx = dx / n;
  const sz = dz / n;
  const len = Math.hypot(sx, sz);
  for (let i = 0; i < n; i++) {
    if (free(g, x + sx, z + sz)) {
      x += sx;
      z += sz;
      continue;
    }
    if (!len) break;
    // Prueba a girar poco a poco a cada lado: así rodea las esquinas y el cuerpo.
    let moved = false;
    for (const a of [0.35, 0.7, 1.05, 1.4]) {
      for (const s of [1, -1]) {
        const c = Math.cos(a * s);
        const q = Math.sin(a * s);
        const nx = (sx * c - sz * q) * Math.cos(a);
        const nz = (sx * q + sz * c) * Math.cos(a);
        if (!free(g, x + nx, z + nz)) continue;
        x += nx;
        z += nz;
        moved = true;
        break;
      }
      if (moved) break;
    }
    if (!moved) break;
  }
  return { x, z };
}

const CELL = 0.1;
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
/** Rumbo e inclinación para mirar desde (x, z) a un punto. */
export function look(x: number, z: number, at: { x: number; y?: number; z: number }): { yaw: number; pitch: number } {
  const dx = at.x - x;
  const dz = at.z - z;
  return { yaw: Math.atan2(-dx, -dz), pitch: Math.atan2((at.y ?? 0) - WALKER.eye, Math.hypot(dx, dz) || 0.01) };
}

/** El trozo de suelo por el que se puede andar sin salirse, desde el mejor sitio para entrar. */
export function walkable(g: Ground): { start: { x: number; z: number }; cells: { x: number; z: number }[] } {
  const n = Math.round((g.half * 2) / CELL);
  const at = (i: number) => -g.half + (i + 0.5) * CELL;
  const ok = new Uint8Array(n * n);
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) ok[i * n + j] = free(g, at(i), at(j)) ? 1 : 0;
  const seen = new Uint8Array(n * n);
  let best: number[] = [];
  for (let s = 0; s < n * n; s++) {
    if (!ok[s] || seen[s]) continue;
    const part = [s];
    seen[s] = 1;
    for (let k = 0; k < part.length; k++) {
      const i = Math.floor(part[k] / n);
      const j = part[k] % n;
      for (const [a, b] of [[i + 1, j], [i - 1, j], [i, j + 1], [i, j - 1]]) {
        const q = a * n + b;
        if (a < 0 || b < 0 || a >= n || b >= n || seen[q] || !ok[q]) continue;
        seen[q] = 1;
        part.push(q);
      }
    }
    if (part.length > best.length) best = part;
  }
  const cells = best.map((q) => ({ x: at(Math.floor(q / n)), z: at(q % n) }));
  // Se entra por el lado abierto (delante), lo más lejos que se pueda del cuerpo.
  const score = (c: { x: number; z: number }) => c.z + 0.8 * Math.min(1.8, toBody(g, c.x, c.z));
  const start = cells.reduce((a, b) => (score(b) > score(a) ? b : a), cells[0] ?? { x: 0, z: g.half - 0.4 });
  return { start, cells };
}

export function startPose(g: Ground): Pose {
  const { start } = walkable(g);
  const mid = { x: (g.body.x0 + g.body.x1) / 2, z: (g.body.z0 + g.body.z1) / 2 };
  const l = look(start.x, start.z, { ...mid, y: 0.55 });
  return { ...start, yaw: l.yaw, pitch: l.pitch };
}

export interface Spot {
  id: string;
  x: number;
  y: number;
  z: number;
  /** Hasta dónde se alcanza a examinar, si no es lo de siempre (rodeada por el cuerpo y los muebles). */
  reach?: number;
}

/** Cuánto se desvía la mirada de un punto (rad) y a qué distancia queda en el suelo. */
export function offset(p: Pose, s: Spot): { angle: number; dist: number; side: number } {
  const l = look(p.x, p.z, s);
  const side = wrap(l.yaw - p.yaw);
  const a = Math.cos(l.pitch) * Math.cos(p.pitch) * Math.cos(side) + Math.sin(l.pitch) * Math.sin(p.pitch);
  return { angle: Math.acos(Math.max(-1, Math.min(1, a))), dist: Math.hypot(s.x - p.x, s.z - p.z), side };
}

/** La prueba que se puede examinar ahora: a mano y en el centro de la mirada. */
export function inHand(p: Pose, spots: readonly Spot[]): Spot | null {
  let best: Spot | null = null;
  let bd: number = WALKER.cone;
  for (const s of spots) {
    const o = offset(p, s);
    if (o.dist > (s.reach ?? WALKER.reach) || o.angle >= bd) continue;
    bd = o.angle;
    best = s;
  }
  return best;
}

// ——— La cámara de pecho en la tele ———

/** Cada cuánto se apunta por dónde va quien anda (ms) y cuántos puntos caben en un envío. */
export const TRAIL_MS = 200;
export const TRAIL_MAX = 16;
/** Los avisos que se pueden dar desde los demás móviles. */
export const SHOUTS = ['left', 'right', 'down', 'stop'] as const;
export type Shout = (typeof SHOUTS)[number];

/** Lo que se manda a la tele de cada paseo: por dónde ha ido, con qué luz y qué ha encontrado. */
export interface WalkCast {
  /** Número de envío (la tele los encadena). */
  n: number;
  /** [x, z] en cm y [rumbo, inclinación] en centésimas de radián, uno cada TRAIL_MS. */
  p: [number, number, number, number][];
  l: 'day' | 'torch' | 'uv';
  /** Pruebas encontradas, en orden. */
  f: string[];
  /** La que tiene en la mano. */
  h?: string;
}

export const pack = (p: Pose): [number, number, number, number] => [Math.round(p.x * 100), Math.round(p.z * 100), Math.round(wrap(p.yaw) * 100), Math.round(p.pitch * 100)];
export const unpack = (p: readonly number[]): Pose => ({ x: p[0] / 100, z: p[1] / 100, yaw: p[2] / 100, pitch: p[3] / 100 });

/** Entre dos posturas (el rumbo, por el lado corto). */
export const between = (a: Pose, b: Pose, t: number): Pose => ({ x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t, yaw: a.yaw + wrap(b.yaw - a.yaw) * t, pitch: a.pitch + (b.pitch - a.pitch) * t });

/** Lo que llega de un móvil: números de verdad, pocos, y pruebas de esa escena. */
export function cleanWalk(w: unknown, ids: readonly string[]): WalkCast | null {
  const x = w as WalkCast;
  if (!x || typeof x !== 'object' || !Number.isInteger(x.n) || x.n < 0 || !Array.isArray(x.p) || !x.p.length || x.p.length > TRAIL_MAX) return null;
  if (!['day', 'torch', 'uv'].includes(x.l) || !Array.isArray(x.f) || x.f.length > ids.length || new Set(x.f).size !== x.f.length || !x.f.every((i) => ids.includes(i))) return null;
  if (!x.p.every((q) => Array.isArray(q) && q.length === 4 && q.every((v) => Number.isInteger(v) && Math.abs(v) <= 1000))) return null;
  if (x.h !== undefined && !ids.includes(x.h)) return null;
  return { ...(x.h ? { h: x.h } : {}), n: x.n, p: x.p.map((q) => [q[0], q[1], q[2], q[3]]), l: x.l, f: [...x.f] };
}

/** La tele va un poco por detrás y encadena los envíos: dónde estaba quien anda en cada momento. */
export class Trail {
  private q: { at: number; p: Pose }[] = [];
  private last = -1;
  /** `now`: reloj de la tele (ms). */
  add(w: WalkCast, now: number) {
    if (w.n <= this.last && w.n !== 0) return;
    this.last = w.n;
    const tail = this.q[this.q.length - 1]?.at ?? -Infinity;
    // Lo nuevo empieza donde acababa lo anterior o, si se quedó corta, ahora.
    let at = Math.max(tail, now - TRAIL_MS);
    // Si se acumula retraso (la pestaña dormida), se salta lo viejo.
    if (at > now + 4000) {
      this.q = this.q.filter((k) => k.at <= now);
      at = now;
    }
    for (const p of w.p) this.q.push({ at: (at += TRAIL_MS), p: unpack(p) });
  }
  at(now: number): Pose | null {
    while (this.q.length > 2 && this.q[1].at <= now) this.q.shift();
    const [a, b] = this.q;
    if (!a) return null;
    if (!b || now <= a.at) return a.p;
    return between(a.p, b.p, Math.min(1, (now - a.at) / (b.at - a.at)));
  }
}
