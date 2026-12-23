// Fase 50: la geometría de una cabeza. Suma los rasgos a la malla base, la suaviza (Catmull-Clark) y cuelga de ella el
// pelo, la ropa y las gafas. Todo es lineal, así que los gestos se calculan igual, a partir de lo que mueve cada uno.
import type { Base, Piece } from './pack';

export type Weights = Record<string, number>;

/** La malla base con sus rasgos. `only` calcula solo lo que se mueve (para los gestos). */
export function morph(b: Base, w: Weights, only = false): Float32Array {
  const v = only ? new Float32Array(b.v.length) : b.v.slice();
  for (const k in w) {
    if (!w[k]) continue;
    const t = b.target(k);
    if (!t) continue;
    const s = t.s * w[k];
    for (let n = 0; n < t.i.length; n++) {
      const p = t.i[n] * 3;
      v[p] += t.d[n * 3] * s;
      v[p + 1] += t.d[n * 3 + 1] * s;
      v[p + 2] += t.d[n * 3 + 2] * s;
    }
  }
  return v;
}

/** La malla suavizada: qué caras salen y de qué vértices depende cada punto nuevo. Se calcula una vez. */
export interface Smooth {
  nv: number;
  /** Vértices de la malla suave (los viejos, uno por cara y uno por arista). */
  count: number;
  faces: number;
  edges: Uint16Array;
  /** Caras de cada arista (la segunda, 65535 si es borde). */
  edgeFaces: Uint16Array;
  /** Caras y aristas por vértice. */
  nf: Uint8Array;
  ne: Uint8Array;
  nb: Uint8Array;
  /** Caras suaves: cuatro esquinas (índices de `corner`). Van de cuatro en cuatro por cada cara vieja. */
  quads: Uint32Array;
  /** Cada esquina: su vértice suave y su uv. */
  corner: Uint16Array;
  uv: Float32Array;
}

const smoothCache = new WeakMap<Base, Smooth>();

export function smoothOf(b: Base): Smooth {
  const hit = smoothCache.get(b);
  if (hit) return hit;
  const nv = b.v.length / 3;
  const F = b.fv.length / 4;
  const eid = new Map<number, number>();
  const edges: number[] = [];
  const edgeFaces: number[] = [];
  const nf = new Uint8Array(nv);
  const ne = new Uint8Array(nv);
  const nb = new Uint8Array(nv);
  const edge = (a: number, c: number) => {
    const k = a < c ? a * 65536 + c : c * 65536 + a;
    return eid.get(k)!;
  };
  for (let f = 0; f < F; f++)
    for (let k = 0; k < 4; k++) {
      const a = b.fv[f * 4 + k];
      const c = b.fv[f * 4 + ((k + 1) % 4)];
      nf[a]++;
      if (a === c) continue;
      const key = a < c ? a * 65536 + c : c * 65536 + a;
      const e = eid.get(key);
      if (e === undefined) {
        eid.set(key, edges.length / 2);
        edges.push(a, c);
        edgeFaces.push(f, 65535);
        ne[a]++;
        ne[c]++;
      } else edgeFaces[e * 2 + 1] = f;
    }
  for (let e = 0; e < edges.length / 2; e++)
    if (edgeFaces[e * 2 + 1] === 65535) {
      nb[edges[e * 2]]++;
      nb[edges[e * 2 + 1]]++;
    }
  const cid = new Map<number, number>();
  const corner: number[] = [];
  const uv: number[] = [];
  const at = (v: number, u: number, w: number) => {
    // La uv, a 1/16384: basta para juntar las esquinas iguales.
    const k = (v * 16384 + Math.round(u * 16383)) * 16384 + Math.round(w * 16383);
    let i = cid.get(k);
    if (i === undefined) {
      i = corner.length;
      cid.set(k, i);
      corner.push(v);
      uv.push(u, w);
    }
    return i;
  };
  const quads = new Uint32Array(F * 16);
  let q = 0;
  for (let f = 0; f < F; f++) {
    const v = [0, 1, 2, 3].map((k) => b.fv[f * 4 + k]);
    const t = [0, 1, 2, 3].map((k) => [b.uv[b.ft[f * 4 + k] * 2], b.uv[b.ft[f * 4 + k] * 2 + 1]]);
    const cu = (t[0][0] + t[1][0] + t[2][0] + t[3][0]) / 4;
    const cv = (t[0][1] + t[1][1] + t[2][1] + t[3][1]) / 4;
    for (let k = 0; k < 4; k++) {
      const n = (k + 1) % 4;
      const p = (k + 3) % 4;
      const e1 = nv + F + edge(v[k], v[n]);
      const e0 = nv + F + edge(v[k], v[p]);
      quads[q++] = at(v[k], t[k][0], t[k][1]);
      quads[q++] = at(e1, (t[k][0] + t[n][0]) / 2, (t[k][1] + t[n][1]) / 2);
      quads[q++] = at(nv + f, cu, cv);
      quads[q++] = at(e0, (t[k][0] + t[p][0]) / 2, (t[k][1] + t[p][1]) / 2);
    }
  }
  const out: Smooth = {
    nv,
    count: nv + F + edges.length / 2,
    faces: F,
    edges: Uint16Array.from(edges),
    edgeFaces: Uint16Array.from(edgeFaces),
    nf,
    ne,
    nb,
    quads,
    corner: Uint16Array.from(corner),
    uv: Float32Array.from(uv),
  };
  smoothCache.set(b, out);
  return out;
}

/** Los puntos de la malla suave (también vale para lo que mueve un gesto o para un valor por vértice, con dim = 1). */
export function smooth(b: Base, v: Float32Array, dim = 3): Float32Array {
  const s = smoothOf(b);
  const { nv, faces: F } = s;
  const E = s.edges.length / 2;
  const out = new Float32Array(s.count * dim);
  const sf = new Float32Array(nv * dim);
  const se = new Float32Array(nv * dim);
  const sb = new Float32Array(nv * dim);
  for (let f = 0; f < F; f++)
    for (let d = 0; d < dim; d++) {
      let m = 0;
      for (let k = 0; k < 4; k++) m += v[b.fv[f * 4 + k] * dim + d];
      m /= 4;
      out[(nv + f) * dim + d] = m;
      for (let k = 0; k < 4; k++) sf[b.fv[f * 4 + k] * dim + d] += m;
    }
  for (let e = 0; e < E; e++) {
    const a = s.edges[e * 2];
    const c = s.edges[e * 2 + 1];
    const f0 = s.edgeFaces[e * 2];
    const f1 = s.edgeFaces[e * 2 + 1];
    const border = f1 === 65535;
    for (let d = 0; d < dim; d++) {
      const m = (v[a * dim + d] + v[c * dim + d]) / 2;
      out[(nv + F + e) * dim + d] = border ? m : (m * 2 + out[(nv + f0) * dim + d] + out[(nv + f1) * dim + d]) / 4;
      se[a * dim + d] += m;
      se[c * dim + d] += m;
      if (border) {
        sb[a * dim + d] += m;
        sb[c * dim + d] += m;
      }
    }
  }
  for (let a = 0; a < nv; a++) {
    const n = s.nf[a];
    for (let d = 0; d < dim; d++) {
      const p = a * dim + d;
      if (!n) out[p] = v[p];
      else if (s.nb[a] >= 2) out[p] = (sb[p] / s.nb[a] + v[p]) / 2;
      else if (s.nb[a]) out[p] = v[p];
      else out[p] = (sf[p] / n + (2 * se[p]) / s.ne[a] + (n - 3) * v[p]) / n;
    }
  }
  return out;
}

/** Las normales de la malla suave. */
export function smoothNormals(b: Base, P: Float32Array): Float32Array {
  const s = smoothOf(b);
  const N = new Float32Array(P.length);
  const { quads: Q, corner: C } = s;
  for (let q = 0; q < Q.length; q += 4) {
    const a = C[Q[q]] * 3;
    const c = C[Q[q + 1]] * 3;
    const d = C[Q[q + 2]] * 3;
    const e = C[Q[q + 3]] * 3;
    const ux = P[d] - P[a], uy = P[d + 1] - P[a + 1], uz = P[d + 2] - P[a + 2];
    const wx = P[e] - P[c], wy = P[e + 1] - P[c + 1], wz = P[e + 2] - P[c + 2];
    const nx = uy * wz - uz * wy, ny = uz * wx - ux * wz, nz = ux * wy - uy * wx;
    for (const i of [a, c, d, e]) {
      N[i] += nx;
      N[i + 1] += ny;
      N[i + 2] += nz;
    }
  }
  return unit(N);
}

function unit(N: Float32Array): Float32Array {
  for (let i = 0; i < N.length; i += 3) {
    const l = Math.hypot(N[i], N[i + 1], N[i + 2]) || 1;
    N[i] /= l;
    N[i + 1] /= l;
    N[i + 2] /= l;
  }
  return N;
}

/** Reparte los valores por vértice a las esquinas (lo que pide la tarjeta gráfica). */
export function spread(V: Float32Array, corner: ArrayLike<number>, dim = 3): Float32Array {
  const out = new Float32Array(corner.length * dim);
  for (let i = 0; i < corner.length; i++) for (let d = 0; d < dim; d++) out[i * dim + d] = V[corner[i] * dim + d];
  return out;
}

/** Los triángulos de la piel, sin los que tapa la ropa (una cara se quita si la ropa tapa sus cuatro vértices). */
export function skinIndex(b: Base, hidden: (Uint16Array | null)[]): Uint32Array {
  const s = smoothOf(b);
  const hide = new Uint8Array(s.nv);
  for (const h of hidden) if (h) for (const v of h) hide[v] = 1;
  const out: number[] = [];
  for (let f = 0; f < s.faces; f++) {
    if (hide[b.fv[f * 4]] && hide[b.fv[f * 4 + 1]] && hide[b.fv[f * 4 + 2]] && hide[b.fv[f * 4 + 3]]) continue;
    for (let k = 0; k < 4; k++) {
      const q = f * 16 + k * 4;
      out.push(s.quads[q], s.quads[q + 1], s.quads[q + 2], s.quads[q], s.quads[q + 2], s.quads[q + 3]);
    }
  }
  return Uint32Array.from(out);
}

/** Dónde cae cada vértice de una pieza sobre la cabeza ya modelada. `delta`: solo lo que la mueve un gesto. */
export function fit(p: Piece, V: Float32Array, delta = false): Float32Array {
  const n = p.ref.length / 3;
  const out = new Float32Array(n * 3);
  const k = p.meta.scale.map(([a, c, d], axis) => (delta ? 0 : d ? Math.abs(V[a * 3 + axis] - V[c * 3 + axis]) / d : 1) * p.meta.oq);
  for (let i = 0; i < n; i++)
    for (let d = 0; d < 3; d++) {
      let x = p.o[i * 3 + d] * k[d];
      for (let j = 0; j < 3; j++) x += V[p.ref[i * 3 + j] * 3 + d] * p.w[i * 3 + j];
      out[i * 3 + d] = x;
    }
  return out;
}

export function pieceNormals(p: Piece, P: Float32Array): Float32Array {
  const N = new Float32Array(P.length);
  for (let t = 0; t < p.i.length; t += 3) {
    const a = p.c[p.i[t]] * 3;
    const c = p.c[p.i[t + 1]] * 3;
    const d = p.c[p.i[t + 2]] * 3;
    const ux = P[c] - P[a], uy = P[c + 1] - P[a + 1], uz = P[c + 2] - P[a + 2];
    const wx = P[d] - P[a], wy = P[d + 1] - P[a + 1], wz = P[d + 2] - P[a + 2];
    const nx = uy * wz - uz * wy, ny = uz * wx - ux * wz, nz = ux * wy - uy * wx;
    for (const i of [a, c, d]) {
      N[i] += nx;
      N[i + 1] += ny;
      N[i + 2] += nz;
    }
  }
  return unit(N);
}

/** El centro de unos vértices (el del ojo, para que gire). */
export function centre(V: Float32Array, ids: Uint16Array): [number, number, number] {
  let x = 0, y = 0, z = 0;
  for (const i of ids) {
    x += V[i * 3];
    y += V[i * 3 + 1];
    z += V[i * 3 + 2];
  }
  return [x / ids.length, y / ids.length, z / ids.length];
}

/** Cuánto mueve un rasgo cada vértice, de 0 a 1 (sirve de máscara: los labios, por ejemplo). */
export function reach(b: Base, names: string[]): Float32Array {
  const out = new Float32Array(b.v.length / 3);
  for (const n of names) {
    const t = b.target(n);
    if (!t) continue;
    let m = 0;
    const len = new Float32Array(t.i.length);
    for (let k = 0; k < t.i.length; k++) m = Math.max(m, (len[k] = Math.hypot(t.d[k * 3], t.d[k * 3 + 1], t.d[k * 3 + 2])));
    for (let k = 0; k < t.i.length; k++) out[t.i[k]] = Math.max(out[t.i[k]], len[k] / m);
  }
  return out;
}

interface Relax {
  near: Uint16Array;
  at: Uint32Array;
  k: Float32Array;
}
const relaxCache = new WeakMap<Base, Relax>();

/** Quién toca a quién, y cuánto se puede alisar cada punto (0 en párpados, labios y orejas: ahí la forma es fina). */
function relaxOf(b: Base): Relax {
  const hit = relaxCache.get(b);
  if (hit) return hit;
  const nv = b.v.length / 3;
  const sets: Set<number>[] = Array.from({ length: nv }, () => new Set());
  for (let i = 0; i < b.fv.length; i += 4)
    for (let j = 0; j < 4; j++) {
      const p = b.fv[i + j], q = b.fv[i + ((j + 1) % 4)];
      sets[p].add(q);
      sets[q].add(p);
    }
  const at = new Uint32Array(nv + 1);
  sets.forEach((s, i) => (at[i + 1] = at[i] + s.size));
  const near = new Uint16Array(at[nv]);
  sets.forEach((s, i) => near.set([...s], at[i]));
  const L = centre(b.v, b.eyeL);
  const z0 = L[2] + 0.13;
  const ramp = (a: number, c: number, x: number) => Math.min(1, Math.max(0, (x - a) / (c - a)));
  const k = new Float32Array(nv);
  for (let i = 0; i < nv; i++) {
    if (at[i + 1] - at[i] < 3) continue;
    const x = Math.abs(b.v[i * 3]), y = b.v[i * 3 + 1] - L[1], z = b.v[i * 3 + 2] - z0;
    let m = ramp(-1.9, -1.4, y);
    m *= ramp(0.19, 0.33, Math.hypot(x - Math.abs(L[0]), y * 1.15));
    m *= ramp(0.9, 1.5, Math.hypot(x / 0.36, (y + 0.735) / 0.15));
    m *= 0.25 + 0.75 * ramp(0.8, 1.6, Math.hypot(x / 0.22, (y + 0.42) / 0.16));
    if (z < -0.6) m *= 1 - ramp(0.62, 0.72, x) * (1 - ramp(0.35, 0.6, Math.abs(y + 0.2)));
    k[i] = m;
  }
  const out = { near, at, k };
  relaxCache.set(b, out);
  return out;
}

/** Alisa la piel sin encogerla (Taubin): quita pliegues y aristas, y deja volúmenes limpios. Es lineal. */
export function relax(b: Base, V: Float32Array, times: number, amount: number): Float32Array {
  const { near, at, k } = relaxOf(b);
  let P = V;
  for (let n = 0; n < times * 2; n++) {
    const f = (n % 2 ? -0.52 : 0.5) * amount;
    const Q = P.slice();
    for (let i = 0; i < k.length; i++) {
      if (!k[i]) continue;
      const c = at[i + 1] - at[i];
      let x = 0, y = 0, z = 0;
      for (let j = at[i]; j < at[i + 1]; j++) {
        const q = near[j] * 3;
        x += P[q];
        y += P[q + 1];
        z += P[q + 2];
      }
      const w = f * k[i];
      Q[i * 3] += (x / c - P[i * 3]) * w;
      Q[i * 3 + 1] += (y / c - P[i * 3 + 1]) * w;
      Q[i * 3 + 2] += (z / c - P[i * 3 + 2]) * w;
    }
    P = Q;
  }
  return P;
}
