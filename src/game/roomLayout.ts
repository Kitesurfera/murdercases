// Distribución de la escena a tamaño real (sin three.js ni DOM): dónde caen el cuerpo, los muebles y los
// marcadores. La usan la maqueta 3D (ar/diorama.ts) y el plano de las manchas de sangre (game/blood.ts),
// así que la secuencia aleatoria tiene que ser exactamente la de la maqueta.
import { rng } from './rng.js';
import type { DioramaProp, DioramaSpec } from './types.js';

/** Lado de la maqueta de mesa, en metros. */
export const TABLE_SIZE = 0.5;
export const REAL_SIZE = { room: 3.6, elevator: 2.2 } as const;
export const REAL_WALL_H = { room: 2.5, elevator: 2.3 } as const;
/** Grosor de las paredes a tamaño real. */
export const WALL_T = 0.1;
/** Escala del muñeco de la maqueta a una persona de 1,75 m. */
export const BODY_K = 9.6;

/** Ancho y fondo de cada mueble (m). La mesa lleva dos sillas delante: `front` es lo que sobresalen. */
export const PROP_SIZE: Record<DioramaProp, { w: number; d: number; front?: number }> = {
  bed: { w: 1.95, d: 1.0 },
  table: { w: 1.3, d: 0.85, front: 0.44 },
  desk: { w: 1.4, d: 0.7 },
  sofa: { w: 2.0, d: 0.9 },
  shelf: { w: 1.0, d: 0.36 },
  crate: { w: 0.7, d: 0.7 },
};

export interface PlacedProp {
  p: DioramaProp;
  x: number;
  z: number;
  /** Giro en y (three.js): 0 contra la pared del fondo, π en el borde de delante, ±π/2 contra las paredes de los lados. */
  rot: number;
  w: number;
  d: number;
  /** Huella en el suelo (incluidas las sillas): [x0, x1, z0, z1]. */
  rect: [number, number, number, number];
}

export interface RoomLayout {
  size: number;
  half: number;
  wallH: number;
  /** Centro del cuerpo y giro (el muñeco mira con la cabeza hacia su x local negativa). */
  body: { x: number; z: number; rot: number };
  /** Cabeza y pies en el suelo (m). */
  head: { x: number; z: number };
  feet: { x: number; z: number };
  /** Posición horizontal del número señuelo de la pared del fondo (solo habitaciones). */
  plateX?: number;
  props: PlacedProp[];
  tents: { x: number; z: number; rot: number }[];
}

/** Punto local del muñeco (x a lo largo del cuerpo) en el suelo de la habitación. */
export function bodyPoint(b: { x: number; z: number; rot: number }, lx: number, lz = 0) {
  const c = Math.cos(b.rot);
  const s = Math.sin(b.rot);
  return { x: b.x + lx * c + lz * s, z: b.z - lx * s + lz * c };
}

/** Distribución de la escena a tamaño real. Misma secuencia aleatoria que la maqueta de mesa. */
export function roomLayout(spec: DioramaSpec): RoomLayout {
  const r = rng(spec.seed);
  const size = REAL_SIZE[spec.kind];
  const half = size / 2;
  const K = size / TABLE_SIZE;
  const t = WALL_T;
  const db = { x: r.range(-60, 40) / 1000, z: r.range(-20, 90) / 1000, rot: (r.range(0, 360) * Math.PI) / 180 };
  // A tamaño real el cuerpo se queda más cerca del centro, para dejar sitio a los muebles junto a las paredes.
  const body = { x: db.x * K * 0.6, z: db.z * K * 0.6, rot: db.rot };
  const plateX = spec.kind === 'room' ? (r.range(-120, 120) / 1000) * K * 0.8 : undefined;

  const spots = r.shuffle([
    [0.13, -0.15],
    [-0.14, -0.16],
    [0.16, 0.13],
    [-0.16, 0.14],
  ]);
  const clamp = (v: number, a: number) => Math.max(-a, Math.min(a, v));
  const props: PlacedProp[] = spec.props.map((p, i) => {
    const [sx, sz] = spots[i % spots.length];
    const { w, d, front = 0 } = PROP_SIZE[p];
    const m = 0.04;
    let x: number;
    let z: number;
    let rot: number;
    if (Math.abs(sz) >= Math.abs(sx)) {
      // Contra la pared del fondo (o el borde de delante, de cara al fondo)
      const zSide = Math.sign(sz);
      x = clamp(sx * K, half - t - w / 2 - m);
      z = zSide * (half - (zSide < 0 ? t : 0) - d / 2 - m);
      rot = zSide < 0 ? 0 : Math.PI;
    } else {
      const xSide = Math.sign(sx);
      x = xSide * (half - (xSide < 0 || spec.kind === 'elevator' ? t : 0) - d / 2 - m);
      z = clamp(sz * K, half - t - w / 2 - m);
      rot = xSide < 0 ? Math.PI / 2 : -Math.PI / 2;
    }
    // Huella: x local en [-w/2, w/2], z local en [-d/2, d/2 + front], girada.
    const corners = [
      [-w / 2, -d / 2],
      [w / 2, -d / 2],
      [-w / 2, d / 2 + front],
      [w / 2, d / 2 + front],
    ].map(([lx, lz]) => bodyPoint({ x, z, rot }, lx, lz));
    const xs = corners.map((c) => c.x);
    const zs = corners.map((c) => c.z);
    return { p, x, z, rot, w, d, rect: [Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs)] };
  });

  const tents: RoomLayout['tents'] = [];
  for (let i = 0; i < spec.tents; i++) {
    const a = (i / spec.tents) * Math.PI * 2 + r.next();
    const dd = (0.09 + r.next() * 0.05) * K * 0.75;
    tents.push({ x: clamp(body.x + Math.cos(a) * dd, half - 0.3), z: clamp(body.z + Math.sin(a) * dd, half - 0.3), rot: r.next() * 6 });
  }

  return {
    size,
    half,
    wallH: REAL_WALL_H[spec.kind],
    body,
    head: bodyPoint(body, -0.058 * BODY_K),
    feet: bodyPoint(body, 0.109 * BODY_K),
    plateX,
    props,
    tents,
  };
}
