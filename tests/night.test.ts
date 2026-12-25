// Fase 62: la calle de la llegada y la detención sale del caso, sea escrito o generado.
import { existsSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { POLICE, signOf, stillOf, streetOf } from '../src/ar/nightPlan';
import { BUILTIN_REFS, buildCase } from '../src/game/catalog';
import { GEN_VERSION } from '../src/game/gen/data';
import { LANGS } from '../src/game/types';

const FRONTS = ['grand', 'station', 'theatre', 'stone', 'manor', 'chalet', 'works', 'modern', 'shop', 'gate'];
const street = (id: string) => streetOf(buildCase({ id }, 'es')!);

describe('la calle del crimen', () => {
  it('todos los casos escritos tienen su calle, en los seis idiomas, y es la misma', () => {
    for (const r of BUILTIN_REFS) {
      const es = streetOf(buildCase(r, 'es')!);
      expect(FRONTS, r.id).toContain(es.front);
      for (const l of LANGS) {
        const c = buildCase(r, l);
        if (!c) continue;
        const s = streetOf(c);
        expect([s.front, s.back, s.seed, s.era], `${r.id} ${l}`).toEqual([es.front, es.back, es.seed, es.era]);
        expect((s.sign ?? '').length).toBeLessThanOrEqual(32);
      }
    }
  });

  it('cada sitio, con su fachada', () => {
    expect(street('sala-12').front).toBe('grand');
    expect(street('ultimo-tren').front).toBe('station');
    expect(street('ventisca')).toMatchObject({ front: 'chalet', snow: true });
    expect(street('punta-negra')).toMatchObject({ front: 'gate', back: 'lighthouse' });
    expect(street('sala-12').sign).toBe('MUSEO NACIONAL DE ANTIGÜEDADES');
  });

  it('los casos generados también, y no son todos iguales', () => {
    const seen = new Set<string>();
    for (let seed = 1; seed <= 60; seed++) {
      const c = buildCase({ id: `gen-${seed}`, gen: { seed, difficulty: 1 + (seed % 4), minutes: 60, v: GEN_VERSION } } as any, 'es')!;
      const s = streetOf(c);
      expect(FRONTS).toContain(s.front);
      seen.add(s.front);
    }
    expect(seen.size).toBeGreaterThan(3);
  });

  it('el rótulo quita la ciudad y la cinta habla el idioma de la partida', () => {
    expect(signOf('Museo Nacional de Antigüedades, Madrid')).toBe('MUSEO NACIONAL DE ANTIGÜEDADES');
    for (const l of LANGS) expect(POLICE[l].every((x) => x.length > 2)).toBe(true);
  });

  it('hay foto fija de la calle y de la detención para todos, también para los generados', () => {
    const missing = new Set<string>();
    const need = (c: NonNullable<ReturnType<typeof buildCase>>) => {
      const g = c.suspects.find((x) => x.id === c.solution.suspectId)!.gender === 'f' ? 'f' : 'm';
      for (const k of ['wide', g]) if (!existsSync(`public/street/${stillOf(c)}-${k}.jpg`)) missing.add(`${stillOf(c)}-${k}`);
    };
    for (const r of BUILTIN_REFS) need(buildCase(r, 'es')!);
    for (let seed = 1; seed <= 200; seed++) need(buildCase({ id: `gen-${seed}`, gen: { seed, difficulty: (1 + (seed % 4)) as 1, minutes: 60, v: GEN_VERSION } } as any, 'es')!);
    expect([...missing]).toEqual([]);
  });
});
