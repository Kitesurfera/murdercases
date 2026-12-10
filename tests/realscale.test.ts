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
    // El cuerpo es el grupo escalado (el único con escala distinta en vertical).
    let body: THREE.Object3D | null = null;
    room.traverse((o) => {
      if (o !== room && o.scale.y !== o.scale.x) body = o;
    });
    expect(body).not.toBeNull();
    const box = new THREE.Box3().setFromObject(body!);
    const size = box.getSize(new THREE.Vector3());
    const len = Math.hypot(size.x, size.z);
    expect(len).toBeGreaterThan(1.5);
    expect(len).toBeLessThan(2.3);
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
