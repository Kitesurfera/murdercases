import { describe, expect, it } from 'vitest';
import { BUILTIN_REFS, buildCase } from '../src/game/catalog';
import { DRAWERS, drawerOf, folderName, foldersIn, unwrapOf } from '../src/game/unwrap';
import { LANGS, type Case } from '../src/game/types';

const gen = (seed: number, difficulty: 1 | 2 | 3 | 4, lang: (typeof LANGS)[number] = 'es') => buildCase({ id: `gen-${seed}`, gen: { seed, difficulty, minutes: 60, v: 13 } }, lang)!;
const kinds = (c: Case) => c.tasks.map((t) => unwrapOf(c, t)).filter(Boolean);

describe('conseguir el papel (fase 77)', () => {
  it('en los casos generados, los cuatro papeles de archivo se consiguen de cuatro formas distintas', () => {
    for (let s = 1; s <= 20; s++) expect(new Set(kinds(gen(s, 3))), `semilla ${s}`).toEqual(new Set(['drawer', 'dust', 'envelope', 'torn']));
  });

  it('solo papeles; el tutorial queda como estaba y no depende del idioma', () => {
    for (const r of BUILTIN_REFS.filter((r) => !r.gen)) {
      const c = buildCase(r, 'es')!;
      if (c.tutorial) expect(kinds(c)).toEqual([]);
      for (const t of c.tasks) if (unwrapOf(c, t)) expect(t.kind).toBe('read');
      for (const lang of LANGS) expect(kinds(buildCase(r, lang)!), `${r.id} ${lang}`).toEqual(kinds(c));
    }
  });

  it('la carpeta está siempre en su cajón y solo en ese, en todos los idiomas', () => {
    const cases = [...BUILTIN_REFS.filter((r) => !r.gen).flatMap((r) => LANGS.map((l) => buildCase(r, l)!)), ...Array.from({ length: 10 }, (_, i) => LANGS.map((l) => gen(i + 1, 2, l))).flat()];
    let n = 0;
    for (const c of cases)
      for (const t of c.tasks) {
        if (t.kind !== 'read' || unwrapOf(c, t) !== 'drawer') continue;
        const name = folderName(t.doc.title, [c.victim.name, ...c.suspects.map((x) => x.name)]);
        const at = DRAWERS.map((_, i) => foldersIn(i, name));
        expect(at.map((x) => x.filter((y) => y === name).length), name).toEqual(DRAWERS.map((_, i) => (i === drawerOf(name) ? 1 : 0)));
        for (const x of at) expect(new Set(x).size, name).toBe(x.length);
        n++;
      }
    expect(n).toBeGreaterThan(40);
    expect(folderName('FICHA · CARMEN SERRANO', ['Carmen Serrano'])).toBe('SERRANO, CARMEN');
    expect(folderName('FICHAS DE FILIACIÓN')).toBe('FICHAS DE FILIACIÓN');
  });
});
