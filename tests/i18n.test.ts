import { describe, expect, it } from 'vitest';
import { BUILTIN_REFS, buildCase, caseHasLang, rawCase } from '../src/game/catalog';
import { validateCase } from '../src/game/engine';
import { caseTexts, dictFor, localizeCase, ownDictFor, registerDicts, type CaseText, type Dict } from '../src/game/i18n';
import { LANGS, type Lang } from '../src/game/types';

// Todos los diccionarios (en la app se cargan por idioma bajo demanda).
const mods = import.meta.glob<{ default: Record<string, Dict> }>('../src/game/cases/i18n/*/index.ts', { eager: true });
for (const [path, m] of Object.entries(mods)) registerDicts(path.split('/').at(-2) as Lang, m.default);

describe('traducciones de los casos escritos a mano', () => {
  for (const ref of BUILTIN_REFS) {
    for (const lang of LANGS) {
      const dict = dictFor(lang, ref.id);
      it.skipIf(!dict)(`${ref.id} · ${lang}: sin huecos ni sobrantes`, () => {
        // El caso como está escrito: ni la puerta precintada ni las llamadas de la historia pasan por los diccionarios.
        const es = rawCase(ref, 'es')!;
        const misses: CaseText[] = [];
        const tr = localizeCase(es, dict!, misses);
        // Ningún texto sin traducir
        expect(misses.map((m) => `${m.hash} ${m.text}`)).toEqual([]);
        // Ninguna traducción de un texto que ya no existe (se cambió el español)
        const known = new Set(caseTexts(es).map((t) => t.hash));
        expect(Object.keys(ownDictFor(lang, ref.id)!).filter((k) => !known.has(k))).toEqual([]);
        // Las traducciones no se dejan nada a medias
        for (const v of Object.values(dict!)) expect(v.trim().length).toBeGreaterThan(0);
        // El caso traducido sigue siendo resoluble y es el que da el catálogo
        expect(validateCase(tr)).toEqual([]);
        expect(caseHasLang(ref.id, lang)).toBe(true);
        expect(buildCase(ref, lang)!.onlyLang).toBeUndefined();
      });
    }
  }
});

describe('cobertura de idiomas', () => {
  it('todos los casos escritos a mano se pueden jugar en todos los idiomas', () => {
    const missing: string[] = [];
    for (const ref of BUILTIN_REFS) {
      for (const lang of LANGS) {
        const c = buildCase(ref, lang);
        if (!c || !caseHasLang(ref.id, lang) || c.onlyLang) missing.push(`${ref.id} · ${lang}`);
      }
    }
    expect(missing).toEqual([]);
  });
});

describe('arreglos gramaticales del generador', () => {
  // \b de JavaScript solo entiende ASCII: «scène est» acababa en «scèn’est» (fase 45D).
  it('en francés no se eliden palabras que acaban en una letra con acento («scène», «même», «tête»)', async () => {
    const { generateCase } = await import('../src/game/gen/index');
    const { GEN_VERSION } = await import('../src/game/gen/data');
    for (let seed = 1; seed <= 30; seed++)
      for (const difficulty of [1, 2, 3, 4] as const) {
        const txt = JSON.stringify(generateCase({ seed: seed * 131, difficulty, minutes: 60, v: GEN_VERSION }, 'fr'));
        expect(txt.match(/\p{L}*[àâéèêëîïôûù]\p{L}*’\p{L}*/gu) ?? [], `${seed} d${difficulty}`).toEqual([]);
        expect(txt).toContain('’');
      }
  });
});
