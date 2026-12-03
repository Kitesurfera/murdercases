// Reparto del tablón de la tele (sin React, para poder probarlo): tamaño de letra de cada nota, páginas
// de 3×2 huecos y cuánto se queda una pista nueva en grande.

/** Letra de la nota según lo larga que sea la pista: siempre cabe en su hueco y se lee desde el sofá. */
export function noteSize(text: string): 'xl' | 'l' | 'm' | 's' | 'xs' {
  const n = text.length;
  return n <= 110 ? 'xl' : n <= 170 ? 'l' : n <= 240 ? 'm' : n <= 320 ? 's' : 'xs';
}

/**
 * Reparte las notas en páginas de 3×2 huecos. Las muy largas (las fichas de los interrogatorios
 * generados pasan de 700 letras) ocupan dos huecos, y como mucho van dos de esas por página.
 */
export function notePages<T extends { clue: { text: string } }>(items: T[]): T[][] {
  const pages: T[][] = [];
  let cur: T[] = [];
  let slots = 0;
  let wide = 0;
  for (const it of items) {
    const w = noteSize(it.clue.text) === 'xs';
    if (cur.length && (slots + (w ? 2 : 1) > 6 || (w && wide >= 2))) {
      pages.push(cur);
      cur = [];
      slots = 0;
      wide = 0;
    }
    cur.push(it);
    slots += w ? 2 : 1;
    if (w) wide++;
  }
  if (cur.length) pages.push(cur);
  return pages;
}

/** Lo que se queda una pista nueva en grande: lo que tarda el narrador en leerla, entre 6,5 y 14 s. */
export const clueMs = (text: string) => Math.min(14000, Math.max(6500, 3500 + text.length * 45));
