import { describe, expect, it } from 'vitest';
import { BUILTIN_REFS, buildCase } from '../src/game/catalog';
import { taskStatus } from '../src/game/engine';
import {
  SIGNS, WIRES, duoAnswer, duoForMe, duoPending, duoReader, duosOf, reagentFor, reagentsBox, reagentsManual, signsAnswer, signsBox, signsManual, wiresAnswer, wiresBox, wiresManual,
} from '../src/game/duo';
import { LANGS, type Case, type Player, type RoomState } from '../src/game/types';
import { applyAction, newRoom } from '../server/game';

const gen = (seed: number, difficulty: 1 | 2 | 3 | 4, lang: (typeof LANGS)[number] = 'es') => buildCase({ id: `gen-${seed}`, gen: { seed, difficulty, minutes: 60, v: 13 } }, lang)!;
const written = BUILTIN_REFS.filter((r) => !r.gen).map((r) => buildCase(r, 'es')!);
const all: Case[] = [...written, ...([1, 2, 3, 4] as const).flatMap((d) => Array.from({ length: 12 }, (_, i) => gen(i + 1, d)))];

describe('prueba y manual (fase 79)', () => {
  it('todos los casos menos el tutorial tienen una prueba cerrada, y los difíciles dos de tipo distinto', () => {
    const bad: string[] = [];
    for (const c of all) {
      const kinds = [...duosOf(c).values()];
      if (c.tutorial) expect(kinds).toEqual([]);
      else if (!kinds.length || new Set(kinds).size !== kinds.length || kinds.length > (c.difficulty >= 3 ? 2 : 1)) bad.push(`${c.id} (${c.difficulty}): ${kinds}`);
    }
    expect(bad).toEqual([]);
    const seen = new Set(all.flatMap((c) => [...duosOf(c).values()]));
    expect(seen.size).toBe(3);
  });

  it('tras cada fallo, lo que valía antes ya no vale', () => {
    for (const c of all)
      for (const id of duosOf(c).keys()) for (let miss = 0; miss < 8; miss++) expect(duoAnswer(c, id, miss + 1), c.id).not.toBe(duoAnswer(c, id, miss));
  });

  it('no depende del idioma', () => {
    for (const r of BUILTIN_REFS.filter((r) => !r.gen))
      for (const l of LANGS) expect([...duosOf(buildCase(r, l)!)], `${r.id} ${l}`).toEqual([...duosOf(buildCase(r, 'es')!)]);
  });

  it('los signos: los cuatro están en una sola columna del manual y nunca vienen en orden', () => {
    for (const c of all) {
      const m = signsManual(c);
      for (const col of m.columns) expect(new Set(col).size).toBe(col.length);
      for (let miss = 0; miss < 12; miss++) {
        const { keys } = signsBox(c, 't', miss);
        expect(m.columns.filter((col) => keys.every((k) => col.includes(k))).length, c.id).toBe(1);
        expect(signsAnswer(m, keys)).toHaveLength(4);
        expect(signsAnswer(m, keys)).not.toEqual(keys);
        for (const k of keys) expect(SIGNS).toContain(k);
      }
    }
  });

  it('los reactivos: cada aspecto tiene su frasco, y la muestra cambia de color con cada gota', () => {
    for (const c of all) {
      const m = reagentsManual(c);
      for (let miss = 0; miss < 12; miss++) {
        const b = reagentsBox(c, 't', miss);
        expect(b.looks).toHaveLength([3, 3, 4, 5][c.difficulty - 1]);
        b.looks.forEach((x, i) => {
          expect(b.shelf).toContain(reagentFor(m, x));
          if (i) expect(x.tint).not.toBe(b.looks[i - 1].tint);
        });
        if (m.hot) expect(b.looks.some((x) => x.temp >= 40)).toBe(true);
      }
    }
  });

  it('los cables: siempre hay una regla que se cumple y el cable que manda cortar existe', () => {
    for (const c of all) {
      const m = wiresManual(c);
      expect(m.rules.at(-1)!.when).toEqual([]);
      const cuts = new Set<string>();
      for (let miss = 0; miss < 25; miss++) {
        const b = wiresBox(c, 't', miss);
        const a = wiresAnswer(m, b);
        expect(a).toHaveLength(m.cuts);
        expect(new Set(a).size).toBe(a.length);
        for (const i of a) expect(WIRES).toContain(b.wires[i]);
        cuts.add(String(a[0]));
      }
      // No vale cortar siempre el mismo sin mirar.
      expect(cuts.size, c.id).toBeGreaterThan(1);
    }
  });

  it('el manual lo tiene otra persona; jugando solo, nadie', () => {
    const P = (id: string, roles: Player['roles']): Player => ({ id, name: id, color: 0, roles, joinedAt: 0, seenAt: 0 });
    const c = gen(3, 3);
    for (const [id, kind] of duosOf(c)) {
      const task = c.tasks.find((t) => t.id === id)!;
      const two = [P('a', ['inspector', 'forensic', 'csi']), P('b', ['interrogator', 'analyst', 'archivist'])];
      const holder = two.find((p) => p.roles.includes(task.role))!;
      expect(duoReader(two, task, kind)!.id).not.toBe(holder.id);
      expect(duoReader([P('a', ['inspector', 'forensic', 'csi', 'interrogator', 'analyst', 'archivist'])], task, kind)).toBeUndefined();
    }
  });
});

describe('prueba y manual en la sala', () => {
  const setup = () => {
    let s: RoomState = newRoom('ABCD', 'a', { type: 'create', caseRef: { id: 'gen-3', gen: { seed: 3, difficulty: 3, minutes: 60, v: 13 } }, name: 'Ana' }, 1000);
    let t = 1000;
    const act = (by: string, action: any) => {
      const r = applyAction(s, by, action, (t += 1000));
      s = r.state;
      return r;
    };
    act('a', { type: 'join', name: 'Ana' });
    act('b', { type: 'join', name: 'Bea' });
    act('a', { type: 'start' });
    const c = gen(3, 3);
    const id = [...duosOf(c).keys()][0];
    const task = c.tasks.find((x) => x.id === id)!;
    const who = (role: string) => s.players.find((p) => p.roles.includes(role as never))!.id;
    for (let g = 0; g < 60 && taskStatus(c, s, task) === 'locked'; g++)
      for (const x of c.tasks) if (x.id !== id && taskStatus(c, s, x) === 'open') s = { ...s, solved: { ...s.solved, [x.id]: { by: who(x.role), at: t } } };
    const me = who(task.role);
    return { act, c, id, task, me, other: me === 'a' ? 'b' : 'a', get s() { return s; } };
  };

  it('se abre con lo que dice el manual; un fallo cuesta y cambia el aparato', () => {
    const g = setup();
    expect(duoPending(g.c, g.s, g.task)).toBeTruthy();
    expect(() => g.act(g.other, { type: 'duo', taskId: g.id, op: 'open' })).toThrow('not-your-task');
    g.act(g.me, { type: 'duo', taskId: g.id, op: 'open' });
    expect(duoForMe(g.c, g.s, g.other).map((x) => x.task.id)).toEqual([g.id]);
    expect(duoForMe(g.c, g.s, g.me)).toEqual([]);
    const first = duoAnswer(g.c, g.id, 0);
    expect(g.act(g.me, { type: 'duo', taskId: g.id, op: 'try', value: 'nada' }).correct).toBe(false);
    expect(g.s.duo![g.id].miss).toBe(1);
    expect(g.s.errs![g.id]).toBe(1);
    expect(duoAnswer(g.c, g.id, 1)).not.toBe(first);
    expect(g.act(g.me, { type: 'duo', taskId: g.id, op: 'try', value: duoAnswer(g.c, g.id, 1) }).correct).toBe(true);
    expect(duoPending(g.c, g.s, g.task)).toBeNull();
    expect(g.s.log.at(-1)).toMatchObject({ kind: 'duo', ok: true, by: g.me, with: g.other });
  });

  it('forzarlo cuesta como dos fallos y también abre', () => {
    const g = setup();
    g.act(g.me, { type: 'duo', taskId: g.id, op: 'force' });
    expect(g.s.errs![g.id]).toBe(2);
    expect(duoPending(g.c, g.s, g.task)).toBeNull();
  });

  it('en las salas de antes no hay nada cerrado', () => {
    const g = setup();
    const { duo, ...old } = g.s;
    expect(duo).toBeDefined();
    expect(duoPending(g.c, old, g.task)).toBeNull();
  });
});
