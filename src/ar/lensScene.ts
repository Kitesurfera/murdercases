// Escena a tamaño real dentro de la lente RA (cámara + giroscopio).
// Dibuja sobre el suelo de verdad, a su escala real, el cuerpo tapado con una sábana, la sangre, el cordón policial
// y un cono numerado junto a cada prueba encontrada. Se supone el móvil a la altura de los ojos (EYE).
// Marco terrestre como en orientation.ts: x = este, y = norte, z = arriba.
import * as THREE from 'three';
import { rng } from '../game/rng';
import type { Basis } from './orientation';

/** Altura del móvil sobre el suelo, en metros. */
export const EYE = 1.45;
const DEG = Math.PI / 180;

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
}

export class LensScene {
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(62, 1, 0.05, 60);
  /** Todo lo que gira con el rumbo inicial del móvil. */
  private world = new THREE.Group();
  private tents = new Map<string, THREE.Object3D>();

  constructor(
    private canvas: HTMLCanvasElement,
    seed: number,
  ) {
    this.renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setClearColor(0x000000, 0);
    this.camera.position.set(0, 0, EYE);
    this.scene.add(this.world);
    const r = rng(seed ^ 0x5ce4e);

    // El cuerpo, delante de ti al abrir la lente, a poco más de un metro.
    const body = new THREE.Mesh(
      new THREE.PlaneGeometry(2.4, 2.4),
      new THREE.MeshBasicMaterial({ map: sheetTexture(), transparent: true, depthWrite: false, opacity: 0.97 }),
    );
    const at = spotPos(r.range(-15, 15), 1.15, 0.003);
    body.position.copy(at);
    body.rotation.z = r.range(0, 359) * DEG;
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

  /** Pone un cono numerado en el suelo junto a cada prueba encontrada. */
  setFound(spots: LensSpot[], found: string[]) {
    for (const [id, obj] of this.tents) {
      if (!found.includes(id)) {
        this.world.remove(obj);
        this.tents.delete(id);
      }
    }
    found.forEach((id, i) => {
      if (this.tents.has(id)) return;
      const s = spots.find((x) => x.id === id);
      if (!s) return;
      const t = tent(i + 1);
      // Un poco más cerca que la prueba, para que no la tape.
      t.position.copy(spotPos(s.yaw + 4, Math.max(0.6, s.dist - 0.25), 0));
      t.rotation.z = -(s.yaw + 4) * DEG;
      this.world.add(t);
      this.tents.set(id, t);
    });
  }

  render(b: Basis, w: number, h: number) {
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
