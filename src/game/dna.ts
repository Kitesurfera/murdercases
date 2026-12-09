// ADN (fase 33): bajo las uñas de la víctima queda piel de quien la atacó (se defendió arañando). El laboratorio saca
// el perfil genético de esa muestra y lo compara con las referencias (frotis bucal) de los sospechosos.
//  · Cada marcador STR da, por persona, dos alelos (uno de cada progenitor): dos picos en el electroferograma, o uno
//    solo si los dos coinciden.
//  · Una referencia «cabe» en la muestra si todos sus alelos, en todos los marcadores, tienen pico. Basta un marcador
//    con un alelo sin pico para descartar a esa persona.
//  · En manual la muestra es una mezcla: bajo las uñas también hay piel de la propia víctima, así que salen sus picos
//    (más altos) y hay que tenerlos en cuenta. En automático la app ya ha restado su perfil y marca cada marcador.
// Valores orientativos (alelos enteros, sin las variantes .2/.3 reales), para jugar. Todo es puro y determinista: lo
// usan el generador, los casos escritos, la tarea y las pruebas.
import type { Rng } from './rng.js';
import type { DnaRef, DnaSpec } from './types.js';

/** Catálogo de marcadores: nombre, alelos posibles y color del tinte en el electroferograma. */
export const LOCI: Record<string, { name: string; lo: number; hi: number; dye: 'blue' | 'green' | 'yellow' | 'red' }> = {
  D3: { name: 'D3S1358', lo: 12, hi: 19, dye: 'blue' },
  VWA: { name: 'vWA', lo: 13, hi: 20, dye: 'blue' },
  FGA: { name: 'FGA', lo: 19, hi: 27, dye: 'blue' },
  D8: { name: 'D8S1179', lo: 9, hi: 16, dye: 'green' },
  D21: { name: 'D21S11', lo: 27, hi: 33, dye: 'green' },
  D18: { name: 'D18S51', lo: 12, hi: 20, dye: 'green' },
  D5: { name: 'D5S818', lo: 9, hi: 13, dye: 'yellow' },
  D13: { name: 'D13S317', lo: 8, hi: 14, dye: 'yellow' },
  TH01: { name: 'TH01', lo: 6, hi: 10, dye: 'red' },
  D16: { name: 'D16S539', lo: 9, hi: 13, dye: 'red' },
};
export const LOCUS_IDS = Object.keys(LOCI);

/** Picos de la muestra en cada marcador (alelos sin repetir, de menor a mayor). */
export function dnaSample(d: DnaSpec): number[][] {
  const culprit = d.refs.find((r) => r.id === d.match);
  return d.loci.map((_, i) => {
    const set = new Set<number>(culprit ? culprit.alleles[i] : []);
    if (d.mixed) for (const a of d.victim[i]) set.add(a);
    return [...set].sort((a, b) => a - b);
  });
}

/** Altura relativa (0–1) de cada pico de la muestra: en la mezcla, los de la víctima son más altos (hay más de su piel). */
export function dnaPeaks(d: DnaSpec): { allele: number; h: number }[][] {
  const culprit = d.refs.find((r) => r.id === d.match);
  return dnaSample(d).map((alleles, i) =>
    alleles.map((a) => {
      // Cada alelo suma por cada copia: homocigoto = doble altura. Pequeña variación estable por semilla.
      const k = culprit ? culprit.alleles[i].filter((x) => x === a).length : 0;
      const v = d.mixed ? d.victim[i].filter((x) => x === a).length : 0;
      const wobble = 0.88 + (((d.seed >>> 0) * 31 + i * 17 + a * 7) % 13) / 100;
      const raw = (k * 0.42 + v * 0.72) * wobble;
      return { allele: a, h: Math.min(1, raw) };
    }),
  );
}

/** Si la referencia cabe en la muestra en el marcador `i` (todos sus alelos tienen pico). */
export function dnaFitsAt(d: DnaSpec, ref: Pick<DnaRef, 'alleles'>, i: number, sample = dnaSample(d)): boolean {
  return ref.alleles[i].every((a) => sample[i].includes(a));
}

/** Cuántos marcadores encajan de una referencia. */
export function dnaFitCount(d: DnaSpec, ref: Pick<DnaRef, 'alleles'>): number {
  const sample = dnaSample(d);
  return d.loci.filter((_, i) => dnaFitsAt(d, ref, i, sample)).length;
}

/** Si la referencia cabe entera en la muestra. */
export const dnaIncluded = (d: DnaSpec, ref: Pick<DnaRef, 'alleles'>) => dnaFitCount(d, ref) === d.loci.length;

export const dnaAnswer = (d: DnaSpec) => d.match;
export const dnaOptionIds = (d: DnaSpec) => d.refs.map((r) => r.id);

/** Comprobaciones para los casos escritos y el generador. */
export function dnaErrors(d: DnaSpec): string[] {
  const errs: string[] = [];
  if (d.loci.length < 3) errs.push('hacen falta al menos tres marcadores');
  if (new Set(d.loci).size !== d.loci.length) errs.push('marcadores repetidos');
  for (const l of d.loci) if (!LOCI[l]) errs.push(`marcador desconocido ${l}`);
  if (errs.length) return errs;
  const inRange = (prof: [number, number][], who: string) => {
    if (prof.length !== d.loci.length) return errs.push(`${who}: el perfil no tiene ${d.loci.length} marcadores`);
    prof.forEach(([a, b], i) => {
      const L = LOCI[d.loci[i]];
      for (const x of [a, b]) if (!Number.isInteger(x) || x < L.lo || x > L.hi) errs.push(`${who}: alelo ${x} fuera de ${L.name}`);
    });
  };
  inRange(d.victim, 'víctima');
  if (new Set(d.refs.map((r) => r.id)).size !== d.refs.length) errs.push('referencias repetidas');
  if (d.refs.length < 2) errs.push('hacen falta al menos dos referencias');
  for (const r of d.refs) inRange(r.alleles, r.id);
  if (errs.length) return errs;
  if (!d.refs.some((r) => r.id === d.match)) errs.push(`la coincidencia ${d.match} no está entre las referencias`);
  const fits = d.refs.filter((r) => dnaIncluded(d, r)).map((r) => r.id);
  if (fits.length !== 1 || fits[0] !== d.match) errs.push(`cabe(n) ${fits.join(', ') || 'ninguna'} en vez de solo ${d.match}`);
  return errs;
}

// ---------------------------------------------------------------- Generar

const pair = (r: Rng, lo: number, hi: number): [number, number] => {
  const a = r.range(lo, hi);
  // Uno de cada cinco, homocigoto (un solo pico).
  const b = r.bool(0.2) ? a : r.range(lo, hi);
  return a <= b ? [a, b] : [b, a];
};

/**
 * Un perfil para el caso: `ids` son las referencias (sospechosos) y `match` la del culpable. Cada inocente queda fuera
 * por uno o dos marcadores (con `near`, siempre uno: casi encaja) y en el resto cabe con alelos de la muestra, para que
 * haya que mirar todos los marcadores. `mixed` mete a la víctima en la muestra.
 */
export function dnaSpecFor(
  r: Rng,
  p: { ids: string[]; match: string; loci: number; mixed: boolean; near: boolean; calc: 'auto' | 'manual'; seed: number },
): DnaSpec {
  const loci = r.shuffle(LOCUS_IDS).slice(0, p.loci).sort((a, b) => LOCUS_IDS.indexOf(a) - LOCUS_IDS.indexOf(b));
  const range = (i: number) => [LOCI[loci[i]].lo, LOCI[loci[i]].hi] as const;
  const culprit = loci.map((_, i) => pair(r, ...range(i)));
  const victim = loci.map((_, i) => pair(r, ...range(i)));
  const sample = loci.map((_, i) => [...new Set([...culprit[i], ...(p.mixed ? victim[i] : [])])]);
  const refs: DnaRef[] = p.ids.map((id) => {
    if (id === p.match) return { id, alleles: culprit };
    const out = Math.min(loci.length - 1, p.near ? 1 : r.range(1, 2));
    const outAt = new Set(r.shuffle(loci.map((_, i) => i)).slice(0, out));
    const alleles = loci.map((_, i): [number, number] => {
      const [lo, hi] = range(i);
      if (outAt.has(i)) {
        // Un alelo sin pico (el otro, de la muestra o suelto): fuera por este marcador.
        const free: number[] = [];
        for (let x = lo; x <= hi; x++) if (!sample[i].includes(x)) free.push(x);
        const a = r.pick(free);
        const b = r.bool(0.5) ? r.pick(sample[i]) : r.range(lo, hi);
        return a <= b ? [a, b] : [b, a];
      }
      // Cabe: los dos alelos salen de los picos de la muestra.
      const a = r.pick(sample[i]);
      const b = r.bool(0.25) ? a : r.pick(sample[i]);
      return a <= b ? [a, b] : [b, a];
    });
    return { id, alleles };
  });
  return { seed: p.seed, loci, victim, refs, match: p.match, mixed: p.mixed, calc: p.calc };
}
