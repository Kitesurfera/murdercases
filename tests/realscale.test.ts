// Fase 14: la escena a tamaño real (maqueta 1:1) y la escena 3D de la lente RA.
import * as THREE from 'three';
import { beforeAll, describe, expect, it } from 'vitest';
import { basisFromEuler, project, type Vec3 } from '../src/ar/orientation';
import { buildCase } from '../src/game/catalog';
import type { DioramaTask } from '../src/game/types';

// three dibuja las texturas en un <canvas>: en Node basta con uno de mentira.
beforeAll(() => {
  // Un objeto que acepta cualquier cosa: métodos, degradados (createLinearGradient().addColorStop…) y propiedades.
  const any: any = new Proxy(function () {}, { get: () => any, apply: () => any, set: () => true });
  (globalThis as any).document = { createElement: () => ({ width: 0, height: 0, getContext: () => any }) };
});

const spec = (id: string) => (buildCase({ id }, 'es')!.tasks.find((t) => t.kind === 'diorama') as DioramaTask).scene;

describe('escena a tamaño real', () => {
  it.each(['ultimo-brindis', 'ascensor-7', 'barcelona-5', 'europa-3'])('%s cabe en la habitación, con el precinto por fuera del fondo', async (id) => {
    const { buildRoom, REAL_SIZE } = await import('../src/ar/diorama');
    const sc = spec(id);
    const room = buildRoom(sc);
    room.updateMatrixWorld(true);
    const half = REAL_SIZE[sc.kind] / 2;
    let tape: THREE.Mesh | null = null;
    const inside = new THREE.Box3();
    room.traverse((o) => {
      const m = o as THREE.Mesh;
      if (!m.isMesh) return;
      const mat = m.material as THREE.MeshStandardMaterial;
      if (!Array.isArray(m.material) && mat.map && (m.geometry as THREE.PlaneGeometry).parameters?.width === 2.24) tape = m;
      else inside.expandByObject(m);
    });
    expect(tape).not.toBeNull();
    const tz = new THREE.Vector3();
    tape!.getWorldPosition(tz);
    expect(tz.z).toBeLessThan(-half);
    expect(tz.y).toBeGreaterThan(1);
    expect(tz.y).toBeLessThan(1.6);
    // Nada (muebles, cuerpo, marcadores) se sale de la habitación.
    expect(inside.min.x).toBeGreaterThanOrEqual(-half - 0.01);
    expect(inside.max.x).toBeLessThanOrEqual(half + 0.01);
    expect(inside.min.z).toBeGreaterThanOrEqual(-half - 0.01);
    expect(inside.max.z).toBeLessThanOrEqual(half + 0.01);
    expect(inside.min.y).toBeGreaterThanOrEqual(-0.01);
    expect(inside.max.y).toBeLessThanOrEqual(2.6);
  });

  it('el cuerpo mide como una persona y queda tumbado', async () => {
    const { buildRoom } = await import('../src/ar/diorama');
    const room = buildRoom(spec('ultimo-brindis'));
    room.updateMatrixWorld(true);
    // La víctima es el grupo «victima» (fase 37B: figura vestida, a tamaño real).
    const body = room.getObjectByName('victima') ?? null;
    expect(body).not.toBeNull();
    // Medido a lo largo (sin el giro de la distribución): de la coronilla a los pies.
    body!.rotation.y = 0;
    body!.updateMatrixWorld(true);
    const size = new THREE.Box3().setFromObject(body!).getSize(new THREE.Vector3());
    expect(size.x).toBeGreaterThan(1.5);
    expect(size.x).toBeLessThan(2.15);
    expect(size.y).toBeLessThan(0.35);
  });
});

describe('escena 3D de la lente', () => {
  it('la cámara de three ve cada punto donde lo coloca la lente', async () => {
    const { basisQuaternion, EYE } = await import('../src/ar/lensScene');
    const [w, h] = [390, 844];
    const cam = new THREE.PerspectiveCamera(62, w / h, 0.05, 60);
    cam.position.set(0, 0, EYE);
    let checked = 0;
    for (const [alpha, beta, gamma, P] of [
      [0, 90, 0, [0.3, 2, 1.2]],
      [40, 55, 0, [-0.6, 1.1, 0]],
      [200, 40, 10, [0.2, -1.4, 0.03]],
      [300, 70, -5, [-1.8, 0.9, 0.8]],
    ] as [number, number, number, Vec3][]) {
      const b = basisFromEuler(alpha, beta, gamma);
      basisQuaternion(b, cam.quaternion);
      cam.updateMatrixWorld(true);
      const ndc = new THREE.Vector3(...P).project(cam);
      const rel = [P[0], P[1], P[2] - EYE];
      const l = Math.hypot(...rel);
      const p = project(rel.map((x) => x / l) as Vec3, b, w, h);
      if (!p.onScreen) continue;
      expect(((ndc.x + 1) / 2) * w).toBeCloseTo(p.x, 1);
      expect(((1 - ndc.y) / 2) * h).toBeCloseTo(p.y, 1);
      checked++;
    }
    expect(checked).toBeGreaterThanOrEqual(3);
  });
});

describe('víctima y pruebas en 3D (fase 37B)', () => {
  it('la sangre sale de la autopsia: charco con arma blanca o golpe, nada con veneno o estrangulamiento', async () => {
    const { bleedOf } = await import('../src/ar/era');
    expect(bleedOf([{ zone: 'chest', kind: 'stab' }])).toBe('torso');
    expect(bleedOf([{ zone: 'chest', kind: 'gunshot' }])).toBe('torso');
    expect(bleedOf([{ zone: 'head', kind: 'contusion' }])).toBe('head');
    expect(bleedOf([{ zone: 'abdomen', kind: 'chemical' }, { zone: 'head', kind: 'contusion' }])).toBeNull();
    expect(bleedOf([{ zone: 'neck', kind: 'ligature' }])).toBeNull();
    expect(bleedOf([{ zone: 'neck', kind: 'throttle' }])).toBeNull();
    const { buildRoom } = await import('../src/ar/diorama');
    const sc = spec('ultimo-brindis');
    expect(buildRoom(sc, undefined, undefined, { bleed: null }).getObjectByName('charco')).toBeUndefined();
    expect(buildRoom(sc, undefined, undefined, { bleed: 'torso' }).getObjectByName('charco')).toBeDefined();
  });

  it('cada víctima mide lo que una persona de su sexo y queda tumbada', async () => {
    const { buildRoom } = await import('../src/ar/diorama');
    const sc = spec('carnaval');
    // Boca abajo, los pies en punta alargan un poco el cuerpo.
    for (const [gender, lo, hi] of [['f', 1.5, 2.0], ['m', 1.6, 2.15]] as const) {
      for (let avatar = 0; avatar < 6; avatar++) {
        const room = buildRoom(sc, undefined, undefined, { victim: { gender, avatar, outfit: avatar % 2 ? 'evening' : 'casual' } });
        room.updateMatrixWorld(true);
        const v = room.getObjectByName('victima')!;
        const prev = v.rotation.y;
        v.rotation.y = 0;
        v.updateMatrixWorld(true);
        const size = new THREE.Box3().setFromObject(v).getSize(new THREE.Vector3());
        v.rotation.y = prev;
        expect(size.x).toBeGreaterThan(lo);
        expect(size.x).toBeLessThan(hi);
        expect(size.y).toBeLessThan(0.32);
      }
    }
  });

  it('las pruebas encontradas salen junto a sus marcadores, sin tocar el cuerpo ni los muebles', async () => {
    const { buildRoom } = await import('../src/ar/diorama');
    const c = buildCase({ id: 'carnaval' }, 'es')!;
    const search = c.tasks.find((t) => t.kind === 'search')!;
    if (search.kind !== 'search') throw new Error();
    const evidence = search.scene.items.map((i) => ({ emoji: i.emoji, label: i.label, uv: i.uv }));
    const sc = spec('carnaval');
    const room = buildRoom(sc, undefined, undefined, { evidence });
    room.updateMatrixWorld(true);
    const objs = room.children.filter((o) => o.name === 'prueba');
    const solid = evidence.filter((e) => !e.uv && !['🩸', '👞', '🥾', '👣', '〰️', '👠'].includes(e.emoji));
    expect(objs.length).toBe(solid.length);
    const { roomLayout } = await import('../src/game/roomLayout');
    const L = roomLayout(sc);
    for (const o of objs) {
      const b = new THREE.Box3().setFromObject(o);
      expect(b.min.x).toBeGreaterThan(-L.half);
      expect(b.max.x).toBeLessThan(L.half);
      expect(b.min.z).toBeGreaterThan(-L.half);
      expect(b.max.z).toBeLessThan(L.half);
      for (const p of L.props) {
        const [x0, x1, z0, z1] = p.rect;
        expect(b.max.x < x0 || b.min.x > x1 || b.max.z < z0 || b.min.z > z1).toBe(true);
      }
    }
  });

  it('cada emoji de las pruebas tiene un objeto (o su bolsa) a un tamaño razonable', async () => {
    const { evidenceModel } = await import('../src/ar/evidence3d');
    const { Kit } = await import('../src/ar/furniture');
    const kit = new Kit('modern', '#7a2630', {}, () => 0.5);
    for (const e of ['📄', '📝', '🧵', '🚬', '☕', '🔫', '🍾', '🖼️', '🗿', '🎫', '🌹', '🗝️', '🍸', '🪜', '🎿', '🎬', '✂️', '💄', '🛎️', '🧣', '🎻', '🧤', '🕰️', '🗡️', '🔪', '🔌', '👔', '🪟', '🍷', '📜', '🧳', '🧭', '🎤', '📼', '🏺', '🫖', '💊', '🕯️', '🎣', '🏆', '🔩', '🔨', '💉', '🥂', '🔑', '🧯', '🪶', '🔧', '🖋️', '✨', '🩹', '🧥', '🏅', '🪨', '🥣', '🗺️', '⛏️', '🏮', '🔥', '👛', '✝️', '🥄', '📷', '🎩', '🧨', '🧻', '🎸', '🏹', '🧿', '🪣', '⚓', '👠']) {
      const g = evidenceModel(kit, { emoji: e, label: 'Casquillo con sangre' });
      const size = new THREE.Box3().setFromObject(g).getSize(new THREE.Vector3());
      expect(Math.max(size.x, size.z), e).toBeGreaterThan(0.01);
      expect(Math.max(size.x, size.z), e).toBeLessThan(1.9);
      expect(size.y, e).toBeLessThan(0.35);
    }
  });

  it('en la tarjeta, un rastro sale como un trozo de suelo; lo que está en algo fijo no se levanta', async () => {
    const { markTile, isFixture } = await import('../src/ar/evidence3d');
    const { Kit } = await import('../src/ar/furniture');
    const kit = new Kit('modern', '#7a2630', {}, () => 0.5);
    for (const [e, label] of [['🩸', 'Gotas de sangre'], ['👠', 'Huella de tacón en la sangre'], ['👞', 'Pisadas'], ['〰️', 'Surco de arrastre']]) {
      const g = markTile(kit, { emoji: e, label });
      expect(g, e).not.toBeNull();
      const size = new THREE.Box3().setFromObject(g!).getSize(new THREE.Vector3());
      expect(size.x).toBeGreaterThan(1);
      expect(size.y).toBeLessThan(0.02);
    }
    expect(markTile(kit, { emoji: '👠', label: 'Zapato de tacón roto' })).toBeNull();
    expect(markTile(kit, { emoji: '🔪', label: 'Cuchillo' })).toBeNull();
    expect(isFixture('🚪')).toBe(true);
    expect(isFixture('🔪')).toBe(false);
  });
});

describe('lente RA en 3D (fase 37C)', () => {
  it('la sábana tapa a la víctima entera, menos los pies, y la sangre sale por debajo', async () => {
    const { coveredBody } = await import('../src/ar/lensBody');
    const { Kit } = await import('../src/ar/furniture');
    const kit = new Kit('modern', '#7a2630', {}, () => 0.5);
    for (const [person, bleed] of [
      [{ gender: 'm', avatar: 3, outfit: 'suit' }, 'torso'],
      [{ gender: 'f', avatar: 8, outfit: 'evening' }, 'head'],
      [{ gender: 'm', avatar: 21, outfit: 'worker' }, null],
    ] as const) {
      const t0 = performance.now();
      const g = coveredBody(kit, person, bleed, 5);
      expect(performance.now() - t0).toBeLessThan(1500);
      const sheet = g.getObjectByName('sabana') as THREE.Mesh;
      const victim = g.getObjectByName('victima')!;
      expect(sheet).toBeTruthy();
      expect(!!g.getObjectByName('charco')).toBe(bleed !== null);
      // Cada vértice de la figura que cae bajo la sábana queda por debajo de la tela.
      const sp = sheet.geometry.attributes.position;
      const grid = new Map<string, number>();
      let x0 = Infinity;
      let x1 = -Infinity;
      let half = 0;
      for (let i = 0; i < sp.count; i++) {
        x0 = Math.min(x0, sp.getX(i));
        x1 = Math.max(x1, sp.getX(i));
        half = Math.max(half, Math.abs(sp.getZ(i)));
        grid.set(`${Math.round(sp.getX(i) * 50)},${Math.round(sp.getZ(i) * 50)}`, Math.max(grid.get(`${Math.round(sp.getX(i) * 50)},${Math.round(sp.getZ(i) * 50)}`) ?? 0, sp.getY(i)));
      }
      let under = 0;
      let through = 0;
      victim.updateMatrixWorld(true);
      const v = new THREE.Vector3();
      victim.traverse((o) => {
        const m = o as THREE.Mesh;
        if (!m.isMesh) return;
        const p = m.geometry.attributes.position;
        for (let i = 0; i < p.count; i += 3) {
          v.fromBufferAttribute(p, i).applyMatrix4(m.matrixWorld);
          if (v.x < x0 + 0.05 || v.x > x1 - 0.05 || Math.abs(v.z) > half - 0.05) continue;
          let top = 0;
          for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) top = Math.max(top, grid.get(`${Math.round(v.x * 50) + dx},${Math.round(v.z * 50) + dz}`) ?? 0);
          under++;
          if (v.y > top + 0.01) through++;
        }
      });
      expect(under).toBeGreaterThan(200);
      expect(through / under).toBeLessThan(0.01);
      // Las suelas asoman por el extremo de los pies.
      expect(new THREE.Box3().setFromObject(victim).max.x).toBeGreaterThan(x1);
    }
  });

  it('un rastro del suelo sale como lámina transparente; un objeto, no', async () => {
    const { markDecal } = await import('../src/ar/evidence3d');
    const { Kit } = await import('../src/ar/furniture');
    const kit = new Kit('modern', '#7a2630', {}, () => 0.5);
    const d = markDecal(kit, { emoji: '🩸', label: 'Gotas de sangre' })!;
    expect(d).toBeTruthy();
    expect((d.material as THREE.MeshStandardMaterial).transparent).toBe(true);
    const b = new THREE.Box3().setFromObject(d);
    expect(b.min.x).toBeCloseTo(0, 3);
    expect(b.max.z - b.min.z).toBeLessThan(0.001);
    expect(markDecal(kit, { emoji: '🔪', label: 'Cuchillo' })).toBeNull();
  });
});

describe('visor de la maqueta (fase 37D)', () => {
  it('cada marcador lleva su número; cada prueba, el de su marcador; el luminol, junto al suyo', async () => {
    const { buildRoom, buildDiorama } = await import('../src/ar/diorama');
    const c = buildCase({ id: 'ascensor-7' }, 'es')!;
    const search = c.tasks.find((t) => t.kind === 'search')!;
    if (search.kind !== 'search') throw new Error();
    const evidence = search.scene.items.map((i) => ({ emoji: i.emoji, label: i.label, uv: i.uv }));
    const uvN = evidence.findIndex((e) => e.uv) + 1;
    expect(uvN).toBeGreaterThan(0);
    const sc = spec('ascensor-7');
    const room = buildRoom(sc, undefined, undefined, { evidence });
    room.updateMatrixWorld(true);
    const tents = new Map<number, THREE.Vector3>();
    room.traverse((o) => {
      if (o.name === 'marcador') tents.set(o.userData.tent, o.getWorldPosition(new THREE.Vector3()));
    });
    expect([...tents.keys()].sort()).toEqual(Array.from({ length: Math.max(sc.tents, evidence.length) }, (_, i) => i + 1));
    // Cada objeto, a menos de un metro de su marcador
    let tagged = 0;
    room.traverse((o) => {
      if (o.name === 'marcador' || o.userData.tent === undefined) return;
      tagged++;
      expect(o.getWorldPosition(new THREE.Vector3()).distanceTo(tents.get(o.userData.tent)!)).toBeLessThan(1);
    });
    expect(tagged).toBeGreaterThan(0);
    // El rastro limpiado no es un objeto: queda apuntado para el luminol del visor, cerca de su marcador.
    const traces = room.userData.traces as { x: number; z: number; n: number }[];
    expect(traces.map((t) => t.n)).toEqual([uvN]);
    const t = tents.get(uvN)!;
    expect(Math.hypot(traces[0].x - t.x, traces[0].z - t.z)).toBeLessThanOrEqual(0.31);
    // Sin pruebas encontradas, los marcadores siguen numerados y no hay luminol.
    const bare = buildRoom(sc, undefined, undefined, {});
    let n = 0;
    bare.traverse((o) => o.name === 'marcador' && n++);
    expect(n).toBe(sc.tents);
    expect(bare.userData.traces).toBeUndefined();
    // En la maqueta de mesa, la habitación va dentro, a escala.
    const d = buildDiorama(sc, { evidence });
    expect(d.getObjectByName('escena')!.scale.x).toBeCloseTo(0.5 / 2.2, 3);
  });
});
