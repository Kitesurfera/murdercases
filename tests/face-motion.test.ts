import { afterEach, describe, expect, it, vi } from 'vitest';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import {
  confrontFace,
  doubleBlink,
  GAZE_X,
  GAZE_Y,
  liveLook,
  nextBlink,
  nextGaze,
  nextSwallow,
  startleBeats,
  tellBeats,
  TELL_MAX_LEVEL,
} from '../src/ui/faceMotion';
import { FaceRig } from '../src/ui/LiveFace';
import { Mugshot } from '../src/ui/Portrait';

/** Números pseudoaleatorios repetibles. */
function seq(seed = 7) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 2 ** 32;
  };
}

const avg = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;

describe('cara viva: lo que no cambia de un momento a otro', () => {
  it('con nervios respira más deprisa, se balancea más, suda y se ruboriza', () => {
    const calm = liveLook(10);
    const tense = liveLook(85);
    expect(tense.breath).toBeLessThan(calm.breath);
    expect(tense.sway).toBeGreaterThan(calm.sway);
    expect(calm.sweat).toBe(0);
    expect(calm.flush).toBe(0);
    expect(tense.sweat).toBeGreaterThan(0.7);
    expect(tense.flush).toBeGreaterThan(0.7);
    expect(liveLook(100)).toEqual({ breath: 1.8, sway: 1.4, sweat: 1, flush: 1 });
    // Fuera de rango no se sale de 0–1.
    expect(liveLook(250).sweat).toBe(1);
    expect(liveLook(-20).flush).toBe(0);
  });
  it('el sudor empieza pasado el medio del medidor', () => {
    expect(liveLook(55).sweat).toBe(0);
    expect(liveLook(60).sweat).toBeGreaterThan(0);
  });
});

describe('cara viva: parpadeos, miradas y tragar saliva', () => {
  it('con nervios parpadea más a menudo (y más veces doble)', () => {
    const r = seq();
    const calm = avg(Array.from({ length: 400 }, () => nextBlink(10, r)));
    const tense = avg(Array.from({ length: 400 }, () => nextBlink(85, r)));
    expect(calm).toBeGreaterThan(3500);
    expect(tense).toBeLessThan(1600);
    const dCalm = Array.from({ length: 2000 }, () => doubleBlink(10, r)).filter(Boolean).length;
    const dTense = Array.from({ length: 2000 }, () => doubleBlink(90, r)).filter(Boolean).length;
    expect(dTense).toBeGreaterThan(dCalm);
  });

  it('tranquilo mira a la cámara; nervioso aparta la vista; enfadado la clava', () => {
    const r = seq(3);
    const away = (n: number, angry = false) => Array.from({ length: 800 }, () => nextGaze(n, r, angry)).filter((g) => Math.abs(g.gx) > 0.4).length / 800;
    expect(away(10)).toBeLessThan(0.35);
    expect(away(85)).toBeGreaterThan(0.55);
    expect(away(60, true)).toBeLessThan(0.2);
  });

  it('las pupilas no se salen del ojo y mirar abajo baja un poco el párpado', () => {
    const r = seq(11);
    for (const n of [0, 30, 50, 70, 90, 100])
      for (let i = 0; i < 300; i++) {
        const g = nextGaze(n, r);
        expect(Math.abs(g.gx)).toBeLessThanOrEqual(GAZE_X);
        expect(Math.abs(g.gy)).toBeLessThanOrEqual(GAZE_Y);
        expect(g.hold).toBeGreaterThan(0);
        expect(g.lid).toBeGreaterThanOrEqual(0);
        expect(g.lid).toBeLessThan(0.3);
        if (g.gy <= 0.3) expect(g.lid).toBe(0);
      }
  });

  it('con nervios traga saliva más a menudo', () => {
    const r = seq(5);
    expect(avg(Array.from({ length: 200 }, () => nextSwallow(10, r)))).toBeGreaterThan(25000);
    expect(avg(Array.from({ length: 200 }, () => nextSwallow(85, r)))).toBeLessThan(10000);
  });
});

describe('cara viva: el gesto de la mentira y el respingo', () => {
  it('el gesto de la mentira es leve: mirada abajo y a un lado, labios apretados, vuelta a la cámara y tragar saliva en unos dos segundos', () => {
    for (const side of [1, -1] as const) {
      const b = tellBeats(side);
      const away = b.find((x) => x.gaze)!;
      expect(Math.sign(away.gaze![0])).toBe(side);
      expect(away.gaze![1]).toBeGreaterThan(0.3);
      expect(b.some((x) => x.press)).toBe(true);
      expect(b.some((x) => x.gaze === null)).toBe(true);
      expect(b.some((x) => x.swallow)).toBe(true);
      expect(Math.max(...b.map((x) => x.at))).toBeLessThanOrEqual(2500);
    }
  });

  it('solo en los niveles fáciles, y nunca una vez pillado', () => {
    expect(TELL_MAX_LEVEL).toBe(2);
    expect(confrontFace({ difficulty: 1 }, 'Ana', false).tells).toBe(true);
    expect(confrontFace({ difficulty: 2 }, 'Ana', false).tells).toBe(true);
    expect(confrontFace({ difficulty: 3 }, 'Ana', false).tells).toBe(false);
    expect(confrontFace({ difficulty: 4 }, 'Ana', false).tells).toBe(false);
    expect(confrontFace({ difficulty: 1 }, 'Ana', true).tells).toBe(false);
    // Antes de la prueba está entero; pillado, nervioso. Lo mismo en todos los niveles.
    expect(confrontFace({ difficulty: 4 }, 'Ana', false).nerves).toBe(confrontFace({ difficulty: 1 }, 'Ana', false).nerves);
    expect(confrontFace({ difficulty: 1 }, 'Ana', true).nerves).toBeGreaterThan(75);
  });

  it('el respingo traga saliva solo si los nervios suben mucho', () => {
    expect(startleBeats(1, 10).some((b) => b.swallow)).toBe(false);
    expect(startleBeats(1, 20).some((b) => b.swallow)).toBe(true);
    expect(startleBeats(-1, 10)[0].flinch).toBeGreaterThan(0);
  });
});

/** Un <svg> de mentira: lo que toca FaceRig. */
function fakeSvg() {
  const vars: Record<string, string> = {};
  const classes = new Set<string>();
  const history: string[] = [];
  const el = {
    style: { setProperty: (k: string, v: string) => ((vars[k] = v), history.push(`${k}=${v}`)) },
    classList: {
      contains: (c: string) => classes.has(c),
      add: (c: string) => (classes.add(c), history.push(`+${c}`)),
      remove: (c: string) => void classes.delete(c),
    },
    getBoundingClientRect: () => ({}),
  };
  return { el: el as unknown as SVGSVGElement, vars, classes, history };
}

describe('cara viva: el motor', () => {
  afterEach(() => vi.useRealTimers());

  it('parpadea, mira y traga saliva solo, y al parar no hace nada más', () => {
    vi.useFakeTimers();
    const f = fakeSvg();
    const rig = new FaceRig(f.el, () => 85, () => false, seq(9));
    rig.start();
    vi.advanceTimersByTime(30_000);
    const blinks = f.history.filter((h) => h === '--lid=1').length;
    expect(blinks).toBeGreaterThan(10);
    expect(f.history.filter((h) => h.startsWith('--gx=')).length).toBeGreaterThan(10);
    expect(f.history.filter((h) => h === '+lf-swallow').length).toBeGreaterThanOrEqual(2);
    // Tras un parpadeo, el ojo se vuelve a abrir.
    vi.advanceTimersByTime(200);
    rig.stop();
    const n = f.history.length;
    vi.advanceTimersByTime(30_000);
    expect(f.history.length).toBe(n);
  });

  it('el gesto se impone al bucle de miradas mientras dura', () => {
    vi.useFakeTimers();
    vi.setSystemTime(0);
    const f = fakeSvg();
    const rig = new FaceRig(f.el, () => 30, () => false, seq(2));
    rig.start();
    rig.play(tellBeats(1));
    vi.advanceTimersByTime(320);
    expect(f.vars['--gx']).toBe('1.15');
    expect(f.vars['--gy']).toBe('0.55');
    vi.advanceTimersByTime(300);
    expect(f.classes.has('lf-press')).toBe(true);
    // Mientras mira abajo, el bucle de miradas no la mueve.
    vi.advanceTimersByTime(500);
    expect(f.vars['--gx']).toBe('1.15');
    vi.advanceTimersByTime(600);
    expect(f.vars['--gx']).toBe('0');
    expect(f.classes.has('lf-press')).toBe(false);
    vi.advanceTimersByTime(900);
    expect(f.history).toContain('+lf-swallow');
    rig.stop();
  });
});

describe('cara viva: el retrato', () => {
  const person = { gender: 'm' as const, avatar: 141, age: 55, outfit: 'suit' as const };
  it('sin cara viva el retrato no cambia (ni clases lf-, ni párpados, ni grano aparte)', () => {
    const html = renderToStaticMarkup(createElement(Mugshot, { person, size: 96 }));
    expect(html).not.toMatch(/lf-|live-face|mug-grain/);
    expect(html).toMatch(/feTurbulence/);
  });
  it('con cara viva: párpados y pupilas dentro de cada ojo, cejas, boca, rubor, sudor, nuez y el grano en otra capa', () => {
    const html = renderToStaticMarkup(createElement(Mugshot, { person, size: 96, mood: 'nervous', live: { nerves: 70, seed: 'x' } }));
    expect(html).toMatch(/class="live-face"/);
    expect(html.match(/class="lf-lid"/g)).toHaveLength(2);
    expect(html.match(/class="lf-pupils"/g)).toHaveLength(2);
    for (const c of ['lf-brows', 'lf-mouth', 'lf-flush', 'lf-sweat', 'lf-throat', 'lf-chest', 'lf-breathe', 'lf-sway', 'lf-nod', 'mug-grain']) expect(html).toContain(c);
    // Las variables del retrato salen de los nervios.
    expect(html).toContain('--sweat:0.43');
    expect(html).toContain('--breath:2.58s');
    expect(html).toContain('data-live="70"');
    // Las gotas del retrato quieto no se repiten.
    expect(html.match(/fill="#cfe6ff"/g)).toHaveLength(1);
  });
});
