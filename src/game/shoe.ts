// Huellas de calzado (fase 25): la suela que quedó en la escena dice mucho de quien la pisó.
//  · Catálogo de suelas: el dibujo de la suela (características de clase) señala la marca y el modelo. Hay modelos de
//    la misma familia que se parecen mucho, así que hay que mirar los detalles.
//  · Talla: la longitud de la huella da la talla EU (talla ≈ 1,5 × longitud − 2).
//  · Paso: en el rastro, de un talón al siguiente del otro pie hay una distancia; la longitud del paso es ~43 % de la
//    estatura, así que estima lo que medía quien caminó.
//  · Desgaste: la suela se gasta por donde más se pisa, y ese mismo desgaste aparece en las huellas que se alejan: son
//    de un solo zapato.
// Valores orientativos y redondeados, para jugar. Todo es puro y determinista: lo usan el generador, los casos
// escritos, la tarea y las pruebas.
import type { Rng } from './rng.js';
import type { ShoeModel, ShoeSpec, ShoeWear, SoleTread } from './types.js';

/** Catálogo de modelos: dos por cada familia de dibujo, para que siempre haya uno parecido (la trampa). */
export const MODELS: Record<string, ShoeModel> = {
  trail: { id: 'trail', brand: 'Vektor', name: 'Trail X3', tread: 'chevron', variant: 0 },
  sierra: { id: 'sierra', brand: 'Senda', name: 'Sierra 2', tread: 'chevron', variant: 1 },
  classic: { id: 'classic', brand: 'Urbe', name: 'Classic 500', tread: 'waffle', variant: 0 },
  court: { id: 'court', brand: 'Pivot', name: 'Court Pro', tread: 'waffle', variant: 1 },
  city: { id: 'city', brand: 'Linea', name: 'City Walk', tread: 'bars', variant: 0 },
  pave: { id: 'pave', brand: 'Metro', name: 'Pavé', tread: 'bars', variant: 1 },
  terra: { id: 'terra', brand: 'Grip', name: 'Terra 4', tread: 'lugs', variant: 0 },
  work: { id: 'work', brand: 'Botta', name: 'Work 9', tread: 'lugs', variant: 1 },
  flow: { id: 'flow', brand: 'Hexa', name: 'Flow', tread: 'hex', variant: 0 },
  edge: { id: 'edge', brand: 'Prisma', name: 'Edge', tread: 'hex', variant: 1 },
};
export const MODEL_IDS = Object.keys(MODELS);
export const TREADS: SoleTread[] = ['chevron', 'waffle', 'bars', 'lugs', 'hex'];
export const WEARS: ShoeWear[] = ['heel-out', 'heel-in', 'forefoot', 'even'];

/** Nombre del modelo para pistas y textos (igual en todos los idiomas: marca y modelo). */
export const modelName = (id: string) => `${MODELS[id].brand} ${MODELS[id].name}`;

/** El otro modelo de la misma familia de dibujo (el que se le parece). */
export function lookalikeOf(id: string): string {
  return MODEL_IDS.find((m) => m !== id && MODELS[m].tread === MODELS[id].tread)!;
}

/** Longitud del paso respecto a la estatura (un paso, de un talón al otro). */
export const STEP_FACTOR = 0.43;

/** Talla EU por la longitud de la huella (cm). */
export const sizeFromLen = (len: number) => Math.round(1.5 * len - 2);
/** Longitud de la huella (cm, media en 0,5) para una talla EU. */
export const lenFromSize = (size: number) => Math.round(((size + 2) / 1.5) * 2) / 2;
/** Estatura (cm) por la longitud del paso. */
export const heightFromStep = (step: number) => Math.round(step / STEP_FACTOR);
/** Longitud del paso (cm) de alguien de esa estatura. */
export const stepFromHeight = (h: number) => Math.round(h * STEP_FACTOR);

/** Banda de estatura de 10 cm que contiene la estimación (como en la cámara: múltiplos de 5). */
export function heightBand(h: number): [number, number] {
  const lo = Math.floor((h - 4) / 5) * 5;
  return [lo, lo + 10];
}

export const shoeAnswer = (d: ShoeSpec) => `t${d.size}`;

/** Las cuatro tallas que se ofrecen (de menos a más), con la buena entre ellas. */
export function shoeOptionSizes(d: ShoeSpec): number[] {
  return [...new Set([d.size, d.size + 1, d.size - 1, d.size + 2, d.size - 2])]
    .filter((s) => s >= 35 && s <= 48)
    .slice(0, 4)
    .sort((a, b) => a - b);
}
export const shoeOptionIds = (d: ShoeSpec) => shoeOptionSizes(d).map((s) => `t${s}`);

/** Comprobaciones para los casos escritos y el generador. */
export function shoeErrors(d: ShoeSpec): string[] {
  const errs: string[] = [];
  if (!MODELS[d.model]) return [`modelo desconocido ${d.model}`];
  if (!d.catalog.includes(d.model)) errs.push('el modelo no está en el catálogo');
  const look = lookalikeOf(d.model);
  if (!d.catalog.includes(look)) errs.push('falta el modelo parecido en el catálogo');
  if (new Set(d.catalog).size !== d.catalog.length) errs.push('modelos repetidos en el catálogo');
  for (const m of d.catalog) if (!MODELS[m]) errs.push(`modelo ${m} fuera de catálogo`);
  // Aparte del parecido, ningún otro de la misma familia (si no, habría dos trampas).
  const sameFamily = d.catalog.filter((m) => MODELS[m].tread === MODELS[d.model].tread);
  if (sameFamily.length !== 2) errs.push('más de un modelo de la familia del bueno');
  if (sizeFromLen(d.printLen) !== d.size) errs.push(`la longitud ${d.printLen} cm no da la talla ${d.size}`);
  if (d.size < 35 || d.size > 48) errs.push(`talla ${d.size} fuera de rango`);
  const h = heightFromStep(d.step);
  if (h < 140 || h > 210) errs.push(`estatura ${h} cm fuera de rango`);
  if (!WEARS.includes(d.wear)) errs.push(`desgaste ${d.wear} desconocido`);
  if (shoeOptionSizes(d).length < 4) errs.push('faltan opciones de talla');
  if (!shoeOptionSizes(d).includes(d.size)) errs.push('la talla buena no está entre las opciones');
  return errs;
}

// ---------------------------------------------------------------- Generar

/**
 * Una huella: el modelo `model` (con su parecido en el catálogo), la talla `size` (por la longitud) y la estatura de
 * quien la dejó (por el paso). El catálogo trae el bueno, su parecido y otros modelos de familias distintas.
 */
export function shoeSpecFor(r: Rng, p: { size: number; height: number; calc: 'auto' | 'manual'; seed: number; model?: string }): ShoeSpec {
  const model = p.model ?? r.pick(MODEL_IDS);
  const look = lookalikeOf(model);
  const others = r.shuffle(MODEL_IDS.filter((m) => MODELS[m].tread !== MODELS[model].tread)).slice(0, 3);
  const catalog = r.shuffle([model, look, ...others]);
  const d: ShoeSpec = {
    seed: p.seed,
    model,
    catalog,
    printLen: lenFromSize(p.size),
    size: p.size,
    step: stepFromHeight(p.height),
    wear: r.pick(WEARS),
    calc: p.calc,
  };
  return d;
}
