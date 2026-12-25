import { describe, expect, it } from 'vitest';
import { applyAction, newRoom } from '../server/game';
import { BUILTIN_REFS, buildCase } from '../src/game/catalog';
import { computeResult, discoveredClues } from '../src/game/engine';
import { FORM_POINTS, NOTHING, READS, type BlankId, blankOptions, formNeeds, formOf, formWrong } from '../src/game/form';
import { reportData } from '../src/game/reportData';
import { LANGS, type Case, type RoomState } from '../src/game/types';
import { liveCase } from '../src/game/adapt';

const ref = (seed: number, difficulty: 1 | 2 | 3 | 4) => ({ id: `gen-${seed}`, gen: { seed, difficulty, minutes: 60, v: 13 } });
const written = BUILTIN_REFS.filter((r) => !r.gen);
const all: Case[] = [...written.map((r) => buildCase(r, 'es')!), ...([1, 2, 3, 4] as const).flatMap((d) => Array.from({ length: 12 }, (_, i) => buildCase(ref(i + 1, d), 'es')!))];

describe('informe con huecos (fase 80)', () => {
  it('todos los casos menos el tutorial tienen informe, con respuesta en cada hueco', () => {
    for (const c of all) {
      const f = formOf(c);
      if (c.tutorial) {
        expect(f).toBeNull();
        continue;
      }
      expect(f, c.id).not.toBeNull();
      expect(f!.blanks).toHaveLength(4 + c.suspects.length);
      for (const b of f!.blanks) {
        expect(b.right.length, `${c.id} ${b.id}`).toBeGreaterThan(0);
        for (const v of b.right) expect(b.options, `${c.id} ${b.id}`).toContain(v);
        expect(b.options.length - b.right.length, `${c.id} ${b.id}: algo tiene que estar mal`).toBeGreaterThan(0);
      }
      // Lo que se pide poner está en el tablón: nada privado.
      for (const id of f!.blanks[3].options) expect(c.clues[id].private ?? false).toBe(false);
    }
  });

  it('solo a quien lo hizo no le deja fuera nada, y a los demás, lo que dice el informe final', () => {
    for (const c of all.filter((c) => !c.tutorial)) {
      const { clears } = reportData(c);
      for (const b of formOf(c)!.blanks.filter((b) => b.suspect)) {
        if (b.suspect === c.solution.suspectId) expect(b.right).toEqual([NOTHING]);
        else for (const v of b.right) expect(clears[b.suspect!]).toContain(v);
      }
    }
  });

  it('es el mismo en todos los idiomas', () => {
    for (const r of [...written, ref(3, 3), ref(5, 4), ref(2, 1), ref(7, 2)]) {
      const es = formOf(buildCase(r, 'es')!);
      for (const l of LANGS) expect(formOf(buildCase(r, l)!), `${r.id} ${l}`).toEqual(es);
    }
  });

  it('se abre antes de acabar el caso, y mientras falta algo dice qué tareas', () => {
    for (const c of all.filter((c) => !c.tutorial)) {
      expect(formNeeds(c, { solved: {} }).length, c.id).toBeGreaterThan(0);
      const need = new Set<string>();
      const add = (id: string) => {
        if (need.has(id)) return;
        need.add(id);
        (c.tasks.find((t) => t.id === id)!.requires ?? []).forEach(add);
      };
      formNeeds(c, { solved: {} }).forEach((t) => add(t.id));
      expect(need.size / c.tasks.length, c.id).toBeLessThan(0.75);
      const solved = Object.fromEntries([...need].map((id) => [id, { by: 'a', at: 1 }]));
      expect(formNeeds(c, { solved })).toEqual([]);
    }
  });
});

describe('informe en la sala', () => {
  const setup = () => {
    let t = 1000;
    let s: RoomState = newRoom('ABCD', 'a', { type: 'create', caseRef: ref(3, 3), name: 'Ana' }, t);
    const act = (by: string, action: any) => {
      const r = applyAction(s, by, action, (t += 1000));
      s = r.state;
      return r;
    };
    act('b', { type: 'join', name: 'Bea' });
    act('a', { type: 'start' });
    const c = liveCase(buildCase(ref(3, 3), 'es')!, s);
    const f = formOf(c)!;
    return { act, c, f, get s() { return s; }, solveAll: () => (s = { ...s, solved: Object.fromEntries(c.tasks.map((x) => [x.id, { by: 'a', at: t }])) }), set: (n: RoomState) => (s = n) };
  };
  const pick = (g: ReturnType<typeof setup>, id: BlankId, good = true) => {
    const b = g.f.blanks.find((x) => x.id === id)!;
    const opts = blankOptions(g.c, g.s, b);
    g.act('b', { type: 'form', op: 'pick', blank: id, value: good ? opts.find((o) => b.right.includes(o)) : opts.find((o) => !b.right.includes(o)) });
  };

  it('cerrado hasta tener las pruebas; se presenta entero y solo dice si pasa de dos fallos', () => {
    const g = setup();
    expect(() => pick(g, 'who')).toThrow('locked');
    g.solveAll();
    expect(discoveredClues(g.c, g.s).length).toBeGreaterThan(5);
    const ids = g.f.blanks.map((b) => b.id);
    ids.slice(1).forEach((id, i) => pick(g, id, i >= 3));
    expect(() => g.act('a', { type: 'form', op: 'read' })).toThrow('locked');
    pick(g, ids[0]);
    expect(formWrong(g.s, g.f)).toHaveLength(3);
    expect(g.act('a', { type: 'form', op: 'read' }).correct).toBe(false);
    expect(g.s.form!.last).toMatchObject({ few: false, by: 'a' });
    expect(Object.keys(g.s.form!.last!).sort()).toEqual(['at', 'by', 'few']);
    pick(g, ids[1]);
    expect(g.act('b', { type: 'form', op: 'read' }).correct).toBe(true);
    expect(g.s.log.at(-1)).toMatchObject({ kind: 'form', ok: true, by: 'b' });
  });

  it('lo leen tres veces, y una más por cada acusación fallida', () => {
    const g = setup();
    g.solveAll();
    for (const b of g.f.blanks) pick(g, b.id);
    for (let i = 0; i < READS; i++) g.act('a', { type: 'form', op: 'read' });
    expect(() => g.act('a', { type: 'form', op: 'read' })).toThrow('locked');
    g.set({ ...g.s, accusations: [{ correct: false } as never] });
    g.act('a', { type: 'form', op: 'read' });
    expect(g.s.form!.reads).toBe(READS + 1);
  });

  it('da puntos por cada hueco bien puesto, solo si se presentó', () => {
    const g = setup();
    g.solveAll();
    for (const b of g.f.blanks) pick(g, b.id, b.id !== 'why');
    expect(computeResult(g.c, g.s, 99_000).score!.form).toBeUndefined();
    g.act('a', { type: 'form', op: 'read' });
    expect(computeResult(g.c, g.s, 99_000).score!.form).toBe((g.f.blanks.length - 1) * FORM_POINTS);
  });
});
