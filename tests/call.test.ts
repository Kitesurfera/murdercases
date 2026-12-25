import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { applyAction, newRoom } from '../server/game';
import { CALL_AT, CALL_CLUE, CALL_PLACES, CALL_TASK, NOISES, PLACES, callNow, canCall, sharedNoises, tasksInPlay } from '../src/game/call';
import { CALL_TEXT } from '../src/game/callText';
import { BUILTIN_IDS, buildCase } from '../src/game/catalog';
import { boardClues, checkAnswer, hintSteps, storyMoments, taskStatus, validateCase } from '../src/game/engine';
import { GEN_VERSION } from '../src/game/gen/data';
import { HEADLINE_MAX } from '../src/game/headline';
import { reportData } from '../src/game/reportData';
import { LANGS, ROLE_IDS, type CallTask, type Case, type CaseRef, type RoomState } from '../src/game/types';
import { CALL_UI } from '../src/i18n/call';
import { CALL_BACK, CALL_RING, CALL_VOICE } from '../src/lib/callSamples';

const gen = (seed: number, difficulty: 1 | 2 | 3 | 4): CaseRef => ({ id: `gen-${seed}`, gen: { seed, difficulty, minutes: 60, v: GEN_VERSION } });
const refs: CaseRef[] = [...BUILTIN_IDS.map((id) => ({ id })), ...Array.from({ length: 60 }, (_, i) => gen(7001 + i * 131, ((i % 4) + 1) as 1))];
const callOf = (c: Case) => c.tasks.find((t): t is CallTask => t.kind === 'call');

describe('llamada anónima', () => {
  it('no hay dos cabinas con los mismos tres ruidos, y todos los ruidos salen', () => {
    for (const a of CALL_PLACES) for (const b of CALL_PLACES) if (a !== b) expect(sharedNoises(a, b), `${a}/${b}`).toBeLessThan(3);
    expect(new Set(Object.values(PLACES).flat()).size).toBe(NOISES.length);
  });

  it('los ruidos son los mismos con los que se montó el sonido, y todos los archivos están', () => {
    const man = JSON.parse(readFileSync('tools/calls/calls.json', 'utf8'));
    for (const p of CALL_PLACES) {
      expect(man.places[p].sounds).toEqual([...PLACES[p]]);
      expect(existsSync(`public${CALL_BACK[p]}`), p).toBe(true);
    }
    expect(existsSync(`public${CALL_RING}`)).toBe(true);
    for (const l of LANGS) {
      expect(CALL_VOICE[l]).toHaveLength(3);
      // La voz acaba antes que el fondo.
      for (const v of CALL_VOICE[l]) expect(existsSync(`public${v.file}`) && v.seconds < man.places.dock.seconds, v.file).toBe(true);
    }
    for (const x of man.credits) expect(x.license).toBe('CC0 1.0');
  });

  it('sin pedirla, los casos no cambian', () => {
    for (const ref of refs) {
      const c = buildCase(ref, 'es')!;
      expect(c.call).toBeUndefined();
      expect(callOf(c)).toBeUndefined();
    }
  });

  it('en los casos que la admiten: caso válido, una sola respuesta, libra a un inocente y se puede resolver', () => {
    let n = 0;
    const roles = new Set<string>();
    for (const ref of refs) {
      const base = buildCase(ref, 'es')!;
      const c = buildCase({ ...ref, call: true }, 'es')!;
      const t = callOf(c);
      expect(!!t, ref.id).toBe(canCall(base));
      if (!t) continue;
      n++;
      roles.add(t.role);
      expect(validateCase(c)).toEqual([]);
      expect(t.booths.length).toBe(c.difficulty + 2);
      expect(new Set(t.booths.map((b) => b.place)).size).toBe(t.booths.length);
      expect(new Set(t.booths.map((b) => b.number)).size).toBe(t.booths.length);
      expect(t.booths.find((b) => b.number === t.answer)!.place).toBe(t.place);
      // Alguna cabina se le parece (si no, con un ruido bastaría).
      expect(t.booths.filter((b) => b.place !== t.place && sharedNoises(b.place, t.place) > 0).length, ref.id).toBeGreaterThanOrEqual(2);
      expect(c.call!.suspect).not.toBe(c.solution.suspectId);
      expect(Object.values(reportData(c).decoys!)).toContain(c.call!.suspect);
      expect(reportData(c).clears[c.call!.suspect]).toContain(CALL_CLUE);
      expect(c.clues[CALL_CLUE].text).toContain(t.answer);
      expect(checkAnswer(c, t, t.answer, { solved: {} })).toBe(true);
      expect(hintSteps(t, c.adapt)).toBe(3);
      // La recibe uno de los roles con menos trabajo.
      const load = (r: string) => base.tasks.filter((x) => x.role === r).length;
      expect(load(t.role)).toBe(Math.min(...ROLE_IDS.map(load)));
    }
    expect(n).toBeGreaterThan(45);
    expect(roles.size).toBeGreaterThan(1);
  });

  it('ni en el tutorial, ni en los fáciles, ni en el exprés, ni donde no hay cabinas', () => {
    for (const id of ['ascensor-7', 'punta-negra', 'ventisca', 'barcelona-4']) expect(canCall(buildCase({ id }, 'es')!), id).toBe(false);
    expect(canCall(buildCase(gen(5, 1), 'es')!)).toBe(false);
  });

  it('la misma cabina y el mismo número en los seis idiomas, con textos propios y titulares que caben', () => {
    for (const ref of [{ id: 'carnaval' }, { id: 'vhs-1987' }, gen(7132, 2), gen(7263, 3)]) {
      const es = callOf(buildCase({ ...ref, call: true }, 'es')!)!;
      const seen = new Set<string>();
      const langs = new Set<string>();
      for (const l of LANGS) {
        const c = buildCase({ ...ref, call: true }, l)!;
        const t = callOf(c)!;
        expect([t.answer, t.place, t.voice, t.role, t.after]).toEqual([es.answer, es.place, es.voice, es.role, es.after]);
        expect(c.clues[CALL_CLUE].text).not.toMatch(/[{}]/);
        expect(t.hints!.join()).not.toMatch(/[{}]/);
        expect(c.clues[CALL_CLUE].headline!.length, c.clues[CALL_CLUE].headline).toBeLessThanOrEqual(HEADLINE_MAX);
        seen.add(c.clues[CALL_CLUE].text);
        langs.add(c.onlyLang ?? l);
      }
      expect(seen.size).toBe(langs.size);
    }
    for (const l of LANGS) {
      expect(Object.keys(CALL_TEXT[l].places).sort()).toEqual([...CALL_PLACES].sort());
      expect(Object.keys(CALL_UI[l]).sort()).toEqual(Object.keys(CALL_UI.es).sort());
      // Las descripciones no cantan los ruidos: como mucho nombran uno (los coches de la calle).
      for (const p of CALL_PLACES) expect(PLACES[p].filter((x) => CALL_TEXT[l].places[p][1].toLowerCase().includes(CALL_TEXT[l].noises[x].toLowerCase())).length, `${l}/${p}`).toBeLessThan(2);
    }
  });

  const play = (ref: CaseRef, start: object) => {
    let s = newRoom('ABCD', 'a', { type: 'create', caseRef: ref, name: 'Ana' }, 1000);
    const act = (who: string, action: any, at = 2000) => {
      const r = applyAction(s, who, action, at);
      s = r.state;
      return r;
    };
    act('b', { type: 'join', name: 'Bea' });
    act('a', { type: 'autoAssign' });
    act('a', { type: 'start', ...start });
    return { act, get: () => s as RoomState };
  };

  it('suena a mitad de partida, en un solo móvil, y contestar la calla', () => {
    const g = play(gen(7263, 3), { call: true });
    expect(g.get().caseRef.call).toBe(true);
    const c = buildCase(g.get().caseRef, 'es')!;
    const t = callOf(c)!;
    expect(t.after).toBe(Math.ceil((c.tasks.length - 1) * CALL_AT));
    expect(tasksInPlay(c, g.get())).toHaveLength(c.tasks.length - 1);
    expect(() => g.act('a', { type: 'pickup' })).toThrow();
    let at = 3000;
    const others = () => c.tasks.filter((x) => x.kind !== 'call' && taskStatus(c, g.get(), x) === 'open');
    // Se resuelve directamente en el estado: aquí solo importa cuándo suena.
    while (Object.keys(g.get().solved).length < t.after) {
      expect(callNow(c, g.get())).toBeUndefined();
      const x = others()[0];
      g.get().solved[x.id] = { by: 'a', at: at++ };
    }
    expect(callNow(c, g.get())!.id).toBe(CALL_TASK);
    const holder = g.get().players.find((p) => p.roles.includes(t.role))!.id;
    const other = holder === 'a' ? 'b' : 'a';
    expect(() => g.act(other, { type: 'pickup' }, at)).toThrow('not-your-task');
    g.act(holder, { type: 'pickup' }, ++at);
    expect(g.get().pickup).toEqual({ at, by: holder });
    const bad = t.booths.find((b) => b.number !== t.answer)!.number;
    expect(g.act(holder, { type: 'solve', taskId: CALL_TASK, answer: bad }, ++at).correct).toBe(false);
    expect(g.get().mistakes).toBe(1);
    expect(g.act(holder, { type: 'solve', taskId: CALL_TASK, answer: t.answer }, ++at).correct).toBe(true);
    expect(callNow(c, g.get())).toBeUndefined();
    expect(boardClues(c, g.get()).some((b) => b.clue.id === CALL_CLUE)).toBe(true);
  });

  it('sin pedirla (móviles con la versión anterior), la partida va como siempre', () => {
    expect(play(gen(7263, 3), {}).get().caseRef.call).toBeUndefined();
    expect(play({ id: 'punta-negra' }, { call: true }).get().caseRef.call).toBeUndefined();
  });

  it('no mueve las llamadas de la historia', () => {
    for (const ref of [{ id: 'carnaval' }, gen(7263, 3), gen(7394, 4)]) {
      const base = buildCase(ref, 'es')!;
      const c = buildCase({ ...ref, call: true }, 'es')!;
      const t = callOf(c)!;
      const plain = storyMoments(base, base.tasks);
      const order = [...base.tasks.slice(0, t.after), t, ...base.tasks.slice(t.after)];
      const m = storyMoments(c, order);
      const shift = (i?: number) => (i === undefined ? i : i >= t.after ? i + 1 : i);
      expect([m.cover, m.fall]).toEqual([shift(plain.cover), shift(plain.fall)]);
    }
  });

  it('no pisa ninguna pista ni tarea del caso', () => {
    for (const id of BUILTIN_IDS)
      for (const lvl of [undefined, 3] as const) {
        const ref = { id, ...(lvl ? { lvl } : {}) };
        const plain = buildCase(ref, 'es')!;
        const c = buildCase({ ...ref, call: true }, 'es')!;
        if (!c.call) continue;
        expect(plain.clues[CALL_CLUE], id).toBeUndefined();
        expect(plain.tasks.some((t) => t.id === CALL_TASK), id).toBe(false);
        for (const k of Object.keys(plain.clues)) expect(c.clues[k].text, `${id}/${k}`).toBe(plain.clues[k].text);
      }
  });
});
