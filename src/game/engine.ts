import { bloodAnswer, bloodLayout } from './blood.js';
import { deathAnswer, deathErrors, deathOptionIds } from './deathtime.js';
import { digitalErrors } from './digital.js';
import { insectAnswer, insectErrors, insectOptionIds } from './insects.js';
import { toxAnswer, toxErrors, toxOptionIds } from './tox.js';
import { shoeAnswer, shoeErrors, shoeOptionIds } from './shoe.js';
import { dnaAnswer, dnaErrors, dnaOptionIds } from './dna.js';
import { fibreAnswer, fibreErrors, fibreOptionIds } from './fibres.js';
import { microAnswer, microErrors, microOptionIds } from './microscope.js';
import { toolmarkAnswer, toolmarkErrors, toolmarkOptionIds } from './toolmark.js';
import { antennaAnswer, antennaErrors, antennaOptionIds } from './antenna.js';
import { enfAnswer, enfErrors, enfOptionIds } from './enf.js';
import { compositeErrors } from './composite.js';
import { documentErrors } from './documents.js';
import { rangeAnswer, rangeOptionIds, shooterPostureFor, trajectoryAnswer, trajectoryLayout } from './ballistics.js';
import {
  MAX_ACCUSATIONS,
  POSTURES,
  ROLE_IDS,
  type Case,
  type Clue,
  type GameResult,
  type InterviewTask,
  type Player,
  type RoleId,
  type RoomState,
  type Task,
} from './types.js';
import { formPoints } from './form.js';
import { computeScore } from './score.js';
import { type ScenePhoto, cleanPhoto, photoChecklist } from './photo.js';
import { REAL_SIZE, roomLayout } from './roomLayout.js';

export type TaskStatus = 'locked' | 'open' | 'solved';

export function taskStatus(_c: Case, room: Pick<RoomState, 'solved' | 'warrant'>, task: Task): TaskStatus {
  if (room.solved[task.id]) return 'solved';
  // La llamada anónima (call.ts) suena cuando el caso va por la mitad.
  if (task.kind === 'call') return Object.keys(room.solved).length >= task.after ? 'open' : 'locked';
  // El registro (home.ts), cuando el juez ha firmado la orden para esa casa.
  if (task.kind === 'home') return room.warrant?.suspect === task.suspect ? 'open' : 'locked';
  const reqs = task.requires ?? [];
  return reqs.every((r) => room.solved[r]) ? 'open' : 'locked';
}

export function findTask(c: Case, taskId: string): Task | undefined {
  return c.tasks.find((t) => t.id === taskId);
}

/** Una pista del tablón: qué tarea la destapó, quién y cuándo. Si llegó por una llamada (`story.ts`), quién llamó. */
export interface FoundClue {
  clue: Clue;
  task: Task;
  at: number;
  by: string;
  call?: string;
}

// Cuándo llegan las llamadas, en parte de las tareas del caso resueltas.
const COVER_FROM = 0.25;
const COVER_TO = 0.6;
const FALL_FROM = 0.65;
/** Entre las dos, al menos estas tareas: que dé tiempo a creérsela. */
const STORY_GAP = 3;

/**
 * Tras qué tarea (contando desde 0) llega cada llamada de la historia. Dependen solo de lo resuelto y de su orden, así
 * que salen igual en todos los aparatos y no se mueven una vez que han llegado. Si la primera no puede llegar a tiempo,
 * no hay historia: una coartada que nadie desmiente no sería jugar limpio.
 */
export function storyMoments(c: Case, tasks: readonly Task[]): { cover?: number; fall?: number } {
  const st = c.story;
  // Un capítulo difícil rebajado al nivel de un equipo novato se queda sin giros, también sin este.
  if (!st || (c.difficulty < 3 && !c.express)) return {};
  // La llamada anónima (call.ts) y el registro (home.ts) van aparte: ni cuentan ni traen otra detrás.
  const n = c.tasks.filter((t) => t.kind !== 'call' && t.kind !== 'home').length;
  const clash = (t: Task) => t.reveals.some((id) => st.avoid.includes(id));
  let cover: number | undefined;
  let done = 0;
  for (let i = 0; i < tasks.length; i++) {
    if (tasks[i].kind === 'call' || tasks[i].kind === 'home') continue;
    done++;
    if (cover === undefined) {
      if (done > n * COVER_TO) return {};
      if (done >= n * COVER_FROM && !clash(tasks[i])) cover = i;
    } else if (done === n || (done >= n * FALL_FROM && i >= cover + STORY_GAP && !clash(tasks[i]))) return { cover, fall: i };
  }
  return { cover };
}

/** Pistas descubiertas, en el orden en que se descubrieron. */
export function discoveredClues(c: Case, room: Pick<RoomState, 'solved'>): FoundClue[] {
  const out: FoundClue[] = [];
  const solved = Object.entries(room.solved)
    .sort((a, b) => a[1].at - b[1].at)
    .flatMap(([id, info]) => {
      const task = findTask(c, id);
      return task ? [{ task, info }] : [];
    });
  const when = storyMoments(c, solved.map((x) => x.task));
  solved.forEach(({ task, info }, i) => {
    const add = (id: string, call?: string) => {
      const clue = c.clues[id];
      if (clue) out.push({ clue, task, at: info.at, by: info.by, ...(call ? { call } : {}) });
    };
    for (const id of task.reveals) add(id);
    if (i === when.cover) add(c.story!.cover, c.story!.callers[0]);
    if (i === when.fall) add(c.story!.fall, c.story!.callers[1]);
  });
  return out;
}

/** Las pistas que otra ha desmentido: siguen en el tablón, tachadas. */
export function refutedClues(c: Case, room: Pick<RoomState, 'solved'>): Set<string> {
  const st = c.story;
  return new Set(st && discoveredClues(c, room).some((d) => d.clue.id === st.fall) ? [st.cover] : []);
}

export function boardClues(c: Case, room: Pick<RoomState, 'solved'>) {
  return discoveredClues(c, room).filter((d) => !d.clue.private);
}

export function privateCluesFor(c: Case, room: Pick<RoomState, 'solved'>, roles: RoleId[]) {
  return discoveredClues(c, room).filter((d) => d.clue.private && roles.includes(d.task.role));
}

export function normalizeCode(s: string): string {
  return s.replace(/[^0-9a-z]/gi, '').toUpperCase();
}

export function checkAnswer(c: Case, task: Task, answer: unknown, room: Pick<RoomState, 'solved'>): boolean {
  switch (task.kind) {
    case 'read':
      return true;
    case 'home':
      return answer === task.answer;
    case 'code':
    case 'call':
    case 'diorama':
      return typeof answer === 'string' && normalizeCode(answer) === normalizeCode(task.answer);
    case 'choice':
      return answer === task.answer;
    case 'search': {
      if (!Array.isArray(answer)) return false;
      const found = new Set(answer);
      return task.scene.items.every((i) => found.has(i.id));
    }
    case 'confront': {
      if (answer !== task.answer) return false;
      // La prueba tiene que estar ya en el tablón.
      return boardClues(c, room).some((d) => d.clue.id === task.answer);
    }
    case 'order':
      return Array.isArray(answer) && answer.length === task.answer.length && task.answer.every((id, i) => answer[i] === id);
    case 'match': {
      if (!answer || typeof answer !== 'object' || Array.isArray(answer)) return false;
      const a = answer as Record<string, unknown>;
      return task.rows.every((r) => a[r.id] === task.answer[r.id]);
    }
    case 'body': {
      if (!Array.isArray(answer)) return false;
      const set = new Set(answer);
      return set.size === task.answer.length && task.answer.every((z) => set.has(z));
    }
    case 'prints':
    case 'frames':
      return answer === task.answer;
    case 'cipher':
      return String(answer) === task.answer;
    case 'interview':
      return Array.isArray(answer) && simulateInterview(task, answer as string[]).ok;
    case 'blood':
    case 'trajectory':
    case 'gunshot':
    case 'deathtime':
    case 'pattern':
    case 'recover':
    case 'exif':
    case 'signature':
    case 'uvdoc':
    case 'printdots':
    case 'typewriter':
    case 'insects':
    case 'tox':
    case 'shoe':
    case 'dna':
    case 'fibres':
    case 'microscope':
    case 'toolmark':
    case 'antenna':
    case 'enf':
    case 'composite':
      return answer === task.answer;
    case 'photo': {
      // El reportaje: las fotos buenas cubren cada marcador pedido con su general, su medio y su detalle.
      if (!Array.isArray(answer) || answer.length > 60) return false;
      const photos = answer.map(cleanPhoto).filter((p): p is ScenePhoto => !!p);
      return photoChecklist(task.marks, photos, REAL_SIZE[task.room.kind] / 2).done;
    }
  }
}

// ---------- Interrogatorio ----------

export interface InterviewRun {
  /** Nervios tras cada pregunta (el primero es el inicial). */
  nerves: number[];
  /** Preguntas aceptadas, en orden. */
  asked: string[];
  failed: boolean;
  ok: boolean;
}

/** Simula una secuencia de preguntas. Se usa igual en el móvil (para pintar) y en el servidor (para validar). */
export function simulateInterview(task: InterviewTask, seq: string[]): InterviewRun {
  let n = task.start;
  const nerves = [n];
  const asked: string[] = [];
  let failed = false;
  for (const id of seq) {
    const q = task.questions.find((x) => x.id === id);
    if (!q || asked.includes(id) || (q.after && !asked.includes(q.after))) {
      failed = true;
      break;
    }
    asked.push(id);
    n = Math.min(100, n + q.delta);
    nerves.push(n);
    if (n >= 100) {
      failed = true;
      break;
    }
  }
  const keys = task.questions.filter((q) => q.key).map((q) => q.id);
  const ok = !failed && keys.every((k) => asked.includes(k));
  return { nerves, asked, failed, ok };
}

/** Desplaza las letras A–Z (César). */
export function caesar(text: string, shift: number): string {
  const k = ((shift % 26) + 26) % 26;
  return text.replace(/[A-Z]/g, (ch) => String.fromCharCode(((ch.charCodeAt(0) - 65 + k) % 26) + 65));
}

/** Mayúsculas sin tildes ni signos raros (para cifrar en cualquier idioma). Conserva apóstrofos y guiones («L'AUBE», «SEGUNDA-FEIRA»). */
export function plainLetters(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[’‘`´]/g, "'")
    .toUpperCase()
    .replace(/[^A-Z0-9 .,:'-]/g, '');
}

// ---------- Ayudas progresivas ----------

/** Niveles de ayuda de una tarea: las pistas escritas y, al final, la solución. */
/**
 * Niveles de ayuda de una tarea: las escritas y, al final, la solución. En un capítulo adaptado por encima de su
 * nivel escrito no hay nivel de solución (salvo que la tarea no tenga ayudas escritas).
 */
export function hintSteps(task: Task, adapt?: Case['adapt']): number {
  if (task.kind === 'read') return 0;
  const written = task.hints?.length ?? 0;
  if (adapt && adapt.level > adapt.written) return Math.max(1, written);
  return written + 1;
}

export function hintLevel(room: Pick<RoomState, 'hints'>, taskId: string): number {
  return room.hints.filter((h) => h === taskId).length;
}

/** Texto de la solución (último nivel de ayuda). En la escena, la interfaz marca las pruebas. */
export function solutionText(c: Case, task: Task): string {
  switch (task.kind) {
    case 'read':
    case 'search':
      return '';
    case 'home':
      return task.hints?.[1] ?? '';
    case 'code':
    case 'call':
    case 'diorama':
      return task.answer;
    case 'choice':
      return task.options.find((o) => o.id === task.answer)?.label ?? '';
    case 'confront':
      return c.clues[task.answer]?.text ?? '';
    case 'order':
      return task.answer.map((id, i) => `${i + 1}. ${task.items.find((x) => x.id === id)?.label ?? id}`).join('  ');
    case 'match':
      return task.rows.map((r) => `${r.label} → ${task.options.find((o) => o.id === task.answer[r.id])?.label ?? '?'}`).join(' · ');
    case 'body':
      return task.answer.map((z) => task.regions.find((r) => r.id === z)?.label ?? z).join(', ');
    case 'prints':
    case 'frames':
      return task.options.find((o) => o.id === task.answer)?.label ?? '';
    case 'cipher':
      return `+${task.answer}`;
    case 'interview':
      return task.answer.map((id, i) => `${i + 1}. ${task.questions.find((q) => q.id === id)?.text ?? id}`).join('  ');
    case 'blood': {
      const [posture, blows] = task.answer.split('-');
      const label = task.options.find((o) => o.id === posture)?.label ?? posture;
      return blows ? `${label} · ${task.blows.replace('{n}', blows)}` : label;
    }
    case 'trajectory': {
      const [posture, side, first] = task.answer.split('-');
      const label = task.options.find((o) => o.id === posture)?.label ?? posture;
      const g = task.glassText;
      return side && g ? `${label} · ${side === 'in' ? g.in : g.out} · ${g.first.replace('{x}', first)}` : label;
    }
    case 'gunshot':
    case 'deathtime':
    case 'recover':
    case 'exif':
    case 'signature':
    case 'uvdoc':
    case 'printdots':
    case 'typewriter':
    case 'insects':
    case 'tox':
    case 'shoe':
    case 'dna':
    case 'fibres':
    case 'microscope':
    case 'toolmark':
    case 'antenna':
    case 'enf':
      return task.options.find((o) => o.id === task.answer)?.label ?? '';
    case 'composite':
      return task.slots.map((sl) => sl.options.find((o) => o.id === sl.answer)?.label ?? sl.answer).join(' · ');
    case 'pattern':
      return task.smudge.path.map((d) => d + 1).join(' → ');
    case 'photo':
      return task.how;
  }
}

// ---------- Cronología ----------

export function timelineUnlocked(c: Case, room: Pick<RoomState, 'solved'>): boolean {
  return !c.timelineTask || !!room.solved[c.timelineTask];
}

/** Pistas del tablón con hora, ordenadas cronológicamente. */
export function timelineClues(c: Case, room: Pick<RoomState, 'solved'>) {
  return boardClues(c, room)
    .filter((d) => typeof d.clue.time === 'number')
    .sort((a, b) => a.clue.time! - b.clue.time! || (a.clue.tod ? -1 : 0));
}

export function rolesOf(room: Pick<RoomState, 'players'>, playerId: string): RoleId[] {
  return room.players.find((p) => p.id === playerId)?.roles ?? [];
}

export function roleOwner(room: Pick<RoomState, 'players'>, role: RoleId): Player | undefined {
  return room.players.find((p) => p.roles.includes(role));
}

/** Reparte los roles libres entre los jugadores, equilibrando la carga. */
export function autoAssign(players: Player[]): Player[] {
  if (players.length === 0) return players;
  const next = players.map((p) => ({ ...p, roles: [...p.roles] }));
  const taken = new Set(next.flatMap((p) => p.roles));
  // El inspector va primero: es el rol que acusa.
  const free = ROLE_IDS.filter((r) => !taken.has(r));
  for (const role of free) {
    const target = [...next].sort((a, b) => a.roles.length - b.roles.length || a.joinedAt - b.joinedAt)[0];
    target.roles.push(role);
  }
  for (const p of next) p.roles.sort((a, b) => ROLE_IDS.indexOf(a) - ROLE_IDS.indexOf(b));
  return next;
}

export function evaluateAccusation(c: Case, a: { suspectId: string; methodId: string; motiveId: string }) {
  return {
    culpritOk: a.suspectId === c.solution.suspectId,
    methodOk: a.methodId === c.solution.methodId,
    motiveOk: a.motiveId === c.solution.motiveId,
  };
}

export function computeResult(c: Case, room: RoomState, endedAt: number): GameResult {
  const last = room.accusations[room.accusations.length - 1];
  const ev = last ? evaluateAccusation(c, last) : { culpritOk: false, methodOk: false, motiveOk: false };
  const timeMs = endedAt - (room.startedAt ?? endedAt);
  const solved = ev.culpritOk;
  const score = computeScore(c, room, { ...ev, timeMs, solved, form: formPoints(c, room) });
  let stars = 0;
  if (solved) {
    stars = 1;
    if (ev.methodOk && ev.motiveOk) stars++;
    const fast = timeMs <= c.minutes * 60_000;
    if (fast && room.accusations.length === 1 && room.hints.length + (room.live?.assist?.length ?? 0) <= 2) stars++;
  }
  return {
    score,
    solved,
    stars,
    timeMs,
    ...ev,
    attempts: room.accusations.length,
    hints: room.hints.length + (room.live?.assist?.length ?? 0),
    mistakes: room.mistakes,
  };
}

export function accusationsLeft(room: Pick<RoomState, 'accusations'>) {
  return MAX_ACCUSATIONS - room.accusations.length;
}

/** Comprueba que un caso es resoluble: todas las tareas se pueden desbloquear y las respuestas existen. */
export function validateCase(c: Case): string[] {
  const errors: string[] = [];
  const ids = new Set(c.tasks.map((t) => t.id));
  if (ids.size !== c.tasks.length) errors.push('duplicate task ids');
  for (const role of ROLE_IDS) {
    if (!c.tasks.some((t) => t.role === role)) errors.push(`role without tasks: ${role}`);
  }
  for (const t of c.tasks) {
    for (const r of t.requires ?? []) if (!ids.has(r)) errors.push(`${t.id} requires unknown ${r}`);
    for (const r of t.reveals) if (!c.clues[r]) errors.push(`${t.id} reveals unknown clue ${r}`);
    if (t.kind === 'choice' && !t.options.some((o) => o.id === t.answer)) errors.push(`${t.id} answer not in options`);
    if (t.kind === 'confront') {
      if (!c.clues[t.answer]) errors.push(`${t.id} answer clue missing`);
      else if (c.clues[t.answer].private) errors.push(`${t.id} answer clue is private`);
      if (!c.suspects.some((s) => s.id === t.suspectId)) errors.push(`${t.id} unknown suspect`);
    }
    if (t.kind === 'search' && t.scene.items.length === 0) errors.push(`${t.id} empty search`);
    if (t.kind === 'order') {
      const ids = new Set(t.items.map((i) => i.id));
      if (t.answer.length !== t.items.length || !t.answer.every((id) => ids.has(id))) errors.push(`${t.id} bad order answer`);
      if (t.items.every((it, i) => it.id === t.answer[i])) errors.push(`${t.id} items already in order`);
    }
    if (t.kind === 'match') {
      for (const r of t.rows) if (!t.options.some((o) => o.id === t.answer[r.id])) errors.push(`${t.id} bad match for ${r.id}`);
    }
    if (t.kind === 'body') {
      if (!t.answer.length) errors.push(`${t.id} body without relevant zones`);
      for (const z of t.answer) if (!t.regions.some((r) => r.id === z)) errors.push(`${t.id} unknown zone ${z}`);
      if (t.answer.length === t.regions.length) errors.push(`${t.id} every zone relevant`);
    }
    if ((t.kind === 'prints' || t.kind === 'frames') && !t.options.some((o) => o.id === t.answer)) errors.push(`${t.id} answer not in options`);
    if (t.kind === 'prints' && t.options.find((o) => o.id === t.answer)!.spec.pattern !== t.latent.pattern) errors.push(`${t.id} latent mismatch`);
    if (t.kind === 'diorama' && (t.scene.seal !== t.answer || t.scene.plate === t.answer)) errors.push(`${t.id} diorama seal mismatch`);
    if (t.kind === 'cipher' && caesar(t.cipher, Number(t.answer)) === t.cipher) errors.push(`${t.id} zero shift`);
    if (t.kind === 'blood') {
      if (t.answer !== bloodAnswer(t.blood)) errors.push(`${t.id} blood answer mismatch`);
      if (t.options.map((o) => o.id).join() !== POSTURES.join()) errors.push(`${t.id} blood options must be the postures`);
      if (!t.blows.includes('{n}')) errors.push(`${t.id} blood blows label without {n}`);
      if (t.room.kind !== 'room') errors.push(`${t.id} blood needs a room`);
      const lay = bloodLayout(t.room, t.blood);
      if (lay.stains.length !== t.blood.stains) errors.push(`${t.id} blood stains do not fit`);
    }
    if (t.kind === 'photo') {
      // Solo se piden marcadores que la habitación siempre tiene (los de su distribución)
      const have = roomLayout(t.room).tents.length;
      if (!t.marks.length || t.marks.some((n) => !Number.isInteger(n) || n < 1 || n > have)) errors.push(`${t.id} photo marks not in the room`);
      if (!checkAnswer(c, t, t.answer, { solved: {} })) errors.push(`${t.id} photo example does not pass`);
      if (!t.how) errors.push(`${t.id} photo without protocol`);
    }
    if (t.kind === 'trajectory') {
      if (t.answer !== trajectoryAnswer(t.gun)) errors.push(`${t.id} trajectory answer mismatch`);
      if (t.options.map((o) => o.id).join() !== POSTURES.join()) errors.push(`${t.id} trajectory options must be the postures`);
      if (t.gun.glass && (t.room.kind !== 'room' || !t.glassText || !t.glassText.first.includes('{x}'))) errors.push(`${t.id} trajectory glass needs a room and its texts`);
      const lay = trajectoryLayout(t.room, t.gun);
      if (lay.holes.length !== t.gun.holes) errors.push(`${t.id} trajectory holes do not fit`);
      if (shooterPostureFor(lay.shooter.h) !== t.gun.posture) errors.push(`${t.id} trajectory muzzle height off its posture`);
    }
    if (t.kind === 'gunshot') {
      if (t.answer !== rangeAnswer(t.range)) errors.push(`${t.id} gunshot answer mismatch`);
      if (t.options.map((o) => o.id).join() !== rangeOptionIds(t.range).join()) errors.push(`${t.id} gunshot options mismatch`);
    }
    if (t.kind === 'deathtime') {
      if (t.answer !== deathAnswer(t.death)) errors.push(`${t.id} deathtime answer mismatch`);
      if (t.options.map((o) => o.id).join() !== deathOptionIds(t.death).join()) errors.push(`${t.id} deathtime options mismatch`);
      for (const e of deathErrors(t.death)) errors.push(`${t.id} deathtime: ${e}`);
    }
    if (t.kind === 'insects') {
      if (t.answer !== insectAnswer(t.insects)) errors.push(`${t.id} insects answer mismatch`);
      if (t.options.map((o) => o.id).join() !== insectOptionIds(t.insects).join()) errors.push(`${t.id} insects options mismatch`);
      for (const e of insectErrors(t.insects)) errors.push(`${t.id} insects: ${e}`);
    }
    if (t.kind === 'tox') {
      if (t.answer !== toxAnswer(t.tox)) errors.push(`${t.id} tox answer mismatch`);
      if (t.options.map((o) => o.id).join() !== toxOptionIds(t.tox).join()) errors.push(`${t.id} tox options mismatch`);
      for (const e of toxErrors(t.tox)) errors.push(`${t.id} tox: ${e}`);
    }
    if (t.kind === 'shoe') {
      if (t.answer !== shoeAnswer(t.shoe)) errors.push(`${t.id} shoe answer mismatch`);
      if (t.options.map((o) => o.id).join() !== shoeOptionIds(t.shoe).join()) errors.push(`${t.id} shoe options mismatch`);
      for (const e of shoeErrors(t.shoe)) errors.push(`${t.id} shoe: ${e}`);
    }
    if (t.kind === 'dna') {
      if (t.answer !== dnaAnswer(t.dna)) errors.push(`${t.id} dna answer mismatch`);
      if (t.options.map((o) => o.id).join() !== dnaOptionIds(t.dna).join()) errors.push(`${t.id} dna options mismatch`);
      for (const e of dnaErrors(t.dna)) errors.push(`${t.id} dna: ${e}`);
      for (const o of t.options) if (!c.suspects.some((x) => x.id === o.id)) errors.push(`${t.id} dna: la referencia ${o.id} no es un sospechoso`);
    }
    if (t.kind === 'microscope') {
      if (t.answer !== microAnswer(t.micro)) errors.push(`${t.id} microscope answer mismatch`);
      if (t.options.map((o) => o.id).join() !== microOptionIds(t.micro).join()) errors.push(`${t.id} microscope options mismatch`);
      for (const e of microErrors(t.micro)) errors.push(`${t.id} microscope: ${e}`);
      for (const o of t.options) if (!c.suspects.some((x) => x.id === o.id)) errors.push(`${t.id} microscope: el arma ${o.id} no es de un sospechoso`);
    }
    if (t.kind === 'toolmark') {
      if (t.answer !== toolmarkAnswer(t.toolmark)) errors.push(`${t.id} toolmark answer mismatch`);
      if (t.options.map((o) => o.id).join() !== toolmarkOptionIds(t.toolmark).join()) errors.push(`${t.id} toolmark options mismatch`);
      for (const e of toolmarkErrors(t.toolmark)) errors.push(`${t.id} toolmark: ${e}`);
      for (const o of t.options) if (!c.suspects.some((x) => x.id === o.id)) errors.push(`${t.id} toolmark: la herramienta ${o.id} no es de un sospechoso`);
    }
    if (t.kind === 'fibres') {
      if (t.answer !== fibreAnswer(t.fibres)) errors.push(`${t.id} fibres answer mismatch`);
      if (t.options.map((o) => o.id).join() !== fibreOptionIds().join()) errors.push(`${t.id} fibres options mismatch`);
      for (const e of fibreErrors(t.fibres)) errors.push(`${t.id} fibres: ${e}`);
    }
    if (t.kind === 'antenna') {
      if (t.answer !== antennaAnswer(t.antenna)) errors.push(`${t.id} antenna answer mismatch`);
      if (t.options.map((o) => o.id).join() !== antennaOptionIds(t.antenna).join()) errors.push(`${t.id} antenna options mismatch`);
      for (const e of antennaErrors(t.antenna)) errors.push(`${t.id} antenna: ${e}`);
    }
    if (t.kind === 'enf') {
      if (t.answer !== enfAnswer(t.enf)) errors.push(`${t.id} enf answer mismatch`);
      if (t.options.map((o) => o.id).join() !== enfOptionIds(t.enf).join()) errors.push(`${t.id} enf options mismatch`);
      for (const e of enfErrors(t.enf)) errors.push(`${t.id} enf: ${e}`);
    }
    if (t.kind === 'composite') {
      for (const e of compositeErrors(t)) errors.push(`${t.id} composite: ${e}`);
    }
    if (t.kind === 'pattern' || t.kind === 'recover' || t.kind === 'exif') {
      for (const e of digitalErrors(t)) errors.push(`${t.id} ${t.kind}: ${e}`);
    }
    if (t.kind === 'signature' || t.kind === 'uvdoc' || t.kind === 'printdots' || t.kind === 'typewriter') {
      for (const e of documentErrors(t)) errors.push(`${t.id} ${t.kind}: ${e}`);
    }
    if (t.kind === 'interview') {
      if (!simulateInterview(t, t.answer).ok) errors.push(`${t.id} interview answer fails`);
      if (simulateInterview(t, t.questions.map((q) => q.id)).ok) errors.push(`${t.id} interview has no risk`);
    }
  }
  // Simulación: resolver en orden de dependencias.
  const solved: Record<string, { by: string; at: number }> = {};
  let progress = true;
  let tick = 0;
  while (progress) {
    progress = false;
    for (const t of c.tasks) {
      if (solved[t.id]) continue;
      if (taskStatus(c, { solved }, t) !== 'open') continue;
      const answer =
        t.kind === 'search' ? t.scene.items.map((i) => i.id) : t.kind === 'read' ? undefined : t.answer;
      if (!checkAnswer(c, t, answer, { solved })) continue;
      solved[t.id] = { by: 'sim', at: tick++ };
      progress = true;
    }
  }
  // (los registros en casa esperan a la orden del juez)
  for (const t of c.tasks) if (!solved[t.id] && t.kind !== 'home') errors.push(`unreachable task ${t.id}`);
  if (c.timelineTask && !ids.has(c.timelineTask)) errors.push('timeline task missing');
  const s = c.solution;
  if (!c.suspects.some((x) => x.id === s.suspectId)) errors.push('solution suspect missing');
  if (!c.methods.some((x) => x.id === s.methodId)) errors.push('solution method missing');
  if (!c.motives.some((x) => x.id === s.motiveId)) errors.push('solution motive missing');
  return errors;
}
