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

describe('enviar a la tele', () => {
  beforeEach(() => setStore(undefined));

  async function room() {
    const A = 'player-cast-a';
    const B = 'player-cast-b';
    const code = (await post({ playerId: A, action: { type: 'create', caseRef: { id: 'europa-1' }, name: 'Ana' } })).state!.code;
    await post({ code, playerId: B, action: { type: 'join', name: 'Bea' } });
    await post({ code, playerId: B, action: { type: 'role', role: 'interrogator', take: true } });
    for (const r of ['inspector', 'forensic', 'csi', 'analyst', 'archivist'] as const) await post({ code, playerId: A, action: { type: 'role', role: r, take: true } });
    const c = buildCase({ id: 'europa-1' }, 'es')!;
    return { A, B, code, c };
  }

  it('la tele avisa sin ser jugadora, y no se guarda más de una vez cada 20 s', async () => {
    const { code } = await room();
    const r1 = await post({ code, playerId: 'tele-salon-1', action: { type: 'tv' } });
    expect(r1.ok).toBe(true);
    expect(r1.state!.tvAt).toBeGreaterThan(0);
    expect(r1.state!.players.some((p) => p.id === 'tele-salon-1')).toBe(false);
    const r2 = await post({ code, playerId: 'tele-salon-1', action: { type: 'tv' } });
    expect(r2.state!.rev).toBe(r1.state!.rev);
    // Cualquier otra acción sigue pidiendo estar en la sala.
    expect((await post({ code, playerId: 'tele-salon-1', action: { type: 'note', text: 'hola' } })).error).toBe('not-in-room');
  });

  it('solo se envían tareas propias, abiertas y que se pueden ver en grande', async () => {
    const { A, B, code, c } = await room();
    const interview = c.tasks.find((t) => t.kind === 'interview')!;
    const diorama = c.tasks.find((t) => t.kind === 'diorama')!;
    const locked = c.tasks.find((t) => t.kind === 'confront')!;
    expect((await post({ code, playerId: B, action: { type: 'cast', taskId: interview.id } })).error).toBe('wrong-phase');
    await post({ code, playerId: A, action: { type: 'start' } });
    expect((await post({ code, playerId: A, action: { type: 'cast', taskId: interview.id } })).error).toBe('not-your-task');
    expect((await post({ code, playerId: A, action: { type: 'cast', taskId: diorama.id } })).error).toBe('bad-request');
    expect((await post({ code, playerId: B, action: { type: 'cast', taskId: locked.id } })).error).toBe('locked');
    const r = await post({ code, playerId: B, action: { type: 'cast', taskId: interview.id, asked: [] } });
    expect(r.state!.cast).toMatchObject({ taskId: interview.id, by: B, asked: [] });
    expect(r.state!.log.at(-1)).toMatchObject({ kind: 'cast', by: B, task: interview.id });
  });

  it('interrogatorio en directo: preguntas, sugerencias del equipo y nada inventado', async () => {
    const { A, B, code, c } = await room();
    const iv = c.tasks.find((t) => t.kind === 'interview')!;
    if (iv.kind !== 'interview') throw new Error();
    await post({ code, playerId: A, action: { type: 'start' } });
    // Sin interrogatorio en la tele no hay nada que sugerir.
    expect((await post({ code, playerId: A, action: { type: 'tip', questionId: iv.questions[0].id } })).error).toBe('wrong-phase');
    await post({ code, playerId: B, action: { type: 'cast', taskId: iv.id, asked: [] } });
    const open = iv.questions.filter((q) => !q.after);
    const later = iv.questions.find((q) => q.after);
    // Ana sugiere una pregunta que se puede hacer; repetirla no cambia nada; una que aún no toca, error.
    const t1 = await post({ code, playerId: A, action: { type: 'tip', questionId: open[0].id } });
    expect(t1.state!.cast!.tips).toEqual([{ by: A, q: open[0].id }]);
    expect((await post({ code, playerId: A, action: { type: 'tip', questionId: open[0].id } })).state!.rev).toBe(t1.state!.rev);
    if (later) expect((await post({ code, playerId: A, action: { type: 'tip', questionId: later.id } })).error).toBe('bad-request');
    expect((await post({ code, playerId: A, action: { type: 'tip', questionId: 'inventada' } })).error).toBe('bad-request');
    // Bea la hace: la sugerencia desaparece.
    const a1 = await post({ code, playerId: B, action: { type: 'cast', taskId: iv.id, asked: [open[0].id] } });
    expect(a1.state!.cast!.asked).toEqual([open[0].id]);
    expect(a1.state!.cast!.tips).toEqual([]);
    // Preguntas que no son de este interrogatorio, o repetidas: error.
    expect((await post({ code, playerId: B, action: { type: 'cast', taskId: iv.id, asked: ['otra'] } })).error).toBe('bad-request');
    expect((await post({ code, playerId: B, action: { type: 'cast', taskId: iv.id, asked: [open[0].id, open[0].id] } })).error).toBe('bad-request');
  });

  it('cámara con el móvil de mando y careo que se reproduce', async () => {
    const { A, B, code, c } = await room();
    const frames = c.tasks.find((t) => t.kind === 'frames')!;
    if (frames.kind !== 'frames') throw new Error();
    let state = (await post({ code, playerId: A, action: { type: 'start' } })).state!;
    expect((await post({ code, playerId: A, action: { type: 'cast', taskId: frames.id, frame: 2 } })).state!.cast!.frame).toBe(2);
    expect((await post({ code, playerId: A, action: { type: 'cast', taskId: frames.id, frame: frames.frames.length } })).error).toBe('bad-request');
    expect((await post({ code, playerId: A, action: { type: 'cast', taskId: frames.id, play: true } })).error).toBe('bad-request');
    // Lo que hace falta para el careo.
    const confront = c.tasks.find((t) => t.kind === 'confront')!;
    const need = (id: string): string[] => [...(c.tasks.find((t) => t.id === id)!.requires ?? []).flatMap(need), id];
    for (const id of [...new Set(need(confront.id))].slice(0, -1)) {
      const t = c.tasks.find((x) => x.id === id)!;
      const answer = t.kind === 'search' ? t.scene.items.map((i) => i.id) : t.kind === 'read' ? undefined : ((t as { answer?: unknown }).answer as string | undefined);
      state = (await post({ code, playerId: t.role === 'interrogator' ? B : A, action: { type: 'solve', taskId: id, answer } })).state!;
    }
    expect(taskStatus(c, state, confront)).toBe('open');
    // Bea manda el careo (le quita la tele a la cámara de Ana) y lo reproduce dos veces.
    const p1 = await post({ code, playerId: B, action: { type: 'cast', taskId: confront.id, play: true } });
    expect(p1.state!.cast).toMatchObject({ taskId: confront.id, by: B, play: 1 });
    expect((await post({ code, playerId: B, action: { type: 'cast', taskId: confront.id, play: true } })).state!.cast!.play).toBe(2);
  });

  it('solo quien lo mandó lo quita; al irse o al acabar la partida, la tele se libera', async () => {
    const { A, B, code, c } = await room();
    const frames = c.tasks.find((t) => t.kind === 'frames')!;
    await post({ code, playerId: A, action: { type: 'start' } });
    await post({ code, playerId: A, action: { type: 'cast', taskId: frames.id } });
    const r = await post({ code, playerId: B, action: { type: 'cast', taskId: null } });
    expect(r.state!.cast?.by).toBe(A);
    expect((await post({ code, playerId: A, action: { type: 'cast', taskId: null } })).state!.cast).toBeUndefined();
    await post({ code, playerId: A, action: { type: 'cast', taskId: frames.id } });
    expect((await post({ code, playerId: A, action: { type: 'leave' } })).state!.cast).toBeUndefined();
  });
});

describe('votación secreta (Tele 3)', () => {
  beforeEach(() => setStore(undefined));

  async function room() {
    const A = 'player-vote-a';
    const B = 'player-vote-b';
    const code = (await post({ playerId: A, action: { type: 'create', caseRef: { id: 'europa-2' }, name: 'Ana' } })).state!.code;
    await post({ code, playerId: B, action: { type: 'join', name: 'Bea' } });
    await post({ code, playerId: A, action: { type: 'autoAssign' } });
    const c = buildCase({ id: 'europa-2' }, 'es')!;
    return { A, B, code, c };
  }
  const pollAs = async (code: string, p: string) => {
    const res = await handleGame(new Request(`http://x/api/game?code=${code}&rev=-1&p=${p}`));
    return ((await res.json()) as PollResponse).state!;
  };

  it('solo se vota jugando, a un sospechoso del caso, y abrir dos veces no la reinicia', async () => {
    const { A, B, code, c } = await room();
    expect((await post({ code, playerId: A, action: { type: 'vote', op: 'open' } })).error).toBe('wrong-phase');
    await post({ code, playerId: A, action: { type: 'start' } });
    const opened = await post({ code, playerId: A, action: { type: 'vote', op: 'open' } });
    expect(opened.state!.vote).toMatchObject({ by: A, ballots: {} });
    expect(opened.state!.log.at(-1)).toMatchObject({ kind: 'vote', by: A });
    expect((await post({ code, playerId: B, action: { type: 'vote', op: 'cast', suspectId: 'nadie' } })).error).toBe('bad-request');
    await post({ code, playerId: B, action: { type: 'vote', op: 'cast', suspectId: c.suspects[0].id } });
    const again = await post({ code, playerId: B, action: { type: 'vote', op: 'open' } });
    expect(again.state!.vote!.at).toBe(opened.state!.vote!.at);
  });

  it('el voto ajeno es secreto hasta abrir los sobres; con todos los votos se abren solos', async () => {
    const { A, B, code, c } = await room();
    await post({ code, playerId: A, action: { type: 'start' } });
    await post({ code, playerId: A, action: { type: 'vote', op: 'open' } });
    const [s1, s2] = c.suspects;
    const r = await post({ code, playerId: B, action: { type: 'vote', op: 'cast', suspectId: s1.id } });
    expect(r.state!.vote!.ballots[B]).toBe(s1.id);
    expect((await pollAs(code, A)).vote!.ballots).toEqual({ [B]: '' });
    expect((await pollAs(code, B)).vote!.ballots).toEqual({ [B]: s1.id });
    expect((await poll(code)).state!.vote!.ballots).toEqual({ [B]: '' });
    // Bea cambia de idea; aún no se ha revelado.
    const changed = await post({ code, playerId: B, action: { type: 'vote', op: 'cast', suspectId: s2.id } });
    expect(changed.state!.vote!.revealedAt).toBeUndefined();
    // Ana vota: ya han votado todos, se abren los sobres y todos ven todos los votos.
    const done = await post({ code, playerId: A, action: { type: 'vote', op: 'cast', suspectId: s2.id } });
    expect(done.state!.vote!.revealedAt).toBeGreaterThan(0);
    expect(done.state!.log.at(-1)).toMatchObject({ kind: 'reveal' });
    expect((await pollAs(code, B)).vote!.ballots).toEqual({ [A]: s2.id, [B]: s2.id });
    expect((await post({ code, playerId: A, action: { type: 'vote', op: 'cast', suspectId: s1.id } })).error).toBe('wrong-phase');
  });

  it('se puede abrir los sobres ya (con algún voto), cerrar la votación, y acusar la quita', async () => {
    const { A, B, code, c } = await room();
    await post({ code, playerId: A, action: { type: 'start' } });
    await post({ code, playerId: A, action: { type: 'vote', op: 'open' } });
    expect((await post({ code, playerId: B, action: { type: 'vote', op: 'reveal' } })).error).toBe('no-votes');
    await post({ code, playerId: B, action: { type: 'vote', op: 'cast', suspectId: c.suspects[1].id } });
    const shown = await post({ code, playerId: B, action: { type: 'vote', op: 'reveal' } });
    expect(shown.state!.vote!.revealedAt).toBeGreaterThan(0);
    expect((await pollAs(code, A)).vote!.ballots[B]).toBe(c.suspects[1].id);
    const closed = await post({ code, playerId: A, action: { type: 'vote', op: 'close' } });
    expect(closed.state!.vote).toBeUndefined();
    await post({ code, playerId: A, action: { type: 'vote', op: 'open' } });
    const st = (await poll(code)).state!;
    const insp = st.players.find((p) => p.roles.includes('inspector'))!.id;
    const acc = await post({ code, playerId: insp, action: { type: 'accuse', suspectId: c.solution.suspectId, methodId: c.solution.methodId, motiveId: c.solution.motiveId } });
    expect(acc.state!.phase).toBe('ended');
    expect(acc.state!.vote).toBeUndefined();
  });

  it('en equipo (ajuste), los votos se ven en directo y al terminar dice el resultado', async () => {
    const { A, B, code, c } = await room();
    await post({ code, playerId: A, action: { type: 'start' } });
    const opened = await post({ code, playerId: A, action: { type: 'vote', op: 'open', mode: 'team' } });
    expect(opened.state!.vote).toMatchObject({ by: A, mode: 'team', ballots: {} });
    expect(opened.state!.log.at(-1)).toMatchObject({ kind: 'vote', by: A, team: true });
    const [s1, s2] = c.suspects;
    await post({ code, playerId: B, action: { type: 'vote', op: 'cast', suspectId: s1.id } });
    // Nada de sobres: Ana (y la tele) ven ya a quién ha votado Bea.
    expect((await pollAs(code, A)).vote!.ballots).toEqual({ [B]: s1.id });
    expect((await poll(code)).state!.vote!.ballots).toEqual({ [B]: s1.id });
    expect((await pollAs(code, A)).vote!.revealedAt).toBeUndefined();
    // «Dar el resultado ya» con un voto.
    const done = await post({ code, playerId: A, action: { type: 'vote', op: 'reveal' } });
    expect(done.state!.vote!.revealedAt).toBeGreaterThan(0);
    expect(done.state!.log.at(-1)).toMatchObject({ kind: 'reveal', team: true });
    // Una nueva, sin modo, vuelve a ser secreta.
    await post({ code, playerId: B, action: { type: 'vote', op: 'open' } });
    await post({ code, playerId: B, action: { type: 'vote', op: 'cast', suspectId: s2.id } });
    expect((await pollAs(code, A)).vote!.ballots).toEqual({ [B]: '' });
    expect((await pollAs(code, A)).vote!.mode).toBeUndefined();
  });
});
