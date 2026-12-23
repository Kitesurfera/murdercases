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

/** Hueco mínimo de una nota en la tele (px del escenario): con menos, el titular ya no se lee desde el sofá. */
export const TV_CELL = { w: 265, h: 180 };
/** Y nunca más de estas (5×3 a todo lo ancho): con más, la letra baja de 36 px. */
export const TV_MAX_NOTES = 15;

/** Cuántas notas caben en el corcho de la tele con la letra grande (fase 47D). */
export function boardCap(area: { w: number; h: number }, gap = 22): number {
  const cols = Math.max(1, Math.floor((area.w + gap) / (TV_CELL.w + gap)));
  const rows = Math.max(1, Math.floor((area.h + gap) / (TV_CELL.h + gap)));
  return Math.min(TV_MAX_NOTES, Math.max(6, cols * rows));
}

/**
 * Qué pistas se quedan en el corcho de la tele cuando no caben todas con la letra grande. `ids` va de la más nueva
 * a la más vieja. Mandan las que el equipo ha atado con un hilo (y las de `keep`: «Mirad esto»), después las tres
 * últimas y luego las más nuevas; el resto se lee en los móviles. No se elige por importancia, para no dar pistas
 * de la solución. Los hilos no se esconden nunca: si hay más hilos que huecos, el corcho encoge un poco.
 */
export function pickNotes(ids: string[], kept: ReadonlySet<string>, cap: number): Set<string> {
  const out = new Set(ids.filter((id) => kept.has(id)));
  for (const id of ids.slice(0, 3)) out.add(id);
  for (const id of ids) {
    if (out.size >= cap) break;
    out.add(id);
  }
  return out;
}

/** Nombre de una ficha de la tele: el de pila, en grande (es el que usan los titulares), y el apellido debajo. */
export function splitName(name: string): [string, string] {
  const w = name.trim().split(/\s+/);
  const two = w.length > 2 && /^(Mari|María|José|Juan|Ana|Jean|Don|Doña|Dr\.?|Dra\.?|Sr\.?|Sra\.?)$/i.test(w[0]);
  const k = two ? 2 : 1;
  return [w.slice(0, k).join(' '), w.slice(k).join(' ')];
}

/** Hueco entre fichas de la tele (`.tv-suspects`), en px del escenario. */
const CARD_GAP = 14;

/**
 * ¿Caben enteros el nombre y el apellido de todas las fichas en una tira de `strip` px? Con pocas pistas la foto va
 * encima del nombre; con muchas (`dense`), al lado. Si no caben, la tele cambia la ficha, no la letra: ver `.narrow`
 * y `.tight` en styles.css. `width` mide un texto en la letra de máquina a ese tamaño.
 */
export function namesFit(names: string[], strip: number, dense: boolean, photo: number, width: (text: string, px: number) => number): boolean {
  const card = (strip - CARD_GAP * (names.length - 1)) / names.length;
  const room = dense ? Math.min(380, card) - 24 - 12 - photo : Math.min(250, card) - 16;
  return names.every((n) => {
    const [first, last] = splitName(n);
    return width(first, NAME_PX.first) <= room && width(last, NAME_PX.last) <= room;
  });
}
/** Tamaños del nombre y el apellido en `.tv-sus-name` (styles.css). */
export const NAME_PX = { first: 36, last: 24 };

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
