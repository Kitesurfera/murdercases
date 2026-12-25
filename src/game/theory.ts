// Fase 65: la recreación que monta el equipo. Con lo que ha averiguado cada rol se reconstruye el crimen pieza a
// pieza (cómo, por dónde le atacaron, en qué postura estaba, desde qué distancia, con qué, cuánto medía y a qué hora) y se ve en 3D.
// Las piezas salen solas de los datos del caso, así que vale para los escritos, los generados y los que vengan.
import { type Attack, type AttackKind, attackOf, crimeMinutes, sceneSearch } from './attack.js';
import { rng } from './rng.js';
import { type BodyMark, type Case, type FramesTask, type RoleId, type RoomState, type Task } from './types.js';

export const PIECES = ['how', 'side', 'pose', 'range', 'weapon', 'build', 'when'] as const;
export type PieceId = (typeof PIECES)[number];

export interface PieceOption {
  id: string;
  /** El nombre, si lo trae el caso (el arma, la postura, la distancia); si no, lo pone la app en cada idioma. */
  label?: string;
  emoji?: string;
  /** La hora: desde y hasta (minutos), o solo una. */
  min?: number;
  to?: number;
  /** La estatura (cm). */
  cm?: number;
}
export interface Piece {
  id: PieceId;
  /** La tarea que lo averigua (hasta resolverla, la pieza está cerrada) y su rol, que es quien la pone. */
  task: string;
  role: RoleId;
  options: PieceOption[];
  answer: string;
  /** Lo de la escena no es un arma, sino un rastro (el forcejeo, el casquillo). */
  trace?: boolean;
}

/** Lo que ha montado el equipo. */
export interface Theory {
  picks: Partial<Record<PieceId, { v: string; by: string }>>;
  /** Las veces que se ha reproducido entera. */
  tries: number;
  /** La última: quién le dio, cuándo, y las piezas que no encajan con las pruebas. */
  run?: { at: number; by: string; wrong: PieceId[] };
  /** Cuándo encajó todo. */
  ok?: number;
}

/** En los casos escritos, qué prueba de la escena es el arma (en los generados se llama «weapon»). Sin ella, no se pregunta. */
const WEAPON: Record<string, string> = {
  'ultimo-brindis': 'glass',
  'sala-12': 'linen',
  carnaval: 'opener',
  'codigo-medianoche': 'cover',
  'ultimo-tren': 'bottle',
  'relojero-1': 'rammer',
  'relojero-3': 'sword',
  'relojero-4': 'gun',
  'relojero-5': 'weight',
  'belenista-1': 'cable',
  'belenista-3': 'syringe',
  'belenista-4': 'awl',
  'cupido-1': 'vase',
  'compana-1': 'mallet',
  'compana-2': 'cord',
  'europa-1': 'lantern',
  'europa-2': 'cup',
  'europa-4': 'knife',
  'europa-5': 'pillow',
  'barcelona-2': 'rifle',
  'barcelona-3': 'knife',
  'barcelona-5': 'cord',
};
/** Cómo se dice lo que pasó: el tipo de ataque, y aparte el ahogamiento (en 3D, le sujetan la nuca por detrás). */
export type HowId = AttackKind | 'drown';
const HOW: Record<string, HowId> = { 'barcelona-1': 'drown' };

const KINDS: AttackKind[] = ['blow', 'stab', 'shot', 'strangle', 'push', 'poison', 'absent', 'smother'];
/** Lo que se confunde con otra cosa en la autopsia: no salen juntos. */
const ALIKE: Partial<Record<AttackKind, AttackKind[]>> = { smother: ['strangle', 'absent'], strangle: ['smother'], absent: ['smother', 'poison'], poison: ['absent'], blow: ['push'], push: ['blow'] };
/** La herida que dice por dónde le atacaron. */
const TELLS: Partial<Record<AttackKind, BodyMark['kind']>> = { blow: 'contusion', stab: 'stab', shot: 'gunshot', strangle: 'throttle' };

/** El centro de una estatura escrita («Entre 1,80 y 1,90 m», «160–170 cm»), en cm. */
export function rangeMid(label: string): number | undefined {
  const n = [...label.matchAll(/([12])\D{0,3}(\d\d)(?!\d)/g)].map((m) => Number(m[1] + m[2]));
  return n.length && n.every((x) => x >= 140 && x <= 215) ? n.reduce((a, b) => a + b, 0) / n.length : undefined;
}

/** Donde a quien se ve en la cámara no es quien mató. */
const OTHER_ON_CAM = new Set(['relojero-4']);
/** La cámara que mide al culpable, si el caso la tiene y lo que se pregunta es la estatura. */
export function culpritCam(c: Pick<Case, 'id' | 'tasks'>): FramesTask | undefined {
  if (OTHER_ON_CAM.has(c.id)) return undefined;
  return c.tasks.find((t): t is FramesTask => t.kind === 'frames' && t.marks && t.options.every((o) => rangeMid(o.label)));
}

const seedOf = (id: string) => [...id].reduce((h, ch) => Math.imul(h ^ ch.charCodeAt(0), 16777619) >>> 0, 2166136261);
const revealer = (c: Pick<Case, 'tasks'>, clue: string): Task | undefined => c.tasks.find((t) => (t.reveals ?? []).includes(clue));

/** Las piezas de un caso, siempre en el mismo orden y con las mismas opciones. Menos de dos no dan para recrear nada. */
export function piecesOf(c: Pick<Case, 'id' | 'tasks' | 'clues' | 'solution' | 'tutorial' | 'express'>): Piece[] {
  if (c.tutorial || c.express || !c.tasks.some((t) => t.kind === 'diorama')) return [];
  const out: Piece[] = [];
  const r = rng(seedOf(c.id));
  const { kind, back } = attackOf(c);
  const body = c.tasks.find((t) => t.kind === 'body');
  const add = (id: PieceId, t: Task, options: PieceOption[], answer: string) => out.push({ id, task: t.id, role: t.role, options, answer });

  if (body?.kind === 'body') {
    const how = HOW[c.id] ?? kind;
    const no = ALIKE[kind] ?? [];
    const others = r.shuffle(KINDS.filter((k) => k !== kind && k !== 'smother' && !no.includes(k))).slice(0, 3);
    add('how', body, r.shuffle([how, ...others]).map((id) => ({ id })), how);
    const tell = how === kind ? TELLS[kind] : undefined;
    if (tell && (body.marks ?? []).some((m) => m.kind === tell)) add('side', body, [{ id: 'front' }, { id: 'back' }], back ? 'back' : 'front');
  }
  const blood = c.tasks.find((t) => t.kind === 'blood');
  if (blood?.kind === 'blood' && (kind === 'blow' || kind === 'stab')) add('pose', blood, blood.options.map((o) => ({ id: o.id, label: o.label })), blood.blood.posture);
  const range = c.tasks.find((t) => t.kind === 'gunshot');
  if (range?.kind === 'gunshot' && kind === 'shot') add('range', range, range.options.map((o) => ({ id: o.id, label: o.label })), range.answer);

  const search = sceneSearch(c);
  const all = search?.scene.items ?? [];
  const gen = all.some((i) => i.id === 'weapon');
  // En los generados, «weapon» no siempre es un arma: el forcejeo de un empujón es un sitio, y con el microscopio lo
  // que queda es el casquillo. Entonces se pregunta por el rastro.
  const gun = gen ? 'weapon' : WEAPON[c.id];
  const trace = gen && (kind === 'push' || kind === 'absent' || c.tasks.some((t) => t.kind === 'microscope'));
  // Lo «nada relevante» no engaña a nadie: solo si no hay más.
  const items = all.filter((i) => !i.id.startsWith('decoy'));
  if (items.length < 3) items.push(...all.filter((i) => i.id.startsWith('decoy')).slice(0, 1));
  if (search && items.length > 1 && items.some((i) => i.id === gun)) {
    const pick = [items.find((i) => i.id === gun)!, ...r.shuffle(items.filter((i) => i.id !== gun)).slice(0, 3)];
    add('weapon', search, r.shuffle(pick).map((i) => ({ id: i.id, label: i.label, emoji: i.emoji })), gun!);
    if (trace) out[out.length - 1].trace = true;
  }

  const cam = culpritCam(c);
  if (cam) add('build', cam, cam.options.map((o) => ({ id: o.id, label: o.label, cm: rangeMid(o.label) })), cam.answer);

  const tod = Object.values(c.clues).find((x) => x.tod && x.time != null);
  const teller = tod && revealer(c, tod.id);
  if (tod && teller && crimeMinutes(c) !== undefined) {
    const wide = tod.until != null ? tod.until - tod.time! : 0;
    const gaps = r.shuffle(wide ? [-1, 1].flatMap((k) => [k * (wide + 40), k * (wide * 2 + 80)]) : [-155, -100, -55, 55, 105, 160]).slice(0, 3);
    const opts = [0, ...gaps].sort((a, b) => a - b).map((g) => ({ id: g ? `t${g}` : 't0', min: tod.time! + g, ...(wide ? { to: tod.until! + g } : {}) }));
    add('when', teller, opts, 't0');
  }
  return out.length >= 2 ? out.sort((a, b) => PIECES.indexOf(a.id) - PIECES.indexOf(b.id)) : [];
}

/** ¿Se puede poner ya? (la tarea que lo averigua, resuelta) */
export const pieceOpen = (state: Pick<RoomState, 'solved'>, p: Piece) => !!state.solved[p.task];
/** ¿Están todas puestas? */
export const theoryFull = (state: Pick<RoomState, 'theory'>, ps: Piece[]) => ps.length > 0 && ps.every((p) => state.theory?.picks[p.id]);
/** Las piezas que no encajan con las pruebas. */
export const theoryWrong = (state: Pick<RoomState, 'theory'>, ps: Piece[]): PieceId[] => ps.filter((p) => state.theory?.picks[p.id]?.v !== p.answer).map((p) => p.id);

/** El ataque que cree el equipo (null mientras no se sabe cómo fue). */
export function theoryAttack(state: Pick<RoomState, 'theory'>, ps: Piece[], c: Pick<Case, 'id' | 'tasks' | 'solution'>): Attack | null {
  const v = (id: PieceId) => state.theory?.picks[id]?.v;
  const how = v('how') as HowId | undefined;
  const kind = (how === 'drown' ? 'strangle' : how) ?? (ps.some((p) => p.id === 'how') ? undefined : attackOf(c).kind);
  if (!kind) return null;
  // Sin decidir el lado, de frente; con un lazo no se pregunta (siempre es por detrás).
  const side = v('side');
  const cord = kind === 'strangle' && !ps.some((p) => p.id === 'side');
  return { kind, back: side ? side === 'back' : cord };
}
