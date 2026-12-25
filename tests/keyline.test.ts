// Fase 60: leer es subrayar el dato que importa, y el juego sabe cuál es sin datos nuevos en los casos.
import { describe, expect, it } from 'vitest';
import { BUILTIN_REFS, buildCase } from '../src/game/catalog';
import { GEN_VERSION } from '../src/game/gen/data';
import { registerDicts, type Dict } from '../src/game/i18n';
import { docUnits, keyHunt, mislinked, misplaced, sentences } from '../src/game/keyline';
import { LANGS, type Case, type Lang, type ReadTask } from '../src/game/types';

const mods = import.meta.glob<{ default: Record<string, Dict> }>('../src/game/cases/i18n/*/index.ts', { eager: true });
for (const [path, m] of Object.entries(mods)) registerDicts(path.split('/').at(-2) as Lang, m.default);

const gens = Array.from({ length: 30 }, (_, i) => i + 1).filter((s) => s % 5 !== 4);
const cases = (lang: Lang): Case[] => [
  ...BUILTIN_REFS.map((r) => buildCase(r, lang)!),
  ...gens.map((seed) => buildCase({ id: `gen-${seed}`, gen: { seed, difficulty: (1 + (seed % 5)) as Case['difficulty'], minutes: 60, v: GEN_VERSION } }, lang)!),
];
const reads = (c: Case) => c.tasks.filter((t): t is ReadTask => t.kind === 'read');

describe('el rotulador', () => {
  it('corta las frases sin partir abreviaturas, horas ni comillas', () => {
    expect(sentences('Lo vio D. Luis a las 12.30. Luego se fue. «¿Quién era?» No lo sé…')).toEqual(['Lo vio D. Luis a las 12.30.', 'Luego se fue.', '«¿Quién era?»', 'No lo sé…']);
    expect(sentences('El Sr. Vidal salió')).toEqual(['El Sr. Vidal salió']);
  });

  for (const lang of LANGS)
    it(`${lang}: hay algo que buscar en la mayoría de los documentos, y siempre se puede acertar y fallar`, () => {
      let n = 0;
      let hunts = 0;
      for (const c of cases(lang))
        for (const t of reads(c)) {
          n++;
          const ids = docUnits(t.doc).map((u) => u.id);
          expect(new Set(ids).size).toBe(ids.length);
          const h = keyHunt(c, t);
          if (!h) continue;
          hunts++;
          const good = h.groups.flat();
          const at = `${c.id} ${t.id}`;
          expect(good.every((u) => ids.includes(u)), at).toBe(true);
          expect(new Set(good).size, at).toBe(good.length);
          expect(h.need, at).toBeGreaterThan(0);
          expect(h.need, at).toBeLessThanOrEqual(Math.min(2, h.groups.length));
          expect(ids.length - good.length, at).toBeGreaterThanOrEqual(2);
        }
      expect(hunts / n).toBeGreaterThan(0.45);
    });

  it('acierta con lo que toca', () => {
    const hit = (id: string, task: string) => {
      const c = buildCase({ id }, 'es')!;
      const t = c.tasks.find((x) => x.id === task) as ReadTask;
      const units = docUnits(t.doc);
      return keyHunt(c, t)!.groups.map((g) => g.map((u) => units.find((x) => x.id === u)!.text));
    };
    expect(hit('ascensor-7', 't-r1').flat()).toEqual([expect.stringContaining('14/03/1972')]);
    // El año del PIN vale tanto en la nota como en la ficha
    expect(hit('ultimo-brindis', 'b-r1').flat().join('|')).toMatch(/Fundó la bodega: 1984/);
    expect(hit('ultimo-brindis', 'b-r1').flat().join('|')).toMatch(/PIN/);
  });

  it('cuenta las piezas que no encajan', () => {
    expect(misplaced(['b', 'a', 'c'], ['a', 'b', 'c'])).toBe(2);
    expect(misplaced(['a', 'b'], ['a', 'b'])).toBe(0);
    expect(mislinked({ x: '1', y: '1' }, { x: '1', y: '2' })).toBe(1);
  });
});
