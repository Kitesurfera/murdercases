import { describe, expect, it } from 'vitest';
import { readFileSync, readdirSync } from 'node:fs';
import { BUILTIN_IDS, buildCase } from '../src/game/catalog';
import { cardFrom, type Cards } from '../src/game/cases/cards/card';
import { registerDicts, type Dict } from '../src/game/i18n';
import { LANGS, type Lang } from '../src/game/types';

const dicts = import.meta.glob<{ default: Record<string, Dict> }>('../src/game/cases/i18n/*/index.ts', { eager: true });
for (const [path, m] of Object.entries(dicts)) registerDicts(path.split('/').at(-2) as Lang, m.default);
const cards = import.meta.glob<{ default: Cards }>('../src/game/cases/cards/??.ts', { eager: true });

describe('casos por partes (fase 81)', () => {
  it('la portada de cada idioma dice lo mismo que el caso (si falla: npm run cards)', () => {
    for (const lang of LANGS) {
      const idx = cards[`../src/game/cases/cards/${lang}.ts`].default;
      expect(Object.keys(idx)).toEqual([...BUILTIN_IDS]);
      for (const id of BUILTIN_IDS) expect(idx[id], `${id} ${lang}`).toEqual(JSON.parse(JSON.stringify(cardFrom(buildCase({ id }, lang)!))));
    }
  });

  it('cada caso está en el archivo que le toca, con ese nombre', async () => {
    const files = import.meta.glob<Record<string, unknown>>('../src/game/cases/*.ts', { eager: true });
    for (const id of BUILTIN_IDS) {
      const name = id.replace(/-(.)/g, (_, x: string) => x.toUpperCase());
      expect(typeof files[`../src/game/cases/${name}.ts`]?.[name], id).toBe('function');
    }
  });

  it('la app no importa el catálogo entero ni los seis idiomas (volvería a pesar el triple)', () => {
    const bad: string[] = [];
    const walk = (d: string) => {
      for (const e of readdirSync(d, { withFileTypes: true })) {
        const p = `${d}/${e.name}`;
        if (e.isDirectory()) {
          if (p !== 'src/dev') walk(p);
        } else if (/\.tsx?$/.test(p)) {
          for (const m of readFileSync(p, 'utf8').matchAll(/^import (?!type)[^;]*from '([^']+)'/gm)) if (/\/(catalog|i18n\/strings|\.\/strings)(\.js)?$/.test(m[1])) bad.push(`${p}: ${m[1]}`);
        }
      }
    };
    walk('src');
    walk('server');
    expect(bad.filter((b) => !b.startsWith('server/tts.ts'))).toEqual([]);
  });
});
