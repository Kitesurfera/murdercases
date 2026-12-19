// Lo que tarda el narrador en contar la historia del caso, párrafo a párrafo: marca el ritmo de los subtítulos en
// la tele y lo que dura la reconstrucción 3D (fase 46), que se ve mientras tanto.
import type { Case } from '../game/types';

/** Un párrafo, al ritmo aproximado de la voz (entre 5 y 14 s). */
export function storyParagraphMs(p: string): number {
  const words = p.split(/\s+/).filter(Boolean).length;
  return Math.min(14_000, Math.max(5000, words * 380));
}

/** La historia entera, en segundos. */
export const storySeconds = (c: Pick<Case, 'solution'>) => c.solution.story.reduce((a, p) => a + storyParagraphMs(p), 0) / 1000;

/** ¿Tiene el caso habitación (la de la maqueta) donde reconstruirlo? Sin cargar nada de 3D. */
export const hasRecon = (c: Pick<Case, 'tasks'>) => c.tasks.some((t) => t.kind === 'diorama');
