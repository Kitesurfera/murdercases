// Informe final de la partida (fase 42). Se construye con lo que guarda la sala: tareas resueltas (quién y cuándo),
// el registro (errores, ayudas, hilos, votos), las acusaciones y el tablón. Sale:
//   · las dos o tres pistas clave (en la tele, justo antes de la reconstrucción) y la investigación paso a paso,
//   · dónde se equivocó el equipo: las pruebas que dejaban libre al acusado y el señuelo que los despistó,
//   · un premio para cada jugador, siempre por algo que hizo bien (nadie queda señalado como el peor).
// Puro y sin textos: la interfaz lo pinta en cada idioma.
import { CASE_REPORTS } from './cases/report.js';
import { discoveredClues } from './engine.js';
import { TASK_POINTS } from './score.js';
import type { Case, CaseReportData, RoleId, RoomState } from './types.js';

/** Lo que el informe necesita de la sala (también lo que se guarda en el archivo para verlo después). */
export type ReportInput = Pick<RoomState, 'code' | 'caseRef' | 'players' | 'solved' | 'accusations' | 'log' | 'startedAt' | 'endedAt' | 'result'> &
  Partial<Pick<RoomState, 'pins' | 'vote'>>;

export type BeatKind = 'solve' | 'mistake' | 'hint' | 'pin' | 'vote' | 'theory' | 'accuse';

/** Un momento de la investigación, en ms desde el comienzo. */
export interface Beat {
  t: number;
  kind: BeatKind;
  by?: string;
  task?: string;
  /** Pistas que destapó (solve) o la que se ató (pin). */
  clues?: string[];
  suspect?: string;
  ok?: boolean;
  /** Destapó una pista decisiva contra el culpable. */
  key?: boolean;
}

/** Un sospechoso inocente al que el equipo acusó (o votó) y por qué no era él. */
export interface WrongTurn {
  suspect: string;
  how: 'accused' | 'voted';
  t: number;
  by?: string;
  /** Pruebas que lo dejaban libre y estaban en el tablón… */
  cleared: string[];
  /** …y las que no llegaron a encontrar. */
  missed: string[];
  /** Señuelos que apuntaban a él (encontrados) e hilos que el equipo le ató. */
  fooledBy: string[];
}

export type PlayerAwardId = 'key' | 'closer' | 'first' | 'workhorse' | 'toughest' | 'clean' | 'nohints' | 'weaver' | 'finisher' | 'role' | 'team';

export interface PlayerAward {
  player: string;
  id: PlayerAwardId;
  /** Cuántas (tareas, hilos…), según el premio. */
  n?: number;
  task?: string;
  clue?: string;
  role?: RoleId;
}

/** Una pista clave del resumen: quién la sacó y cuándo, o sin dueño si el equipo no llegó a encontrarla. */
export interface KeyMoment {
  clue: string;
  by?: string;
  t?: number;
}
export const TOP_KEYS = 3;

export interface GameReport {
  durationMs: number;
  beats: Beat[];
  /** Pistas decisivas encontradas, en orden, y las que se quedaron sin encontrar. */
  keyFound: { clue: string; by: string; t: number }[];
  keyMissed: string[];
  /** Las dos o tres que resumen el caso (lo único que se enseña antes de la reconstrucción), en orden. */
  top: KeyMoment[];
  wrong: WrongTurn[];
  /** Señuelos que salieron en el tablón y no os engañaron (pista → inocente). */
  dodged: { clue: string; suspect: string }[];
  awards: PlayerAward[];
}

/** Datos de pistas del caso: los generados los traen; los escritos, de la tabla. Solo ids que existen. */
export function reportData(c: Case): CaseReportData {
  const raw = c.report ?? CASE_REPORTS[c.id] ?? { key: [], clears: {} };
  const ok = (id: string) => id in c.clues;
  const sus = new Set(c.suspects.map((x) => x.id));
  const clears: Record<string, string[]> = {};
  for (const [sid, ids] of Object.entries(raw.clears)) if (sus.has(sid) && sid !== c.solution.suspectId) clears[sid] = ids.filter(ok);
  const decoys: Record<string, string> = {};
  for (const [cid, sid] of Object.entries(raw.decoys ?? {})) if (ok(cid) && sus.has(sid) && sid !== c.solution.suspectId) decoys[cid] = sid;
  return { key: raw.key.filter(ok), clears, decoys };
}

const uniq = <T,>(xs: T[]) => [...new Set(xs)];

/** El voto ganador (si se reveló o se votaba a la vista). */
function voteWinner(room: ReportInput): { suspect: string; t: number } | undefined {
  const v = room.vote;
  if (!v || (!v.revealedAt && v.mode !== 'team')) return undefined;
  const tally: Record<string, number> = {};
  for (const sid of Object.values(v.ballots)) if (sid) tally[sid] = (tally[sid] ?? 0) + 1;
  const best = Object.entries(tally).sort((a, b) => b[1] - a[1]);
  if (!best.length || (best[1] && best[1][1] === best[0][1])) return undefined;
  return { suspect: best[0][0], t: (v.revealedAt ?? v.at) - (room.startedAt ?? v.at) };
}

export function buildReport(c: Case, room: ReportInput): GameReport {
  const t0 = room.startedAt ?? 0;
  const end = room.endedAt ?? t0 + (room.result?.timeMs ?? 0);
  const rel = (at: number) => Math.max(0, at - t0);
  const data = reportData(c);
  const keySet = new Set(data.key);

  // ---- La investigación, paso a paso ----
  const beats: Beat[] = [];
  const solvedList = Object.entries(room.solved)
    .map(([task, s]) => ({ task, ...s }))
    .sort((a, b) => a.at - b.at);
  const found = new Map<string, { by: string; t: number }>();
  const got = discoveredClues(c, room);
  for (const s of solvedList) {
    const reveals = got.filter((d) => d.task.id === s.task).map((d) => d.clue.id);
    for (const id of reveals) if (!found.has(id)) found.set(id, { by: s.by, t: rel(s.at) });
    beats.push({ t: rel(s.at), kind: 'solve', by: s.by, task: s.task, clues: reveals, ...(reveals.some((id) => keySet.has(id)) ? { key: true } : {}) });
  }
  // Del registro (los últimos 80 avisos de la sala): errores, ayudas, hilos y la votación.
  for (const e of room.log) {
    if (e.kind === 'mistake') beats.push({ t: rel(e.at), kind: 'mistake', by: e.by, task: e.task });
    else if (e.kind === 'hint' || e.kind === 'assist') beats.push({ t: rel(e.at), kind: 'hint', by: e.by, task: e.task });
    else if (e.kind === 'pin' && e.clue) beats.push({ t: rel(e.at), kind: 'pin', by: e.by, clues: [e.clue], ...(e.suspect ? { suspect: e.suspect } : {}) });
    else if (e.kind === 'reveal') beats.push({ t: rel(e.at), kind: 'vote', by: e.by });
    else if (e.kind === 'theory' && e.ok) beats.push({ t: rel(e.at), kind: 'theory', by: e.by, ok: true });
  }
  for (const a of room.accusations) beats.push({ t: rel(a.at), kind: 'accuse', by: a.by, suspect: a.suspectId, ok: a.correct });
  const order: Record<BeatKind, number> = { solve: 0, pin: 1, hint: 2, mistake: 3, vote: 4, theory: 5, accuse: 6 };
  beats.sort((a, b) => a.t - b.t || order[a.kind] - order[b.kind]);

  // ---- Pistas decisivas ----
  const keyFound = data.key
    .filter((id) => found.has(id))
    .map((id) => ({ clue: id, ...found.get(id)! }))
    .sort((a, b) => a.t - b.t);
  const keyMissed = data.key.filter((id) => !found.has(id));
  // El resumen: las primeras de la lista del caso (van por importancia) que encontraron; si no hay ni dos, las que faltaron.
  const best = data.key.filter((id) => found.has(id)).slice(0, TOP_KEYS);
  const top: KeyMoment[] = [...keyFound.filter((k) => best.includes(k.clue)), ...keyMissed.slice(0, Math.max(0, 2 - best.length)).map((clue) => ({ clue }))];

  // ---- Dónde os equivocasteis ----
  // Hilos atados a cada sospechoso: los del tablón al final y los que se ataron por el camino (registro).
  const pinned: Record<string, string[]> = {};
  const pin = (sid: string, cid: string) => (pinned[sid] = uniq([...(pinned[sid] ?? []), cid]));
  for (const e of room.log) if (e.kind === 'pin' && e.clue && e.suspect) pin(e.suspect, e.clue);
  for (const [cid, sid] of Object.entries(room.pins ?? {})) pin(sid, cid);
  const turn = (suspect: string, how: WrongTurn['how'], t: number, by?: string): WrongTurn => {
    const clears = data.clears[suspect] ?? [];
    const decoys = Object.entries(data.decoys ?? {})
      .filter(([cid, sid]) => sid === suspect && found.has(cid))
      .map(([cid]) => cid);
    return {
      suspect,
      how,
      t,
      ...(by ? { by } : {}),
      cleared: clears.filter((id) => found.has(id)),
      missed: clears.filter((id) => !found.has(id)),
      fooledBy: uniq([...decoys, ...(pinned[suspect] ?? []).filter((id) => !clears.includes(id))]),
    };
  };
  const wrong: WrongTurn[] = [];
  for (const a of room.accusations) {
    if (a.suspectId === c.solution.suspectId || wrong.some((w) => w.suspect === a.suspectId)) continue;
    wrong.push(turn(a.suspectId, 'accused', rel(a.at), a.by));
  }
  const vw = voteWinner(room);
  if (vw && vw.suspect !== c.solution.suspectId && !wrong.some((w) => w.suspect === vw.suspect)) wrong.push(turn(vw.suspect, 'voted', vw.t));
  const misled = new Set(wrong.map((w) => w.suspect));
  const dodged = Object.entries(data.decoys ?? {})
    .filter(([cid, sid]) => found.has(cid) && !misled.has(sid))
    .map(([clue, suspect]) => ({ clue, suspect }));

  return {
    durationMs: Math.max(0, end - t0),
    beats,
    keyFound,
    keyMissed,
    top,
    wrong,
    dodged,
    awards: playerAwards(c, room, beats, keyFound),
  };
}

/**
 * Un premio para cada jugador. Se reparten de mayor a menor mérito sin repetir premio; quien se quede sin ninguno
 * recibe el de su rol (o, sin rol, «espíritu de equipo»). Todos son por algo bien hecho.
 */
export function playerAwards(c: Case, room: ReportInput, beats: Beat[], keyFound: { clue: string; by: string; t: number }[]): PlayerAward[] {
  type Cand = PlayerAward & { score: number };
  const cands: Cand[] = [];
  const players = room.players;
  const solves = (pid: string) => beats.filter((b) => b.kind === 'solve' && b.by === pid);
  const count = (pid: string, kind: BeatKind) => beats.filter((b) => b.kind === kind && b.by === pid).length;
  const solveBeats = beats.filter((b) => b.kind === 'solve');

  const k = keyFound[0];
  if (k && players.some((p) => p.id === k.by)) cands.push({ player: k.by, id: 'key', clue: k.clue, score: 100 });
  const win = room.accusations.find((a) => a.correct);
  if (win) cands.push({ player: win.by, id: 'closer', score: 95 });
  if (solveBeats[0]?.by) cands.push({ player: solveBeats[0].by, id: 'first', task: solveBeats[0].task, score: 60 });
  // Remate: la última tarea resuelta antes de la acusación buena.
  const before = win ? solveBeats.filter((b) => b.t <= Math.max(0, win.at - (room.startedAt ?? 0))) : [];
  const last = before[before.length - 1];
  if (last?.by && last !== solveBeats[0]) cands.push({ player: last.by, id: 'finisher', task: last.task, score: 40 });

  const most = [...players].sort((a, b) => solves(b.id).length - solves(a.id).length)[0];
  const second = [...players].sort((a, b) => solves(b.id).length - solves(a.id).length)[1];
  if (most && solves(most.id).length >= 2 && (!second || solves(most.id).length > solves(second.id).length))
    cands.push({ player: most.id, id: 'workhorse', n: solves(most.id).length, score: 70 + solves(most.id).length });

  // La tarea más difícil (por sus puntos) de toda la partida.
  let hardest: { by: string; task: string; pts: number } | undefined;
  for (const b of solveBeats) {
    const t = c.tasks.find((x) => x.id === b.task);
    const pts = t ? TASK_POINTS[t.kind] : 0;
    if (b.by && b.task && pts >= 130 && (!hardest || pts > hardest.pts)) hardest = { by: b.by, task: b.task, pts };
  }
  if (hardest) cands.push({ player: hardest.by, id: 'toughest', task: hardest.task, score: 65 });

  for (const p of players) {
    const n = solves(p.id).length;
    if (n >= 2 && count(p.id, 'mistake') === 0) cands.push({ player: p.id, id: 'clean', n, score: 50 + n });
    if (n >= 1 && count(p.id, 'hint') === 0) cands.push({ player: p.id, id: 'nohints', n, score: 45 + n });
    const pins = count(p.id, 'pin');
    if (pins >= 2) cands.push({ player: p.id, id: 'weaver', n: pins, score: 42 + pins });
  }

  const out: PlayerAward[] = [];
  const usedIds = new Set<PlayerAwardId>();
  const got = new Set<string>();
  cands.sort((a, b) => b.score - a.score || players.findIndex((p) => p.id === a.player) - players.findIndex((p) => p.id === b.player));
  for (const { score: _s, ...a } of cands) {
    if (got.has(a.player) || usedIds.has(a.id) || !players.some((p) => p.id === a.player)) continue;
    out.push(a);
    got.add(a.player);
    usedIds.add(a.id);
  }
  const usedRoles = new Set<RoleId>();
  for (const p of players) {
    if (got.has(p.id)) continue;
    const role = p.roles.find((r) => !usedRoles.has(r));
    if (role) {
      usedRoles.add(role);
      out.push({ player: p.id, id: 'role', role, n: solves(p.id).length });
    } else out.push({ player: p.id, id: 'team', n: solves(p.id).length });
  }
  // En el orden de la sala.
  return players.map((p) => out.find((a) => a.player === p.id)!).filter(Boolean);
}

/** Lo que exculpa a quien se acusó sin serlo, según lo que lleva el equipo: a la vista, en el cuaderno de alguien o sin encontrar. */
export type Alibi = { k: 'board'; clue: string } | { k: 'kept'; by: string } | { k: 'missing'; role?: RoleId };
export function alibiOf(c: Case, room: Pick<RoomState, 'solved'>, suspect: string): Alibi | null {
  const ids = reportData(c).clears[suspect] ?? [];
  if (!ids.length) return null;
  const got = discoveredClues(c, room).filter((d) => ids.includes(d.clue.id));
  const seen = got.find((d) => !d.clue.private);
  if (seen) return { k: 'board', clue: seen.clue.id };
  if (got.length) return { k: 'kept', by: got[0].by };
  const task = c.tasks.find((t) => t.reveals.some((id) => ids.includes(id)));
  return { k: 'missing', ...(task ? { role: task.role } : {}) };
}
