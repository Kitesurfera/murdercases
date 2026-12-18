// Fotografía forense (fase 45). Cada foto se guarda como lo que hizo el fotógrafo, no como imagen: dónde estaba la
// cámara, hacia dónde miraba, con qué focal, si saltó el flash y dónde puso la escala. Son unos cientos de bytes:
// el tablero y la tele la vuelven a dibujar con la misma escena 3D, sin servidor de imágenes y también sin red.
//
// Aquí está también el juez, puro (sin three.js) para que el servidor diga lo mismo que el móvil. El protocolo
// es el de la policía científica: de cada prueba, una foto de situación (general), una de relación (media) y una
// de detalle, esta última perpendicular al suelo y con la escala al lado.

export type V3 = [number, number, number];
export type ShotKind = 'general' | 'mid' | 'detail';
export type PhotoLight = 'day' | 'torch' | 'uv';
export type PhotoProblem =
  /** No sale ningún marcador. */
  | 'empty'
  /** El marcador queda tapado (un mueble, una pared). */
  | 'hidden'
  /** La prueba no está en el centro de la foto. */
  | 'offcentre'
  /** El plano general, desde fuera de la habitación. */
  | 'outside'
  /** El plano general, sin la cámara a la altura de los ojos. */
  | 'height'
  /** El detalle, sin la cámara perpendicular al suelo. */
  | 'tilt'
  /** El detalle, sin la escala junto a la prueba. */
  | 'scale'
  /** El detalle, sin el número del marcador. */
  | 'tent'
  /** Con la luz apagada y sin flash: sale negra. */
  | 'dark'
  /** Algo pegado al objetivo (un mueble, una pared) tapa la foto. */
  | 'blocked';

/** Un marcador tal como lo vio la cámara (metros de la habitación: el origen, en el centro del suelo). */
export interface PhotoMarker {
  n: number;
  /** Lo alto del marcador (donde va el número). */
  top: V3;
  /** La zona de la prueba, a ras de suelo (x, z). */
  focus: [number, number];
  /** Tapado desde la cámara. */
  hid?: boolean;
}

/** La escala forense en L, tumbada en el suelo. */
export interface PhotoScale {
  x: number;
  z: number;
  /** Giro alrededor de la vertical (radianes). */
  rot: number;
}

export interface ScenePhoto {
  id: string;
  /** La cámara, en metros de la habitación. */
  pos: V3;
  /** Hacia dónde mira y su arriba (vectores unitarios). */
  fwd: V3;
  up: V3;
  /** Distancia focal (mm, como en un sensor de 36×24). */
  mm: number;
  /** Encuadre apaisado (3:2) o vertical (2:3). */
  portrait: boolean;
  flash: boolean;
  light: PhotoLight;
  scale: PhotoScale | null;
  marks: PhotoMarker[];
  /** A qué distancia (m) está lo que hay en el centro del encuadre (lo mide el enfoque). */
  near?: number;
  /** El brillo medio de la foto (0–1), como el fotómetro de la cámara. */
  lum?: number;
  /** Quién la hizo y cuándo (lo pone el servidor). */
  by?: string;
  at?: number;
}

export interface PhotoVerdict {
  ok: boolean;
  kind: ShotKind;
  /** El marcador de la foto (el del centro), si hay alguno. */
  n: number | null;
  /** Marcadores que salen y se ven (los que cuenta un plano general). */
  covers: number[];
  problems: PhotoProblem[];
  /** Lo que abarca la foto a lo ancho, a la distancia de la prueba (m). */
  width: number;
  /** Lo que se aparta la cámara de la vertical (grados). */
  tilt: number;
}

export const FOCAL_MIN = 24;
export const FOCAL_MAX = 105;
/** Con menos de esto a lo ancho, es un detalle; con más de GENERAL_W, un plano general. */
export const DETAIL_W = 0.7;
export const GENERAL_W = 2.2;
/** Cuánto se puede apartar de la vertical la foto de detalle. */
export const MAX_TILT = 15;
/** La altura de los ojos (de pie o subido a un escalón). */
export const EYE_MIN = 1.2;
export const EYE_MAX = 2.3;
/** La escala, a menos de esto de la prueba. */
export const SCALE_NEAR = 0.35;
/** En un plano general o medio, lo que hay en el centro, al menos a esto (si no, algo tapa la cámara). */
export const MIN_NEAR = 0.5;
/** Con la lámpara apagada, por debajo de este brillo medio la foto sale oscura (subexpuesta). */
export const DARK_LUM = 0.15;

const DEG = Math.PI / 180;

/** Campo de visión vertical y horizontal del encuadre (grados) con una focal, en un sensor de 36×24 mm. */
export function frameFov(mm: number, portrait: boolean): { v: number; h: number } {
  const [w, h] = portrait ? [24, 36] : [36, 24];
  return { v: (2 * Math.atan(h / 2 / mm)) / DEG, h: (2 * Math.atan(w / 2 / mm)) / DEG };
}

/** La focal que da un campo de visión vertical (inversa de frameFov). */
export function focalFor(vfov: number, portrait: boolean): number {
  return (portrait ? 18 : 12) / Math.tan((vfov * DEG) / 2);
}

const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

/** Dónde cae un punto en la foto: x, y de −1 a 1 (dentro del encuadre) y la profundidad (m). */
export function project(p: ScenePhoto, q: V3): { x: number; y: number; z: number; in: boolean } {
  const d = sub(q, p.pos);
  const z = dot(d, p.fwd);
  const right = cross(p.fwd, p.up);
  const f = frameFov(p.mm, p.portrait);
  const tx = Math.tan((f.h * DEG) / 2);
  const ty = Math.tan((f.v * DEG) / 2);
  const x = z > 0 ? dot(d, right) / (z * tx) : 9;
  const y = z > 0 ? dot(d, p.up) / (z * ty) : 9;
  return { x, y, z, in: z > 0.05 && Math.abs(x) <= 1 && Math.abs(y) <= 1 };
}

/**
 * Juzga una foto como lo haría un instructor de la científica. `half`: media habitación (m), para saber si la
 * cámara está dentro.
 */
export function judgePhoto(p: ScenePhoto, half: number): PhotoVerdict {
  const problems: PhotoProblem[] = [];
  const f = frameFov(p.mm, p.portrait);
  const tilt = Math.acos(Math.max(-1, Math.min(1, -p.fwd[1]))) / DEG;
  const seen = p.marks.map((m) => ({ m, top: project(p, m.top), focus: project(p, [m.focus[0], 0, m.focus[1]]) }));
  const inFrame = seen.filter((s) => s.top.in || s.focus.in);
  const covers = inFrame.filter((s) => s.top.in && !s.m.hid).map((s) => s.m.n);
  // La prueba de la foto: la del centro (por su zona en el suelo).
  const subj = inFrame
    .filter((s) => s.focus.z > 0.05)
    .sort((a, b) => Math.hypot(a.focus.x, a.focus.y) - Math.hypot(b.focus.x, b.focus.y))[0];
  const depth = subj ? subj.focus.z : 2.5;
  const width = 2 * depth * Math.tan((f.h * DEG) / 2);
  const kind: ShotKind = width < DETAIL_W ? 'detail' : width < GENERAL_W ? 'mid' : 'general';
  // Oscura: con la lámpara apagada y sin flash, lo dice el fotómetro (si entra el sol por la ventana, la linterna
  // sola puede bastar). Con la lámpara encendida nunca: una sala de suelo y paredes oscuras no es una foto oscura.
  const dark = !p.flash && p.light !== 'day' && (p.lum ?? 0) < DARK_LUM;

  if (kind !== 'detail' && p.near !== undefined && p.near < MIN_NEAR) problems.push('blocked');
  if (!subj) problems.push('empty');
  else if (kind === 'general') {
    if (!covers.length) problems.push(inFrame.some((s) => s.m.hid) ? 'hidden' : 'empty');
    const out = Math.max(Math.abs(p.pos[0]), Math.abs(p.pos[2])) > half + 0.3;
    if (out) problems.push('outside');
    if (p.pos[1] < EYE_MIN || p.pos[1] > EYE_MAX) problems.push('height');
  } else {
    const c = subj.focus;
    if (subj.m.hid && kind === 'mid') problems.push('hidden');
    if (Math.abs(c.x) > (kind === 'mid' ? 0.5 : 0.45) || Math.abs(c.y) > (kind === 'mid' ? 0.5 : 0.45)) problems.push('offcentre');
    if (kind === 'detail') {
      if (!subj.top.in || subj.m.hid) problems.push('tent');
      if (tilt > MAX_TILT) problems.push('tilt');
      const sc = p.scale;
      const near = sc && Math.hypot(sc.x - subj.m.focus[0], sc.z - subj.m.focus[1]) <= SCALE_NEAR;
      if (!sc || !near || !project(p, [sc.x, 0, sc.z]).in) problems.push('scale');
    }
  }
  if (dark) problems.push('dark');
  return { ok: !problems.length, kind, n: subj ? subj.m.n : null, covers: kind === 'general' ? covers : subj && !subj.m.hid ? [subj.m.n] : [], problems, width, tilt };
}

export interface PhotoChecklist {
  /** Marcadores con plano general, medio y detalle aceptados. */
  general: number[];
  mid: number[];
  detail: number[];
  done: boolean;
}

/** Lo que falta para cerrar el reportaje: cada marcador en un plano general, y su plano medio y su detalle. */
export function photoChecklist(ns: number[], photos: ScenePhoto[], half: number): PhotoChecklist {
  const g = new Set<number>();
  const m = new Set<number>();
  const d = new Set<number>();
  for (const p of photos) {
    const v = judgePhoto(p, half);
    if (!v.ok) continue;
    if (v.kind === 'general') v.covers.forEach((n) => g.add(n));
    else if (v.n !== null) (v.kind === 'mid' ? m : d).add(v.n);
  }
  const keep = (s: Set<number>) => ns.filter((n) => s.has(n));
  const out = { general: keep(g), mid: keep(m), detail: keep(d) };
  return { ...out, done: ns.length > 0 && out.general.length === ns.length && out.mid.length === ns.length && out.detail.length === ns.length };
}

// ——— Lo que llega del móvil: se limpia antes de guardarlo ———

const num = (x: unknown, lo: number, hi: number): number | null => (typeof x === 'number' && Number.isFinite(x) && x >= lo && x <= hi ? x : null);
const r3 = (x: number) => Math.round(x * 1000) / 1000;
function vec(x: unknown, lim: number): V3 | null {
  if (!Array.isArray(x) || x.length !== 3) return null;
  const v = x.map((c) => num(c, -lim, lim));
  return v.every((c) => c !== null) ? (v.map((c) => r3(c!)) as V3) : null;
}
function unit(x: unknown): V3 | null {
  const v = vec(x, 1.01);
  if (!v) return null;
  const l = Math.hypot(...v);
  return l > 0.9 && l < 1.1 ? (v.map((c) => Math.round((c / l) * 1e4) / 1e4) as V3) : null;
}

/** Una foto bien formada, redondeada (mm), o nada si algo no cuadra. */
export function cleanPhoto(x: unknown): ScenePhoto | null {
  if (!x || typeof x !== 'object') return null;
  const o = x as Record<string, unknown>;
  const id = typeof o.id === 'string' && /^[a-z0-9]{4,16}$/i.test(o.id) ? o.id : null;
  const pos = vec(o.pos, 20);
  const fwd = unit(o.fwd);
  const up = unit(o.up);
  const mm = num(o.mm, FOCAL_MIN - 1, FOCAL_MAX + 1);
  const light = o.light === 'day' || o.light === 'torch' || o.light === 'uv' ? o.light : null;
  if (!id || !pos || !fwd || !up || mm === null || !light || !Array.isArray(o.marks) || o.marks.length > 30) return null;
  // La arriba de la cámara, perpendicular a donde mira
  if (Math.abs(dot(fwd, up)) > 0.05) return null;
  const marks: PhotoMarker[] = [];
  for (const m of o.marks as unknown[]) {
    const mo = (m ?? {}) as Record<string, unknown>;
    const n = num(mo.n, 1, 99);
    const top = vec(mo.top, 20);
    const fc = Array.isArray(mo.focus) && mo.focus.length === 2 ? mo.focus.map((c) => num(c, -20, 20)) : null;
    if (n === null || !Number.isInteger(n) || !top || !fc || fc.some((c) => c === null)) return null;
    marks.push({ n, top, focus: [r3(fc[0]!), r3(fc[1]!)], ...(mo.hid ? { hid: true } : {}) });
  }
  let scale: PhotoScale | null = null;
  if (o.scale) {
    const so = o.scale as Record<string, unknown>;
    const sx = num(so.x, -20, 20);
    const sz = num(so.z, -20, 20);
    const rot = num(so.rot, -10, 10);
    if (sx === null || sz === null || rot === null) return null;
    scale = { x: r3(sx), z: r3(sz), rot: r3(rot) };
  }
  const near = o.near === undefined ? undefined : num(o.near, 0, 60);
  const lum = o.lum === undefined ? undefined : num(o.lum, 0, 1);
  if (near === null || lum === null) return null;
  return {
    id,
    pos,
    fwd,
    up,
    mm: Math.round(mm),
    portrait: !!o.portrait,
    flash: !!o.flash,
    light,
    scale,
    marks,
    ...(near !== undefined ? { near: r3(near) } : {}),
    ...(lum !== undefined ? { lum: Math.round(lum * 100) / 100 } : {}),
  };
}

/** Una cámara en `pos` que mira a `at`; si mira en vertical, su arriba va hacia el fondo de la habitación (−z). */
export function aimCamera(pos: V3, at: V3): { fwd: V3; up: V3 } {
  const norm = (v: V3): V3 => {
    const l = Math.hypot(...v) || 1;
    return [v[0] / l, v[1] / l, v[2] / l];
  };
  const fwd = norm(sub(at, pos));
  const side = Math.abs(fwd[1]) > 0.99 ? ([1, 0, 0] as V3) : norm(cross(fwd, [0, 1, 0]));
  return { fwd, up: norm(cross(side, fwd)) };
}

/**
 * Un reportaje que cumple el protocolo con unos marcadores puestos en fila en el centro de la habitación: el
 * general desde una esquina, y de cada uno su plano medio y su detalle con escala. Es lo que sirve de respuesta
 * en las pruebas automáticas (el juez solo mira lo que dice cada foto).
 */
export function examplePhotos(marks: number[], half: number): ScenePhoto[] {
  const k = marks.length;
  const ms: PhotoMarker[] = marks.map((n, i) => {
    const x = k > 1 ? -0.6 + (1.2 * i) / (k - 1) : 0;
    const z = (i % 2) * 0.3 - 0.15;
    return { n, top: [x, 0.14, z], focus: [x + 0.06, z - 0.05] };
  });
  const base = { mm: 50, portrait: false, flash: false, light: 'day' as const, scale: null, marks: ms };
  const corner = Math.min(half - 0.3, 1.5);
  const out: ScenePhoto[] = [{ ...base, id: 'ex0000', pos: [corner, 1.6, corner], ...aimCamera([corner, 1.6, corner], [0, 0.2, 0]), mm: 24, near: 2.4 }];
  ms.forEach((m, i) => {
    const [x, z] = m.focus;
    out.push({ ...base, id: `ex${i}m00`, pos: [x, 1.2, z + 1.3], ...aimCamera([x, 1.2, z + 1.3], [x, 0, z]), near: 1.7 });
    out.push({ ...base, id: `ex${i}d00`, pos: [x, 0.6, z], ...aimCamera([x, 0.6, z], [x, 0, z]), scale: { x: x + 0.08, z, rot: 0 }, near: 0.6 });
  });
  return out;
}

/** Un nombre corto para la foto. */
export function photoId(): string {
  return Math.random().toString(36).slice(2, 10).padEnd(8, '0');
}

export interface ReportShot {
  photo: ScenePhoto;
  kind: ShotKind;
  /** El marcador del plano medio o del detalle; en el general, null. */
  n: number | null;
  /** Lo que se ve: en el general, los marcadores pedidos que salen. */
  covers: number[];
}

/**
 * El reportaje tal como va al tablón: el mejor plano general (el que más marcadores pedidos enseña) y, por cada
 * marcador pedido, la primera foto buena de su plano medio y de su detalle, en este orden.
 */
export function photoReport(ns: number[], photos: ScenePhoto[], half: number): ReportShot[] {
  let general: ReportShot | null = null;
  const slot = new Map<string, ReportShot>();
  for (const p of photos) {
    const v = judgePhoto(p, half);
    if (!v.ok) continue;
    if (v.kind === 'general') {
      const covers = ns.filter((n) => v.covers.includes(n));
      if (covers.length && (!general || covers.length > general.covers.length)) general = { photo: p, kind: 'general', n: null, covers };
    } else if (v.n !== null && ns.includes(v.n)) {
      const key = `${v.kind}${v.n}`;
      if (!slot.has(key)) slot.set(key, { photo: p, kind: v.kind, n: v.n, covers: [v.n] });
    }
  }
  const out: ReportShot[] = general ? [general] : [];
  for (const n of ns)
    for (const k of ['mid', 'detail'] as const) {
      const r = slot.get(`${k}${n}`);
      if (r) out.push(r);
    }
  return out;
}
