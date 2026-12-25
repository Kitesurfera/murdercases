// Lo que la app lleva siempre: el español (por si falta algo), los nombres de los idiomas y el relleno de huecos. Los demás
// idiomas llegan con `registerStrings` cuando se eligen.
import type { Lang } from '../game/types.js';
import { es, type Strings } from './strings/es.js';

export type { Strings };

/** Los idiomas ya cargados. */
export const LOADED: Partial<Record<Lang, Strings>> = { es };

export function registerStrings(lang: Lang, s: Strings) {
  LOADED[lang] = s;
}

export const LANG_NAMES: Record<Lang, string> = { es: 'Español', en: 'English', fr: 'Français', pt: 'Português', it: 'Italiano', de: 'Deutsch' };

export function fmt(s: string, vars: Record<string, string | number> = {}): string {
  return s.replace(/\{(\w+)\}/g, (_, k) => (k in vars ? String(vars[k]) : `{${k}}`));
}
