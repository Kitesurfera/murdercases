// Escena del crimen en 3D, generada en el móvil y exportada a GLB.
// model-viewer la abre en AR Quick Look (iPhone, convierte a USDZ al vuelo), WebXR (Android) o en 3D.
// Hay una sola habitación, a tamaño real (fase 37A): suelo de tarima, baldosa o moqueta con fotos de verdad,
// paredes de yeso o papel pintado, rodapié, puerta, ventana con cortinas, cuadro y muebles con detalle, todo
// vestido según la época del caso. La maqueta de mesa es esa misma habitación a escala, sobre una peana.
import * as THREE from 'three';
import { GLTFExporter } from 'three/examples/jsm/exporters/GLTFExporter.js';
import { rng } from '../game/rng';
import type { Ambience, BloodSpec, DioramaSpec, TrajectorySpec } from '../game/types';
import { bloodLayout, convergence } from '../game/blood';
import { trajectoryLayout } from '../game/ballistics';
import { REAL_SIZE, WALL_T, bodyPoint, roomLayout, type PlacedProp, type RoomLayout } from '../game/roomLayout';
import type { PlaceRef } from '../game/places';
import { loadScene, placeMaker } from './places';
import type { PlaceCtx, PlaceOut, PlaceView } from './places/common';
import type { Era, SceneInfo } from './era';
import { type Bleed, FEET_X, HEAD_X, type VictimPerson, buildVictim } from './figure';
import { type Found, type FloorMark, drawMark, placeEvidence } from './evidence3d';
import { type Pool, poolMesh, poolOf } from './pool';
import { Kit, Parts, brushedSteel, bx, canvasTex, curtain, cyl, floorLamp, furniture, mix, nightstand, picture, rb, rug, softShadow, wallClock, wallpaper, woodStove, type Shadow } from './furniture';
import { type Sky, type SkyIn, type SkyLightKind, skyOf } from './sky';
import { type SoundPlan, soundPlan } from './soundPlan';
import { TEX_TILE, type TexImages, type TexKey } from './textures';
import { windowTexture } from './windowView';
import { type RoomDoor, openSide } from './recon';

/** El suelo de cada habitación montada sin el charco ni las marcas del crimen (se pinta solo si hace falta). */
const cleanFloor = new WeakMap<THREE.Object3D, () => THREE.Texture>();

/** Para la reconstrucción (fase 46B): el suelo de antes del crimen. */
export function floorBefore(room: THREE.Object3D): THREE.Texture | null {
  return cleanFloor.get(room)?.() ?? null;
}

/** Lado de la maqueta de mesa, en metros. */
const SIZE = 0.5;

const pngTex = (w: number, h: number, draw: (g: CanvasRenderingContext2D) => void) => canvasTex(w, h, draw, false);

const mat = (color: string, extra: Partial<THREE.MeshStandardMaterialParameters> = {}) =>
  new THREE.MeshStandardMaterial({ color, roughness: 0.85, metalness: 0.05, ...extra });

function box(w: number, h: number, d: number, m: THREE.Material, x: number, y: number, z: number) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
  mesh.position.set(x, y, z);
  return mesh;
}

export interface SceneOpts {
  era?: Era;
  /** Texturas fotográficas ya cargadas (sin ellas, colores lisos). */
  tex?: TexImages;
  /** Lado del lienzo del suelo: 2048 px a tamaño real, la mitad en la maqueta de mesa (pesa 4 veces menos). */
  floorPx?: number;
  /** La víctima (su ropa y su pelo salen de su retrato) y dónde sangró. */
  victim?: VictimPerson;
  bleed?: Bleed;
  /** Pruebas que la científica ya ha encontrado: cada una junto a su marcador numerado. */
  evidence?: Found[];
  /** El ambiente del caso: decide lo que se oye (y si hay reloj de pared o estufa). */
  ambience?: Ambience;
  /** El lugar propio del crimen (fase 52). Tiene que estar cargado (loadScene); si no, la habitación de siempre. */
  place?: PlaceRef;
  /** La hora del crimen y el paisaje: lo que se ve por la ventana y la luz que entra (fase 44). */
  sky?: SkyIn;
}

/** Lo que la habitación deja en `userData.sky` para el visor: la luz que entra por la ventana y por dónde. */
export interface RoomSky {
  light: { kind: SkyLightKind; color: string; power: number; elev: number; az: number };
  /** El hueco de la ventana: centro (en la cara de dentro de la pared), normal hacia dentro, ancho y alto. */
  win?: { c: [number, number, number]; n: [number, number, number]; w: number; h: number };
  /** Sol por encima del horizonte (de día la habitación tiene más claridad). */
  day: boolean;
  rain: boolean;
  snow: boolean;
}

/** Punto de la habitación (en metros, coordenadas de la escena) de donde sale un sonido. */
export type SoundSpots = Partial<Record<'window' | 'door' | 'clock' | 'stove' | 'ceiling' | 'room', [number, number, number]>>;

/** Lo que la habitación deja en `userData.sound` para el visor (sceneSound.ts). */
export interface RoomSound {
  plan: SoundPlan;
  spots: SoundSpots;
  /** No hay ventana: lo de fuera llega a través de la pared. */
  blind?: boolean;
}

function tentTexture(n: number) {
  return pngTex(128, 128, (g) => {
    g.fillStyle = '#f2c230';
    g.fillRect(0, 0, 128, 128);
    g.fillStyle = '#111';
    g.font = 'bold 92px sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(String(n), 64, 70);
  });
}

/** Cinta policial con el número del precinto (va por fuera de la pared del fondo). */
function sealTexture(seal: string) {
  return pngTex(1024, 128, (g) => {
    for (let x = -128; x < 1024; x += 64) {
      g.fillStyle = (x / 64) % 2 === 0 ? '#f2c230' : '#111';
      g.beginPath();
      g.moveTo(x, 128);
      g.lineTo(x + 64, 0);
      g.lineTo(x + 128, 0);
      g.lineTo(x + 64, 128);
      g.fill();
    }
    g.fillStyle = '#fff';
    g.fillRect(300, 14, 424, 100);
    g.strokeStyle = '#111';
    g.lineWidth = 6;
    g.strokeRect(300, 14, 424, 100);
    g.fillStyle = '#111';
    // Código de barras decorativo
    let bx = 340;
    for (let i = 0; bx < 690; i++) {
      const w = 3 + ((i * 7 + seal.charCodeAt(i % seal.length)) % 4) * 2;
      g.fillRect(bx, 22, w, 26);
      bx += w + 4;
    }
    g.textAlign = 'center';
    g.font = 'bold 64px monospace';
    g.fillText(seal.split('').join(' '), 512, 104);
  });
}

function plateTexture(text: string, lit = false) {
  return pngTex(256, 128, (g) => {
    if (lit) {
      // Display de la botonera del ascensor: dígitos rojos sobre negro
      g.fillStyle = '#0b0b0c';
      g.fillRect(0, 0, 256, 128);
      g.fillStyle = '#ff3b2f';
      g.shadowColor = '#ff2a1a';
      g.shadowBlur = 12;
      g.font = 'bold 86px monospace';
    } else {
      // Placa de latón grabada
      const grad = g.createLinearGradient(0, 0, 256, 128);
      grad.addColorStop(0, '#e2cc8e');
      grad.addColorStop(0.5, '#c9ad66');
      grad.addColorStop(1, '#b0914c');
      g.fillStyle = grad;
      g.fillRect(0, 0, 256, 128);
      g.strokeStyle = '#6b5a2f';
      g.lineWidth = 8;
      g.strokeRect(6, 6, 244, 116);
      for (const [x, y] of [[18, 18], [238, 18], [18, 110], [238, 110]]) {
        g.fillStyle = '#7a6532';
        g.beginPath();
        g.arc(x, y, 5, 0, Math.PI * 2);
        g.fill();
      }
      g.fillStyle = '#2b2410';
      g.font = 'bold 78px serif';
    }
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(text, 128, 68);
  });
}

function addTent(group: THREE.Group, n: number, x: number, z: number, rot: number) {
  const m = new THREE.MeshStandardMaterial({ map: tentTexture(n), roughness: 0.6 });
  const yellow = mat('#f2c230');
  const t = new THREE.Group();
  for (const side of [-1, 1]) {
    const card = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.018, 0.0015), [yellow, yellow, yellow, yellow, m, m]);
    card.position.set(0, 0.008, side * 0.0035);
    card.rotation.x = side * 0.35;
    t.add(card);
  }
  t.position.set(x, 0, z);
  t.rotation.y = rot;
  group.add(t);
}

// ——— Suelo ———

/** Qué suelo pide el color del caso: madera si es cálido, baldosa si es claro, moqueta si es oscuro y frío. */
function floorKind(spec: DioramaSpec, era: Era): TexKey {
  if (spec.kind === 'elevator') return 'tiles';
  const hsl = { h: 0, s: 0, l: 0 };
  new THREE.Color(spec.palette[0]).getHSL(hsl, THREE.SRGBColorSpace);
  if (hsl.l > 0.68) return 'tiles';
  if (hsl.h > 0.02 && hsl.h < 0.14 && hsl.s > 0.12) return era === 'old' ? 'parquet' : 'woodFloor';
  if (hsl.l > 0.45) return 'tiles';
  return era === '80s' ? 'linoleum' : 'carpet';
}

/** Aclara un color para teñir una textura en gris (su media es ~0,82): el resultado queda en el tono del caso. */
function tint(c: string, k = 1 / 0.82) {
  const col = new THREE.Color(c);
  col.r = Math.min(1, col.r * k);
  col.g = Math.min(1, col.g * k);
  col.b = Math.min(1, col.b * k);
  return '#' + col.getHexString();
}

/** Sombra de contacto ya colocada en la habitación (centro, giro y huella). */
interface FloorShadow extends Shadow {
  rot: number;
}

/**
 * Suelo pintado en un lienzo: la foto del suelo repetida a su tamaño real y teñida con el color del caso;
 * encima, la penumbra junto a las paredes, las sombras de contacto de cada mueble y del cuerpo (horneadas,
 * para que se vean también en AR Quick Look), el charco de sangre y el testigo métrico de la científica.
 */
function floorTexture(spec: DioramaSpec, color: string, L: RoomLayout, kit: Kit, key: TexKey, shadows: FloorShadow[], px: number, pool: Pool | null, marks: FloorMark[] = []) {
  const { size, half, body } = L;
  const s = px / size;
  const P = (m: number) => (m + half) * s;
  return canvasTex(px, px, (g) => {
    const img = kit.tex[key];
    g.fillStyle = tint(color, img ? 1 / 0.82 : 1);
    g.fillRect(0, 0, px, px);
    if (img) {
      g.globalCompositeOperation = 'multiply';
      const t = TEX_TILE[key] * s;
      for (let y = 0; y < px; y += t) for (let x = 0; x < px; x += t) g.drawImage(img, x, y, t + 0.5, t + 0.5);
      g.globalCompositeOperation = 'source-over';
    } else {
      g.strokeStyle = 'rgba(0,0,0,0.18)';
      g.lineWidth = 3;
      const step = spec.kind === 'elevator' ? 0.3 : 0.15;
      for (let i = 0; i < size; i += step) {
        g.beginPath();
        g.moveTo(0, i * s);
        g.lineTo(px, i * s);
        g.stroke();
      }
    }
    // Penumbra junto a las paredes (fondo e izquierda; el ascensor también la derecha)
    const edge = (x0: number, y0: number, x1: number, y1: number, rx: number, ry: number, rw: number, rh: number) => {
      const grad = g.createLinearGradient(x0, y0, x1, y1);
      grad.addColorStop(0, 'rgba(10,8,6,0.42)');
      grad.addColorStop(1, 'rgba(10,8,6,0)');
      g.fillStyle = grad;
      g.fillRect(rx, ry, rw, rh);
    };
    const w0 = P(-half + WALL_T);
    const fade = 0.22 * s;
    edge(0, w0, 0, w0 + fade, 0, 0, px, w0 + fade);
    edge(w0, 0, w0 + fade, 0, 0, 0, w0 + fade, px);
    if (spec.kind === 'elevator') edge(P(half - WALL_T), 0, P(half - WALL_T) - fade, 0, P(half - WALL_T) - fade, 0, px, px);
    // Sombras de contacto de los muebles
    for (const sh of shadows) {
      softShadow(
        g,
        sh.blur * s,
        sh.a,
        () => {
          g.translate(P(sh.x), P(sh.z));
          g.rotate(-sh.rot);
        },
        () => (sh.round ? g.ellipse(0, 0, (sh.w / 2) * s, (sh.d / 2) * s, 0, 0, Math.PI * 2) : g.rect((-sh.w / 2) * s, (-sh.d / 2) * s, sh.w * s, sh.d * s)),
      );
    }
    // Sombra del cuerpo, pegado al suelo
    const head = bodyPoint(body, HEAD_X + 0.08);
    const feet = bodyPoint(body, FEET_X - 0.08);
    softShadow(
      g,
      0.06 * s,
      0.55,
      () => {},
      () => {
        const ang = Math.atan2(feet.z - head.z, feet.x - head.x);
        const len = Math.hypot(feet.x - head.x, feet.z - head.z);
        g.translate(P(head.x), P(head.z));
        g.rotate(ang);
        g.ellipse(len / 2 * s, 0, (len / 2 + 0.1) * s, 0.2 * s, 0, 0, Math.PI * 2);
      },
    );
    // Rastros pintados en el suelo: gotas de sangre, pisadas, surcos de arrastre (pruebas encontradas).
    for (const m of marks) drawMark(g, m, P, s);
    // Charco: el borde ya seco, un poco más ancho que la sangre húmeda (que es una malla brillante aparte).
    if (pool) {
      g.save();
      g.fillStyle = 'rgba(58,6,10,0.9)';
      g.beginPath();
      pool.pts.forEach(([x, z], i) => {
        const [ex, ez] = [pool.x + (x - pool.x) * 1.07, pool.z + (z - pool.z) * 1.07];
        if (i) g.lineTo(P(ex), P(ez));
        else g.moveTo(P(ex), P(ez));
      });
      g.closePath();
      g.fill();
      g.restore();
    }
    // Junto al cuerpo, el testigo métrico en L de las fotos de la científica (tramos de 5 cm, blanco y negro).
    // Sin silueta de tiza (fase 36, realismo): la policía no la dibuja y el cuerpo sigue en la escena.
    const sc = pool ? scaleSpot(L, pool) : bodyPoint(body, -0.35, 0.34);
    g.save();
    g.translate(P(sc.x), P(sc.z));
    g.rotate(-body.rot);
    const seg = 0.05 * s;
    const th = 0.016 * s;
    for (let i = 0; i < 6; i++) {
      g.fillStyle = i % 2 ? '#f4f1e8' : '#151515';
      g.fillRect(i * seg, 0, seg, th);
      g.fillRect(0, -i * seg - seg, th, seg);
    }
    g.strokeStyle = 'rgba(20,20,20,0.9)';
    g.lineWidth = Math.max(1, 0.003 * s);
    g.strokeRect(0, 0, 6 * seg, th);
    g.strokeRect(0, -6 * seg, th, 6 * seg);
    g.restore();
  });
}

// ——— Sangre bajo la víctima ———

/** El testigo métrico, al borde del charco y por fuera del cuerpo. */
function scaleSpot(L: RoomLayout, pool: Pool) {
  const loc = (() => {
    const dx = pool.x - L.body.x;
    const dz = pool.z - L.body.z;
    const c = Math.cos(L.body.rot);
    const sn = Math.sin(L.body.rot);
    return { lx: dx * c - dz * sn, lz: dx * sn + dz * c };
  })();
  const side = loc.lz >= 0 ? 1 : -1;
  return bodyPoint(L.body, loc.lx - 0.12, loc.lz + side * 0.32);
}

// ——— Huecos libres en paredes y suelo ———

type Rect = [number, number, number, number];
type Iv = [number, number];

/** Rectángulo local de un mueble (lx, lz = centro; w, d) llevado a la habitación. */
function worldRect(pl: { x: number; z: number; rot: number }, lx: number, lz: number, w: number, d: number): Rect {
  const cs = [
    [lx - w / 2, lz - d / 2],
    [lx + w / 2, lz - d / 2],
    [lx - w / 2, lz + d / 2],
    [lx + w / 2, lz + d / 2],
  ].map(([a, b]) => bodyPoint(pl, a, b));
  const xs = cs.map((c) => c.x);
  const zs = cs.map((c) => c.z);
  return [Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs)];
}

const overlap = (a: Rect, b: Rect, m = 0) => a[0] < b[1] + m && a[1] > b[0] - m && a[2] < b[3] + m && a[3] > b[2] - m;
const rectDist = (r: Rect, x: number, z: number) => Math.hypot(Math.max(r[0] - x, 0, x - r[1]), Math.max(r[2] - z, 0, z - r[3]));

/** Lo que ocupa el suelo: muebles, cuerpo, marcadores y, si los hay, manchas y tirador. */
class Floor {
  rects: Rect[] = [];
  pts: { x: number; z: number; r: number }[] = [];
  constructor(private L: RoomLayout) {
    this.rects = L.props.map((p) => p.rect);
    // El cuerpo (de la cabeza a los pies, con el charco y el testigo al lado)
    for (let t = 0; t <= 1.0001; t += 0.1) this.pts.push({ x: L.head.x + (L.feet.x - L.head.x) * t, z: L.head.z + (L.feet.z - L.head.z) * t, r: 0.5 });
    for (const tp of L.tents) this.pts.push({ ...tp, r: 0.25 });
  }
  free(r: Rect, ignore?: Rect) {
    const lo = -this.L.half + WALL_T + 0.01;
    const hi = this.L.half - 0.03;
    if (r[0] < lo || r[2] < lo || r[1] > hi || r[3] > hi) return false;
    if (this.rects.some((o) => o !== ignore && overlap(r, o, 0.02))) return false;
    return this.pts.every((p) => rectDist(r, p.x, p.z) >= p.r);
  }
}

/** Ocupación de una pared a lo largo (m): qué tramos no admiten puerta, ventana o cuadro. */
interface WallUse {
  all: Iv[]; // nada encima (placa, orificios, rastros, otra puerta…)
  floor: Iv[]; // muebles delante (impiden puerta)
  tall: Iv[]; // muebles altos (impiden ventana y cuadro)
}

function freeSpot(busy: Iv[], lo: number, hi: number, w: number, prefer: number): number | null {
  let best: number | null = null;
  for (let c = lo + w / 2; c <= hi - w / 2 + 1e-6; c += 0.05) {
    if (busy.some(([a, b]) => c - w / 2 < b && c + w / 2 > a)) continue;
    if (best === null || Math.abs(c - prefer) < Math.abs(best - prefer)) best = c;
  }
  return best;
}

// ——— Construcción ———

/**
 * Construye la escena a tamaño real (en metros; el origen es el centro del suelo).
 * La distribución sale de game/roomLayout.ts: el cuerpo, los muebles y los marcadores caen siempre en el mismo sitio.
 */
export function buildRoom(spec: DioramaSpec, blood?: BloodSpec, gun?: TrajectorySpec, opts: SceneOpts = {}): THREE.Group {
  const L = roomLayout(spec);
  const maker = spec.kind === 'elevator' ? undefined : placeMaker(opts.place);
  const era = (typeof maker?.era === 'object' ? maker.era[opts.place!.v] : maker?.era) ?? opts.era ?? 'modern';
  // La decoración tiene su propio azar: no toca la secuencia de la distribución.
  const deco = rng((spec.seed * 2654435761) ^ 0x37a);
  const [, wallC, accent] = spec.palette;
  const kit = new Kit(era, accent, opts.tex ?? {}, deco.next);
  const root = new THREE.Group();
  root.name = 'escena';
  const { size, half, wallH, body } = L;
  const t = WALL_T;
  const inner = half - t;
  const elevator = spec.kind === 'elevator';
  const shadows: FloorShadow[] = [];
  const floor = new Floor(L);
  const shell = new Parts();
  // Lo que se oye (fase 43) y desde dónde: lo anota la habitación según va poniendo puerta, ventana y demás.
  const plan = soundPlan({ ambience: opts.ambience, era: opts.era ?? 'modern', kind: spec.kind, seed: spec.seed, place: maker ? opts.place : undefined });
  // El cielo de la hora del crimen (fase 44): la ventana es un hueco en la pared y por él entra la luz.
  let sky = skyOf(opts.sky, opts.ambience, spec.seed);
  // Por la ventanilla del tren no se ve una calle
  if (maker?.view && sky.view === 'city') sky = { ...sky, view: maker.view };
  const holes: { wall: 'back' | 'left'; u0: number; u1: number; y0: number; y1: number }[] = [];
  let win: RoomSky['win'];
  const spots: SoundSpots = { room: [0, 1.4, 0], ceiling: [0, wallH + 0.4, 0] };
  /** Lo que cuelga de las paredes y se puede cambiar de sitio (el cuadro y el reloj), por si estorba a la estufa. */
  const decor: { wall: 'back' | 'left'; iv: Iv; obj: THREE.Object3D; y: number; w: number; depth: number; clock?: boolean }[] = [];

  // Lo que ya está en las paredes por la sangre o los disparos (para no taparlo con una puerta o un cuadro).
  const use: Record<'back' | 'left', WallUse> = { back: { all: [], floor: [], tall: [] }, left: { all: [], floor: [], tall: [] } };
  const blay = blood ? bloodLayout(spec, blood) : null;
  const glay = gun ? trajectoryLayout(spec, gun) : null;
  if (glay?.glass) {
    const gl = glay.glass;
    holes.push({ wall: 'back', u0: gl.u - gl.w / 2, u1: gl.u + gl.w / 2, y0: gl.y0, y1: gl.y0 + gl.h });
    win = { c: [gl.u, gl.y0 + gl.h / 2, -inner], n: [0, 0, 1], w: gl.w, h: gl.h };
  }
  if (blay) {
    const pts = [...blay.stains, ...blay.spatter];
    if (pts.length) floor.rects.push([Math.min(...pts.map((p) => p.x)) - 0.1, Math.max(...pts.map((p) => p.x)) + 0.1, Math.min(...pts.map((p) => p.z)) - 0.1, Math.max(...pts.map((p) => p.z)) + 0.1]);
    const c = convergence(blay.stains);
    floor.pts.push({ x: c.x, z: c.z, r: 0.3 });
    const us = blay.castoff.trails.flat().map((d) => d.u);
    if (us.length) {
      const [u0, u1] = [Math.min(...us) - 0.15, Math.max(...us) + 0.15];
      if (blay.castoff.wall === 'back') use.back.all.push([u0, u1]);
      if (blay.castoff.wall === 'left') use.left.all.push([-u1, -u0]);
    }
  }
  if (glay) {
    floor.pts.push({ x: glay.shooter.x, z: glay.shooter.z, r: 0.35 });
    for (const h of glay.holes) {
      if (h.wall === 'back') use.back.all.push([h.x - 0.3, h.x + 0.3]);
      else use.left.all.push([h.z - 0.3, h.z + 0.3]);
    }
    if (glay.glass) use.back.all.push([glay.glass.u - glay.glass.w / 2 - 0.2, glay.glass.u + glay.glass.w / 2 + 0.2]);
  }
  // La placa del número va donde dice la distribución, salvo que caiga encima de la ventana rota de la balística.
  let plateX = L.plateX ?? 0;
  if (glay?.glass && Math.abs(plateX - glay.glass.u) < glay.glass.w / 2 + 0.3) {
    const g = glay.glass;
    const busy: Iv[] = [[g.u - g.w / 2 - 0.12, g.u + g.w / 2 + 0.12], ...glay.holes.filter((h) => h.wall === 'back' && Math.abs(h.y - 1.65) < 0.3).map((h) => [h.x - 0.3, h.x + 0.3] as Iv)];
    plateX = freeSpot(busy, -inner + 0.1, inner - 0.1, 0.5, plateX) ?? plateX;
  }
  if (L.plateX !== undefined) use.back.all.push([plateX - 0.35, plateX + 0.35]);
  const TALL: Record<string, boolean> = { shelf: true };
  for (const p of L.props) {
    const [x0, x1, z0, z1] = p.rect;
    if (z0 < -inner + 0.2) {
      use.back.floor.push([x0 - 0.05, x1 + 0.05]);
      if (TALL[p.p]) use.back.tall.push([x0 - 0.05, x1 + 0.05]);
    }
    if (x0 < -inner + 0.2) {
      use.left.floor.push([z0 - 0.05, z1 + 0.05]);
      if (TALL[p.p]) use.left.tall.push([z0 - 0.05, z1 + 0.05]);
    }
  }

  // Suelo
  let fkey = floorKind(spec, era);
  let floorC = spec.palette[0];
  let floorR = fkey === 'carpet' ? 0.98 : fkey === 'tiles' ? 0.45 : 0.6;

  // El lugar propio del crimen (fase 52): sus paredes y lo que lo rodea, en vez de las de una habitación cualquiera.
  let ctx: PlaceCtx | null = null;
  let out: PlaceOut | null = null;
  if (maker && opts.place) {
    ctx = {
      kit,
      L,
      v: opts.place.v,
      seed: spec.seed,
      sky,
      era,
      glass: glay?.glass ? { u: glay.glass.u, w: glay.glass.w, y0: glay.glass.y0, h: glay.glass.h } : undefined,
      holes: (glay?.holes ?? []).map((h) => ({ wall: h.wall, u: h.wall === 'back' ? h.x : h.z, y: h.y })),
      cast: blay && blay.castoff.trails.some((x) => x.length) ? blay.castoff.wall : undefined,
    };
    const fl = maker.floor(ctx);
    [fkey, floorC, floorR] = [fl.key, fl.color, fl.rough];
    out = maker.make(ctx);
    root.add(out.shell, ...out.extra);
    if (out.inside) {
      out.inside.visible = false;
      out.inside.userData.inside = true;
      out.inside.traverse((o) => (o.userData.noShadow = true));
      root.add(out.inside);
    }
    root.userData.door = out.door;
    root.userData.place = { lamp: out.lamp, lights: out.lights, env: out.env, view: out.view, bounds: out.bounds, open: out.open, wet: out.wet, fall: out.fall } satisfies PlaceView;
    spots.door = out.sounds.door ?? [0, 1.2, half + 0.7];
    spots.window = out.sounds.window ?? [0, 1.6, -half - 0.4];
    if (out.win) win = out.win;
    if (L.plateX !== undefined) {
      const plate = new THREE.Mesh(new THREE.PlaneGeometry(0.4, 0.2), new THREE.MeshStandardMaterial({ map: plateTexture(spec.plate), roughness: 0.35, metalness: 0.6 }));
      plate.name = 'placa';
      plate.position.set(out.plate[0], out.plate[1], -inner + 0.024);
      root.add(plate);
      const P = new Parts();
      P.add(rb(0.44, 0.24, 0.02, 0.004), kit.darkWood(), out.plate[0], out.plate[1], -inner + 0.012);
      root.add(P.build('tablilla'));
    }
  } else {
    // Paredes
    let wallM: THREE.MeshStandardMaterial;
    if (elevator) {
      const steel = brushedSteel(kit);
      steel.wrapS = steel.wrapT = THREE.RepeatWrapping;
      wallM = kit.mat('wall:steel', () => {
        const m = new THREE.MeshStandardMaterial({ map: steel, color: tint(wallC, 1.15), metalness: 0.7, roughness: 0.38 });
        m.userData.tile = 1.0;
        return m;
      });
    } else if (era === 'old' || era === '80s') {
      const paper = wallpaper(kit);
      paper.wrapS = paper.wrapT = THREE.RepeatWrapping;
      wallM = kit.mat('wall:paper', () => {
        const m = new THREE.MeshStandardMaterial({ map: paper, color: tint(wallC, 1.25), roughness: 0.9 });
        m.userData.tile = 0.53;
        return m;
      });
    } else wallM = kit.textured('wall:plaster', 'plaster', tint(wallC, era === 'rustic' ? 1.1 : 1.22), { roughness: 0.92, color: wallC });
    // La pared del fondo y la de la izquierda se levantan al final, cuando ya se sabe dónde va la ventana.
    // Canto superior de las paredes cortadas (como en una maqueta de arquitecto)
    const cap = kit.plain(mix(wallC, '#f2efe8', 0.5), 0.8);
    shell.add(bx(size, 0.004, t), cap, 0, wallH + 0.002, -half + t / 2);
    shell.add(bx(t, 0.004, size - t), cap, -half + t / 2, wallH + 0.002, t / 2);

    if (elevator) {
      shell.add(bx(t, wallH, size - t), wallM, half - t / 2, wallH / 2, t / 2);
      shell.add(bx(t, 0.004, size - t), cap, half - t / 2, wallH + 0.002, t / 2);
      const dark = kit.plain('#3a3f45', 0.35, 0.8);
      // Juntas verticales entre paneles, zócalo de acero oscuro y jambas de la puerta
      for (let x = -inner + 0.55; x < inner - 0.1; x += 0.55) shell.add(bx(0.006, wallH - 0.15, 0.004), dark, x, (wallH + 0.15) / 2, -inner + 0.002);
      for (let z = -inner + 0.55; z < half - 0.1; z += 0.55) {
        shell.add(bx(0.004, wallH - 0.15, 0.006), dark, -inner + 0.002, (wallH + 0.15) / 2, z);
        shell.add(bx(0.004, wallH - 0.15, 0.006), dark, inner - 0.002, (wallH + 0.15) / 2, z);
      }
      shell.add(bx(2 * inner, 0.15, 0.006), dark, 0, 0.075, -inner + 0.003);
      shell.add(bx(0.006, 0.15, size - t), dark, -inner + 0.003, 0.075, t / 2);
      shell.add(bx(0.006, 0.15, size - t), dark, inner - 0.003, 0.075, t / 2);
      for (const s of [-1, 1]) shell.add(bx(0.09, wallH, 0.06), kit.plain('#9da3aa', 0.3, 0.9), s * (inner - 0.045), wallH / 2, half - 0.03);
      // Espejo en el fondo, por encima del pasamanos
      shell.add(bx(2 * inner - 0.3, 1.05, 0.008), kit.plain('#e4ebef', 0.04, 1), 0, 1.55, -inner + 0.006);
      // Pasamanos de tubo con soportes, en el fondo y a la izquierda
      const rail = kit.plain('#c8ccd2', 0.2, 1);
      shell.add(cyl(0.02, 0.02, 2 * inner - 0.3, 16), rail, 0, 0.9, -inner + 0.07, [0, 0, Math.PI / 2]);
      shell.add(cyl(0.02, 0.02, size - 0.5, 16), rail, -inner + 0.07, 0.9, 0.05, [Math.PI / 2, 0, 0]);
      for (const s of [-1, 1]) {
        shell.add(cyl(0.012, 0.012, 0.07, 10), rail, s * (inner - 0.3), 0.9, -inner + 0.035, [Math.PI / 2, 0, 0]);
        shell.add(cyl(0.012, 0.012, 0.07, 10), rail, -inner + 0.035, 0.9, 0.05 + s * (size / 2 - 0.4), [0, 0, Math.PI / 2]);
      }
      // Botonera: placa de acero, display con la planta y botones
      const px = inner - 0.006;
      const panelZ = 0.45;
      shell.add(bx(0.012, 0.6, 0.24), kit.plain('#aeb4bb', 0.25, 1), px, 1.15, panelZ);
      const btn = kit.plain('#e9e6dc', 0.3, 0.2);
      const ring = kit.plain('#7d848c', 0.25, 1);
      for (let i = 0; i < 8; i++) {
        const y = 1.32 - Math.floor(i / 2) * 0.075;
        const z = panelZ + (i % 2 ? 0.05 : -0.05);
        shell.add(cyl(0.022, 0.022, 0.01, 18), ring, px - 0.008, y - 0.05, z, [0, 0, Math.PI / 2]);
        shell.add(cyl(0.016, 0.016, 0.014, 18), btn, px - 0.012, y - 0.05, z, [0, 0, Math.PI / 2]);
      }
      shell.add(cyl(0.02, 0.02, 0.016, 18), kit.plain('#d8b11a', 0.4), px - 0.012, 0.92, panelZ, [0, 0, Math.PI / 2]);
      const display = new THREE.Mesh(
        new THREE.BoxGeometry(0.03, 0.09, 0.16),
        [new THREE.MeshStandardMaterial({ color: '#111' }), new THREE.MeshStandardMaterial({ map: plateTexture(spec.plate, true), emissive: '#ffffff', emissiveMap: plateTexture(spec.plate, true), emissiveIntensity: 0.9, roughness: 0.3 }), mat('#111'), mat('#111'), mat('#111'), mat('#111')],
      );
      display.position.set(inner - 0.02, 1.38, panelZ);
      root.add(display);
    } else {
      // Rodapié, y en 1929 un friso de madera hasta media altura con su moldura
      const sk = era === 'modern' ? kit.plain('#f1eee7', 0.5) : kit.darkWood();
      const doorIv: Iv[] = [];
      const doorSpot = freeSpot([...use.left.all, ...use.left.floor], -inner + 0.15, half - 0.15, 1.05, half - 0.7);
      const doorOnBack = doorSpot === null ? freeSpot([...use.back.all, ...use.back.floor], -inner + 0.15, inner - 0.15, 1.05, -inner + 0.8) : null;
      if (doorSpot !== null) {
        doorIv.push([doorSpot - 0.52, doorSpot + 0.52]);
        use.left.all.push([doorSpot - 0.6, doorSpot + 0.6]);
      }
      if (doorOnBack !== null) use.back.all.push([doorOnBack - 0.6, doorOnBack + 0.6]);
      const along = (from: number, to: number, cut: Iv[], fn: (a: number, b: number) => void) => {
        let a = from;
        for (const [c0, c1] of [...cut].sort((p, q) => p[0] - q[0])) {
          if (c0 > a) fn(a, Math.min(c0, to));
          a = Math.max(a, c1);
        }
        if (a < to) fn(a, to);
      };
      const backCut: Iv[] = doorOnBack !== null ? [[doorOnBack - 0.52, doorOnBack + 0.52]] : [];
      along(-inner, half, backCut, (a, b) => shell.add(bx(b - a, 0.09, 0.016), sk, (a + b) / 2, 0.045, -inner + 0.008));
      along(-inner + 0.016, half, doorIv, (a, b) => shell.add(bx(0.016, 0.09, b - a), sk, -inner + 0.008, 0.045, (a + b) / 2));
      if (era === 'old' || era === 'rustic') {
        const wood = era === 'old' ? kit.wood() : kit.darkWood();
        const H = 0.95;
        along(-inner, half, backCut, (a, b) => {
          shell.add(bx(b - a, H, 0.014), wood, (a + b) / 2, H / 2, -inner + 0.007);
          shell.add(rb(b - a, 0.045, 0.04, 0.008), wood, (a + b) / 2, H, -inner + 0.02);
          if (era === 'old') for (let x = a + 0.08; x + 0.5 < b; x += 0.6) shell.add(rb(0.5, 0.55, 0.012, 0.004), wood, x + 0.25, 0.48, -inner + 0.018);
        });
        along(-inner + 0.014, half, doorIv, (a, b) => {
          shell.add(bx(0.014, H, b - a), wood, -inner + 0.007, H / 2, (a + b) / 2);
          shell.add(rb(0.04, 0.045, b - a, 0.008), wood, -inner + 0.02, H, (a + b) / 2);
          if (era === 'old') for (let z = a + 0.08; z + 0.5 < b; z += 0.6) shell.add(rb(0.012, 0.55, 0.5, 0.004), wood, -inner + 0.018, 0.48, z + 0.25);
        });
      }
      // Puerta (cerrada) con su marco y la manilla; al lado, el interruptor
      if (doorSpot !== null || doorOnBack !== null) {
        // Hueco en la pared, tapado por la hoja (en la reconstrucción se abre y se ve el pasillo).
        holes.push({ wall: doorSpot !== null ? 'left' : 'back', u0: (doorSpot ?? doorOnBack!) - DOOR_W / 2, u1: (doorSpot ?? doorOnBack!) + DOOR_W / 2, y0: 0, y1: DOOR_H });
        const g = buildDoor(kit);
        if (doorSpot !== null) {
          g.position.set(-inner, 0, doorSpot);
          g.rotation.y = Math.PI / 2;
        } else g.position.set(doorOnBack!, 0, -inner);
        root.add(g);
        // Lo de detrás de la puerta suena un poco más allá, en el pasillo
        spots.door = doorSpot !== null ? [-half - 0.7, 1.2, doorSpot] : [doorOnBack!, 1.2, -half - 0.7];
      } else spots.door = [0, 1.2, -half - 0.7];
      // Por dónde entra el culpable en la reconstrucción (recon.ts); sin puerta, por el lado abierto.
      const rd: RoomDoor = doorSpot !== null ? { x: -inner, z: doorSpot, nx: 1, nz: 0, leaf: true } : doorOnBack !== null ? { x: doorOnBack, z: -inner, nx: 0, nz: 1, leaf: true } : openSide(half);
      root.userData.door = rd;
      if (glay?.glass) spots.window = [glay.glass.u, glay.glass.y0 + glay.glass.h / 2, -inner];
      // Ventana con cortinas (si la balística no ha puesto ya la suya): en el fondo o, si no cabe, a la izquierda;
      // más estrecha si hace falta. Con un mueble debajo, las cortinas llegan solo al alféizar.
      if (!glay?.glass) {
        const prefer = 0.25 - deco.next() * 0.5;
        let done = false;
        for (const wall of ['back', 'left'] as const) {
          for (const W of [1.1, 0.8]) {
            const u = use[wall];
            const span = W + 0.86;
            const spot = freeSpot([...u.all, ...u.tall], -inner + 0.08, (wall === 'back' ? inner : half) - 0.08, span, wall === 'back' ? prefer : -0.4);
            if (spot === null) continue;
            const low = u.floor.some(([a, b]) => spot - W / 2 - 0.1 < b && spot + W / 2 + 0.1 > a);
            const wg = buildWindow(kit, low, era, W, sky, spec.seed);
            if (wall === 'back') wg.position.set(spot, 0, -inner);
            else {
              wg.position.set(-inner, 0, spot);
              wg.rotation.y = Math.PI / 2;
            }
            root.add(wg);
            holes.push({ wall, u0: spot - W / 2, u1: spot + W / 2, y0: WIN_Y0, y1: WIN_Y0 + WIN_H });
            win = wall === 'back' ? { c: [spot, WIN_Y0 + WIN_H / 2, -inner], n: [0, 0, 1], w: W, h: WIN_H } : { c: [-inner, WIN_Y0 + WIN_H / 2, spot], n: [1, 0, 0], w: W, h: WIN_H };
            spots.window = wall === 'back' ? [spot, 1.6, -inner] : [-inner, 1.6, spot];
            u.all.push([spot - span / 2, spot + span / 2]);
            if (!low && era !== 'rustic') {
              const at = wall === 'back' ? { x: spot, z: -inner + 0.06 } : { x: -inner + 0.06, z: spot };
              shadows.push({ ...at, w: 0.8, d: 0.1, a: 0.4, blur: 0.05, rot: wall === 'back' ? 0 : Math.PI / 2 });
            }
            done = true;
            break;
          }
          if (done) break;
        }
      }
      // Sin ventana, lo de fuera se oye a través de la pared del fondo (más apagado).
      if (!spots.window) spots.window = [0, 1.6, -half - 0.4];
      // Cuadro, encima de lo que haya debajo (sofá, cama, escritorio) o en una pared libre
      for (const wall of ['back', 'left'] as const) {
        const u = use[wall];
        const lo = wall === 'back' ? -inner + 0.1 : -inner + 0.1;
        const hi = wall === 'back' ? inner - 0.1 : half - 0.1;
        const spot = freeSpot([...u.all, ...u.tall], lo, hi, 0.85, wall === 'back' ? -0.4 : -0.3);
        if (spot === null) continue;
        const pic = picture(kit, 0.62, 0.46);
        if (wall === 'back') pic.position.set(spot, 1.6, -inner + 0.02);
        else {
          pic.position.set(-inner + 0.02, 1.6, spot);
          pic.rotation.y = Math.PI / 2;
        }
        root.add(pic);
        const iv: Iv = [spot - 0.42, spot + 0.42];
        u.all.push(iv);
        decor.push({ wall, iv, obj: pic, y: 1.6, w: 0.85, depth: 0.02 });
        break;
      }
      // Reloj de pared (fase 43): se ve y hace tic-tac. Por encima de los muebles bajos, lejos del cuadro.
      if (plan.clock) {
        for (const wall of ['back', 'left'] as const) {
          const u = use[wall];
          const spot = freeSpot([...u.all, ...u.tall], -inner + 0.1, (wall === 'back' ? inner : half) - 0.1, 0.42, wall === 'back' ? 0.7 : 0.2);
          if (spot === null) continue;
          const clk = wallClock(kit);
          const y = 1.95;
          if (wall === 'back') clk.position.set(spot, y, -inner);
          else {
            clk.position.set(-inner, y, spot);
            clk.rotation.y = Math.PI / 2;
          }
          root.add(clk);
          const iv: Iv = [spot - 0.25, spot + 0.25];
          u.all.push(iv);
          decor.push({ wall, iv, obj: clk, y, w: 0.5, depth: 0, clock: true });
          spots.clock = wall === 'back' ? [spot, y, -inner + 0.05] : [-inner + 0.05, y, spot];
          break;
        }
      }
      // Placa con un número señuelo en la pared del fondo (por dentro), sobre su tablilla
      const plate = new THREE.Mesh(new THREE.PlaneGeometry(0.4, 0.2), new THREE.MeshStandardMaterial({ map: plateTexture(spec.plate), roughness: 0.35, metalness: 0.6 }));
      plate.position.set(plateX, 1.65, -inner + 0.017);
      root.add(plate);
      shell.add(rb(0.44, 0.24, 0.014, 0.004), kit.darkWood(), plateX, 1.65, -inner + 0.008);
    }
    // Paredes del fondo y de la izquierda, con el hueco de la ventana (por él entra la luz de fuera).
    const wallRun = (wall: 'back' | 'left', lo: number, hi: number) => {
      const piece = (a: number, b: number, y0: number, y1: number) => {
        if (b - a < 1e-4 || y1 - y0 < 1e-4) return;
        if (wall === 'back') shell.add(bx(b - a, y1 - y0, t), wallM, (a + b) / 2, (y0 + y1) / 2, -half + t / 2);
        else shell.add(bx(t, y1 - y0, b - a), wallM, -half + t / 2, (y0 + y1) / 2, (a + b) / 2);
      };
      let a = lo;
      for (const h of holes.filter((x) => x.wall === wall).sort((p, q) => p.u0 - q.u0)) {
        piece(a, h.u0, 0, wallH);
        piece(h.u0, h.u1, 0, h.y0);
        piece(h.u0, h.u1, h.y1, wallH);
        a = h.u1;
      }
      piece(a, hi, 0, wallH);
    };
    wallRun('back', -half, half);
    wallRun('left', -half + t, half);
    root.add(shell.build('paredes'));

    // Las paredes que la maqueta deja abiertas (delante y, en la habitación, a la derecha) y el techo, para quien
    // entra con la cámara de fotos (fase 45): son caras que miran hacia dentro, así que desde fuera no se ven y la
    // escena sigue abierta como una maqueta. Van invisibles: ni el GLB de la RA ni la lente las llevan; el visor las
    // enciende. No hacen sombra (la lámpara y el sol entran como siempre).
    const inside = new Parts();
    const plane = (w: number, h: number) => new THREE.PlaneGeometry(w, h);
    inside.add(plane(size, wallH), wallM, 0, wallH / 2, half, [0, Math.PI, 0]);
    if (!elevator) inside.add(plane(size, wallH), wallM, half, wallH / 2, 0, [0, -Math.PI / 2, 0]);
    inside.add(plane(size, size), kit.plain(elevator ? '#c9cdd2' : mix(wallC, '#f4f2ec', 0.85), elevator ? 0.35 : 0.95, elevator ? 0.6 : 0), 0, wallH, 0, [Math.PI / 2, 0, 0]);
    // Rodapié, para que no parezca un decorado de cartón
    const skirt = kit.plain(elevator ? '#3a3f45' : mix(wallC, '#2a2522', 0.55), 0.6);
    inside.add(plane(size, 0.08), skirt, 0, 0.04, half - 0.004, [0, Math.PI, 0]);
    if (!elevator) inside.add(plane(size, 0.08), skirt, half - 0.004, 0.04, 0, [0, -Math.PI / 2, 0]);
    const insideG = inside.build('paredes-dentro');
    insideG.visible = false;
    insideG.userData.inside = true;
    insideG.traverse((o) => (o.userData.noShadow = true));
    root.add(insideG);
  }

  // Precinto: la cinta policial va por fuera de la pared del fondo. Hay que salir y rodearla.
  const tape = new THREE.Mesh(new THREE.PlaneGeometry(2.24, 0.28), new THREE.MeshStandardMaterial({ map: sealTexture(spec.seal), roughness: 0.5, side: THREE.FrontSide }));
  tape.name = 'precinto';
  tape.position.set(0, 1.25, out?.tape ?? -half - 0.005);
  tape.rotation.y = Math.PI;
  root.add(tape);

  // Muebles, contra la pared más cercana y sin salirse de la habitación.
  const place = (pl: { x: number; z: number; rot: number }, built: { g: THREE.Object3D; shadows: Shadow[] }, lx = 0, lz = 0) => {
    const at = bodyPoint(pl, lx, lz);
    built.g.position.set(at.x, 0, at.z);
    built.g.rotation.y = pl.rot;
    root.add(built.g);
    for (const s of built.shadows) {
      const p = bodyPoint({ x: at.x, z: at.z, rot: pl.rot }, s.x, s.z);
      shadows.push({ ...s, x: p.x, z: p.z, rot: pl.rot });
    }
  };
  for (const pl of L.props) {
    const own = ctx && maker?.prop?.(ctx, pl);
    // Más alto que el mueble de siempre (la litera de arriba): que la cámara de la reconstrucción lo sepa.
    if (own && own.tall) own.g.userData.block = { rect: pl.rect, h: own.tall };
    place(pl, own || furniture(kit, pl.p, pl.w, pl.d));
  }
  const pool = poolOf(L.body, opts.bleed === undefined ? 'head' : opts.bleed, spec.seed);
  // La víctima, tumbada donde dice la distribución (la cabeza hacia la x local negativa).
  const victim = buildVictim(kit, opts.victim ?? { gender: 'm', avatar: spec.seed, outfit: 'suit' });
  victim.position.set(body.x, 0.01, body.z);
  victim.rotation.y = body.rot;
  const bones = (victim.userData.bones as [number, number, number, number, number][]).map(([x0, z0, x1, z1, rad]) => {
    const a = bodyPoint(body, x0, z0);
    const b = bodyPoint(body, x1, z1);
    return [a.x, a.z, b.x, b.z, rad] as [number, number, number, number, number];
  });
  const ev = placeEvidence(kit, L, opts.evidence ?? [], bones, spec.seed);
  for (const p of ev.spots) floor.pts.push({ x: p.x, z: p.z, r: 0.22 });
  if (ctx && maker?.extras)
    maker.extras(ctx, (at, w, d, h, make) => {
      const r = worldRect(at, 0, 0, w, d);
      if (!floor.free(r)) return false;
      const b = make();
      if (h > 0.05) b.g.userData.block = { rect: r, h };
      place(at, b);
      floor.rects.push(r);
      return true;
    });
  else if (!elevator) addExtras(kit, L, floor, place, root);
  // Un lugar propio con su estufa (al otro lado, en lo de alrededor) solo dice por dónde suena.
  if (out?.sounds.stove) spots.stove = out.sounds.stove;
  if (!elevator && plan.stove && !out?.sounds.stove) {
    // Estufa de leña (casas de piedra y el refugio): pegada a una pared o algo separada, con el tubo hasta el
    // techo, como en las cabañas. No tapa la puerta, la ventana ni nada del caso; el cuadro o el reloj, si
    // estorban, se cambian de sitio.
    const depth = 0.42;
    const hard = (w: 'back' | 'left') => use[w].all.filter((iv) => !decor.some((d) => d.iv === iv));
    done: for (const off of [0.15, 0.32, 0.5]) {
      for (const wall of ['back', 'left'] as const) {
        const hi = (wall === 'back' ? inner : half) - 0.36;
        const cands: number[] = [];
        for (let c = -inner + 0.36; c <= hi; c += 0.05) cands.push(c);
        cands.sort((a, b) => Math.abs(a - 0.5) - Math.abs(b - 0.5));
        for (const c of cands) {
          if (hard(wall).some(([a, b]) => c - 0.4 < b && c + 0.4 > a)) continue;
          const d0 = -inner + off - 0.02;
          const d1 = -inner + off + depth + 0.1;
          const r: Rect = wall === 'back' ? [c - 0.32, c + 0.32, d0, d1] : [d0, d1, c - 0.32, c + 0.32];
          if (!floor.free(r)) continue;
          const along = -inner + off + depth / 2;
          const pl = wall === 'back' ? { x: c, z: along, rot: 0 } : { x: along, z: c, rot: Math.PI / 2 };
          place(pl, woodStove(kit, wallH));
          floor.rects.push(r);
          const siv: Iv = [c - 0.42, c + 0.42];
          use[wall].all.push(siv);
          spots.stove = [pl.x, 0.5, pl.z];
          // Lo que cuelga detrás del tubo, a otro sitio (o fuera, si no cabe en ninguno)
          for (const d of decor) {
            if (d.wall !== wall || !(d.iv[0] < siv[1] && d.iv[1] > siv[0])) continue;
            let moved = false;
            for (const w2 of [wall, wall === 'back' ? 'left' : 'back'] as const) {
              const busy = [...use[w2].all.filter((iv) => iv !== d.iv), ...use[w2].tall];
              const spot = freeSpot(busy, -inner + 0.1, (w2 === 'back' ? inner : half) - 0.1, d.w, 0);
              if (spot === null) continue;
              if (w2 === 'back') {
                d.obj.position.set(spot, d.y, -inner + d.depth);
                d.obj.rotation.y = 0;
              } else {
                d.obj.position.set(-inner + d.depth, d.y, spot);
                d.obj.rotation.y = Math.PI / 2;
              }
              use[wall].all.splice(use[wall].all.indexOf(d.iv), 1);
              d.iv[0] = spot - d.w / 2;
              d.iv[1] = spot + d.w / 2;
              use[w2].all.push(d.iv);
              d.wall = w2;
              if (d.clock) spots.clock = w2 === 'back' ? [spot, d.y, -inner + 0.05] : [-inner + 0.05, d.y, spot];
              moved = true;
              break;
            }
            if (!moved) {
              root.remove(d.obj);
              if (d.clock) delete spots.clock;
            }
          }
          break done;
        }
      }
    }
  }

  // Suelo, con las sombras ya conocidas
  const floorMesh = new THREE.Mesh(new THREE.BoxGeometry(size, 0.01, size), [
    mat(tint(floorC)),
    mat(tint(floorC)),
    new THREE.MeshStandardMaterial({ map: floorTexture(spec, floorC, L, kit, fkey, shadows, opts.floorPx ?? 2048, pool, ev.marks), roughness: floorR }),
    mat(tint(floorC)),
    mat(tint(floorC)),
    mat(tint(floorC)),
  ]);
  floorMesh.name = 'suelo';
  floorMesh.position.y = 0.005;
  root.add(floorMesh);

  // Lo que deja el crimen (la reconstrucción lo enseña después del fundido) y lo que pone la investigación.
  victim.userData.recon = 'after';
  root.add(victim);
  if (pool) {
    const pm = poolMesh(pool);
    pm.userData.recon = 'after';
    root.add(pm);
  }
  // El suelo de antes del crimen (sin el charco ni las marcas), por si se reconstruye.
  cleanFloor.set(root, () => floorTexture(spec, floorC, L, kit, fkey, shadows, Math.min(opts.floorPx ?? 2048, 2048), null, []));

  // Marcadores de pruebas alrededor del cuerpo (los mismos números que en la maqueta) y, si la científica ya
  // las encontró, cada prueba junto al suyo.
  for (const t of ev.tents) {
    const tg = new THREE.Group();
    addTent(tg, t.n, 0, 0, 0);
    tg.scale.setScalar(8);
    tg.position.set(t.x, 0.01, t.z);
    tg.rotation.y = t.rot;
    // El visor de la maqueta (fase 37D) busca los marcadores por su nombre y su número.
    tg.name = 'marcador';
    tg.userData.tent = t.n;
    tg.userData.recon = 'after';
    root.add(tg);
  }
  for (const o of ev.objects) {
    o.userData.recon = 'after';
    root.add(o);
  }
  // Los rastros que solo se ven con luminol y luz UV: no van en el modelo de la RA, los dibuja el visor.
  if (ev.traces.length) root.userData.traces = ev.traces;
  if (blood) addBloodstains(root, spec, blood);
  if (gun) addBallistics(root, spec, gun, sky);
  const sound: RoomSound = { plan, spots, blind: !elevator && !glay?.glass && !root.getObjectByName('ventana') };
  root.userData.sound = sound;
  const rs: RoomSky = { light: sky.light, win, day: sky.elev > 0, rain: sky.rain, snow: sky.snow };
  root.userData.sky = rs;
  // Lo de alrededor va al final e invisible: solo lo enciende el visor (ni el modelo de la RA ni la lente lo llevan).
  if (out) {
    out.around.name = 'alrededor';
    out.around.visible = false;
    out.around.userData.around = true;
    root.add(out.around);
  }
  return root;
}

/** Puerta cerrada de 82 cm con marco, manilla y bisagras (local: x a lo largo de la pared, +z hacia dentro). */
export function buildDoor(kit: Kit): THREE.Group {
  const P = new Parts();
  const old = kit.era === 'old' || kit.era === 'rustic';
  const leafM = old ? kit.wood() : kit.plain('#ece9e2', 0.45);
  const trim = old ? kit.darkWood() : kit.plain('#f4f2ec', 0.45);
  const W = DOOR_W;
  const H = DOOR_H;
  // La hoja va aparte, colgada de las bisagras (a la izquierda): en la reconstrucción se abre hacia dentro.
  const Lf = new Parts();
  const hx = W / 2;
  Lf.add(bx(W, H, 0.04), leafM, hx, H / 2, 0.02);
  if (old) {
    // Cuarterones
    for (const [y, h] of [[0.45, 0.6], [1.35, 0.95]] as const) for (const s of [-1, 1]) Lf.add(rb(0.28, h, 0.016, 0.004), leafM, hx + s * 0.19, y, 0.045);
  }
  // Marco: dos jambas y el dintel (y el grosor de la pared, por dentro del hueco)
  P.add(bx(0.07, H + 0.07, 0.02), trim, -W / 2 - 0.035, (H + 0.07) / 2, 0.01);
  P.add(bx(0.07, H + 0.07, 0.02), trim, W / 2 + 0.035, (H + 0.07) / 2, 0.01);
  P.add(bx(W + 0.14, 0.07, 0.02), trim, 0, H + 0.035, 0.01);
  for (const s of [-1, 1]) P.add(bx(0.012, H, WALL_T), trim, s * (W / 2 - 0.006), H / 2, -WALL_T / 2);
  P.add(bx(W, 0.012, WALL_T), trim, 0, H - 0.006, -WALL_T / 2);
  // Manilla y bocallave, por los dos lados
  const metal = kit.metal();
  for (const side of [1, -1]) {
    const z0 = side === 1 ? 0.046 : -0.006;
    Lf.add(rb(0.04, 0.16, 0.012, 0.004), metal, hx + W / 2 - 0.08, 1.0, z0);
    Lf.add(cyl(0.01, 0.01, 0.12, 10), metal, hx + W / 2 - 0.12, 1.04, z0 + side * 0.019, [0, 0, Math.PI / 2]);
    Lf.add(cyl(0.012, 0.012, 0.03, 10), metal, hx + W / 2 - 0.08, 1.04, z0 + side * 0.009, [Math.PI / 2, 0, 0]);
  }
  for (const y of [0.25, 1.75]) P.add(cyl(0.008, 0.008, 0.1, 8), metal, -W / 2 + 0.005, y, 0.045);
  // Interruptor junto al marco
  P.add(rb(0.08, 0.08, 0.012, 0.004), kit.plain(old ? '#c9b48a' : '#f7f6f2', 0.4, old ? 0.6 : 0), W / 2 + 0.2, 1.08, 0.006);
  const g = P.build('puerta');
  const leaf = Lf.build('hoja');
  leaf.position.x = -W / 2;
  g.add(leaf);
  return g;
}

/** La puerta: 82 cm de hoja y 2,03 m de alto. */
export const DOOR_W = 0.82;
export const DOOR_H = 2.03;

const WIN_Y0 = 0.95;
const WIN_H = 1.3;

/** Ventana de W × 1,3 m con marco, cruceta, alféizar, cortinas y radiador. `low`: hay un mueble debajo. */
export function buildWindow(kit: Kit, low: boolean, era: Era, W: number, sky: Sky, seed: number): THREE.Group {
  const P = new Parts();
  const H = WIN_H;
  const y0 = WIN_Y0;
  const frame = era === 'modern' ? kit.plain('#f2f0ea', 0.45) : era === '80s' ? kit.plain('#5a4632', 0.6) : kit.wood();
  // Marco con cruceta
  P.add(bx(W + 0.12, 0.06, 0.06), frame, 0, y0 + H + 0.03, 0.03);
  P.add(bx(W + 0.12, 0.05, 0.06), frame, 0, y0 - 0.025, 0.03);
  P.add(bx(0.06, H, 0.06), frame, -W / 2 - 0.03, y0 + H / 2, 0.03);
  P.add(bx(0.06, H, 0.06), frame, W / 2 + 0.03, y0 + H / 2, 0.03);
  P.add(bx(0.04, H, 0.04), frame, 0, y0 + H / 2, 0.025);
  if (era !== 'modern') P.add(bx(W, 0.03, 0.035), frame, 0, y0 + H * 0.62, 0.025);
  // Alféizar
  P.add(rb(W + 0.24, 0.035, 0.12, 0.006), era === 'modern' ? kit.plain('#d9d5cc', 0.35) : kit.darkWood(), 0, y0 - 0.065, 0.06);
  // Barra y cortinas (hasta el suelo, o hasta el alféizar si hay un mueble debajo)
  const metal = kit.metal();
  P.add(cyl(0.012, 0.012, W + 0.9, 12), metal, 0, y0 + H + 0.2, 0.12, [0, 0, Math.PI / 2]);
  for (const s of [-1, 1]) P.add(new THREE.SphereGeometry(0.025, 12, 8), metal, s * (W / 2 + 0.46), y0 + H + 0.2, 0.12);
  const ch = low ? H + 0.32 : y0 + H + 0.17;
  const cloth = kit.fabric(mix(kit.accent, era === 'old' ? '#5a1a1a' : '#d8d0c2', era === 'old' ? 0.3 : 0.55), 0.95);
  for (const s of [-1, 1]) P.add(curtain(0.42, ch), cloth, s * (W / 2 + 0.2), y0 + H + 0.19, 0.075);
  const g = P.build('ventana');
  // Lo que se ve por el cristal a la hora del crimen (no hace sombra: por ahí entra la luz).
  const vt = windowTexture(sky, era, seed, W, H);
  const view = new THREE.Mesh(new THREE.PlaneGeometry(W, H), new THREE.MeshStandardMaterial({ map: vt, emissive: '#ffffff', emissiveMap: vt, emissiveIntensity: sky.glow, roughness: 0.12, metalness: 0.2 }));
  view.name = 'paisaje';
  view.userData.noShadow = true;
  view.position.set(0, y0 + H / 2, 0.004);
  g.add(view);
  if (!low && era !== 'rustic') {
    // Radiador bajo la ventana
    const R = new Parts();
    const rm = era === 'old' ? kit.plain('#6b6a64', 0.5, 0.6) : kit.plain('#efede8', 0.4, 0.1);
    const rw = W * 0.72;
    const n = Math.round(rw / 0.065);
    for (let i = 0; i < n; i++) R.add(rb(0.06, 0.6, 0.09, 0.02), rm, -rw / 2 + (i * rw) / (n - 1), 0.45, 0.08);
    R.add(cyl(0.012, 0.012, 0.15, 8), kit.metal(), -rw / 2 - 0.07, 0.2, 0.08);
    g.add(R.build('radiador'));
  }
  return g;
}

/** Mesilla junto al cabecero, lámpara de pie junto al sofá y una alfombra donde no tape el cuerpo ni las pruebas. */
function addExtras(kit: Kit, L: RoomLayout, floor: Floor, place: (pl: { x: number; z: number; rot: number }, b: { g: THREE.Object3D; shadows: Shadow[] }, lx?: number, lz?: number) => void, root: THREE.Group) {
  const tryPut = (pl: PlacedProp, lx: number, lz: number, w: number, d: number, make: () => { g: THREE.Object3D; shadows: Shadow[] }, ignore?: boolean, h = 0) => {
    const r = worldRect(pl, lx, lz, w, d);
    if (!floor.free(r, ignore ? pl.rect : undefined)) return false;
    const b = make();
    // Para la reconstrucción: lo que estorba (los maniquíes la rodean y la cámara no se mete dentro).
    if (h) b.g.userData.block = { rect: r, h };
    place(pl, b, lx, lz);
    floor.rects.push(r);
    return true;
  };
  let rugDone = false;
  for (const pl of L.props) {
    if (pl.p === 'bed') {
      tryPut(pl, -pl.w / 2 - 0.3, -pl.d / 2 + 0.2, 0.46, 0.4, () => nightstand(kit), false, 0.56);
      if (!rugDone) rugDone = tryPut(pl, 0.15, pl.d / 2 + 0.42, 1.4, 0.7, () => ({ g: rug(kit, 1.4, 0.7), shadows: [] }));
    }
    if (pl.p === 'sofa') {
      tryPut(pl, pl.w / 2 + 0.28, -pl.d / 2 + 0.22, 0.34, 0.34, () => floorLamp(kit), false, 1.66) ||
        tryPut(pl, -pl.w / 2 - 0.28, -pl.d / 2 + 0.22, 0.34, 0.34, () => floorLamp(kit), false, 1.66);
      if (!rugDone) rugDone = tryPut(pl, 0, pl.d / 2 + 0.75, 1.9, 1.25, () => ({ g: rug(kit, 1.9, 1.25), shadows: [] }));
    }
    if (pl.p === 'table' && !rugDone) rugDone = tryPut(pl, 0, 0.2, pl.w + 0.9, pl.d + 1.0, () => ({ g: rug(kit, pl.w + 0.9, pl.d + 1.0), shadows: [] }), true);
  }
  root.updateMatrixWorld(true);
}

/** La maqueta de mesa: la misma habitación a escala, sobre una peana de madera con su escala grabada. */
export function buildDiorama(spec: DioramaSpec, opts: SceneOpts = {}): THREE.Group {
  const root = new THREE.Group();
  root.name = 'diorama';
  const room = buildRoom(spec, undefined, undefined, { ...opts, floorPx: 1024 });
  const k = SIZE / REAL_SIZE[spec.kind];
  room.scale.setScalar(k);
  root.add(room);
  const kit = new Kit(opts.era ?? 'modern', spec.palette[2], opts.tex ?? {}, rng(spec.seed).next);
  const label = new THREE.Mesh(
    new THREE.PlaneGeometry(0.11, 0.022),
    new THREE.MeshStandardMaterial({
      map: pngTex(256, 52, (g) => {
        const grad = g.createLinearGradient(0, 0, 256, 52);
        grad.addColorStop(0, '#e2cc8e');
        grad.addColorStop(1, '#a8873e');
        g.fillStyle = grad;
        g.fillRect(0, 0, 256, 52);
        g.fillStyle = '#2b2410';
        g.font = 'bold 30px serif';
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        // Solo la escala: el número del precinto se lee en la cinta, por detrás.
        g.fillText(`1:${Math.round(1 / k)}`, 128, 28);
      }),
      metalness: 0.7,
      roughness: 0.35,
    }),
  );
  // La peana se ve a escala de mesa: sus texturas, a escala real de mesa.
  const stand = (x0: number, x1: number, z0: number, z1: number, y: number) => {
    const g = new THREE.Group();
    const P = new Parts();
    const [w, d, cx, cz] = [x1 - x0, z1 - z0, (x0 + x1) / 2, (z0 + z1) / 2];
    P.add(rb(w + 0.05, 0.035, d + 0.05, 0.006), kit.darkWood(), cx, y - 0.0175, cz);
    P.add(rb(w + 0.07, 0.008, d + 0.07, 0.003), kit.darkWood(), cx, y - 0.039, cz);
    g.add(P.build('peana'));
    const l = label.clone();
    l.position.set(cx + w * 0.24, y - 0.0175, z1 + 0.0255);
    g.add(l);
    root.add(g);
    return g;
  };
  const small = stand(-SIZE / 2, SIZE / 2, -SIZE / 2, SIZE / 2, 0);
  // Con el lugar entero a la vista, la peana es la suya; en la RA, la de la habitación.
  const pv = room.userData.place as PlaceView | undefined;
  if (pv) {
    const [x0, x1, y0, z0, z1] = pv.bounds;
    small.userData.alone = true;
    const big = stand(x0 * k, x1 * k, z0 * k, z1 * k, y0 * k);
    big.userData.around = true;
    big.visible = false;
  }
  return root;
}

// ——— Escena a tamaño real ———

/** Lado de la habitación a tamaño real, en metros (el ascensor es más pequeño). */
export { REAL_SIZE };

/** Etiqueta blanca de mancha («S1»…) para el suelo. */
function stainLabelTexture(text: string) {
  return pngTex(128, 80, (g) => {
    g.fillStyle = '#f7f5ef';
    g.fillRect(0, 0, 128, 80);
    g.strokeStyle = '#b3121c';
    g.lineWidth = 6;
    g.strokeRect(3, 3, 122, 74);
    g.fillStyle = '#b3121c';
    g.font = 'bold 52px sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(text, 64, 44);
  });
}

/**
 * Manchas de sangre a tamaño real: la salpicadura en el suelo, las etiquetas de las manchas medidas, los
 * hilos tendidos desde cada una hasta la zona de origen (método de los hilos), el poste de la convergencia
 * y los rastros proyectados en la pared. Las gotas se dibujan algo más grandes para que se vean en la RA.
 */
function addBloodstains(root: THREE.Group, spec: DioramaSpec, blood: BloodSpec) {
  const lay = bloodLayout(spec, blood);
  const conv = convergence(lay.stains);
  const size = REAL_SIZE[spec.kind];
  const half = size / 2;
  const K = 2.5;
  const g = new THREE.Group();
  g.name = 'sangre';

  // Suelo: salpicadura y manchas medidas (textura transparente sobre el suelo).
  const PX = 2048;
  const toPx = (m: number) => ((m + half) / size) * PX;
  const mm = PX / (size * 1000);
  const decal = new THREE.Mesh(
    new THREE.PlaneGeometry(size, size),
    new THREE.MeshStandardMaterial({
      map: pngTex(PX, PX, (c) => {
        c.fillStyle = 'rgba(105,8,16,0.92)';
        for (const d of lay.spatter) {
          c.save();
          c.translate(toPx(d.x), toPx(d.z));
          c.rotate(d.dir);
          c.beginPath();
          c.ellipse(0, 0, Math.max(1, d.r * d.e * mm * K), Math.max(1, d.r * mm * K), 0, 0, Math.PI * 2);
          c.fill();
          c.restore();
        }
        for (const st of lay.stains) {
          c.save();
          c.translate(toPx(st.x), toPx(st.z));
          c.rotate(st.dir);
          c.beginPath();
          c.ellipse(0, 0, (st.l / 2) * mm * K, (st.w / 2) * mm * K, 0, 0, Math.PI * 2);
          c.fill();
          c.beginPath();
          c.moveTo((st.l / 2) * mm * K * 0.8, (-st.w / 4) * mm * K);
          c.lineTo((st.l / 2 + st.tail) * mm * K, 0);
          c.lineTo((st.l / 2) * mm * K * 0.8, (st.w / 4) * mm * K);
          c.fill();
          c.restore();
        }
      }),
      transparent: true,
      depthWrite: false,
      roughness: 0.6,
    }),
  );
  decal.rotation.x = -Math.PI / 2;
  decal.position.y = 0.012;
  decal.userData.recon = 'after';
  g.add(decal);

  const stringMat = mat('#d0141f', { roughness: 0.5 });
  const up = new THREE.Vector3(0, 1, 0);
  let lo = Infinity;
  let hi = 0;
  for (const st of lay.stains) {
    const d = Math.hypot(st.x - conv.x, st.z - conv.z);
    const h = d * Math.tan((st.alpha * Math.PI) / 180);
    lo = Math.min(lo, h);
    hi = Math.max(hi, h);
    // Hilo: de la mancha a la vertical de la convergencia, con el ángulo de impacto.
    const a = new THREE.Vector3(st.x, 0.015, st.z);
    const b = new THREE.Vector3(conv.x, h, conv.z);
    const len = a.distanceTo(b);
    const thread = new THREE.Mesh(new THREE.CylinderGeometry(0.003, 0.003, len, 6), stringMat);
    thread.position.copy(a).add(b).multiplyScalar(0.5);
    thread.quaternion.setFromUnitVectors(up, b.clone().sub(a).normalize());
    thread.userData.recon = 'aid';
    g.add(thread);
    // Etiqueta junto a la mancha, por detrás de la cola.
    const label = new THREE.Mesh(new THREE.PlaneGeometry(0.08, 0.05), new THREE.MeshStandardMaterial({ map: stainLabelTexture(`S${st.n}`), roughness: 0.7 }));
    label.rotation.x = -Math.PI / 2;
    label.rotation.z = -st.dir - Math.PI / 2;
    label.position.set(st.x - Math.cos(st.dir) * 0.09, 0.014, st.z - Math.sin(st.dir) * 0.09);
    label.userData.recon = 'aid';
    g.add(label);
  }
  // Poste en la convergencia y caja de la zona de origen.
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, hi + 0.15, 8), mat('#e8e4da', { roughness: 0.4 }));
  pole.position.set(conv.x, (hi + 0.15) / 2, conv.z);
  pole.userData.recon = 'aid';
  g.add(pole);
  const zone = new THREE.Mesh(
    new THREE.BoxGeometry(0.2, Math.max(0.08, hi - lo + 0.06), 0.2),
    new THREE.MeshStandardMaterial({ color: '#ff2a3a', transparent: true, opacity: 0.35, roughness: 0.3, depthWrite: false }),
  );
  zone.name = 'zona-origen';
  zone.position.set(conv.x, (lo + hi) / 2, conv.z);
  zone.userData.recon = 'aid';
  g.add(zone);

  // Rastros proyectados en la pared más cercana.
  const drops = lay.castoff.trails.flat();
  if (drops.length) {
    const us = drops.map((d) => d.u);
    const vs = drops.map((d) => d.v);
    const u0 = Math.min(...us) - 0.1;
    const u1 = Math.max(...us) + 0.1;
    const v0 = Math.min(...vs) - 0.1;
    const v1 = Math.max(...vs) + 0.1;
    const W = u1 - u0;
    const H = v1 - v0;
    const px = 1000; // ~1 px por milímetro
    const wall = new THREE.Mesh(
      new THREE.PlaneGeometry(W, H),
      new THREE.MeshStandardMaterial({
        map: pngTex(Math.round(W * px), Math.round(H * px), (c) => {
          c.fillStyle = 'rgba(100,8,15,0.95)';
          for (const d of drops) {
            c.save();
            c.translate((d.u - u0) * px, (v1 - d.v) * px);
            c.rotate(-d.a);
            c.beginPath();
            c.ellipse(0, 0, (d.l / 2) * 2, (d.w / 2) * 2, 0, 0, Math.PI * 2);
            c.fill();
            c.restore();
          }
        }),
        transparent: true,
        depthWrite: false,
      }),
    );
    wall.name = 'rastros';
    wall.userData.recon = 'after';
    const t = WALL_T + 0.006;
    const uc = (u0 + u1) / 2;
    const vc = (v0 + v1) / 2;
    if (lay.castoff.wall === 'back') wall.position.set(uc, vc, -half + t);
    else if (lay.castoff.wall === 'left') {
      wall.position.set(-half + t, vc, -uc);
      wall.rotation.y = Math.PI / 2;
    } else {
      wall.position.set(half - t, vc, uc);
      wall.rotation.y = -Math.PI / 2;
    }
    g.add(wall);
  }
  root.add(g);
}

/** Etiqueta amarilla de orificio de bala («1», «2»…) para la pared. */
function holeLabelTexture(text: string) {
  return pngTex(96, 96, (g) => {
    g.fillStyle = '#f2c230';
    g.fillRect(0, 0, 96, 96);
    g.strokeStyle = '#111';
    g.lineWidth = 5;
    g.strokeRect(3, 3, 90, 90);
    g.fillStyle = '#111';
    g.font = 'bold 64px sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(text, 48, 52);
  });
}

/**
 * Balística a tamaño real: los orificios de bala en las paredes con su etiqueta, una varilla en cada uno con
 * el ángulo de la bala, el láser que sale de cada varilla hacia atrás hasta la boca del cañón y, allí, la
 * silueta del tirador. Con ventana, el cristal con los dos orificios y sus grietas.
 */
function addBallistics(root: THREE.Group, spec: DioramaSpec, gun: TrajectorySpec, sky: Sky) {
  const lay = trajectoryLayout(spec, gun);
  const half = REAL_SIZE[spec.kind] / 2;
  const inner = half - WALL_T;
  const g = new THREE.Group();
  g.name = 'balistica';
  const up = new THREE.Vector3(0, 1, 0);
  const rodMat = mat('#f29a0c', { roughness: 0.4 });
  const laserMat = new THREE.MeshStandardMaterial({ color: '#ff1a1a', emissive: '#ff0000', emissiveIntensity: 1.4, roughness: 0.3 });
  const holeMat = mat('#111111', { roughness: 1 });
  const muzzle = new THREE.Vector3(lay.shooter.x, lay.shooter.h, lay.shooter.z);
  const stick = (a: THREE.Vector3, b: THREE.Vector3, r: number, m: THREE.Material, name: string) => {
    const len = a.distanceTo(b);
    const c = new THREE.Mesh(new THREE.CylinderGeometry(r, r, len, 8), m);
    c.name = name;
    c.userData.recon = 'aid';
    c.position.copy(a).add(b).multiplyScalar(0.5);
    c.quaternion.setFromUnitVectors(up, b.clone().sub(a).normalize());
    g.add(c);
  };
  for (const h of lay.holes) {
    const n = h.wall === 'back' ? new THREE.Vector3(0, 0, 1) : new THREE.Vector3(1, 0, 0);
    const at = new THREE.Vector3(h.x, h.y, h.z);
    // Orificio y etiqueta (algo más grandes de lo real, para que se vean en la RA).
    const hole = new THREE.Mesh(new THREE.CircleGeometry(0.012, 16), holeMat);
    hole.position.copy(at).addScaledVector(n, 0.003);
    if (h.wall === 'left') hole.rotation.y = Math.PI / 2;
    hole.userData.recon = 'after';
    g.add(hole);
    const label = new THREE.Mesh(new THREE.PlaneGeometry(0.07, 0.07), new THREE.MeshStandardMaterial({ map: holeLabelTexture(String(h.n)), roughness: 0.7 }));
    label.position.set(h.x, h.y + 0.08, h.z).addScaledVector(n, 0.003);
    if (h.wall === 'left') label.rotation.y = Math.PI / 2;
    label.userData.recon = 'aid';
    g.add(label);
    // Varilla: 35 cm hacia el tirador, con el ángulo de la bala; láser desde su punta hasta la boca del cañón.
    const e = (h.elev * Math.PI) / 180;
    const dir = new THREE.Vector3(Math.cos(h.dir) * Math.cos(e), Math.sin(e), Math.sin(h.dir) * Math.cos(e));
    const tip = at.clone().addScaledVector(dir, 0.35);
    stick(at, tip, 0.004, rodMat, 'varilla');
    stick(tip, muzzle, 0.0025, laserMat, 'laser');
  }
  // El tirador: una silueta translúcida hasta la boca del cañón y un punto rojo en ella.
  const tall = gun.posture === 'standing' ? 1.75 : gun.posture === 'low' ? 1.15 : 0.32;
  const ghostMat = new THREE.MeshStandardMaterial({ color: '#3a74ff', transparent: true, opacity: 0.22, roughness: 0.4, depthWrite: false });
  const ghost = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.2, tall, 16), ghostMat);
  ghost.name = 'tirador';
  ghost.userData.recon = 'aid';
  if (gun.posture === 'floor') {
    ghost.geometry = new THREE.CylinderGeometry(0.16, 0.16, 1.6, 16);
    ghost.rotation.z = Math.PI / 2;
    ghost.rotation.y = Math.atan2(lay.shooter.z, -lay.shooter.x);
    ghost.position.set(lay.shooter.x, 0.17, lay.shooter.z);
  } else ghost.position.set(lay.shooter.x, tall / 2, lay.shooter.z);
  g.add(ghost);
  const dot = new THREE.Mesh(new THREE.SphereGeometry(0.03, 16, 12), laserMat);
  dot.name = 'boca-del-canon';
  dot.userData.recon = 'aid';
  dot.position.copy(muzzle);
  g.add(dot);

  // La ventana: el paisaje de la hora del crimen con su marco y el cristal agrietado delante.
  const gl = lay.glass;
  if (gl) {
    const z = -inner;
    const cx = gl.u;
    const cy = gl.y0 + gl.h / 2;
    const vt = windowTexture(sky, 'modern', gun.seed, gl.w, gl.h);
    const view = new THREE.Mesh(new THREE.PlaneGeometry(gl.w, gl.h), new THREE.MeshStandardMaterial({ map: vt, emissive: '#ffffff', emissiveMap: vt, emissiveIntensity: sky.glow, roughness: 1 }));
    view.name = 'paisaje';
    view.userData.noShadow = true;
    view.position.set(cx, cy, z + 0.002);
    g.add(view);
    const frameM = mat('#5b4632', { roughness: 0.7 });
    g.add(box(gl.w + 0.1, 0.05, 0.05, frameM, cx, gl.y0 - 0.025, z + 0.025));
    g.add(box(gl.w + 0.1, 0.05, 0.05, frameM, cx, gl.y0 + gl.h + 0.025, z + 0.025));
    g.add(box(0.05, gl.h, 0.05, frameM, cx - gl.w / 2 - 0.025, cy, z + 0.025));
    g.add(box(0.05, gl.h, 0.05, frameM, cx + gl.w / 2 + 0.025, cy, z + 0.025));
    const px = 1000;
    const pane = new THREE.Mesh(
      new THREE.PlaneGeometry(gl.w, gl.h),
      new THREE.MeshStandardMaterial({
        map: pngTex(Math.round(gl.w * px), Math.round(gl.h * px), (c) => {
          c.fillStyle = 'rgba(190,220,235,0.18)';
          c.fillRect(0, 0, gl.w * px, gl.h * px);
          c.strokeStyle = 'rgba(245,250,255,0.95)';
          c.lineCap = 'round';
          for (const k of gl.cracks) {
            c.lineWidth = k.kind === 'radial' ? 2.4 : 1.6;
            c.beginPath();
            k.pts.forEach(([x, y], i) => (i ? c.lineTo(x * px, (gl.h - y) * px) : c.moveTo(x * px, (gl.h - y) * px)));
            c.stroke();
          }
          for (const hh of gl.holes) {
            c.fillStyle = '#05080c';
            c.beginPath();
            c.arc(hh.x * px, (gl.h - hh.y) * px, 7, 0, Math.PI * 2);
            c.fill();
            c.fillStyle = '#f2c230';
            c.font = 'bold 44px sans-serif';
            c.fillText(hh.id, hh.x * px + 14, (gl.h - hh.y) * px - 14);
          }
        }),
        transparent: true,
        depthWrite: false,
        roughness: 0.1,
        metalness: 0.2,
      }),
    );
    pane.name = 'cristal';
    pane.userData.recon = 'after';
    pane.position.set(cx, cy, z + 0.03);
    g.add(pane);
  }
  root.add(g);
}

/** Exporta la escena a GLB y devuelve una URL blob para model-viewer. */
export async function dioramaUrl(spec: DioramaSpec, real = false, blood?: BloodSpec, gun?: TrajectorySpec, info: SceneInfo = { era: 'modern' }): Promise<{ url: string; scene: THREE.Group }> {
  const tex = await loadScene(info.place);
  const opts: SceneOpts = { ...info, tex };
  const scene = real ? buildRoom(spec, blood, gun, opts) : buildDiorama(spec, opts);
  const glb = (await new GLTFExporter().parseAsync(scene, { binary: true })) as ArrayBuffer;
  return { url: URL.createObjectURL(new Blob([glb], { type: 'model/gltf-binary' })), scene };
}
