// Las funciones de Vercel (api/*.ts) se ejecutan como módulos ES de Node, archivo a archivo: cada import relativo
// que alcanzan tiene que llevar «.js» o la función no llega a cargar (FUNCTION_INVOCATION_FAILED en todas las
// peticiones). Vite y Vitest los resuelven sin la extensión, así que solo esta prueba lo nota a tiempo.
import { existsSync, readFileSync } from 'node:fs';
import { dirname, relative, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const ROOT = resolve(__dirname, '..');
const SPEC = /(?:\bfrom\s*|\bimport\s*\(?\s*)['"](\.{1,2}\/[^'"]+)['"]/g;

/** Todos los archivos que carga una función, con los imports relativos que no llevan «.js». */
function walk(entry: string) {
  const seen = new Set<string>();
  const bad: string[] = [];
  const queue = [resolve(ROOT, entry)];
  while (queue.length) {
    const file = queue.pop()!;
    if (seen.has(file)) continue;
    seen.add(file);
    const src = readFileSync(file, 'utf8');
    for (const m of src.matchAll(SPEC)) {
      const spec = m[1];
      // Los import type desaparecen al compilar.
      const line = src.slice(src.lastIndexOf('\n', m.index) + 1, src.indexOf('\n', m.index));
      if (/^\s*import\s+type\b|^\s*export\s+type\b/.test(line)) continue;
      if (!spec.endsWith('.js')) {
        bad.push(`${relative(ROOT, file)} → ${spec}`);
        continue;
      }
      const target = resolve(dirname(file), spec.replace(/\.js$/, '.ts'));
      if (!existsSync(target)) bad.push(`${relative(ROOT, file)} → ${spec} (no existe ${relative(ROOT, target)})`);
      else queue.push(target);
    }
  }
  return { files: seen.size, bad };
}

describe('funciones de Vercel', () => {
  for (const entry of ['api/game.ts', 'api/account.ts', 'api/voice.ts', 'api/fault.ts']) {
    it(`${entry}: todos los imports relativos que carga llevan «.js» y existen`, () => {
      const { files, bad } = walk(entry);
      expect(files).toBeGreaterThan(1);
      expect(bad).toEqual([]);
    });
  }
});
