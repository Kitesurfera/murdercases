// Fase 48: los maniquíes con movimientos reales (src/ar/mocap.ts y src/ar/reconMoves.ts), en todos los casos escritos.
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { beforeAll, describe, expect, it } from 'vitest';
import { buildRoom } from '../src/ar/diorama';
import { sceneInfo } from '../src/ar/era';
import { MocapBody, type MocapData, newPose, parseMocap, sample } from '../src/ar/mocap';
import { reconScene, reconScript } from '../src/ar/recon';
import { ReconPlayer, castOf, geoOfRoom } from '../src/ar/reconPlayer';
import { BUILTIN_REFS, buildCase } from '../src/game/catalog';
import { GEN_VERSION, lengthOptions } from '../src/game/gen/data';
import { generateCase } from '../src/game/gen/index';
import type { Case } from '../src/game/types';

let data: MocapData;
beforeAll(() => {
  const any: any = new Proxy(function () {}, { get: () => any, apply: () => any, set: () => true });
  (globalThis as any).document = { createElement: () => ({ width: 0, height: 0, getContext: () => any }) };
  const b = readFileSync('src/ar/mocap/maniquies.bin');
  data = parseMocap(b.buffer.slice(b.byteOffset, b.byteOffset + b.length) as ArrayBuffer);
});

const byId = (id: string) => buildCase(BUILTIN_REFS.find((r) => r.id === id)!, 'es') as Case;
const cases = () => BUILTIN_REFS.map((r) => buildCase(r, 'es') as Case).filter((c) => c && reconScene(c));

function setup(c: Case) {
  const sc = reconScene(c)!;
  const room = buildRoom(sc.room, sc.blood, sc.gun, { ...sceneInfo(c, () => true), floorPx: 64 });
  const geo = geoOfRoom(room, sc);
  const s = reconScript(c, geo);
  const player = new ReconPlayer(room, s, castOf(c), data, geo);
  return { room, s, player, v: player.moves!.victim, c: player.moves!.culprit };
}
const head = (m: MocapBody) => m.at('Head').add(new THREE.Vector3(0, 0.1 * m.s, 0));
const flat = (a: THREE.Vector3, b: THREE.Vector3) => Math.hypot(a.x - b.x, a.z - b.z);

describe('paquete de movimientos', () => {
  it('trae los dos cuerpos y los movimientos, y pesa poco', () => {
    expect(readFileSync('src/ar/mocap/maniquies.bin').length).toBeLessThan(450_000);
    for (const id of ['idle', 'walk', 'swing', 'stab', 'aim', 'fall', 'lie'] as const) expect(data.clips[id].n, id).toBeGreaterThan(1);
    for (const b of [data.male, data.female]) expect(b.geo.getIndex()!.count / 3).toBeLessThanOrEqual(9000);
  });

  it('un archivo que no es, no vale', () => {
    expect(() => parseMocap(new ArrayBuffer(64))).toThrow();
  });

  it('de pie tiene la estatura pedida y los pies en el suelo', () => {
    for (const female of [false, true])
      for (const height of [1.58, 1.84]) {
        const m = new MocapBody(data, { height, female, color: '#999' });
        m.apply(sample(data.clips.idle, 0, newPose(data)));
        m.ground();
        expect(m.at('Head').y / height).toBeGreaterThan(0.82);
        expect(m.at('Head').y / height).toBeLessThan(0.96);
        for (const s of ['l', 'r']) expect(m.at(`ball_${s}`).y).toBeLessThan(0.05);
        m.dispose();
      }
  });
});

describe('coreografía', () => {
  it('en todos los casos: nada se rompe, nadie se hunde ni flota y el pie apoyado no patina', () => {
    for (const c of cases()) {
      const { s, player, v, c: cu } = setup(c);
      for (const [p, end] of [
        [v, s.fade.out],
        [cu, s.duration],
      ] as const) {
        let slide = 0;
        let walked = 0;
        let prev: THREE.Vector3[] | null = null;
        let at = 0;
        for (let t = 0; t < end; t += 1 / 15) {
          player.moves!.update(t);
          const feet = ['ball_l', 'ball_r', 'foot_l', 'foot_r'].map((n) => p.m.at(n));
          const pose = p.runs[p.index(t)].pose;
          for (const f of feet) expect(Number.isFinite(f.x + f.y + f.z), `${c.id} ${t}`).toBe(true);
          if (pose !== 'lie') {
            const low = Math.min(feet[0].y, feet[1].y);
            expect(low, `${c.id} ${pose} ${t.toFixed(2)}`).toBeGreaterThan(-0.01);
            expect(low, `${c.id} ${pose} ${t.toFixed(2)}`).toBeLessThan(0.1);
            const cut = at < s.fade.black && t >= s.fade.black;
            if (prev && !cut) {
              slide += Math.min(...feet.map((f, i) => flat(f, prev![i])));
              walked += flat(p.m.root.position, prev[4]);
            }
          }
          prev = [...feet, p.m.root.position.clone()];
          at = t;
        }
        expect(slide, `${c.id} patina`).toBeLessThan(0.35 + walked * 0.25);
      }
      player.dispose();
    }
  }, 120_000);

  it('se puede saltar a cualquier punto: la postura depende solo del instante', () => {
    const { s, player, c } = setup(byId('ascensor-7'));
    player.update(s.strike - 0.3);
    const a = c.m.at('hand_r').toArray();
    player.update(1);
    player.update(s.duration);
    player.update(s.strike - 0.3);
    c.m.at('hand_r').toArray().forEach((x, i) => expect(x).toBeCloseTo(a[i], 5));
    player.dispose();
  });

  it('cada golpe llega a su sitio cuando toca, y no antes', () => {
    for (const c of cases()) {
      const { s, player, v, c: cu } = setup(c);
      const S = s.strike;
      const kind = s.attack.kind;
      const grab = (side: 'l' | 'r') => cu.m.grab(side);
      player.update(S + 0.01);
      if (kind === 'blow') {
        const near = Math.min(...[0.2, 0.25, 0.3, 0.35, 0.4].map((l) => cu.m.tip(l).distanceTo(head(v.m))));
        expect(near, c.id).toBeLessThan(0.17);
        player.update(S - 0.25);
        expect(cu.m.tip(0.35).distanceTo(head(v.m)), c.id).toBeGreaterThan(0.4);
      } else if (kind === 'stab') {
        expect(cu.m.tip(0.2).distanceTo(v.m.at('spine_02')), c.id).toBeLessThan(0.2);
        player.update(S - 0.3);
        expect(cu.m.tip(0.2).distanceTo(v.m.at('spine_02')), c.id).toBeGreaterThan(0.24);
      } else if (kind === 'strangle' && !s.cord) {
        for (const side of ['l', 'r'] as const) expect(grab(side).distanceTo(v.m.at('neck_01')), c.id).toBeLessThan(0.19);
      } else if (kind === 'push') {
        for (const side of ['l', 'r'] as const) expect(cu.m.at(`hand_${side}`).distanceTo(v.m.at('spine_03')), c.id).toBeLessThan(0.38);
      } else if (kind === 'shot') {
        // El cañón, a la víctima.
        const a = cu.m.tip(0);
        const dir = cu.m.tip(0.17).sub(a).normalize();
        const to = v.m.at('spine_03').sub(a).normalize();
        expect(dir.dot(to), c.id).toBeGreaterThan(0.95);
      }
      player.dispose();
    }
  }, 60_000);

  it('en casos generados (también quien dispara de rodillas o agachado), nadie se hunde y el cañón apunta', () => {
    const poses = new Set<string>();
    for (let i = 0; i < 160 && !(i >= 24 && poses.has('aimKneel') && poses.has('aimLow')); i++) {
      const difficulty = (1 + (i % 4)) as 1 | 2 | 3 | 4;
      const c = generateCase({ seed: 7001 + i * 131, difficulty, minutes: lengthOptions(difficulty)[i % 3], v: GEN_VERSION }, 'es');
      if (!reconScene(c)) continue;
      const aims = reconScript(c, geoOfRoom(buildRoom(reconScene(c)!.room, reconScene(c)!.blood, reconScene(c)!.gun, { ...sceneInfo(c, () => true), floorPx: 64 }), reconScene(c)!));
      const low = aims.culprit.find((k) => k.pose === 'aimKneel' || k.pose === 'aimLow')?.pose;
      if (i >= 24 && (!low || poses.has(low))) continue;
      if (low) poses.add(low);
      const { s, player, v, c: cu } = setup(c);
      for (let t = 0; t < s.duration; t += 0.2) {
        player.update(t);
        for (const p of [v, cu]) {
          if (p.runs[p.index(t)].pose === 'lie') continue;
          const y = Math.min(p.m.at('ball_l').y, p.m.at('ball_r').y);
          expect(y, `${i} ${p.runs[p.index(t)].pose} ${t.toFixed(1)}`).toBeGreaterThan(-0.01);
          expect(y, `${i} ${p.runs[p.index(t)].pose} ${t.toFixed(1)}`).toBeLessThan(0.1);
        }
      }
      if (s.attack.kind === 'shot') {
        player.update(s.strike - 0.05);
        const a = cu.m.tip(0);
        expect(cu.m.tip(0.17).sub(a).normalize().dot(v.m.at('spine_03').sub(a).normalize()), `${i} ${low}`).toBeGreaterThan(0.9);
      }
      player.dispose();
    }
    expect([...poses].sort()).toEqual(['aimKneel', 'aimLow']);
  }, 120_000);

  it('el culpable mira a la víctima al hablar, y la víctima al culpable', () => {
    const { s, player, v, c } = setup(byId('carnaval'));
    const t = s.beats.find((b) => b.k === 'confront')!.t + 1.2;
    player.update(t);
    for (const [a, b] of [
      [v, c],
      [c, v],
    ]) {
      const want = b.m.at('Head').sub(a.m.at('Head')).normalize();
      expect(a.m.face().dot(want)).toBeGreaterThan(0.8);
    }
    player.dispose();
  });

  it('al volver del negro, el muñeco de la víctima ya no está y el culpable sí', () => {
    const { s, player, v, c } = setup(byId('ascensor-7'));
    player.update(s.fade.clear + 0.1);
    expect(v.m.root.visible).toBe(false);
    expect(c.m.root.visible).toBe(true);
    expect(c.m.held).toBe('none');
    player.dispose();
  });
});
