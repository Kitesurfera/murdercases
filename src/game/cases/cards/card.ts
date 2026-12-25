// La ficha de portada de un caso escrito: lo justo para enseñarlo en una lista sin tenerlo cargado.
import type { Case } from '../../types.js';

export type Card = Pick<Case, 'emoji' | 'title' | 'tagline' | 'place' | 'difficulty' | 'minutes'> & Partial<Pick<Case, 'tutorial' | 'onlyLang' | 'campaign'>>;
export type Cards = Record<string, Card>;

export function cardFrom(c: Case): Card {
  const { emoji, title, tagline, place, difficulty, minutes, tutorial, onlyLang, campaign } = c;
  return { emoji, title, tagline, place, difficulty, minutes, ...(tutorial ? { tutorial } : {}), ...(onlyLang ? { onlyLang } : {}), ...(campaign ? { campaign } : {}) };
}
