// Fase 33: perfil de ADN (piel de debajo de las uñas) — el modelo STR, la tarea, los textos y el generador (versión 10).
import { describe, expect, it } from 'vitest';
import { LOCI, LOCUS_IDS, dnaAnswer, dnaErrors, dnaFitCount, dnaFitsAt, dnaIncluded, dnaOptionIds, dnaPeaks, dnaSample, dnaSpecFor } from '../src/game/dna';
import { DNA_TEXT, dnaTask } from '../src/game/dnaText';
import { dictFor, registerDicts, textHash } from '../src/game/i18n';
import { rng } from '../src/game/rng';
import { generateCase } from '../src/game/gen';
import { STRUGGLE, buildSkeleton, candidates, techSet, usesDna } from '../src/game/gen/skeleton';
import { checkAnswer, validateCase } from '../src/game/engine';
import { LANGS, type DnaSpec, type DnaTask, type GenParams, type Lang } from '../src/game/types';
import type { GenText } from '../src/game/gen/text/types';
import { es as esGen } from '../src/game/gen/text/es';
import { en as enGen } from '../src/game/gen/text/en';
import { fr as frGen } from '../src/game/gen/text/fr';
import { pt as ptGen } from '../src/game/gen/text/pt';
import { it as itGen } from '../src/game/gen/text/it';
import { de as deGen } from '../src/game/gen/text/de';

// El generador pasa cada texto por el retoque del idioma (la elisión francesa: «de Helena» → «d’Helena»).
const PACKS: Record<Lang, GenText> = { es: esGen, en: enGen, fr: frGen, pt: ptGen, it: itGen, de: deGen };
const post = (lang: Lang, s: string) => PACKS[lang].post?.(s) ?? s;

const IDS = ['s1', 's2', 's3', 's4'];
const spec = (o: Partial<{ loci: number; mixed: boolean; near: boolean; seed: number }> = {}): DnaSpec =>
  dnaSpecFor(rng(o.seed ?? 77), { ids: IDS, match: 's3', loci: o.loci ?? 5, mixed: o.mixed ?? false, near: o.near ?? false, calc: 'auto', seed: 5 });

/** Generados de la versión 10 con ADN. */
function dnaParams(n: number): GenParams[] {
  const out: GenParams[] = [];
  for (let seed = 1; out.length < n; seed++)
    for (const difficulty of [1, 2, 3, 4] as const) {
      const p = { seed: seed * 7919, difficulty, minutes: 40, v: 10 };
      if (out.length < n && buildSkeleton(p).dna) out.push(p);
    }
  return out;
}

describe('ADN: el modelo', () => {
  it('el catálogo tiene diez marcadores con rango y tinte', () => {
    expect(LOCUS_IDS).toHaveLength(10);
    for (const id of LOCUS_IDS) {
      expect(LOCI[id].lo).toBeLessThan(LOCI[id].hi);
      expect(['blue', 'green', 'yellow', 'red']).toContain(LOCI[id].dye);
    }
  });

  it('solo la referencia del culpable cabe entera; los inocentes fallan en algún marcador', () => {
    for (let seed = 1; seed <= 300; seed++)
      for (const mixed of [false, true])
        for (const near of [false, true]) {
          const d = spec({ seed, mixed, near, loci: 4 + (seed % 3) });
          expect(dnaErrors(d), `${seed} · ${mixed} · ${near}`).toEqual([]);
          expect(d.refs.filter((r) => dnaIncluded(d, r)).map((r) => r.id)).toEqual(['s3']);
          for (const r of d.refs) {
            if (r.id === 's3') continue;
            const miss = d.loci.length - dnaFitCount(d, r);
            expect(miss).toBeGreaterThanOrEqual(1);
            // «Casi encaja»: con `near` el inocente solo falla en un marcador.
            if (near) expect(miss, `${seed}: near`).toBe(1);
            else expect(miss).toBeLessThanOrEqual(2);
          }
        }
  });

  it('los marcadores salen en el orden del catálogo, sin repetir', () => {
    const d = spec({ loci: 6, seed: 12 });
    expect(new Set(d.loci).size).toBe(6);
    expect([...d.loci].sort((a, b) => LOCUS_IDS.indexOf(a) - LOCUS_IDS.indexOf(b))).toEqual(d.loci);
  });

  it('en la mezcla salen también los picos de la víctima, y son los más altos', () => {
    const d = spec({ mixed: true, seed: 41 });
    const pure = { ...d, mixed: false };
    const culprit = d.refs.find((r) => r.id === d.match)!;
    dnaSample(d).forEach((peaks, i) => {
      for (const a of d.victim[i]) expect(peaks).toContain(a);
      for (const a of culprit.alleles[i]) expect(peaks).toContain(a);
      expect(peaks).toEqual([...peaks].sort((a, b) => a - b));
    });
    // Sin mezcla, la muestra es exactamente el culpable.
    dnaSample(pure).forEach((peaks, i) => expect(peaks).toEqual([...new Set(culprit.alleles[i])].sort((a, b) => a - b)));
    // Un pico solo de la víctima (no compartido) es más alto que uno solo del culpable heterocigoto.
    let compared = 0;
    for (let seed = 1; seed <= 60; seed++) {
      const m = spec({ mixed: true, seed });
      const c = m.refs.find((r) => r.id === m.match)!;
      dnaPeaks(m).forEach((peaks, i) => {
        const onlyV = peaks.filter((p) => m.victim[i].includes(p.allele) && !c.alleles[i].includes(p.allele));
        const onlyC = peaks.filter((p) => c.alleles[i].includes(p.allele) && !m.victim[i].includes(p.allele));
        if (c.alleles[i][0] === c.alleles[i][1] || m.victim[i][0] === m.victim[i][1]) return;
        for (const v of onlyV) for (const k of onlyC) {
          compared++;
          expect(v.h).toBeGreaterThan(k.h);
        }
      });
    }
    expect(compared).toBeGreaterThan(20);
    for (const peaks of dnaPeaks(d)) for (const p of peaks) expect(p.h).toBeGreaterThan(0), expect(p.h).toBeLessThanOrEqual(1);
  });

  it('dnaFitsAt mira un solo marcador', () => {
    const d = spec({ seed: 9 });
    const innocent = d.refs.find((r) => r.id !== d.match && dnaFitCount(d, r) < d.loci.length)!;
    const bad = d.loci.findIndex((_, i) => !dnaFitsAt(d, innocent, i));
    expect(bad).toBeGreaterThanOrEqual(0);
    expect(innocent.alleles[bad].some((a) => !dnaSample(d)[bad].includes(a))).toBe(true);
  });

  it('las comprobaciones pillan los errores de un caso escrito', () => {
    const d = spec({ seed: 3 });
    expect(dnaErrors({ ...d, loci: d.loci.slice(0, 2) }).join()).toMatch(/tres marcadores/);
    expect(dnaErrors({ ...d, loci: [d.loci[0], d.loci[0], ...d.loci.slice(2)] }).join()).toMatch(/repetidos/);
    expect(dnaErrors({ ...d, loci: ['XX', ...d.loci.slice(1)] }).join()).toMatch(/desconocido XX/);
    expect(dnaErrors({ ...d, match: 'zz' }).join()).toMatch(/no está entre las referencias/);
    // Dos referencias que caben: ambiguo.
    const twin = { ...d, refs: d.refs.map((r) => (r.id === 's1' ? { ...r, alleles: d.refs.find((x) => x.id === d.match)!.alleles } : r)) };
    expect(dnaErrors(twin).join()).toMatch(/cabe\(n\) s1, s3/);
    // Alelo fuera de rango.
    const wild = { ...d, victim: d.victim.map((x, i) => (i === 0 ? ([99, 99] as [number, number]) : x)) };
    expect(dnaErrors(wild).join()).toMatch(/alelo 99/);
    expect(dnaErrors({ ...d, refs: d.refs.slice(0, 1) }).join()).toMatch(/dos referencias/);
  });
});

describe('ADN: la tarea y los textos', () => {
  it('opciones con los nombres, respuesta y papel de forense', () => {
    const d = spec({ seed: 21 });
    const names = { s1: 'Ana Ruiz', s2: 'Bruno Sanz', s3: 'Carla Vidal', s4: 'Dani Pons' };
    const t = dnaTask('es', { id: 'x', dna: d, names, reveals: [] });
    expect(t.role).toBe('forensic');
    expect(t.kind).toBe('dna');
    expect(t.options.map((o) => o.label)).toEqual(Object.values(names));
    expect(t.options.map((o) => o.id)).toEqual(dnaOptionIds(d));
    expect(t.answer).toBe(dnaAnswer(d));
    const c = generateCase(dnaParams(1)[0], 'es');
    expect(checkAnswer(c, t, 's3', { solved: {} })).toBe(true);
    expect(checkAnswer(c, t, 's1', { solved: {} })).toBe(false);
  });

  it('dos redacciones de la pista, ambas con el nombre, en los seis idiomas', () => {
    for (const lang of LANGS) {
      const T = DNA_TEXT[lang];
      expect(T.clue('Carla Vidal', 0)).toContain('Carla Vidal');
      expect(T.clue('Carla Vidal', 1)).toContain('Carla Vidal');
      expect(T.clue('Carla Vidal', 0)).not.toBe(T.clue('Carla Vidal', 1));
      expect(T.clue('X')).toBe(T.clue('X', 0));
      expect(T.story('Carla', 'Elena')).toContain('Carla');
      expect(T.story('Carla', 'Elena')).toContain('Elena');
      expect(T.hints).toHaveLength(2);
    }
  });

  it('los textos fijos se traducen en los casos escritos en español', () => {
    for (const lang of LANGS) {
      if (lang === 'es') continue;
      registerDicts(lang, { 'prueba-dna': { x: 'y' } });
      const d = dictFor(lang, 'prueba-dna')!;
      for (const k of ['title', 'prompt', 'question'] as const) expect(d[textHash(DNA_TEXT.es[k])]).toBe(DNA_TEXT[lang][k]);
      expect(d[textHash(DNA_TEXT.es.hints[1])]).toBe(DNA_TEXT[lang].hints[1]);
    }
  });
});

describe('ADN en los generados (versión 10)', () => {
  it('la versión 9 nunca lo lleva; en la 10 sale y solo cuando hubo forcejeo', () => {
    let n = 0;
    for (let seed = 1; seed <= 300; seed++)
      for (const difficulty of [1, 2, 3, 4] as const) {
        const old = { seed, difficulty, minutes: 40, v: 9 };
        expect(usesDna(old)).toBe(false);
        expect(buildSkeleton(old).dna).toBeUndefined();
        const p = { ...old, v: 10 };
        const s = buildSkeleton(p);
        expect(Boolean(s.dna)).toBe(techSet(p).has('dna'));
        if (s.dna) {
          n++;
          expect(STRUGGLE).toContain(s.method);
          expect(s.techs).toContain('dna');
        }
      }
    expect(n).toBeGreaterThan(40);
  });

  it('el culpable es la coincidencia; marcadores, mezcla y cuentas según el nivel', () => {
    for (const p of dnaParams(60)) {
      const s = buildSkeleton(p);
      const d = s.dna!;
      expect(dnaErrors(d)).toEqual([]);
      expect(d.match).toBe(s.suspects[s.culprit].id);
      expect(d.refs.map((r) => r.id)).toEqual(s.suspects.map((x) => x.id));
      expect(d.loci).toHaveLength(p.difficulty <= 2 ? 4 : p.difficulty === 3 ? 5 : 6);
      expect(d.mixed).toBe(p.difficulty >= 3);
      expect(d.calc).toBe(p.difficulty >= 3 ? 'manual' : 'auto');
      // El ADN no rompe la unicidad de la solución.
      expect(candidates(s).map((x) => x.id)).toEqual([s.suspects[s.culprit].id]);
    }
  });

  it('tarea, pista y validez en los seis idiomas', () => {
    for (const p of dnaParams(24)) {
      const s = buildSkeleton(p);
      for (const lang of LANGS) {
        const c = generateCase(p, lang);
        expect(validateCase(c), `${p.seed} · ${p.difficulty} · ${lang}`).toEqual([]);
        const t = c.tasks.find((x) => x.id === 'g-dna') as DnaTask;
        expect(t.kind).toBe('dna');
        expect(t.role).toBe('forensic');
        expect(t.requires).toEqual(['g-body']);
        expect(t.answer).toBe(s.suspects[s.culprit].id);
        const culprit = c.suspects.find((x) => x.id === c.solution.suspectId)!;
        expect(t.options.find((o) => o.id === t.answer)!.label).toBe(culprit.name);
        expect(c.clues['c-dna'].text).toContain(culprit.name);
        expect([0, 1].map((k) => post(lang, DNA_TEXT[lang].clue(culprit.name, k)))).toContain(c.clues['c-dna'].text);
      }
    }
  });
});
