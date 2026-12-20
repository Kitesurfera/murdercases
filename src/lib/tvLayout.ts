// Reparto del tablón de la tele (sin React, para poder probarlo): tamaño de letra de cada nota, cómo caben
// todas en el tablón, por dónde van los hilos y cuánto se queda una pista nueva en grande.

/** Letra de la nota según lo larga que sea la pista: siempre cabe en su hueco y se lee desde el sofá. */
export function noteSize(text: string): 'xl' | 'l' | 'm' | 's' | 'xs' {
  const n = text.length;
  return n <= 110 ? 'xl' : n <= 170 ? 'l' : n <= 240 ? 'm' : n <= 320 ? 's' : 'xs';
}

/** Reparto del tablón: todas las pistas a la vez, en una sola página. */
export interface BoardLayout {
  cols: number;
  rows: number;
  /** La última pista ocupa 2×2 huecos (arriba a la izquierda). */
  big: boolean;
  /** Separación entre notas: por ella van los hilos. */
  gap: number;
  /** Tamaño de cada hueco, en px del escenario. */
  cellW: number;
  cellH: number;
  /** Notas pequeñas: menos relleno y letra que encoge más. */
  compact: boolean;
}

/** Separación entre notas: menos cuantas más hay, pero siempre con sitio para que pasen los hilos. */
export const boardGap = (n: number) => (n <= 6 ? 36 : n <= 12 ? 28 : 22);

/**
 * Elige columnas y filas para que quepan las `n` pistas en el hueco del tablón (`area`, en px del escenario)
 * con las notas lo más grandes posible. Una nota se lee mejor algo apaisada (3:2), así que se mide por el lado
 * que la limita; los huecos vacíos restan un poco para que el tablón quede lleno. Con 7 pistas o más, la
 * última va en grande (2×2) si con eso las demás no pierden casi nada.
 */
export function boardLayout(n: number, area: { w: number; h: number }, allowBig = true, gapPx?: number): BoardLayout {
  const gap = gapPx ?? boardGap(n);
  let best: BoardLayout | null = null;
  let bestScore = -Infinity;
  for (const big of n >= 7 && allowBig ? [true, false] : [false]) {
    const slots = Math.max(1, n + (big ? 3 : 0));
    for (let cols = big ? 3 : 1; cols <= 12; cols++) {
      const rows = Math.max(big ? 2 : 1, Math.ceil(slots / cols));
      const cellW = (area.w - (cols - 1) * gap) / cols;
      const cellH = (area.h - (rows - 1) * gap) / rows;
      if (cellW <= 0 || cellH <= 0) continue;
      const fit = Math.min(cellW, cellH * 1.5);
      const score = fit - (cols * rows - slots) * 4 + (big ? 8 : 0);
      if (score > bestScore) {
        bestScore = score;
        best = { cols, rows, big, gap, cellW, cellH, compact: cellW < 300 || cellH < 190 };
      }
    }
  }
  return best ?? { cols: 1, rows: 1, big: false, gap, cellW: area.w, cellH: area.h, compact: true };
}

/** Lo que se queda una pista nueva en grande: lo que tarda el narrador en leerla, entre 6,5 y 14 s. */
export const clueMs = (text: string) => Math.min(14000, Math.max(6500, 3500 + text.length * 45));

export interface Pt {
  x: number;
  y: number;
}

/**
 * Por dónde va un hilo del tablón, sin cruzar el texto de ninguna nota: de la chincheta sube al pasillo
 * que hay encima de su fila; si no es la primera fila, va por ese pasillo hasta el hueco entre columnas
 * más a mano y sube por él; arriba, por el pasillo de debajo de las fichas, llega hasta su sospechoso.
 * `lane` separa unos hilos de otros unos píxeles para que no se pisen.
 */
export function stringRoute(o: { pin: Pt; card: Pt; row: number; channel: number; rowGaps: number[]; gutters: number[]; lane: number }): Pt[] {
  const off = ((((o.lane % 5) + 5) % 5) - 2) * 5;
  const ch = o.channel + off;
  if (o.row <= 0 || !o.gutters.length) return [o.pin, { x: o.pin.x, y: ch }, { x: o.card.x, y: ch }, o.card];
  const cost = (g: number) => Math.abs(o.pin.x - g) + Math.abs(g - o.card.x);
  const g = o.gutters.reduce((best, x) => (cost(x) < cost(best) ? x : best)) + off;
  const gy = (o.rowGaps[o.row] ?? o.pin.y) + off;
  return [o.pin, { x: o.pin.x, y: gy }, { x: g, y: gy }, { x: g, y: ch }, { x: o.card.x, y: ch }, o.card];
}

/** Trazado SVG de una poligonal con las esquinas redondeadas (el hilo dobla alrededor de una chincheta). */
export function roundedPath(points: Pt[], r = 16): string {
  const p = points.filter((q, i) => i === 0 || Math.hypot(q.x - points[i - 1].x, q.y - points[i - 1].y) > 0.5);
  if (p.length < 2) return '';
  const n = (v: number) => Math.round(v * 10) / 10;
  let d = `M${n(p[0].x)},${n(p[0].y)}`;
  for (let i = 1; i < p.length - 1; i++) {
    const [a, b, c] = [p[i - 1], p[i], p[i + 1]];
    const l1 = Math.hypot(b.x - a.x, b.y - a.y);
    const l2 = Math.hypot(c.x - b.x, c.y - b.y);
    const rr = Math.min(r, l1 / 2, l2 / 2);
    const p1 = { x: b.x + ((a.x - b.x) / l1) * rr, y: b.y + ((a.y - b.y) / l1) * rr };
    const p2 = { x: b.x + ((c.x - b.x) / l2) * rr, y: b.y + ((c.y - b.y) / l2) * rr };
    d += ` L${n(p1.x)},${n(p1.y)} Q${n(b.x)},${n(b.y)} ${n(p2.x)},${n(p2.y)}`;
  }
  const z = p[p.length - 1];
  return `${d} L${n(z.x)},${n(z.y)}`;
}
