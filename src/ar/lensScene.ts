// Escena a tamaño real dentro de la lente RA (cámara + giroscopio).
// Dibuja sobre el suelo de verdad, a su escala real, la silueta de tiza, la sangre, el cordón policial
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

/** Silueta de tiza y charco de sangre (2,4 × 2,4 m; la cabeza hacia la izquierda de la textura). */
function chalkTexture() {
  return canvasTex(1024, 1024, (g) => {
    g.translate(512, 512);
    g.scale(2.2, 2.2);
    g.fillStyle = 'rgba(120,8,18,0.8)';
    g.beginPath();
    g.ellipse(-92, 22, 46, 30, 0.4, 0, Math.PI * 2);
    g.fill();
    g.beginPath();
    g.ellipse(-60, 34, 18, 12, -0.3, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = 'rgba(250,250,245,0.95)';
    g.lineWidth = 5;
    g.lineJoin = 'round';
    g.beginPath();
    g.arc(-118, 0, 34, 0, Math.PI * 2);
    g.moveTo(-84, -40);
    g.lineTo(-20, -42);
    g.lineTo(-60, -110);
    g.lineTo(-44, -118);
    g.lineTo(10, -46);
    g.lineTo(40, -44);
    g.lineTo(150, -70);
    g.lineTo(160, -40);
    g.lineTo(56, -14);
    g.lineTo(56, 14);
    g.lineTo(160, 40);
    g.lineTo(150, 70);
    g.lineTo(40, 44);
    g.lineTo(10, 46);
    g.lineTo(-30, 108);
    g.lineTo(-46, 100);
    g.lineTo(-20, 42);
    g.lineTo(-84, 40);
    g.closePath();
    g.stroke();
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
    const chalk = new THREE.Mesh(
      new THREE.PlaneGeometry(2.4, 2.4),
      new THREE.MeshBasicMaterial({ map: chalkTexture(), transparent: true, depthWrite: false, opacity: 0.92 }),
    );
    const at = spotPos(r.range(-15, 15), 1.15, 0.003);
    chalk.position.copy(at);
    chalk.rotation.z = r.range(0, 359) * DEG;
    this.world.add(chalk);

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
