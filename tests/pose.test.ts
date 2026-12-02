import { describe, expect, it } from 'vitest';
import { fovY, phoneIntrinsics, poseFromHomography, project, threeModelMatrix, unitHomography, type Intrinsics, type Pose } from '../src/ar/pose';

/** Rotación a partir de giros sobre x, y y z (radianes), fila a fila. */
function rot(ax: number, ay: number, az: number): number[] {
  const [cx, sx, cy, sy, cz, sz] = [Math.cos(ax), Math.sin(ax), Math.cos(ay), Math.sin(ay), Math.cos(az), Math.sin(az)];
  const Rx = [1, 0, 0, 0, cx, -sx, 0, sx, cx];
  const Ry = [cy, 0, sy, 0, 1, 0, -sy, 0, cy];
  const Rz = [cz, -sz, 0, sz, cz, 0, 0, 0, 1];
  const mul = (a: number[], b: number[]) => [0, 1, 2].flatMap((r) => [0, 1, 2].map((c) => a[r * 3] * b[c] + a[r * 3 + 1] * b[3 + c] + a[r * 3 + 2] * b[6 + c]));
  return mul(Rz, mul(Ry, Rx));
}

const K: Intrinsics = { f: 900, cx: 195, cy: 422 };

function corners(pose: Pose) {
  return [
    project(pose, K, [0, 0, 0]),
    project(pose, K, [1, 0, 0]),
    project(pose, K, [1, 1, 0]),
    project(pose, K, [0, 1, 0]),
  ] as [ReturnType<typeof project>, ReturnType<typeof project>, ReturnType<typeof project>, ReturnType<typeof project>];
}

describe('pose de la tarjeta', () => {
  const cases: Pose[] = [
    { R: rot(0.7, 0, 0.3), t: [-0.4, -0.3, 5] },
    { R: rot(-0.5, 0.4, -1.2), t: [0.6, 0.2, 3.5] },
    { R: rot(1.1, -0.2, 2.5), t: [-0.2, 0.8, 7] },
  ];
  for (const [i, truth] of cases.entries()) {
    it(`recupera la posición y la orientación (${i + 1})`, () => {
      const H = unitHomography(corners(truth))!;
      expect(H).toBeTruthy();
      const pose = poseFromHomography(H, K)!;
      for (let k = 0; k < 9; k++) expect(pose.R[k]).toBeCloseTo(truth.R[k], 6);
      for (let k = 0; k < 3; k++) expect(pose.t[k]).toBeCloseTo(truth.t[k], 6);
    });
  }

  it('al reproyectar, las esquinas caen donde estaban', () => {
    const truth: Pose = { R: rot(0.9, 0.1, -0.4), t: [0.1, -0.2, 4] };
    const pts = corners(truth);
    const pose = poseFromHomography(unitHomography(pts)!, K)!;
    const back = corners(pose);
    back.forEach((p, i) => {
      expect(p.x).toBeCloseTo(pts[i].x, 4);
      expect(p.y).toBeCloseTo(pts[i].y, 4);
    });
  });

  it('el plano queda siempre delante de la cámara', () => {
    const pose = poseFromHomography(unitHomography(corners({ R: rot(0.3, 0.2, 0.1), t: [0, 0, 6] }))!, K)!;
    expect(pose.t[2]).toBeGreaterThan(0);
  });

  it('un cuadrilátero degenerado no da pose', () => {
    expect(unitHomography([{ x: 0, y: 0 }, { x: 0, y: 0 }, { x: 0, y: 0 }, { x: 0, y: 0 }])).toBeNull();
  });

  it('three.js: el objeto se levanta de la tarjeta hacia la cámara y su centro cae en el centro del QR', () => {
    // Tarjeta de frente, a 4 unidades: el «arriba» del objeto apunta a la cámara (+z en three.js).
    const pose: Pose = { R: rot(0, 0, 0), t: [-0.5, -0.5, 4] };
    const m = threeModelMatrix(pose);
    // Origen del objeto → centro del QR, en el eje de la cámara a 4 unidades (z = −4 en three.js).
    expect(m[12]).toBeCloseTo(0, 9);
    expect(m[13]).toBeCloseTo(0, 9);
    expect(m[14]).toBeCloseTo(-4, 9);
    // Eje y del objeto (columna 1) → hacia la cámara.
    expect([m[4], m[5], m[6]].map((v) => +v.toFixed(9))).toEqual([0, 0, 1]);
    // Eje x del objeto, a la derecha; eje z, hacia abajo de la pantalla (el borde de abajo de la tarjeta).
    expect([m[0], m[1], m[2]].map((v) => +v.toFixed(9))).toEqual([1, 0, 0]);
    expect([m[8], m[9], m[10]].map((v) => +v.toFixed(9))).toEqual([0, -1, 0]);
  });

  it('la cámara de three.js imita la del móvil', () => {
    const k = phoneIntrinsics(720, 1280, 0.66, 390, 844);
    expect(k.cx).toBe(195);
    expect(fovY(k, 844)).toBeGreaterThan(50);
    expect(fovY(k, 844)).toBeLessThan(90);
  });
});
