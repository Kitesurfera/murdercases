import type { Case, CaseRef, Difficulty, L, Lang } from './types.js';
import { ascensor7 } from './cases/ascensor7.js';
import { generateCase } from './gen/index.js';

const BUILTIN: Record<string, (lang: Lang) => Case> = {
  'ascensor-7': ascensor7,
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

export const BUILTIN_REFS: CaseRef[] = [{ id: 'ascensor-7' }];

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
    id: 'ultimo-brindis', emoji: '🥂', difficulty: 1, minutes: 25,
    title: { es: 'El último brindis', en: 'The Last Toast', fr: 'Le dernier toast', pt: 'O último brinde' },
    tagline: { es: 'Una boda en una bodega de La Rioja. Una copa envenenada.', en: 'A wedding in a Rioja winery. One poisoned glass.', fr: 'Un mariage dans une cave de la Rioja. Une coupe empoisonnée.', pt: 'Um casamento numa adega de La Rioja. Uma taça envenenada.' },
  },
  {
    id: 'chef-cocina', emoji: '🔪', difficulty: 2, minutes: 35,
    title: { es: 'El chef no sale de la cocina', en: 'The Chef Never Leaves the Kitchen', fr: 'Le chef ne quitte jamais la cuisine', pt: 'O chef não sai da cozinha' },
    tagline: { es: 'Restaurante con estrella. Cámara frigorífica cerrada por dentro.', en: 'A starred restaurant. A cold room locked from the inside.', fr: 'Restaurant étoilé. Chambre froide fermée de l’intérieur.', pt: 'Restaurante com estrela. Câmara frigorífica fechada por dentro.' },
  },
  {
    id: 'funcion-continuar', emoji: '🎭', difficulty: 2, minutes: 45,
    title: { es: 'La función debe continuar', en: 'The Show Must Go On', fr: 'Le spectacle doit continuer', pt: 'O espetáculo tem de continuar' },
    tagline: { es: 'Un actor muere en escena. El arma de atrezo era real.', en: 'An actor dies on stage. The prop gun was real.', fr: 'Un acteur meurt sur scène. L’arme d’accessoire était réelle.', pt: 'Um ator morre em palco. A arma de adereço era verdadeira.' },
  },
  {
    id: 'sala-12', emoji: '🏺', difficulty: 2, minutes: 50,
    title: { es: 'La maldición de la sala 12', en: 'The Curse of Room 12', fr: 'La malédiction de la salle 12', pt: 'A maldição da sala 12' },
    tagline: { es: 'Una conservadora muerta en la exposición egipcia.', en: 'A curator found dead in the Egyptian exhibition.', fr: 'Une conservatrice morte dans l’exposition égyptienne.', pt: 'Uma conservadora morta na exposição egípcia.' },
  },
  {
    id: 'carnaval', emoji: '🎭', difficulty: 3, minutes: 60,
    title: { es: 'Carnaval', en: 'Carnival', fr: 'Carnaval', pt: 'Carnaval' },
    tagline: { es: 'Todos llevaban máscara. Seis testigos, seis versiones.', en: 'Everyone wore a mask. Six witnesses, six stories.', fr: 'Tout le monde portait un masque. Six témoins, six versions.', pt: 'Todos usavam máscara. Seis testemunhas, seis versões.' },
  },
  {
    id: 'punta-negra', emoji: '🗼', difficulty: 3, minutes: 60,
    title: { es: 'Faro de Punta Negra', en: 'Black Point Lighthouse', fr: 'Le phare de la Pointe Noire', pt: 'Farol da Ponta Negra' },
    tagline: { es: 'Isla aislada por la tormenta. El farero nunca apagó la luz.', en: 'An island cut off by the storm. The keeper never put out the light.', fr: 'Une île coupée du monde par la tempête. Le gardien n’a jamais éteint la lumière.', pt: 'Ilha isolada pela tempestade. O faroleiro nunca apagou a luz.' },
  },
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
