// Lo que tarda el narrador en contar la historia del caso, párrafo a párrafo: marca el ritmo de los subtítulos en
// la tele y lo que dura la reconstrucción 3D (fase 46), que se ve mientras tanto.
import { STRIKES } from '../game/cases/strikes';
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

// ---- La historia en la tele: cada párrafo sale, la voz lo lee y, hasta que no acaba, no pasa al siguiente.

/** Lo que espera la voz desde que sale el texto (ms): la imagen siempre va por delante, también con el retardo de la tele. */
export const SAY_AFTER = 450;
/** El respiro entre el final de la voz y la escena siguiente (ms). */
export const SAY_GAP = 700;
/** Con voz, ninguna escena dura menos (ms). */
export const SAY_MIN = 3500;

/** Lo que dura una escena que lee la voz (ms), si la voz tarda `ms`. */
export const spokenMs = (ms: number, min = SAY_MIN) => Math.max(min, SAY_AFTER + ms + SAY_GAP);

export interface StoryPlan {
  /** Lo que dura cada párrafo (ms). */
  ms: number[];
  /** Cuándo empieza cada uno (ms, desde que empieza la historia). */
  starts: number[];
  total: number;
  /** Cuándo cuenta la voz el golpe (ms). */
  strike: number;
  /** La duración de cada párrafo es la de su grabación (y no un cálculo). */
  exact: boolean[];
}

/** El plan de la historia. `spoken`: lo que tarda la voz en cada párrafo, o null si nadie la lee. */
export function storyPlan(c: Pick<Case, 'id' | 'solution'>, spoken: { ms: number; exact: boolean }[] | null): StoryPlan {
  const { story } = c.solution;
  const ms = story.map((p, i) => (spoken ? spokenMs(spoken[i].ms) : storyParagraphMs(p)));
  const starts: number[] = [];
  let total = 0;
  for (const x of ms) {
    starts.push(total);
    total += x;
  }
  const [p, k] = c.solution.strike ?? STRIKES[c.id] ?? [Math.max(0, story.length - 1), 0.4];
  const at = Math.min(p, story.length - 1);
  // El golpe, un pelo después de que la voz empiece a decirlo.
  const strike = starts[at] + SAY_AFTER + k * (spoken ? spoken[at].ms : ms[at] - SAY_AFTER - SAY_GAP) + 200;
  return { ms, starts, total, strike, exact: story.map((_, i) => !!spoken?.[i].exact) };
}

/**
 * Por dónde va la reconstrucción (ms) cuando el párrafo `i` lleva `elapsed` ms en pantalla. No pasa del principio del
 * siguiente: si la voz tarda más de lo previsto, la imagen la espera (frenando, si la duración era un cálculo).
 */
export function storyAt(plan: StoryPlan, i: number, elapsed: number): number {
  const start = plan.starts[i];
  if (i === plan.starts.length - 1) return start + elapsed;
  const len = plan.ms[i];
  const soft = plan.exact[i] ? 0 : Math.min(2500, len * 0.3);
  const over = elapsed - (len - soft);
  return start + (over <= 0 ? elapsed : soft ? len - soft * Math.exp(-over / soft) : len);
}
