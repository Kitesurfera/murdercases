// Fase 48: los maniquíes con movimientos reales. Lee el archivo que prepara tools/mocap/build.mjs (dos cuerpos,
// hombre y mujer, y los movimientos capturados de la biblioteca CC0 de Quaternius) y mueve un cuerpo con ellos:
// muestrea y mezcla los movimientos en cualquier instante (la reconstrucción salta de un punto a otro) y, encima,
// lleva una mano o la mirada a un punto exacto. No sabe nada del crimen: eso lo pone reconMoves.ts.
import * as THREE from 'three';
import { type Grip, prop } from './mannequin';
import url from './mocap/maniquies.bin?url';

type Ref = [at: number, len: number];
interface RawBody {
  lo: number[];
  hi: number[];
  n: number;
  pos: Ref;
  nor: Ref;
  joints: Ref;
  weights: Ref;
  parts: Ref[];
  inv: Ref;
  rest: number[][];
}
interface Raw {
  v: number;
  bones: string[];
  parent: number[];
  body: string[];
  fingers: string[];
  male: RawBody;
  female: RawBody;
  clips: Record<string, { dur: number; n: number; loop: boolean; rot: Ref; pos: Ref }>;
  hands: Record<string, Ref>;
}

export type ClipId =
  | 'idle'
  | 'talk'
  | 'no'
  | 'walk'
  | 'formal'
  | 'sneak'
  | 'stagger'
  | 'crouch'
  | 'kneel'
  | 'swing'
  | 'stab'
  | 'push'
  | 'aim'
  | 'hitChest'
  | 'hitHead'
  | 'recoil'
  | 'fall'
  | 'lie';
export type HandId = 'relax' | 'open' | 'fist' | 'gun';

export interface Clip {
  dur: number;
  n: number;
  loop: boolean;
  /** Los giros de cada hueso del cuerpo, muestra a muestra (cuaterniones por 32767). */
  rot: Int16Array;
  /** Dónde está la cadera (décimas de milímetro). */
  pos: Int16Array;
}

export interface MocapData {
  bones: string[];
  parent: number[];
  body: string[];
  fingers: string[];
  male: BodyData;
  female: BodyData;
  clips: Record<ClipId, Clip>;
  hands: Record<HandId, Int16Array>;
}
interface BodyData {
  geo: THREE.BufferGeometry;
  inv: THREE.Matrix4[];
  rest: number[][];
  /** Lo que mide de los pies a la coronilla (m). */
  height: number;
}

/** Lee el archivo. */
export function parseMocap(buf: ArrayBuffer): MocapData {
  const dv = new DataView(buf);
  if (dv.getUint32(0) !== 0x4d434d51) throw new Error('mocap: archivo desconocido');
  const len = dv.getUint32(4, true);
  const h = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 8, len))) as Raw;
  const base = 8 + len;
  const i16 = ([at, n]: Ref) => new Int16Array(buf, base + at, n);
  const body = (b: RawBody): BodyData => {
    const geo = new THREE.BufferGeometry();
    const q = new Uint16Array(buf, base + b.pos[0], b.pos[1]);
    const pos = new Float32Array(q.length);
    for (let i = 0; i < q.length; i++) pos[i] = b.lo[i % 3] + (q[i] / 65535) * (b.hi[i % 3] - b.lo[i % 3]);
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('normal', new THREE.BufferAttribute(Float32Array.from(new Int8Array(buf, base + b.nor[0], b.nor[1]), (v) => v / 127), 3));
    geo.setAttribute('skinIndex', new THREE.BufferAttribute(new Uint8Array(buf, base + b.joints[0], b.joints[1]), 4));
    geo.setAttribute('skinWeight', new THREE.BufferAttribute(new Uint8Array(buf, base + b.weights[0], b.weights[1]), 4, true));
    // Dos materiales: las piezas y las articulaciones.
    const idx = new Uint16Array(b.parts.reduce((s, p) => s + p[1], 0));
    let at = 0;
    b.parts.forEach((p, i) => {
      idx.set(new Uint16Array(buf, base + p[0], p[1]), at);
      geo.addGroup(at, p[1], i);
      at += p[1];
    });
    geo.setIndex(new THREE.BufferAttribute(idx, 1));
    const inv = new Float32Array(buf, base + b.inv[0], b.inv[1]);
    return { geo, inv: h.bones.map((_, i) => new THREE.Matrix4().fromArray(inv, i * 16)), rest: b.rest, height: b.hi[1] - b.lo[1] };
  };
  return {
    bones: h.bones,
    parent: h.parent,
    body: h.body,
    fingers: h.fingers,
    male: body(h.male),
    female: body(h.female),
    clips: Object.fromEntries(Object.entries(h.clips).map(([k, c]) => [k, { dur: c.dur, n: c.n, loop: c.loop, rot: i16(c.rot), pos: i16(c.pos) }])) as MocapData['clips'],
    hands: Object.fromEntries(Object.entries(h.hands).map(([k, r]) => [k, i16(r)])) as MocapData['hands'],
  };
}

let loading: Promise<MocapData | null> | null = null;
/** Carga los movimientos una vez. Si no se puede (sin red la primera vez), null: salen los maniquíes sencillos. */
export function loadMocap(): Promise<MocapData | null> {
  if (typeof window === 'undefined') return Promise.resolve(null);
  loading ??= (async () => {
    const stop = new AbortController();
    const late = setTimeout(() => stop.abort(), 12_000);
    try {
      const r = await fetch(url, { signal: stop.signal });
      if (!r.ok) throw new Error(String(r.status));
      return parseMocap(await r.arrayBuffer());
    } catch {
      loading = null; // la próxima vez, se vuelve a intentar
      return null;
    } finally {
      clearTimeout(late);
    }
  })();
  return loading;
}

// ---------------------------------------------------------------- Posturas

/** Una postura: el giro de cada hueso del cuerpo y el sitio de la cadera (en metros del cuerpo original). */
export interface BodyPose {
  q: Float32Array;
  p: [number, number, number];
}

export const newPose = (d: MocapData): BodyPose => ({ q: new Float32Array(d.body.length * 4), p: [0, 0, 0] });

/** El movimiento `c` en el segundo `t` (los que se repiten, dan la vuelta; los demás se quedan en la punta). */
export function sample(c: Clip, t: number, out: BodyPose): BodyPose {
  const u = c.loop ? (((t % c.dur) + c.dur) % c.dur) / c.dur : Math.min(1, Math.max(0, t / c.dur));
  const f = u * (c.n - 1);
  const i = Math.min(c.n - 2, Math.floor(f));
  const k = f - i;
  const w = out.q.length;
  const a = i * w;
  const b = a + w;
  for (let j = 0; j < w; j += 4) {
    let l = 0;
    for (let x = 0; x < 4; x++) {
      const v = (c.rot[a + j + x] * (1 - k) + c.rot[b + j + x] * k) / 32767;
      out.q[j + x] = v;
      l += v * v;
    }
    l = Math.sqrt(l) || 1;
    for (let x = 0; x < 4; x++) out.q[j + x] /= l;
  }
  for (let x = 0; x < 3; x++) out.p[x] = (c.pos[i * 3 + x] * (1 - k) + c.pos[(i + 1) * 3 + x] * k) / 10000;
  return out;
}

/** Mezcla `b` sobre `a` (k de 0 a 1), hueso a hueso si se da `mask`. */
export function blend(a: BodyPose, b: BodyPose, k: number, mask?: Float32Array): BodyPose {
  if (k <= 0) return a;
  for (let j = 0; j < a.q.length; j += 4) {
    const m = k * (mask ? mask[j / 4] : 1);
    if (m <= 0) continue;
    let d = 0;
    for (let x = 0; x < 4; x++) d += a.q[j + x] * b.q[j + x];
    const s = d < 0 ? -1 : 1;
    let l = 0;
    for (let x = 0; x < 4; x++) {
      const v = a.q[j + x] * (1 - m) + b.q[j + x] * s * m;
      a.q[j + x] = v;
      l += v * v;
    }
    l = Math.sqrt(l) || 1;
    for (let x = 0; x < 4; x++) a.q[j + x] /= l;
  }
  // La cadera va con las piernas (el primer hueso).
  const m = k * (mask ? mask[0] : 1);
  for (let x = 0; x < 3; x++) a.p[x] += (b.p[x] - a.p[x]) * m;
  return a;
}

export type Side = 'l' | 'r';

export interface BodyOpts {
  height: number;
  female: boolean;
  color: string;
  rough?: number;
}

const V = () => new THREE.Vector3();
const _a = V();
const _b = V();
const _c = V();
const _d = V();
const _e = V();
const _n = V();
const _q = new THREE.Quaternion();
const _q2 = new THREE.Quaternion();
const _pq = new THREE.Quaternion();
const _m = new THREE.Matrix4();

/** Un maniquí de cuerpo entero con esqueleto. El origen, en el suelo entre los pies; mira hacia +z. */
export class MocapBody {
  readonly root = new THREE.Group();
  readonly body = new THREE.Group();
  /** El color de las piezas (el de las articulaciones va más oscuro). */
  readonly mat: THREE.MeshStandardMaterial;
  readonly joints: THREE.MeshStandardMaterial;
  readonly height: number;
  /** Escala respecto a 1,75 m (como en el maniquí sencillo). */
  readonly s: number;
  /** Escala del cuerpo de la biblioteca a su estatura. */
  readonly k: number;
  readonly bone: Record<string, THREE.Bone> = {};
  /** Lo que lleva en la mano derecha (o en la izquierda, el vaso que le dan). */
  readonly hand: THREE.Group;
  private readonly palm: Record<Side, THREE.Group>;
  private readonly mesh: THREE.SkinnedMesh;
  private readonly list: THREE.Bone[];
  private readonly hipK: number;
  private readonly props = new Map<Grip, THREE.Object3D>();
  private grip: Grip = 'none';
  /** Largo de los dedos y de la palma (m), para apoyar la mano y no la muñeca. */
  readonly palmLen: number;

  constructor(
    readonly d: MocapData,
    o: BodyOpts,
  ) {
    const b = o.female ? d.female : d.male;
    this.height = o.height;
    this.s = o.height / 1.75;
    this.k = o.height / b.height;
    this.mat = new THREE.MeshStandardMaterial({ color: o.color, roughness: o.rough ?? 0.55, metalness: 0.02 });
    this.joints = new THREE.MeshStandardMaterial({ color: new THREE.Color(o.color).multiplyScalar(0.34), roughness: 0.4, metalness: 0.12 });
    this.root.name = 'maniqui';
    this.root.add(this.body);
    this.list = d.bones.map((name, i) => {
      const n = new THREE.Bone();
      n.name = name;
      const r = b.rest[i];
      n.position.set(r[0], r[1], r[2]);
      n.quaternion.set(r[3], r[4], r[5], r[6]);
      this.bone[name] = n;
      return n;
    });
    const scaled = new THREE.Group();
    scaled.scale.setScalar(this.k);
    d.parent.forEach((p, i) => (p < 0 ? scaled : this.list[p]).add(this.list[i]));
    this.body.add(scaled);
    this.mesh = new THREE.SkinnedMesh(b.geo, [this.mat, this.joints]);
    this.mesh.name = 'cuerpo';
    this.mesh.castShadow = true;
    this.mesh.receiveShadow = true;
    // La caja de reposo no vale para saber si se ve: se pinta siempre.
    this.mesh.frustumCulled = false;
    scaled.add(this.mesh);
    this.mesh.bind(new THREE.Skeleton(this.list, b.inv), new THREE.Matrix4());
    this.hipK = b.rest[d.bones.indexOf('pelvis')][1] / d.male.rest[d.bones.indexOf('pelvis')][1] || 1;

    // El hueco de cada mano, con el puño cerrado: de ahí cuelga lo que lleva. El eje −y sale por el lado del
    // pulgar (la hoja, la barra) y el +z mira hacia los nudillos.
    this.fingers('fist');
    this.root.updateMatrixWorld(true);
    const grab = (s: Side): THREE.Group => {
      const w = (n: string) => this.bone[`${n}_${s}`].getWorldPosition(V());
      const g = new THREE.Group();
      const at = V();
      for (const f of ['index', 'middle', 'ring', 'pinky']) at.addScaledVector(w(`${f}_02`), 1 / 8).addScaledVector(w(`${f}_03`), 1 / 8);
      const up = w('index_01').sub(w('pinky_01')).normalize();
      const fwd = w('middle_01').sub(w('hand')).normalize();
      const y = up.negate();
      const z = fwd.addScaledVector(y, -fwd.dot(y)).normalize();
      const x = V().crossVectors(y, z);
      const h = this.bone[`hand_${s}`];
      _m.makeBasis(x, y, z);
      g.quaternion.copy(h.getWorldQuaternion(_q).invert()).multiply(_q2.setFromRotationMatrix(_m));
      g.position.copy(h.worldToLocal(at));
      // Lo que cuelga de la mano, a tamaño real
      g.scale.setScalar(1 / this.k);
      h.add(g);
      return g;
    };
    this.palm = { l: grab('l'), r: grab('r') };
    this.hand = this.palm.r;
    this.palmLen = this.bone.hand_r.getWorldPosition(V()).distanceTo(this.bone.middle_01_r.getWorldPosition(V()));
    this.fingers('relax');
  }

  /** Los dedos de una mano (o de las dos). */
  fingers(h: HandId, side?: Side) {
    const q = this.d.hands[h];
    this.d.fingers.forEach((f, i) => {
      if (side && !f.endsWith(`_${side}`)) return;
      this.bone[f].quaternion.set(q[i * 4], q[i * 4 + 1], q[i * 4 + 2], q[i * 4 + 3]).normalize();
    });
  }

  /** Pone una postura (y deja al día las matrices). */
  apply(p: BodyPose) {
    this.d.body.forEach((n, i) => this.bone[n].quaternion.set(p.q[i * 4], p.q[i * 4 + 1], p.q[i * 4 + 2], p.q[i * 4 + 3]));
    this.bone.pelvis.position.set(p.p[0] * this.hipK, p.p[1] * this.hipK, p.p[2] * this.hipK);
    this.root.updateMatrixWorld(true);
  }

  /** Dónde está un hueso (en el mundo). */
  at(name: string, out = V()): THREE.Vector3 {
    return out.setFromMatrixPosition(this.bone[name].matrixWorld);
  }

  /** Gira un hueso (en ejes del mundo) sin mover lo que tiene por encima. */
  turnBone(name: string, q: THREE.Quaternion) {
    const b = this.bone[name];
    b.parent!.getWorldQuaternion(_pq);
    // local' = P⁻¹ · q · P · local
    b.quaternion.premultiply(_pq).premultiply(q).premultiply(_pq.invert());
    b.updateMatrixWorld(true);
  }

  /** Sube o baja el cuerpo para que lo más bajo (la planta o la rodilla) toque el suelo; `k`, cuánto. */
  ground(k = 1) {
    const y0 = this.root.getWorldPosition(_a).y;
    const s = this.root.getWorldScale(_b).y;
    let low = Infinity;
    for (const side of ['l', 'r'] as const) {
      low = Math.min(low, (this.at(`ball_${side}`, _a).y - y0) / s - 0.022 * this.k, (this.at(`foot_${side}`, _a).y - y0) / s - 0.105 * this.k, (this.at(`calf_${side}`, _a).y - y0) / s - 0.055 * this.k);
    }
    this.body.position.y -= low * k;
    this.body.updateMatrixWorld(true);
  }

  /**
   * Lleva la muñeca a `to` (en el mundo) doblando hombro y codo; `k`, cuánto (0–1). El codo, hacia `pole` (una
   * dirección) si se da; si no, donde lo tenía el movimiento. Si no llega, se estira hacia allí.
   */
  reach(side: Side, to: THREE.Vector3, k = 1, pole?: THREE.Vector3) {
    this.limb(`upperarm_${side}`, `lowerarm_${side}`, `hand_${side}`, to, k, pole);
  }
  /** Lo mismo con una pierna (el tobillo a su sitio); la rodilla, hacia `fwd` si va casi recta. */
  step(side: Side, to: THREE.Vector3, fwd: THREE.Vector3) {
    this.limb(`thigh_${side}`, `calf_${side}`, `foot_${side}`, to, 1, fwd, 0.12);
  }
  private limb(up: string, mid: string, end: string, to: THREE.Vector3, k: number, pole?: THREE.Vector3, pk = k) {
    if (k <= 0) return;
    const A = this.at(up, V());
    const B = this.at(mid, V());
    const C = this.at(end, V());
    const T = V().lerpVectors(C, to, k);
    const l1 = A.distanceTo(B);
    const l2 = B.distanceTo(C);
    const dir = _d.subVectors(T, A);
    const L = THREE.MathUtils.clamp(dir.length(), Math.abs(l1 - l2) + 1e-3, (l1 + l2) * 0.998);
    dir.normalize();
    // El plano del codo: el que tenía, o hacia `pole`.
    const bend = _e.subVectors(B, A);
    if (pole) bend.lerp(_c.copy(pole).multiplyScalar(l1), pk);
    bend.addScaledVector(dir, -bend.dot(dir));
    if (bend.lengthSq() < 1e-8) bend.set(0, -1, 0).addScaledVector(dir, dir.y);
    bend.normalize();
    const x = (l1 * l1 - l2 * l2 + L * L) / (2 * L);
    const h = Math.sqrt(Math.max(0, l1 * l1 - x * x));
    const B2 = V().copy(A).addScaledVector(dir, x).addScaledVector(bend, h);
    const C2 = V().copy(A).addScaledVector(dir, L);
    this.turnBone(up, _q.setFromUnitVectors(_a.subVectors(B, A).normalize(), _b.subVectors(B2, A).normalize()));
    this.at(end, C);
    this.at(mid, B);
    this.turnBone(mid, _q.setFromUnitVectors(_a.subVectors(C, B).normalize(), _b.subVectors(C2, B).normalize()));
  }

  /**
   * Orienta una mano: los dedos hacia `dir` y, si se da, el lado del pulgar hacia `thumb` (direcciones del mundo).
   */
  aimHand(side: Side, dir: THREE.Vector3, thumb?: THREE.Vector3, k = 1) {
    if (k <= 0) return;
    const w = this.at(`hand_${side}`, V());
    const f = this.at(`middle_01_${side}`, V()).sub(w).normalize();
    const D = V().copy(dir).normalize();
    const q = new THREE.Quaternion().setFromUnitVectors(f, D);
    if (thumb) {
      const t = this.at(`index_01_${side}`, V()).sub(this.at(`pinky_01_${side}`, V())).applyQuaternion(q);
      t.addScaledVector(D, -t.dot(D)).normalize();
      const u = V().copy(thumb).addScaledVector(D, -thumb.dot(D));
      if (u.lengthSq() > 1e-6) q.premultiply(new THREE.Quaternion().setFromUnitVectors(t, u.normalize()));
    }
    this.turnBone(`hand_${side}`, _q2.identity().slerp(q, k).clone());
  }

  /** Vuelve la cabeza (y un poco el cuello y la espalda) hacia un punto, sin pasar de lo que da un cuello. */
  lookAt(to: THREE.Vector3, k: number) {
    if (k <= 0) return;
    const head = this.at('Head', V());
    // Adónde mira la cara ahora: el frente del cuerpo, con el giro que lleva la cabeza.
    const face = this.face(V());
    const want = V().subVectors(to, head).normalize();
    const yaw = Math.atan2(want.x, want.z) - Math.atan2(face.x, face.z);
    const y = THREE.MathUtils.clamp(Math.atan2(Math.sin(yaw), Math.cos(yaw)), -1.1, 1.1) * k;
    const p = THREE.MathUtils.clamp(Math.asin(THREE.MathUtils.clamp(want.y, -1, 1)) - Math.asin(THREE.MathUtils.clamp(face.y, -1, 1)), -0.6, 0.45) * k;
    for (const [n, w] of [
      ['spine_03', 0.2],
      ['neck_01', 0.3],
      ['Head', 0.5],
    ] as const) {
      this.turnBone(n, _q.setFromAxisAngle(_n.set(0, 1, 0), y * w).clone());
      const f = this.face(_a);
      const right = _b.set(f.z, 0, -f.x).normalize();
      this.turnBone(n, _q.setFromAxisAngle(right, -p * w).clone());
    }
  }
  /** Hacia dónde mira la cara (en el mundo). */
  face(out = V()): THREE.Vector3 {
    this.restFace ??= this.faceOf();
    return out.copy(this.restFace).applyQuaternion(this.bone.Head.getWorldQuaternion(_q2)).normalize();
  }
  private restFace: THREE.Vector3 | null = null;
  private faceOf(): THREE.Vector3 {
    // En reposo mira a +z: esa dirección, en los ejes de la cabeza.
    const m = this.mesh.skeleton.boneInverses[this.d.bones.indexOf('Head')];
    return V().set(0, 0, 1).transformDirection(m);
  }

  /** Las puntas de las dos manos y, con la pistola, la boca del cañón (en el mundo). */
  tips(): THREE.Vector3[] {
    this.root.updateMatrixWorld(true);
    const out = (['l', 'r'] as const).map((s) => this.at(`middle_03_${s}`, V()));
    const gun = this.props.get('gun');
    if (gun && this.grip === 'gun') out.push(gun.localToWorld(V().set(0, -0.175, 0)));
    return out;
  }

  /** El hueco de una mano (en el mundo). */
  grab(side: Side, out = V()): THREE.Vector3 {
    return out.setFromMatrixPosition(this.palm[side].matrixWorld);
  }
  /** Un punto de lo que lleva en la mano derecha, a `len` del puño (en el mundo). */
  tip(len: number, out = V()): THREE.Vector3 {
    return (this.props.get(this.grip) ?? this.palm.r).localToWorld(out.set(0, -len, 0));
  }

  /** Lo que lleva en la mano derecha (o en la que se diga). */
  hold(g: Grip, side: Side = 'r') {
    this.grip = g;
    if (g !== 'none' && !this.props.has(g)) this.props.set(g, prop(g));
    const p = this.props.get(g);
    if (p && p.parent !== this.palm[side]) this.palm[side].add(p);
    for (const [k, o] of this.props) o.visible = k === g;
  }
  get held(): Grip {
    return this.grip;
  }
  /** Lo que lleva, para enderezarlo (el vaso, siempre derecho; la pistola, con el cañón adonde apunta). */
  heldObject(): THREE.Object3D | null {
    return this.props.get(this.grip) ?? null;
  }

  /** Transparencia (para entrar y salir por el lado abierto de la maqueta sin aparecer de golpe). */
  fade(a: number) {
    const tr = a < 0.999;
    for (const m of [this.mat, this.joints]) {
      if (m.transparent !== tr) {
        m.transparent = tr;
        m.needsUpdate = true;
      }
      m.opacity = a;
    }
    this.root.visible = a > 0.01;
    this.root.traverse((o) => {
      if ((o as THREE.Mesh).isMesh) (o as THREE.Mesh).castShadow = !tr;
    });
  }

  dispose() {
    this.mesh.skeleton.dispose();
    this.root.traverse((o) => {
      const me = o as THREE.Mesh;
      if (!me.isMesh || me === this.mesh) return;
      me.geometry.dispose();
      (me.material as THREE.Material).dispose();
    });
    // La forma del cuerpo se comparte y se vuelve a usar: solo se quita de la tarjeta gráfica.
    this.mesh.geometry.dispose();
    this.mat.dispose();
    this.joints.dispose();
  }
}
