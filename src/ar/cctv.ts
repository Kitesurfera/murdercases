// Fase 63: la grabación de la cámara, en 3D. Un pasillo (o un callejón, un vagón, un jardín) visto desde la esquina del
// techo, con la imagen de una cámara barata, y una persona encapuchada que lo recorre. Se rebobina sin saltos: la postura
// sale de lo andado, así que hacia atrás camina hacia atrás. La vara de medir se pone donde pisa (como hace la policía
// de verdad: fotogrametría por proyección inversa) y su lectura vale en cualquier punto del recorrido.
import * as THREE from 'three';
import { placeOf } from '../game/places';
import type { Case, FramesTask } from '../game/types';
import { type Era, era } from './era';
import { MocapBody, type BodyPose, type MocapData, blend, newPose, sample } from './mocap';
import { Kit, V, glow, lit, paint, rng, std, wall } from './nightKit';

export type CctvPlace = 'hall' | 'street' | 'train' | 'garden' | 'snow';

/** Las cámaras de la calle o del campo, por tarea (el texto cambia con el idioma). */
const OUTSIDE: Record<string, CctvPlace> = {
  'pn-a0': 'garden',
  'vhs-a0': 'street',
  'vl-a0': 'garden',
  'vt-a0': 'snow',
  'r1-a2': 'street',
  'r2-a2': 'street',
  'r3-a2': 'street',
  'r5-a2': 'street',
  'b4-a2': 'street',
  'v1-a2': 'street',
  'cm1-a2': 'garden',
  'cm2-a2': 'garden',
  'cm4-a3': 'garden',
  'ut-a2': 'train',
  'e3-a2': 'train',
  'e4-a2': 'train',
  'e5-a2': 'train',
};
export function cctvPlace(c: Case, task: FramesTask): CctvPlace {
  return OUTSIDE[task.id] ?? (placeOf(c)?.id === 'train' ? 'train' : 'hall');
}

/** De la posición del fotograma (0–100) a los metros del pasillo. */
const X = (x: number) => -3.55 + x * 0.0615;
const DOOR_X = 2.95;
const WALK_Z = 1.0;
interface Mark {
  x: number;
  z: number;
  /** Metros andados hasta aquí. */
  s: number;
  on: boolean;
}

/** Dónde está la persona en cada fotograma, también cuando no se la ve: fuera de cuadro o al otro lado de la puerta. */
export function track(task: Pick<FramesTask, 'frames'>): Mark[] {
  const fr = task.frames;
  const out: Mark[] = [];
  const near = (i: number, d: number) => {
    for (let k = i; k >= 0 && k < fr.length; k += d) if (fr[k].fig) return fr[k].fig!.x;
    return undefined;
  };
  // Hacia dónde anda
  const seen = fr.flatMap((x) => (x.fig ? [x.fig.x] : []));
  const dir = (seen.at(-1) ?? 1) >= (seen[0] ?? 0) ? 1 : -1;
  for (let i = 0; i < fr.length; i++) {
    const f = fr[i];
    let x: number;
    let z = WALK_Z;
    if (f.fig) x = X(f.fig.x);
    else {
      const before = near(i, -1);
      const from = before ?? near(i, 1) ?? 50;
      const door = from > 75 && fr.some((q) => q.door);
      if (door) {
        x = DOOR_X;
        z = -1.35;
      } else x = before === undefined ? -5.6 * dir : 5.6 * dir;
    }
    const p = out[i - 1];
    // Lo andado al salir de cuadro no cuenta más de un par de metros: si no, saldría corriendo.
    out.push({ x, z, s: p ? p.s + Math.min(2.2, Math.hypot(x - p.x, z - p.z)) : 0, on: !!f.fig });
  }
  return out;
}

const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const mix = (a: number, b: number, k: number) => a + (b - a) * k;
const W = 512;
const H = 320;

/** Lo que curva la lente: la misma cuenta en el dibujo y al tocar la imagen. */
const BEND = 0.13;

export class CctvScene {
  private readonly r: THREE.WebGLRenderer;
  private readonly rt = new THREE.WebGLRenderTarget(W, H, { samples: 4, type: THREE.HalfFloatType });
  private readonly scene = new THREE.Scene();
  private readonly cam = new THREE.PerspectiveCamera(47, W / H, 0.1, 40);
  private readonly post: THREE.ShaderMaterial;
  private readonly quad: THREE.Mesh;
  private readonly flat = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private readonly body: MocapBody;
  private readonly coat = new THREE.Group();
  private readonly hood = new THREE.Group();
  private readonly leaf = new THREE.Group();
  private readonly rod = new THREE.Group();
  private readonly bar: THREE.Mesh;
  private readonly marks: Mark[];
  private readonly pose: BodyPose;
  private readonly still: BodyPose;
  private readonly speed: number;
  private readonly crown: number;
  private readonly h: number;
  /** Zoom digital al medir: 1, la imagen entera. */
  private zoom = 1;
  /** Dónde pisa ahora y si se la ve. */
  feet: { x: number; z: number; on: boolean } = { x: 0, z: 0, on: false };

  constructor(
    canvas: HTMLCanvasElement,
    readonly task: FramesTask,
    c: Case,
    readonly moc: MocapData,
  ) {
    this.r = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
    this.r.setSize(W * 1.5, H * 1.5, false);
    this.r.shadowMap.enabled = true;
    this.r.shadowMap.type = THREE.PCFSoftShadowMap;
    this.marks = track(task);
    this.h = (task.frames.find((f) => f.fig)?.fig?.h ?? 175) / 100;
    const place = cctvPlace(c, task);
    this.room(place, era(c.id));
    const outside = place !== 'hall' && place !== 'train';

    // ── Quien pasa: abrigo largo y capucha; no se le ve la cara ni si es hombre o mujer ──
    this.body = new MocapBody(moc, { height: 1.75, female: false, color: '#20252c', rough: 0.95 });
    const cloth = std('#191d23', 0.96, 0, { side: THREE.DoubleSide });
    const pts = [
      [0.262, -0.44],
      [0.236, -0.18],
      [0.208, 0.06],
      [0.206, 0.2],
      [0.246, 0.36],
      [0.238, 0.45],
      [0.15, 0.545],
      [0.07, 0.59],
    ].map(([x, y]) => new THREE.Vector2(x, y));
    const co = new THREE.Mesh(new THREE.LatheGeometry(pts, 26), cloth);
    co.scale.z = 0.8;
    co.castShadow = true;
    this.coat.add(co);
    const ho = new THREE.Mesh(new THREE.SphereGeometry(0.132, 22, 16), cloth);
    ho.scale.set(0.92, 1.12, 1.08);
    ho.castShadow = true;
    const face = new THREE.Mesh(new THREE.SphereGeometry(0.098, 18, 14), std('#050608', 1));
    face.position.set(0, -0.012, 0.05);
    face.scale.set(0.82, 1.06, 1);
    this.hood.add(ho, face);
    this.scene.add(this.body.root, this.coat, this.hood);
    this.pose = newPose(moc);
    this.still = newPose(moc);
    // Lo que hay del hueso de la cabeza a lo alto de la capucha, y lo que avanza un paso
    this.crown = 0.09 + 0.132 * 1.12;
    const zs: number[] = [];
    const clip = moc.clips.walk;
    for (let i = 0; i < 40; i++) {
      const at = (dt: number) => (this.body.apply(sample(clip, (i / 40) * clip.dur + dt, this.pose)), (['l', 'r'] as const).map((s) => this.body.at(`ball_${s}`)));
      const [a, b] = [at(0), at(0.02)];
      const k = a[0].y < a[1].y ? 0 : 1;
      zs.push((a[k].z - b[k].z) / 0.02);
    }
    this.speed = Math.max(0.6, zs.sort((x, y) => x - y)[20]);

    // ── La vara: franjas de diez centímetros y un travesaño que sube y baja ──
    const pole = paint(64, 1024, (g) => {
      for (let i = 0; i < 22; i++) {
        g.fillStyle = i % 2 ? '#f4f1e6' : '#d8323a';
        g.fillRect(0, 1024 - ((i + 1) * 1024) / 22, 64, 1024 / 22 + 1);
      }
    });
    const pm = new THREE.MeshBasicMaterial({ map: pole, transparent: true, opacity: 0.92 });
    const pg = new THREE.BoxGeometry(0.045, 2.2, 0.02);
    pg.translate(0, 1.1, 0);
    this.rod.add(new THREE.Mesh(pg, pm));
    const num = (cm: number) => {
      const t = paint(128, 48, (g) => {
        g.font = "700 40px 'Courier Prime', monospace";
        g.fillStyle = '#ffffff';
        g.strokeStyle = '#000';
        g.lineWidth = 8;
        g.textAlign = 'left';
        g.textBaseline = 'middle';
        g.strokeText(String(cm), 6, 26);
        g.fillText(String(cm), 6, 26);
      });
      const m = new THREE.Mesh(new THREE.PlaneGeometry(0.24, 0.09), new THREE.MeshBasicMaterial({ map: t, transparent: true, depthTest: false }));
      m.position.set(0.17, cm / 100, 0.02);
      m.renderOrder = 6;
      return m;
    };
    for (let cm = 150; cm <= 200; cm += 10) this.rod.add(num(cm));
    this.bar = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.022, 0.014), new THREE.MeshBasicMaterial({ color: '#ffd23a', depthTest: false, transparent: true }));
    this.bar.renderOrder = 7;
    this.bar.position.x = -0.42;
    this.rod.add(this.bar);
    this.rod.visible = false;
    this.scene.add(this.rod);

    // ── La cámara: en la esquina del techo ──
    this.cam.position.set(-1.5, 2.6, 5.5);
    this.cam.lookAt(0.2, 1.0, 0);
    this.cam.updateMatrixWorld();

    const film = !!task.film;
    this.post = new THREE.ShaderMaterial({
      uniforms: { map: { value: this.rt.texture }, t: { value: 0 }, mode: { value: film ? 2 : outside ? 1 : 0 }, bend: { value: BEND }, jerk: { value: 0 }, rod: { value: 0 } },
      vertexShader: 'varying vec2 v; void main(){ v = uv; gl_Position = vec4(position.xy, 0., 1.); }',
      fragmentShader: /* glsl */ `
        uniform sampler2D map; uniform int rod; uniform float t; uniform int mode; uniform float bend; uniform float jerk; varying vec2 v;
        float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
        vec3 curve(vec3 c){ c = max(vec3(0.), c); c = c * (2.51 * c + .03) / (c * (2.43 * c + .59) + .14); return pow(c, vec3(1. / 2.2)); }
        void main(){
          vec2 p = v - .5;
          float r2 = dot(p, p);
          vec2 q = .5 + p * (1. + bend * (r2 * 4. - .62));
          float f = floor(t * (mode == 2 ? 16. : 25.));
          // Al rebobinar se descuadra una franja, como en las cintas
          float band = smoothstep(.06, 0., abs(v.y - fract(t * .7))) * jerk;
          q.x += band * (h(vec2(floor(v.y * 160.), f)) - .5) * .09;
          if (mode == 2) q += vec2(h(vec2(f, 1.)) - .5, h(vec2(f, 2.)) - .5) * .003;
          float ab = .0011 + r2 * .004;
          vec3 c = vec3(texture2D(map, q + vec2(ab, 0.)).r, texture2D(map, q).g, texture2D(map, q - vec2(ab, 0.)).b);
          c = curve(c * 1.15);
          float l = dot(c, vec3(.3, .55, .15));
          // El travesaño y la vara son del laboratorio, no de la grabación: conservan su color
          vec3 raw = c;
          float ours = smoothstep(.36, .5, min(raw.r, raw.g) - raw.b) * step(.6, raw.r);
          if (mode == 0) c = mix(vec3(l), c, .5) * vec3(.95, 1.03, .98);
          if (mode == 1) c = mix(vec3(l) * vec3(.82, 1.04, .9), c, .14);
          if (mode == 2) c = l * vec3(1.1, .92, .68) * (.93 + .1 * h(vec2(f, 7.)));
          float n = h(floor(v * vec2(512., 320.)) + f) - .5;
          c += n * (mode == 1 ? .12 : mode == 2 ? .11 : .07) + band * .12;
          if (mode != 2) c *= .93 + .07 * sin(v.y * 320. * 3.14159);
          else {
            float s = step(.9975, h(vec2(floor(v.x * 300.), floor(f / 3.))));
            c += s * .16;
          }
          c *= 1. - smoothstep(.16, .62, r2) * (mode == 2 ? 1.3 : .95);
          gl_FragColor = vec4(mix(c, vec3(1., .8, .12), ours * float(rod)), 1.);
        }`,
      depthTest: false,
    });
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.post);
    this.quad.frustumCulled = false;
  }

  // ── El sitio ──
  private room(place: CctvPlace, e: Era) {
    const sc = this.scene;
    const seed = [...this.task.id].reduce((a, x) => a * 31 + x.charCodeAt(0), 7) % 2147483646;
    const rnd = rng(Math.abs(seed) || 1);
    const k = new Kit(rnd);
    const out = place === 'street' || place === 'garden' || place === 'snow';
    const old = e !== 'modern';
    const dark = lit('#000000', 1);
    const wood = std(old ? '#5a3a22' : '#6b5a48', 0.55);
    const metal = std('#8f969c', 0.4, 0.7);
    const trim = std(old ? '#3b2616' : '#c9cbc8', 0.6);

    // La pared, con el hueco de la puerta
    const DW = 1.0;
    const DH = 2.05;
    const top = out ? 4.4 : 2.95;
    const face = place === 'street' ? wall('brick', '#8a5a48', rnd) : place === 'garden' || place === 'snow' ? wall('rubble', '#8d8577', rnd) : place === 'train' ? wall('panel', old ? '#7a5232' : '#a9b0b2', rnd) : wall('plaster', old ? '#a08d6c' : '#b9bdb6', rnd);
    const [x0, x1] = [DOOR_X - DW / 2, DOOR_X + DW / 2];
    k.box(x0 + 9, top, 0.2, face, (x0 - 9) / 2, top / 2, -0.1);
    k.box(9 - x1, top, 0.2, face, (x1 + 9) / 2, top / 2, -0.1);
    k.box(DW, top - DH, 0.2, face, DOOR_X, (top + DH) / 2, -0.1);
    // Al otro lado, a oscuras
    k.box(2.6, 3, 0.05, dark, DOOR_X, 1.5, -2.6);
    k.box(0.05, 3, 2.6, dark, DOOR_X - 1.3, 1.5, -1.45);
    k.box(0.05, 3, 2.6, dark, DOOR_X + 1.3, 1.5, -1.45);
    for (const s of [-1, 1]) k.box(0.09, DH + 0.09, 0.26, trim, DOOR_X + s * (DW / 2 + 0.045), (DH + 0.09) / 2, -0.08);
    k.box(DW + 0.18, 0.09, 0.26, trim, DOOR_X, DH + 0.045, -0.08);

    // La hoja, que gira en su bisagra
    const lk = new Kit(rnd);
    lk.box(DW, DH, 0.045, wood, DW / 2, DH / 2, 0);
    for (const [y, h] of [
      [0.55, 0.75],
      [1.45, 0.8],
    ])
      for (const x of [0.28, 0.72]) lk.box(0.32, h, 0.02, wood, x, y, 0.028);
    lk.cyl(0.022, 0.022, 0.14, metal, DW - 0.1, 1.02, 0.07, 12, [0, 0, Math.PI / 2]);
    this.leaf.add(lk.done());
    this.leaf.position.set(x0, 0, -0.03);
    sc.add(this.leaf);

    // El suelo
    if (place === 'hall' || place === 'train') {
      const t = paint(
        512,
        512,
        (g) => {
          g.fillStyle = place === 'train' ? '#51302a' : old ? '#6b4a30' : '#8d918c';
          g.fillRect(0, 0, 512, 512);
          for (let i = 0; i < 2600; i++) {
            g.fillStyle = `rgba(${rnd() > 0.5 ? '255,255,255' : '0,0,0'},${rnd() * 0.07})`;
            g.fillRect(rnd() * 512, rnd() * 512, 2, 2);
          }
          if (place === 'hall') {
            g.strokeStyle = 'rgba(0,0,0,.35)';
            g.lineWidth = 3;
            if (old) for (let i = 0; i < 9; i++) g.strokeRect(-4, i * 57, 520, 57);
            else for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) g.strokeRect(i * 128, j * 128, 128, 128);
          } else {
            g.fillStyle = 'rgba(214,170,90,.45)';
            g.fillRect(0, 30, 512, 10);
            g.fillRect(0, 472, 512, 10);
          }
        },
        true,
      );
      t.repeat.set(10, 3.4);
      const f = new THREE.Mesh(new THREE.PlaneGeometry(18, 6), new THREE.MeshStandardMaterial({ map: t, roughness: old ? 0.6 : 0.32 }));
      f.rotation.x = -Math.PI / 2;
      f.position.set(0, 0, 3);
      f.receiveShadow = true;
      sc.add(f);
      k.box(x0 + 9, 0.14, 0.03, trim, (x0 - 9) / 2, 0.07, 0.015);
      k.box(9 - x1, 0.14, 0.03, trim, (x1 + 9) / 2, 0.07, 0.015);
      k.box(18, 0.1, 6, std('#d9d8d2', 0.95), 0, top + 0.05, 3);
    } else {
      const t = paint(
        512,
        512,
        (g) => {
          g.fillStyle = place === 'snow' ? '#e6ecf2' : place === 'garden' ? '#5b5a4b' : '#5c5e60';
          g.fillRect(0, 0, 512, 512);
          for (let i = 0; i < 7000; i++) {
            g.fillStyle = `rgba(${rnd() > 0.5 ? '255,255,255' : '0,0,0'},${rnd() * (place === 'snow' ? 0.05 : 0.2)})`;
            g.fillRect(rnd() * 512, rnd() * 512, 1 + rnd() * 4, 1 + rnd() * 3);
          }
          if (place === 'street') {
            g.strokeStyle = 'rgba(0,0,0,.4)';
            g.lineWidth = 3;
            for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) g.strokeRect(i * 128 + (j % 2) * 64 - 64, j * 128, 128, 128);
          }
        },
        true,
      );
      t.repeat.set(9, 6);
      const f = new THREE.Mesh(new THREE.PlaneGeometry(20, 12), new THREE.MeshStandardMaterial({ map: t, roughness: place === 'street' ? 0.5 : 0.95 }));
      f.rotation.x = -Math.PI / 2;
      f.position.set(0, 0, 5);
      f.receiveShadow = true;
      sc.add(f);
    }

    // Lo que hay por la pared
    if (place === 'hall') {
      // Zócalo de madera o franja, cuadros o tablón, radiador, extintor o perchero, lámparas
      k.box(x0 + 9, 0.05, 0.04, trim, (x0 - 9) / 2, 1.02, 0.02);
      if (old) for (let i = 0; i < 14; i++) k.box(0.05, 0.86, 0.03, trim, x0 - 0.4 - i * 0.62, 0.58, 0.015);
      const pic = (x: number, w: number, h: number) => {
        const m = std(['#6d7f86', '#8a6a4b', '#5e6f58'][Math.floor(rnd() * 3)], 0.8);
        k.box(w + 0.08, h + 0.08, 0.04, wood, x, 1.68, 0.02);
        k.box(w, h, 0.045, m, x, 1.68, 0.022);
      };
      pic(-2.9, 0.62, 0.46);
      pic(-0.1, 0.46, 0.62);
      // Radiador
      for (let i = 0; i < 11; i++) k.box(0.06, 0.6, 0.1, metal, -1.85 + i * 0.075, 0.42, 0.09);
      if (!old) {
        k.cyl(0.075, 0.075, 0.46, std('#b3141c', 0.35), 1.62, 0.92, 0.12, 20);
        k.box(0.2, 0.2, 0.02, std('#c81d24', 0.5), 1.62, 1.55, 0.012);
        k.box(0.3, 0.13, 0.03, lit('#3fd07a', 0.9), DOOR_X, DH + 0.3, 0.02);
      } else {
        k.box(0.5, 0.09, 0.05, wood, 1.35, 1.68, 0.03);
        for (const x of [1.18, 1.35, 1.52]) k.cyl(0.012, 0.012, 0.1, metal, x, 1.65, 0.08, 8, [Math.PI / 2, 0, 0]);
      }
      // Una mesita con una planta
      k.box(0.7, 0.04, 0.34, wood, 0.95, 0.74, 0.22);
      for (const [x, z] of [[-0.3, -0.12], [0.3, -0.12], [-0.3, 0.12], [0.3, 0.12]]) k.box(0.04, 0.72, 0.04, wood, 0.95 + x, 0.36, 0.22 + z);
      k.cyl(0.1, 0.075, 0.17, std('#8c4a30', 0.8), 0.8, 0.845, 0.22);
      const leaf = std('#33502f', 0.9, 0, { side: THREE.DoubleSide });
      for (let i = 0; i < 13; i++) {
        const g = new THREE.ConeGeometry(0.035, 0.42, 4);
        g.translate(0, 0.21, 0);
        k.add(g, leaf, 0.8, 0.92, 0.22, [(rnd() - 0.5) * 1.5, 0, (rnd() - 0.5) * 1.5]);
      }
      for (const x of [-3.2, 0.4, 4]) {
        if (old) {
          k.cyl(0.006, 0.006, 0.5, metal, x, top - 0.25, 1.7, 6);
          k.add(new THREE.SphereGeometry(0.13, 16, 12), lit('#ffe2ae', 1.6), x, top - 0.55, 1.7);
        } else k.box(1.15, 0.03, 0.26, lit('#f2f7ff', 1.5), x, top - 0.015, 1.9);
      }
    }
    if (place === 'train') {
      // Las otras puertas de los compartimentos, el pasamanos y las luces
      for (const x of [-3.9, -1.6, 0.7]) {
        k.box(0.8, DH, 0.04, wood, x, DH / 2, 0.02);
        k.box(0.46, 0.72, 0.045, std('#1b2430', 0.1, 0.3), x, 1.48, 0.024);
        k.box(0.09, 0.09, 0.02, std('#d8b25c', 0.35, 0.8), x + 0.52, 1.6, 0.012);
        k.cyl(0.018, 0.018, 0.1, metal, x + 0.32, 1.0, 0.07, 10, [0, 0, Math.PI / 2]);
      }
      for (const [a, b] of [[-6, -4.4], [-3.4, -2.1], [-1.1, 0.2], [1.2, 2.3]]) k.cyl(0.02, 0.02, b - a, std('#caa65a', 0.3, 0.9), (a + b) / 2, 1.02, 0.09, 10, [0, 0, Math.PI / 2]);
      for (const x of [-2.8, -0.45, 1.85]) k.add(new THREE.SphereGeometry(0.08, 14, 10), lit('#ffe0a6', 1.7), x, 2.25, 0.12);
      k.box(18, 0.03, 0.5, lit('#fff1d6', 0.65), 0, top - 0.01, 1.7);
    }
    if (out) {
      // Un farol sobre la puerta
      k.box(0.05, 0.05, 0.3, metal, DOOR_X, DH + 0.55, 0.12);
      k.add(new THREE.SphereGeometry(0.085, 14, 10), lit('#ffe8bd', 2.2), DOOR_X, DH + 0.46, 0.27);
      const g = glow('#ffe8bd', 1.1, 0.4);
      g.position.set(DOOR_X, DH + 0.46, 0.3);
      sc.add(g);
    }
    if (place === 'street') {
      k.cyl(0.05, 0.05, top, std('#3d4246', 0.5, 0.5), 1.75, top / 2, 0.07, 12);
      // Contenedor, cajas y una ventana con reja
      k.box(1.15, 0.95, 0.62, std('#2f5a45', 0.55), -2.75, 0.56, 0.4);
      k.box(1.2, 0.07, 0.68, std('#24473a', 0.5), -2.75, 1.07, 0.4, [0.07, 0, 0]);
      for (const x of [-3.15, -2.35]) k.cyl(0.07, 0.07, 0.06, std('#111', 0.8), x, 0.07, 0.6, 14, [0, 0, Math.PI / 2]);
      for (const [x, y, z] of [[-1.7, 0.19, 0.3], [-1.35, 0.19, 0.38], [-1.55, 0.56, 0.32]]) k.box(0.4, 0.36, 0.34, std('#8a6b45', 0.9), x, y, z, [0, (rnd() - 0.5) * 0.5, 0]);
      k.box(0.95, 0.8, 0.03, std('#10151b', 0.15, 0.4), 0.35, 1.95, 0.0);
      for (let i = 0; i < 6; i++) k.cyl(0.012, 0.012, 0.86, metal, -0.08 + i * 0.17, 1.95, 0.08, 8);
      k.box(18, 0.12, 0.18, std('#77797a', 0.9), 0, 0.02, 2.6);
    }
    if (place === 'garden' || place === 'snow') {
      const leafy = std(place === 'snow' ? '#dfe7ee' : '#33452c', 0.95);
      for (let i = 0; i < 60; i++) {
        const x = -5 + rnd() * 6.4;
        k.add(new THREE.IcosahedronGeometry(0.13 + rnd() * 0.2, 1), leafy, x, 0.12 + rnd() * (0.3 + 0.55 * Math.abs(Math.sin(x * 1.7))), 0.15 + rnd() * 0.25);
      }
      for (const x of [-3.6, -0.6]) {
        k.cyl(0.09, 0.15, 3.4, std('#3a2f25', 0.95), x, 1.7, 0.35, 9);
        for (let i = 0; i < 16; i++) k.add(new THREE.IcosahedronGeometry(0.3 + rnd() * 0.32, 1), leafy, x + (rnd() - 0.5) * 1.7, 3.1 + rnd() * 1.3, 0.3 + (rnd() - 0.5) * 1.1);
      }
      k.box(0.95, 0.09, 0.32, wood, 1.15, 0.45, 0.35);
      for (const x of [0.78, 1.52]) k.box(0.08, 0.42, 0.28, wood, x, 0.21, 0.35);
    }
    if (this.task.marks) {
      // La regla de estaturas pintada en la jamba, como en los bancos
      const rule = paint(96, 512, (g) => {
        g.fillStyle = '#e9e4d2';
        g.fillRect(0, 0, 96, 512);
        for (let cm = 145; cm <= 205; cm += 5) {
          const y = 512 - ((cm - 142) / 66) * 512;
          g.fillStyle = '#17181a';
          g.fillRect(0, y - 2, cm % 10 ? 26 : 44, 4);
          if (cm % 10) continue;
          g.font = "700 30px 'Courier Prime', monospace";
          g.textBaseline = 'middle';
          g.fillText(String(cm), 46, y);
        }
      });
      k.add(new THREE.PlaneGeometry(0.16, 0.66), new THREE.MeshStandardMaterial({ map: rule, roughness: 0.8 }), x0 - 0.2, 1.75, 0.035);
    }
    sc.add(k.done());

    // La luz: en interiores, las del techo; fuera, el farol y los infrarrojos de la cámara
    sc.add(new THREE.HemisphereLight(out ? '#aab8cc' : '#eef2f4', '#3a3530', out ? 0.5 : 1.15));
    const key = new THREE.SpotLight(out ? '#ffe9c6' : '#fff6e6', out ? 46 : 60, 14, 0.95, 0.8, 1.6);
    if (out) {
      key.position.set(DOOR_X, 3.4, 2.7);
      key.target.position.set(1.2, 0, 0.6);
    } else {
      key.position.set(0.4, 2.85, 2.6);
      key.target.position.set(0.6, 0, 0.3);
      key.angle = 1.25;
    }
    key.castShadow = true;
    key.shadow.mapSize.set(1024, 1024);
    key.shadow.bias = -0.0006;
    key.shadow.normalBias = 0.02;
    sc.add(key, key.target);
    const ir = new THREE.SpotLight(out ? '#dfe8f0' : '#dfe8f0', out ? 70 : 12, 13, 0.75, 0.9, 1.4);
    ir.position.set(-1.7, 2.75, 5.4);
    ir.target.position.set(0.2, 0.9, 0);
    sc.add(ir, ir.target);
    sc.background = new THREE.Color(out ? '#07090c' : '#0c0d0e');
  }

  /** Pinta el instante `i` (con decimales entre fotogramas). `rod`: a qué altura está el travesaño (cm), si se mide. */
  render(i: number, clock: number, rod: number | null, moving: number) {
    const n = this.marks.length - 1;
    const a = Math.floor(clamp(i, 0, n));
    const b = Math.min(n, a + 1);
    const k = clamp(i - a);
    const [A, B] = [this.marks[a], this.marks[b]];
    // Entra o sale por la puerta: primero llega al umbral y luego gira
    let x = mix(A.x, B.x, k);
    let z = mix(A.z, B.z, k);
    let yaw = Math.atan2(B.x - A.x, B.z - A.z);
    if (A.z !== B.z) {
      const into = B.z < A.z;
      const u = into ? k : 1 - k;
      const near = into ? A.x : B.x;
      const u1 = clamp(u / 0.35);
      x = mix(near, DOOR_X, u1 * u1 * (3 - 2 * u1));
      z = u < 0.2 ? WALK_Z : mix(WALK_Z, -1.35, (u - 0.2) / 0.8);
      yaw = mix(Math.PI / 2, Math.PI, clamp(u / 0.3)) + (into ? 0 : Math.PI);
    }
    const dist = Math.hypot(B.x - A.x, B.z - A.z);
    if (dist < 0.02) {
      const p = this.marks.slice(0, a + 1).reverse().find((m, j, l) => l[j + 1] && Math.abs(l[j + 1].x - m.x) > 0.02);
      yaw = p && p.x < A.x ? -Math.PI / 2 : 0.4;
    }
    const s = mix(A.s, B.s, k);
    const visible = x > -5.2 && x < 5.2;
    this.feet = { x, z, on: (A.on && k < 0.5) || (B.on && k >= 0.5) || (z > 0.4 && visible && (A.on || B.on)) };
    const go = clamp(dist / 0.25);
    blend(sample(this.moc.clips.idle, clock, this.still), sample(this.moc.clips.walk, s / this.speed, this.pose), go);
    const m = this.body;
    m.root.position.set(x, 0, z);
    m.root.rotation.y = yaw;
    m.root.scale.setScalar(1);
    m.root.updateMatrixWorld(true);
    m.apply(this.still);
    // Su estatura justa, vaya por donde vaya el paso
    const top = m.at('Head').y + this.crown;
    const q = this.h / top;
    m.root.scale.setScalar(q);
    m.apply(this.still);
    const hip = m.at('pelvis');
    const neck = m.at('neck_01');
    const lean = new THREE.Vector3().subVectors(neck, hip).normalize();
    this.coat.position.copy(hip);
    this.coat.quaternion.setFromUnitVectors(V(0, 1, 0), lean).multiply(new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), yaw));
    this.coat.scale.setScalar(q * (neck.distanceTo(hip) / q / 0.56));
    const head = m.at('Head');
    this.hood.position.set(head.x, head.y + 0.09 * q, head.z);
    this.hood.rotation.y = yaw;
    this.hood.scale.setScalar(q);
    for (const o of [m.root, this.coat, this.hood]) o.visible = visible;

    // La puerta
    const fr = this.task.frames;
    const open = mix(fr[a].door ? 1 : 0, fr[b].door ? 1 : 0, k);
    this.leaf.rotation.y = open * 1.75;

    this.rod.visible = rod !== null && this.feet.on;
    if (rod !== null) {
      this.rod.position.set(this.hood.position.x + 0.42, 0, this.hood.position.z);
      this.bar.position.y = rod / 100;
    }
    // Al medir, la imagen se acerca a la persona (y con ella, la precisión del dedo)
    const want = this.rod.visible && moving < 0.3 ? 1.75 : 1;
    this.zoom += (want - this.zoom) * 0.16;
    if (this.zoom > 1.01) {
      this.cam.clearViewOffset();
      const c = V(x, 1.15, z).project(this.cam);
      const [w, h] = [W / this.zoom, H / this.zoom];
      const at = (v: number, full: number, part: number) => clamp(((v + 1) / 2) * full - part / 2, 0, full - part);
      this.cam.setViewOffset(W, H, at(c.x, W, w), at(-c.y, H, h), w, h);
    } else if (this.cam.view?.enabled) this.cam.clearViewOffset();
    const u = this.post.uniforms;
    u.t.value = clock;
    u.jerk.value = moving;
    u.rod.value = this.rod.visible ? 1 : 0;
    this.r.setRenderTarget(this.rt);
    this.r.render(this.scene, this.cam);
    this.r.setRenderTarget(null);
    this.r.render(this.quad, this.flat);
  }

  /** A qué altura (cm) señala un punto de la imagen (0–1, desde arriba), en el plano de la cabeza. */
  heightAt(px: number, py: number): number {
    const p = new THREE.Vector2(px - 0.5, 0.5 - py);
    p.multiplyScalar(1 + BEND * (p.lengthSq() * 4 - 0.62));
    const ray = new THREE.Raycaster();
    ray.setFromCamera(new THREE.Vector2(p.x * 2, p.y * 2), this.cam);
    const o = ray.ray.origin;
    const d = ray.ray.direction;
    const t = (this.hood.position.z - o.z) / d.z;
    return (o.y + d.y * t) * 100;
  }

  dispose() {
    this.scene.traverse((o) => {
      const x = o as THREE.Mesh;
      if (!x.isMesh) return;
      // La geometría del maniquí es compartida
      if (!(x as THREE.SkinnedMesh).isSkinnedMesh) x.geometry.dispose();
      for (const m of [x.material].flat()) {
        (m as THREE.MeshStandardMaterial).map?.dispose();
        m.dispose();
      }
    });
    this.rt.dispose();
    this.post.dispose();
    this.quad.geometry.dispose();
    this.r.dispose();
  }
}
