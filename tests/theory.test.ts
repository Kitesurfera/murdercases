// Fase 65: la recreación que monta el equipo (src/game/theory.ts y la acción «theory» de la sala).
import { beforeEach, describe, expect, it } from 'vitest';
import { handleGame } from '../server/handler';
import { setStore } from '../server/store';
import { reconGeo, reconScene, reconScript, stillAt, actorAt } from '../src/ar/recon';
import { attackOf, standoffOf } from '../src/game/attack';
import { BUILTIN_REFS, buildCase } from '../src/game/catalog';
import { GEN_VERSION, lengthOptions } from '../src/game/gen/data';
import { generateCase } from '../src/game/gen/index';
import { type HowId, piecesOf, rangeMid, theoryAttack } from '../src/game/theory';
import { THEORY } from '../src/i18n/theory';
import { taskStatus } from '../src/game/engine';
import { LANGS, type Action, type ActionResponse } from '../src/game/types';

const written = BUILTIN_REFS.map((r) => buildCase(r, 'es')!).filter(Boolean);
const generated = Array.from({ length: 200 }, (_, i) => {
  const difficulty = (1 + (i % 4)) as 1 | 2 | 3 | 4;
  return generateCase({ seed: 9001 + i * 137, difficulty, minutes: lengthOptions(difficulty)[i % 3], v: GEN_VERSION }, 'es');
});

describe('las piezas', () => {
  it('salen en todos los casos (menos el tutorial), con su tarea y una sola respuesta buena', () => {
    for (const c of [...written, ...generated]) {
      const ps = piecesOf(c);
      if (c.tutorial) {
        expect(ps).toEqual([]);
        continue;
      }
      expect(ps.length, c.id).toBeGreaterThanOrEqual(2);
      for (const p of ps) {
        const t = c.tasks.find((x) => x.id === p.task)!;
        expect(t.role, c.id).toBe(p.role);
        expect(p.options.filter((o) => o.id === p.answer), `${c.id} ${p.id}`).toHaveLength(1);
        expect(p.options.length).toBeGreaterThanOrEqual(2);
        expect(p.options.length).toBeLessThanOrEqual(5);
        expect(new Set(p.options.map((o) => o.id)).size).toBe(p.options.length);
        for (const o of p.options) expect(o.label ?? o.min ?? THEORY.es.how[o.id as HowId] ?? ['front', 'back'].includes(o.id), `${c.id} ${p.id} ${o.id}`).toBeTruthy();
        for (const o of p.options) if (o.min !== undefined) expect(Number.isFinite(o.min)).toBe(true);
      }
    }
  });
  it('en los generados participan al menos dos roles', () => {
    const roles = generated.map((c) => new Set(piecesOf(c).map((p) => p.role)).size);
    expect(roles.filter((n) => n < 2)).toHaveLength(0);
    expect(roles.filter((n) => n >= 3).length).toBeGreaterThan(100);
  });
  it('las respuestas son lo que pasó, y son las mismas en todos los idiomas', () => {
    for (const c of generated.slice(0, 40)) {
      const ps = piecesOf(c);
      const theory = { picks: Object.fromEntries(ps.map((p) => [p.id, { v: p.answer, by: 'a' }])), tries: 0 };
      const a = theoryAttack({ theory }, ps, c)!;
      expect(a.kind).toBe(attackOf(c).kind);
      if (ps.some((p) => p.id === 'side')) expect(a.back).toBe(attackOf(c).back);
    }
    const ref = { id: 'relojero-5' };
    const all = LANGS.map((l) => piecesOf(buildCase(ref, l)!).map((p) => [p.id, p.answer, p.options.map((o) => o.id)]));
    for (const x of all) expect(x).toEqual(all[0]);
  });
});

describe('la estatura', () => {
  it('se lee en todos los idiomas y sale de la cámara', () => {
    for (const x of ['1,80–1,90 m', '1.80–1.90 m', 'Entre 1,80 y 1,90 m', '180–190 cm', '1 m 80 – 1 m 90']) expect(rangeMid(x), x).toBe(185);
    for (const x of ['23:41:20', 'La 12']) expect(rangeMid(x), x).toBeUndefined();
    for (const c of [...written, ...generated]) {
      const p = piecesOf(c).find((x) => x.id === 'build');
      if (!p) continue;
      expect(p.role).toBe('analyst');
      const cm = p.options.find((o) => o.id === p.answer)!.cm!;
      expect(cm).toBeGreaterThan(154);
      expect(cm).toBeLessThan(201);
      for (const l of ['en', 'fr', 'pt', 'it', 'de'] as const) if (written.includes(c)) expect(piecesOf(buildCase({ id: c.id }, l)!).map((x) => x.id), c.id + l).toEqual(piecesOf(c).map((x) => x.id));
    }
  }, 60_000);
});

describe('verla en 3D', () => {
  it('cualquier teoría, buena o mala, tiene guion y un instante que la cuenta', () => {
    for (const c of [...written.filter((x) => !x.tutorial), ...generated.slice(0, 16)]) {
      const sc = reconScene(c)!;
      const geo = reconGeo(sc.room, { blood: sc.blood, gun: sc.gun });
      for (const kind of ['blow', 'stab', 'shot', 'strangle', 'push', 'poison', 'absent', 'smother'] as const)
        for (const back of [false, true]) {
          const look = { attack: { kind, back }, ...(sc.blood ? { posture: 'floor' as const } : {}), standoff: standoffOf('d35') };
          const s = reconScript(c, geo, { look });
          const t = stillAt(s, look);
          expect(t, `${c.id} ${kind}`).toBeGreaterThan(1);
          expect(t).toBeLessThan(s.fade.black);
          expect(Number.isFinite(actorAt(s.culprit, t).x)).toBe(true);
        }
      const s = reconScript(c, geo, { look: { attack: null } });
      expect(stillAt(s, { attack: null })).toBeLessThan(s.fade.black);
    }
  }, 60_000);
});

describe('en la sala', () => {
  const post = async (body: { code?: string; playerId: string; action: Action }): Promise<ActionResponse> => (await handleGame(new Request('http://x/api/game', { method: 'POST', body: JSON.stringify(body) }))).json();
  beforeEach(() => setStore(undefined));

  it('cada pieza la pone su rol y solo con la prueba; si algo no encaja, se dice cuál; si todo encaja, se acabó', async () => {
    const [A, B] = ['player-aaaa', 'player-bbbb'];
    const caseRef = { id: 'relojero-5' };
    const c = buildCase(caseRef, 'es')!;
    const ps = piecesOf(c);
    const made = await post({ playerId: A, action: { type: 'create', caseRef, name: 'Ana' } });
    const code = made.state!.code;
    await post({ code, playerId: B, action: { type: 'join', name: 'Bea' } });
    let s = (await post({ code, playerId: A, action: { type: 'start' } })).state!;
    const owner = (role: string) => s.players.find((p) => p.roles.includes(role as never))!.id;
    const act = async (playerId: string, action: Action) => {
      const r = await post({ code, playerId, action });
      if (r.state) s = r.state;
      return r;
    };
    const p0 = ps[0];
    const other = [A, B].find((x) => x !== owner(p0.role))!;
    expect((await act(owner(p0.role), { type: 'theory', op: 'pick', piece: p0.id, value: p0.answer })).error).toBe('locked');
    expect((await act(A, { type: 'theory', op: 'run' })).error).toBe('locked');
    // Resolver lo que abre las piezas (sin pasar por las tareas)
    const need = ps.map((p) => p.task);
    for (let i = 0; i < 100 && need.some((id) => !s.solved[id]); i++)
      for (const t of c.tasks) {
        if (taskStatus(c, s, t) !== 'open') continue;
        const answer = t.kind === 'search' ? t.scene.items.map((x) => x.id) : t.kind === 'read' ? undefined : t.answer;
        await act(owner(t.role), { type: 'solve', taskId: t.id, answer });
      }
    expect(need.filter((id) => !s.solved[id])).toEqual([]);
    expect((await act(other, { type: 'theory', op: 'pick', piece: p0.id, value: p0.answer })).error).toBe('not-your-task');
    expect((await act(owner(p0.role), { type: 'theory', op: 'pick', piece: p0.id, value: 'nada' })).error).toBe('bad-request');
    const bad = p0.options.find((o) => o.id !== p0.answer)!.id;
    for (const p of ps) await act(owner(p.role), { type: 'theory', op: 'pick', piece: p.id, value: p === p0 ? bad : p.answer });
    expect((await act(B, { type: 'theory', op: 'run' })).correct).toBe(false);
    expect(s.theory!.run!.wrong).toEqual([p0.id]);
    expect(s.theory!.ok).toBeUndefined();
    await act(owner(p0.role), { type: 'theory', op: 'pick', piece: p0.id, value: p0.answer });
    expect(s.theory!.run!.wrong).toEqual([]);
    expect((await act(A, { type: 'theory', op: 'run' })).correct).toBe(true);
    expect(s.theory).toMatchObject({ tries: 2 });
    expect(s.theory!.ok).toBeGreaterThan(0);
    expect((await act(A, { type: 'theory', op: 'run' })).error).toBe('wrong-phase');
    expect(s.log.filter((e) => e.kind === 'theory').map((e) => e.ok)).toEqual([false, true]);
  });
});
