// Fase 53: la autopsia en 3D. Dos salas con el mismo cuerpo: la de verdad, con la víctima tapada con un paño sobre la
// mesa de acero, y el escáner, que deja ver los órganos y los huesos y enciende las lesiones por dentro. Solo se
// pinta cuando algo cambia. La pantalla (AutopsyView.tsx) le dice qué zona mirar y dibuja encima los puntos tocables.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import type { BodyMark, BodyZone } from '../game/types';
import type { Face } from '../ui/face';
import { mixHex } from '../ui/face';
import type { Pack, RestMesh } from './autopsyData';
import { type Decal, type Hit, type Lesion, type MarkPlan, type Spot, hitSpot, planMarks, twistFor, zoneSpots } from './autopsyMarks';
import { Pose, TABLE, type V3, armWeight, smooth } from './autopsyPose';
import { type Decals, type SkinLook, boneMaterial, clothMaterial, hairMaterial, holoMaterial, placeDecals, skinMaterial } from './autopsyShader';
import { box, cyl, dial, matte, metal, paint, pocketWatch, tattooTexture, toeTag, tornButton, trayItems } from './autopsyTray';

export interface AutopsySpec {
  face: Face;
  marks: BodyMark[];
  answer: BodyZone[];
  /** Número de la etiqueta del pie. */
  tag: string;
  /** En la tele y los aparatos justos: menos detalle. */
  lite?: boolean;
}
export interface Pin {
  zone: BodyZone;
  i: number;
  /** En píxeles, desde la esquina del lienzo. */
  x: number;
  y: number;
  /** La zona queda por detrás o fuera de la imagen. */
  far: boolean;
}
interface View {
  at: THREE.Vector3;
  theta: number;
  phi: number;
  r: number;
}

const rad = Math.PI / 180;
/** De los ejes del cuerpo a los de la escena. */
const W = (p: V3) => new THREE.Vector3(p[0], p[2], -p[1]);
const TRAY = new THREE.Vector3(-0.55, -0.02, -0.63);

function geometry(m: RestMesh, pose: Pose, flesh = true): THREE.BufferGeometry {
  const { pos, nor } = pose.apply(m.pos, m.nor, flesh);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  g.setAttribute('aRest', new THREE.BufferAttribute(m.pos, 3));
  g.setAttribute('aAo', new THREE.BufferAttribute(m.ao, 1));
  g.setIndex(new THREE.BufferAttribute(m.idx, 1));
  return g;
}

function clothGeometry(q: Float32Array, [nx, ny]: [number, number], pose: Pose, lift: number): THREE.BufferGeometry {
  const pos = pose.cloth(q, lift);
  const idx: number[] = [];
  const grid = new Float32Array(nx * ny * 2);
  // Distancia al borde más cercano (m), para el dobladillo.
  const step = Math.abs(q[(nx - 1) * ny * 3] - q[0]) / (nx - 1) || 0.01;
  const across = 0.51 / (ny - 1);
  for (let i = 0; i < nx; i++)
    for (let j = 0; j < ny; j++) {
      const k = i * ny + j;
      grid[k * 2] = Math.min(i, nx - 1 - i) * step;
      grid[k * 2 + 1] = Math.min(j, ny - 1 - j) * across;
      if (i < nx - 1 && j < ny - 1) idx.push(k, k + ny, k + ny + 1, k, k + ny + 1, k + 1);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('aGrid', new THREE.BufferAttribute(grid, 2));
  g.setAttribute('aRest', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('aAo', new THREE.BufferAttribute(new Float32Array(nx * ny).fill(1), 1));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

function tiles(n: number, base: number[], line: string): THREE.CanvasTexture {
  const t = paint(512, 512, (g) => {
    g.fillStyle = line;
    g.fillRect(0, 0, 512, 512);
    let s = 7;
    const R = () => (s = (s * 16807) % 2147483647) / 2147483647;
    const w = 512 / n;
    for (let i = 0; i < n; i++)
      for (let j = 0; j < n; j++) {
        const k = (R() - 0.5) * 9;
        g.fillStyle = `rgb(${base.map((v) => Math.round(v + k)).join()})`;
        g.fillRect(i * w + 1.5, j * w + 1.5, w - 3, w - 3);
      }
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8;
  return t;
}

const HAIR: Record<Face['hair'], { shell: string | null; front: number; loose?: number; bun?: boolean; puff?: number }> = {
  crop: { shell: 'short', front: 0.798 },
  side: { shell: 'short', front: 0.798 },
  slick: { shell: 'short', front: 0.798 },
  pixie: { shell: 'short', front: 0.798 },
  receding: { shell: 'receding', front: 0.822 },
  bald: { shell: null, front: 0 },
  curly: { shell: 'curly', front: 0.794 },
  afro: { shell: 'curly', front: 0.794, puff: 0.02 },
  bob: { shell: 'cap', front: 0.8, loose: 0.62 },
  long: { shell: 'cap', front: 0.8, loose: 1.15 },
  waves: { shell: 'cap', front: 0.8, loose: 0.95 },
  bun: { shell: 'cap', front: 0.8, bun: true },
};

/** El color de la piel, sin vida: más pálida y fría, pero sin dejar de ser la suya. */
export function skinLook(f: Face): SkinLook {
  return {
    base: mixHex(f.skin, '#a9b4bd', 0.24),
    shade: mixHex(f.shade, '#5d647c', 0.34),
    lip: mixHex(f.lip, '#93879a', 0.42),
    hair: f.ink[0],
    age: f.age,
    female: f.female,
    beard: f.beard,
    front: HAIR[f.hair].front,
  };
}

/** Todo lo que cambia con la postura: boca arriba o boca abajo. */
interface Body {
  pose: Pose;
  room: THREE.Group;
  skin: THREE.BufferGeometry;
  cloths: THREE.BufferGeometry[];
  holo: THREE.Group | null;
}

export class Autopsy {
  readonly renderer: THREE.WebGLRenderer;
  readonly plan: MarkPlan;
  readonly camera = new THREE.PerspectiveCamera(34, 1, 0.02, 20);
  prone = false;
  scan = false;
  /** 0, la piel; 1, los órganos; 2, los huesos. */
  layer = 1.25;
  zone: BodyZone | null = null;
  private readonly env: THREE.Texture;
  private readonly room = new THREE.Scene();
  private readonly lab = new THREE.Scene();
  private readonly bodies: { up?: Body; down?: Body } = {};
  private readonly look: SkinLook;
  private readonly female: boolean;
  private readonly skinRest: RestMesh;
  private readonly tat: THREE.Texture | null;
  private decals: Decals | null = null;
  private skinMat: THREE.Material | null = null;
  private readonly hairMats: Record<string, THREE.Material> = {};
  private readonly clothMat = clothMaterial();
  private inside: Pack | null = null;
  private bone: { mat: THREE.ShaderMaterial; decals: Decals } | null = null;
  private lamp!: THREE.Group;
  private key!: THREE.SpotLight;
  private readonly sweepPlane = new THREE.Plane(new THREE.Vector3(1, 0, 0), 9);
  private readonly sweepSheet: THREE.Mesh;
  private sweep = -1;
  private view: View;
  private goal: View;
  private orbit = 0;
  private w = 0;
  private h = 0;
  private dirty = true;
  private last = 0;
  private slow = { n: 0, sum: 0, step: 0 };
  private readonly rulers = new Map<string, THREE.Object3D>();

  constructor(
    canvas: HTMLCanvasElement,
    private readonly pack: Pack,
    private readonly spec: AutopsySpec,
  ) {
    const r = new THREE.WebGLRenderer({ canvas, antialias: !spec.lite || (window.devicePixelRatio || 1) < 1.5, powerPreference: 'high-performance' });
    this.renderer = r;
    r.setPixelRatio(Math.min(window.devicePixelRatio || 1, spec.lite ? 1 : 2));
    r.toneMapping = THREE.ACESFilmicToneMapping;
    r.toneMappingExposure = 0.86;
    r.shadowMap.enabled = true;
    r.shadowMap.type = THREE.PCFShadowMap;
    r.shadowMap.autoUpdate = false;
    r.localClippingEnabled = true;
    const pm = new THREE.PMREMGenerator(r);
    this.env = pm.fromScene(new RoomEnvironment(), 0.04).texture;
    pm.dispose();
    this.skinRest = pack.mesh.skin;
    this.female = spec.face.female;
    this.look = skinLook(spec.face);
    this.plan = planMarks(spec.marks, this.female, spec.answer);
    this.tat = this.plan.tattoo ? tattooTexture(this.plan.tattoo) : null;
    this.buildRoom();
    this.buildLab();
    this.sweepSheet = new THREE.Mesh(
      new THREE.PlaneGeometry(0.9, 0.46),
      new THREE.MeshBasicMaterial({ color: 0x5fe0ff, transparent: true, opacity: 0.22, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false }),
    );
    this.sweepSheet.rotation.y = Math.PI / 2;
    this.sweepSheet.position.y = 0.17;
    this.sweepSheet.renderOrder = 12;
    this.sweepSheet.visible = false;
    this.lab.add(this.sweepSheet);
    this.body();
    this.view = this.whole();
    this.goal = this.whole();
  }

  // ------------------------------------------------------------ salas

  private buildRoom() {
    const sc = this.room;
    sc.background = new THREE.Color(0x0c1012);
    sc.environment = this.env;
    sc.environmentIntensity = 0.3;
    const st = metal(0xb9c0c6, 0.3);
    const wall = tiles(8, [198, 210, 208], '#8e9c9b');
    wall.repeat.set(5, 2.6);
    const wm = new THREE.MeshStandardMaterial({ map: wall, roughness: 0.28 });
    const plane = (w: number, h: number, m: THREE.Material, x: number, y: number, z: number, rx = 0, ry = 0) => {
      const o = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m);
      o.position.set(x, y, z);
      o.rotation.set(rx, ry, 0);
      o.receiveShadow = true;
      sc.add(o);
      return o;
    };
    plane(6.4, 3.4, wm, 0, 0.8, -1.9);
    plane(6.4, 3.4, wm, 0, 0.8, 2.6, 0, Math.PI);
    plane(4.5, 3.4, wm, 3.2, 0.8, 0.35, 0, -Math.PI / 2);
    plane(4.5, 3.4, wm, -3.2, 0.8, 0.35, 0, Math.PI / 2);
    const ft = tiles(6, [122, 134, 136], '#5e6a6b');
    ft.repeat.set(6, 4.4);
    plane(6.4, 4.5, new THREE.MeshStandardMaterial({ map: ft, roughness: 0.35 }), 0, -0.9, 0.35, -Math.PI / 2);
    // Encimera, frascos y negatoscopio.
    const cab = matte(0x7f9698, 0.5);
    const door = matte(0x8ba3a4, 0.45);
    box(sc, 3.2, 0.8, 0.5, -0.4, -0.5, -1.64, cab, 0.01);
    for (let i = 0; i < 5; i++) {
      box(sc, 0.6, 0.7, 0.012, -1.68 + i * 0.64, -0.5, -1.385, door, 0.005);
      box(sc, 0.12, 0.012, 0.02, -1.68 + i * 0.64, -0.22, -1.37, st, 0.004);
    }
    box(sc, 3.26, 0.04, 0.54, -0.4, -0.08, -1.64, st, 0.008);
    for (const [x, h, c] of [[-1.7, 0.2, 0x8c5a2b], [-1.55, 0.15, 0xd9e2e0], [-1.42, 0.24, 0x35606b], [-1.28, 0.13, 0xd9e2e0]]) {
      cyl(sc, 0.05, 0.05, h, x, -0.06 + h / 2, -1.68, matte(c, 0.12));
      cyl(sc, 0.034, 0.034, 0.03, x, -0.045 + h, -1.68, matte(0x222222, 0.5));
    }
    const lb = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 0.62), new THREE.MeshBasicMaterial({ color: 0xb9ccd2 }));
    lb.position.set(0.75, 0.72, -1.86);
    sc.add(lb);
    box(sc, 1.18, 0.7, 0.05, 0.75, 0.72, -1.89, st, 0.01);
    // La mesa, con su reborde.
    const tb = new THREE.MeshStandardMaterial({ color: 0x7d868d, metalness: 0.7, roughness: 0.48 });
    box(sc, 2.06, 0.05, 0.84, -0.01, -0.0705, 0, tb, 0.02, 3);
    for (const s of [-1, 1]) {
      box(sc, 2.06, 0.075, 0.022, -0.01, -0.03, s * 0.42, tb, 0.01, 3);
      box(sc, 0.022, 0.075, 0.84, -0.01 + s * 1.03, -0.03, 0, tb, 0.01, 3);
    }
    box(sc, 0.42, 0.74, 0.36, 0, -0.46, 0, metal(0x9aa3aa, 0.4), 0.02);
    box(sc, 0.9, 0.06, 0.56, 0, -0.87, 0, metal(0x8c959c, 0.4), 0.02);
    // La mesita: los efectos personales (a la derecha de la víctima) y, al otro lado, el instrumental.
    const cart = (x: number, z: number) => {
      const y = TRAY.y - 0.012;
      box(sc, 0.44, 0.012, 0.3, x, y, z, metal(0xa9b1b7, 0.34), 0.005);
      for (const s of [-1, 1]) {
        box(sc, 0.44, 0.018, 0.006, x, y + 0.008, z + s * 0.149, st, 0.003);
        box(sc, 0.006, 0.018, 0.3, x + s * 0.219, y + 0.008, z, st, 0.003);
        for (const t of [-1, 1]) cyl(sc, 0.008, 0.008, 0.86, x + s * 0.2, y - 0.436, z + t * 0.13, st, 10);
      }
    };
    cart(TRAY.x, TRAY.z);
    if (this.plan.tray) {
      const m = this.spec.marks.find((k) => k.zone === 'pocket');
      box(sc, 0.4, 0.003, 0.26, TRAY.x, TRAY.y - 0.0055, TRAY.z, matte(0x23383c, 0.95), 0.001);
      const it = trayItems(this.plan.tray, m?.art);
      it.position.set(TRAY.x, TRAY.y - 0.0035, TRAY.z);
      // Se leen desde los pies de la mesa, que es desde donde se mira la bandeja.
      it.rotation.y = -Math.PI / 2;
      it.scale.setScalar(1);
      sc.add(it);
    }
    cart(-0.5, 0.64);
    this.tools(-0.5, TRAY.y - 0.004, 0.64);
    // El foco de quirófano: cuelga encima y se aparta cuando la cámara mira desde arriba.
    const g = new THREE.Group();
    const w = matte(0xe9edef, 0.35);
    cyl(g, 0.3, 0.34, 0.07, 0, 0, 0, w, 48);
    cyl(g, 0.08, 0.16, 0.08, 0, 0.07, 0, w);
    const e = new THREE.MeshBasicMaterial({ color: 0xfffbf0 });
    for (let i = 0; i < 7; i++) {
      const a = (i / 6) * Math.PI * 2;
      const q = i === 6 ? 0 : 0.2;
      const d = new THREE.Mesh(new THREE.CircleGeometry(0.068, 24), e);
      d.rotation.x = Math.PI / 2;
      d.position.set(Math.cos(a) * q, -0.0365, Math.sin(a) * q);
      g.add(d);
    }
    cyl(g, 0.02, 0.02, 1.2, 0, 0.68, 0, st, 14);
    g.traverse((o) => (o.castShadow = false));
    g.position.set(0.3, 1.28, 0.1);
    this.lamp = g;
    sc.add(g);
    const k = new THREE.SpotLight(0xfff3e2, 4.7, 6, 0.74, 0.55, 1.8);
    k.position.set(0.3, 1.24, 0.12);
    k.target.position.set(0.14, 0, 0);
    k.castShadow = true;
    k.shadow.mapSize.setScalar(this.spec.lite ? 1024 : 2048);
    k.shadow.camera.near = 0.5;
    k.shadow.camera.far = 3;
    k.shadow.radius = 6;
    k.shadow.bias = -0.0004;
    k.shadow.normalBias = 0.004;
    this.key = k;
    const f = new THREE.DirectionalLight(0xbfdcff, 0.42);
    f.position.set(-2, 1.6, 2.4);
    sc.add(k, k.target, f);
  }

  private tools(x: number, y: number, z: number) {
    const g = new THREE.Group();
    const st = metal(0xd5dadd, 0.18);
    box(g, 0.4, 0.004, 0.26, 0, 0, 0, matte(0x3f7a78, 0.95), 0.002);
    const Y = 0.006;
    for (let i = 0; i < 3; i++) {
      box(g, 0.012, 0.004, 0.13, -0.16 + i * 0.045, Y, 0.02, st, 0.002);
      const b = new THREE.Mesh(new THREE.ConeGeometry(0.0065, 0.045, 4), st);
      b.rotation.x = -Math.PI / 2;
      b.scale.x = 0.35;
      b.position.set(-0.16 + i * 0.045, Y, -0.067);
      b.castShadow = true;
      g.add(b);
    }
    for (const s of [-1, 1]) {
      box(g, 0.007, 0.003, 0.17, s * 0.008, Y + 0.002, 0, st, 0.0015).rotation.y = s * 0.07;
      box(g, 0.008, 0.004, 0.17, 0.085, Y + 0.002, -0.01, st, 0.002).rotation.y = s * 0.17;
      const q = new THREE.Mesh(new THREE.TorusGeometry(0.016, 0.0036, 8, 24), st);
      q.rotation.x = Math.PI / 2;
      q.position.set(0.085 - s * 0.021, Y + 0.002, 0.088);
      q.castShadow = true;
      g.add(q);
    }
    g.position.set(x, y, z);
    this.room.add(g);
  }

  private buildLab() {
    const sc = this.lab;
    sc.background = new THREE.Color(0x040a12);
    const grid = new THREE.GridHelper(4, 80, 0x1c5a78, 0x0e2c3d);
    grid.position.y = -0.052;
    const gm = grid.material as THREE.Material;
    gm.transparent = true;
    gm.opacity = 0.5;
    sc.add(grid);
    const pg = new THREE.PlaneGeometry(2.06, 0.84);
    const base = new THREE.Mesh(pg, new THREE.MeshBasicMaterial({ color: 0x0c2a3c, transparent: true, opacity: 0.55 }));
    base.rotation.x = -Math.PI / 2;
    base.position.y = -0.048;
    const edge = new THREE.LineSegments(new THREE.EdgesGeometry(pg), new THREE.LineBasicMaterial({ color: 0x4cc3ff }));
    edge.rotation.x = -Math.PI / 2;
    edge.position.y = -0.047;
    sc.add(base, edge);
  }

  // ------------------------------------------------------------ el cuerpo

  private poseOf(prone: boolean): Pose {
    return new Pose(this.skinRest.pos, this.pack.joints, { female: this.female, build: this.spec.face.build, prone, twist: twistFor(this.plan, prone) });
  }

  /** El cuerpo en la postura de ahora: se monta la primera vez y luego solo se enseña. */
  private body(): Body {
    const k = this.prone ? 'down' : 'up';
    let b = this.bodies[k];
    if (!b) {
      b = this.buildBody(this.prone);
      this.bodies[k] = b;
      this.room.add(b.room);
      if (this.inside) this.buildInside(b);
    }
    for (const x of [this.bodies.up, this.bodies.down])
      if (x) {
        x.room.visible = x === b;
        if (x.holo) x.holo.visible = x === b;
      }
    this.renderer.shadowMap.needsUpdate = true;
    this.dirty = true;
    return b;
  }

  private buildBody(prone: boolean): Body {
    const { pack, plan, spec } = this;
    const pose = this.poseOf(prone);
    const g = new THREE.Group();
    const add = (geo: THREE.BufferGeometry, m: THREE.Material) => {
      const o = new THREE.Mesh(geo, m);
      o.castShadow = o.receiveShadow = true;
      o.frustumCulled = false;
      g.add(o);
      return o;
    };
    // Las señales se ponen una vez, con el cuerpo boca arriba: al darle la vuelta siguen donde estaban.
    this.decals ??= placeDecals(plan.decals, this.skinRest, prone ? this.poseOf(false) : pose);
    const wound = plan.decals.findIndex((d) => d.zone === 'head' && (d.kind === 'tear' || d.kind === 'bullet'));
    const shave = wound < 0 ? null : (this.decals.a[wound].toArray().slice(0, 3) as V3);
    this.skinMat ??= skinMaterial(this.look, plan, this.decals, pack.tips, this.tat, !!spec.lite, shave);
    const skin = geometry(this.skinRest, pose);
    add(skin, this.skinMat);
    // Pelo y barba.
    const st = HAIR[spec.face.hair];
    const [ink, , shine] = spec.face.ink;
    const curly = st.shell === 'curly';
    const mat = (k: string, edge: Parameters<typeof hairMaterial>[5]) => (this.hairMats[k] ??= hairMaterial(ink, shine, shave, spec.face.hair === 'slick', curly && k === 'hair', edge));
    const hair = (name: string, m: THREE.Material) => {
      const r = pack.mesh[name];
      if (r) add(geometry(r, pose), m);
    };
    if (st.shell) {
      hair(st.shell, mat('hair', st.shell === 'receding' || curly ? null : st.front));
      if (st.puff) {
        const geo = (g.children[g.children.length - 1] as THREE.Mesh).geometry;
        const a = geo.getAttribute('position');
        const n = geo.getAttribute('normal');
        const R = geo.getAttribute('aRest');
        for (let i = 0; i < a.count; i++) {
          const q = st.puff * smooth(0.735, 0.8, R.getX(i));
          a.setXYZ(i, a.getX(i) + n.getX(i) * q, Math.max(TABLE + 0.002, a.getY(i) + n.getY(i) * q), a.getZ(i) + n.getZ(i) * q);
        }
      }
    }
    if (st.bun) hair('bun', mat('loose', 'loose'));
    if (st.loose) {
      // La melena, suelta sobre la mesa: se abre hacia los lados desde la cabeza.
      const m = pack.mesh.fan;
      const c = pose.at([0.765, 0, 0.07]);
      const pos = new Float32Array(m.pos.length);
      const nor = new Float32Array(m.pos.length);
      const s = this.female ? 0.965 : 1;
      for (let i = 0; i < m.pos.length; i += 3) {
        const dx = m.pos[i] - 0.765;
        const dy = m.pos[i + 1];
        const d = Math.hypot(dx, dy);
        const k = (0.078 * s + Math.max(0, d - 0.078) * (st.loose as number)) / Math.max(d, 1e-6);
        pos[i] = c[0] + dx * (d < 0.078 ? s : k);
        pos[i + 1] = TABLE + 0.003 + (m.pos[i + 2] + 0.0405) * s;
        pos[i + 2] = -dy * (d < 0.078 ? s : k);
        nor[i] = m.nor[i];
        nor[i + 1] = m.nor[i + 2];
        nor[i + 2] = -m.nor[i + 1];
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
      geo.setAttribute('aRest', new THREE.BufferAttribute(m.pos, 3));
      geo.setAttribute('aAo', new THREE.BufferAttribute(m.ao, 1));
      geo.setIndex(new THREE.BufferAttribute(m.idx, 1));
      add(geo, mat('loose', 'loose'));
    }
    if (!this.female && ['beard', 'goatee', 'mustache'].includes(spec.face.beard)) hair(spec.face.beard, mat('beard', spec.face.beard === 'mustache' ? null : (spec.face.beard as 'beard' | 'goatee')));
    // Los paños: siempre puestos.
    const names = prone ? [this.female ? 'proneF' : 'proneM'] : this.female ? ['sheetF', 'bandF'] : ['sheetM'];
    const flat = prone ? new Pose(this.skinRest.pos, pack.joints, { female: this.female, build: 1, prone, twist: [0, 0] }).lift : 0;
    const cloths = names.map((n) => clothGeometry(pack.cloth[n].pos, pack.cloth[n].grid, pose, flat));
    for (const c of cloths) add(c, this.clothMat);
    // Donde se apoya: el reposacabezas o, boca abajo, los tacos de espuma.
    const foam = matte(0x20282c, 0.6);
    if (prone) {
      box(g, 0.3, 0.043, 0.3, pose.at([0.31, 0, 0])[0], TABLE + 0.0215, 0, foam, 0.012, 3);
      const h = pose.at([0.75, 0, 0.16]);
      const o = new THREE.Mesh(new THREE.TorusGeometry(0.066, 0.022, 14, 40), foam);
      o.rotation.x = Math.PI / 2;
      o.position.set(h[0], TABLE + 0.018, 0);
      o.castShadow = o.receiveShadow = true;
      g.add(o);
    } else box(g, 0.1, 0.045, 0.2, pose.at([0.73, 0, 0])[0], pose.at([0.73, 0, 0])[2] - 0.024, 0, foam, 0.014, 3);
    this.dress(g, pose);
    return { pose, room: g, skin, cloths, holo: null };
  }

  /** El reloj, el botón y la etiqueta del pie. */
  private dress(g: THREE.Group, pose: Pose) {
    const { plan, pack } = this;
    const S = this.skinRest;
    const art = this.spec.marks.find((m) => m.kind === 'watch')?.art ?? 'gold';
    if (plan.watch && art === 'pocket') {
      const p = pocketWatch('23:10');
      const e = pose.at(pack.joints[plan.watch === 'L' ? 'wristL' : 'wristR']);
      p.position.set(e[0] + 0.13, TABLE + 0.003, -e[1] + (plan.watch === 'L' ? 0.085 : -0.085));
      p.rotation.y = -Math.PI / 2;
      g.add(p);
    } else if (plan.watch) {
      const time = /\d\d:\d\d/.exec(art)?.[0] ?? '10:08';
      const look = art.startsWith('smart') ? 'smart' : art === 'gold' ? 'gold' : 'steel';
      g.add(this.wristWatch(pose, plan.watch, time, look, look === 'steel'));
    }
    if (plan.button) {
      // En la palma, que queda hacia arriba.
      const s = plan.button === 'L' ? -1 : 1;
      const w = pack.joints[plan.button === 'L' ? 'wristL' : 'wristR'];
      const h = hitSpot(S, { x: w[0] - 0.078, y: w[1] + s * 0.004, from: 'front' });
      const p = W(pose.at(h.p));
      const n = W(pose.at([h.p[0] + h.n[0] * 0.01, h.p[1] + h.n[1] * 0.01, h.p[2] + h.n[2] * 0.01])).sub(p).normalize();
      const b = tornButton(this.spec.marks.find((m) => m.kind === 'button')?.art);
      b.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), n);
      b.position.copy(p).addScaledVector(n, 0.0035);
      b.rotateY(-1.9);
      g.add(b);
    }
    // La etiqueta cuelga del dedo gordo del pie derecho.
    let best = -9;
    const toe: V3 = [-0.86, 0.06, 0.14];
    for (let i = 0; i < S.pos.length; i += 3) {
      const [x, y, z] = [S.pos[i], S.pos[i + 1], S.pos[i + 2]];
      if (x > -0.8 || y < 0.01 || z - y * 0.6 < best) continue;
      best = z - y * 0.6;
      [toe[0], toe[1], toe[2]] = [x, y, z - 0.012];
    }
    const knot = W(pose.at(toe));
    const t = toeTag(this.spec.tag);
    const at = pose.spec.prone ? knot.clone().add(new THREE.Vector3(-0.055, 0.006, 0)) : knot.clone().add(new THREE.Vector3(-0.05, -0.04, 0.004));
    at.y = Math.max(at.y, TABLE + 0.004);
    t.position.copy(at);
    t.rotation.set(0, -Math.PI / 2, 0);
    if (!pose.spec.prone) t.rotateX(0.62);
    g.add(t);
    const hole = t.localToWorld(new THREE.Vector3(0, 0.001, -0.02));
    const c = new THREE.CatmullRomCurve3([knot, knot.clone().lerp(hole, 0.5).add(new THREE.Vector3(-0.004, 0.004, 0)), hole]);
    g.add(new THREE.Mesh(new THREE.TubeGeometry(c, 16, 0.0011, 5), matte(0xe8e0cc, 0.9)));
  }

  private wristWatch(pose: Pose, side: 'L' | 'R', time: string, look: 'steel' | 'gold' | 'smart', broken: boolean): THREE.Group {
    const g = new THREE.Group();
    const w = this.pack.joints[side === 'L' ? 'wristL' : 'wristR'];
    const e = this.pack.joints[side === 'L' ? 'elbowL' : 'elbowR'];
    const x0 = w[0] + 0.022;
    const sg = side === 'L' ? -1 : 1;
    const pts: THREE.Vector3[] = [];
    const S = this.skinRest.pos;
    for (let i = 0; i < S.length; i += 3) if (Math.abs(S[i] - x0) < 0.007 && S[i + 1] * sg > 0.1 && armWeight(S[i], S[i + 1]) > 0.9) pts.push(W(pose.at([S[i], S[i + 1], S[i + 2]])));
    const ax = W(pose.at(w)).sub(W(pose.at(e))).normalize();
    const c = pts.reduce((a, p) => a.add(p), new THREE.Vector3()).divideScalar(Math.max(1, pts.length));
    const up = new THREE.Vector3(0, 1, 0).addScaledVector(ax, -ax.y).normalize();
    const sd = new THREE.Vector3().crossVectors(ax, up);
    // La correa sigue el contorno de la muñeca.
    const N = 40;
    const rr = Array.from({ length: N }, (_, i) => {
      const a = (i / N) * Math.PI * 2;
      const d = up.clone().multiplyScalar(Math.cos(a)).addScaledVector(sd, Math.sin(a));
      return Math.max(...pts.map((p) => p.clone().sub(c).dot(d)));
    });
    const P: number[] = [];
    const I: number[] = [];
    const hw = 0.0085;
    const strap = look === 'smart' ? matte(0x17191c, 0.6) : look === 'gold' ? metal(0xc9a24e, 0.28) : matte(0x33211a, 0.6);
    const prof = [[-hw, 0], [-hw, 0.0022], [hw, 0.0022], [hw, 0]];
    for (let i = 0; i <= N; i++) {
      const a = (i / N) * Math.PI * 2;
      const r = (rr[i % N] * 2 + rr[(i + 1) % N] + rr[(i + N - 1) % N]) / 4 + 0.0006;
      for (const [u, h] of prof) {
        const p = c.clone().addScaledVector(up, Math.cos(a) * (r + h)).addScaledVector(sd, Math.sin(a) * (r + h)).addScaledVector(ax, u);
        P.push(p.x, p.y, p.z);
      }
      if (i < N) for (let k = 0; k < 4; k++) I.push(i * 4 + k, (i + 1) * 4 + k, (i + 1) * 4 + ((k + 1) % 4), i * 4 + k, (i + 1) * 4 + ((k + 1) % 4), i * 4 + ((k + 1) % 4));
    }
    let geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
    geo.setIndex(I);
    geo = geo.toNonIndexed();
    geo.computeVertexNormals();
    strap.side = THREE.DoubleSide;
    const s = new THREE.Mesh(geo, strap);
    s.castShadow = s.receiveShadow = true;
    g.add(s);
    const top = c.clone().addScaledVector(up, rr[0] + 0.0028);
    const f = new THREE.Group();
    const m = look === 'gold' ? metal(0xd0a84c, 0.2) : look === 'smart' ? matte(0x202327, 0.3) : metal(0xc4c9ce, 0.22);
    const face = new THREE.MeshStandardMaterial({ map: dial(time, look, broken), color: 0x8f8f8f, roughness: 0.4 });
    if (look === 'smart') {
      face.emissive = new THREE.Color(0xffffff);
      face.emissiveMap = face.map;
      face.emissiveIntensity = 0.8;
      box(f, 0.034, 0.008, 0.038, 0, 0.003, 0, m, 0.006, 4);
      const q = new THREE.Mesh(new THREE.PlaneGeometry(0.028, 0.032), face);
      q.rotation.x = -Math.PI / 2;
      q.position.y = 0.0072;
      f.add(q);
    } else {
      cyl(f, 0.0182, 0.0188, 0.007, 0, 0.0025, 0, m, 44);
      const q = new THREE.Mesh(new THREE.CircleGeometry(0.0163, 40), face);
      q.rotation.x = -Math.PI / 2;
      q.position.y = 0.0061;
      f.add(q);
      const b = new THREE.Mesh(new THREE.TorusGeometry(0.0172, 0.0013, 8, 44), m);
      b.rotation.x = Math.PI / 2;
      b.position.y = 0.006;
      f.add(b);
      cyl(f, 0.0021, 0.0021, 0.005, 0.0205, 0.003, 0, m, 12).rotation.z = Math.PI / 2;
    }
    // La corona, hacia la mano; las doce y las seis, a lo largo de la correa.
    f.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(ax, up, new THREE.Vector3().crossVectors(ax, up)));
    f.position.copy(top);
    g.add(f);
    return g;
  }

  // ------------------------------------------------------------ el escáner

  /** Llegan los órganos y el esqueleto. */
  setInside(p: Pack) {
    this.inside = p;
    for (const b of [this.bodies.up, this.bodies.down]) if (b) this.buildInside(b);
    this.body();
  }
  get hasInside(): boolean {
    return !!this.inside;
  }

  private buildInside(b: Body) {
    const p = this.inside;
    if (!p || b.holo) return;
    const { pose } = b;
    const g = new THREE.Group();
    const clip = [this.sweepPlane];
    const add = (geo: THREE.BufferGeometry, m: THREE.Material, order: number, tag: string) => {
      const o = new THREE.Mesh(geo, m);
      o.renderOrder = order;
      o.frustumCulled = false;
      o.userData.part = tag;
      g.add(o);
    };
    if (!this.bone) {
      const cracks: Decal[] = this.plan.lesions.flatMap((l) => (l.kind === 'crack' ? [{ kind: 'crack' as const, zone: l.zone, spot: l.spot, r: l.r }] : []));
      const decals = placeDecals(cracks, p.mesh.bone, pose);
      this.bone = { mat: boneMaterial(decals, clip), decals };
    }
    add(geometry(p.mesh.bone, pose, false), this.bone.mat, 1, 'bone');
    const hot = new Map<string, 'red' | 'toxic' | 'air'>();
    for (const l of this.plan.lesions) if (l.kind === 'organ') hot.set(l.name, l.tone);
    const OC: Record<string, [number, number]> = {
      heart: [0xd0505c, 0.2], lungs: [0x4f93dd, 0.17], liver: [0xd98a5a, 0.14], stomach: [0xd8b070, 0.12],
      gut: [0xc08468, 0.045], kidney: [0xd07a7a, 0.17], brain: [0xb3a4e0, 0.13], trachea: [0x8cc4ea, 0.18],
    };
    const TONE = { red: 0xff2a3c, toxic: 0xa6ff3c, air: 0x9d7bff };
    for (const [n, [c, a]] of Object.entries(OC)) {
      const m = p.mesh[n];
      if (!m) continue;
      const t = hot.get(n);
      add(geometry(m, pose, false), t ? holoMaterial(TONE[t], 1.5, 0.62, 0.13, clip) : holoMaterial(c, 1.7, a * 1.35, a * 0.13, clip), 3, t ? 'hot' : 'organ');
    }
    add(b.skin, holoMaterial(0x3f9fff, 2.4, 0.62, 0.01, []), 5, 'skin');
    for (const c of b.cloths) add(c, holoMaterial(0x1f8ea6, 1.3, 0.2, 0.03, []), 5, 'cloth');
    for (const l of this.plan.lesions) this.lesion(g, l, pose);
    b.holo = g;
    this.lab.add(g);
    this.applyLayer();
  }

  private readonly glowTex = paint(64, 64, (c) => {
    const q = c.createRadialGradient(32, 32, 0, 32, 32, 32);
    q.addColorStop(0, '#fff');
    q.addColorStop(0.22, '#ffffffb0');
    q.addColorStop(1, '#ffffff00');
    c.fillStyle = q;
    c.fillRect(0, 0, 64, 64);
  });
  private glow(g: THREE.Object3D, at: THREE.Vector3, size: number, color: number, a = 0.9) {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.glowTex, color, transparent: true, opacity: a, blending: THREE.AdditiveBlending, depthTest: false, depthWrite: false }));
    s.position.copy(at);
    s.scale.setScalar(size);
    s.renderOrder = 9;
    s.userData.part = 'glow';
    g.add(s);
  }

  private lesion(g: THREE.Group, l: Lesion, pose: Pose) {
    if (l.kind === 'soft') {
      const h = hitSpot(this.skinRest, l.spot, this.poseOf(false));
      const p = W(pose.at([h.p[0] - h.n[0] * 0.008, h.p[1] - h.n[1] * 0.008, h.p[2] - h.n[2] * 0.008]));
      this.glow(g, p, l.r * 6, 0xff9a30, 0.7);
      return;
    }
    if (l.kind === 'crack') {
      const h = hitSpot((this.inside as Pack).mesh.bone, l.spot);
      this.glow(g, W(pose.at(h.p, undefined, false)), l.r * 5, 0xff2434, 0.34);
      return;
    }
    if (l.kind !== 'track') return;
    // El camino de la hoja o de la bala, desde la piel hasta donde acaba.
    const h = hitSpot(this.skinRest, l.from);
    const a = W(pose.at(h.p));
    const b = W(pose.at(l.to, undefined, false));
    const d = b.clone().sub(a);
    const m = new THREE.MeshBasicMaterial({ color: 0xff4656, transparent: true, opacity: 0.95, depthTest: false });
    const t = new THREE.Mesh(l.bullet ? new THREE.CylinderGeometry(0.0026, 0.0026, d.length(), 12) : new THREE.CylinderGeometry(0.0052, 0.0014, d.length(), 14), m);
    if (!l.bullet) t.scale.z = 0.4;
    t.position.copy(a).addScaledVector(d, 0.5);
    t.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), d.clone().normalize());
    t.renderOrder = 10;
    t.userData.part = 'glow';
    g.add(t);
    this.glow(g, a, 0.045, 0xff3040);
    this.glow(g, b, 0.036, 0xff3040);
    if (l.bullet) {
      const q = new THREE.Mesh(new THREE.CapsuleGeometry(0.0046, 0.007, 6, 14), new THREE.MeshBasicMaterial({ color: 0xffe2a0, depthTest: false }));
      q.position.copy(b);
      q.quaternion.copy(t.quaternion);
      q.renderOrder = 11;
      q.userData.part = 'glow';
      g.add(q);
    }
  }

  private applyLayer() {
    const u = this.layer;
    // Piel: se apaga poco a poco. Órganos: llegan hasta el centro y se van. Huesos: cada vez más.
    const skin = u < 1 ? 1 + (1 - u) * 2.4 : 1 - 0.62 * Math.min(1, u - 1);
    const organ = u < 1 ? u : 1 - 0.95 * (u - 1);
    const bone = Math.min(1, u ** 1.4 * 0.62 + Math.max(0, u - 1) * 0.38);
    for (const b of [this.bodies.up, this.bodies.down])
      b?.holo?.traverse((o) => {
        const part = o.userData.part as string | undefined;
        const m = (o as THREE.Mesh).material as THREE.ShaderMaterial | undefined;
        if (!part || !m) return;
        if (part === 'bone') {
          m.uniforms.k.value = bone;
          o.visible = u > 0.04;
        } else if (part === 'skin') {
          m.uniforms.k.value = skin;
          m.uniforms.b.value = 0.01 + Math.max(0, 1 - u) * 0.07;
        } else if (part === 'cloth') m.uniforms.k.value = Math.min(1.6, skin);
        else if (part === 'organ') m.uniforms.k.value = organ;
        else if (part === 'hot') m.uniforms.k.value = Math.min(1, u * 1.2) * (u > 1 ? 1 - 0.55 * (u - 1) : 1);
        else if (part === 'glow') o.visible = u > 0.25;
      });
    this.dirty = true;
  }
  setLayer(u: number) {
    this.layer = Math.min(2, Math.max(0, u));
    this.applyLayer();
  }

  setScan(on: boolean) {
    if (on === this.scan) return;
    this.scan = on;
    if (on) {
      this.sweep = 1;
      this.applyLayer();
    }
    this.dirty = true;
  }

  flip(prone = !this.prone) {
    if (prone === this.prone) return;
    this.prone = prone;
    this.body();
    this.goal = this.zone ? this.closeUp(this.zone) : this.whole();
    this.view = this.copy(this.goal);
  }

  // ------------------------------------------------------------ la cámara

  private copy(v: View): View {
    return { ...v, at: v.at.clone() };
  }
  private get tall(): boolean {
    return this.w < this.h * 1.15;
  }

  /** El cuerpo entero: de pie en un móvil (la cabeza arriba) y tumbado en una pantalla ancha. */
  private whole(): View {
    const asp = this.w / Math.max(1, this.h) || 1;
    const t = Math.tan((this.camera.fov * rad) / 2);
    if (this.tall) return { at: new THREE.Vector3(-0.035, 0, -0.165), theta: 180, phi: 14, r: Math.max(1.035 / t, 0.63 / (t * asp)) };
    return { at: new THREE.Vector3(-0.06, -0.02, -0.06), theta: 97, phi: 44, r: Math.max(1.12 / (t * asp), 0.72 / t) };
  }

  /** Dónde está cada zona en esta postura: su señal, si se ve desde aquí; si no, el centro de la zona. */
  anchors(zone: BodyZone): Hit[] {
    const b = this.body();
    if (zone === 'pocket') return [{ p: [TRAY.x, -TRAY.z, TRAY.y + 0.015], n: [0, 0, 1] }];
    return (zoneSpots(this.prone, this.female)[zone] ?? []).map((s) => this.posed(hitSpot(this.skinRest, s, b.pose), b.pose));
  }
  private posed(h: Hit, pose: Pose): Hit {
    const p = pose.at(h.p);
    const q = pose.at([h.p[0] + h.n[0] * 0.002, h.p[1] + h.n[1] * 0.002, h.p[2] + h.n[2] * 0.002]);
    const n: V3 = [q[0] - p[0], q[1] - p[1], q[2] - p[2]];
    const l = Math.hypot(...n) || 1;
    return { p, n: [n[0] / l, n[1] / l, n[2] / l] };
  }

  private closeUp(zone: BodyZone): View {
    const { pose } = this.body();
    const { plan } = this;
    const t = Math.tan((this.camera.fov * rad) / 2) * Math.min(1, this.w / Math.max(1, this.h) || 1);
    let hit = this.anchors(zone)[0];
    let size = { head: 0.15, neck: 0.12, chest: 0.2, abdomen: 0.19, arms: 0.17, hands: 0.13, legs: 0.24, pocket: 0.17 }[zone];
    const list = plan.decals.map((d, i) => ({ d, i })).filter(({ d }) => d.zone === zone && d.kind !== 'foam');
    if (list.length && this.decals) {
      // Las señales de un mismo lado, en el centro de la imagen.
      const y0 = Math.sign(list[0].d.spot.y) || 1;
      const same = zone === 'head' || zone === 'neck' ? list : list.filter(({ d }) => (Math.sign(d.spot.y) || y0) === y0);
      const hs = same.map(({ d }) => this.posed(hitSpot(this.skinRest, d.spot, this.poseOf(false)), pose));
      const p: V3 = [0, 0, 0];
      const n: V3 = [0, 0, 0];
      for (const h of hs) for (let c = 0; c < 3; c++) {
        p[c] += h.p[c] / hs.length;
        n[c] += h.n[c] / hs.length;
      }
      hit = { p, n };
      size *= same.some(({ d }) => d.kind === 'groove') ? 0.95 : 0.8;
    } else if (zone === 'arms' && plan.watch) {
      const w = this.pack.joints[plan.watch === 'L' ? 'wristL' : 'wristR'];
      const p = pose.at([w[0] + 0.03, w[1], w[2]]);
      hit = { p: [p[0], p[1], p[2] + 0.02], n: [0, 0, 1] };
      size *= 0.62;
    } else if (zone === 'hands' && (plan.button || plan.blood.L || plan.blood.R || plan.nails === 'blue')) {
      const s = plan.button ?? (plan.blood.R ? 'R' : 'L');
      hit = this.anchors(zone)[s === 'L' ? 0 : 1];
      size *= 0.72;
      if (!plan.button) {
        // Las uñas: de frente al dorso de los dedos.
        const p: V3 = [0, 0, 0];
        const n: V3 = [0, 0, 0];
        for (const [a, b] of this.pack.tips[s].slice(1)) {
          const o = pose.at([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2]);
          const q = pose.at([(a[0] + b[0]) / 2 - 0.003, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2 - 0.01]);
          for (let c = 0; c < 3; c++) {
            p[c] += o[c] / 4;
            n[c] += (q[c] - o[c]) / 4;
          }
        }
        const l = Math.hypot(...n) || 1;
        hit = { p, n: [n[0] / l, n[1] / l, Math.max(0.35, n[2] / l)] };
      }
    } else if (this.plan.lips !== 'normal' && zone === 'head') size *= 0.85;
    const at = W(hit.p);
    const n = W(hit.n);
    // Desde los pies (en vertical) o desde el lado de quien mira, y de frente a la piel.
    const home = this.whole();
    let phi = Math.min(48, Math.max(12, (Math.acos(Math.min(1, Math.max(-1, n.y))) / rad) * 0.62));
    let theta = home.theta;
    if (Math.hypot(n.x, n.z) > 0.25) theta = (Math.atan2(n.z, n.x) / rad + 360) % 360;
    // Sin dar un giro brusco: como mucho, lo justo para verla.
    const d = ((theta - home.theta + 540) % 360) - 180;
    theta = home.theta + Math.max(-70, Math.min(70, d)) * 0.7;
    if (zone === 'pocket') {
      theta = this.tall ? 180 : 150;
      phi = 28;
    } else if (zone === 'arms' && plan.watch && !plan.decals.some((d) => d.zone === zone)) {
      // El reloj se lee del derecho.
      theta = 270;
      phi = 16;
    } else if (!this.tall) phi = Math.min(58, Math.max(phi, 30));
    return { at, theta, phi, r: size / t };
  }

  /** Acerca la cámara a una zona (y le da la vuelta al cuerpo si su hallazgo está detrás). */
  focus(zone: BodyZone | null, quick = false) {
    this.zone = zone;
    if (zone) {
      if (this.turns(zone)) {
        this.prone = !this.prone;
        this.body();
        quick = true;
      }
      this.ruler(zone);
    }
    this.orbit = 0;
    this.goal = zone ? this.closeUp(zone) : this.whole();
    if (quick) this.view = this.copy(this.goal);
    this.dirty = true;
  }
  /** Si enfocar esa zona obliga a darle la vuelta al cuerpo. */
  turns(zone: BodyZone): boolean {
    return zone !== 'pocket' && this.plan.behind.includes(zone) !== this.prone;
  }

  /** El testigo métrico, junto a lo que se acaba de examinar. */
  private ruler(zone: BodyZone) {
    const k = `${zone}${this.prone}`;
    if (this.rulers.has(k)) return;
    const i = this.plan.decals.findIndex((d) => d.zone === zone && !['foam', 'groove', 'finger', 'tattoo'].includes(d.kind));
    if (i < 0 || (zone !== 'chest' && zone !== 'abdomen')) return;
    const d = this.plan.decals[i];
    const b = this.body();
    const s = Math.sign(d.spot.y) || 1;
    const h = this.posed(hitSpot(this.skinRest, { ...d.spot, x: d.spot.x - 0.038, y: d.spot.y - s * 0.03 }, b.pose), b.pose);
    const t = paint(256, 256, (c) => {
      c.fillStyle = '#f6f4ea';
      c.fillRect(0, 0, 256, 66);
      c.fillRect(0, 0, 66, 256);
      c.fillStyle = '#111';
      for (let j = 0; j <= 18; j++) {
        const a = 66 + j * 10;
        c.fillRect(a, 0, 2, j % 2 ? 13 : 23);
        c.fillRect(0, a, j % 2 ? 13 : 23, 2);
        if (j % 4 < 2 && j < 18) {
          c.fillRect(a, 50, 10, 8);
          c.fillRect(50, a, 8, 10);
        }
      }
    });
    const m = new THREE.Mesh(new THREE.PlaneGeometry(0.052, 0.052), new THREE.MeshStandardMaterial({ map: t, alphaTest: 0.5, roughness: 0.6, side: THREE.DoubleSide }));
    const n = W(h.n);
    const X = new THREE.Vector3(0, 0, 1).addScaledVector(n, -n.z).normalize();
    m.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(X, new THREE.Vector3().crossVectors(n, X), n));
    if (s > 0) m.rotateZ(Math.PI / 2);
    m.position.copy(W(h.p)).addScaledVector(n, 0.003);
    m.castShadow = true;
    b.room.add(m);
    this.rulers.set(k, m);
    this.renderer.shadowMap.needsUpdate = true;
  }

  drag(dx: number, dy: number) {
    const k = this.zone ? 0.35 : 0.3;
    this.goal.theta -= dx * k;
    this.goal.phi = Math.min(84, Math.max(3, this.goal.phi - dy * k));
    this.dirty = true;
  }
  zoom(f: number) {
    const w = this.whole().r;
    this.goal.r = Math.min(w * 1.1, Math.max(0.16, this.goal.r / f));
    this.dirty = true;
  }
  pan(dx: number, dy: number) {
    const k = (2 * this.view.r * Math.tan((this.camera.fov * rad) / 2)) / Math.max(1, this.h);
    const right = new THREE.Vector3().setFromMatrixColumn(this.camera.matrixWorld, 0);
    const up = new THREE.Vector3().setFromMatrixColumn(this.camera.matrixWorld, 1);
    this.goal.at.addScaledVector(right, -dx * k).addScaledVector(up, dy * k);
    this.goal.at.clamp(new THREE.Vector3(-1, -0.06, -0.85), new THREE.Vector3(0.95, 0.3, 0.6));
    this.dirty = true;
  }
  /** La tele: vueltas muy lentas alrededor de lo que se mira (grados por segundo). */
  spin(speed: number) {
    this.orbit = speed;
    this.dirty = true;
  }

  resize(w: number, h: number) {
    if (w < 2 || h < 2 || (w === this.w && h === this.h)) return;
    const was = this.tall;
    const first = !this.w;
    this.w = w;
    this.h = h;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    if (first || was !== this.tall || !this.zone) {
      this.goal = this.zone ? this.closeUp(this.zone) : this.whole();
      this.view = this.copy(this.goal);
    }
    this.dirty = true;
  }

  // ------------------------------------------------------------ fotogramas

  /** Pinta si hace falta. Devuelve si algo se ha movido. */
  frame(now: number): boolean {
    const dt = this.last ? Math.min(0.1, (now - this.last) / 1000) : 0.016;
    const { view: v, goal: g } = this;
    if (this.orbit) {
      g.theta += this.orbit * dt;
      this.dirty = true;
    }
    const k = 1 - Math.exp(-dt * 6.5);
    const off = v.at.distanceTo(g.at) + Math.abs(v.theta - g.theta) * 0.01 + Math.abs(v.phi - g.phi) * 0.01 + Math.abs(v.r - g.r);
    if (off > 0.0008) {
      v.at.lerp(g.at, k);
      v.theta += (g.theta - v.theta) * k;
      v.phi += (g.phi - v.phi) * k;
      v.r += (g.r - v.r) * k;
      this.dirty = true;
    }
    if (this.sweep >= 0) {
      this.sweep -= dt / 1.7;
      const x = -1 + 2 * smooth(0, 1, Math.max(0, this.sweep));
      this.sweepPlane.constant = this.sweep > 0 ? -x : 9;
      this.sweepSheet.position.x = x;
      this.sweepSheet.visible = this.sweep > 0;
      this.dirty = true;
    }
    if (!this.dirty) {
      this.last = 0;
      return false;
    }
    this.watchSpeed(this.last ? now - this.last : 0);
    this.last = now;
    this.dirty = false;
    const c = this.camera;
    const [st, sp] = [v.theta * rad, v.phi * rad];
    c.position.set(v.at.x + v.r * Math.sin(sp) * Math.cos(st), v.at.y + v.r * Math.cos(sp), v.at.z + v.r * Math.sin(sp) * Math.sin(st));
    c.position.y = Math.max(c.position.y, 0.02);
    c.near = Math.max(0.02, v.r * 0.08);
    c.updateProjectionMatrix();
    c.lookAt(v.at);
    c.updateMatrixWorld();
    // El foco tapa la vista desde arriba.
    this.lamp.visible = c.position.y < 1.05;
    if (this.bone) this.bone.mat.uniforms.t.value = now / 1000;
    this.renderer.render(this.scan ? this.lab : this.room, c);
    return true;
  }

  /** Si va a tirones, menos resolución. */
  private watchSpeed(ms: number) {
    if (!ms || ms > 900) return;
    const s = this.slow;
    s.n++;
    s.sum += ms;
    if (s.n < 14) return;
    const avg = s.sum / s.n;
    s.n = s.sum = 0;
    if (avg > 48 && s.step < 3) {
      s.step++;
      this.renderer.setPixelRatio(Math.max(0.6, this.renderer.getPixelRatio() * 0.72));
      this.renderer.setSize(this.w, this.h, false);
    }
  }

  /** Dónde cae en la imagen el punto de cada zona, sin pisarse unos a otros. */
  pins(zones: BodyZone[]): Pin[] {
    const c = this.camera;
    const out: Pin[] = [];
    for (const zone of zones)
      this.anchors(zone).forEach((h, i) => {
        const p = W(h.p);
        const to = c.position.clone().sub(p).normalize();
        p.project(c);
        const x = ((p.x + 1) / 2) * this.w;
        const y = ((1 - p.y) / 2) * this.h;
        out.push({ zone, i, x, y, far: W(h.n).dot(to) < -0.15 || x < 0 || y < 0 || x > this.w || y > this.h });
      });
    const R = 42;
    for (let k = 0; k < 6; k++)
      for (const a of out)
        for (const b of out) {
          if (a === b) continue;
          const [dx, dy] = [b.x - a.x, b.y - a.y];
          const d = Math.hypot(dx, dy) || 0.01;
          if (d >= R) continue;
          const m = (R - d) / 2 / d;
          a.x -= dx * m;
          a.y -= dy * m;
          b.x += dx * m;
          b.y += dy * m;
        }
    for (const p of out) {
      p.x = Math.min(this.w - 20, Math.max(20, p.x));
      p.y = Math.min(this.h - 20, Math.max(20, p.y));
    }
    return out;
  }

  /** Para las pruebas: dónde está la cámara y a dónde va. */
  state() {
    return { zone: this.zone, prone: this.prone, scan: this.scan, layer: this.layer, r: this.view.r, moving: this.view.at.distanceTo(this.goal.at) > 0.002 || this.sweep >= 0 };
  }

  dispose() {
    const seen = new Set<{ dispose(): void }>();
    for (const sc of [this.room, this.lab])
      sc.traverse((o) => {
        const m = o as THREE.Mesh;
        if (m.geometry) seen.add(m.geometry);
        for (const x of [m.material].flat().filter(Boolean) as THREE.MeshStandardMaterial[]) {
          if (x.map) seen.add(x.map);
          seen.add(x);
        }
      });
    seen.forEach((x) => x.dispose());
    this.tat?.dispose();
    this.glowTex.dispose();
    this.env.dispose();
    this.key.shadow.map?.dispose();
    this.renderer.dispose();
  }
}

export type { Spot };
