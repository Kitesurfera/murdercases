// Fase 46B: el reproductor de la reconstrucción. Toma la habitación de la maqueta ya montada (buildRoom) y el
// guion (recon.ts) y, para cada instante, pone los dos maniquíes en su sitio y en su gesto, abre y cierra la
// puerta, esconde lo que el crimen aún no ha dejado (el cuerpo, la sangre, los agujeros de bala), deja caer cada
// marcador y su prueba a su tiempo y dice dónde va la cámara. No dibuja: eso lo hace el visor (SceneViewer).
import * as THREE from 'three';
import { culpritCam, rangeMid } from '../game/theory';
import type { BloodSpec, Case, DioramaSpec, Person, TrajectorySpec } from '../game/types';
import { DOOR_W, floorBefore } from './diorama';
import { FEET_X, statureOf } from './figure';
import { type Grip, Mannequin, SWUNG, type Rig, mixRig, rigOf } from './mannequin';
import type { MocapData } from './mocap';
import { Moves } from './reconMoves';
import { type AttackKind, type Key, type Pose, type ReconGeo, type ReconScript, type RoomDoor, type Shot, actorAt, fadeAt, reconGeo } from './recon';

type V3 = [number, number, number];

/** Los colores: la víctima, gris de maniquí; el culpable, rojo oscuro (se distingue de lejos y en la tele). */
export const VICTIM_COLOR = '#b9b6af';
export const CULPRIT_COLOR = '#8f1d1d';

export interface ReconCast {
  victim: { female: boolean; height: number };
  culprit: { female: boolean; height: number };
}

/** Lo que pasa en el instante pedido. */
export interface ReconFrame {
  /** Lo oscuro de la pantalla (0 clara, 1 negra). */
  fade: number;
  /** La cámara, en metros de la habitación. */
  cam: { pos: V3; fwd: V3; up: V3 };
  /** La hora del reloj de pared (segundos desde medianoche), si el caso la sabe. */
  clock?: number;
  /** El último marcador que ha caído (para el texto de la tele). */
  drop?: { n: number; label?: string; emoji?: string };
}

/** Lo que tarda en cambiar de gesto (s). */
const BLEND = 0.35;
/** Lo que tarda cada gesto en llegar a su punto (el brazo arriba, la puñalada…). */
const RISE: Partial<Record<Pose, number>> = { raise: 0.7, lunge: 0.28, recoil: 0.35, drink: 0.9 };
/** Lo que avanza cada paso doble (m). */
const STRIDE: Partial<Record<Pose, number>> = { walk: 1.4, sneak: 0.9, stagger: 0.8 };
const WEAPON: Partial<Record<AttackKind, Grip>> = { blow: 'club', stab: 'knife', shot: 'gun' };
/** Los gestos con el arma ya en la mano. */
const ARMED = new Set<Pose>(['sneak', 'raise', 'lunge', 'aim', 'aimKneel', 'aimLow', 'kneel', 'crouch']);
/** Lo que gira la hoja de la puerta abierta del todo (rad). */
const DOOR_OPEN = 1.45;
/** Lo que tarda una prueba en caer (s) y desde qué altura (m). */
const DROP_T = 0.55;
const DROP_H = 0.45;

const smooth = (u: number) => u * u * (3 - 2 * u);
const clamp01 = (u: number) => Math.min(1, Math.max(0, u));
function bounce(u: number): number {
  const n = 7.5625;
  const d = 2.75;
  if (u < 1 / d) return n * u * u;
  if (u < 2 / d) return n * (u -= 1.5 / d) * u + 0.75;
  if (u < 2.5 / d) return n * (u -= 2.25 / d) * u + 0.9375;
  return n * (u -= 2.625 / d) * u + 0.984375;
}

/** Cada racha de un mismo gesto: cuándo empieza, cuándo acaba y el gesto de antes. */
interface Run {
  pose: Pose;
  t0: number;
  t1: number;
  prev: Pose | null;
}
function runsOf(keys: Key[], end: number): Run[] {
  const out: Run[] = [];
  for (const k of keys) {
    const last = out[out.length - 1];
    if (last && last.pose === k.pose) continue;
    if (last) last.t1 = k.t;
    out.push({ pose: k.pose, t0: k.t, t1: end, prev: last?.pose ?? null });
  }
  return out;
}

/** Lo andado hasta `t` (m), para que las piernas vayan al paso. */
function walked(keys: Key[], t: number): number {
  let d = 0;
  for (let i = 0; i < keys.length - 1; i++) {
    const a = keys[i];
    const b = keys[i + 1];
    const seg = Math.hypot(b.x - a.x, b.z - a.z);
    if (t >= b.t) d += seg;
    else {
      if (t > a.t) d += (seg * (t - a.t)) / Math.max(1e-6, b.t - a.t);
      break;
    }
  }
  return d;
}

/** Lo que el reproductor necesita de un maniquí, sea el sencillo o el de movimientos reales. */
type Dummy = Pick<Mannequin, 'root' | 'body' | 'mat' | 'height' | 's' | 'hand' | 'tips' | 'fade' | 'dispose'>;

/** Un maniquí con su guion. */
class Actor {
  readonly m: Dummy;
  /** El sencillo, si no se han podido cargar los movimientos reales. */
  readonly simple: Mannequin | null;
  private readonly runs: Run[];
  constructor(
    readonly keys: Key[],
    end: number,
    female: boolean,
    height: number,
    color: string,
    culprit: boolean,
    real?: Dummy,
  ) {
    this.simple = real ? null : new Mannequin({ height, female, color, rough: culprit ? 0.45 : 0.55 });
    this.m = real ?? this.simple!;
    if (culprit) {
      this.m.mat.emissive.set(color);
      this.m.mat.emissiveIntensity = 0.08;
    }
    this.runs = runsOf(keys, end);
  }

  run(t: number): Run {
    let r = this.runs[0];
    for (const x of this.runs) if (x.t0 <= t) r = x;
    return r;
  }

  /**
   * La postura en `t`, mezclada con la anterior al cambiar de gesto. Con el otro delante (`other`), los brazos no
   * pasan de su pecho (`reach`: lo que sobresale del centro de la mano: los dedos, la pistola o el arma).
   */
  rig(t: number, other?: Actor, reach = 0.13): { rig: Rig; pose: Pose; moving: boolean; x: number; z: number; yaw: number } {
    const a = actorAt(this.keys, t);
    const r = this.run(t);
    const pose = r.pose;
    const stride = STRIDE[pose];
    const phase = stride ? walked(this.keys, t) / stride : 0;
    // Andando sin moverse (una clave de paso que se queda quieta) es estar de pie.
    const still = (p: Pose) => (STRIDE[p] && !a.moving ? 'stand' : p);
    const u = (p: Pose, since: number) => (RISE[p] ? clamp01(since / RISE[p]!) : 1);
    let space = Infinity;
    if (other && pose !== 'lie') {
      const b = actorAt(other.keys, t);
      const dx = b.x - a.x;
      const dz = b.z - a.z;
      const along = dx * Math.sin(a.yaw) + dz * Math.cos(a.yaw);
      const across = Math.abs(dx * Math.cos(a.yaw) - dz * Math.sin(a.yaw));
      // Delante y a menos de un brazo: hasta la cara de delante de su pecho, menos lo que lleva en la mano.
      if (along > 0 && across < 0.4) space = Math.max(0, along - 0.13 * other.m.s - reach) / (0.65 * this.m.s);
    }
    let rig = rigOf(still(pose), t, phase, u(pose, t - r.t0), space);
    const since = t - r.t0;
    if (r.prev && since < BLEND && r.prev !== 'lie' && pose !== 'lie') {
      const before = rigOf(still(r.prev), t, phase, 1, space);
      rig = mixRig(before, rig, smooth(since / BLEND));
    }
    return { rig, pose, moving: a.moving, x: a.x, z: a.z, yaw: a.yaw };
  }
}

export class ReconPlayer {
  readonly victim: Actor;
  readonly culprit: Actor;
  /** Lo que deja el crimen (sale al volver del negro) y lo que puso la investigación (no sale). */
  private readonly after: { o: THREE.Object3D; vis: boolean }[] = [];
  private readonly aid: { o: THREE.Object3D; vis: boolean }[] = [];
  /** Cada marcador con su prueba: dónde quedaron (caen ahí). */
  private readonly drops = new Map<number, { o: THREE.Object3D; y: number; vis: boolean }[]>();
  private readonly leaf: THREE.Object3D | null;
  /** Cómo se abre la puerta: bisagras a la izquierda (−1) o a la derecha (1), y hacia dentro (1) o hacia el
   *  pasillo (−1). Lo primero que no dé a nadie al abrirse. */
  hinge = -1;
  swing = 1;
  private readonly corridor: THREE.Group | null = null;
  private readonly floorMat: THREE.MeshStandardMaterial | null = null;
  private readonly marked: THREE.Texture | null = null;
  private clean: THREE.Texture | null = null;
  private readonly half: number;
  private readonly weapon: Grip;
  /** Cuándo saca el arma el culpable (antes, la lleva escondida). */
  private readonly armed: number;
  private readonly giveEnd: number;
  private readonly drinkEnd: number;
  /** Los movimientos reales (fase 48), si se han cargado. */
  readonly moves: Moves | null;

  constructor(
    readonly room: THREE.Object3D,
    readonly s: ReconScript,
    cast: ReconCast,
    mocap?: MocapData | null,
    geo?: ReconGeo,
  ) {
    const end = s.duration;
    this.moves = mocap ? new Moves(mocap, s, { victim: { ...cast.victim, color: VICTIM_COLOR }, culprit: { ...cast.culprit, color: CULPRIT_COLOR } }, geo) : null;
    this.victim = new Actor(s.victim, end, cast.victim.female, cast.victim.height, VICTIM_COLOR, false, this.moves?.victim.m);
    this.culprit = new Actor(s.culprit, end, cast.culprit.female, cast.culprit.height, CULPRIT_COLOR, true, this.moves?.culprit.m);
    if (this.moves) room.add(this.moves.extras);
    this.victim.m.root.name = 'maniqui-victima';
    this.culprit.m.root.name = 'maniqui-culpable';
    room.add(this.victim.m.root, this.culprit.m.root);
    const floor = room.getObjectByName('suelo') as THREE.Mesh | undefined;
    this.half = floor ? new THREE.Box3().setFromObject(floor).getSize(new THREE.Vector3()).x / 2 / room.getWorldScale(new THREE.Vector3()).x : 1.8;

    room.traverse((o) => {
      const k = o.userData.recon;
      if (k === 'aid') this.aid.push({ o, vis: o.visible });
      else if (k === 'after') {
        const n = o.userData.tent as number | undefined;
        if (n !== undefined && s.drops.some((d) => d.n === n)) {
          const list = this.drops.get(n) ?? [];
          list.push({ o, y: o.position.y, vis: o.visible });
          this.drops.set(n, list);
        } else this.after.push({ o, vis: o.visible });
      }
    });
    // El suelo, primero limpio (sin el charco ni las marcas); el de siempre, al volver del negro.
    const fm = floor && Array.isArray(floor.material) ? floor.material[2] : null;
    if (fm instanceof THREE.MeshStandardMaterial && fm.map) {
      this.floorMat = fm;
      this.marked = fm.map;
    }
    this.leaf = s.entry.leaf || s.exit.leaf ? (room.getObjectByName('puerta')?.getObjectByName('hoja') ?? null) : null;
    if (this.leaf) {
      this.corridor = corridor(s.entry.leaf ? s.entry : s.exit, room);
      let best = Infinity;
      for (const [hinge, swing] of [
        [-1, 1],
        [1, 1],
        [-1, -1],
        [1, -1],
      ]) {
        const n = this.leafHits(hinge, swing);
        if (n < best) [best, this.hinge, this.swing] = [n, hinge, swing];
        if (!n) break;
      }
    }

    // El arma sale al atacar (o al acercarse por la espalda, o al ponerse de rodillas para disparar) y se queda en
    // la escena al fundir; mientras discuten, no se ve.
    this.weapon = WEAPON[s.attack.kind] ?? 'none';
    const firstAct = s.culprit.find((k) => ARMED.has(k.pose));
    this.armed = firstAct?.t ?? s.fade.out;
    const giveRun = runsOf(s.culprit, end).find((r) => r.pose === 'give');
    const drinkRun = runsOf(s.victim, end).find((r) => r.pose === 'drink');
    this.giveEnd = giveRun ? giveRun.t1 : Infinity;
    this.drinkEnd = drinkRun ? drinkRun.t1 : -Infinity;
  }

  /** Coloca todo para el instante `t` (s) y dice qué se ve. */
  update(t: number): ReconFrame {
    const s = this.s;
    const dark = t >= s.fade.black;
    // Lo de la investigación nunca; lo del crimen, al volver del negro.
    for (const a of this.aid) a.o.visible = false;
    for (const a of this.after) a.o.visible = dark && a.vis;
    this.setFloor(dark);
    // Cada marcador cae a su tiempo, con su prueba al lado.
    let drop: ReconFrame['drop'];
    for (const d of s.drops) {
      const list = this.drops.get(d.n) ?? [];
      const u = (t - d.t) / DROP_T;
      if (u >= 0) drop = { n: d.n, label: d.label, emoji: d.emoji };
      list.forEach((x, i) => {
        const ui = u - i * 0.25;
        x.o.visible = x.vis && ui >= 0;
        x.o.position.y = x.y + DROP_H * (1 - bounce(clamp01(ui)));
      });
    }
    // La puerta: gira hacia dentro sobre sus bisagras.
    if (this.leaf) {
      // Con las bisagras a la derecha, la hoja es la misma, reflejada.
      this.leaf.position.x = (this.hinge * DOOR_W) / 2;
      this.leaf.scale.x = -this.hinge;
      this.leaf.rotation.y = this.hinge * this.swing * this.doorAt(t) * DOOR_OPEN;
    }
    const view = this.look(t);
    this.moves?.update(t);
    if (this.moves) this.moves.extras.visible = !dark;
    this.place(this.victim, t, true, view);
    this.place(this.culprit, t, false, view);
    return { fade: fadeAt(s.fade, t), cam: this.camAt(t), clock: this.clockAt(t), drop };
  }

  private setFloor(dark: boolean) {
    const fm = this.floorMat;
    if (!fm || !this.marked) return;
    if (!dark && !this.clean) this.clean = floorBefore(this.room);
    const want = dark ? this.marked : (this.clean ?? this.marked);
    if (fm.map !== want) {
      fm.map = want;
      fm.needsUpdate = true;
    }
  }

  /**
   * Las veces que la hoja daría a alguno de los dos al abrirse y cerrarse, con las bisagras a un lado u otro
   * (`hinge`) y hacia dentro o hacia fuera (`side`). La hoja es un segmento de 82 cm; cada maniquí, un círculo de
   * 22 cm.
   */
  leafHits(hinge = this.hinge, side = this.swing): number {
    const g = this.leaf!.parent!;
    const rot = g.rotation.y;
    const along = { x: Math.cos(rot), z: -Math.sin(rot) };
    const n = { x: Math.sin(rot), z: Math.cos(rot) };
    const hx = g.position.x + (along.x * hinge * DOOR_W) / 2;
    const hz = g.position.z + (along.z * hinge * DOOR_W) / 2;
    let hits = 0;
    for (let t = 0; t <= this.s.duration; t += 0.1) {
      const th = this.doorAt(t) * DOOR_OPEN;
      if (th < 0.05) continue;
      const dx = -hinge * along.x * Math.cos(th) + n.x * side * Math.sin(th);
      const dz = -hinge * along.z * Math.cos(th) + n.z * side * Math.sin(th);
      for (const keys of [this.s.victim, this.s.culprit]) {
        const p = actorAt(keys, t);
        const u = Math.max(0, Math.min(DOOR_W, (p.x - hx) * dx + (p.z - hz) * dz));
        if (Math.hypot(hx + dx * u - p.x, hz + dz * u - p.z) < 0.22) hits++;
      }
    }
    return hits;
  }

  /** Lo abierta que está la puerta (0–1). */
  doorAt(t: number): number {
    const d = this.s.door;
    if (!d.length || t <= d[0].t) return d[0]?.open ?? 0;
    for (let i = 0; i < d.length - 1; i++) {
      if (t < d[i + 1].t) return d[i].open + (d[i + 1].open - d[i].open) * smooth((t - d[i].t) / Math.max(1e-6, d[i + 1].t - d[i].t));
    }
    return d[d.length - 1].open;
  }

  private place(a: Actor, t: number, isVictim: boolean, view?: { pos: V3; at: V3 }) {
    const s = this.s;
    const m = a.simple;
    if (!m) {
      if (isVictim && t >= s.fade.black) return a.m.fade(0);
      const { x, z } = a.m.root.position;
      return a.m.fade(Math.min(this.near(a, x, z, view), this.seen(x, z, t)));
    }
    const other = isVictim ? this.culprit : this.victim;
    // Lo que sobresale de la mano: la pistola, el vaso o nada (el puño).
    const held = !isVictim && t >= this.armed && t < s.fade.black ? this.weapon : 'none';
    // (A quemarropa, la boca del cañón contra el pecho; con las manos vacías, sin llegar a tocarlo.)
    const r = a.rig(t, t < s.fade.black ? other : undefined, held === 'gun' ? 0.15 : held === 'none' ? 0.13 : 0.2);
    // La víctima de maniquí solo hasta el negro: luego está el cuerpo tal y como se encontró.
    if (isVictim && t >= s.fade.black) {
      m.fade(0);
      return;
    }
    m.root.position.set(r.x, 0, r.z);
    m.root.rotation.set(0, r.yaw, 0);
    if (r.pose === 'lie') {
      // Boca arriba, la cabeza hacia la x negativa del cuerpo (como el muñeco) y los pies donde los suyos.
      m.body.quaternion.setFromRotationMatrix(LIE);
      m.body.position.set((FEET_X * m.height) / 1.74, 0.12 * m.s, 0);
    } else {
      m.body.quaternion.identity();
      m.body.position.set(0, 0, 0);
    }
    // Lo que lleva en la mano
    let grip: Grip = 'none';
    if (isVictim) {
      if (r.pose === 'drink' || (t >= this.giveEnd && t < this.drinkEnd)) grip = 'cup';
    } else if (r.pose === 'give') grip = 'cup';
    else if (t >= this.armed && t < s.fade.black) grip = this.weapon;
    m.hold(grip);
    // El golpe cae cuando toca (el resto de gestos ya van con el guion).
    m.pose(!isVictim && r.pose === 'raise' ? mixRig(r.rig, SWUNG, smooth((t - s.strike + 0.17) / 0.17)) : r.rig);
    m.fade(Math.min(this.near(a, r.x, r.z, view), this.seen(r.x, r.z, t)));
  }

  /**
   * Al pasar por delante de la cámara (entre ella y lo que se mira), se desvanece en vez de tapar media pantalla; si
   * es a quien se mira, solo pegado del todo.
   */
  private near(a: Actor, x: number, z: number, view?: { pos: V3; at: V3 }): number {
    if (!view) return 1;
    const [cx, cy, cz] = view.pos;
    // Lo más cercano de su eje, de las rodillas a la coronilla.
    const y = THREE.MathUtils.clamp(cy, 0.3 * a.m.s, a.m.height - 0.05);
    const d = Math.hypot(cx - x, cy - y, cz - z);
    const ahead = Math.hypot(view.at[0] - cx, view.at[1] - cy, view.at[2] - cz) - d;
    return ahead > 0.6 ? clamp01((d - 0.8) / 0.7) : clamp01((d - 0.35) / 0.3);
  }

  /** Lo que se ve un maniquí: fuera de la habitación, tras la puerta cerrada no; por el lado abierto, se desvanece. */
  private seen(x: number, z: number, t: number): number {
    const h = this.half;
    const out = Math.max(Math.abs(x) - h, Math.abs(z) - h, 0);
    if (out <= 0.02) return 1;
    // Al otro lado de la pared de la puerta: en el pasillo, solo con la puerta abierta.
    const behind = (d: ReconScript['entry']) => d.leaf && (x - d.x) * d.nx + (z - d.z) * d.nz < 0;
    if (behind(this.s.entry) || behind(this.s.exit)) return this.doorAt(t) > 0.04 ? 1 : 0;
    return clamp01(1 - (out - 0.05) / 0.55);
  }

  /** La hora del reloj en `t` (segundos desde medianoche, de forma continua). */
  private clockAt(t: number): number | undefined {
    const cl = this.s.clock;
    if (!cl.length) return undefined;
    if (t <= cl[0].t) return cl[0].min * 60;
    for (let i = 0; i < cl.length - 1; i++) if (t < cl[i + 1].t) return (cl[i].min + ((cl[i + 1].min - cl[i].min) * (t - cl[i].t)) / (cl[i + 1].t - cl[i].t)) * 60;
    return cl[cl.length - 1].min * 60;
  }

  /** Adónde mira un plano en `t` (un punto fijo o un maniquí, suavizado para que la cámara no dé tirones). */
  private aim(sh: Shot, t: number): V3 {
    const at = sh.at;
    if (Array.isArray(at)) return at;
    const keys = at.follow === 'victim' ? this.s.victim : this.s.culprit;
    let x = 0;
    let z = 0;
    for (let i = -2; i <= 2; i++) {
      const p = actorAt(keys, t + i * 0.2);
      x += p.x / 5;
      z += p.z / 5;
    }
    return [x, at.y, z];
  }

  /** La cámara en `t`: entre dos planos va suave, salvo que el siguiente sea un corte. */
  camAt(t: number): ReconFrame['cam'] {
    const { pos, at } = this.look(t);
    const f = new THREE.Vector3(at[0] - pos[0], at[1] - pos[1], at[2] - pos[2]).normalize();
    return { pos, fwd: [f.x, f.y, f.z], up: [0, 1, 0] };
  }

  /** Dónde está la cámara y a qué punto mira. */
  private look(t: number): { pos: V3; at: V3 } {
    const sh = this.s.shots;
    let i = 0;
    while (i + 1 < sh.length && sh[i + 1].t <= t) i++;
    const a = sh[i];
    const b = sh[i + 1];
    let pos: V3 = a.pos;
    let at = this.aim(a, t);
    if (b && !b.cut) {
      const u = smooth(clamp01((t - a.t) / Math.max(1e-6, b.t - a.t)));
      const bt = this.aim(b, t);
      pos = [0, 1, 2].map((k) => a.pos[k] + (b.pos[k] - a.pos[k]) * u) as V3;
      at = [0, 1, 2].map((k) => at[k] + (bt[k] - at[k]) * u) as V3;
    }
    return { pos, at };
  }

  /** Lo deja todo como estaba (la habitación se puede volver a usar en la maqueta). */
  dispose() {
    for (const a of [...this.after, ...this.aid]) a.o.visible = a.vis;
    for (const list of this.drops.values())
      for (const x of list) {
        x.o.visible = x.vis;
        x.o.position.y = x.y;
      }
    if (this.floorMat && this.marked) {
      this.floorMat.map = this.marked;
      this.floorMat.needsUpdate = true;
    }
    this.clean?.dispose();
    if (this.leaf) {
      this.leaf.rotation.y = 0;
      this.leaf.position.x = -DOOR_W / 2;
      this.leaf.scale.x = 1;
    }
    for (const a of [this.victim, this.culprit]) {
      this.room.remove(a.m.root);
      a.simple?.dispose();
    }
    if (this.moves) {
      this.room.remove(this.moves.extras);
      this.moves.dispose();
    }
    if (this.corridor) {
      this.room.remove(this.corridor);
      this.corridor.traverse((o) => {
        const me = o as THREE.Mesh;
        if (me.isMesh) {
          me.geometry.dispose();
          (me.material as THREE.Material).dispose();
        }
      });
    }
  }
}

/** Tumbado boca arriba: la cabeza (+y del maniquí) hacia −x, la cara (+z) hacia arriba. */
const LIE = new THREE.Matrix4().makeBasis(new THREE.Vector3(0, 0, -1), new THREE.Vector3(-1, 0, 0), new THREE.Vector3(0, 1, 0));

/** Un pasillo en penumbra detrás de la puerta: al abrirla se ve fondo, no el vacío. */
function corridor(d: ReconScript['entry'], room: THREE.Object3D): THREE.Group {
  const g = new THREE.Group();
  g.name = 'pasillo';
  const W = 2.2;
  const D = 1.5;
  const H = 2.45;
  const wall = new THREE.MeshStandardMaterial({ color: '#3a3733', roughness: 0.92, side: THREE.BackSide });
  const box = new THREE.Mesh(new THREE.BoxGeometry(W, H, D), wall);
  box.position.set(0, H / 2, 0);
  box.receiveShadow = true;
  box.userData.noShadow = true;
  g.add(box);
  // Un poco de luz de pasillo, cálida y de lado (la silueta se recorta al abrir).
  const lamp = new THREE.PointLight('#ffd9a0', 4, 1.8, 2);
  lamp.position.set(W * 0.25, H - 0.3, -D / 2 + 0.25);
  g.add(lamp);
  // Detrás de la pared: el centro, a 10 cm (el grosor) más medio pasillo.
  const back = 0.1 + D / 2;
  g.position.set(d.x - d.nx * back, 0, d.z - d.nz * back);
  g.rotation.y = Math.atan2(d.nx, d.nz);
  room.add(g);
  return g;
}

/** La geometría del guion sacada de la habitación ya montada (su puerta y dónde quedaron sus marcadores). */
export function geoOfRoom(room: THREE.Object3D, sc: { room: DioramaSpec; blood?: BloodSpec; gun?: TrajectorySpec }): ReconGeo {
  const tents: { n: number; x: number; z: number }[] = [];
  const blocks: { rect: [number, number, number, number]; h: number }[] = [];
  room.traverse((o) => {
    if (o.name === 'marcador') tents.push({ n: o.userData.tent, x: o.position.x, z: o.position.z });
    if (o.userData.block) blocks.push(o.userData.block);
  });
  tents.sort((a, b) => a.n - b.n);
  return reconGeo(sc.room, { blood: sc.blood, gun: sc.gun, door: room.userData.door as RoomDoor | undefined, tents, blocks });
}

/** La víctima y el culpable con su estatura (la del muñeco del suelo, para que el maniquí sea igual de alto). */
export function castOf(c: Pick<Case, 'id' | 'tasks' | 'victim' | 'suspects' | 'solution'>): ReconCast {
  const culprit = c.suspects.find((p) => p.id === c.solution.suspectId) ?? c.suspects[0];
  const one = (p: Person) => ({ female: p.gender === 'f', height: statureOf(p) });
  // El culpable mide lo que midió la cámara, si la hay: la película y la prueba dicen lo mismo.
  const cam = culpritCam(c);
  // (Unos centímetros no se notan, y los gestos ya están medidos para la del dibujo.)
  const cm = cam && rangeMid(cam.options.find((o) => o.id === cam.answer)?.label ?? '');
  const him = one(culprit);
  if (cm && Math.abs(cm / 100 - him.height) > 0.055) him.height = cm / 100;
  return { victim: one(c.victim), culprit: him };
}
