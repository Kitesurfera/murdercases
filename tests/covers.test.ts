import { describe, expect, it } from 'vitest';
import { existsSync } from 'node:fs';
import { BUILTIN_IDS, buildCase } from '../src/game/catalog';
import { GEN_VERSION } from '../src/game/gen/data';
import { coverUrl } from '../src/ui/Cover';

const has = (url: string | null, small: string | null) => [url, small].every((u) => !!u && existsSync(`public${u}`));

describe('fotos de portada (fase 82)', () => {
  it('todos los casos escritos tienen la suya, grande y pequeña (si falla: npm run covers <id>)', () => {
    expect(BUILTIN_IDS.filter((id) => !has(coverUrl(id, buildCase({ id }, 'es')!), coverUrl(id, buildCase({ id }, 'es')!, true)))).toEqual([]);
  });

  it('y todos los generados, según su escenario', () => {
    const seen = new Set<string>();
    for (let seed = 1; seed <= 150; seed++) {
      const id = `gen-${seed}`;
      const c = buildCase({ id, gen: { seed, difficulty: 2, minutes: 30, v: GEN_VERSION } }, 'es')!;
      expect(has(coverUrl(id, c), coverUrl(id, c, true)), `${id}: ${coverUrl(id, c)}`).toBe(true);
      seen.add(coverUrl(id, c)!);
    }
    expect(seen.size).toBeGreaterThanOrEqual(12);
  });
});
