// Zumbido de la red (fase 27): la corriente de casa zumba a 50 Hz (Europa) o 60 Hz (América), pero la red nunca va
// clavada: la frecuencia baila unos miliherzios arriba y abajo según cuánta gente enchufa cosas, y la operadora lo
// apunta minuto a minuto. Cualquier grabación hecha cerca de un enchufe cuela ese zumbido. Si sacas de la grabación esa
// misma curva de frecuencia y la deslizas por el registro de la noche, encaja en un solo sitio: ahí está la hora de
// verdad (y, si estuviese cortada, la curva daría un salto). Valores orientativos y redondeados, para jugar. Todo es
// puro y determinista: lo usan el generador, los casos escritos, la tarea y las pruebas.
import type { Rng } from './rng.js';
import type { EnfMark, EnfSpec } from './types.js';

/** Minutos del registro de la operadora (una muestra por minuto). */
export const LOG_MIN = 32;
/** Minutos que dura la curva sacada de la grabación. */
export const REC = 6;
/** Tope de la desviación en miliherzios (la frecuencia baila dentro de ±DEV_MAX). */
export const DEV_MAX = 55;
/** Diferencia mínima (en mHz, sumada en los REC minutos) para que un desfase cuente como claramente distinto. */
export const GAP = 48;
/** Id del momento que encaja (la hora de verdad). */
const ANSWER_ID = 'real';

/** Último minuto donde cabe la curva entera. */
export const maxOffset = () => LOG_MIN - REC;

/** Desajuste de la curva en un desfase: suma de |grabación − registro| en los REC minutos (en mHz). */
export function enfError(log: number[], rec: number[], off: number): number {
  let e = 0;
  for (let i = 0; i < rec.length; i++) e += Math.abs(rec[i] - (log[off + i] ?? 1e9));
  return e;
}
/** El desfase donde mejor encaja la curva (debería ser el único con desajuste 0). */
export function enfBestOffset(d: EnfSpec): number {
  let best = 0;
  let bestE = Infinity;
  for (let o = 0; o <= maxOffset(); o++) {
    const e = enfError(d.log, d.rec, o);
    if (e < bestE) (bestE = e), (best = o);
  }
  return best;
}

export const enfAnswer = (d: EnfSpec) => d.answer;
export const enfOptionIds = (d: EnfSpec) => d.marks.map((m) => m.id);
/** Desfase de un momento marcado (el bueno tiene off === truth). */
export const enfMarkOffset = (d: EnfSpec, id: string) => d.marks.find((m) => m.id === id)?.off ?? -1;

/** Comprobaciones para los casos escritos y el generador. */
export function enfErrors(d: EnfSpec): string[] {
  const errs: string[] = [];
  if (d.base !== 50 && d.base !== 60) errs.push(`la frecuencia de la red no es 50 ni 60 Hz (es ${d.base})`);
  if (d.log.length !== LOG_MIN) errs.push(`el registro no tiene ${LOG_MIN} minutos (tiene ${d.log.length})`);
  if (d.rec.length !== REC) errs.push(`la grabación no tiene ${REC} minutos (tiene ${d.rec.length})`);
  if (d.log.some((v) => Math.abs(v) > DEV_MAX) || d.rec.some((v) => Math.abs(v) > DEV_MAX)) errs.push('hay desviaciones fuera de rango');
  if (d.truth < 0 || d.truth > maxOffset()) errs.push('el minuto que encaja cae fuera del registro');
  // La curva es justo ese tramo del registro.
  for (let i = 0; i < REC; i++) if (d.rec[i] !== d.log[d.truth + i]) errs.push('la curva no sale de ese tramo del registro');
  if (enfError(d.log, d.rec, d.truth) !== 0) errs.push('la curva no encaja del todo en su minuto');
  // Encaja en un solo sitio: cualquier otro desfase queda claramente lejos.
  for (let o = 0; o <= maxOffset(); o++) {
    if (o === d.truth) continue;
    if (enfError(d.log, d.rec, o) < GAP) errs.push(`la curva también casi encaja en el minuto ${o}`);
  }
  // Momentos marcados: el bueno encaja, los demás son señuelos distintos.
  const real = d.marks.find((m) => m.id === d.answer);
  if (!real) errs.push('falta el momento que encaja entre los marcados');
  else if (real.off !== d.truth) errs.push('el momento bueno no apunta al minuto que encaja');
  if (d.marks.length < 3) errs.push('faltan momentos marcados');
  if (new Set(d.marks.map((m) => m.id)).size !== d.marks.length) errs.push('momentos repetidos');
  if (new Set(d.marks.map((m) => m.off)).size !== d.marks.length) errs.push('dos momentos caen en el mismo minuto');
  for (const m of d.marks) {
    if (m.off < 0 || m.off > maxOffset()) errs.push(`el momento ${m.id} cae fuera del registro`);
    if (m.id !== d.answer && enfError(d.log, d.rec, m.off) < GAP) errs.push(`el señuelo ${m.id} encaja demasiado`);
  }
  return errs;
}

// ---------------------------------------------------------------- Generar

/** Registro de la operadora: un paseo aleatorio dentro de ±DEV_MAX (en mHz), con bastante relieve. */
function walk(r: Rng): number[] {
  const log: number[] = [];
  let v = r.range(-20, 20);
  for (let i = 0; i < LOG_MIN; i++) {
    log.push(v);
    v += r.range(-17, 17);
    if (v > DEV_MAX) v = DEV_MAX - r.range(0, 10);
    if (v < -DEV_MAX) v = -DEV_MAX + r.range(0, 10);
  }
  return log;
}

/** Amplitud de la curva (máx − mín): si es muy plana, encajaría en varios sitios. */
const spread = (a: number[]) => Math.max(...a) - Math.min(...a);

/**
 * Un registro de la red y una curva sacada de la grabación que encaja en un solo minuto, con unos momentos marcados de
 * los que solo uno cae en ese minuto. Los señuelos quedan claramente lejos (desajuste ≥ GAP), para que el enganche sea
 * único. La curva tiene relieve suficiente (no es una recta), así no casa por casualidad en un tramo plano.
 */
export function enfSpecFor(r: Rng, p: { seed: number; calc: 'auto' | 'manual'; base?: 50 | 60; decoys?: number }): EnfSpec {
  const base = p.base ?? (r.bool(0.75) ? 50 : 60);
  const nDecoys = p.decoys ?? 3;
  for (let tries = 0; tries < 700; tries++) {
    const log = walk(r);
    const truth = r.range(0, maxOffset());
    const rec = log.slice(truth, truth + REC);
    if (spread(rec) < 38) continue; // la curva tiene que tener relieve para engancharse sin ambigüedad.
    // Único: cualquier otro desfase queda lejos.
    let unique = true;
    for (let o = 0; o <= maxOffset() && unique; o++) if (o !== truth && enfError(log, rec, o) < GAP) unique = false;
    if (!unique) continue;

    // Momentos marcados: el bueno (encaja) y señuelos repartidos, separados entre sí.
    const offs = [truth];
    let guard = 0;
    while (offs.length < nDecoys + 1 && guard++ < 400) {
      const o = r.range(0, maxOffset());
      if (offs.some((q) => Math.abs(q - o) < 3)) continue;
      offs.push(o);
    }
    if (offs.length < nDecoys + 1) continue;
    const marks: EnfMark[] = r.shuffle(offs).map((o, i) => ({ id: o === truth ? ANSWER_ID : `m${i}`, off: o }));

    const spec: EnfSpec = { seed: p.seed, base, log, rec, truth, marks, answer: ANSWER_ID, calc: p.calc };
    if (enfErrors(spec).length === 0) return spec;
  }
  // Salida segura (no debería llegar aquí): una rampa suave con una «firma» de picos en el minuto que encaja. La firma
  // zigzaguea de un extremo a otro, así que ningún otro tramo se le parece (enganche único garantizado).
  const log = Array.from({ length: LOG_MIN }, (_, i) => Math.round(-18 + (36 * i) / (LOG_MIN - 1)));
  const truth = Math.floor(maxOffset() / 2);
  const sig = [DEV_MAX, -DEV_MAX, DEV_MAX - 6, -(DEV_MAX - 8), DEV_MAX - 3, -(DEV_MAX - 5)];
  for (let i = 0; i < REC; i++) log[truth + i] = sig[i];
  const rec = log.slice(truth, truth + REC);
  const offs = [truth, ...[1, 5, 9, 19, 24].filter((o) => Math.abs(o - truth) >= 3)].slice(0, nDecoys + 1);
  const marks: EnfMark[] = offs.map((o, i) => ({ id: o === truth ? ANSWER_ID : `m${i}`, off: o }));
  return { seed: p.seed, base, log, rec, truth, marks, answer: ANSWER_ID, calc: p.calc };
}
