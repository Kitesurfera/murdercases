// Fase 25: huellas de calzado (catálogo de suelas, desgaste, estatura por el paso y talla por la longitud) y la huella
// del culpable en el generador (versión 8).
import { describe, expect, it } from 'vitest';
import {
  MODELS,
  MODEL_IDS,
  WEARS,
  heightBand,
  heightFromStep,
  lenFromSize,
  lookalikeOf,
  modelName,
  shoeAnswer,
  shoeErrors,
  shoeOptionIds,
  shoeOptionSizes,
  shoeSpecFor,
  sizeFromLen,
  stepFromHeight,
} from '../src/game/shoe';
import { SHOE_TEXT, shoeClue, shoeTask } from '../src/game/shoeText';
import { dictFor, registerDicts, textHash } from '../src/game/i18n';
import { rng } from '../src/game/rng';
import { generateCase } from '../src/game/gen';
import { buildSkeleton, usesShoe } from '../src/game/gen/skeleton';
import { checkAnswer, validateCase } from '../src/game/engine';
import { LANGS, type GenParams, type ShoeSpec, type ShoeTask } from '../src/game/types';

const sample = (size = 42, height = 178): ShoeSpec => shoeSpecFor(rng(321), { size, height, calc: 'manual', seed: 9, model: 'trail' });

/** Generados de la versión 8 con huella de calzado. */
function shoeParams(n: number): GenParams[] {
  const out: GenParams[] = [];
  for (let seed = 1; out.length < n; seed++)
    for (const difficulty of [1, 2, 3, 4] as const) {
      const p = { seed: seed * 5171, difficulty, minutes: 40, v: 8 };
      if (usesShoe(p) && buildSkeleton(p).shoe && out.length < n) out.push(p);
    }
  return out;
}

describe('huellas de calzado: el modelo', () => {
  it('la talla y la longitud se corresponden en todo el rango', () => {
    for (let size = 36; size <= 46; size++) {
      const len = lenFromSize(size);
      expect(sizeFromLen(len)).toBe(size);
    }
    // El paso y la estatura (ida y vuelta, con el redondeo).
    for (let h = 155; h <= 194; h++) expect(Math.abs(heightFromStep(stepFromHeight(h)) - h)).toBeLessThanOrEqual(2);
    expect(heightBand(179)).toEqual([175, 185]);
    expect(heightBand(172)).toEqual([165, 175]);
  });

  it('cada modelo tiene un parecido de su misma familia, y solo uno', () => {
    for (const id of MODEL_IDS) {
      const look = lookalikeOf(id);
      expect(look).not.toBe(id);
      expect(MODELS[look].tread).toBe(MODELS[id].tread);
      expect(MODELS[look].variant).not.toBe(MODELS[id].variant);
      expect(MODEL_IDS.filter((m) => MODELS[m].tread === MODELS[id].tread)).toHaveLength(2);
    }
  });

  it('una huella válida: catálogo con el bueno y su parecido, talla y opciones', () => {
    const d = sample();
    expect(shoeErrors(d)).toEqual([]);
    expect(d.catalog).toContain('trail');
    expect(d.catalog).toContain(lookalikeOf('trail'));
    expect(d.catalog.filter((m) => MODELS[m].tread === 'chevron')).toHaveLength(2);
    expect(d.size).toBe(42);
    expect(sizeFromLen(d.printLen)).toBe(42);
    expect(shoeOptionSizes(d)).toContain(42);
    expect(shoeOptionSizes(d)).toHaveLength(4);
    expect(shoeAnswer(d)).toBe('t42');
    expect(shoeOptionIds(d)).toContain('t42');
  });

  it('todas las tallas, estaturas, familias y desgastes salen válidos', () => {
    for (const model of MODEL_IDS)
      for (const size of [36, 39, 42, 45])
        for (let seed = 1; seed <= 8; seed++) {
          const d = shoeSpecFor(rng(seed * 17 + size), { size, height: 150 + ((seed * 7) % 45), calc: 'auto', seed, model });
          expect(shoeErrors(d), `${model} ${size} ${seed}`).toEqual([]);
          for (const w of [d.wear]) expect(WEARS).toContain(w);
        }
  });

  it('las comprobaciones pillan los errores de un caso escrito', () => {
    const d = sample();
    expect(shoeErrors({ ...d, printLen: d.printLen + 1 }).join()).toMatch(/no da la talla/);
    expect(shoeErrors({ ...d, catalog: d.catalog.filter((m) => m !== lookalikeOf('trail')) }).join()).toMatch(/parecido/);
    expect(shoeErrors({ ...d, catalog: d.catalog.filter((m) => m !== 'trail') }).join()).toMatch(/no está en el catálogo/);
    expect(shoeErrors({ ...d, catalog: [...d.catalog, 'sierra', 'sierra'] }).join()).toMatch(/repetidos|familia del bueno/);
  });
});

describe('huellas de calzado: la tarea y los textos', () => {
  it('opciones con su texto, respuesta y pista', () => {
    const d = sample(42, 178);
    const t = shoeTask('es', { id: 'x', shoe: d, reveals: [] });
    expect(t.role).toBe('csi');
    expect(t.options.map((o) => o.label)).toEqual(shoeOptionSizes(d).map((s) => `talla ${s}`));
    const c = generateCase(shoeParams(1)[0], 'es');
    expect(checkAnswer(c, t, 't42', { solved: {} })).toBe(true);
    expect(checkAnswer(c, t, 't41', { solved: {} })).toBe(false);
    expect(shoeClue('es', d)).toBe('Huella de calzado: Vektor Trail X3, talla 42. Por el paso, quien la dejó medía unos 175–185 cm.');
    expect(shoeClue('de', d)).toMatch(/^Schuhabdruck: Vektor Trail X3, Größe 42\. Am Schritt war die Person etwa 175–185 cm groß\.$/);
    expect(modelName('trail')).toBe('Vektor Trail X3');
  });

  it('los textos fijos y las tallas se traducen en los casos escritos en español', () => {
    for (const lang of LANGS) {
      if (lang === 'es') continue;
      registerDicts(lang, { 'prueba-shoe': { x: 'y' } });
      const d = dictFor(lang, 'prueba-shoe')!;
      expect(d[textHash(SHOE_TEXT.es.title)]).toBe(SHOE_TEXT[lang].title);
      expect(d[textHash(SHOE_TEXT.es.prompt)]).toBe(SHOE_TEXT[lang].prompt);
      expect(d[textHash(SHOE_TEXT.es.hints[0])]).toBe(SHOE_TEXT[lang].hints[0]);
      expect(d[textHash(SHOE_TEXT.es.size(42))]).toBe(SHOE_TEXT[lang].size(42));
    }
  });
});

describe('huellas de calzado en los generados (versión 8)', () => {
  it('la versión 7 no la tiene; en la 8 sale en varios y solo cuando la talla es prueba', () => {
    let n = 0;
    for (let seed = 1; seed <= 300; seed++)
      for (const difficulty of [1, 2, 3, 4] as const) {
        expect(usesShoe({ seed, difficulty, minutes: 40, v: 7 })).toBe(false);
        const p = { seed, difficulty, minutes: 40, v: 8 };
        const s = buildSkeleton(p);
        if (s.shoe) {
          n++;
          expect(s.dims).toContain('shoe');
        }
      }
    expect(n).toBeGreaterThan(30);
  });

  it('la talla y el paso salen del culpable; tarea, pista y validez en los seis idiomas', () => {
    for (const p of shoeParams(40)) {
      const s = buildSkeleton(p);
      const d = s.shoe!;
      expect(shoeErrors(d)).toEqual([]);
      expect(d.calc).toBe(p.difficulty >= 3 ? 'manual' : 'auto');
      expect(d.size).toBe(s.killer.shoe);
      expect(d.step).toBe(stepFromHeight(s.killer.height));
      for (const lang of LANGS) {
        const c = generateCase(p, lang);
        expect(validateCase(c), `${p.seed} · ${p.difficulty} · ${lang}`).toEqual([]);
        const t = c.tasks.find((x) => x.id === 'g-shoe') as ShoeTask;
        expect(t.kind).toBe('shoe');
        expect(t.role).toBe('csi');
        expect(t.requires).toEqual(['g-locker']);
        // La escena ya no trae el dato suelto de la talla: lo da la tarea de huella.
        const scene = c.tasks.find((x) => x.id === 'g-scene') as Extract<(typeof c.tasks)[number], { kind: 'search' }>;
        expect(scene.scene.items.some((it) => it.id === 'shoe')).toBe(false);
        expect(c.clues['c-shoe'].text).toBe(shoeClue(SHOE_TEXT[lang], d));
        expect(c.solution.story.join(' ')).toContain(String(d.size));
      }
    }
  });
});
