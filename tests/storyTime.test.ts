// Fase 46C: el ritmo de la historia (subtítulos de la tele) y lo que dura la reconstrucción 3D que va detrás.
import { describe, expect, it } from 'vitest';
import { reconScene } from '../src/ar/recon';
import { BUILTIN_REFS, buildCase } from '../src/game/catalog';
import { hasRecon, storyParagraphMs, storySeconds } from '../src/lib/storyTime';

describe('historia', () => {
  it('cada párrafo, al ritmo de la voz, entre 5 y 14 s', () => {
    expect(storyParagraphMs('Corto.')).toBe(5000);
    expect(storyParagraphMs(Array(20).fill('palabra').join(' '))).toBe(7600);
    expect(storyParagraphMs(Array(80).fill('palabra').join(' '))).toBe(14_000);
  });

  it('la historia entera es la suma de sus párrafos', () => {
    const c = buildCase(BUILTIN_REFS.find((r) => r.id === 'carnaval')!, 'es')!;
    expect(storySeconds(c) * 1000).toBe(c.solution.story.reduce((a, p) => a + storyParagraphMs(p), 0));
    expect(storySeconds(c)).toBeGreaterThan(10);
  });

  it('hay reconstrucción justo en los casos con habitación', () => {
    for (const r of BUILTIN_REFS) {
      const c = buildCase(r, 'es');
      if (c) expect(hasRecon(c), c.id).toBe(!!reconScene(c));
    }
  });
});
