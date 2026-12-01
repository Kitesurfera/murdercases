import { describe, expect, it } from 'vitest';
import { angleTo, basisFromEuler, dirFrom, headingOf, project } from '../src/ar/orientation';

const close = (a: number[], b: number[]) => a.forEach((x, i) => expect(x).toBeCloseTo(b[i], 5));

describe('AR lens orientation math', () => {
  it('phone upright in portrait looks along the device heading', () => {
    const b = basisFromEuler(0, 90, 0);
    close(b.f, [0, 1, 0]); // norte
    close(b.r, [1, 0, 0]); // este a la derecha
    close(b.u, [0, 0, 1]); // arriba
    expect(headingOf(b)).toBeCloseTo(0, 5);
  });

  it('turning left (alpha +90) looks west', () => {
    const b = basisFromEuler(90, 90, 0);
    close(b.f, [-1, 0, 0]);
    expect(headingOf(b)).toBeCloseTo(-90, 5);
  });

  it('projects straight ahead to the centre and right/up correctly', () => {
    const b = basisFromEuler(0, 90, 0);
    const c = project(dirFrom(0, 0), b, 400, 800);
    expect(c.x).toBeCloseTo(200, 3);
    expect(c.y).toBeCloseTo(400, 3);
    expect(c.onScreen).toBe(true);
    const right = project(dirFrom(10, 0), b, 400, 800);
    expect(right.x).toBeGreaterThan(200);
    const up = project(dirFrom(0, 10), b, 400, 800);
    expect(up.y).toBeLessThan(400);
    expect(project(dirFrom(180, 0), b, 400, 800).onScreen).toBe(false);
    expect(angleTo(b, dirFrom(30, 0))).toBeCloseTo(30, 3);
  });

  it('landscape screen angle keeps "up" pointing at the sky', () => {
    // Borde derecho hacia abajo (gamma 90): horizontal girado en sentido horario → ángulo −90.
    const cw = basisFromEuler(0, 0, 90, -90);
    expect(Math.abs(cw.f[2])).toBeLessThan(1e-6);
    expect(cw.u[2]).toBeCloseTo(1, 5);
    // Borde izquierdo hacia abajo (gamma −90): antihorario → ángulo 90.
    const ccw = basisFromEuler(0, 0, -90, 90);
    expect(ccw.u[2]).toBeCloseTo(1, 5);
  });
});
