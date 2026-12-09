// Fase 33: pelos y fibras (cinta adhesiva y microscopio) — el modelo, la tarea, los textos y el generador (versión 10).
import { describe, expect, it } from 'vitest';
import { FABRICS, HAIR_COLOURS, fibreAnswer, fibreErrors, fibreOptionIds, fibreSpecFor, pulledTrace } from '../src/game/fibres';
import { FIBRE_TEXT, fibreClue, fibreTask } from '../src/game/fibresText';
import { dictFor, registerDicts, textHash } from '../src/game/i18n';
import { rng } from '../src/game/rng';
import { generateCase } from '../src/game/gen';
import { STRUGGLE, buildSkeleton, candidates, techSet, usesFibres } from '../src/game/gen/skeleton';
import { checkAnswer, validateCase } from '../src/game/engine';
import { LANGS, type FibreSpec, type FibreTask, type GenParams, type HairColour, type Lang } from '../src/game/types';
import type { GenText } from '../src/game/gen/text/types';
import { es as esGen } from '../src/game/gen/text/es';
import { en as enGen } from '../src/game/gen/text/en';
import { fr as frGen } from '../src/game/gen/text/fr';
import { pt as ptGen } from '../src/game/gen/text/pt';
import { it as itGen } from '../src/game/gen/text/it';
import { de as deGen } from '../src/game/gen/text/de';

// El generador pasa cada texto por el retoque del idioma (elisiones y contracciones).
const PACKS: Record<Lang, GenText> = { es: esGen, en: enGen, fr: frGen, pt: ptGen, it: itGen, de: deGen };
const post = (lang: Lang, s: string) => PACKS[lang].post?.(s) ?? s;

const spec = (o: Partial<{ hair: HairColour; victimHair: HairColour; manual: boolean; trap: boolean; seed: number }> = {}): FibreSpec =>
  fibreSpecFor(rng(o.seed ?? 31), {
    hair: o.hair ?? 'red',
    victimHair: o.victimHair ?? 'black',
    calc: o.manual ? 'manual' : 'auto',
    trap: o.trap ?? false,
    seed: 4,
  });

/** Generados de la versión 10 con pelos y fibras. */
function fibreParams(n: number): GenParams[] {
  const out: GenParams[] = [];
  for (let seed = 1; out.length < n; seed++)
    for (const difficulty of [1, 2, 3, 4] as const) {
      const p = { seed: seed * 6007, difficulty, minutes: 40, v: 10 };
      if (out.length < n && buildSkeleton(p).fibres) out.push(p);
    }
  return out;
}

describe('pelos y fibras: el modelo', () => {
  it('todas las combinaciones de colores, niveles y trampa salen válidas', () => {
    let seed = 1;
    for (const hair of HAIR_COLOURS)
      for (const victimHair of HAIR_COLOURS)
        for (const manual of [false, true])
          for (const trap of [false, true]) {
            const d = spec({ hair, victimHair, manual, trap, seed: seed++ });
            expect(fibreErrors(d), `${hair} · ${victimHair} · ${manual} · ${trap}`).toEqual([]);
            expect(pulledTrace(d)!.colour).toBe(hair);
            expect(FABRICS).toContain(d.fabric);
          }
  });

  it('cuántos restos levanta la cinta según el nivel', () => {
    const kinds = (d: FibreSpec) => d.traces.map((t) => `${t.kind}:${t.from}`).sort();
    expect(kinds(spec())).toEqual(['animal:pet', 'fibre:victim', 'human:culprit', 'human:victim']);
    expect(kinds(spec({ manual: true }))).toEqual(['animal:pet', 'fibre:victim', 'fibre:victim', 'human:culprit', 'human:victim', 'human:victim']);
    expect(spec({ manual: true, trap: true }).traces).toHaveLength(7);
    // Ids correlativos, todos dentro de la cinta.
    const d = spec({ manual: true, trap: true, seed: 8 });
    expect(d.traces.map((t) => t.id)).toEqual(['r1', 'r2', 'r3', 'r4', 'r5', 'r6', 'r7']);
  });

  it('el pelo arrancado es el único con la raíz estirada; el de animal y la trampa nunca tienen su color', () => {
    for (let seed = 1; seed <= 200; seed++) {
      const hair = HAIR_COLOURS[seed % 5];
      const d = spec({ hair, victimHair: HAIR_COLOURS[(seed * 3) % 5], manual: true, trap: true, seed });
      expect(d.traces.filter((t) => t.root === 'pulled')).toHaveLength(1);
      for (const t of d.traces) {
        if (t.kind === 'animal' || t.from === 'other') expect(t.colour).not.toBe(hair);
        if (t.kind === 'fibre') expect(t.root).toBeUndefined();
      }
    }
  });

  it('los restos no se montan en la cinta (casillas distintas)', () => {
    for (let seed = 1; seed <= 100; seed++) {
      const d = spec({ manual: true, trap: true, seed });
      for (const a of d.traces)
        for (const b of d.traces) {
          if (a === b) continue;
          expect(Math.abs(a.x - b.x) >= 14 || Math.abs(a.y - b.y) >= 30, `${seed}: ${a.id} y ${b.id}`).toBe(true);
        }
    }
  });

  it('las comprobaciones pillan los errores de un caso escrito', () => {
    const d = spec({ manual: true, trap: true, seed: 5 });
    const map = (f: (t: FibreSpec['traces'][number]) => FibreSpec['traces'][number]) => ({ ...d, traces: d.traces.map(f) });
    expect(fibreErrors({ ...d, hair: 'green' as HairColour }).join()).toMatch(/color de pelo/);
    expect(fibreErrors(map((t) => (t.root === 'pulled' ? { ...t, root: 'shed' } : t))).join()).toMatch(/0 pelos arrancados/);
    expect(fibreErrors(map((t) => (t.root === 'pulled' ? { ...t, colour: 'blond' === d.hair ? 'brown' : 'blond' } : t))).join()).toMatch(/no es el del culpable/);
    expect(fibreErrors(map((t) => (t.kind === 'animal' ? { ...t, colour: d.hair } : t))).join()).toMatch(/no despista/);
    expect(fibreErrors(map((t) => (t.from === 'other' ? { ...t, colour: d.hair } : t))).join()).toMatch(/la trampa no despista/);
    expect(fibreErrors(map((t) => (t.kind === 'fibre' ? { ...t, fabric: FABRICS.find((f) => f !== d.fabric)! } : t))).join()).toMatch(/ropa de la víctima/);
    expect(fibreErrors(map((t) => ({ ...t, x: 140 }))).join()).toMatch(/fuera de la cinta/);
    expect(fibreErrors({ ...d, traces: d.traces.filter((t) => t.kind !== 'fibre') }).join()).toMatch(/falta alguna fibra/);
    expect(fibreErrors({ ...d, traces: d.traces.filter((t) => !(t.from === 'victim' && t.kind === 'human')) }).join()).toMatch(/pelo de la víctima/);
  });
});

describe('pelos y fibras: la tarea y los textos', () => {
  it('cinco colores como opciones, respuesta y papel de criminalista', () => {
    const d = spec({ hair: 'blond' });
    const t = fibreTask('es', { id: 'x', fibres: d, reveals: [] });
    expect(t.role).toBe('csi');
    expect(t.kind).toBe('fibres');
    expect(t.options.map((o) => o.id)).toEqual(fibreOptionIds());
    expect(t.options.map((o) => o.label)).toEqual(['Castaño', 'Rubio', 'Pelirrojo', 'Negro', 'Canoso']);
    expect(t.answer).toBe(fibreAnswer(d));
    expect(t.answer).toBe('h-blond');
    const c = generateCase(fibreParams(1)[0], 'es');
    expect(checkAnswer(c, t, 'h-blond', { solved: {} })).toBe(true);
    expect(checkAnswer(c, t, 'h-red', { solved: {} })).toBe(false);
  });

  it('dos redacciones de la pista con el color, en los seis idiomas', () => {
    const d = spec({ hair: 'grey' });
    for (const lang of LANGS) {
      const T = FIBRE_TEXT[lang];
      expect(fibreClue(lang, d, 0)).toContain(T.colours.grey);
      expect(fibreClue(lang, d, 1)).toContain(T.colours.grey);
      expect(fibreClue(lang, d, 0)).not.toBe(fibreClue(lang, d, 1));
      expect(fibreClue(lang, d)).toBe(fibreClue(lang, d, 0));
      for (const c of HAIR_COLOURS) expect(T.option(c).length).toBeGreaterThan(2);
      for (const f of FABRICS) expect(T.fabrics[f].length).toBeGreaterThan(1);
      expect(new Set(HAIR_COLOURS.map((c) => T.option(c))).size).toBe(5);
    }
  });

  it('los textos fijos y los colores se traducen en los casos escritos en español', () => {
    for (const lang of LANGS) {
      if (lang === 'es') continue;
      registerDicts(lang, { 'prueba-fibres': { x: 'y' } });
      const d = dictFor(lang, 'prueba-fibres')!;
      for (const k of ['title', 'prompt', 'question'] as const) expect(d[textHash(FIBRE_TEXT.es[k])]).toBe(FIBRE_TEXT[lang][k]);
      expect(d[textHash(FIBRE_TEXT.es.hints[0])]).toBe(FIBRE_TEXT[lang].hints[0]);
      expect(d[textHash(FIBRE_TEXT.es.option('red'))]).toBe(FIBRE_TEXT[lang].option('red'));
    }
  });
});

describe('pelos y fibras en los generados (versión 10)', () => {
  it('la versión 9 nunca los lleva; en la 10 salen solo con forcejeo y si el pelo es prueba', () => {
    let n = 0;
    for (let seed = 1; seed <= 300; seed++)
      for (const difficulty of [1, 2, 3, 4] as const) {
        const old = { seed, difficulty, minutes: 40, v: 9 };
        expect(usesFibres(old)).toBe(false);
        expect(buildSkeleton(old).fibres).toBeUndefined();
        const p = { ...old, v: 10 };
        const s = buildSkeleton(p);
        expect(Boolean(s.fibres)).toBe(techSet(p).has('fibres'));
        if (s.fibres) {
          n++;
          expect(STRUGGLE).toContain(s.method);
          expect(s.dims).toContain('hair');
        }
      }
    expect(n).toBeGreaterThan(30);
  });

  it('el pelo arrancado es el del culpable; cuentas y trampa según el nivel', () => {
    for (const p of fibreParams(60)) {
      const s = buildSkeleton(p);
      const d = s.fibres!;
      expect(fibreErrors(d)).toEqual([]);
      expect(d.hair).toBe(s.killer.hair);
      expect(d.calc).toBe(p.difficulty >= 3 ? 'manual' : 'auto');
      expect(d.traces.some((t) => t.from === 'other')).toBe(p.difficulty >= 4);
      expect(candidates(s).map((x) => x.id)).toEqual([s.suspects[s.culprit].id]);
    }
  });

  it('tarea, pista y validez en los seis idiomas; la escena ya no trae el pelo suelto', () => {
    for (const p of fibreParams(24)) {
      const s = buildSkeleton(p);
      for (const lang of LANGS) {
        const c = generateCase(p, lang);
        expect(validateCase(c), `${p.seed} · ${p.difficulty} · ${lang}`).toEqual([]);
        const t = c.tasks.find((x) => x.id === 'g-fibres') as FibreTask;
        expect(t.kind).toBe('fibres');
        expect(t.role).toBe('csi');
        expect(t.requires).toEqual(['g-locker']);
        expect(t.answer).toBe(`h-${s.killer.hair}`);
        const scene = c.tasks.find((x) => x.id === 'g-scene') as Extract<(typeof c.tasks)[number], { kind: 'search' }>;
        expect(scene.scene.items.some((it) => it.id === 'hair')).toBe(false);
        expect([0, 1].map((k) => post(lang, fibreClue(lang, s.fibres!, k)))).toContain(c.clues['c-hair'].text);
      }
    }
  });
});
