import { describe, expect, it } from 'vitest';
import { applyAction, newRoom } from '../server/game';
import { tasksInPlay } from '../src/game/call';
import { BUILTIN_IDS, buildCase } from '../src/game/catalog';
import { boardClues, checkAnswer, hintSteps, solutionText, storyMoments, taskStatus, validateCase } from '../src/game/engine';
import { GEN_VERSION } from '../src/game/gen/data';
import { HEADLINE_MAX } from '../src/game/headline';
import { HOME_CLUE, HOME_SPOTS, HOME_TASK, canAsk, canSearch, judge, weakness } from '../src/game/home';
import { HOME, HOME_START, PIECES, homeGround, homeSpots, roomAt } from '../src/game/homePlan';
import { HOME_TEXT } from '../src/game/homeText';
import { buildReport } from '../src/game/report';
import { reportData } from '../src/game/reportData';
import { caseTwists } from '../src/game/twists';
import { LANGS, type Case, type CaseRef, type HomeTask, type RoomState } from '../src/game/types';
import { free, inHand, look, walkable } from '../src/game/walk';
import { HOME_UI } from '../src/i18n/home';

const gen = (seed: number, difficulty: 1 | 2 | 3 | 4): CaseRef => ({ id: `gen-${seed}`, gen: { seed, difficulty, minutes: 60, v: GEN_VERSION } });
const refs: CaseRef[] = [...BUILTIN_IDS.map((id) => ({ id })), ...Array.from({ length: 60 }, (_, i) => gen(8101 + i * 137, ((i % 4) + 1) as 1))];
const homes = (c: Case) => c.tasks.filter((t): t is HomeTask => t.kind === 'home');

describe('registro en casa', () => {
  it('sin pedirlo, los casos no cambian', () => {
    for (const ref of refs) expect(homes(buildCase(ref, 'es')!), ref.id).toEqual([]);
  });

  it('en los casos que lo admiten: una casa por sospechoso, sin pisar nada del caso, y siempre se puede pedir', () => {
    let n = 0;
    for (const ref of refs) {
      const base = buildCase(ref, 'es')!;
      const c = buildCase({ ...ref, call: true, home: true }, 'es')!;
      const hs = homes(c);
      expect(hs.length, ref.id).toBe(canSearch(base) ? base.suspects.length : 0);
      if (!hs.length) continue;
      n++;
      expect(validateCase(c)).toEqual([]);
      for (const x of c.suspects) {
        const t = hs.find((h) => h.suspect === x.id)!;
        expect(base.clues[HOME_CLUE + x.id]).toBeUndefined();
        expect(base.tasks.some((b) => b.id === HOME_TASK + x.id)).toBe(false);
        expect(t.spots.map((s) => s.id)).toEqual([...HOME_SPOTS]);
        expect(t.answer).not.toBe('coat');
        expect(checkAnswer(c, t, t.answer, { solved: {} })).toBe(true);
        expect(checkAnswer(c, t, 'coat', { solved: {} })).toBe(false);
        expect(hintSteps(t, c.adapt)).toBeGreaterThan(0);
        expect(solutionText(c, t)).toBe(t.hints![1]);
        const clue = c.clues[HOME_CLUE + x.id];
        expect(clue.text).toContain(x.name);
        expect(clue.headline!.length, clue.headline).toBeLessThanOrEqual(HEADLINE_MAX);
      }
      // Los inocentes no se repiten el secreto
      const texts = hs.filter((h) => h.suspect !== c.solution.suspectId).map((h) => h.spots.find((s) => s.id === h.answer)!.label);
      expect(new Set(texts).size, ref.id).toBe(Math.min(texts.length, HOME_TEXT.es.innocent.length));
      // Contra quien lo hizo siempre hay dos pistas que firmar; con lo que libra a un inocente, no
      const open = Object.keys(base.clues).filter((id) => !base.clues[id].private);
      expect(open.filter((id) => !weakness(c, id, c.solution.suspectId)).length, ref.id).toBeGreaterThanOrEqual(2);
      for (const [sid, ids] of Object.entries(reportData(c).clears)) for (const id of ids) expect(weakness(c, id, sid)).toBe('clears');
      // La historia ni los giros cambian
      const plain = buildCase({ ...ref, call: true }, 'es')!;
      expect(storyMoments(c, c.tasks)).toEqual(storyMoments(plain, plain.tasks));
      expect(caseTwists(c).map((x) => x.clue)).toEqual(caseTwists(plain).map((x) => x.clue));
    }
    expect(n).toBeGreaterThan(45);
    for (const id of ['ascensor-7', 'punta-negra', 'ventisca']) expect(canSearch(buildCase({ id }, 'es')!), id).toBe(false);
  });

  it('la misma casa en los seis idiomas, con textos propios', () => {
    for (const ref of [{ id: 'carnaval' }, gen(7132, 2), gen(7263, 3)] as CaseRef[]) {
      const es = homes(buildCase({ ...ref, home: true }, 'es')!);
      for (const l of LANGS) {
        const c = buildCase({ ...ref, home: true }, l)!;
        homes(c).forEach((t, i) => {
          expect([t.suspect, t.answer, t.seed, t.spots.map((s) => s.emoji)]).toEqual([es[i].suspect, es[i].answer, es[i].seed, es[i].spots.map((s) => s.emoji)]);
          expect(JSON.stringify([t, c.clues[t.reveals[0]]]).replace(/^\{|"[^"]*":|[{}[\]]/g, '')).not.toMatch(/\{\w+\}/);
          for (const s of t.spots) expect(s.label.length * s.text.length).toBeGreaterThan(0);
          expect(c.clues[t.reveals[0]].headline!.length).toBeLessThanOrEqual(HEADLINE_MAX);
        });
      }
    }
    for (const l of LANGS) {
      expect(Object.keys(HOME_UI[l]).sort()).toEqual(Object.keys(HOME_UI.es).sort());
      for (const k of Object.keys(HOME_UI.es) as (keyof typeof HOME_UI.es)[]) {
        const slots = (x: unknown) => (JSON.stringify(x).match(/\{\w+\}/g) ?? []).sort();
        expect(slots(HOME_UI[l][k]), `${l}.${k}`).toEqual(slots(HOME_UI.es[k]));
      }
    }
  });

  it('andando desde la puerta se llega a abrir todo, y nunca a través del tabique', () => {
    const g = homeGround();
    const { cells } = walkable(g);
    expect(free(g, HOME_START.x, HOME_START.z)).toBe(true);
    expect(cells.some((c) => Math.hypot(c.x - HOME_START.x, c.z - HOME_START.z) < 0.2)).toBe(true);
    expect(cells.some((c) => c.x > HOME.wall + 0.6)).toBe(true);
    for (const s of homeSpots(HOME_SPOTS)) {
      const ok = cells.filter((c) => roomAt(c.x) === roomAt(s.x) && inHand({ ...c, ...look(c.x, c.z, s) }, [s]));
      expect(ok.length, s.id).toBeGreaterThan(8);
    }
    expect(Object.keys(PIECES)).toEqual(expect.arrayContaining([...HOME_SPOTS]));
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
  /** Todo lo escrito, resuelto, menos lo último. */
  const most = (c: Case, s: RoomState) => {
    let at = 3000;
    for (;;) {
      const x = c.tasks.find((t) => t.kind !== 'home' && taskStatus(c, s, t) === 'open');
      if (!x) return;
      s.solved[x.id] = { by: 'a', at: at++ };
    }
  };

  it('se pide a mitad del caso; el juez dice cuál no vale, cuenta como un error, y al firmar solo existe esa casa', () => {
    const g = play(gen(7263, 3), { call: true, home: true });
    expect(g.get().caseRef.home).toBe(true);
    const c = buildCase(g.get().caseRef, 'es')!;
    expect(canAsk(c, g.get())).toBe(false);
    expect(() => g.act('a', { type: 'warrant', suspectId: c.suspects[0].id, clues: ['a', 'b'] })).toThrow();
    const before = tasksInPlay(c, g.get()).length;
    expect(tasksInPlay(c, g.get()).some((t) => t.kind === 'home')).toBe(false);
    most(c, g.get());
    expect(canAsk(c, g.get())).toBe(true);
    const board = boardClues(c, g.get()).map((b) => b.clue.id);
    const who = c.solution.suspectId;
    const good = board.filter((id) => !weakness(c, id, who));
    const bad = board.find((id) => weakness(c, id, who))!;
    expect(good.length).toBeGreaterThanOrEqual(2);
    // Ni una sola, ni la misma dos veces, ni una que no está en el tablón, ni la casa de nadie
    for (const clues of [[good[0]], [good[0], good[0]], [good[0], 'nada'], 'x']) expect(() => g.act('b', { type: 'warrant', suspectId: who, clues })).toThrow();
    expect(() => g.act('b', { type: 'warrant', suspectId: 'nadie', clues: good.slice(0, 2) })).toThrow();
    const no = g.act('b', { type: 'warrant', suspectId: who, clues: [good[0], bad] }, 9000);
    expect(no.correct).toBe(false);
    expect(g.get().mistakes).toBe(1);
    expect(g.get().refused).toMatchObject({ by: 'b', suspect: who, clue: bad });
    expect(g.get().warrant).toBeUndefined();
    const yes = g.act('b', { type: 'warrant', suspectId: who, clues: good.slice(0, 2) }, 9500);
    expect(yes.correct).toBe(true);
    expect(g.get().warrant).toMatchObject({ by: 'b', suspect: who });
    expect(g.get().refused).toBeUndefined();
    expect(canAsk(c, g.get())).toBe(false);
    expect(() => g.act('b', { type: 'warrant', suspectId: who, clues: good.slice(0, 2) })).toThrow();
    const play1 = tasksInPlay(c, g.get()).filter((t) => t.kind === 'home');
    expect(play1.map((t) => (t as HomeTask).suspect)).toEqual([who]);
    expect(tasksInPlay(c, g.get()).length).toBeGreaterThan(before);
    // Nadie entra en otra casa
    const other = homes(c).find((t) => t.suspect !== who)!;
    const csi = g.get().players.find((p) => p.roles.includes('csi'))!.id;
    expect(() => g.act(csi, { type: 'solve', taskId: other.id, answer: other.answer })).toThrow();
    const mine = play1[0] as HomeTask;
    expect(g.act(csi, { type: 'solve', taskId: mine.id, answer: mine.answer }, 9900).correct).toBe(true);
    expect(boardClues(c, g.get()).some((b) => b.clue.id === HOME_CLUE + who)).toBe(true);
  });

  it('en el informe: cuenta si se encontró, y una casa donde no se entró nunca sale como que se escapó', () => {
    const g = play(gen(7263, 3), { home: true });
    const c = buildCase(g.get().caseRef, 'es')!;
    most(c, g.get());
    const end = () => ({ ...g.get(), phase: 'ended' as const, endedAt: 99_000, startedAt: 2000, outcome: 'won' as const });
    const none = JSON.stringify(buildReport(c, end() as RoomState));
    expect(none).not.toContain(HOME_CLUE);
    const inno = c.suspects.find((x) => x.id !== c.solution.suspectId)!;
    const t = homes(c).find((h) => h.suspect === inno.id)!;
    g.get().warrant = { at: 9000, by: 'a', suspect: inno.id, clues: [] };
    g.get().solved[t.id] = { by: 'a', at: 9500 };
    expect(judge(c, [HOME_CLUE + inno.id], inno.id).ok).toBe(true);
    expect(JSON.stringify(buildReport(c, end() as RoomState))).toContain(HOME_CLUE + inno.id);
  });
});
