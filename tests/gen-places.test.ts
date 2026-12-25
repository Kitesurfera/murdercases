import { describe, expect, it } from 'vitest';
import { buildCase } from '../src/game/catalog';
import { GEN_VERSION } from '../src/game/gen/data';

// Los lugares al aire libre o sobre algo piden «sobre» o «en» según el idioma: «auf dem Dach», no «im Dach».
const WRONG = {
  de: /(?<!\p{L})(?:im (?:Dach|Sonnendeck|Aussichtspunkt)|in der (?:Dachterrasse|Brücke|Bühne))(?!\p{L})/iu,
  en: /\bin the (?:rooftop|sun deck|bridge|stage|lookout)\b/i,
  fr: /(?<!\p{L})dans (?:la terrasse du toit|le toit-terrasse|le pont soleil|la passerelle|la scène|le belvédère)(?!\p{L})/iu,
  it: /(?<!\p{L})(?:nel (?:palcoscenico|ponte solarium|tetto|belvedere)|nella (?:terrazza|plancia))(?!\p{L})/iu,
} as const;

describe('los lugares de los casos generados', () => {
  for (const lang of Object.keys(WRONG) as (keyof typeof WRONG)[]) {
    it(`llevan su preposición en ${lang}`, () => {
      for (let seed = 1; seed <= 48; seed++) {
        const c = buildCase({ id: `gen-${seed}`, gen: { seed, difficulty: ((seed % 4) + 1) as 1 | 2 | 3 | 4, minutes: 60, v: GEN_VERSION } }, lang)!;
        const m = JSON.stringify(c).match(WRONG[lang]);
        expect(m && `semilla ${seed}: ${m[0]}`).toBeNull();
      }
    });
  }
});
