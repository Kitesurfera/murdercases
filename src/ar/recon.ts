// Fase 46A: el guion de la reconstrucción 3D. Al terminar la partida, el crimen se repite en la habitación de la
// maqueta con dos maniquíes (la víctima y el culpable): entra el culpable, se acerca, forcejean y, justo antes del
// golpe, la escena funde a negro; al volver, la víctima está donde se encontró y cada prueba cae junto a su
// marcador. Este archivo solo escribe el guion (quién está dónde y cuándo, la puerta, el fundido, las pruebas y la
// cámara): no toca three ni el DOM. Lo que sale es fiel a lo que el equipo averiguó: la víctima recibe el golpe
// donde la sangre dice que estaba la herida, el culpable dispara desde donde apuntan las trayectorias y a la
// distancia de la autopsia, y el arma de cada caso decide la escena (un veneno no se ve como un golpe).
import { bloodLayout } from '../game/blood';
import { trajectoryLayout } from '../game/ballistics';
import { PROP_SIZE, REAL_SIZE, REAL_WALL_H, WALL_T, roomLayout } from '../game/roomLayout';
import type { BloodSpec, BodyMark, Case, DioramaProp, DioramaSpec, Posture, SearchTask, Task, TrajectorySpec } from '../game/types';
import { crimeMinutes } from './sky';

// ---------------------------------------------------------------- Qué pasó

/** Cómo fue el ataque, tal y como se verá: el golpe, la puñalada, el disparo… o sin el culpable delante. */
export type AttackKind = 'blow' | 'stab' | 'shot' | 'strangle' | 'smother' | 'push' | 'poison' | 'absent';
export interface Attack {
  kind: AttackKind;
  /** Por la espalda (la víctima no lo ve venir). */
  back: boolean;
}

/**
 * Casos escritos cuya autopsia no basta para saber cómo se vería: el gas y el humo (el culpable no está cuando
 * muere), la alergia en el café (es un veneno) y la almohada mientras dormía.
 */
const ATTACK: Record<string, Attack> = {
  'codigo-medianoche': { kind: 'absent', back: false },
  'relojero-2': { kind: 'absent', back: false },
  'viento-levante': { kind: 'absent', back: false },
  'europa-2': { kind: 'poison', back: false },
  'europa-5': { kind: 'smother', back: false },
};

/** El ataque, de las heridas de la autopsia (las mismas que dibuja el cadáver) o, sin autopsia, del arma. */
export function attackOf(c: Pick<Case, 'id' | 'tasks' | 'solution'>): Attack {
  if (ATTACK[c.id]) return ATTACK[c.id];
  const body = c.tasks.find((t) => t.kind === 'body');
  const marks: BodyMark[] = body?.kind === 'body' ? (body.marks ?? []) : [];
  const m = (k: BodyMark['kind']) => marks.find((x) => x.kind === k);
  const gun = m('gunshot');
  if (gun) return { kind: 'shot', back: !!gun.back };
  const stab = m('stab');
  if (stab) return { kind: 'stab', back: !!stab.back };
  // Con lazo, casi siempre por detrás; a mano, de frente (salvo que la autopsia diga otra cosa).
  if (m('ligature')) return { kind: 'strangle', back: true };
  const thr = m('throttle');
  if (thr) return { kind: 'strangle', back: !!thr.back };
  if (m('chemical')) return { kind: 'poison', back: false };
  if (m('fracture')) return { kind: 'push', back: false };
  const blow = marks.find((x) => x.kind === 'contusion' && x.zone === 'head');
  if (blow) return { kind: 'blow', back: !!blow.back };
  if (m('hypoxia')) return { kind: 'absent', back: false };
  const id = c.solution.methodId;
  if (/shot|gun|bullet/.test(id)) return { kind: 'shot', back: false };
  if (/stab|knife|sword|awl|arrow/.test(id)) return { kind: 'stab', back: false };
  if (/strang|cord|cable|scarf/.test(id)) return { kind: 'strangle', back: true };
  if (/poison|cyan|aconite|almond/.test(id)) return { kind: 'poison', back: false };
  if (/push|fall/.test(id)) return { kind: 'push', back: false };
  return { kind: 'blow', back: false };
}

/** Estrangulamiento con lazo: lo dice el surco de la autopsia o, sin ella, el arma. */
function corded(c: Pick<Case, 'tasks' | 'solution'>): boolean {
  const body = c.tasks.find((t) => t.kind === 'body');
  const marks: BodyMark[] = body?.kind === 'body' ? (body.marks ?? []) : [];
  if (marks.some((m) => m.kind === 'ligature')) return true;
  return !marks.some((m) => m.kind === 'throttle') && /cord|cable|scarf/.test(c.solution.methodId);
}

/** Casos con más de una búsqueda: cuál es la de la habitación de la maqueta (por defecto, la primera). */
const SCENE_SEARCH: Record<string, number> = { ventisca: 1 };

/** La búsqueda de la científica en la habitación de la maqueta: sus pruebas van junto a los marcadores. */
export function sceneSearch(c: Pick<Case, 'id' | 'tasks'>): SearchTask | undefined {
  const searches = c.tasks.filter((t): t is SearchTask => t.kind === 'search');
  return searches[SCENE_SEARCH[c.id] ?? 0] ?? searches[0];
}

const sameRoom = (a: DioramaSpec, b: DioramaSpec) => a.kind === b.kind && a.seed === b.seed;

/** La habitación del crimen (la de la maqueta) con su sangre y sus disparos, si el caso los tiene en ella. */
export function reconScene(c: Pick<Case, 'tasks'>): { room: DioramaSpec; blood?: BloodSpec; gun?: TrajectorySpec } | null {
  const dio = c.tasks.find((t) => t.kind === 'diorama');
  if (dio?.kind !== 'diorama') return null;
  const room = dio.scene;
  const bt = c.tasks.find((t): t is Extract<Task, { kind: 'blood' }> => t.kind === 'blood' && sameRoom(t.room, room));
  const gt = c.tasks.find((t): t is Extract<Task, { kind: 'trajectory' }> => t.kind === 'trajectory' && sameRoom(t.room, room));
  return { room, blood: bt?.blood, gun: gt?.gun };
}

/** A qué distancia (m, de pie a pie) estaba el tirador: la del tatuaje de pólvora de la autopsia, más el brazo. */
export function shotStandoff(c: Pick<Case, 'tasks'>): number {
  const g = c.tasks.find((t) => t.kind === 'gunshot');
  const a = g?.kind === 'gunshot' ? g.answer : undefined;
  if (a === 'contact') return 0.55;
  const cm = a ? /^d(\d+)$/.exec(a) : null;
  if (cm) return Math.min(2, Number(cm[1]) / 100 + 0.55);
  return 2.1;
}

// ---------------------------------------------------------------- La habitación

type Pt = { x: number; z: number };
type Rect = [number, number, number, number];

/** Por dónde se entra: el centro del hueco en la cara de dentro de la pared y la normal hacia dentro. Sin puerta
 *  (el ascensor, o una habitación sin sitio para ella), por el lado abierto de delante. */
export interface RoomDoor {
  x: number;
  z: number;
  nx: number;
  nz: number;
  /** Hay una hoja de puerta que se abre (si no, se entra por el lado abierto). */
  leaf: boolean;
}

/** Lo que el guion necesita de la habitación ya montada (o de su distribución, si no se ha montado). */
export interface ReconGeo {
  kind: DioramaSpec['kind'];
  half: number;
  wallH: number;
  door: RoomDoor;
  /** Huellas de los muebles en el suelo. */
  rects: Rect[];
  /** Los muebles: centro, giro (su frente mira a (sen giro, cos giro)), ancho, fondo, lo que sobresale delante y
   *  lo alto que es (para que no tape a la cámara). */
  props: { x: number; z: number; rot: number; w: number; d: number; front: number; h: number; rect: Rect }[];
  /** Lo demás que hay en el suelo (la lámpara de pie, la mesilla): nadie pasa por ahí y la cámara no se mete. */
  blocks?: { rect: Rect; h: number }[];
  /** El cuerpo tal y como se encontró (como el muñeco: la cabeza hacia su x local negativa). */
  body: { x: number; z: number; rot: number };
  head: Pt;
  feet: Pt;
  /** Los marcadores numerados, donde quedaron en la habitación. */
  tents: { n: number; x: number; z: number }[];
  /** Donde estaba la herida al sangrar (manchas de sangre) y la postura de la víctima. */
  origin?: { x: number; z: number; h: number; posture: Posture };
  /** Donde estaba el tirador y la postura (trayectorias). */
  shooter?: { x: number; z: number; h: number; posture: Posture };
}

/** Lo alto de cada mueble (m), con la silla si la lleva: lo que puede tapar a la cámara. */
const PROP_H: Record<DioramaProp, number> = { bed: 0.62, table: 0.9, desk: 0.9, sofa: 0.86, shelf: 1.95, crate: 0.74 };

/** Lo que espera el culpable fuera: tras una puerta, 1 m (lejos de la hoja al abrirse); por el lado abierto, 75 cm. */
const outOf = (d: RoomDoor) => (d.leaf ? 1 : 0.75);

/** La puerta por defecto (sin la habitación montada): el lado abierto de delante. */
export const openSide = (half: number): RoomDoor => ({ x: 0, z: half, nx: 0, nz: -1, leaf: false });

/**
 * La geometría de la reconstrucción. `door` y `tents` salen de la habitación montada (buildRoom los deja en
 * `userData`); sin ellos, el lado abierto y los marcadores de la distribución.
 */
export function reconGeo(
  room: DioramaSpec,
  o: { blood?: BloodSpec; gun?: TrajectorySpec; door?: RoomDoor; tents?: { n: number; x: number; z: number }[]; blocks?: { rect: Rect; h: number }[] } = {},
): ReconGeo {
  const L = roomLayout(room);
  const half = REAL_SIZE[room.kind] / 2;
  const geo: ReconGeo = {
    kind: room.kind,
    half,
    wallH: REAL_WALL_H[room.kind],
    door: o.door ?? openSide(half),
    rects: [...L.props.map((p) => p.rect), ...(o.blocks ?? []).map((b) => b.rect)],
    props: L.props.map((p) => ({ x: p.x, z: p.z, rot: p.rot, w: p.w, d: p.d, front: PROP_SIZE[p.p].front ?? 0, h: PROP_H[p.p], rect: p.rect })),
    body: L.body,
    head: L.head,
    feet: L.feet,
    tents: o.tents ?? L.tents.map((t, i) => ({ n: i + 1, x: t.x, z: t.z })),
  };
  if (o.blocks?.length) geo.blocks = o.blocks;
  if (o.blood) {
    const b = bloodLayout(room, o.blood);
    geo.origin = { ...b.origin, posture: o.blood.posture };
  }
  if (o.gun) {
    const g = trajectoryLayout(room, o.gun);
    geo.shooter = { ...g.shooter, posture: o.gun.posture };
  }
  return geo;
}

// ---------------------------------------------------------------- El guion

/** Lo que hace cada maniquí: el gesto dura desde su clave hasta la siguiente. */
export type Pose =
  | 'stand'
  | 'busy' // de espaldas a todo, a lo suyo (las manos en el mueble)
  | 'walk'
  | 'sneak' // despacio, encogido
  | 'stagger' // tambaleándose
  | 'talk' // discutiendo, con gestos
  | 'raise' // el arma en alto
  | 'lunge' // la puñalada
  | 'aim' // apuntando
  | 'aimKneel' // apuntando de rodillas
  | 'aimLow' // apuntando agachado, casi a ras de suelo
  | 'grab' // forcejeo, las manos en la víctima
  | 'give' // le da algo
  | 'drink'
  | 'crouch'
  | 'kneel'
  | 'recoil' // la víctima se echa atrás
  | 'lie'; // tumbada como se encontró (entonces `yaw` es el giro del cuerpo, como el del muñeco)

export interface Key {
  t: number;
  x: number;
  z: number;
  /** Hacia dónde mira: (sen yaw, cos yaw), el giro en y de three para una figura que mira a su +z. */
  yaw: number;
  pose: Pose;
}

/** Un plano de la cámara: entre dos claves se mueve suave, salvo que la siguiente sea un corte. */
export interface Shot {
  t: number;
  pos: [number, number, number];
  /** A dónde mira: un punto fijo o un maniquí (a esa altura). */
  at: [number, number, number] | { follow: 'victim' | 'culprit'; y: number };
  cut?: boolean;
}

export type Beat = 'establish' | 'enter' | 'approach' | 'confront' | 'strike' | 'after' | 'evidence' | 'exit' | 'end';

export interface ReconScript {
  attack: Attack;
  /** Por dónde entra el culpable: la puerta o, sin puerta, por donde no tropieza con la víctima. */
  entry: RoomDoor;
  /** Por dónde sale (sin puerta, por donde no tenga que pasar por encima del cuerpo). */
  exit: RoomDoor;
  /** Segundos. */
  duration: number;
  victim: Key[];
  culprit: Key[];
  /** La puerta: 0 cerrada, 1 abierta (se interpola entre claves). */
  door: { t: number; open: number }[];
  /** El instante del golpe (o cuando cae, si nadie le toca). */
  strike: number;
  /** Con un lazo (y no a mano). */
  cord?: boolean;
  /** Fundido: empieza a oscurecer, negro del todo, empieza a aclarar, clara del todo. */
  fade: { out: number; black: number; in: number; clear: number };
  /** Cada marcador, por orden, con su prueba (si la hay) cayendo a su lado. */
  drops: { t: number; n: number; label?: string; emoji?: string }[];
  shots: Shot[];
  /** La hora del reloj (minutos desde medianoche) en cada momento, si el caso la sabe. */
  clock: { t: number; min: number }[];
  beats: { t: number; k: Beat }[];
}

const WALK = 0.95;
const SNEAK = 0.55;
const STAGGER = 0.38;
/** Radio de un maniquí (para no rozar muebles ni paredes). */
const BODY_R = 0.24;
const FADE_OUT = 0.6;
const BLACK = 1.6;
const FADE_IN = 0.9;

const dist = (a: Pt, b: Pt) => Math.hypot(a.x - b.x, a.z - b.z);
const yawTo = (a: Pt, b: Pt) => Math.atan2(b.x - a.x, b.z - a.z);
const unit = (a: Pt, b: Pt): Pt => {
  const l = dist(a, b) || 1;
  return { x: (b.x - a.x) / l, z: (b.z - a.z) / l };
};
const add = (p: Pt, d: Pt, k: number): Pt => ({ x: p.x + d.x * k, z: p.z + d.z * k });

/** El suelo libre de la habitación: dentro de las paredes y fuera de los muebles (con margen). */
class Floor {
  lo: number;
  hi: number;
  constructor(
    private g: ReconGeo,
    private avoid: { p: Pt; r: number }[] = [],
    /** Lo que ocupa el maniquí (de lado a lado, la mitad). */
    private r = BODY_R,
  ) {
    this.lo = -g.half + WALL_T + r;
    this.hi = g.half - r;
  }
  inside(p: Pt) {
    return p.x > this.lo && p.x < this.hi && p.z > this.lo && p.z < this.hi;
  }
  clear(p: Pt) {
    const m = this.r - 0.04;
    return this.g.rects.every(([x0, x1, z0, z1]) => p.x < x0 - m || p.x > x1 + m || p.z < z0 - m || p.z > z1 + m);
  }
  free(p: Pt) {
    return this.inside(p) && this.clear(p) && this.avoid.every((a) => dist(a.p, p) >= a.r);
  }
  /** Se pasa por el hueco de la puerta (o el lado abierto) hasta `p` sin tocar muebles ni a nadie. */
  through(d: RoomDoor, p: Pt) {
    if (!this.free(p)) return false;
    const n = Math.ceil(dist(d, p) / 0.04);
    for (let i = 0; i <= n; i++) {
      const q = { x: d.x + ((p.x - d.x) * i) / n, z: d.z + ((p.z - d.z) * i) / n };
      if (!this.clear(q) || this.avoid.some((a) => dist(a.p, q) < a.r)) return false;
    }
    return true;
  }
  with(p: Pt, r: number) {
    return new Floor(this.g, [...this.avoid, { p, r }], this.r);
  }
  /** Más ceñido a los muebles (inclinado sobre la mesa, de rodillas junto a la cama…). */
  tight(r: number) {
    return new Floor(this.g, this.avoid, r);
  }
  /** El punto libre más cercano (en espiral), o el mismo si ya lo está. */
  near(p: Pt, max = 2.5): Pt {
    if (this.free(p)) return p;
    // Lo de fuera de la habitación, primero dentro.
    const q0 = { x: Math.max(this.lo + 0.01, Math.min(this.hi - 0.01, p.x)), z: Math.max(this.lo + 0.01, Math.min(this.hi - 0.01, p.z)) };
    if (this.free(q0)) return q0;
    for (let r = 0.05; r <= max; r += 0.05) {
      let best: Pt | null = null;
      for (let k = 0; k < 36; k++) {
        const a = (k / 36) * Math.PI * 2;
        const q = { x: q0.x + Math.cos(a) * r, z: q0.z + Math.sin(a) * r };
        if (this.free(q) && (!best || dist(q, p) < dist(best, p))) best = q;
      }
      if (best) return best;
    }
    return q0;
  }
  /** Se ve de un punto a otro sin tocar nada (para alisar los caminos). */
  sees(a: Pt, b: Pt) {
    const n = Math.ceil(dist(a, b) / 0.04);
    for (let i = 1; i < n; i++) if (!this.free({ x: a.x + ((b.x - a.x) * i) / n, z: a.z + ((b.z - a.z) * i) / n })) return false;
    return true;
  }
  /** Lo mismo con menos sitio alrededor de los demás (para cuando no hay otro paso). */
  shrink(r: number) {
    return new Floor(
      this.g,
      this.avoid.map((a) => ({ p: a.p, r: Math.min(a.r, r) })),
      this.r,
    );
  }
  /**
   * Camino por el suelo libre; si no lo hay, rozando más a los demás y a los muebles (de lado entre la cama y la
   * pared) y, como mucho, en línea recta.
   */
  path(a: Pt, b: Pt): Pt[] {
    for (const f of [this, this.shrink(0.32), this.tight(0.15).shrink(0.32), this.tight(0.12).shrink(0.2), new Floor(this.g, [], 0.12)]) {
      const p = f.find(a, b);
      if (p) return p;
    }
    return [a, b];
  }
  /** Camino por el suelo libre (A* en una rejilla de 10 cm, alisado), o null si no lo hay. */
  find(a: Pt, b: Pt): Pt[] | null {
    if (this.sees(a, b)) return [a, b];
    const S = 0.1;
    const o = -this.g.half;
    const N = Math.ceil((2 * this.g.half) / S) + 1;
    const cell = (p: Pt) => [Math.round((p.x - o) / S), Math.round((p.z - o) / S)] as const;
    const at = (i: number, j: number): Pt => ({ x: o + i * S, z: o + j * S });
    const ok = (i: number, j: number) => i >= 0 && j >= 0 && i < N && j < N && this.free(at(i, j));
    const snap = (p: Pt) => {
      const [i, j] = cell(p);
      let best: [number, number] | null = null;
      for (let r = 0; r < 6 && !best; r++)
        for (let di = -r; di <= r; di++)
          for (let dj = -r; dj <= r; dj++) if (ok(i + di, j + dj) && (!best || Math.hypot(di, dj) < Math.hypot(best[0] - i, best[1] - j))) best = [i + di, j + dj];
      return best;
    };
    const s = snap(a);
    const e = snap(b);
    if (!s || !e) return null;
    const key = (i: number, j: number) => i * N + j;
    const g = new Map<number, number>([[key(...s), 0]]);
    const from = new Map<number, number>();
    const open: [number, number, number][] = [[s[0], s[1], Math.hypot(e[0] - s[0], e[1] - s[1])]];
    const shut = new Set<number>();
    while (open.length) {
      open.sort((p, q) => p[2] - q[2]);
      const [i, j] = open.shift()!;
      const k = key(i, j);
      if (shut.has(k)) continue;
      shut.add(k);
      if (i === e[0] && j === e[1]) {
        const cells: Pt[] = [];
        for (let c: number | undefined = k; c !== undefined; c = from.get(c)) cells.push(at(Math.floor(c / N), c % N));
        cells.reverse();
        // Alisado: de cada punto, al más lejano que se vea.
        const pts = [a];
        let cur = a;
        let idx = 0;
        while (!this.sees(cur, b) && idx < cells.length) {
          let far = idx;
          for (let q = cells.length - 1; q > idx; q--)
            if (this.sees(cur, cells[q])) {
              far = q;
              break;
            }
          cur = cells[far];
          pts.push(cur);
          idx = far + 1;
        }
        pts.push(b);
        return pts;
      }
      for (let di = -1; di <= 1; di++)
        for (let dj = -1; dj <= 1; dj++) {
          if ((!di && !dj) || !ok(i + di, j + dj)) continue;
          const nk = key(i + di, j + dj);
          const ng = g.get(k)! + Math.hypot(di, dj);
          if (ng >= (g.get(nk) ?? Infinity)) continue;
          g.set(nk, ng);
          from.set(nk, k);
          open.push([i + di, j + dj, ng + Math.hypot(e[0] - i - di, e[1] - j - dj)]);
        }
    }
    return null;
  }
}

/** Lo que hace un maniquí, clave a clave. */
class Track {
  keys: Key[] = [];
  t = 0;
  p: Pt;
  yaw: number;
  pose: Pose;
  constructor(p: Pt, yaw: number, pose: Pose, t = 0) {
    this.p = p;
    this.yaw = yaw;
    this.pose = pose;
    this.t = t;
    this.key();
  }
  private key() {
    const last = this.keys[this.keys.length - 1];
    const k = { t: +this.t.toFixed(3), x: +this.p.x.toFixed(3), z: +this.p.z.toFixed(3), yaw: +this.yaw.toFixed(3), pose: this.pose };
    if (last && last.t === k.t) this.keys[this.keys.length - 1] = k;
    else this.keys.push(k);
  }
  /** Cambia de gesto (y de cara) ahora. */
  set(pose: Pose, yaw = this.yaw, p = this.p) {
    this.pose = pose;
    this.yaw = yaw;
    this.p = p;
    this.key();
    return this;
  }
  /** Se queda así un rato. */
  hold(dt: number) {
    this.t += dt;
    return this;
  }
  /** Se vuelve hacia un punto (sin moverse). */
  turn(to: Pt, pose: Pose = 'stand', dt = 0.45) {
    const y = yawTo(this.p, to);
    this.set(this.pose);
    this.t += dt;
    return this.set(pose, y);
  }
  /** Anda por un camino y se queda de pie (o con `end`) al llegar. */
  walk(path: Pt[], speed: number, pose: Pose = 'walk', end: Pose = 'stand') {
    for (let i = 1; i < path.length; i++) {
      this.set(pose, yawTo(path[i - 1], path[i]), path[i - 1]);
      this.t += dist(path[i - 1], path[i]) / speed;
      this.p = path[i];
    }
    return this.set(end, this.yaw, path[path.length - 1]);
  }
}

export interface ReconOpts {
  /** Lo que debería durar (s): la historia que lee el narrador. Se estiran los ratos tranquilos; nada más. */
  duration?: number;
  /** Cuándo debería caer el golpe (s): cuando lo cuenta el narrador. Nunca antes de lo que se tarda en llegar a él. */
  strike?: number;
}

/**
 * El guion. `geo` es la habitación (reconGeo); `items`, las pruebas de la búsqueda de la escena, en el orden de
 * sus marcadores.
 */
export function reconScript(c: Pick<Case, 'id' | 'tasks' | 'solution' | 'clues'>, geo: ReconGeo, opts: ReconOpts = {}): ReconScript {
  const attack = attackOf(c);
  const items = sceneSearch(c)?.scene.items ?? [];
  // Lo tranquilo se puede estirar: el principio, la discusión, el ritmo de las pruebas y el final.
  const base = plan(c, geo, attack, items, { establish: 3, confront: 2.2, drop: 1.1, end: 2.2 });
  const want = opts.duration ?? 0;
  if (opts.strike !== undefined) return timed(base, (pace) => plan(c, geo, attack, items, pace), opts.strike, want);
  if (want <= base.duration + 0.05) return base;
  let extra = want - base.duration;
  const nDrops = Math.max(1, base.drops.length);
  const est = Math.min(6, extra * 0.4);
  extra -= est;
  const conf = Math.min(4, extra * 0.4);
  extra -= conf;
  const drop = Math.min(0.8, (extra * 0.6) / nDrops);
  extra -= drop * nDrops;
  const pace = { establish: 3 + est, confront: 2.2 + conf, drop: 1.1 + drop, end: 2.2 + Math.max(0, extra) };
  // No todo lo estirado pesa igual (por la espalda, la espera es más corta): lo que sobre o falte, al final.
  const first = plan(c, geo, attack, items, pace);
  pace.end = Math.max(1.2, pace.end + want - first.duration);
  return plan(c, geo, attack, items, pace);
}

/** El guion con el golpe a su hora: antes se estira la espera (y algo la discusión); después, las pruebas y el final. */
function timed(base: ReconScript, make: (pace: Pace) => ReconScript, strike: number, want: number): ReconScript {
  const pace: Pace = { establish: 3, confront: 2.2, drop: 1.1, end: 2.2 };
  let s = base;
  const before = strike - base.strike;
  if (before > 0.05) {
    const conf = Math.min(3, before * 0.25);
    pace.confront += conf;
    pace.establish += before - conf;
    // (por la espalda o con el veneno, la discusión no pesa igual: se corrige con la espera)
    for (let k = 0; k < 3; k++) {
      s = make(pace);
      const err = strike - s.strike;
      if (Math.abs(err) < 0.03) break;
      pace.establish = Math.max(3, pace.establish + err);
    }
  }
  const after = want - s.duration;
  if (Math.abs(after) < 0.03) return s;
  const n = Math.max(1, s.drops.length);
  if (after > 0) {
    const drop = Math.min(0.9, (after * 0.6) / n);
    pace.drop += drop;
    pace.end += after - drop * n;
  } else pace.end = Math.max(1.4, pace.end + after);
  s = make(pace);
  // Lo que falte (el culpable, que aún sale cuando ya han caído las pruebas), al final.
  const left = want - s.duration;
  if (Math.abs(left) < 0.03 || pace.end + left < 1.4) return s;
  pace.end += left;
  return make(pace);
}

type Pace = { establish: number; confront: number; drop: number; end: number };

function plan(c: Pick<Case, 'id' | 'tasks' | 'solution' | 'clues'>, geo: ReconGeo, attack: Attack, items: SearchTask['scene']['items'], pace: Pace): ReconScript {
  const { kind, back } = attack;
  const floor0 = new Floor(geo);
  // Dirección en la que cayó: de los pies a la cabeza.
  const fall = unit(geo.feet, geo.head);

  // ---- Dónde ocurre: la víctima (V) y el culpable (A) en el momento del ataque.
  let V: Pt = floor0.near(geo.feet);
  let vPose: Pose = 'stand';
  if (geo.origin && geo.origin.posture !== 'floor' && (kind === 'blow' || kind === 'stab')) {
    // La herida estaba sobre el origen de la sangre: la víctima, de pie o de rodillas, justo ahí.
    // Con la cabeza sobre el origen: el cuerpo puede quedar inclinado sobre un mueble.
    V = floor0.tight(0.14).near(geo.origin);
    if (geo.origin.posture === 'low') vPose = 'kneel';
  }
  // ---- Un sitio donde está a lo suyo antes de que entre nadie: delante del mueble más cercano.
  const busySpot = (near: Pt, fl: Floor): { p: Pt; yaw: number } | null => {
    let best: { p: Pt; yaw: number; d: number } | null = null;
    for (const pr of geo.props) {
      const f = { x: Math.sin(pr.rot), z: Math.cos(pr.rot) };
      const p = fl.near(add(pr, f, pr.d / 2 + pr.front + 0.3), 0.35);
      if (!fl.free(p)) continue;
      const d = dist(p, near);
      if (d < 2.6 && (!best || d < best.d)) best = { p, yaw: Math.atan2(-f.x, -f.z), d };
    }
    return best;
  };
  // Si la espera es larga (el narrador aún cuenta el motivo), la víctima no se queda clavada: va de un mueble a otro
  // y, a tiempo, vuelve a donde estaba.
  const wander = (v: Track, until: number) => {
    const home = { p: v.p, yaw: v.yaw, pose: v.pose };
    const room = until - v.t;
    if (room < 15) return;
    const fl = floor0;
    const go = WALK * 0.7;
    const spots: { p: Pt; yaw: number }[] = [];
    for (const pr of geo.props) {
      const f = { x: Math.sin(pr.rot), z: Math.cos(pr.rot) };
      const p = fl.near(add(pr, f, pr.d / 2 + pr.front + 0.3), 0.35);
      if (fl.free(p) && dist(p, home.p) > 0.7 && spots.every((q) => dist(q.p, p) > 0.7)) spots.push({ p, yaw: Math.atan2(-f.x, -f.z) });
    }
    const len = (path: Pt[]) => path.reduce((a, q, i) => a + (i ? dist(path[i - 1], q) : 0), 0);
    for (let n = Math.min(4, Math.floor(room / 10)); n > 0 && spots.length; n--) {
      const ring = [...spots, home];
      const stops = Array.from({ length: n }, (_, i) => ring[i % ring.length]);
      if (stops[n - 1] === home) stops.pop();
      const legs = [...stops.map((q) => q.p), home.p].map((p, i, a) => fl.find(i ? a[i - 1] : home.p, p));
      if (legs.some((l) => !l)) {
        spots.pop();
        n++;
        continue;
      }
      const stay = (room - legs.reduce((a, l) => a + len(l!) / go + 0.5, 0)) / legs.length;
      if (stay < 4) continue;
      legs.forEach((leg, i) => {
        const to = i < stops.length && stops[i] !== home ? { yaw: stops[i].yaw, pose: 'busy' as Pose } : home;
        v.hold(stay);
        v.set('stand');
        v.walk(leg!, go);
        v.hold(0.5);
        v.set(to.pose, to.yaw);
      });
      return;
    }
  };
  // Donde está la víctima cuando se abre la puerta: el culpable da el primer paso dentro sin echársele encima.
  const away = kind === 'poison' || kind === 'absent' ? busySpot(V, floor0) : null;
  const vEntry = kind === 'smother' ? { x: geo.body.x, z: geo.body.z } : (away?.p ?? V);
  const D = entryOf(geo, floor0, vEntry);
  const inward: Pt = { x: D.nx, z: D.nz };
  const outside = add(D, inward, -outOf(D));
  const inDoor = floor0.with(vEntry, 0.55).near(add(D, inward, 0.55), 1.1);
  const fV = floor0.with(V, 0.45);
  // El cuerpo en el suelo, de los pies a la cabeza: nadie lo pisa.
  // Si los muebles no dejan otro paso, por encima de las piernas (nunca del pecho ni de la cabeza).
  let fBody = floor0;
  let fUpper = floor0;
  for (let k = 0; k <= 4; k++) {
    const p = { x: geo.feet.x + ((geo.head.x - geo.feet.x) * k) / 4, z: geo.feet.z + ((geo.head.z - geo.feet.z) * k) / 4 };
    fBody = fBody.with(p, 0.34);
    if (k >= 3) fUpper = fUpper.with(p, 0.3);
  }
  // Por dónde se va después sin pasar por encima del cuerpo: la puerta o, sin ella, cualquier sitio del lado abierto.
  const exitFrom = (from: Pt): { d: RoomDoor; inn: Pt; path: Pt[] } | null => {
    const q = fBody.near(from, 1.2);
    if (!fBody.free(q)) return null;
    for (const d of D.leaf ? [D] : [D, ...openings(geo)]) {
      const inn = d === D && fBody.free(inDoor) ? inDoor : fBody.near(add(d, { x: d.nx, z: d.nz }, 0.55), 0.4);
      if (!fBody.through(d, inn)) continue;
      const path = fBody.find(q, inn);
      if (path) return { d, inn, path };
    }
    return null;
  };
  // Al culpable le tiene que dar tiempo a llegar (sin pasar por encima de la víctima) y, después, a irse.
  const reach = (p: Pt) => !!fV.find(inDoor, p) && (kind === 'poison' || kind === 'absent' || !!exitFrom(p));
  let A: Pt;
  if (kind === 'shot' && geo.shooter) A = fV.tight(0.16).near(geo.shooter);
  else if (kind === 'shot') A = lineOfFire(floor0, fV, V, { x: -fall.x, z: -fall.z }, shotStandoff(c), reach);
  // Un golpe o una puñalada piden sitio para el brazo; las manos, estar más cerca.
  else A = lineOfFire(floor0, fV, V, { x: -fall.x, z: -fall.z }, kind === 'blow' ? 0.74 : kind === 'stab' ? 0.68 : 0.58, reach, 0.5);
  // La víctima mira al culpable (de frente) o hacia donde cayó (por la espalda).
  const faceV = back ? Math.atan2(fall.x, fall.z) : yawTo(V, A);

  const minutes = crimeMinutes(c);
  const clock: ReconScript['clock'] = [];
  const beats: ReconScript['beats'] = [];
  const door: ReconScript['door'] = [{ t: 0, open: 0 }];
  const shots: Shot[] = [];
  const beat = (t: number, k: Beat) => beats.push({ t: +t.toFixed(3), k });
  const openDoor = (t: number) => D.leaf && door.push({ t: +t.toFixed(3), open: 0 }, { t: +(t + 0.7).toFixed(3), open: 1 });
  const closeDoor = (t: number) => D.leaf && door.push({ t: +t.toFixed(3), open: 1 }, { t: +(t + 0.8).toFixed(3), open: 0 });

  // ---- Cámara: la esquina abierta de la habitación (sin paredes delante ni a la derecha), a la altura de los ojos.
  const h = geo.half;
  const eye = geo.kind === 'elevator' ? 1.6 : 1.7;
  const wide: V3 = [h + 0.9, eye + 0.15, h + 1.1];
  const clampCam = (p: Pt, y: number): V3 => [Math.max(-h + 0.35, Math.min(h + 1.4, p.x)), y, Math.max(-h + 0.35, Math.min(h + 1.4, p.z))];

  // ---- Los dos maniquíes.
  let victim: Track;
  const culprit = new Track(outside, yawTo(outside, inDoor), 'stand', 0);
  let tStrike = 0;

  if (kind === 'smother') {
    // Dormía: la víctima ya está tumbada donde se encontró.
    victim = new Track(geo.body, geo.body.rot, 'lie');
    beat(0, 'establish');
    shots.push({ t: 0, pos: wide, at: [geo.body.x, 0.3, geo.body.z] });
    culprit.hold(pace.establish);
    beat(culprit.t, 'enter');
    openDoor(culprit.t - 0.3);
    shots.push({ t: culprit.t, pos: wide, at: [D.x, 1.1, D.z] });
    const side = fV.with(geo.body, 0.55).near(add(geo.head, { x: -fall.z, z: fall.x }, 0.55), 0.8);
    culprit.walk([outside, ...floor0.with(geo.body, 0.5).path(inDoor, side)], SNEAK, 'sneak');
    beat(culprit.t, 'approach');
    shots.push({ t: culprit.t - 1, pos: wide, at: { follow: 'culprit', y: 1.1 } });
    culprit.turn(geo.head, 'crouch', 0.6).hold(1.2);
    tStrike = culprit.t;
    A = culprit.p;
  } else if (kind === 'poison' || kind === 'absent') {
    // El culpable no está cuando muere: entra, deja el veneno (o tapa la chimenea, cierra el gas…) y se va.
    const fl = floor0.with(V, 0.3);
    const b = away ?? { p: V, yaw: faceV };
    victim = new Track(b.p, b.yaw, 'busy');
    wander(victim, pace.establish - 0.3);
    beat(0, 'establish');
    shots.push({ t: 0, pos: wide, at: [b.p.x, 1.1, b.p.z] });
    culprit.hold(pace.establish);
    beat(culprit.t, 'enter');
    openDoor(culprit.t - 0.3);
    shots.push({ t: culprit.t, pos: wide, at: [D.x, 1.1, D.z], cut: true });
    if (kind === 'poison') {
      // Se acerca, charlan, le da la copa (o el café, la infusión, las uvas…) y se va.
      const flv = fl.with(b.p, 0.6);
      const meet = flv.near(add(b.p, unit(b.p, inDoor), 0.75), 0.8);
      victim.t = culprit.t + 0.6;
      victim.turn(inDoor, 'stand');
      culprit.walk([outside, ...flv.path(inDoor, meet)], WALK);
      beat(culprit.t, 'approach');
      shots.push({ t: culprit.t - 1.2, pos: wide, at: { follow: 'culprit', y: 1.2 } });
      victim.t = culprit.t;
      victim.turn(meet, 'talk', 0.3);
      culprit.turn(b.p, 'talk', 0.3).hold(pace.confront * 0.7);
      beat(culprit.t - pace.confront * 0.7, 'confront');
      const mid = { x: (b.p.x + meet.x) / 2, z: (b.p.z + meet.z) / 2 };
      shots.push(twoShot(geo, culprit.t - pace.confront * 0.7, b.p, meet, mid, clampCam));
      culprit.set('give').hold(1.1);
      victim.t = culprit.t;
      culprit.set('stand');
      const away = flv.path(meet, inDoor);
      culprit.walk([...away, outside], WALK);
      beat(culprit.t - dist(inDoor, outside) / WALK, 'exit');
      closeDoor(culprit.t);
      victim.set('stand').hold(0.6);
      shots.push({ t: victim.t, pos: wide, at: { follow: 'victim', y: 1.2 } });
      victim.set('drink').hold(1.6);
      victim.set('stand').hold(0.5);
    } else {
      // A lo suyo junto a un mueble cerca de la puerta (el gas, la chimenea, el material…), sin que le vean.
      const fb = fl.with(b.p, 0.7);
      const t0 = busySpot(inDoor, fb) ?? { p: fb.near(add(inDoor, inward, 0.6)), yaw: Math.atan2(inward.x, inward.z) };
      culprit.walk([outside, ...fb.path(inDoor, t0.p)], SNEAK, 'sneak');
      beat(culprit.t, 'approach');
      shots.push({ t: culprit.t - 1, pos: wide, at: { follow: 'culprit', y: 1.0 } });
      culprit.set('crouch', t0.yaw).hold(1.8);
      culprit.set('stand');
      culprit.walk([...fb.path(t0.p, inDoor), outside], SNEAK, 'sneak');
      beat(culprit.t, 'exit');
      closeDoor(culprit.t);
      victim.t = culprit.t + 1.2;
      shots.push({ t: victim.t, pos: wide, at: { follow: 'victim', y: 1.1 } });
    }
    // Se encuentra mal y da unos pasos hasta donde cayó.
    victim.set('stand');
    const steps = floor0.path(victim.p, V);
    victim.walk(steps, STAGGER, 'stagger', 'stagger');
    victim.hold(0.6);
    tStrike = victim.t;
  } else {
    // Golpe, puñalada, disparo, estrangulamiento o empujón: el culpable entra y va a por la víctima. De frente,
    // la víctima estaba a lo suyo junto a un mueble y luego fue hasta donde pasó todo, como quien espera a alguien.
    const startB = back ? { p: V, yaw: faceV } : (busySpot(V, floor0) ?? { p: V, yaw: faceV });
    // De rodillas si la sangre dice que la herida estaba baja (agachado a lo suyo, o derribado en el forcejeo).
    victim = new Track(startB.p, startB.yaw, back && vPose === 'kneel' ? 'kneel' : 'busy');
    beat(0, 'establish');
    shots.push({ t: 0, pos: wide, at: [startB.p.x, 1.1, startB.p.z] });
    let tIn = pace.establish;
    if (dist(startB.p, V) > 0.05) {
      const steps = floor0.path(startB.p, V);
      let len = 0;
      for (let i = 1; i < steps.length; i++) len += dist(steps[i - 1], steps[i]);
      const leave = Math.max(1.2, pace.establish - len / (WALK * 0.85) - 0.8);
      wander(victim, leave);
      victim.t = Math.max(victim.t, leave);
      victim.set('stand');
      victim.walk(steps, WALK * 0.85);
      victim.turn(inDoor, 'stand', 0.5);
      tIn = Math.max(tIn, victim.t + 0.3);
    } else wander(victim, pace.establish - 0.3);
    culprit.hold(tIn);
    beat(culprit.t, 'enter');
    openDoor(culprit.t - 0.3);
    shots.push({ t: culprit.t, pos: wide, at: [D.x, 1.1, D.z], cut: true });
    const speed = back ? SNEAK : WALK;
    const tEnter = culprit.t;
    culprit.walk([outside, ...fV.path(inDoor, A)], speed, back ? 'sneak' : 'walk');
    beat(tEnter + dist(outside, inDoor) / speed, 'approach');
    shots.push({ t: tEnter + 0.8, pos: wide, at: { follow: 'culprit', y: 1.15 } });
    if (!back) {
      // Le oye entrar, se vuelve hacia la puerta y, cuando llega, se encaran.
      victim.t = Math.max(victim.t, tEnter + 0.7);
      victim.turn(inDoor, 'stand', 0.5);
      victim.t = Math.max(victim.t, culprit.t);
      victim.turn(A, 'talk', 0.35);
      culprit.t = Math.max(culprit.t, victim.t - 0.35);
      culprit.turn(V, kind === 'shot' ? 'stand' : 'talk', 0.35);
      const tc = Math.max(victim.t, culprit.t);
      victim.t = culprit.t = tc;
      beat(tc, 'confront');
      shots.push(twoShot(geo, tc, V, A, { x: (V.x + A.x) / 2, z: (V.z + A.z) / 2 }, clampCam));
      victim.hold(pace.confront);
      culprit.hold(pace.confront);
    } else {
      victim.t = culprit.t;
      culprit.turn(V, 'stand', 0.35).hold(Math.min(1.2, pace.confront * 0.5));
      beat(culprit.t - 0.8, 'confront');
      shots.push(twoShot(geo, culprit.t - 0.8, V, A, { x: (V.x + A.x) / 2, z: (V.z + A.z) / 2 }, clampCam));
    }
    // El ataque, hasta justo antes del golpe.
    const t = Math.max(victim.t, culprit.t);
    victim.t = culprit.t = t;
    // El tirador, como dicen las trayectorias: de pie, de rodillas o agachado casi en el suelo.
    const sp = kind === 'shot' ? geo.shooter?.posture : undefined;
    const act: Pose = kind === 'blow' ? 'raise' : kind === 'stab' ? 'lunge' : kind === 'shot' ? (sp === 'low' ? 'aimKneel' : sp === 'floor' ? 'aimLow' : 'aim') : 'grab';
    if (sp === 'low') culprit.set('kneel').hold(0.5);
    if (sp === 'floor') culprit.set('crouch').hold(0.6);
    culprit.set(act, yawTo(A, V)).hold(0.9);
    if (!back) victim.set(vPose === 'kneel' ? 'kneel' : kind === 'push' || kind === 'strangle' ? 'grab' : 'recoil', yawTo(V, A));
    // Con el lazo por detrás, se lleva las manos al cuello.
    else if (kind === 'strangle') victim.set('grab');
    victim.t = culprit.t;
    tStrike = culprit.t;
  }

  // ---- Fundido a negro con el golpe: se ve llegar y la imagen se va mientras la víctima se dobla. Al volver, está
  // donde se encontró.
  beat(tStrike - 0.6, 'strike');
  const fade = { out: +(tStrike - 0.05).toFixed(3), black: +(tStrike - 0.05 + FADE_OUT).toFixed(3), in: 0, clear: 0 };
  fade.in = +(fade.black + BLACK).toFixed(3);
  fade.clear = +(fade.in + FADE_IN).toFixed(3);
  // Quietos hasta el negro (nada se mueve a oscuras) y, entonces, la víctima donde se encontró.
  victim.t = Math.max(victim.t, fade.black - 0.01);
  victim.set(victim.pose);
  victim.t = fade.black;
  victim.set('lie', geo.body.rot, { x: geo.body.x, z: geo.body.z });
  const present = !(kind === 'poison' || kind === 'absent');
  culprit.t = Math.max(culprit.t, fade.black - 0.01);
  culprit.set(culprit.pose);
  culprit.t = Math.max(culprit.t, fade.black);
  if (present) {
    // A oscuras se aparta un paso si el cuerpo ha caído hacia él.
    A = fBody.near(A, 1.2);
    culprit.set('stand', yawTo(A, geo.body), A);
  }
  beat(fade.in, 'after');
  // Desde arriba, sobre el cuerpo.
  const bodyPts: V3[] = [
    [geo.body.x, 0.25, geo.body.z],
    [geo.head.x, 0.2, geo.head.z],
    [geo.feet.x, 0.15, geo.feet.z],
  ];
  const toCorner = unit({ x: 0, z: 0 }, { x: h, z: h });
  // (sin el culpable pegado a la cámara)
  const aboveC = [0, 0.7, -0.7, 1.4, -1.4, 2.4, -2.4, Math.PI].map((a) => clampCam(add(geo.body, turn(toCorner, a), 1.1), Math.min(geo.wallH + 0.6, 2.9)));
  const byA = (c: V3) => !present || Math.hypot(c[0] - A.x, c[2] - A.z) >= 1;
  const above = pickCam(geo, [...aboveC.filter(byA), ...aboveC.filter((c) => !byA(c))], bodyPts);
  shots.push({ t: fade.black, pos: above, at: [geo.body.x, 0.2, geo.body.z], cut: true });

  // ---- Las pruebas, una a una, junto a su marcador.
  const tents = [...geo.tents].sort((a, b) => a.n - b.n);
  const drops: ReconScript['drops'] = [];
  let td = fade.clear + 0.5;
  beat(td, 'evidence');
  for (const tn of tents) {
    const it = items[tn.n - 1];
    drops.push({ t: +td.toFixed(3), n: tn.n, ...(it ? { label: it.label, emoji: it.emoji } : {}) });
    td += pace.drop;
  }
  // La cámara rodea el cuerpo despacio mientras caen.
  // (desde donde ningún mueble tape el cuerpo: primero hacia la esquina abierta)
  let R = Math.min(2.3, geo.half + 0.6);
  let a0 = Math.PI / 4;
  const orbitAt = (a: number, k: number): V3 => {
    const b = a + (k - 0.5) * 0.9;
    return clampCam({ x: geo.body.x + Math.sin(b) * R, z: geo.body.z + Math.cos(b) * R }, Math.min(geo.wallH + 0.3, 2.5));
  };
  {
    let best = Infinity;
    let bestR = R;
    search: for (const r of [R, 1.6]) {
      R = r;
      for (const a of [0, 0.6, -0.6, 1.2, -1.2, 1.8, -1.8, 2.6, -2.6].map((d) => Math.PI / 4 + d)) {
        let sc = 0;
        for (const k of [0, 0.5, 1]) for (const p of bodyPts) if (hidden(geo, orbitAt(a, k), p)) sc++;
        if (sc < best) {
          best = sc;
          a0 = a;
          bestR = r;
        }
        if (!sc) break search;
      }
    }
    R = bestR;
  }
  const orbit = (k: number): V3 => orbitAt(a0, k);
  shots.push({ t: fade.clear + 0.3, pos: orbit(0), at: [geo.body.x, 0.25, geo.body.z] });
  shots.push({ t: td, pos: orbit(1), at: [geo.body.x, 0.25, geo.body.z] });

  // ---- El culpable se va (si sigue ahí) mientras caen las pruebas: por la puerta o, sin ella, por donde no
  // tenga que pasar por encima del cuerpo.
  let exit = D;
  if (present) {
    culprit.t = Math.max(culprit.t, fade.clear + 0.8);
    const ex = exitFrom(A);
    const out = ex?.path ?? fUpper.path(A, inDoor);
    const outDoor = ex?.inn ?? inDoor;
    exit = ex?.d ?? D;
    const gone = add(exit, { x: exit.nx, z: exit.nz }, -outOf(exit));
    culprit.walk([...out, gone], WALK);
    beat(culprit.t - dist(outDoor, gone) / WALK, 'exit');
    closeDoor(culprit.t);
  }
  const tEnd = Math.max(td, culprit.t + (D.leaf ? 0.8 : 0)) + pace.end;
  beat(tEnd - pace.end, 'end');
  // Al final, de lejos: toda la habitación con los marcadores.
  shots.push({ t: tEnd - pace.end, pos: [h * 0.4, geo.wallH + 1.9, h + 1.9], at: [0, 0, 0] });
  shots.push({ t: tEnd, pos: [h * 0.3, geo.wallH + 2.3, h + 2.2], at: [0, 0, 0] });

  // ---- El reloj: unos minutos antes al entrar y la hora del crimen en el golpe.
  if (minutes !== undefined) {
    const before = kind === 'absent' ? 25 : kind === 'poison' ? 15 : 4;
    clock.push({ t: 0, min: minutes - before - 1 });
    clock.push({ t: tStrike, min: minutes });
    clock.push({ t: tEnd, min: minutes + 2 });
  }

  // ---- La espera larga, en planos de unos ocho segundos: el general y, entre medias, la víctima de cerca.
  const waits: Shot[] = [];
  const tEnter = beats.find((b) => b.k === 'enter')!.t;
  const parts = tEnter > 12 ? Math.round(tEnter / 8) : 0;
  const from = shots[0].at;
  for (let k = 1; k < parts; k++) {
    const t0 = (tEnter * k) / parts;
    const t1 = (tEnter * (k + 1)) / parts;
    if (k % 2 === 0) {
      shots.push({ t: t0, pos: wide, at: kind !== 'smother' ? { follow: 'victim', y: 1.1 } : k % 4 === 2 ? [D.x, 1.1, D.z] : from, cut: true });
      continue;
    }
    const see: Pt[] = [];
    for (let t = t0; t <= t1; t += 0.5) see.push(kind === 'smother' ? geo.body : actorAt(victim.keys, t));
    const mid = see[Math.floor(see.length / 2)];
    const y = kind === 'smother' ? 0.4 : 1.15;
    const cands: V3[] = [];
    for (const cy of [1.5, 1.9]) for (const r of [2, 1.7, 2.4]) for (const a of [0.2, -0.5, 0.9, -1.1, 1.6, -1.8, 2.4]) cands.push(clampCam(add(mid, turn(unit({ x: 0, z: 0 }, { x: h, z: h }), k % 4 === 1 ? a : -a), r), cy));
    const pos = pickCam(
      geo,
      cands,
      see.map((p): V3 => [p.x, y, p.z]),
      (q) => (see.some((p) => Math.hypot(p.x - q[0], p.z - q[2]) < 1.15) ? 6 : 0) + 2 * crowd(geo, q, mid),
    );
    const at: Shot['at'] = kind === 'smother' ? [geo.body.x, y, geo.body.z] : { follow: 'victim', y };
    // Se acerca despacio.
    const near = add({ x: pos[0], z: pos[2] }, unit({ x: pos[0], z: pos[2] }, mid), 0.3);
    waits.push({ t: t0, pos, at, cut: true }, { t: t1 - 0.02, pos: [near.x, pos[1] - 0.05, near.z], at });
  }
  if (parts > 1) for (const sh of shots) if (Math.abs(sh.t - tEnter) < 0.01) sh.cut = true;

  victim.t = Math.max(victim.t, tEnd);
  victim.set(victim.pose);
  culprit.t = Math.max(culprit.t, tEnd);
  culprit.set(culprit.pose);
  // El plano general, desde donde se vea a los dos mientras dura (y la puerta), sin un mueble delante.
  {
    const tWide = Math.min(...shots.filter((sh) => sh.pos !== wide).map((sh) => sh.t), tEnd);
    const tg: V3[] = [[D.x, 1.1, D.z]];
    for (let t = 0; t <= tWide; t += 0.5)
      for (const k of [victim.keys, culprit.keys]) {
        const a = actorAt(k, t);
        if (Math.abs(a.x) < h && Math.abs(a.z) < h) tg.push([a.x, a.pose === 'lie' ? 0.3 : 1.15, a.z]);
      }
    // (y que nadie pase pegado a la cámara)
    const cands = wideCands(geo, eye);
    const near = (c: V3) => tg.some((p) => Math.hypot(p[0] - c[0], p[1] - c[1], p[2] - c[2]) < 1.3);
    // (ni un mueble alto pegado a la cámara llenando medio encuadre, una estantería vista de canto o de espaldas,
    // hacia donde mira de verdad cada plano general mientras dura: la puerta, la víctima, el culpable al andar)
    const looks: Pt[] = [];
    const order = [...shots].sort((a, b) => a.t - b.t);
    order.forEach((sh, i) => {
      if (sh.pos !== wide) return;
      const t1 = Math.min(order[i + 1]?.t ?? tEnd, tEnd);
      for (let t = sh.t; t <= Math.max(sh.t, t1); t += 0.5) {
        const at = sh.at;
        looks.push(Array.isArray(at) ? { x: at[0], z: at[2] } : actorAt(at.follow === 'victim' ? victim.keys : culprit.keys, t));
      }
    });
    // (y que un mueble no tape medio cuerpo: la línea al centro de un maniquí puede pasar rozando la esquina; lo
    // que haya a menos de 60 cm del maniquí, la pared o el mueble junto al que está, no le tapa)
    const edges = (c: V3) => {
      let n = 0;
      for (const p of tg.slice(1)) {
        if (p[1] < 1) continue;
        const dx = p[0] - c[0];
        const dz = p[2] - c[2];
        const l = Math.hypot(dx, dz) || 1;
        for (const s of [-0.2, 0.2]) if (hidden(geo, c, [p[0] - (dz / l) * s, p[1], p[2] + (dx / l) * s], 0.6)) n += 0.25;
      }
      return n;
    };
    const w = pickCam(geo, [...cands.filter((c) => !near(c)), ...cands.filter(near)], tg, (c) => {
      const k = Math.max(0, ...looks.map((l) => crowd(geo, c, l)));
      return (k > 0.15 ? 2.5 * k : 0) + edges(c);
    });
    for (const sh of shots) if (sh.pos === wide) sh.pos = w;
    shots.push(...waits);
  }
  for (const sh of shots) sh.t = Math.min(+tEnd.toFixed(3), +sh.t.toFixed(3));
  shots.sort((a, b) => a.t - b.t);
  // Si al ir de un plano al siguiente la cámara atravesaría un mueble o una pared, o pasaría rozando a un maniquí
  // (el ascensor es pequeño), mejor un corte.
  const brushes = (a: Shot, b: Shot) => {
    for (let t = a.t; t <= b.t; t += 0.2) {
      const u = (t - a.t) / Math.max(1e-6, b.t - a.t);
      const k = u * u * (3 - 2 * u);
      const p = [0, 1, 2].map((i) => a.pos[i] + (b.pos[i] - a.pos[i]) * k);
      if (p[1] > 2.1) continue;
      for (const keys of [victim.keys, culprit.keys]) {
        const m = actorAt(keys, t);
        if (Math.hypot(m.x - p[0], m.z - p[2]) < 0.9) return true;
      }
    }
    return false;
  };
  for (let i = 1; i < shots.length; i++) if (!shots[i].cut && (camPathBlocked(geo, shots[i - 1].pos, shots[i].pos) || brushes(shots[i - 1], shots[i]))) shots[i].cut = true;
  return {
    attack,
    entry: D,
    exit,
    duration: +tEnd.toFixed(3),
    strike: +tStrike.toFixed(3),
    ...(kind === 'strangle' && corded(c) ? { cord: true } : {}),
    victim: victim.keys,
    culprit: culprit.keys,
    door: door.sort((a, b) => a.t - b.t),
    fade,
    drops,
    shots,
    clock,
    beats: beats.sort((a, b) => a.t - b.t),
  };
}

/**
 * Por dónde entra el culpable. Con puerta, por ella; sin puerta (el lado abierto de la maqueta, delante y a la
 * derecha), por el sitio más cercano al centro de delante que no pase rozando a la víctima.
 */
function openings(geo: ReconGeo): RoomDoor[] {
  if (geo.door.leaf) return [geo.door];
  const h = geo.half;
  const cands: RoomDoor[] = [];
  for (const u of [0, -0.5, 0.5, -0.9, 0.9, -1.2, 1.2]) {
    if (Math.abs(u) > h - 0.45) continue;
    cands.push({ x: u, z: h, nx: 0, nz: -1, leaf: false });
    if (geo.kind === 'room') cands.push({ x: h, z: u, nx: -1, nz: 0, leaf: false });
  }
  return cands;
}

function entryOf(geo: ReconGeo, floor0: Floor, v: Pt): RoomDoor {
  if (geo.door.leaf) return geo.door;
  const cands = openings(geo);
  const segDist = (a: Pt, b: Pt, p: Pt) => {
    const l2 = (b.x - a.x) ** 2 + (b.z - a.z) ** 2 || 1;
    const k = Math.max(0, Math.min(1, ((p.x - a.x) * (b.x - a.x) + (p.z - a.z) * (b.z - a.z)) / l2));
    return Math.hypot(a.x + (b.x - a.x) * k - p.x, a.z + (b.z - a.z) * k - p.z);
  };
  for (const d of cands) {
    const out = add(d, { x: d.nx, z: d.nz }, -0.75);
    const inn = add(d, { x: d.nx, z: d.nz }, 0.55);
    if (floor0.through(d, inn) && segDist(out, inn, v) > 0.7) return d;
  }
  return geo.door;
}

/**
 * Dónde estaba el culpable: delante de la víctima (cae hacia atrás, lejos de él; por la espalda, cae de bruces y
 * él queda detrás), a la distancia que toca (la del disparo según la autopsia, o el brazo), sin muebles en medio y
 * con un camino desde la puerta; si no cabe, lo más parecido.
 */
function lineOfFire(floor0: Floor, fV: Floor, V: Pt, dir: Pt, want: number, reach: (p: Pt) => boolean, min = 0.6): Pt {
  const cands: { p: Pt; s: number }[] = [];
  const clear = floor0.tight(0.08);
  for (let d = Math.max(min, want + 0.2); d >= min - 1e-6; d -= 0.05)
    for (let k = -22; k <= 22; k++) {
      // De cara a donde cayó o, si por ahí no se llega, desde otro lado.
      const a = k * 0.14;
      const u = { x: dir.x * Math.cos(a) - dir.z * Math.sin(a), z: dir.x * Math.sin(a) + dir.z * Math.cos(a) };
      const p = add(V, u, d);
      if (!fV.free(p) || !clear.sees(p, V)) continue;
      cands.push({ p, s: Math.abs(d - want) + Math.abs(a) * 0.6 });
    }
  cands.sort((a, b) => a.s - b.s);
  return cands.find((c) => reach(c.p))?.p ?? cands[0]?.p ?? fV.near(add(V, dir, want));
}

/** Plano de los dos, de lado: desde la perpendicular a la línea que los une, hacia el lado abierto (o desde
 *  donde ningún mueble los tape). */
function twoShot(geo: ReconGeo, t: number, V: Pt, A: Pt, mid: Pt, clampCam: (p: Pt, y: number) => V3): Shot {
  const d = unit(A, V);
  let side = { x: -d.z, z: d.x };
  if (side.x + side.z < 0) side = { x: -side.x, z: -side.z };
  const cands: V3[] = [];
  for (const s of [side, { x: -side.x, z: -side.z }])
    for (const y of [1.45, 1.95])
      for (const a of [0, 0.45, -0.45, 0.9, -0.9]) for (const r of [1.7, 2.1, 1.4]) cands.push(clampCam(add(mid, turn(s, a), r), y));
  const at: V3 = [mid.x, TWO_AT, mid.z];
  const pos = pickCam(
    geo,
    cands,
    [
      [V.x, 1.3, V.z],
      [A.x, 1.3, A.z],
      [V.x, 0.7, V.z],
      [A.x, 0.7, A.z],
    ],
    (c) => {
      // Que uno no tape al otro: si el de delante queda casi en la línea de la cámara al de detrás, este no se
      // ve (cuenta como dos puntos tapados, o uno si solo lo tapa a medias).
      const cv = { x: V.x - c[0], z: V.z - c[2] };
      const ca = { x: A.x - c[0], z: A.z - c[2] };
      const [near, far] = Math.hypot(cv.x, cv.z) < Math.hypot(ca.x, ca.z) ? [cv, ca] : [ca, cv];
      const lf = Math.hypot(far.x, far.z) || 1;
      const along = (near.x * far.x + near.z * far.z) / lf;
      const across = Math.abs(near.x * far.z - near.z * far.x) / lf;
      // Y que quepan las dos cabezas (y los dos cuerpos a lo ancho): de cerca, la del que está más cerca se sale.
      const out = framed(c, at, [V.x, 1.85, V.z]) + framed(c, at, [A.x, 1.85, A.z]) + framed(c, at, [V.x, 0.9, V.z]) + framed(c, at, [A.x, 0.9, A.z]);
      const cover = along <= 0 ? 0 : across < 0.3 ? 2 : across < 0.45 ? 1 : 0;
      return cover + 1.5 * out;
    },
  );
  return { t, pos, at };
}

/** Altura a la que mira el plano de los dos: el cuello, para que las cabezas no se salgan por arriba. */
const TWO_AT = 1.3;
/** El objetivo de la reconstrucción: 42° en vertical, en pantallas de 16:9 (tele y móvil). */
const HALF_V = Math.tan((21 * Math.PI) / 180);
const HALF_H = HALF_V * (16 / 9);
/**
 * En la tele, lo que mira la cámara queda a esta altura de la imagen (desde arriba) para que los subtítulos de
 * abajo no tapen lo que pasa. Por encima del centro cabe menos: los planos se eligen para que quepa en los dos.
 */
export const TV_LIFT = 0.375;
const TOP_V = 2 * TV_LIFT * HALF_V;

/** ¿Se sale `q` del encuadre de la cámara en `cam` mirando a `at`? (1 si se sale, con un poco de margen). */
export function framed(cam: V3, at: V3, q: V3): number {
  const f = [at[0] - cam[0], at[1] - cam[1], at[2] - cam[2]];
  const lf = Math.hypot(f[0], f[1], f[2]) || 1;
  const fw = f.map((v) => v / lf);
  // derecha = adelante × arriba; arriba de la cámara = derecha × adelante
  const r = [-fw[2], 0, fw[0]];
  const lr = Math.hypot(r[0], r[2]) || 1;
  const rw = [r[0] / lr, 0, r[2] / lr];
  const uw = [rw[1] * fw[2] - rw[2] * fw[1], rw[2] * fw[0] - rw[0] * fw[2], rw[0] * fw[1] - rw[1] * fw[0]];
  const v = [q[0] - cam[0], q[1] - cam[1], q[2] - cam[2]];
  const z = v[0] * fw[0] + v[1] * fw[1] + v[2] * fw[2];
  if (z <= 0.05) return 1;
  const x = (v[0] * rw[0] + v[2] * rw[2]) / z;
  const y = (v[0] * uw[0] + v[1] * uw[1] + v[2] * uw[2]) / z;
  return Math.abs(x) > HALF_H * 0.92 || y > TOP_V * 0.92 || y < -HALF_V * 0.9 ? 1 : 0;
}

type V3 = [number, number, number];
const turn = (d: Pt, a: number): Pt => ({ x: d.x * Math.cos(a) - d.z * Math.sin(a), z: d.x * Math.sin(a) + d.z * Math.cos(a) });

/**
 * ¿Tapa algo la línea de la cámara a ese punto: un mueble (hasta su altura) o una pared de las que se levantan
 * (la del fondo, la de la izquierda y, en el ascensor, también la de la derecha)? Los últimos `keep` metros (30 cm)
 * no cuentan: es lo que se mira (la víctima puede estar pegada a la mesa).
 */
export function hidden(geo: ReconGeo, cam: V3, at: V3, keep = 0.3): boolean {
  const h = geo.half;
  const inner = h - WALL_T;
  const dx = at[0] - cam[0];
  const dy = at[1] - cam[1];
  const dz = at[2] - cam[2];
  const len = Math.hypot(dx, dy, dz);
  if (len < 0.35) return false;
  const stop = 1 - keep / len;
  const n = Math.ceil(len / 0.05);
  for (let i = 0; i <= n; i++) {
    const u = (i / n) * stop;
    const x = cam[0] + dx * u;
    const y = cam[1] + dy * u;
    const z = cam[2] + dz * u;
    if (y < 0) return true;
    if (y < geo.wallH && Math.abs(x) <= h && Math.abs(z) <= h && (x < -inner || z < -inner || (geo.kind === 'elevator' && x > inner))) return true;
    for (const p of solids(geo)) {
      const [x0, x1, z0, z1] = p.rect;
      if (y < p.h && x > x0 + 0.03 && x < x1 - 0.03 && z > z0 + 0.03 && z < z1 - 0.03) return true;
    }
  }
  return false;
}

/** Todo lo que tapa o estorba a la cámara: los muebles y lo demás que hay en el suelo. */
const solids = (geo: ReconGeo): ({ rect: Rect; h: number } | ReconGeo['props'][number])[] => (geo.blocks ? [...geo.props, ...geo.blocks] : geo.props);

/** La cámara, metida en un mueble o pegada a él (o a una pared): se vería de cerca, como un tablón. */
function camTooClose(geo: ReconGeo, x: number, y: number, z: number): boolean {
  const h = geo.half;
  const inner = h - WALL_T;
  if (y < geo.wallH && Math.abs(x) <= h && Math.abs(z) <= h && (x < -inner + 0.25 || z < -inner + 0.25 || (geo.kind === 'elevator' && x > inner - 0.25))) return true;
  for (const p of solids(geo)) {
    const [x0, x1, z0, z1] = p.rect;
    if (y < p.h + 0.25 && Math.hypot(Math.max(x0 - x, 0, x - x1), Math.max(z0 - z, 0, z - z1)) < 0.4) return true;
  }
  return false;
}

/** ¿Pasa la cámara, al moverse de `a` a `b`, por dentro o muy cerca de un mueble o de una pared? */
export function camPathBlocked(geo: ReconGeo, a: V3, b: V3): boolean {
  const n = Math.max(2, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) / 0.1));
  for (let i = 0; i <= n; i++) {
    const u = i / n;
    if (camTooClose(geo, a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, a[2] + (b[2] - a[2]) * u)) return true;
  }
  return false;
}

/**
 * Cuánto del encuadre (de 0 a 1, a lo ancho) llena un mueble alto que está mucho más cerca de la cámara que lo que
 * se mira, mirando hacia `look`, o que se ve de canto o de espaldas aunque esté junto a lo que se mira: es un
 * tablón liso que tapa media pantalla (una estantería vista de frente, con sus libros, es parte de la habitación).
 */
export function crowd(geo: ReconGeo, cam: V3, look: Pt): number {
  const half = (32 * Math.PI) / 180;
  const ax = Math.atan2(look.x - cam[0], look.z - cam[2]);
  const far = Math.hypot(look.x - cam[0], look.z - cam[2]);
  let cover = 0;
  for (const p of solids(geo)) {
    if (p.h < 1.2) continue;
    const [x0, x1, z0, z1] = p.rect;
    const close = Math.hypot(Math.max(x0 - cam[0], 0, cam[0] - x1), Math.max(z0 - cam[2], 0, cam[2] - z1)) <= far * 0.6;
    // (de espaldas o de canto: la cámara, a más de 70° de hacia donde mira su frente)
    let back = false;
    if ('rot' in p) {
      const dx = cam[0] - p.x;
      const dz = cam[2] - p.z;
      back = (dx * Math.sin(p.rot) + dz * Math.cos(p.rot)) / (Math.hypot(dx, dz) || 1) < 0.34;
    }
    if (!close && !back) continue;
    let lo = Infinity;
    let hi = -Infinity;
    for (const [x, z] of [
      [x0, z0],
      [x0, z1],
      [x1, z0],
      [x1, z1],
    ]) {
      const a = Math.atan2(x - cam[0], z - cam[2]) - ax;
      const d = Math.atan2(Math.sin(a), Math.cos(a));
      lo = Math.min(lo, d);
      hi = Math.max(hi, d);
    }
    // Detrás de la cámara (o la cámara dentro), no cuenta.
    if (hi - lo > Math.PI || Math.min(Math.abs(lo), Math.abs(hi)) > Math.PI / 2) continue;
    // Si la cámara queda por encima, se ve desde arriba y tapa menos.
    const w = p.h >= cam[1] - 0.2 ? 1 : 0.5;
    cover += (w * Math.max(0, Math.min(hi, half) - Math.max(lo, -half))) / (2 * half);
  }
  return Math.min(1, cover);
}

/** El sitio para la cámara: de los candidatos (por orden de preferencia), el primero que menos puntos tapa (y
 *  nunca pegado a un mueble si hay otro sitio). */
function pickCam(geo: ReconGeo, cands: V3[], targets: V3[], extra?: (c: V3) => number): V3 {
  let best = cands[0];
  let bs = Infinity;
  for (const c of cands) {
    let sc = (camTooClose(geo, c[0], c[1], c[2]) ? 100 : 0) + (extra ? extra(c) : 0);
    for (const t of targets) if (hidden(geo, c, t)) sc++;
    if (sc < bs) {
      bs = sc;
      best = c;
      if (!sc) break;
    }
  }
  return best;
}

/** Los sitios para el plano general, por orden: la esquina abierta y, si un mueble tapa, otros puntos del lado
 *  abierto, a la altura de los ojos y luego más alto (por encima de los muebles). */
function wideCands(geo: ReconGeo, eye: number): V3[] {
  const h = geo.half;
  const xz: [number, number][] =
    geo.kind === 'elevator'
      ? [
          [h + 0.9, h + 1.1],
          [h * 0.5, h + 1.4],
          [0, h + 1.6],
          [-h * 0.5, h + 1.4],
        ]
      : [
          [h + 0.9, h + 1.1],
          [h + 0.3, h + 1.5],
          [h + 1.5, h + 0.3],
          [0, h + 1.6],
          [h + 1.6, 0],
          [-h * 0.5, h + 1.5],
          [h + 1.5, -h * 0.5],
        ];
  return [eye + 0.15, geo.wallH + 0.45].flatMap((y) => xz.map(([x, z]): V3 => [x, y, z]));
}

// ---------------------------------------------------------------- Leer el guion

/** Dónde está y qué hace un maniquí en el instante `t` (entre claves, la posición y la cara se interpolan). */
export function actorAt(keys: Key[], t: number): Key & { moving: boolean } {
  if (t <= keys[0].t) return { ...keys[0], t, moving: false };
  for (let i = 0; i < keys.length - 1; i++) {
    const a = keys[i];
    const b = keys[i + 1];
    if (t >= b.t) continue;
    const u = (t - a.t) / Math.max(1e-6, b.t - a.t);
    const moving = dist(a, b) > 1e-3;
    let dy = b.yaw - a.yaw;
    dy = Math.atan2(Math.sin(dy), Math.cos(dy));
    // Andando mira hacia donde va; quieto, se gira poco a poco.
    const yaw = moving ? yawTo(a, b) : a.pose === 'lie' || b.pose === 'lie' ? b.yaw : a.yaw + dy * u;
    return { t, x: a.x + (b.x - a.x) * u, z: a.z + (b.z - a.z) * u, yaw, pose: a.pose, moving };
  }
  const last = keys[keys.length - 1];
  return { ...last, t, moving: false };
}

/** Lo oscuro que está la escena (0 clara, 1 negra). */
export function fadeAt(f: ReconScript['fade'], t: number): number {
  if (t < f.out || t >= f.clear) return 0;
  if (t < f.black) return (t - f.out) / (f.black - f.out);
  if (t < f.in) return 1;
  return 1 - (t - f.in) / (f.clear - f.in);
}

/** La hora del reloj en `t` (minutos desde medianoche), o undefined si el caso no la sabe. */
export function clockAt(cl: ReconScript['clock'], t: number): number | undefined {
  if (!cl.length) return undefined;
  if (t <= cl[0].t) return cl[0].min;
  for (let i = 0; i < cl.length - 1; i++) if (t < cl[i + 1].t) return Math.floor(cl[i].min + ((cl[i + 1].min - cl[i].min) * (t - cl[i].t)) / (cl[i + 1].t - cl[i].t));
  return cl[cl.length - 1].min;
}
