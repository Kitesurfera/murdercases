// Fase 39: saca todas las frases que la app dice en voz alta en los casos escritos, con quién las dice y su clave
// (src/lib/voiceKey.ts). tools/voices/render.py las graba.
//
// Uso:  node tools/voices/export.mjs [idioma…] [--case=id,id]   →   tools/voices/.work/lines-<idioma>.json
//
// Qué se dice (src/lib/voiceLines.ts, lo mismo que en la app):
// - Narrador: el parte (título, lugar e introducción), el parte de cada rol («Escuchar» del móvil), cada pista
//   del tablón, el desenlace y el resultado de la votación con cada sospechoso.
// - Sospechosos: sus respuestas en el interrogatorio, la negativa final («sin mi abogado») y el careo.
// - Comunes del idioma: «Nueva pista:», «Caso resuelto», la prueba de voz de Ajustes y el empate en la votación.
// - Las acotaciones de una réplica («…se lo juro.» Se sube el cuello…) las dice el narrador.
// - El desenlace y la votación llevan tone: 'verdict' (render.py los graba más lentos y graves).
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = join(HERE, '..', '..');
const LANGS = ['es', 'en', 'fr', 'pt', 'it', 'de'];
const args = process.argv.slice(2);
const langs = args.filter((a) => LANGS.includes(a));
const only = args.find((a) => a.startsWith('--case='))?.slice(7).split(',');

process.chdir(ROOT);
const vite = await createServer({ root: ROOT, server: { middlewareMode: true, hmr: false }, logLevel: 'silent', appType: 'custom' });
try {
  const load = (p) => vite.ssrLoadModule(p);
  const { BUILTIN_REFS, buildCase, caseHasLang } = await load('/src/game/catalog.ts');
  const { registerDicts } = await load('/src/game/i18n.ts');
  const { STRINGS } = await load('/src/i18n/strings.ts');
  const { caseVoiceLines, commonVoiceLines } = await load('/src/lib/voiceLines.ts');

  mkdirSync(join(HERE, '.work'), { recursive: true });
  for (const lang of langs.length ? langs : LANGS) {
    if (lang !== 'es') {
      const dicts = await load(`/src/game/cases/i18n/${lang}/index.ts`).catch(() => null);
      if (dicts) registerDicts(lang, dicts.default);
    }
    const s = STRINGS[lang];
    const common = commonVoiceLines(s);
    const cases = [];
    for (const ref of BUILTIN_REFS) {
      if (only && !only.includes(ref.id)) continue;
      // Un caso sin traducir se juega en español: sus grabaciones son las del español.
      if (lang !== 'es' && !caseHasLang(ref.id, lang)) continue;
      const c = buildCase(ref, lang);
      if (!c) continue;
      cases.push({ id: ref.id, title: c.title, ...caseVoiceLines(c, s) });
    }
    const out = join(HERE, '.work', `lines-${lang}.json`);
    writeFileSync(out, JSON.stringify({ lang, common, cases }, null, 1));
    const n = cases.reduce((a, c) => a + c.lines.length, common.length);
    const chars = cases.reduce((a, c) => a + c.lines.reduce((b, l) => b + l.text.length, 0), 0);
    console.log(`${lang}: ${cases.length} casos, ${n} frases, ${chars} caracteres → ${out}`);
  }
} finally {
  await vite.close();
}
