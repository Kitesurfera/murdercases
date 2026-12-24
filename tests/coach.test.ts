import { describe, expect, it } from 'vitest';
import { sanitizeData } from '../src/game/account';
import { BUILTIN_REFS, buildCase } from '../src/game/catalog';
import { coachProgress, coachStep, isNewcomer, rolesToLearn, wantsCoach } from '../src/game/coach';
import { taskStatus } from '../src/game/engine';
import { generateCase } from '../src/game/gen';
import { GEN_VERSION } from '../src/game/gen/data';
import { clueNeeds } from '../src/game/remote';
import { ROLE_IDS, LANGS, type Case, type Player, type RoleId, type RoomState } from '../src/game/types';
import { COACH } from '../src/i18n/coach';

const player = (id: string, roles: RoleId[]): Player => ({ id, name: id, color: 0, roles, joinedAt: 0, seenAt: 0 });
type State = Pick<RoomState, 'solved' | 'players'>;
const A: RoleId[] = ['inspector', 'forensic', 'archivist'];
const B: RoleId[] = ['csi', 'analyst', 'interrogator'];
const room = (): State => ({ players: [player('nueva', B), player('veterana', A)], solved: {} });
const badge = { room: 'AAAA' } as any;

describe('guía para jugadores nuevos', () => {
  it('es nuevo quien no ha terminado ningún caso, y en Ajustes manda lo que elija', () => {
    expect(isNewcomer({ badges: [] })).toBe(true);
    expect(isNewcomer({ badges: [], records: [{} as any] })).toBe(false);
    expect(isNewcomer({ badges: [badge] })).toBe(false);
    expect(wantsCoach({ badges: [], profile: {} })).toBe(true);
    expect(wantsCoach({ badges: [], profile: { guide: 'off' } })).toBe(false);
    expect(wantsCoach({ badges: [badge], profile: {} })).toBe(false);
    expect(wantsCoach({ badges: [badge], profile: { guide: 'on' } })).toBe(true);
  });

  it('lo que elija en Ajustes viaja con la cuenta', () => {
    const d = (guide: unknown) => sanitizeData({ profile: { name: 'Ana', lang: 'es', guide, at: 1 }, badges: [], assigned: [] })!.profile;
    expect(d('off').guide).toBe('off');
    expect(d('on').guide).toBe('on');
    expect('guide' in d('otra cosa')).toBe(false);
  });

  const cases: [string, Case][] = [
    ...BUILTIN_REFS.filter((r) => r.id !== 'ascensor-7').map((r): [string, Case] => [r.id, buildCase(r, 'es')!]),
    ...[3, 7, 12, 40].map((seed): [string, Case] => [`generado ${seed}`, generateCase({ seed, difficulty: ((seed % 4) + 1) as any, minutes: 60, v: GEN_VERSION }, 'es')]),
  ];
  for (const [name, c] of cases) {
    it(`${name}: lleva a quien empieza por la primera tarea de cada rol y luego le suelta`, () => {
      const state = room();
      const needs = clueNeeds(c);
      const shared = new Set<string>();
      let at = 1;
      const seen: RoleId[] = [];
      for (let n = 0; ; n++) {
        expect(n).toBeLessThan(200);
        const step = coachStep(c, state, 'nueva', { shared, needs });
        if (step.kind === 'graduate') break;
        if (step.kind === 'share') {
          expect(c.clues[step.clueId].private).toBe(true);
          shared.add(step.clueId);
          continue;
        }
        if (step.kind === 'task' || step.kind === 'ask') {
          expect(taskStatus(c, state, step.task)).toBe('open');
          expect(B).toContain(step.task.role);
          expect(COACH.es.kinds[step.task.kind].length).toBeGreaterThan(1);
          if (!seen.includes(step.task.role)) seen.push(step.task.role);
        }
        // Mientras haya un rol por estrenar con algo abierto que no espere un código, eso va antes que lo demás.
        if (step.kind === 'task' && !rolesToLearn(c, state, 'nueva').includes(step.task.role)) {
          const could = c.tasks.filter((t) => rolesToLearn(c, state, 'nueva').includes(t.role) && taskStatus(c, state, t) === 'open');
          for (const t of could) expect(Object.values(needs).flat()).toContain(t.id);
        }
        if (step.kind === 'task') state.solved[step.task.id] = { by: 'nueva', at: at++ };
        else {
          // Pide un dato o espera: la otra persona avanza en lo suyo.
          const other = c.tasks.find((t) => A.includes(t.role) && taskStatus(c, state, t) === 'open');
          if (other) state.solved[other.id] = { by: 'veterana', at: at++ };
          else if (step.kind === 'ask') state.solved[step.task.id] = { by: 'nueva', at: at++ };
          else throw new Error(`atascada en ${step.kind}`);
        }
      }
      const withTasks = B.filter((r) => c.tasks.some((t) => t.role === r));
      expect([...seen].sort()).toEqual([...withTasks].sort());
      expect(coachProgress(c, state, 'nueva')).toEqual({ done: 3, total: 3 });
      // Si pide que se la siga guiando, llega hasta el final.
      expect(coachStep(c, state, 'nueva', { shared, needs, more: true }).kind).not.toBe('graduate');
    });
  }

  it('lo que resuelve otra persona no cuenta como estrenar el rol', () => {
    const c = buildCase({ id: 'carnaval' }, 'es')!;
    const state = room();
    const first = c.tasks.find((t) => t.role === 'csi')!;
    state.solved[first.id] = { by: 'veterana', at: 1 };
    if (c.tasks.filter((t) => t.role === 'csi').length > 1) expect(rolesToLearn(c, state, 'nueva')).toContain('csi');
    state.solved[first.id] = { by: 'nueva', at: 1 };
    expect(rolesToLearn(c, state, 'nueva')).not.toContain('csi');
  });

  it('los seis idiomas dicen lo mismo, con los mismos pasos y huecos', () => {
    const shape = (x: unknown): unknown =>
      typeof x === 'string' ? (x.match(/\{\w+\}/g) ?? []).sort().join() : Array.isArray(x) ? x.map(shape) : Object.fromEntries(Object.entries(x as object).map(([k, v]) => [k, shape(v)]).sort());
    for (const l of LANGS) {
      expect(shape(COACH[l]), l).toEqual(shape(COACH.es));
      for (const r of ROLE_IDS) expect(COACH[l].roles[r].length).toBeGreaterThan(20);
    }
  });
});
