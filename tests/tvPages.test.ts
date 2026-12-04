// Tablón por páginas (iPad u ordenador): reparto de las páginas, deslizar y el hilo tendido.
import { describe, expect, it } from 'vitest';
import { BOARD_PER_PAGE, sagPath, swipeTarget, tvPages } from '../src/lib/tvPages';
import { isSmartTv } from '../src/lib/tvDevice';

describe('tvPages', () => {
  it('reparte las pistas en páginas, de la más nueva a la más vieja, con el equipo al final', () => {
    const p = tvPages(13, BOARD_PER_PAGE.portrait, false);
    expect(p.map((x) => x.kind)).toEqual(['board', 'board', 'board', 'team']);
    expect(p.slice(0, 3)).toEqual([
      { kind: 'board', index: 0, from: 0, to: 6 },
      { kind: 'board', index: 1, from: 6, to: 12 },
      { kind: 'board', index: 2, from: 12, to: 13 },
    ]);
  });
  it('la cronología abierta tiene su página, antes del equipo', () => {
    expect(tvPages(8, BOARD_PER_PAGE.landscape, true).map((x) => x.kind)).toEqual(['board', 'timeline', 'team']);
  });
  it('sin pistas sigue habiendo un tablón (vacío) y el equipo', () => {
    expect(tvPages(0, 8, false)).toEqual([{ kind: 'board', index: 0, from: 0, to: 0 }, { kind: 'team' }]);
  });
  it('tumbado caben más pistas por página que de pie', () => {
    expect(BOARD_PER_PAGE.landscape).toBeGreaterThan(BOARD_PER_PAGE.portrait);
  });
});

describe('swipeTarget', () => {
  it('pasa a la siguiente o a la anterior si se arrastra lo bastante', () => {
    expect(swipeTarget(1, 4, -200, 1920)).toBe(2);
    expect(swipeTarget(1, 4, 200, 1920)).toBe(0);
  });
  it('un arrastre corto se queda en la misma página', () => {
    expect(swipeTarget(1, 4, -60, 1920)).toBe(1);
    expect(swipeTarget(1, 4, 60, 1920)).toBe(1);
  });
  it('no se sale por los bordes', () => {
    expect(swipeTarget(0, 4, 400, 1920)).toBe(0);
    expect(swipeTarget(3, 4, -400, 1920)).toBe(3);
  });
  it('en una página estrecha basta con menos', () => {
    expect(swipeTarget(0, 3, -110, 900)).toBe(1);
  });
});

describe('sagPath', () => {
  it('va de la chincheta a la ficha y comba hacia abajo', () => {
    const d = sagPath({ x: 100, y: 500 }, { x: 700, y: 200 });
    const [, x0, y0, cx, cy, x1, y1] = d.match(/^M([\d.]+),([\d.]+) Q([\d.]+),([\d.]+) ([\d.]+),([\d.]+)$/)!.map(Number);
    expect([x0, y0, x1, y1]).toEqual([100, 500, 700, 200]);
    expect(cx).toBe(400);
    expect(cy).toBeGreaterThan(350);
    expect(cy - 350).toBeLessThanOrEqual(70);
  });
});

describe('qué pantalla va por páginas', () => {
  it('una Smart TV no (no hay con qué deslizar); un iPad o un ordenador sí', () => {
    expect(isSmartTv('Mozilla/5.0 (SMART-TV; Linux; Tizen 6.0) AppleWebKit/537.36 (KHTML, like Gecko) SamsungBrowser/4.0 Chrome/76.0.3809.146 TV Safari/537.36')).toBe(true);
    expect(isSmartTv('Mozilla/5.0 (iPad; CPU OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1')).toBe(false);
    expect(isSmartTv('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Safari/605.1.15')).toBe(false);
  });
});
