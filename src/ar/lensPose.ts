// La lente RA de la fotografía forense (fase 45C): dónde está y hacia dónde mira el fotógrafo dentro de la
// habitación del caso. El giroscopio solo da hacia dónde apunta el móvil (no cuánto andas), así que la posición
// la pone el plano: se toca un punto y el fotógrafo va andando hasta allí. Sin three.js, para poder probarlo.
import type { V3 } from '../game/photo';
import type { RoomLayout } from '../game/roomLayout';
import type { Basis } from './orientation';

const DEG = Math.PI / 180;

/** Altura de los ojos de pie y agachado (m). */
export const EYE_STAND = 1.45;
export const EYE_CROUCH = 0.85;
/** Paso tranquilo dentro de la escena (m/s). */
export const WALK = 1.3;
/** Lo que se queda uno de las paredes y de los muebles (m). */
const MARGIN = 0.22;

/** Rumbo en la habitación (grados): 0 hacia el fondo (−z), 90 hacia la derecha (+x). */
export function roomHeading(dx: number, dz: number): number {
  return Math.atan2(dx, -dz) / DEG;
}

/**
 * Del marco de la lente (x este, y norte, z arriba) al de la habitación (x derecha, y arriba, z hacia delante):
 * `base` es el rumbo de la lente (grados) que en la habitación es el rumbo 0.
 */
export function toRoom(v: readonly number[], base: number): V3 {
  const c = Math.cos(base * DEG);
  const s = Math.sin(base * DEG);
  return [v[0] * c - v[1] * s, v[2], -(v[0] * s + v[1] * c)];
}

/** Hacia dónde mira la cámara y su arriba, en la habitación. */
export function roomPose(b: Basis, base: number): { fwd: V3; up: V3 } {
  return { fwd: toRoom(b.f, base), up: toRoom(b.u, base) };
}

/** Hacia dónde va uno (rumbo en la habitación): adonde mira o, si mira al suelo, adonde apunta lo alto del móvil. */
export function walkHeading(fwd: V3, up: V3): number {
  const d = Math.abs(fwd[1]) < 0.85 ? fwd : up;
  return roomHeading(d[0], d[2]);
}

/** Lo que se asoma uno con la cámara por delante de los pies al mirar al suelo (m), como sobre una prueba. */
export const REACH = 0.38;

/**
 * Dónde va la cámara: a la altura de los ojos sobre los pies y, al mirar hacia abajo, por delante (te asomas por
 * encima de la prueba con el brazo estirado). Empieza a 35° por debajo del horizonte y es entera a 75°.
 */
export function cameraAt(feet: { x: number; z: number }, eye: number, fwd: V3, up: V3): V3 {
  const down = Math.asin(Math.max(-1, Math.min(1, -fwd[1]))) / DEG;
  const lean = Math.max(0, Math.min(1, (down - 35) / 40)) * REACH;
  const h = walkHeading(fwd, up) * DEG;
  return [feet.x + Math.sin(h) * lean, eye, feet.z - Math.cos(h) * lean];
}

/** ¿Se puede estar de pie ahí? Dentro de la habitación, fuera de los muebles y sin pisar el cuerpo. */
export function standable(L: RoomLayout, x: number, z: number): boolean {
  const lim = L.half - MARGIN;
  if (Math.abs(x) > lim || Math.abs(z) > lim) return false;
  for (const p of L.props) {
    const [x0, x1, z0, z1] = p.rect;
    if (x > x0 - MARGIN / 2 && x < x1 + MARGIN / 2 && z > z0 - MARGIN / 2 && z < z1 + MARGIN / 2) return false;
  }
  // El cuerpo: unos 1,9 × 0,6 m a lo largo de su eje
  const b = L.body;
  const dx = x - b.x;
  const dz = z - b.z;
  const c = Math.cos(b.rot);
  const s = Math.sin(b.rot);
  const lx = dx * c - dz * s;
  const lz = dx * s + dz * c;
  return !(Math.abs(lx) < 1.05 && Math.abs(lz) < 0.38);
}

/** El punto libre más cercano a (x, z), o nada si no hay ninguno a menos de medio metro. */
export function nearestStand(L: RoomLayout, x: number, z: number): { x: number; z: number } | null {
  const lim = L.half - MARGIN;
  const cx = Math.max(-lim, Math.min(lim, x));
  const cz = Math.max(-lim, Math.min(lim, z));
  if (standable(L, cx, cz)) return { x: cx, z: cz };
  for (let r = 0.1; r <= 0.5; r += 0.1)
    for (let a = 0; a < 360; a += 30) {
      const px = cx + Math.sin(a * DEG) * r;
      const pz = cz + Math.cos(a * DEG) * r;
      if (standable(L, px, pz)) return { x: px, z: pz };
    }
  return null;
}

/** Por dónde se entra: una esquina libre del lado abierto (delante a la derecha, como en la maqueta). */
export function startSpot(L: RoomLayout): { x: number; z: number } {
  const c = L.half - 0.45;
  for (const [x, z] of [
    [c, c],
    [-c, c],
    [c, -c],
    [0, c],
    [-c, -c],
  ]) {
    const p = nearestStand(L, x, z);
    if (p) return p;
  }
  return { x: 0, z: 0 };
}

