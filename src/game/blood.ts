// Análisis de manchas de sangre (BPA), como lo haría un perito:
//  1. Medir ancho y largo de cada mancha (la elipse, sin la cola).
//  2. Ángulo de impacto α = arcsen(ancho / largo). La cola apunta hacia donde viajaba la gota.
//  3. Trazar hacia atrás el eje largo de cada mancha: se cruzan en la zona de convergencia (en el suelo).
//  4. Método de las tangentes: altura = distancia a la convergencia × tan α. Es la zona de origen
//     (sobreestima un poco: las gotas caen en parábola, no en línea recta).
//  5. Rastros proyectados por el arma al echarla atrás: golpes ≥ rastros + 1 (el primero no lleva sangre).
// Sin DOM: lo usan la tarea, la maqueta 3D y los tests.
import { rng } from './rng.js';
import { roomLayout, WALL_T, type RoomLayout } from './roomLayout.js';
import type { BloodSpec, DioramaSpec, Posture } from './types.js';

const DEG = Math.PI / 180;

/** Altura (cm) de la herida según la postura: para leer el resultado. Las alturas generadas quedan en el centro. */
export const POSTURE_BANDS: Record<BloodSpec['wound'], Record<Posture, [number, number]>> = {
  head: { standing: [130, 190], low: [70, 125], floor: [0, 45] },
  chest: { standing: [105, 150], low: [55, 100], floor: [0, 40] },
};
const POSTURE_CORE: Record<BloodSpec['wound'], Record<Posture, [number, number]>> = {
  head: { standing: [152, 165], low: [90, 105], floor: [14, 24] },
  chest: { standing: [120, 130], low: [70, 82], floor: [12, 20] },
};
/** Ángulos de impacto buscados (grados) según la altura del origen: ni manchas casi redondas ni demasiado lejos. */
const ALPHA: Record<Posture, [number, number]> = { standing: [40, 64], low: [32, 60], floor: [16, 38] };

export interface Stain {
  /** Número de la etiqueta (1…N). */
  n: number;
  /** Posición en el suelo (m; origen en el centro de la habitación, z hacia delante). */
  x: number;
  z: number;
  /** Rumbo de la gota sobre el suelo (rad, atan2 en el plano x-z): hacia donde viajaba; ahí apunta la cola. */
  dir: number;
  /** Ángulo de impacto real (grados). */
  alpha: number;
  /** Ancho y largo de la elipse, sin la cola (mm). */
  w: number;
  l: number;
  /** Largo de la cola (mm). */
  tail: number;
  seed: number;
}

export interface CastDrop {
  u: number;
  v: number;
  /** Ancho y largo (mm) y rumbo en la pared (rad). */
  w: number;
  l: number;
  a: number;
}

export interface BloodLayout {
  room: RoomLayout;
  /** Origen real (m): donde estaba la herida al sangrar. */
  origin: { x: number; z: number; h: number };
  stains: Stain[];
  /** Gotitas de la salpicadura alrededor (decorado del suelo). */
  spatter: { x: number; z: number; r: number; dir: number; e: number }[];
  /** Rastros proyectados en una pared: u a lo largo de la pared (m, de izquierda a derecha mirándola), v altura (m). */
  castoff: { wall: 'back' | 'left' | 'right'; trails: CastDrop[][] };
}

/** Respuesta de la tarea: postura y, si hay rastros proyectados, golpes mínimos. */
export function bloodAnswer(b: BloodSpec): string {
  return b.castoff > 0 ? `${b.posture}-${b.castoff + 1}` : b.posture;
}

/** Postura que corresponde a una altura (cm) de la zona de origen. */
export function postureFor(hCm: number, wound: BloodSpec['wound']): Posture {
  const bands = POSTURE_BANDS[wound];
  let best: Posture = 'standing';
  let bestD = Infinity;
  for (const p of Object.keys(bands) as Posture[]) {
    const [lo, hi] = bands[p];
    const d = hCm < lo ? lo - hCm : hCm > hi ? hCm - hi : 0;
    if (d < bestD) {
      best = p;
      bestD = d;
    }
  }
  return best;
}

/** Ángulo de impacto (grados) a partir del ancho y el largo. */
export const impactAngle = (w: number, l: number) => Math.asin(Math.min(1, w / l)) / DEG;

function segDist(px: number, pz: number, a: { x: number; z: number }, b: { x: number; z: number }) {
  const vx = b.x - a.x;
  const vz = b.z - a.z;
  const t = Math.max(0, Math.min(1, ((px - a.x) * vx + (pz - a.z) * vz) / (vx * vx + vz * vz || 1)));
  return Math.hypot(px - (a.x + vx * t), pz - (a.z + vz * t));
}

const r1 = (v: number) => Math.round(v * 10) / 10;

export function bloodLayout(room: DioramaSpec, b: BloodSpec): BloodLayout {
  const L = roomLayout(room);
  const r = rng(b.seed ^ 0xb100d);
  const inner = L.half - WALL_T;
  const rects = L.props.map((p) => p.rect);
  const freeAt = (x: number, z: number, margin: number) =>
    Math.abs(x) < inner - margin && Math.abs(z) < inner - margin && rects.every(([x0, x1, z0, z1]) => x < x0 - margin || x > x1 + margin || z < z0 - margin || z > z1 + margin);

  // Origen: de pie, encima de donde quedaron los pies; de rodillas o sentada, a media altura del cuerpo; en el suelo, la cabeza.
  const along = b.posture === 'standing' ? 0.6 + r.next() * 0.4 : b.posture === 'low' ? 0.1 + r.next() * 0.4 : -0.557;
  const side = b.posture === 'floor' ? 0 : (r.next() - 0.5) * 0.3;
  const c = Math.cos(L.body.rot);
  const s = Math.sin(L.body.rot);
  let ox = L.body.x + along * c + side * s;
  let oz = L.body.z - along * s + side * c;
  ox = Math.max(-inner + 0.45, Math.min(inner - 0.45, ox));
  oz = Math.max(-inner + 0.45, Math.min(inner - 0.45, oz));
  const [hlo, hhi] = POSTURE_CORE[b.wound][b.posture];
  const h = (hlo + r.next() * (hhi - hlo)) / 100;

  const bodyHead = L.head;
  const bodyFeet = L.feet;
  const onBody = (x: number, z: number, m: number) => segDist(x, z, bodyHead, bodyFeet) < 0.22 + m;

  // Manchas medibles: repartidas en abanico, en suelo libre, lejos del cuerpo y unas de otras.
  const [amin, amax] = ALPHA[b.posture];
  const stains: Stain[] = [];
  // Cada nivel relaja algo más las condiciones, por si la habitación está muy llena (el último ya no mira los muebles).
  const LEVELS = [
    { sep: 34, gap: 0.3, prop: 0.12, body: 0.08 },
    { sep: 22, gap: 0.22, prop: 0.1, body: 0.04 },
    { sep: 14, gap: 0.15, prop: 0.05, body: -0.04 },
    { sep: 8, gap: 0.1, prop: -1, body: -1 },
  ];
  const pick = (lv: (typeof LEVELS)[number]) => {
    for (let tries = 0; tries < 600 && stains.length < b.stains; tries++) {
      const az = r.next() * Math.PI * 2;
      const alpha = amin + r.next() * (amax - amin);
      const d = h / Math.tan(alpha * DEG);
      const x = ox + Math.cos(az) * d;
      const z = oz + Math.sin(az) * d;
      if (lv.prop >= 0 && !freeAt(x, z, lv.prop)) continue;
      if (lv.body >= 0 && onBody(x, z, lv.body)) continue;
      if (Math.abs(x) > inner - 0.08 || Math.abs(z) > inner - 0.08) continue;
      if (stains.some((st) => Math.abs(((st.dir - az + 3 * Math.PI) % (2 * Math.PI)) - Math.PI) < lv.sep * DEG)) continue;
      if (stains.some((st) => Math.hypot(st.x - x, st.z - z) < lv.gap)) continue;
      // Las gotas no viajan en línea recta perfecta: un poco de dispersión en el ángulo y el rumbo.
      const a = alpha + (r.next() - 0.5) * 3;
      const w = 4 + r.next() * 3;
      const l = w / Math.sin(a * DEG);
      stains.push({
        n: 0,
        x,
        z,
        dir: az + (r.next() - 0.5) * 5 * DEG,
        alpha: r1(a),
        w: r1(w),
        l: r1(l),
        tail: r1(l * (0.25 + r.next() * 0.45) * (1 - a / 110)),
        seed: r.range(1, 1e6),
      });
    }
  };
  for (const lv of LEVELS) if (stains.length < b.stains) pick(lv);
  // Numeradas en el sentido de las agujas del reloj, empezando por la de más atrás.
  stains.sort((p, q) => Math.atan2(p.x - ox, -(p.z - oz)) - Math.atan2(q.x - ox, -(q.z - oz)));
  stains.forEach((st, i) => (st.n = i + 1));

  // Gotitas alrededor (no se miden): mismo abanico, más pequeñas.
  const spatter: BloodLayout['spatter'] = [];
  for (let i = 0; i < 400 && spatter.length < 70; i++) {
    const az = r.next() * Math.PI * 2;
    const alpha = (amin - 8 + r.next() * (amax - amin + 22)) * DEG;
    const d = h / Math.tan(alpha);
    const x = ox + Math.cos(az) * d;
    const z = oz + Math.sin(az) * d;
    if (!freeAt(x, z, 0.03) || onBody(x, z, -0.05)) continue;
    spatter.push({ x, z, r: 0.6 + r.next() * 1.8, dir: az, e: 1 / Math.max(0.25, Math.sin(alpha)) });
  }

  // Rastros proyectados en la pared más cercana al origen (las de esta habitación: fondo, izquierda y, en el ascensor, derecha).
  const walls: { wall: 'back' | 'left' | 'right'; dist: number; u: number }[] = [
    { wall: 'back', dist: oz + inner, u: ox },
    { wall: 'left', dist: ox + inner, u: -oz },
  ];
  if (room.kind === 'elevator') walls.push({ wall: 'right', dist: inner - ox, u: oz });
  walls.sort((p, q) => p.dist - q.dist);
  const wall = walls[0];
  const trails: CastDrop[][] = [];
  const base = r.next() < 0.5 ? -1 : 1;
  for (let k = 0; k < b.castoff; k++) {
    // Cada vez que el arma se echa atrás lanza una línea de gotas hacia arriba, casi paralela a las demás.
    const phi = (52 + r.next() * 22) * DEG;
    const du = Math.cos(phi) * base;
    const dv = Math.sin(phi);
    const len = 0.6 + r.next() * 0.35;
    const u0 = wall.u + (k - (b.castoff - 1) / 2) * (0.24 + r.next() * 0.08) - (du * len) / 2;
    const v0 = 1.2 + r.next() * 0.25;
    const drops: CastDrop[] = [];
    const nd = 9 + r.int(6);
    for (let j = 0; j < nd; j++) {
      const t = j / (nd - 1) + (r.next() - 0.5) * 0.03;
      const bend = Math.sin(t * Math.PI) * 0.05;
      const w = 2.4 - t * 0.9 + r.next() * 0.5;
      drops.push({ u: u0 + du * len * t - dv * bend * base, v: v0 + dv * len * t + du * bend * base, w, l: w * (1.9 + t * 1.4), a: Math.atan2(dv, du) });
    }
    // Que el rastro entero quepa en la pared.
    const us = drops.map((d) => d.u);
    const shift = Math.max(0, -inner + 0.15 - Math.min(...us)) - Math.max(0, Math.max(...us) - (inner - 0.15));
    drops.forEach((d) => (d.u += shift));
    trails.push(drops);
  }

  return { room: L, origin: { x: ox, z: oz, h }, stains, spatter, castoff: { wall: wall.wall, trails } };
}

/** Punto (m) que mejor cruza las rectas de las manchas (mínimos cuadrados): la zona de convergencia. */
export function convergence(stains: Pick<Stain, 'x' | 'z' | 'dir'>[]): { x: number; z: number } {
  let a11 = 0;
  let a12 = 0;
  let a22 = 0;
  let b1 = 0;
  let b2 = 0;
  for (const s of stains) {
    // Proyección perpendicular a la recta: I − d·dᵀ
    const dx = Math.cos(s.dir);
    const dz = Math.sin(s.dir);
    const m11 = 1 - dx * dx;
    const m12 = -dx * dz;
    const m22 = 1 - dz * dz;
    a11 += m11;
    a12 += m12;
    a22 += m22;
    b1 += m11 * s.x + m12 * s.z;
    b2 += m12 * s.x + m22 * s.z;
  }
  const det = a11 * a22 - a12 * a12 || 1e-9;
  return { x: (b1 * a22 - b2 * a12) / det, z: (a11 * b2 - a12 * b1) / det };
}

/** Altura (m) de la zona de origen por el método de las tangentes: media de distancia × tan α. */
export function originHeight(stains: { d: number; alpha: number }[]): number {
  if (!stains.length) return 0;
  return stains.reduce((acc, s) => acc + s.d * Math.tan(s.alpha * DEG), 0) / stains.length;
}

/** Tolerancias al medir con el calibre (mm) y al calcular (grados, cm). */
export const TOL = { mm: 0.2, angle: 3, calcAngle: 1.5, height: 0.1 };

/** A menos de esta distancia (m) de la herida, un hilo «llega». */
export const REACH = 0.2;

/** Lo cerca que pasa de la herida `w` (m) el hilo de una mancha, tendido hacia atrás con su ángulo de impacto. */
export function stringGap(st: Pick<Stain, 'x' | 'z' | 'dir' | 'w' | 'l'>, w: { x: number; y: number; z: number }): number {
  const a = impactAngle(st.w, st.l) * DEG;
  const v = [-Math.cos(st.dir) * Math.cos(a), Math.sin(a), -Math.sin(st.dir) * Math.cos(a)];
  const d = [w.x - st.x, w.y, w.z - st.z];
  const t = d[0] * v[0] + d[1] * v[1] + d[2] * v[2];
  return Math.hypot(d[0] - v[0] * t, d[1] - v[1] * t, d[2] - v[2] * t);
}
