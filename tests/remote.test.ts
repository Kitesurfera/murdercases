// Partida a distancia (fase 32): quién necesita cada pista 🔒, pasar pistas, pedir datos, la radio del equipo,
// el walkie-talkie, «Mirad esto» y el enlace de la llamada.
import { beforeEach, describe, expect, it } from 'vitest';
import { handleGame } from '../server/handler';
import { setStore } from '../server/store';
import { applyAction, newRoom } from '../server/game';
import { BUILTIN_REFS, buildCase } from '../src/game/catalog';
import { boardClues, discoveredClues, solutionText } from '../src/game/engine';
import { generateCase } from '../src/game/gen';
import { GEN_VERSION } from '../src/game/gen/data';
import { answerCandidates, asksFor, cleanCallUrl, clueNeeds, feedersOf, heldClues, holds, whoNeeds } from '../src/game/remote';
import { CALL_MAX_CHARS, type Action, type ActionResponse, type Case, type RoomState } from '../src/game/types';

const A = 'player-aaaa';
const B = 'player-bbbb';
const C = 'player-cccc';

/** Sala en juego con tres jugadores (A inspector+archivista, B criminalista+analista, C forense+interrogador). */
function room(id = 'ascensor-7', remote = true): RoomState {
  let s = newRoom('ABCD', A, { type: 'create', caseRef: { id }, name: 'Ana' }, 1000);
  const go = (p: string, a: Action, t = 1000) => (s = applyAction(s, p, a, t).state);
  go(B, { type: 'join', name: 'Bea' });
  go(C, { type: 'join', name: 'Ciro' });
  for (const r of ['inspector', 'archivist'] as const) go(A, { type: 'role', role: r, take: true });
  for (const r of ['csi', 'analyst'] as const) go(B, { type: 'role', role: r, take: true });
  for (const r of ['forensic', 'interrogator'] as const) go(C, { type: 'role', role: r, take: true });
  if (remote) go(A, { type: 'options', remote: true });
  go(A, { type: 'start' }, 2000);
  return s;
}

/** Resuelve una tarea con su solución (las de tipo lectura, código, elección…). */
function solveTask(s: RoomState, c: Case, taskId: string, now = 3000): RoomState {
  const t = c.tasks.find((x) => x.id === taskId)!;
  const who = s.players.find((p) => p.roles.includes(t.role))!.id;
  const answer = t.kind === 'code' || t.kind === 'diorama' || t.kind === 'choice' ? t.answer : undefined;
  const r = applyAction(s, who, { type: 'solve', taskId, answer }, now);
  expect(r.correct, `${taskId}: ${solutionText(c, t)}`).toBe(true);
  return r.state;
}

describe('clueNeeds: qué tarea necesita cada pista 🔒', () => {
  it('cada candado de los casos escritos sale de una pista 🔒 de otro rol', () => {
    for (const ref of BUILTIN_REFS) {
      const c = buildCase(ref, 'es')!;
      for (const t of c.tasks.filter((x) => x.kind === 'code')) {
        const feeders = feedersOf(clueNeeds(c), t.id);
        expect(feeders.length, `${c.id} ${t.id}`).toBeGreaterThan(0);
        for (const f of feeders) {
          const src = c.tasks.find((x) => x.reveals.includes(f))!;
          expect(src.role, `${c.id} ${f}`).not.toBe(t.role);
        }
      }
    }
  });

  it('en los generados también (todas las versiones y niveles)', () => {
    for (let seed = 1; seed <= 40; seed++)
      for (const difficulty of [1, 2, 3, 4] as const)
        for (const v of [1, 5, 8, GEN_VERSION]) {
          const c = generateCase({ seed, difficulty, minutes: 45, v }, 'es');
          for (const t of c.tasks.filter((x) => x.kind === 'code')) expect(feedersOf(clueNeeds(c), t.id).length, `${seed}/${difficulty}/v${v} ${t.id}`).toBeGreaterThan(0);
        }
  });

  it('lee las fechas: el 14 de marzo abre el móvil con 1403', () => {
    const c = buildCase({ id: 'ascensor-7' }, 'es')!;
    expect(clueNeeds(c)['c-birth']).toContain('t-a1');
    expect(clueNeeds(c)['c-seal']).toContain('t-c1');
    // «Viento de levante»: la pista dice dónde está el PIN, no el PIN.
    expect(clueNeeds(buildCase({ id: 'viento-levante' }, 'es')!)['c-pin']).toContain('vl-a2');
  });

  it('las estaturas del archivista sirven a la cámara en los generados', () => {
    const c = generateCase({ seed: 3, difficulty: 2, minutes: 45, v: GEN_VERSION }, 'es');
    const frames = c.tasks.find((t) => t.kind === 'frames');
    if (c.clues['c-heights'] && frames) expect(clueNeeds(c)['c-heights']).toContain(frames.id);
  });
});

describe('pasar pistas 🔒 y pedir datos', () => {
  const c = buildCase({ id: 'ascensor-7' }, 'es')!;
  const sealTask = c.tasks.find((t) => t.reveals.includes('c-seal'))!;

  it('solo en una partida a distancia', () => {
    let s = room('ascensor-7', false);
    s = solveTask(s, c, sealTask.id);
    expect(() => applyAction(s, A, { type: 'pass', clueId: 'c-seal', to: B }, 4000)).toThrow('bad-request');
  });

  it('el inspector pasa el precinto al criminalista y la petición queda contestada', () => {
    let s = room();
    const box = c.tasks.find((t) => t.id === 't-c1')!;
    // B pide el código a todo el equipo antes de que nadie lo tenga.
    s = applyAction(s, B, { type: 'ask', taskId: box.id, to: '*' }, 2500).state;
    expect(asksFor(s, A)).toHaveLength(1);
    expect(asksFor(s, B)).toHaveLength(0);
    // Pedirlo otra vez no duplica.
    expect(applyAction(s, B, { type: 'ask', taskId: box.id, to: '*' }, 2600).dirty).toBe(false);
    // A aún no lo tiene: no puede pasarlo.
    expect(() => applyAction(s, A, { type: 'pass', clueId: 'c-seal', to: B }, 2700)).toThrow('bad-request');
    s = solveTask(s, c, sealTask.id);
    expect(answerCandidates(c, clueNeeds(c), s, A, asksFor(s, A)[0]).map((h) => h.clue.id)).toEqual(['c-seal']);
    expect(whoNeeds(c, clueNeeds(c), s, 'c-seal').map((w) => w.player.id)).toEqual([B]);
    s = applyAction(s, A, { type: 'pass', clueId: 'c-seal', to: B }, 4000).state;
    expect(s.mail!.find((m) => m.kind === 'ask')!.done).toBe(4000);
    expect(holds(c, s, B, 'c-seal')).toBe(true);
    expect(heldClues(c, s, B).find((h) => h.clue.id === 'c-seal')).toMatchObject({ own: false, from: A });
    // Pasarla otra vez a quien ya la tiene no hace nada.
    expect(applyAction(s, A, { type: 'pass', clueId: 'c-seal', to: B }, 4100).dirty).toBe(false);
    // B puede reenviarla a C (la tiene porque se la pasaron).
    s = applyAction(s, B, { type: 'pass', clueId: 'c-seal', to: C }, 4200).state;
    expect(holds(c, s, C, 'c-seal')).toBe(true);
  });

  it('a todo el equipo, y no se puede pasar a uno mismo ni a quien no está', () => {
    let s = solveTask(room(), c, sealTask.id);
    expect(() => applyAction(s, A, { type: 'pass', clueId: 'c-seal', to: A }, 4000)).toThrow('bad-request');
    expect(() => applyAction(s, A, { type: 'pass', clueId: 'c-seal', to: 'player-zzzz' }, 4000)).toThrow('bad-request');
    s = applyAction(s, A, { type: 'pass', clueId: 'c-seal', to: '*' }, 4000).state;
    expect(holds(c, s, B, 'c-seal') && holds(c, s, C, 'c-seal')).toBe(true);
  });

  it('una pista del tablón no se pasa (ya la ven todos), y no se pide para una tarea ajena o resuelta', () => {
    let s = room();
    const publicTask = c.tasks.find((t) => t.reveals.some((r) => !c.clues[r].private))!;
    s = solveTask(s, c, publicTask.id);
    const pub = publicTask.reveals.find((r) => !c.clues[r].private)!;
    const finder = s.players.find((p) => p.roles.includes(publicTask.role))!.id;
    expect(() => applyAction(s, finder, { type: 'pass', clueId: pub, to: '*' }, 4000)).toThrow('bad-request');
    expect(() => applyAction(s, A, { type: 'ask', taskId: 't-c1', to: '*' }, 4000)).toThrow('not-your-task');
    expect(() => applyAction(s, finder, { type: 'ask', taskId: publicTask.id, to: '*' }, 4000)).toThrow('wrong-phase');
  });

  it('el correo no crece sin límite', () => {
    const s = solveTask(room(), c, sealTask.id);
    s.mail = Array.from({ length: 130 }, (_, i) => ({ id: `m${i}`, at: i, from: C, to: A, kind: 'ask' as const, task: 'x', done: 1 }));
    const next = applyAction(s, B, { type: 'ask', taskId: 't-c1', to: '*' }, 5000).state;
    expect(next.mail!.length).toBe(120);
    expect(next.mail!.at(-1)).toMatchObject({ from: B, task: 't-c1' });
  });
});

describe('la radio del equipo', () => {
  it('mensajes a todos y a uno, limpios y con límite', () => {
    let s = room();
    s = applyAction(s, A, { type: 'say', text: '  ¿Quién tiene el PIN?\u0007  ' }, 3000).state;
    s = applyAction(s, B, { type: 'say', text: 'Yo no', to: A }, 3100).state;
    expect(s.chat!.map((m) => [m.by, m.to, m.text])).toEqual([
      [A, '*', '¿Quién tiene el PIN?'],
      [B, A, 'Yo no'],
    ]);
    expect(() => applyAction(s, A, { type: 'say', text: '   ' }, 3200)).toThrow('bad-request');
    expect(() => applyAction(s, A, { type: 'say', text: 'hola', to: A }, 3200)).toThrow('bad-request');
    const long = applyAction(s, A, { type: 'say', text: 'x'.repeat(1000) }, 3300).state;
    expect(long.chat!.at(-1)!.text!.length).toBe(280);
    for (let i = 0; i < 200; i++) s = applyAction(s, C, { type: 'say', text: `m${i}` }, 4000 + i).state;
    expect(s.chat!.length).toBe(150);
  });

  it('en la sala de espera también se habla', () => {
    let s = newRoom('ABCD', A, { type: 'create', caseRef: { id: 'ascensor-7' }, name: 'Ana' }, 1000);
    s = applyAction(s, B, { type: 'join', name: 'Bea' }, 1000).state;
    s = applyAction(s, A, { type: 'options', remote: true }, 1000).state;
    s = applyAction(s, B, { type: 'say', text: 'Ya estoy' }, 1100).state;
    expect(s.chat).toHaveLength(1);
  });

  it('un mensaje de voz necesita su audio guardado (id) y una duración razonable', () => {
    const s = room();
    expect(() => applyAction(s, A, { type: 'voice', ms: 3000 }, 3000)).toThrow('bad-request');
    expect(() => applyAction(s, A, { type: 'voice', ms: 99_000, clip: 'abc123' }, 3000)).toThrow('bad-request');
    const ok = applyAction(s, A, { type: 'voice', ms: 2500, clip: 'abc123', to: B }, 3000).state;
    expect(ok.chat!.at(-1)).toMatchObject({ id: 'abc123', by: A, to: B, voice: 2500 });
  });
});

describe('«Mirad esto» y el enlace de la llamada', () => {
  const c = buildCase({ id: 'ascensor-7' }, 'es')!;
  it('se señala una pista del tablón o un sospechoso, y se quita', () => {
    let s = room();
    const publicTask = c.tasks.find((t) => t.reveals.some((r) => !c.clues[r].private))!;
    s = solveTask(s, c, publicTask.id);
    const clue = boardClues(c, s)[0].clue.id;
    s = applyAction(s, B, { type: 'look', clueId: clue }, 5000).state;
    expect(s.look).toEqual({ by: B, at: 5000, clue });
    s = applyAction(s, C, { type: 'look', suspectId: c.suspects[0].id }, 5100).state;
    expect(s.look).toEqual({ by: C, at: 5100, suspect: c.suspects[0].id });
    const hidden = Object.keys(c.clues).find((k) => !discoveredClues(c, s).some((d) => d.clue.id === k))!;
    expect(() => applyAction(s, C, { type: 'look', clueId: hidden }, 5200)).toThrow('bad-request');
    s = applyAction(s, A, { type: 'look' }, 5300).state;
    expect(s.look).toBeUndefined();
  });

  it('solo enlaces https', () => {
    expect(cleanCallUrl('https://meet.google.com/abc-defg-hij', CALL_MAX_CHARS)).toBe('https://meet.google.com/abc-defg-hij');
    expect(cleanCallUrl('  https://chat.whatsapp.com/XYZ  ', CALL_MAX_CHARS)).toBe('https://chat.whatsapp.com/XYZ');
    for (const bad of ['http://meet.google.com/x', 'javascript:alert(1)', 'https://', 'https://localhost/x', 'https://a b.com', 'x'.repeat(400)]) expect(cleanCallUrl(bad, CALL_MAX_CHARS)).toBeNull();
    let s = room();
    s = applyAction(s, A, { type: 'call', url: 'https://meet.google.com/abc-defg-hij' }, 3000).state;
    expect(s.call).toBe('https://meet.google.com/abc-defg-hij');
    expect(() => applyAction(s, A, { type: 'call', url: 'ftp://x.com' }, 3000)).toThrow('bad-url');
    s = applyAction(s, B, { type: 'call', url: null }, 3100).state;
    expect(s.call).toBeUndefined();
  });

  it('a distancia se puede activar durante la partida; las tarjetas no', () => {
    let s = room('ascensor-7', false);
    s = applyAction(s, B, { type: 'options', remote: true }, 3000).state;
    expect(s.remote).toBe(true);
    expect(() => applyAction(s, B, { type: 'options', cards: true }, 3000)).toThrow('wrong-phase');
    expect(() => applyAction(s, B, { type: 'options' }, 3000)).toThrow('bad-request');
  });
});

describe('el walkie-talkie por HTTP', () => {
  beforeEach(() => setStore(undefined));
  const post = async (body: unknown): Promise<ActionResponse> => (await handleGame(new Request('http://x/api/game', { method: 'POST', body: JSON.stringify(body) }))).json();

  it('guarda el audio aparte y lo sirve por su id', async () => {
    const created = await post({ playerId: A, action: { type: 'create', caseRef: { id: 'ascensor-7' }, name: 'Ana' } });
    const code = created.state!.code;
    await post({ code, playerId: B, action: { type: 'join', name: 'Bea' } });
    // Sin «a distancia», nada.
    expect((await post({ code, playerId: A, action: { type: 'voice', ms: 1000, data: 'AAAA' } })).ok).toBe(false);
    await post({ code, playerId: A, action: { type: 'options', remote: true } });
    const data = Buffer.from(new Uint8Array(4000).map((_, i) => i & 255)).toString('base64');
    const r = await post({ code, playerId: A, action: { type: 'voice', ms: 1000, data } });
    expect(r.ok).toBe(true);
    const msg = r.state!.chat!.at(-1)!;
    expect(msg.voice).toBe(1000);
    expect(JSON.stringify(r.state)).not.toContain(data.slice(0, 40));
    const got = await (await handleGame(new Request(`http://x/api/game?code=${code}&clip=${msg.id}`))).json();
    expect(got.data).toBe(data);
    // Un id inventado no da nada; un audio demasiado grande, tampoco; ni quien no está en la sala.
    expect((await handleGame(new Request(`http://x/api/game?code=${code}&clip=zzzzzzzz`))).status).toBe(404);
    expect((await post({ code, playerId: A, action: { type: 'voice', ms: 1000, data: 'A'.repeat(200_000) } })).ok).toBe(false);
    expect((await post({ code, playerId: 'player-zzzz', action: { type: 'voice', ms: 1000, data } })).ok).toBe(false);
  });
});

describe('la música a distancia', () => {
  it('suena en todos los móviles (cada uno en su casa), y en la misma habitación solo en uno', async () => {
    const { musicHere } = await import('../src/lib/music');
    const s = room();
    const now = 3000;
    for (const p of [A, B, C]) expect(musicHere(s, p, now)).toBe(true);
    expect(musicHere(s, 'player-zzzz', now)).toBe(false);
    const here = { ...s, remote: undefined };
    expect([A, B, C].filter((p) => musicHere(here, p, now))).toHaveLength(1);
    // Con una tele en la sala, la música va a la tele (salvo a distancia: cada casa la suya).
    expect([A, B, C].filter((p) => musicHere({ ...here, tvAt: now }, p, now))).toHaveLength(0);
    expect(musicHere({ ...s, tvAt: now }, B, now)).toBe(true);
  });
});
