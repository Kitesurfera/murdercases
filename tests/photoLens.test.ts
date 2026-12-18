// Fase 45C: la lente RA de la fotografía forense (postura del móvil en la habitación y el plano para moverse).
import { describe, expect, it } from 'vitest';
import { EYE_CROUCH, EYE_STAND, REACH, cameraAt, nearestStand, roomHeading, roomPose, standable, startSpot, toRoom, walkHeading } from '../src/ar/lensPose';
import { basisFromEuler } from '../src/ar/orientation';
import { EYE_MAX, EYE_MIN } from '../src/game/photo';
import { roomLayout } from '../src/game/roomLayout';
import type { DioramaSpec } from '../src/game/types';

const close = (a: number[], b: number[], eps = 1e-6) => a.forEach((x, i) => expect(x).toBeCloseTo(b[i], -Math.log10(eps)));
const room: DioramaSpec = { kind: 'room', seed: 3535, palette: ['#c8b48a', '#2f6f8f', '#f05a28'], props: ['crate', 'table', 'shelf'], tents: 3, seal: '6142', plate: '35' };

describe('lente de fotos: de la lente a la habitación', () => {
  it('el rumbo base es el fondo de la habitación; a la derecha, +x; arriba, +y', () => {
    for (const base of [0, 37, -120, 200]) {
      const dir = (yaw: number) => [Math.sin((yaw * Math.PI) / 180), Math.cos((yaw * Math.PI) / 180), 0];
      close(toRoom(dir(base), base), [0, 0, -1]);
      close(toRoom(dir(base + 90), base), [1, 0, 0]);
      close(toRoom(dir(base - 90), base), [-1, 0, 0]);
      close(toRoom([0, 0, 1], base), [0, 1, 0]);
    }
  });

  it('el móvil de pie mirando al rumbo base mira al fondo, con su arriba hacia arriba', () => {
    // alpha gira en sentido contrario al rumbo: rumbo 50° es alpha −50°
    const b = basisFromEuler(-50, 90, 0);
    const { fwd, up } = roomPose(b, 50);
    close(fwd, [0, 0, -1], 1e-4);
    close(up, [0, 1, 0], 1e-4);
    expect(walkHeading(fwd, up)).toBeCloseTo(0, 3);
  });

  it('mirando al suelo, se anda hacia donde apunta lo alto del móvil', () => {
    const b = basisFromEuler(-30 - 90, 0, 0); // tumbado, con lo alto hacia el rumbo 120 (90 más allá del base 30)
    const { fwd, up } = roomPose(b, 30);
    close(fwd, [0, -1, 0], 1e-4);
    expect(walkHeading(fwd, up)).toBeCloseTo(90, 3);
    expect(roomHeading(1, 0)).toBeCloseTo(90);
    expect(roomHeading(0, 1)).toBeCloseTo(180);
  });

  it('mirando al frente, la cámara va sobre los pies; mirando al suelo, se asoma por delante', () => {
    const level = roomPose(basisFromEuler(-10, 90, 0), 10);
    close(cameraAt({ x: 0.2, z: -0.3 }, EYE_STAND, level.fwd, level.up), [0.2, EYE_STAND, -0.3], 1e-4);
    // Tumbado, con lo alto del móvil hacia la derecha de la habitación (+x)
    const down = roomPose(basisFromEuler(-10 - 90, 0, 0), 10);
    close(cameraAt({ x: 0.2, z: -0.3 }, EYE_STAND, down.fwd, down.up), [0.2 + REACH, EYE_STAND, -0.3], 1e-4);
  });

  it('de pie se está a la altura de los ojos que pide el plano general; agachado, no', () => {
    expect(EYE_STAND).toBeGreaterThanOrEqual(EYE_MIN);
    expect(EYE_STAND).toBeLessThanOrEqual(EYE_MAX);
    expect(EYE_CROUCH).toBeLessThan(EYE_MIN);
  });
});

describe('lente de fotos: el plano', () => {
  const L = roomLayout(room);

  it('no se puede estar dentro de un mueble, encima del cuerpo ni fuera de la habitación', () => {
    for (const p of L.props) expect(standable(L, (p.rect[0] + p.rect[1]) / 2, (p.rect[2] + p.rect[3]) / 2)).toBe(false);
    expect(standable(L, L.body.x, L.body.z)).toBe(false);
    expect(standable(L, L.half + 0.5, 0)).toBe(false);
  });

  it('se entra por una esquina libre y, si tocas un sitio ocupado, vas al libre más cercano', () => {
    const s = startSpot(L);
    expect(standable(L, s.x, s.z)).toBe(true);
    expect(Math.max(Math.abs(s.x), Math.abs(s.z))).toBeLessThan(L.half);
    const near = nearestStand(L, L.body.x, L.body.z + 0.25);
    if (near) {
      expect(standable(L, near.x, near.z)).toBe(true);
      expect(Math.hypot(near.x - L.body.x, near.z - L.body.z - 0.25)).toBeLessThanOrEqual(0.51);
    }
    // Fuera de la habitación, al borde
    const edge = nearestStand(L, 9, 0.3);
    expect(edge && edge.x).toBeLessThan(L.half);
  });

  it('en el ascensor también hay sitio', () => {
    const E = roomLayout({ ...room, kind: 'elevator', props: [] });
    const s = startSpot(E);
    expect(standable(E, s.x, s.z)).toBe(true);
  });
});
