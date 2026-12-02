/** Punto en píxeles. */
export interface Pt {
  x: number;
  y: number;
}

/**
 * Transformación CSS `matrix3d` que lleva un cuadrado de `size`×`size` px (con `transform-origin: 0 0`)
 * a un cuadrilátero cualquiera (esquinas en orden: arriba-izq., arriba-der., abajo-der., abajo-izq.).
 * Es la homografía cuadrado → cuadrilátero de Heckbert: así la prueba se «pega» a la tarjeta en perspectiva.
 */
export function squareToQuad(size: number, q: [Pt, Pt, Pt, Pt]): string | null {
  const [p0, p1, p2, p3] = q;
  const dx1 = p1.x - p2.x;
  const dx2 = p3.x - p2.x;
  const dx3 = p0.x - p1.x + p2.x - p3.x;
  const dy1 = p1.y - p2.y;
  const dy2 = p3.y - p2.y;
  const dy3 = p0.y - p1.y + p2.y - p3.y;
  const den = dx1 * dy2 - dx2 * dy1;
  if (!Number.isFinite(den) || Math.abs(den) < 1e-9) return null;
  const g = (dx3 * dy2 - dx2 * dy3) / den;
  const h = (dx1 * dy3 - dx3 * dy1) / den;
  const a = p1.x - p0.x + g * p1.x;
  const b = p3.x - p0.x + h * p3.x;
  const c = p0.x;
  const d = p1.y - p0.y + g * p1.y;
  const e = p3.y - p0.y + h * p3.y;
  const f = p0.y;
  const k = 1 / size;
  const m = [a * k, d * k, 0, g * k, b * k, e * k, 0, h * k, 0, 0, 1, 0, c, f, 0, 1];
  if (m.some((v) => !Number.isFinite(v))) return null;
  return `matrix3d(${m.map((v) => +v.toFixed(6)).join(',')})`;
}

/** Aplica la homografía a un punto (u, v) del cuadrado unidad; sirve para comprobarla. */
export function mapUnit(q: [Pt, Pt, Pt, Pt], u: number, v: number): Pt {
  const css = squareToQuad(1, q)!;
  const m = css.slice(9, -1).split(',').map(Number);
  const w = m[3] * u + m[7] * v + 1;
  return { x: (m[0] * u + m[4] * v + m[12]) / w, y: (m[1] * u + m[5] * v + m[13]) / w };
}

/** Video con `object-fit: cover` dentro de una caja: de píxeles del vídeo a píxeles de pantalla. */
export function coverMapper(vw: number, vh: number, boxW: number, boxH: number) {
  const scale = Math.max(boxW / vw, boxH / vh);
  const ox = (boxW - vw * scale) / 2;
  const oy = (boxH - vh * scale) / 2;
  return (p: Pt): Pt => ({ x: p.x * scale + ox, y: p.y * scale + oy });
}
