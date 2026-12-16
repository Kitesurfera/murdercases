// Clave de una frase grabada (fase 39): quién la dice y el texto exacto que se lee en voz alta.
// La calcula tools/voices al grabar y la app al hablar: si el texto cambia, la clave cambia y suena la voz del
// sistema en vez de una grabación que ya no corresponde.
import { cleanForSpeech } from './speechText.js';

/** Quién habla en las grabaciones: el narrador o un personaje (por su nombre, como la semilla de su voz). */
export const NARRATOR_SEED = 'narrador';

/** cyrb53: hash de 53 bits, rápido y estable en el navegador y en Node. */
function cyrb53(str: string, seed = 0): number {
  let h1 = 0xdeadbeef ^ seed;
  let h2 = 0x41c6ce57 ^ seed;
  for (let i = 0; i < str.length; i++) {
    const ch = str.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return 4294967296 * (2097151 & h2) + (h1 >>> 0);
}

/** Texto tal y como se graba: el mismo limpiado que se usa para la voz del sistema. */
export function spokenText(text: string): string {
  return cleanForSpeech(text);
}

/** Clave de la grabación de `text` dicha por `seed`. Vacía si no hay nada que decir. */
export function voiceKey(seed: string, text: string): string {
  const clean = spokenText(text);
  if (!clean) return '';
  return cyrb53(`${seed}\u0000${clean}`).toString(36).padStart(11, '0');
}
