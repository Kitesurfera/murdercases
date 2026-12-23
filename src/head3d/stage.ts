// Fase 50: el estudio donde se fotografían las cabezas. Un solo dibujante (WebGL) para todas las fotos y las caras vivas.
import * as THREE from 'three';
import type { Head3D } from './head';

/** Los mismos fondos que la foto dibujada: carné, foto de familia y reseña policial. */
export type Backdrop = 'id' | 'photo' | 'booking';

/** Proporción del retrato (100 × 110). */
export const ASPECT = 100 / 110;

export class Stage {
  readonly renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private cam = new THREE.PerspectiveCamera(18, ASPECT, 4, 40);
  private key = new THREE.DirectionalLight('#fff4e8', 2);
  private rim = new THREE.DirectionalLight('#d8e4ff', 1.2);
  private hemi = new THREE.HemisphereLight('#f0f1f4', '#a88f80', 1);
  private backs = new Map<string, THREE.Texture>();
  private envs = new Map<string, THREE.Texture>();

  constructor() {
    const r = new THREE.WebGLRenderer({ antialias: true, alpha: false, preserveDrawingBuffer: true, powerPreference: 'low-power' });
    r.setPixelRatio(1);
    r.toneMapping = THREE.NeutralToneMapping;
    r.shadowMap.enabled = true;
    r.shadowMap.type = THREE.PCFShadowMap;
    this.renderer = r;
    this.key.castShadow = true;
    this.key.shadow.mapSize.set(1024, 1024);
    Object.assign(this.key.shadow.camera, { left: -2.4, right: 2.4, top: 2, bottom: -3, near: 1, far: 16 });
    this.key.shadow.radius = 4;
    this.key.shadow.bias = -0.0006;
    this.key.shadow.normalBias = 0.02;
    this.scene.add(this.key, this.key.target, this.rim, this.rim.target, this.hemi);
  }

  private back(kind: Backdrop, tint = '#26303c'): THREE.Texture {
    const k = kind + tint;
    const hit = this.backs.get(k);
    if (hit) return hit;
    const c = document.createElement('canvas');
    c.width = 400;
    c.height = 440;
    const g = c.getContext('2d')!;
    const lin = g.createLinearGradient(0, 0, 0, 440);
    const [a, b] = kind === 'id' ? ['#dfe3e7', '#b9c0c8'] : kind === 'photo' ? ['#8c8478', '#3f3b36'] : [tint, '#0e1115'];
    lin.addColorStop(0, a);
    lin.addColorStop(1, b);
    g.fillStyle = lin;
    g.fillRect(0, 0, 400, 440);
    const spot = g.createRadialGradient(200, 160, 10, 200, 160, 230);
    spot.addColorStop(0, `rgba(255,255,255,${kind === 'id' ? 0.35 : 0.14})`);
    spot.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = spot;
    g.fillRect(0, 0, 400, 440);
    if (kind === 'id') {
      // la sombra suave de la cabeza en la pared del fotomatón
      const sh = g.createRadialGradient(248, 215, 20, 248, 215, 165);
      sh.addColorStop(0, 'rgba(20,24,30,.34)');
      sh.addColorStop(1, 'rgba(20,24,30,0)');
      g.fillStyle = sh;
      g.fillRect(0, 0, 400, 440);
    }
    if (kind === 'booking')
      [80, 140, 200, 260, 320, 380].forEach((y) => {
        g.fillStyle = 'rgba(255,255,255,.13)';
        g.fillRect(0, y, 400, 2);
        g.fillStyle = 'rgba(255,255,255,.4)';
        g.fillRect(0, y - 1, 32, 4);
      });
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    this.backs.set(k, t);
    return t;
  }

  /** La luz del estudio, para los reflejos en ojos, piel y gafas. */
  private env(kind: Backdrop): THREE.Texture {
    const hit = this.envs.get(kind);
    if (hit) return hit;
    const s = new THREE.Scene();
    s.background = new THREE.Color(kind === 'id' ? '#3a3e43' : '#1c1e22');
    const box = (x: number, y: number, z: number, w: number, h: number, c: string, p: number) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(p), side: THREE.DoubleSide }));
      m.position.set(x, y, z);
      m.lookAt(0, 0, 0);
      s.add(m);
    };
    box(-3.4, 2.6, 4.4, 2.6, 3, '#fff3e4', kind === 'id' ? 8 : 9);
    box(5, 1, 2, 2, 5, '#dfeaff', kind === 'id' ? 2.6 : 1.4);
    box(0, 6, -1, 5, 3, '#ffffff', 1.8);
    const pm = new THREE.PMREMGenerator(this.renderer);
    const t = pm.fromScene(s, 0.03).texture;
    pm.dispose();
    this.envs.set(kind, t);
    return t;
  }

  /** Enfoca y dibuja. `turn`: cuánto gira la cabeza; `zoom`: 1, el retrato de la ficha. */
  draw(head: Head3D, o: { kind: Backdrop; w: number; h: number; turn?: number; nod?: number; tilt?: number; tint?: string; light?: 1 | -1; exposure?: number; back?: THREE.Color }) {
    const { renderer: r, scene, cam, key, rim } = this;
    // cambiar el tamaño vacía el lienzo entero: solo si de verdad cambia
    if (r.domElement.width !== o.w || r.domElement.height !== o.h) r.setSize(o.w, o.h, false);
    const y = head.eyes[1];
    const side = o.light ?? 1;
    scene.background = o.back ?? this.back(o.kind, o.tint);
    scene.environment = this.env(o.kind);
    scene.environmentIntensity = o.kind === 'id' ? 0.6 : 0.5;
    r.toneMappingExposure = o.exposure ?? 0.92;
    key.intensity = o.kind === 'id' ? 1.55 : 1.8;
    key.position.set(-3 * side, y + 2.6, 6);
    key.target.position.set(0, y - 0.4, 0);
    rim.intensity = o.kind === 'id' ? 1.8 : 2.6;
    rim.position.set(4 * side, y + 2, -3);
    rim.target.position.set(0, y - 0.3, 0);
    this.hemi.intensity = o.kind === 'id' ? 1.75 : 1.5;
    cam.aspect = o.w / o.h;
    cam.position.set(0, y - 0.3, 13.6);
    cam.lookAt(0, y - 0.45, 0);
    cam.updateProjectionMatrix();
    const g = head.group;
    g.rotation.set(o.nod ?? 0, o.turn ?? 0, o.tilt ?? 0);
    scene.add(g);
    r.render(scene, cam);
    scene.remove(g);
    return r.domElement;
  }

  dispose() {
    this.renderer.dispose();
  }
}
