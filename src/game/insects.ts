// Entomología forense (fase 23): las moscas llegan al cuerpo en cuanto muere y sus larvas crecen al ritmo de la
// temperatura. Cada especie necesita una cantidad fija de calor para llegar a cada fase, medida en grados-hora
// acumulados (ADH): cada hora suma lo que la temperatura pasa del umbral de la especie (por debajo, no crece).
//  · La muestra más vieja (la fase más avanzada; en el tercer estadio, la larva más larga) dice cuántos grados-hora
//    han pasado desde la puesta.
//  · Con las temperaturas de la estación (corregidas al lugar) se suman los grados-hora hacia atrás, en bloques de
//    6 h, desde que se recogieron las muestras. El bloque en que la suma llega a lo necesario es el de la puesta: el
//    cuerpo ya estaba ahí, muerto, como tarde entonces (intervalo post mortem mínimo).
// Todo es puro y determinista: lo usan el generador, los casos escritos, la tarea y las pruebas.
import type { CaseDate, FlySpecies, FlyStage, InsectSpec, InsectSpecimen } from './types.js';
import type { Rng } from './rng.js';

export const STAGES: FlyStage[] = ['egg', 'l1', 'l2', 'l3', 'post', 'pupa'];
export const BLOCK = 6;

export interface SpeciesData {
  id: FlySpecies;
  /** Umbral de desarrollo (°C): por debajo, la larva no crece. */
  base: number;
  /** Grados-hora desde la puesta hasta el principio de cada fase (la mosca de la carne no pone huevos: deja larvas). */
  adh: Partial<Record<FlyStage, number>>;
  /** Longitud de la larva de tercer estadio al empezar y al dejar de comer (mm). */
  l3: [number, number];
  /** Cómo es la mosca adulta (para la clave): brillo metálico, color y bandas oscuras en el abdomen. */
  look: { metallic: boolean; color: 'blue' | 'green' | 'grey'; bands: boolean };
}

/** Datos de desarrollo (redondeados, del orden de los publicados para cada especie). */
export const SPECIES: Record<FlySpecies, SpeciesData> = {
  calliphora: { id: 'calliphora', base: 2, adh: { egg: 0, l1: 400, l2: 1000, l3: 1800, post: 4000, pupa: 5000 }, l3: [8, 17], look: { metallic: true, color: 'blue', bands: false } },
  lucilia: { id: 'lucilia', base: 9, adh: { egg: 0, l1: 230, l2: 500, l3: 850, post: 1900, pupa: 2400 }, l3: [7, 15], look: { metallic: true, color: 'green', bands: false } },
  chrysomya: { id: 'chrysomya', base: 10, adh: { egg: 0, l1: 200, l2: 420, l3: 720, post: 1600, pupa: 2100 }, l3: [7, 15], look: { metallic: true, color: 'green', bands: true } },
  sarcophaga: { id: 'sarcophaga', base: 8, adh: { l1: 0, l2: 350, l3: 800, post: 2000, pupa: 2600 }, l3: [9, 19], look: { metallic: false, color: 'grey', bands: false } },
};
export const SPECIES_IDS = Object.keys(SPECIES) as FlySpecies[];

/** Clave de la mosca adulta, pregunta a pregunta: brillo metálico → color → bandas. Devuelve las preguntas que hacen
 *  falta para llegar a la especie, con la respuesta buena de cada una. */
export type KeyStep = { q: 'metallic'; a: boolean } | { q: 'color'; a: 'blue' | 'green' } | { q: 'bands'; a: boolean };
export function keyPath(sp: FlySpecies): KeyStep[] {
  const l = SPECIES[sp].look;
  if (!l.metallic) return [{ q: 'metallic', a: false }];
  if (l.color === 'blue') return [{ q: 'metallic', a: true }, { q: 'color', a: 'blue' }];
  return [{ q: 'metallic', a: true }, { q: 'color', a: 'green' }, { q: 'bands', a: l.bands }];
}

/** Ranuras de los espiráculos traseros: una en el primer estadio, dos en el segundo y tres en el tercero. */
export const slitsOf = (st: FlyStage) => (st === 'l1' ? 1 : st === 'l2' ? 2 : st === 'l3' || st === 'post' ? 3 : 0);

// ---------------------------------------------------------------- Grados-hora de una muestra

const r10 = (v: number) => Math.round(v / 10) * 10;

/** Tabla del tercer estadio: grados-hora según la longitud, milímetro a milímetro. */
export function l3Table(sp: FlySpecies): { mm: number; adh: number }[] {
  const d = SPECIES[sp];
  const [a, b] = d.l3;
  const out = [];
  for (let mm = a; mm <= b; mm++) out.push({ mm, adh: r10(d.adh.l3! + ((mm - a) / (b - a)) * (d.adh.post! - d.adh.l3!)) });
  return out;
}

/** Grados-hora que necesita una muestra (lo mínimo: el principio de su fase; en el tercer estadio, por la longitud). */
export function specimenAdh(sp: FlySpecies, x: Pick<InsectSpecimen, 'stage' | 'mm'>): number {
  if (x.stage === 'l3') return l3Table(sp).find((r) => r.mm === x.mm)?.adh ?? NaN;
  return SPECIES[sp].adh[x.stage] ?? NaN;
}

/** Orden de desarrollo de una muestra (fase y, dentro del tercer estadio, longitud). */
const age = (x: Pick<InsectSpecimen, 'stage' | 'mm'>) => STAGES.indexOf(x.stage) * 100 + (x.stage === 'l3' ? x.mm : 0);

/** La muestra más vieja: la que manda. */
export function oldest(specimens: InsectSpecimen[]): InsectSpecimen {
  return specimens.reduce((a, b) => (age(b) > age(a) ? b : a));
}

// ---------------------------------------------------------------- Temperaturas y bloques

/** Temperatura del lugar en un bloque: la de la estación más la corrección. */
export const sceneTemp = (d: Pick<InsectSpec, 'temps' | 'offset'>, k: number) => d.temps[k] + d.offset;

/** Grados-hora de un bloque de 6 h (lo que pasa del umbral; nunca negativo). */
export const blockAdh = (t: number, base: number) => Math.max(0, t - base) * BLOCK;

/** Grados-hora acumulados hacia atrás: el elemento k suma los bloques 0..k. */
export function cumulative(d: Pick<InsectSpec, 'temps' | 'offset'>, base: number, opts: { noBase?: boolean; noOffset?: boolean } = {}): number[] {
  const out: number[] = [];
  let acc = 0;
  for (let k = 0; k < d.temps.length; k++) {
    const t = opts.noOffset ? d.temps[k] : sceneTemp(d, k);
    acc += opts.noBase ? Math.max(0, t) * BLOCK : blockAdh(t, base);
    out.push(Math.round(acc * 10) / 10);
  }
  return out;
}

/** Bloque (contando hacia atrás desde 0) en que la suma llega a `need`; -1 si la tabla no llega. */
export function blockFor(cum: number[], need: number): number {
  return cum.findIndex((c) => c >= need - 1e-9);
}

/** Minuto de inicio del bloque k (respecto a la medianoche del día de la recogida; negativo, días antes). */
export const blockStart = (d: Pick<InsectSpec, 'at'>, k: number) => d.at - (k + 1) * BLOCK * 60;

export const blockId = (min: number) => `o${min}`;

/** El bloque de la puesta según los datos (la muestra más vieja de la especie buena). */
export function insectBlock(d: InsectSpec): number {
  return blockFor(cumulative(d, SPECIES[d.species].base), specimenAdh(d.species, oldest(d.specimens)));
}

export const insectAnswer = (d: InsectSpec) => blockId(blockStart(d, insectBlock(d)));

/** La especie con la que se confunde cada una si se falla una pregunta de la clave. */
const CONFUSED: Record<FlySpecies, FlySpecies> = { calliphora: 'lucilia', lucilia: 'chrysomya', chrysomya: 'lucilia', sarcophaga: 'calliphora' };

/** Lo que sale con los fallos típicos: sin restar el umbral, otra especie, sin la corrección del lugar, la larva más
 *  larga en vez de la pupa, o un bloque de más o de menos. */
export function insectTrapBlocks(d: InsectSpec): number[] {
  const sp = SPECIES[d.species];
  const old = oldest(d.specimens);
  const need = specimenAdh(d.species, old);
  const right = insectBlock(d);
  const out = [blockFor(cumulative(d, sp.base, { noBase: true }), need)];
  const other = CONFUSED[d.species];
  const otherNeed = specimenAdh(other, old);
  if (!Number.isNaN(otherNeed)) out.push(blockFor(cumulative(d, SPECIES[other].base), otherNeed));
  if (d.offset) out.push(blockFor(cumulative(d, sp.base, { noOffset: true }), need));
  const larvae = d.specimens.filter((x) => x.stage === 'l3');
  if (old.stage === 'pupa' && larvae.length) out.push(blockFor(cumulative(d, sp.base), specimenAdh(d.species, oldest(larvae))));
  out.push(right + 1, right - 1, right + 2);
  return out;
}

/** Los bloques que se ofrecen (cuatro, del más antiguo al más reciente), con el bueno entre ellos. */
export function insectOptionBlocks(d: InsectSpec): number[] {
  const right = insectBlock(d);
  const out = [right];
  for (const k of insectTrapBlocks(d)) {
    if (k < 0 || k >= d.temps.length || out.includes(k)) continue;
    out.push(k);
    if (out.length === 4) break;
  }
  return out.sort((a, b) => b - a);
}
export const insectOptionIds = (d: InsectSpec) => insectOptionBlocks(d).map((k) => blockId(blockStart(d, k)));

/** Comprobaciones para los casos escritos y el generador. */
export function insectErrors(d: InsectSpec): string[] {
  const errs: string[] = [];
  const sp = SPECIES[d.species];
  if (!sp) return [`especie desconocida ${d.species}`];
  if (d.at % (BLOCK * 60) !== 0) errs.push('la recogida no cae en el límite de un bloque de 6 h');
  if (!d.specimens.length) errs.push('sin muestras');
  for (const x of d.specimens) {
    if (sp.adh[x.stage] === undefined) errs.push(`fase ${x.stage} imposible en ${d.species}`);
    if (x.stage === 'l3' && (x.mm < sp.l3[0] || x.mm > sp.l3[1])) errs.push(`larva ${x.id} fuera de la tabla (${x.mm} mm)`);
  }
  const old = d.specimens.length ? oldest(d.specimens) : null;
  if (old && d.specimens.some((x) => x !== old && age(x) === age(old))) errs.push('dos muestras empatadas como la más vieja');
  const k = insectBlock(d);
  if (k < 0) errs.push('las temperaturas no llegan a los grados-hora de la muestra');
  if (k >= 0 && k === d.temps.length - 1) errs.push('la puesta cae en el último bloque: faltan temperaturas');
  if (insectOptionBlocks(d).length < 3) errs.push('faltan opciones distintas');
  return errs;
}

// ---------------------------------------------------------------- Generar

/** Temperaturas de la estación por bloques hacia atrás desde `at`: frescas de madrugada, templadas de día. */
export function stationTemps(r: Rng, at: number, blocks: number, mean: number): number[] {
  const shape = [-4, 1, 4, 0]; // 00–06, 06–12, 12–18, 18–24
  const out: number[] = [];
  let drift = 0;
  for (let k = 0; k < blocks; k++) {
    const start = (((at - (k + 1) * BLOCK * 60) % 1440) + 1440) % 1440;
    if (start === 0) drift += r.range(-2, 2);
    out.push(Math.round(mean + drift + shape[start / 360] + r.range(-1, 1)));
  }
  return out;
}

/**
 * Muestras para que la puesta caiga en el bloque `k`: la más vieja necesita los grados-hora de ese bloque.
 * Prefiere una larva de tercer estadio (la longitud da precisión); si el bloque queda fuera de su tabla, la fase
 * que encaje (prepupa o pupa). Añade muestras más jóvenes y, si `pupae`, unas pupas debajo del cuerpo.
 */
export function specimensFor(r: Rng, sp: FlySpecies, cum: number[], k: number, pupae: boolean): InsectSpecimen[] | null {
  const lo = k === 0 ? 0 : cum[k - 1];
  const hi = cum[k];
  const fits = (adh: number) => adh > lo + 1e-9 && adh <= hi + 1e-9;
  const table = l3Table(sp);
  const d = SPECIES[sp];
  let old: InsectSpecimen | null = null;
  if (pupae) {
    if (fits(d.adh.pupa!)) old = { id: 'm1', stage: 'pupa', mm: 9, where: 'under' };
  } else {
    const row = r.shuffle(table.filter((x) => fits(x.adh)))[0];
    if (row) old = { id: 'm1', stage: 'l3', mm: row.mm, where: 'body' };
    else if (fits(d.adh.post!)) old = { id: 'm1', stage: 'post', mm: d.l3[1] - 1, where: 'floor' };
  }
  if (!old) return null;
  const young: InsectSpecimen[] = [];
  const firstL3 = d.l3[0];
  if (pupae) {
    // La trampa: larvas grandes en el cuerpo, más jóvenes que las pupas.
    young.push({ id: 'm2', stage: 'l3', mm: r.range(firstL3 + 2, d.l3[1] - 1), where: 'body' });
  } else if (old.stage === 'l3' && old.mm > firstL3 + 1) {
    young.push({ id: 'm2', stage: 'l3', mm: r.range(firstL3, old.mm - 2), where: 'clothes' });
  }
  young.push({ id: `m${young.length + 2}`, stage: r.pick(['l1', 'l2'] as FlyStage[]), mm: r.range(2, 6), where: 'body' });
  return r.shuffle([old, ...young]).map((x, i) => ({ ...x, id: `m${i + 1}` }));
}

/** Etiqueta del día de un bloque: el día de la recogida menos los días que haga falta. */
export function blockDate(date: CaseDate, min: number): CaseDate {
  const day = Math.floor(min / 1440);
  const t = new Date(Date.UTC(date.y, date.m - 1, date.d) + day * 86_400_000);
  return { y: t.getUTCFullYear(), m: t.getUTCMonth() + 1, d: t.getUTCDate() };
}
