import type { Case, CaseRef, Difficulty, L, Lang } from './types.js';
import { ascensor7 } from './cases/ascensor7.js';
import { carnaval } from './cases/carnaval.js';
import { chefCocina } from './cases/chefCocina.js';
import { funcionContinuar } from './cases/funcionContinuar.js';
import { puntaNegra } from './cases/puntaNegra.js';
import { sala12 } from './cases/sala12.js';
import { ultimoBrindis } from './cases/ultimoBrindis.js';
import { generateCase } from './gen/index.js';

const BUILTIN: Record<string, (lang: Lang) => Case> = {
  'ascensor-7': ascensor7,
  'ultimo-brindis': ultimoBrindis,
  'chef-cocina': chefCocina,
  'funcion-continuar': funcionContinuar,
  'sala-12': sala12,
  carnaval,
  'punta-negra': puntaNegra,
};

const cache = new Map<string, Case>();

export function buildCase(ref: CaseRef, lang: Lang): Case | undefined {
  const key = `${ref.id}|${ref.gen ? JSON.stringify(ref.gen) : ''}|${lang}`;
  const hit = cache.get(key);
  if (hit) return hit;
  let c: Case | undefined;
  if (ref.gen) c = generateCase(ref.gen, lang);
  else if (BUILTIN[ref.id]) c = BUILTIN[ref.id](lang);
  if (c) {
    if (cache.size > 64) cache.clear();
    cache.set(key, c);
  }
  return c;
}

/** Casos escritos a mano, en el orden en que aparecen. */
export const BUILTIN_REFS: CaseRef[] = Object.keys(BUILTIN).map((id) => ({ id }));

export interface UpcomingCase {
  id: string;
  emoji: string;
  difficulty: Difficulty;
  minutes: number;
  title: L;
  tagline: L;
}

/** Casos escritos a mano que llegarán en la fase de contenido. */
export const UPCOMING: UpcomingCase[] = [
  {
    id: 'codigo-medianoche', emoji: '🤖', difficulty: 3, minutes: 75,
    title: { es: 'Código Medianoche', en: 'Midnight Code', fr: 'Code Minuit', pt: 'Código Meia-Noite' },
    tagline: { es: 'Una CEO muerta en la sala de servidores. La IA de la empresa es testigo.', en: 'A CEO dead in the server room. The company AI is a witness.', fr: 'Une PDG morte dans la salle des serveurs. L’IA de l’entreprise est témoin.', pt: 'Uma CEO morta na sala dos servidores. A IA da empresa é testemunha.' },
  },
  {
    id: 'vhs-1987', emoji: '📼', difficulty: 4, minutes: 90,
    title: { es: 'Cinta VHS, 1987', en: 'VHS Tape, 1987', fr: 'Cassette VHS, 1987', pt: 'Cassete VHS, 1987' },
    tagline: { es: 'Un caso archivado se reabre gracias a ADN nuevo.', en: 'A cold case reopens thanks to new DNA.', fr: 'Une affaire classée rouverte grâce à un nouvel ADN.', pt: 'Um caso arquivado reaberto graças a ADN novo.' },
  },
];
