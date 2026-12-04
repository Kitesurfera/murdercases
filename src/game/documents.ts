// Documentos (fase 21): modelo puro y determinista para el archivero.
//  · Firmas: nadie firma dos veces igual. Una firma calcada coincide punto por punto con la que sirvió de plantilla
//    y, además, tiembla (se hizo despacio), empieza y acaba en romo (sin el trazo afilado de la mano suelta) y tiene
//    levantamientos de pluma donde el falsificador paró a mirar.
//  · Luz UV y rasante: con luz ultravioleta las tintas distintas brillan distinto y donde se raspó el papel pierde el
//    blanqueante (se ve una mancha oscura); con luz rasante se ven los surcos que dejó la escritura original.
//  · Puntos amarillos (MIC): muchas impresoras láser en color imprimen una rejilla de puntos amarillos casi invisibles
//    con el número de serie y la fecha y hora de impresión. Se ven con luz azul y lupa.
//  · Máquina de escribir: cada máquina tiene tipos gastados o torcidos; la carta delata con qué máquina se escribió.
import { rng, type Rng } from './rng.js';

// ================================================================ Firmas

export interface Pt {
  x: number;
  y: number;
}
export type Stroke = Pt[];

/** Caja de dibujo de una firma (unidades SVG) y la línea base de la escritura. */
export const SIG_BOX = { w: 300, h: 120, base: 78 };

/** Una letra cursiva: un lazo (si `a` es grande) o un arco que sale y vuelve a la línea base. */
function letter(x0: number, w: number, h: number, a: number, n = 9): Pt[] {
  const out: Pt[] = [];
  for (let i = 1; i <= n; i++) {
    const t = i / n;
    out.push({ x: x0 + w * t + a * Math.sin(2 * Math.PI * t), y: SIG_BOX.base - (h * (1 - Math.cos(2 * Math.PI * t))) / 2 });
  }
  return out;
}

const ASCENDERS = new Set('bdfhklt'.split(''));

/** La firma «modelo» de una persona: su inicial grande, el apellido en cursiva y una rúbrica por debajo. */
export function signatureBase(seed: number, name: string): Stroke[] {
  const r = rng(seed ^ 0x51a7);
  const parts = name
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean);
  const first = parts[0]?.[0] ?? 'x';
  const last = (parts[parts.length - 1] ?? 'xx').replace(/[^a-z]/g, '').slice(0, 6) || 'xx';
  let x = 0;
  const main: Pt[] = [{ x: 0, y: SIG_BOX.base }];
  // Inicial: un lazo grande.
  for (const ch of [first, ...last]) {
    const cap = main.length === 1;
    const w = cap ? r.range(18, 24) : r.range(10, 16);
    const h = cap ? r.range(46, 58) : ASCENDERS.has(ch) ? r.range(30, 38) : r.range(12, 20);
    const a = cap ? r.range(9, 13) : ASCENDERS.has(ch) ? w * 0.45 : w * (0.05 + r.next() * 0.12);
    main.push(...letter(x, w, h, a, cap ? 12 : 8));
    x += w;
  }
  // Inclinación a la derecha, como casi todas las firmas.
  const slant = 0.22 + r.next() * 0.12;
  const lean = (p: Pt) => ({ x: p.x + slant * (SIG_BOX.base - p.y), y: p.y });
  const flourish: Pt[] = [];
  const x1 = x + 8;
  const x2 = -6 + r.range(0, 10);
  const dip = r.range(10, 18);
  for (let i = 0; i <= 12; i++) {
    const t = i / 12;
    flourish.push({ x: x1 + (x2 - x1) * t, y: SIG_BOX.base - 8 + (dip + 8) * Math.sin(Math.PI * Math.min(1, t * 1.1)) * (1 - t * 0.3) });
  }
  const strokes = [main.map(lean), flourish.map(lean)];
  return fitBox(strokes, 230);
}

/** Encaja las trazas en la caja, centradas, con el ancho pedido. */
function fitBox(strokes: Stroke[], width: number): Stroke[] {
  const all = strokes.flat();
  const minX = Math.min(...all.map((p) => p.x));
  const maxX = Math.max(...all.map((p) => p.x));
  const k = width / Math.max(1, maxX - minX);
  const ox = (SIG_BOX.w - width) / 2 - minX * k;
  return strokes.map((s) => s.map((p) => ({ x: p.x * k + ox, y: SIG_BOX.base + (p.y - SIG_BOX.base) * k * 0.85 })));
}

/** Centro de masas de una firma. */
export function centroid(strokes: Stroke[]): Pt {
  const all = strokes.flat();
  return { x: all.reduce((a, p) => a + p.x, 0) / all.length, y: all.reduce((a, p) => a + p.y, 0) / all.length };
}

/** Distancia media entre dos firmas (punto a punto) con los centros superpuestos: lo que se ve con el calco encima. */
export function sigDistance(a: Stroke[], b: Stroke[]): number {
  const ca = centroid(a);
  const cb = centroid(b);
  let sum = 0;
  let n = 0;
  a.forEach((s, i) =>
    s.forEach((p, j) => {
      const q = b[i]?.[j];
      if (!q) return;
      sum += Math.hypot(p.x - ca.x - (q.x - cb.x), p.y - ca.y - (q.y - cb.y));
      n++;
    }),
  );
  return n ? sum / n : Infinity;
}

/** Una firma auténtica: la misma mano, pero nunca igual (tamaño, inclinación, giro y ondulaciones suaves). */
function vary(base: Stroke[], r: Rng): Stroke[] {
  const s = 1 + (r.next() - 0.5) * 0.12;
  const k = (r.next() - 0.5) * 0.16;
  const rot = (r.next() - 0.5) * 0.07;
  const dx = (r.next() - 0.5) * 10;
  const dy = (r.next() - 0.5) * 6;
  const waves = [0, 1].map(() => ({ ax: 1.2 + r.next() * 1.4, ay: 1 + r.next() * 1.2, f: 0.16 + r.next() * 0.16, px: r.next() * 6.28, py: r.next() * 6.28 }));
  const c = centroid(base);
  let i = 0;
  return base.map((st) =>
    st.map((p) => {
      i++;
      let x = (p.x - c.x) * s + k * (SIG_BOX.base - p.y);
      let y = (p.y - c.y) * s;
      [x, y] = [x * Math.cos(rot) - y * Math.sin(rot), x * Math.sin(rot) + y * Math.cos(rot)];
      for (const w of waves) {
        x += w.ax * Math.sin(w.f * i + w.px);
        y += w.ay * Math.sin(w.f * 1.3 * i + w.py);
      }
      return { x: x + c.x + dx, y: y + c.y + dy };
    }),
  );
}

/** El calco: la plantilla punto por punto, con el temblor de quien repasa despacio. */
function trace(model: Stroke[], r: Rng): Stroke[] {
  const f = 1.9 + r.next() * 0.6;
  let i = 0;
  return model.map((st) =>
    st.map((p) => {
      i++;
      return { x: p.x + 0.55 * Math.sin(f * i) + (r.next() - 0.5) * 0.4, y: p.y + 0.55 * Math.cos(f * 1.7 * i) + (r.next() - 0.5) * 0.4 };
    }),
  );
}

/** Umbrales: por debajo, el calco coincide; por encima, son dos firmas distintas de la misma mano. */
export const TRACE_MATCH = 1.2;
export const GENUINE_MIN = 3;

export interface SignatureSet {
  exemplars: Record<string, Stroke[]>;
  questioned: Stroke[];
  /** Puntos de la traza principal donde el falsificador levantó la pluma (solo en un calco). */
  lifts: number[];
}

/** Las firmas de una tarea: las auténticas del archivo y la dudosa (calcada de una de ellas, o auténtica). */
export function signatureSet(seed: number, name: string, ids: readonly string[], traced: string | null): SignatureSet {
  const base = signatureBase(seed, name);
  const r = rng(seed ^ 0x7ace);
  const pool: Stroke[][] = [];
  // Firmas bien distintas entre sí: si dos salen casi iguales, se vuelve a firmar.
  while (pool.length < ids.length + 1) {
    const v = vary(base, r);
    if (pool.every((x) => sigDistance(x, v) >= GENUINE_MIN)) pool.push(v);
  }
  const exemplars = Object.fromEntries(ids.map((id, i) => [id, pool[i]]));
  if (traced === null) return { exemplars, questioned: pool[ids.length], lifts: [] };
  const main = base[0].length;
  const lifts = [Math.round(main * (0.3 + r.next() * 0.1)), Math.round(main * (0.62 + r.next() * 0.1))];
  return { exemplars, questioned: trace(exemplars[traced], r), lifts };
}

/** Qué ejemplar coincide con la dudosa (calco), o null si ninguno. */
export function tracedFrom(set: SignatureSet): string | null {
  const hit = Object.entries(set.exemplars).filter(([, s]) => sigDistance(s, set.questioned) < TRACE_MATCH);
  return hit.length === 1 ? hit[0][0] : null;
}

/** Trazo suave (Catmull-Rom → Bézier) para dibujar una traza en SVG. */
export function smoothPath(st: readonly Pt[]): string {
  if (st.length < 2) return '';
  const f = (n: number) => Math.round(n * 10) / 10;
  let d = `M${f(st[0].x)},${f(st[0].y)}`;
  for (let i = 0; i < st.length - 1; i++) {
    const p0 = st[Math.max(0, i - 1)];
    const p1 = st[i];
    const p2 = st[i + 1];
    const p3 = st[Math.min(st.length - 1, i + 2)];
    d += ` C${f(p1.x + (p2.x - p0.x) / 6)},${f(p1.y + (p2.y - p0.y) / 6)} ${f(p2.x - (p3.x - p1.x) / 6)},${f(p2.y - (p3.y - p1.y) / 6)} ${f(p2.x)},${f(p2.y)}`;
  }
  return d;
}

/** Las señales que se ven con la lupa en una firma dudosa. Las tres primeras son de calco; las dos últimas, de mano suelta. */
export const SIG_SIGNS = ['tremor', 'blunt', 'lifts', 'fast', 'tapered'] as const;
export type SigSign = (typeof SIG_SIGNS)[number];
export const signsOf = (forged: boolean): SigSign[] => (forged ? ['tremor', 'blunt', 'lifts'] : ['fast', 'tapered']);

// ================================================================ Luz UV y rasante

/** Posiciones de los caracteres que cambiaron (mismo largo: se reescribió encima). */
export function changedChars(from: string, to: string): number[] {
  const out: number[] = [];
  for (let i = 0; i < Math.max(from.length, to.length); i++) if (from[i] !== to[i]) out.push(i);
  return out;
}

/** Con qué luz se ve cada cosa. UV: la tinta añadida brilla y el raspado se ve oscuro. Rasante: los surcos. */
export const UV_RAKE_MIN = 65;
export const rakeVisibility = (angle: number) => Math.max(0, Math.min(1, (angle - 50) / (UV_RAKE_MIN + 10 - 50)));

// ================================================================ Puntos amarillos (MIC)

/** Rejilla de 15 columnas × 8 filas. La fila 0 es de paridad (cada columna tiene un número impar de puntos) y la
 *  columna 0, de paridad de filas. Las filas 1–7 valen 64, 32, 16, 8, 4, 2 y 1. */
export const MIC_COLS = 15;
export const MIC_ROWS = 8;
export const MIC_WEIGHTS = [64, 32, 16, 8, 4, 2, 1];
/** Qué guarda cada columna (contando la de paridad como 0). El número de serie va de dos en dos cifras. */
export const MIC_FIELD_COL = { minute: 1, hour: 4, day: 5, month: 6, year: 7, sep: 9, serial: [10, 11, 12, 13] } as const;

export interface MicData {
  minute: number;
  hour: number;
  day: number;
  month: number;
  /** Año con dos cifras. */
  year: number;
  /** Número de serie de la impresora: ocho cifras. */
  serial: string;
}

/** Valor de cada columna (1–14) a partir de los datos. */
export function micColumns(d: MicData): number[] {
  const cols = new Array<number>(MIC_COLS).fill(0);
  cols[MIC_FIELD_COL.minute] = d.minute;
  cols[MIC_FIELD_COL.hour] = d.hour;
  cols[MIC_FIELD_COL.day] = d.day;
  cols[MIC_FIELD_COL.month] = d.month;
  cols[MIC_FIELD_COL.year] = d.year;
  cols[MIC_FIELD_COL.sep] = 127;
  MIC_FIELD_COL.serial.forEach((c, i) => (cols[c] = Number(d.serial.slice(i * 2, i * 2 + 2))));
  return cols;
}

/** La rejilla de puntos (filas × columnas), con sus paridades. */
export function encodeMic(d: MicData): boolean[][] {
  const cols = micColumns(d);
  const g = Array.from({ length: MIC_ROWS }, () => new Array<boolean>(MIC_COLS).fill(false));
  for (let c = 1; c < MIC_COLS; c++) {
    MIC_WEIGHTS.forEach((w, i) => (g[i + 1][c] = (cols[c] & w) !== 0));
    const ones = MIC_WEIGHTS.filter((_, i) => g[i + 1][c]).length;
    g[0][c] = ones % 2 === 0;
  }
  for (let rr = 0; rr < MIC_ROWS; rr++) {
    const ones = g[rr].slice(1).filter(Boolean).length;
    g[rr][0] = ones % 2 === 0;
  }
  return g;
}

/** Valor de una columna leída en la rejilla. */
export const micColumnValue = (g: boolean[][], c: number) => MIC_WEIGHTS.reduce((a, w, i) => a + (g[i + 1][c] ? w : 0), 0);

/** Lee la rejilla: los datos y si las paridades cuadran. */
export function decodeMic(g: boolean[][]): MicData & { parityOk: boolean } {
  const v = (c: number) => micColumnValue(g, c);
  let parityOk = true;
  for (let c = 1; c < MIC_COLS; c++) if (g.filter((row) => row[c]).length % 2 !== 1) parityOk = false;
  for (const row of g) if (row.filter(Boolean).length % 2 !== 1) parityOk = false;
  return {
    minute: v(MIC_FIELD_COL.minute),
    hour: v(MIC_FIELD_COL.hour),
    day: v(MIC_FIELD_COL.day),
    month: v(MIC_FIELD_COL.month),
    year: v(MIC_FIELD_COL.year),
    serial: MIC_FIELD_COL.serial.map((c) => String(v(c)).padStart(2, '0')).join(''),
    parityOk,
  };
}

/** Respuesta de «puntos amarillos»: impresora y hora (minutos del día). */
export const micAnswer = (serial: string, d: Pick<MicData, 'hour' | 'minute'>) => `${serial}-${d.hour * 60 + d.minute}`;

// ================================================================ Máquina de escribir

export const TYPE_DEFECTS = ['raised', 'dropped', 'tilt', 'broken', 'faint', 'heavy'] as const;
export type TypeDefectKind = (typeof TYPE_DEFECTS)[number];
export interface TypeDefect {
  ch: string;
  kind: TypeDefectKind;
}

/** Las letras que más se repiten: un defecto en ellas se ve en cualquier carta. */
export const TYPE_LETTERS = 'eaosrnidltcu'.split('');

/** Defectos de `n` máquinas, de dos o tres cada una, de modo que dos máquinas nunca compartan el mismo defecto.
 *  `text`: la carta, para que los defectos caigan en letras que salen en ella. */
export function machineDefects(r: Rng, n: number, per: number, text?: string): TypeDefect[][] {
  const pool = text ? TYPE_LETTERS.filter((ch) => text.toLowerCase().includes(ch)) : TYPE_LETTERS;
  const used = new Set<string>();
  const out: TypeDefect[][] = [];
  for (let m = 0; m < n; m++) {
    const list: TypeDefect[] = [];
    while (list.length < per) {
      const ch = r.pick(pool);
      const kind = r.pick(TYPE_DEFECTS);
      const key = `${ch}:${kind}`;
      if (used.has(key) || list.some((d) => d.ch === ch)) continue;
      used.add(key);
      list.push({ ch, kind });
    }
    out.push(list);
  }
  return out;
}

/** El defecto de un carácter en una máquina (sin distinguir mayúsculas), si lo tiene. */
export const defectOf = (defects: readonly TypeDefect[], ch: string) => defects.find((d) => d.ch === ch.toLowerCase())?.kind ?? null;

/** Las máquinas que podrían haber escrito el texto: las que tienen todos los defectos que se ven en él. */
export function machinesMatching(text: string, seen: readonly TypeDefect[], machines: readonly { id: string; defects: readonly TypeDefect[] }[]): string[] {
  const letters = new Set(text.toLowerCase());
  return machines
    .filter((m) => m.defects.every((d) => !letters.has(d.ch) || seen.some((s) => s.ch === d.ch && s.kind === d.kind)) && seen.every((s) => m.defects.some((d) => d.ch === s.ch && d.kind === s.kind)))
    .map((m) => m.id);
}

// ================================================================ Comprobaciones

/** Errores de una tarea de documentos (para validar los casos). */
export function documentErrors(
  t:
    | { kind: 'signature'; sig: { seed: number; name: string }; exemplars: { id: string }[]; questioned: { traced: string | null }; options: { id: string }[]; answer: string }
    | { kind: 'uvdoc'; rows: { cells: string[]; altered?: { cell: number; from: string } }[]; options: { id: string }[]; answer: string }
    | { kind: 'printdots'; mic: MicData; printers: { serial: string }[]; options: { id: string }[]; answer: string }
    | { kind: 'typewriter'; doc: { lines: string[] }; machines: { id: string; defects: TypeDefect[] }[]; used: string; options: { id: string }[]; answer: string },
): string[] {
  const out: string[] = [];
  if (new Set(t.options.map((o) => o.id)).size !== t.options.length) out.push('opciones repetidas');
  if (!t.options.some((o) => o.id === t.answer)) out.push('la respuesta no está entre las opciones');
  if (t.kind === 'signature') {
    const ids = t.exemplars.map((e) => e.id);
    const set = signatureSet(t.sig.seed, t.sig.name, ids, t.questioned.traced);
    if (tracedFrom(set) !== t.questioned.traced) out.push('el calco no coincide con un solo ejemplar');
    if (t.answer !== (t.questioned.traced ? `tr-${t.questioned.traced}` : 'genuine')) out.push('la respuesta no es el ejemplar calcado');
  } else if (t.kind === 'uvdoc') {
    const alt = t.rows.filter((r) => r.altered);
    if (alt.length !== 1) out.push('tiene que haber una sola casilla retocada');
    const a = alt[0]?.altered;
    if (a) {
      const now = alt[0].cells[a.cell];
      if (!now || now.length !== a.from.length || now === a.from) out.push('el retoque tiene que cambiar caracteres sin cambiar el largo');
      if (t.answer !== `o-${a.from}`) out.push('la respuesta no es el valor original');
    }
  } else if (t.kind === 'printdots') {
    const d = decodeMic(encodeMic(t.mic));
    if (!d.parityOk || d.serial !== t.mic.serial || d.hour !== t.mic.hour || d.minute !== t.mic.minute) out.push('la rejilla no se lee igual');
    if (t.mic.hour > 23 || t.mic.minute > 59 || t.mic.month < 1 || t.mic.month > 12 || t.mic.day < 1 || t.mic.day > 31) out.push('fecha u hora imposibles');
    if (t.printers.filter((p) => p.serial === t.mic.serial).length !== 1) out.push('el número de serie no es de una sola impresora');
    if (t.answer !== micAnswer(t.mic.serial, t.mic)) out.push('la respuesta no es la impresora y la hora');
  } else {
    const m = t.machines.find((x) => x.id === t.used);
    if (!m) out.push('falta la máquina usada');
    else {
      const letter = t.doc.lines.join('\n');
      const seen = m.defects.filter((d) => letter.toLowerCase().includes(d.ch));
      if (seen.length < 2) out.push('la carta enseña menos de dos defectos');
      const match = machinesMatching(letter, seen, t.machines);
      if (match.length !== 1 || match[0] !== t.used) out.push('los defectos no señalan una sola máquina');
    }
    if (t.answer !== t.used) out.push('la respuesta no es la máquina');
  }
  return out;
}
