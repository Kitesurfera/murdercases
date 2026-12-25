// Balística (fase 16), como la haría un perito.
//
// Trayectorias (criminalista):
//  1. Una varilla en cada orificio de bala de la pared sigue el camino del proyectil. Con el inclinómetro se
//     lee su ángulo vertical; con el transportador apoyado en la pared, el ángulo en planta.
//  2. Un láser alineado con cada varilla, hacia atrás: en la planta, los rayos se cruzan donde estaba el tirador.
//     A pocos metros la bala va prácticamente recta (cae menos de un milímetro), así que vale la línea recta.
//  3. Altura de la boca del cañón = altura del orificio + distancia × tan(ángulo vertical) → postura del tirador.
//  4. Cristal: el cráter (bisel) se abre en la cara de salida, así que dice de qué lado vino el disparo; las
//     grietas radiales de un orificio se detienen en las de otro que ya estaba, así que dicen el orden.
//
// Distancia de disparo (forense): con el arma apoyada, marca de la boca del cañón y hollín dentro de la herida;
// cerca, hollín alrededor (hasta 20–30 cm); a media distancia, solo tatuaje de pólvora (hasta 70–90 cm), cuyo
// diámetro crece con la distancia y se compara con disparos de prueba de la misma arma; más lejos, nada.
//
// Sin DOM: lo usan las tareas, la escena 3D y los tests.
import { convergence } from './blood.js';
import { rng } from './rng.js';
import { roomLayout, WALL_T, type RoomLayout } from './roomLayout.js';
import type { DioramaSpec, Posture, RangeSpec, TrajectorySpec } from './types.js';

const DEG = Math.PI / 180;
const r1 = (v: number) => Math.round(v * 10) / 10;
const r3 = (v: number) => Math.round(v * 1000) / 1000;

// ---------------------------------------------------------------- Trayectorias

/** Altura de la boca del cañón (m) según la postura del tirador, para leer el resultado. */
export const MUZZLE_BANDS: Record<Posture, [number, number]> = { standing: [1.2, 1.8], low: [0.6, 1.2], floor: [0, 0.55] };
/** Alturas que se generan: bien dentro de su banda, para que el error de medida no cambie la respuesta. */
const MUZZLE_CORE: Record<Posture, [number, number]> = { standing: [1.32, 1.52], low: [0.8, 1.0], floor: [0.18, 0.34] };

export type WallId = 'back' | 'left';

export interface Hole {
  /** Número de la etiqueta (1…N): de izquierda a derecha en el alzado desplegado (pared izquierda y luego la del fondo). */
  n: number;
  wall: WallId;
  /** Punto del orificio (m) y su altura. */
  x: number;
  z: number;
  y: number;
  /** Posición a lo largo de la pared (m, de izquierda a derecha mirándola desde dentro). */
  u: number;
  /** Rumbo en planta de la varilla, del orificio hacia el tirador (rad, atan2 en el plano x-z). */
  dir: number;
  /** Ángulo vertical de la varilla (°): positivo si sube hacia el tirador (la bala venía de arriba). */
  elev: number;
  /** Ángulo en planta entre la pared y la varilla (°), con el transportador: de 0 (hacia la izquierda de la pared) a 180. */
  horiz: number;
  seed: number;
}

export interface GlassCrack {
  hole: 'A' | 'B';
  kind: 'radial' | 'concentric';
  /** Polilínea en coordenadas del cristal (m, desde la esquina de abajo a la izquierda mirando desde dentro). */
  pts: [number, number][];
  /** Grieta radial que se detuvo al llegar a una grieta anterior. */
  stopped?: boolean;
}

export interface GlassLayout {
  /** Centro de la ventana a lo largo de la pared del fondo (m), base, ancho y alto. */
  u: number;
  y0: number;
  w: number;
  h: number;
  holes: { id: 'A' | 'B'; x: number; y: number; seed: number }[];
  cracks: GlassCrack[];
  /** Cara con el cráter (la de salida): 'out' si el disparo vino de dentro. */
  crater: 'in' | 'out';
  first: 'A' | 'B';
}

export interface TrajectoryLayout {
  room: RoomLayout;
  /** Donde estaba el tirador (en el suelo) y la altura de la boca del cañón (m). */
  shooter: { x: number; z: number; h: number };
  holes: Hole[];
  glass?: GlassLayout;
}

/** Respuesta: postura del tirador y, con ventana, lado y primer orificio (p. ej. «standing-in-B»). */
export function trajectoryAnswer(g: TrajectorySpec): string {
  return g.glass ? `${g.posture}-${g.glass.from}-${g.glass.first}` : g.posture;
}

/** Postura que corresponde a una altura (m) de la boca del cañón. */
export function shooterPostureFor(h: number): Posture {
  return h >= MUZZLE_BANDS.standing[0] ? 'standing' : h >= MUZZLE_BANDS.low[0] ? 'low' : 'floor';
}

/** Altura de la boca del cañón (m) desde un orificio: altura + distancia × tan(ángulo vertical). */
export const muzzleHeight = (y: number, d: number, elev: number) => y + d * Math.tan(elev * DEG);

/** Pared: punto (m) a partir de la posición u y vectores tangente (hacia +u) y normal (hacia dentro). */
function wallFrame(wall: WallId, inner: number) {
  return wall === 'back'
    ? { at: (u: number) => ({ x: u, z: -inner }), t: { x: 1, z: 0 }, n: { x: 0, z: 1 } }
    : { at: (u: number) => ({ x: -inner, z: -u }), t: { x: 0, z: -1 }, n: { x: 1, z: 0 } };
}

function segDist(px: number, pz: number, a: { x: number; z: number }, b: { x: number; z: number }) {
  const vx = b.x - a.x;
  const vz = b.z - a.z;
  const t = Math.max(0, Math.min(1, ((px - a.x) * vx + (pz - a.z) * vz) / (vx * vx + vz * vz || 1)));
  return Math.hypot(px - (a.x + vx * t), pz - (a.z + vz * t));
}

const angDiff = (a: number, b: number) => Math.abs(((a - b + 3 * Math.PI) % (2 * Math.PI)) - Math.PI);

/** Ventana de la pared del fondo (m): se elige antes que los orificios para que no caigan en ella. */
const WIN = { w: 0.9, h: 1.0, y0: 0.95 };

export function trajectoryLayout(room: DioramaSpec, g: TrajectorySpec): TrajectoryLayout {
  const L = roomLayout(room);
  const r = rng(g.seed ^ 0x6a11);
  const inner = L.half - WALL_T;
  const rects = L.props.map((p) => p.rect);
  const freeAt = (x: number, z: number, m: number) =>
    Math.abs(x) < inner - m && Math.abs(z) < inner - m && rects.every(([x0, x1, z0, z1]) => x < x0 - m || x > x1 + m || z < z0 - m || z > z1 + m);
  const onBody = (x: number, z: number, m: number) => segDist(x, z, L.head, L.feet) < 0.22 + m;

  // La ventana (solo habitaciones: el ascensor no tiene).
  const glassOn = !!g.glass && room.kind === 'room';
  const winU = glassOn ? -inner + 0.2 + WIN.w / 2 + r.next() * (2 * inner - 0.4 - WIN.w) : 0;

  // El tirador: hacia la parte abierta de la habitación, lejos de las paredes con orificios y en suelo libre.
  const [hlo, hhi] = MUZZLE_CORE[g.posture];
  const hm = hlo + r.next() * (hhi - hlo);
  const minBack = Math.min(1.4, inner * 1.3);
  const minLeft = Math.min(0.9, inner * 0.9);
  let S: { x: number; z: number } | null = null;
  for (const m of [0.3, 0.15, 0, -1]) {
    for (let tries = 0; tries < 400 && !S; tries++) {
      const x = -inner + minLeft + r.next() * Math.max(0.05, inner - 0.3 + inner - minLeft);
      const z = -inner + minBack + r.next() * Math.max(0.05, 2 * inner - minBack - 0.3);
      if (m >= 0 && (!freeAt(x, z, m) || onBody(x, z, m))) continue;
      S = { x: Math.min(x, inner - 0.3), z: Math.min(z, inner - 0.3) };
    }
    if (S) break;
  }
  const shooter = { ...S!, h: hm };

  // Orificios: alternando la pared izquierda y la del fondo, para que los rayos se crucen bien.
  const order: WallId[] = r.bool() ? ['back', 'left'] : ['left', 'back'];
  const holes: Hole[] = [];
  const LEVELS = [
    { sep: 22, minD: 1.1, horiz: 28, elev: 3.5 },
    { sep: 15, minD: 0.9, horiz: 22, elev: 2.5 },
    { sep: 8, minD: 0.7, horiz: 15, elev: 1.5 },
    { sep: 3, minD: 0.5, horiz: 8, elev: 0.5 },
  ];
  for (let k = 0; k < g.holes; k++) {
    const wall = order[k % 2];
    const W = wallFrame(wall, inner);
    let placed = false;
    for (const lv of LEVELS) {
      for (let tries = 0; tries < 700 && !placed; tries++) {
        const u = -inner + 0.25 + r.next() * (2 * inner - 0.5);
        const y = 0.35 + r.next() * Math.min(1.7, L.wallH - 0.6);
        const P = W.at(u);
        const dx = shooter.x - P.x;
        const dz = shooter.z - P.z;
        const d = Math.hypot(dx, dz);
        if (d < lv.minD) continue;
        const horiz = Math.atan2(dx * W.n.x + dz * W.n.z, dx * W.t.x + dz * W.t.z) / DEG;
        if (horiz < lv.horiz || horiz > 180 - lv.horiz) continue;
        const elev = Math.atan2(hm - y, d) / DEG;
        if (Math.abs(elev) < lv.elev || Math.abs(elev) > 26) continue;
        if (glassOn && wall === 'back' && Math.abs(u - winU) < WIN.w / 2 + 0.15 && y > WIN.y0 - 0.15 && y < WIN.y0 + WIN.h + 0.15) continue;
        const dir = Math.atan2(dz, dx);
        if (holes.some((h) => h.wall === wall && Math.hypot(h.u - u, h.y - y) < 0.35)) continue;
        if (holes.some((h) => angDiff(h.dir, dir) < lv.sep * DEG)) continue;
        holes.push({ n: 0, wall, x: r3(P.x), z: r3(P.z), y: r3(y), u: r3(u), dir, elev: r1(elev), horiz: r1(horiz), seed: r.range(1, 1e6) });
        placed = true;
      }
      if (placed) break;
    }
  }
  // Numerados en el alzado desplegado: la pared izquierda (de delante hacia el rincón) y luego la del fondo.
  const unfold = (h: Hole) => (h.wall === 'left' ? h.u : 2 * inner + h.u);
  holes.sort((p, q) => unfold(p) - unfold(q));
  holes.forEach((h, i) => (h.n = i + 1));

  return { room: L, shooter, holes, ...(glassOn ? { glass: glassLayout(g.glass!, winU, r.range(1, 1e9)) } : {}) };
}

/** Punto donde se cruzan los rayos de las varillas en la planta (mínimos cuadrados). */
export const shooterSpot = (holes: Pick<Hole, 'x' | 'z' | 'dir'>[]) => convergence(holes);

/** Distancia en planta (m) de un orificio al punto del tirador. */
export const planDist = (h: Pick<Hole, 'x' | 'z'>, p: { x: number; z: number }) => Math.hypot(h.x - p.x, h.z - p.z);

/** Lo cerca que pasa de la boca del cañón `w` (m) el láser de un orificio. */
export function rodGap(h: Pick<Hole, 'x' | 'y' | 'z' | 'dir' | 'elev'>, w: { x: number; y: number; z: number }): number {
  const a = h.elev * DEG;
  const v = [Math.cos(h.dir) * Math.cos(a), Math.sin(a), Math.sin(h.dir) * Math.cos(a)];
  const d = [w.x - h.x, w.y - h.y, w.z - h.z];
  const t = d[0] * v[0] + d[1] * v[1] + d[2] * v[2];
  return Math.hypot(d[0] - v[0] * t, d[1] - v[1] * t, d[2] - v[2] * t);
}

/** Tolerancias: lectura del inclinómetro (°), punto del tirador en la planta (m) y altura calculada (m o 5 %). */
export const GUN_TOL = { elev: 1, spot: 0.25, height: 0.05 };

// ---------------------------------------------------------------- Cristal

type Pt = [number, number];

/** Corte de dos segmentos: parámetro t sobre el primero (0–1) o null. */
function cross(a: Pt, b: Pt, c: Pt, d: Pt): number | null {
  const rx = b[0] - a[0];
  const ry = b[1] - a[1];
  const sx = d[0] - c[0];
  const sy = d[1] - c[1];
  const den = rx * sy - ry * sx;
  if (Math.abs(den) < 1e-12) return null;
  const t = ((c[0] - a[0]) * sy - (c[1] - a[1]) * sx) / den;
  const u = ((c[0] - a[0]) * ry - (c[1] - a[1]) * rx) / den;
  return t > 1e-6 && t <= 1 && u >= 0 && u <= 1 ? t : null;
}

/** Primer corte de una polilínea con un conjunto de segmentos: la polilínea recortada, o null si no corta. */
export function clipAt(pts: Pt[], segs: [Pt, Pt][]): Pt[] | null {
  for (let i = 0; i < pts.length - 1; i++) {
    let best: number | null = null;
    for (const [c, d] of segs) {
      const t = cross(pts[i], pts[i + 1], c, d);
      if (t !== null && (best === null || t < best)) best = t;
    }
    if (best !== null) {
      const a = pts[i];
      const b = pts[i + 1];
      return [...pts.slice(0, i + 1), [a[0] + (b[0] - a[0]) * best, a[1] + (b[1] - a[1]) * best]];
    }
  }
  return null;
}

const segsOf = (cracks: GlassCrack[]): [Pt, Pt][] => cracks.flatMap((c) => c.pts.slice(1).map((p, i) => [c.pts[i], p] as [Pt, Pt]));

function glassLayout(spec: NonNullable<TrajectorySpec['glass']>, u: number, seed: number): GlassLayout {
  const r = rng(seed);
  const { w, h, y0 } = WIN;
  // Dos orificios separados lo justo para que las grietas del primero corten las del segundo.
  let A: Pt = [0.3, 0.5];
  let B: Pt = [0.6, 0.5];
  for (let tries = 0; tries < 300; tries++) {
    const a: Pt = [0.16 + r.next() * (w - 0.32), 0.18 + r.next() * (h - 0.36)];
    const b: Pt = [0.16 + r.next() * (w - 0.32), 0.18 + r.next() * (h - 0.36)];
    const d = Math.hypot(a[0] - b[0], a[1] - b[1]);
    if (d < 0.24 || d > 0.42) continue;
    A = a;
    B = b;
    break;
  }
  const at = { A, B };
  const first = spec.first;
  const second = first === 'A' ? 'B' : 'A';
  /** Hasta el borde del cristal en una dirección. */
  const toEdge = (p: Pt, a: number) => {
    const dx = Math.cos(a);
    const dy = Math.sin(a);
    const ts = [dx > 0 ? (w - p[0]) / dx : dx < 0 ? -p[0] / dx : Infinity, dy > 0 ? (h - p[1]) / dy : dy < 0 ? -p[1] / dy : Infinity];
    return Math.min(...ts) - 0.004;
  };
  const star = (id: 'A' | 'B', p: Pt) => {
    const n = 8 + r.int(4);
    const off = r.next() * Math.PI * 2;
    const angs = Array.from({ length: n }, (_, i) => off + (i / n) * Math.PI * 2 + (r.next() - 0.5) * 0.35);
    const radials: GlassCrack[] = angs.map((a) => {
      const L = toEdge(p, a) * (0.7 + r.next() * 0.3);
      const k = 3 + r.int(3);
      const pts: Pt[] = [p];
      for (let j = 1; j <= k; j++) {
        const t = (j / k) * L;
        const wob = j === k ? 0 : (r.next() - 0.5) * 0.012;
        pts.push([p[0] + Math.cos(a) * t - Math.sin(a) * wob, p[1] + Math.sin(a) * t + Math.cos(a) * wob]);
      }
      return { hole: id, kind: 'radial', pts };
    });
    // Anillos concéntricos entre radiales vecinas, algo combados hacia dentro.
    const rings: GlassCrack[] = [];
    for (const rad of [0.035 + r.next() * 0.02, 0.075 + r.next() * 0.04]) {
      for (let i = 0; i < n; i++) {
        if (r.next() < 0.25) continue;
        const a0 = angs[i];
        const a1 = angs[(i + 1) % n] + (i === n - 1 ? Math.PI * 2 : 0);
        const am = (a0 + a1) / 2;
        const rr = rad * (0.9 + r.next() * 0.2);
        rings.push({
          hole: id,
          kind: 'concentric',
          pts: [
            [p[0] + Math.cos(a0) * rr, p[1] + Math.sin(a0) * rr],
            [p[0] + Math.cos(am) * rr * 0.93, p[1] + Math.sin(am) * rr * 0.93],
            [p[0] + Math.cos(a1) * rr, p[1] + Math.sin(a1) * rr],
          ],
        });
      }
    }
    return [...radials, ...rings];
  };
  const firstCracks = star(first, at[first]);
  const segs = segsOf(firstCracks);
  const secondCracks: GlassCrack[] = [];
  for (const c of star(second, at[second])) {
    const clipped = clipAt(c.pts, segs);
    if (c.kind === 'radial') secondCracks.push(clipped ? { ...c, pts: clipped, stopped: true } : c);
    else if (!clipped) secondCracks.push(c);
  }
  const round = (p: Pt): Pt => [r3(p[0]), r3(p[1])];
  return {
    u: r3(u),
    y0,
    w,
    h,
    holes: (['A', 'B'] as const).map((id) => ({ id, x: r3(at[id][0]), y: r3(at[id][1]), seed: r.range(1, 1e6) })),
    cracks: [...firstCracks, ...secondCracks].map((c) => ({ ...c, pts: c.pts.map(round) })),
    crater: spec.from === 'in' ? 'out' : 'in',
    first,
  };
}

// ---------------------------------------------------------------- Distancia de disparo

/** Hasta dónde llegan el hollín y el tatuaje de pólvora (cm) con cada arma. */
export const RANGE_LIMITS = { revolver: { soot: 30, stipple: 90 }, pistol: { soot: 20, stipple: 70 }, rifle: { soot: 25, stipple: 80 } } as const;
export type RangeKind = 'contact' | 'close' | 'intermediate' | 'distant';

/** Diámetro del tatuaje (mm) a una distancia (cm): crece casi en línea recta con la distancia. */
export const stippleDiameter = (weapon: RangeSpec['weapon'], cm: number) => (weapon === 'revolver' ? 4 + 2.4 * cm : weapon === 'rifle' ? 3 + 2.1 * cm : 3 + 1.9 * cm);

export function rangeKind(spec: Pick<RangeSpec, 'cm' | 'weapon'>): RangeKind {
  const lim = RANGE_LIMITS[spec.weapon];
  return spec.cm <= 0 ? 'contact' : spec.cm <= lim.soot ? 'close' : spec.cm <= lim.stipple ? 'intermediate' : 'distant';
}

export interface RangeLayout {
  kind: RangeKind;
  /** Hollín alrededor de la herida (radio, mm) y su intensidad (0–1). */
  soot: number;
  sootK: number;
  /** Marca de la boca del cañón y desgarro estrellado (apoyado sobre hueso). */
  imprint: boolean;
  stellate: boolean;
  /** Puntos del tatuaje (mm, centro de la herida en 0,0; y hacia abajo). */
  dots: { x: number; y: number; r: number }[];
  /** Diámetro del tatuaje (mm) de punto exterior a punto exterior, en horizontal. 0 si no hay. */
  diameter: number;
  /** Disparos de prueba con la misma arma y munición: distancia (cm), diámetro (mm) y si deja hollín. */
  chart: { cm: number; d: number; soot: boolean }[];
  /** Distancia (cm) que sale de interpolar el diámetro en la tabla (0 apoyado, -1 sin tatuaje). */
  estimate: number;
  /** Ancho de la foto (mm). */
  field: number;
}

/** Interpolación lineal de un diámetro (mm) en la tabla de disparos de prueba → distancia (cm). */
export function interpolate(chart: RangeLayout['chart'], d: number): number {
  if (d <= chart[0].d) return chart[0].cm * (d / chart[0].d);
  for (let i = 0; i < chart.length - 1; i++) {
    const a = chart[i];
    const b = chart[i + 1];
    if (d <= b.d) return a.cm + ((d - a.d) * (b.cm - a.cm)) / (b.d - a.d);
  }
  return chart[chart.length - 1].cm;
}

export function rangeLayout(spec: RangeSpec): RangeLayout {
  const r = rng(spec.seed ^ 0x9a1);
  const lim = RANGE_LIMITS[spec.weapon];
  const kind = rangeKind(spec);
  const steps = { revolver: [5, 10, 20, 30, 45, 60, 75, 90], pistol: [5, 10, 20, 30, 45, 60, 70], rifle: [5, 10, 20, 30, 45, 60, 80] }[spec.weapon];
  // Los disparos de prueba no salen exactos: ±1,5 mm, siempre creciendo.
  const chart: RangeLayout['chart'] = [];
  for (const cm of steps) {
    let d = Math.round(stippleDiameter(spec.weapon, cm) + (r.next() - 0.5) * 3);
    if (chart.length && d <= chart[chart.length - 1].d) d = chart[chart.length - 1].d + 2;
    chart.push({ cm, d, soot: cm <= lim.soot });
  }
  const dots: RangeLayout['dots'] = [];
  let diameter = 0;
  if (kind === 'close' || kind === 'intermediate') {
    const R = Math.round(stippleDiameter(spec.weapon, spec.cm)) / 2;
    const n = Math.round(50 + 240 * Math.pow(1 - spec.cm / lim.stipple, 0.8));
    // Los dos puntos de los extremos marcan el diámetro que se mide con el calibre.
    dots.push({ x: -R, y: (r.next() - 0.5) * R * 0.3, r: 0.45 }, { x: R, y: (r.next() - 0.5) * R * 0.3, r: 0.45 });
    for (let i = 0; dots.length < n && i < n * 4; i++) {
      const a = r.next() * Math.PI * 2;
      const rr = R * Math.pow(r.next(), 0.62);
      const x = Math.cos(a) * rr;
      const y = Math.sin(a) * rr;
      if (rr < 4.2 || Math.abs(x) > R - 0.3) continue;
      dots.push({ x, y, r: 0.22 + r.next() * 0.38 });
    }
    diameter = 2 * R;
  }
  const soot = kind === 'contact' ? 5.5 : kind === 'close' ? 7 + ((lim.soot - spec.cm) / lim.soot) * 15 : 0;
  const sootK = kind === 'contact' ? 0.9 : kind === 'close' ? 0.35 + 0.5 * (1 - spec.cm / lim.soot) : 0;
  const estimate = kind === 'contact' ? 0 : diameter ? interpolate(chart, diameter) : -1;
  return {
    kind,
    soot,
    sootK,
    imprint: kind === 'contact',
    stellate: kind === 'contact' && spec.zone === 'head',
    dots: dots.map((d) => ({ x: r1(d.x * 10) / 10, y: r1(d.y * 10) / 10, r: d.r })),
    diameter,
    chart,
    estimate,
    field: Math.max(70, diameter + 40),
  };
}

const round5 = (v: number) => Math.max(5, Math.round(v / 5) * 5);

/** Las distancias que se ofrecen: apoyado, tres cifras cada 15 cm alrededor de la buena y larga distancia. */
export function rangeOptionIds(spec: RangeSpec): string[] {
  const lay = rangeLayout(spec);
  let nums: number[];
  if (lay.estimate > 0) {
    const e = round5(lay.estimate);
    nums = e - 15 < 5 ? [e, e + 15, e + 30] : e + 15 > 95 ? [e - 30, e - 15, e] : [e - 15, e, e + 15];
  } else nums = [15, 35, 55];
  return ['contact', ...nums.map((n) => `d${n}`), 'distant'];
}

export function rangeAnswer(spec: RangeSpec): string {
  const lay = rangeLayout(spec);
  return lay.kind === 'contact' ? 'contact' : lay.kind === 'distant' ? 'distant' : `d${round5(lay.estimate)}`;
}

/** Tolerancias: calibre sobre el tatuaje (mm) y la interpolación hecha a mano (cm). */
export const RANGE_TOL = { mm: 3, cm: 4 };
