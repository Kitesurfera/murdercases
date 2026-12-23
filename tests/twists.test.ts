import { describe, expect, it } from 'vitest';
import { liveCase } from '../src/game/adapt';
import { BUILTIN_REFS, buildCase } from '../src/game/catalog';
import { boardClues } from '../src/game/engine';
import { GEN_VERSION } from '../src/game/gen/data';
import { STAMP_OF, TWISTS_BY_LEVEL, alibiSpan, caseTwists, clockSpan, clockTimes, foundTwists, namesSuspect, taskOfClue } from '../src/game/twists';
import { TWIST_TEXT } from '../src/game/twistText';
import type { Case, Difficulty, Lang } from '../src/game/types';

const LANGS: Lang[] = ['es', 'en', 'fr', 'pt', 'it', 'de'];
const all = (c: Case) => ({ solved: Object.fromEntries(c.tasks.map((t, i) => [t.id, { by: 'a', at: i + 1 }])) }) as any;
const gen = (seed: number, difficulty: Difficulty, lang: Lang = 'es') => buildCase({ id: 'gen', gen: { seed, difficulty, minutes: 60, v: GEN_VERSION } } as any, lang)!;

/** Los de las pruebas más la llamada. */
const total = (d: Difficulty) => TWISTS_BY_LEVEL[d] && TWISTS_BY_LEVEL[d] + 1;

/** Lo que tiene que cumplir el plan de giros de un caso. */
function check(c: Case, label: string) {
  const tw = caseTwists(c);
  const board = new Set(boardClues(c, all(c)).map((b) => b.clue.id));
  expect(new Set(tw.map((x) => x.clue)).size, `${label}: sin repetir`).toBe(tw.length);
  for (const x of tw) {
    expect(board.has(x.clue), `${label}: ${x.clue} llega al tablón`).toBe(true);
    expect(!!taskOfClue(c, x.clue), `${label}: ${x.clue} sale de una tarea`).toBe(x.kind !== 'call');
    // Una coartada saca a alguien de la lista; lo demás apunta al culpable. Nunca al revés.
    expect(x.kind === 'alibi', `${label}: ${x.kind} ${x.suspect}`).toBe(x.suspect !== c.solution.suspectId);
  }
  return tw;
}

describe('giros de la trama', () => {
  it('cuántos hay según el nivel: ninguno en Novato y Detective, tres en Inspector y cuatro en Leyenda, con la llamada', () => {
    expect(TWISTS_BY_LEVEL).toEqual({ 1: 0, 2: 0, 3: 2, 4: 3 });
    for (const ref of BUILTIN_REFS) {
      const c = buildCase(ref, 'es')!;
      expect(check(c, c.id).length, c.id).toBe(c.tutorial ? 0 : total(c.difficulty));
    }
  });

  it('los casos generados también, y siempre con una coartada y una prueba', () => {
    for (let i = 0; i < 40; i++) {
      for (const d of [1, 2, 3, 4] as Difficulty[]) {
        const c = gen(9000 + i, d);
        const tw = check(c, `gen ${i} n${d}`);
        expect(tw.length, `gen ${i} n${d}`).toBe(total(d));
        if (tw.length) expect(tw.filter((x) => x.kind === 'alibi')).toHaveLength(1);
      }
    }
  });

  it('iguales en los seis idiomas', () => {
    for (const ref of BUILTIN_REFS) {
      const es = caseTwists(buildCase(ref, 'es')!);
      if (!es.length) continue;
      for (const lang of LANGS) {
        const c = buildCase(ref, lang)!;
        expect(caseTwists(c), `${ref.id} ${lang}`).toEqual(es);
        for (const x of es.filter((y) => y.kind === 'alibi')) {
          const a = alibiSpan(buildCase(ref, 'es')!, all(c), x.clue);
          const b = alibiSpan(c, all(c), x.clue);
          expect(b && [b.from, b.to], `${ref.id} ${lang} ${c.clues[x.clue].text}`).toEqual(a && [a.from, a.to]);
        }
      }
    }
  });

  it('salen en el orden en que se encuentran, numerados', () => {
    const c = buildCase({ id: 'vhs-1987' }, 'es')!;
    const plan = caseTwists(c);
    const [t0, t1] = plan.slice(0, 2).map((x) => taskOfClue(c, x.clue)!.id);
    expect(foundTwists(c, { solved: {} } as any)).toEqual([]);
    const f = foundTwists(c, { solved: { [t1]: { by: 'b', at: 5 }, [t0]: { by: 'a', at: 9 } } } as any);
    expect(f.map((x) => [x.clue, x.n, x.by])).toEqual([[plan[1].clue, 1, 'b'], [plan[0].clue, 2, 'a']]);
  });

  it('no se enseña la cara de quien la pista no nombra', () => {
    for (const ref of BUILTIN_REFS) {
      const c = buildCase(ref, 'es')!;
      for (const x of caseTwists(c)) if (x.kind === 'alibi') expect(namesSuspect(c, x.clue, x.suspect), `${c.id} ${x.clue}`).toBe(true);
    }
    const v = buildCase({ id: 'ventisca' }, 'es')!;
    expect(namesSuspect(v, 'c-notebook', v.solution.suspectId)).toBe(false);
  });

  it('lee las horas de una coartada', () => {
    expect(clockSpan('de 23:55 a 00:15 estuvo fichando')).toEqual([23 * 60 + 55, 15]);
    expect(clockTimes('a las 23:00, y luego de 01:00 a 01:15')).toEqual([1380, 60, 75]);
    expect(clockSpan('sin horas')).toBeNull();
  });

  it('todos los textos, en los seis idiomas', () => {
    const shape = (o: unknown): unknown => (o && typeof o === 'object' ? Object.fromEntries(Object.entries(o).map(([k, v]) => [k, shape(v)])) : typeof o === 'string' && o.trim() ? (o.match(/\{\w+\}/g) ?? []).sort().join() : 'VACÍO');
    for (const lang of LANGS) {
      expect(shape(TWIST_TEXT[lang]), lang).toEqual(shape(TWIST_TEXT.es));
      // El sello no dice nunca quién es culpable o inocente: solo qué ha pasado con la prueba.
      for (const st of Object.values(STAMP_OF)) expect(TWIST_TEXT[lang].stamps[st]).not.toMatch(/culp|guilt|coupabl|colpev|schuldig|inoc|innoc|unschuld/i);
    }
  });

  it('valen para los capítulos con el nivel ajustado', () => {
    const c = buildCase({ id: 'relojero-4' }, 'es')!;
    expect(check(liveCase(c, { caseRef: { id: 'relojero-4' }, solved: {}, live: undefined } as any), 'relojero-4').length).toBe(total(c.difficulty));
  });
});
