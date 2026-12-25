// Fase 62: la calle de la llegada (el coche patrulla, la cinta, la puerta precintada) y de la detención (sale entre
// dos agentes). Se monta sola para cada caso: ver nightPlan.ts. La imagen pasa por el mismo revelado de cine que las
// escenas (cine.ts), y baja de calidad si el aparato no puede.
import * as THREE from 'three';
import { Reflector } from 'three/examples/jsm/objects/Reflector.js';
import { Cine, softwareGL } from './cine';
import { type MocapData, MocapBody, newPose, sample } from './mocap';
import { buildFront, type Front } from './nightFronts';
import { Kit, type Patrol, V, glow, lit, paint, patrol, rng, std, tape, tapeTexture } from './nightKit';
import { POLICE, type StreetSpec } from './nightPlan';
import { CULPRIT_COLOR } from './reconPlayer';
import type { Lang } from '../game/types';

/** Los planos: la llegada, la fachada entera, la cinta, las ventanas, la puerta precintada y la detención. */
export type Shot = 'arrive' | 'wide' | 'tape' | 'windows' | 'door' | 'hold' | 'arrest';

export interface NightOptions {
  lang: Lang;
  /** Con ellos, la detención: la puerta abierta y quien sale. */
  arrest?: { mocap: MocapData; female: boolean };
  /** Calidad fija (para las pruebas y las muestras). */
  force?: boolean;
}

const clamp = (x: number) => Math.min(1, Math.max(0, x));
const sm = (x: number) => ((x = clamp(x)), x * x * (3 - 2 * x));
const mix = (a: number, b: number, u: number) => a + (b - a) * u;

type Cam = [px: number, py: number, pz: number, tx: number, ty: number, tz: number, fov: number];

/** Cuánto dura la detención (s) y cuándo salta la foto. */
export const ARREST_S = 11;
export const PHOTO_AT = 7.6;
/** Los fogonazos de la prensa. */
const FLASHES = [2.3, 3.5, 3.75, 5.2, 6.3, 6.5, PHOTO_AT];

export class NightStreet {
  readonly scene = new THREE.Scene();
  readonly cam = new THREE.PerspectiveCamera(44, 16 / 9, 0.05, 160);
  private readonly r: THREE.WebGLRenderer;
  private readonly cine: Cine;
  private readonly cars: Patrol[];
  private readonly front: Front;
  private readonly waves: ((t: number) => void)[] = [];
  private readonly rain: THREE.ShaderMaterial | null = null;
  private readonly mirror: Reflector | null = null;
  private readonly torch = new THREE.SpotLight('#fff0d2', 0, 14, 0.34, 0.85, 1.4);
  private readonly press = new THREE.PointLight('#eef4ff', 0, 18, 1.4);
  private readonly night: number;
  private readonly actors: { b: MocapBody; dx: number; dz: number; ph: number }[] = [];
  private readonly path = new THREE.CatmullRomCurve3([V(0, 0, -1.7), V(0, 0, 1), V(0, 0, 4), V(-0.6, 0, 6.2), V(-1.7, 0, 7.7), V(-2.4, 0, 8.4)]);
  private readonly floor: { y: number; z: number }[] = [];
  private step = 0;
  private dpr = 1;
  private frames = { n: 0, sum: 0, seen: 0 };
  /** No puede ni con lo mínimo: que siga la apertura de siempre. */
  dead = false;

  constructor(
    canvas: HTMLCanvasElement,
    readonly spec: StreetSpec,
    private readonly o: NightOptions,
  ) {
    const r = (this.r = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', preserveDrawingBuffer: !!o.force }));
    if (!o.force && softwareGL(r)) {
      r.dispose();
      throw new Error('noche: sin tarjeta gráfica');
    }
    r.shadowMap.enabled = true;
    r.shadowMap.type = THREE.PCFSoftShadowMap;
    this.cine = new Cine(r, 1, 'full');
    this.cine.bloom = 0.5;
    this.cine.vignette = 0.42;
    this.cine.lift = 0.35;
    this.cine.grain = 0.022;
    const sc = this.scene;
    const { sky } = spec;
    const night = (this.night = sky.phase === 'night' ? 1 : sky.phase === 'day' ? 0 : 0.7);
    this.cine.exposure = mix(1.0, 1.12, night);
    const rnd = rng(spec.seed);

    // ── Cielo, niebla y luz de ambiente ──
    const top = new THREE.Color(sky.top);
    const hor = new THREE.Color(sky.horizon);
    const dome = new THREE.Mesh(
      new THREE.SphereGeometry(120, 24, 16),
      new THREE.ShaderMaterial({
        side: THREE.BackSide,
        depthWrite: false,
        fog: false,
        uniforms: { a: { value: top }, b: { value: hor }, k: { value: mix(1, 1.3, night) } },
        vertexShader: 'varying vec3 p;void main(){p=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
        fragmentShader: 'uniform vec3 a;uniform vec3 b;uniform float k;varying vec3 p;void main(){float h=clamp(p.y*1.7+.04,0.,1.);gl_FragColor=vec4(mix(b,a,sqrt(h))*k,1.);}',
      }),
    );
    dome.renderOrder = -1;
    sc.add(dome);
    sc.fog = new THREE.FogExp2(hor.clone().multiplyScalar(mix(0.9, 0.62, night)), sky.overcast > 0.8 ? 0.024 : 0.014);
    sc.environment = this.reflections(night);
    sc.environmentIntensity = mix(0.8, 0.5, night);
    sc.add(new THREE.HemisphereLight(new THREE.Color(sky.top).lerp(new THREE.Color('#5c7bb0'), 0.6), '#14120f', mix(1.9, 0.62, night)));
    if (night < 1) {
      const sun = new THREE.DirectionalLight(sky.light.kind === 'sun' ? sky.light.color : '#dfe6ee', mix(4.6, 0.5, night));
      sun.position.set(11, 12, 15);
      sun.castShadow = true;
      sun.shadow.mapSize.set(2048, 2048);
      Object.assign(sun.shadow.camera, { left: -18, right: 18, top: 16, bottom: -8, near: 1, far: 60 });
      sun.shadow.bias = -0.0006;
      sc.add(sun);
    }

    // La luna, si el cielo la deja ver
    if (night > 0.5 && sky.overcast < 0.6 && sky.moon > 0.3) {
      const at = V(-19, 25, -70);
      const disc = new THREE.Mesh(new THREE.CircleGeometry(1.9, 32), lit('#e8eeff', 1.15, { fog: false }));
      const g = glow('#a9bff0', 17, 0.3);
      disc.position.copy(at);
      g.position.copy(at).setZ(-69);
      disc.lookAt(0, 1, 16);
      sc.add(disc, g);
    }

    // ── La fachada ──
    const k = new Kit(rnd);
    const f = (this.front = buildFront(k, spec));
    const [car, no] = POLICE[o.lang];
    this.street(k, rnd);
    this.behind(k, rnd);
    sc.add(k.done(), ...f.signs);
    for (const [x, y, z] of f.lamps) {
      const g = glow('#ffb65a', 1.5, 0.34 * mix(0.4, 1, night));
      g.position.set(x, y, z - 0.2);
      sc.add(g);
    }
    const mid = f.lamps.reduce((a, p) => a.add(V(...p)), V()).divideScalar(f.lamps.length);
    const door = new THREE.PointLight('#ffb35c', 13 * mix(0.3, 1, night), 13, 1.7);
    door.position.set(mid.x, mid.y, mid.z + 0.5);
    sc.add(door);
    for (let i = Math.round(f.fy / 0.15); i >= 0; i--) this.floor.push({ y: i * 0.15, z: f.land + (Math.round(f.fy / 0.15) - i) * 0.36 });
    this.doors(!!o.arrest, no);

    // ── Los coches, la cinta y el agua ──
    this.cars = [patrol(spec.era, car), patrol(spec.era, car)];
    this.cars[1].root.position.set(5.9, 0, 9.5);
    this.cars[1].root.rotation.y = Math.PI - 0.62;
    this.cars[1].head.intensity = 0;
    this.cars.forEach((c) => sc.add(c.root));
    const tt = tapeTexture(`${no} · ${car}`);
    const gale = sky.snow || sky.rain ? 1.4 : 1;
    const run = [V(-7.4, 1.05, 6.4), V(-1.6, 1.05, 6.6), V(1.6, 1.05, 6.6), V(7.4, 1.05, 6.4)];
    for (let i = 0; i < 3; i++) {
      if (o.arrest && i === 1) continue;
      const t = tape(run[i], run[i + 1], i === 1 ? 0.1 : 0.16, tt, gale);
      sc.add(t.o);
      this.waves.push(t.wave);
    }
    if (!spec.snow) sc.add((this.mirror = this.puddles(night)));
    if (sky.rain || sky.snow) sc.add((this.rain = this.weather(sky.snow, rnd)).userData.mesh);

    // ── La linterna de quien llega y los fogonazos ──
    this.torch.castShadow = true;
    this.torch.shadow.mapSize.set(1024, 1024);
    this.torch.shadow.bias = -0.0006;
    sc.add(this.torch, this.torch.target, this.press);
    this.press.position.set(2.6, 1.8, 10.2);
    if (o.arrest) this.cast(o.arrest.mocap, o.arrest.female);
  }

  /** Lo que reflejan la chapa y los cristales. */
  private reflections(night: number): THREE.Texture {
    const env = new THREE.Scene();
    env.background = new THREE.Color(night > 0.5 ? '#070c16' : '#6d7a8a');
    for (const [x, y, z, w, h, c, p] of [[0, 7, -9, 9, 0.5, '#ffd9a0', 6], [-9, 5, 2, 0.6, 5, '#7fa4ff', 4], [9, 4, 3, 0.6, 4, '#ffcf90', 4], [0, 10, 0, 12, 0.8, '#38507a', 3], [0, 4, 10, 6, 0.4, '#a8c4ff', 4]] as const) {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), lit(c, p, { side: THREE.DoubleSide }));
      m.position.set(x, y, z);
      m.lookAt(0, 0, 0);
      env.add(m);
    }
    const pm = new THREE.PMREMGenerator(this.r);
    const t = pm.fromScene(env, 0.03).texture;
    pm.dispose();
    return t;
  }

  /** La acera, la calzada, las farolas y los conos. */
  private street(k: Kit, rnd: () => number) {
    const { spec, scene, night } = this;
    const country = spec.era === 'rustic' || spec.back === 'sea' || spec.back === 'lighthouse' || spec.back === 'tents';
    const base = spec.snow ? '#aeb9c8' : country ? '#2f2a22' : '#17191d';
    const ground = paint(1024, 1024, (g) => {
      g.fillStyle = base;
      g.fillRect(0, 0, 1024, 1024);
      for (let i = 0; i < 24000; i++) {
        const v = Math.floor(rnd() * 52);
        g.fillStyle = spec.snow ? `rgba(${200 + v},${208 + v},${222 + v},${rnd() * 0.4})` : country ? `rgba(${40 + v},${36 + v * 0.9},${28 + v * 0.7},${0.2 + rnd() * 0.5})` : `rgba(${20 + v},${22 + v},${25 + v},${0.25 + rnd() * 0.5})`;
        g.fillRect(rnd() * 1024, rnd() * 1024, 1 + rnd() * 2.4, 1 + rnd() * 2.4);
      }
      if (spec.era === 'old' && !country)
        for (let y = 0; y < 32; y++)
          for (let x = -1; x < 17; x++) {
            g.strokeStyle = 'rgba(0,0,0,.55)';
            g.lineWidth = 5;
            g.strokeRect((x + (y % 2) / 2) * 64, y * 32, 64, 32);
            g.fillStyle = `rgba(255,240,220,${rnd() * 0.07})`;
            g.fillRect((x + (y % 2) / 2) * 64, y * 32, 64, 32);
          }
      if (spec.snow)
        for (const x of [300, 390]) {
          // Rodadas
          g.fillStyle = 'rgba(70,76,88,.35)';
          g.fillRect(0, x, 1024, 26);
        }
    }, true);
    ground.repeat.set(1 / 6, 1 / 6);
    const m = std('#ffffff', spec.snow ? 0.95 : 0.52, 0, { map: ground });
    k.box(70, 0.02, 70, m, 0, -0.01, 24);
    if (!country && !spec.snow) {
      const zebra = std('#777b7d', 0.6);
      const slab = paint(512, 512, (g) => {
        g.fillStyle = '#4d4b47';
        g.fillRect(0, 0, 512, 512);
        for (let y = 0; y < 4; y++)
          for (let x = 0; x < 4; x++) {
            g.fillStyle = `rgba(${rnd() > 0.5 ? '255,250,240' : '0,0,0'},${rnd() * 0.12})`;
            g.fillRect(x * 128, y * 128, 128, 128);
            g.strokeStyle = 'rgba(0,0,0,.5)';
            g.lineWidth = 3;
            g.strokeRect(x * 128, y * 128, 128, 128);
          }
      }, true);
      slab.repeat.set(1 / 2.4, 1 / 2.4);
      k.box(70, 0.015, 6.0, std('#ffffff', 0.55, 0, { map: slab }), 0, 0.008, 3.0);
      k.box(70, 0.03, 0.2, std('#6d6f70', 0.5), 0, 0.012, 6.05);
      if (spec.era !== 'old') for (let i = -5; i < 6; i++) k.box(0.55, 0.004, 3.0, zebra, i * 1.15, 0.002, 11.4);
    }
    const post = std('#14171a', 0.5, 0.5);
    for (const x of [-7.4, 7.4]) {
      k.cyl(0.05, 0.08, 4.6, post, x, 2.3, 6.2);
      k.cyl(0.13, 0.16, 0.5, post, x, 0.25, 6.2);
      k.box(0.34, 0.06, 0.34, post, x, 4.98, 6.2);
      k.add(new THREE.SphereGeometry(0.17, 18, 12), night > 0.3 ? lit('#ffd9a0', 2.2) : std('#c9c6bd', 0.4), x, 4.78, 6.2);
      if (night < 0.3) continue;
      const g = glow('#ffc884', 2.6, 0.32);
      g.position.set(x, 4.78, 6.3);
      const l = new THREE.PointLight('#ffc27a', 20, 17, 1.6);
      l.position.set(x, 4.5, 6.6);
      scene.add(g, l);
    }
    const stake = std('#3a3d40', 0.5, 0.4);
    for (const x of [-1.6, 1.6]) {
      k.cyl(0.025, 0.025, 1.12, stake, x, 0.56, 6.6);
      k.cyl(0.18, 0.2, 0.05, post, x, 0.03, 6.6);
    }
  }

  /** Lo que se ve a los lados y por encima. */
  private behind(k: Kit, rnd: () => number) {
    const { spec, scene, night } = this;
    const c = new THREE.Color(spec.sky.horizon).multiplyScalar(mix(0.55, 0.34, night));
    const far = new THREE.MeshBasicMaterial({ color: c });
    const near = std('#1a1c20', 0.9);
    const pane = [lit('#ffd293', 0.7), lit('#cfe0ff', 0.45)];
    if (spec.back === 'city' && spec.front !== 'gate')
      for (const q of [-1, 1])
        for (let i = 0; i < 2; i++) {
          const h = 9 + rnd() * 7;
          const x = q * (18 + i * 9);
          k.box(8.6, h, 6, near, x, h / 2, -2.4);
          for (let y = 2.2; y < h - 1.4; y += 2.6) for (let j = 0; j < 4; j++) if (rnd() < 0.24) k.add(new THREE.PlaneGeometry(0.9, 1.5), pane[rnd() < 0.2 ? 1 : 0], x - 3 + j * 2, y, 0.62);
        }
    const tree = (x: number, z: number, h: number, m: THREE.Material) => {
      k.cyl(0.08, 0.16, h * 0.5, m, x, h * 0.25, z, 7);
      if (spec.sky.view === 'snow' || spec.back === 'mountains') for (let i = 0; i < 4; i++) k.add(new THREE.ConeGeometry(h * (0.24 - i * 0.045), h * 0.34, 9), m, x, h * (0.36 + i * 0.2), z);
      else for (let i = 0; i < 9; i++) k.add(new THREE.IcosahedronGeometry(h * (0.12 + rnd() * 0.1), 1), m, x + (rnd() - 0.5) * h * 0.5, h * (0.55 + rnd() * 0.36), z + (rnd() - 0.5) * h * 0.3);
    };
    const leaf = std('#12170f', 0.95);
    if (spec.back === 'trees' || spec.back === 'mountains') {
      for (const q of [-1, 1]) for (let i = 0; i < 5; i++) tree(q * (spec.front === 'chalet' ? 9.6 + i * 2.6 : spec.front === 'gate' ? 1.2 + i * 3.1 : 16 + i * 3), -3 - rnd() * 4, 5 + rnd() * 5, leaf);
    }
    if (spec.back === 'mountains') {
      const s = new THREE.Shape();
      s.moveTo(-70, 0);
      for (let x = -70; x <= 70; x += 7) s.lineTo(x, 12 + Math.abs(Math.sin(x * 0.13)) * 13 + rnd() * 6);
      s.lineTo(70, 0);
      k.add(new THREE.ShapeGeometry(s), far, 0, 0, -44);
    }
    if (spec.back === 'trees' && spec.front === 'gate') {
      // Al fondo, una torre con su espadaña
      k.box(2.6, 11, 2.6, far, 6.5, 5.5, -24);
      k.add(new THREE.ConeGeometry(2.1, 3.4, 4), far, 6.5, 12.7, -24, [0, Math.PI / 4, 0]);
      k.box(9, 5, 5, far, 0.8, 2.5, -24);
      k.add(new THREE.PlaneGeometry(0.5, 0.9), pane[0], 6.5, 8.4, -22.6);
    }
    if (spec.back === 'sea' || spec.back === 'lighthouse' || spec.back === 'tents') {
      k.box(150, 0.02, 60, std('#0d1a26', 0.18, 0.2), 0, -0.6, -42);
      // Barcos fondeados con su luz
      for (let i = 0; i < 4; i++) {
        const x = -14 + i * 8 + rnd() * 4;
        k.box(3.4, 0.5, 1, far, x, 0.1, -24);
        k.cyl(0.03, 0.05, 5 + rnd() * 2, far, x, 2.8, -24, 6);
        k.add(new THREE.SphereGeometry(0.07, 8, 6), pane[0], x, 5.4, -24);
      }
    }
    if (spec.back === 'lighthouse') {
      k.cyl(1.0, 1.7, 13, std('#8f918f', 0.8), 5.6, 6.5, -15, 26);
      for (const y of [3.4, 7.6, 11]) k.cyl(1.12 + (13 - y) * 0.05, 1.16 + (13 - y) * 0.05, 1.3, std('#6e1f1f', 0.8), 5.6, y, -15, 26);
      k.cyl(1.35, 1.35, 0.16, near, 5.6, 13.1, -15, 26);
      k.cyl(0.7, 0.7, 1.5, lit('#fff0c4', 2.6), 5.6, 13.9, -15, 20);
      k.add(new THREE.ConeGeometry(1.0, 0.9, 20), near, 5.6, 15.1, -15);
      const g = glow('#fff0c0', 7, 0.5);
      g.position.set(5.6, 13.9, -14);
      scene.add(g);
    }
    if (spec.back === 'tents')
      for (let i = 0; i < 5; i++) {
        const m = std(['#c9c4b6', '#a8553a', '#3c6f86', '#c9a24a', '#c9c4b6'][i], 0.8);
        k.add(new THREE.ConeGeometry(2.1, 1.6, 4), m, -8.5 + i * 4.3, 2.7, -8 - (i % 2) * 3, [0, Math.PI / 4, 0]);
        k.box(2.9, 1.9, 2.9, m, -8.5 + i * 4.3, 0.95, -8 - (i % 2) * 3);
      }
  }

  /** Las hojas de la puerta, el precinto y, abierta, la luz de dentro. */
  private doors(open: boolean, no: string) {
    const f = this.front;
    const m = { wood: std('#3b2214', 0.5), glass: std('#3a2a18', 0.4, 0.3), metal: std('#4a5157', 0.45, 0.6), iron: std('#101214', 0.5, 0.6) }[f.leaf];
    const brass = std('#b8923e', 0.3, 0.9);
    const pane = new THREE.MeshPhysicalMaterial({ color: '#0a0f15', roughness: 0.06, clearcoat: 1, transparent: true, opacity: 0.82 });
    const W = f.dw / 2;
    for (const s of [-1, 1]) {
      const k = new Kit(() => 0.5);
      const pn = (w: number, h: number, d: number, x: number, y: number, z: number, q: THREE.Material = m) => k.box(w, h, d, q, -s * x, y, z);
      if (f.leaf === 'iron') {
        for (let i = 0; i < 8; i++) {
          k.cyl(0.014, 0.014, f.dh - 0.3, m, -s * (0.1 + (i * (W - 0.16)) / 7), f.dh / 2, 0, 6);
          k.add(new THREE.ConeGeometry(0.035, 0.14, 6), m, -s * (0.1 + (i * (W - 0.16)) / 7), f.dh - 0.08, 0);
        }
        for (const y of [0.18, 1.1, f.dh - 0.24]) pn(W - 0.03, 0.05, 0.04, W / 2, y, 0);
        for (const x of [0.03, W - 0.03]) pn(0.05, f.dh - 0.1, 0.05, x, f.dh / 2, 0);
      } else if (f.leaf === 'glass') {
        pn(0.1, f.dh, 0.07, 0.05, f.dh / 2, 0);
        pn(0.1, f.dh, 0.07, W - 0.06, f.dh / 2, 0);
        pn(W, 0.36, 0.07, W / 2, 0.18, 0);
        pn(W, 0.12, 0.07, W / 2, f.dh - 0.06, 0);
        pn(W - 0.2, f.dh - 0.48, 0.02, W / 2, f.dh / 2 + 0.12, 0, pane);
        pn(0.035, 0.7, 0.05, W - 0.16, 1.15, 0.07, brass);
      } else {
        pn(W - 0.01, f.dh, 0.07, W / 2, f.dh / 2, 0);
        const n = f.leaf === 'metal' ? 2 : 3;
        for (let i = 0; i < n; i++) {
          const h = (f.dh - 0.3) / n - 0.16;
          const y = 0.2 + (i + 0.5) * ((f.dh - 0.2) / n);
          pn(W - 0.26, h, 0.03, W / 2, y, 0.045);
          if (f.leaf === 'wood') pn(W - 0.42, h - 0.16, 0.03, W / 2, y, 0.065);
        }
        pn(0.035, 0.46, 0.05, W - 0.12, 1.15, 0.09, brass);
      }
      const g = k.done();
      g.position.set(s * W, f.fy, f.leaf === 'iron' ? -0.25 : -0.16);
      if (open) g.rotation.y = s * 1.85;
      this.scene.add(g);
    }
    const y = f.fy + f.dh / 2;
    if (open && f.leaf !== 'iron') {
      const back = new THREE.Mesh(new THREE.PlaneGeometry(f.dw + 3, f.dh + 1.6), new THREE.MeshBasicMaterial({ map: this.hall(f.inside), color: new THREE.Color(0.8, 0.8, 0.8) }));
      back.position.set(0, y + 0.3, -3.4);
      const halo = glow('#ffbf73', 5, 0.13);
      halo.position.set(0, y, 0.2);
      const l = new THREE.SpotLight(f.inside, 60, 22, 0.52, 0.7, 1.35);
      l.position.set(0, f.fy + f.dh - 0.3, -2.6);
      l.target.position.set(0, 0, 7.5);
      l.castShadow = true;
      l.shadow.mapSize.set(2048, 2048);
      l.shadow.bias = -0.0008;
      this.scene.add(back, halo, l, l.target);
    } else if (!open && f.leaf !== 'iron') {
      const dark = new THREE.Mesh(new THREE.PlaneGeometry(f.dw + 1, f.dh + 1), new THREE.MeshBasicMaterial({ color: f.leaf === 'glass' ? '#1a130b' : '#020202' }));
      dark.position.set(0, y, -0.42);
      this.scene.add(dark);
    }
    if (!open) {
      // El precinto, cruzado de jamba a jamba. El número no se lee desde aquí: es cosa de la inspección.
      const t = tapeTexture(`${no} · ${POLICE[this.o.lang][0]}`);
      const z = f.leaf === 'iron' ? -0.14 : 0.18;
      for (const [rot, dy] of [[0.17, -0.12], [-0.15, 0.18]]) {
        const q = new THREE.Mesh(new THREE.PlaneGeometry(f.dw + 0.62, 0.13), new THREE.MeshStandardMaterial({ map: t, roughness: 0.45, side: THREE.DoubleSide }));
        q.position.set(0, f.fy + 1.45 + dy, z + (rot > 0 ? 0 : 0.012));
        q.rotation.z = rot;
        q.castShadow = true;
        this.scene.add(q);
      }
    }
  }

  /** El vestíbulo iluminado del fondo, desenfocado. */
  private hall(color: string): THREE.Texture {
    return paint(512, 512, (g) => {
      const r = g.createRadialGradient(256, 190, 10, 256, 230, 340);
      r.addColorStop(0, '#fff3da');
      r.addColorStop(0.35, color);
      r.addColorStop(1, '#2c1a0d');
      g.fillStyle = r;
      g.fillRect(0, 0, 512, 512);
      g.filter = 'blur(9px)';
      g.fillStyle = 'rgba(60,34,16,.75)';
      g.fillRect(0, 392, 512, 120);
      for (const x of [40, 430]) g.fillRect(x, 90, 44, 330);
      g.fillStyle = 'rgba(120,74,36,.6)';
      g.fillRect(180, 210, 152, 184);
      g.fillStyle = 'rgba(255,244,214,.9)';
      for (const x of [130, 382]) g.fillRect(x - 14, 120, 28, 34);
    });
  }

  /** Suelo mojado: charcos que reflejan y, si llueve, gotas. */
  private puddles(night: number): Reflector {
    const refl = new Reflector(new THREE.PlaneGeometry(60, 40), {
      textureWidth: 960,
      textureHeight: 540,
      shader: {
        name: 'charco',
        uniforms: { color: { value: null }, tDiffuse: { value: null }, textureMatrix: { value: null }, time: { value: 0 }, drops: { value: this.spec.sky.rain ? 1 : 0 }, wet: { value: this.spec.sky.rain ? 1 : mix(0.25, 0.7, night) } },
        vertexShader: `uniform mat4 textureMatrix;varying vec4 vUv;varying vec3 vW;void main(){vUv=textureMatrix*vec4(position,1.);vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`,
        fragmentShader: `uniform sampler2D tDiffuse;uniform float time;uniform float drops;uniform float wet;varying vec4 vUv;varying vec3 vW;
          float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
          float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
          float fbm(vec2 p){return n(p)*.5+n(p*2.1)*.27+n(p*4.3)*.15+n(p*9.)*.08;}
          vec2 rip(vec2 p){vec2 o=vec2(0);for(int k=0;k<2;k++){vec2 q=p*(1.6+float(k)*.9)+float(k)*7.3;vec2 c=floor(q);float t0=time*1.3+h(c)*9.;float ph=fract(t0);float ce=floor(t0);vec2 ct=c+.2+.6*vec2(h(c+ce),h(c-ce+3.));vec2 d=q-ct;float r=length(d);float w=sin((r-ph*.7)*46.)*smoothstep(.11,.0,abs(r-ph*.7))*(1.-ph);o+=d/max(r,.001)*w;}return o;}
          void main(){vec3 V=normalize(cameraPosition-vW);float pud=smoothstep(.42,.60,fbm(vW.xz*.42))*mix(.75,1.,drops);
            vec2 d=(vec2(fbm(vW.xz*26.),fbm(vW.xz*26.+9.))-.5)*mix(.05,.006,pud);if(drops>.5)d+=rip(vW.xz)*.012*(.4+pud);
            vec3 c=vec3(0);float st=mix(.05,.008,pud);
            for(int i=0;i<7;i++){float k=(float(i)-3.)/3.;vec2 uv=vUv.xy/vUv.w+d+vec2(0.,k*st);c+=min(texture2D(tDiffuse,clamp(uv,.001,.999)).rgb,vec3(1.6));}
            c/=7.;float fr=.05+.8*pow(1.-max(V.y,0.),3.4);gl_FragColor=vec4(c*fr*wet*mix(.34,1.,pud),1.);}`,
      },
    });
    const m = refl.material as THREE.ShaderMaterial;
    m.transparent = true;
    m.blending = THREE.AdditiveBlending;
    m.depthWrite = false;
    refl.rotation.x = -Math.PI / 2;
    refl.position.set(0, 0.03, 20 + this.front.land + 0.1);
    return refl;
  }

  /** Lluvia (rayas) o nieve (copos), movidas en la tarjeta gráfica y siempre alrededor de la cámara. */
  private weather(snow: boolean, rnd: () => number): THREE.ShaderMaterial {
    const N = snow ? 2600 : 5200;
    const per = snow ? 1 : 2;
    const p = new Float32Array(N * per * 3);
    const v = new Float32Array(N * per * 2);
    for (let i = 0; i < N; i++) {
      const [x, y, z, s] = [rnd() * 24, rnd() * 10, rnd() * 24, 0.7 + rnd() * 0.5];
      for (let j = 0; j < per; j++) {
        p.set([x, y, z], (i * per + j) * 3);
        v.set([s, j], (i * per + j) * 2);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(p, 3));
    g.setAttribute('v', new THREE.BufferAttribute(v, 2));
    const porch = this.front.porch ?? { x: 0, z: -9 };
    const m = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: { t: { value: 0 }, porch: { value: new THREE.Vector2(porch.x, porch.z) }, px: { value: 540 } },
      vertexShader: `uniform float t;uniform vec2 porch;uniform float px;attribute vec2 v;varying float a;
        void main(){vec3 p=position;float s=v.x*${snow ? '1.1' : '11.'};
          p.xz=mod(p.xz${snow ? '+vec2(sin(t*.7+position.x*9.)*.5+t*.9,cos(t*.6+position.z*7.)*.4)' : ''}-cameraPosition.xz,24.)-12.+cameraPosition.xz;
          p.y=mod(p.y-s*t,10.);${snow ? '' : 'p+=v.y*vec3(.02,.34,.0);'}
          a=(p.z<porch.y&&abs(p.x)<porch.x)?0.:1.;
          vec4 q=viewMatrix*vec4(p,1.);a*=smoothstep(.25,1.2,-q.z);gl_Position=projectionMatrix*q;${snow ? 'gl_PointSize=clamp(px*.045/-q.z,1.,14.);' : ''}}`,
      fragmentShader: snow
        ? 'varying float a;void main(){float d=length(gl_PointCoord-.5);gl_FragColor=vec4(vec3(.62,.7,.82)*smoothstep(.5,.1,d)*a*.7,1.);}'
        : 'varying float a;void main(){gl_FragColor=vec4(vec3(.44,.53,.68)*a*.2,1.);}',
    });
    const o = snow ? new THREE.Points(g, m) : new THREE.LineSegments(g, m);
    o.frustumCulled = false;
    m.userData.mesh = o;
    return m;
  }

  // ── La detención ──
  private speed = 1.2;
  private pose: ReturnType<typeof newPose> | null = null;
  private cast(moc: MocapData, female: boolean) {
    this.pose = newPose(moc);
    const mk = (color: string, h: number, fem: boolean, dx: number, dz: number, ph: number, agent: boolean) => {
      const b = new MocapBody(moc, { height: h, female: fem, color });
      this.scene.add(b.root);
      if (agent) {
        // Gorra de plato
        const cap = new THREE.Group();
        const nav = std('#0c1428', 0.6);
        const top = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.112, 0.045, 28), nav);
        top.position.y = 0.036;
        const band = new THREE.Mesh(new THREE.CylinderGeometry(0.113, 0.111, 0.034, 28), std('#05070c', 0.4));
        top.scale.z = band.scale.z = 1.12;
        const vis = new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.115, 0.01, 24, 1, false, -1.15, 2.3), std('#030406', 0.15));
        vis.position.set(0, -0.016, 0.07);
        vis.rotation.x = 0.32;
        const pin = new THREE.Mesh(new THREE.CylinderGeometry(0.017, 0.017, 0.01, 12), std('#c8a14a', 0.3, 0.9));
        pin.rotation.x = Math.PI / 2;
        pin.position.set(0, 0.034, 0.145);
        cap.add(top, band, vis, pin);
        b.root.updateMatrixWorld(true);
        cap.position.copy(b.at('Head')).add(V(0, 0.185, 0.012));
        this.scene.add(cap);
        b.bone.Head.attach(cap);
        // Chaleco con la palabra a la espalda y al pecho
      }
      this.actors.push({ b, dx, dz, ph });
    };
    mk(CULPRIT_COLOR, female ? 1.68 : 1.78, female, 0, 0, 0, false);
    mk('#16233f', 1.83, false, -0.56, -0.12, 0.31, true);
    mk('#16233f', 1.74, true, 0.56, -0.16, 0.62, true);
    // La velocidad del paso: la del pie que pisa.
    const clip = moc.clips.walk;
    const b = this.actors[0].b;
    const zs: number[] = [];
    for (let i = 0; i < 40; i++) {
      const at = (dt: number) => (b.apply(sample(clip, (i / 40) * clip.dur + dt, this.pose!)), (['l', 'r'] as const).map((s) => b.at(`ball_${s}`)));
      const [a0, a1] = [at(0), at(0.02)];
      const k = a0[0].y < a0[1].y ? 0 : 1;
      zs.push((a0[k].z - a1[k].z) / 0.02);
    }
    this.speed = zs.sort((x, y) => x - y)[20];
  }
  private floorY(z: number): number {
    let y = 0;
    for (const s of this.floor) if (z < s.z) y = Math.max(y, s.y);
    return y;
  }
  private walkers(t: number) {
    const moc = this.o.arrest?.mocap;
    if (!moc || !this.pose) return;
    const len = this.path.getLength();
    const D = Math.max(0, this.speed * (t + 0.4));
    const u = clamp(D / len);
    const tg = this.path.getTangentAt(u);
    const yaw = Math.atan2(tg.x, tg.z);
    const up = V(0, 1, 0);
    for (const a of this.actors) {
      const p = this.path.getPointAt(u).add(V(a.dx, 0, a.dz).applyAxisAngle(up, yaw));
      // Cada escalón, repartido en el largo del paso
      let y = 0;
      for (let i = -3; i <= 3; i++) y += this.floorY(p.z + 0.1 + i * 0.07);
      a.b.root.position.set(p.x, y / 7, p.z);
      a.b.root.rotation.y = yaw;
      a.b.apply(sample(moc.clips.walk, t + a.ph, this.pose));
    }
    const turn = (x: number, y: number, z: number) => V(x, y, z).applyAxisAngle(up, yaw);
    const cu = this.actors[0].b;
    // Las manos a la espalda y la cabeza baja
    for (const s of ['l', 'r'] as const) {
      const k = s === 'l' ? 1 : -1;
      cu.reach(s, cu.root.localToWorld(V(0.05 * k, 0.95, -0.2)), 1, turn(k * 0.5, 0, -1).normalize());
      cu.aimHand(s, turn(-k, -0.5, 0));
    }
    const rt = turn(1, 0, 0);
    cu.turnBone('spine_03', new THREE.Quaternion().setFromAxisAngle(rt, 0.12));
    cu.turnBone('Head', new THREE.Quaternion().setFromAxisAngle(rt, 0.42));
    // Cada agente le lleva del brazo
    for (const [i, s, k] of [[1, 'l', -1], [2, 'r', 1]] as const) {
      const el = cu.at(k < 0 ? 'lowerarm_r' : 'lowerarm_l').lerp(cu.at(k < 0 ? 'upperarm_r' : 'upperarm_l'), 0.3);
      this.actors[i].b.reach(s, el.add(turn(0.075 * k, -0.02, 0.05)), 0.96);
      this.actors[i].b.fingers('fist', s);
    }
  }

  // ── Los planos ──
  private camera(shot: Shot, u: number, t: number, aspect: number): Cam {
    const f = this.front;
    const eye = f.fy + 1.5;
    const tall = this.spec.front === 'modern' ? 1.5 : 0;
    // En pantallas verticales, más atrás.
    const back = aspect < 1.2 ? 6 : 0;
    const go = (a: Cam, b: Cam, k: number): Cam => a.map((x, i) => mix(x, b[i], k)) as Cam;
    switch (shot) {
      case 'arrive':
        return go([3.9, 0.42, 14.2 + back, -5.5, 1.35, 5.5, 40], [2.3, 0.62, 14.6 + back, -4.2, 1.75, 4.5, 43], sm(u));
      case 'wide':
        return go([6.6, 1.0, 17.4 + back, 0.4, 3.1 + tall, 0, 42], [3.0, 2.3 + tall * 0.4, 18.4 + back, 0, 3.0 + tall, 0, 43], sm(u * 0.9));
      case 'tape':
        return go([-5.6, 1.25, 8.6 + back, -0.4, f.fy + 1.6, 0, 38], [-3.1, 1.3, 8.0 + back, 0.1, f.fy + 1.6, 0, 38], u);
      case 'windows':
        return go([2.6, 1.0, 9.6 + back, -0.4, 5.4, 0, 40], [1.2, 1.15, 9.2 + back, 0, 6.0, 0, 38], u);
      case 'door':
      case 'hold': {
        const k = shot === 'hold' ? 1 : sm(u);
        const far: Cam = [0.7, 1.2, 9.6 + back, 0, f.fy + 1.7, 0, 44];
        const near: Cam = [0.12, eye - 0.02, 2.7 + back * 0.2, 0, f.fy + 1.46, 0, 42];
        return go(far, near, k);
      }
      case 'arrest': {
        // Un teleobjetivo entre la prensa: sigue al grupo, que baja hacia el coche.
        const g = this.path.getPointAt(clamp(Math.max(0, this.speed * (t + 0.4)) / this.path.getLength()));
        const y = this.floorY(g.z) * 0.6 + f.fy * 0.4;
        const k = sm(t / PHOTO_AT);
        return go([1.3, 0.8, 10.6 + back, g.x, y + 1.1, g.z, 25], [0.5, 1.15, 11.6 + back, g.x - 0.5, 1.0, g.z, 30], k);
      }
    }
  }

  /** Pinta un instante: el plano, por dónde va (0–1), los segundos del plano y los de la escena entera. */
  render(shot: Shot, u: number, t: number, clock: number) {
    const { cam, r } = this;
    const c = r.domElement;
    const [w, h] = [c.clientWidth || 1280, c.clientHeight || 720];
    const pr = Math.min(1080 / h, window.devicePixelRatio || 1, 1.5) * this.dpr;
    if (r.getPixelRatio() !== pr || r.domElement.width !== Math.floor(w * pr) || r.domElement.height !== Math.floor(h * pr)) {
      r.setPixelRatio(pr);
      r.setSize(w, h, false);
    }
    // En la foto se para todo menos los destellos
    const T = shot === 'arrest' ? Math.min(t, PHOTO_AT) : t;
    const k = this.camera(shot, clamp(u), T, w / h);
    const shake = shot === 'door' ? 1 : shot === 'arrest' ? 1.6 : 0.5;
    cam.position.set(k[0] + Math.sin(T * 1.7) * 0.012 * shake, k[1] + Math.sin(T * 2.3) * 0.01 * shake, k[2]);
    cam.fov = k[6];
    cam.aspect = w / h;
    cam.updateProjectionMatrix();
    cam.lookAt(k[3], k[4], k[5]);
    cam.updateMatrixWorld();
    // El primer coche llega, frena y se queda
    const car = this.cars[0];
    const a = shot === 'arrive' ? clamp(t / 3.4) : 1;
    const e = 1 - (1 - a) ** 2.2;
    car.root.position.set(mix(-27, -5.4, e), 0, mix(10.6, 8.7, sm(e)));
    car.root.rotation.y = shot === 'arrive' ? mix(-0.02, 0.42, sm((a - 0.55) / 0.45)) : 0.42;
    const brake = shot === 'arrive' ? Math.max(0, Math.sin(clamp((t - 2.5) / 1.3) * Math.PI)) : 0;
    car.root.rotation.z = -brake * 0.022;
    car.wheels.forEach((x) => (x.rotation.z = -car.root.position.x / 0.32));
    const dim = shot === 'hold' ? 0.5 : 1;
    this.cars.forEach((x, i) => x.flash(clock + i * 0.37, dim));
    car.head.intensity = 34 * mix(0.3, 1, this.night);
    this.waves.forEach((x) => x(clock));
    if (this.rain) {
      this.rain.uniforms.t.value = shot === 'arrest' ? T : clock;
      this.rain.uniforms.px.value = h * pr;
    }
    if (this.mirror) (this.mirror.material as THREE.ShaderMaterial).uniforms.time.value = clock;
    // La linterna busca la puerta y encuentra el precinto
    const on = shot === 'door' ? sm((u - 0.35) / 0.2) : shot === 'hold' ? 1 : 0;
    this.torch.intensity = on * 5;
    if (on) {
      const find = shot === 'hold' ? 1 : sm((u - 0.5) / 0.3);
      const y = this.front.fy + 1.45;
      this.torch.position.copy(cam.position).add(V(0.25, -0.2, 0.1));
      this.torch.target.position.set(Math.sin(clock * 0.9) * 0.05 + (1 - find) * 1.1, y + Math.cos(clock * 1.1) * 0.03 + (1 - find) * 0.5, 0);
    }
    let fl = 0;
    if (shot === 'arrest') for (const x of FLASHES) if (t >= x && t < x + 0.16) fl = Math.max(fl, 1 - (t - x) / 0.16);
    this.press.intensity = fl * 90;
    if (shot === 'arrest') this.walkers(T);
    this.cine.render(this.scene, cam);
  }

  /** Mide y, si va a tirones, baja un escalón: menos resolución, sin sombras de contacto ni charcos y, al final, nada. */
  measure(ms: number) {
    if (this.o.force || this.dead) return;
    const f = this.frames;
    if (++f.seen < 8 || ms > 1000) return;
    f.n++;
    f.sum += ms;
    if (f.n < 24) return;
    const avg = f.sum / f.n;
    f.n = f.sum = 0;
    if (avg < 40) return;
    this.step++;
    if (this.step === 1) {
      this.dpr = 0.72;
      this.cine.aoOn = 0;
    } else if (this.step === 2) {
      this.dpr = 0.5;
      if (this.mirror) this.mirror.visible = false;
    } else this.dead = avg > 90;
  }

  dispose() {
    this.cine.dispose();
    this.mirror?.dispose();
    this.scene.environment?.dispose();
    this.scene.traverse((x) => {
      const o = x as THREE.Mesh;
      if (o.isMesh || (x as any).isPoints || (x as any).isLine) {
        o.geometry?.dispose();
        for (const m of Array.isArray(o.material) ? o.material : [o.material]) {
          (m as THREE.MeshStandardMaterial).map?.dispose();
          m.dispose();
        }
      }
    });
    this.r.dispose();
  }
}

