// Fase 46B: los maniquíes (src/ar/mannequin.ts) y el reproductor de la reconstrucción (src/ar/reconPlayer.ts).
import * as THREE from 'three';
import { beforeAll, describe, expect, it } from 'vitest';
import { buildRoom } from '../src/ar/diorama';
import { sceneInfo } from '../src/ar/era';
import { Mannequin, rigOf } from '../src/ar/mannequin';
import { type Pose, actorAt, camPathBlocked, crowd, framed, hidden, reconScene, reconScript } from '../src/ar/recon';
import { ReconPlayer, castOf, geoOfRoom } from '../src/ar/reconPlayer';
import { BUILTIN_REFS, buildCase } from '../src/game/catalog';
import type { Case } from '../src/game/types';

beforeAll(() => {
  const any: any = new Proxy(function () {}, { get: () => any, apply: () => any, set: () => true });
  (globalThis as any).document = { createElement: () => ({ width: 0, height: 0, getContext: () => any }) };
});

const POSES: Pose[] = ['stand', 'busy', 'walk', 'sneak', 'stagger', 'talk', 'raise', 'lunge', 'aim', 'aimKneel', 'aimLow', 'grab', 'give', 'drink', 'crouch', 'kneel', 'recoil'];
const byId = (id: string) => buildCase(BUILTIN_REFS.find((r) => r.id === id)!, 'es') as Case;

function setup(c: Case) {
  const sc = reconScene(c)!;
  const room = buildRoom(sc.room, sc.blood, sc.gun, { ...sceneInfo(c, () => true), floorPx: 64 });
  const geo = geoOfRoom(room, sc);
  const s = reconScript(c, geo);
  const player = new ReconPlayer(room, s, castOf(c));
  return { room, geo, s, player };
}

/** Lo más bajo de un objeto (sus vértices, no su caja). */
const lowest = (o: THREE.Object3D) => {
  o.updateMatrixWorld(true);
  return new THREE.Box3().setFromObject(o, true).min.y;
};

describe('maniquí', () => {
  it('apoya en el suelo en todos los gestos (los pies o, de rodillas, la rodilla)', () => {
    for (const female of [false, true])
      for (const height of [1.58, 1.84]) {
        const m = new Mannequin({ height, female, color: '#999' });
        for (const pose of POSES)
          for (const phase of [0, 0.25, 0.5, 0.8])
            for (const u of [0, 0.5, 1]) {
              m.pose(rigOf(pose, phase * 3, phase, u));
              const y = lowest(m.root);
              expect(y, `${pose} ${phase} ${u}`).toBeGreaterThan(-0.025);
              expect(y, `${pose} ${phase} ${u}`).toBeLessThan(0.03);
            }
        m.dispose();
      }
  });

  it('tiene la estatura pedida (de pie, la coronilla)', () => {
    for (const height of [1.6, 1.75, 1.84]) {
      const m = new Mannequin({ height, female: false, color: '#999' });
      m.pose(rigOf('stand', 0, 0));
      m.root.updateMatrixWorld(true);
      const top = new THREE.Box3().setFromObject(m.root, true).max.y;
      expect(Math.abs(top - height)).toBeLessThan(0.05);
      m.dispose();
    }
  });

  it('lleva el arma en la mano y el vaso derecho', () => {
    const m = new Mannequin({ height: 1.75, female: true, color: '#999' });
    m.hold('cup');
    m.pose(rigOf('drink', 0, 0, 1));
    const cup = m.hand.getObjectByName('en-la-mano-cup')!;
    const up = new THREE.Vector3(0, 1, 0).applyQuaternion(cup.getWorldQuaternion(new THREE.Quaternion()));
    expect(up.y).toBeGreaterThan(0.99);
    m.hold('knife');
    expect(cup.visible).toBe(false);
    expect(m.hand.getObjectByName('en-la-mano-knife')!.visible).toBe(true);
    m.dispose();
  });
});

describe('reproductor', () => {
  it('pone a cada maniquí donde dice el guion y esconde lo que el crimen aún no ha dejado', () => {
    const { room, s, player } = setup(byId('carnaval'));
    const after: THREE.Object3D[] = [];
    const aid: THREE.Object3D[] = [];
    room.traverse((o) => (o.userData.recon === 'after' ? after.push(o) : o.userData.recon === 'aid' && aid.push(o)));
    expect(after.length).toBeGreaterThan(3);
    for (let t = 0; t < s.fade.black; t += 0.37) {
      player.update(t);
      for (const o of after) expect(o.visible, `${o.name} en ${t}`).toBe(false);
      for (const o of aid) expect(o.visible).toBe(false);
      for (const [a, keys] of [
        [player.victim, s.victim],
        [player.culprit, s.culprit],
      ] as const) {
        const k = actorAt(keys, t);
        expect(a.m.root.position.x).toBeCloseTo(k.x, 5);
        expect(a.m.root.position.z).toBeCloseTo(k.z, 5);
      }
      expect(player.victim.m.root.visible).toBe(true);
    }
    // Al volver del negro: el cuerpo de verdad (no el maniquí) y, al final, cada marcador en su sitio.
    player.update(s.fade.in);
    expect(player.victim.m.root.visible).toBe(false);
    expect(room.getObjectByName('marcador')!.visible).toBe(false);
    const ys = new Map<THREE.Object3D, number>();
    player.update(s.duration);
    room.traverse((o) => {
      if (o.name === 'marcador') {
        expect(o.visible).toBe(true);
        ys.set(o, o.position.y);
      }
    });
    for (const y of ys.values()) expect(y).toBeCloseTo(0.01, 5);
    // Mientras cae, más alto
    player.update(s.drops[0].t + 0.1);
    const first = [...ys.keys()].find((o) => o.userData.tent === s.drops[0].n)!;
    expect(first.position.y).toBeGreaterThan(0.1);
    // Y lo deja todo como estaba
    player.dispose();
    for (const o of after) expect(o.visible).toBe(true);
    expect(room.getObjectByName('maniqui-culpable')).toBeUndefined();
  });

  it('abre y cierra la puerta (y el culpable no se ve tras la puerta cerrada)', () => {
    const { room, s, player } = setup(byId('europa-5'));
    expect(s.entry.leaf).toBe(true);
    const leaf = room.getObjectByName('puerta')!.getObjectByName('hoja')!;
    player.update(0);
    expect(leaf.rotation.y).toBeCloseTo(0, 6);
    expect(player.culprit.m.root.visible).toBe(false);
    const open = s.door.find((d) => d.open === 1)!;
    player.update(open.t + 0.01);
    // Abierta del todo, hacia el lado que no da a nadie
    expect(Math.abs(leaf.rotation.y)).toBeGreaterThan(1.4);
    expect(room.getObjectByName('pasillo')).toBeTruthy();
    player.update(s.duration);
    expect(leaf.rotation.y).toBeCloseTo(0, 6);
    player.dispose();
    expect(room.getObjectByName('pasillo')).toBeUndefined();
  });

  it('la puerta se abre hacia el lado (y con las bisagras donde) no da a nadie', () => {
    const written = BUILTIN_REFS.map((r) => buildCase(r, 'es')!).filter((c) => c && reconScene(c));
    let doors = 0;
    for (const c of written) {
      const { s, player } = setup(c);
      if (s.entry.leaf) {
        doors++;
        // Como mucho un roce de dos décimas de segundo.
        expect(player.leafHits(), c.id).toBeLessThanOrEqual(2);
      }
      player.dispose();
    }
    expect(doors).toBeGreaterThan(20);
  }, 120000);

  it('las manos no atraviesan al otro (salvo al agarrar o clavar); a quemarropa, el cañón contra el pecho', () => {
    const written = BUILTIN_REFS.map((r) => buildCase(r, 'es')!).filter((c) => c && reconScene(c));
    for (const c of written) {
      const { s, player: p } = setup(c);
      for (let t = 0; t < s.fade.black; t += 0.1) {
        p.update(t);
        for (const [a, b] of [
          [p.victim, p.culprit],
          [p.culprit, p.victim],
        ] as const) {
          const pose = a.run(t).pose;
          if (pose === 'grab' || pose === 'lunge' || b.run(t).pose === 'lie' || !a.m.root.visible || !b.m.root.visible) continue;
          const o = b.m.root.position;
          a.m.tips().forEach((q, i) => {
            // Dentro del tronco: a la altura del pecho o la tripa y a menos de su medio fondo del eje.
            const inside = q.y > 0.85 * b.m.s && q.y < 1.5 * b.m.s && Math.hypot(q.x - o.x, q.z - o.z) < (i === 2 ? 0.08 : 0.12) * b.m.s;
            expect(inside, `${c.id} ${t.toFixed(1)} ${pose} ${i}`).toBe(false);
          });
        }
      }
      p.dispose();
    }
  }, 120000);

  it('el disparo a quemarropa: la pistola recta y la boca del cañón junto al pecho', () => {
    const { s, player: p } = setup(byId('relojero-4'));
    const k = s.culprit.find((x) => x.pose === 'aim')!;
    p.update(k.t + 0.5);
    const tips = p.culprit.m.tips();
    expect(tips).toHaveLength(3);
    const o = p.victim.m.root.position;
    const d = Math.hypot(tips[2].x - o.x, tips[2].z - o.z);
    expect(d).toBeGreaterThan(0.08);
    expect(d).toBeLessThan(0.25);
    // A la altura del pecho, no de la cadera
    expect(tips[2].y).toBeGreaterThan(1.05 * p.victim.m.s);
    p.dispose();
  });

  it('la víctima que dormía está tumbada donde se encontró', () => {
    const { s, player } = setup(byId('europa-5'));
    player.update(1);
    const m = player.victim.m;
    m.root.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(m.root, true);
    expect(box.max.y).toBeLessThan(0.45);
    expect(box.min.y).toBeGreaterThan(-0.03);
    expect(s.victim[0].pose).toBe('lie');
    player.dispose();
  });

  it('el culpable empuña el arma del caso antes del fundido y no se la lleva', () => {
    const { s, player } = setup(byId('carnaval'));
    player.update(s.fade.out - 0.05);
    expect(player.culprit.m.hand.getObjectByName('en-la-mano-knife')?.visible).toBe(true);
    player.update(s.fade.in + 0.5);
    expect(player.culprit.m.hand.getObjectByName('en-la-mano-knife')?.visible).toBe(false);
    player.dispose();
  });
});

describe('cámara', () => {
  const written = BUILTIN_REFS.map((r) => buildCase(r, 'es')!).filter((c) => c && reconScene(c));
  it('no atraviesa muebles al moverse y el plano general ve a la víctima al empezar', () => {
    let seen = 0;
    for (const c of written) {
      const sc = reconScene(c)!;
      const room = buildRoom(sc.room, sc.blood, sc.gun, { ...sceneInfo(c, () => true), floorPx: 64 });
      const geo = geoOfRoom(room, sc);
      const s = reconScript(c, geo);
      for (let i = 1; i < s.shots.length; i++) if (!s.shots[i].cut) expect(camPathBlocked(geo, s.shots[i - 1].pos, s.shots[i].pos), `${c.id} plano ${i}`).toBe(false);
      const v = actorAt(s.victim, 0);
      if (!hidden(geo, s.shots[0].pos, [v.x, v.pose === 'lie' ? 0.3 : 1.1, v.z])) seen++;
      // Y no lo llena una estantería o un armario pegado a la cámara o visto de canto o de espaldas, mire a donde
      // mire el plano general mientras dura (la puerta, la víctima, el culpable al andar).
      const W = s.shots[0].pos;
      s.shots.forEach((sh, i) => {
        if (sh.pos !== W) return;
        for (let t = sh.t; t <= Math.max(sh.t, s.shots[i + 1]?.t ?? s.duration); t += 0.5) {
          const at = Array.isArray(sh.at) ? { x: sh.at[0], z: sh.at[2] } : actorAt(sh.at.follow === 'victim' ? s.victim : s.culprit, t);
          expect(crowd(geo, W, at), `${c.id}: un mueble llena el plano general (${t.toFixed(1)} s)`).toBeLessThan(0.2);
        }
      });
    }
    expect(seen / written.length).toBeGreaterThan(0.9);
  }, 120000);

  it('en el plano de los dos caben las dos cabezas, también en la tele (con el centro más arriba)', () => {
    let shots = 0;
    let whole = 0;
    for (const c of written) {
      const sc = reconScene(c)!;
      const room = buildRoom(sc.room, sc.blood, sc.gun, { ...sceneInfo(c, () => true), floorPx: 64 });
      const s = reconScript(c, geoOfRoom(room, sc));
      for (const sh of s.shots) {
        if (!Array.isArray(sh.at) || sh.at[1] !== 1.3) continue;
        shots++;
        const out = [s.victim, s.culprit].reduce((n, k) => {
          const a = actorAt(k, sh.t);
          return n + framed(sh.pos, sh.at as [number, number, number], [a.x, 1.85, a.z]);
        }, 0);
        if (!out) whole++;
      }
    }
    expect(shots).toBeGreaterThan(20);
    expect(whole / shots).toBeGreaterThan(0.93);
  }, 120000);
});
