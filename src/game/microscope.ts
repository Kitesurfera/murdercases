// Microscopio de comparación (fase 34): la bala sacada del cuerpo (dubitada) frente a las balas de prueba disparadas
// en el laboratorio con las armas requisadas. Dos niveles de comparación, como en un laboratorio de balística:
//  · Clase: el cañón tiene un número de estrías y un sentido de giro (a la derecha o a la izquierda). Se ven en la base
//    de la bala (las muescas de los campos) y en la inclinación de las marcas. Un arma de otra clase queda fuera.
//  · Marcas finas: cada cañón graba en la bala unas estrías finas propias (sus imperfecciones). En el microscopio se ven
//    las dos balas a la vez, partidas por una raya; se rueda la de prueba hasta que las marcas sigan de un lado al otro.
//    Solo la bala del arma buena se alinea, y solo en un giro.
// En manual la bala dubitada viene deformada por el impacto en un tramo (ahí no hay marcas) y hay que descartar la clase
// a ojo; en automático la app tacha las armas de otra clase y mide la concordancia. Todo es puro y determinista.
import type { Rng } from './rng.js';
import type { GunRef, MicroSpec } from './types.js';

/** Catálogo de armas (todas de 9 mm, para que el calibre no las descarte): número de estrías y sentido del giro. */
export const GUNS: Record<string, { name: string; lands: number; twist: 'R' | 'L' }> = {
  brenner: { name: 'Brenner P9', lands: 6, twist: 'R' },
  orsa: { name: 'Orsa M7', lands: 6, twist: 'R' },
  kessler: { name: 'Kessler K5', lands: 5, twist: 'R' },
  corvo: { name: 'Corvo 96', lands: 6, twist: 'L' },
  vigo: { name: 'Vigo S8', lands: 8, twist: 'R' },
};
export const GUN_IDS = Object.keys(GUNS);

/** Grados de bala que se ven a la vez en el microscopio (de arriba abajo). */
export const WINDOW = 100;
/** Dos marcas cuentan como la misma si caen en el mismo grado y tienen el mismo grosor (los giros van de grado en grado). */
const TOL = 0;

const mod = (a: number) => ((a % 360) + 360) % 360;
/** Distancia angular más corta entre dos giros. */
export const angDist = (a: number, b: number) => {
  const d = Math.abs(mod(a) - mod(b));
  return Math.min(d, 360 - d);
};

export const gunClass = (g: Pick<GunRef, 'model'>) => GUNS[g.model];
export const sameClass = (a: Pick<GunRef, 'model'>, b: Pick<GunRef, 'model'>) =>
  GUNS[a.model].lands === GUNS[b.model].lands && GUNS[a.model].twist === GUNS[b.model].twist;
export const matchGun = (d: MicroSpec) => d.guns.find((g) => g.id === d.match)!;

const damaged = (d: MicroSpec, y: number) => d.damage.some(([a, b]) => y >= a && y <= b);

/** Grosor de una marca (1 fina, 2 media, 3 gruesa): sale del cañón (su `phase`) y del sitio, así que la bala dubitada
 *  y la de prueba del arma buena lo comparten marca a marca. */
export const markWeight = (g: Pick<GunRef, 'phase'>, m: number) => ((m * 7 + g.phase * 13 + ((m * m) >> 3)) % 3) + 1;

/** Una marca en la ventana: dónde cae (grados desde arriba) y su grosor. */
export interface Stria {
  y: number;
  w: number;
}

/** Marcas de la bala dubitada en la ventana visible (grados desde arriba, 0–WINDOW), sin las del tramo deformado. */
export function evidenceMarks(d: MicroSpec): Stria[] {
  const g = matchGun(d);
  return g.marks
    .map((m) => ({ y: mod(m - d.offset), w: markWeight(g, m) }))
    .filter((x) => x.y < WINDOW && !damaged(d, x.y))
    .sort((a, b) => a.y - b.y);
}

/** Marcas de una bala de prueba rodada `roll` grados, en la ventana visible. */
export function testMarks(g: GunRef, roll: number): Stria[] {
  return g.marks
    .map((m) => ({ y: mod(m - roll), w: markWeight(g, m) }))
    .filter((x) => x.y < WINDOW)
    .sort((a, b) => a.y - b.y);
}

/** Campos (las bandas anchas de las estrías del cañón) en la ventana: su centro, en grados desde arriba. */
export function landCentres(g: GunRef, roll: number): number[] {
  const { lands } = GUNS[g.model];
  const out: number[] = [];
  for (let k = 0; k < lands; k++) {
    const y = mod(g.phase + (k * 360) / lands - roll);
    if (y < WINDOW + 8 || y > 352) out.push(y > 352 ? y - 360 : y);
  }
  return out.sort((a, b) => a - b);
}

/**
 * Concordancia (0–1) entre la bala dubitada y la de prueba de `gunId` rodada `roll`: cuántas marcas casan, sobre todas
 * las que se ven a los dos lados (las de prueba que caen en el tramo deformado no cuentan). 1 = alineadas del todo.
 */
export function microScore(d: MicroSpec, gunId: string, roll: number): number {
  const g = d.guns.find((x) => x.id === gunId);
  if (!g) return 0;
  const ev = evidenceMarks(d);
  const te = testMarks(g, roll).filter((x) => !damaged(d, x.y));
  if (!ev.length || !te.length) return 0;
  let hit = 0;
  const used = new Set<number>();
  for (const e of ev) {
    const j = te.findIndex((t, i) => !used.has(i) && t.w === e.w && Math.abs(t.y - e.y) <= TOL + 1e-9);
    if (j >= 0) {
      used.add(j);
      hit++;
    }
  }
  return (2 * hit) / (ev.length + te.length);
}

/** Si la bala de prueba está alineada (arma buena y el giro justo). */
export const microAligned = (d: MicroSpec, gunId: string, roll: number) => gunId === d.match && angDist(roll, d.offset) === 0;

export const microAnswer = (d: MicroSpec) => d.match;
export const microOptionIds = (d: MicroSpec) => d.guns.map((g) => g.id);

/** El mejor giro de cada arma (para las pruebas y para comprobar que solo una se alinea). */
export function bestScore(d: MicroSpec, gunId: string): { roll: number; score: number } {
  let best = { roll: 0, score: -1 };
  for (let r = 0; r < 360; r++) {
    const s = microScore(d, gunId, r);
    if (s > best.score) best = { roll: r, score: s };
  }
  return best;
}

/** Comprobaciones para los casos escritos y el generador. */
export function microErrors(d: MicroSpec): string[] {
  const errs: string[] = [];
  if (d.guns.length < 2) errs.push('hacen falta al menos dos armas');
  if (new Set(d.guns.map((g) => g.id)).size !== d.guns.length) errs.push('armas repetidas');
  for (const g of d.guns) {
    if (!GUNS[g.model]) errs.push(`${g.id}: modelo ${g.model} desconocido`);
    if (g.marks.length < 24) errs.push(`${g.id}: pocas marcas`);
    if (g.marks.some((m) => !Number.isInteger(m) || m < 0 || m > 359)) errs.push(`${g.id}: marca fuera de 0–359`);
  }
  if (!d.guns.some((g) => g.id === d.match)) errs.push(`el arma ${d.match} no está entre las requisadas`);
  if (errs.length) return errs;
  if (!Number.isInteger(d.offset) || d.offset < 0 || d.offset > 359) errs.push('giro de la bala dubitada fuera de 0–359');
  const ev = evidenceMarks(d);
  if (ev.length < 8) errs.push(`la bala dubitada enseña solo ${ev.length} marcas`);
  if (microScore(d, d.match, d.offset) < 0.95) errs.push('la bala buena no se alinea');
  // Solo un arma y un giro alinean: el resto se queda lejos en cualquier giro.
  for (const g of d.guns)
    for (let r = 0; r < 360; r++) {
      if (g.id === d.match && r === d.offset) continue;
      if (microScore(d, g.id, r) > 0.5) {
        errs.push(`${g.id} casi se alinea a ${r}°`);
        break;
      }
    }
  return errs;
}

// ---------------------------------------------------------------- Generar

/** Marcas finas de un cañón: unas sesenta, separadas al menos 2°. */
function marksFor(r: Rng): number[] {
  const out: number[] = [];
  let a = r.range(0, 5);
  while (a < 360 - 2) {
    out.push(a);
    a += r.range(2, 9);
  }
  return out;
}

/**
 * Las armas requisadas (una por sospechoso, `ids`) y la bala del cuerpo, disparada por la de `match`. Al menos otra es de
 * la misma clase (así las marcas finas deciden); en manual, la dubitada viene deformada en un tramo.
 */
export function microSpecFor(r: Rng, p: { ids: string[]; match: string; calc: 'auto' | 'manual'; seed: number }): MicroSpec {
  const manual = p.calc === 'manual';
  const model = r.pick(GUN_IDS);
  const siblings = GUN_IDS.filter((m) => sameClass({ model: m }, { model }));
  const others = GUN_IDS.filter((m) => !sameClass({ model: m }, { model }));
  const innocents = p.ids.filter((id) => id !== p.match);
  // Cuántos inocentes comparten clase: uno en automático; en manual, la mitad (al menos uno).
  const nSame = manual ? Math.max(1, Math.floor(innocents.length / 2)) : 1;
  const sameIds = new Set(r.shuffle(innocents).slice(0, nSame));
  for (let attempt = 0; ; attempt++) {
    const guns: GunRef[] = p.ids.map((id) => ({
      id,
      model: id === p.match ? model : sameIds.has(id) ? r.pick(siblings) : r.pick(others),
      phase: r.range(0, 359),
      marks: marksFor(r),
    }));
    const offset = r.range(0, 359);
    const damage: [number, number][] = [];
    if (manual) {
      const at = r.range(10, WINDOW - 40);
      damage.push([at, at + r.range(18, 26)]);
    }
    const d: MicroSpec = { seed: p.seed, guns, match: p.match, offset, damage, calc: p.calc };
    if (!microErrors(d).length || attempt > 40) return d;
  }
}
