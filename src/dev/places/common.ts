// Muestras de la fase 52 (solo en desarrollo): piezas comunes de los lugares propios.
import * as THREE from 'three';
import { bodyPoint, type PlacedProp, type RoomLayout } from '../../game/roomLayout';
import { type Built, canvasTex, cyl, Kit, lathe, Parts } from '../../ar/furniture';
import { type TexImages, type TexKey, TEX_TILE, loadTextures } from '../../ar/textures';
import brick from './tex/brick.jpg';
import brickN from './tex/brick-n.jpg';
import stone from './tex/stone.jpg';
import stoneN from './tex/stone-n.jpg';
import slabs from './tex/slabs.jpg';
import slabsN from './tex/slabs-n.jpg';
import stage from './tex/stage.jpg';
import velvet from './tex/velvet.jpg';
import rosewood from './tex/rosewood.jpg';
import ballast from './tex/ballast.jpg';
import oldplanks from './tex/oldplanks.jpg';

const SRC = { brick, 'brick-n': brickN, stone, 'stone-n': stoneN, slabs, 'slabs-n': slabsN, stage, velvet, rosewood, ballast, oldplanks };
const TILE: Record<keyof typeof SRC, number> = { brick: 1.3, 'brick-n': 1.3, stone: 1.8, 'stone-n': 1.8, slabs: 1.8, 'slabs-n': 1.8, stage: 1.8, velvet: 0.8, rosewood: 0.9, ballast: 1.2, oldplanks: 1.5 };

export async function loadPlaceTex(): Promise<TexImages> {
  Object.assign(TEX_TILE, TILE);
  const base = await loadTextures();
  const more = await Promise.all(
    Object.entries(SRC).map(async ([k, src]) => {
      const im = new Image();
      im.src = src;
      await im.decode();
      return [k, im] as const;
    }),
  );
  return { ...base, ...Object.fromEntries(more) };
}

/** Material con foto (y relieve, si lo hay) proyectada en metros. */
export function photo(kit: Kit, key: keyof typeof SRC, color = '#ffffff', extra: Partial<THREE.MeshStandardMaterialParameters> = {}, tile = TILE[key]) {
  const m = kit.textured(`pl:${key}:${color}`, key as TexKey, color, { roughness: 0.9, ...extra }, tile);
  const nk = `${key}-n` as TexKey;
  if (!m.normalMap && kit.tex[nk]) {
    const n = kit.photo(nk)!;
    n.colorSpace = THREE.NoColorSpace;
    m.normalMap = n;
    m.normalScale.set(1.1, 1.1);
  }
  return m;
}

export interface Place {
  g: THREE.Group;
  lights: THREE.Object3D[];
  env: number;
  bg: string;
}

export interface Ctx {
  kit: Kit;
  L: RoomLayout;
  /** false: solo la habitación vestida; true: el lugar entero, con lo que la rodea. */
  whole: boolean;
}

/** Coloca un mueble donde dice la distribución del caso. */
export function put(root: THREE.Object3D, pl: Pick<PlacedProp, 'x' | 'z' | 'rot'>, b: Built | THREE.Object3D, lx = 0, lz = 0) {
  const g = 'g' in b ? b.g : b;
  const at = bodyPoint(pl, lx, lz);
  g.position.set(at.x, g.position.y, at.z);
  g.rotation.y = pl.rot;
  root.add(g);
  return g;
}

export const glow = (kit: Kit, color: string, power = 1.6) => kit.mat(`glow:${color}:${power}`, () => new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: power, roughness: 0.4 }));

export function spot(color: string, power: number, from: [number, number, number], to: [number, number, number], angle = 40, pen = 0.6, shadow = true) {
  const l = new THREE.SpotLight(color, power, 0, (angle * Math.PI) / 180, pen, 2);
  l.position.set(...from);
  l.target.position.set(...to);
  l.castShadow = shadow;
  l.shadow.mapSize.set(2048, 2048);
  l.shadow.bias = -0.0004;
  l.shadow.normalBias = 0.02;
  l.shadow.radius = 4;
  l.shadow.camera.near = 0.2;
  l.shadow.camera.far = 20;
  return [l, l.target];
}

export function bulb(color: string, power: number, at: [number, number, number], dist = 6, shadow = false) {
  const l = new THREE.PointLight(color, power, dist, 2);
  l.position.set(...at);
  l.castShadow = shadow;
  l.shadow.mapSize.set(1024, 1024);
  l.shadow.bias = -0.002;
  l.shadow.normalBias = 0.03;
  l.shadow.radius = 4;
  return l;
}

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
