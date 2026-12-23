// Fase 48: qué hace cada maniquí con los movimientos reales (mocap.ts) en cada instante del guion (recon.ts). De
// cada gesto sale un movimiento capturado, mezclado con el anterior; andando, los pies van a la distancia que se
// anda; al girar en el sitio, dan pasitos. Y encima, lo que un movimiento grabado suelto no puede saber: a quién
// mira, dónde está el cuello, el pecho o la mesa que toca, adónde apunta el cañón y que el golpe y quien lo recibe
// van a la vez. Todo depende solo de `t`: se puede saltar a cualquier punto.
import * as THREE from 'three';
import { FEET_X } from './figure';
import type { Grip } from './mannequin';
import { type BodyPose, type ClipId, MocapBody, type MocapData, type Side, blend, newPose, sample } from './mocap';
import { type Key, type Pose, type ReconGeo, type ReconScript, actorAt } from './recon';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const clamp01 = (u: number) => Math.min(1, Math.max(0, u));
const smooth = (u: number) => {
  const x = clamp01(u);
  return x * x * (3 - 2 * x);
};
/** Sube de a a b y baja de c a d. */
const bump = (t: number, a: number, b: number, c: number, d: number) => smooth((t - a) / Math.max(1e-6, b - a)) * (1 - smooth((t - c) / Math.max(1e-6, d - c)));
/** Una línea quebrada: [t, valor]… */
function ramp(t: number, pts: [number, number][]): number {
  if (t <= pts[0][0]) return pts[0][1];
  for (let i = 1; i < pts.length; i++) if (t < pts[i][0]) return pts[i - 1][1] + ((pts[i][1] - pts[i - 1][1]) * (t - pts[i - 1][0])) / (pts[i][0] - pts[i - 1][0]);
  return pts[pts.length - 1][1];
}
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

/** Lo que tarda en pasar de un gesto a otro (s). */
const FADE: Partial<Record<Pose, number>> = { walk: 0.35, sneak: 0.45, stagger: 0.5, talk: 0.5, stand: 0.45, raise: 0.4, lunge: 0.35, aim: 0.45, aimKneel: 0.6, aimLow: 0.6, kneel: 0.65, crouch: 0.7, recoil: 0.3, grab: 0.4, give: 0.4, drink: 0.5 };
/** Andar: el movimiento, lo que avanza en cada ciclo (m, a escala 1), cuánto se abre el paso y la velocidad del guion. */
const GAIT: Partial<Record<Pose, { stride: number; amp: number; v: number }>> = {
  walk: { stride: 1.3, amp: 1, v: 0.8 },
  sneak: { stride: 1.38, amp: 0.62, v: 0.5 },
  stagger: { stride: 1.4, amp: 0.55, v: 0.34 },
};
const GRIPS: Partial<Record<string, Grip>> = { blow: 'club', stab: 'knife', shot: 'gun' };
const ARMED = new Set<Pose>(['sneak', 'raise', 'lunge', 'aim', 'aimKneel', 'aimLow', 'kneel', 'crouch']);

interface Run {
  pose: Pose;
  t0: number;
  t1: number;
}

const HZ = 60;
/** El camino de un maniquí, suave: ni arranca ni se para de golpe, y redondea las esquinas. */
class Path {
  private readonly n: number;
  private readonly x: Float32Array;
  private readonly z: Float32Array;
  private readonly yaw: Float32Array;
  /** Lo andado (m) y, girando en el sitio, lo que andarían los pies. */
  private readonly d: Float32Array;
  private readonly v: Float32Array;
  constructor(keys: Key[], end: number, cut: number) {
    const n = (this.n = Math.ceil(end * HZ) + 2);
    const rx = new Float32Array(n);
    const rz = new Float32Array(n);
    const ry = new Float32Array(n);
    const c = Math.min(n - 1, Math.ceil(cut * HZ));
    for (let i = 0; i < n; i++) {
      // (en la última centésima antes del negro, el guion ya va de camino al otro sitio)
      const a = actorAt(keys, i < c ? Math.min(cut - 0.011, i / HZ) : Math.min(end, i / HZ));
      rx[i] = a.x;
      rz[i] = a.z;
      ry[i] = i && i !== c ? ry[i - 1] + wrap(a.yaw - ry[i - 1]) : a.yaw;
    }
    // Media móvil, sin cruzar el negro (ahí saltan de sitio).
    const avg = (src: Float32Array, w: number) => {
      const out = new Float32Array(n);
      for (let i = 0; i < n; i++) {
        const lo = i < c ? 0 : c;
        const hi = i < c ? c - 1 : n - 1;
        let s = 0;
        for (let k = -w; k <= w; k++) s += src[Math.min(hi, Math.max(lo, i + k))];
        out[i] = s / (2 * w + 1);
      }
      return out;
    };
    const W = Math.round(0.16 * HZ);
    const Y = Math.round(0.28 * HZ);
    this.x = avg(rx, W);
    this.z = avg(rz, W);
    this.yaw = avg(ry, Y);
    this.d = new Float32Array(n);
    const v = new Float32Array(n);
    for (let i = 1; i < n; i++) {
      const step = i === c ? 0 : Math.hypot(this.x[i] - this.x[i - 1], this.z[i] - this.z[i - 1]);
      const turn = i === c ? 0 : Math.abs(this.yaw[i] - this.yaw[i - 1]);
      v[i] = Math.max(step * HZ, Math.min(0.4, turn * HZ * 0.16));
      this.d[i] = this.d[i - 1] + Math.max(step, turn * 0.17);
    }
    this.v = avg(v, Math.round(0.12 * HZ));
  }
  at(t: number) {
    const f = Math.min(this.n - 1.001, Math.max(0, t * HZ));
    const i = Math.floor(f);
    const k = f - i;
    // Nunca entre un lado y otro del negro
    const m = (a: Float32Array) => a[i] + (a[i + 1] - a[i]) * (Math.abs(this.x[i + 1] - this.x[i]) > 0.1 ? 0 : k);
    return { x: m(this.x), z: m(this.z), yaw: m(this.yaw), d: m(this.d), v: m(this.v) };
  }
}

const LOWER = /^(pelvis|thigh|calf|foot|ball)/;

const FHZ = 30;
/** Lo que dura un pasito (fotogramas). */
const STEP = 7;
/** Lo que hay que mover cada pie en cada instante para que, apoyado, no patine: hacia x, hacia z y de lado. */
class Feet {
  private readonly off: Record<Side, Float32Array[]>;
  constructor(
    private readonly n: number,
    cut: number,
    /** Dónde caen los pies en el fotograma i, sin corregir: [x, z, giro] de cada uno. */
    at: (i: number) => Record<Side, [number, number, number]>,
  ) {
    this.black = cut;
    const raw: Record<Side, Float32Array[]> = { l: [0, 1, 2].map(() => new Float32Array(n)), r: [0, 1, 2].map(() => new Float32Array(n)) };
    const c = Math.min(n, Math.ceil(cut * FHZ));
    for (let i = 0; i < n; i++) {
      const f = at(i);
      for (const s of ['l', 'r'] as const) {
        raw[s][0][i] = f[s][0];
        raw[s][1][i] = f[s][1];
        raw[s][2][i] = i && i !== c ? raw[s][2][i - 1] + wrap(f[s][2] - raw[s][2][i - 1]) : f[s][2];
      }
    }
    this.off = { l: [0, 1, 2, 3].map(() => new Float32Array(n)), r: [0, 1, 2, 3].map(() => new Float32Array(n)) };
    for (const [a, b] of [
      [0, c],
      [c, n],
    ]) {
      if (b - a < 4) continue;
      const speed = (s: Side, i: number) => {
        const lo = Math.max(a, i - 2);
        const hi = Math.min(b - 1, i + 2);
        return (Math.hypot(raw[s][0][hi] - raw[s][0][lo], raw[s][1][hi] - raw[s][1][lo]) / (hi - lo)) * FHZ;
      };
      // Apoyado: el pie que va más despacio de los dos (o los dos, si ninguno se mueve). Si aun así se quedaría
      // torcido o muy atrás, da un pasito, primero uno y luego el otro.
      const steps: Record<Side, [number, number][]> = { l: [], r: [] };
      const air = { l: -1, r: -1 };
      const from: Record<Side, number> = { l: -1, r: -1 };
      const close = (s: Side, i: number) => {
        if (from[s] >= 0 && i - from[s] >= 3) steps[s].push([from[s], i - 1]);
        from[s] = -1;
      };
      for (let i = a; i < b; i++)
        for (const s of ['l', 'r'] as const) {
          const o = s === 'l' ? 'r' : 'l';
          const v = speed(s, i);
          if (i < air[s]) continue;
          if (v > 0.1 && v > speed(o, i)) {
            close(s, i);
            continue;
          }
          if (from[s] < 0) from[s] = i;
          const [x, z, q] = raw[s].map((r) => r[i] - r[from[s]]);
          if (from[o] >= 0 && (Math.abs(q) > 0.55 || Math.hypot(x, z) > 0.2)) {
            close(s, i);
            air[s] = i + STEP;
          }
        }
      close('l', b);
      close('r', b);
      for (const s of ['l', 'r'] as const) {
        const st = steps[s];
        if (!st.length) continue;
        for (let x = 0; x < 3; x++) {
          const src = raw[s][x];
          const out = this.off[s][x];
          const anchor = st.map(([i, j]) => {
            let m = 0;
            for (let k = i; k <= j; k++) m += src[k];
            return m / (j - i + 1);
          });
          st.forEach(([i, j], q) => {
            for (let k = i; k <= j; k++) out[k] = anchor[q] - src[k];
            const next = st[q + 1];
            if (next) for (let k = j + 1; k < next[0]; k++) out[k] = out[j] + (anchor[q + 1] - src[next[0]] - out[j]) * smooth((k - j) / (next[0] - j));
          });
          for (let k = a; k < st[0][0]; k++) out[k] = out[st[0][0]];
          const e = st[st.length - 1][1];
          for (let k = e + 1; k < b; k++) out[k] = out[e];
        }
        // El pasito, levantando el pie.
        st.forEach(([, j], q) => {
          const next = st[q + 1];
          if (next && next[0] - j <= STEP + 2) for (let k = j + 1; k < next[0]; k++) this.off[s][3][k] = 0.05 * Math.sin((Math.PI * (k - j)) / (next[0] - j));
        });
      }
    }
    this.cut = c;
  }
  private readonly cut: number;
  private readonly black: number;
  at(side: Side, t: number): [number, number, number, number] {
    const f = Math.min(this.n - 1.001, Math.max(t >= this.black ? this.cut : 0, t * FHZ));
    const i = Math.floor(f);
    const k = i + 1 === this.cut ? 0 : f - i;
    return this.off[side].map((a) => a[i] + (a[i + 1] - a[i]) * k) as [number, number, number, number];
  }
}

/** Uno de los dos, con su cuerpo, su camino y sus gestos. */
class Performer {
  readonly m: MocapBody;
  readonly runs: Run[] = [];
  readonly path: Path;
  /** Dónde está ahora (lo pone `stand`). */
  now = { x: 0, z: 0, yaw: 0, d: 0, v: 0 };
  private readonly tmp: BodyPose[];
  readonly lower: Float32Array;
  readonly upper: Float32Array;
  private feet: Feet | null = null;
  constructor(
    readonly d: MocapData,
    readonly keys: Key[],
    end: number,
    cut: number,
    o: { female: boolean; height: number; color: string; rough: number },
    /** Para que los dos no respiren a la vez. */
    readonly off: number,
  ) {
    this.m = new MocapBody(d, o);
    for (const k of keys) {
      const last = this.runs[this.runs.length - 1];
      if (last && last.pose === k.pose) continue;
      if (last) last.t1 = k.t;
      this.runs.push({ pose: k.pose, t0: k.t, t1: end });
    }
    // Un gesto de menos de una décima no es un gesto (el guion lo pasa de camino a otro).
    this.runs = this.runs.filter((r, i) => i === 0 || r.t1 - r.t0 > 0.1 || i === this.runs.length - 1);
    this.path = new Path(keys, end, cut);
    this.tmp = Array.from({ length: 6 }, () => newPose(d));
    this.lower = Float32Array.from(d.body, (b) => (LOWER.test(b) ? 1 : b === 'spine_01' ? 0.35 : 0));
    this.upper = Float32Array.from(this.lower, (v) => 1 - v);
  }

  index(t: number): number {
    let i = 0;
    for (let k = 0; k < this.runs.length; k++) if (this.runs[k].t0 <= t) i = k;
    return i;
  }
  /** Cuánto lleva puesto un gesto (0–1), con su entrada y su salida. */
  weight(pose: Pose | readonly Pose[], t: number): number {
    const is = (p: Pose) => (typeof pose === 'string' ? p === pose : pose.includes(p));
    let w = 0;
    const i = this.index(t);
    for (let k = Math.max(0, i - 5); k <= i; k++) {
      const r = this.runs[k];
      const f = k === 0 ? 1 : smooth((t - r.t0) / (FADE[r.pose] ?? 0.4));
      w = w * (1 - f) + (is(r.pose) ? f : 0);
    }
    return w;
  }
  run(pose: Pose): Run | undefined {
    return this.runs.find((r) => r.pose === pose);
  }

  clip(id: ClipId, t: number, i = 5): BodyPose {
    return sample(this.d.clips[id], t, this.tmp[i]);
  }

  /** De pie con el tronco de `up` sobre las piernas de `low` (el tronco, derecho como en su movimiento). */
  private graft(low: BodyPose, up: BodyPose): BodyPose {
    const b = this.d.body;
    const iP = b.indexOf('pelvis') * 4;
    const iS = b.indexOf('spine_01') * 4;
    const q = (p: BodyPose, i: number) => new THREE.Quaternion(p.q[i], p.q[i + 1], p.q[i + 2], p.q[i + 3]);
    const s = q(low, iP).invert().multiply(q(up, iP)).multiply(q(up, iS));
    for (let j = 0; j < b.length; j++) if (!LOWER.test(b[j])) for (let x = 0; x < 4; x++) low.q[j * 4 + x] = up.q[j * 4 + x];
    low.q.set([s.x, s.y, s.z, s.w], iS);
    return low;
  }

  /** La postura de un gesto en `t`, sin mezclar con el anterior. */
  private raw(r: Run, t: number, out: BodyPose, cx: { strike: number; culprit: boolean; upright?: boolean }): BodyPose {
    const c = this.d.clips;
    const p = this.now;
    const idle = () => sample(c.idle, t + this.off, out);
    const g = GAIT[r.pose];
    if (g) {
      idle();
      const ph = p.d / (g.stride * g.amp * this.m.k);
      const go = smooth(p.v / g.v);
      if (r.pose === 'walk') blend(out, this.clip(cx.culprit ? 'walk' : 'formal', ph * c.walk.dur), go);
      else if (r.pose === 'sneak') {
        const w = this.clip('walk', ph * c.walk.dur, 4);
        blend(w, this.clip('sneak', ph * c.sneak.dur), 0.45);
        // Encogido aunque esté quieto; el paso, más corto que el de la grabación.
        blend(out, w, 0.38 + (g.amp - 0.38) * go);
      } else {
        blend(out, this.clip('stagger', ph * c.stagger.dur), 0.35 + 0.45 * go);
      }
      return out;
    }
    const since = t - r.t0;
    switch (r.pose) {
      case 'talk':
        // Quien acusa gesticula; el otro niega, se cruza de brazos y contesta.
        if (cx.culprit) sample(c.talk, since + 0.3, out);
        else {
          const k = since % 6.5;
          sample(c.no, since, out);
          blend(out, this.clip('talk', since + 1.4), bump(k, 2.2, 2.8, 4.8, 5.4));
        }
        break;
      case 'raise': {
        // El arma arriba, por detrás del hombro, y el golpe de lado, que cae justo en `strike`.
        const S = cx.strike;
        sample(c.swing, ramp(t, [[r.t0, 0.6], [S - 0.22, 0.93], [S, 1.135], [S + 0.4, 1.27]]), out);
        break;
      }
      case 'lunge': {
        const S = cx.strike;
        sample(c.stab, ramp(t, [[S - 0.28, 0.02], [S, 0.25], [S + 0.5, 0.5]]), out);
        break;
      }
      case 'aim':
        sample(c.aim, since, out);
        break;
      case 'aimKneel':
        this.graft(sample(c.kneel, 1, out), this.clip('aim', since));
        break;
      case 'aimLow':
        this.graft(sample(c.crouch, since, out), this.clip('aim', since));
        break;
      case 'kneel':
        if (cx.culprit || cx.upright) this.graft(sample(c.kneel, 1, out), this.clip('idle', t));
        else sample(c.kneel, since, out);
        break;
      case 'crouch':
        sample(c.kneel, since, out);
        break;
      case 'recoil':
        idle();
        blend(out, this.clip('recoil', 0.12 + 0.05 * Math.sin(since * 2)), 0.32 * smooth(since / 0.35));
        break;
      case 'grab':
        idle();
        blend(out, this.clip('push', since * 0.8), cx.culprit ? 0.42 : 0.1, this.upper);
        blend(out, this.clip('stab', 0.1), 0.6, this.lower);
        break;
      case 'lie':
        sample(c.lie, 0, out);
        break;
      default:
        idle();
    }
    // Girando en el sitio, los pies dan pasos.
    if (p.v > 0.02 && r.pose !== 'lie' && r.pose !== 'kneel' && r.pose !== 'crouch') blend(out, this.clip('walk', (p.d / (0.8 * this.m.k)) * c.walk.dur), 0.6 * smooth(p.v / 0.4), this.lower);
    return out;
  }

  /** Se coloca en su sitio y en su postura (mezclada con las de antes), con los pies en el suelo. */
  stand(t: number, cx: { strike: number; culprit: boolean; upright?: boolean }, react?: (p: BodyPose) => number) {
    const now = (this.now = this.path.at(t));
    const m = this.m;
    m.root.position.set(now.x, 0, now.z);
    m.root.rotation.set(0, now.yaw, 0);
    m.body.position.set(0, 0, 0);
    m.body.rotation.set(0, 0, 0);
    const i = this.index(t);
    const out = this.tmp[0];
    const lying = this.runs[i].pose === 'lie';
    let first = true;
    // Desde el último gesto que ya estaba puesto del todo.
    let k0 = i;
    while (!lying && k0 > 0 && t - this.runs[k0].t0 < (FADE[this.runs[k0].pose] ?? 0.4)) k0--;
    for (let k = k0; k <= i; k++) {
      const r = this.runs[k];
      if (first) this.raw(r, t, out, cx);
      else blend(out, this.raw(r, t, this.tmp[1], cx), smooth((t - r.t0) / (FADE[r.pose] ?? 0.4)));
      first = false;
    }
    const fallen = react?.(out) ?? 0;
    m.apply(out);
    if (lying) {
      // Boca arriba, la cabeza hacia la x negativa del cuerpo y los pies donde los del muñeco.
      m.body.rotation.y = Math.PI / 2;
      m.body.position.x = (FEET_X * m.height) / 1.74 - 0.56 * m.s;
      m.root.updateMatrixWorld(true);
    } else {
      m.ground(1 - fallen);
      if (this.feet) this.plant(t, react && t > cx.strike ? 1 - smooth((t - cx.strike) / 0.25) : 1);
    }
  }

  /** Prepara los apoyos de toda la escena (antes de ponerlo en la habitación). */
  walkIn(end: number, cut: number, cx: { strike: number; culprit: boolean; upright?: boolean }) {
    const m = this.m;
    this.feet = new Feet(Math.ceil(end * FHZ) + 2, cut, (i) => {
      this.stand(i / FHZ < cut ? i / FHZ : Math.min(end, i / FHZ), cx);
      const f = (s: Side): [number, number, number] => {
        const b = m.at(`ball_${s}`);
        const a = m.at(`foot_${s}`);
        return [b.x, b.z, Math.atan2(b.x - a.x, b.z - a.z)];
      };
      return { l: f('l'), r: f('r') };
    });
  }

  /** Clava en el suelo el pie que está apoyado. */
  private plant(t: number, k: number) {
    if (k <= 0 || !this.feet) return;
    const m = this.m;
    const w = m.root.parent?.matrixWorld;
    for (const s of ['l', 'r'] as const) {
      const [x, z, yaw, y] = this.feet.at(s, t);
      const bone = m.bone[`foot_${s}`];
      const turn = new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), yaw * k);
      const q = bone.getWorldQuaternion(new THREE.Quaternion()).premultiply(turn);
      const ball = m.at(`ball_${s}`);
      const mv = V(x * k, y * k, z * k);
      if (w) mv.applyMatrix4(new THREE.Matrix4().extractRotation(w)).multiplyScalar(V().setFromMatrixScale(w).x);
      m.step(s, m.at(`foot_${s}`).sub(ball).applyQuaternion(turn).add(ball).add(mv), this.fwd());
      // El pie, con el giro que tenía (la pierna no se lo lleva).
      bone.quaternion.copy(bone.parent!.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(q));
      bone.updateMatrixWorld(true);
    }
  }

  /** De los ejes del maniquí (x: su izquierda, z: delante) al mundo de la habitación. */
  local(x: number, y: number, z: number): THREE.Vector3 {
    return this.m.root.localToWorld(V(x * this.m.s, y * this.m.s, z * this.m.s));
  }
  fwd(): THREE.Vector3 {
    return V(0, 0, 1).transformDirection(this.m.root.matrixWorld);
  }
  left(): THREE.Vector3 {
    return V(1, 0, 0).transformDirection(this.m.root.matrixWorld);
  }
  /** Se inclina hacia delante (+) desde la cintura. */
  lean(a: number, bone = 'spine_01') {
    if (Math.abs(a) > 1e-4) this.m.turnBone(bone, new THREE.Quaternion().setFromAxisAngle(this.left(), a));
  }
  /** El hueco de la mano, a un punto. */
  take(side: Side, to: THREE.Vector3, k: number, pole?: THREE.Vector3) {
    if (k <= 0) return;
    const m = this.m;
    const w = m.at(`hand_${side}`);
    const goal = w.clone().add(to).sub(m.grab(side));
    m.reach(side, goal, k, pole);
  }
  /** Los dedos hacia un lado y la mano en su sitio: primero la gira y luego la lleva. */
  place(side: Side, to: THREE.Vector3, dir: THREE.Vector3, thumb: THREE.Vector3, k: number, pole?: THREE.Vector3) {
    if (k <= 0) return;
    for (let i = 0; i < 2; i++) {
      this.take(side, to, k, pole);
      this.m.aimHand(side, dir, thumb, k);
    }
    this.take(side, to, k, pole);
  }
  headCenter(): THREE.Vector3 {
    return this.m.at('Head').addScaledVector(V(0, 1, 0), this.m.bone.Head ? 0.1 * this.m.s : 0);
  }
  mouth(): THREE.Vector3 {
    return this.m.at('Head').addScaledVector(this.m.face(), 0.115 * this.m.s).add(V(0, 0.035 * this.m.s, 0));
  }
}

export interface Cast {
  victim: { female: boolean; height: number; color: string };
  culprit: { female: boolean; height: number; color: string };
}

/** Los dos en escena. */
export class Moves {
  readonly victim: Performer;
  readonly culprit: Performer;
  /** El lazo, la almohada y el fogonazo: solo en su crimen. */
  readonly extras = new THREE.Group();
  private readonly cord: THREE.Mesh[] = [];
  private readonly pillow: THREE.Mesh | null = null;
  private readonly flash: { g: THREE.Group; light: THREE.PointLight } | null = null;
  private readonly weapon: Grip;
  private readonly armed: number;
  private readonly S: number;
  /** Lo alto que es el mueble donde la víctima está a lo suyo. */
  private readonly deskH: number;

  constructor(
    d: MocapData,
    readonly s: ReconScript,
    cast: Cast,
    readonly geo?: ReconGeo,
  ) {
    this.S = s.strike;
    this.victim = new Performer(d, s.victim, s.duration, s.fade.black, { ...cast.victim, rough: 0.55 }, 0);
    this.culprit = new Performer(d, s.culprit, s.duration, s.fade.black, { ...cast.culprit, rough: 0.45 }, 1.2);
    this.victim.walkIn(s.duration, s.fade.black, { strike: this.S, culprit: false, upright: !s.attack.back });
    this.culprit.walkIn(s.duration, s.fade.black, { strike: this.S, culprit: true });
    this.weapon = GRIPS[s.attack.kind] ?? 'none';
    this.armed = s.culprit.find((k) => ARMED.has(k.pose))?.t ?? Infinity;
    this.deskH = 1;
    const b = s.victim.find((k) => k.pose === 'busy');
    for (const pr of b ? (geo?.props ?? []) : []) {
      const x = b!.x + Math.sin(b!.yaw) * 0.5;
      const z = b!.z + Math.cos(b!.yaw) * 0.5;
      const [x0, x1, z0, z1] = pr.rect;
      if (x > x0 - 0.1 && x < x1 + 0.1 && z > z0 - 0.1 && z < z1 + 0.1) this.deskH = pr.h > 1.3 ? 1.22 : Math.max(0.8, Math.min(1.05, pr.h + 0.03));
    }
    this.extras.name = 'atrezo';
    const kind = s.attack.kind;
    if (kind === 'strangle' && s.cord) {
      const geo = new THREE.CylinderGeometry(0.007, 0.007, 1, 8);
      const mat = new THREE.MeshStandardMaterial({ color: '#2b2622', roughness: 0.8 });
      for (let i = 0; i < 16; i++) {
        const c = new THREE.Mesh(geo, mat);
        c.castShadow = true;
        this.cord.push(c);
        this.extras.add(c);
      }
    }
    if (kind === 'smother') {
      this.pillow = new THREE.Mesh(pillowGeo(), new THREE.MeshStandardMaterial({ color: '#d9d4c8', roughness: 0.95 }));
      this.pillow.castShadow = this.pillow.receiveShadow = true;
      this.extras.add(this.pillow);
    }
    if (kind === 'shot') {
      const g = new THREE.Group();
      const mat = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
      // Una llamarada hacia delante y una estrella alrededor de la boca, que se deshacen hacia las puntas.
      for (const [len, r, tilt, spin] of [
        [0.24, 0.028, 0, 0],
        [0.15, 0.05, 0, 0],
        ...[0, 1, 2, 3, 4].map((i) => [i % 2 ? 0.08 : 0.12, 0.016, 1.15, (i * Math.PI * 2) / 5 + 0.3]),
      ]) {
        const geo = new THREE.SphereGeometry(1, 12, 10);
        const p = geo.getAttribute('position');
        const col = new Float32Array(p.count * 3);
        for (let i = 0; i < p.count; i++) {
          const u = (p.getZ(i) + 1) / 2;
          const w = Math.sin(Math.PI * Math.sqrt(u)) + 0.05;
          p.setXYZ(i, p.getX(i) * r * w, p.getY(i) * r * w, u * len);
          const k = (1 - u) ** 1.5;
          col.set([k, k * (0.45 + 0.45 * k), k * k * 0.6], i * 3);
        }
        geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
        const m = new THREE.Mesh(geo, mat);
        m.rotation.set(tilt, 0, 0);
        const o = new THREE.Group();
        o.rotation.z = spin;
        o.add(m);
        m.userData.noShadow = true;
        g.add(o);
      }
      // La luz está siempre (apagada): encenderla de golpe obligaría a rehacer los materiales.
      const light = new THREE.PointLight('#ffcf80', 0, 4, 2);
      g.add(light);
      g.visible = true;
      this.flash = { g, light };
      this.extras.add(g);
    }
  }

  /** Coloca a los dos (y lo que llevan) en `t`. */
  update(t: number) {
    const { victim: v, culprit: c, s } = this;
    const S = this.S;
    const dark = t >= s.fade.black;
    v.stand(t, { strike: S, culprit: false, upright: !s.attack.back }, dark ? undefined : (p) => this.react(p, t));
    c.stand(t, { strike: S, culprit: true });
    if (!dark && t > S) this.thrown(t);
    this.looks(t, dark);
    this.hands(t, dark);
  }

  /** Lo que le hace el golpe a la postura de la víctima (devuelve cuánto ha caído ya, 0–1). */
  private react(p: BodyPose, t: number): number {
    const dt = t - this.S;
    const v = this.victim;
    const { kind, back } = this.s.attack;
    if (dt <= 0 || kind === 'smother') return 0;
    const low = v.weight('kneel', t);
    if (kind === 'strangle') {
      // Le fallan las piernas.
      blend(p, v.clip('fall', 0.1 + dt * 0.8), 0.8 * smooth(dt / 0.5), v.lower);
      return 0;
    }
    if (!back && (kind === 'shot' || kind === 'stab' || kind === 'push')) blend(p, v.clip('hitChest', dt * 0.6), bump(dt, 0, 0.05, 0.12, 0.35) * (1 - low), v.upper);
    if (!back && kind === 'blow') blend(p, v.clip('hitHead', dt * 0.6), bump(dt, 0, 0.05, 0.12, 0.35) * (1 - low), v.upper);
    // Se le doblan las rodillas (de espaldas, además, se va hacia delante: ver thrown).
    blend(p, v.clip('fall', 0.08 + dt * 1.15), smooth(dt / 0.28) * (1 - low), back ? v.lower : undefined);
    return smooth((dt - 0.55) / 0.2);
  }

  /** El empujón del golpe: hacia dónde se va el cuerpo. */
  private thrown(t: number) {
    const { victim: v, culprit: c } = this;
    const { kind, back } = this.s.attack;
    if (kind === 'smother' || kind === 'poison' || kind === 'absent') return;
    const u = smooth((t - this.S) / 0.6);
    const dir = v.m.root.position.clone().sub(c.m.root.position).setY(0);
    if (dir.lengthSq() > 1e-6) dir.normalize();
    const far = kind === 'push' ? 0.38 : kind === 'strangle' ? -0.05 : kind === 'shot' ? 0.12 : 0.1;
    v.m.root.position.addScaledVector(dir, far * u);
    v.m.root.updateMatrixWorld(true);
    if (back && kind !== 'strangle') {
      v.lean(0.5 * u);
      v.lean(-0.5 * bump(t - this.S, 0, 0.08, 0.15, 0.4), 'neck_01');
    }
    if (kind === 'blow') {
      // La cabeza se va hacia donde lleva el arma (de derecha a izquierda de quien golpea).
      const side = c.left();
      const ax = V().crossVectors(V(0, 1, 0), side);
      v.m.turnBone('neck_01', new THREE.Quaternion().setFromAxisAngle(ax, 0.45 * bump(t - this.S, 0, 0.1, 0.3, 0.7)));
    }
  }

  /** A quién mira cada uno. */
  private looks(t: number, dark: boolean) {
    const { victim: v, culprit: c, s } = this;
    const body = this.geo?.body ?? { x: v.now.x, z: v.now.z };
    /** Lo que mira a algo, suavizado (los ojos no saltan). */
    const soft = (f: (x: number) => number) => {
      let n = 0;
      for (let i = -3; i <= 3; i++) n += f(t + i * 0.07);
      return n / 7;
    };
    const facing = (a: Performer, to: THREE.Vector3) => {
      const y = Math.abs(wrap(Math.atan2(to.x - a.now.x, to.z - a.now.z) - a.now.yaw));
      return 1 - smooth((y - 1.5) / 0.7);
    };
    const enter = s.beats.find((b) => b.k === 'enter')?.t ?? Infinity;
    // La víctima
    if (!dark) {
      const at = c.headCenter();
      const calm: Partial<Record<Pose, number>> = { talk: 0.9, recoil: 1, stand: 0.75, walk: 0.25, grab: 0.5, drink: 0, busy: 0, kneel: 0, stagger: 0, lie: 0 };
      const w = soft((x) => {
        if (s.attack.back || x > this.S) return 0;
        if (x < enter + 0.35) return 0;
        const p = v.runs[v.index(x)].pose;
        // Al oír la puerta, primero la cabeza.
        if (p === 'busy') return x > enter + 0.35 && s.attack.kind !== 'absent' && !this.gone(x) ? 0.8 : 0;
        return this.gone(x) ? 0 : (calm[p] ?? 0.6);
      });
      v.m.lookAt(at, w * facing(v, at));
      // A lo suyo, mira lo que tiene entre manos.
      const b = v.weight('busy', t) * (1 - w);
      if (b > 0) v.m.lookAt(v.local(0.05 * Math.sin(t * 0.7), 0.95, 0.5), b * 0.7);
    }
    // El culpable: a la víctima; después, al cuerpo, hasta que se va.
    {
      const at = dark ? V(body.x, 0.2, body.z) : v.headCenter();
      if (dark && c.m.root.parent) c.m.root.parent.localToWorld(at);
      const w = soft((x) => {
        if (x < enter - 0.2) return 0;
        const p = c.runs[c.index(x)].pose;
        if (dark) return p === 'walk' ? 0 : 0.9;
        if (p === 'walk') return this.gone(x) ? 0 : 0.45;
        if (p === 'crouch' && s.attack.kind === 'absent') return 0;
        return this.gone(x) ? 0 : 0.95;
      });
      c.m.lookAt(at, w * facing(c, at));
    }
  }
  /** En el veneno y el gas, cuando el culpable ya se va. */
  private gone(t: number): boolean {
    const k = this.s.attack.kind;
    if (k !== 'poison' && k !== 'absent') return false;
    const act = this.culprit.run(k === 'poison' ? 'give' : 'crouch');
    return !!act && t > act.t1 + 0.4;
  }

  /** Las manos: lo que tocan, lo que llevan y adónde apunta. */
  private hands(t: number, dark: boolean) {
    const { victim: v, culprit: c, s, S } = this;
    const { kind, back } = s.attack;
    const cm = c.m;
    const vm = v.m;
    const held: Grip = !dark && t >= this.armed ? this.weapon : 'none';
    cm.hold(held);
    vm.hold('none');
    cm.fingers('relax');
    vm.fingers('relax');
    if (held !== 'none') cm.fingers(held === 'gun' ? 'gun' : 'fist', 'r');
    for (const x of this.cord) x.visible = false;
    if (this.pillow) this.pillow.visible = false;
    if (this.flash) {
      this.flash.g.children.forEach((o) => o !== this.flash!.light && (o.visible = false));
      this.flash.light.intensity = 0;
    }

    this.busyHands(v, t);
    if (dark) return;
    const up = V(0, 1, 0);
    const dir = V(v.now.x - c.now.x, 0, v.now.z - c.now.z);
    if (dir.lengthSq() < 1e-6) dir.set(0, 0, 1);
    dir.normalize().transformDirection(cm.root.parent?.matrixWorld ?? new THREE.Matrix4());
    const toC = dir.clone().negate();
    const k1 = cm.root.getWorldScale(V()).x;

    // El arma en la mano, camino del ataque: baja y pegada al cuerpo.
    if (held !== 'none') {
      const w = c.weight(['sneak', 'walk', 'stand'], t) * smooth((t - this.armed) / 0.5);
      c.take('r', c.local(-0.24, held === 'gun' ? 1.02 : 0.98, 0.2), w * 0.8, V(-0.3, -0.6, -0.6).applyQuaternion(cm.root.quaternion));
      const o = cm.heldObject();
      if (o) rest(o, held);
    }

    switch (kind) {
      case 'blow': {
        const head = v.headCenter();
        const wr = c.weight('raise', t);
        // De rodillas la víctima, hay que agacharse a por ella.
        const low = Math.max(0, 1.45 * k1 - head.y) / k1;
        c.lean(low * 0.75 * wr * smooth((t - S + 0.5) / 0.45));
        // En el golpe, el puño se queda a un palmo largo, por su lado, y la barra da en la cabeza.
        const w = bump(t, S - 0.13, S - 0.01, S + 0.12, S + 0.45) * wr;
        const side = c.left().negate();
        const hit = head.clone().addScaledVector(side, 0.075 * v.m.s * k1).addScaledVector(toC, 0.03 * k1);
        const fist = hit.clone().addScaledVector(toC, 0.27 * k1).addScaledVector(side, 0.09 * k1).addScaledVector(up, -0.1 * k1);
        c.take('r', fist, w, V(-0.7, -0.5, -0.2).applyQuaternion(cm.root.quaternion));
        const o = cm.heldObject();
        if (o) {
          rest(o, 'club');
          point_(o, hit.sub(cm.grab('r')).normalize(), up, w);
        }
        break;
      }
      case 'stab': {
        const w = c.weight('lunge', t);
        const torso = vm.at('spine_02');
        const low = Math.max(0, 1.05 * k1 - torso.y) / k1;
        c.lean((0.1 + low * 0.8) * w * smooth((t - S + 0.35) / 0.3));
        // Coge impulso abajo, junto a la cadera, y la clava.
        const pull = w * (1 - smooth((t - S + 0.2) / 0.14));
        c.take('r', c.local(-0.27, 0.98, -0.02), pull, V(-0.2, 0, -1).applyQuaternion(cm.root.quaternion));
        const hit = smooth((t - S + 0.16) / 0.14) * w;
        const point = torso.clone().addScaledVector(toC, 0.1 * vm.s * k1);
        const o = cm.heldObject();
        c.place('r', point.clone().addScaledVector(dir, -0.21 * k1), dir.clone().addScaledVector(up, -0.1), up.clone(), hit);
        if (o) {
          rest(o, 'knife');
          const aim = V().subVectors(point, cm.grab('r'));
          if (aim.dot(dir) < 0.05 * k1) aim.copy(dir);
          point_(o, aim.normalize(), up, w * smooth((t - S + 0.7) / 0.4));
        }
        // La otra mano, al hombro de la víctima.
        const near = smooth((t - S + 0.45) / 0.3) * w;
        const sh = vm.at(back ? 'upperarm_l' : 'upperarm_r').addScaledVector(toC, 0.07 * k1).addScaledVector(up, 0.02 * k1);
        cm.fingers('open', 'l');
        c.place('l', sh, dir.clone().addScaledVector(up, 0.3), up.clone().addScaledVector(c.left(), -0.5), near * 0.9);
        break;
      }
      case 'shot':
        this.gun(t, dir, up, k1);
        break;
      case 'strangle':
        this.strangle(t, dir, toC, up, k1);
        break;
      case 'push': {
        const w = c.weight('grab', t);
        const chest = vm.at('spine_03').addScaledVector(toC, 0.15 * vm.s * k1);
        // Las manos recogidas y, en el golpe, los dos brazos estirados.
        const go = ramp(t, [[S - 0.22, 0], [S, 1], [S + 0.3, 1.0]]);
        c.lean(0.28 * w * go);
        cm.fingers('open');
        for (const side of ['l', 'r'] as const) {
          const x = side === 'l' ? 1 : -1;
          const guard = c.local(0.16 * x, 1.22, 0.3).lerp(chest.clone().addScaledVector(c.left(), 0.11 * x * k1), 0.55);
          const goal = guard.lerp(chest.clone().addScaledVector(c.left(), 0.11 * x * k1), go);
          c.place(side, goal, dir.clone().multiplyScalar(0.25).add(up), c.left().multiplyScalar(-x), w * (1 - smooth((t - S - 0.12) / 0.4) * 0.5), V(0.5 * x, -0.8, -0.2).applyQuaternion(cm.root.quaternion));
        }
        break;
      }
      case 'smother':
        this.smother(t, k1);
        break;
      case 'poison':
        this.cup(t, up, k1);
        break;
      default:
        break;
    }
    if (kind === 'poison' || kind === 'absent') this.unwell(t);
    this.guard(t, toC, up, k1);
    // Hablando tan cerca, las manos no atraviesan al otro.
    const talk = Math.max(c.weight(['talk', 'stand', 'walk'], t), 0);
    if (talk > 0) this.keepOff(c, v, talk);
    const talkV = v.weight(['talk', 'stand', 'busy'], t);
    if (talkV > 0) this.keepOff(v, c, talkV);
  }

  /** A lo suyo: las manos sobre el mueble que tiene delante, moviendo cosas. */
  private busyHands(p: Performer, t: number) {
    const w = p.weight('busy', t);
    if (w <= 0) return;
    const h = this.deskH;
    const y = h / p.m.s;
    p.lean((0.16 + Math.max(0, 1.05 - h) * 0.7) * w);
    const down = V(0, -0.35, 1).applyQuaternion(p.m.root.quaternion);
    const go = (k: number) => Math.sin(t * 1.1 + k) * 0.6 + Math.sin(t * 2.3 + k * 2) * 0.4;
    for (const side of ['l', 'r'] as const) {
      const x = side === 'l' ? 1 : -1;
      const a = side === 'l' ? 0 : 2.1;
      const to = p.local(x * 0.15 + 0.07 * go(a), y + 0.03 * Math.max(0, go(a + 1)), 0.4 + 0.06 * go(a + 3));
      p.place(side, to, down.clone(), p.left().multiplyScalar(-x), w, V(0.6 * x, -0.7, -0.3).applyQuaternion(p.m.root.quaternion));
    }
  }

  /** La pistola: el cañón, a la víctima; a quemarropa, los brazos recogidos y la boca contra el pecho. */
  private gun(t: number, dir: THREE.Vector3, up: THREE.Vector3, k1: number) {
    const { victim: v, culprit: c, S } = this;
    const cm = c.m;
    const w = c.weight(['aim', 'aimKneel', 'aimLow'], t);
    const o = cm.heldObject();
    if (w <= 0 || !o) return;
    const S0 = cm.at('upperarm_l').add(cm.at('upperarm_r')).multiplyScalar(0.5);
    const mark = v.m.at('spine_03').addScaledVector(up, -0.06 * k1);
    const flat = V(mark.x - S0.x, 0, mark.z - S0.z).length();
    // Lo que sobresale de la mano: el cañón; y la mitad del pecho.
    const free = flat - (0.175 + 0.135 * v.m.s + 0.01) * k1;
    const ext = Math.min(0.46 * cm.s * k1, Math.max(0.1 * k1, free));
    // De rodillas o agachado, a la altura que dicen las trayectorias, si el brazo llega.
    const h = this.geo?.shooter?.h;
    const base = S0.y - 0.06 * k1;
    const y = h !== undefined && h < 1.2 ? THREE.MathUtils.clamp(h * k1, base - 0.3 * k1, base + 0.15 * k1) : base;
    const kick = t > S ? Math.exp(-(t - S) * 9) * smooth((t - S) / 0.03) : 0;
    const hand = V(S0.x, y, S0.z).addScaledVector(dir, ext - 0.05 * kick * k1).addScaledVector(up, 0.05 * kick * k1);
    const line = V().subVectors(mark, hand).normalize().addScaledVector(up, 0.3 * kick).normalize();
    const near = 1 - smooth((free - 0.15 * k1) / (0.3 * k1));
    const pole = (x: number) => V(0.55 * x, -0.8, -0.35 * near).applyQuaternion(cm.root.quaternion);
    c.place('r', hand, line, up, w, pole(-1));
    rest(o, 'gun');
    point_(o, line, up, w);
    // La izquierda abraza a la derecha.
    cm.fingers('gun', 'l');
    const grip = cm.grab('r').addScaledVector(up, -0.025 * k1).addScaledVector(c.left(), 0.03 * k1);
    c.place('l', grip, line.clone().addScaledVector(c.left(), -0.5), up, w, pole(1));
    if (this.flash) {
      const on = t >= S && t < S + 0.075;
      const g = this.flash.g;
      g.children.forEach((x) => x !== this.flash!.light && (x.visible = on));
      this.flash.light.intensity = on ? 9 * k1 * k1 : 0;
      const mz = o.localToWorld(V(0, -0.18, 0));
      const par = g.parent?.parent;
      if (par) par.worldToLocal(mz);
      g.position.copy(mz);
      g.quaternion.setFromUnitVectors(V(0, 0, 1), par ? line.clone().transformDirection(par.matrixWorld.clone().invert()) : line);
    }
  }

  /** Las manos (o el lazo) al cuello. */
  private strangle(t: number, dir: THREE.Vector3, toC: THREE.Vector3, up: THREE.Vector3, k1: number) {
    const { victim: v, culprit: c, S, s } = this;
    const w = c.weight('grab', t);
    if (w <= 0) return;
    const cm = c.m;
    const shake = Math.sin(t * 13) * 0.012 * w * k1;
    const neck = v.m.at('neck_01').addScaledVector(up, 0.035 * v.m.s * k1);
    const side = c.left();
    if (s.cord) {
      // Por detrás, tira hacia sí con los dos puños cruzados tras la nuca.
      const pull = smooth((t - S + 0.7) / 0.5);
      c.lean(-0.12 * w * pull);
      v.lean(-0.2 * w * pull);
      v.m.turnBone('neck_01', new THREE.Quaternion().setFromAxisAngle(v.left(), -0.3 * w * pull));
      neck.copy(v.m.at('neck_01')).addScaledVector(up, 0.035 * v.m.s * k1);
      cm.fingers('fist');
      const hs = (['l', 'r'] as const).map((h) => {
        const x = h === 'l' ? 1 : -1;
        // Pasa el lazo por delante de la cara y lo cierra.
        const over = neck.clone().addScaledVector(side, 0.2 * x * k1).addScaledVector(dir, 0.1 * (1 - pull) * k1).addScaledVector(up, 0.16 * (1 - pull) * k1);
        const shut = neck.clone().addScaledVector(side, 0.115 * x * k1 + shake * x).addScaledVector(toC, 0.17 * k1);
        const to = over.lerp(shut, pull);
        c.place(h, to, dir.clone().addScaledVector(side, -0.5 * x), up, w, V(0.9 * x, -0.1, -0.2).applyQuaternion(cm.root.quaternion));
        return cm.grab(h);
      });
      this.lasso(hs[0], hs[1], neck, dir, side, 0.066 * v.m.s * k1 + (1 - pull) * 0.07 * k1, smooth((w - 0.3) / 0.3));
    } else {
      c.lean(0.16 * w);
      cm.fingers('open');
      for (const h of ['l', 'r'] as const) {
        const x = h === 'l' ? 1 : -1;
        const to = neck.clone().addScaledVector(side, (0.062 * v.m.s * x + shake) * k1).addScaledVector(toC, 0.035 * k1);
        c.place(h, to, dir.clone().addScaledVector(side, 0.1 * x), up.clone().addScaledVector(side, -0.6 * x), w, V(0.8 * x, -0.5, 0).applyQuaternion(cm.root.quaternion));
      }
    }
  }

  /** El lazo: de un puño al otro, dando la vuelta al cuello. */
  private lasso(a: THREE.Vector3, b: THREE.Vector3, neck: THREE.Vector3, front: THREE.Vector3, side: THREE.Vector3, r: number, k: number) {
    if (k <= 0) return;
    const pts = [a];
    const n = this.cord.length - 2;
    for (let i = 0; i <= n; i++) {
      const u = Math.PI * (-0.12 + (1.24 * i) / n);
      pts.push(neck.clone().addScaledVector(side, Math.cos(u) * r).addScaledVector(front, Math.sin(u) * r * 1.12));
    }
    pts.push(b);
    const par = this.extras.parent;
    this.cord.forEach((m, i) => {
      const p = pts[i].clone();
      const q = pts[i + 1].clone();
      if (par) {
        par.worldToLocal(p);
        par.worldToLocal(q);
      }
      const l = p.distanceTo(q);
      m.visible = l > 1e-4;
      m.position.lerpVectors(p, q, 0.5);
      m.quaternion.setFromUnitVectors(V(0, 1, 0), q.sub(p).normalize());
      m.scale.set(1, l * 1.06, 1);
    });
  }

  /** La almohada: la lleva contra el cuerpo y, junto a la cama, la baja sobre la cara. */
  private smother(t: number, k1: number) {
    const { victim: v, culprit: c, S } = this;
    const o = this.pillow;
    const r = c.run('sneak');
    if (!o || !r) return;
    const w = c.weight('crouch', t);
    const head = v.m.at('Head').add(V(0, 0.1 * k1, 0)).addScaledVector(V().subVectors(v.m.at('Head'), v.m.at('neck_01')).normalize(), 0.16 * k1);
    const carry = c.local(0, 1.05, 0.34);
    const over = head.clone().add(V(0, 0.4 * k1, 0));
    const down = smooth((t - S + 0.42) / 0.42);
    c.lean(0.35 * w * (0.4 + 0.6 * down));
    const at = carry.lerp(over.lerp(head, down), w);
    const right = c.left().negate();
    const flat = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(right, V(0, 1, 0), V().crossVectors(right, V(0, 1, 0))));
    const stood = flat.clone().multiply(new THREE.Quaternion().setFromAxisAngle(V(1, 0, 0), 1.25));
    const par = this.extras.parent;
    const pq = par?.getWorldQuaternion(new THREE.Quaternion()).invert() ?? new THREE.Quaternion();
    o.visible = true;
    o.quaternion.copy(pq.multiply(stood.slerp(flat, w)));
    o.position.copy(par ? par.worldToLocal(at.clone()) : at);
    c.m.fingers('open');
    for (const h of ['l', 'r'] as const) {
      const x = h === 'l' ? 1 : -1;
      const to = at.clone().addScaledVector(c.left(), 0.2 * x * k1).add(V(0, 0.045 * w * k1, 0));
      const d = c.fwd().addScaledVector(c.left(), -0.35 * x);
      c.place(h, to, d.addScaledVector(V(0, 1, 0), -0.25 * w), c.left().multiplyScalar(-x).addScaledVector(V(0, 1, 0), 1 - w), 1, V(0.7 * x, -0.5, -0.4).applyQuaternion(c.m.root.quaternion));
    }
    // Se despierta y le agarra los brazos.
    const fight = smooth((t - S) / 0.3);
    if (fight > 0) {
      v.m.fingers('open');
      for (const h of ['l', 'r'] as const) v.take(h, c.m.at('lowerarm_l').lerp(c.m.at('hand_l'), 0.6).lerp(c.m.at('lowerarm_r').lerp(c.m.at('hand_r'), 0.6), h === 'l' ? 0.15 : 0.85), fight * 0.9);
    }
  }

  /** El vaso: lo da, lo coge y se lo bebe. */
  private cup(t: number, up: THREE.Vector3, k1: number) {
    const { victim: v, culprit: c } = this;
    const g = c.run('give');
    const dr = v.run('drink');
    if (!g || !dr) return;
    const mid = V((v.now.x + c.now.x) / 2, 0, (v.now.z + c.now.z) / 2);
    c.m.root.parent?.localToWorld(mid);
    // Hasta donde llegan los dos.
    const half = Math.hypot(v.now.x - c.now.x, v.now.z - c.now.z) / 2;
    mid.y = 1.12 * k1;
    const T = g.t1;
    const pole = (p: Performer) => V(-0.6, -0.8, -0.2).applyQuaternion(p.m.root.quaternion);
    // Al llegar ya lo trae en la mano.
    const near = c.run('talk')?.t0 ?? g.t0;
    if (t < T) {
      c.m.hold('cup');
      const w = smooth((t - g.t0) / 0.6);
      const carry = c.local(-0.2, 1.05, 0.3);
      const to = carry.lerp(mid, w * (half < 0.7 ? 1 : 0.8));
      c.take('r', to, Math.max(0.75, w) * smooth((t + 0.01 - Math.min(near, g.t0) + 6) / 1), pole(c));
      upright(c.m, 0);
    } else c.take('r', mid, 1 - smooth((t - T) / 0.4), pole(c));
    const grab = bump(t, T - 0.5, T - 0.02, T + 0.02, T + 0.5);
    if (t < T) v.take('r', mid, grab, pole(v));
    else {
      v.m.hold('cup');
      const d0 = dr.t0;
      const sip = bump(t, d0, d0 + 0.6, dr.t1 - 0.35, dr.t1 + 0.15);
      const keep = 1 - 0.55 * smooth((t - dr.t1 - 0.8) / 0.6);
      const hold = v.local(-0.2, 1.06, 0.3).lerp(mid, grab);
      const mouth = v.mouth().addScaledVector(up, -0.045 * k1).addScaledVector(v.m.face(), 0.035 * k1);
      v.m.turnBone('neck_01', new THREE.Quaternion().setFromAxisAngle(v.left(), -0.28 * bump(t, d0 + 0.45, d0 + 0.9, dr.t1 - 0.5, dr.t1 - 0.1)));
      v.take('r', hold.lerp(mouth, sip), keep, pole(v));
      upright(v.m, 0.95 * bump(t, d0 + 0.45, d0 + 0.95, dr.t1 - 0.55, dr.t1 - 0.15));
    }
  }

  /** Se encuentra mal: una mano a la garganta, y la otra al estómago. */
  private unwell(t: number) {
    const v = this.victim;
    const r = v.run('stagger');
    if (!r) return;
    const w = smooth((t - r.t0 + 0.3) / 0.8);
    if (w <= 0) return;
    const f = v.fwd();
    const k1 = v.m.root.getWorldScale(V()).x;
    const throat = v.m.at('neck_01').addScaledVector(f, 0.085 * v.m.s * k1).add(V(0, 0.01 * k1, 0));
    v.m.fingers('open', 'l');
    v.place('l', throat, v.left().multiplyScalar(-1).add(V(0, 0.5, 0)), V(0, 1, 0), w, V(0.6, -0.8, 0.2).applyQuaternion(v.m.root.quaternion));
    if (v.m.held === 'none') {
      const belly = v.m.at('spine_01').addScaledVector(f, 0.17 * v.m.s * k1);
      v.place('r', belly, v.left(), V(0, 1, 0), w * 0.9, V(-0.7, -0.6, -0.1).applyQuaternion(v.m.root.quaternion));
    }
  }

  /** La víctima se defiende: las manos por delante, o a lo que le aprieta el cuello. */
  private guard(t: number, toC: THREE.Vector3, up: THREE.Vector3, k1: number) {
    const { victim: v, culprit: c, S, s } = this;
    const { kind, back } = s.attack;
    const vm = v.m;
    const limp = 1 - smooth((t - S - 0.05) / 0.35);
    const pole = (x: number) => V(0.6 * x, -0.8, 0).applyQuaternion(vm.root.quaternion);
    const g = v.weight('grab', t);
    if (g > 0) {
      vm.fingers('open');
      for (const h of ['l', 'r'] as const) {
        const x = h === 'l' ? 1 : -1;
        if (kind === 'strangle' && back) {
          // A la garganta, a meter los dedos bajo el lazo.
          const to = vm.at('neck_01').addScaledVector(up, 0.02 * k1).addScaledVector(v.fwd(), 0.085 * vm.s * k1).addScaledVector(v.left(), (0.045 + 0.008 * Math.sin(t * 9 + x)) * x * k1);
          v.place(h, to, up.clone().addScaledVector(v.left(), -0.9 * x), toC.clone().addScaledVector(up, 0.3), g * limp, pole(x));
        } else {
          // A los brazos que le agarran (el suyo de cada lado).
          const o = h === 'l' ? 'r' : 'l';
          const to = c.m.at(`lowerarm_${o}`).lerp(c.m.at(`hand_${o}`), 0.55 + 0.05 * Math.sin(t * 7 + x)).addScaledVector(up, 0.03 * k1);
          v.place(h, to, toC, up.clone().addScaledVector(v.left(), -x), g * limp, pole(x));
        }
      }
    }
    const front = !back && (kind === 'blow' || kind === 'stab' || kind === 'shot');
    if (!front) return;
    const r = v.run('recoil') ?? (v.run('kneel') && (c.run('raise') ?? c.run('lunge') ?? c.run('aim') ?? c.run('aimKneel')));
    if (!r) return;
    const w = smooth((t - r.t0 - 0.05) / 0.35) * (t > S ? limp : 1);
    if (w <= 0) return;
    vm.fingers('open');
    const sh = vm.at('upperarm_l').add(vm.at('upperarm_r')).multiplyScalar(0.5);
    const gap = Math.max(0.1 * k1, Math.min(0.36 * k1, Math.hypot(c.now.x - v.now.x, c.now.z - v.now.z) * k1 - 0.36 * k1));
    for (const h of ['l', 'r'] as const) {
      const x = h === 'l' ? 1 : -1;
      // Contra un golpe, a la cabeza; contra una pistola, en alto; contra un cuchillo, delante del pecho.
      const [y, z, wide] = kind === 'blow' ? [0.12, 0.75, 0.13] : kind === 'shot' ? [0.08, 0.6, 0.27] : [-0.1, 0.9, 0.17];
      const to = sh.clone().addScaledVector(up, (y + 0.015 * Math.sin(t * 8 + x)) * k1).addScaledVector(toC, gap * z).addScaledVector(v.left(), wide * x * vm.s * k1);
      v.place(h, to, up.clone().addScaledVector(toC, kind === 'shot' ? 0.1 : 0.35), v.left().multiplyScalar(-x), w * 0.92, pole(x));
    }
  }

  /** Si una mano se mete en el otro, la aparta hasta su superficie. */
  private keepOff(a: Performer, b: Performer, k: number) {
    const s = b.m.root.getWorldScale(V()).x;
    const o = b.m.at('spine_02');
    const R = 0.21 * b.m.s * s;
    const y0 = b.m.root.getWorldPosition(V()).y;
    for (const side of ['l', 'r'] as const)
      for (let i = 0; i < 2; i++) {
        const tip = a.m.at(`middle_03_${side}`);
        const y = (tip.y - y0) / (s * b.m.s);
        if (y < 0.7 || y > 1.75) continue;
        const d = V(tip.x - o.x, 0, tip.z - o.z);
        const l = d.length();
        if (l >= R) continue;
        // Hacia quien la mueve
        const out = V(a.m.root.getWorldPosition(V()).x - o.x, 0, a.m.root.getWorldPosition(V()).z - o.z).normalize();
        a.m.reach(side, a.m.at(`hand_${side}`).addScaledVector(out, (R - l) * 1.15), k);
      }
  }

  dispose() {
    this.extras.traverse((o) => {
      const m = o as THREE.Mesh;
      if (!m.isMesh) return;
      m.geometry.dispose();
      (m.material as THREE.Material).dispose();
    });
    this.victim.m.dispose();
    this.culprit.m.dispose();
  }
}

/** Cómo va cada cosa en el puño: la hoja y la barra, ladeadas hacia delante; la pistola, hacia los nudillos. */
function rest(o: THREE.Object3D, g: Grip) {
  if (g === 'gun') o.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(V(-1, 0, 0), V(0, 0, -1), V(0, -1, 0)));
  else o.quaternion.setFromAxisAngle(V(1, 0, 0), g === 'knife' ? -0.75 : -0.35);
  o.updateMatrixWorld(true);
}
/** Apunta lo que lleva (su −y) a una dirección del mundo, con su +z hacia arriba. */
function point_(o: THREE.Object3D, dir: THREE.Vector3, up: THREE.Vector3, k: number) {
  if (k <= 0 || !o.parent) return;
  const y = dir.clone().negate().normalize();
  const z = up.clone().addScaledVector(y, -up.dot(y)).normalize();
  const x = V().crossVectors(y, z);
  const q = o.parent.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z)));
  o.quaternion.slerp(q, k);
  o.updateMatrixWorld(true);
}
/** El vaso, derecho (o inclinado hacia la boca). */
function upright(m: MocapBody, tilt: number) {
  const o = m.heldObject();
  if (!o?.parent) return;
  const q = m.root.getWorldQuaternion(new THREE.Quaternion()).multiply(new THREE.Quaternion().setFromAxisAngle(V(1, 0, 0), -tilt));
  o.quaternion.copy(o.parent.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(q));
  o.updateMatrixWorld(true);
}

/** Una almohada mullida: una caja con las puntas y el centro redondeados. */
function pillowGeo(): THREE.BufferGeometry {
  const g = new THREE.BoxGeometry(0.46, 0.12, 0.32, 14, 3, 10);
  const p = g.getAttribute('position');
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i) / 0.23;
    const z = p.getZ(i) / 0.16;
    const f = Math.sqrt(Math.max(0, (1 - x ** 4) * (1 - z ** 4)));
    p.setY(i, p.getY(i) * (0.12 + 1.05 * f));
    p.setX(i, p.getX(i) * (1 - 0.06 * z * z));
    p.setZ(i, p.getZ(i) * (1 - 0.06 * x * x));
  }
  g.computeVertexNormals();
  return g;
}
