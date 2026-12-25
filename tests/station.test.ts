import { describe, expect, it } from 'vitest';
import { hasModel } from '../src/ar/evidence3d';
import { ownSouvenirs } from '../src/ar/station/souvenirs';
import { type BadgeEntry, sanitizeData } from '../src/game/account';
import { encodeAvatar, randomAvatar } from '../src/game/avatar';
import { BUILTIN_IDS, buildCase } from '../src/game/catalog';
import { GEN_VERSION } from '../src/game/gen/data';
import { rng } from '../src/game/rng';
import { CORK, PERKS, SHELF, SHOWABLE, SLOTS, stationStart, frameAt, mates, medalAt, nextPerk, photoNames, perksFor, pieces, slotAt, souvenirAt, souvenirOf, souvenirs, stationGround } from '../src/game/station';
import { LANGS } from '../src/game/types';
import { free, inHand, look, walkable } from '../src/game/walk';
import { ROOM } from '../src/game/station';
import { STATION } from '../src/i18n/station';
import { emojiOf } from '../src/lib/station';

const badge = (id: string, at: number, extra: Partial<BadgeEntry> = {}): BadgeEntry =>
  ({ room: `R${at}`, caseRef: { id }, difficulty: 2, minutes: 60, stars: 2, timeMs: 2e6, hints: 0, mistakes: 0, roles: [], team: ['Ana', 'Bea'], solvedAt: at, ...extra }) as BadgeEntry;
const av = (n: number) => {
  const r = rng(n);
  return encodeAvatar(randomAvatar(() => r.next()));
};

const START = stationStart();

describe('vuestra comisaría', () => {
  it('cada caso deja un objeto con modelo propio; los escritos, cada uno el suyo', () => {
    const ok = (e: string) => ownSouvenirs.includes(e) || hasModel(e);
    for (const e of SHOWABLE) expect(ok(e), e).toBe(true);
    const all = BUILTIN_IDS.map((id) => souvenirOf(id));
    for (const e of all) expect(ok(e), e).toBe(true);
    expect(new Set(all).size).toBe(BUILTIN_IDS.length);
  });

  it('el de un caso generado sale de su propia escena y no cambia', () => {
    let own = 0;
    for (let i = 0; i < 40; i++) {
      const id = `gen-${9001 + i * 31}`;
      const c = buildCase({ id, gen: { seed: 9001 + i * 31, difficulty: ((i % 4) + 1) as 1, minutes: 60, v: GEN_VERSION } }, 'es')!;
      const e = emojiOf(id, c);
      expect(emojiOf(id, c)).toBe(e);
      expect(SHOWABLE as readonly string[]).toContain(e);
      const scene = c.tasks.flatMap((t) => (t.kind === 'search' ? t.scene.items.map((x) => x.emoji) : []));
      if (scene.includes(e)) own++;
    }
    expect(own).toBeGreaterThan(25);
  });

  it('un objeto por caso, con su mejor partida, y ninguno cambia de sitio al llegar otros', () => {
    const list = souvenirs([badge('b', 20), badge('a', 10), badge('a', 30, { stars: 3 }), badge('b', 40, { timeMs: 1e6 })]);
    expect(list.map((x) => [x.id, x.times, x.first])).toEqual([['a', 2, 10], ['b', 2, 20]]);
    expect(list[0].best.stars).toBe(3);
    expect(list[1].best.timeMs).toBe(1e6);
    const many = Array.from({ length: SLOTS + 5 }, (_, i) => badge(`c${i}`, i + 1));
    const before = souvenirs(many.slice(0, SLOTS));
    const after = souvenirs(many);
    expect(after).toHaveLength(SLOTS);
    // Llena la vitrina, los nuevos ocupan el hueco de los más antiguos y los demás no se mueven
    after.forEach((x, i) => expect(x.id).toBe(i < 5 ? `c${SLOTS + i}` : before[i].id));
  });

  it('los huecos no se pisan y caben en el mueble', () => {
    const at = Array.from({ length: SLOTS }, (_, i) => slotAt(i));
    expect(new Set(at.map((s) => `${s.x.toFixed(3)},${s.y}`)).size).toBe(SLOTS);
    for (const s of at) expect(Math.abs(s.x) + 0.13).toBeLessThan(SHELF.w / 2);
    expect(at[0].y).toBe(1.24);
  });

  it('los muebles llegan de uno en uno y siempre se sabe cuál es el siguiente', () => {
    expect(perksFor(0)).toEqual([]);
    expect(nextPerk(0)?.id).toBe('coffee');
    PERKS.forEach((p, i) => expect(perksFor(p.at)).toHaveLength(i + 1));
    expect(nextPerk(PERKS[PERKS.length - 1].at)).toBeUndefined();
  });

  it('la foto del equipo: quien más casos ha resuelto, primero, con su último aspecto', () => {
    const [a, b, c] = [av(1), av(2), av(3)];
    const m = mates([badge('x', 1, { team: ['Ana', 'Bea'], looks: [a, b] }), badge('y', 2, { team: ['bea '], looks: [c] }), badge('z', 3, { team: ['Bea', ''] })]);
    expect(m).toEqual([{ name: 'Bea', n: 3, av: c }, { name: 'Ana', n: 1, av: a }]);
    expect(mates([badge('x', 1, { team: undefined as never, looks: ['<script>'] })])).toEqual([]);
    // Y el servidor lo guarda con la cuenta
    const d = sanitizeData({ profile: { name: 'Ana', lang: 'es', at: 1 }, badges: [badge('x', 1, { looks: [a, b] })], assigned: [] })!;
    expect(d.badges[0].looks).toEqual([a, b]);
  });

  it('los nombres al pie de la foto van en el mismo orden que las caras', () => {
    const m = (names: string) => [...names].map((name) => ({ name, n: 1 }));
    expect(photoNames(m('abcd'), 4).join('')).toBe('dbac');
    expect(photoNames(m('abcde'), 5).join('')).toBe('dbace');
    expect(photoNames(m('abcdef'), 3).join('')).toBe('bac' + 'edf');
  });

  it('con pocos o con muchos casos se anda por el despacho y se alcanza todo', () => {
    for (const n of [0, 3, 5, 8, 12, 16, 22, 48]) {
      const g = stationGround(n);
      const { cells } = walkable(g);
      expect(free(g, START.x, START.z), `${n}`).toBe(true);
      expect(cells.some((c) => Math.hypot(c.x - START.x, c.z - START.z) < 0.2)).toBe(true);
      const spots = [
        ...Array.from({ length: n }, (_, i) => ({ id: `o${i}`, ...souvenirAt(i) })),
        { id: 'team', x: CORK.x - 0.26, y: CORK.y, z: ROOM.z0 + 0.02 },
        ...Array.from({ length: 10 }, (_, i) => ({ id: `d${i}`, x: ROOM.x1 - 0.02, ...frameAt(i) })),
        ...Array.from({ length: 6 }, (_, i) => ({ id: `m${i}`, x: ROOM.x1 - 0.02, ...medalAt(i) })),
      ];
      for (const s of spots) expect(cells.filter((c) => inHand({ ...c, ...look(c.x, c.z, s) }, spots)?.id === s.id).length, `${n} ${s.id}`).toBeGreaterThan(4);
    }
    expect(pieces(0)).toContain('boxes');
    expect(pieces(16)).not.toContain('boxes');
  });

  it('textos en los seis idiomas', () => {
    for (const l of LANGS) {
      const T = STATION[l];
      expect(Object.keys(T).sort()).toEqual(Object.keys(STATION.es).sort());
      for (const p of PERKS) expect(T.perks[p.id]).toBeTruthy();
      for (const [k, v] of Object.entries(STATION.es)) if (typeof v === 'string') expect((T as any)[k].match(/\{\w+\}/g)?.sort(), `${l} ${k}`).toEqual(v.match(/\{\w+\}/g)?.sort());
    }
  });
});
