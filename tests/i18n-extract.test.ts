// Herramienta (no es un test): saca los textos traducibles de casos escritos a mano, con su huella,
// para escribir los diccionarios de src/game/cases/i18n. Uso:
//   EXTRACT=ultimo-tren,jaque-mate OUT=/ruta npx vitest run tests/i18n-extract.test.ts
import { writeFileSync } from 'node:fs';
import { it } from 'vitest';
import { buildCase } from '../src/game/catalog';
import { caseTexts } from '../src/game/i18n';

const ids = (process.env.EXTRACT ?? '').split(',').filter(Boolean);

it.skipIf(!ids.length)('extrae los textos de los casos', () => {
  for (const id of ids) {
    const c = buildCase({ id }, 'es')!;
    const lines = caseTexts(c).map((t) => `${t.hash}\t${t.kind === 'cipher' ? '[CIFRADO] ' : ''}${t.text}`);
    writeFileSync(`${process.env.OUT ?? '.'}/${id}.tsv`, lines.join('\n') + '\n');
  }
});
