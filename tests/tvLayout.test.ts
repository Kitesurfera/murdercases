import { describe, expect, it } from 'vitest';
import { clueMs, notePages, noteSize } from '../src/lib/tvLayout';

const note = (n: number) => ({ clue: { text: 'x'.repeat(n) } });

describe('tablón de la tele', () => {
  it('elige la letra según lo larga que sea la pista', () => {
    expect([60, 150, 200, 300, 700].map((n) => noteSize('x'.repeat(n)))).toEqual(['xl', 'l', 'm', 's', 'xs']);
  });

  it('reparte las notas en páginas de 3×2 huecos; las larguísimas ocupan dos', () => {
    expect(notePages([]).length).toBe(0);
    expect(notePages(Array.from({ length: 13 }, () => note(80))).map((p) => p.length)).toEqual([6, 6, 1]);
    // Dos anchas + dos normales llenan una página; una tercera ancha pasa a la siguiente.
    const mix = [note(700), note(80), note(700), note(80), note(700), note(80)];
    const pages = notePages(mix);
    expect(pages.map((p) => p.length)).toEqual([4, 2]);
    for (const p of pages) {
      const wide = p.filter((x) => noteSize(x.clue.text) === 'xs').length;
      expect(wide).toBeLessThanOrEqual(2);
      expect(p.length + wide).toBeLessThanOrEqual(6);
    }
    // Ninguna nota se pierde ni cambia de orden.
    expect(pages.flat()).toEqual(mix);
  });

  it('la pista nueva se queda en grande entre 6,5 y 14 segundos', () => {
    expect(clueMs('corta')).toBe(6500);
    expect(clueMs('x'.repeat(120))).toBe(3500 + 120 * 45);
    expect(clueMs('x'.repeat(900))).toBe(14000);
  });
});
