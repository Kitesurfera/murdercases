import type { Case, CaseRef, Difficulty, L, Lang } from './types.js';
import { ascensor7 } from './cases/ascensor7.js';
import { carnaval } from './cases/carnaval.js';
import { chefCocina } from './cases/chefCocina.js';
import { codigoMedianoche } from './cases/codigoMedianoche.js';
import { vhs1987 } from './cases/vhs1987.js';
import { ultimoTren } from './cases/ultimoTren.js';
import { jaqueMate } from './cases/jaqueMate.js';
import { vientoLevante } from './cases/vientoLevante.js';
import { ventisca } from './cases/ventisca.js';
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
  'codigo-medianoche': codigoMedianoche,
  'vhs-1987': vhs1987,
  // Solo en español por ahora
  'ultimo-tren': ultimoTren,
  'jaque-mate': jaqueMate,
  'viento-levante': vientoLevante,
  ventisca: ventisca,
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
export const UPCOMING: UpcomingCase[] = [];
