// Fase 50: pelo rizado hecho aquí: tirabuzones que nacen de la cabeza, salen hacia fuera y caen por su peso sin meterse
// en ella. Sin three.js: devuelve la malla.
import { rng } from '../game/rng';

export interface CurlSpec {
  /** Largo de los tirabuzones y volumen (cuánto se separan). */
  length: number;
  volume: number;
  /** Cuántos y cómo de prietos. */
  count: number;
  tight: number;
  /** Cuánto se peinan hacia los lados los de la frente. */
  part: number;
}

/**
 * `P`, `N`: vértices y normales de la cabeza ya modelada; `rest`: los mismos puntos en la cabeza sin modelar, con el
 * origen en los ojos (para saber qué es cuero cabelludo). `eyes`: alto y fondo de los ojos.
 */
export function curls(P: Float32Array, N: Float32Array, rest: Float32Array, eyes: [number, number], s: CurlSpec, seed = 1) {
  const r = rng(seed * 7919 + 13);
  const scalp: number[] = [];
  for (let i = 0; i < rest.length / 3; i++) {
    const x = Math.abs(rest[i * 3]), y = rest[i * 3 + 1], z = rest[i * 3 + 2];
    const front = y - 0.62 + Math.min(0, z + 0.45) * -1.15 - 0.07 * Math.cos(x * 5);
    const ear = x > 0.76 && y < 0.2 && z > -1.62 && z < -0.72;
    if (front > 0 && y > -0.75 - Math.max(0, -z - 1.2) * 0.2 && !ear) scalp.push(i);
  }
  // raíces repartidas: se toma siempre la más lejana de unas cuantas al azar
  const roots: number[] = [];
  const far = (i: number) => {
    let m = 9;
    for (let k = Math.max(0, roots.length - 700); k < roots.length; k++) {
      const j = roots[k];
      const d = (P[i * 3] - P[j * 3]) ** 2 + (P[i * 3 + 1] - P[j * 3 + 1]) ** 2 + (P[i * 3 + 2] - P[j * 3 + 2]) ** 2;
      if (d < m) m = d;
    }
    return m;
  };
  for (let n = 0; n < s.count; n++) {
    let best = scalp[r.int(scalp.length)];
    let bd = roots.length ? far(best) : 1;
    for (let k = 0; k < 6; k++) {
      const c = scalp[r.int(scalp.length)];
      const d = far(c);
      if (d > bd) {
        bd = d;
        best = c;
      }
    }
    roots.push(best);
  }
  // la cabeza como un elipsoide, para que los rizos caigan por fuera
  const [ey, ez] = eyes;
  const C = [0, ey + 0.32, ez - 0.92];
  const R = [0.86, 1.12, 1.12];
  const SIDES = 5;
  const pos: number[] = [], nor: number[] = [], uv: number[] = [], idx: number[] = [];
  for (const root of roots) {
    const p = [P[root * 3], P[root * 3 + 1], P[root * 3 + 2]];
    const d = [N[root * 3], N[root * 3 + 1] * 0.7, N[root * 3 + 2]];
    const rz = rest[root * 3 + 2], rx = rest[root * 3];
    // los de la frente se peinan hacia los lados
    if (rz > -0.9) {
      d[0] += (Math.abs(rx) < 0.22 ? r.next() * 2 - 1 : Math.sign(rx)) * s.part;
      d[2] *= 1 - s.part * 0.5;
      d[1] += 0.25;
    }
    const L = s.length * (0.75 + r.next() * 0.45);
    const steps = Math.max(12, Math.round(L * 15));
    const st = L / steps;
    const gap = (0.05 + r.next() * 0.3) * s.volume;
    const spine: number[][] = [];
    for (let i = 0; i <= steps; i++) {
      spine.push([...p]);
      d[1] -= 0.09;
      const l = Math.hypot(d[0], d[1], d[2]) || 1;
      for (let a = 0; a < 3; a++) p[a] += (d[a] / l) * st;
      const k = Math.hypot((p[0] - C[0]) / (R[0] + gap), (p[1] - C[1]) / (R[1] + gap), (p[2] - C[2]) / (R[2] + gap));
      if (k < 1 && i > 2) for (let a = 0; a < 3; a++) p[a] = C[a] + ((p[a] - C[a]) * (1 + (1 / k - 1) * 0.6));
      // sin taparse la cara
      if (p[2] > ez - 0.35 && p[1] < ey + 0.55 && Math.abs(p[0]) < 0.8) p[0] += (p[0] >= 0 ? 1 : -1) * 0.07;
      if (p[1] < ey - 1.62) break;
    }
    const turns = (L / 0.17) * s.tight;
    const rad = (0.045 + r.next() * 0.03) / Math.sqrt(s.tight);
    const thick = 0.016 + r.next() * 0.012;
    const ph = r.next() * 6.283;
    const hand = r.bool() ? 1 : -1;
    const m = spine.length;
    const fine = m * 2;
    const at = (t: number) => {
      const f = Math.min(m - 1.001, Math.max(0, t * (m - 1)));
      const i = Math.floor(f), g = f - i;
      return spine[i].map((x, a) => x + (spine[i + 1][a] - x) * g);
    };
    const pts: number[][] = [];
    for (let i = 0; i <= fine; i++) {
      const t = i / fine;
      const a = at(t), b = at(Math.min(1, t + 0.02)), c = at(Math.max(0, t - 0.02));
      const T = [b[0] - c[0], b[1] - c[1], b[2] - c[2]];
      const tl = Math.hypot(...T) || 1;
      T.forEach((_, k) => (T[k] /= tl));
      const U = Math.abs(T[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0];
      const A = [T[1] * U[2] - T[2] * U[1], T[2] * U[0] - T[0] * U[2], T[0] * U[1] - T[1] * U[0]];
      const al = Math.hypot(...A) || 1;
      A.forEach((_, k) => (A[k] /= al));
      const B = [T[1] * A[2] - T[2] * A[1], T[2] * A[0] - T[0] * A[2], T[0] * A[1] - T[1] * A[0]];
      const an = ph + hand * t * turns * 6.283 * (m / (steps + 1));
      const q = rad * Math.min(1, t * 5);
      pts.push([0, 1, 2].map((k) => a[k] + (A[k] * Math.cos(an) + B[k] * Math.sin(an)) * q));
    }
    const v0 = pos.length / 3;
    const u0 = r.next();
    for (let i = 0; i <= fine; i++) {
      const a = pts[i], b = pts[Math.min(fine, i + 1)], c = pts[Math.max(0, i - 1)];
      const T = [b[0] - c[0], b[1] - c[1], b[2] - c[2]];
      const tl = Math.hypot(...T) || 1;
      const X = [a[0] - C[0], a[1] - C[1], a[2] - C[2]];
      const A = [(T[1] * X[2] - T[2] * X[1]) / tl, (T[2] * X[0] - T[0] * X[2]) / tl, (T[0] * X[1] - T[1] * X[0]) / tl];
      const al = Math.hypot(...A) || 1;
      A.forEach((_, k) => (A[k] /= al));
      const B = [(T[1] * A[2] - T[2] * A[1]) / tl, (T[2] * A[0] - T[0] * A[2]) / tl, (T[0] * A[1] - T[1] * A[0]) / tl];
      const w = thick * Math.min(1, (1 - i / fine) * 6 + 0.15);
      for (let k = 0; k <= SIDES; k++) {
        const g = (k / SIDES) * 6.283;
        const n = [0, 1, 2].map((q) => A[q] * Math.cos(g) + B[q] * Math.sin(g));
        for (let q = 0; q < 3; q++) {
          pos.push(a[q] + n[q] * w);
          nor.push(n[q]);
        }
        uv.push(u0 + k / SIDES, (i / fine) * m * 0.5);
      }
    }
    const W = SIDES + 1;
    for (let i = 0; i < fine; i++)
      for (let k = 0; k < SIDES; k++) {
        const a = v0 + i * W + k;
        idx.push(a, a + 1, a + W, a + 1, a + W + 1, a + W);
      }
  }
  return { pos: new Float32Array(pos), nor: new Float32Array(nor), uv: new Float32Array(uv), idx: new Uint32Array(idx) };
}

/** Rizos de cada peinado hecho aquí. */
export const CURLS: Record<string, CurlSpec> = {
  'curl-short': { length: 0.42, volume: 0.55, count: 800, tight: 1.15, part: 0.35 },
  'curl-afro': { length: 0.62, volume: 1.7, count: 950, tight: 1.7, part: 0.3 },
  'curl-mid': { length: 1.25, volume: 0.75, count: 520, tight: 1, part: 0.9 },
  'curl-long': { length: 1.9, volume: 0.85, count: 440, tight: 0.8, part: 1.1 },
};
