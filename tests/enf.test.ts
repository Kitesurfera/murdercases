// Fase 27: zumbido de la red (curva de frecuencia → enganche en el registro de la red) y la datación de la grabación del
// culpable en el generador (versión 8).
import { describe, expect, it } from 'vitest';
import { DEV_MAX, GAP, LOG_MIN, REC, enfAnswer, enfBestOffset, enfError, enfErrors, enfMarkOffset, enfOptionIds, enfSpecFor, maxOffset } from '../src/game/enf';
import { ENF_TEXT, enfClue, enfTask } from '../src/game/enfText';
import { dictFor, registerDicts, textHash } from '../src/game/i18n';
import { rng } from '../src/game/rng';
import { generateCase } from '../src/game/gen';
import { buildSkeleton, usesEnf } from '../src/game/gen/skeleton';
import { checkAnswer, validateCase } from '../src/game/engine';
import { LANGS, type EnfTask, type GenParams } from '../src/game/types';

const sample = () => enfSpecFor(rng(321), { seed: 9, calc: 'manual', decoys: 3 });

/** Generados de la versión 8 con el zumbido de la red. */
function enfParams(n: number): GenParams[] {
  const out: GenParams[] = [];
  for (let seed = 1; out.length < n; seed++)
    for (const difficulty of [1, 2, 3, 4] as const) {
      const p = { seed: seed * 2731, difficulty, minutes: 40, v: 8 };
      if (usesEnf(p) && buildSkeleton(p).enf && out.length < n) out.push(p);
    }
  return out;
}

describe('zumbido de la red: el modelo', () => {
  it('la curva sale del registro y encaja justo en su minuto', () => {
    const d = sample();
    expect(d.rec).toEqual(d.log.slice(d.truth, d.truth + REC));
    expect(enfError(d.log, d.rec, d.truth)).toBe(0);
    expect(enfBestOffset(d)).toBe(d.truth);
  });

  it('encaja en un solo minuto: cualquier otro desfase queda lejos', () => {
    const d = sample();
    for (let o = 0; o <= maxOffset(); o++) if (o !== d.truth) expect(enfError(d.log, d.rec, o)).toBeGreaterThanOrEqual(GAP);
  });

  it('las desviaciones caben en el rango y los tamaños cuadran', () => {
    const d = sample();
    expect(d.log.length).toBe(LOG_MIN);
    expect(d.rec.length).toBe(REC);
    for (const v of d.log) expect(Math.abs(v)).toBeLessThanOrEqual(DEV_MAX);
  });

  it('el momento bueno apunta al minuto que encaja y los señuelos no', () => {
    const d = sample();
    expect(enfMarkOffset(d, enfAnswer(d))).toBe(d.truth);
    for (const id of enfOptionIds(d)) if (id !== enfAnswer(d)) expect(enfError(d.log, d.rec, enfMarkOffset(d, id))).toBeGreaterThanOrEqual(GAP);
  });

  it('miles de casos salen válidos, en 50 y 60 Hz, con relieve y señuelos repartidos', () => {
    let fifty = 0;
    let sixty = 0;
    for (let s = 0; s < 2000; s++) {
      for (const calc of ['auto', 'manual'] as const) {
        const d = enfSpecFor(rng(s * 131 + 7), { seed: s, calc, decoys: s % 2 ? 2 : 3 });
        expect(enfErrors(d)).toEqual([]);
        d.base === 50 ? fifty++ : sixty++;
        // offsets distintos y suficientemente separados
        const offs = d.marks.map((m) => m.off).sort((a, b) => a - b);
        for (let i = 1; i < offs.length; i++) expect(offs[i] - offs[i - 1]).toBeGreaterThanOrEqual(3);
      }
    }
    expect(fifty).toBeGreaterThan(0);
    expect(sixty).toBeGreaterThan(0);
  });

  it('detecta errores: una curva alterada ya no encaja', () => {
    const d = sample();
    const bad = { ...d, rec: d.rec.map((v, i) => (i === 2 ? v + 30 : v)) };
    expect(enfErrors(bad).length).toBeGreaterThan(0);
  });
});

describe('zumbido de la red: la tarea y los textos', () => {
  it('opciones con su hora, respuesta y pista', () => {
    const d = sample();
    const labels: Record<string, string> = Object.fromEntries(d.marks.map((m, i) => [m.id, m.id === 'real' ? '23:10' : `22:5${i}`]));
    const t = enfTask('es', { id: 'x', enf: d, labels, reveals: [] });
    expect(t.role).toBe('analyst');
    expect(t.kind).toBe('enf');
    expect(t.options.map((o) => o.id)).toEqual(enfOptionIds(d));
    expect(t.options.find((o) => o.id === 'real')!.label).toBe('23:10');
    expect(t.answer).toBe('real');
    const c = generateCase(enfParams(1)[0], 'es');
    expect(checkAnswer(c, t, 'real', { solved: {} })).toBe(true);
    expect(checkAnswer(c, t, d.marks.find((m) => m.id !== 'real')!.id, { solved: {} })).toBe(false);
    expect(enfClue('es', 'Ana', '23:10')).toBe('Zumbido de la red: la grabación de Ana se hizo a las 23:10, la hora de la muerte, y no a la hora que dice.');
    expect(enfClue('de', 'Ana', '23:10')).toBe('Netzbrummen: Anas Aufnahme entstand um 23:10, zur Todeszeit — nicht zur angegebenen Zeit.');
    // La redacción alternativa (k=1) data igual la grabación.
    expect(enfClue('es', 'Ana', '23:10', 1)).toBe('Zumbido de la red: la frecuencia de la red data la grabación de Ana a las 23:10; su coartada no se sostiene.');
  });

  it('los textos fijos se traducen en los casos escritos en español', () => {
    for (const lang of LANGS) {
      if (lang === 'es') continue;
      registerDicts(lang, { 'prueba-enf': { x: 'y' } });
      const d = dictFor(lang, 'prueba-enf')!;
      expect(d[textHash(ENF_TEXT.es.title)]).toBe(ENF_TEXT[lang].title);
      expect(d[textHash(ENF_TEXT.es.prompt)]).toBe(ENF_TEXT[lang].prompt);
      expect(d[textHash(ENF_TEXT.es.hints[1])]).toBe(ENF_TEXT[lang].hints[1]);
      expect(d[textHash(ENF_TEXT.es.question)]).toBe(ENF_TEXT[lang].question);
    }
  });
});

describe('zumbido de la red en los generados (versión 8)', () => {
  it('la versión 7 no lo tiene; en la 8 sale en varios casos', () => {
    let n = 0;
    for (let seed = 1; seed <= 300; seed++)
      for (const difficulty of [1, 2, 3, 4] as const) {
        expect(usesEnf({ seed, difficulty, minutes: 40, v: 7 })).toBe(false);
        if (buildSkeleton({ seed, difficulty, minutes: 40, v: 8 }).enf) n++;
      }
    expect(n).toBeGreaterThan(30);
  });

  it('la grabación es del culpable; tarea, pista y validez en los seis idiomas', () => {
    for (const p of enfParams(40)) {
      const s = buildSkeleton(p);
      const d = s.enf!;
      expect(enfErrors(d)).toEqual([]);
      expect(d.calc).toBe(p.difficulty >= 3 ? 'manual' : 'auto');
      for (const lang of LANGS) {
        const c = generateCase(p, lang);
        expect(validateCase(c), `${p.seed} · ${p.difficulty} · ${lang}`).toEqual([]);
        const t = c.tasks.find((x) => x.id === 'g-enf') as EnfTask;
        expect(t.kind).toBe('enf');
        expect(t.role).toBe('analyst');
        expect(t.requires).toEqual(['g-phone']);
        expect(t.answer).toBe('real');
        // La hora del momento bueno coincide con la hora de la muerte, y la pista nombra al culpable y esa hora.
        const realLabel = t.options.find((o) => o.id === 'real')!.label;
        const culprit = c.suspects.find((x) => x.id === c.solution.suspectId)!;
        expect(c.clues['c-enf'].text).toContain(culprit.name);
        expect(c.clues['c-enf'].text).toContain(realLabel);
      }
    }
  });
});

// `LOG_MIN` y `REC` se exportan para la pantalla; aquí solo comprobamos la ventana.
it('la ventana cabe en el registro', () => expect(REC).toBeLessThan(LOG_MIN));
