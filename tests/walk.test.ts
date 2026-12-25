// Pasear por la escena (fase 59): se puede llegar a todas las pruebas de todos los casos, sin atravesar nada.
import { beforeAll, describe, expect, it } from 'vitest';
import { sceneInfo } from '../src/ar/era';
import { sceneSearch } from '../src/ar/recon';
import { walkSetup } from '../src/ar/walk/spots';
import { BUILTIN_REFS, buildCase } from '../src/game/catalog';
import { GEN_VERSION } from '../src/game/gen/data';
import { roomLayout } from '../src/game/roomLayout';
import type { CaseRef } from '../src/game/types';
import { TRAIL_MS, Trail, WALKER, cleanWalk, free, ground, inHand, look, pack, startPose, step, unpack, walkable } from '../src/game/walk';

beforeAll(() => {
  const any: any = new Proxy(function () {}, { get: () => any, apply: () => any, set: () => true });
  (globalThis as any).document = { createElement: () => ({ width: 0, height: 0, getContext: () => any }) };
});

const gens: CaseRef[] = Array.from({ length: 24 }, (_, i) => ({ id: `gen-${i}`, gen: { seed: 7001 + i * 3, difficulty: ((i % 4) + 1) as 1 | 2 | 3 | 4, minutes: 45, v: GEN_VERSION } }));

describe('el suelo que se pisa', () => {
  for (const [k, refs] of [['los escritos', BUILTIN_REFS], ['los generados', gens]] as const)
    it(`en ${k} se puede llegar a examinar cada prueba`, async () => {
      const { buildRoom } = await import('../src/ar/diorama');
      const bad: string[] = [];
      for (const ref of refs) {
        const c = buildCase(ref, 'es')!;
        const d = c.tasks.find((t) => t.kind === 'diorama')!;
        if (d.kind !== 'diorama') throw new Error();
        const room = buildRoom(d.scene, undefined, undefined, { ...sceneInfo(c, () => true), tex: {}, floorPx: 64 });
        const { g, spots } = walkSetup(room, d.scene, sceneSearch(c)!.scene.items);
        const { start, cells } = walkable(g);
        if (cells.length < 60) bad.push(`${ref.id}: poco suelo (${cells.length})`);
        if (!free(g, start.x, start.z)) bad.push(`${ref.id}: la entrada`);
        for (const s of spots) {
          const near = Math.min(...cells.map((q) => Math.hypot(q.x - s.x, q.z - s.z)));
          if (near > (s.reach ?? WALKER.reach) - 0.3 || (s.reach ?? 0) > 2.4) bad.push(`${ref.id}: ${s.id} a ${near.toFixed(2)} m`);
          if (!s.marker) bad.push(`${ref.id}: ${s.id} sin marcador`);
        }
      }
      expect(bad).toEqual([]);
    }, 60_000);

  it('no se atraviesan los muebles, las paredes ni a la víctima, y se resbala por el borde', () => {
    const d = buildCase({ id: 'ultimo-tren' }, 'es')!.tasks.find((t) => t.kind === 'diorama')!;
    if (d.kind !== 'diorama') throw new Error();
    const g = ground(roomLayout(d.scene));
    const s = startPose(g);
    for (let a = 0; a < 24; a++) {
      let p = { x: s.x, z: s.z };
      for (let i = 0; i < 80; i++) {
        p = step(g, p.x, p.z, Math.cos((a * Math.PI) / 12) * 0.09, Math.sin((a * Math.PI) / 12) * 0.09);
        expect(free(g, p.x, p.z)).toBe(true);
      }
    }
    // En diagonal contra una pared se avanza a lo largo de ella
    const empty = { half: 1.8, rects: [], body: { x0: 9, z0: 9, x1: 9, z1: 9.1, r: 0.1 } };
    const q = step(empty, 0, 1.55, 0.3, 0.3);
    expect(q.x).toBeGreaterThan(0.2);
    expect(q.z).toBeLessThan(1.61);
  });

  it('solo se examina lo que se tiene cerca y delante', () => {
    const spots = [{ id: 'a', x: 0, y: 0.05, z: 0 }];
    const at = (x: number, z: number) => ({ x, z, ...look(x, z, spots[0]) });
    expect(inHand(at(0, 1), spots)?.id).toBe('a');
    expect(inHand(at(0, 2), spots)).toBeNull();
    expect(inHand({ ...at(0, 1), yaw: 2 }, spots)).toBeNull();
    expect(inHand({ ...at(0, 1), pitch: 0 }, spots)).toBeNull();
  });
});

describe('la cámara de pecho', () => {
  const p = { x: 1.234, z: -0.5, yaw: 3, pitch: -0.4 };
  it('viaja en números cortos', () => {
    expect(unpack(pack(p))).toEqual({ x: 1.23, z: -0.5, yaw: 3, pitch: -0.4 });
    expect(unpack(pack({ ...p, yaw: 3 + Math.PI * 4 })).yaw).toBeCloseTo(3, 2);
  });
  it('el servidor no se cree cualquier cosa', () => {
    const ok = { n: 1, p: [pack(p)], l: 'uv', f: ['x'] };
    expect(cleanWalk(ok, ['x', 'y'])).toEqual(ok);
    for (const bad of [null, {}, { ...ok, p: [] }, { ...ok, p: [[1, 2, 3]] }, { ...ok, p: [[1, 2, 3, NaN]] }, { ...ok, p: [[1e9, 0, 0, 0]] }, { ...ok, l: 'laser' }, { ...ok, f: ['z'] }, { ...ok, f: ['x', 'x'] }, { ...ok, p: Array(40).fill(pack(p)) }]) expect(cleanWalk(bad, ['x', 'y'])).toBeNull();
  });
  it('la tele encadena los envíos sin saltos y gira por el lado corto', () => {
    const t = new Trail();
    const mk = (n: number, xs: number[]) => ({ n, p: xs.map((x) => pack({ x, z: 0, yaw: x > 0.45 ? -3.1 : 3.1, pitch: 0 })), l: 'torch' as const, f: [] });
    t.add(mk(0, [0, 0.1, 0.2, 0.3, 0.4]), 10_000);
    t.add(mk(1, [0.5, 0.6, 0.7, 0.8, 0.9]), 11_000);
    t.add(mk(1, [5, 5, 5]), 11_100);
    let last = t.at(10_000)!;
    for (let now = 10_000; now < 12_500; now += 16) {
      const q = t.at(now)!;
      expect(Math.abs(q.x - last.x)).toBeLessThan((0.1 / TRAIL_MS) * 16 + 0.002);
      if (q.x > 0.41 && q.x < 0.49) expect(Math.abs(q.yaw)).toBeGreaterThan(3);
      last = q;
    }
    expect(last.x).toBeCloseTo(0.9);
  });
});
