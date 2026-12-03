// Reparto del tablón de la tele (sin React, para poder probarlo): tamaño de letra de cada nota, páginas
// del tablón, por dónde van los hilos y cuánto se queda una pista nueva en grande.

/** Letra de la nota según lo larga que sea la pista: siempre cabe en su hueco y se lee desde el sofá. */
export function noteSize(text: string): 'xl' | 'l' | 'm' | 's' | 'xs' {
  const n = text.length;
  return n <= 110 ? 'xl' : n <= 170 ? 'l' : n <= 240 ? 'm' : n <= 320 ? 's' : 'xs';
}

/** Columnas y filas del tablón según el escenario: más filas en pantallas altas (iPad), dos columnas en vertical. */
export function boardGrid(stage: { h: number; portrait: boolean }): { cols: number; rows: number } {
  if (stage.portrait) return { cols: 2, rows: stage.h >= 1900 ? 4 : 3 };
  return { cols: 3, rows: stage.h >= 1300 ? 3 : 2 };
}

/**
 * Reparte las notas en páginas de `cols`×`rows` huecos. Las muy largas (las fichas de los interrogatorios
 * generados pasan de 700 letras) ocupan dos huecos de una fila, y como mucho va una de esas por fila.
 */
export function notePages<T extends { clue: { text: string } }>(items: T[], cols = 3, rows = 2): T[][] {
  const pages: T[][] = [];
  let cur: T[] = [];
  let slots = 0;
  let wide = 0;
  for (const it of items) {
    const w = noteSize(it.clue.text) === 'xs';
    if (cur.length && (slots + (w ? 2 : 1) > cols * rows || (w && wide >= rows))) {
      pages.push(cur);
      cur = [];
      slots = 0;
      wide = 0;
    }
    cur.push(it);
    slots += w ? 2 : 1;
    if (w) wide++;
  }
  if (cur.length) pages.push(cur);
  return pages;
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
