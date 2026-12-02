// Pose 3D de una tarjeta impresa a partir de las cuatro esquinas de su QR (fase 12).
//
// Con la homografía cuadrado → imagen y una cámara de focal conocida (estimada), la posición y la
// orientación de un plano salen de descomponer K⁻¹·H = λ·[r1 r2 t]. Con eso, una cámara de three.js con
// la misma focal ve el objeto 3D «de pie» sobre la tarjeta, en su sitio, al moverse alrededor.
// Nada de esto depende del DOM: se prueba en tests/pose.test.ts.
import type { Pt } from './homography';

/** Homografía del cuadrado unidad (0..1 × 0..1) al cuadrilátero, fila a fila: x = (a·u + b·v + c) / (g·u + h·v + 1). */
export function unitHomography(q: [Pt, Pt, Pt, Pt]): number[] | null {
  const [p0, p1, p2, p3] = q;
  const dx1 = p1.x - p2.x;
  const dx2 = p3.x - p2.x;
  const dx3 = p0.x - p1.x + p2.x - p3.x;
  const dy1 = p1.y - p2.y;
  const dy2 = p3.y - p2.y;
  const dy3 = p0.y - p1.y + p2.y - p3.y;
  const den = dx1 * dy2 - dx2 * dy1;
  if (!Number.isFinite(den) || Math.abs(den) < 1e-9) return null;
  const g = (dx3 * dy2 - dx2 * dy3) / den;
  const h = (dx1 * dy3 - dx3 * dy1) / den;
  const H = [p1.x - p0.x + g * p1.x, p3.x - p0.x + h * p3.x, p0.x, p1.y - p0.y + g * p1.y, p3.y - p0.y + h * p3.y, p0.y, g, h, 1];
  return H.every(Number.isFinite) ? H : null;
}

/** Cámara de cajón: focal en píxeles y centro óptico. */
export interface Intrinsics {
  f: number;
  cx: number;
  cy: number;
}

/**
 * Focal aproximada de la cámara trasera de un móvil: unos 63° de campo en el lado largo del vídeo.
 * `scale` pasa de píxeles de vídeo a píxeles de pantalla (object-fit: cover).
 */
export function phoneIntrinsics(videoW: number, videoH: number, scale: number, boxW: number, boxH: number): Intrinsics {
  return { f: 0.82 * Math.max(videoW, videoH) * scale, cx: boxW / 2, cy: boxH / 2 };
}

/** Pose al estilo de OpenCV (x a la derecha, y hacia abajo, z hacia delante): R fila a fila y t. */
export interface Pose {
  R: number[];
  t: [number, number, number];
}

const dot = (a: number[], b: number[]) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a: number[], b: number[]) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const norm = (a: number[]) => Math.hypot(a[0], a[1], a[2]);
const scaleV = (a: number[], k: number) => [a[0] * k, a[1] * k, a[2] * k];

/** Descompone la homografía del cuadrado unidad en rotación y traslación (el lado del cuadrado mide 1). */
export function poseFromHomography(H: number[], K: Intrinsics): Pose | null {
  const { f, cx, cy } = K;
  // K⁻¹·H, columna a columna.
  const col = (j: number) => {
    const x = H[j];
    const y = H[3 + j];
    const w = H[6 + j];
    return [(x - cx * w) / f, (y - cy * w) / f, w];
  };
  const m1 = col(0);
  const m2 = col(1);
  const m3 = col(2);
  const n1 = norm(m1);
  const n2 = norm(m2);
  if (!(n1 > 1e-12 && n2 > 1e-12)) return null;
  let lambda = 2 / (n1 + n2);
  // El plano tiene que estar delante de la cámara.
  if (m3[2] * lambda < 0) lambda = -lambda;
  let r1 = scaleV(m1, lambda);
  let r2 = scaleV(m2, lambda);
  const t = scaleV(m3, lambda) as [number, number, number];
  // Gram-Schmidt: el ruido de la detección deja r1 y r2 casi (no del todo) perpendiculares.
  r1 = scaleV(r1, 1 / norm(r1));
  r2 = r2.map((v, i) => v - dot(r1, r2) * r1[i]);
  r2 = scaleV(r2, 1 / norm(r2));
  const r3 = cross(r1, r2);
  const R = [r1[0], r2[0], r3[0], r1[1], r2[1], r3[1], r1[2], r2[2], r3[2]];
  if (!R.every(Number.isFinite) || !t.every(Number.isFinite)) return null;
  return { R, t };
}

/** Proyecta un punto del plano de la tarjeta (X, Y, Z) con la pose y la cámara: sirve para comprobarla. */
export function project(pose: Pose, K: Intrinsics, P: [number, number, number]): Pt {
  const { R, t } = pose;
  const x = R[0] * P[0] + R[1] * P[1] + R[2] * P[2] + t[0];
  const y = R[3] * P[0] + R[4] * P[1] + R[5] * P[2] + t[1];
  const z = R[6] * P[0] + R[7] * P[1] + R[8] * P[2] + t[2];
  return { x: K.f * (x / z) + K.cx, y: K.f * (y / z) + K.cy };
}

/**
 * Matriz de modelo para three.js (columna a columna, como Matrix4.fromArray) de un objeto modelado con
 * «y hacia arriba», con el origen en el centro del QR y una unidad = el lado del QR.
 * three.js mira hacia −z con y hacia arriba; OpenCV, hacia +z con y hacia abajo: se voltean y y z.
 */
export function threeModelMatrix(pose: Pose): number[] {
  const { R, t } = pose;
  // Del objeto (x, y arriba, z hacia el borde de abajo de la tarjeta) a la tarjeta (X, Y abajo, Z hacia dentro):
  // X = x + ½, Y = z + ½, Z = −y.
  const C = [
    [1, 0, 0, 0.5],
    [0, 0, 1, 0.5],
    [0, -1, 0, 0],
    [0, 0, 0, 1],
  ];
  const P = [
    [R[0], R[1], R[2], t[0]],
    [R[3], R[4], R[5], t[1]],
    [R[6], R[7], R[8], t[2]],
    [0, 0, 0, 1],
  ];
  const F = [1, -1, -1, 1];
  const out = new Array<number>(16);
  for (let r = 0; r < 4; r++)
    for (let c = 0; c < 4; c++) {
      let v = 0;
      for (let k = 0; k < 4; k++) v += P[r][k] * C[k][c];
      out[c * 4 + r] = F[r] * v;
    }
  return out;
}

/** Campo de visión vertical (grados) de la cámara de three.js que imita a la del móvil. */
export function fovY(K: Intrinsics, boxH: number): number {
  return (2 * Math.atan(boxH / 2 / K.f) * 180) / Math.PI;
}
