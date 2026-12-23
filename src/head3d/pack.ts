// Fase 50: los datos de las cabezas 3D (public/heads, hechos con tools/heads/pack.py).
// base.bin tiene la malla del busto con sus rasgos y gestos; cada peinado, barba, prenda, gafas… va en su archivo y se
// descarga solo cuando hace falta. Sin three.js: aquí solo hay números (se prueba sin pantalla).

type Dt = 'float32' | 'int16' | 'uint16' | 'uint32';
type Table = Record<string, [at: number, n: number, dt: Dt]>;
export type Arr = Float32Array | Int16Array | Uint16Array | Uint32Array;

export type PieceKind = 'eyes' | 'teeth' | 'lash' | 'brow' | 'hair' | 'beard' | 'glasses' | 'hat' | 'cloth';

export interface PieceMeta {
  kind: PieceKind;
  /** Escala de los desplazamientos y pares de vértices que miden cuánto estirar la pieza en cada eje. */
  oq: number;
  scale: [number, number, number][];
  tris: number;
  tex?: string;
  nor?: string;
  /** La transparencia de la textura es la máscara de la tela que se tiñe; `lum`, su luz media. */
  mask?: boolean;
  lum?: number;
  b: Table;
  /** Lo que cambia al ponérsela a la otra complexión u otros ajustes del catálogo. */
  [k: string]: unknown;
}

export interface HeadIndex {
  v: string;
  eye: number;
  pieces: Record<string, PieceMeta>;
  skins: Record<string, { tex: string; mean: [number, number, number] }>;
  targets: Record<string, number>;
  b: Table;
}

export interface Base {
  /** Vértices de la malla base (x, y, z). */
  v: Float32Array;
  uv: Float32Array;
  /** Caras de cuatro: vértices y uv. */
  fv: Uint16Array;
  ft: Uint16Array;
  /** Cuántos vértices son piel (los demás son guías de ojos, pelo y ropa). */
  body: number;
  eyeL: Uint16Array;
  eyeR: Uint16Array;
  target(name: string): { i: Uint16Array; d: Int16Array; s: number } | null;
}

export interface Piece {
  name: string;
  meta: PieceMeta;
  ref: Uint16Array;
  w: Float32Array;
  o: Int16Array;
  uv: Uint16Array;
  /** De cada esquina, su vértice. */
  c: Arr;
  i: Uint16Array | Uint32Array;
  hide: Uint16Array | null;
}

const CTOR = { float32: Float32Array, int16: Int16Array, uint16: Uint16Array, uint32: Uint32Array };

function view<T extends Arr>(buf: ArrayBuffer, t: Table, k: string): T | null {
  const e = t[k];
  return e ? (new CTOR[e[2]](buf, e[0], e[1]) as T) : null;
}

export function parseBase(ix: HeadIndex, buf: ArrayBuffer): Base {
  const g = <T extends Arr>(k: string) => view<T>(buf, ix.b, k)!;
  return {
    v: g('v'),
    uv: g('uv'),
    fv: g('fv'),
    ft: g('ft'),
    body: g<Uint16Array>('fv').reduce((a, x) => Math.max(a, x), 0) + 1,
    eyeL: g('l-eye'),
    eyeR: g('r-eye'),
    target: (n) => (n in ix.targets ? { i: g(`ti-${n}`), d: g(`td-${n}`), s: ix.targets[n] } : null),
  };
}

export function parsePiece(name: string, meta: PieceMeta, buf: ArrayBuffer): Piece {
  const g = <T extends Arr>(k: string) => view<T>(buf, meta.b, k)!;
  const raw = g<Int16Array | Float32Array>('w');
  return {
    name,
    meta,
    ref: g('ref'),
    w: raw instanceof Float32Array ? raw : Float32Array.from(raw, (x) => x / 4096),
    o: g('o'),
    uv: g('uv'),
    c: g('c'),
    i: g('i'),
    hide: view(buf, meta.b, 'hide'),
  };
}

let root = '/heads/';
/** Otra carpeta (la mesa de pruebas). */
export function setHeadsRoot(url: string) {
  root = url;
  index = base = undefined;
  pieces.clear();
}

let index: Promise<HeadIndex> | undefined;
let base: Promise<Base> | undefined;
const pieces = new Map<string, Promise<Piece>>();

/** Pide un archivo; si falla, lo intenta otra vez antes de rendirse. */
async function get(url: string): Promise<Response> {
  for (let n = 0; ; n++) {
    try {
      const r = await fetch(url);
      if (r.ok) return r;
      throw new Error(`${r.status} ${url}`);
    } catch (e) {
      if (n >= 1) throw e;
      await new Promise((ok) => setTimeout(ok, 600));
    }
  }
}

const forget = <T,>(p: Promise<T>, undo: () => void) => {
  p.catch(undo);
  return p;
};

export function loadIndex(): Promise<HeadIndex> {
  return (index ??= forget(
    get(`${root}index.json`).then((r) => r.json() as Promise<HeadIndex>),
    () => (index = undefined),
  ));
}

export const headUrl = (ix: HeadIndex, file: string) => `${root}${file}?v=${ix.v}`;

export function loadBase(): Promise<Base> {
  return (base ??= forget(
    loadIndex().then(async (ix) => parseBase(ix, await (await get(headUrl(ix, 'base.bin'))).arrayBuffer())),
    () => (base = undefined),
  ));
}

export function loadPiece(name: string): Promise<Piece> {
  const hit = pieces.get(name);
  if (hit) return hit;
  const p = loadIndex().then(async (ix) => {
    const meta = ix.pieces[name];
    if (!meta) throw new Error(`pieza ${name}`);
    return parsePiece(name, meta, await (await get(headUrl(ix, `${name}.bin`))).arrayBuffer());
  });
  pieces.set(name, forget(p, () => pieces.delete(name)));
  return p;
}
