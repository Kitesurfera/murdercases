import { describe, expect, it } from 'vitest';
import {
  ARC_WEIGHTS,
  COVERS,
  NOMO,
  SIGN_KINDS,
  SIGN_STATES,
  angleOfQ,
  arcPoint,
  arcR,
  crossX,
  deathAnswer,
  deathErrors,
  deathOptionWindows,
  deathSpecFor,
  deathWindow,
  henssgeHours,
  henssgeLimit,
  henssgeQ,
  nomogramReading,
  rectalAt,
  rulerAngle,
  signInterval,
  stateAt,
  tickAngle,
  windowId,
} from '../src/game/deathtime';
import { rng } from '../src/game/rng';
import { buildSkeleton, candidates, usesDeathTime } from '../src/game/gen/skeleton';
import { generateCase } from '../src/game/gen';
import { validateCase } from '../src/game/engine';
import { LANGS } from '../src/game/types';

describe('hora de la muerte: modelo de Henssge', () => {
  it('Q empieza en 1, baja con el tiempo y más despacio cuanto más pesa el cuerpo', () => {
    expect(henssgeQ(0, 70)).toBeCloseTo(1, 6);
    expect(henssgeQ(5, 70)).toBeLessThan(henssgeQ(3, 70));
    expect(henssgeQ(5, 100)).toBeGreaterThan(henssgeQ(5, 60));
    // Meseta inicial: la primera hora casi no se enfría.
    expect(1 - henssgeQ(1, 70)).toBeLessThan(0.05);
  });

  it('leer las horas en el nomograma deshace el enfriamiento', () => {
    for (const [t, ta, w] of [[2, 18, 70], [5, 12, 90], [9, 20, 55], [14, 8, 110]]) {
      const tr = rectalAt(t, ta, w);
      expect(henssgeHours((tr - ta) / (37.2 - ta), w)).toBeCloseTo(t, 4);
    }
  });

  it('el margen del 95 % depende de Q y de si hay factor corrector', () => {
    expect(henssgeLimit(0.8, false)).toBe(2.8);
    expect(henssgeLimit(0.8, true)).toBe(2.8);
    expect(henssgeLimit(0.4, false)).toBe(3.2);
    expect(henssgeLimit(0.4, true)).toBe(4.5);
    expect(henssgeLimit(0.25, false)).toBe(4.5);
    expect(henssgeLimit(0.25, true)).toBe(7);
  });

  it('el factor corrector de la ropa y el aire cambia la lectura', () => {
    const base = { rectal: 33.5, ambient: 16, weight: 70 };
    const naked = nomogramReading({ ...base, cover: 'naked' });
    const coat = nomogramReading({ ...base, cover: 'coat' });
    const draught = nomogramReading({ ...base, cover: 'naked-draught' });
    expect(coat.hours).toBeGreaterThan(naked.hours);
    expect(draught.hours).toBeLessThan(naked.hours);
  });
});

describe('hora de la muerte: signos y ventana', () => {
  it('la tabla de signos está completa y cada estado que sale a las t horas incluye t', () => {
    for (const k of SIGN_KINDS) expect(Object.keys(SIGN_STATES[k]).length).toBeGreaterThan(1);
    for (let t = 0.5; t <= 20; t += 0.25)
      for (const k of SIGN_KINDS)
        for (const coin of [false, true]) {
          const [lo, hi] = signInterval({ kind: k, state: stateAt(k, t, coin) });
          expect(t).toBeGreaterThanOrEqual(lo);
          if (hi !== null) expect(t).toBeLessThanOrEqual(hi);
        }
  });

  it('en casos al azar, la ventana contiene la hora real y las opciones son distintas', () => {
    const r = rng(1919);
    for (let i = 0; i < 300; i++) {
      const at = 21 * 60 + r.int(150);
      const t = 2.5 + r.next() * 6;
      const d = deathSpecFor({
        at,
        t,
        ambient: 8 + r.int(15),
        weight: 50 + r.int(55),
        cover: COVERS[r.int(COVERS.length)].id,
        kinds: r.bool() ? ['rigor', 'livor', 'press', 'muscle'] : ['rigor', 'restiff', 'press', 'muscle', 'eyelid', 'pupil', 'cornea'],
        calc: r.bool() ? 'auto' : 'manual',
        coin: r.bool(),
      });
      const w = deathWindow(d);
      const real = at - t * 60;
      expect(real).toBeGreaterThanOrEqual(w.from - 3);
      expect(real).toBeLessThanOrEqual(w.to + 3);
      expect(deathErrors(d)).toEqual([]);
      const opts = deathOptionWindows(d);
      expect(opts.length).toBeGreaterThanOrEqual(3);
      expect(opts.map(windowId)).toContain(deathAnswer(d));
      for (const a of opts)
        for (const b of opts) if (a !== b) expect(Math.max(Math.abs(a.from - b.from), Math.abs(a.to - b.to))).toBeGreaterThanOrEqual(30);
      // El peso corregido cae cerca de un arco del nomograma.
      const wc = d.weight * COVERS.find((c) => c.id === d.cover)!.cf;
      expect(ARC_WEIGHTS.some((a) => Math.abs(a - wc) <= 1)).toBe(true);
    }
  });

  it('los signos estrechan la ventana del nomograma', () => {
    const d = deathSpecFor({ at: 22 * 60, t: 5, ambient: 18, weight: 80, cover: 'naked', kinds: ['rigor', 'restiff', 'press', 'muscle', 'eyelid', 'pupil', 'cornea'], calc: 'manual' });
    const rd = nomogramReading(d);
    const w = deathWindow(d);
    expect(w.hi - w.lo).toBeLessThan(2 * rd.limit);
    expect(deathErrors(d, 22 * 60 - 300)).toEqual([]);
    expect(deathErrors(d, 22 * 60 - 60)).toContain('la hora de la muerte cae fuera de la ventana');
  });
});

describe('hora de la muerte: geometría del nomograma', () => {
  it('la regla gira con Q y el cruce con cualquier par de temperaturas del mismo Q da el mismo ángulo', () => {
    expect(angleOfQ(0.3)).toBeGreaterThan(angleOfQ(0.9));
    const q = (33 - 20) / (37.2 - 20);
    expect(rulerAngle(crossX(33, 20))).toBeCloseTo(angleOfQ(q), 6);
  });

  it('las marcas de cada arco avanzan con las horas y todo cabe en el dibujo', () => {
    for (const w of ARC_WEIGHTS) {
      expect(tickAngle(w, 6)).toBeGreaterThan(tickAngle(w, 3));
      for (const q of [0.99, 0.2]) {
        const p = arcPoint(w, angleOfQ(q), NOMO.ring);
        expect(p.x).toBeGreaterThanOrEqual(0);
        expect(p.x).toBeLessThanOrEqual(NOMO.w);
        expect(p.y).toBeGreaterThanOrEqual(NOMO.top);
      }
      expect(arcR(w)).toBeLessThan(NOMO.ring);
    }
  });
});

describe('hora de la muerte en los casos generados (versión 4)', () => {
  it('Inspector y Leyenda llevan la tarea, con la hora real dentro de la ventana y las coartadas cubriéndola entera', () => {
    let n = 0;
    for (let seed = 1; seed <= 120; seed++)
      for (const difficulty of [3, 4] as const) {
        const p = { seed, difficulty, minutes: 60, v: 4 };
        const s = buildSkeleton(p);
        expect(usesDeathTime(p)).toBe(true);
        const w = s.window!;
        expect(s.tod).toBeGreaterThanOrEqual(w.from - 3);
        expect(s.tod).toBeLessThanOrEqual(w.to + 3);
        expect(w.to).toBeLessThan(s.found);
        for (const x of s.suspects) if (x.seen?.kind === 'alibi') expect(x.seen.from <= w.from && x.seen.to >= w.to).toBe(true);
        expect(candidates(s).map((x) => x.id)).toEqual([s.suspects[s.culprit].id]);
        for (const lang of LANGS) {
          const c = generateCase(p, lang);
          expect(validateCase(c)).toEqual([]);
          const t = c.tasks.find((x) => x.id === 'g-tod');
          expect(t?.kind).toBe('deathtime');
          if (t?.kind !== 'deathtime') continue;
          expect(t.role).toBe('forensic');
          expect(t.death.calc).toBe(difficulty >= 4 ? 'manual' : 'auto');
          expect(t.answer).toBe(windowId({ from: w.from, to: w.to }));
          const clue = c.clues['c-tod'];
          expect(clue.tod && clue.time === w.from && clue.until === w.to).toBe(true);
          // La hora de la muerte no entra en la cronología: no se sabe exacta.
          const order = c.tasks.find((x) => x.id === 'g-timeline');
          expect(order?.requires).toContain('g-tod');
        }
        n++;
      }
    expect(n).toBe(240);
  });

  it('los casos fáciles y los de versiones anteriores no cambian', () => {
    for (let seed = 1; seed <= 60; seed++)
      for (const difficulty of [1, 2, 3, 4] as const) {
        const v3 = generateCase({ seed, difficulty, minutes: 40, v: 3 }, 'es');
        expect(v3.tasks.some((t) => t.kind === 'deathtime')).toBe(false);
        if (difficulty <= 2) expect(generateCase({ seed, difficulty, minutes: 40, v: 4 }, 'es').tasks).toEqual(v3.tasks);
        else {
          // El resto del caso sale de la misma secuencia: mismos sospechosos, culpable y método.
          const v4 = buildSkeleton({ seed, difficulty, minutes: 40, v: 4 });
          const old = buildSkeleton({ seed, difficulty, minutes: 40, v: 3 });
          expect(v4.culprit).toBe(old.culprit);
          expect(v4.method).toBe(old.method);
          expect(v4.suspects.map((x) => x.name)).toEqual(old.suspects.map((x) => x.name));
        }
      }
  });
});
