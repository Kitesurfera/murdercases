// El pelo de los retratos (fase 50): cada corte tiene su silueta, sus mechones, su brillo y la sombra que echa en la
// frente. Coordenadas del retrato (100 × 110), con la cara centrada en x = 50.
import type { Cut, Face } from './face';

/** Plantilla que redondea los números de los trazados (menos texto en el DOM). */
export const d = (s: TemplateStringsArray, ...v: number[]) => s.reduce((a, x, i) => a + x + (i < v.length ? Math.round(v[i] * 100) / 100 : ''), '');

/** Con sombrero no cabe el pelo que sube: el corte se cambia por el que asoma por debajo. */
const UNDER_HAT: Partial<Record<Cut, Cut>> = { quiff: 'crop', pomp: 'slick', mohawk: 'buzz', manbun: 'slick', bun: 'lowbun', afro: 'curls', curltop: 'curly', caesar: 'crop' };

export const hatOf = (f: Face): Face['hat'] =>
  f.hat ?? (f.wear ? (f.wear === 'chef' ? 'chef' : undefined) : f.outfit === 'chef' ? 'chef' : f.outfit === 'uniform' ? 'police' : f.outfit === 'detective' ? 'fedora' : undefined);

export function cutOf(f: Face): Cut {
  const base: Cut = f.cut ?? (f.hair === 'curly' && f.female ? 'curls' : f.hair === 'curly' ? 'curltop' : f.hair);
  if (!hatOf(f)) return base;
  const c = UNDER_HAT[base] ?? base;
  return c === 'curls' && !f.female && !f.wear ? 'curly' : c;
}

/** Círculos seguidos a lo largo de un arco, como un solo trazado (rizos). */
function curls(cx: number, cy: number, rx: number, ry: number, from: number, to: number, n: number, r: number): string {
  let out = '';
  for (let i = 0; i < n; i++) {
    const a = from + ((to - from) * i) / (n - 1);
    const q = r * (1 + 0.18 * Math.sin(i * 2.7));
    const x = cx + rx * Math.cos(a);
    const y = cy + ry * Math.sin(a);
    out += d`M${x - q} ${y} a${q} ${q} 0 1 0 ${2 * q} 0 a${q} ${q} 0 1 0 ${-2 * q} 0 Z `;
  }
  return out;
}

/** Los bucles que se ven dentro de una masa de rizos. */
function loops(cx: number, cy: number, rx: number, ry: number, rows: [k: number, n: number][], r: number, from = Math.PI * 1.02, to = Math.PI * 1.98): string {
  let out = '';
  rows.forEach(([k, n], j) => {
    for (let i = 0; i < n; i++) {
      const a = from + ((to - from) * (i + 0.5 * (j % 2))) / Math.max(1, n - 1);
      const x = cx + rx * k * Math.cos(a);
      const y = cy + ry * k * Math.sin(a);
      out += d`M${x - r} ${y + r * 0.3} q${r * 0.2} ${-r * 1.3} ${r * 1.1} ${-r} q${r * 0.9} ${r * 0.3} ${r * 0.6} ${r * 1.2} `;
    }
  });
  return out;
}

interface HairShape {
  /** Siluetas de delante. */
  shapes: string[];
  /** Mechones: líneas oscuras y claras. */
  dark?: string;
  light?: string;
  /** Franja de brillo (a la altura y con la anchura dadas), o nada. */
  halo?: [y: number, w: number];
  opacity?: number;
  /** El rapado: se ve la piel debajo. */
  fade?: string;
}

const geo = (f: Face) => ({ L: 50 - f.fw, R: 50 + f.fw, T: f.topY, p: f.part, w: f.fw });

/** Casquete: `up` lo que sube sobre el cráneo, `hM` la línea del pelo en el centro, `hL`/`hR` en las sienes. */
function cap(f: Face, up: number, hM: number, hL: number, hR: number, sb = 50) {
  const { L, R, T, w } = geo(f);
  return d`M${L - 0.9} 47 C${L - 2.6} 34 ${50 - w * 0.74} ${T - up} 50 ${T - up} C${50 + w * 0.74} ${T - up} ${R + 2.6} 34 ${R + 0.9} 47 L${R - 0.3} ${sb} L${R - 1.7} ${sb - 0.6} C${R - 1.3} ${hR + 7} ${R - 1.6} ${hR + 4} ${R - 3.4} ${hR + 1} C${R - 7} ${hR - 1.6} ${50 + 5} ${hM} 50 ${hM} C${50 - 5} ${hM} ${L + 7} ${hL - 1.6} ${L + 3.4} ${hL + 1} C${L + 1.6} ${hL + 4} ${L + 1.3} ${hL + 7} ${L + 1.7} ${sb - 0.6} L${L + 0.3} ${sb} Z`;
}

/** Mechones que salen de la raya (x0, y0) y caen hasta la línea del pelo. */
function rays(f: Face, x0: number, y0: number, up: number, hY: number, n: number, skip = 0): string {
  const { L, w, T } = geo(f);
  let out = '';
  for (const s of [-1, 1]) for (let i = 0; i < 3; i++) out += d`M${50 + s * w * (0.78 - i * 0.05)} ${T + 1.4 + i * 1.6 - up * 0.4} C${50 + s * (w + 0.8 - i * 0.7)} ${T + 6} ${50 + s * (w + 1 - i * 0.6)} ${T + 12} ${50 + s * (w + 0.2 - i * 0.6)} ${T + 20 - i * 2.4} `;
  for (let i = skip; i < n - skip; i++) {
    const k = i / (n - 1);
    const x = L + 1.4 + (2 * w - 2.8) * k;
    const edge = Math.abs(k - 0.5) * 2;
    const y = hY + edge * edge * 5.5;
    const mx = x0 + (x - x0) * 0.62;
    out += d`M${x0 + (x - x0) * 0.1} ${y0} Q${mx} ${T - up + 0.6 + edge * edge * 5} ${x} ${y} `;
  }
  return out;
}

/** Los cortes que son un casquete con sus mechones. */
function front(f: Face, cut: Cut): HairShape | null {
  const { L, R, T, p, w } = geo(f);
  const s1 = p > 0 ? 1 : 0;
  switch (cut) {
    case 'bald':
      // Solo la sombra del pelo rapado a los lados, y no a todos.
      return f.female || f.wear
        ? null
        : {
            shapes: [
              d`M${L - 0.9} 49 C${L - 1.9} 43 ${L - 1.4} 38.5 ${L + 0.9} 35.5 C${L + 2.4} 38.6 ${L + 1.5} 41.5 ${L + 1.7} 44 L${L + 1.5} 49.2 Z`,
              d`M${R + 0.9} 49 C${R + 1.9} 43 ${R + 1.4} 38.5 ${R - 0.9} 35.5 C${R - 2.4} 38.6 ${R - 1.5} 41.5 ${R - 1.7} 44 L${R - 1.5} 49.2 Z`,
            ],
            dark: d`M${L} 38 L${L + 0.2} 48 M${L + 1.2} 38.6 L${L + 0.9} 48 M${R} 38 L${R - 0.2} 48 M${R - 1.2} 38.6 L${R - 0.9} 48`,
            opacity: 0.92,
          };
    case 'buzz':
      return { shapes: [cap(f, 0.9, T + 6.6, T + 8.4, T + 8.4, 48)], opacity: 0.8, halo: [T + 2.6, 0.55] };
    case 'crop':
      return {
        shapes: [
          cap(f, 3, T + 7, T + 8.4, T + 8.4),
          // Flequillo corto con picos
          d`M${50 - w * 0.72} ${T + 8.6} L${50 - w * 0.6} ${T + 5} L${50 + w * 0.62} ${T + 5} L${50 + w * 0.72} ${T + 8.4} L${50 + w * 0.52} ${T + 7.4} L${50 + w * 0.4} ${T + 9} L${50 + w * 0.2} ${T + 7.4} L${50 + w * 0.02} ${T + 9} L${50 - w * 0.18} ${T + 7.4} L${50 - w * 0.38} ${T + 9.2} L${50 - w * 0.52} ${T + 7.4} Z`,
        ],
        dark: rays(f, 50 + p * 3, T - 1.6, 3, T + 7, 9),
        light: rays(f, 50 + p * 2, T - 1.8, 3.4, T + 5.2, 8, 1),
        halo: [T + 1.6, 0.62],
      };
    case 'caesar':
      return {
        shapes: [
          cap(f, 2.6, T + 8.6, T + 9.4, T + 9.4),
          d`M${50 - w * 0.78} ${T + 7} Q50 ${T + 5} ${50 + w * 0.78} ${T + 7} L${50 + w * 0.74} ${T + 10.6} Q50 ${T + 9.2} ${50 - w * 0.74} ${T + 10.6} Z`,
        ],
        dark: Array.from({ length: 11 }, (_, i) => d`M${50 - w * 0.68 + (i * w * 1.36) / 10} ${T + 3 + Math.abs(i - 5) * 0.35} l${(i - 5) * 0.12} ${5.4} `).join(''),
        light: Array.from({ length: 10 }, (_, i) => d`M${50 - w * 0.6 + (i * w * 1.2) / 9} ${T + 1.4 + Math.abs(i - 4.5) * 0.4} l${(i - 4.5) * 0.14} ${4.6} `).join(''),
        halo: [T + 1.6, 0.6],
      };
    case 'quiff':
      return {
        shapes: [
          cap(f, 2.2, T + 6.6, T + 7.8, T + 7.8),
          d`M${50 - p * w * 0.84} ${T + 7.6} C${50 - p * w * 0.95} ${T + 0.5} ${50 - p * w * 0.55} ${T - 5.4} ${50 - p * 1} ${T - 6.6} C${50 + p * w * 0.45} ${T - 7.6} ${50 + p * w * 0.86} ${T - 4} ${50 + p * w * 0.92} ${T + 1} C${50 + p * w * 0.98} ${T + 4} ${50 + p * w * 0.9} ${T + 6} ${50 + p * w * 0.8} ${T + 8} C${50 + p * w * 0.6} ${T + 5.4} ${50 - p * w * 0.3} ${T + 5} ${50 - p * w * 0.84} ${T + 7.6} Z`,
        ],
        dark: [0, 1, 2, 3, 4, 5].map((i) => d`M${50 - p * (w * 0.72 - i * w * 0.27)} ${T + 6.2 - (i % 2) * 0.6} C${50 - p * (w * 0.76 - i * w * 0.26)} ${T + 0.5} ${50 - p * (w * 0.5 - i * w * 0.26)} ${T - 3.6} ${50 - p * (w * 0.1 - i * w * 0.17)} ${T - 5.6} `).join(''),
        light: [0, 1, 2, 3, 4].map((i) => d`M${50 - p * (w * 0.58 - i * w * 0.27)} ${T + 5.2} C${50 - p * (w * 0.62 - i * w * 0.26)} ${T} ${50 - p * (w * 0.36 - i * w * 0.26)} ${T - 3.4} ${50 + p * i * w * 0.17} ${T - 5.4} `).join(''),
        halo: [T - 1.6, 0.6],
      };
    case 'pomp':
      return {
        shapes: [
          cap(f, 1.8, T + 6, T + 7.4, T + 7.4),
          d`M${50 - w * 0.86} ${T + 7.4} C${50 - w * 1.04} ${T - 1} ${50 - w * 0.7} ${T - 8.4} 50 ${T - 8.6} C${50 + w * 0.7} ${T - 8.4} ${50 + w * 1.04} ${T - 1} ${50 + w * 0.86} ${T + 7.4} C${50 + w * 0.55} ${T + 4.2} ${50 - w * 0.55} ${T + 4.2} ${50 - w * 0.86} ${T + 7.4} Z`,
        ],
        dark: [-3, -2, -1, 0, 1, 2, 3].map((i) => d`M${50 + i * w * 0.22} ${T + 5.4 + Math.abs(i) * 0.3} C${50 + i * w * 0.27} ${T} ${50 + i * w * 0.24} ${T - 5} ${50 + i * w * 0.14} ${T - 7.6} `).join(''),
        light: [-2.5, -1.5, -0.5, 0.5, 1.5, 2.5].map((i) => d`M${50 + i * w * 0.23} ${T + 4} C${50 + i * w * 0.27} ${T - 1} ${50 + i * w * 0.22} ${T - 5} ${50 + i * w * 0.14} ${T - 7} `).join(''),
        halo: [T - 3, 0.7],
      };
    case 'side':
      return {
        shapes: [
          cap(f, 4, T + 6.8, s1 ? T + 8.8 : T + 7.4, s1 ? T + 7.4 : T + 8.8),
          d`M${50 + p * 5.2} ${T - 2.6} C${50 - p * 2} ${T - 2} ${50 - p * 10} ${T + 1.6} ${50 - p * (w - 0.8)} ${T + 10.6} L${50 - p * (w - 3.8)} ${T + 8.4} C${50 - p * 6} ${T + 5.6} ${50} ${T + 6.4} ${50 + p * 5.4} ${T + 4.6} Z`,
        ],
        dark:
          [0, 1, 2, 3, 4].map((i) => d`M${50 + p * (5 - i * 0.2)} ${T - 2 + i * 1.1} C${50 - p * (1 + i)} ${T - 1 + i * 1.1} ${50 - p * (7 + i * 0.6)} ${T + 2 + i * 0.9} ${50 - p * (w - 1.4 - i * 1.9)} ${T + 9.4 - i * 0.4} `).join('') +
          [0, 1, 2].map((i) => d`M${50 + p * 5.8} ${T - 2 + i * 1.6} Q${50 + p * (10 + i * 0.6)} ${T - 0.4 + i * 1.6} ${50 + p * (w - 0.6 - i)} ${T + 8 + i} `).join(''),
        light: [0, 1, 2].map((i) => d`M${50 + p * 4.4} ${T - 1.4 + i * 1.5} C${50 - p * (2 + i)} ${T - 0.4 + i * 1.4} ${50 - p * (8 + i * 0.4)} ${T + 2.6 + i} ${50 - p * (w - 2.4 - i * 2)} ${T + 9 - i * 0.6} `).join('') + d`M${50 + p * 5.4} ${T - 3} L${50 + p * 6} ${T + 5}`,
        halo: [T + 1, 0.66],
      };
    case 'sweep':
      return {
        shapes: [
          cap(f, 4.4, T + 6.4, T + 8, T + 8),
          d`M${50 + p * 8.4} ${T - 0.6} C${50 + p * 2} ${T - 6.6} ${50 - p * 10} ${T - 5} ${50 - p * (w + 0.9)} ${T + 5} C${50 - p * (w + 1.8)} ${T + 9} ${50 - p * (w + 0.6)} ${T + 13} ${50 - p * (w - 0.8)} ${T + 15.4} C${50 - p * (w - 1)} ${T + 11} ${50 - p * (w - 3.4)} ${T + 9.4} ${50 - p * 7} ${T + 8.6} C${50 - p * 1} ${T + 7.6} ${50 + p * 5} ${T + 5} ${50 + p * 8.4} ${T - 0.6} Z`,
        ],
        dark: [0, 1, 2, 3, 4].map((i) => d`M${50 + p * (8 - i * 0.5)} ${T + i * 0.9} C${50 + p * (1 - i)} ${T - 3.6 + i * 1.8} ${50 - p * (9 - i * 0.8)} ${T - 2 + i * 2} ${50 - p * (w - 0.4 - i * 1.5)} ${T + 10 + (4 - i) * 0.8 - i} `).join(''),
        light: [0, 1, 2].map((i) => d`M${50 + p * (7 - i * 0.6)} ${T + 0.2 + i} C${50 + p * (0 - i)} ${T - 3 + i * 1.9} ${50 - p * (9 - i)} ${T - 0.8 + i * 2} ${50 - p * (w - 1.2 - i * 1.8)} ${T + 9 - i} `).join(''),
        halo: [T + 0.4, 0.7],
      };
    case 'slick':
    case 'manbun':
      return {
        shapes: [cap(f, 3, T + 5.8, T + 7.4, T + 7.4)],
        dark: rays(f, 50, T - 2.6, 3.4, T + 5.6, 11),
        light: rays(f, 50, T - 2.4, 3, T + 5, 8, 1),
        halo: [T + 1, 0.7],
      };
    case 'receding':
      return {
        shapes: [
          d`M${L - 0.9} 47 C${L - 2.2} 36 ${50 - w * 0.74} ${T - 1.6} 50 ${T - 1.6} C${50 + w * 0.74} ${T - 1.6} ${R + 2.2} 36 ${R + 0.9} 47 L${R - 0.3} 50 L${R - 1.7} 49.4 C${R - 1.4} 43 ${R - 2.4} 38 ${R - 5} ${T + 5.4} C${R - 7} ${T + 2.6} ${R - 8.4} ${T + 2.4} ${50 + 5} ${T + 4.4} C${50 + 2} ${T + 5.6} ${50 - 2} ${T + 5.6} ${50 - 5} ${T + 4.4} C${L + 8.4} ${T + 2.4} ${L + 7} ${T + 2.6} ${L + 5} ${T + 5.4} C${L + 2.4} 38 ${L + 1.4} 43 ${L + 1.7} 49.4 L${L + 0.3} 50 Z`,
        ],
        dark: rays(f, 50 + p * 2, T - 1, 1.8, T + 4, 9),
        light: rays(f, 50 + p * 2, T - 1, 1.6, T + 3.4, 7, 1),
        opacity: 0.95,
      };
    case 'curltop':
      return {
        shapes: [cap(f, 1.6, T + 6.6, T + 8, T + 8), curls(50, T + 3.4, w * 0.86, 6.4, Math.PI * 0.98, Math.PI * 2.02, 9, 3.5), curls(50, T + 5.4, w * 0.72, 1.4, Math.PI, 0, 9, 2.6), d`M${50 - w * 0.8} ${T + 6} C${50 - w * 0.84} ${T - 6} ${50 + w * 0.84} ${T - 6} ${50 + w * 0.8} ${T + 6} Z`],
        dark: loops(50, T + 4, w * 0.8, 6.6, [[1, 8], [0.62, 6], [0.2, 4]], 1.7),
        light: loops(50, T + 3, w * 0.76, 6.6, [[1.02, 6], [0.5, 4]], 1.4, Math.PI * 1.1, Math.PI * 1.9),
      };
    case 'curly':
      return {
        shapes: [cap(f, 3, T + 7, T + 8, T + 8), curls(50, T + 11, w + 0.9, 13.4, Math.PI * 0.94, Math.PI * 2.06, 15, 2.9), curls(50, T + 6.4, w * 0.74, 1.2, Math.PI, 0, 9, 2.5)],
        dark: loops(50, T + 11, w + 0.4, 12.6, [[1, 11], [0.74, 8], [0.5, 5]], 1.7),
        light: loops(50, T + 10, w, 12.6, [[1, 7], [0.7, 5]], 1.4, Math.PI * 1.15, Math.PI * 1.85),
      };
    case 'afro':
    case 'curls':
      return {
        shapes: [
          ...(cut === 'curls' ? ([-1, 1] as const).map((s) => curls(50 + s * (w + 1.6), 51, 1.5, 11, -Math.PI / 2, Math.PI / 2, 7, 2.9)) : []),
          cap(f, 3.4, T + 7, T + 8.2, T + 8.2), curls(50, T + 6, w * 0.8, 1.6, Math.PI, 0, 10, 2.6)],
        dark: loops(50, T + 9, w * 0.92, 10, [[1, 9], [0.62, 7], [0.3, 4]], 1.6),
        light: loops(50, T + 8, w * 0.9, 10, [[0.9, 6], [0.5, 4]], 1.3, Math.PI * 1.15, Math.PI * 1.85),
      };
    case 'mohawk':
      return {
        shapes: [d`M${50 - 5.4} ${T + 7.6} C${50 - 7.4} ${T + 1} ${50 - 7} ${T - 6} ${50 - 4.6} ${T - 9} L${50 - 3} ${T - 7.4} L${50 - 0.6} ${T - 11.4} L${50 + 1.4} ${T - 8.2} L${50 + 4.4} ${T - 9.6} C${50 + 7} ${T - 6} ${50 + 7.4} ${T + 1} ${50 + 5.4} ${T + 7.6} Q50 ${T + 5.2} ${50 - 5.4} ${T + 7.6} Z`],
        fade: cap(f, 0.7, T + 6.6, T + 8.4, T + 8.4, 48),
        dark: [-2, -1, 0, 1, 2].map((i) => d`M${50 + i * 1.9} ${T + 6} C${50 + i * 2.8} ${T} ${50 + i * 2.6} ${T - 5} ${50 + i * 1.7} ${T - 9} `).join(''),
        light: [-1.5, -0.5, 0.5, 1.5].map((i) => d`M${50 + i * 2} ${T + 5} C${50 + i * 2.8} ${T} ${50 + i * 2.4} ${T - 4} ${50 + i * 1.7} ${T - 7.6} `).join(''),
        halo: [T - 3, 0.4],
      };
    case 'locs': {
      // Rastas hasta la mandíbula, con la raya en medio: cada una, un cordón con sus vueltas.
      const locs = [-1.19, -1.02, 1.02, 1.19].map((k, i) => ({ s: Math.sign(k), x: 50 + k * w, end: [66, 73, 71, 64][i] }));
      return {
        shapes: [
          cap(f, 3.8, T + 6.4, T + 8, T + 8),
          ...locs.map(({ s, x, end }) => d`M${50 + s * w * 0.5} ${T + 0.5} C${x - s * 1} ${T + 2} ${x + s * 1.6} ${T + 9} ${x + 1.5} 46 L${x + 1.4} ${end} a1.45 1.45 0 0 1 -2.9 0 L${x - 1.5} 46 C${x - s * 1.6} ${T + 11} ${x - s * 3} ${T + 6} ${50 + s * w * 0.42} ${T + 4.6} Z`),
        ],
        dark: rays(f, 50, T - 2.8, 4.2, T + 6, 11) + locs.map(({ x, end }) => { let o = d`M${x - 1.5} 44 V${end} M${x + 1.5} 44 V${end} `; for (let y = T + 14; y < end; y += 2.3) o += d`M${x - 1.5} ${y} l3 1.2 `; return o; }).join(''),
        light: rays(f, 50, T - 2.4, 3.6, T + 5, 8, 1) + locs.map(({ x, end }) => { let o = ''; for (let y = T + 13; y < end; y += 2.3) o += d`M${x - 0.8} ${y + 0.4} l1.1 0.4 `; return o; }).join(''),
        halo: [T + 1, 0.7],
      };
    }
    case 'pixie':
      return {
        shapes: [
          cap(f, 3.4, T + 7, T + 8.6, T + 8.6),
          d`M${50 + p * 7.4} ${T - 1.6} C${50} ${T + 2} ${50 - p * 7} ${T + 7.6} ${50 - p * (w - 0.6)} ${T + 14.4} C${50 - p * (w - 1.4)} ${T + 11} ${50 - p * (w + 1.4)} ${T + 6} ${50 - p * (w - 2)} ${T + 3} C${50 - p * 9} ${T - 3} ${50} ${T - 4} ${50 + p * 7.4} ${T - 1.6} Z`,
          d`M${50 + p * 6} ${T} C${50 + p * 3} ${T + 5} ${50 - p * 2} ${T + 9} ${50 - p * 7.6} ${T + 11.4} C${50 - p * 4} ${T + 7} ${50 + p * 1} ${T + 3} ${50 + p * 6} ${T} Z`,
        ],
        dark: [0, 1, 2, 3, 4].map((i) => d`M${50 + p * (7 - i * 0.4)} ${T - 1 + i * 0.5} C${50 + p * (0.5 - i * 0.6)} ${T + 2 + i * 0.5} ${50 - p * (6 - i * 0.5)} ${T + 6.4 + i * 0.5} ${50 - p * (w - 1.6 - i * 2)} ${T + 12.6 - i * 0.3} `).join(''),
        light: [0, 1, 2].map((i) => d`M${50 + p * (5.6 - i)} ${T - 0.4 + i * 0.6} C${50 - p * i} ${T + 2 + i * 0.6} ${50 - p * (6 - i * 0.4)} ${T + 6 + i * 0.4} ${50 - p * (w - 2.6 - i * 2.2)} ${T + 11 - i * 0.3} `).join(''),
        halo: [T + 1, 0.66],
      };
    case 'bun':
    case 'lowbun':
    case 'ponytail':
      return {
        shapes: [
          cap(f, 2.8, T + 6, T + 7.8, T + 7.8, 48.6),
          // Un mechón suelto a cada lado
          d`M${L + 2} ${T + 8} C${L - 0.6} ${T + 14} ${L + 0.6} 50 ${L - 0.6} 57 C${L + 1.8} 51 ${L + 1.4} ${T + 15} ${L + 3.6} ${T + 9} Z`,
          d`M${R - 2} ${T + 8} C${R + 0.6} ${T + 14} ${R - 0.6} 50 ${R + 0.6} 55 C${R - 1.8} 50 ${R - 1.4} ${T + 15} ${R - 3.6} ${T + 9} Z`,
        ],
        dark: rays(f, 50, T - 2.4, 3, T + 6, 11),
        light: rays(f, 50, T - 2.2, 2.6, T + 5.2, 8, 1),
        halo: [T + 1.4, 0.7],
      };
    case 'braids':
      return {
        shapes: [
          cap(f, 3, T + 6, T + 7.8, T + 7.8, 52),
          ...([-1, 1] as const).map((s) => {
            let o = d`M${50 + s * (w - 1)} 46 `;
            for (let y = 48; y < 92; y += 5.4) o += d`M${50 + s * (w + 0.8) - 3} ${y + 2.6} a3 3.2 0 1 0 6 0 a3 3.2 0 1 0 -6 0 Z `;
            return o + d`M${50 + s * (w + 0.8) - 1.6} 94 L${50 + s * (w + 0.8) + 1.6} 94 L${50 + s * (w + 1.4)} 100 Z`;
          }),
        ],
        dark: rays(f, 50, T - 2, 3, T + 6, 9) + d`M50 ${T - 2.8} L50 ${T + 6} ` + ([-1, 1] as const).map((s) => { let o = ''; for (let y = 48; y < 92; y += 5.4) o += d`M${50 + s * (w + 0.8) - 2.6} ${y} Q${50 + s * (w + 0.8)} ${y + 4} ${50 + s * (w + 0.8) + 2.6} ${y + 5.2} M${50 + s * (w + 0.8) + 2.4} ${y + 0.6} L${50 + s * (w + 0.8) + 0.4} ${y + 3} `; return o; }).join(''),
        light: rays(f, 50, T - 1.6, 2.6, T + 5, 8, 1),
        halo: [T + 1.4, 0.7],
      };
    case 'bob':
    case 'bangs':
    case 'lob':
    case 'long':
    case 'longbangs':
    case 'waves': {
      const bottom = { bob: 65, bangs: 65.5, lob: 76, long: 93, longbangs: 94, waves: 82 }[cut];
      const fringe = cut === 'bangs' || cut === 'longbangs';
      const wavy = cut === 'waves' || cut === 'lob';
      const top = 50 + p * (fringe ? 0 : 3.4);
      const side = (s: 1 | -1) => {
        const X = s > 0 ? R : L;
        const v = wavy ? 1 : 0;
        const y1 = 50 + (bottom - 50) * 0.36;
        const y2 = 50 + (bottom - 50) * 0.7;
        return d`M${top} ${T - 3.6} C${top + s * 9} ${T - 3.8} ${X + s * 3.4} ${T + 5} ${X + s * 3.2} 46 C${X + s * (3.4 + v * 2)} ${y1 - 4} ${X + s * (2.6 - v * 1.4)} ${y1 + 2} ${X + s * (3.6 + v * 1.6)} ${y2} Q${X + s * (4 - v)} ${bottom - 2} ${X + s * (cut === 'bob' || cut === 'bangs' ? 1.6 : 2.4)} ${bottom} C${X - s * 1} ${bottom + 0.8} ${X - s * 2.6} ${bottom - 1} ${X - s * (cut === 'bob' || cut === 'bangs' ? 2.6 : 2)} ${bottom - 3} C${X - s * (0.4 - v * 1.4)} ${y2} ${X - s * (1.4 + v * 1.4)} ${y1} ${X - s * 0.7} 50 C${X - s * 0.8} 44 ${X - s * 2.4} ${T + 10.6} ${top + s * 5} ${T + 5.6} Q${top + s * 1} ${T + 3} ${top} ${T - 3.6} Z`;
      };
      const lines = (s: 1 | -1, off: number) => {
        const X = s > 0 ? R : L;
        const v = wavy ? 1.4 : 0;
        return d`M${top + s * (0.6 + off)} ${T - 2.8 + off * 0.35} C${X - s * (4.6 - off * 0.4)} ${T - 0.6 + off * 0.8} ${X + s * (1.6 - off * 0.7)} ${T + 10} ${X + s * (1.8 - off * 0.7)} 48 C${X + s * (2.6 + v - off * 0.6)} ${50 + (bottom - 50) * 0.36} ${X + s * (0.8 - v - off * 0.4)} ${50 + (bottom - 50) * 0.55} ${X + s * (1.6 - off * 0.7)} ${bottom - 1.4} `;
      };
      return {
        shapes: [
          side(-1),
          side(1),
          ...(fringe
            ? [
                d`M${50 - w * 0.96} ${T + 15} C${50 - w * 1.02} ${T + 4} ${50 - w * 0.6} ${T - 3.4} 50 ${T - 3.6} C${50 + w * 0.6} ${T - 3.4} ${50 + w * 1.02} ${T + 4} ${50 + w * 0.96} ${T + 15} L${50 + w * 0.8} ${T + 12.4} L${50 + w * 0.6} ${T + 13.2} L${50 + w * 0.42} ${T + 12} L${50 + w * 0.2} ${T + 13} L${50} ${T + 11.8} L${50 - w * 0.22} ${T + 13} L${50 - w * 0.42} ${T + 12} L${50 - w * 0.62} ${T + 13.2} L${50 - w * 0.8} ${T + 12.4} Z`,
              ]
            : []),
        ],
        dark:
          lines(-1, 0.4) + lines(-1, 2) + lines(1, 0.4) + lines(1, 2) +
          (fringe ? [-3, -2, -1, 0, 1, 2, 3].map((i) => d`M${50 + i * 1.7} ${T - 1.4} Q${50 + i * w * 0.24} ${T + 3} ${50 + i * w * 0.25} ${T + 12} `).join('') : d`M${top} ${T - 3.4} Q${top + 0.4} ${T + 1} ${top} ${T + 3.4} `),
        light: lines(-1, 1.2) + lines(1, 1.2) + (fringe ? [-2.5, -1.5, -0.5, 0.5, 1.5, 2.5].map((i) => d`M${50 + i * 1.8} ${T - 0.6} Q${50 + i * w * 0.24} ${T + 3} ${50 + i * w * 0.25} ${T + 10.4} `).join('') : ''),
        halo: [T + (fringe ? 3 : 1.6), 0.86],
      };
    }
  }
}

/** Pelo que queda detrás de la cabeza (melenas, moños, rizos). Va antes que el cuello y la ropa. */
export function HeadBack({ f }: { f: Face }) {
  const { L, R, T, p, w } = geo(f);
  if (f.hat === 'scarf') return <ScarfBack f={f} />;
  const [base, dark, shine] = f.ink;
  let shape = '';
  let lines = '';
  switch (cutOf(f)) {
    case 'long':
    case 'longbangs':
      shape = d`M${L - 3.4} 95 C${L - 7} 64 ${L - 5} ${T - 3} 50 ${T - 3.6} C${R + 5} ${T - 3} ${R + 7} 64 ${R + 3.4} 95 Q${R - 2} 98.6 ${50 + 6} 95 L${50 - 6} 95 Q${L + 2} 98.6 ${L - 3.4} 95 Z`;
      lines = [-1, 1].map((s) => d`M${50 + s * (w - 2)} 60 Q${50 + s * (w - 1)} 78 ${50 + s * (w - 2.6)} 94 M${50 + s * (w - 5)} 64 Q${50 + s * (w - 4.4)} 80 ${50 + s * (w - 6)} 93 `).join('');
      break;
    case 'waves':
    case 'lob': {
      const b = cutOf(f) === 'lob' ? 76 : 84;
      shape = d`M${L - 3.6} ${b} Q${L - 6.6} ${b - 8} ${L - 4.4} ${b - 16} Q${L - 6.6} ${b - 24} ${L - 4.4} 48 C${L - 5} ${T - 1} ${50 - 4} ${T - 3.6} 50 ${T - 3.6} C${50 + 4} ${T - 3.6} ${R + 5} ${T - 1} ${R + 4.4} 48 Q${R + 6.6} ${b - 24} ${R + 4.4} ${b - 16} Q${R + 6.6} ${b - 8} ${R + 3.6} ${b} Q${R - 0.6} ${b + 3.4} ${R - 3} ${b - 0.6} Q${R - 6} ${b + 1.6} ${50 + 6} ${b - 3} L${50 - 6} ${b - 3} Q${L + 6} ${b + 1.6} ${L + 3} ${b - 0.6} Q${L + 0.6} ${b + 3.4} ${L - 3.6} ${b} Z`;
      lines = [-1, 1].map((s) => d`M${50 + s * (w - 3)} 60 Q${50 + s * (w + 0.4)} ${b - 14} ${50 + s * (w - 2.6)} ${b - 8} T${50 + s * (w - 2)} ${b - 1} `).join('');
      break;
    }
    case 'bob':
    case 'bangs':
      shape = d`M${L - 3.4} 66.6 C${L - 5.4} 46 ${L - 4} ${T - 3} 50 ${T - 3.6} C${R + 4} ${T - 3} ${R + 5.4} 46 ${R + 3.4} 66.6 Q${R + 1} 68.6 ${R - 2} 66.4 L${L + 2} 66.4 Q${L - 1} 68.6 ${L - 3.4} 66.6 Z`;
      break;
    case 'bun':
      return (
        <Knot f={f} x={50 - p * 1.4} y={T - 4.4} r={6.2} />
      );
    case 'manbun':
      return <Knot f={f} x={50} y={T - 3.6} r={4} />;
    case 'lowbun':
      return <Knot f={f} x={50 - p * (w - 1.5)} y={61.5} r={5.6} />;
    case 'ponytail':
      shape = d`M${50 - p * 4} ${T - 1.4} C${50 - p * 12} ${T - 8} ${50 - p * (w + 7)} ${T - 2} ${50 - p * (w + 6.4)} ${T + 14} C${50 - p * (w + 6)} 54 ${50 - p * (w + 9)} 66 ${50 - p * (w + 4.4)} 80 C${50 - p * (w + 1)} 74 ${50 - p * (w + 0.4)} 66 ${50 - p * (w + 0.4)} 58 C${50 - p * (w - 0.6)} 46 ${50 - p * (w + 1)} 36 ${50 - p * 4} ${T + 3} Z`;
      lines = d`M${50 - p * 6} ${T - 2} C${50 - p * 14} ${T - 5} ${50 - p * (w + 5)} ${T + 2} ${50 - p * (w + 4.4)} ${T + 16} C${50 - p * (w + 4)} 56 ${50 - p * (w + 6)} 66 ${50 - p * (w + 4)} 76 M${50 - p * (w + 2)} 40 C${50 - p * (w + 1.6)} 54 ${50 - p * (w + 4)} 62 ${50 - p * (w + 3)} 72`;
      break;
    case 'locs':
      shape = [-1.2, -1, -0.8, -0.6, 0.6, 0.8, 1, 1.2].map((k, i) => d`M${50 + k * w * 0.8} ${T + 2} C${50 + k * (w + 2)} ${T + 6} ${50 + k * w + 1.6} 42 ${50 + k * w + 1.5} 52 L${50 + k * w + 1.4} ${[74, 82, 86, 80, 81, 87, 83, 75][i]} a1.45 1.45 0 0 1 -2.9 0 L${50 + k * w - 1.6} 52 L${50 + k * w * 0.6} 40 Z `).join('');
      break;
    case 'afro':
      shape = d`M${50 - w - 7.6} ${T + 13} a${w + 7.6} ${f.female ? 21.6 : 18.6} 0 1 0 ${2 * w + 15.2} 0 a${w + 7.6} ${f.female ? 21.6 : 18.6} 0 1 0 ${-2 * w - 15.2} 0 Z ` + curls(50, T + 13, w + 7.3, f.female ? 21 : 18, Math.PI * 0.8, Math.PI * 2.2, 24, 2.7);
      lines = loops(50, T + 12, w + 6.4, f.female ? 20 : 17, [[1, 15], [0.86, 12]], 1.9, Math.PI * 0.88, Math.PI * 2.12);
      break;
    case 'curls':
      shape = d`M${50 - w - 5} 51 a${w + 5} 26 0 1 0 ${2 * w + 10} 0 a${w + 5} 26 0 1 0 ${-2 * w - 10} 0 Z ` + curls(50, 51, w + 5, 25.4, Math.PI * 0.55, Math.PI * 2.45, 23, 3.1);
      lines = loops(50, 51, w + 4, 24, [[1, 20], [0.86, 15]], 1.9, Math.PI * 0.6, Math.PI * 2.4);
      break;
  }
  if (!shape) return null;
  return (
    <g fill={mixDark(base, dark)}>
      <path d={shape} />
      {lines && <path d={lines} fill="none" stroke={shine} strokeWidth={0.45} strokeLinecap="round" opacity={0.42} />}
    </g>
  );
}

const mixDark = (base: string, dark: string) => {
  const h = (c: string, i: number) => parseInt(c.slice(1 + i * 2, 3 + i * 2), 16);
  return `rgb(${[0, 1, 2].map((i) => Math.round(h(base, i) * 0.42 + h(dark, i) * 0.58)).join(' ')})`;
};

/** Moño. */
function Knot({ f, x, y, r }: { f: Face; x: number; y: number; r: number }) {
  const [base, dark, shine] = f.ink;
  return (
    <g>
      <circle cx={x} cy={y} r={r} fill={base} />
      <path d={d`M${x - r} ${y} A${r} ${r} 0 0 0 ${x + r} ${y} Q${x + r * 0.4} ${y + r * 0.5} ${x} ${y + r * 0.4} T${x - r} ${y} Z`} fill={dark} opacity={0.65} />
      <path d={d`M${x - r * 0.7} ${y + r * 0.2} Q${x - r * 0.3} ${y - r * 0.9} ${x + r * 0.6} ${y - r * 0.5} M${x - r * 0.3} ${y + r * 0.5} Q${x} ${y - r * 0.4} ${x + r * 0.7} ${y}`} stroke={dark} strokeWidth={0.4} fill="none" opacity={0.7} />
      <path d={d`M${x - r * 0.6} ${y - r * 0.25} Q${x - r * 0.1} ${y - r * 0.85} ${x + r * 0.45} ${y - r * 0.65}`} stroke={shine} strokeWidth={0.7} fill="none" strokeLinecap="round" opacity={0.75} />
    </g>
  );
}

/** Pelo por delante de la cara, con la sombra que echa en la frente. */
export function HairFront({ f, uid }: { f: Face; uid: string }) {
  if (f.hat === 'scarf') return <ScarfFront f={f} />;
  const h = front(f, cutOf(f));
  if (!h) return null;
  const [base, dark, shine] = f.ink;
  const all = h.shapes.join(' ');
  const w = f.fw;
  const lx = f.light;
  return (
    <g>
      <defs>
        <clipPath id={`${uid}-hc`}>
          {h.shapes.map((x, i) => (
            <path key={i} d={x} />
          ))}
        </clipPath>
        <linearGradient id={`${uid}-hg`} gradientUnits="userSpaceOnUse" x1={50 + lx * w} x2={50 - lx * w} y1={f.topY - 4} y2={f.topY + 22}>
          <stop offset="0" stopColor={mid(base, shine)} />
          <stop offset="0.4" stopColor={base} />
          <stop offset="1" stopColor={dark} />
        </linearGradient>
      </defs>
      <g clipPath={`url(#${uid}-face)`}>
        <path d={all} transform={`translate(${-lx * 0.7} 1.7)`} fill={f.shade} opacity={0.55} />
      </g>
      {h.fade && <path d={h.fade} fill={base} opacity={0.42} />}
      <g opacity={h.opacity}>
        {h.shapes.map((x, i) => (
          <path key={i} d={x} fill={`url(#${uid}-hg)`} />
        ))}
        <g clipPath={`url(#${uid}-hc)`} fill="none" strokeLinecap="round">
          {h.halo && (
            <path
              d={d`M${50 + lx * 3 - w * h.halo[1]} ${h.halo[0] + 5.4} Q${50 + lx * 3} ${h.halo[0] - 3} ${50 + lx * 3 + w * h.halo[1]} ${h.halo[0] + 5.4} Q${50 + lx * 3} ${h.halo[0] + 0.6} ${50 + lx * 3 - w * h.halo[1]} ${h.halo[0] + 5.4} Z`}
              fill={shine}
              opacity={0.38}
            />
          )}
          {h.dark && <path d={h.dark} stroke={dark} strokeWidth={0.42} opacity={0.75} />}
          {h.light && <path d={h.light} stroke={shine} strokeWidth={0.36} opacity={0.55} />}
        </g>
      </g>
    </g>
  );
}

const mid = (a: string, b: string) => {
  const h = (c: string, i: number) => parseInt(c.slice(1 + i * 2, 3 + i * 2), 16);
  return `rgb(${[0, 1, 2].map((i) => Math.round(h(a, i) * 0.7 + h(b, i) * 0.3)).join(' ')})`;
};

/** El pañuelo que cubre el pelo (hiyab). */
function ScarfBack({ f }: { f: Face }) {
  const { L, R, T } = geo(f);
  const c = f.hatC ?? '#22304e';
  return (
    <g>
      <path d={d`M${L - 6} 82 C${L - 6} 60 ${L - 5} ${T - 5} 50 ${T - 5.4} C${R + 5} ${T - 5} ${R + 6} 60 ${R + 6} 82 Z`} fill={c} />
      <path d={d`M${L - 6} 82 C${L - 6} 60 ${L - 5} ${T - 5} 50 ${T - 5.4} C${R + 5} ${T - 5} ${R + 6} 60 ${R + 6} 82 Z`} fill="#000" opacity={0.34} />
    </g>
  );
}

function ScarfFront({ f }: { f: Face }) {
  const { L, R, T } = geo(f);
  const c = f.hatC ?? '#22304e';
  const Y = f.chinY;
  const ring = d`M${L - 3.8} 52 C${L - 4.4} ${T + 2} ${50 - 11} ${T - 5} 50 ${T - 5} C${50 + 11} ${T - 5} ${R + 4.4} ${T + 2} ${R + 3.8} 52 C${R + 4} 63 ${50 + 12} ${Y + 7} 50 ${Y + 7.6} C${50 - 12} ${Y + 7} ${L - 4} 63 ${L - 3.8} 52 Z M${L + 1.4} 50 C${L + 2} 60 ${50 - 8.6} ${Y + 0.4} 50 ${Y + 0.8} C${50 + 8.6} ${Y + 0.4} ${R - 2} 60 ${R - 1.4} 50 C${R - 0.8} ${T + 12} ${50 + 9} ${T + 6} 50 ${T + 6} C${50 - 9} ${T + 6} ${L + 0.8} ${T + 12} ${L + 1.4} 50 Z`;
  const lx = f.light;
  return (
    <g>
      <path d={ring} fill={c} fillRule="evenodd" />
      <path d={d`M${L - 3} 56 C${L + 1} 70 ${50 - 6} ${Y + 6} ${50 + 4} ${Y + 6.4} C${50 + 14} ${Y + 7} ${R + 1} 74 ${R + 3} 62 C${R + 7} 74 ${R + 6} 84 ${50 + 8} 88 C${50 - 10} 90 ${L - 6} 84 ${L - 6} 74 C${L - 6} 66 ${L - 4} 62 ${L - 3} 56 Z`} fill={c} />
      <g fill="none" strokeLinecap="round">
        <path d={d`M${50 - 11} ${T + 4.6} Q50 ${T + 0.4} ${50 + 11} ${T + 4.6} M${L - 1} 58 C${L + 4} 72 ${50 - 2} 80 ${50 + 12} 80 M${L - 4} 68 C${L + 4} 82 ${50 + 2} 86 ${R} 78 M${R + 2} 66 C${R - 2} 74 ${50 + 8} ${Y + 8} ${50 + 2} ${Y + 7.4}`} stroke="#000" strokeWidth={0.7} opacity={0.28} />
        <path d={d`M${50 + lx * 3 - 9} ${T + 0.6} Q${50 + lx * 3} ${T - 3.6} ${50 + lx * 3 + 9} ${T + 0.6} M${L - 0.4} 62 C${L + 5} 75 ${50} 82 ${50 + 13} 82`} stroke="#fff" strokeWidth={0.8} opacity={0.2} />
      </g>
    </g>
  );
}
