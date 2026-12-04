import { describe, expect, it } from 'vitest';
import { applyAction, newRoom } from '../server/game';
import { mergeData, sanitizeData, sanitizeLook, type BadgeEntry, type SyncData } from '../src/game/account';
import { buildCase } from '../src/game/catalog';
import {
  RANK_XP,
  TIERS,
  allRecords,
  buildDossier,
  caseBests,
  lookOf,
  missedCases,
  rankOf,
  recordFrom,
  roleStats,
  sanitizeRecord,
  specialties,
  streaks,
  xpOf,
  type PlayRecord,
} from '../src/game/dossier';
import { taskStatus } from '../src/game/engine';
import type { CaseRef, RoomState } from '../src/game/types';

const A = 'player-aaaa';
const B = 'player-bbbb';

/** Una partida entera del tutorial: B se equivoca una vez y pide una ayuda; acusa A, a la primera o no. */
function play(caseRef: CaseRef, accuseRight = true): RoomState {
  let t = 1_000;
  let s = newRoom('ABCD', A, { type: 'create', caseRef, name: 'Ana' }, t);
  const act = (p: string, a: Parameters<typeof applyAction>[2]) => {
    const r = applyAction(s, p, a, (t += 1000));
    s = r.state;
    return r;
  };
  act(B, { type: 'join', name: 'Bea' });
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
  const innocents = c.suspects.filter((x) => x.id !== c.solution.suspectId);
  if (accuseRight) act(A, { type: 'accuse', ...c.solution });
  else for (const x of innocents.slice(0, 2)) act(A, { type: 'accuse', suspectId: x.id, methodId: c.solution.methodId, motiveId: c.solution.motiveId });
  return s;
}

const rec = (over: Partial<PlayRecord>): PlayRecord => ({
  room: 'ROOM',
  caseRef: { id: 'ascensor-7' },
  difficulty: 1,
  minutes: 20,
  solved: true,
  stars: 3,
  timeMs: 600_000,
  hints: 0,
  mistakes: 0,
  roles: ['inspector'],
  tasks: {},
  perRole: {},
  awards: [],
  at: 1,
  ...over,
});

describe('expediente: registro de una partida', () => {
  it('cuenta las tareas que resolvió cada jugador, por tipo y por rol, y sus distinciones', () => {
    const s = play({ id: 'ascensor-7' });
    expect(s.phase).toBe('ended');
    const c = buildCase(s.caseRef, 'es')!;
    const ra = recordFrom(s, c, A)!;
    const rb = recordFrom(s, c, B)!;
    expect(ra.solved).toBe(true);
    expect(ra.roles).toEqual(s.players.find((p) => p.id === A)!.roles);
    // Entre los dos, todas las tareas del caso, y cada una con su tipo.
    const kinds = (r: PlayRecord) => Object.values(r.tasks).reduce((a, n) => a + (n ?? 0), 0);
    expect(kinds(ra) + kinds(rb)).toBe(c.tasks.length);
    for (const x of c.tasks) expect((ra.tasks[x.kind] ?? 0) + (rb.tasks[x.kind] ?? 0)).toBeGreaterThan(0);
    // El error y la ayuda de B quedan en su rol.
    const errs = Object.values(rb.perRole).reduce((a, x) => a + x!.e, 0);
    const helps = Object.values(rb.perRole).reduce((a, x) => a + x!.h, 0);
    if (c.tasks.some((x) => x.kind === 'code' && rb.roles.includes(x.role))) {
      expect(errs).toBe(1);
      expect(helps).toBe(1);
    }
    expect(Object.values(ra.perRole).reduce((a, x) => a + x!.e, 0)).toBe(0);
    // Las distinciones de A son de sus roles (o de todo el equipo).
    const all = s.result!.score!.awards;
    for (const a of ra.awards) expect(all.some((x) => x.id === a && (!x.role || ra.roles.includes(x.role)))).toBe(true);
    // Quien no jugó no tiene registro.
    expect(recordFrom(s, c, 'player-zzzz')).toBeNull();
  });

  it('una partida perdida también cuenta', () => {
    const s = play({ id: 'ascensor-7' }, false);
    const r = recordFrom(s, buildCase(s.caseRef, 'es')!, A)!;
    expect(r.solved).toBe(false);
    expect(xpOf(r)).toBe(20);
    expect(missedCases([r]).map((x) => x.caseRef.id)).toEqual(['ascensor-7']);
  });
});

describe('expediente: experiencia, rango y especialidades', () => {
  it('la experiencia premia dificultad, estrellas, no pedir ayudas y distinciones', () => {
    expect(xpOf(rec({ difficulty: 1, stars: 3, hints: 0 }))).toBe(100 + 45 + 30);
    expect(xpOf(rec({ difficulty: 4, stars: 3, hints: 0, awards: ['mvp', 'speed'] }))).toBe(400 + 180 + 120 + 40);
    expect(xpOf(rec({ difficulty: 2, stars: 1, hints: 3 }))).toBe(160 + 24);
    expect(xpOf(rec({ difficulty: 3, solved: false, stars: 0 }))).toBe(50);
  });

  it('los rangos van por experiencia, con el progreso hacia el siguiente', () => {
    expect(rankOf(0)).toMatchObject({ index: 0, next: 100, progress: 0 });
    expect(rankOf(250).index).toBe(1);
    expect(rankOf(250).progress).toBeCloseTo(0.5);
    const top = rankOf(RANK_XP[RANK_XP.length - 1] + 5000);
    expect(top.index).toBe(RANK_XP.length - 1);
    expect(top.next).toBeUndefined();
    expect(top.progress).toBe(1);
  });

  it('las especialidades suben de grado con las tareas de su tipo', () => {
    const r = [rec({ tasks: { body: 3, gunshot: 2, interview: 14, confront: 1, prints: TIERS[2] } })];
    const sp = Object.fromEntries(specialties(r).map((x) => [x.id, x]));
    expect(sp.autopsy).toMatchObject({ count: 5, tier: 1, next: 15 });
    expect(sp.interview).toMatchObject({ count: 15, tier: 2, next: 40 });
    expect(sp.prints.tier).toBe(3);
    expect(sp.prints.next).toBeUndefined();
    expect(sp.blood).toMatchObject({ count: 0, tier: 0, next: 5 });
  });

  it('por rol: partidas, tareas, acierto y rol favorito', () => {
    const st = roleStats([
      rec({ roles: ['forensic'], perRole: { forensic: { t: 4, e: 1, h: 0 } } }),
      rec({ roles: ['forensic', 'csi'], perRole: { forensic: { t: 3, e: 0, h: 1 }, csi: { t: 2, e: 2, h: 0 } } }),
      rec({ roles: ['csi'], legacy: true }),
    ]);
    const f = st.find((x) => x.role === 'forensic')!;
    expect(f).toMatchObject({ games: 2, tasks: 7, mistakes: 1, hints: 1 });
    expect(f.accuracy).toBeCloseTo(7 / 8);
    expect(st.find((x) => x.role === 'csi')).toMatchObject({ games: 2, tasks: 2, mistakes: 2 });
    expect(st.find((x) => x.role === 'archivist')!.accuracy).toBeUndefined();
    expect(buildDossier([rec({ roles: ['forensic'] }), rec({ room: 'X', roles: ['forensic'] })], []).favourite).toBe('forensic');
  });
});

describe('expediente: récords, rachas y casos que se escaparon', () => {
  it('el récord de cada caso sale solo de las partidas resueltas', () => {
    const b = caseBests([
      rec({ room: 'A', timeMs: 900_000, score: 1200, stars: 2, at: 1 }),
      rec({ room: 'B', timeMs: 500_000, score: 900, stars: 3, at: 2 }),
      rec({ room: 'C', timeMs: 100_000, solved: false, stars: 0, at: 3 }),
    ])[0];
    expect(b).toMatchObject({ plays: 3, solves: 2, bestTimeMs: 500_000, bestScore: 1200, bestStars: 3, lastAt: 3 });
  });

  it('rachas de casos resueltos seguidos', () => {
    const seq = [true, true, false, true, true, true, false, true].map((solved, i) => rec({ room: `R${i}`, solved, at: i }));
    expect(streaks(seq)).toEqual({ current: 1, best: 3 });
    expect(streaks([])).toEqual({ current: 0, best: 0 });
  });

  it('un caso que se escapó deja de estarlo al resolverlo después', () => {
    const lost = rec({ room: 'A', caseRef: { id: 'sala-12' }, solved: false, at: 1 });
    const won = rec({ room: 'B', caseRef: { id: 'sala-12' }, solved: true, at: 2 });
    expect(missedCases([lost, won])).toEqual([]);
    expect(missedCases([won, { ...lost, at: 3 }]).map((x) => x.room)).toEqual(['A']);
  });

  it('las chapas de antes del expediente cuentan, sin repetir las que ya tienen registro', () => {
    const badge: BadgeEntry = { room: 'OLD1', caseRef: { id: 'ascensor-7' }, difficulty: 1, minutes: 20, stars: 2, timeMs: 1, hints: 1, mistakes: 0, roles: ['csi'], team: [], solvedAt: 5 };
    const dup: BadgeEntry = { ...badge, room: 'NEW1', solvedAt: 9 };
    const all = allRecords([rec({ room: 'NEW1', at: 9 })], [badge, dup]);
    expect(all.map((r) => r.room)).toEqual(['NEW1', 'OLD1']);
    expect(all[1].legacy).toBe(true);
    const d = buildDossier([rec({ room: 'NEW1', at: 9 })], [badge, dup]);
    expect(d.solved).toBe(2);
    expect(d.xp).toBe(xpOf(all[0]) + xpOf(all[1]));
  });
});

describe('expediente en la cuenta', () => {
  const data = (over: Partial<SyncData> = {}): SyncData => ({ profile: { name: 'Ana', lang: 'es', vibrate: true, sound: true, at: 1 }, badges: [], assigned: [], ...over });

  it('se fusiona sin perder partidas, también con un móvil que aún no tiene expediente', () => {
    const a = data({ records: [rec({ room: 'A1', at: 1 }), rec({ room: 'A2', at: 3 })] });
    const b = data({ records: [rec({ room: 'A2', at: 3 }), rec({ room: 'B1', at: 2 })] });
    expect(mergeData(a, b).records!.map((r) => r.room)).toEqual(['A2', 'B1', 'A1']);
    expect(mergeData(a, data()).records!.map((r) => r.room)).toEqual(['A2', 'A1']);
    expect(mergeData(data(), data()).records).toBeUndefined();
  });

  it('el servidor limpia lo que llega: roles, tipos de tarea, distinciones, números y el retrato', () => {
    const dirty = {
      ...rec({ room: 'R1' }),
      roles: ['inspector', 'hacker'],
      tasks: { body: 3, rootkit: 9, prints: 1e9 },
      perRole: { inspector: { t: 2, e: -4, h: 1 }, spy: { t: 1, e: 0, h: 0 } },
      awards: ['mvp', 'cheater'],
      stars: 9,
      difficulty: 7,
    };
    const r = sanitizeRecord(dirty)!;
    expect(r.roles).toEqual(['inspector']);
    expect(r.tasks).toEqual({ body: 3, prints: 99 });
    expect(r.perRole).toEqual({ inspector: { t: 2, e: 0, h: 1 } });
    expect(r.awards).toEqual(['mvp']);
    expect(r.stars).toBe(3);
    expect(r.difficulty).toBe(4);
    expect(sanitizeRecord({ room: 'R', caseRef: { id: 'x' }, solved: 'yes', at: 1 })).toBeNull();
    const clean = sanitizeData({ ...data(), profile: { ...data().profile, look: { seed: 123456789, g: 'f', outfit: 'pirate' } }, records: [dirty, 'nada'] })!;
    expect(clean.records).toHaveLength(1);
    expect(clean.profile.look).toEqual({ seed: 123456789 % 100000, g: 'f', outfit: 'detective' });
    expect(sanitizeLook({ seed: 'x' })).toBeNull();
  });

  it('el retrato por defecto sale del jugador y siempre es el mismo', () => {
    expect(lookOf(undefined, A)).toEqual(lookOf(undefined, A));
    expect(lookOf(undefined, A).outfit).toBe('detective');
    expect(lookOf({ seed: 5, g: 'm', outfit: 'suit' }, A)).toEqual({ seed: 5, g: 'm', outfit: 'suit' });
  });
});
