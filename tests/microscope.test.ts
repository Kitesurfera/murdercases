// Fase 34: microscopio de comparación — el modelo de estrías, la tarea, los textos y el generador (versión 11).
import { describe, expect, it } from 'vitest';
import {
  GUNS,
  GUN_IDS,
  WINDOW,
  angDist,
  bestScore,
  evidenceMarks,
  landCentres,
  matchGun,
  microAligned,
  microAnswer,
  microErrors,
  microOptionIds,
  microScore,
  microSpecFor,
  sameClass,
  testMarks,
} from '../src/game/microscope';
import { MICRO_TEXT, microTask } from '../src/game/microscopeText';
import { dictFor, registerDicts, textHash } from '../src/game/i18n';
import { rng } from '../src/game/rng';
import { generateCase } from '../src/game/gen';
import { buildSkeleton, candidates, techSet, usesMicroscope } from '../src/game/gen/skeleton';
import { checkAnswer, validateCase } from '../src/game/engine';
import { LANGS, type GenParams, type Lang, type MicroSpec, type MicroTask } from '../src/game/types';
import type { GenText } from '../src/game/gen/text/types';
import { es as esGen } from '../src/game/gen/text/es';
import { en as enGen } from '../src/game/gen/text/en';
import { fr as frGen } from '../src/game/gen/text/fr';
import { pt as ptGen } from '../src/game/gen/text/pt';
import { it as itGen } from '../src/game/gen/text/it';
import { de as deGen } from '../src/game/gen/text/de';

const PACKS: Record<Lang, GenText> = { es: esGen, en: enGen, fr: frGen, pt: ptGen, it: itGen, de: deGen };
const post = (lang: Lang, s: string) => PACKS[lang].post?.(s) ?? s;

const IDS = ['s1', 's2', 's3', 's4', 's5'];
const spec = (seed: number, calc: 'auto' | 'manual' = 'auto'): MicroSpec => microSpecFor(rng(seed), { ids: IDS, match: 's2', calc, seed });

/** Generados de la versión 11 con microscopio. */
function microParams(n: number): GenParams[] {
  const out: GenParams[] = [];
  for (let seed = 1; out.length < n; seed++)
    for (const difficulty of [1, 2, 3, 4] as const) {
      const p = { seed: seed * 7919, difficulty, minutes: 40, v: 11 };
      if (out.length < n && buildSkeleton(p).micro) out.push(p);
    }
  return out;
}

describe('Microscopio: el modelo', () => {
  it('el catálogo: cinco pistolas de clases distintas, con alguna clase compartida', () => {
    expect(GUN_IDS).toHaveLength(5);
    for (const id of GUN_IDS) {
      expect(GUNS[id].lands).toBeGreaterThanOrEqual(5);
      expect(['R', 'L']).toContain(GUNS[id].twist);
    }
    // Al menos dos modelos comparten clase (así hay inocentes que no se descartan sin rodar).
    expect(GUN_IDS.some((a) => GUN_IDS.some((b) => a !== b && sameClass({ model: a }, { model: b })))).toBe(true);
  });

  it('solo el arma buena y el giro justo alinean; el resto se queda en la mitad como mucho (auto y manual)', () => {
    let worst = 0;
    for (let seed = 1; seed <= 80; seed++)
      for (const calc of ['auto', 'manual'] as const) {
        const d = spec(seed, calc);
        expect(microErrors(d), `${seed} · ${calc}`).toEqual([]);
        expect(microScore(d, d.match, d.offset)).toBeGreaterThanOrEqual(0.95);
        expect(microAligned(d, d.match, d.offset)).toBe(true);
        expect(microAligned(d, d.match, d.offset + 1)).toBe(false);
        for (const g of d.guns) {
          if (g.id === d.match) continue;
          expect(microAligned(d, g.id, d.offset)).toBe(false);
          worst = Math.max(worst, bestScore(d, g.id).score);
        }
        expect(bestScore(d, d.match).roll).toBe(d.offset);
      }
    expect(worst).toBeLessThanOrEqual(0.5);
  }, 30000); // recorre 80 semillas × 360 giros por arma: tarda con toda la batería en marcha

  it('siempre hay un inocente de la misma clase; en manual, la mitad, y la bala viene deformada', () => {
    for (let seed = 1; seed <= 60; seed++) {
      const a = spec(seed, 'auto');
      const m = spec(seed, 'manual');
      const same = (d: MicroSpec) => d.guns.filter((g) => g.id !== d.match && sameClass(g, matchGun(d))).length;
      expect(same(a)).toBeGreaterThanOrEqual(1);
      expect(same(m)).toBeGreaterThanOrEqual(Math.floor((IDS.length - 1) / 2));
      expect(a.damage).toEqual([]);
      expect(m.damage.length).toBeGreaterThan(0);
      for (const [lo, hi] of m.damage) {
        expect(hi - lo).toBeGreaterThanOrEqual(18);
        // Las marcas del tramo deformado no se ven.
        expect(evidenceMarks(m).some((x) => x.y >= lo && x.y <= hi)).toBe(false);
      }
    }
  });

  it('las marcas visibles caen en la ventana, ordenadas; la bala buena repite posición y grosor', () => {
    const d = spec(7);
    const ev = evidenceMarks(d);
    const te = testMarks(matchGun(d), d.offset);
    expect(ev.length).toBeGreaterThanOrEqual(8);
    for (const list of [ev, te]) {
      expect(list.every((x) => x.y >= 0 && x.y < WINDOW)).toBe(true);
      expect(list.map((x) => x.y)).toEqual([...list.map((x) => x.y)].sort((a, b) => a - b));
      expect(list.every((x) => [1, 2, 3].includes(x.w))).toBe(true);
    }
    expect(te).toEqual(ev);
    // Rodar un grado lo desalinea todo.
    expect(microScore(d, d.match, d.offset + 1)).toBeLessThan(0.5);
  });

  it('los campos siguen al giro y hay tantos como dice el modelo (en la vuelta entera)', () => {
    const d = spec(11);
    const g = matchGun(d);
    const all = new Set<number>();
    for (let r = 0; r < 360; r += 10) for (const c of landCentres(g, r)) all.add(Math.round(((c + r) % 360 + 360) % 360));
    expect(all.size).toBe(GUNS[g.model].lands);
    expect(angDist(350, 10)).toBe(20);
    expect(angDist(-5, 5)).toBe(10);
  });

  it('las comprobaciones pillan los errores de un caso escrito', () => {
    const d = spec(3);
    expect(microErrors({ ...d, guns: d.guns.slice(0, 1) }).join()).toMatch(/dos armas/);
    expect(microErrors({ ...d, match: 'zz' }).join()).toMatch(/no está entre las requisadas/);
    expect(microErrors({ ...d, guns: d.guns.map((g, i) => (i === 0 ? { ...g, model: 'xx' } : g)) }).join()).toMatch(/modelo xx/);
    expect(microErrors({ ...d, guns: d.guns.map((g, i) => (i === 0 ? { ...g, marks: g.marks.slice(0, 10) } : g)) }).join()).toMatch(/pocas marcas/);
    expect(microErrors({ ...d, offset: 400 }).join()).toMatch(/fuera de 0–359/);
    // Dos armas con el mismo cañón: la otra también se alinea.
    const twin = { ...d, guns: d.guns.map((g) => (g.id !== d.match && g.id === d.guns.find((x) => x.id !== d.match)!.id ? { ...matchGun(d), id: g.id } : g)) };
    expect(microErrors(twin).join()).toMatch(/casi se alinea/);
  });
});

describe('Microscopio: la tarea y los textos', () => {
  it('opciones con los nombres, respuesta y papel de criminalista', () => {
    const d = spec(21);
    const names = { s1: 'Ana Ruiz', s2: 'Bruno Sanz', s3: 'Carla Vidal', s4: 'Dani Pons', s5: 'Eva Gil' };
    const t = microTask('es', { id: 'x', micro: d, names, reveals: [] });
    expect(t.role).toBe('csi');
    expect(t.kind).toBe('microscope');
    expect(t.options.map((o) => o.label)).toEqual(Object.values(names));
    expect(t.options.map((o) => o.id)).toEqual(microOptionIds(d));
    expect(t.answer).toBe(microAnswer(d));
    const c = generateCase(microParams(1)[0], 'es');
    expect(checkAnswer(c, t, 's2', { solved: {} })).toBe(true);
    expect(checkAnswer(c, t, 's1', { solved: {} })).toBe(false);
  });

  it('dos redacciones de la pista con el nombre, la frase de la solución y el casquillo, en los seis idiomas', () => {
    for (const lang of LANGS) {
      const T = MICRO_TEXT[lang];
      expect(T.clue('Carla Vidal', 0)).toContain('Carla Vidal');
      expect(T.clue('Carla Vidal', 1)).toContain('Carla Vidal');
      expect(T.clue('Carla Vidal', 0)).not.toBe(T.clue('Carla Vidal', 1));
      expect(T.clue('X')).toBe(T.clue('X', 0));
      expect(T.story('Carla')).toContain('Carla');
      expect(T.hints).toHaveLength(2);
      expect(T.casingItem).toMatch(/9/);
      expect(T.casingClue).toMatch(/9/);
    }
  });

  it('los textos fijos se traducen en los casos escritos en español', () => {
    for (const lang of LANGS) {
      if (lang === 'es') continue;
      registerDicts(lang, { 'prueba-micro': { x: 'y' } });
      const d = dictFor(lang, 'prueba-micro')!;
      for (const k of ['title', 'prompt', 'question'] as const) expect(d[textHash(MICRO_TEXT.es[k])]).toBe(MICRO_TEXT[lang][k]);
      expect(d[textHash(MICRO_TEXT.es.hints[0])]).toBe(MICRO_TEXT[lang].hints[0]);
    }
  });
});

describe('Microscopio en los generados (versión 11)', () => {
  it('la versión 10 nunca lo lleva; en la 11 sale, y solo con disparo', () => {
    let n = 0;
    for (let seed = 1; seed <= 400; seed++)
      for (const difficulty of [1, 2, 3, 4] as const) {
        const old = { seed, difficulty, minutes: 40, v: 10 };
        expect(usesMicroscope(old)).toBe(false);
        expect(buildSkeleton(old).micro).toBeUndefined();
        const p = { ...old, v: 11 };
        const s = buildSkeleton(p);
        expect(Boolean(s.micro)).toBe(techSet(p).has('microscope'));
        if (s.micro) {
          n++;
          expect(s.method).toBe('shot');
          expect(s.weapon).toBe(1);
        }
      }
    expect(n).toBeGreaterThan(20);
  });

  it('el culpable es el dueño del arma buena; cuentas según el nivel; la solución sigue siendo única', () => {
    for (const p of microParams(30)) {
      const s = buildSkeleton(p);
      const d = s.micro!;
      expect(microErrors(d)).toEqual([]);
      expect(d.match).toBe(s.suspects[s.culprit].id);
      expect(d.guns.map((g) => g.id)).toEqual(s.suspects.map((x) => x.id));
      expect(d.calc).toBe(p.difficulty >= 3 ? 'manual' : 'auto');
      expect(candidates(s).map((x) => x.id)).toEqual([s.suspects[s.culprit].id]);
    }
  });

  it('tarea, pista, casquillo y validez en los seis idiomas', () => {
    for (const p of microParams(16)) {
      const s = buildSkeleton(p);
      for (const lang of LANGS) {
        const c = generateCase(p, lang);
        expect(validateCase(c), `${p.seed} · ${p.difficulty} · ${lang}`).toEqual([]);
        const t = c.tasks.find((x) => x.id === 'g-micro') as MicroTask;
        expect(t.kind).toBe('microscope');
        expect(t.role).toBe('csi');
        expect(t.requires).toEqual(['g-body']);
        expect(t.answer).toBe(s.suspects[s.culprit].id);
        const culprit = c.suspects.find((x) => x.id === c.solution.suspectId)!;
        expect(t.options.find((o) => o.id === t.answer)!.label).toBe(culprit.name);
        expect([0, 1].map((k) => post(lang, MICRO_TEXT[lang].clue(culprit.name, k)))).toContain(c.clues['c-micro'].text);
        expect(c.clues['c-weapon'].text).toBe(post(lang, MICRO_TEXT[lang].casingClue));
      }
    }
  });
});
