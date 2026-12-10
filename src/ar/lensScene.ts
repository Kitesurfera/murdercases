// Escena a tamaño real dentro de la lente RA (cámara + giroscopio).
// Dibuja sobre el suelo de verdad, a su escala real, el cuerpo tapado con una sábana, la sangre, el cordón policial
// y un cono numerado junto a cada prueba encontrada. Se supone el móvil a la altura de los ojos (EYE).
// Fase 37C: el cuerpo es la víctima en 3D bajo una sábana de tela; las pruebas del suelo son el objeto de verdad,
// que la linterna (una luz de foco que sale del móvil) ilumina al pasar; el luminol brilla en azul con la luz UV.
// Marco terrestre como en orientation.ts: x = este, y = norte, z = arriba.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { rng } from '../game/rng';
import type { Bleed, Era } from './era';
import { evidenceModel, isFixture, markDecal } from './evidence3d';
import type { VictimPerson } from './figure';
import { Kit } from './furniture';
import { coveredBody } from './lensBody';
import type { Basis } from './orientation';

/** Altura del móvil sobre el suelo, en metros. */
export const EYE = 1.45;
const DEG = Math.PI / 180;
/** Radio del haz de la linterna, en grados (el mismo círculo que dibuja ArLens). */
const BEAM = 12;

/** Punto en el suelo (o a una altura) a partir de rumbo relativo, distancia horizontal y altura. */
export function spotPos(yawDeg: number, dist: number, h: number): THREE.Vector3 {
  return new THREE.Vector3(Math.sin(yawDeg * DEG) * dist, Math.cos(yawDeg * DEG) * dist, h);
}

function canvasTex(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d')!);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

/**
 * El cuerpo tapado con una sábana, visto desde arriba, con la sangre que asoma por debajo junto a la cabeza
 * (2,4 × 2,4 m; la cabeza hacia la izquierda de la textura). Fase 36: sustituye a la silueta de tiza, que es cosa
 * de películas; hasta que el juez ordena el levantamiento, el cadáver se queda en la escena, cubierto.
 */
function sheetTexture() {
  return canvasTex(1024, 1024, (g) => {
    g.translate(512, 512);
    g.scale(2.2, 2.2);
    const blob = (x: number, y: number, rx: number, ry: number, rot: number) => {
      g.beginPath();
      g.ellipse(x, y, rx, ry, rot, 0, Math.PI * 2);
      g.fill();
    };
    // Sangre que sale por debajo de la sábana, junto a la cabeza
    g.fillStyle = 'rgba(70,4,10,0.9)';
    blob(-152, 50, 44, 27, 0.5);
    blob(-122, 78, 22, 12, -0.2);
    blob(-180, 22, 17, 24, 0.2);
    blob(-100, 92, 9, 6, 0.4);
    // borde más claro, donde la sangre es más fina y empieza a secarse
    g.strokeStyle = 'rgba(130,20,24,0.55)';
    g.lineWidth = 2;
    g.beginPath();
    g.ellipse(-152, 50, 44, 27, 0.5, 0.6, 2.9);
    g.stroke();
    // Asoma por debajo la suela de un zapato (los pies levantan la tela en el otro extremo)
    g.fillStyle = '#1d1a18';
    blob(204, -30, 10, 15, 0.15);
    g.fillStyle = '#2b2724';
    blob(201, -30, 7, 12, 0.15);
    // Contorno de la sábana: estrecha sobre la cabeza, ancha en los hombros y levantada por los pies; cae hasta el suelo
    const pts: [number, number][] = [
      [-170, -2], [-164, -36], [-142, -56], [-104, -70], [-62, -92], [-8, -88], [48, -80], [104, -74], [150, -78],
      [184, -66], [200, -38], [194, -6], [202, 30], [186, 70], [138, 76], [84, 80], [26, 90], [-34, 94], [-84, 86],
      [-120, 70], [-150, 56], [-166, 30],
    ];
    const outline = () => {
      g.beginPath();
      const mid = (a: [number, number], b: [number, number]) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
      const m0 = mid(pts[pts.length - 1], pts[0]);
      g.moveTo(m0[0], m0[1]);
      for (let i = 0; i < pts.length; i++) {
        const p = pts[i];
        const m = mid(p, pts[(i + 1) % pts.length]);
        g.quadraticCurveTo(p[0], p[1], m[0], m[1]);
      }
      g.closePath();
    };
    g.save();
    g.shadowColor = 'rgba(0,0,0,0.5)';
    g.shadowBlur = 18;
    g.shadowOffsetY = 5;
    g.fillStyle = '#cfccc3';
    outline();
    g.fill();
    g.restore();
    // Volumen: luz sobre la cabeza, el pecho, las piernas y los pies; el resto cae a la sombra
    g.save();
    outline();
    g.clip();
    const lump = (x: number, y: number, rx: number, ry: number, a = 0.95) => {
      g.save();
      g.translate(x, y);
      g.scale(1, ry / rx);
      const gr = g.createRadialGradient(-rx * 0.15, -rx * 0.2, 0, 0, 0, rx);
      gr.addColorStop(0, `rgba(252,251,247,${a})`);
      gr.addColorStop(1, 'rgba(252,251,247,0)');
      g.fillStyle = gr;
      g.beginPath();
      g.arc(0, 0, rx, 0, Math.PI * 2);
      g.fill();
      g.restore();
    };
    lump(-124, 0, 34, 28);
    lump(-60, -4, 46, 52, 0.9);
    lump(-6, 2, 58, 40, 0.9);
    lump(80, -20, 70, 17, 0.8);
    lump(82, 24, 68, 17, 0.8);
    lump(172, -30, 20, 16);
    lump(170, 32, 18, 15);
    g.filter = 'blur(5px)';
    // Sombra junto al borde, donde la tela cae al suelo, y el surco entre las piernas
    g.strokeStyle = 'rgba(0,0,0,0.13)';
    g.lineWidth = 20;
    outline();
    g.stroke();
    g.filter = 'blur(2px)';
    g.strokeStyle = 'rgba(0,0,0,0.16)';
    g.lineWidth = 6;
    g.beginPath();
    g.moveTo(36, 2);
    g.bezierCurveTo(90, 6, 130, -2, 196, 4);
    g.stroke();
    // Pliegues que bajan de los hombros, las caderas y las rodillas hacia el suelo
    g.filter = 'blur(1.5px)';
    g.strokeStyle = 'rgba(60,58,54,0.14)';
    g.lineWidth = 3;
    for (const [x0, y0, cx, cy, x1, y1] of [
      [-74, -40, -70, -66, -84, -88],
      [-40, -46, -30, -70, -44, -90],
      [-80, 44, -70, 66, -96, 84],
      [-20, 40, -6, 66, -24, 92],
      [40, -30, 52, -56, 36, -80],
      [44, 36, 58, 60, 40, 86],
      [120, -36, 128, -56, 116, -74],
      [124, 40, 136, 58, 128, 76],
      [-142, -22, -152, -38, -156, -50],
    ])
      g.beginPath(), g.moveTo(x0, y0), g.quadraticCurveTo(cx, cy, x1, y1), g.stroke();
    g.filter = 'none';
    // La sangre ha calado la tela junto a la cabeza
    const soak = g.createRadialGradient(-134, 34, 2, -134, 34, 30);
    soak.addColorStop(0, 'rgba(128,14,22,0.55)');
    soak.addColorStop(1, 'rgba(128,14,22,0)');
    g.fillStyle = soak;
    g.beginPath();
    g.arc(-134, 34, 30, 0, Math.PI * 2);
    g.fill();
    g.restore();
  });
}

function tapeTexture() {
  return canvasTex(512, 64, (g) => {
    for (let x = -64; x < 512; x += 32) {
      g.fillStyle = (x / 32) % 2 === 0 ? '#f2c230' : '#111';
      g.beginPath();
      g.moveTo(x, 64);
      g.lineTo(x + 32, 0);
      g.lineTo(x + 64, 0);
      g.lineTo(x + 32, 64);
      g.fill();
    }
  });
}

function tentTexture(n: number) {
  return canvasTex(128, 128, (g) => {
    g.fillStyle = '#f2c230';
    g.fillRect(0, 0, 128, 128);
    g.strokeStyle = '#111';
    g.lineWidth = 6;
    g.strokeRect(6, 6, 116, 116);
    g.fillStyle = '#111';
    g.font = 'bold 86px sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(String(n), 64, 70);
  });
}

/** Cono de pruebas: dos cartones amarillos en forma de A, de 16 cm. */
function tent(n: number) {
  const face = new THREE.MeshBasicMaterial({ map: tentTexture(n), side: THREE.DoubleSide });
  const t = new THREE.Group();
  for (const side of [-1, 1]) {
    const card = new THREE.Mesh(new THREE.PlaneGeometry(0.16, 0.13), face);
    card.rotation.x = Math.PI / 2 + side * 0.38;
    card.position.set(0, side * 0.025, 0.062);
    t.add(card);
  }
  return t;
}

/** Sombra de contacto: una mancha oscura y difusa bajo lo que está en el suelo, para que no parezca flotar. */
function contactShadow(w: number, d: number, a = 0.45) {
  const tex = canvasTex(128, 128, (g) => {
    const gr = g.createRadialGradient(64, 64, 8, 64, 64, 62);
    gr.addColorStop(0, `rgba(0,0,0,${a})`);
    gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gr;
    g.fillRect(0, 0, 128, 128);
  });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false }));
  m.position.z = 0.002;
  return m;
}

/** Rastro de luminol: manchas y gotas que brillan en azul (se suma a la imagen de la cámara). */
function luminol(seed: number) {
  const r = rng(seed ^ 0x1a11);
  const tex = canvasTex(256, 256, (g) => {
    g.filter = 'blur(3px)';
    g.fillStyle = '#fff';
    // Un barrido (alguien limpió) y gotas alrededor
    g.globalAlpha = 0.75;
    g.beginPath();
    g.ellipse(128, 128, 70 + r.next() * 30, 26 + r.next() * 12, r.next() * 3, 0, Math.PI * 2);
    g.fill();
    for (let i = 0; i < 14; i++) {
      g.globalAlpha = 0.5 + r.next() * 0.5;
      const a = r.next() * Math.PI * 2;
      const d = 40 + r.next() * 70;
      g.beginPath();
      g.arc(128 + Math.cos(a) * d, 128 + Math.sin(a) * d, 3 + r.next() * 9, 0, Math.PI * 2);
      g.fill();
    }
  });
  const mat = new THREE.MeshBasicMaterial({ map: tex, color: '#4fb8ff', transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(0.6, 0.6), mat);
  m.position.z = 0.004;
  return m;
}

/** Orientación de la cámara de three a partir de los ejes de la pantalla (mira hacia -z local, +y arriba). */
export function basisQuaternion(b: Basis, out = new THREE.Quaternion()): THREE.Quaternion {
  const m = new THREE.Matrix4().makeBasis(new THREE.Vector3(...b.r), new THREE.Vector3(...b.u), new THREE.Vector3(-b.f[0], -b.f[1], -b.f[2]));
  return out.setFromRotationMatrix(m);
}

export interface LensSpot {
  id: string;
  yaw: number;
  dist: number;
  h: number;
  emoji?: string;
  label?: string;
  uv?: boolean;
}

/** Lo que sabe la lente del caso: la víctima, cómo sangró y la época (para la ropa y los materiales). */
export interface LensCase {
  victim?: VictimPerson;
  bleed?: Bleed;
  era?: Era;
}

interface Shown {
  obj: THREE.Object3D;
  /** Rastro de luminol: solo con la luz UV. */
  glow?: THREE.MeshBasicMaterial;
  mats: { m: THREE.Material; opacity: number; transparent: boolean; depthWrite: boolean }[];
  fade: number;
}

export class LensScene {
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(62, 1, 0.05, 60);
  /** Todo lo que gira con el rumbo inicial del móvil. */
  private world = new THREE.Group();
  private tents = new Map<string, THREE.Object3D>();
  /** Las pruebas del suelo en 3D (objeto, rastro pintado o luminol), por id. */
  private shown = new Map<string, Shown>();
  private kit: Kit;
  /** Ids de las pruebas que se ven en 3D (la lente no les pone el emoji encima). */
  readonly solid = new Set<string>();
  /** Dónde queda cada prueba del suelo, apartada del cuerpo si caía debajo (rumbo y distancia). */
  readonly spot = new Map<string, { yaw: number; dist: number }>();
  private footprint = { x: 0, y: 0, turn: 0, box: [0, 0, 0, 0] as [number, number, number, number] };

  /** ¿Está este punto del suelo a menos de `m` metros del cuerpo tapado? */
  private onBody(p: THREE.Vector3, m: number) {
    const f = this.footprint;
    const dx = p.x - f.x;
    const dy = p.y - f.y;
    const c = Math.cos(-f.turn);
    const sn = Math.sin(-f.turn);
    const lx = dx * c - dy * sn;
    const ly = dx * sn + dy * c;
    return lx > f.box[0] - m && lx < f.box[1] + m && ly > f.box[2] - m && ly < f.box[3] + m;
  }

  /** Aparta del cuerpo una prueba del suelo: un poco más lejos o un poco a un lado. */
  private clear(s: LensSpot) {
    if (s.h > 0.1) return { yaw: s.yaw, dist: s.dist };
    for (let k = 0; k < 40; k++) {
      const dist = Math.min(2.5, s.dist + (k % 8) * 0.18);
      const yaw = s.yaw + (Math.floor(k / 8) % 2 ? -1 : 1) * Math.floor((k + 8) / 16) * 9;
      if (!this.onBody(spotPos(yaw, dist, 0), 0.22)) return { yaw, dist };
    }
    return { yaw: s.yaw, dist: s.dist };
  }

  constructor(
    private canvas: HTMLCanvasElement,
    private seed: number,
    info: LensCase = {},
  ) {
    this.renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setClearColor(0x000000, 0);
    this.camera.position.set(0, 0, EYE);
    this.scene.add(this.world);
    const r = rng(seed ^ 0x5ce4e);
    this.kit = new Kit(info.era ?? 'modern', '#7a2630', {}, rng(seed ^ 0xd3c0).next);

    // Reflejos de una habitación (para que el acero, el cristal y la sangre húmeda brillen), con el techo arriba (z).
    try {
      const pm = new THREE.PMREMGenerator(this.renderer);
      this.scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture;
      this.scene.environmentIntensity = 0.5;
      this.scene.environmentRotation.set(-Math.PI / 2, 0, 0);
      pm.dispose();
    } catch {
      // Sin reflejos: las luces bastan.
    }
    // Luz de la habitación, suave, y la linterna: un foco que sale del móvil hacia donde apunta.
    const sky = new THREE.HemisphereLight('#f1eee8', '#4a443e', 0.9);
    sky.position.set(0, 0, 1);
    this.scene.add(sky);
    const sun = new THREE.DirectionalLight('#ffffff', 0.45);
    sun.position.set(1.2, -0.8, 3);
    this.scene.add(sun);
    const torch = new THREE.SpotLight('#fff1d6', 9, 0, BEAM * 1.35 * DEG, 0.6, 2);
    this.camera.add(torch);
    this.camera.add(torch.target);
    torch.target.position.set(0, 0, -1);
    this.scene.add(this.camera);

    // El cuerpo, delante de ti al abrir la lente, a poco más de un metro.
    const at = spotPos(r.range(-15, 15), 1.15, 0.003);
    const turn = r.range(0, 359) * DEG;
    let body: THREE.Object3D;
    try {
      // La víctima tapada con la sábana (marco de la figura: y arriba), puesta de pie en el marco de la lente (z arriba).
      const covered = coveredBody(this.kit, info.victim ?? { gender: 'm', avatar: seed, outfit: 'suit' }, info.bleed === undefined ? 'head' : info.bleed, seed);
      covered.rotation.x = Math.PI / 2;
      body = new THREE.Group();
      body.add(covered);
      const shade = contactShadow(2.3, 1.3, 0.5);
      shade.position.x = 0.12;
      body.add(shade);
    } catch {
      body = new THREE.Mesh(
        new THREE.PlaneGeometry(2.4, 2.4),
        new THREE.MeshBasicMaterial({ map: sheetTexture(), transparent: true, depthWrite: false, opacity: 0.97 }),
      );
    }
    body.name = 'cuerpo';
    // Lo que ocupa en el suelo (con la sábana y la sangre), para no poner pruebas debajo.
    const box = new THREE.Box3().setFromObject(body);
    this.footprint = { x: at.x, y: at.y, turn, box: [box.min.x, box.max.x, box.min.y, box.max.y] };
    body.position.copy(at);
    body.rotation.z = turn;
    this.world.add(body);

    // Cordón policial alrededor (postes cada 45°, a 2,8 m), con la cinta a 90 cm del suelo.
    const R = 2.8;
    const tapeMat = new THREE.MeshBasicMaterial({ map: tapeTexture(), side: THREE.DoubleSide, transparent: true, opacity: 0.85 });
    const postMat = new THREE.MeshBasicMaterial({ color: '#3a3f47' });
    const posts = 8;
    const start = r.range(0, 44);
    for (let i = 0; i < posts; i++) {
      const a0 = start + (360 / posts) * i;
      const a1 = a0 + 360 / posts;
      const p0 = spotPos(a0, R, 0);
      const p1 = spotPos(a1, R, 0);
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.03, 1.0, 8), postMat);
      post.rotation.x = Math.PI / 2;
      post.position.set(p0.x, p0.y, 0.5);
      this.world.add(post);
      const len = p0.distanceTo(p1);
      const tape = new THREE.Mesh(new THREE.PlaneGeometry(len, 0.075), tapeMat);
      tape.position.set((p0.x + p1.x) / 2, (p0.y + p1.y) / 2, 0.9 - (i % 2) * 0.04);
      // De pie (giro en x) y luego a lo largo del tramo entre los dos postes (giro en z).
      tape.rotation.order = 'ZXY';
      tape.rotation.set(Math.PI / 2, 0, Math.atan2(p1.y - p0.y, p1.x - p0.x));
      this.world.add(tape);
    }
  }

  /** Rumbo (grados) hacia el que miraba el móvil al abrir la lente: ahí queda «delante». */
  setBase(baseYawDeg: number) {
    this.world.rotation.z = -baseYawDeg * DEG;
  }

  /**
   * Las pruebas que están en el suelo, en 3D en su sitio: el objeto (a su tamaño), el rastro pintado (gotas,
   * pisadas, surcos) o el luminol. Lo que está a la altura de un mueble o de una pared se queda en la lente
   * como un emoji, porque aquí no hay muebles en los que apoyarlo; tampoco lo que está en algo fijo (una puerta).
   */
  setItems(spots: LensSpot[]) {
    for (const s of spots) if (!this.spot.has(s.id)) this.spot.set(s.id, this.clear(s));
    spots.forEach((s0, i) => {
      const s = { ...s0, ...this.spot.get(s0.id) };
      if (this.shown.has(s.id) || s.h > 0.1 || !s.emoji || isFixture(s.emoji)) return;
      const f = { emoji: s.emoji, label: s.label ?? '' };
      let obj: THREE.Object3D;
      let glow: THREE.MeshBasicMaterial | undefined;
      if (s.uv) {
        const m = luminol(this.seed * 13 + i);
        glow = m.material as THREE.MeshBasicMaterial;
        obj = m;
      } else {
        const decal = markDecal(this.kit, f);
        const g = new THREE.Group();
        if (decal) {
          // El rastro (ya tumbado: aquí z es arriba) sale de la prueba hacia fuera, alejándose de ti.
          decal.position.set(-0.12, 0, 0.003);
          g.add(decal);
          g.rotation.z = (90 - s.yaw) * DEG;
        } else {
          const model = evidenceModel(this.kit, f, this.seed * 31 + i);
          const size = model.userData.size as THREE.Vector3;
          model.rotation.y = rng(this.seed + i * 7).next() * Math.PI * 2;
          const up = new THREE.Group();
          up.rotation.x = Math.PI / 2;
          up.add(model);
          g.add(up);
          g.add(contactShadow(Math.max(size.x, size.z) * 1.4 + 0.04, Math.max(size.x, size.z) * 1.4 + 0.04, 0.55));
        }
        obj = g;
      }
      obj.position.copy(spotPos(s.yaw, s.dist, 0));
      if (s.uv) obj.position.z = 0.004;
      const mats: Shown['mats'] = [];
      obj.traverse((o) => {
        const mesh = o as THREE.Mesh;
        if (!mesh.isMesh || glow) return;
        // Materiales propios: se aparecen poco a poco con la linterna.
        const list = (Array.isArray(mesh.material) ? mesh.material : [mesh.material]).map((m) => m.clone());
        mesh.material = list.length === 1 ? list[0] : list;
        for (const m of list) mats.push({ m, opacity: m.opacity, transparent: m.transparent, depthWrite: m.depthWrite });
      });
      obj.visible = false;
      this.world.add(obj);
      this.shown.set(s.id, { obj, glow, mats, fade: -1 });
      this.solid.add(s.id);
    });
  }

  /** Pone un cono numerado en el suelo junto a cada prueba encontrada. */
  setFound(spots: LensSpot[], found: string[]) {
    this.found = found;
    for (const [id, obj] of this.tents) {
      if (!found.includes(id)) {
        this.world.remove(obj);
        this.tents.delete(id);
      }
    }
    found.forEach((id, i) => {
      if (this.tents.has(id)) return;
      const s0 = spots.find((x) => x.id === id);
      if (!s0) return;
      const s = { ...s0, ...this.spot.get(id) };
      const t = tent(i + 1);
      // Al lado de la prueba (unos 25 cm), por el lado que no da al cuerpo; las de los muebles, más cerca de ti.
      const side = ((0.25 / Math.max(0.6, s.dist)) * 180) / Math.PI;
      let at = spotPos(s.yaw + side, s.dist, 0);
      if (s.h > 0.1) at = spotPos(s.yaw + 4, Math.max(0.6, s.dist - 0.25), 0);
      else if (this.onBody(at, 0.08)) at = spotPos(s.yaw - side, s.dist, 0);
      t.position.copy(at);
      t.rotation.z = -(s.yaw + side) * DEG;
      this.world.add(t);
      this.tents.set(id, t);
    });
  }

  private found: string[] = [];
  private v = new THREE.Vector3();

  /**
   * Cada prueba del suelo aparece al pasarle la linterna (y del todo cuando ya está encontrada); el luminol, solo
   * con la luz UV encendida.
   */
  private reveal(b: Basis, uv: boolean) {
    const f = new THREE.Vector3(...b.f);
    for (const [id, s] of this.shown) {
      s.obj.getWorldPosition(this.v);
      this.v.z -= EYE;
      const ang = Math.acos(Math.max(-1, Math.min(1, this.v.normalize().dot(f)))) / DEG;
      const lit = Math.max(0, Math.min(1, (BEAM + 2 - ang) / 8));
      const found = this.found.includes(id);
      let o = found ? 1 : lit;
      if (s.glow) o = uv ? (found ? 0.95 : lit * 0.95) : 0;
      if (Math.abs(o - s.fade) < 0.01) continue;
      s.fade = o;
      s.obj.visible = o > 0.01;
      if (s.glow) {
        s.glow.opacity = o;
        continue;
      }
      for (const x of s.mats) {
        const solid = o >= 0.99;
        x.m.transparent = solid ? x.transparent : true;
        x.m.opacity = x.opacity * o;
        x.m.depthWrite = solid ? x.depthWrite : false;
      }
    }
  }

  render(b: Basis, w: number, h: number, uv = false) {
    this.reveal(b, uv);
    const c = this.canvas;
    if (c.width !== Math.round(w * this.renderer.getPixelRatio()) || c.height !== Math.round(h * this.renderer.getPixelRatio())) {
      this.renderer.setSize(w, h, false);
      this.camera.aspect = w / h;
      this.camera.updateProjectionMatrix();
    }
    basisQuaternion(b, this.camera.quaternion);
    this.renderer.render(this.scene, this.camera);
  }

  dispose() {
    this.scene.environment?.dispose();
    this.scene.traverse((o) => {
      const mesh = o as THREE.Mesh;
      if (mesh.geometry) mesh.geometry.dispose();
      const mats = mesh.material ? (Array.isArray(mesh.material) ? mesh.material : [mesh.material]) : [];
      for (const m of mats) {
        (m as THREE.MeshBasicMaterial).map?.dispose();
        m.dispose();
      }
    });
    this.renderer.dispose();
  }
}
