// Lógica pura de una sala: recibe el estado y una acción, devuelve el nuevo estado.
import { buildCase } from '../src/game/caseBook.js';
import { cleanAvatar } from '../src/game/avatar.js';
import { cleanDiplomaIds } from '../src/game/diplomas.js';
import { CHAPTER_IDS } from '../src/game/campaign.js';
import { applyShift, canAssist, liveCase, liveOn, paceCheck, teamLevel } from '../src/game/adapt.js';
import {
  accusationsLeft,
  autoAssign,
  boardClues,
  checkAnswer,
  computeResult,
  evaluateAccusation,
  findTask,
  hintLevel,
  hintSteps,
  rolesOf,
  taskStatus,
} from '../src/game/engine.js';
import {
  CALL_MAX_CHARS,
  CHAT_MAX,
  CHAT_MAX_CHARS,
  MAIL_MAX,
  VOICE_MAX_MS,
  VOICE_MIN_MS,
  MAX_PLAYERS,
  NOTES_MAX,
  NOTE_MAX_CHARS,
  MIN_PLAYERS,
  ROLE_IDS,
  type Action,
  type CaseRef,
  type Cast,
  type InterviewTask,
  type LogEntry,
  type Player,
  type RoomState,
} from '../src/game/types.js';
import { TIPS_MAX, TV_BEAT_MS, castable, openQuestions } from '../src/game/cast.js';
import { allVoted } from '../src/game/vote.js';
import { answers, cleanCallUrl, clueNeeds, holds } from '../src/game/remote.js';
import { cleanPhoto, judgePhoto, photoChecklist } from '../src/game/photo.js';
import { REAL_SIZE } from '../src/game/roomLayout.js';
import { SHOUTS, type Shout, cleanWalk } from '../src/game/walk.js';
import { callNow, canCall } from '../src/game/call.js';
import { HOME_SPOTS, canAsk, canSearch, judge } from '../src/game/home.js';
import { DUO_FORCE, duoAnswer, duoPending, duoReader, duosOf } from '../src/game/duo.js';
import { FEW, blankOptions, formFull, formNeeds, formOf, formWrong, readsLeft } from '../src/game/form.js';
import { pieceOpen, piecesOf, theoryFull, theoryWrong } from '../src/game/theory.js';

/** Fotos buenas que se guardan por tarea, como mucho (luego solo las que aportan algo). */
const PHOTOS_MAX = 24;

export class GameError extends Error {}

const fail = (code: string): never => {
  throw new GameError(code);
};

const cleanName = (s: unknown) =>
  String(s ?? '')
    .replace(/[\u0000-\u001f]/g, '')
    .trim()
    .slice(0, 20) || '—';

export function validCaseRef(ref: unknown): CaseRef {
  const r = ref as CaseRef;
  if (!r || typeof r.id !== 'string' || r.id.length > 64) fail('unknown-case');
  if (r.gen) {
    const g = r.gen;
    const ok =
      Number.isInteger(g.seed) &&
      [1, 2, 3, 4].includes(g.difficulty) &&
      Number.isFinite(g.minutes) &&
      g.minutes > 0 &&
      g.minutes < 300 &&
      Number.isInteger(g.v);
    if (!ok) fail('unknown-case');
    const clean: CaseRef = { id: r.id, gen: { seed: g.seed >>> 0, difficulty: g.difficulty, minutes: g.minutes, v: g.v, ...(g.express === true && g.difficulty === 1 ? { express: true as const } : {}) } };
    if (!buildCase(clean, 'es')) fail('unknown-case');
    return clean;
  }
  if (!buildCase({ id: r.id }, 'es')) fail('unknown-case');
  // Nivel adaptado: solo en capítulos de campaña (ver adapt.ts).
  if (r.lvl !== undefined) {
    if (![1, 2, 3, 4].includes(r.lvl) || !CHAPTER_IDS.has(r.id)) fail('unknown-case');
    return { id: r.id, lvl: r.lvl };
  }
  return { id: r.id };
}

/** Rango del Expediente que manda un móvil (0–8), o undefined si no es válido o no juega con cuenta. */
const cleanRank = (r: unknown) => (typeof r === 'number' && Number.isInteger(r) && r >= 0 && r <= 8 ? r : undefined);

/**
 * Campañas adaptativas: al empezar, un capítulo pasa al nivel del equipo (rango medio de quien juega con cuenta),
 * salvo que quien creó la sala lo quiera «como está escrito». Queda fijado en `caseRef.lvl` para toda la partida.
 */
export function freezeLevel(s: RoomState) {
  const id = s.caseRef.id;
  if (s.caseRef.gen || !CHAPTER_IDS.has(id)) return;
  const written = buildCase({ id }, 'es')?.difficulty;
  if (!written) return;
  const lvl = s.fixedLevel ? written : teamLevel(written, s.players.map((p) => p.rank).filter((r): r is number => r !== undefined));
  s.caseRef = lvl === written ? { id } : { id, lvl };
}

/** Fase 86: la llamada anónima se decide al empezar y queda en `caseRef.call`: el caso no cambia a media partida. */
export function setCall(s: RoomState) {
  const c = buildCase(s.caseRef, 'es');
  if (c && canCall(c)) s.caseRef = { ...s.caseRef, call: true };
}

/** Fase 87: la orden de registro, igual. */
export function setHome(s: RoomState) {
  const c = buildCase(s.caseRef, 'es');
  if (c && canSearch(c)) s.caseRef = { ...s.caseRef, home: true };
}

function pushLog(s: RoomState, e: LogEntry) {
  s.log.push(e);
  if (s.log.length > 80) s.log.splice(0, s.log.length - 80);
}

/** Id corto para notas, correo y mensajes de la radio. */
const newId = (now: number) => `${now.toString(36)}${Math.random().toString(36).slice(2, 6)}`;

/** Destino de un mensaje a distancia: '*' (todo el equipo) u otro jugador de la sala. */
function cleanTo(s: RoomState, playerId: string, to: unknown): string {
  if (to === undefined || to === '*') return '*';
  if (typeof to !== 'string' || to === playerId || !s.players.some((p) => p.id === to)) fail('bad-request');
  return to as string;
}

/** Texto de la radio: sin caracteres de control y con un largo máximo. */
const cleanText = (t: unknown, max: number) =>
  typeof t === 'string'
    ? t
        .replace(/[\u0000-\u0008\u000b-\u001f]/g, '')
        .trim()
        .slice(0, max)
    : '';

function nextColor(players: Player[]) {
  for (let c = 0; c < MAX_PLAYERS; c++) if (!players.some((p) => p.color === c)) return c;
  return players.length % MAX_PLAYERS;
}

export function newRoom(code: string, playerId: string, action: Extract<Action, { type: 'create' }>, now: number): RoomState {
  const caseRef = validCaseRef(action.caseRef);
  const s: RoomState = {
    code,
    rev: 1,
    createdAt: now,
    updatedAt: now,
    caseRef,
    phase: 'lobby',
    players: [],
    solved: {},
    hints: [],
    mistakes: 0,
    marks: {},
    accusations: [],
    log: [],
  };
  if (action.fixed === true) s.fixedLevel = true;
  if (!action.tv) {
    const rank = cleanRank(action.rank);
    const dipl = cleanDiplomaIds(action.dipl);
    const av = cleanAvatar(action.av);
    s.players.push({ id: playerId, name: cleanName(action.name), color: 0, roles: [], joinedAt: now, seenAt: now, ...(rank !== undefined ? { rank } : {}), ...(dipl ? { dipl } : {}), ...(av ? { av } : {}) });
    pushLog(s, { at: now, kind: 'join', by: playerId });
  }
  return s;
}

export interface ApplyResult {
  state: RoomState;
  correct?: boolean;
  /** false = no hay cambios que guardar (p. ej. un ping reciente). */
  dirty: boolean;
}

export function applyAction(prev: RoomState, playerId: string, action: Action, now: number): ApplyResult {
  const s: RoomState = structuredClone(prev);
  const me = s.players.find((p) => p.id === playerId);
  // El caso tal y como se juega (con los ajustes en directo de las campañas adaptativas).
  const caseData = () => liveCase(buildCase(s.caseRef, 'es') ?? fail('unknown-case'), s);
  let correct: boolean | undefined;

  // La tele no es un jugador: solo avisa de que está abierta.
  if (action.type !== 'join' && action.type !== 'tv' && !me) fail('not-in-room');
  if (me) me.seenAt = now;

  switch (action.type) {
    case 'create':
      fail('bad-request');
      break;
    case 'join': {
      const rank = cleanRank(action.rank);
      const dipl = cleanDiplomaIds(action.dipl);
      const av = cleanAvatar(action.av);
      if (me) {
        me.name = cleanName(action.name);
        me.seenAt = now;
        if (rank !== undefined) me.rank = rank;
        if (dipl) me.dipl = dipl;
        if (av) me.av = av;
        break;
      }
      if (s.players.length >= MAX_PLAYERS) fail('full');
      s.players.push({
        id: playerId,
        name: cleanName(action.name),
        color: nextColor(s.players),
        roles: [],
        joinedAt: now,
        seenAt: now,
        ...(rank !== undefined ? { rank } : {}),
        ...(dipl ? { dipl } : {}),
        ...(av ? { av } : {}),
      });
      pushLog(s, { at: now, kind: 'join', by: playerId });
      break;
    }
    case 'leave': {
      s.players = s.players.filter((p) => p.id !== playerId);
      if (s.cast?.by === playerId) delete s.cast;
      pushLog(s, { at: now, kind: 'leave', by: playerId });
      if (s.phase === 'playing') s.players = autoAssign(s.players);
      break;
    }
    case 'rename':
      me!.name = cleanName(action.name);
      break;
    case 'role': {
      if (!ROLE_IDS.includes(action.role)) fail('bad-request');
      if (s.phase === 'ended') fail('wrong-phase');
      if (action.take) {
        for (const p of s.players) p.roles = p.roles.filter((r) => r !== action.role);
        me!.roles.push(action.role);
        me!.roles.sort((a, b) => ROLE_IDS.indexOf(a) - ROLE_IDS.indexOf(b));
        if (s.phase === 'playing') pushLog(s, { at: now, kind: 'role', by: playerId, role: action.role });
      } else {
        if (s.phase !== 'lobby') fail('wrong-phase');
        me!.roles = me!.roles.filter((r) => r !== action.role);
      }
      break;
    }
    case 'autoAssign':
      if (s.phase !== 'lobby') fail('wrong-phase');
      s.players = autoAssign(s.players);
      break;
    case 'options': {
      const { cards, remote } = action;
      if (cards === undefined && remote === undefined) fail('bad-request');
      if ((cards !== undefined && typeof cards !== 'boolean') || (remote !== undefined && typeof remote !== 'boolean')) fail('bad-request');
      if (s.phase === 'ended') fail('wrong-phase');
      // Las tarjetas impresas se eligen antes de empezar; jugar a distancia se puede cambiar también durante la partida.
      if (cards !== undefined) {
        if (s.phase !== 'lobby') fail('wrong-phase');
        if (cards) s.cards = true;
        else delete s.cards;
      }
      if (remote !== undefined) {
        if (remote) s.remote = true;
        else delete s.remote;
      }
      break;
    }
    case 'start':
      if (s.phase !== 'lobby') fail('wrong-phase');
      if (s.players.length < MIN_PLAYERS) fail('too-few-players');
      s.players = autoAssign(s.players);
      freezeLevel(s);
      if (action.call === true) setCall(s);
      if (action.home === true) setHome(s);
      s.phase = 'playing';
      s.startedAt = now;
      if (duosOf(caseData()).size) s.duo = {};
      pushLog(s, { at: now, kind: 'start', by: playerId });
      break;
    case 'pickup': {
      if (s.phase !== 'playing') fail('wrong-phase');
      const task = callNow(caseData(), s) ?? fail('bad-request');
      if (!rolesOf(s, playerId).includes(task.role)) fail('not-your-task');
      if (s.pickup) return { state: prev, dirty: false };
      s.pickup = { at: now, by: playerId };
      break;
    }
    case 'warrant': {
      if (s.phase !== 'playing') fail('wrong-phase');
      const c = caseData();
      if (!canAsk(c, s) || !c.suspects.some((x) => x.id === action.suspectId)) fail('bad-request');
      const ids = action.clues;
      const seen = new Set(boardClues(c, s).map((b) => b.clue.id));
      if (!Array.isArray(ids) || ids.length !== 2 || ids[0] === ids[1] || !ids.every((id) => seen.has(id))) fail('bad-request');
      const says = judge(c, ids, action.suspectId);
      correct = says.ok;
      if (says.ok) {
        s.warrant = { at: now, by: playerId, suspect: action.suspectId, clues: [...ids] };
        delete s.refused;
      } else {
        // Molestar al juez con algo que no se sostiene cuenta como un error.
        s.mistakes++;
        s.refused = { at: now, by: playerId, suspect: action.suspectId, clue: says.clue, why: says.why };
      }
      pushLog(s, { at: now, kind: 'warrant', by: playerId, suspect: action.suspectId, ok: says.ok });
      break;
    }
    case 'ping':
      if (now - prev.players.find((p) => p.id === playerId)!.seenAt < 20_000) return { state: prev, dirty: false };
      break;
    case 'solve': {
      if (s.phase !== 'playing') fail('wrong-phase');
      const c = caseData();
      const task = findTask(c, action.taskId) ?? fail('bad-request');
      if (!rolesOf(s, playerId).includes(task.role)) fail('not-your-task');
      const st = taskStatus(c, s, task);
      if (st === 'solved') {
        correct = true;
        return { state: prev, correct, dirty: false };
      }
      if (st === 'locked') fail('locked');
      correct = checkAnswer(c, task, action.answer, s);
      if (correct) {
        s.solved[task.id] = { by: playerId, at: now };
        pushLog(s, { at: now, kind: 'solve', by: playerId, task: task.id });
      } else if (task.kind !== 'search') {
        s.mistakes++;
        s.errs = { ...(s.errs ?? {}), [task.id]: (s.errs?.[task.id] ?? 0) + 1 };
        pushLog(s, { at: now, kind: 'mistake', by: playerId, task: task.id });
      } else {
        return { state: prev, correct, dirty: false };
      }
      break;
    }
    case 'hint': {
      if (s.phase !== 'playing') fail('wrong-phase');
      const c = caseData();
      const task = findTask(c, action.taskId) ?? fail('bad-request');
      if (!rolesOf(s, playerId).includes(task.role)) fail('not-your-task');
      if (s.solved[task.id]) fail('wrong-phase');
      // Un nivel más de ayuda (las escritas y, al final, la solución).
      if (hintLevel(s, task.id) >= hintSteps(task, c.adapt)) fail('no-more-hints');
      s.hints.push(task.id);
      pushLog(s, { at: now, kind: 'hint', by: playerId, task: task.id });
      break;
    }
    case 'assist': {
      // «Que la app haga las cuentas»: una técnica con cálculo a mano pasa a automático (cuesta como una ayuda).
      if (s.phase !== 'playing') fail('wrong-phase');
      const c = caseData();
      const task = findTask(c, action.taskId) ?? fail('bad-request');
      if (!rolesOf(s, playerId).includes(task.role)) fail('not-your-task');
      if (!canAssist(c, s, task)) fail('bad-request');
      const live = { ...(s.live ?? {}) };
      live.calc = { ...(live.calc ?? {}), [task.id]: 'auto' };
      live.assist = [...(live.assist ?? []), task.id];
      s.live = live;
      pushLog(s, { at: now, kind: 'assist', by: playerId, task: task.id });
      break;
    }
    case 'mark': {
      const c = caseData();
      if (!c.suspects.some((x) => x.id === action.suspectId)) fail('bad-request');
      if (action.mark === null) delete s.marks[action.suspectId];
      else if (action.mark === 'cleared' || action.mark === 'suspect') s.marks[action.suspectId] = action.mark;
      else fail('bad-request');
      break;
    }
    case 'note': {
      // Cualquier jugador puede dejar una nota para el equipo, en cualquier fase.
      const text = typeof action.text === 'string' ? action.text.replace(/\s+$/g, '').trim().slice(0, NOTE_MAX_CHARS) : '';
      if (!text) fail('bad-request');
      const notes = [...(s.notes ?? []), { id: newId(now), by: playerId, text, at: now }];
      s.notes = notes.slice(-NOTES_MAX);
      break;
    }
    case 'unnote': {
      const note = (s.notes ?? []).find((n) => n.id === action.id) ?? fail('bad-request');
      if (note.by !== playerId) fail('bad-request');
      s.notes = s.notes!.filter((n) => n.id !== action.id);
      break;
    }
    case 'pin': {
      // Tablón con hilos: cualquiera relaciona una pista del tablón con un sospechoso (o quita el hilo).
      if (s.phase !== 'playing') fail('wrong-phase');
      const c = caseData();
      if (!boardClues(c, s).some((b) => b.clue.id === action.clueId)) fail('bad-request');
      const pins = { ...(s.pins ?? {}) };
      if (action.suspectId === null) {
        if (!pins[action.clueId]) return { state: prev, dirty: false };
        delete pins[action.clueId];
      } else {
        if (!c.suspects.some((x) => x.id === action.suspectId)) fail('bad-request');
        if (pins[action.clueId] === action.suspectId) return { state: prev, dirty: false };
        pins[action.clueId] = action.suspectId;
      }
      s.pins = pins;
      pushLog(s, { at: now, kind: 'pin', by: playerId, clue: action.clueId, ...(action.suspectId ? { suspect: action.suspectId } : {}) });
      break;
    }
    case 'tv': {
      // Una señal cada 20 s basta: no se guarda (ni se avisa a los móviles) más a menudo.
      if (prev.tvAt && now - prev.tvAt < TV_BEAT_MS - 2_000) return { state: prev, dirty: false };
      s.tvAt = now;
      break;
    }
    case 'cast': {
      if (s.phase !== 'playing') fail('wrong-phase');
      if (action.taskId === null) {
        // Solo quien lo mandó lo quita (o cualquiera, si quien lo mandó ya no está).
        if (!s.cast || (s.cast.by !== playerId && s.players.some((p) => p.id === s.cast!.by))) return { state: prev, dirty: false };
        delete s.cast;
        break;
      }
      const c = caseData();
      const task = findTask(c, action.taskId) ?? fail('bad-request');
      if (!castable(task)) fail('bad-request');
      if (!rolesOf(s, playerId).includes(task.role)) fail('not-your-task');
      if (taskStatus(c, s, task) === 'locked') fail('locked');
      const same = s.cast?.taskId === task.id && s.cast.by === playerId;
      const cast: Cast = same ? { ...s.cast! } : { taskId: task.id, by: playerId, at: now };
      if (action.asked !== undefined) {
        if (task.kind !== 'interview') return fail('bad-request');
        if (!Array.isArray(action.asked) || action.asked.length > task.questions.length) fail('bad-request');
        const ids = new Set(task.questions.map((q) => q.id));
        if (!action.asked.every((id) => typeof id === 'string' && ids.has(id)) || new Set(action.asked).size !== action.asked.length) fail('bad-request');
        cast.asked = [...action.asked];
        // Lo que ya se ha preguntado deja de ser una sugerencia.
        if (cast.tips) cast.tips = cast.tips.filter((t) => !cast.asked!.includes(t.q));
      }
      if (action.frame !== undefined) {
        if (task.kind !== 'frames' || !Number.isInteger(action.frame) || action.frame < 0 || action.frame >= task.frames.length) fail('bad-request');
        cast.frame = action.frame;
      }
      if (action.play) {
        if (task.kind !== 'confront') fail('bad-request');
        cast.play = (cast.play ?? 0) + 1;
      }
      if (action.walk !== undefined) {
        if (task.kind !== 'search' && task.kind !== 'home') return fail('bad-request');
        cast.walk = cleanWalk(action.walk, task.kind === 'home' ? HOME_SPOTS : task.scene.items.map((i) => i.id)) ?? fail('bad-request');
      }
      if (same && JSON.stringify(cast) === JSON.stringify(s.cast)) return { state: prev, dirty: false };
      if (!same) pushLog(s, { at: now, kind: 'cast', by: playerId, task: task.id });
      s.cast = cast;
      break;
    }
    case 'tip': {
      // Interrogatorio en directo: cualquiera sugiere desde su móvil una pregunta que aún se pueda hacer.
      const live = s.cast;
      if (s.phase !== 'playing' || !live) return fail('wrong-phase');
      const task = findTask(caseData(), live.taskId);
      if ((task?.kind === 'search' || task?.kind === 'home') && live.walk) {
        // Paseo por la escena: «¡a la izquierda!». Se queda el último.
        const k = action.questionId as Shout;
        if (!SHOUTS.includes(k) || playerId === live.by) fail('bad-request');
        s.cast = { ...live, say: { by: playerId, k, at: now } };
        break;
      }
      if (!task || task.kind !== 'interview') return fail('bad-request');
      const open = openQuestions(task as InterviewTask, live.asked ?? []);
      if (!open.some((q) => q.id === action.questionId)) fail('bad-request');
      const tips = live.tips ?? [];
      if (tips.some((t) => t.q === action.questionId)) return { state: prev, dirty: false };
      s.cast = { ...live, tips: [...tips, { by: playerId, q: action.questionId }].slice(-TIPS_MAX) };
      break;
    }
    case 'vote': {
      if (s.phase !== 'playing') return fail('wrong-phase');
      const v = s.vote;
      switch (action.op) {
        case 'open':
          // Una votación abierta no se reinicia; una ya revelada se sustituye por otra nueva.
          if (v && !v.revealedAt) return { state: prev, dirty: false };
          s.vote = { at: now, by: playerId, ...(action.mode === 'team' ? { mode: 'team' as const } : {}), ballots: {} };
          pushLog(s, { at: now, kind: 'vote', by: playerId, ...(s.vote.mode ? { team: true } : {}) });
          break;
        case 'cast': {
          if (!v || v.revealedAt) return fail('wrong-phase');
          if (!caseData().suspects.some((x) => x.id === action.suspectId)) return fail('bad-request');
          if (v.ballots[playerId] === action.suspectId) return { state: prev, dirty: false };
          v.ballots[playerId] = action.suspectId;
          if (allVoted(s, v, now)) {
            v.revealedAt = now;
            pushLog(s, { at: now, kind: 'reveal', by: playerId, ...(v.mode ? { team: true } : {}) });
          }
          break;
        }
        case 'reveal':
          if (!v || v.revealedAt) return { state: prev, dirty: false };
          if (!Object.keys(v.ballots).length) return fail('no-votes');
          v.revealedAt = now;
          pushLog(s, { at: now, kind: 'reveal', by: playerId, ...(v.mode ? { team: true } : {}) });
          break;
        case 'close':
          if (!v) return { state: prev, dirty: false };
          delete s.vote;
          break;
        default:
          return fail('bad-request');
      }
      break;
    }
    case 'theory': {
      // La recreación: cada pieza la pone quien lleva el rol que la averiguó; reproducirla, cualquiera.
      if (s.phase !== 'playing') return fail('wrong-phase');
      const ps = piecesOf(caseData());
      const was = s.theory ?? { picks: {}, tries: 0 };
      if (!ps.length || was.ok) return fail('wrong-phase');
      if (action.op === 'pick') {
        const piece = ps.find((p) => p.id === action.piece) ?? fail('bad-request');
        if (!rolesOf(s, playerId).includes(piece.role)) fail('not-your-task');
        if (!pieceOpen(s, piece)) fail('locked');
        if (!piece.options.some((o) => o.id === action.value)) fail('bad-request');
        if (was.picks[piece.id]?.v === action.value) return { state: prev, dirty: false };
        // La que no encajaba deja de estar en rojo al cambiarla.
        const run = was.run && { ...was.run, wrong: was.run.wrong.filter((x) => x !== piece.id) };
        s.theory = { ...was, ...(run ? { run } : {}), picks: { ...was.picks, [piece.id]: { v: action.value, by: playerId } } };
        break;
      }
      if (action.op !== 'run') return fail('bad-request');
      if (!theoryFull(s, ps)) return fail('locked');
      const wrong = theoryWrong(s, ps);
      s.theory = { ...was, tries: was.tries + 1, run: { at: now, by: playerId, wrong }, ...(wrong.length ? {} : { ok: now }) };
      correct = !wrong.length;
      pushLog(s, { at: now, kind: 'theory', by: playerId, ok: correct });
      break;
    }
    case 'form': {
      // El informe con huecos: lo rellena cualquiera del equipo y, entero, se presenta. Solo se dice si pasa de dos fallos.
      if (s.phase !== 'playing') return fail('wrong-phase');
      const c = caseData();
      const f = formOf(c);
      if (!f || formNeeds(c, s).length) return fail('locked');
      const was = s.form ?? { picks: {}, reads: 0 };
      if (action.op === 'pick') {
        const b = f.blanks.find((x) => x.id === action.blank) ?? fail('bad-request');
        if (!blankOptions(c, s, b).includes(action.value)) fail('bad-request');
        if (was.picks[b.id]?.v === action.value) return { state: prev, dirty: false };
        s.form = { ...was, picks: { ...was.picks, [b.id]: { v: action.value, by: playerId } } };
        break;
      }
      if (action.op !== 'read') return fail('bad-request');
      // Con el crimen recreado, el cómo ya está demostrado: no hace falta ponerlo.
      const picks = s.theory?.ok ? { ...was.picks, how: { v: c.solution.methodId, by: was.picks.how?.by ?? playerId } } : was.picks;
      s.form = { ...was, picks };
      if (!formFull(s, f) || !readsLeft(s)) return fail('locked');
      const few = formWrong(s, f).length <= FEW;
      s.form = { picks, reads: was.reads + 1, last: { at: now, by: playerId, few } };
      correct = few;
      pushLog(s, { at: now, kind: 'form', by: playerId, ok: few });
      break;
    }
    case 'duo': {
      // Prueba y manual: el aparato lo abre quien lleva la tarea, con lo que le dicta quien tiene el manual.
      if (s.phase !== 'playing') return fail('wrong-phase');
      const c = caseData();
      const task = findTask(c, action.taskId) ?? fail('bad-request');
      if (!rolesOf(s, playerId).includes(task.role)) fail('not-your-task');
      if (taskStatus(c, s, task) === 'locked') fail('locked');
      const kind = duoPending(c, s, task);
      // Ya abierto (dos toques seguidos, dos móviles): no es un error.
      if (!kind) return { state: prev, correct: true, dirty: false };
      const was = s.duo![task.id];
      if (action.op === 'open') {
        if (was) return { state: prev, dirty: false };
        s.duo = { ...s.duo, [task.id]: { at: now, by: playerId, miss: 0 } };
        break;
      }
      const st = was ?? { at: now, by: playerId, miss: 0 };
      const slip = (n: number) => {
        s.mistakes += n;
        s.errs = { ...(s.errs ?? {}), [task.id]: (s.errs?.[task.id] ?? 0) + n };
      };
      if (action.op === 'force') {
        slip(DUO_FORCE);
        s.duo = { ...s.duo, [task.id]: { ...st, ok: now, forced: true } };
        pushLog(s, { at: now, kind: 'duo', by: playerId, task: task.id, ok: true });
        correct = true;
        break;
      }
      if (action.op !== 'try' || typeof action.value !== 'string') return fail('bad-request');
      correct = action.value === duoAnswer(c, task.id, st.miss);
      if (!correct) slip(1);
      s.duo = { ...s.duo, [task.id]: correct ? { ...st, ok: now } : { ...st, miss: st.miss + 1 } };
      const reader = duoReader(s.players, task, kind)?.id;
      pushLog(s, { at: now, kind: 'duo', by: playerId, task: task.id, ok: correct, ...(reader ? { with: reader } : {}) });
      break;
    }
    case 'pass': {
      // A distancia: pasar una pista 🔒 que tengo (la encontré o me la pasaron) a otro jugador o a todo el equipo.
      if (!s.remote) fail('bad-request');
      if (s.phase !== 'playing') fail('wrong-phase');
      const c = caseData();
      const clue = c.clues[action.clueId];
      if (!clue?.private || !holds(c, s, playerId, action.clueId)) fail('bad-request');
      const to = cleanTo(s, playerId, action.to);
      const mail = s.mail ?? [];
      // Ya la tiene: la encontró él (o su rol), se la pasaron a él o al equipo.
      const target = to === '*' ? null : to;
      if (target && holds(c, s, target, action.clueId)) return { state: prev, dirty: false };
      if (mail.some((m) => m.kind === 'clue' && m.clue === action.clueId && m.from === playerId && m.to === to)) return { state: prev, dirty: false };
      const needs = clueNeeds(c);
      for (const m of mail) if (answers(needs, m, action.clueId, playerId, to)) m.done = now;
      s.mail = [...mail, { id: newId(now), at: now, from: playerId, to, kind: 'clue' as const, clue: action.clueId }].slice(-MAIL_MAX);
      break;
    }
    case 'ask': {
      // A distancia: pedir el dato que le falta a una tarea mía (a un jugador o a todo el equipo).
      if (!s.remote) fail('bad-request');
      if (s.phase !== 'playing') fail('wrong-phase');
      const c = caseData();
      const task = findTask(c, action.taskId) ?? fail('bad-request');
      if (!rolesOf(s, playerId).includes(task.role)) fail('not-your-task');
      if (s.solved[task.id]) fail('wrong-phase');
      const to = cleanTo(s, playerId, action.to);
      const mail = s.mail ?? [];
      if (mail.some((m) => m.kind === 'ask' && !m.done && m.task === task.id && m.from === playerId && m.to === to)) return { state: prev, dirty: false };
      s.mail = [...mail, { id: newId(now), at: now, from: playerId, to, kind: 'ask' as const, task: task.id }].slice(-MAIL_MAX);
      break;
    }
    case 'say': {
      // A distancia: un mensaje escrito en la radio del equipo (también en la sala de espera).
      if (!s.remote) fail('bad-request');
      const text = cleanText(action.text, CHAT_MAX_CHARS);
      if (!text) fail('bad-request');
      const to = cleanTo(s, playerId, action.to);
      s.chat = [...(s.chat ?? []), { id: newId(now), at: now, by: playerId, to, text }].slice(-CHAT_MAX);
      break;
    }
    case 'voice': {
      // Walkie-talkie: el audio ya está guardado aparte (lo hace handler.ts); aquí queda su id y su duración.
      if (!s.remote) fail('bad-request');
      const ms = Math.round(Number(action.ms));
      if (!Number.isFinite(ms) || ms < VOICE_MIN_MS || ms > VOICE_MAX_MS + 1_000) fail('bad-request');
      if (typeof action.clip !== 'string' || !/^[a-z0-9]{6,24}$/.test(action.clip)) fail('bad-request');
      const to = cleanTo(s, playerId, action.to);
      s.chat = [...(s.chat ?? []), { id: action.clip!, at: now, by: playerId, to, voice: Math.min(ms, VOICE_MAX_MS) }].slice(-CHAT_MAX);
      break;
    }
    case 'photo': {
      // Fotografía forense (fase 45): el servidor juzga la foto igual que el móvil y guarda solo las buenas. Una foto
      // mala no cuenta como error (el instructor ya ha dicho qué falla). Con el reportaje completo, se resuelve.
      if (s.phase !== 'playing') fail('wrong-phase');
      const c = caseData();
      const task = findTask(c, action.taskId) ?? fail('bad-request');
      if (task.kind !== 'photo') return fail('bad-request');
      if (!rolesOf(s, playerId).includes(task.role)) fail('not-your-task');
      const st = taskStatus(c, s, task);
      if (st === 'locked') fail('locked');
      if (st === 'solved') return { state: prev, correct: true, dirty: false };
      const photo = cleanPhoto(action.photo) ?? fail('bad-request');
      const half = REAL_SIZE[task.room.kind] / 2;
      correct = judgePhoto(photo, half).ok;
      if (!correct) return { state: prev, correct, dirty: false };
      const had = s.photos?.[task.id] ?? [];
      if (had.some((p) => p.id === photo.id)) return { state: prev, correct, dirty: false };
      const list = [...had, { ...photo, by: playerId, at: now }];
      // Lleno, solo entra una foto que cubra algo nuevo (cada una pesa unos cientos de bytes).
      const count = (ph: typeof list) => {
        const k = photoChecklist(task.marks, ph, half);
        return k.general.length + k.mid.length + k.detail.length;
      };
      if (had.length >= PHOTOS_MAX && count(list) <= count(had)) return { state: prev, correct, dirty: false };
      s.photos = { ...(s.photos ?? {}), [task.id]: list };
      if (photoChecklist(task.marks, list, half).done) {
        s.solved[task.id] = { by: playerId, at: now };
        pushLog(s, { at: now, kind: 'solve', by: playerId, task: task.id });
      }
      break;
    }
    case 'look': {
      // «Mirad esto»: una pista del tablón o un sospechoso, para todo el equipo. Sin nada, se quita.
      if (!s.remote) fail('bad-request');
      if (s.phase !== 'playing') fail('wrong-phase');
      if (!action.clueId && !action.suspectId) {
        if (!s.look) return { state: prev, dirty: false };
        delete s.look;
        break;
      }
      const c = caseData();
      if (action.clueId && !boardClues(c, s).some((b) => b.clue.id === action.clueId)) fail('bad-request');
      if (action.suspectId && !c.suspects.some((x) => x.id === action.suspectId)) fail('bad-request');
      s.look = { by: playerId, at: now, ...(action.clueId ? { clue: action.clueId } : { suspect: action.suspectId }) };
      break;
    }
    case 'call': {
      // El enlace de la videollamada del equipo (lo pone cualquiera; null lo quita).
      if (!s.remote) fail('bad-request');
      if (action.url === null) {
        if (!s.call) return { state: prev, dirty: false };
        delete s.call;
        break;
      }
      const url = cleanCallUrl(action.url, CALL_MAX_CHARS) ?? fail('bad-url');
      if (s.call === url) return { state: prev, dirty: false };
      s.call = url;
      break;
    }
    case 'accuse': {
      if (s.phase !== 'playing') fail('wrong-phase');
      if (!rolesOf(s, playerId).includes('inspector')) fail('not-inspector');
      if (accusationsLeft(s) <= 0) fail('no-accusations');
      const c = caseData();
      const valid =
        c.suspects.some((x) => x.id === action.suspectId) &&
        c.methods.some((x) => x.id === action.methodId) &&
        c.motives.some((x) => x.id === action.motiveId);
      if (!valid) fail('bad-request');
      const ev = evaluateAccusation(c, action);
      correct = ev.culpritOk;
      s.accusations.push({
        by: playerId,
        at: now,
        suspectId: action.suspectId,
        methodId: action.methodId,
        motiveId: action.motiveId,
        correct: ev.culpritOk,
      });
      pushLog(s, { at: now, kind: 'accuse', by: playerId, ok: ev.culpritOk });
      delete s.vote;
      if (ev.culpritOk || accusationsLeft(s) <= 0) {
        s.phase = 'ended';
        s.endedAt = now;
        s.result = computeResult(c, s, now);
        pushLog(s, { at: now, kind: 'end', ok: s.result.solved });
      }
      break;
    }
    default:
      fail('bad-request');
  }

  if (s.phase === 'ended') {
    delete s.cast;
    delete s.vote;
    delete s.look;
  }
  // Campañas adaptativas: tras resolver, fallar, pedir ayuda o la señal periódica, ¿se atascan o van sobrados?
  if (s.phase === 'playing' && liveOn(s) && (action.type === 'solve' || action.type === 'hint' || action.type === 'ping')) {
    const c = caseData();
    const dir = paceCheck(c, s, now);
    if (dir) {
      s.live = applyShift(c, s, dir, now).live;
      pushLog(s, { at: now, kind: 'level', dir });
    }
  }
  s.rev = prev.rev + 1;
  s.updatedAt = now;
  return { state: s, correct, dirty: true };
}
