import type { AntennaSpec, CaseDate, DeathTimeSpec, DnaSpec, EnfSpec, FibreSpec, FlySpecies, GenParams, HairColour, InsectSpec, MicroSpec, ShoeSpec, SignKind, SmudgeDecoy, ToolmarkSpec, ToxSpec, ToxSubstance } from '../types.js';
import { dnaSpecFor } from '../dna.js';
import { fibreSpecFor } from '../fibres.js';
import { microSpecFor } from '../microscope.js';
import { toolmarkSpecFor } from '../toolmark.js';
import { shoeSpecFor } from '../shoe.js';
import { antennaSpecFor } from '../antenna.js';
import { enfSpecFor } from '../enf.js';
import { COVERS, deathSpecFor, deathWindow } from '../deathtime.js';
import { caseDateFor, patternFor } from '../digital.js';
import { blockDate, cumulative, insectErrors, SPECIES, specimensFor, stationTemps } from '../insects.js';
import { rng, type Rng } from '../rng.js';
import { USUAL, toxSpecFor } from '../tox.js';
import {
  BLOOD_TYPES,
  DIFF_SPEC,
  DIMS,
  FEMALE,
  HAIR,
  MALE,
  methodsFor,
  MOTIVES,
  SETTING_IDS,
  SURNAMES,
  type Attrs,
  type Dim,
  type Hand,
  type MethodId,
  type MotiveId,
  type SettingId,
} from './data.js';

export interface SPerson {
  first: string;
  last: string;
  name: string;
  g: 'f' | 'm';
  age: number;
  avatar: number;
}

export interface SSuspect extends SPerson {
  idx: number;
  id: string;
  rel: number;
  attrs: Attrs;
  motive: MotiveId;
  /** Grupo donde aparece su móvil: 'phone' (mensajes) o 'safe' (caja fuerte). */
  motiveIn: 'phone' | 'safe';
  culprit: boolean;
  alibi: boolean;
  liar: boolean;
  place: number;
  /** Fila de cámaras: [desde, hasta] en minutos desde medianoche. */
  seen?: { kind: 'alibi' | 'away' | 'near' | 'exit' | 'herring'; from: number; to: number; place: number };
  excuse: number;
  tic: number;
}

export interface Skeleton {
  p: GenParams;
  setting: SettingId;
  titleIdx: number;
  victim: SPerson & { occ: number; birth: { d: number; m: number; y: number } };
  suspects: SSuspect[];
  culprit: number;
  method: MethodId;
  weapon: number;
  decoyMotives: MotiveId[];
  dims: Dim[];
  killer: Attrs;
  found: number;
  exam: number;
  hours: number;
  tod: number;
  todOptions: number[];
  /** Versión 4 (Inspector y Leyenda): hora de la muerte por el método compuesto y su ventana (reloj). */
  death?: DeathTimeSpec;
  window?: { from: number; to: number };
  /** Versión 5 (Inspector y Leyenda): informática forense. Fecha del caso, patrón del móvil con sus manchas y la foto
   *  con la que el culpable quiso hacerse una coartada (cuándo la mandó y cuándo se hizo de verdad). */
  digital?: { date: CaseDate; path: number[]; decoys: SmudgeDecoy[]; faint: boolean; photoSent: number; photoTaken: number };
  /** Versión 8: el cuerpo escondido aparece días después. La hora sale del contenido gástrico (`meal`, `pct`) y el
   *  día, de los insectos. `found` y `exam` son minutos del día del hallazgo (`days` después de la noche del crimen). */
  hidden?: { days: number; date: CaseDate; found: number; exam: number; meal: number; pct: number; insects: InsectSpec };
  /** Versión 8: la víctima estaba sedada; la toxicología dice con qué y cuánto antes de morir. */
  tox?: ToxSpec;
  /** Versión 8: la huella de calzado del culpable (cuando la talla es prueba): modelo, talla y estatura por el paso. */
  shoe?: ShoeSpec;
  /** Versión 8: las antenas de telefonía sitúan el móvil del culpable en la escena (localización por el móvil). */
  antenna?: AntennaSpec;
  /** Versión 8: el zumbido de la red data la grabación del culpable (hora de verdad por la frecuencia de la red). */
  enf?: EnfSpec;
  /** Versión 10: la piel de debajo de las uñas de la víctima (se defendió arañando) y las referencias de ADN. */
  dna?: DnaSpec;
  /** Versión 10: la cinta adhesiva por la ropa de la víctima levanta el pelo arrancado en el forcejeo. */
  fibres?: FibreSpec;
  /** Versión 11: la bala sacada del cuerpo y las armas requisadas, para el microscopio de comparación. */
  micro?: MicroSpec;
  /** Versión 11: el molde de la marca que dejó la herramienta al forzar y las herramientas requisadas. */
  toolmark?: ToolmarkSpec;
  /** Versión 10: las técnicas que eligió el caso (desde la 10 dependen de la historia; antes, solo de la semilla). */
  techs?: Tech[];
  wound?: { side: Hand; front: boolean };
  heightRange: [number, number];
  codes: { caseNo: string; keyTag: string; sample: string };
  fakePlace: number;
  decoys: number;
  pressExtra: boolean;
}

function uniqueCodes(r: Rng) {
  const caseNo = String(r.range(1000, 9899));
  let sample = String(r.range(1000, 9899));
  while (sample === caseNo) sample = String(r.range(1000, 9899));
  const keyTag = String(r.range(100, 989));
  return { caseNo, keyTag, sample };
}

function randomAttrs(r: Rng, g: 'f' | 'm'): Attrs {
  return {
    hand: r.bool(0.3) ? 'L' : 'R',
    shoe: g === 'f' ? r.range(36, 41) : r.range(39, 45),
    blood: r.pick(BLOOD_TYPES),
    hair: r.pick(HAIR),
    height: g === 'f' ? r.range(155, 178) : r.range(166, 194),
    smoker: r.bool(0.35),
  };
}

function matches(dim: Dim, a: Attrs, k: Attrs, range: [number, number]): boolean {
  if (dim === 'height') return a.height >= range[0] && a.height <= range[1];
  return a[dim] === k[dim];
}

function setMatch(r: Rng, dim: Dim, a: Attrs, k: Attrs, range: [number, number], match: boolean) {
  if (match) {
    if (dim === 'height') a.height = r.range(range[0], range[1]);
    else (a as any)[dim] = k[dim];
    return;
  }
  switch (dim) {
    case 'hand':
      a.hand = k.hand === 'L' ? 'R' : 'L';
      break;
    case 'smoker':
      a.smoker = !k.smoker;
      break;
    case 'shoe':
      a.shoe = k.shoe + r.pick([-3, -2, -1, 1, 2, 3]);
      break;
    case 'blood':
      a.blood = r.pick(BLOOD_TYPES.filter((b) => b !== k.blood));
      break;
    case 'hair':
      a.hair = r.pick(HAIR.filter((h) => h !== k.hair));
      break;
    case 'height':
      a.height = r.bool() ? range[0] - r.range(3, 12) : range[1] + r.range(3, 12);
      break;
  }
}

const round5 = (n: number) => Math.round(n / 5) * 5;

/** Los casos generados con hora de la muerte por el método compuesto: versión 4, Inspector y Leyenda. */
export const usesDeathTime = (p: GenParams) => (p.v ?? 1) >= 4 && p.difficulty >= 3;
/** Los casos generados con informática forense (patrón, mensajes borrados y fotos): versión 5, Inspector y Leyenda. */
export const usesDigital = (p: GenParams) => (p.v ?? 1) >= 5 && p.difficulty >= 3;
/** Versión 7: documentos (firma calcada, impresora o máquina de escribir y, en Leyenda, el registro retocado). */
export const usesDocuments = (p: GenParams) => (p.v ?? 1) >= 7 && p.difficulty >= 3;
/** Las seis técnicas forenses nuevas de la versión 8. */
export const NEW_TECHS = ['insects', 'tox', 'shoe', 'antenna', 'enf', 'composite'] as const;
export type NewTech = (typeof NEW_TECHS)[number];
/** Las técnicas de la versión 10: ADN y pelos y fibras. Solo entran en el sorteo si la historia las admite. */
export const V10_TECHS = ['dna', 'fibres'] as const;
export type V10Tech = (typeof V10_TECHS)[number];
/** Las técnicas de la versión 11: microscopio de comparación y marcas de herramienta. También dependen de la historia. */
export const V11_TECHS = ['microscope', 'toolmark'] as const;
export type V11Tech = (typeof V11_TECHS)[number];
export type Tech = NewTech | V10Tech | V11Tech;
/** Todas las técnicas que reparte `techSet` en la versión actual. */
export const ALL_TECHS: readonly Tech[] = [...NEW_TECHS, ...V10_TECHS, ...V11_TECHS];

/** Cuántas técnicas nuevas, como mucho, lleva un caso según el nivel: así ninguno se amontona de minijuegos. */
const TECH_CAP: Record<number, number> = { 1: 1, 2: 2, 3: 2, 4: 2 };

/** Métodos con forcejeo cuerpo a cuerpo: la víctima pudo arañar y arrancar pelo. Ni el veneno, ni la caída, ni el disparo. */
export const STRUGGLE: readonly MethodId[] = ['blunt', 'stab', 'strangle'];
/** Métodos en los que nadie forzó nada para llegar a la víctima: el veneno se sirve dentro y la caída se finge como un
 *  accidente. En los demás, el culpable forzó una puerta, una ventana o un cajón (versión 11). */
export const NO_FORCE: readonly MethodId[] = ['poison', 'fall'];

/** Lo que la historia del caso decide antes de repartir las técnicas (versión 10). */
export interface TechStory {
  method: MethodId;
  dims: Dim[];
}

/** Si una técnica de la versión 10 u 11 cabe en la historia: ADN y fibras, solo con forcejeo; las fibras, además, solo
 *  si el color del pelo es prueba (si no, el pelo arrancado no diría nada útil). El microscopio, solo con un disparo
 *  (hay bala que comparar); las marcas de herramienta, solo si el culpable forzó algo (ni veneno ni caída). */
export function techFits(t: V10Tech | V11Tech, st: TechStory): boolean {
  const struggle = STRUGGLE.includes(st.method);
  if (t === 'dna') return struggle;
  if (t === 'fibres') return struggle && st.dims.includes('hair');
  if (t === 'microscope') return st.method === 'shot';
  return !NO_FORCE.includes(st.method);
}

/**
 * Reparte las técnicas nuevas (versión 8) para que el juego varíe de un caso a otro sin amontonarlas. Cada caso elige
 * un puñado de las seis —hasta el tope de su nivel— con su propia secuencia aleatoria, de modo que las seis salen por
 * igual a lo largo de muchos casos. Luego cada técnica solo aparece de verdad si el caso la admite: la huella necesita
 * que la talla sea prueba, el retrato que los rasgos distingan al culpable, la toxicología que no sea un envenenamiento
 * y los insectos ocupan el sitio del nomograma. Así el número real baja un poco y cambia de caso a caso.
 * Versión 10: al sorteo se suman el ADN y los pelos y fibras, pero solo si la historia los admite (forcejeo y, para
 * las fibras, el pelo como prueba); el tope por nivel no cambia. Por eso, desde la 10, hace falta la historia: el
 * esqueleto la pasa; sin ella, se construye el esqueleto para sacarla.
 * Versión 11: se suman el microscopio de comparación y las marcas de herramienta, con la misma regla (solo si caben). El
 * sorteo de la versión 10 no cambia: sus casos salen byte a byte igual.
 * En las versiones 1 a 7 el conjunto va vacío: esos casos salen byte a byte igual que antes.
 */
export function techSet(p: GenParams, story?: TechStory): Set<Tech> {
  const v = p.v ?? 1;
  // Un caso exprés no tiene tiempo para ninguna: lo que prueban lo dice la escena.
  if (v < 8 || p.express) return new Set();
  // Versión 9: Leyenda admite hasta tres técnicas (antes dos); el resto de niveles no cambia.
  const n = v >= 9 && p.difficulty === 4 ? 3 : TECH_CAP[p.difficulty] ?? 2;
  if (v < 10) return new Set(rng(p.seed ^ 0x7ec8).shuffle([...NEW_TECHS]).slice(0, n));
  const st = story ?? buildSkeleton(p);
  const pool: Tech[] = [...NEW_TECHS, ...V10_TECHS.filter((t) => techFits(t, st)), ...(v >= 11 ? V11_TECHS.filter((t) => techFits(t, st)) : [])];
  return new Set(rng(p.seed ^ 0x7ec8).shuffle(pool).slice(0, n));
}

/** Versión 8: cuerpo escondido con insectos (la app hace las cuentas en Novato y Detective). Ocupa el sitio del nomograma. */
export const usesInsects = (p: GenParams) => techSet(p).has('insects');
/** Versión 8: la víctima estaba sedada (toxicología). No en los envenenamientos. */
export const usesTox = (p: GenParams) => techSet(p).has('tox');
/** Versión 8: huella de calzado del criminalista, cuando la talla es prueba. La app mide y calcula en Novato y Detective. */
export const usesShoe = (p: GenParams) => techSet(p).has('shoe');
/** Versión 8: antenas de telefonía del analista. Sitúan el móvil del culpable en la escena. La app cruza las antenas en Novato y Detective. */
export const usesAntenna = (p: GenParams) => techSet(p).has('antenna');
/** Versión 8: zumbido de la red del analista. Data la grabación del culpable. La app engancha la curva en Novato y Detective. */
export const usesEnf = (p: GenParams) => techSet(p).has('enf');
/** Versión 8: retrato robot del interrogador. El testigo describe la cara del culpable; solo se usa si sus rasgos lo
 *  distinguen (lo decide `compositePlan` al renderizar). La app apunta los rasgos en Novato y Detective. */
export const usesComposite = (p: GenParams) => techSet(p).has('composite');
/** Versión 10: ADN de la piel de debajo de las uñas (forense). Solo con forcejeo. La app resta a la víctima y marca los
 *  marcadores en Novato y Detective. */
export const usesDna = (p: GenParams) => techSet(p).has('dna');
/** Versión 10: pelos y fibras (criminalista). Solo con forcejeo y si el pelo es prueba. La app etiqueta los restos en
 *  Novato y Detective. */
export const usesFibres = (p: GenParams) => techSet(p).has('fibres');
/** Versión 11: microscopio de comparación (criminalista). Solo con disparo. La app tacha las armas de otra clase, mide
 *  la concordancia y engancha la bala en Novato y Detective. */
export const usesMicroscope = (p: GenParams) => techSet(p).has('microscope');
/** Versión 11: marcas de herramienta (inspector). Solo si el culpable forzó algo. La app engancha la pinza, tacha las
 *  herramientas de otra anchura y cuenta las rayas en Novato y Detective. */
export const usesToolmark = (p: GenParams) => techSet(p).has('toolmark');

/** Sustancia y semividas antes de la muerte: en los fáciles, entre hora y media y dos horas y media; en los difíciles, más. */
const TOX_PLANS: Record<'easy' | 'hard', [ToxSubstance, number][]> = {
  easy: [
    ['ghb', 3],
    ['ghb', 4],
    ['midazolam', 1],
    ['zolpidem', 1],
  ],
  hard: [
    ['ghb', 4],
    ['ghb', 5],
    ['midazolam', 2],
    ['zolpidem', 2],
    ['zopiclone', 1],
  ],
};

/** El análisis de sangre del generador, con su propia secuencia aleatoria. */
export function toxFor(p: GenParams): ToxSpec {
  const rt = rng(p.seed ^ 0x70c5a);
  const hard = p.difficulty >= 3;
  const [target, k] = rt.pick(TOX_PLANS[hard ? 'hard' : 'easy']);
  const usual = rt.shuffle(USUAL).slice(0, hard ? 3 : 2);
  return toxSpecFor(rt, { target, level: 'toxic', k, usual, calc: hard ? 'manual' : 'auto', seed: p.seed ^ 0x70c });
}

/** Clima de cada especie: temperatura media de la estación (°C) y si es de verano. */
const CLIMATE: Record<FlySpecies, { mean: [number, number]; summer: boolean }> = {
  calliphora: { mean: [11, 15], summer: false },
  lucilia: { mean: [17, 22], summer: true },
  chrysomya: { mean: [21, 26], summer: true },
  sarcophaga: { mean: [16, 22], summer: true },
};

/**
 * El cuerpo escondido: las moscas ponen en el primer tramo de día tras la muerte (o uno más tarde, si el escondite
 * las retrasa) y las muestras se recogen a las 12:00 o a las 18:00 del día del hallazgo. Prueba días hasta que la
 * muestra más vieja cae justo en el bloque de la puesta. Secuencia aleatoria propia.
 */
function hiddenFor(p: GenParams, tod: number): Skeleton['hidden'] {
  const rh = rng(p.seed ^ 0x1e5ec7a);
  const hard = p.difficulty >= 3;
  const pct = rh.pick([80, 70, 60, 50, 40, 30]);
  const meal = round5(tod - ((100 - pct) / 20) * 60);
  for (let tries = 0; tries < 8; tries++) {
    const species = rh.pick(Object.keys(SPECIES) as FlySpecies[]);
    const clim = CLIMATE[species];
    const date = caseDateFor(rh, clim.summer);
    const mean = rh.range(clim.mean[0], clim.mean[1]);
    const offset = hard ? rh.pick([-3, -2, 2, 3]) : 0;
    const pupae = hard && rh.bool(0.4);
    // Primer tramo de día (06:00 o 12:00) después de la muerte, en minutos desde la medianoche de la noche del crimen.
    let ovi = Math.ceil((tod + 1) / 360) * 360;
    while (((ovi % 1440) + 1440) % 1440 < 360 || ((ovi % 1440) + 1440) % 1440 >= 1080) ovi += 360;
    if (rh.bool(0.3)) ovi += 1440;
    for (const days of rh.shuffle([3, 4, 5, 6, 7, 8, 9, 10])) {
      const at = rh.pick([720, 1080]);
      const k = (days * 1440 + at - ovi) / 360 - 1;
      if (k < 4) continue;
      const temps = stationTemps(rh, at, k + 4, mean);
      const cum = cumulative({ temps, offset }, SPECIES[species].base);
      const specimens = specimensFor(rh, species, cum, k, pupae);
      if (!specimens) continue;
      const insects: InsectSpec = { seed: p.seed ^ 0x1e5, species, specimens, date: blockDate(date, days * 1440), at, temps, offset, calc: hard ? 'manual' : 'auto' };
      if (insectErrors(insects).length) continue;
      const found = round5(at - rh.range(60, 150));
      return { days, date, found, exam: round5(at + rh.range(30, 80)), meal, pct, insects };
    }
  }
  return undefined;
}

export function buildSkeleton(p: GenParams): Skeleton {
  const r = rng(p.seed);
  const spec = DIFF_SPEC[p.difficulty];
  const setting = r.pick(SETTING_IDS);
  const titleIdx = r.int(3);
  const method = r.pick(methodsFor(p.v));
  const weapon = r.int(3);

  // ---- Personas ----
  const usedFirst = new Set<string>();
  const usedLast = new Set<string>();
  const person = (g: 'f' | 'm', ageLo: number, ageHi: number): SPerson => {
    const pool = g === 'f' ? FEMALE : MALE;
    let first = r.pick(pool);
    while (usedFirst.has(first)) first = r.pick(pool);
    let last = r.pick(SURNAMES);
    while (usedLast.has(last)) last = r.pick(SURNAMES);
    usedFirst.add(first);
    usedLast.add(last);
    return { first, last, name: `${first} ${last}`, g, age: r.range(ageLo, ageHi), avatar: r.int(1000) };
  };

  const vg: 'f' | 'm' = r.bool() ? 'f' : 'm';
  const victim = {
    ...person(vg, 42, 74),
    occ: r.int(3),
    birth: { d: r.range(1, 28), m: r.range(1, 12), y: 0 },
  };
  victim.birth.y = 2026 - victim.age;

  const n = spec.suspects;
  const rels = r.shuffle([0, 1, 2, 3, 4, 5]).slice(0, n);
  const culprit = r.int(n);
  const motives = r.shuffle(MOTIVES);
  const tics = r.shuffle([0, 1, 2, 3, 4, 5, 6, 7]);
  const excuses = r.shuffle([0, 1, 2, 3, 4, 5]);

  const suspects: SSuspect[] = [];
  for (let i = 0; i < n; i++) {
    const g: 'f' | 'm' = r.bool() ? 'f' : 'm';
    const base = person(g, 24, 70);
    suspects.push({
      ...base,
      idx: i,
      id: `s${i + 1}`,
      rel: rels[i],
      attrs: randomAttrs(r, g),
      motive: motives[i],
      motiveIn: 'phone',
      culprit: i === culprit,
      alibi: false,
      liar: false,
      place: r.int(4),
      excuse: excuses[i % excuses.length],
      tic: tics[i],
    });
  }
  // Versión 9: Detective lleva un móvil-señuelo de más (tres en vez de dos). Los móviles-señuelo nombran a inocentes y
  // no entran en `candidates()`, así que no tocan la unicidad: solo espesan el ruido del tablón.
  const decoyMotives = motives.slice(n, n + (p.difficulty === 1 ? 1 : (p.v ?? 1) >= 9 && p.difficulty === 3 ? 3 : 2));
  // Mitad de los móviles en el teléfono, mitad en la caja fuerte.
  const order = r.shuffle(suspects.map((s) => s.idx));
  order.forEach((idx, k) => (suspects[idx].motiveIn = k % 2 === 0 ? 'phone' : 'safe'));

  // ---- Dimensiones de identificación ----
  const pool = DIMS.filter((d) => (d === 'hand' ? method === 'blunt' || method === 'stab' : true));
  // Versión 9: Detective cruza siempre 4 dimensiones (antes 3 o 4) y Leyenda siempre las 5 (antes 4 o 5): la curva por
  // nivel sube de forma clara. `r.range` consume el mismo azar sea cual sea el rango, así que v1–v8 salen byte a byte igual.
  const dimRange: [number, number] =
    (p.v ?? 1) >= 9 && p.difficulty === 3 ? [4, 4]
      : (p.v ?? 1) >= 9 && p.difficulty === 4 ? [5, 5]
        : [spec.dims[0], spec.dims[1]];
  const nd = r.range(dimRange[0], dimRange[1]);
  const dims = r.shuffle(pool).slice(0, nd) as Dim[];
  // Las técnicas del caso (hasta la versión 9, solo dependen de la semilla; desde la 10, también de la historia).
  const techs = techSet(p, { method, dims });

  const killerS = suspects[culprit];
  if (dims.includes('smoker')) killerS.attrs.smoker = true;
  const killer = killerS.attrs;
  const lo = Math.floor((killer.height - 4) / 5) * 5;
  const heightRange: [number, number] = [lo, lo + 10];

  // ---- Coartadas ----
  const innocents = suspects.filter((s) => !s.culprit);
  const shuffledInn = r.shuffle(innocents);
  const alibiCount = Math.min(spec.alibis, innocents.length - 1);
  shuffledInn.slice(0, alibiCount).forEach((s) => (s.alibi = true));
  const alibiOnes = suspects.filter((s) => s.alibi);
  alibiOnes.slice(0, spec.liars).forEach((s) => (s.liar = true));
  const noAlibi = innocents.filter((s) => !s.alibi);

  // Cada inocente sin coartada falla al menos en una dimensión (distinta si se puede).
  const breakOrder = r.shuffle(dims);
  noAlibi.forEach((s, k) => {
    const breakDim = breakOrder[k % breakOrder.length];
    for (const d of dims) setMatch(r, d, s.attrs, killer, heightRange, d === breakDim ? false : r.bool(0.6));
  });
  for (const s of alibiOnes) {
    for (const d of dims) setMatch(r, d, s.attrs, killer, heightRange, r.bool(0.6));
  }
  // A partir de "Detective": ninguna dimensión basta sola → cada una la comparte otro sospechoso.
  if (p.difficulty >= 2) {
    for (const d of dims) {
      if (innocents.some((s) => matches(d, s.attrs, killer, heightRange))) continue;
      // Preferimos a alguien con coartada; si no, un inocente cuya dimensión de ruptura sea otra.
      const candidate =
        alibiOnes[0] ??
        noAlibi.find((s) => dims.some((x) => x !== d && !matches(x, s.attrs, killer, heightRange)));
      if (candidate) setMatch(r, d, candidate.attrs, killer, heightRange, true);
    }
  }

  // ---- Tiempos ----
  const found = r.range(21 * 60 + 30, 23 * 60 + 20);
  const exam = round5(found + r.range(10, 25));
  let hours = r.pick([1.5, 2, 2.5, 3, 3.5]);
  // Versión 4, Inspector y Leyenda: el cuerpo lleva más tiempo muerto y la hora sale del método compuesto
  // (nomograma de Henssge y signos). Secuencia aleatoria propia: no cambia lo que generaban las versiones anteriores.
  const insects = techs.has('insects');
  const r4 = usesDeathTime(p) && !insects ? rng(p.seed ^ 0x7d0d) : null;
  if (r4) hours = round5(r4.range(180, 450)) / 60;
  const tod = exam - hours * 60;
  const todOptions = r.shuffle([tod, tod - 60, tod + 60, r.bool() ? tod + 30 : tod - 90]).sort((a, b) => a - b);

  const wound = dims.includes('hand') || method === 'blunt' || method === 'stab'
    ? (() => {
        const front = r.bool();
        const side: Hand = front ? (killer.hand === 'L' ? 'R' : 'L') : killer.hand;
        return { side, front };
      })()
    : undefined;

  // ---- Cámaras ----
  for (const s of suspects) {
    if (s.culprit) {
      s.seen =
        p.difficulty <= 2
          ? { kind: 'near', from: round5(tod - r.range(5, 15)), to: 0, place: -1 }
          : { kind: 'exit', from: round5(tod + r.range(10, 20)), to: 0, place: -1 };
    } else if (s.alibi) {
      s.seen = { kind: 'alibi', from: round5(tod - r.range(30, 60)), to: round5(tod + r.range(20, 45)), place: s.place };
    } else {
      s.seen = { kind: 'away', from: round5(tod - r.range(140, 170)), to: round5(tod - r.range(70, 90)), place: s.place };
    }
  }
  // Señuelo de cámaras: un inocente sin coartada, captado cerca de la escena (pero a destiempo). En la versión 8 sale ya
  // desde Detective; en las anteriores se queda en Experto y Leyenda, para que esos casos salgan byte a byte como antes.
  if (((p.v ?? 1) >= 8 ? p.difficulty >= 2 : p.difficulty >= 3) && noAlibi.length > 0) {
    const h = r.pick(noAlibi);
    h.seen = { kind: 'herring', from: round5(tod - r.range(85, 110)), to: 0, place: -1 };
  }
  // Versión 9, solo Leyenda: un segundo señuelo de cámaras sobre otro inocente sin coartada, a otra hora, para espesar
  // el ruido arriba. Sigue siendo señuelo (no entra en `candidates()`): no toca la unicidad.
  if ((p.v ?? 1) >= 9 && p.difficulty >= 4) {
    const more = noAlibi.filter((s) => s.seen?.kind !== 'herring');
    if (more.length > 0) {
      const h2 = r.pick(more);
      h2.seen = { kind: 'herring', from: round5(tod - r.range(55, 80)), to: 0, place: -1 };
    }
  }

  const fakePlace = (killerS.place + 1 + r.int(3)) % 4;

  // ---- Hora de la muerte (versión 4) ----
  let death: DeathTimeSpec | undefined;
  let window: { from: number; to: number } | undefined;
  if (r4) {
    const kinds: SignKind[] =
      p.difficulty >= 4
        ? r4.shuffle(['restiff', 'muscle', 'eyelid', 'pupil', 'cornea'] as SignKind[]).slice(0, 4).concat(['rigor', 'press'])
        : ['rigor', 'livor', 'press', r4.pick(['muscle', 'cornea'] as SignKind[])];
    const order: SignKind[] = ['rigor', 'restiff', 'livor', 'press', 'muscle', 'eyelid', 'pupil', 'cornea'];
    death = deathSpecFor({
      at: exam,
      t: hours,
      ambient: r4.range(12, 22),
      weight: r4.range(52, 98),
      cover: r4.pick(COVERS).id,
      kinds: order.filter((k) => kinds.includes(k)),
      calc: p.difficulty >= 4 ? 'manual' : 'auto',
      coin: r4.bool(),
    });
    const w = deathWindow(death);
    window = { from: w.from, to: w.to };
    // Las coartadas tienen que cubrir toda la ventana, no solo la hora exacta.
    for (const x of suspects)
      if (x.seen?.kind === 'alibi') x.seen = { ...x.seen, from: round5(w.from - r4.range(10, 40)), to: round5(w.to + r4.range(10, 40)) };
  }

  // ---- Cuerpo escondido (versión 8) ----
  let hidden: Skeleton['hidden'];
  if (insects) {
    hidden = hiddenFor(p, tod);
    // Inspector y Leyenda: el estómago da la hora con media hora de margen, y las coartadas cubren la ventana.
    if (hidden && p.difficulty >= 3) {
      const rw = rng(p.seed ^ 0x51a7);
      window = { from: tod - 30, to: tod + 30 };
      for (const x of suspects)
        if (x.seen?.kind === 'alibi') x.seen = { ...x.seen, from: round5(window.from - rw.range(10, 40)), to: round5(window.to + rw.range(10, 40)) };
    }
  }

  // ---- Sedada (versión 8) ----
  const tox = techs.has('tox') && method !== 'poison' ? toxFor(p) : undefined;

  // ---- Huella de calzado (versión 8): solo si la talla es prueba (si no, la huella no diría nada útil) ----
  const shoe =
    techs.has('shoe') && dims.includes('shoe')
      ? shoeSpecFor(rng(p.seed ^ 0x5f0ea), { size: killer.shoe, height: killer.height, calc: p.difficulty >= 3 ? 'manual' : 'auto', seed: p.seed ^ 0x5f0 })
      : undefined;

  // ---- Antenas de telefonía (versión 8): el móvil del culpable, situado en la escena por las antenas ----
  const antenna = techs.has('antenna')
    ? antennaSpecFor(rng(p.seed ^ 0xa17ea), { seed: p.seed ^ 0xa17, calc: p.difficulty >= 3 ? 'manual' : 'auto', decoys: p.difficulty <= 2 ? 2 : 3 })
    : undefined;

  // ---- Zumbido de la red (versión 8): la grabación del culpable, datada por la frecuencia de la red ----
  const enf = techs.has('enf')
    ? enfSpecFor(rng(p.seed ^ 0x3e7fa), { seed: p.seed ^ 0x3e7, calc: p.difficulty >= 3 ? 'manual' : 'auto', decoys: p.difficulty <= 2 ? 2 : 3 })
    : undefined;

  // ---- ADN (versión 10): la piel de debajo de las uñas. Inspector y Leyenda leen una mezcla con la víctima y más
  // marcadores, y cada inocente queda fuera por un solo marcador (casi encaja). ----
  const dna = techs.has('dna')
    ? dnaSpecFor(rng(p.seed ^ 0xd7a5e), {
        ids: suspects.map((x) => x.id),
        match: suspects[culprit].id,
        loci: p.difficulty <= 2 ? 4 : p.difficulty === 3 ? 5 : 6,
        mixed: p.difficulty >= 3,
        near: p.difficulty >= 3,
        calc: p.difficulty >= 3 ? 'manual' : 'auto',
        seed: p.seed ^ 0xd7a,
      })
    : undefined;

  // ---- Pelos y fibras (versión 10): el pelo arrancado en el forcejeo; en Leyenda, con un pelo ajeno caído de trampa ----
  let fibres: FibreSpec | undefined;
  if (techs.has('fibres')) {
    const rf = rng(p.seed ^ 0xf1b7e);
    const victimHair: HairColour = victim.age >= 62 ? 'grey' : rf.pick(['brown', 'blond', 'red', 'black'] as HairColour[]);
    fibres = fibreSpecFor(rf, { hair: killer.hair, victimHair, calc: p.difficulty >= 3 ? 'manual' : 'auto', trap: p.difficulty >= 4, seed: p.seed ^ 0xf1b });
  }

  // ---- Microscopio de comparación (versión 11): la bala del cuerpo frente a las de prueba de las armas requisadas. El
  // arma del crimen es entonces la pistola de 9 mm (deja casquillo) y no aparece: se la llevó quien disparó. ----
  const micro = techs.has('microscope')
    ? microSpecFor(rng(p.seed ^ 0x31c50), { ids: suspects.map((x) => x.id), match: suspects[culprit].id, calc: p.difficulty >= 3 ? 'manual' : 'auto', seed: p.seed ^ 0x31c })
    : undefined;

  // ---- Marcas de herramienta (versión 11): lo que forzó el culpable y las herramientas requisadas ----
  const toolmark = techs.has('toolmark')
    ? toolmarkSpecFor(rng(p.seed ^ 0x70a1c), { ids: suspects.map((x) => x.id), match: suspects[culprit].id, calc: p.difficulty >= 3 ? 'manual' : 'auto', seed: p.seed ^ 0x70a })
    : undefined;

  // ---- Informática forense (versión 5), con su propia secuencia aleatoria ----
  let digital: Skeleton['digital'];
  if (usesDigital(p) && window) {
    const rd = rng(p.seed ^ 0xd161a1);
    const hard = p.difficulty >= 4;
    const date = caseDateFor(rd, rd.bool());
    const path = patternFor(rd, hard ? rd.range(6, 7) : rd.range(4, 5));
    const decoys: SmudgeDecoy[] = hard ? rd.shuffle(['swipe-up', 'shade', 'tap-sos'] as SmudgeDecoy[]).slice(0, rd.range(2, 3)) : ['swipe-up'];
    // El culpable manda al grupo, en plena ventana, una foto hecha horas antes en otro sitio.
    const photoSent = Math.min(window.to - 6, Math.max(window.from + 6, tod + rd.range(-14, 14)));
    const photoTaken = window.from - rd.range(60, 150);
    // Con el cuerpo escondido, la noche del crimen es la de los insectos.
    digital = { date: hidden?.date ?? date, path, decoys, faint: hard, photoSent, photoTaken };
  }

  return {
    p,
    setting,
    titleIdx,
    victim,
    suspects,
    culprit,
    method,
    // Con el microscopio, la pistola de 9 mm (la segunda variante del disparo en los seis idiomas). Sin tirar más dados.
    weapon: micro ? 1 : weapon,
    decoyMotives,
    dims,
    killer,
    found,
    exam,
    hours,
    tod,
    todOptions,
    ...(death ? { death, window } : {}),
    ...(digital ? { digital } : {}),
    ...(hidden ? { hidden, ...(window ? { window } : {}) } : {}),
    ...(tox ? { tox } : {}),
    ...(shoe ? { shoe } : {}),
    ...(antenna ? { antenna } : {}),
    ...(enf ? { enf } : {}),
    ...(dna ? { dna } : {}),
    ...(fibres ? { fibres } : {}),
    ...(micro ? { micro } : {}),
    ...(toolmark ? { toolmark } : {}),
    ...((p.v ?? 1) >= 10 ? { techs: [...techs] } : {}),
    wound,
    heightRange,
    codes: uniqueCodes(r),
    fakePlace,
    decoys: p.difficulty <= 2 ? 1 : 2,
    pressExtra: p.minutes >= 30,
  };
}

/** Sospechosos compatibles con todas las pruebas (sin coartada y coincidiendo en todas las dimensiones). */
export function candidates(s: Skeleton): SSuspect[] {
  return s.suspects.filter(
    (x) => !x.alibi && s.dims.every((d) => matches(d, x.attrs, s.killer, s.heightRange)),
  );
}

export { matches };
