import { beforeEach, describe, expect, it } from 'vitest';
import { handleGame } from '../server/handler';
import { setStore } from '../server/store';
import { buildCase } from '../src/game/catalog';
import { taskStatus } from '../src/game/engine';
import { similarParams } from '../src/game/gen';
import type { Action, ActionResponse, CaseRef, PollResponse, RoomState } from '../src/game/types';

async function post(body: { code?: string; playerId: string; action: Action }): Promise<ActionResponse> {
  const res = await handleGame(new Request('http://x/api/game', { method: 'POST', body: JSON.stringify(body) }));
  return res.json();
}
async function poll(code: string, rev = -1): Promise<PollResponse> {
  const res = await handleGame(new Request(`http://x/api/game?code=${code}&rev=${rev}`));
  return res.json();
}

async function playThrough(caseRef: CaseRef) {
  const A = 'player-aaaa';
  const B = 'player-bbbb';
  const created = await post({ playerId: A, action: { type: 'create', caseRef, name: 'Ana' } });
  expect(created.ok).toBe(true);
  const code = created.state!.code;
  expect(code).toMatch(/^[A-Z]{4}$/);

  const tooFew = await post({ code, playerId: A, action: { type: 'start' } });
  expect(tooFew.error).toBe('too-few-players');

  expect((await post({ code, playerId: B, action: { type: 'join', name: 'Bea' } })).ok).toBe(true);
  expect((await post({ code, playerId: A, action: { type: 'role', role: 'inspector', take: true } })).ok).toBe(true);
  const started = await post({ code, playerId: B, action: { type: 'start' } });
  expect(started.state!.phase).toBe('playing');
  // Todos los roles repartidos, el inspector se queda con A.
  const roles = started.state!.players.flatMap((p) => p.roles);
  expect(new Set(roles).size).toBe(6);
  expect(started.state!.players.find((p) => p.id === A)!.roles).toContain('inspector');

  const c = buildCase(caseRef, 'es')!;
  let state: RoomState = started.state!;
  const owner = (role: string) => state.players.find((p) => p.roles.includes(role as any))!.id;

  // Una respuesta errónea suma un error.
  const codeTask = c.tasks.find((t) => t.kind === 'code')!;
  const wrong = await post({ code, playerId: owner(codeTask.role), action: { type: 'solve', taskId: codeTask.id, answer: '0000' } });
  expect(wrong.correct).toBe(false);
  expect(wrong.state!.mistakes).toBe(1);

  expect(wrong.state!.errs![codeTask.id]).toBe(1);

  // Ayudas progresivas: las escritas y, al final, la solución; ni una más.
  const steps = (codeTask.hints?.length ?? 0) + 1;
  for (let i = 0; i < steps; i++) {
    const h = await post({ code, playerId: owner(codeTask.role), action: { type: 'hint', taskId: codeTask.id } });
    expect(h.ok).toBe(true);
  }
  const extra = await post({ code, playerId: owner(codeTask.role), action: { type: 'hint', taskId: codeTask.id } });
  expect(extra.error).toBe('no-more-hints');

  // Un jugador no puede resolver tareas de un rol ajeno.
  const notMine = c.tasks.find((t) => !state.players.find((p) => p.id === A)!.roles.includes(t.role))!;
  expect((await post({ code, playerId: A, action: { type: 'solve', taskId: notMine.id } })).error).toBe('not-your-task');

  let guard = 0;
  while (Object.keys(state.solved).length < c.tasks.length && guard++ < 100) {
    for (const t of c.tasks) {
      if (taskStatus(c, state, t) !== 'open') continue;
      const answer = t.kind === 'search' ? t.scene.items.map((i) => i.id) : t.kind === 'read' ? undefined : t.answer;
      const r = await post({ code, playerId: owner(t.role), action: { type: 'solve', taskId: t.id, answer } });
      if (r.correct === false) continue; // un careo cuya prueba aún no está en el tablón
      expect(r.ok).toBe(true);
      state = r.state!;
    }
  }
  expect(Object.keys(state.solved).length).toBe(c.tasks.length);

  // Sondeo sin cambios.
  expect((await poll(code, state.rev)).changed).toBe(false);
  expect((await poll(code, state.rev - 1)).changed).toBe(true);

  // Solo el inspector acusa. Primer intento fallido, segundo correcto.
  const innocent = c.suspects.find((s) => s.id !== c.solution.suspectId)!;
  expect((await post({ code, playerId: B, action: { type: 'accuse', suspectId: innocent.id, methodId: c.solution.methodId, motiveId: c.solution.motiveId } })).error).toBe('not-inspector');
  const miss = await post({ code, playerId: A, action: { type: 'accuse', suspectId: innocent.id, methodId: c.solution.methodId, motiveId: c.solution.motiveId } });
  expect(miss.correct).toBe(false);
  expect(miss.state!.phase).toBe('playing');
  const hit = await post({ code, playerId: A, action: { type: 'accuse', ...c.solution } });
  expect(hit.correct).toBe(true);
  expect(hit.state!.phase).toBe('ended');
  expect(hit.state!.result!.solved).toBe(true);
  expect(hit.state!.result!.stars).toBe(2); // método y móvil bien, pero dos intentos
  const score = hit.state!.result!.score!;
  expect(score.total).toBeGreaterThan(0);
  expect(score.roles).toHaveLength(6);
  expect(score.roles.reduce((a, r) => a + r.tasks, 0)).toBe(c.tasks.length);
  const penalized = score.roles.find((r) => r.role === codeTask.role)!;
  expect(penalized.mistakes).toBe(1);
  expect(penalized.hints).toBe(steps);
  expect(score.accusation).toBe(800 - 200);
  return hit.state!;
}

describe('game server (memory store)', () => {
  beforeEach(() => setStore(undefined));

  it('plays the tutorial end to end', async () => {
    await playThrough({ id: 'ascensor-7' });
  });

  it('plays a generated case end to end', async () => {
    const gen = similarParams({ difficulty: 3, minutes: 60 }, 'server-test');
    await playThrough({ id: `gen-${gen.seed.toString(36)}`, gen });
  });

  it('rejects unknown cases and rooms', async () => {
    expect((await post({ playerId: 'player-x1', action: { type: 'create', caseRef: { id: 'nope' } } })).error).toBe('unknown-case');
    expect((await poll('ZZZZ')).error).toBe('not-found');
    expect((await post({ code: 'ZZZZ', playerId: 'player-x1', action: { type: 'join', name: 'x' } })).error).toBe('not-found');
  });

  it('caps rooms at six players and allows a TV room without players', async () => {
    const tv = await post({ playerId: 'tv-screen-1', action: { type: 'create', caseRef: { id: 'ascensor-7' }, tv: true } });
    expect(tv.state!.players).toHaveLength(0);
    const code = tv.state!.code;
    for (let i = 0; i < 6; i++) expect((await post({ code, playerId: `player-${i}xx`, action: { type: 'join', name: `P${i}` } })).ok).toBe(true);
    expect((await post({ code, playerId: 'player-7xx', action: { type: 'join', name: 'P7' } })).error).toBe('full');
  });

  it('survives concurrent writes (compare-and-set)', async () => {
    const created = await post({ playerId: 'player-host', action: { type: 'create', caseRef: { id: 'ascensor-7' }, name: 'H' } });
    const code = created.state!.code;
    await Promise.all(
      Array.from({ length: 5 }, (_, i) => post({ code, playerId: `player-c${i}x`, action: { type: 'join', name: `C${i}` } })),
    );
    const s = (await poll(code)).state!;
    expect(s.players).toHaveLength(6);
  });
});

describe('notas del equipo', () => {
  beforeEach(() => setStore(undefined));

  it('cualquier jugador comparte notas; solo su autor las borra', async () => {
    const A = 'player-notes-a';
    const B = 'player-notes-b';
    const created = await post({ playerId: A, action: { type: 'create', caseRef: { id: 'ascensor-7' }, name: 'Ana' } });
    const code = created.state!.code;
    await post({ code, playerId: B, action: { type: 'join', name: 'Bea' } });

    expect((await post({ code, playerId: A, action: { type: 'note', text: '   ' } })).error).toBe('bad-request');
    const r1 = await post({ code, playerId: A, action: { type: 'note', text: '  PIN del móvil: 1984  ' } });
    expect(r1.ok).toBe(true);
    const note = r1.state!.notes![0];
    expect(note).toMatchObject({ by: A, text: 'PIN del móvil: 1984' });
    const r2 = await post({ code, playerId: B, action: { type: 'note', text: 'x'.repeat(500) } });
    expect(r2.state!.notes![1].text.length).toBe(280);

    // Bea no puede borrar la nota de Ana; Ana sí.
    expect((await post({ code, playerId: B, action: { type: 'unnote', id: note.id } })).error).toBe('bad-request');
    const r3 = await post({ code, playerId: A, action: { type: 'unnote', id: note.id } });
    expect(r3.state!.notes!.map((n) => n.by)).toEqual([B]);

    // Alguien de fuera de la sala no puede escribir.
    expect((await post({ code, playerId: 'player-notes-x', action: { type: 'note', text: 'hola' } })).error).toBe('not-in-room');

    // Como mucho 60: se van las más antiguas.
    for (let i = 0; i < 65; i++) await post({ code, playerId: A, action: { type: 'note', text: `nota ${i}` } });
    const last = (await poll(code)).state!.notes!;
    expect(last.length).toBe(60);
    expect(last.at(-1)!.text).toBe('nota 64');
  });
});

describe('tarjetas impresas', () => {
  beforeEach(() => setStore(undefined));

  it('se activan y desactivan en la sala de espera, y no durante la partida', async () => {
    const A = 'player-aaaa';
    const B = 'player-bbbb';
    const { state } = await post({ playerId: A, action: { type: 'create', caseRef: { id: 'ascensor-7' }, name: 'Ana' } });
    const code = state!.code;
    expect(state!.cards).toBeUndefined();
    await post({ code, playerId: B, action: { type: 'join', name: 'Bea' } });
    expect((await post({ code, playerId: B, action: { type: 'options', cards: true } })).state!.cards).toBe(true);
    expect((await post({ code, playerId: A, action: { type: 'options', cards: false } })).state!.cards).toBeUndefined();
    expect((await post({ code, playerId: A, action: { type: 'options', cards: 'yes' as unknown as boolean } })).error).toBe('bad-request');
    await post({ code, playerId: A, action: { type: 'options', cards: true } });
    expect((await post({ code, playerId: A, action: { type: 'start' } })).state!.cards).toBe(true);
    expect((await post({ code, playerId: A, action: { type: 'options', cards: false } })).error).toBe('wrong-phase');
    expect((await poll(code)).state!.cards).toBe(true);
  });
});

describe('tablón con hilos', () => {
  beforeEach(() => setStore(undefined));

  it('cualquiera tiende un hilo de una pista del tablón a un sospechoso, lo cambia o lo quita', async () => {
    const A = 'player-pin-a';
    const B = 'player-pin-b';
    const created = await post({ playerId: A, action: { type: 'create', caseRef: { id: 'ascensor-7' }, name: 'Ana' } });
    const code = created.state!.code;
    await post({ code, playerId: B, action: { type: 'join', name: 'Bea' } });
    const c = buildCase({ id: 'ascensor-7' }, 'es')!;
    const [s1, s2] = c.suspects;
    const anyClue = Object.keys(c.clues)[0];

    // En la sala de espera todavía no hay tablón.
    expect((await post({ code, playerId: A, action: { type: 'pin', clueId: anyClue, suspectId: s1.id } })).error).toBe('wrong-phase');
    let state = (await post({ code, playerId: A, action: { type: 'start' } })).state!;

    // Una pista que aún no está en el tablón no se puede relacionar.
    const isPublic = (id: string) => !c.clues[id].private;
    const first = c.tasks.find((t) => taskStatus(c, state, t) === 'open' && (t.reveals ?? []).some(isPublic))!;
    const hidden = first.reveals!.find(isPublic)!;
    expect((await post({ code, playerId: A, action: { type: 'pin', clueId: hidden, suspectId: s1.id } })).error).toBe('bad-request');
    const owner = state.players.find((p) => p.roles.includes(first.role))!.id;
    const answer = first.kind === 'search' ? first.scene.items.map((i) => i.id) : first.kind === 'read' ? undefined : first.answer;
    state = (await post({ code, playerId: owner, action: { type: 'solve', taskId: first.id, answer } })).state!;

    // Bea la relaciona con el primer sospechoso; queda en la radio.
    const r1 = await post({ code, playerId: B, action: { type: 'pin', clueId: hidden, suspectId: s1.id } });
    expect(r1.ok).toBe(true);
    expect(r1.state!.pins).toEqual({ [hidden]: s1.id });
    expect(r1.state!.log.at(-1)).toMatchObject({ kind: 'pin', by: B, clue: hidden, suspect: s1.id });

    // Repetir el mismo hilo no cambia nada; un sospechoso que no existe, error.
    const same = await post({ code, playerId: B, action: { type: 'pin', clueId: hidden, suspectId: s1.id } });
    expect(same.state!.rev).toBe(r1.state!.rev);
    expect((await post({ code, playerId: A, action: { type: 'pin', clueId: hidden, suspectId: 'nadie' } })).error).toBe('bad-request');

    // Ana lo cambia de sospechoso y luego lo quita; quitarlo otra vez no hace nada.
    const r2 = await post({ code, playerId: A, action: { type: 'pin', clueId: hidden, suspectId: s2.id } });
    expect(r2.state!.pins).toEqual({ [hidden]: s2.id });
    const r3 = await post({ code, playerId: A, action: { type: 'pin', clueId: hidden, suspectId: null } });
    expect(r3.state!.pins).toEqual({});
    expect(r3.state!.log.at(-1)).toMatchObject({ kind: 'pin', by: A, clue: hidden });
    expect(r3.state!.log.at(-1)!.suspect).toBeUndefined();
    const r4 = await post({ code, playerId: A, action: { type: 'pin', clueId: hidden, suspectId: null } });
    expect(r4.state!.rev).toBe(r3.state!.rev);

    // Desde fuera de la sala, no.
    expect((await post({ code, playerId: 'player-pin-x', action: { type: 'pin', clueId: hidden, suspectId: s1.id } })).error).toBe('not-in-room');
  });
});
