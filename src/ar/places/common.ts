// Fase 52: piezas comunes de los lugares propios y lo que cada lugar le da a buildRoom.
//
// El cuadrado de la escena (3,6 × 3,6 m), con el cuerpo, los marcadores y los muebles, no cambia: de él dependen la
// sangre, la balística, las fotos y la reconstrucción. Un lugar viste ese cuadrado (paredes, muebles) y además trae lo
// que lo rodea. Lo de alrededor (`around`) solo se ve en pantalla: va invisible en el modelo, así que la RA y la lente
// llevan la versión ligera, y el visor lo enciende.
import * as THREE from 'three';
import { bodyPoint, type PlacedProp, type RoomLayout } from '../../game/roomLayout';
import type { Era } from '../era';
import { type Built, bx, canvasTex, cyl, curtain, type Kit, lathe, Parts, rb, type Shadow } from '../furniture';
import type { RoomDoor } from '../recon';
import type { Sky, SkyView } from '../sky';
import type { TexKey } from '../textures';
import { windowTexture } from '../windowView';
import { PLACE_TILE, type PlaceTex } from './textures';

/**
 * La pared de alrededor pisa 4 mm la de la escena, un milímetro y medio por delante, y no da sombra: así no se ve la junta.
 * `JOIN` es ese adelanto.
 */
export const JOIN = 0.0016;
export function seamless(g: THREE.Object3D, wall: THREE.Material) {
  g.traverse((o) => {
    if ((o as THREE.Mesh).isMesh && (o as THREE.Mesh).material === wall) o.userData.noShadow = true;
  });
}

/** El suelo de alrededor, con el mismo aclarado que lleva el del cuadrado de la escena (ver `tint` en la maqueta). */
export function asFloor(m: THREE.Material) {
  const f = (m as THREE.MeshStandardMaterial).clone();
  f.name = `${m.name}:suelo`;
  if (!f.map) return f;
  const c = f.color.convertLinearToSRGB().multiplyScalar(1 / 0.82);
  c.setRGB(Math.min(1, c.r), Math.min(1, c.g), Math.min(1, c.b), THREE.LinearSRGBColorSpace).convertSRGBToLinear();
  return f;
}

/** Material con foto (y relieve, si lo hay) proyectada en metros. */
export function photo(kit: Kit, key: PlaceTex, color = '#ffffff', extra: Partial<THREE.MeshStandardMaterialParameters> = {}, tile = PLACE_TILE[key]) {
  const m = kit.textured(`pl:${key}:${color}`, key as unknown as TexKey, color, { roughness: 0.9, ...extra }, tile);
  const nk = `${key}-n` as unknown as TexKey;
  if (!m.normalMap && kit.tex[nk]) {
    const n = kit.photo(nk)!;
    n.colorSpace = THREE.NoColorSpace;
    m.normalMap = n;
    m.normalScale.set(1.1, 1.1);
  }
  return m;
}

export type V3 = [number, number, number];
export type Rect = [number, number, number, number];

/** Una luz del lugar, en metros de la habitación; el visor la pone a la escala de lo que enseña. */
export interface LightSpec {
  t: 'spot' | 'point';
  color: string;
  power: number;
  at: V3;
  to?: V3;
  /** Semiángulo (grados) y suavidad del borde. */
  angle?: number;
  pen?: number;
  /** Alcance (m) de una bombilla. */
  dist?: number;
  shadow?: boolean;
  /** Solo alumbra lo de alrededor: se apaga si no se ve. */
  around?: boolean;
}

/** Lo que el lugar deja en `userData.place` para el visor. */
export interface PlaceView {
  /** La luz principal, en vez de la lámpara del techo (con sombras). */
  lamp: LightSpec;
  lights: LightSpec[];
  /** Claridad general. */
  env: number;
  /** Cámara de entrada (metros y grados) y medio ancho que tiene que caber en la imagen. */
  view: { theta: number; phi: number; r: number; target: V3; fit: number };
  /** Lo que ocupa todo: x0, x1, y0 (lo más bajo), z0, z1. */
  bounds: [number, number, number, number, number];
  /** Al aire libre: al sol, la cámara cierra el diafragma. */
  open?: boolean;
  /** Suelo mojado: cuánto (0–1) y a qué altura (m; 0, el de la escena). Con `rain`, las gotas hacen ondas. */
  wet?: { k: number; y?: number; rain?: boolean };
  /** Lo que cae alrededor. */
  fall?: FallSpec;
}

/** Lluvia o nieve en el volumen del lugar; `dry`: lo que queda bajo techo (x0, x1, z0, z1). */
export interface FallSpec {
  kind: 'rain' | 'snow';
  dry: Rect;
}

export interface PlaceOut extends PlaceView {
  /** Las paredes del cuadrado (la lente las quita). */
  shell: THREE.Object3D;
  /** Lo demás del cuadrado que no es un mueble del caso. */
  extra: THREE.Object3D[];
  /** Lo que lo rodea. */
  around: THREE.Group;
  /** Lo que solo se ve desde dentro: las paredes que faltan y el techo, con las caras hacia dentro. */
  inside?: THREE.Object3D;
  door: RoomDoor;
  sounds: { door?: V3; window?: V3; stove?: V3 };
  win?: { c: V3; n: V3; w: number; h: number };
  /** El número señuelo de la pared del fondo (x, y). */
  plate: [number, number];
  /** Por dónde va el precinto, por detrás de la pared del fondo (z). */
  tape: number;
}

export interface PlaceCtx {
  kit: Kit;
  L: RoomLayout;
  /** La variante (ver game/places.ts). */
  v: string;
  seed: number;
  sky: Sky;
  era: Era;
  /** La ventana rota de la balística, en la pared del fondo: ahí va un hueco. */
  glass?: { u: number; w: number; y0: number; h: number };
  /** Orificios de bala: posición a lo largo de la pared (x en la del fondo, z en la izquierda) y altura. */
  holes: { wall: 'back' | 'left'; u: number; y: number }[];
  /** La pared con los rastros proyectados: ahí no se cuelga nada. */
  cast?: 'back' | 'left' | 'right';
}

export interface PlaceMaker {
  /** La época de sus muebles y herrajes (o la de cada variante; si falta, la del caso). */
  era: Era | Partial<Record<string, Era>>;
  tex: readonly PlaceTex[];
  /** Lo que se ve por la ventana en vez de la ciudad. */
  view?: SkyView;
  floor(c: PlaceCtx): { key: TexKey; color: string; rough: number };
  make(c: PlaceCtx): PlaceOut;
  /** El mueble del caso vestido del lugar, con la misma huella; nada: el de siempre. */
  prop?(c: PlaceCtx, p: PlacedProp): (Built & { tall?: number }) | null;
  /** Cosas sueltas donde quede sitio (lejos del cuerpo, los marcadores y lo que hay que medir). */
  extras?(c: PlaceCtx, put: PutFree): void;
}

/** Pone algo en el suelo si cabe: centro, giro, ancho y fondo; `h` es lo alto (la cámara de la reconstrucción lo rodea). */
export type PutFree = (at: { x: number; z: number; rot: number }, w: number, d: number, h: number, make: () => Built) => boolean;

/** ¿Hay que dejar limpia esta pared (rastros o balas)? */
export const marked = (c: PlaceCtx, wall: 'back' | 'left') => c.cast === wall || c.holes.some((h) => h.wall === wall);

/** Un tramo libre de ancho `w` lo más cerca posible de `want`. */
export function slot(busy: [number, number][], lo: number, hi: number, w: number, want: number): number | null {
  let best: number | null = null;
  for (let x = lo + w / 2; x <= hi - w / 2 + 1e-6; x += 0.05) {
    if (busy.some(([a, b]) => x - w / 2 < b && x + w / 2 > a)) continue;
    if (best === null || Math.abs(x - want) < Math.abs(best - want)) best = x;
  }
  return best;
}

/** Sombra de contacto de un mueble entero. */
export const under = (w: number, d: number, a = 0.6): Shadow[] => [{ x: 0, z: 0, w, d, a, blur: 0.07 }];

/** Una cara que solo se ve desde dentro. */
export const face = (w: number, h: number) => new THREE.PlaneGeometry(w, h);

/** Coloca un mueble donde dice la distribución del caso. */
export function put(root: THREE.Object3D, pl: Pick<PlacedProp, 'x' | 'z' | 'rot'>, b: Built | THREE.Object3D, lx = 0, lz = 0) {
  const g = 'g' in b ? b.g : b;
  const at = bodyPoint(pl, lx, lz);
  g.position.set(at.x, g.position.y, at.z);
  g.rotation.y = pl.rot;
  root.add(g);
  return g;
}

export const glow = (kit: Kit, color: string, power = 1.6) => kit.mat(`glow:${color}:${power}`, () => {
    const m = new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: power, roughness: 0.4 });
    // Las bombillas no se tapan a sí mismas la luz
    m.userData.glow = true;
    return m;
  });

export const spot = (color: string, power: number, at: V3, to: V3, angle = 40, pen = 0.6, o: Partial<LightSpec> = {}): LightSpec => ({ t: 'spot', color, power, at, to, angle, pen, ...o });

export const bulb = (color: string, power: number, at: V3, dist = 6, o: Partial<LightSpec> = {}): LightSpec => ({ t: 'point', color, power, at, dist, ...o });

/** Sombra de contacto suave bajo un mueble. */
let blob: THREE.Texture | null = null;
export function shade(root: THREE.Object3D, x: number, z: number, w: number, d: number, rot = 0, a = 0.75, y = 0.013) {
  blob ??= canvasTex(
    128,
    128,
    (g) => {
      const r = g.createRadialGradient(64, 64, 20, 64, 64, 64);
      r.addColorStop(0, 'rgba(0,0,0,1)');
      r.addColorStop(0.6, 'rgba(0,0,0,0.75)');
      r.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = r;
      g.fillRect(0, 0, 128, 128);
    },
    false,
  );
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w * 1.35, d * 1.35), new THREE.MeshBasicMaterial({ map: blob, transparent: true, opacity: a, depthWrite: false }));
  m.rotation.set(-Math.PI / 2, 0, rot);
  m.position.set(x, y, z);
  root.add(m);
}

export function bottle(P: Parts, glass: THREE.Material, cap: THREE.Material, x: number, y: number, z: number, h = 0.3) {
  const k = h / 0.3;
  P.add(
    lathe(
      [
        [0, 0],
        [0.036 * k, 0],
        [0.037 * k, 0.18 * k],
        [0.03 * k, 0.21 * k],
        [0.014 * k, 0.235 * k],
        [0.013 * k, 0.29 * k],
        [0, 0.29 * k],
      ],
      16,
    ),
    glass,
    x,
    y,
    z,
  );
  P.add(cyl(0.0145 * k, 0.0145 * k, 0.05 * k, 12), cap, x, y + 0.275 * k, z);
}

export function wineGlass(P: Parts, glass: THREE.Material, x: number, y: number, z: number, wine?: THREE.Material) {
  P.add(
    lathe(
      [
        [0.034, 0],
        [0.034, 0.003],
        [0.005, 0.008],
        [0.0035, 0.08],
        [0.02, 0.095],
        [0.038, 0.13],
        [0.034, 0.19],
      ],
      18,
    ),
    glass,
    x,
    y,
    z,
  );
  if (wine) P.add(lathe([[0, 0.092], [0.018, 0.096], [0.034, 0.128], [0, 0.128]], 18), wine, x, y, z);
}

/** Cortinaje con pliegues: un paño ondulado. `bunch` lo recoge a media altura. */
export function drape(w: number, h: number, folds: number, depth: number, bunch = 0) {
  const nx = folds * 10;
  const ny = 24;
  const geo = new THREE.PlaneGeometry(w, h, nx, ny);
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const u = p.getX(i) / w + 0.5;
    const v = p.getY(i) / h + 0.5;
    const wob = Math.sin(u * folds * Math.PI * 2) + 0.35 * Math.sin(u * folds * Math.PI * 4 + 1.3 + v * 2);
    p.setZ(i, wob * depth * (0.55 + 0.45 * (1 - v)));
    if (bunch) {
      const c = Math.exp(-(((v - 0.42) / 0.2) ** 2)) * bunch + (v < 0.42 ? bunch * 0.45 * (1 - v / 0.42 < 0 ? 0 : v / 0.42) : 0);
      p.setX(i, -w / 2 + u * w * (1 - Math.min(0.8, c)));
    }
  }
  geo.computeVertexNormals();
  return geo;
}

/** Superficie con relieve sobre un rectángulo de x0…x1 y z0…z1. */
export function ground(x0: number, x1: number, z0: number, z1: number, step: number, h: (x: number, z: number) => number) {
  const w = x1 - x0;
  const d = z1 - z0;
  const geo = new THREE.PlaneGeometry(w, d, Math.round(w / step), Math.round(d / step)).rotateX(-Math.PI / 2);
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) p.setY(i, h(p.getX(i) + (x0 + x1) / 2, p.getZ(i) + (z0 + z1) / 2));
  geo.computeVertexNormals();
  return geo;
}
/** El canto de ese terreno, para que la maqueta quede maciza por los lados que se ven. */
export function skirt(x0: number, x1: number, z0: number, z1: number, base: number, h: (x: number, z: number) => number) {
  const pos: number[] = [];
  const quad = (ax: number, az: number, bx2: number, bz: number) => {
    const ay = h(ax, az);
    const by = h(bx2, bz);
    pos.push(ax, base, az, bx2, base, bz, bx2, by, bz, ax, base, az, bx2, by, bz, ax, ay, az);
  };
  const n = 60;
  for (let i = 0; i < n; i++) {
    const a = x0 + ((x1 - x0) * i) / n;
    const b = x0 + ((x1 - x0) * (i + 1)) / n;
    quad(a, z1, b, z1);
    const c = z1 - ((z1 - z0) * i) / n;
    const d = z1 - ((z1 - z0) * (i + 1)) / n;
    quad(x1, c, x1, d);
    quad(x0, z0 + ((z1 - z0) * i) / n, x0, z0 + ((z1 - z0) * (i + 1)) / n);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array((pos.length / 3) * 2), 2));
  geo.computeVertexNormals();
  return geo;
}


/** Un hueco en la pared del fondo: centro, ancho, alféizar y alto. */
export interface Hole {
  u: number;
  w: number;
  y0: number;
  h: number;
}

/** Tramo de la pared del fondo (de x0 a x1 y de y0 a y1) con sus huecos. */
export function wallRun(P: Parts, wins: Hole[], x0: number, x1: number, y0: number, y1: number, m: THREE.Material, z: number, d: number) {
  let a = x0;
  for (const w of wins.filter((q) => q.y0 < y1 - 1e-4 && q.y0 + q.h > y0 + 1e-4 && q.u + q.w / 2 > x0 && q.u - q.w / 2 < x1).sort((p, q) => p.u - q.u)) {
    const l = w.u - w.w / 2;
    if (l > a) P.add(bx(l - a, y1 - y0, d), m, (a + l) / 2, (y0 + y1) / 2, z);
    a = w.u + w.w / 2;
    if (w.y0 > y0 + 1e-4) P.add(bx(w.w, w.y0 - y0, d), m, w.u, (y0 + w.y0) / 2, z);
    if (w.y0 + w.h < y1 - 1e-4) P.add(bx(w.w, y1 - w.y0 - w.h, d), m, w.u, (y1 + w.y0 + w.h) / 2, z);
  }
  if (x1 > a) P.add(bx(x1 - a, y1 - y0, d), m, (a + x1) / 2, (y0 + y1) / 2, z);
}

/** Ventana de cuarterones con el paisaje de la hora del crimen; con tela, cortinas y su barra. */
export function casement(ctx: PlaceCtx, win: Hole, frame: THREE.Material, o: { cols?: number; rows?: number; drapes?: THREE.Material; rod?: THREE.Material; zi?: number } = {}) {
  const { u, w: W, y0, h } = win;
  const zi = o.zi ?? -1.7;
  const g = new THREE.Group();
  g.name = 'ventana';
  const F = new Parts();
  for (const s of [-1, 1]) {
    F.add(rb(0.07, h + 0.14, 0.05, 0.012), frame, u + s * (W / 2 + 0.01), y0 + h / 2, zi + 0.01, undefined, true);
    F.add(rb(W + 0.16, 0.07, 0.05, 0.012), frame, u, y0 + h / 2 + s * (h / 2 + 0.01), zi + 0.01);
  }
  const cols = o.cols ?? 2;
  const rows = o.rows ?? 3;
  for (let i = 1; i < cols; i++) F.add(bx(i === cols / 2 ? 0.05 : 0.022, h, 0.025), frame, u - W / 2 + (W * i) / cols, y0 + h / 2, zi - 0.03, undefined, true);
  for (let i = 1; i < rows; i++) F.add(bx(W, 0.022, 0.022), frame, u, y0 + (h * i) / rows, zi - 0.03);
  F.add(rb(W + 0.24, 0.035, 0.14, 0.01), frame, u, y0 - 0.04, zi + 0.05);
  g.add(F.build('marco'));
  const vt = windowTexture(ctx.sky, ctx.era, ctx.seed + Math.round(u * 10), W, h);
  const view = new THREE.Mesh(new THREE.PlaneGeometry(W, h), new THREE.MeshStandardMaterial({ map: vt, emissive: '#ffffff', emissiveMap: vt, emissiveIntensity: ctx.sky.glow, roughness: 0.12, metalness: 0.2 }));
  view.name = 'paisaje';
  view.userData.noShadow = true;
  view.position.set(u, y0 + h / 2, zi - 0.07);
  g.add(view);
  if (o.drapes) {
    const top = y0 + h + 0.2;
    const C = new Parts();
    for (const s of [-1, 1]) C.add(curtain(0.3, top - 0.03), o.drapes, u + s * (W / 2 + 0.12), top, zi + 0.04);
    C.add(cyl(0.014, 0.014, W + 0.7, 12), o.rod ?? frame, u, top + 0.02, zi + 0.09, [0, 0, Math.PI / 2]);
    for (const s of [-1, 1]) C.add(new THREE.SphereGeometry(0.03, 14, 10), o.rod ?? frame, u + s * (W / 2 + 0.36), top + 0.02, zi + 0.09);
    g.add(C.build('cortina'));
  }
  return g;
}

/** Los tramos ocupados de la pared del fondo: el hueco, los muebles altos y los orificios a la altura de `y`. */
export function backBusy(ctx: PlaceCtx, win: Hole | null, y: number): [number, number][] {
  const b: [number, number][] = [];
  if (win) b.push([win.u - win.w / 2 - 0.34, win.u + win.w / 2 + 0.34]);
  if (ctx.glass) b[0] = [ctx.glass.u - ctx.glass.w / 2 - 0.12, ctx.glass.u + ctx.glass.w / 2 + 0.12];
  for (const h of ctx.holes) if (h.wall === 'back' && Math.abs(h.y - y) < 0.35) b.push([h.u - 0.2, h.u + 0.2]);
  for (const p of ctx.L.props) if ((p.p === 'shelf' || p.p === 'crate') && p.rect[2] < -1.3) b.push([p.rect[0] - 0.02, p.rect[1] + 0.02]);
  return b;
}

/** El hueco de la pared del fondo: el de la balística o, si cabe entre los muebles altos, el del lugar. */
export function backWindow(ctx: PlaceCtx, want: Hole): Hole | null {
  if (ctx.glass) return { u: ctx.glass.u, w: ctx.glass.w, y0: ctx.glass.y0, h: ctx.glass.h };
  if (marked(ctx, 'back')) return null;
  const busy = ctx.L.props.filter((p) => p.p === 'shelf' && p.rect[2] < -1.3).map((p) => [p.rect[0], p.rect[1]] as [number, number]);
  // Que quede sitio también para la placa
  const u = slot(busy, -1.6, 1.7, want.w + 0.66, want.u);
  if (u === null) return null;
  const left = [...busy, [u - want.w / 2 - 0.34, u + want.w / 2 + 0.34] as [number, number]];
  return slot(left, -1.68, 1.78, 0.46, 0) === null ? null : { ...want, u };
}

/** Mueble bajo de libros (0,95 m): donde uno alto, de espaldas, taparía la escena. */
export function lowBooks(kit: Kit, w: number, d: number, wood: THREE.Material): Built {
  const P = new Parts();
  const h = 0.95;
  for (const s of [-1, 1]) P.add(bx(0.03, h - 0.03, d), wood, s * (w / 2 - 0.015), (h - 0.03) / 2, 0, undefined, true);
  P.add(rb(w + 0.04, 0.035, d + 0.03, 0.01), wood, 0, h - 0.017, 0);
  P.add(bx(w - 0.05, h - 0.05, 0.015), wood, 0, h / 2, -d / 2 + 0.008);
  P.add(bx(w - 0.05, 0.07, d - 0.03), wood, 0, 0.035, 0);
  P.add(bx(w - 0.05, 0.022, d - 0.03), wood, 0, 0.5, 0);
  const hues = ['#5b1f22', '#24382c', '#24304e', '#6e4a22', '#2b2724', '#8a7448'].map((c) => kit.leather(c));
  for (const y of [0.07, 0.511]) {
    let x = -w / 2 + 0.04;
    while (x < w / 2 - 0.07) {
      const t = 0.024 + kit.rnd() * 0.026;
      const bh = 0.24 + kit.rnd() * 0.1;
      P.add(bx(t - 0.002, bh, 0.2), hues[Math.floor(kit.rnd() * hues.length)], x + t / 2, y + bh / 2, d / 2 - 0.13);
      x += t;
    }
  }
  return { g: P.build('libreria-baja'), shadows: under(w, d) };
}

/** ¿Está el mueble en un lado abierto de la escena (de espaldas a la cámara)? */
export const inFront = (p: PlacedProp) => p.rect[1] > 1.3 || p.rect[3] > 1.3 ? !(p.rect[0] < -1.3 || p.rect[2] < -1.3) : false;
