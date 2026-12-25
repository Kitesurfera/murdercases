// Giros de la historia (fase 49D). Lo que no encuentra el equipo, sino que le llega: a media investigación, alguien
// llama y le da una coartada a quien lo hizo; más tarde, otra llamada la tira. En los casos difíciles, y con textos
// propios en cada caso escrito (storyText.ts). En los generados, tres historias que valen para cualquier escenario.
//   · Son dos pistas más del tablón, sin tarea: llegan solas según lo que lleve resuelto el equipo (`storyMoments`).
//   · La primera avisa de que está sin comprobar; la segunda es un giro y deja la primera desmentida.
//   · No hacen falta para resolver el caso, y la mentira siempre se cae antes de que se acaben las tareas.
// Puro: vale para el servidor, los tests y los seis idiomas.
import { rng } from './rng.js';
import { storyOf, genericStory } from './storyText.js';
import { caseTwists } from './twists.js';
import type { Case, GenParams, Lang } from './types.js';

export const STORY_COVER = 'c-story-cover';
export const STORY_FALL = 'c-story-fall';
/** Desde esta versión del generador, los casos de Inspector y Leyenda traen su llamada. */
export const STORY_GEN = 13;

/** El caso con sus dos llamadas, si le tocan: Inspector y Leyenda, los escritos con ese nivel y los generados nuevos. */
export function withStory(c: Case, lang: Lang, gen?: GenParams): Case {
  if ((c.difficulty < 3 && !c.express) || c.tutorial || (gen && (gen.v ?? 1) < STORY_GEN)) return c;
  const who = c.suspects.find((x) => x.id === c.solution.suspectId);
  if (!who) return c;
  const text = gen ? genericStory(lang, rng(gen.seed ^ 0x57031).int(3), who.name) : storyOf(c.id, c.onlyLang ?? lang);
  if (!text) return c;
  const [cover, fall] = text.calls;
  return {
    ...c,
    clues: {
      ...c.clues,
      [STORY_COVER]: { id: STORY_COVER, text: cover.text, headline: cover.headline },
      [STORY_FALL]: { id: STORY_FALL, text: fall.text, headline: fall.headline },
    },
    story: {
      cover: STORY_COVER,
      fall: STORY_FALL,
      suspect: who.id,
      callers: [cover.who, fall.who],
      by: text.by,
      // Dos giros a la vez se pisan: la llamada espera a la tarea siguiente.
      avoid: caseTwists(c).map((x) => x.clue),
    },
  };
}
