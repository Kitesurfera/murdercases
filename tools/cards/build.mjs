// Índice de portada: lo que se ve de cada caso escrito antes de cargarlo (título, lema, sitio, nivel…), por idioma, en
// src/game/cases/cards/. Uso: npm run cards (después de tocar el título, el lema, el nivel o el sitio de un caso).
import { writeFileSync } from 'node:fs';
import { createServer } from 'vite';
const v = await createServer({ server: { middlewareMode: true, hmr: false }, appType: 'custom', logLevel: 'silent' });
const { buildCase, BUILTIN_IDS } = await v.ssrLoadModule('/src/game/catalog.ts');
const { cardFrom } = await v.ssrLoadModule('/src/game/cases/cards/card.ts');
const { registerDicts } = await v.ssrLoadModule('/src/game/i18n.ts');
for (const lang of ['es', 'en', 'fr', 'pt', 'it', 'de']) {
  if (lang !== 'es') registerDicts(lang, (await v.ssrLoadModule(`/src/game/cases/i18n/${lang}/index.ts`)).default);
  const rows = BUILTIN_IDS.map((id) => `  '${id}': ${JSON.stringify(cardFrom(buildCase({ id }, lang)))},\n`).join('');
  writeFileSync(new URL(`../../src/game/cases/cards/${lang}.ts`, import.meta.url), `// Generado con \`npm run cards\`: no se toca a mano.\nimport type { Cards } from './card.js';\n\nexport default {\n${rows}} satisfies Cards as Cards;\n`);
}
await v.close();
