// Academia (fase 38): ejercicios sueltos de una técnica difícil. Cada uno sale de un caso generado de verdad (con su
// sala, sus nombres y sus datos), así que se practica exactamente lo mismo que luego aparece en las partidas. Se
// prueban semillas seguidas hasta dar con un caso que lleve la técnica con el nivel pedido.
import { checkAnswer, solutionText } from './engine.js';
import { generateCase } from './gen/index.js';
import { DIFF_SPEC, GEN_VERSION } from './gen/data.js';
import { courseOf, type CourseId } from './diplomas.js';
import type { Case, GenParams, Lang, Task } from './types.js';

export type CalcMode = 'auto' | 'manual';

export interface Exercise {
  course: CourseId;
  mode: CalcMode;
  /** Semilla del caso del que sale (la primera que lleva la técnica a partir de la pedida). */
  seed: number;
  c: Case;
  task: Task;
}

/** Tope de semillas: la técnica más rara (el microscopio) sale en uno de cada cuarenta casos. */
const MAX_TRIES = 3000;

export function exerciseParams(course: CourseId, mode: CalcMode, seed: number): GenParams {
  const def = courseOf(course);
  if (!def) throw new Error(`unknown course ${course}`);
  const difficulty = def[mode];
  return { seed: seed >>> 0, difficulty, minutes: DIFF_SPEC[difficulty].minutes[1], v: GEN_VERSION };
}

/** Un ejercicio de la técnica a partir de una semilla (el mismo para la misma semilla, el mismo modo y el mismo idioma). */
export function academyExercise(course: CourseId, mode: CalcMode, seed: number, lang: Lang): Exercise {
  const def = courseOf(course)!;
  for (let i = 0; i < MAX_TRIES; i++) {
    const p = exerciseParams(course, mode, seed + i * 7919);
    const c = generateCase(p, lang);
    const task = c.tasks.find((t) => t.kind === def.kind);
    if (task) return { course, mode, seed: p.seed, c, task: { ...task, requires: undefined } };
  }
  throw new Error(`no ${course} exercise near seed ${seed}`);
}

/** Corrige una respuesta como en las partidas. */
export function exerciseCorrect(x: Pick<Exercise, 'c' | 'task'>, answer: unknown): boolean {
  return checkAnswer(x.c, x.task, answer, { solved: {} });
}

/** La solución en texto (el último nivel de ayuda de la práctica). */
export function exerciseSolution(x: Pick<Exercise, 'c' | 'task'>): string {
  return solutionText(x.c, x.task);
}

/** Semilla nueva al azar (práctica y examen: datos distintos cada vez). */
export const freshSeed = (random: () => number = Math.random) => Math.floor(random() * 0x100000000) >>> 0;

/** Las semillas de un examen: separadas para que no salgan dos veces del mismo caso. */
export function examSeeds(n: number, random: () => number = Math.random): number[] {
  const out: number[] = [];
  while (out.length < n) {
    const s = freshSeed(random);
    if (!out.some((x) => Math.abs(x - s) < 7919 * MAX_TRIES)) out.push(s);
  }
  return out;
}
