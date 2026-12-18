// Muebles y detalles de la habitación 3D, a tamaño real y con medidas de verdad (en metros).
// Cada mueble se construye con piezas (tablero, patas, cajones, cojines…) que se funden en una malla por
// material, para que la escena pese poco en el móvil y en AR Quick Look. Las texturas fotográficas
// (madera, tela, piel) se proyectan en metros reales; sin ellas (pruebas en Node) quedan colores lisos.
// Ejes locales de cada mueble: x a lo largo de la pared, z hacia dentro de la habitación (la trasera en −z).
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeGeometries, mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { DioramaProp } from '../game/types';
import type { Era } from './era';
import { TEX_TILE, type TexImages, type TexKey } from './textures';

// ——— Colores ———

const hex = (c: string) => new THREE.Color(c);
/** Mezcla de dos colores (t = 0 → a, t = 1 → b). */
export function mix(a: string, b: string, t: number) {
  return '#' + hex(a).lerp(hex(b), t).getHexString();
}

// ——— Lienzos ———

export function canvasTex(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void, jpeg = true) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d')!);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  // Sin transparencia: en el GLB van en JPEG (mucho más ligeras que PNG).
  if (jpeg) tex.userData.mimeType = 'image/jpeg';
  return tex;
}

/**
 * Sombra suave dibujada con el truco del desplazamiento: la forma se pinta fuera del lienzo y solo cae su
 * sombra difuminada (shadowBlur funciona en todos los navegadores, también en Safari).
 * `place` coloca la forma en píxeles del lienzo; `blur` va en píxeles.
 */
export function softShadow(g: CanvasRenderingContext2D, blur: number, alpha: number, place: () => void, shape: () => void) {
  const OFF = 20000;
  g.save();
  g.setTransform(1, 0, 0, 1, -OFF, 0);
  place();
  g.shadowColor = `rgba(8,6,4,${alpha})`;
  g.shadowBlur = blur;
  g.shadowOffsetX = OFF;
  g.fillStyle = '#000';
  g.beginPath();
  shape();
  g.fill();
  g.restore();
}

// ——— Materiales ———

export interface Shadow {
  /** Centro y tamaño de la huella en el suelo (coordenadas del mueble). */
  x: number;
  z: number;
  w: number;
  d: number;
  /** Oscuridad (0–1) y difuminado (m). */
  a: number;
  blur: number;
  round?: boolean;
}

export interface Built {
  g: THREE.Group;
  shadows: Shadow[];
}

/** Juego de materiales de una escena: época, color de acento y texturas cargadas. */
export class Kit {
  private texs = new Map<string, THREE.Texture>();
  private mats = new Map<string, THREE.MeshStandardMaterial>();
  constructor(
    readonly era: Era,
    readonly accent: string,
    readonly tex: TexImages,
    /** Azar de la decoración (con su propia semilla: no toca la disposición del caso). */
    readonly rnd: () => number,
  ) {}

  photo(key: TexKey): THREE.Texture | null {
    const im = this.tex[key];
    if (!im) return null;
    let t = this.texs.get(key);
    if (!t) {
      t = new THREE.Texture(im);
      t.wrapS = t.wrapT = THREE.RepeatWrapping;
      t.colorSpace = THREE.SRGBColorSpace;
      t.anisotropy = 8;
      t.userData.mimeType = 'image/jpeg';
      t.needsUpdate = true;
      this.texs.set(key, t);
    }
    return t;
  }

  /** Material con caché (mismo id → mismo material, así se funden las piezas). */
  mat(id: string, make: () => THREE.MeshStandardMaterial) {
    let m = this.mats.get(id);
    if (!m) {
      m = make();
      m.name = id;
      this.mats.set(id, m);
    }
    return m;
  }

  /** Material con textura fotográfica proyectada en metros (`tile` = lado real que cubre). */
  textured(id: string, key: TexKey, color: string, extra: Partial<THREE.MeshStandardMaterialParameters> = {}, tile = TEX_TILE[key]) {
    return this.mat(id, () => {
      const map = this.photo(key);
      const { color: flat, ...rest } = extra;
      const m = new THREE.MeshStandardMaterial({ roughness: 0.8, metalness: 0, ...rest, color: map ? color : (flat ?? color), ...(map ? { map } : {}) });
      if (map) m.userData.tile = tile;
      return m;
    });
  }

  plain(color: string, roughness = 0.7, metalness = 0) {
    return this.mat(`plain:${color}:${roughness}:${metalness}`, () => new THREE.MeshStandardMaterial({ color, roughness, metalness }));
  }

  /** Madera de los muebles según la época. */
  wood() {
    switch (this.era) {
      case 'old':
        return this.textured('wood:mahogany', 'mahogany', '#ffffff', { roughness: 0.45, color: '#5a2e1c' });
      case 'rustic':
        return this.textured('wood:rustic', 'walnut', '#d8c4ac', { roughness: 0.75, color: '#4a3424' });
      case '80s':
        return this.textured('wood:walnut', 'walnut', '#ffffff', { roughness: 0.5, color: '#4a3020' });
      default:
        return this.textured('wood:oak', 'oak', '#b99a76', { roughness: 0.55, color: '#b48c62' });
    }
  }
  /** Madera oscura para detalles (molduras, marcos). */
  darkWood() {
    return this.textured('wood:dark', 'walnut', '#8a7464', { roughness: 0.5, color: '#3a2618' });
  }
  /** Tela teñida (lino), para colchas, cojines y cortinas. */
  fabric(color: string, roughness = 0.95) {
    return this.textured(`fabric:${color}`, 'linen', color, { roughness });
  }
  leather(color = '#ffffff') {
    return this.textured(`leather:${color}`, 'leather', color, { roughness: 0.42, color: '#5a3220' });
  }
  /** Herrajes: latón en las épocas antiguas, acero cepillado hoy. */
  metal() {
    return this.era === 'old' || this.era === 'rustic' ? this.plain('#b8903f', 0.32, 1) : this.plain('#c9ccd1', 0.28, 1);
  }
  /** Tapicería del sofá y de la silla según la época. */
  upholstery() {
    if (this.era === 'old') return this.leather();
    if (this.era === '80s') return this.fabric(mix(this.accent, '#8a5a32', 0.55));
    if (this.era === 'rustic') return this.fabric(mix(this.accent, '#6b5a46', 0.6));
    return this.fabric(mix(this.accent, '#8c9096', 0.62));
  }
}

// ——— Piezas ———

/** Proyecta la textura en metros según hacia dónde mira cada cara (caja). `swap` gira la veta 90°. */
export function fitUV(geo: THREE.BufferGeometry, tile: number, swap = false) {
  const p = geo.attributes.position;
  const n = geo.attributes.normal;
  const uv = geo.attributes.uv;
  if (!p || !n || !uv) return;
  for (let i = 0; i < p.count; i++) {
    const ax = Math.abs(n.getX(i));
    const ay = Math.abs(n.getY(i));
    const az = Math.abs(n.getZ(i));
    let u: number;
    let v: number;
    if (ay >= ax && ay >= az) [u, v] = [p.getX(i), p.getZ(i)];
    else if (ax >= az) [u, v] = [p.getZ(i), p.getY(i)];
    else [u, v] = [p.getX(i), p.getY(i)];
    if (swap) [u, v] = [v, u];
    uv.setXY(i, u / tile, v / tile);
  }
  uv.needsUpdate = true;
}

export const bx = (w: number, h: number, d: number) => new THREE.BoxGeometry(w, h, d);
/** Caja de esquinas redondeadas (cojines, colchones, tableros). */
export const rb = (w: number, h: number, d: number, r: number, seg = 2) => new RoundedBoxGeometry(w, h, d, seg, Math.max(0.001, Math.min(r, Math.min(w, h, d) / 2 - 0.0005)));
export const cyl = (rt: number, rbot: number, h: number, seg = 16) => new THREE.CylinderGeometry(rt, rbot, h, seg);
/** Pieza torneada a partir de un perfil [radio, altura]. */
export const lathe = (pts: [number, number][], seg = 20) => new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), seg);

/**
 * Acumula piezas por material y las funde: un mueble de 40 piezas acaba en 4–6 mallas.
 * `rot` es el giro de la pieza [x, y, z]; `swap` gira la veta de la madera (patas, montantes).
 */
export class Parts {
  private by = new Map<THREE.Material, THREE.BufferGeometry[]>();
  add(geo: THREE.BufferGeometry, m: THREE.Material, x = 0, y = 0, z = 0, rot: [number, number, number] = [0, 0, 0], swap = false) {
    const mtx = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(...rot)), new THREE.Vector3(1, 1, 1));
    geo.applyMatrix4(mtx);
    const tile = (m as THREE.MeshStandardMaterial).userData?.tile as number | undefined;
    if (tile) fitUV(geo, tile, swap);
    const list = this.by.get(m) ?? [];
    list.push(geo);
    this.by.set(m, list);
    return this;
  }
  build(name?: string): THREE.Group {
    const g = new THREE.Group();
    if (name) g.name = name;
    for (const [m, geos] of this.by) {
      const indexed = geos.every((x) => x.index);
      const clean = geos.map((x) => {
        const y = indexed ? x : x.index ? x.toNonIndexed() : x;
        for (const k of Object.keys(y.attributes)) if (!['position', 'normal', 'uv'].includes(k)) y.deleteAttribute(k);
        y.clearGroups();
        return y;
      });
      const merged = clean.length === 1 ? clean[0] : mergeGeometries(clean, false);
      // Los vértices repetidos (las cajas redondeadas vienen sin índice) se funden: 4–6 veces menos datos
      // en el GLB y, sobre todo, en el USDZ de AR Quick Look, que es texto.
      if (merged) g.add(new THREE.Mesh(mergeVertices(merged, 1e-5), m));
    }
    return g;
  }
}

const legShadows = (pts: [number, number][], s = 0.07, a = 0.45): Shadow[] => pts.map(([x, z]) => ({ x, z, w: s, d: s, a, blur: 0.05, round: true }));

// ——— Muebles ———

/** Cama individual a lo largo de la pared (cabecero en −x), con colchón, colcha y almohada. */
function bed(kit: Kit, w: number, d: number): Built {
  const P = new Parts();
  const wood = kit.wood();
  const sheet = kit.fabric('#efebe3', 0.9);
  const spread = kit.fabric(mix(kit.accent, '#d9d2c4', kit.era === 'modern' ? 0.55 : 0.35));
  // Patas y bastidor
  for (const [lx, lz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) P.add(bx(0.06, 0.12, 0.06), wood, lx * (w / 2 - 0.06), 0.06, lz * (d / 2 - 0.05), undefined, true);
  P.add(rb(w - 0.04, 0.2, d - 0.02, 0.012), wood, 0.02, 0.22, 0);
  // Colchón y sábana
  P.add(rb(w - 0.12, 0.22, d - 0.08, 0.05, 2), sheet, 0.03, 0.43, 0);
  // Colcha: el tablero de encima y la caída hacia delante y a los pies (no hacia la pared)
  const sx0 = -w / 2 + 0.62;
  const sx1 = w / 2 - 0.02;
  const sw = sx1 - sx0;
  P.add(rb(sw, 0.05, d - 0.03, 0.022, 2), spread, (sx0 + sx1) / 2, 0.555, 0.01);
  P.add(rb(sw, 0.3, 0.025, 0.01), spread, (sx0 + sx1) / 2, 0.41, d / 2 - 0.008);
  P.add(rb(0.025, 0.3, d - 0.03, 0.01), spread, sx1 + 0.004, 0.41, 0.01);
  // Embozo: la sábana doblada sobre la colcha
  P.add(cyl(0.03, 0.03, d - 0.06, 14), sheet, sx0 + 0.02, 0.575, 0.01, [Math.PI / 2, 0, 0]);
  // Almohada apoyada en el cabecero
  P.add(rb(0.42, 0.13, d - 0.24, 0.06, 2), kit.fabric('#f6f3ec', 0.85), -w / 2 + 0.33, 0.6, 0.0, [0, 0, -0.32]);
  // Cabecero y piecero
  if (kit.era === 'modern') {
    P.add(rb(0.07, 0.62, d + 0.04, 0.03, 2), kit.upholstery(), -w / 2 + 0.035, 0.62, 0);
    P.add(bx(0.04, 0.32, d), wood, -w / 2 + 0.02, 0.16, 0);
  } else {
    const h = kit.era === 'old' ? 1.12 : 0.98;
    P.add(bx(0.04, h - 0.1, d - 0.1), wood, -w / 2 + 0.02, (h - 0.1) / 2 + 0.05, 0);
    for (const s of [-1, 1]) {
      P.add(cyl(0.032, 0.034, h, 12), wood, -w / 2 + 0.03, h / 2, s * (d / 2 - 0.035), undefined, true);
      P.add(new THREE.SphereGeometry(0.042, 14, 10), wood, -w / 2 + 0.03, h + 0.03, s * (d / 2 - 0.035));
      P.add(cyl(0.03, 0.032, 0.62, 12), wood, w / 2 - 0.03, 0.31, s * (d / 2 - 0.035), undefined, true);
    }
    P.add(bx(0.03, 0.28, d - 0.1), wood, w / 2 - 0.03, 0.46, 0);
    // Moldura del cabecero
    P.add(rb(0.07, 0.05, d - 0.04, 0.012), wood, -w / 2 + 0.03, h - 0.06, 0);
  }
  return { g: P.build('cama'), shadows: [{ x: 0, z: 0, w: w + 0.04, d: d + 0.06, a: 0.62, blur: 0.12 }] };
}

/** Silla: de madera (con asiento tapizado en las épocas antiguas) o de oficina hoy. */
function chair(kit: Kit, office = false): Built {
  const P = new Parts();
  if (office) {
    const black = kit.plain('#1e2023', 0.55);
    const steel = kit.plain('#9aa0a6', 0.3, 1);
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      P.add(rb(0.3, 0.035, 0.05, 0.012), black, Math.cos(a) * 0.15, 0.06, Math.sin(a) * 0.15, [0, -a, 0]);
      P.add(new THREE.SphereGeometry(0.025, 10, 8), black, Math.cos(a) * 0.29, 0.025, Math.sin(a) * 0.29);
    }
    P.add(cyl(0.022, 0.022, 0.38, 12), steel, 0, 0.26, 0);
    P.add(rb(0.48, 0.08, 0.46, 0.035, 2), kit.upholstery(), 0, 0.48, 0);
    P.add(rb(0.44, 0.5, 0.06, 0.04, 2), kit.upholstery(), 0, 0.84, 0.22, [-0.12, 0, 0]);
    P.add(bx(0.04, 0.3, 0.03), black, 0, 0.62, 0.23);
    return { g: P.build('silla'), shadows: [{ x: 0, z: 0, w: 0.6, d: 0.6, a: 0.3, blur: 0.12, round: true }] };
  }
  const wood = kit.wood();
  const r = 0.2;
  for (const [lx, lz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    const back = lz > 0;
    const h = back ? 0.98 : 0.45;
    P.add(cyl(0.017, 0.014, h, 10), wood, lx * r, h / 2, lz * r, undefined, true);
  }
  P.add(rb(0.46, 0.035, 0.46, 0.01), wood, 0, 0.46, 0);
  // Travesaños entre las patas
  for (const s of [-1, 1]) P.add(bx(0.016, 0.02, 2 * r), wood, s * r, 0.16, 0);
  // Respaldo: travesaños horizontales entre las patas de atrás
  for (const y of [0.66, 0.78, 0.92]) P.add(rb(2 * r + 0.02, 0.05, 0.022, 0.008), wood, 0, y, r, [-0.06, 0, 0]);
  if (kit.era !== 'modern') P.add(rb(0.42, 0.045, 0.42, 0.018, 2), kit.upholstery(), 0, 0.497, -0.005);
  return { g: P.build('silla'), shadows: [...legShadows([[-r, -r], [r, -r], [-r, r], [r, r]], 0.06, 0.35), { x: 0, z: 0, w: 0.46, d: 0.46, a: 0.16, blur: 0.12 }] };
}

/** Pata torneada (mesas de épocas antiguas) o recta. */
function tableLeg(kit: Kit, h: number) {
  if (kit.era === 'modern') return cyl(0.022, 0.016, h, 12).translate(0, h / 2, 0);
  return lathe(
    [
      [0, 0],
      [0.022, 0],
      [0.026, 0.03],
      [0.02, 0.06],
      [0.03, 0.2],
      [0.024, 0.34],
      [0.034, 0.4],
      [0.022, 0.46],
      [0.03, h - 0.14],
      [0.033, h - 0.13],
      [0.033, h],
      [0, h],
    ].map(([r, y]) => [r, Math.min(y, h)] as [number, number]),
    16,
  );
}

/** Mesa con dos sillas delante (a lo largo de la pared, las sillas hacia dentro). */
function table(kit: Kit, w: number, d: number): Built {
  const P = new Parts();
  const wood = kit.wood();
  const top = 0.75;
  P.add(rb(w, 0.04, d, 0.012), wood, 0, top - 0.02, 0);
  // Faldón y patas
  P.add(bx(w - 0.16, 0.08, 0.022), wood, 0, top - 0.08, d / 2 - 0.07);
  P.add(bx(w - 0.16, 0.08, 0.022), wood, 0, top - 0.08, -d / 2 + 0.07);
  P.add(bx(0.022, 0.08, d - 0.16), wood, w / 2 - 0.07, top - 0.08, 0);
  P.add(bx(0.022, 0.08, d - 0.16), wood, -w / 2 + 0.07, top - 0.08, 0);
  const legs: [number, number][] = [];
  for (const [lx, lz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    const x = lx * (w / 2 - 0.08);
    const z = lz * (d / 2 - 0.08);
    P.add(tableLeg(kit, top - 0.04), wood, x, 0, z, undefined, true);
    legs.push([x, z]);
  }
  if (kit.era === 'old') {
    // Mantel de hilo con caída
    const cloth = kit.fabric('#f1ede4', 0.9);
    P.add(rb(w + 0.06, 0.006, d + 0.06, 0.002), cloth, 0, top + 0.003, 0);
    P.add(bx(w + 0.06, 0.2, 0.006), cloth, 0, top - 0.1, d / 2 + 0.03);
    P.add(bx(w + 0.06, 0.2, 0.006), cloth, 0, top - 0.1, -d / 2 - 0.03);
    P.add(bx(0.006, 0.2, d + 0.06), cloth, w / 2 + 0.03, top - 0.1, 0);
    P.add(bx(0.006, 0.2, d + 0.06), cloth, -w / 2 - 0.03, top - 0.1, 0);
  } else {
    // Camino de mesa
    P.add(bx(w * 0.62, 0.004, 0.32), kit.fabric(mix(kit.accent, '#e9e3d6', 0.4)), 0, top + 0.002, 0);
  }
  const g = P.build('mesa');
  const shadows: Shadow[] = [...legShadows(legs), { x: 0, z: 0, w, d, a: 0.2, blur: 0.25 }];
  // Dos sillas delante, algo separadas y giradas (nadie las deja en escuadra).
  for (const side of [-1, 1]) {
    const c = chair(kit);
    const cx = side * 0.35 + (kit.rnd() - 0.5) * 0.06;
    const cz = d / 2 + 0.22 + kit.rnd() * 0.04;
    const ry = Math.PI + (kit.rnd() - 0.5) * 0.3;
    c.g.position.set(cx, 0, cz);
    c.g.rotation.y = ry;
    g.add(c.g);
    for (const s of c.shadows) {
      const cs = Math.cos(ry);
      const sn = Math.sin(ry);
      shadows.push({ ...s, x: cx + s.x * cs + s.z * sn, z: cz - s.x * sn + s.z * cs });
    }
  }
  return { g, shadows };
}

/** Lámpara de escritorio: de banquero (verde, latón) en épocas antiguas, articulada hoy. */
function deskLamp(kit: Kit): THREE.Group {
  const P = new Parts();
  if (kit.era === 'modern' || kit.era === '80s') {
    const black = kit.plain(kit.era === '80s' ? '#8a1f1a' : '#1d1f22', 0.4, 0.3);
    P.add(cyl(0.075, 0.08, 0.025, 20), black, 0, 0.0125, 0);
    P.add(cyl(0.008, 0.008, 0.36, 8), black, 0.03, 0.19, 0, [0, 0, -0.3]);
    P.add(cyl(0.008, 0.008, 0.3, 8), black, 0.1, 0.42, 0, [0, 0, 1.1]);
    P.add(cyl(0.03, 0.07, 0.12, 20, ), black, 0.22, 0.4, 0, [0, 0, 0.6]);
    const bulb = kit.mat('bulb', () => new THREE.MeshStandardMaterial({ color: '#fff6dc', emissive: '#ffe2a0', emissiveIntensity: 1.2 }));
    P.add(new THREE.SphereGeometry(0.028, 12, 8), bulb, 0.245, 0.36, 0);
    return P.build('lampara');
  }
  const brass = kit.metal();
  const glass = kit.mat('lamp-green', () => new THREE.MeshStandardMaterial({ color: '#1f5a3a', roughness: 0.15, metalness: 0.1, emissive: '#0d2a1a', emissiveIntensity: 0.6 }));
  P.add(rb(0.16, 0.025, 0.12, 0.01), brass, 0, 0.0125, 0);
  P.add(cyl(0.008, 0.008, 0.3, 10), brass, 0, 0.17, 0);
  const shade = new THREE.CylinderGeometry(0.07, 0.07, 0.28, 24, 1, true, 0, Math.PI);
  P.add(shade, glass, 0, 0.33, 0.01, [0, 0, Math.PI / 2]);
  P.add(cyl(0.008, 0.008, 0.28, 8), brass, 0, 0.33, 0.0, [0, 0, Math.PI / 2]);
  return P.build('lampara');
}

/** Lo que hay encima del escritorio según la época: máquina de escribir, monitor de tubo o pantalla plana. */
function deskDevice(kit: Kit): THREE.Group {
  const P = new Parts();
  if (kit.era === 'old' || kit.era === 'rustic') {
    // Máquina de escribir
    const body = kit.plain('#141414', 0.35, 0.4);
    const key = kit.plain('#e8e2d0', 0.5);
    P.add(rb(0.32, 0.09, 0.26, 0.02, 2), body, 0, 0.045, 0);
    P.add(rb(0.3, 0.07, 0.1, 0.02, 2), body, 0, 0.11, -0.08);
    P.add(cyl(0.026, 0.026, 0.38, 16), kit.plain('#2a2a2a', 0.6), 0, 0.15, -0.09, [0, 0, Math.PI / 2]);
    for (let row = 0; row < 3; row++) for (let k = 0; k < 9; k++) P.add(cyl(0.009, 0.009, 0.012, 10), key, -0.12 + k * 0.03 + row * 0.008, 0.095 + row * 0.012, 0.09 - row * 0.03);
    // Folio en el rodillo
    P.add(bx(0.21, 0.2, 0.002), kit.plain('#f3efe2', 0.9), 0, 0.25, -0.11, [-0.15, 0, 0]);
    const g = P.build('maquina');
    g.rotation.y = (kit.rnd() - 0.5) * 0.2;
    return g;
  }
  if (kit.era === '80s') {
    // Monitor de tubo beis y teclado
    const beige = kit.plain('#cfc6b0', 0.6);
    P.add(rb(0.38, 0.32, 0.12, 0.02), beige, 0, 0.22, 0.06);
    P.add(bx(0.28, 0.24, 0.24), beige, 0, 0.2, -0.1);
    P.add(bx(0.3, 0.22, 0.004), kit.mat('crt', () => new THREE.MeshStandardMaterial({ color: '#1a2a22', emissive: '#0c2a1a', emissiveIntensity: 0.9, roughness: 0.15 })), 0, 0.23, 0.122);
    P.add(bx(0.3, 0.06, 0.26), beige, 0, 0.03, -0.02);
    P.add(rb(0.44, 0.03, 0.16, 0.01), beige, 0, 0.015, 0.3, [0.08, 0, 0]);
    return P.build('ordenador');
  }
  const black = kit.plain('#16181b', 0.4, 0.2);
  P.add(rb(0.56, 0.33, 0.02, 0.006), black, 0, 0.33, -0.05);
  P.add(bx(0.52, 0.29, 0.002), kit.mat('screen', () => new THREE.MeshStandardMaterial({ color: '#0d1420', emissive: '#162a46', emissiveIntensity: 0.5, roughness: 0.1 })), 0, 0.335, -0.039);
  P.add(bx(0.04, 0.16, 0.03), black, 0, 0.12, -0.07);
  P.add(rb(0.2, 0.012, 0.16, 0.005), black, 0, 0.006, -0.07);
  P.add(rb(0.42, 0.018, 0.13, 0.006), kit.plain('#2a2d31', 0.5), 0, 0.009, 0.17);
  P.add(rb(0.06, 0.03, 0.1, 0.014, 2), kit.plain('#2a2d31', 0.5), 0.3, 0.015, 0.18);
  return P.build('ordenador');
}

/** Escritorio con cajonera a la derecha, lámpara, papeles y silla metida. */
function desk(kit: Kit, w: number, d: number): Built {
  const P = new Parts();
  const wood = kit.wood();
  const knob = kit.metal();
  const top = 0.75;
  P.add(rb(w, 0.035, d, 0.008), wood, 0, top - 0.0175, 0);
  const pw = 0.45;
  const px = w / 2 - pw / 2 - 0.02;
  // Cajonera: cuerpo, tres cajones con tirador
  P.add(bx(pw, top - 0.035, d - 0.04), wood, px, (top - 0.035) / 2, -0.01);
  const fronts = [
    [0.08, 0.27],
    [0.29, 0.48],
    [0.5, 0.69],
  ];
  for (const [y0, y1] of fronts) {
    P.add(rb(pw - 0.03, y1 - y0 - 0.008, 0.02, 0.004), wood, px, (y0 + y1) / 2, d / 2 - 0.02);
    if (kit.era === 'old' || kit.era === 'rustic') P.add(new THREE.SphereGeometry(0.014, 12, 8), knob, px, (y0 + y1) / 2, d / 2 - 0.004);
    else P.add(cyl(0.006, 0.006, 0.12, 8), knob, px, (y0 + y1) / 2 + 0.03, d / 2 + 0.002, [0, 0, Math.PI / 2]);
  }
  // Costado izquierdo y faldón trasero
  P.add(bx(0.03, top - 0.035, d - 0.04), wood, -w / 2 + 0.035, (top - 0.035) / 2, -0.01);
  P.add(bx(w - pw - 0.08, 0.42, 0.018), wood, -w / 2 + (w - pw) / 2, top - 0.25, -d / 2 + 0.05);
  // Cajón central bajo el tablero
  P.add(rb(w - pw - 0.12, 0.08, 0.02, 0.004), wood, -w / 2 + (w - pw) / 2 + 0.01, top - 0.08, d / 2 - 0.02);
  // Papeles: un taco y una hoja suelta, y un bote de lápices
  const paper = kit.plain('#f2eee4', 0.95);
  P.add(bx(0.21, 0.025, 0.297), paper, px - 0.05, top + 0.0125, 0.06, [0, 0.12, 0]);
  P.add(bx(0.21, 0.002, 0.297), paper, px - 0.25, top + 0.001, 0.12, [0, -0.35, 0]);
  P.add(cyl(0.035, 0.03, 0.1, 16), kit.plain(kit.era === 'modern' ? '#2a2d31' : '#3d2a1c', 0.5), px + 0.13, top + 0.05, -0.2);
  for (let i = 0; i < 3; i++) P.add(cyl(0.004, 0.004, 0.15, 6), kit.plain(['#c8102e', '#1f3a8a', '#d4a017'][i], 0.5), px + 0.13 + (i - 1) * 0.012, top + 0.12, -0.2 + (i % 2) * 0.01, [0.1 * (i - 1), 0, 0.12 * (i - 1)]);
  const g = P.build('escritorio');
  const lamp = deskLamp(kit);
  lamp.position.set(-w / 2 + 0.16, top, -d / 2 + 0.16);
  lamp.rotation.y = -0.5;
  g.add(lamp);
  const dev = deskDevice(kit);
  dev.position.set(-0.15, top, -0.08);
  g.add(dev);
  // Silla metida bajo el tablero
  const c = chair(kit, kit.era === 'modern');
  const cx = -w / 2 + (w - pw) / 2 + (kit.rnd() - 0.5) * 0.1;
  const cz = d / 2 + (kit.era === 'modern' ? 0.14 : -0.2);
  const ry = Math.PI + (kit.rnd() - 0.5) * 0.4;
  c.g.position.set(cx, 0, cz);
  c.g.rotation.y = ry;
  g.add(c.g);
  return {
    g,
    shadows: [
      { x: px, z: -0.01, w: pw, d: d - 0.02, a: 0.6, blur: 0.07 },
      { x: -w / 2 + 0.035, z: -0.01, w: 0.05, d: d - 0.02, a: 0.5, blur: 0.06 },
      { x: 0, z: 0, w, d, a: 0.18, blur: 0.22 },
      { x: cx, z: cz, w: 0.5, d: 0.5, a: 0.22, blur: 0.14, round: true },
    ],
  };
}

/** Sofá: chester de piel en 1929, de tela con cojines sueltos el resto. */
function sofa(kit: Kit, w: number, d: number): Built {
  const P = new Parts();
  const up = kit.upholstery();
  const wood = kit.darkWood();
  const chester = kit.era === 'old';
  const armW = chester ? 0.22 : 0.18;
  const backD = 0.2;
  const legH = chester ? 0.07 : 0.1;
  for (const [lx, lz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) P.add(cyl(0.025, 0.018, legH, 10), wood, lx * (w / 2 - 0.08), legH / 2, lz * (d / 2 - 0.08), undefined, true);
  // Base
  P.add(rb(w - 0.02, 0.28, d - 0.02, 0.04, 2), up, 0, legH + 0.14, 0);
  // Respaldo
  const backH = chester ? 0.46 : 0.5;
  P.add(rb(w - 0.02, backH, backD, 0.06, 2), up, 0, legH + 0.28 + backH / 2 - 0.02, -d / 2 + backD / 2);
  // Brazos (en el chester, a la altura del respaldo y enrollados)
  const armH = chester ? backH + 0.26 : 0.36;
  for (const s of [-1, 1]) {
    P.add(rb(armW, armH, d - 0.02, 0.06, 2), up, s * (w / 2 - armW / 2 - 0.01), legH + armH / 2 + 0.02, 0);
    if (chester) P.add(cyl(0.12, 0.12, d - 0.02, 20), up, s * (w / 2 - armW / 2 + 0.02), legH + armH + 0.02, 0, [Math.PI / 2, 0, 0]);
  }
  if (chester) {
    P.add(cyl(0.09, 0.09, w - 0.06, 20), up, 0, legH + 0.28 + backH, -d / 2 + backD / 2, [0, 0, Math.PI / 2]);
    // Capitoné: botones en el respaldo
    const btn = kit.plain('#2a160c', 0.4);
    for (let row = 0; row < 2; row++) for (let i = 0; i < 9; i++) P.add(new THREE.SphereGeometry(0.012, 8, 6), btn, -w / 2 + armW + 0.12 + i * ((w - 2 * armW - 0.24) / 8) + (row ? 0.07 : 0), legH + 0.45 + row * 0.15, -d / 2 + backD + 0.002);
  }
  // Cojines del asiento
  const n = chester ? 3 : 2;
  const sw = (w - 2 * armW - 0.02) / n;
  for (let i = 0; i < n; i++) P.add(rb(sw - 0.012, 0.15, d - backD - 0.05, 0.05, 2), up, -w / 2 + armW + 0.01 + sw / 2 + i * sw, legH + 0.28 + 0.07, backD / 2 - 0.01);
  if (!chester) {
    // Cojines del respaldo, algo inclinados
    for (let i = 0; i < n; i++) P.add(rb(sw - 0.02, 0.42, 0.16, 0.07, 2), up, -w / 2 + armW + 0.01 + sw / 2 + i * sw, legH + 0.62, -d / 2 + backD + 0.06, [-0.2, 0, 0]);
  }
  // Cojín de color, ladeado en una esquina
  const side = kit.rnd() < 0.5 ? -1 : 1;
  P.add(rb(0.42, 0.42, 0.13, 0.08, 2), kit.fabric(mix(kit.accent, '#f0e8da', 0.2)), side * (w / 2 - armW - 0.26), legH + 0.62, -d / 2 + backD + 0.16, [-0.35, side * 0.4, side * 0.25]);
  return { g: P.build('sofa'), shadows: [{ x: 0, z: 0, w: w + 0.02, d: d + 0.04, a: 0.6, blur: 0.1 }] };
}

/** Lomos de libros: un atlas con 8 diseños (tela, piel, dorados) y una franja de cantos de papel. */
function spineAtlas(kit: Kit) {
  const colors = ['#6b1e24', '#1f3350', '#2f4a32', '#8a6a2a', '#1b1b1b', '#7a4a2a', '#5a5f66', mix(kit.accent, '#3a2a22', 0.3)];
  return canvasTex(512, 512, (g) => {
    g.fillStyle = '#e9e1cc';
    g.fillRect(0, 0, 512, 512);
    colors.forEach((c, i) => {
      const x = i * 64;
      g.fillStyle = c;
      g.fillRect(x, 0, 64, 448);
      // Desgaste y lomo redondeado
      const grad = g.createLinearGradient(x, 0, x + 64, 0);
      grad.addColorStop(0, 'rgba(0,0,0,0.35)');
      grad.addColorStop(0.3, 'rgba(255,255,255,0.08)');
      grad.addColorStop(0.7, 'rgba(0,0,0,0)');
      grad.addColorStop(1, 'rgba(0,0,0,0.4)');
      g.fillStyle = grad;
      g.fillRect(x, 0, 64, 448);
      g.fillStyle = i % 3 === 1 ? '#e9e1cc' : '#caa14a';
      for (const y of [22, 34, 410, 422]) g.fillRect(x + 6, y, 52, i % 2 ? 4 : 3);
      // Rótulo
      if (i % 2) {
        g.fillStyle = 'rgba(233,225,204,0.85)';
        g.fillRect(x + 14, 110, 36, 90);
      }
      g.fillStyle = i % 2 ? '#2a2420' : '#d8b25a';
      for (let k = 0; k < 4; k++) g.fillRect(x + 18 + (k % 2) * 6, 125 + k * 18, 24 - (k % 2) * 10, 5);
    });
    // Cantos de las hojas
    for (let y = 448; y < 512; y += 3) {
      g.fillStyle = y % 6 ? '#efe7d2' : '#d9cfb6';
      g.fillRect(0, y, 512, 2);
    }
  });
}

/** Asigna a una caja de libro su lomo (cara +z) del atlas y cantos de papel en el resto. */
function bookUV(geo: THREE.BufferGeometry, cell: number) {
  const uv = geo.attributes.uv;
  const n = geo.attributes.normal;
  const u0 = cell / 8;
  for (let i = 0; i < uv.count; i++) {
    const front = n.getZ(i) > 0.9;
    const [u, v] = [uv.getX(i), uv.getY(i)];
    if (front) uv.setXY(i, u0 + 0.01 + u * (1 / 8 - 0.02), 0.125 + v * 0.875);
    else if (Math.abs(n.getX(i)) > 0.9) uv.setXY(i, u0 + 0.02 + u * 0.02, 0.2 + v * 0.6);
    else uv.setXY(i, 0.05 + u * 0.9, 0.02 + v * 0.08);
  }
}

/** Estantería con libros de alturas y grosores distintos, alguno inclinado y alguna pila tumbada. */
function shelf(kit: Kit, w: number, d: number): Built {
  const P = new Parts();
  const wood = kit.wood();
  const H = 1.95;
  const t = 0.025;
  P.add(bx(t, H, d), wood, -w / 2 + t / 2, H / 2, 0, undefined, true);
  P.add(bx(t, H, d), wood, w / 2 - t / 2, H / 2, 0, undefined, true);
  P.add(bx(w, t, d), wood, 0, H - t / 2, 0);
  P.add(bx(w - 2 * t, H - 0.02, 0.012), kit.darkWood(), 0, H / 2, -d / 2 + 0.006);
  P.add(bx(w - 2 * t, 0.08, 0.02), wood, 0, 0.04, d / 2 - 0.02);
  if (kit.era !== 'modern') P.add(rb(w + 0.05, 0.05, d + 0.03, 0.01), wood, 0, H + 0.02, 0.01);
  const levels = [0.08, 0.5, 0.92, 1.34];
  for (const y of levels) P.add(bx(w - 2 * t, 0.022, d - 0.02), wood, 0, y, 0.0);
  // Libros
  const books: THREE.BufferGeometry[] = [];
  const atlasMat = kit.mat('books', () => new THREE.MeshStandardMaterial({ map: spineAtlas(kit), roughness: 0.75 }));
  const decor = kit.rnd() < 0.7;
  levels.forEach((y0, li) => {
    if (li === 2 && decor) return; // una balda con adornos
    let x = -w / 2 + t + 0.01 + kit.rnd() * 0.06;
    const end = w / 2 - t - 0.02;
    while (x < end - 0.03) {
      if (kit.rnd() < 0.08) {
        // Pila tumbada
        const n = 2 + Math.floor(kit.rnd() * 3);
        const bw = 0.2 + kit.rnd() * 0.06;
        if (x + bw > end) break;
        let y = y0 + 0.011;
        for (let k = 0; k < n; k++) {
          const bh = 0.025 + kit.rnd() * 0.02;
          const geo = bx(0.15 + kit.rnd() * 0.06, bh, bw - 0.05);
          bookUV(geo, Math.floor(kit.rnd() * 8));
          geo.rotateY(Math.PI / 2 + (kit.rnd() - 0.5) * 0.15);
          geo.translate(x + bw / 2, y + bh / 2, 0.0);
          books.push(geo);
          y += bh;
        }
        x += bw + 0.01;
        continue;
      }
      const bt = 0.022 + kit.rnd() * 0.03;
      const bh = 0.2 + kit.rnd() * 0.12;
      const bd = 0.16 + kit.rnd() * 0.08;
      if (x + bt > end) break;
      const geo = bx(bt, bh, bd);
      bookUV(geo, Math.floor(kit.rnd() * 8));
      const lean = kit.rnd() < 0.06 && x > -w / 2 + 0.2 ? -0.25 : 0;
      geo.translate(0, bh / 2, 0);
      geo.rotateZ(lean);
      geo.translate(x + bt / 2 - (lean ? bh * 0.12 : 0), y0 + 0.011, d / 2 - 0.02 - bd / 2 - kit.rnd() * 0.02);
      books.push(geo);
      x += bt + (kit.rnd() < 0.1 ? 0.04 : 0.001);
    }
  });
  const g = P.build('estanteria');
  if (books.length) g.add(new THREE.Mesh(mergeGeometries(books, false)!, atlasMat));
  if (!decor) return { g, shadows: [{ x: 0, z: 0, w: w + 0.02, d: d + 0.02, a: 0.65, blur: 0.07 }] };
  // Adornos: un jarrón y una caja
  const vase = new Parts().add(
    lathe([
      [0, 0],
      [0.05, 0],
      [0.07, 0.06],
      [0.065, 0.14],
      [0.035, 0.2],
      [0.04, 0.24],
      [0.036, 0.24],
      [0, 0.22],
    ]),
    kit.plain(mix(kit.accent, '#1b2a3a', 0.3), 0.25, 0.1),
    0.25,
    levels[2] + 0.011,
    0.02,
  );
  vase.add(rb(0.22, 0.1, 0.16, 0.01), kit.darkWood(), -0.2, levels[2] + 0.061, 0.03, [0, 0.2, 0]);
  g.add(vase.build());
  return { g, shadows: [{ x: 0, z: 0, w: w + 0.02, d: d + 0.02, a: 0.65, blur: 0.07 }] };
}

/** Cajas de embalaje: una de listones con una caja de cartón precintada encima. */
function crate(kit: Kit): Built {
  const P = new Parts();
  const slat = kit.textured('wood:crate', 'oak', '#b89262', { roughness: 0.9, color: '#9a7a48' });
  const W = 0.6;
  const H = 0.5;
  const x0 = -0.03;
  // Listones de los cuatro lados (con rendijas) y postes de las esquinas
  for (let k = 0; k < 3; k++) {
    const y = 0.07 + k * 0.165;
    P.add(bx(W, 0.13, 0.018), slat, x0, y, W / 2 - 0.009);
    P.add(bx(W, 0.13, 0.018), slat, x0, y, -W / 2 + 0.009);
    P.add(bx(0.018, 0.13, W - 0.036), slat, x0 + W / 2 - 0.009, y, 0);
    P.add(bx(0.018, 0.13, W - 0.036), slat, x0 - W / 2 + 0.009, y, 0);
  }
  for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) P.add(bx(0.045, H, 0.045), slat, x0 + sx * (W / 2 - 0.03), H / 2, sz * (W / 2 - 0.03), undefined, true);
  for (let k = 0; k < 4; k++) P.add(bx(W, 0.016, 0.135), slat, x0, H - 0.008, -W / 2 + 0.075 + k * 0.15);
  // Caja de cartón con cinta
  const kraft = kit.plain('#a8865a', 0.95);
  const tape = kit.plain('#cdb98e', 0.45);
  const bw = 0.45;
  const bh = 0.36;
  const ry = 0.1 + kit.rnd() * 0.25;
  P.add(bx(bw, bh, bw), kraft, 0.05, H + bh / 2, -0.03, [0, ry, 0]);
  P.add(bx(0.06, 0.003, bw + 0.002), tape, 0.05, H + bh + 0.0015, -0.03, [0, ry, 0]);
  return { g: P.build('cajas'), shadows: [{ x: x0, z: 0, w: W + 0.02, d: W + 0.02, a: 0.6, blur: 0.07 }] };
}

/** Construye un mueble a tamaño real. */
export function furniture(kit: Kit, p: DioramaProp, w: number, d: number): Built {
  switch (p) {
    case 'bed':
      return bed(kit, w, d);
    case 'table':
      return table(kit, w, d);
    case 'desk':
      return desk(kit, w, d);
    case 'sofa':
      return sofa(kit, w, d);
    case 'shelf':
      return shelf(kit, w, d);
    case 'crate':
      return crate(kit);
  }
}

// ——— Detalles de la habitación ———

/** Mesilla de noche con lámpara de tela. */
export function nightstand(kit: Kit): Built {
  const P = new Parts();
  const wood = kit.wood();
  P.add(rb(0.44, 0.03, 0.38, 0.008), wood, 0, 0.535, 0);
  P.add(bx(0.42, 0.42, 0.36), wood, 0, 0.31, 0);
  for (const [lx, lz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) P.add(bx(0.035, 0.1, 0.035), wood, lx * 0.19, 0.05, lz * 0.16, undefined, true);
  P.add(rb(0.38, 0.14, 0.02, 0.004), wood, 0, 0.42, 0.18);
  P.add(new THREE.SphereGeometry(0.012, 10, 8), kit.metal(), 0, 0.42, 0.195);
  // Lámpara
  P.add(lathe([[0, 0], [0.07, 0], [0.08, 0.04], [0.06, 0.16], [0.03, 0.24], [0.012, 0.26], [0, 0.26]]), kit.plain(mix(kit.accent, '#d8d0c0', 0.5), 0.3, 0.1), 0, 0.55, -0.02);
  const shade = kit.mat('shade', () => new THREE.MeshStandardMaterial({ color: '#efe4cc', emissive: '#ffcf80', emissiveIntensity: 0.35, roughness: 0.9, side: THREE.DoubleSide }));
  P.add(new THREE.CylinderGeometry(0.1, 0.15, 0.2, 24, 1, true), shade, 0, 0.9, -0.02);
  return { g: P.build('mesilla'), shadows: [{ x: 0, z: 0, w: 0.46, d: 0.4, a: 0.5, blur: 0.08 }] };
}

/** Lámpara de pie. */
export function floorLamp(kit: Kit): Built {
  const P = new Parts();
  const m = kit.era === 'modern' ? kit.plain('#1d1f22', 0.4, 0.4) : kit.metal();
  P.add(cyl(0.15, 0.16, 0.025, 24), m, 0, 0.0125, 0);
  P.add(cyl(0.012, 0.012, 1.45, 10), m, 0, 0.74, 0);
  const shade = kit.mat('shade', () => new THREE.MeshStandardMaterial({ color: '#efe4cc', emissive: '#ffcf80', emissiveIntensity: 0.35, roughness: 0.9, side: THREE.DoubleSide }));
  P.add(new THREE.CylinderGeometry(0.15, 0.22, 0.3, 28, 1, true), shade, 0, 1.5, 0);
  return { g: P.build('lampara-pie'), shadows: [{ x: 0, z: 0, w: 0.32, d: 0.32, a: 0.45, blur: 0.08, round: true }] };
}

/** Alfombra: persa en 1929, de rayas en los 80, lisa con cenefa hoy, de trapo en las casas de piedra. */
export function rug(kit: Kit, w: number, d: number): THREE.Mesh {
  const W = 512;
  const H = Math.round((512 * d) / w);
  const a = kit.accent;
  const tex = canvasTex(W, H, (g) => {
    if (kit.era === 'old') {
      g.fillStyle = '#7a1f22';
      g.fillRect(0, 0, W, H);
      g.strokeStyle = '#1d2a4a';
      g.lineWidth = 26;
      g.strokeRect(22, 22, W - 44, H - 44);
      g.strokeStyle = '#d8b26a';
      g.lineWidth = 4;
      g.strokeRect(40, 40, W - 80, H - 80);
      g.strokeRect(8, 8, W - 16, H - 16);
      // Medallón central y motivos
      g.fillStyle = '#1d2a4a';
      g.beginPath();
      g.ellipse(W / 2, H / 2, W * 0.18, H * 0.24, 0, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = '#d8b26a';
      g.beginPath();
      g.ellipse(W / 2, H / 2, W * 0.08, H * 0.1, 0, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = 'rgba(216,178,106,0.5)';
      for (let i = 0; i < 40; i++) {
        const x = 60 + ((i * 97) % (W - 120));
        const y = 60 + ((i * 61) % (H - 120));
        g.fillRect(x, y, 6, 6);
      }
    } else if (kit.era === '80s') {
      const cs = [mix(a, '#7a4a22', 0.4), '#d9b07a', '#8a3a1a', '#efe2c4'];
      for (let x = 0; x < W; x += 32) {
        g.fillStyle = cs[(x / 32) % cs.length];
        g.fillRect(x, 0, 32, H);
      }
    } else if (kit.era === 'rustic') {
      for (let y = 0; y < H; y += 10) {
        g.fillStyle = ['#8a7a62', '#b8a888', '#6b5a46', mix(a, '#8a7a62', 0.5)][Math.floor(kit.rnd() * 4)];
        g.fillRect(0, y, W, 10);
      }
    } else {
      g.fillStyle = mix(a, '#c9c3b8', 0.75);
      g.fillRect(0, 0, W, H);
      g.strokeStyle = mix(a, '#2a2a2a', 0.3);
      g.lineWidth = 14;
      g.strokeRect(30, 30, W - 60, H - 60);
    }
    // Pelo de la alfombra: grano fino
    for (let i = 0; i < 2500; i++) {
      g.fillStyle = `rgba(${kit.rnd() < 0.5 ? '0,0,0' : '255,255,255'},${0.03 + kit.rnd() * 0.04})`;
      g.fillRect(kit.rnd() * W, kit.rnd() * H, 2, 2);
    }
  });
  // Por encima del suelo (su cara de arriba está a 1 cm)
  const m = new THREE.Mesh(rb(w, 0.012, d, 0.004).translate(0, 0.016, 0), new THREE.MeshStandardMaterial({ map: tex, roughness: 1 }));
  m.name = 'alfombra';
  return m;
}

/** Cuadro con marco: un paisaje al óleo (con pinceladas) en un marco dorado o negro. */
export function picture(kit: Kit, w: number, h: number): THREE.Group {
  const r = kit.rnd;
  const tex = canvasTex(512, Math.round((512 * h) / w), (g) => {
    const H = Math.round((512 * h) / w);
    const sky = g.createLinearGradient(0, 0, 0, H * 0.6);
    const warm = r() < 0.5;
    sky.addColorStop(0, warm ? '#c98a4a' : '#6f8aa8');
    sky.addColorStop(1, warm ? '#efd2a0' : '#d8dfe0');
    g.fillStyle = sky;
    g.fillRect(0, 0, 512, H);
    // Montes y mar
    const layers = ['#5b6b5a', '#41503f', '#2f3a2c'];
    layers.forEach((c, i) => {
      g.fillStyle = c;
      g.beginPath();
      g.moveTo(0, H);
      const base = H * (0.5 + i * 0.12);
      for (let x = 0; x <= 512; x += 16) g.lineTo(x, base - Math.sin(x / (60 + i * 30) + i * 2 + r() * 0.2) * (18 + i * 8) - r() * 6);
      g.lineTo(512, H);
      g.fill();
    });
    // Pinceladas
    for (let i = 0; i < 1500; i++) {
      g.strokeStyle = `rgba(${r() < 0.5 ? '255,240,210' : '20,20,10'},${0.05 + r() * 0.06})`;
      g.lineWidth = 2 + r() * 3;
      const x = r() * 512;
      const y = r() * H;
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x + 6 + r() * 10, y + (r() - 0.5) * 4);
      g.stroke();
    }
  });
  const P = new Parts();
  const frame = kit.era === 'modern' ? kit.plain('#1b1b1b', 0.5) : kit.plain('#a8822e', 0.35, 0.9);
  const f = kit.era === 'modern' ? 0.025 : 0.055;
  P.add(bx(w + 2 * f, f, 0.035), frame, 0, h / 2 + f / 2, 0);
  P.add(bx(w + 2 * f, f, 0.035), frame, 0, -h / 2 - f / 2, 0);
  P.add(bx(f, h, 0.035), frame, -w / 2 - f / 2, 0, 0);
  P.add(bx(f, h, 0.035), frame, w / 2 + f / 2, 0, 0);
  const g = P.build('cuadro');
  const canvas = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.6 }));
  canvas.position.z = 0.005;
  g.add(canvas);
  return g;
}

/** Noche tras el cristal: cielo oscuro y algunas ventanas encendidas enfrente. */
export function nightTexture(kit: Kit) {
  return canvasTex(256, 320, (g) => {
    const sky = g.createLinearGradient(0, 0, 0, 320);
    sky.addColorStop(0, '#060a14');
    sky.addColorStop(1, '#1a2438');
    g.fillStyle = sky;
    g.fillRect(0, 0, 256, 320);
    g.fillStyle = '#0b0f18';
    g.fillRect(0, 170, 256, 150);
    for (let i = 0; i < 14; i++) {
      g.fillStyle = kit.rnd() < 0.7 ? '#e8b860' : '#9fb6d8';
      g.globalAlpha = 0.5 + kit.rnd() * 0.5;
      g.fillRect(10 + kit.rnd() * 230, 185 + kit.rnd() * 120, 10, 14);
    }
    g.globalAlpha = 1;
    // Reflejo en el cristal
    const sh = g.createLinearGradient(0, 0, 256, 320);
    sh.addColorStop(0.3, 'rgba(255,255,255,0)');
    sh.addColorStop(0.45, 'rgba(255,255,255,0.08)');
    sh.addColorStop(0.6, 'rgba(255,255,255,0)');
    g.fillStyle = sh;
    g.fillRect(0, 0, 256, 320);
  });
}

/** Cortina con pliegues (onda en el plano), de `h` de alto colgando desde y = 0 hacia abajo. */
export function curtain(w: number, h: number) {
  const geo = new THREE.PlaneGeometry(w, h, 24, 1);
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) p.setZ(i, Math.sin((p.getX(i) / w) * Math.PI * 7) * 0.035 + 0.035);
  geo.computeVertexNormals();
  geo.translate(0, -h / 2, 0);
  return geo;
}

/** Acero cepillado (ascensor): vetas horizontales finas. */
export function brushedSteel(kit: Kit) {
  return canvasTex(512, 512, (g) => {
    g.fillStyle = '#b4b9bf';
    g.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 2600; i++) {
      const y = kit.rnd() * 512;
      const v = Math.floor(150 + kit.rnd() * 90);
      g.fillStyle = `rgba(${v},${v + 3},${v + 6},${0.18 + kit.rnd() * 0.25})`;
      g.fillRect(kit.rnd() * 512 - 100, y, 60 + kit.rnd() * 300, 1);
    }
  });
}

/** Papel pintado: damasco en 1929, geométrico en los 80. Se tiñe con el color de la pared. */
export function wallpaper(kit: Kit) {
  return canvasTex(256, 256, (g) => {
    g.fillStyle = '#ffffff';
    g.fillRect(0, 0, 256, 256);
    if (kit.era === '80s') {
      g.strokeStyle = 'rgba(60,40,20,0.35)';
      g.lineWidth = 10;
      for (let x = -256; x < 512; x += 64) {
        g.beginPath();
        g.moveTo(x, 0);
        g.lineTo(x + 128, 128);
        g.lineTo(x, 256);
        g.stroke();
      }
      g.fillStyle = 'rgba(120,60,20,0.18)';
      for (let x = 0; x < 256; x += 32) g.fillRect(x, 0, 6, 256);
      return;
    }
    // Damasco: medallones en tresbolillo y una raya fina
    g.fillStyle = 'rgba(70,50,30,0.22)';
    const motif = (cx: number, cy: number) => {
      g.beginPath();
      g.ellipse(cx, cy, 26, 44, 0, 0, Math.PI * 2);
      g.fill();
      g.beginPath();
      g.ellipse(cx, cy - 56, 8, 14, 0, 0, Math.PI * 2);
      g.ellipse(cx, cy + 56, 8, 14, 0, 0, Math.PI * 2);
      g.fill();
      for (const s of [-1, 1]) {
        g.beginPath();
        g.ellipse(cx + s * 34, cy, 10, 22, s * 0.5, 0, Math.PI * 2);
        g.fill();
      }
    };
    motif(64, 64);
    motif(192, 192);
    motif(192, -64);
    motif(64, 320);
    motif(-64, 192);
    motif(320, 64);
    g.fillStyle = 'rgba(70,50,30,0.12)';
    g.fillRect(126, 0, 4, 256);
    g.fillRect(254, 0, 2, 256);
  });
}

// ——— Lo que suena (fase 43) ———

/** Esfera del reloj: números romanos en las épocas antiguas, rayas en las modernas. */
function clockFace(era: Era) {
  const old = era === 'old' || era === 'rustic';
  return canvasTex(512, 512, (g) => {
    const c = 256;
    const face = g.createRadialGradient(c, c, 40, c, c, 256);
    face.addColorStop(0, old ? '#f1e6cc' : '#fbfaf6');
    face.addColorStop(1, old ? '#d9c79f' : '#ecebe6');
    g.fillStyle = face;
    g.fillRect(0, 0, 512, 512);
    g.fillStyle = old ? '#2a1d12' : '#16171a';
    g.strokeStyle = g.fillStyle;
    for (let i = 0; i < 60; i++) {
      const a = (i / 60) * Math.PI * 2;
      const big = i % 5 === 0;
      const r0 = big ? (old ? 214 : 196) : 222;
      g.lineWidth = big ? (old ? 5 : 11) : 3;
      g.beginPath();
      g.moveTo(c + Math.sin(a) * r0, c - Math.cos(a) * r0);
      g.lineTo(c + Math.sin(a) * 236, c - Math.cos(a) * 236);
      g.stroke();
    }
    if (old) {
      const R = ['XII', 'I', 'II', 'III', 'IIII', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'];
      g.font = 'bold 44px Georgia, "Times New Roman", serif';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      R.forEach((t, i) => {
        const a = (i / 12) * Math.PI * 2;
        g.save();
        g.translate(c + Math.sin(a) * 170, c - Math.cos(a) * 170);
        g.rotate(a);
        g.fillText(t, 0, 0);
        g.restore();
      });
      if (era === 'old') {
        g.font = 'italic 22px Georgia, serif';
        g.fillText('Barcelona', c, c + 82);
      }
    } else {
      g.font = '600 30px Helvetica, Arial, sans-serif';
      g.textAlign = 'center';
      g.fillText('QUARTZ', c, c + 96);
    }
  });
}

/**
 * Reloj de pared de 30 cm, mirando a +z. Las agujas van sueltas (`aguja-h`, `aguja-m`, `aguja-s`) para que el
 * visor las mueva con cada tic que suena.
 */
export function wallClock(kit: Kit): THREE.Group {
  const old = kit.era === 'old' || kit.era === 'rustic';
  const R = 0.15;
  const P = new Parts();
  const rim = old ? kit.darkWood() : kit.era === '80s' ? kit.plain('#4a3524', 0.5) : kit.plain('#1c1d20', 0.4, 0.2);
  P.add(new THREE.TorusGeometry(R - 0.012, 0.016, 10, 48), rim, 0, 0, 0.028);
  P.add(cyl(R, R, 0.03, 48), rim, 0, 0, 0.015, [Math.PI / 2, 0, 0]);
  if (old) P.add(new THREE.TorusGeometry(R - 0.03, 0.005, 8, 48), kit.metal(), 0, 0, 0.034);
  const g = P.build('reloj');
  const face = new THREE.Mesh(new THREE.CircleGeometry(R - 0.024, 48), new THREE.MeshStandardMaterial({ map: clockFace(kit.era), roughness: 0.5 }));
  face.position.z = 0.031;
  g.add(face);
  const ink = new THREE.MeshStandardMaterial({ color: old ? '#20160e' : '#121316', roughness: 0.45, metalness: old ? 0.4 : 0.1 });
  const red = new THREE.MeshStandardMaterial({ color: old ? '#20160e' : '#c22a1e', roughness: 0.45 });
  const hand = (name: string, len: number, w: number, tail: number, z: number, m: THREE.Material) => {
    const pivot = new THREE.Group();
    pivot.name = name;
    pivot.position.z = z;
    const blade = new THREE.Mesh(new THREE.BoxGeometry(w, len + tail, 0.003), m);
    blade.position.y = (len - tail) / 2;
    pivot.add(blade);
    g.add(pivot);
  };
  hand('aguja-h', R * 0.52, 0.011, 0.018, 0.036, ink);
  hand('aguja-m', R * 0.76, 0.007, 0.022, 0.04, ink);
  hand('aguja-s', R * 0.82, 0.0025, 0.032, 0.044, red);
  const cap = new THREE.Mesh(cyl(0.008, 0.008, 0.012, 16), old ? kit.metal() : ink);
  cap.rotation.x = Math.PI / 2;
  cap.position.z = 0.046;
  g.add(cap);
  g.userData.clock = true;
  return g;
}

/** Llamas tras el cristal de la estufa. */
function fireTexture() {
  return canvasTex(256, 192, (g) => {
    // El hogar por dentro: ladrillo refractario ennegrecido, más claro abajo por el resplandor
    const back = g.createLinearGradient(0, 0, 0, 192);
    back.addColorStop(0, '#0b0503');
    back.addColorStop(0.6, '#2a0e05');
    back.addColorStop(1, '#5a1a06');
    g.fillStyle = back;
    g.fillRect(0, 0, 256, 192);
    // Lecho de brasas
    const bed = g.createRadialGradient(128, 186, 6, 128, 186, 120);
    bed.addColorStop(0, '#ffb347');
    bed.addColorStop(0.3, '#e0520f');
    bed.addColorStop(0.7, 'rgba(120,24,4,0.6)');
    bed.addColorStop(1, 'rgba(40,8,2,0)');
    g.fillStyle = bed;
    g.fillRect(0, 100, 256, 92);
    // Lenguas de fuego (se suman: el centro de cada una, casi blanco)
    g.globalCompositeOperation = 'lighter';
    const tongue = (x: number, h: number, w: number, lean: number, a: number) => {
      const f = g.createLinearGradient(x, 172, x + lean, 172 - h);
      f.addColorStop(0, `rgba(255,214,120,${a})`);
      f.addColorStop(0.35, `rgba(255,140,30,${a * 0.85})`);
      f.addColorStop(0.75, `rgba(200,50,8,${a * 0.45})`);
      f.addColorStop(1, 'rgba(120,20,0,0)');
      g.fillStyle = f;
      g.beginPath();
      g.moveTo(x - w, 172);
      g.bezierCurveTo(x - w * 0.9, 172 - h * 0.45, x + lean - w * 0.25, 172 - h * 0.7, x + lean, 172 - h);
      g.bezierCurveTo(x + lean + w * 0.2, 172 - h * 0.65, x + w * 0.9, 172 - h * 0.4, x + w, 172);
      g.fill();
    };
    for (let i = 0; i < 7; i++) {
      const x = 52 + i * 26 + Math.sin(i * 7.3) * 7;
      tongue(x, 60 + Math.abs(Math.sin(i * 3.1)) * 80, 15 + (i % 3) * 3, Math.sin(i * 2.3) * 14, 0.75);
    }
    for (let i = 0; i < 5; i++) tongue(70 + i * 30, 30 + (i % 2) * 18, 9, Math.sin(i * 1.7) * 6, 0.9);
    g.globalCompositeOperation = 'source-over';
    // Dos troncos cruzados, con la corteza tostada y el borde al rojo
    const log = (x0: number, y0: number, x1: number, y1: number) => {
      g.lineCap = 'round';
      g.strokeStyle = '#1a0c06';
      g.lineWidth = 17;
      g.beginPath();
      g.moveTo(x0, y0);
      g.lineTo(x1, y1);
      g.stroke();
      g.strokeStyle = 'rgba(255,110,30,0.55)';
      g.lineWidth = 2.5;
      g.beginPath();
      g.moveTo(x0, y0 + 7);
      g.lineTo(x1, y1 + 7);
      g.stroke();
    };
    log(34, 178, 200, 164);
    log(84, 162, 226, 180);
    // Ascuas sueltas
    for (let i = 0; i < 46; i++) {
      g.fillStyle = i % 3 ? '#ff7a1a' : '#ffd08a';
      g.fillRect(26 + ((i * 37) % 206), 180 + ((i * 13) % 10), 2 + (i % 2), 2);
    }
  });
}

/**
 * Estufa de leña de hierro colado (casas de piedra y el refugio): 50 × 42 cm, con el cristal encendido y el tubo
 * hasta el techo. Mira a +z; la trasera, a 21 cm del centro. Las llamas (`llamas`) titilan en el visor.
 */
export function woodStove(kit: Kit, ceiling: number): Built {
  const P = new Parts();
  const iron = kit.plain('#24221f', 0.62, 0.55);
  const brass = kit.metal();
  const W = 0.5;
  const D = 0.42;
  const y0 = 0.14;
  const H = 0.58;
  P.add(rb(W, H, D, 0.02), iron, 0, y0 + H / 2, 0);
  P.add(rb(W + 0.04, 0.03, D + 0.04, 0.008), iron, 0, y0 + H + 0.015, 0);
  P.add(rb(W + 0.02, 0.025, D + 0.02, 0.006), iron, 0, y0 - 0.0125, 0);
  for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]] as const) P.add(cyl(0.018, 0.026, y0, 10), iron, x * (W / 2 - 0.04), y0 / 2, z * (D / 2 - 0.04));
  // Puerta con su marco, bisagras y la maneta
  P.add(rb(0.36, 0.34, 0.02, 0.006), iron, 0, y0 + 0.33, D / 2 + 0.008);
  P.add(cyl(0.01, 0.01, 0.07, 10), brass, 0.21, y0 + 0.33, D / 2 + 0.03, [0, 0, Math.PI / 2]);
  for (const y of [0.22, 0.44]) P.add(cyl(0.008, 0.008, 0.04, 8), iron, -0.19, y0 + y, D / 2 + 0.012);
  // Cajón de la ceniza
  P.add(rb(0.3, 0.06, 0.015, 0.004), iron, 0, y0 + 0.07, D / 2 + 0.004);
  P.add(cyl(0.007, 0.007, 0.06, 8), brass, 0, y0 + 0.07, D / 2 + 0.018, [0, 0, Math.PI / 2]);
  // Tubo: sube del techo de la estufa hasta el techo de la habitación, con su collarín
  const top = y0 + H + 0.03;
  P.add(cyl(0.066, 0.066, ceiling - top, 20), iron, 0, (top + ceiling) / 2, -0.06);
  P.add(cyl(0.08, 0.08, 0.04, 20), iron, 0, top + 0.02, -0.06);
  P.add(cyl(0.075, 0.075, 0.02, 20), iron, 0, top + 0.9, -0.06);
  const g = P.build('estufa');
  const ft = fireTexture();
  const fire = new THREE.Mesh(
    new THREE.PlaneGeometry(0.26, 0.22),
    new THREE.MeshStandardMaterial({ map: ft, emissive: '#ffffff', emissiveMap: ft, emissiveIntensity: 0.8, roughness: 0.15, metalness: 0.2 }),
  );
  fire.name = 'llamas';
  fire.position.set(0, y0 + 0.33, D / 2 + 0.019);
  g.add(fire);
  g.userData.stove = true;
  return { g, shadows: [{ x: 0, z: 0, w: W + 0.06, d: D + 0.06, a: 0.55, blur: 0.08 }] };
}
