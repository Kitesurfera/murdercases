// Voces grabadas (Fase 39): cada paquete de public/voice sigue al día con los textos del juego.
// Si se cambia una frase de un caso grabado, esta prueba avisa: hay que volver a grabar ese caso
// (node tools/voices/export.mjs <idioma> && python tools/voices/render.py <idioma> --case=<caso>).
// Sin regrabar, la app no se rompe: esa frase la dice la voz del aparato.
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { buildCase } from '../src/game/catalog';
import { registerDicts, type Dict } from '../src/game/i18n';
import { LANGS, type Lang } from '../src/game/types';
import { STRINGS } from '../src/i18n/strings';
import { caseVoiceLines, commonVoiceLines, type VoiceLine } from '../src/lib/voiceLines';
import { voiceKey } from '../src/lib/voiceKey';

const mods = import.meta.glob<{ default: Record<string, Dict> }>('../src/game/cases/i18n/*/index.ts', { eager: true });
for (const [path, m] of Object.entries(mods)) registerDicts(path.split('/').at(-2) as Lang, m.default);

const ROOT = join(__dirname, '..', 'public', 'voice');
const langs = existsSync(ROOT) ? readdirSync(ROOT).filter((l) => (LANGS as readonly string[]).includes(l)) : [];

interface Manifest {
  v: number;
  pack: string;
  bytes: number;
  voices: Record<string, string>;
  l: Record<string, [number, number]>;
}

function check(lang: string, name: string, lines: VoiceLine[]) {
  const m = JSON.parse(readFileSync(join(ROOT, lang, `${name}.json`), 'utf8')) as Manifest;
  expect(m.v).toBe(1);
  const file = join(ROOT, lang, m.pack);
  expect(existsSync(file)).toBe(true);
  expect(statSync(file).size).toBe(m.bytes);
  // Todas las frases que dice la app están grabadas (con el texto de ahora) y no sobra ninguna.
  const missing = lines.filter((l) => !m.l[l.key]).map((l) => `${l.seed}: ${l.text}`);
  expect(missing).toEqual([]);
  expect(Object.keys(m.l).length).toBe(lines.length);
  // Cada trozo es un MP3 completo dentro del paquete (empieza por una cabecera de trama).
  const blob = readFileSync(file);
  for (const [off, n] of Object.values(m.l)) {
    expect(off + n).toBeLessThanOrEqual(m.bytes);
    expect(blob[off]).toBe(0xff);
    expect(blob[off + 1] & 0xe0).toBe(0xe0);
  }
  return m;
}

describe('voces grabadas', () => {
  it('la clave de una frase no depende de espacios ni de marcas de lectura', () => {
    expect(voiceKey('Elena Ríos', 'Me fui  poco antes de las diez.')).toBe(voiceKey('Elena Ríos', 'Me fui poco antes de las diez.'));
    expect(voiceKey('Elena Ríos', 'Hola.')).not.toBe(voiceKey('Tomás Vidal', 'Hola.'));
    expect(voiceKey('narrador', '   ')).toBe('');
  });

  for (const lang of langs) {
    const s = STRINGS[lang as Lang];
    const files = readdirSync(join(ROOT, lang)).filter((f) => f.endsWith('.json'));
    it(`${lang}: frases comunes`, () => {
      expect(files).toContain('_common.json');
      check(lang, '_common', commonVoiceLines(s));
    });
    for (const f of files.filter((x) => x !== '_common.json')) {
      const id = f.replace(/\.json$/, '');
      it(`${lang} · ${id}: al día con el texto del caso`, () => {
        const c = buildCase({ id }, lang as Lang);
        expect(c).toBeTruthy();
        const { lines, speakers } = caseVoiceLines(c!, s);
        const m = check(lang, id, lines);
        // Cada hablante tiene voz, y dos sospechosos del mismo caso no comparten voz.
        expect(Object.keys(m.voices).sort()).toEqual(speakers.map((x) => x.seed).sort());
        const suspects = speakers.filter((x) => !x.narrator).map((x) => m.voices[x.seed]);
        expect(new Set(suspects).size).toBe(suspects.length);
      });
    }
  }
});
