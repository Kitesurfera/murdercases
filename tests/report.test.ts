import { describe, expect, it } from 'vitest';
import { applyAction, newRoom } from '../server/game';
import { BUILTIN_REFS, buildCase } from '../src/game/catalog';
import { CASE_REPORTS } from '../src/game/cases/report';
import { taskStatus } from '../src/game/engine';
import { generateCase } from '../src/game/gen';
import { GEN_VERSION } from '../src/game/gen/data';
import { alibiOf, buildReport, reportData } from '../src/game/report';
import type { CaseRef, Difficulty, RoomState } from '../src/game/types';

const A = 'player-aaaa';
const B = 'player-bbbb';
const C = 'player-cccc';

/** Una partida entera: tres jugadores; B se equivoca una vez y pide una ayuda; A acusa (a un inocente antes, si se pide). */
function play(caseRef: CaseRef, opts: { wrongFirst?: boolean; third?: boolean } = {}): RoomState {
  let t = 1_000;
  let s = newRoom('ABCD', A, { type: 'create', caseRef, name: 'Ana' }, t);
  const act = (p: string, a: Parameters<typeof applyAction>[2]) => {
    const r = applyAction(s, p, a, (t += 60_000));
    s = r.state;
    return r;
  };
  act(B, { type: 'join', name: 'Bea' });
  if (opts.third) act(C, { type: 'join', name: 'Ciro' });
  act(A, { type: 'role', role: 'inspector', take: true });
  act(A, { type: 'start' });
  const c = buildCase(caseRef, 'es')!;
  const owner = (role: string) => s.players.find((p) => p.roles.includes(role as any))!.id;
  const bTask = c.tasks.find((x) => x.kind === 'code' && owner(x.role) === B);
  if (bTask) {
    act(B, { type: 'solve', taskId: bTask.id, answer: '0000' });
    act(B, { type: 'hint', taskId: bTask.id });
  }
  for (let guard = 0; Object.keys(s.solved).length < c.tasks.length && guard < 50; guard++) {
    for (const x of c.tasks) {
      if (taskStatus(c, s, x) !== 'open') continue;
      const answer = x.kind === 'search' ? x.scene.items.map((i) => i.id) : x.kind === 'read' ? undefined : x.answer;
      try {
        act(owner(x.role), { type: 'solve', taskId: x.id, answer });
      } catch {
        /* careo con la prueba aún fuera del tablón */
      }
    }
  }
  if (opts.wrongFirst) {
    const innocent = c.suspects.find((x) => x.id !== c.solution.suspectId)!;
    // El equipo ata al inocente el señuelo que lo señala (si lo hay) antes de acusarlo.
    const decoy = Object.entries(reportData(c).decoys ?? {}).find(([, sid]) => sid === innocent.id)?.[0];
    if (decoy && s.solved && Object.values(c.tasks).some((x) => s.solved[x.id] && x.reveals.includes(decoy)))
      act(B, { type: 'pin', clueId: decoy, suspectId: innocent.id });
    act(A, { type: 'accuse', suspectId: innocent.id, methodId: c.solution.methodId, motiveId: c.solution.motiveId });
  }
  act(A, { type: 'accuse', ...c.solution });
  return s;
}

const written = BUILTIN_REFS.filter((r) => !r.gen).map((r) => r.id);

describe('la prueba que exculpa a quien se acusó sin serlo', () => {
  it('pasa de pendiente a encontrada, y nunca sale para quien fue', () => {
    for (const id of written) {
      const c = buildCase({ id }, 'es')!;
      expect(alibiOf(c, { solved: {} }, c.solution.suspectId), id).toBeNull();
      const all = Object.fromEntries(c.tasks.map((t, i) => [t.id, { by: 'a', at: i + 1 }]));
      for (const x of c.suspects) {
        const ids = reportData(c).clears[x.id] ?? [];
        if (!ids.length) continue;
        const none = alibiOf(c, { solved: {} }, x.id)!;
        expect(none.k, `${id} ${x.id}`).toBe('missing');
        const done = alibiOf(c, { solved: all }, x.id)!;
        expect(done.k, `${id} ${x.id}`).not.toBe('missing');
        if (done.k === 'board') expect(c.clues[done.clue].private, `${id} ${x.id}`).toBeFalsy();
        if (done.k === 'kept') expect(done.by).toBe('a');
      }
    }
  });
});

describe('informe final: datos de pistas de los casos escritos', () => {
  it('todos los casos escritos tienen informe', () => {
    for (const id of written) expect(CASE_REPORTS[id], id).toBeTruthy();
    expect(Object.keys(CASE_REPORTS).sort()).toEqual([...written].sort());
  });

  it('las pistas existen, cada inocente tiene algo que lo deja libre y los señuelos apuntan a inocentes', () => {
    for (const id of written) {
      const c = buildCase({ id }, 'es')!;
      const raw = CASE_REPORTS[id];
      const bad = [...raw.key, ...Object.values(raw.clears).flat(), ...Object.keys(raw.decoys ?? {})].filter((x) => !(x in c.clues));
      expect(bad, id).toEqual([]);
      expect(raw.key.length, id).toBeGreaterThan(0);
      for (const x of c.suspects) {
        if (x.id === c.solution.suspectId) expect(raw.clears[x.id], `${id} ${x.id} culpable`).toBeUndefined();
        else expect(raw.clears[x.id]?.length ?? 0, `${id} ${x.id}`).toBeGreaterThan(0);
      }
      for (const [cid, sid] of Object.entries(raw.decoys ?? {})) {
        expect(c.suspects.some((x) => x.id === sid), `${id} ${cid}`).toBe(true);
        expect(sid, `${id} ${cid} apunta al culpable`).not.toBe(c.solution.suspectId);
      }
      // Una pista que deja libre a alguien no es a la vez su señuelo.
      for (const [sid, ids] of Object.entries(raw.clears)) for (const cid of ids) expect(raw.decoys?.[cid], `${id} ${cid}`).not.toBe(sid);
    }
  });

  it('vale en otros idiomas (los ids no cambian)', () => {
    const es = reportData(buildCase({ id: 'ascensor-7' }, 'es')!);
    for (const lang of ['en', 'fr', 'de'] as const) expect(reportData(buildCase({ id: 'ascensor-7' }, lang)!)).toEqual(es);
  });
});

describe('informe final: datos de pistas de los casos generados', () => {
  it('cada inocente tiene algo que lo deja libre, en todos los niveles', () => {
    for (const difficulty of [1, 2, 3, 4] as Difficulty[]) {
      for (let seed = 1; seed <= 25; seed++) {
        const c = generateCase({ seed: seed * 7919, difficulty, minutes: 40, v: GEN_VERSION }, 'es');
        const d = reportData(c);
        expect(d.key.length, `${seed}/${difficulty}`).toBeGreaterThan(0);
        for (const x of c.suspects) if (x.id !== c.solution.suspectId) expect(d.clears[x.id]?.length ?? 0, `${seed}/${difficulty} ${x.id}`).toBeGreaterThan(0);
        for (const sid of Object.values(d.decoys ?? {})) expect(sid).not.toBe(c.solution.suspectId);
      }
    }
  });

  it('en Detective y más arriba hay señuelos (nota de la escena o cámara)', () => {
    let some = 0;
    for (let seed = 1; seed <= 10; seed++) {
      const c = generateCase({ seed: seed * 104729, difficulty: 3, minutes: 40, v: GEN_VERSION }, 'es');
      if (Object.keys(c.report?.decoys ?? {}).some((k) => k.startsWith('c-herring') || k.startsWith('c-cam-'))) some++;
    }
    expect(some).toBeGreaterThan(5);
  });

  it('el informe no cambia nada de lo que ya se generaba', () => {
    const c = generateCase({ seed: 4242, difficulty: 2, minutes: 40, v: GEN_VERSION }, 'es');
    const { report, ...rest } = c;
    expect(report).toBeTruthy();
    expect(JSON.stringify(rest)).not.toContain('vouch');
  });
});

describe('informe final de una partida', () => {
  it('la investigación paso a paso, con las pistas decisivas y quién las encontró', () => {
    const s = play({ id: 'ascensor-7' });
    const c = buildCase(s.caseRef, 'es')!;
    const r = buildReport(c, s);
    expect(r.durationMs).toBe(s.result!.timeMs);
    const solves = r.beats.filter((b) => b.kind === 'solve');
    expect(solves.length).toBe(Object.keys(s.solved).length);
    // Los errores y ayudas salen del registro de la sala, con quién y cuándo.
    const errs = s.log.filter((e) => e.kind === 'mistake').length;
    expect(r.beats.filter((b) => b.kind === 'mistake').length).toBe(errs);
    if (errs) expect(r.beats.some((b) => b.kind === 'mistake' && b.by === B)).toBe(true);
    expect(r.beats.filter((b) => b.kind === 'hint').length).toBe(s.log.filter((e) => e.kind === 'hint' || e.kind === 'assist').length);
    expect(r.beats.at(-1)).toMatchObject({ kind: 'accuse', ok: true });
    // En orden de tiempo.
    for (let i = 1; i < r.beats.length; i++) expect(r.beats[i].t).toBeGreaterThanOrEqual(r.beats[i - 1].t);
    expect(r.keyFound.length).toBeGreaterThan(0);
    expect(r.wrong).toEqual([]);
  });

  it('dónde os equivocasteis: la prueba que dejaba libre al acusado y el señuelo', () => {
    const s = play({ id: 'ascensor-7' }, { wrongFirst: true });
    const c = buildCase(s.caseRef, 'es')!;
    const r = buildReport(c, s);
    expect(r.wrong).toHaveLength(1);
    const w = r.wrong[0];
    expect(w.how).toBe('accused');
    expect(w.suspect).toBe(s.accusations[0].suspectId);
    expect(w.by).toBe(A);
    expect(w.cleared.length + w.missed.length).toBe(CASE_REPORTS['ascensor-7'].clears[w.suspect].length);
    expect(w.cleared.length).toBeGreaterThan(0);
    expect(w.fooledBy.length).toBeGreaterThan(0);
    // El señuelo de ese inocente ya no sale como «esquivado».
    expect(r.dodged.some((d) => d.suspect === w.suspect)).toBe(false);
  });

  it('un premio para cada jugador, sin repetir y siempre en positivo', () => {
    for (const ref of [{ id: 'ascensor-7' }, { id: 'carnaval' }, { id: 'gen', gen: { seed: 99, difficulty: 2 as Difficulty, minutes: 40, v: GEN_VERSION } }]) {
      const s = play(ref, { third: true, wrongFirst: true });
      const c = buildCase(s.caseRef, 'es')!;
      const r = buildReport(c, s);
      expect(r.awards.map((a) => a.player)).toEqual(s.players.map((p) => p.id));
      const ids = r.awards.filter((a) => a.id !== 'team' && a.id !== 'role').map((a) => a.id);
      expect(new Set(ids).size).toBe(ids.length);
      const roles = r.awards.filter((a) => a.id === 'role').map((a) => a.role);
      expect(new Set(roles).size).toBe(roles.length);
      // Quien acusó bien se lleva «caso cerrado» o la pista decisiva.
      expect(['closer', 'key']).toContain(r.awards.find((a) => a.player === A)!.id);
    }
  });

  it('el voto del equipo también cuenta como error si señaló a un inocente', () => {
    const s = play({ id: 'ascensor-7' });
    const c = buildCase(s.caseRef, 'es')!;
    const innocent = c.suspects.find((x) => x.id !== c.solution.suspectId)!.id;
    const voted: RoomState = { ...s, vote: { at: s.startedAt! + 1000, by: A, ballots: { [A]: innocent, [B]: innocent }, revealedAt: s.startedAt! + 2000 } };
    const r = buildReport(c, voted);
    expect(r.wrong).toHaveLength(1);
    expect(r.wrong[0]).toMatchObject({ suspect: innocent, how: 'voted', t: 2000 });
  });
});

describe('resumen del final', () => {
  it('como mucho tres pistas clave, encontradas y en orden; si faltan, las que no llegaron a ver', () => {
    for (const id of ['ascensor-7', 'ultimo-brindis', 'vhs-1987', 'compana-2']) {
      const s = play({ id });
      const c = buildCase(s.caseRef, 'es')!;
      const { top } = buildReport(c, s);
      const { key } = reportData(c);
      expect(top.length, id).toBe(Math.min(3, key.length));
      expect(top.length, id).toBeGreaterThanOrEqual(2);
      expect(new Set(top.map((k) => k.clue))).toEqual(new Set(key.slice(0, 3)));
      for (const k of top) expect(k.by).toBeTruthy();
      expect(top.map((k) => k.t)).toEqual([...top.map((k) => k.t!)].sort((a, b) => a - b));
      // Sin nada resuelto: dos de las que se quedaron sin ver, sin dueño.
      const none = buildReport(c, { ...s, solved: {}, log: [], accusations: [] }).top;
      expect(none).toEqual(key.filter((x) => !buildReport(c, { ...s, solved: {}, log: [], accusations: [] }).keyFound.some((f) => f.clue === x)).slice(0, 2).map((clue) => ({ clue })));
    }
  });
});
