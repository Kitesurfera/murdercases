// Fase 24: toxicología (cromatograma, recta de calibrado, umbrales y semividas) y la víctima sedada del generador
// (versión 8).
import { describe, expect, it } from 'vitest';
import {
  LOOKALIKE,
  SUBSTANCES,
  TARGETS,
  USUAL,
  areaRatio,
  concentration,
  halvings,
  identify,
  levelOf,
  toxAnswer,
  toxDelta,
  toxErrors,
  toxOptionIds,
  toxOptionMinutes,
  toxSpecFor,
} from '../src/game/tox';
import { TOX_TEXT, durText, toxClue, toxTask } from '../src/game/toxText';
import { dictFor, registerDicts, textHash } from '../src/game/i18n';
import { rng } from '../src/game/rng';
import { generateCase } from '../src/game/gen';
import { buildSkeleton, usesTox } from '../src/game/gen/skeleton';
import { checkAnswer, validateCase } from '../src/game/engine';
import { LANGS, type GenParams, type ToxLevel, type ToxSpec, type ToxTask } from '../src/game/types';

const sample = (level: ToxLevel = 'toxic', k = 2): ToxSpec =>
  toxSpecFor(rng(777), { target: 'zolpidem', level, k, usual: ['caffeine', 'omeprazole'], calc: 'manual', seed: 9 });

/** Generados de la versión 8 con la víctima sedada. */
function toxParams(n: number): GenParams[] {
  const out: GenParams[] = [];
  for (let seed = 1; out.length < n; seed++)
    for (const difficulty of [1, 2, 3, 4] as const) {
      const p = { seed: seed * 6151, difficulty, minutes: 40, v: 8 };
      if (usesTox(p) && buildSkeleton(p).tox && out.length < n) out.push(p);
    }
  return out;
}

describe('toxicología: el modelo', () => {
  it('cada sustancia buscada tiene su parecida a menos de 0,2 min, pero se distinguen con la tolerancia', () => {
    for (const t of TARGETS) {
      const l = LOOKALIKE[t]!;
      const gap = Math.abs(SUBSTANCES[t].rt - SUBSTANCES[l].rt);
      expect(gap).toBeLessThan(0.2);
      expect(gap).toBeGreaterThan(0.06);
      expect(identify(SUBSTANCES[t].rt, [l, t])).toBe(t);
      expect(identify(SUBSTANCES[l].rt, [l, t])).toBe(l);
    }
    expect(identify(5, [...USUAL])).toBeNull();
    for (const t of [...TARGETS, 'gbl', 'zaleplon', 'alprazolam', 'clonazepam'] as const) expect(SUBSTANCES[t].toxic!).toBeLessThan(SUBSTANCES[t].lethal!);
  });

  it('cociente, recta, nivel y semividas', () => {
    const d = sample();
    expect(toxErrors(d)).toEqual([]);
    const t = d.peaks.find((p) => p.sub === d.target)!;
    const is = d.peaks.find((p) => p.sub === 'is')!;
    expect(areaRatio(d)).toBeCloseTo(t.area / is.area, 3);
    expect(concentration(d)).toBeCloseTo((areaRatio(d) - d.calib.b) / d.calib.m, 3);
    expect(levelOf('zolpidem', 0.3)).toBe('therapeutic');
    expect(levelOf('zolpidem', 0.5)).toBe('toxic');
    expect(levelOf('zolpidem', 2.4)).toBe('lethal');
    expect(levelOf(d.target, concentration(d))).toBe('toxic');
    expect(halvings(d)).toBe(2);
    // Zolpidem: 2,5 h de semivida; dos semividas son 5 h.
    expect(toxDelta(d)).toBe(300);
    expect(toxAnswer(d)).toBe('h300');
  });

  it('cuatro opciones de menos a más, con la buena; con una sola semivida no hay «cero»', () => {
    const d = sample();
    expect(toxOptionMinutes(d)).toEqual([150, 300, 450, 600]);
    expect(toxOptionIds(d)).toContain(toxAnswer(d));
    const one = sample('toxic', 1);
    expect(toxOptionMinutes(one)).toEqual([150, 300, 450, 600]);
    expect(toxAnswer(one)).toBe('h150');
  });

  it('los tres niveles y todas las sustancias salen válidos', () => {
    for (const target of TARGETS)
      for (const level of ['therapeutic', 'toxic', 'lethal'] as const)
        for (let seed = 1; seed <= 40; seed++) {
          const r = rng(seed * 31 + target.length);
          const d = toxSpecFor(r, { target, level, k: r.range(1, 5), usual: r.shuffle(USUAL).slice(0, 3), calc: 'auto', seed });
          expect(toxErrors(d), `${target} ${level} ${seed}`).toEqual([]);
          // La tabla trae la parecida, y cada pico que no es el buscado lo explica la ficha.
          expect(d.library).toContain(LOOKALIKE[target]);
          for (const p of d.peaks) if (p.sub !== 'is' && p.sub !== target) expect(d.usual).toContain(p.sub);
        }
  });

  it('las comprobaciones pillan los errores de un caso escrito', () => {
    const d = sample();
    expect(toxErrors({ ...d, c0: d.c0 * 1.3 }).join()).toMatch(/semividas enteras/);
    expect(toxErrors({ ...d, level: 'lethal' }).join()).toMatch(/nivel toxic/);
    expect(toxErrors({ ...d, usual: ['caffeine'] }).join()).toMatch(/omeprazole no está en la ficha/);
    expect(toxErrors({ ...d, library: d.library.filter((x) => x !== 'caffeine') }).join()).toMatch(/caffeine no está en la tabla/);
  });
});

describe('toxicología: la tarea y los textos', () => {
  it('opciones con su texto, respuesta y pista', () => {
    const d = sample();
    const t = toxTask('es', { id: 'x', tox: d, reveals: [] });
    expect(t.options.map((o) => o.label)).toEqual(['2 h 30 min antes de morir', '5 h antes de morir', '7 h 30 min antes de morir', '10 h antes de morir']);
    const c = generateCase(toxParams(1)[0], 'es');
    expect(checkAnswer(c, t, t.answer, { solved: {} })).toBe(true);
    expect(checkAnswer(c, t, 'h150', { solved: {} })).toBe(false);
    expect(durText(30)).toBe('30 min');
    expect(durText(90)).toBe('1 h 30 min');
    expect(durText(120)).toBe('2 h');
    expect(toxClue('es', d, { at: 22 * 60 })).toBe(
      'Toxicología: dosis tóxica de zolpidem, tomada unas 5 h antes de morir (hacia las 17:00). Quien se la dio estaba con la víctima a esa hora.',
    );
    expect(toxClue('de', d, { from: 21 * 60, to: 22 * 60 })).toMatch(/^Toxikologie: toxische Dosis Zolpidem, etwa 5 h vor dem Tod eingenommen \(zwischen 16:00 und 17:00\)/);
    expect(toxClue('en', d)).not.toMatch(/\(/);
  });

  it('los textos fijos y las opciones se traducen en los casos escritos en español', () => {
    for (const lang of LANGS) {
      if (lang === 'es') continue;
      registerDicts(lang, { 'prueba-tox': { x: 'y' } });
      const d = dictFor(lang, 'prueba-tox')!;
      expect(d[textHash(TOX_TEXT.es.title)]).toBe(TOX_TEXT[lang].title);
      expect(d[textHash(TOX_TEXT.es.dose)]).toBe(TOX_TEXT[lang].dose);
      expect(d[textHash(TOX_TEXT.es.hints[0])]).toBe(TOX_TEXT[lang].hints[0]);
      expect(d[textHash('7 h 30 min antes de morir')]).toBe(TOX_TEXT[lang].before('7 h 30 min'));
      expect(d[textHash('1 h 30 min antes de morir')]).toBe(TOX_TEXT[lang].before('1 h 30 min'));
    }
  });
});

describe('toxicología en los generados (versión 8)', () => {
  it('la versión 7 no la tiene; en la 8 sale en unos tres de cada diez y en todos los niveles, nunca con veneno', () => {
    let n = 0;
    const levels = new Set<number>();
    for (let seed = 1; seed <= 200; seed++)
      for (const difficulty of [1, 2, 3, 4] as const) {
        expect(usesTox({ seed, difficulty, minutes: 40, v: 7 })).toBe(false);
        const p = { seed, difficulty, minutes: 40, v: 8 };
        if (usesTox(p)) (n++, levels.add(difficulty));
        const s = buildSkeleton(p);
        if (s.tox) expect(s.method).not.toBe('poison');
      }
    expect(n / 800).toBeGreaterThan(0.2);
    expect(n / 800).toBeLessThan(0.4);
    expect([...levels].sort()).toEqual([1, 2, 3, 4]);
  });

  it('sedada: la tarea, la pista con la hora, la cronología y la solución; válido en los seis idiomas', () => {
    for (const p of toxParams(40)) {
      const s = buildSkeleton(p);
      const d = s.tox!;
      expect(toxErrors(d)).toEqual([]);
      expect(d.calc).toBe(p.difficulty >= 3 ? 'manual' : 'auto');
      expect(d.level).toBe('toxic');
      const dt = toxDelta(d);
      expect(dt).toBeGreaterThanOrEqual(90);
      expect(dt).toBeLessThanOrEqual(p.difficulty >= 3 ? 300 : 150);
      for (const lang of LANGS) {
        const c = generateCase(p, lang);
        expect(validateCase(c), `${p.seed} · ${p.difficulty} · ${lang}`).toEqual([]);
        const t = c.tasks.find((x) => x.id === 'g-tox') as ToxTask;
        expect(t.kind).toBe('tox');
        expect(t.requires).toEqual(['g-autopsy']);
        const X = TOX_TEXT[lang];
        expect(c.clues['c-tox'].text).toBe(toxClue(X, d, s.window ?? { at: s.tod }));
        expect(c.solution.story.join(' ')).toContain(X.names[d.target]);
        if (!s.window) expect(c.clues['c-tox'].time).toBe(s.tod - dt);
        else expect(c.clues['c-tox'].until).toBe(s.window.to - dt);
      }
    }
  });
});
