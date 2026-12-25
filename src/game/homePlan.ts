// La casa del sospechoso (fase 87) en planta, sin three ni DOM: salón a la izquierda y dormitorio a la derecha, con un
// tabique y su hueco. La usan el paseo en 3D (ar/home) y las pruebas. En metros; −z, el fondo.
import type { Ground, Pose, Rect, Spot } from './walk.js';
import type { HomeSpot } from './home.js';

export const HOME = { x0: -3.6, x1: 3.6, z0: -2.4, z1: 2.4, h: 2.6, wall: 0.62, thick: 0.12, gap: [0.35, 1.3] as const, door: -2.55 } as const;

/** Los muebles: centro, giro (0, de espaldas al fondo), ancho y fondo. */
export interface Piece {
  x: number;
  z: number;
  rot: number;
  w: number;
  d: number;
}
export const PIECES = {
  coat: { x: -1.55, z: 2.24, rot: Math.PI, w: 0.95, d: 0.3 },
  shelf: { x: -2.75, z: -2.2, rot: 0, w: 1.0, d: 0.36 },
  desk: { x: -0.75, z: -2.04, rot: 0, w: 1.3, d: 0.62 },
  sideboard: { x: 0.33, z: -0.75, rot: -Math.PI / 2, w: 1.5, d: 0.42 },
  sofa: { x: -3.12, z: -0.15, rot: Math.PI / 2, w: 1.9, d: 0.88 },
  low: { x: -1.95, z: -0.15, rot: 0, w: 0.55, d: 1.0 },
  lamp: { x: -3.3, z: 1.12, rot: 0, w: 0.36, d: 0.36 },
  bed: { x: 2.62, z: -1.82, rot: 0, w: 1.95, d: 1.05 },
  night: { x: 1.32, z: -2.17, rot: 0, w: 0.46, d: 0.4 },
  wardrobe: { x: 2.55, z: 2.08, rot: Math.PI, w: 1.6, d: 0.58 },
  chest: { x: 3.33, z: 0.35, rot: -Math.PI / 2, w: 0.95, d: 0.46 },
} as const satisfies Record<string, Piece>;
export type PieceId = keyof typeof PIECES;

export const rectOf = (p: Piece): Rect => {
  const turned = Math.abs(Math.sin(p.rot)) > 0.5;
  const w = turned ? p.d : p.w;
  const d = turned ? p.w : p.d;
  return [p.x - w / 2, p.x + w / 2, p.z - d / 2, p.z + d / 2];
};

/** De las medidas del mueble (x a lo largo, z hacia fuera) a la casa. */
export function placed(p: Piece, lx: number, lz: number): { x: number; z: number } {
  const c = Math.cos(p.rot);
  const s = Math.sin(p.rot);
  return { x: p.x + lx * c + lz * s, z: p.z - lx * s + lz * c };
}

/** Dónde está cada cosa que se puede abrir (el tirador, donde destella) y lo que hay dentro, en medidas del mueble. */
export const OPENS: Record<HomeSpot, { at: [number, number, number]; item: [number, number, number] }> = {
  coat: { at: [0.16, 1.06, 0.16], item: [0.16, 0.98, -0.02] },
  shelf: { at: [-0.12, 1.46, 0.2], item: [-0.12, 1.36, 0.05] },
  desk: { at: [0.405, 0.6, 0.34], item: [0.405, 0.55, 0.1] },
  sideboard: { at: [-0.375, 0.64, 0.23], item: [-0.375, 0.56, 0.02] },
  bed: { at: [-0.15, 0.2, 0.55], item: [-0.15, 0.005, 0.1] },
  wardrobe: { at: [0.02, 1.02, 0.31], item: [-0.02, 0.36, 0.1] },
};

export function homeSpots(ids: readonly HomeSpot[]): (Spot & { id: HomeSpot; item: { x: number; y: number; z: number } })[] {
  return ids.map((id) => {
    const p = PIECES[id];
    const o = OPENS[id];
    return { id, ...placed(p, o.at[0], o.at[2]), y: o.at[1], item: { ...placed(p, o.item[0], o.item[2]), y: o.item[1] } };
  });
}

const H = HOME.x1;
export function homeGround(): Ground {
  const t = HOME.thick / 2;
  return {
    half: H,
    rects: [
      ...(Object.keys(PIECES) as PieceId[]).map((k) => rectOf(PIECES[k])),
      // El cuadrado del paseo es más hondo que la casa: lo que sobra, macizo.
      [-H - 1, H + 1, -H - 1, HOME.z0],
      [-H - 1, H + 1, HOME.z1, H + 1],
      [HOME.wall - t, HOME.wall + t, HOME.z0, HOME.gap[0]],
      [HOME.wall - t, HOME.wall + t, HOME.gap[1], HOME.z1],
    ],
    // Aquí no hay víctima.
    body: { x0: 99, z0: 99, x1: 99, z1: 99, r: 0.1 },
  };
}

/** En qué lado del tabique se está: 0, entrada y salón; 1, dormitorio. */
export const roomAt = (x: number) => (x > HOME.wall ? 1 : 0);

/** Recién entrado por la puerta. */
export const HOME_START: Pose = { x: HOME.door, z: 1.95, yaw: -0.3, pitch: -0.08 };
