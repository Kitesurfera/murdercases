// Fase 79: «Prueba y manual». Algunas pruebas llegan cerradas: en un maletín con signos, en una muestra sin revelar o en
// una caja con alarma. Quien lleva la tarea ve el aparato; el manual lo tiene otra persona del equipo. Hay que hablar.
// Sale del id del caso, así que vale para los escritos, los generados y los que vengan. Las reglas cambian en cada caso,
// y tras un fallo el aparato cambia pero el manual no.
import { hashString, rng, type Rng } from './rng.js';
import { ROLE_IDS, type Case, type Player, type RoleId, type RoomState, type Task } from './types.js';

export type DuoKind = 'signs' | 'reagents' | 'wires';
export const DUO_KINDS: DuoKind[] = ['signs', 'reagents', 'wires'];

/** Forzarlo cuesta como estos fallos. */
export const DUO_FORCE = 2;

/** Cómo va el aparato de una tarea. */
export interface DuoState {
  /** Cuándo se tuvo delante por primera vez, y quién. */
  at: number;
  by: string;
  /** Fallos: con cada uno, el aparato se rearma distinto. */
  miss: number;
  /** Cuándo se abrió. */
  ok?: number;
  /** Se forzó sin el manual (cuesta puntos). */
  forced?: true;
}

type C = Pick<Case, 'id' | 'tasks' | 'difficulty' | 'tutorial' | 'express'>;

const rand = (s: string) => rng(hashString(s));

/** Qué aparato protege cada tipo de prueba. */
const FOR: Partial<Record<Task['kind'], DuoKind>> = {
  tox: 'reagents',
  dna: 'reagents',
  fibres: 'reagents',
  prints: 'reagents',
  frames: 'wires',
  pattern: 'wires',
  recover: 'wires',
  exif: 'wires',
  antenna: 'wires',
  enf: 'wires',
  signature: 'signs',
  uvdoc: 'signs',
  typewriter: 'signs',
  printdots: 'signs',
  cipher: 'signs',
  match: 'signs',
  shoe: 'signs',
  toolmark: 'signs',
  microscope: 'signs',
  trajectory: 'signs',
  gunshot: 'signs',
};

const memo = new WeakMap<object, Map<string, DuoKind>>();
/** Las pruebas cerradas de un caso: una en los fáciles y dos (de tipo y rol distintos) en los difíciles. */
export function duosOf(c: C): Map<string, DuoKind> {
  const hit = memo.get(c.tasks);
  if (hit) return hit;
  const out = new Map<string, DuoKind>();
  if (!c.tutorial && !c.express) {
    const all = rand(`duo:${c.id}`).shuffle(c.tasks.filter((t) => FOR[t.kind]));
    const first = all[0];
    if (first) out.set(first.id, FOR[first.kind]!);
    if (first && c.difficulty >= 3) {
      const other = all.find((t) => FOR[t.kind] !== FOR[first.kind] && t.role !== first.role) ?? all.find((t) => FOR[t.kind] !== FOR[first.kind]);
      if (other) out.set(other.id, FOR[other.kind]!);
    }
  }
  memo.set(c.tasks, out);
  return out;
}

/** El aparato que aún cierra esta tarea, o null. Las salas de antes de la fase 79 no tienen ninguno. */
export function duoPending(c: C, s: Pick<RoomState, 'duo' | 'solved'>, task: Task): DuoKind | null {
  if (!s.duo || s.solved[task.id] || s.duo[task.id]?.ok) return null;
  return duosOf(c).get(task.id) ?? null;
}

/** A quién le va cada manual, si puede ser. */
const READER: Record<DuoKind, RoleId> = { signs: 'archivist', reagents: 'forensic', wires: 'analyst' };

/** Quién tiene el manual: alguien que no lleva la tarea. Jugando solo, nadie (el manual sale al lado). */
export function duoReader(players: Player[], task: Task, kind: DuoKind): Player | undefined {
  const holder = players.find((p) => p.roles.includes(task.role));
  const i = ROLE_IDS.indexOf(READER[kind]);
  const order = [...ROLE_IDS.slice(i), ...ROLE_IDS.slice(0, i)];
  for (const r of order) {
    const p = players.find((x) => x.roles.includes(r));
    if (p && p.id !== holder?.id) return p;
  }
  return players.find((p) => p.id !== holder?.id);
}

/** Las cajas que otros tienen delante y cuyo manual me toca leer. */
export function duoForMe(c: C, s: Pick<RoomState, 'duo' | 'solved' | 'players'>, me: string): { task: Task; kind: DuoKind; st: DuoState }[] {
  if (!s.duo) return [];
  return c.tasks.flatMap((task) => {
    const st = s.duo![task.id];
    const kind = st && duoPending(c, s, task);
    return kind && duoReader(s.players, task, kind)?.id === me ? [{ task, kind, st }] : [];
  });
}

/** Tras cada fallo, un aparato que se abre de otra manera (repetir lo mismo a ciegas no vale). */
function rearm<T>(seed: string, miss: number, make: (r: Rng) => T, key: (x: T) => string): T {
  let prev = '';
  for (let i = 0; ; i++) {
    let x = make(rand(`${seed}:${i}`));
    for (let k = 1; k < 60 && key(x) === prev; k++) x = make(rand(`${seed}:${i}:${k}`));
    if (i >= miss) return x;
    prev = key(x);
  }
}

// ——— Los signos ———

/** Signos del cierre: difíciles de nombrar, y varios se parecen entre sí. */
export const SIGNS = [
  'moon', 'moonbar', 'fork', 'forkring', 'snail', 'snailback', 'eye', 'eyeshut', 'glass', 'glassdot', 'antler', 'wave',
  'arrowcup', 'comb', 'drop', 'gate', 'knot', 'fish', 'twins', 'horn', 'ladder', 'crown', 'sprout', 'hook',
] as const;
export type Sign = (typeof SIGNS)[number];
/** Las parejas que se confunden (en los casos fáciles, solo sale uno de cada). */
const TWINS: Sign[] = ['moonbar', 'forkring', 'snailback', 'eyeshut', 'glassdot'];

export interface SignsManual {
  /** Las columnas del manual, de arriba abajo. */
  columns: Sign[][];
}
export function signsManual(c: C): SignsManual {
  const hard = c.difficulty >= 3;
  const pool = SIGNS.filter((x) => hard || !TWINS.includes(x));
  const n = [3, 3, 4, 5][c.difficulty - 1];
  const rows = hard ? 7 : 6;
  for (let k = 0; ; k++) {
    const r = rand(`signs:${c.id}:${k}`);
    const columns = Array.from({ length: n }, () => r.shuffle(pool).slice(0, rows));
    // Cada dos columnas comparten algún signo (hay que mirar los cuatro) pero nunca cuatro.
    const shared = columns.flatMap((a, i) => columns.slice(i + 1).map((b) => a.filter((x) => b.includes(x)).length));
    if (shared.every((x) => x >= 1 && x <= 3)) return { columns };
  }
}
export interface SignsBox {
  /** Los cuatro signos, como están puestos en el maletín. */
  keys: Sign[];
}
const signsColumn = (m: SignsManual, keys: Sign[]) => m.columns.filter((col) => keys.every((k) => col.includes(k)));
export function signsBox(c: C, taskId: string, miss: number): SignsBox {
  const m = signsManual(c);
  const make = (r: Rng): SignsBox => {
    const keys = r.shuffle(r.pick(m.columns)).slice(0, 4);
    // Que no estén ya en orden.
    if (signsAnswer(m, keys).every((k, i) => k === keys[i])) keys.reverse();
    return { keys };
  };
  return rearm(`signs:${c.id}:${taskId}`, miss, make, (x) => signsAnswer(m, x.keys).join());
}
export const signsAnswer = (m: SignsManual, keys: Sign[]): Sign[] => signsColumn(m, keys)[0].filter((x) => keys.includes(x));

// ——— Los reactivos ———

export const TINTS = ['yellow', 'blue', 'pink', 'brown'] as const;
export type Tint = (typeof TINTS)[number];
export const TEXTURES = ['clear', 'cloudy', 'grains', 'foam'] as const;
export type Texture = (typeof TEXTURES)[number];
export interface ReagentsManual {
  bottles: string[];
  textures: Texture[];
  /** Fila: el color; columna: el aspecto. */
  table: Record<Tint, string[]>;
  /** En los difíciles, con la muestra caliente se usa el siguiente de la lista. */
  hot: boolean;
}
/** Caliente, a partir de estos grados. */
export const HOT = 40;
/** En los difíciles, los códigos suenan casi igual. */
const CODES = { easy: ['A-1', 'K-3', 'M-5', 'R-8', 'X-9'], hard: ['B-7', 'D-7', 'P-7', 'T-7', 'V-7'] };
export function reagentsManual(c: C): ReagentsManual {
  const hard = c.difficulty >= 3;
  const r = rand(`reagents:${c.id}`);
  const bottles = hard ? CODES.hard : CODES.easy;
  const textures = TEXTURES.slice(0, hard ? 4 : 3) as Texture[];
  // Repartidos: salen todos los frascos y ninguna fila repite uno.
  const table = Object.fromEntries(TINTS.map((t) => [t, r.shuffle(bottles).slice(0, textures.length)])) as ReagentsManual['table'];
  return { bottles, textures, table, hot: hard };
}
export interface Look {
  tint: Tint;
  texture: Texture;
  temp: number;
}
export interface ReagentsBox {
  /** Los frascos, como están en la gradilla. */
  shelf: string[];
  /** El aspecto de la muestra antes de cada gota. */
  looks: Look[];
}
export function reagentsBox(c: C, taskId: string, miss: number): ReagentsBox {
  const m = reagentsManual(c);
  const steps = [3, 3, 4, 5][c.difficulty - 1];
  const make = (r: Rng): ReagentsBox => {
    const looks: Look[] = [];
    while (looks.length < steps) {
      const hot = m.hot && r.next() < 0.45;
      const x: Look = { tint: r.pick(TINTS), texture: r.pick(m.textures), temp: hot ? r.range(HOT + 6, 68) : r.range(17, m.hot ? 34 : 24) };
      // Cada gota cambia el color, y ningún aspecto se repite.
      if (looks.at(-1)?.tint === x.tint || looks.some((y) => y.tint === x.tint && y.texture === x.texture)) continue;
      looks.push(x);
    }
    // En los difíciles, al menos una caliente.
    if (m.hot && !looks.some((x) => x.temp >= HOT)) looks[1].temp = 52;
    return { shelf: r.shuffle(m.bottles), looks };
  };
  return rearm(`reagents:${c.id}:${taskId}`, miss, make, (x) => reagentFor(m, x.looks[0]));
}
export function reagentFor(m: ReagentsManual, x: Look): string {
  const b = m.table[x.tint][m.textures.indexOf(x.texture)];
  return m.hot && x.temp >= HOT ? m.bottles[(m.bottles.indexOf(b) + 1) % m.bottles.length] : b;
}

// ——— Los cables ———

export const WIRES = ['red', 'blue', 'yellow', 'white', 'black'] as const;
export type Wire = (typeof WIRES)[number];
export type Cond =
  | { t: 'none' | 'one' | 'many' | 'first' | 'last'; w: Wire }
  | { t: 'odd' | 'even' | 'on' | 'off' };
/** Qué cable se corta: por su sitio (0 = el último) o el último de un color. */
export type Cut = { n: 0 | 1 | 2 | 3 } | { w: Wire };
export interface Rule {
  when: Cond[];
  cut: Cut;
}
export interface WiresManual {
  /** Se aplica la primera que se cumple; la última vale siempre. */
  rules: Rule[];
  /** Cuántos cables se cortan (tras el primero, se vuelve a mirar desde el principio). */
  cuts: 1 | 2;
}
export interface WiresBox {
  wires: Wire[];
  serial: string;
  lamp: boolean;
}
type Panel = { wires: Wire[]; odd: boolean; lamp: boolean };
const holds = (p: Panel, q: Cond): boolean => {
  const n = 'w' in q ? p.wires.filter((x) => x === q.w).length : 0;
  switch (q.t) {
    case 'none':
      return n === 0;
    case 'one':
      return n === 1;
    case 'many':
      return n > 1;
    case 'first':
      return p.wires[0] === q.w;
    case 'last':
      return p.wires.at(-1) === q.w;
    case 'odd':
      return p.odd;
    case 'even':
      return !p.odd;
    case 'on':
      return p.lamp;
    case 'off':
      return !p.lamp;
  }
};
const ruleOf = (rules: Rule[], p: Panel) => rules.findIndex((r) => r.when.every((q) => holds(p, q)));
const cutAt = (cut: Cut, wires: Wire[]) => ('w' in cut ? wires.lastIndexOf(cut.w) : cut.n === 0 ? wires.length - 1 : cut.n - 1);
const panel = (r: Rng, n: number): Panel => ({ wires: Array.from({ length: n }, () => r.pick(WIRES)), odd: r.next() < 0.5, lamp: r.next() < 0.5 });
const count = (c: C) => [4, 4, 5, 6][c.difficulty - 1];

const manuals = new Map<string, WiresManual>();
export function wiresManual(c: C): WiresManual {
  const key = `${c.id}:${c.difficulty}`;
  const hit = manuals.get(key);
  if (hit) return hit;
  const hard = c.difficulty >= 3;
  const size = [4, 4, 5, 6][c.difficulty - 1];
  for (let k = 0; ; k++) {
    const r = rand(`wires:${c.id}:${k}`);
    const hues = r.shuffle(WIRES);
    const rules: Rule[] = [];
    for (let i = 0; i < size - 1; i++) {
      const w = hues[i % hues.length];
      const t = r.pick(['none', 'one', 'many', 'first', 'last'] as const);
      const when: Cond[] = [{ t, w }];
      if (hard ? r.next() < 0.6 : i === 1) when.push({ t: r.pick(['odd', 'even', 'on', 'off'] as const) });
      const cut: Cut = (t === 'many' || t === 'one') && r.next() < 0.6 ? { w } : { n: r.pick([0, 1, 2, 3] as const) };
      rules.push({ when, cut });
    }
    rules.push({ when: [], cut: { n: r.pick([0, 1, 2, 3] as const) } });
    // Que ninguna regla sobre: todas tienen que salir de vez en cuando. Y que haya variedad en lo que se corta.
    const seen = rules.map(() => 0);
    for (let j = 0; j < 400; j++) seen[ruleOf(rules, panel(r, count(c)))]++;
    if (seen.some((x) => x < 20) || new Set(rules.map((x) => JSON.stringify(x.cut))).size < 3) continue;
    const m: WiresManual = { rules, cuts: hard ? 2 : 1 };
    if (manuals.size > 200) manuals.clear();
    manuals.set(key, m);
    return m;
  }
}
export function wiresBox(c: C, taskId: string, miss: number): WiresBox {
  const m = wiresManual(c);
  const make = (r: Rng): WiresBox => {
    // Una regla cualquiera, no siempre la primera: se busca un panel al que le toque.
    const want = r.int(m.rules.length);
    let p = panel(r, count(c));
    for (let j = 0; j < 500 && ruleOf(m.rules, p) !== want; j++) p = panel(r, count(c));
    const last = r.pick(p.odd ? [1, 3, 5, 7, 9] : [0, 2, 4, 6, 8]);
    return { wires: p.wires, serial: `${r.pick(['MK', 'RT', 'SV', 'HB'])}-${r.range(100, 999)}${last}`, lamp: p.lamp };
  };
  return rearm(`wires:${c.id}:${taskId}`, miss, make, (x) => String(wiresAnswer(m, x)[0]));
}
/** Los cables que hay que cortar, por su sitio en la caja (desde 0) y en orden. */
export function wiresAnswer(m: WiresManual, b: WiresBox): number[] {
  const left = b.wires.map((w, i) => ({ w, i }));
  const odd = Number(b.serial.at(-1)) % 2 === 1;
  const out: number[] = [];
  for (let k = 0; k < m.cuts; k++) {
    const wires = left.map((x) => x.w);
    const at = cutAt(m.rules[ruleOf(m.rules, { wires, odd, lamp: b.lamp })].cut, wires);
    out.push(left.splice(at, 1)[0].i);
  }
  return out;
}

/** Lo que abre el aparato: los signos, las gotas o los cables, en orden y separados por comas. */
export function duoAnswer(c: C, taskId: string, miss: number): string {
  switch (duosOf(c).get(taskId)) {
    case 'signs':
      return signsAnswer(signsManual(c), signsBox(c, taskId, miss).keys).join();
    case 'reagents': {
      const m = reagentsManual(c);
      return reagentsBox(c, taskId, miss).looks.map((x) => reagentFor(m, x)).join();
    }
    case 'wires':
      return wiresAnswer(wiresManual(c), wiresBox(c, taskId, miss)).join();
    default:
      return '';
  }
}
