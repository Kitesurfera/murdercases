import type { Case, Difficulty, GenParams, Lang } from '../types.js';
import { hashString, rng } from '../rng.js';
import { DIFF_SPEC, GEN_VERSION, type SettingId } from './data.js';
export { lengthBucket, lengthOptions } from './data.js';
import { buildSkeleton } from './skeleton.js';
import { renderCase } from './render.js';
import { expressCase } from './express.js';
import type { GenText } from './text/types.js';
import { es } from './text/es.js';

/** Los textos del generador: el español, siempre; los demás, al elegir el idioma (o todos, en `catalog.ts`). */
const PACKS: Partial<Record<Lang, GenText>> = { es };
export function registerGenText(lang: Lang, text: GenText) {
  PACKS[lang] = text;
}

/** Hora (minutos desde medianoche) con el formato de cada idioma: 21:50, 21 h 50, 21h50. */
export function formatClock(min: number, lang: Lang): string {
  return (PACKS[lang] ?? es).time(min);
}

export function generateCase(p: GenParams, lang: Lang): Case {
  const c = renderCase(buildSkeleton(p), PACKS[lang] ?? es);
  return p.express ? expressCase(c, PACKS[lang] ? lang : 'es') : c;
}

/** Parámetros para un caso nuevo con dificultad igual y duración parecida a la del caso de origen. */
export function similarParams(src: { difficulty: Difficulty; minutes: number }, seedSource: string): GenParams {
  const seed = hashString(seedSource);
  const r = rng(seed);
  const [lo, hi] = DIFF_SPEC[src.difficulty].minutes;
  const target = src.minutes * (0.9 + r.next() * 0.35);
  const minutes = Math.min(hi, Math.max(lo, Math.round(target / 5) * 5));
  return { seed, difficulty: src.difficulty, minutes, v: GEN_VERSION };
}

/** Parámetros de un caso pedido al generador (nivel y duración elegidos). Prueba semillas hasta dar con un escenario
 *  que no esté ya en la lista (`avoid`): así no salen dos casos de la misma montaña con el mismo lema. */
export function pickParams(difficulty: Difficulty, minutes: number, avoid: ReadonlySet<string>, random: () => number = Math.random, express = false): GenParams {
  const draw = (): GenParams => ({ seed: Math.floor(random() * 0x100000000) >>> 0, difficulty, minutes, v: GEN_VERSION, ...(express ? { express: true as const } : {}) });
  let best = draw();
  for (let i = 0; i < 40 && avoid.has(settingOf(best)); i++) best = draw();
  return best;
}

/** Lo que dura un caso exprés. */
export const EXPRESS_MIN = 10;
/** Un caso exprés (fase 85): Novato, diez minutos. */
export const pickExpress = (avoid: ReadonlySet<string>, random: () => number = Math.random): GenParams => pickParams(1, EXPRESS_MIN, avoid, random, true);

/** Escenario de un caso generado (hotel, barco, refugio…). */
export const settingOf = (p: GenParams): SettingId => buildSkeleton(p).setting;
