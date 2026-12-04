// Hora de la muerte por el método compuesto (Henssge y Madea), fase 19.
//  · Enfriamiento: el nomograma de Henssge. Con la temperatura rectal y la ambiente, la línea 1 marca un cruce; la regla
//    que va del pivote por ese cruce corta el arco del peso corregido (peso × factor de la ropa y el aire) en las horas
//    que lleva muerto, con su margen del 95 % (±2,8 h…).
//  · Signos: rigidez, livideces, reacciones supravitales y córnea. Cada uno da un intervalo según la tabla del manual.
//  · Se cruzan todos: la hora de la muerte está donde se solapan.
// Todo es puro y determinista: lo usan el generador, los casos escritos, la tarea y las pruebas.
import type { CoverId, DeathSign, DeathTimeSpec, SignKind } from './types.js';

// ---------------------------------------------------------------- Henssge

/** Temperatura del cuerpo al morir en el modelo de Henssge (°C). */
export const BODY_T0 = 37.2;

/** Constante B del modelo para un peso corregido (kg): cuanto más pesa y más abrigado, más lento se enfría. */
export function henssgeB(wCorr: number): number {
  return -1.2815 * Math.pow(wCorr, -0.625) + 0.0284;
}

/** Temperatura normalizada Q = (rectal − ambiente) ÷ (37,2 − ambiente) a las `t` horas (ambiente ≤ 23 °C). */
export function henssgeQ(t: number, wCorr: number): number {
  const B = henssgeB(wCorr);
  return 1.25 * Math.exp(B * t) - 0.25 * Math.exp(5 * B * t);
}

export const qOf = (rectal: number, ambient: number) => (rectal - ambient) / (BODY_T0 - ambient);

/** Temperatura rectal a las `t` horas. */
export function rectalAt(t: number, ambient: number, wCorr: number): number {
  return ambient + henssgeQ(t, wCorr) * (BODY_T0 - ambient);
}

/** Horas desde la muerte según el modelo (lo que se lee en el nomograma). */
export function henssgeHours(q: number, wCorr: number): number {
  if (q >= 1) return 0;
  let lo = 0;
  let hi = 120;
  for (let i = 0; i < 60; i++) {
    const mid = (lo + hi) / 2;
    if (henssgeQ(mid, wCorr) > q) lo = mid;
    else hi = mid;
  }
  return (lo + hi) / 2;
}

/** Margen del 95 % del nomograma según Q; con factor corrector distinto de 1, el que va entre paréntesis. */
export function henssgeLimit(q: number, corrected: boolean): number {
  if (q >= 0.5) return 2.8;
  if (q >= 0.3) return corrected ? 4.5 : 3.2;
  return corrected ? 7 : 4.5;
}
/** Los márgenes que se pueden elegir (anillo exterior del nomograma). */
export const LIMITS = [2.8, 3.2, 4.5, 7] as const;

/** Tabla de factores correctores: ropa y aire (cuerpo sobre suelo seco). */
export const COVERS: { id: CoverId; cf: number }[] = [
  { id: 'naked-draught', cf: 0.75 },
  { id: 'thin-draught', cf: 0.9 },
  { id: 'naked', cf: 1 },
  { id: 'thin', cf: 1.1 },
  { id: 'street', cf: 1.2 },
  { id: 'layers', cf: 1.3 },
  { id: 'coat', cf: 1.4 },
];
export const cfOf = (cover: CoverId) => COVERS.find((c) => c.id === cover)!.cf;

/** Pesos corregidos con arco en el nomograma (kg). */
export const ARC_WEIGHTS = [40, 50, 60, 70, 80, 90, 100, 110, 120, 130] as const;
export const nearestArc = (w: number) => ARC_WEIGHTS.reduce((a, b) => (Math.abs(b - w) < Math.abs(a - w) ? b : a));

export const r1 = (v: number) => Math.round(v * 10) / 10;

/** Lectura del nomograma (redondeada a la décima, como se lee en el arco) y su margen. */
export function nomogramReading(d: Pick<DeathTimeSpec, 'rectal' | 'ambient' | 'weight' | 'cover'>) {
  const cf = cfOf(d.cover);
  const wCorr = d.weight * cf;
  const q = qOf(d.rectal, d.ambient);
  const hours = r1(henssgeHours(q, wCorr));
  return { q, wCorr, hours, limit: henssgeLimit(q, cf !== 1) };
}

// ---------------------------------------------------------------- Signos (tabla del manual)

/** Intervalo de cada estado de cada signo, en horas desde la muerte (`null`: sin límite superior). */
export const SIGN_STATES: Record<SignKind, Record<string, [number, number | null]>> = {
  // Rigidez: empieza por la mandíbula entre 0,5 y 7 h; completa a partir de 2 h; se resuelve a partir de 24 h.
  rigor: { none: [0, 7], jaw: [0.5, 7], full: [2, null], resolving: [24, null] },
  // Al romper la rigidez de un codo: si vuelve a aparecer, menos de 8 h; si no, más de 2 h.
  restiff: { yes: [0, 8], no: [2, null] },
  // Livideces: aparecen entre 0,25 y 3 h, confluyen a partir de 1 h.
  livor: { none: [0, 3], spots: [0.25, 4], confluent: [1, null] },
  // Presión sobre la lividez: con el pulgar desaparece del todo hasta 20 h; solo con presión fuerte, de 10 a 36 h.
  press: { complete: [0, 20], strong: [10, 36] },
  // Martillo sobre el bíceps: fenómeno de Zsako hasta 2,5 h; rodete fuerte hasta 5 h; débil de 1,5 a 13 h.
  muscle: { zsako: [0, 2.5], strong: [0, 5], weak: [1.5, 13], none: [1.5, null] },
  // Estímulo eléctrico en el párpado (músculo orbicular): grados VI (toda la cara, el máximo) a I (solo el párpado).
  eyelid: { g6: [0, 6], g5: [2, 7], g4: [3, 8], g3: [3.5, 13], g2: [5, 16], g1: [5, 22] },
  // Colirios en la pupila: si reacciona, hasta el límite; si ya no, al menos desde el principio del intervalo.
  pupil: { 'atropine+': [0, 10], 'atropine-': [3, null], 'tropicamide+': [0, 30], 'tropicamide-': [5, null], 'noradrenaline+': [0, 46], 'noradrenaline-': [14, null] },
  // Córnea: transparente con los ojos abiertos, menos de 2 h; mancha negra en la esclerótica, más de 3 h; ojos cerrados y transparente, menos de 24 h.
  cornea: { clear: [0, 2], tache: [3, null], closed: [0, 24] },
};
export const SIGN_KINDS = Object.keys(SIGN_STATES) as SignKind[];
/** Media del grado eléctrico (h), para elegir el más probable. */
const EYELID_MEAN: Record<string, number> = { g6: 2.5, g5: 3.5, g4: 5, g3: 6, g2: 7, g1: 8 };

export const signInterval = (s: DeathSign): [number, number | null] => SIGN_STATES[s.kind][s.state];

/** El estado que se observa a las `t` horas (con un margen de un cuarto de hora a los límites). `coin` decide los empates. */
export function stateAt(kind: SignKind, t: number, coin = false): string {
  switch (kind) {
    case 'rigor':
      return t < 0.75 ? 'none' : t < 2.25 ? 'jaw' : t < 6.5 && coin ? 'jaw' : t < 24.25 ? 'full' : 'resolving';
    case 'restiff':
      return t < 5 ? 'yes' : 'no';
    case 'livor':
      return t < 0.2 ? 'none' : t < 1.25 ? 'spots' : 'confluent';
    case 'press':
      return t < 10 ? 'complete' : 'strong';
    case 'muscle':
      return t < 2 ? 'zsako' : t < 4.6 ? 'strong' : t < 12.5 ? 'weak' : 'none';
    case 'eyelid': {
      const ok = Object.entries(SIGN_STATES.eyelid).filter(([, [lo, hi]]) => t >= lo + 0.25 && t <= hi! - 0.25);
      ok.sort(([a], [b]) => Math.abs(EYELID_MEAN[a] - t) - Math.abs(EYELID_MEAN[b] - t) || (b > a ? 1 : -1));
      return ok[0]?.[0] ?? 'g1';
    }
    case 'pupil':
      return t >= 14.3 ? 'noradrenaline-' : t >= 5.3 ? 'tropicamide-' : t >= 3.3 ? 'atropine-' : 'atropine+';
    case 'cornea':
      return t < 1.75 ? 'clear' : t >= 3.3 ? 'tache' : 'closed';
  }
}

// ---------------------------------------------------------------- Ventana

export interface Window {
  /** Horas desde la muerte (mínimo y máximo). */
  lo: number;
  hi: number;
  /** Hora del reloj (minutos desde medianoche): desde y hasta. */
  from: number;
  to: number;
}

const round5 = (m: number) => Math.round(m / 5) * 5;

function toWindow(at: number, lo: number, hi: number): Window {
  return { lo, hi, from: round5(at - hi * 60), to: round5(at - lo * 60) };
}

/** Intersección de los signos (sin el nomograma). */
export function signsRange(signs: DeathSign[]): [number, number | null] {
  let lo = 0;
  let hi: number | null = null;
  for (const s of signs) {
    const [a, b] = signInterval(s);
    lo = Math.max(lo, a);
    if (b !== null) hi = hi === null ? b : Math.min(hi, b);
  }
  return [lo, hi];
}

/** La ventana del método compuesto: el nomograma (lectura ± margen) cruzado con todos los signos. */
export function deathWindow(d: DeathTimeSpec, reading = nomogramReading(d)): Window {
  const [slo, shi] = signsRange(d.signs);
  const lo = Math.max(0, reading.hours - reading.limit, slo);
  const hi = Math.min(reading.hours + reading.limit, shi ?? Infinity);
  return toWindow(d.at, r1(lo), r1(Math.max(lo, hi)));
}

/** Qué límite manda en cada extremo de la ventana ('nomogram' o el tipo de signo). */
export function windowBounds(d: DeathTimeSpec): { lo: 'nomogram' | SignKind; hi: 'nomogram' | SignKind } {
  const rd = nomogramReading(d);
  let lo: 'nomogram' | SignKind = 'nomogram';
  let hi: 'nomogram' | SignKind = 'nomogram';
  let vlo = Math.max(0, rd.hours - rd.limit);
  let vhi = rd.hours + rd.limit;
  for (const s of d.signs) {
    const [a, b] = signInterval(s);
    if (a > vlo + 1e-9) (vlo = a), (lo = s.kind);
    if (b !== null && b < vhi - 1e-9) (vhi = b), (hi = s.kind);
  }
  return { lo, hi };
}

export const windowId = (w: Pick<Window, 'from' | 'to'>) => `w${w.from}_${w.to}`;

/**
 * Las cuatro ventanas que se ofrecen, de la más temprana a la más tardía: la buena y los errores típicos
 * (solo el nomograma, sin el factor corrector o con otro, una hora antes o después).
 */
export function deathOptionWindows(d: DeathTimeSpec): Window[] {
  const ok = deathWindow(d);
  const rd = nomogramReading(d);
  const cf = cfOf(d.cover);
  const wrongCover = COVERS.find((c) => c.cf === (cf === 1 ? 1.3 : 1))!.id;
  const wrong = nomogramReading({ ...d, cover: wrongCover });
  const cands: Window[] = [
    ok,
    toWindow(d.at, r1(Math.max(0, rd.hours - rd.limit)), r1(rd.hours + rd.limit)),
    deathWindow({ ...d, cover: wrongCover }, wrong),
    toWindow(d.at, r1(Math.max(0, wrong.hours - wrong.limit)), r1(wrong.hours + wrong.limit)),
    toWindow(d.at, Math.max(0, ok.lo - 1), Math.max(0, ok.hi - 1)),
    toWindow(d.at, ok.lo + 1, ok.hi + 1),
    toWindow(d.at, ok.lo + 1.5, ok.hi + 1.5),
    toWindow(d.at, ok.lo + 2, ok.hi + 2),
  ];
  const out: Window[] = [];
  for (const w of cands) {
    if (w.to <= w.from) continue;
    if (out.every((x) => Math.max(Math.abs(x.from - w.from), Math.abs(x.to - w.to)) >= 30)) out.push(w);
    if (out.length === 4) break;
  }
  return out.sort((a, b) => a.from - b.from || a.to - b.to);
}

export const deathAnswer = (d: DeathTimeSpec) => windowId(deathWindow(d));
export const deathOptionIds = (d: DeathTimeSpec) => deathOptionWindows(d).map(windowId);

// ---------------------------------------------------------------- Generar un caso

/**
 * Datos de un cuerpo que lleva `t` horas muerto al medirlo a la hora `at`: la temperatura rectal sale del modelo y
 * cada signo, de la tabla. El peso se ajusta para que el peso corregido caiga cerca de un arco del nomograma.
 */
export function deathSpecFor(p: {
  at: number;
  t: number;
  ambient: number;
  weight: number;
  cover: CoverId;
  kinds: SignKind[];
  calc: DeathTimeSpec['calc'];
  coin?: boolean;
}): DeathTimeSpec {
  const cf = cfOf(p.cover);
  const arc = nearestArc(p.weight * cf);
  const weight = Math.round(arc / cf);
  const rectal = r1(rectalAt(p.t, p.ambient, weight * cf));
  return {
    at: p.at,
    rectal,
    ambient: p.ambient,
    weight,
    cover: p.cover,
    signs: p.kinds.map((kind) => ({ kind, state: stateAt(kind, p.t, p.coin) })),
    calc: p.calc,
  };
}

/** Comprobaciones para los casos escritos: el modelo, los signos y la ventana cuadran. */
export function deathErrors(d: DeathTimeSpec, trueMinutes?: number): string[] {
  const errs: string[] = [];
  if (d.ambient > 23) errs.push('ambiente > 23 °C: el nomograma no vale');
  if (d.rectal <= d.ambient || d.rectal > BODY_T0) errs.push('temperatura rectal fuera de rango');
  for (const s of d.signs) if (!SIGN_STATES[s.kind]?.[s.state]) errs.push(`signo desconocido ${s.kind}:${s.state}`);
  const w = deathWindow(d);
  if (w.hi - w.lo < 0.5) errs.push(`ventana demasiado estrecha (${w.lo}–${w.hi} h)`);
  if (trueMinutes !== undefined && (trueMinutes < w.from || trueMinutes > w.to)) errs.push('la hora de la muerte cae fuera de la ventana');
  if (deathOptionWindows(d).length < 3) errs.push('faltan opciones distintas');
  return errs;
}

// ---------------------------------------------------------------- Geometría del nomograma (coordenadas del SVG)

export const NOMO = {
  w: 360,
  top: 40,
  bottom: 540,
  /** Línea de referencia (horizontal) donde se cruzan las dos reglas. */
  refY: 330,
  /** Escala de la temperatura rectal (a la derecha, sube desde la línea de referencia) y de la ambiente (a la izquierda, baja). */
  trX: 330,
  taX: 30,
  kTr: 9,
  kTa: 4.5,
  trMin: 10,
  taMin: -5,
  taMax: 23,
  /** Pivote de la segunda regla y radio de los arcos de peso. */
  px: 350,
  py: 500,
  r0: 285,
  dr: 15,
  ring: 448,
} as const;

export const trY = (tr: number) => NOMO.refY - NOMO.kTr * (BODY_T0 - tr);
export const taY = (ta: number) => NOMO.refY + NOMO.kTa * (BODY_T0 - ta);
export const arcR = (w: number) => NOMO.r0 + ((w - 40) / 10) * NOMO.dr;

/** Cruce de la línea 1 (rectal–ambiente) con la línea de referencia. */
export function crossX(rectal: number, ambient: number): number {
  const a = { x: NOMO.trX, y: trY(rectal) };
  const b = { x: NOMO.taX, y: taY(ambient) };
  const f = (NOMO.refY - a.y) / (b.y - a.y);
  return a.x + (b.x - a.x) * f;
}

/** Ángulo de la regla (radianes, 0 = derecha, positivo hacia arriba) que pasa por el cruce. */
export const rulerAngle = (x: number) => Math.atan2(NOMO.py - NOMO.refY, x - NOMO.px);

/** Ángulo de la regla para un valor de Q (equivale a dibujar la línea 1 con cualquier par de temperaturas con ese Q). */
export function angleOfQ(q: number): number {
  // Con ambiente 0 °C: rectal = Q × 37,2.
  return rulerAngle(crossX(q * BODY_T0, 0));
}

/** Punto de un arco de peso en un ángulo. */
export function arcPoint(w: number, angle: number, r = arcR(w)) {
  return { x: NOMO.px + r * Math.cos(angle), y: NOMO.py - r * Math.sin(angle) };
}

/** Ángulo de la marca de `t` horas en el arco del peso `w`. */
export const tickAngle = (w: number, t: number) => angleOfQ(henssgeQ(t, w));

/** Q donde cambian los márgenes del anillo exterior. */
export const LIMIT_BANDS: { from: number; to: number; plain: number; corrected: number }[] = [
  { from: 1, to: 0.5, plain: 2.8, corrected: 2.8 },
  { from: 0.5, to: 0.3, plain: 3.2, corrected: 4.5 },
  { from: 0.3, to: 0.2, plain: 4.5, corrected: 7 },
];
