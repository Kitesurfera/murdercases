// Titulares del corcho de la tele (fase 47) para los casos escritos: idioma → caso → pista → titular, sin la hora
// (la tele la pone aparte). Van aparte de los casos, como sus traducciones, y se añaden al construir el caso.
// Los españoles van siempre; los de los demás idiomas (fase 47C, `<idioma>.ts`) llegan con sus diccionarios
// (cases/i18n/<idioma>), que solo se descargan si se juega en ese idioma: ver `registerHeadlines` y lib/caseDicts.
// Mientras no llegan, o si faltara alguno, la tele recorta el texto de la pista.
import type { Case, Lang } from '../../types.js';
import barcelona from './es/barcelona.js';
import belenista from './es/belenista.js';
import compana from './es/compana.js';
import cupido from './es/cupido.js';
import europa from './es/europa.js';
import nativos from './es/nativos.js';
import relojero from './es/relojero.js';
import sueltos from './es/sueltos.js';

/** Caso → pista → titular. */
export type Heads = Record<string, Record<string, string>>;

const ES: Heads = { ...nativos, ...sueltos, ...europa, ...barcelona, ...relojero, ...belenista, ...cupido, ...compana };

const BY_LANG: Partial<Record<Lang, Heads>> = { es: ES };

/** Llegan los titulares de un idioma (antes que sus diccionarios: al registrarlos se vuelven a montar los casos). */
export function registerHeadlines(lang: Lang, heads: Heads) {
  BY_LANG[lang] = heads;
}

/** Los titulares escritos de un caso en un idioma (los que ya traiga el caso, mandan). */
export function withHeadlines(c: Case, id: string, lang: Lang): Case {
  const h = BY_LANG[lang]?.[id];
  if (!h) return c;
  const clues = { ...c.clues };
  for (const [cid, headline] of Object.entries(h)) if (clues[cid] && !clues[cid].headline) clues[cid] = { ...clues[cid], headline };
  return { ...c, clues };
}

/** Para las pruebas: los titulares escritos de cada idioma. */
export const HEADLINES = BY_LANG;
