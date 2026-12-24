// Fase 52: piezas comunes de los lugares propios y lo que cada lugar le da a buildRoom.
//
// El cuadrado de la escena (3,6 × 3,6 m), con el cuerpo, los marcadores y los muebles, no cambia: de él dependen la
// sangre, la balística, las fotos y la reconstrucción. Un lugar viste ese cuadrado (paredes, muebles) y además trae lo
// que lo rodea. Lo de alrededor (`around`) solo se ve en pantalla: va invisible en el modelo, así que la RA y la lente
// llevan la versión ligera, y el visor lo enciende.
import * as THREE from 'three';
import { bodyPoint, type PlacedProp, type RoomLayout } from '../../game/roomLayout';
import type { Era } from '../era';
import { type Built, canvasTex, cyl, type Kit, lathe, Parts, type Shadow } from '../furniture';
import type { RoomDoor } from '../recon';
import type { Sky, SkyView } from '../sky';
import type { TexKey } from '../textures';
import { PLACE_TILE, type PlaceTex } from './textures';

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
  sounds: { door?: V3; window?: V3 };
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
  /** La época de sus muebles y herrajes. */
  era: Era;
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
