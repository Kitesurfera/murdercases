// Titulares del corcho de la tele (fase 47). En la tele, desde el sofá, una pista entera no se lee: cada nota
// lleva un titular corto en letra grande y el texto entero se queda en el móvil, en la pista nueva en grande y
// en «Enviar a la tele». Los casos escritos traen su titular (`Clue.headline`); los generados lo sacan de sus
// plantillas; si falta, se recorta el texto aquí.
// Compartido por cliente, servidor y tests: no puede depender del DOM ni de Vite.
import type { Clue } from './types.js';

/** La hora con la que empiezan las pistas con hora («22:52 · …», «20:15–20:40 · …»): la tele la pone aparte. */
const CLOCK = /^\s*\d{1,2}(?::|h| h |\.)\d{2}(?:\s?[–-]\s?\d{1,2}(?::|h| h |\.)\d{2})?\s*[·–-]\s*/;

export const stripClock = (t: string) => t.replace(CLOCK, '');

/** Lo más largo que se deja un titular recortado (los escritos a mano pueden pasarse un poco). */
export const HEADLINE_MAX = 64;

const bare = (s: string) => s.replace(/[\s.;,:]+$/, '').trim();

/** Cierra las comillas que el recorte deja abiertas. */
function closeQuotes(s: string): string {
  const open = (s.match(/«/g) ?? []).length - (s.match(/»/g) ?? []).length;
  const dq = (s.match(/[“]/g) ?? []).length - (s.match(/[”]/g) ?? []).length;
  return s + (open > 0 ? '»' : '') + (dq > 0 ? '”' : '');
}

/**
 * Titular sacado del texto: entero si es corto; si no, la primera frase si cabe; y si no, cortado en la última
 * pausa (coma, punto y coma, dos puntos, raya) o palabra que quepa, con «…». No se corta en una pausa temprana:
 * «Causa de la muerte: golpes en la sien…» dice más que «Causa de la muerte».
 */
export function autoHeadline(text: string, max = HEADLINE_MAX): string {
  const t = stripClock(text).replace(/\s+/g, ' ').trim();
  if (t.length <= max) return bare(t);
  const sentence = t.match(/^(.{20,}?[.!?…])(?=\s)/);
  if (sentence && sentence[1].length <= max) return closeQuotes(bare(sentence[1]));
  const win = t.slice(0, max);
  let at = -1;
  for (const m of win.matchAll(/[,;:—–] /g)) if (m.index! >= max * 0.6) at = m.index!;
  if (at < 0) {
    const sp = win.lastIndexOf(' ');
    at = sp > max * 0.5 ? sp : max - 1;
  }
  return closeQuotes(`${bare(t.slice(0, at))}…`);
}

/** El titular de una pista para el corcho de la tele, sin la hora. */
export function clueHeadline(c: Pick<Clue, 'text' | 'headline'>): string {
  const h = c.headline && stripClock(c.headline).trim();
  return h || autoHeadline(c.text);
}

/**
 * Lo que no se separa al saltar de línea: un número y su unidad, un intervalo («1,60–1,70 m», «60.000 €»), la hora
 * francesa («22 h 45») y, en francés, los signos que llevan un espacio delante («mort : …», « … »).
 */
export const glueUnits = (t: string) =>
  t
    .replace(/(\d)–(?=\d)/g, '$1\u2060–\u2060')
    .replace(/(\d) (?=(?:m|cm|mm|km|s|h|€|%)(?:\W|$))/g, '$1\u00a0')
    .replace(/(\d[\s\u00a0]h) (?=\d)/g, '$1\u00a0')
    .replace(/ (?=[:;!?»])/g, '\u00a0')
    .replace(/« /g, '«\u00a0');
