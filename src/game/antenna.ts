// Antenas de telefonía (fase 26): el móvil deja rastro en la red. Cada vez que habla con una antena (estación base) se
// sabe dos cosas:
//  · Sector: la antena cubre un gajo del mapa (una dirección), así que el móvil está hacia ese lado.
//  · Avance de tiempo (timing advance): la red ajusta el reloj según lo que tarda la señal en ir y volver; cada unidad
//    son ~550 m, así que da la distancia a la antena (un anillo).
// Cruzando el gajo y el anillo de tres antenas, el móvil queda en una sola zona. En el mapa hay varios sitios marcados
// (la escena y lugares que alegan los sospechosos) y solo uno cae en el cruce. Valores orientativos y redondeados, para
// jugar. Todo es puro y determinista: lo usan el generador, los casos escritos, la tarea y las pruebas.
import type { Rng } from './rng.js';
import type { AntennaPlace, AntennaSpec, AntennaTower } from './types.js';

/** Lado del mapa (0–100 en las dos direcciones). */
export const MAP = 100;
/** Metros por unidad del mapa (100 → el mapa son 10 × 10 km). */
export const SCALE = 100;
/** Metros por unidad de avance de tiempo. */
export const STEP = 550;
/** Id del sitio que es la escena (el que cae en el cruce). */
const ANSWER_ID = 'scene';

/** Umbrales de los anillos en metros: cerca < 1 km, media 1–3 km, lejos > 3 km. */
export const BAND_M = [1000, 3000];
export const bandOf = (m: number): number => (m < BAND_M[0] ? 0 : m < BAND_M[1] ? 1 : 2);

const hypot = (ax: number, ay: number, bx: number, by: number) => Math.hypot(ax - bx, ay - by);
/** Distancia en metros entre dos puntos del mapa. */
export const distM = (a: { x: number; y: number }, b: { x: number; y: number }) => hypot(a.x, a.y, b.x, b.y) * SCALE;

/** Sector (0=N, 1=NE, 2=E, 3=SE, 4=S, 5=SO, 6=O, 7=NO) del punto `to` visto desde `from` (y crece hacia abajo). */
export function sectorOf(from: { x: number; y: number }, to: { x: number; y: number }): number {
  const deg = (Math.atan2(to.x - from.x, from.y - to.y) * 180) / Math.PI;
  return ((Math.round(deg / 45) % 8) + 8) % 8;
}
/** Grados de desvío del rumbo respecto al centro del sector (para dejar los cruces limpios). */
function sectorOff(from: { x: number; y: number }, to: { x: number; y: number }): number {
  const deg = (Math.atan2(to.x - from.x, from.y - to.y) * 180) / Math.PI;
  return Math.abs(deg / 45 - Math.round(deg / 45)) * 45;
}

/** Firma de un sitio: sector y anillo en cada antena. Solo la escena coincide en las tres. */
export const signature = (towers: AntennaTower[], pt: { x: number; y: number }) => towers.map((t) => `${sectorOf(t, pt)}:${bandOf(distM(t, pt))}`);
/** Cuántas antenas coinciden entre un sitio y la escena. */
export const matchCount = (towers: AntennaTower[], scene: { x: number; y: number }, pt: { x: number; y: number }) => {
  const a = signature(towers, scene);
  const b = signature(towers, pt);
  return b.filter((x, i) => x === a[i]).length;
};

/** ¿Pudo estar ahí el móvil, según una antena? Mismo lado y la misma distancia (en pasos de la señal). */
export const fitsTower = (d: AntennaSpec, t: AntennaTower, p: { x: number; y: number }) => sectorOf(t, p) === t.sector && Math.round(distM(t, p) / d.step) === t.ta;

export const antennaAnswer = (d: AntennaSpec) => d.answer;
export const antennaOptionIds = (d: AntennaSpec) => d.places.map((p) => p.id);
/** La antena servidora (la más cercana): la del alcance que se calcula a mano. */
export const servingTower = (d: AntennaSpec) => [...d.towers].sort((a, b) => a.dist - b.dist)[0];

/** Comprobaciones para los casos escritos y el generador. */
export function antennaErrors(d: AntennaSpec): string[] {
  const errs: string[] = [];
  if (d.towers.length !== 3) errs.push(`hacen falta tres antenas (hay ${d.towers.length})`);
  const scene = d.places.find((p) => p.id === d.answer);
  if (!scene) return ['la escena no está entre los sitios marcados'];
  if (d.places.length < 3) errs.push('faltan sitios marcados');
  if (new Set(d.places.map((p) => p.id)).size !== d.places.length) errs.push('sitios repetidos');
  for (const t of d.towers) {
    if (t.sector !== sectorOf(t, scene)) errs.push(`la antena ${t.id} no apunta a la escena`);
    const m = distM(t, scene);
    if (t.ta !== Math.round(m / STEP)) errs.push(`el avance de tiempo de ${t.id} no cuadra con la distancia`);
    if (t.dist !== t.ta * STEP) errs.push(`la distancia de ${t.id} no es ta × paso`);
    if (sectorOff(t, scene) > 16) errs.push(`la escena cae en el borde del sector de ${t.id}`);
    if (m < 350 || m > 4600) errs.push(`la antena ${t.id} está a una distancia rara`);
  }
  // La escena coincide en las tres antenas; ningún otro sitio lo hace.
  if (matchCount(d.towers, scene, scene) !== 3) errs.push('la escena no cae en el cruce de las tres antenas');
  for (const p of d.places) {
    if (p.id === d.answer) continue;
    if (matchCount(d.towers, scene, p) === 3 || d.towers.every((t) => fitsTower(d, t, p))) errs.push(`otro sitio (${p.id}) también cae en el cruce`);
  }
  return errs;
}

// ---------------------------------------------------------------- Generar

/**
 * Tres antenas que sitúan el móvil en la escena, y unos sitios marcados de los que solo la escena cae en el cruce. Las
 * antenas se reparten con bandas distintas (una cerca, otra a media distancia y otra lejos) y sectores limpios; los
 * señuelos coinciden con una o dos antenas, pero nunca con las tres.
 */
export function antennaSpecFor(r: Rng, p: { seed: number; calc: 'auto' | 'manual'; decoys?: number }): AntennaSpec {
  const nDecoys = p.decoys ?? 3;
  for (let tries = 0; tries < 300; tries++) {
    const scene = { x: r.range(38, 62), y: r.range(38, 62) };
    const bands = r.shuffle([0, 1, 2]);
    const towers: AntennaTower[] = [];
    let ok = true;
    for (let i = 0; i < 3 && ok; i++) {
      let placed: AntennaTower | null = null;
      for (let k = 0; k < 80 && !placed; k++) {
        const t = { x: r.range(2, 98), y: r.range(2, 98) };
        const m = distM(t, scene);
        if (bandOf(m) !== bands[i]) continue;
        // Margen con los umbrales de los anillos, para que el avance de tiempo caiga en la misma banda.
        if (bands[i] === 0 && (m < 450 || m > 850)) continue;
        if (bands[i] === 1 && (m < 1250 || m > 2750)) continue;
        if (bands[i] === 2 && (m < 3350 || m > 4400)) continue;
        if (sectorOff(t, scene) > 13) continue;
        if (towers.some((o) => hypot(o.x, o.y, t.x, t.y) < 22)) continue;
        const ta = Math.round(m / STEP);
        placed = { id: `a${i + 1}`, x: t.x, y: t.y, sector: sectorOf(t, scene), ta, dist: ta * STEP };
      }
      if (placed) towers.push(placed);
      else ok = false;
    }
    if (!ok) continue;

    const places: AntennaPlace[] = [{ id: ANSWER_ID, x: scene.x, y: scene.y }];
    let guard = 0;
    while (places.length < nDecoys + 1 && guard++ < 600) {
      const d = { x: r.range(6, 94), y: r.range(6, 94) };
      if (places.some((q) => hypot(q.x, q.y, d.x, d.y) < 17)) continue;
      const mc = matchCount(towers, scene, d);
      if (mc === 3 || mc === 0) continue; // ni ambiguo ni demasiado obvio: un buen señuelo coincide en 1–2 antenas.
      places.push({ id: `p${places.length}`, x: d.x, y: d.y });
    }
    if (places.length < nDecoys + 1) continue;

    const spec: AntennaSpec = { seed: p.seed, step: STEP, scale: SCALE, towers, places: r.shuffle(places), answer: ANSWER_ID, calc: p.calc };
    if (antennaErrors(spec).length === 0) return spec;
  }
  // Salida segura (no debería llegar aquí): una configuración mínima válida.
  const scene = { x: 50, y: 50 };
  const base: AntennaTower[] = [
    { x: 50, y: 20 },
    { x: 80, y: 68 },
    { x: 15, y: 72 },
  ].map((t, i) => {
    const m = distM(t, scene);
    const ta = Math.round(m / STEP);
    return { id: `a${i + 1}`, x: t.x, y: t.y, sector: sectorOf(t, scene), ta, dist: ta * STEP };
  });
  const places: AntennaPlace[] = [{ id: ANSWER_ID, x: 50, y: 50 }];
  for (const d of [{ x: 20, y: 20 }, { x: 85, y: 20 }, { x: 20, y: 90 }]) if (matchCount(base, scene, d) < 3) places.push({ id: `p${places.length}`, x: d.x, y: d.y });
  return { seed: p.seed, step: STEP, scale: SCALE, towers: base, places, answer: ANSWER_ID, calc: p.calc };
}