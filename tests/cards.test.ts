import { describe, expect, it } from 'vitest';
import { BUILTIN_REFS, buildCase } from '../src/game/catalog';
import { DECOY_CARDS, cardTag, cardsOfTask, caseCards, parseCard } from '../src/game/cards';
import { similarParams } from '../src/game/gen';
import type { CaseRef, SearchTask } from '../src/game/types';
import { coverMapper, mapUnit, squareToQuad, type Pt } from '../src/ar/homography';

const refs: CaseRef[] = [
  ...BUILTIN_REFS,
  ...[1, 2, 3, 4].flatMap((d) => ['a', 'bb', 'ccc'].map((seed) => ({ id: 'gen', gen: similarParams({ difficulty: d as 1, minutes: 30 }, `cards-${seed}`) }))),
];

describe('tarjetas impresas', () => {
  for (const ref of refs) {
    it(`${ref.gen ? `generado ${ref.gen.seed}·${ref.gen.difficulty}·${ref.gen.minutes}` : ref.id}: una tarjeta por prueba y ${DECOY_CARDS} de despiste`, () => {
      const c = buildCase(ref, 'es')!;
      expect(c).toBeTruthy();
      const cards = caseCards(c, ref);
      const items = c.tasks.filter((t): t is SearchTask => t.kind === 'search').flatMap((t) => t.scene.items.map((it) => `${t.id}/${it.id}`));
      expect(cards.filter((k) => k.itemId).map((k) => `${k.taskId}/${k.itemId}`).sort()).toEqual([...items].sort());
      expect(cards.filter((k) => !k.itemId)).toHaveLength(DECOY_CARDS);
      // Numeradas del 1 al n, sin repetir, y caben en una hoja A4 (3×4).
      expect(cards.map((k) => k.n)).toEqual(cards.map((_, i) => i + 1));
      expect(cards.length).toBeLessThanOrEqual(12);
      // El QR se lee de vuelta y lleva la etiqueta del caso.
      for (const k of cards) expect(parseCard(k.payload)).toEqual({ tag: cardTag(ref), n: k.n });
      // Las mismas tarjetas en cualquier idioma (sirven aunque cada móvil juegue en un idioma).
      expect(caseCards(buildCase(ref, 'de')!, ref)).toEqual(cards);
      // La ayuda final dice qué tarjetas buscar.
      for (const t of c.tasks.filter((t) => t.kind === 'search')) expect(cardsOfTask(cards, t.id).length).toBe((t as SearchTask).scene.items.length);
    });
  }

  it('cada caso tiene su etiqueta y las pruebas no van en orden', () => {
    const tags = new Set(refs.map(cardTag));
    expect(tags.size).toBe(refs.length);
    const inOrder = BUILTIN_REFS.filter((ref) => {
      const cards = caseCards(buildCase(ref, 'es')!, ref);
      return cards.slice(0, 3).every((k) => k.itemId);
    });
    expect(inOrder.length).toBeLessThan(BUILTIN_REFS.length / 2);
  });

  it('no acepta códigos ajenos', () => {
    expect(parseCard('https://example.com')).toBeNull();
    expect(parseCard('MURDERCASE:abc:1')).toBeNull();
    expect(parseCard('MURDERCASE:AB12C:7')).toEqual({ tag: 'AB12C', n: 7 });
  });
});

describe('homografía para pegar la prueba a la tarjeta', () => {
  const close = (a: Pt, b: Pt) => {
    expect(a.x).toBeCloseTo(b.x, 3);
    expect(a.y).toBeCloseTo(b.y, 3);
  };
  it('lleva las esquinas del cuadrado a las de la tarjeta, también en perspectiva', () => {
    const quads: [Pt, Pt, Pt, Pt][] = [
      [{ x: 10, y: 20 }, { x: 110, y: 20 }, { x: 110, y: 120 }, { x: 10, y: 120 }],
      [{ x: 40, y: 30 }, { x: 220, y: 60 }, { x: 200, y: 260 }, { x: 20, y: 210 }],
      [{ x: 100, y: 50 }, { x: 180, y: 70 }, { x: 260, y: 300 }, { x: 30, y: 280 }],
    ];
    for (const q of quads) {
      close(mapUnit(q, 0, 0), q[0]);
      close(mapUnit(q, 1, 0), q[1]);
      close(mapUnit(q, 1, 1), q[2]);
      close(mapUnit(q, 0, 1), q[3]);
    }
    expect(squareToQuad(200, [{ x: 0, y: 0 }, { x: 0, y: 0 }, { x: 0, y: 0 }, { x: 0, y: 0 }])).toBeNull();
  });
  it('pasa del vídeo a la pantalla con object-fit: cover', () => {
    const map = coverMapper(1280, 720, 390, 844); // vídeo apaisado en un móvil vertical
    close(map({ x: 640, y: 360 }), { x: 195, y: 422 });
    expect(map({ x: 0, y: 0 }).y).toBeCloseTo(0, 3);
  });
});
