// Fase 46B: los maniquíes de la reconstrucción. Figuras lisas, sin cara, con las articulaciones de un maniquí de
// dibujo: la víctima en gris y el culpable en rojo oscuro. Cada gesto del guion (recon.ts) es una postura (los
// ángulos de cadera, rodillas, tronco, hombros y codos); al andar, las piernas y los brazos siguen el paso. La
// cadera sube o baja sola para que los pies (o la rodilla, de rodillas) pisen el suelo.
import * as THREE from 'three';
import type { Pose } from './recon';

/** Un brazo o una pierna: adelante (rad), hacia fuera y el codo o la rodilla doblados. */
export interface Limb {
  fwd: number;
  out: number;
  bend: number;
}

/** Lo que lleva en la mano derecha. */
export type Grip = 'none' | 'club' | 'knife' | 'gun' | 'cup';

export interface Rig {
  /** Tronco: inclinado hacia delante (+), de lado y girado. */
  lean: number;
  side: number;
  twist: number;
  /** Cabeza: hacia abajo (+) y girada. */
  head: number;
  turn: number;
  la: Limb;
  ra: Limb;
  ll: Limb;
  rl: Limb;
}

const L = (fwd: number, out: number, bend: number): Limb => ({ fwd, out, bend });

/** De pie, quieto. */
const STAND: Rig = { lean: 0.02, side: 0, twist: 0, head: 0.04, turn: 0, la: L(0.05, 0.1, 0.15), ra: L(0.05, 0.1, 0.15), ll: L(0.02, 0.03, 0.04), rl: L(-0.02, 0.03, 0.04) };

/** De rodillas: la izquierda delante con el pie plano y la derecha apoyada en el suelo. */
const KNEEL_L = L(1.65, 0.06, 1.66);
const KNEEL_R = L(-0.08, 0.06, 1.8);

const mixL = (a: Limb, b: Limb, k: number): Limb => ({ fwd: a.fwd + (b.fwd - a.fwd) * k, out: a.out + (b.out - a.out) * k, bend: a.bend + (b.bend - a.bend) * k });

/** El golpe del que levanta el arma, ya dado: el brazo por delante, a la altura de la cabeza. */
export const SWUNG: Rig = { ...STAND, lean: 0.16, twist: 0.3, head: 0.1, ra: L(1.6, -0.05, 1.0), la: L(-0.45, 0.25, 0.5), ll: L(0.4, 0.06, 0.35), rl: L(-0.35, 0.05, 0.12) };

/** Una postura entre dos (k de 0 a 1). */
export function mixRig(a: Rig, b: Rig, k: number): Rig {
  const n = (x: number, y: number) => x + (y - x) * k;
  return { lean: n(a.lean, b.lean), side: n(a.side, b.side), twist: n(a.twist, b.twist), head: n(a.head, b.head), turn: n(a.turn, b.turn), la: mixL(a.la, b.la, k), ra: mixL(a.ra, b.ra, k), ll: mixL(a.ll, b.ll, k), rl: mixL(a.rl, b.rl, k) };
}

/**
 * La postura de cada gesto. `t` es el reloj (para lo que se mueve sin andar: respirar, gesticular) y `phase`, el
 * paso (0–1 por cada dos pasos; lo da la distancia andada). `u` es lo que lleva hecho del gesto (0–1).
 */
/**
 * El brazo recogido para que la mano no llegue más allá de `space` hacia delante (en brazos enteros, del hombro):
 * la mano sigue en la misma dirección desde el hombro, más cerca, y el codo se dobla (y baja) lo que haga falta.
 * `level` (apuntando): la mano a la altura del pecho, con el codo atrás y abajo (la muñeca deja la pistola recta).
 */
export function tuck(l: Limb, space: number, level = false): Limb {
  if (level) {
    if ((Math.sin(l.fwd) + Math.sin(l.fwd + l.bend)) / 2 <= space) return l;
    // Las dos partes del brazo, iguales (medio brazo cada una): la mano un poco por debajo del hombro.
    const d = Math.min(1, Math.hypot(space, 0.22));
    const al = Math.acos(d);
    return { fwd: Math.atan2(space, 0.22) - al, out: l.out, bend: 2 * al };
  }
  const dir = l.fwd + l.bend / 2;
  const s = Math.sin(dir);
  if (s < 0.05 || Math.cos(l.bend / 2) * s <= space) return l;
  const bend = 2 * Math.acos(Math.max(0.15, space / s));
  return { fwd: dir - bend / 2, out: l.out, bend };
}

const AIM: ReadonlySet<Pose> = new Set(['aim', 'aimKneel', 'aimLow']);

/** Los gestos en los que la mano llega al otro a propósito (agarrar, clavar): esos no se recogen. */
const CONTACT: ReadonlySet<Pose> = new Set(['grab', 'lunge', 'walk', 'sneak', 'stagger', 'lie']);

/**
 * La postura de `pose` en `t`. `space`: lo que hay delante hasta el otro (en brazos enteros): los brazos se
 * recogen para no atravesarlo (a quemarropa, la pistola queda contra el pecho, con el codo doblado).
 */
export function rigOf(pose: Pose, t: number, phase: number, u = 1, space = Infinity): Rig {
  const r = rawRig(pose, t, phase, u);
  if (space >= 1 || CONTACT.has(pose)) return r;
  const level = AIM.has(pose);
  // Inclinado hacia delante, los hombros (a medio brazo largo por encima de la cadera) se adelantan.
  const sp = Math.max(0, space - 0.78 * Math.sin(r.lean));
  return { ...r, la: tuck(r.la, sp, level), ra: tuck(r.ra, sp, level) };
}

function rawRig(pose: Pose, t: number, phase: number, u: number): Rig {
  const w = Math.sin(t * 1.7) * 0.015;
  const step = (amp: number, knee0: number, arms: number, bendArm = 0.25): Rig => {
    const a = phase * Math.PI * 2;
    const sw = (p: number) => Math.sin(a + p);
    const lift = (p: number) => Math.max(0, Math.cos(a + p));
    return {
      ...STAND,
      lean: 0.06,
      la: L(-arms * sw(0), 0.08, bendArm),
      ra: L(-arms * sw(Math.PI), 0.08, bendArm),
      ll: L(amp * sw(0), 0.02, knee0 + 1.2 * amp * lift(0)),
      rl: L(amp * sw(Math.PI), 0.02, knee0 + 1.2 * amp * lift(Math.PI)),
    };
  };
  switch (pose) {
    case 'stand':
    case 'lie':
      return { ...STAND, lean: STAND.lean + w };
    case 'walk':
      return step(0.42, 0.08, 0.32);
    case 'sneak': {
      const r = step(0.3, 0.38, 0.12, 0.9);
      return { ...r, lean: 0.38, head: -0.2, la: L(0.55 + r.la.fwd, 0.12, 1.0), ra: L(0.55 + r.ra.fwd, 0.12, 1.0), ll: { ...r.ll, fwd: r.ll.fwd + 0.3 }, rl: { ...r.rl, fwd: r.rl.fwd + 0.3 } };
    }
    case 'stagger': {
      const r = step(0.26, 0.2, 0.1);
      return { ...r, lean: 0.24, side: Math.sin(phase * Math.PI * 2) * 0.12, head: 0.4, ra: L(0.55, -0.3, 2.1), la: L(0.25, 0.35, 0.4) };
    }
    case 'busy':
      return { ...STAND, lean: 0.38, head: 0.4, la: L(0.85, 0.12, 0.85 + Math.sin(t * 3.1) * 0.12), ra: L(0.9 + Math.sin(t * 2.3) * 0.08, 0.1, 0.95 + Math.sin(t * 4.2) * 0.15) };
    case 'talk':
      return {
        ...STAND,
        lean: 0.04 + w,
        head: 0.02 + Math.sin(t * 2.6) * 0.07,
        turn: Math.sin(t * 0.9) * 0.08,
        ra: L(0.25 + Math.sin(t * 3.1) * 0.15, 0.16, 1.85 + Math.sin(t * 2.3) * 0.25),
        la: L(0.12 + Math.sin(t * 2.7 + 1) * 0.1, 0.16, 1.2),
        ll: L(0.08, 0.05, 0.06),
        rl: L(-0.06, 0.05, 0.04),
      };
    case 'raise':
      // El arma arriba, echándose atrás para el golpe.
      return { ...STAND, lean: -0.12 * u, twist: -0.25 * u, head: -0.05, ra: L(0.6 + 2.0 * u, -0.25, 0.6), la: L(0.3, 0.22, 1.5), ll: L(0.32, 0.06, 0.25), rl: L(-0.2, 0.05, 0.1) };
    case 'lunge':
      return { ...STAND, lean: 0.08 + 0.14 * u, twist: 0.25 - 0.4 * u, head: 0.1, ra: L(0.25 + 0.35 * u, -0.08, 1.6 - 0.85 * u), la: L(0.25, 0.25, 1.3), ll: L(0.2 + 0.3 * u, 0.06, 0.2 + 0.3 * u), rl: L(-0.3, 0.05, 0.12) };
    case 'aim':
      return { ...STAND, lean: 0.05, head: 0.08, ra: L(1.5, -0.02, 0.02), la: L(1.38, -0.42, 0.35), ll: L(0.18, 0.08, 0.08), rl: L(-0.22, 0.08, 0.05) };
    case 'aimKneel':
      return { ...STAND, lean: 0.12, head: 0.06, ra: L(1.45, -0.02, 0.02), la: L(1.33, -0.42, 0.35), ll: KNEEL_L, rl: KNEEL_R };
    case 'aimLow':
      return { ...STAND, lean: 0.45, head: -0.35, ra: L(1.85, -0.02, 0.05), la: L(1.75, -0.42, 0.4), ll: L(1.7, 0.14, 2.3), rl: L(1.55, 0.14, 2.35) };
    case 'grab':
      return { ...STAND, lean: 0.12, head: 0.08, la: L(0.78, -0.16, 1.5 + Math.sin(t * 7) * 0.08), ra: L(0.8, -0.16, 1.45 + Math.sin(t * 6.3) * 0.08), ll: L(0.38, 0.1, 0.32), rl: L(-0.3, 0.1, 0.15), side: Math.sin(t * 5) * 0.05 };
    case 'recoil':
      return { ...STAND, lean: -0.22 * u, head: -0.2 * u, la: L(1.2, 0.3, 1.75), ra: L(1.25, 0.3, 1.8), ll: L(0.12, 0.08, 0.1), rl: L(-0.38 * u, 0.08, 0.2) };
    case 'give':
      return { ...STAND, lean: 0.06, head: 0.05, ra: L(0.6, -0.05, 0.95), la: L(0.1, 0.1, 0.2) };
    case 'drink':
      return { ...STAND, lean: -0.05, head: -0.3 * u, ra: L(0.55 + 0.35 * u, -0.25, 1.2 + 1.15 * u), la: L(0.05, 0.1, 0.2) };
    case 'crouch':
      return { ...STAND, lean: 0.55, head: 0.25, la: L(1.0, 0.1, 0.5 + Math.sin(t * 3) * 0.1), ra: L(1.05, 0.05, 0.45 + Math.sin(t * 3.7) * 0.1), ll: L(1.6, 0.16, 2.25), rl: L(1.5, 0.16, 2.3) };
    case 'kneel':
      return { ...STAND, lean: 0.12, head: 0.15, la: L(0.6, 0.12, 0.7), ra: L(0.65, 0.1, 0.8), ll: KNEEL_L, rl: KNEEL_R };
  }
}

/** Una pieza torneada que cuelga del origen hasta −len, de r1 arriba a r2 abajo, con las puntas redondas. */
function taper(len: number, r1: number, r2: number, seg = 14): THREE.BufferGeometry {
  const pts: THREE.Vector2[] = [];
  const N = 5;
  for (let i = 0; i <= N; i++) {
    const a = Math.PI / 2 - (i / N) * (Math.PI / 2);
    pts.push(new THREE.Vector2(r1 * Math.cos(a), r1 * Math.sin(a) * 0.6));
  }
  for (let i = 0; i <= N; i++) {
    const a = -(i / N) * (Math.PI / 2);
    pts.push(new THREE.Vector2(Math.max(1e-4, r2 * Math.cos(a)), -len + r2 * Math.sin(a) * 0.6));
  }
  pts.reverse();
  return new THREE.LatheGeometry(pts, seg);
}

const ball = (r: number, sx = 1, sy = 1, sz = 1) => {
  const g = new THREE.SphereGeometry(r, 18, 12);
  g.scale(sx, sy, sz);
  return g;
};

export interface MannequinOpts {
  /** Estatura (m). */
  height: number;
  female: boolean;
  color: string;
  rough?: number;
}

/**
 * Un maniquí articulado de pie: el origen, en el suelo entre los pies; mira hacia +z. `pose` coloca cada
 * articulación y sube o baja la cadera para que apoye en el suelo.
 */
export class Mannequin {
  readonly root = new THREE.Group();
  readonly mat: THREE.MeshStandardMaterial;
  /** Lo que lleva en la mano derecha (la hoja de un cuchillo, una pistola…), colgado de la muñeca. */
  readonly hand: THREE.Group;
  /** El cuerpo (sin la colocación en la habitación): se tumba entero para «lie». */
  readonly body = new THREE.Group();
  private readonly pelvis = new THREE.Group();
  private readonly torso = new THREE.Group();
  private readonly neck = new THREE.Group();
  private readonly sh: [THREE.Group, THREE.Group] = [new THREE.Group(), new THREE.Group()];
  private readonly el: [THREE.Group, THREE.Group] = [new THREE.Group(), new THREE.Group()];
  private readonly hip: [THREE.Group, THREE.Group] = [new THREE.Group(), new THREE.Group()];
  private readonly kn: [THREE.Group, THREE.Group] = [new THREE.Group(), new THREE.Group()];
  private readonly an: [THREE.Group, THREE.Group] = [new THREE.Group(), new THREE.Group()];
  /** Estatura (m) y escala respecto a 1,75 m. */
  readonly height: number;
  readonly s: number;
  readonly thigh: number;
  readonly shin: number;
  readonly ankle: number;
  private readonly kneeR: number;
  private props = new Map<Grip, THREE.Object3D>();
  /** Lo que puede tocar el suelo (las rodillas y los pies): cada uno, un elipsoide con sus semiejes. */
  private readonly supports: { m: THREE.Mesh; r: [number, number, number] }[] = [];
  private readonly inv = new THREE.Matrix4();
  private readonly rel = new THREE.Matrix4();
  private grip: Grip = 'none';

  constructor(o: MannequinOpts) {
    const s = o.height / 1.75;
    this.height = o.height;
    this.s = s;
    const shW = o.female ? 0.9 : 1;
    const hipW = o.female ? 1.08 : 1;
    this.mat = new THREE.MeshStandardMaterial({ color: o.color, roughness: o.rough ?? 0.55, metalness: 0.02 });
    const m = this.mat;
    const mesh = (g: THREE.BufferGeometry, parent: THREE.Object3D, x = 0, y = 0, z = 0) => {
      const me = new THREE.Mesh(g, m);
      me.position.set(x, y, z);
      me.castShadow = true;
      me.receiveShadow = true;
      parent.add(me);
      return me;
    };
    this.thigh = 0.43 * s;
    this.shin = 0.43 * s;
    this.ankle = 0.075 * s;
    this.kneeR = 0.05 * s;
    this.root.name = 'maniqui';
    this.root.add(this.body);
    this.body.add(this.pelvis);
    this.pelvis.position.y = this.thigh + this.shin + this.ankle;
    // Cadera y tronco
    mesh(ball(0.165 * s * hipW, 1, 0.68, 0.7), this.pelvis, 0, 0.04 * s, 0);
    this.torso.position.y = 0.07 * s;
    this.pelvis.add(this.torso);
    mesh(ball(0.135 * s * hipW, 1, 1.05, 0.72), this.torso, 0, 0.1 * s, 0);
    mesh(ball(0.185 * s * shW, 1, 1.12, 0.66), this.torso, 0, 0.32 * s, 0);
    // Cuello y cabeza (un huevo liso, sin cara)
    this.neck.position.y = 0.48 * s;
    this.torso.add(this.neck);
    mesh(new THREE.CylinderGeometry(0.042 * s, 0.048 * s, 0.1 * s, 12), this.neck, 0, 0.03 * s, 0);
    mesh(ball(0.1 * s, 0.9, 1.18, 1.02), this.neck, 0, 0.15 * s, 0.01 * s);
    // Brazos (0: izquierdo, en +x; 1: derecho, en −x)
    for (const i of [0, 1] as const) {
      const sx = i === 0 ? 1 : -1;
      const sh = this.sh[i];
      sh.position.set(sx * 0.2 * s * shW, 0.44 * s, 0);
      this.torso.add(sh);
      mesh(ball(0.05 * s), sh);
      mesh(taper(0.32 * s, 0.047 * s, 0.038 * s), sh);
      const el = this.el[i];
      el.position.y = -0.32 * s;
      sh.add(el);
      mesh(ball(0.038 * s), el);
      mesh(taper(0.25 * s, 0.037 * s, 0.028 * s), el);
      mesh(ball(0.04 * s, 0.75, 2, 0.5), el, 0, -0.33 * s, 0);
    }
    this.hand = new THREE.Group();
    this.hand.position.y = -0.33 * s;
    this.el[1].add(this.hand);
    // Piernas
    for (const i of [0, 1] as const) {
      const sx = i === 0 ? 1 : -1;
      const hp = this.hip[i];
      hp.position.set(sx * 0.092 * s * hipW, 0, 0);
      this.pelvis.add(hp);
      mesh(taper(this.thigh, 0.076 * s, 0.054 * s), hp);
      const kn = this.kn[i];
      kn.position.y = -this.thigh;
      hp.add(kn);
      this.supports.push({ m: mesh(ball(this.kneeR), kn), r: [this.kneeR, this.kneeR, this.kneeR] });
      mesh(taper(this.shin, 0.051 * s, 0.036 * s), kn);
      const an = this.an[i];
      an.position.y = -this.shin;
      kn.add(an);
      this.supports.push({ m: mesh(ball(0.046 * s, 1, 0.75, 2.4), an, 0, -this.ankle + 0.035 * s, 0.06 * s), r: [0.046 * s, 0.0345 * s, 0.11 * s] });
    }
    this.pose(STAND);
  }

  /** Coloca las articulaciones y apoya el maniquí en el suelo. */
  pose(r: Rig) {
    this.torso.rotation.set(r.lean, r.twist, r.side, 'YXZ');
    this.neck.rotation.set(r.head, r.turn, 0, 'YXZ');
    for (const i of [0, 1] as const) {
      const sx = i === 0 ? 1 : -1;
      const a = i === 0 ? r.la : r.ra;
      this.sh[i].rotation.set(-a.fwd, 0, sx * a.out);
      this.el[i].rotation.set(-a.bend, 0, 0);
      const l = i === 0 ? r.ll : r.rl;
      this.hip[i].rotation.set(-l.fwd, 0, sx * l.out);
      this.kn[i].rotation.set(l.bend, 0, 0);
      // El pie, plano en el suelo mientras se pueda.
      this.an[i].rotation.set(THREE.MathUtils.clamp(l.fwd - l.bend, -0.95, 0.95), 0, -sx * l.out);
    }
    this.pelvis.position.y = this.hipHeight();
    // Lo que lleva en la mano: un vaso, siempre derecho.
    const cup = this.props.get('cup');
    if (cup && this.grip === 'cup') {
      this.root.updateMatrixWorld(true);
      cup.quaternion.copy(this.hand.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(this.root.getWorldQuaternion(new THREE.Quaternion())));
    }
    // La pistola, con el brazo hacia delante, recta (la muñeca la endereza aunque el codo esté doblado).
    const gun = this.props.get('gun');
    if (gun && this.grip === 'gun') {
      this.root.updateMatrixWorld(true);
      const w = THREE.MathUtils.clamp((r.ra.fwd + r.ra.bend - 0.6) / 0.6, 0, 1);
      const level = this.hand
        .getWorldQuaternion(new THREE.Quaternion())
        .invert()
        .multiply(this.root.getWorldQuaternion(new THREE.Quaternion()))
        .multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -Math.PI / 2));
      gun.quaternion.identity().slerp(level, w);
    }
  }

  /** Lo alta que queda la cadera para que lo más bajo (un pie o una rodilla) toque el suelo. */
  private hipHeight(): number {
    this.pelvis.position.y = 0;
    this.body.updateMatrixWorld(true);
    this.inv.copy(this.body.matrixWorld).invert();
    let low = Infinity;
    for (const { m, r } of this.supports) {
      // Lo más bajo de un elipsoide girado: su centro menos lo que sobresale hacia abajo.
      const e = this.rel.multiplyMatrices(this.inv, m.matrixWorld).elements;
      low = Math.min(low, e[13] - Math.hypot(e[1] * r[0], e[5] * r[1], e[9] * r[2]));
    }
    return -low;
  }

  /** Las puntas de las dos manos y, con la pistola, la boca del cañón (en el mundo): para que no atraviesen a nadie. */
  tips(): THREE.Vector3[] {
    this.root.updateMatrixWorld(true);
    const out = this.el.map((e) => e.localToWorld(new THREE.Vector3(0, -0.4 * this.s, 0)));
    const gun = this.props.get('gun');
    if (gun && this.grip === 'gun') out.push(gun.localToWorld(new THREE.Vector3(0, -0.175, 0)));
    return out;
  }

  /** Lo que lleva en la mano derecha. */
  hold(g: Grip) {
    this.grip = g;
    if (g !== 'none' && !this.props.has(g)) {
      const p = prop(g);
      this.hand.add(p);
      this.props.set(g, p);
    }
    for (const [k, p] of this.props) p.visible = k === g;
  }

  /** Transparencia (para entrar y salir por el lado abierto de la maqueta sin aparecer de golpe). */
  fade(a: number) {
    const tr = a < 0.999;
    if (this.mat.transparent !== tr) {
      this.mat.transparent = tr;
      this.mat.needsUpdate = true;
    }
    this.mat.opacity = a;
    this.root.visible = a > 0.01;
    this.root.traverse((o) => {
      if ((o as THREE.Mesh).isMesh) (o as THREE.Mesh).castShadow = !tr;
    });
  }

  dispose() {
    this.root.traverse((o) => {
      const me = o as THREE.Mesh;
      if (!me.isMesh) return;
      me.geometry.dispose();
      if (me.material !== this.mat) (me.material as THREE.Material).dispose();
    });
    this.mat.dispose();
  }
}

/** El arma (o el vaso), sin detalles: se reconoce de lejos y no adelanta nada que no se sepa ya. */
export function prop(g: Grip): THREE.Group {
  const out = new THREE.Group();
  out.name = `en-la-mano-${g}`;
  const dark = new THREE.MeshStandardMaterial({ color: '#2a2b2e', roughness: 0.35, metalness: 0.6 });
  const add = (geo: THREE.BufferGeometry, m: THREE.Material, x: number, y: number, z: number, rx = 0) => {
    const me = new THREE.Mesh(geo, m);
    me.position.set(x, y, z);
    me.rotation.x = rx;
    me.castShadow = true;
    out.add(me);
  };
  switch (g) {
    case 'club':
      // Algo contundente: una barra que sale del puño, más gruesa hacia la punta.
      add(new THREE.CylinderGeometry(0.019, 0.027, 0.48, 14), dark, 0, -0.19, 0.01);
      add(new THREE.SphereGeometry(0.027, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), dark, 0, -0.43, 0.01, Math.PI);
      add(new THREE.SphereGeometry(0.019, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), dark, 0, 0.05, 0.01);
      break;
    case 'knife': {
      const steel = new THREE.MeshStandardMaterial({ color: '#c9ccd1', roughness: 0.2, metalness: 0.9, side: THREE.DoubleSide });
      add(new THREE.CapsuleGeometry(0.012, 0.085, 4, 10), dark, 0, -0.005, 0.01);
      add(new THREE.BoxGeometry(0.016, 0.01, 0.036), dark, 0, -0.062, 0.01);
      // La hoja: recta por el lomo y curva por el filo, hasta la punta.
      const sh = new THREE.Shape();
      sh.moveTo(-0.014, 0);
      sh.lineTo(0.014, 0);
      sh.lineTo(0.014, 0.09);
      sh.quadraticCurveTo(0.012, 0.14, -0.012, 0.17);
      sh.lineTo(-0.014, 0);
      const g3 = new THREE.ExtrudeGeometry(sh, { depth: 0.0025, bevelEnabled: false });
      // De su plano (x, y) al de la mano: la punta hacia −y y el filo hacia +z.
      g3.applyMatrix4(new THREE.Matrix4().makeBasis(new THREE.Vector3(0, 0, 1), new THREE.Vector3(0, -1, 0), new THREE.Vector3(1, 0, 0)));
      add(g3, steel, -0.00125, -0.066, 0.01);
      break;
    }
    case 'gun': {
      // Corredera, armazón, empuñadura inclinada, guardamonte y el punto de mira.
      add(new THREE.BoxGeometry(0.024, 0.185, 0.03), dark, 0, -0.0825, 0.034);
      add(new THREE.BoxGeometry(0.021, 0.13, 0.016), dark, 0, -0.06, 0.012);
      add(new THREE.BoxGeometry(0.026, 0.046, 0.1), dark, 0, 0.004, -0.036, -0.22);
      add(new THREE.BoxGeometry(0.004, 0.008, 0.006), dark, 0, -0.165, 0.052);
      const guard = new THREE.TorusGeometry(0.017, 0.003, 6, 14);
      guard.rotateY(Math.PI / 2);
      add(guard, dark, 0, -0.048, -0.008);
      const barrel = new THREE.MeshStandardMaterial({ color: '#0c0c0d', roughness: 0.6 });
      add(new THREE.CircleGeometry(0.007, 12), barrel, 0, -0.1755, 0.034, Math.PI / 2);
      break;
    }
    case 'cup': {
      const g2 = new THREE.CylinderGeometry(0.036, 0.03, 0.1, 16, 1, true);
      const cm = new THREE.MeshStandardMaterial({ color: '#efece6', roughness: 0.3, side: THREE.DoubleSide });
      const inner = new THREE.Group();
      const me = new THREE.Mesh(g2, cm);
      me.castShadow = true;
      inner.add(me);
      const bottom = new THREE.Mesh(new THREE.CircleGeometry(0.03, 16), cm);
      bottom.rotation.x = -Math.PI / 2;
      bottom.position.y = -0.05;
      inner.add(bottom);
      inner.position.set(0, -0.02, 0.05);
      out.add(inner);
      break;
    }
    case 'none':
      break;
  }
  return out;
}
