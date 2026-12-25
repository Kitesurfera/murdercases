import { tasksInPlay } from './call.js';
import { ROLE_IDS, type AwardId, type Case, type RoleId, type RoomState, type ScoreBreakdown, type Task } from './types.js';

export const TASK_POINTS: Record<Task['kind'], number> = {
  read: 20,
  code: 100,
  call: 130,
  home: 140,
  choice: 100,
  search: 120,
  confront: 120,
  order: 150,
  match: 150,
  body: 130,
  prints: 120,
  cipher: 130,
  frames: 120,
  interview: 140,
  diorama: 130,
  blood: 160,
  trajectory: 160,
  gunshot: 140,
  deathtime: 170,
  insects: 170,
  tox: 160,
  shoe: 140,
  dna: 140,
  fibres: 130,
  microscope: 140,
  toolmark: 130,
  antenna: 160,
  enf: 160,
  composite: 150,
  pattern: 110,
  recover: 160,
  exif: 150,
  signature: 150,
  uvdoc: 130,
  printdots: 160,
  typewriter: 140,
  photo: 170,
};
export const MISTAKE_COST = 25;
export const HINT_COST = 30;
export const SOLUTION_COST = 80;
const MULTIPLIER = { 1: 1, 2: 1.25, 3: 1.5, 4: 2 } as const;

/**
 * Precio del nivel de ayuda `l` (1 = la primera) de una tarea. En un capítulo adaptado por debajo de su nivel
 * escrito (o suavizado en directo porque el equipo se atascó) la primera ayuda escrita es gratis; por encima (o en
 * modo experto) todas cuestan la mitad más (ver adapt.ts).
 */
export function hintPrice(task: Task, l: number, adapt?: Case['adapt'], live?: -1 | 1): number {
  const written = task.hints?.length ?? 0;
  const base = l > written ? SOLUTION_COST : HINT_COST;
  const delta = adapt ? adapt.level - adapt.written : 0;
  if ((delta < 0 || live === -1) && l === 1 && written > 0) return 0;
  if (delta > 0 || live === 1) return Math.round(base * 1.5);
  return base;
}

/** Coste de los niveles de ayuda pedidos en una tarea. */
export function hintCost(task: Task, levels: number, adapt?: Case['adapt'], live?: -1 | 1): number {
  let cost = 0;
  for (let l = 1; l <= levels; l++) cost += hintPrice(task, l, adapt, live);
  return cost;
}

/** «Que la app haga las cuentas» cuesta como una ayuda escrita. */
export const ASSIST_COST = HINT_COST;

/** Puntuación del equipo y desglose por rol. Neutra respecto al idioma (las distinciones son ids). */
export function computeScore(
  c: Case,
  room: RoomState,
  ev: { culpritOk: boolean; methodOk: boolean; motiveOk: boolean; timeMs: number; solved: boolean; form?: number },
): ScoreBreakdown {
  const names = (ids: string[]) =>
    [...new Set(ids)].map((id) => room.players.find((p) => p.id === id)?.name).filter((n): n is string => !!n);
  const roles = ROLE_IDS.map((role) => {
    const tasks = tasksInPlay(c, room).filter((t) => t.role === role);
    let points = 0;
    let mistakes = 0;
    let hints = 0;
    let done = 0;
    const solvers: string[] = [];
    for (const t of tasks) {
      const levels = room.hints.filter((h) => h === t.id).length;
      const assisted = room.live?.assist?.includes(t.id) ? 1 : 0;
      const errs = room.errs?.[t.id] ?? 0;
      mistakes += errs;
      hints += levels + assisted;
      points -= errs * MISTAKE_COST + hintCost(t, levels, c.adapt, room.live?.shift?.dir) + assisted * ASSIST_COST;
      const s = room.solved[t.id];
      if (s) {
        done++;
        points += TASK_POINTS[t.kind];
        solvers.push(s.by);
      }
    }
    const owner = room.players.find((p) => p.roles.includes(role));
    if (owner) solvers.push(owner.id);
    return { role, players: names(solvers), tasks: done, total: tasks.length, mistakes, hints, points: Math.max(0, points) };
  });

  const failed = room.accusations.filter((a) => !a.correct).length;
  const accusation = (ev.culpritOk ? 500 : 0) + (ev.methodOk ? 150 : 0) + (ev.motiveOk ? 150 : 0) - failed * 200;
  const estimate = c.minutes * 60_000;
  const time = ev.solved ? Math.max(0, Math.round((1 - ev.timeMs / estimate) * 400)) : 0;
  const tasksPts = roles.reduce((a, r) => a + r.points, 0);
  const multiplier = MULTIPLIER[c.difficulty];
  const total = Math.max(0, Math.round((tasksPts + accusation + (ev.form ?? 0) + time) * multiplier));

  const awards: { id: AwardId; role?: RoleId }[] = [];
  // Empate a puntos: gana quien cometió menos errores y pidió menos ayudas.
  const best = [...roles].sort((a, b) => b.points - a.points || a.hints + a.mistakes - (b.hints + b.mistakes))[0];
  if (best && best.points > 0) awards.push({ id: 'mvp', role: best.role });
  for (const r of roles) if (r.tasks >= 2 && r.tasks === r.total && r.mistakes === 0 && r.hints === 0) awards.push({ id: 'flawless', role: r.role });
  const search = c.tasks.find((t) => t.kind === 'search');
  if (search && room.solved[search.id] && !room.hints.includes(search.id)) awards.push({ id: 'sharp', role: search.role });
  if (ev.solved && ev.timeMs <= estimate * 0.6) awards.push({ id: 'speed' });
  if (ev.solved && room.accusations.length === 1 && ev.methodOk && ev.motiveOk) awards.push({ id: 'closer', role: 'inspector' });

  return { total, tasks: tasksPts, accusation, ...(ev.form ? { form: ev.form } : {}), time, multiplier, roles, awards };
}
