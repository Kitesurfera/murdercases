// Fase 53: los modelos de la autopsia, que prepara tools/autopsy: la piel, el pelo y los paños (cuerpo.bin) y el
// esqueleto con los órganos (interior.bin). Salen de BodyParts3D, © The Database Center for Life Science, con
// licencia CC Atribución 4.0 Internacional. Van enteros o por diferencias, para que se compriman por la red.
import bodyUrl from './autopsy/cuerpo.bin?url';
import insideUrl from './autopsy/interior.bin?url';
import type { Joints, V3 } from './autopsyPose';

type Ref = [at: number, len: number];
interface RawMesh {
  n: number;
  lo: number[];
  hi: number[];
  pos: Ref;
  nor: Ref;
  ao: Ref;
  idx: Ref;
}
interface Raw {
  v: number;
  mesh: Record<string, RawMesh>;
  cloth?: Record<string, { g: [number, number]; lo: number[]; hi: number[]; pos: Ref }>;
  joints?: Joints;
  tips?: Record<'L' | 'R', [tip: V3, base: V3][]>;
}

/** Una malla en el cuerpo de referencia (x a lo largo, y a lo ancho, z arriba). */
export interface RestMesh {
  pos: Float32Array;
  nor: Float32Array;
  /** Sombra propia, de 0 a 1. */
  ao: Float32Array;
  idx: Uint16Array;
}
export interface ClothMesh {
  /** Filas y columnas de la tela. */
  grid: [number, number];
  pos: Float32Array;
}
export interface Pack {
  mesh: Record<string, RestMesh>;
  cloth: Record<string, ClothMesh>;
  joints: Joints;
  tips: Record<'L' | 'R', [tip: V3, base: V3][]>;
}

function points(b: ArrayBuffer, [at, len]: Ref, lo: number[], hi: number[], base: number): Float32Array {
  const raw = new Uint16Array(b, base + at, len);
  const n = len / 3;
  const out = new Float32Array(len);
  for (let c = 0; c < 3; c++) {
    let v = 0;
    const k = (hi[c] - lo[c]) / 65535;
    for (let i = 0; i < n; i++) {
      v = (v + raw[c * n + i]) & 0xffff;
      out[i * 3 + c] = lo[c] + v * k;
    }
  }
  return out;
}

export function parsePack(b: ArrayBuffer): Pack {
  const len = new Uint32Array(b, 0, 1)[0];
  const h = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, len))) as Raw;
  const base = 4 + len;
  const mesh: Pack['mesh'] = {};
  for (const [name, m] of Object.entries(h.mesh)) {
    const ni = new Int8Array(b, base + m.nor[0], m.nor[1]);
    const nor = new Float32Array(m.n * 3);
    for (let i = 0; i < m.n; i++) {
      const v = [ni[i], ni[m.n + i], ni[2 * m.n + i]];
      const l = Math.hypot(v[0], v[1], v[2]) || 1;
      for (let c = 0; c < 3; c++) nor[i * 3 + c] = v[c] / l;
    }
    const di = new Uint16Array(b, base + m.idx[0], m.idx[1]);
    const idx = new Uint16Array(di.length);
    for (let i = 0, v = 0; i < di.length; i++) idx[i] = v = (v + di[i]) & 0xffff;
    mesh[name] = { pos: points(b, m.pos, m.lo, m.hi, base), nor, ao: Float32Array.from(new Uint8Array(b, base + m.ao[0], m.ao[1]), (v) => v / 255), idx };
  }
  const cloth: Pack['cloth'] = {};
  for (const [name, c] of Object.entries(h.cloth ?? {})) cloth[name] = { grid: c.g, pos: points(b, c.pos, c.lo, c.hi, base) };
  return { mesh, cloth, joints: h.joints as Joints, tips: h.tips as Pack['tips'] };
}

const cache = new Map<string, Promise<Pack>>();
function load(url: string): Promise<Pack> {
  let p = cache.get(url);
  if (!p) {
    p = fetch(url)
      .then((r) => {
        if (!r.ok) throw new Error(`${r.status}`);
        return r.arrayBuffer();
      })
      .then(parsePack);
    // Si falla (sin red), la próxima vez se vuelve a pedir.
    p.catch(() => cache.delete(url));
    cache.set(url, p);
  }
  return p;
}
export const loadBody = () => load(bodyUrl);
export const loadInside = () => load(insideUrl);
