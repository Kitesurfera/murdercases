// Campañas adaptativas (fase C): el capítulo se ajusta en directo si el equipo se atasca o va sobrado, y una técnica
// con cálculo a mano puede pedir «Que la app haga las cuentas».
import { describe, expect, it } from 'vitest';
import { applyAction, newRoom } from '../server/game';
import { ASSIST_ERRS, applyShift, calcOf, canAssist, liveCase, liveOn, liveTask, maxDecoys, paceCheck } from '../src/game/adapt';
import { buildCase } from '../src/game/catalog';
import { checkAnswer, computeResult, taskStatus, validateCase } from '../src/game/engine';
import { ASSIST_COST, HINT_COST, computeScore, hintPrice } from '../src/game/score';
import { ROLE_IDS, type Action, type CaseRef, type RoomState, type Task } from '../src/game/types';

const A = 'player-live-a';
const B = 'player-live-b';
const T0 = 1_800_000_000_000;
const MIN = 60_000;

/** Sala empezada con dos jugadores (sin cuenta: el capítulo va al nivel escrito). A lleva todos los roles. */
function started(ref: CaseRef, fixed = false): RoomState {
  let s = newRoom('LIVE', A, { type: 'create', caseRef: ref, name: 'Ana', ...(fixed ? { fixed: true } : {}) }, T0);
  s = applyAction(s, B, { type: 'join', name: 'Bea' }, T0).state;
  s = applyAction(s, A, { type: 'start' }, T0).state;
  s.players = s.players.map((p) => ({ ...p, roles: p.id === A ? [...ROLE_IDS] : [] }));
  return s;
}
const act = (s: RoomState, action: Action, now: number, by = A) => applyAction(s, by, action, now);
const right = (t: Task) => (t.kind === 'search' ? t.scene.items.map((i) => i.id) : t.kind === 'read' ? undefined : (t as { answer?: unknown }).answer) as Action extends { answer?: infer X } ? X : never;
const caseOf = (s: RoomState) => liveCase(buildCase(s.caseRef, 'es')!, s);
const openTasks = (s: RoomState) => caseOf(s).tasks.filter((t) => taskStatus(caseOf(s), s, t) === 'open');

/** Resuelve `n` tareas abiertas (que no sean `avoid`), una cada `step` ms. */
function solveSome(s: RoomState, n: number, t: number, step: number, avoid: string[] = []) {
  for (let k = 0; k < n; k++) {
    const task = openTasks(s).find((x) => !avoid.includes(x.id));
    if (!task) break;
    t += step;
    const r = act(s, { type: 'solve', taskId: task.id, answer: right(task) as any }, t);
    expect(r.correct).toBe(true);
    s = r.state;
  }
  return { s, t };
}

describe('cuándo se ajusta', () => {
  it('solo capítulos de campaña adaptativos', () => {
    expect(liveOn({ caseRef: { id: 'relojero-2' } })).toBe(true);
    expect(liveOn({ caseRef: { id: 'relojero-2' }, fixedLevel: true })).toBe(false);
    expect(liveOn({ caseRef: { id: 'ascensor-7' } })).toBe(false);
  });

  it('se atascan: tres errores y más errores que tareas, o el 60 % del tiempo con menos del 40 % hecho', () => {
    const s = started({ id: 'relojero-5' });
    const c = caseOf(s);
    expect(paceCheck(c, s, T0 + MIN)).toBeUndefined();
    expect(paceCheck(c, { ...s, mistakes: 2 }, T0 + MIN)).toBeUndefined();
    expect(paceCheck(c, { ...s, mistakes: 3 }, T0 + MIN)).toBe(-1);
    expect(paceCheck(c, { ...s, mistakes: 1 }, T0 + c.minutes * MIN * 0.61)).toBe(-1);
    expect(paceCheck(c, { ...s, mistakes: 1 }, T0 + c.minutes * MIN * 0.59)).toBeUndefined();
    // Una vez por partida, y nunca en capítulos «como está escrito» ni en casos sueltos.
    expect(paceCheck(c, { ...s, mistakes: 3, live: { shift: { dir: -1, at: T0 } } }, T0 + MIN)).toBeUndefined();
    expect(paceCheck(c, { ...s, mistakes: 3, fixedLevel: true }, T0 + MIN)).toBeUndefined();
    expect(paceCheck(buildCase({ id: 'ascensor-7' }, 'es')!, { ...s, caseRef: { id: 'ascensor-7' }, mistakes: 3 }, T0 + MIN)).toBeUndefined();
  });

  it('van sobrados: sin errores ni ayudas, un 35 % hecho en menos de la mitad del tiempo que les tocaría', () => {
    let { s, t } = solveSome(started({ id: 'relojero-5' }), 9, T0, 20_000);
    const c = caseOf(s);
    const solved = Object.keys(s.solved).length;
    expect(solved).toBeGreaterThanOrEqual(Math.ceil(c.tasks.length * 0.35));
    // El ajuste ya ocurrió al resolver la novena (el servidor lo comprueba en cada acción).
    expect(s.live?.shift?.dir).toBe(1);
    // Con una ayuda o un error ya no cuenta como «sobrados».
    const fresh = solveSome(started({ id: 'relojero-5' }), 8, T0, 20_000);
    expect(paceCheck(c, { ...fresh.s, hints: ['x'], solved: s.solved }, t)).toBeUndefined();
    expect(paceCheck(c, { ...fresh.s, mistakes: 1, solved: s.solved }, t)).toBeUndefined();
    // Ni yendo a ritmo normal.
    const slow = { ...fresh.s, solved: s.solved };
    expect(paceCheck(c, slow, T0 + (c.minutes * MIN * solved) / c.tasks.length / 2 + 1)).toBeUndefined();
  });
});

describe('qué cambia', () => {
  it('al suavizar: las técnicas bloqueadas pasan a cálculo automático y las preguntas bloqueadas pierden señuelos', () => {
    const s = started({ id: 'relojero-5' });
    const c = caseOf(s);
    const { live, changed } = applyShift(c, s, -1, T0 + MIN);
    expect(live.shift).toEqual({ dir: -1, at: T0 + MIN });
    expect(changed).toBeGreaterThan(0);
    expect(live.calc).toMatchObject({ 'r5-f2': 'auto', 'r5-f4': 'auto' });
    const after = liveCase(c, { live });
    expect(validateCase(after)).toEqual([]);
    for (const t of c.tasks) {
      const now = after.tasks.find((x) => x.id === t.id)!;
      if (taskStatus(c, s, t) !== 'locked') expect(now).toBe(t); // nada que alguien tenga abierto
      if (live.trim?.includes(t.id)) {
        const before = (t as any).options.length;
        expect((now as any).options.length).toBe(Math.min(before, maxDecoys(3) + 1));
        expect((now as any).options.some((o: any) => o.id === (t as any).answer)).toBe(true);
      }
      // La respuesta buena sigue valiendo igual.
      expect(checkAnswer(after, now, right(t), s)).toBe(checkAnswer(c, t, right(t), s));
    }
  });

  it('en modo experto: las técnicas bloqueadas con cuentas automáticas pasan a cálculo a mano', () => {
    const s = started({ id: 'europa-1' });
    const c = caseOf(s);
    expect(calcOf(c.tasks.find((t) => t.id === 'e1-f4')!)).toBe('auto');
    const { live } = applyShift(c, s, 1, T0 + MIN);
    expect(live.calc).toEqual({ 'e1-f4': 'manual' });
    expect(live.trim).toBeUndefined();
    expect(calcOf(liveCase(c, { live }).tasks.find((t) => t.id === 'e1-f4')!)).toBe('manual');
  });

  it('liveTask aplica el modo y los señuelos, y sin ajustes devuelve la misma tarea', () => {
    const c = buildCase({ id: 'relojero-5' }, 'es')!;
    const t = c.tasks.find((x) => x.id === 'r5-f2')!;
    expect(liveTask(t, undefined, 4)).toBe(t);
    expect(calcOf(liveTask(t, { calc: { 'r5-f2': 'auto' } }, 4))).toBe('auto');
    expect(liveCase(c, {})).toBe(c);
  });
});

describe('en la partida (servidor)', () => {
  it('tres errores seguidos suavizan el capítulo una sola vez y lo anuncian en la radio', () => {
    let s = started({ id: 'relojero-5' });
    const task = openTasks(s).find((t) => t.kind === 'code' || t.kind === 'choice')!;
    for (let i = 1; i <= 4; i++) s = act(s, { type: 'solve', taskId: task.id, answer: 'zzz-wrong' }, T0 + i * MIN).state;
    expect(s.mistakes).toBe(4);
    expect(s.live?.shift).toEqual({ dir: -1, at: T0 + 3 * MIN });
    expect(s.log.filter((e) => e.kind === 'level')).toEqual([{ at: T0 + 3 * MIN, kind: 'level', dir: -1 }]);
    expect(s.live?.calc?.['r5-f2']).toBe('auto');
  });

  it('los capítulos «como está escrito» y los casos sueltos no se tocan', () => {
    for (const s0 of [started({ id: 'relojero-5' }, true), started({ id: 'ascensor-7' })]) {
      let s = s0;
      const task = openTasks(s).find((t) => t.kind === 'code' || t.kind === 'choice')!;
      for (let i = 1; i <= 4; i++) s = act(s, { type: 'solve', taskId: task.id, answer: 'zzz-wrong' }, T0 + i * MIN).state;
      expect(s.live).toBeUndefined();
      expect(s.log.some((e) => e.kind === 'level')).toBe(false);
    }
  });

  it('el ajuste también llega con la señal periódica (sin que nadie toque nada)', () => {
    let s = started({ id: 'relojero-5' });
    const c = caseOf(s);
    s = act(s, { type: 'ping' }, T0 + c.minutes * MIN * 0.65).state;
    expect(s.live?.shift?.dir).toBe(-1);
  });

  it('«Que la app haga las cuentas»: tras dos errores en una técnica con cálculo a mano, cuesta como una ayuda', () => {
    // Abrimos r5-f2 (hora de la muerte, cálculo a mano) resolviendo antes lo que pide, sin errores.
    let s = started({ id: 'relojero-5' });
    let t = T0;
    for (let guard = 0; guard < 30 && taskStatus(caseOf(s), s, caseOf(s).tasks.find((x) => x.id === 'r5-f2')!) === 'locked'; guard++) {
      const next = openTasks(s).find((x) => x.id !== 'r5-f2')!;
      t += 5 * MIN; // a ritmo normal: ni sobrados ni atascados
      s = act(s, { type: 'solve', taskId: next.id, answer: right(next) as any }, t).state;
    }
    expect(s.live?.shift).toBeUndefined();
    const task = caseOf(s).tasks.find((x) => x.id === 'r5-f2')!;
    expect(calcOf(task)).toBe('manual');
    expect(canAssist(caseOf(s), s, task)).toBe(false);
    expect(() => act(s, { type: 'assist', taskId: task.id }, t + 1)).toThrow('bad-request');
    for (let i = 0; i < ASSIST_ERRS; i++) s = act(s, { type: 'solve', taskId: task.id, answer: 'zzz-wrong' }, t + i + 1).state;
    expect(canAssist(caseOf(s), s, task)).toBe(true);
    // Solo quien lleva el rol.
    expect(() => act(s, { type: 'assist', taskId: task.id }, t + 10, B)).toThrow('not-your-task');
    s = act(s, { type: 'assist', taskId: task.id }, t + 10).state;
    expect(s.live?.assist).toEqual(['r5-f2']);
    expect(calcOf(caseOf(s).tasks.find((x) => x.id === 'r5-f2')!)).toBe('auto');
    expect(s.log.at(-1)).toMatchObject({ kind: 'assist', by: A, task: 'r5-f2' });
    // Una vez por tarea.
    expect(() => act(s, { type: 'assist', taskId: task.id }, t + 11)).toThrow('bad-request');
    // Y la misma respuesta buena sigue valiendo.
    const r = act(s, { type: 'solve', taskId: task.id, answer: right(task) as any }, t + 12);
    expect(r.correct).toBe(true);
    // Cuenta como una ayuda en el resultado.
    const res = computeResult(caseOf(r.state), r.state, t + 13);
    expect(res.hints).toBe(1);
  });
});

describe('puntos', () => {
  const c = buildCase({ id: 'relojero-5' }, 'es')!;
  const task = c.tasks.find((t) => (t.hints?.length ?? 0) > 0)!;

  it('suavizado: la primera ayuda es gratis; modo experto: la mitad más', () => {
    expect(hintPrice(task, 1, undefined, -1)).toBe(0);
    expect(hintPrice(task, 2, undefined, -1)).toBe(task.hints!.length >= 2 ? HINT_COST : 80);
    expect(hintPrice(task, 1, undefined, 1)).toBe(Math.round(HINT_COST * 1.5));
    expect(hintPrice(task, 1)).toBe(HINT_COST);
  });

  it('cada «Que la app haga las cuentas» resta como una ayuda y cuenta como ayuda del rol', () => {
    const base = started({ id: 'relojero-5' });
    const ev = { culpritOk: true, methodOk: true, motiveOk: true, timeMs: 30 * MIN, solved: true };
    const without = computeScore(c, base, ev);
    const withAssist = computeScore(c, { ...base, live: { assist: ['r5-f2'], calc: { 'r5-f2': 'auto' } } }, ev);
    const role = c.tasks.find((t) => t.id === 'r5-f2')!.role;
    const r0 = without.roles.find((r) => r.role === role)!;
    const r1 = withAssist.roles.find((r) => r.role === role)!;
    expect(r1.hints).toBe(r0.hints + 1);
    expect(r0.points - r1.points).toBe(Math.min(ASSIST_COST, r0.points));
  });
});
