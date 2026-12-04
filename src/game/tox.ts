// Toxicología (fase 24): lo que había en la sangre de la víctima, cuánto y desde cuándo.
//  · Cromatograma: cada sustancia sale de la columna a su tiempo de retención (minutos). Se identifica cada pico con
//    la tabla de referencia (hay sustancias con tiempos muy parecidos) y se busca la que no cuadra con su vida normal.
//  · Calibración: el área del pico entre la del patrón interno da un cociente; la recta de calibrado (hecha con
//    patrones de concentración conocida) lo pasa a mg/L.
//  · Semivida: tras la muerte el cuerpo deja de eliminar la sustancia, así que lo medido es lo que había al morir.
//    Desde la dosis inicial, cada semivida la concentración se queda en la mitad: contando mitades se sabe cuánto
//    antes de morir la tomó. Y los umbrales dicen si era una dosis terapéutica, tóxica o letal.
// Valores orientativos y redondeados, para jugar. Todo es puro y determinista.
import type { Rng } from './rng.js';
import type { ToxLevel, ToxSpec, ToxSubstance } from './types.js';

export interface SubstanceData {
  id: ToxSubstance;
  /** Tiempo de retención (min). */
  rt: number;
  /** Semivida (h) y umbrales (mg/L) de las que se buscan; las de la vida diaria no los llevan. */
  half?: number;
  toxic?: number;
  lethal?: number;
}

export const SUBSTANCES: Record<ToxSubstance, SubstanceData> = {
  // Vida diaria y medicinas corrientes
  nicotine: { id: 'nicotine', rt: 3.41 },
  caffeine: { id: 'caffeine', rt: 4.12 },
  paracetamol: { id: 'paracetamol', rt: 4.87 },
  ibuprofen: { id: 'ibuprofen', rt: 5.63 },
  omeprazole: { id: 'omeprazole', rt: 8.05 },
  // Sedantes y venenos que se buscan
  ghb: { id: 'ghb', rt: 2.95, half: 0.5, toxic: 80, lethal: 300 },
  zolpidem: { id: 'zolpidem', rt: 6.84, half: 2.5, toxic: 0.5, lethal: 2 },
  midazolam: { id: 'midazolam', rt: 7.21, half: 2, toxic: 1, lethal: 4 },
  zopiclone: { id: 'zopiclone', rt: 7.66, half: 5, toxic: 0.15, lethal: 0.6 },
  // Parecidas en la tabla (no salen en la sangre): obligan a leer bien el tiempo
  gbl: { id: 'gbl', rt: 3.08, half: 0.5, toxic: 80, lethal: 300 },
  zaleplon: { id: 'zaleplon', rt: 6.97, half: 1, toxic: 0.3, lethal: 1.5 },
  alprazolam: { id: 'alprazolam', rt: 7.3, half: 12, toxic: 0.1, lethal: 0.4 },
  clonazepam: { id: 'clonazepam', rt: 7.54, half: 30, toxic: 0.08, lethal: 0.3 },
};

export const TARGETS: ToxSubstance[] = ['ghb', 'zolpidem', 'midazolam', 'zopiclone'];
export const USUAL: ToxSubstance[] = ['nicotine', 'caffeine', 'paracetamol', 'ibuprofen', 'omeprazole'];
/** La parecida de cada una en la tabla de referencia. */
export const LOOKALIKE: Partial<Record<ToxSubstance, ToxSubstance>> = { ghb: 'gbl', zolpidem: 'zaleplon', midazolam: 'alprazolam', zopiclone: 'clonazepam' };
/** Tiempo del patrón interno (min). */
export const IS_RT = 8.6;
/** Tolerancia al identificar un pico por su tiempo (min). */
export const RT_TOL = 0.03;

const r3 = (v: number) => Math.round(v * 1000) / 1000;

/** La sustancia de la tabla que corresponde a un tiempo de retención (o null). */
export function identify(rt: number, library: ToxSubstance[]): ToxSubstance | null {
  return library.find((x) => Math.abs(SUBSTANCES[x].rt - rt) <= RT_TOL) ?? null;
}

/** Cociente de áreas del pico buscado con el patrón interno. */
export function areaRatio(d: ToxSpec): number {
  const t = d.peaks.find((p) => p.sub === d.target)!;
  const is = d.peaks.find((p) => p.sub === 'is')!;
  return r3(t.area / is.area);
}

/** Concentración (mg/L) con la recta de calibrado: cociente = m · c + b. */
export function concentration(d: ToxSpec): number {
  return r3((areaRatio(d) - d.calib.b) / d.calib.m);
}

/** Nivel según los umbrales de la sustancia. */
export function levelOf(sub: ToxSubstance, c: number): ToxLevel {
  const s = SUBSTANCES[sub];
  return c >= s.lethal! ? 'lethal' : c >= s.toxic! ? 'toxic' : 'therapeutic';
}

/** Semividas desde la dosis inicial hasta lo medido (entero). */
export const halvings = (d: ToxSpec) => Math.round(Math.log2(d.c0 / concentration(d)));

/** Minutos entre la toma y la muerte. */
export const toxDelta = (d: ToxSpec) => Math.round(halvings(d) * SUBSTANCES[d.target].half! * 60);

export const toxAnswer = (d: ToxSpec) => `h${toxDelta(d)}`;

/** Las opciones (cuatro, de menos a más horas): una semivida de menos o de más, o dos de más. */
export function toxOptionMinutes(d: ToxSpec): number[] {
  const k = halvings(d);
  const half = SUBSTANCES[d.target].half!;
  return [k, k + 1, k - 1, k + 2, k + 3]
    .filter((x) => x > 0)
    .slice(0, 4)
    .map((x) => Math.round(x * half * 60))
    .sort((a, b) => a - b);
}
export const toxOptionIds = (d: ToxSpec) => toxOptionMinutes(d).map((m) => `h${m}`);

/** Comprobaciones para los casos escritos y el generador. */
export function toxErrors(d: ToxSpec): string[] {
  const errs: string[] = [];
  const s = SUBSTANCES[d.target];
  if (!s?.half) return [`sustancia buscada desconocida ${d.target}`];
  if (!d.peaks.some((p) => p.sub === 'is')) errs.push('sin patrón interno');
  if (!d.peaks.some((p) => p.sub === d.target)) errs.push('la sustancia no sale en el cromatograma');
  for (const p of d.peaks) {
    if (p.sub === 'is') continue;
    if (!d.library.includes(p.sub)) errs.push(`${p.sub} no está en la tabla de referencia`);
    if (Math.abs(p.rt - SUBSTANCES[p.sub].rt) > 0.005) errs.push(`${p.sub} fuera de su tiempo`);
    if (p.sub !== d.target && !d.usual.includes(p.sub)) errs.push(`${p.sub} no está en la ficha y no es la buscada`);
  }
  if (d.usual.includes(d.target)) errs.push('la buscada está en la ficha médica');
  const sorted = [...d.peaks].sort((a, b) => a.rt - b.rt);
  for (let i = 1; i < sorted.length; i++) if (sorted[i].rt - sorted[i - 1].rt < 0.3) errs.push('dos picos demasiado juntos');
  const c = concentration(d);
  if (!(c > 0)) errs.push('concentración no positiva');
  const exact = Math.log2(d.c0 / c);
  if (Math.abs(exact - Math.round(exact)) > 0.05) errs.push(`la dosis inicial no da semividas enteras (${exact.toFixed(2)})`);
  if (halvings(d) < 1) errs.push('menos de una semivida');
  if (c > d.calib.x[d.calib.x.length - 1]) errs.push('la concentración se sale de la recta de calibrado');
  if (levelOf(d.target, c) !== d.level) errs.push(`nivel ${levelOf(d.target, c)} en vez de ${d.level}`);
  if (toxOptionIds(d).length < 4) errs.push('faltan opciones');
  return errs;
}

// ---------------------------------------------------------------- Generar

/** Número «redondo» de dos cifras significativas en [lo, hi]. */
function nice(r: Rng, lo: number, hi: number): number {
  const mag = 10 ** Math.floor(Math.log10(lo));
  const step = mag / 10;
  const a = Math.ceil(lo / step);
  const b = Math.floor(hi / step);
  return r3(r.range(a, Math.max(a, b)) * step);
}

/**
 * Un análisis: la sustancia `target` en dosis `level`, tomada `k` semividas antes de morir. Lo usual de la víctima
 * sale en el cromatograma con el patrón interno; la tabla de referencia trae además la parecida y alguna más.
 */
export function toxSpecFor(r: Rng, p: { target: ToxSubstance; level: ToxLevel; k: number; usual: ToxSubstance[]; calc: 'auto' | 'manual'; seed: number }): ToxSpec {
  const s = SUBSTANCES[p.target];
  for (let tries = 0; ; tries++) {
    const lo = p.level === 'lethal' ? s.lethal! * 1.1 : p.level === 'toxic' ? s.toxic! * 1.15 : s.toxic! * 0.3;
    const hi = p.level === 'lethal' ? s.lethal! * 2 : p.level === 'toxic' ? s.lethal! * 0.75 : s.toxic! * 0.8;
    const c = nice(r, lo, hi);
    const top = nice(r, c * 1.3, c * 1.9);
    const x = [0.2, 0.4, 0.6, 0.8, 1].map((f) => r3(top * f));
    const m = r3(r.range(160, 240) / 100 / top);
    const b = r.range(1, 4) / 100;
    const isArea = r.range(4800, 6200) * 10;
    const area = Math.round((m * c + b) * isArea);
    const peaks: ToxSpec['peaks'] = [
      { sub: 'is', rt: IS_RT, area: isArea },
      { sub: p.target, rt: SUBSTANCES[p.target].rt, area },
      ...p.usual.map((u) => ({ sub: u, rt: SUBSTANCES[u].rt, area: r.range(900, 5200) * 10 })),
    ];
    const extra = r.shuffle(TARGETS.filter((t) => t !== p.target)).slice(0, 1);
    const library = r.shuffle([...new Set([p.target, LOOKALIKE[p.target]!, ...p.usual, ...extra, ...r.shuffle(USUAL).slice(0, 2)])]);
    const d: ToxSpec = { seed: p.seed, target: p.target, peaks: peaks.sort((a, b2) => a.rt - b2.rt), library, usual: p.usual, calib: { x, m, b }, c0: 0, level: p.level, calc: p.calc };
    d.c0 = r3(concentration(d) * 2 ** p.k);
    if (!toxErrors(d).length || tries > 20) return d;
  }
}
