import { describe, expect, it } from 'vitest';
import { type PhotoMarker, type ScenePhoto, type V3, cleanPhoto, focalFor, frameFov, judgePhoto, photoChecklist, project } from '../src/game/photo';

const HALF = 1.8;
const norm = (v: V3): V3 => {
  const l = Math.hypot(...v);
  return [v[0] / l, v[1] / l, v[2] / l];
};
const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

/** Una cámara en `pos` que mira a `at` (si mira en vertical, su arriba es −z: la parte de arriba de la foto, al fondo). */
function shot(pos: V3, at: V3, mm: number, marks: PhotoMarker[], extra: Partial<ScenePhoto> = {}): ScenePhoto {
  const fwd = norm([at[0] - pos[0], at[1] - pos[1], at[2] - pos[2]]);
  const side = Math.abs(fwd[1]) > 0.99 ? ([1, 0, 0] as V3) : norm(cross(fwd, [0, 1, 0]));
  const up = norm(cross(side, fwd));
  return { id: 'abcd1234', pos, fwd, up, mm, portrait: false, flash: false, light: 'day', scale: null, marks, ...extra };
}

// Tres marcadores en el suelo, con su prueba al lado
const M: PhotoMarker[] = [
  { n: 1, top: [-0.5, 0.1, 0.2], focus: [-0.4, 0.25] },
  { n: 2, top: [0.6, 0.1, -0.4], focus: [0.7, -0.35] },
  { n: 3, top: [0.1, 0.1, 0.9], focus: [0.2, 0.95] },
];

describe('la cámara', () => {
  it('la focal da el campo de visión de un sensor de 36×24 y vuelve', () => {
    const f = frameFov(50, false);
    expect(f.h).toBeCloseTo(39.6, 1);
    expect(f.v).toBeCloseTo(27.0, 1);
    expect(focalFor(f.v, false)).toBeCloseTo(50, 6);
    expect(focalFor(frameFov(35, true).v, true)).toBeCloseTo(35, 6);
  });

  it('un punto delante, en el centro; detrás, fuera', () => {
    const p = shot([0, 1.6, 2], [0, 0, 0], 35, M);
    const c = project(p, [0, 0, 0]);
    expect(c.in).toBe(true);
    expect(Math.abs(c.x)).toBeLessThan(1e-9);
    expect(Math.abs(c.y)).toBeLessThan(1e-9);
    expect(project(p, [0, 1.6, 3]).in).toBe(false);
    // A la derecha de la cámara, x positiva
    expect(project(p, [0.5, 0, 0]).x).toBeGreaterThan(0);
  });
});

describe('el juez', () => {
  it('plano general: desde dentro, a la altura de los ojos, con los marcadores', () => {
    const v = judgePhoto(shot([1.6, 1.6, 1.6], [0, 0.3, 0], 24, M), HALF);
    expect(v.kind).toBe('general');
    expect(v.ok).toBe(true);
    expect(v.covers.sort()).toEqual([1, 2, 3]);
  });

  it('plano general desde fuera, o desde lo alto, no vale', () => {
    const out = judgePhoto(shot([3.2, 1.6, 3.2], [0, 0.3, 0], 24, M), HALF);
    expect(out.kind).toBe('general');
    expect(out.problems).toContain('outside');
    const high = judgePhoto(shot([1.5, 3.0, 1.5], [0, 0, 0], 24, M), HALF);
    expect(high.problems).toContain('height');
  });

  it('los marcadores tapados no cuentan en el general', () => {
    const marks = M.map((m) => ({ ...m, hid: m.n === 2 }));
    const v = judgePhoto(shot([1.6, 1.6, 1.6], [0, 0.3, 0], 24, marks), HALF);
    expect(v.covers.sort()).toEqual([1, 3]);
  });

  it('plano medio: la prueba en el centro, a metro y pico', () => {
    const at: V3 = [M[0].focus[0], 0, M[0].focus[1]];
    const v = judgePhoto(shot([-0.4, 1.2, 1.4], at, 50, M), HALF);
    expect(v.kind).toBe('mid');
    expect(v.n).toBe(1);
    expect(v.ok).toBe(true);
    // Si la prueba queda en un borde, no
    const off = judgePhoto(shot([-0.4, 1.2, 1.4], [at[0] + 0.45, 0, at[2]], 50, M), HALF);
    expect(off.kind).toBe('mid');
    expect(off.problems).toContain('offcentre');
  });

  it('detalle: perpendicular, con la escala y el número', () => {
    const f = M[1].focus;
    const scale = { x: f[0] + 0.1, z: f[1] + 0.05, rot: 0 };
    const v = judgePhoto(shot([f[0], 0.6, f[1]], [f[0], 0, f[1]], 50, M, { scale }), HALF);
    expect(v.kind).toBe('detail');
    expect(v.n).toBe(2);
    expect(v.tilt).toBeLessThan(1);
    expect(v.problems).toEqual([]);
    expect(v.ok).toBe(true);
  });

  it('detalle torcido, sin escala o lejos de ella, no vale', () => {
    const f = M[1].focus;
    const tilted = judgePhoto(shot([f[0], 0.5, f[1] + 0.3], [f[0], 0, f[1]], 50, M, { scale: { x: f[0], z: f[1], rot: 0 } }), HALF);
    expect(tilted.kind).toBe('detail');
    expect(tilted.tilt).toBeGreaterThan(15);
    expect(tilted.problems).toContain('tilt');
    const none = judgePhoto(shot([f[0], 0.6, f[1]], [f[0], 0, f[1]], 50, M), HALF);
    expect(none.problems).toContain('scale');
    const far = judgePhoto(shot([f[0], 0.6, f[1]], [f[0], 0, f[1]], 50, M, { scale: { x: f[0] + 0.6, z: f[1], rot: 0 } }), HALF);
    expect(far.problems).toContain('scale');
  });

  it('con la luz apagada hace falta el flash', () => {
    const p = shot([1.6, 1.6, 1.6], [0, 0.3, 0], 24, M, { light: 'torch' });
    expect(judgePhoto(p, HALF).problems).toEqual(['dark']);
    expect(judgePhoto({ ...p, flash: true }, HALF).ok).toBe(true);
    // Lo que manda es el fotómetro: con el sol entrando por la ventana, la linterna sola basta
    expect(judgePhoto({ ...p, lum: 0.28 }, HALF).ok).toBe(true);
    expect(judgePhoto({ ...p, lum: 0.04 }, HALF).problems).toEqual(['dark']);
    // Con la lámpara encendida, una sala oscura no es una foto oscura
    expect(judgePhoto({ ...p, light: 'day', lum: 0.12 }, HALF).ok).toBe(true);
  });

  it('algo pegado al objetivo tapa la foto', () => {
    const p = shot([1.6, 1.6, 1.6], [0, 0.3, 0], 24, M, { near: 0.2 });
    expect(judgePhoto(p, HALF).problems).toContain('blocked');
    expect(judgePhoto({ ...p, near: 2.1 }, HALF).ok).toBe(true);
  });

  it('una foto al techo no tiene marcadores', () => {
    const v = judgePhoto(shot([0, 1.6, 0], [0, 2.5, 0.01], 24, M), HALF);
    expect(v.problems).toContain('empty');
    expect(v.ok).toBe(false);
  });
});

describe('el reportaje', () => {
  it('pide un general de todos, y un medio y un detalle de cada uno', () => {
    const ns = M.map((m) => m.n);
    const photos: ScenePhoto[] = [shot([1.6, 1.6, 1.6], [0, 0.3, 0], 24, M)];
    for (const m of M) {
      const f = m.focus;
      photos.push(shot([f[0], 1.2, f[1] + 1.3], [f[0], 0, f[1]], 50, M));
      // Uno de los detalles, sin escala
      photos.push(shot([f[0], 0.6, f[1]], [f[0], 0, f[1]], 50, M, m.n === 3 ? {} : { scale: { x: f[0] + 0.08, z: f[1], rot: 0 } }));
    }
    const c = photoChecklist(ns, photos, HALF);
    expect(c.general).toEqual([1, 2, 3]);
    expect(c.mid).toEqual([1, 2, 3]);
    expect(c.detail).toEqual([1, 2]);
    expect(c.done).toBe(false);
    const f = M[2].focus;
    photos.push(shot([f[0], 0.6, f[1]], [f[0], 0, f[1]], 50, M, { scale: { x: f[0] - 0.1, z: f[1], rot: 1 } }));
    expect(photoChecklist(ns, photos, HALF).done).toBe(true);
  });
});

describe('lo que llega del móvil', () => {
  it('se queda con una foto bien formada, redondeada', () => {
    const p = shot([1.61234, 1.6, 1.6], [0, 0.3, 0], 24.2, M, { scale: { x: 0.1, z: 0.2, rot: 0.5 } });
    const c = cleanPhoto(JSON.parse(JSON.stringify(p)));
    expect(c).not.toBeNull();
    expect(c!.pos[0]).toBe(1.612);
    expect(c!.mm).toBe(24);
    expect(c!.marks).toHaveLength(3);
    expect(judgePhoto(c!, HALF).ok).toBe(true);
  });

  it('rechaza lo que no cuadra', () => {
    const p = shot([1.6, 1.6, 1.6], [0, 0.3, 0], 24, M);
    expect(cleanPhoto(null)).toBeNull();
    expect(cleanPhoto({ ...p, id: 'x' })).toBeNull();
    expect(cleanPhoto({ ...p, mm: 400 })).toBeNull();
    expect(cleanPhoto({ ...p, fwd: [2, 0, 0] })).toBeNull();
    expect(cleanPhoto({ ...p, up: p.fwd })).toBeNull();
    expect(cleanPhoto({ ...p, light: 'sol' })).toBeNull();
    expect(cleanPhoto({ ...p, marks: [{ n: 1, top: [0, 0], focus: [0, 0] }] })).toBeNull();
    expect(cleanPhoto({ ...p, pos: [NaN, 1, 1] })).toBeNull();
  });
});
