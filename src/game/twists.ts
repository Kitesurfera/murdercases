// Giros de la trama (fase 49). Un giro no añade una pista: es el momento en que una de las que ya están en el caso le
// da la vuelta (la prueba que señala, la mentira que se cae, la coartada que saca a alguien de la lista). Cuando esa
// pista llega al tablón, la tele para la investigación y la cuenta como una escena, y los móviles avisan.
//   · Solo en los casos difíciles: en Novato y Detective no hay ninguno (`TWISTS_BY_LEVEL`).
//   · Solo pistas que resuelven: la que identifica, la que rompe la mentira o la que libra al principal sospechoso.
//   · Los casos escritos los llevan elegidos a mano; los generados (y los capítulos subidos de nivel) los sacan de los
//     datos del informe final.
// Puro y sin textos: vale para el servidor, los tests y los seis idiomas.
import { boardClues } from './engine.js';
import { reportData } from './report.js';
import type { Case, Difficulty, RoomState, Task } from './types.js';

/** Qué se enseña en la escena. */
export type TwistKind =
  | 'print' // huella dactilar: la latente y la ficha
  | 'dna'
  | 'micro' // la bala en el microscopio de comparación
  | 'tool' // la marca de la herramienta
  | 'type' // la máquina de escribir
  | 'shoe' // las pisadas
  | 'place' // el móvil, situado por las antenas
  | 'hum' // el zumbido de la red data la grabación
  | 'photo' // los datos de la foto
  | 'gps'
  | 'tamper' // la casilla retocada, con luz ultravioleta
  | 'forged' // la firma calcada
  | 'message' // lo que la víctima dejó escrito
  | 'press' // el recorte de periódico
  | 'match' // la rueda de reconocimiento: solo encaja uno
  | 'lie' // el careo: lo que dijo, tachado
  | 'confess'
  | 'alibi' // la coartada que libra a un inocente
  | 'call'; // la llamada que tira la coartada de otra llamada (story.ts)

/** Lo que dice el sello. Nombra el tipo de prueba, nunca «culpable» ni «inocente». */
export type TwistStamp = 'match' | 'fits' | 'there' | 'false' | 'tamper' | 'forged' | 'decoded' | 'secret' | 'lied' | 'confess' | 'alibi' | 'refuted';

export const STAMP_OF: Record<TwistKind, TwistStamp> = {
  print: 'match',
  dna: 'match',
  micro: 'match',
  tool: 'match',
  type: 'match',
  shoe: 'match',
  place: 'there',
  hum: 'false',
  photo: 'false',
  gps: 'false',
  tamper: 'tamper',
  forged: 'forged',
  message: 'decoded',
  press: 'secret',
  match: 'fits',
  lie: 'lied',
  confess: 'confess',
  alibi: 'alibi',
  call: 'refuted',
};

export interface Twist {
  /** La pista que lo dispara. */
  clue: string;
  kind: TwistKind;
  /** De quién habla. */
  suspect: string;
  /** Si el sello de su tipo no le va (una nota sin cifrar no se descifra). */
  stamp?: TwistStamp;
}

/** Un giro que ya ha salido: `n` es su número en esta partida (en el orden en que los encuentra el equipo). */
export interface FoundTwist extends Twist {
  n: number;
  by: string;
  at: number;
  task: Task;
  /** Llegó por una llamada: quién llamó. */
  call?: string;
}

/** Cuántos giros de las pruebas hay según el nivel al que se juega, sin contar la llamada. En los fáciles, ninguno. */
export const TWISTS_BY_LEVEL: Record<Difficulty, number> = { 1: 0, 2: 0, 3: 2, 4: 3 };

const t = (kind: TwistKind, clue: string, suspect: string): Twist => ({ kind, clue, suspect });

/** Los de los casos escritos difíciles, del más importante al menos: si se juega a un nivel más bajo, sobran los últimos.
 *  El culpable va siempre en el resto; el primero libra a la persona a la que más señalaba el caso. */
const WRITTEN: Record<string, Twist[]> = {
  // Inspector
  carnaval: [t('alibi', 'c-inigo-alibi', 's2'), t('match', 'c-doctor', 's3')],
  'punta-negra': [t('alibi', 'c-iria-alibi', 's1'), t('message', 'c-morse', 's4')],
  'codigo-medianoche': [t('alibi', 'c-oscar-alibi', 's5'), t('place', 'c-antenna', 's2')],
  'viento-levante': [t('alibi', 'c-toni-alibi', 's3'), t('gps', 'c-gps-sergio', 's1')],
  'relojero-4': [t('alibi', 'c-gerardo-alibi', 's4'), { ...t('message', 'c-list', 's1'), stamp: 'secret' }],
  'belenista-3': [t('alibi', 'c-nuria-alibi', 's1'), t('print', 'c-print', 's4')],
  'cupido-3': [t('alibi', 'c-ramon-alibi', 's3'), t('match', 'c-who', 's4')],
  'compana-3': [t('alibi', 'c-tome-alibi', 's3'), t('micro', 'c-micro', 's4')],
  'europa-4': [t('alibi', 'c-margrit-alibi', 's1'), t('press', 'c-press', 's5')],
  'barcelona-4': [t('alibi', 'c-oriol-alibi', 's4'), t('message', 'c-list', 's2')],
  // Leyenda
  'vhs-1987': [t('alibi', 'c-fernando-alibi', 's4'), t('dna', 'c-dna-nails', 's3'), t('lie', 'c-julio-lied', 's3')],
  ventisca: [t('alibi', 'c-marc-alibi', 's6'), t('shoe', 'c-boots', 's1'), t('message', 'c-notebook', 's1')],
  'relojero-5': [t('alibi', 'c-ricardo-alibi', 's3'), t('match', 'c-match', 's5'), t('message', 'c-notebook', 's5')],
  'belenista-4': [t('alibi', 'c-vicent-alibi', 's3'), t('match', 'c-who', 's4'), t('lie', 'c-tomas-lie', 's4')],
  'compana-4': [t('alibi', 'c-brais-alibi', 's2'), t('dna', 'c-dna', 's3'), t('confess', 'c-confess', 's3')],
  'europa-5': [t('alibi', 'c-ferran-alibi', 's1'), t('match', 'c-who', 's4'), t('lie', 'c-irene-lie', 's4')],
  'barcelona-5': [t('alibi', 'c-tomas-alibi', 's5'), t('match', 'c-who', 's3'), t('lie', 'c-horacio-lie', 's3')],
};

export const WRITTEN_TWISTS: Readonly<Record<string, readonly Twist[]>> = WRITTEN;

/** La tarea que destapa una pista. */
export const taskOfClue = (c: Case, clue: string): Task | undefined => c.tasks.find((x) => x.reveals.includes(clue));

/** Pruebas que identifican por sí solas, según la tarea que las destapa. */
const PROOF: Partial<Record<Task['kind'], TwistKind>> = {
  dna: 'dna',
  microscope: 'micro',
  toolmark: 'tool',
  antenna: 'place',
  enf: 'hum',
  prints: 'print',
  uvdoc: 'tamper',
  typewriter: 'type',
  exif: 'photo',
  signature: 'forged',
};
const PROOF_ORDER = Object.keys(PROOF);

const firstName = (name: string) => name.trim().split(/\s+/)[0];

/** Los que saca solo de los datos del informe (generados y capítulos fáciles jugados a un nivel más alto). */
function autoTwists(c: Case): Twist[] {
  const data = reportData(c);
  const culprit = c.suspects.find((x) => x.id === c.solution.suspectId);
  if (!culprit) return [];
  const out: Twist[] = [];
  const usable = (id: string) => !id.startsWith('c-x-') && !!c.clues[id] && !c.clues[id].private && !!taskOfClue(c, id);

  // El inocente al que más señuelos apuntan, con una prueba que hable de él.
  const aimed = (sid: string) => Object.values(data.decoys ?? {}).filter((x) => x === sid).length;
  const freed = c.suspects
    .filter((x) => x.id !== culprit.id)
    .map((x) => {
      const ids = (data.clears[x.id] ?? []).filter((id) => usable(id) && c.clues[id].text.includes(firstName(x.name)));
      // El careo manda: ahí se cae una mentira y sale la verdad.
      const clue = ids.find((id) => taskOfClue(c, id)!.kind === 'confront') ?? ids.find((id) => /alibi|cam|photo/.test(id)) ?? ids[0];
      return { x, clue, n: aimed(x.id) + (clue && taskOfClue(c, clue)!.kind === 'confront' ? 0.5 : 0) };
    })
    .filter((f) => f.clue)
    .sort((a, b) => b.n - a.n)[0];
  if (freed) out.push(t('alibi', freed.clue!, freed.x.id));

  const names = (id: string) => c.clues[id].text.includes(firstName(culprit.name));
  const proof = data.key
    .filter((id) => usable(id) && names(id) && PROOF[taskOfClue(c, id)!.kind])
    .sort((a, b) => PROOF_ORDER.indexOf(taskOfClue(c, a)!.kind) - PROOF_ORDER.indexOf(taskOfClue(c, b)!.kind))[0];
  if (proof) out.push(t(PROOF[taskOfClue(c, proof)!.kind]!, proof, culprit.id));

  const lie = data.key.find((id) => {
    if (!usable(id)) return false;
    const task = taskOfClue(c, id)!;
    return task.kind === 'confront' && task.suspectId === culprit.id;
  });
  if (lie) out.push(t('lie', lie, culprit.id));
  return out;
}

/** Los giros que puede tener esta partida (se calculan una vez por caso montado). */
export function caseTwists(c: Case): Twist[] {
  let list = PLANS.get(c);
  if (!list) PLANS.set(c, (list = planTwists(c)));
  return list;
}
const PLANS = new WeakMap<Case, Twist[]>();

function planTwists(c: Case): Twist[] {
  const max = c.tutorial ? 0 : TWISTS_BY_LEVEL[c.difficulty] ?? 0;
  // El exprés solo tiene un giro: la llamada.
  if (c.express && c.story) return [t('call', c.story.fall, c.story.suspect)];
  if (!max) return [];
  const list = (WRITTEN[c.id] ?? autoTwists(c)).filter((x) => c.clues[x.clue] && taskOfClue(c, x.clue));
  const out = list.slice(0, max);
  return c.story ? [...out, t('call', c.story.fall, c.story.suspect)] : out;
}

/** Los que ya han salido, en el orden en que el equipo los ha encontrado. */
export function foundTwists(c: Case, room: Pick<RoomState, 'solved'>): FoundTwist[] {
  const plan = caseTwists(c);
  if (!plan.length) return [];
  const board = boardClues(c, room);
  return plan
    .flatMap((x) => {
      const d = board.find((b) => b.clue.id === x.clue);
      return d ? [{ ...x, n: 0, by: d.by, at: d.at, task: d.task, ...(d.call ? { call: d.call } : {}) }] : [];
    })
    .sort((a, b) => a.at - b.at)
    .map((x, i) => ({ ...x, n: i + 1 }));
}

const HM = String.raw`(?<![\d.,:])(\d{1,2})(?::|\s?h\s?|\.)(\d{2})(?![\d.,]\d|\d)(?!\s?(?:m\b|cm|€|km|%))`;
const mins = (h: string, m: string) => Number(h) * 60 + Number(m);
const valid = (h: string, m: string) => Number(h) < 24 && Number(m) < 60;

/** Horas que nombra un texto, en minutos («22:15», «22h15», «22.15»). No confunde estaturas ni cantidades. */
export function clockTimes(text: string): number[] {
  return [...text.matchAll(new RegExp(HM, 'g'))].filter((m) => valid(m[1], m[2])).map((m) => mins(m[1], m[2]));
}

/** El tramo «de tal hora a tal hora» de un texto; si no lo hay, de la primera a la última que nombra. */
export function clockSpan(text: string): [number, number] | null {
  // Entre las dos horas solo cabe una palabra corta («a», «to», «bis», «–»): «salió a las 20:15 y volvió a las 20:45» no.
  const m = text.match(new RegExp(`${HM}(?:\\s?[–-]\\s?|\\s(?:Uhr\\s)?\\p{L}{1,3}\\s(?:\\p{L}{1,4}\\s)?)${HM}`, 'u'));
  if (m && valid(m[1], m[2]) && valid(m[3], m[4])) return [mins(m[1], m[2]), mins(m[3], m[4])];
  const all = clockTimes(text);
  return all.length ? [all[0], all[all.length - 1]] : null;
}

/** El tramo de la coartada: lo que dice la pista, y la hora de la muerte solo si el equipo ya la sabe. En minutos
 *  seguidos (si cruza la medianoche, `to` pasa de 1440), con la hora de la muerte en la misma noche. */
export function alibiSpan(c: Case, room: Pick<RoomState, 'solved'>, clue: string): { from: number; to: number; tod?: number } | null {
  const q = c.clues[clue];
  const said = clockSpan(q.text);
  const from = (q.time ?? said?.[0] ?? -1) % 1440;
  if (from < 0) return null;
  let to = (q.until ?? (q.time === undefined ? said?.[1] : undefined) ?? from) % 1440;
  if (to < from) to += 1440;
  const at = boardClues(c, room).find((b) => b.clue.tod && typeof b.clue.time === 'number')?.clue.time;
  if (at === undefined) return { from, to };
  const mid = (from + to) / 2;
  const tod = [at % 1440, (at % 1440) + 1440, (at % 1440) - 1440].sort((a, b) => Math.abs(a - mid) - Math.abs(b - mid))[0];
  return { from, to, tod };
}

const plain = (x: string) => x.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

/** ¿La pista nombra a esa persona? Si no (unas iniciales, un oficio), la escena no enseña su cara: sería chivarlo. */
export function namesSuspect(c: Case, clue: string, suspect: string): boolean {
  const who = c.suspects.find((x) => x.id === suspect);
  const words = new Set(plain(c.clues[clue]?.text ?? '').split(/[^\p{L}]+/u));
  return !!who && plain(who.name).split(/\s+/).some((w) => w.length > 2 && words.has(w));
}

/** La pista que apuntaba a este inocente, si ya está en el tablón: en la escena se ve cómo se cae. */
export function fallenDecoy(c: Case, room: Pick<RoomState, 'solved'>, suspect: string): string | null {
  const decoys = reportData(c).decoys ?? {};
  const ids = boardClues(c, room).map((b) => b.clue.id).filter((id) => decoys[id] === suspect);
  return ids.at(-1) ?? null;
}
