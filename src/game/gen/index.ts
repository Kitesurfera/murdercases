import type { Case, Difficulty, GenParams, Lang } from '../types';
import { hashString, rng } from '../rng';
import { DIFF_SPEC, GEN_VERSION } from './data';
import { buildSkeleton } from './skeleton';
import { renderCase } from './render';
import type { GenText } from './text/types';
import { es } from './text/es';
import { en } from './text/en';
import { fr } from './text/fr';
import { pt } from './text/pt';

const PACKS: Record<Lang, GenText> = { es, en, fr, pt };

export function generateCase(p: GenParams, lang: Lang): Case {
  return renderCase(buildSkeleton(p), PACKS[lang] ?? es);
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
