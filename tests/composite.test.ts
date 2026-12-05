// Fase 28: retrato robot. El testigo describe cuatro rasgos de la cara del culpable (pelo, ojos, nariz y un detalle) y
// el montaje lo señala si esos rasgos lo distinguen de los demás. Modelo, tarea/textos y el generador (versión 8).
import { describe, expect, it } from 'vitest';
import {
  SLOTS,
  VALUES,
  applyComposite,
  compositeAnswer,
  compositeErrors,
  compositePlan,
  extraValue,
  faceCode,
  hairValue,
  slotValue,
} from '../src/game/composite';
import { COMPOSITE_TEXT, compositeClue, compositeTask } from '../src/game/compositeText';
import { dictFor, registerDicts, textHash } from '../src/game/i18n';
import { rng } from '../src/game/rng';
import { generateCase } from '../src/game/gen';
import { usesComposite } from '../src/game/gen/skeleton';
import { checkAnswer, validateCase } from '../src/game/engine';
import { faceOf } from '../src/ui/face';
import { LANGS, type CompositeSlot, type CompositeTask, type GenParams, type Outfit, type Person } from '../src/game/types';

type Sus = Pick<Person, 'id' | 'gender' | 'avatar' | 'age' | 'outfit'>;
const OUTFITS: Outfit[] = ['casual', 'suit', 'chef', 'uniform', 'worker', 'press'];

/** Un reparto de sospechosos a partir de una semilla (caras deterministas de faceOf). */
function castOf(seed: number, n: number): Sus[] {
  const r = rng(seed);
  return Array.from({ length: n }, (_, i) => ({
    id: `s${i + 1}`,
    gender: r.bool() ? 'f' : 'm',
    avatar: r.int(1000),
    age: r.range(24, 70),
    outfit: r.pick(OUTFITS),
  }));
}

/** Generados de la versión 8 que llevan retrato robot (se decide al renderizar). */
function compositeParams(n: number): { p: GenParams; c: ReturnType<typeof generateCase> }[] {
  const out: { p: GenParams; c: ReturnType<typeof generateCase> }[] = [];
  for (let seed = 1; out.length < n && seed < 4000; seed++)
    for (const difficulty of [1, 2, 3, 4] as const) {
      const p = { seed: seed * 1733, difficulty, minutes: 40, v: 8 };
      if (!usesComposite(p)) continue;
      const c = generateCase(p, 'es');
      if (c.tasks.some((t) => t.id === 'g-composite') && out.length < n) out.push({ p, c });
    }
  return out;
}

describe('retrato robot: el modelo', () => {
  it('cada rasgo tosco sale de la cara: pelo, ojos, nariz y detalle', () => {
    const f = faceOf({ gender: 'm', avatar: 7, age: 40, outfit: 'suit' });
    expect(VALUES.hair).toContain(hairValue(f));
    expect(VALUES.extra).toContain(extraValue(f));
    expect(VALUES.eyes).toContain(slotValue(f, 'eyes'));
    expect(VALUES.nose).toContain(slotValue(f, 'nose'));
    expect(faceCode(f)).toBe(SLOTS.map((s) => slotValue(f, s)).join('|'));
  });

  it('el montaje es ida y vuelta: armar con las claves da esa misma cara', () => {
    const base = faceOf({ gender: 'f', avatar: 12, age: 33, outfit: 'press' });
    for (const hair of VALUES.hair)
      for (const extra of VALUES.extra) {
        const keys: Record<CompositeSlot, string> = { hair, eyes: 'hooded', nose: 'hooked', extra };
        expect(faceCode(applyComposite(base, keys))).toBe(SLOTS.map((s) => keys[s]).join('|'));
      }
  });

  it('solo arma el retrato si el culpable es único; si no, null', () => {
    let made = 0;
    let skipped = 0;
    for (let s = 1; s <= 400; s++) {
      const cast = castOf(s * 97, 4 + (s % 3));
      const plan = compositePlan(rng(s), cast, cast[0].id);
      if (!plan) {
        skipped++;
        continue;
      }
      made++;
      // El código montado es la cara del culpable…
      expect(plan.answer).toBe(faceCode(plan.base));
      // …y nadie más encaja en los cuatro rasgos.
      const faces = cast.map((x) => faceOf(x));
      const mine = SLOTS.map((_s, i) => plan.slots[i].answer);
      expect(faces.filter((f) => SLOTS.every((sl, i) => slotValue(f, sl) === mine[i])).length).toBe(1);
      // Cada ranura trae sus cuatro opciones y la respuesta entre ellas.
      plan.slots.forEach((sl) => {
        expect([...sl.options].sort()).toEqual([...VALUES[sl.key]].sort());
        expect(sl.options).toContain(sl.answer);
      });
    }
    expect(made).toBeGreaterThan(0);
    expect(skipped).toBeGreaterThan(0);
  });

  it('con menos de tres sospechosos no hay retrato', () => {
    expect(compositePlan(rng(1), castOf(5, 2), 's1')).toBeNull();
  });
});

describe('retrato robot: la tarea y los textos', () => {
  it('ranuras localizadas, respuesta montada y pista', () => {
    // Un plan garantizado (buscamos uno que sí salga) y la tarea en español.
    let p = compositePlan(rng(5), castOf(123, 5), 's1');
    for (let s = 1; !p && s < 800; s++) p = compositePlan(rng(s), castOf(s * 29, 5), 's1');
    expect(p).not.toBeNull();
    const t = compositeTask('es', { id: 'x', plan: p!, calc: 'manual', reveals: [] });
    expect(t.role).toBe('interrogator');
    expect(t.kind).toBe('composite');
    expect(t.slots.map((sl) => sl.key)).toEqual([...SLOTS]);
    expect(t.answer).toBe(compositeAnswer(t.slots));
    expect(compositeErrors(t)).toEqual([]);
    // Cada opción trae su etiqueta en español.
    t.slots.forEach((sl) => sl.options.forEach((o) => expect(o.label).toBe(COMPOSITE_TEXT.es.values[sl.key][o.id])));
    // La tarea se comprueba contra un caso generado: bien la respuesta, mal un detalle distinto.
    const cast = compositeParams(1)[0];
    const gt = cast.c.tasks.find((x) => x.id === 'g-composite') as CompositeTask;
    expect(checkAnswer(cast.c, gt, gt.answer, { solved: {} })).toBe(true);
    const wrongExtra = VALUES.extra.find((v) => v !== gt.slots[3].answer)!;
    const wrong = [...gt.slots.slice(0, 3).map((sl) => sl.answer), wrongExtra].join('|');
    expect(checkAnswer(cast.c, gt, wrong, { solved: {} })).toBe(false);
  });

  it('la pista arma la descripción en español y alemán', () => {
    const keys: Record<CompositeSlot, string> = { hair: 'curly', eyes: 'almond', nose: 'hooked', extra: 'glasses' };
    expect(compositeClue('es', keys)).toBe('Retrato robot: quien huía tenía esta cara: pelo rizado, ojos rasgados, nariz aguileña, con gafas.');
    expect(compositeClue('de', keys)).toBe('Phantombild: die fliehende Person hatte dieses Gesicht: Haare lockig, Augen mandelförmig, Nase gebogen, mit Brille.');
    // La redacción alternativa (k=1) describe la misma cara con otras palabras.
    expect(compositeClue('es', keys, 1)).toBe('Retrato robot: la cara de quien escapaba: pelo rizado, ojos rasgados, nariz aguileña, con gafas.');
  });

  it('los textos y el vocabulario fijos se traducen en los casos escritos en español', () => {
    for (const lang of LANGS) {
      if (lang === 'es') continue;
      registerDicts(lang, { 'prueba-composite': { x: 'y' } });
      const d = dictFor(lang, 'prueba-composite')!;
      expect(d[textHash(COMPOSITE_TEXT.es.title)]).toBe(COMPOSITE_TEXT[lang].title);
      expect(d[textHash(COMPOSITE_TEXT.es.slots.hair)]).toBe(COMPOSITE_TEXT[lang].slots.hair);
      expect(d[textHash(COMPOSITE_TEXT.es.values.nose.hooked)]).toBe(COMPOSITE_TEXT[lang].values.nose.hooked);
      expect(d[textHash(COMPOSITE_TEXT.es.extraPhrase.glasses)]).toBe(COMPOSITE_TEXT[lang].extraPhrase.glasses);
    }
  });
});

describe('retrato robot en los generados (versión 8)', () => {
  it('la versión 7 no lo tiene; en la 8 sale en varios casos', () => {
    for (let seed = 1; seed <= 300; seed++)
      for (const difficulty of [1, 2, 3, 4] as const) expect(usesComposite({ seed, difficulty, minutes: 40, v: 7 })).toBe(false);
    expect(compositeParams(15).length).toBe(15);
  });

  it('el retrato señala al culpable; tarea, pista y validez en los seis idiomas', () => {
    for (const { p } of compositeParams(24)) {
      for (const lang of LANGS) {
        const c = generateCase(p, lang);
        expect(validateCase(c), `${p.seed} · ${p.difficulty} · ${lang}`).toEqual([]);
        const t = c.tasks.find((x) => x.id === 'g-composite') as CompositeTask;
        expect(t.kind).toBe('composite');
        expect(t.role).toBe('interrogator');
        expect(t.requires).toEqual(['g-notes']);
        expect(t.calc).toBe(p.difficulty >= 3 ? 'manual' : 'auto');
        expect(compositeErrors(t)).toEqual([]);
        // El culpable es el único sospechoso cuya cara da el código montado.
        const culprit = c.suspects.find((x) => x.id === c.solution.suspectId)!;
        expect(faceCode(faceOf(culprit))).toBe(t.answer);
        expect(c.suspects.filter((x) => faceCode(faceOf(x)) === t.answer).length).toBe(1);
      }
    }
  });
});
