// Fase 23: insectos del cadáver (entomología forense) y el cuerpo escondido del generador (versión 8).
import { describe, expect, it } from 'vitest';
import {
  SPECIES,
  SPECIES_IDS,
  blockAdh,
  blockFor,
  blockStart,
  cumulative,
  insectAnswer,
  insectBlock,
  insectErrors,
  insectOptionBlocks,
  insectTrapBlocks,
  keyPath,
  l3Table,
  oldest,
  sceneTemp,
  slitsOf,
  specimenAdh,
  specimensFor,
  stationTemps,
} from '../src/game/insects';
import { INSECT_TEXT, blockLabel, insectWhen, insectsTask } from '../src/game/insectText';
import { dictFor, registerDicts, textHash } from '../src/game/i18n';
import { rng } from '../src/game/rng';
import { generateCase } from '../src/game/gen';
import { buildSkeleton, usesInsects } from '../src/game/gen/skeleton';
import { checkAnswer, validateCase } from '../src/game/engine';
import { LANGS, type GenParams, type InsectSpec, type InsectsTask } from '../src/game/types';

/** Un caso de prueba: Lucilia a unos 20 °C, larva de 12 mm, recogida a las 12:00 del 14 de julio. */
function sample(): InsectSpec {
  const r = rng(4242);
  const temps = stationTemps(r, 720, 30, 20);
  const cum = cumulative({ temps, offset: 2 }, SPECIES.lucilia.base);
  const specimens = specimensFor(r, 'lucilia', cum, 18, false)!;
  return { seed: 1, species: 'lucilia', specimens, date: { y: 2026, m: 7, d: 14 }, at: 720, temps, offset: 2, calc: 'manual' };
}

/** Generados de la versión 8 con cuerpo escondido. */
function hiddenParams(n: number): GenParams[] {
  const out: GenParams[] = [];
  for (let seed = 1; out.length < n; seed++)
    for (const difficulty of [1, 2, 3, 4] as const) {
      const p = { seed: seed * 7919, difficulty, minutes: 40, v: 8 };
      if (usesInsects(p) && out.length < n) out.push(p);
    }
  return out;
}

describe('insectos: el modelo', () => {
  it('la clave lleva a cada especie por un camino distinto', () => {
    const paths = SPECIES_IDS.map((sp) => JSON.stringify(keyPath(sp)));
    expect(new Set(paths).size).toBe(SPECIES_IDS.length);
    // La mosca de la carne no brilla: basta una pregunta. La azul, dos; las verdes, tres.
    expect(keyPath('sarcophaga')).toHaveLength(1);
    expect(keyPath('calliphora')).toHaveLength(2);
    expect(keyPath('lucilia')).toHaveLength(3);
  });

  it('las fases van en orden y la tabla del tercer estadio crece con la longitud', () => {
    for (const sp of SPECIES_IDS) {
      const d = SPECIES[sp];
      const vals = (['egg', 'l1', 'l2', 'l3', 'post', 'pupa'] as const).map((k) => d.adh[k]).filter((x): x is number => x !== undefined);
      expect([...vals].sort((a, b) => a - b)).toEqual(vals);
      const t = l3Table(sp);
      expect(t[0].adh).toBe(d.adh.l3);
      expect(t.at(-1)!.adh).toBe(d.adh.post);
      for (let i = 1; i < t.length; i++) expect(t[i].adh).toBeGreaterThan(t[i - 1].adh);
    }
    expect(SPECIES.sarcophaga.adh.egg).toBeUndefined();
    expect([slitsOf('l1'), slitsOf('l2'), slitsOf('l3'), slitsOf('post'), slitsOf('pupa')]).toEqual([1, 2, 3, 3, 0]);
  });

  it('la muestra más vieja manda: la pupa va por delante de la larva más larga', () => {
    const xs = [
      { id: 'a', stage: 'l3' as const, mm: 14, where: 'body' as const },
      { id: 'b', stage: 'pupa' as const, mm: 9, where: 'under' as const },
      { id: 'c', stage: 'l3' as const, mm: 15, where: 'body' as const },
    ];
    expect(oldest(xs).id).toBe('b');
    expect(oldest(xs.filter((x) => x.id !== 'b')).id).toBe('c');
  });

  it('los grados-hora: lo que pasa del umbral por 6 h, nunca negativo, con la corrección del lugar', () => {
    expect(blockAdh(20, 9)).toBe(66);
    expect(blockAdh(5, 9)).toBe(0);
    const d = { temps: [10, 20, 8], offset: 2 };
    expect(sceneTemp(d, 0)).toBe(12);
    expect(cumulative(d, 9)).toEqual([18, 96, 102]);
    expect(cumulative(d, 9, { noOffset: true })).toEqual([6, 72, 72]);
    expect(blockFor([18, 96, 102], 96)).toBe(1);
    expect(blockFor([18, 96, 102], 97)).toBe(2);
    expect(blockFor([18, 96, 102], 200)).toBe(-1);
  });

  it('la respuesta coincide con sumar hacia delante desde la puesta', () => {
    const d = sample();
    expect(insectErrors(d)).toEqual([]);
    const k = insectBlock(d);
    const need = specimenAdh(d.species, oldest(d.specimens));
    // Desde el principio del bloque k hasta la recogida, la larva tiene lo que necesita; desde el siguiente, no.
    const forward = (from: number) => d.temps.slice(0, from + 1).reduce((a, _t, i) => a + blockAdh(sceneTemp(d, i), SPECIES[d.species].base), 0);
    expect(forward(k)).toBeGreaterThanOrEqual(need);
    expect(forward(k - 1)).toBeLessThan(need);
    expect(insectAnswer(d)).toBe(`o${blockStart(d, k)}`);
  });

  it('cuatro opciones con la buena; las trampas dan otros bloques', () => {
    const d = sample();
    const opts = insectOptionBlocks(d);
    expect(opts).toHaveLength(4);
    expect(opts).toContain(insectBlock(d));
    expect([...opts].sort((a, b) => b - a)).toEqual(opts);
    // Sin restar el umbral, la suma llega antes (un bloque más reciente).
    expect(insectTrapBlocks(d)[0]).toBeLessThan(insectBlock(d));
  });

  it('la tarea: etiquetas de bloque, respuesta y pista con el día de la semana', () => {
    const d = sample();
    const t = insectsTask('es', { id: 'x', insects: d, reveals: [] });
    expect(t.options.map((o) => o.id)).toContain(t.answer);
    const c = generateCase(hiddenParams(1)[0], 'es');
    expect(checkAnswer(c, t, t.answer, { solved: {} })).toBe(true);
    expect(checkAnswer(c, t, t.options.find((o) => o.id !== t.answer)!.id, { solved: {} })).toBe(false);
    expect(blockLabel(d.date, -360)).toBe('13/07 · 18:00–24:00');
    expect(blockLabel(d.date, 360)).toBe('14/07 · 06:00–12:00');
    expect(t.scene).toMatch(/2 °C más que en la calle/);
    expect(insectWhen('es', d)).toMatch(/^el (lunes|martes|miércoles|jueves|viernes|sábado|domingo) \d+, entre las \d\d:00 y las \d\d:00$/);
    expect(insectWhen('de', d)).toMatch(/^am \w+, dem \d+\., zwischen/);
  });

  it('los textos fijos de la tarea se traducen en los casos escritos en español', () => {
    for (const lang of LANGS) {
      if (lang === 'es') continue;
      registerDicts(lang, { 'prueba-insectos': { x: 'y' } });
      const d = dictFor(lang, 'prueba-insectos')!;
      expect(d[textHash(INSECT_TEXT.es.title)]).toBe(INSECT_TEXT[lang].title);
      expect(d[textHash(INSECT_TEXT.es.hints[1])]).toBe(INSECT_TEXT[lang].hints[1]);
    }
  });
});

describe('insectos en los generados (versión 8)', () => {
  it('la versión 7 no los tiene; en la 8 salen en unos tres de cada diez y en todos los niveles', () => {
    let n = 0;
    const levels = new Set<number>();
    for (let seed = 1; seed <= 200; seed++)
      for (const difficulty of [1, 2, 3, 4] as const) {
        expect(usesInsects({ seed, difficulty, minutes: 40, v: 7 })).toBe(false);
        if (usesInsects({ seed, difficulty, minutes: 40, v: 8 })) (n++, levels.add(difficulty));
      }
    expect(n / 800).toBeGreaterThan(0.2);
    expect(n / 800).toBeLessThan(0.4);
    expect([...levels].sort()).toEqual([1, 2, 3, 4]);
  });

  it('cuerpo escondido: sin Henssge, estómago con la hora, insectos con el día; válido en los seis idiomas', () => {
    for (const p of hiddenParams(40)) {
      const s = buildSkeleton(p);
      expect(s.hidden, `${p.seed}`).toBeTruthy();
      expect(s.death).toBeUndefined();
      const h = s.hidden!;
      expect(insectErrors(h.insects)).toEqual([]);
      expect(h.insects.calc).toBe(p.difficulty >= 3 ? 'manual' : 'auto');
      expect(h.insects.offset === 0).toBe(p.difficulty <= 2);
      // La comida, horas antes de la muerte según lo que queda en el estómago.
      expect(s.tod - h.meal).toBeCloseTo(((100 - h.pct) / 20) * 60, -1);
      // Las moscas llegan después de la muerte y antes de la recogida.
      const ovi = h.days * 1440 + blockStart(h.insects, insectBlock(h.insects));
      expect(ovi).toBeGreaterThan(s.tod);
      expect(ovi).toBeLessThan(h.days * 1440 + h.insects.at);
      expect(h.found).toBeLessThan(h.insects.at);
      expect(!!s.window).toBe(p.difficulty >= 3);
      for (const lang of LANGS) {
        const c = generateCase(p, lang);
        expect(validateCase(c), `${p.seed} · ${p.difficulty} · ${lang}`).toEqual([]);
        const ins = c.tasks.find((t) => t.id === 'g-insects') as InsectsTask;
        expect(ins.kind).toBe('insects');
        expect(ins.title).toBe(INSECT_TEXT[lang].title);
        expect(c.tasks.find((t) => t.id === 'g-timeline')!.requires).toContain('g-insects');
        expect(c.tasks.some((t) => t.kind === 'deathtime')).toBe(false);
        expect(c.clues['c-insects'].text).toContain(insectWhen(lang, h.insects));
        expect(c.intro.join(' ')).toContain(String(h.days));
      }
    }
  });
});
