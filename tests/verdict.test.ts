import { describe, expect, it } from 'vitest';
import { buildCase, BUILTIN_REFS } from '../src/game/catalog';
import { GEN_VERSION } from '../src/game/gen/data';
import { LANGS, type ChoiceTask } from '../src/game/types';
import { clockOf, sideHit, toolOf } from '../src/game/verdict';
import { LAB } from '../src/i18n/lab';

const choices = (ref: Parameters<typeof buildCase>[0], lang: (typeof LANGS)[number]) => {
  const c = buildCase(ref, lang)!;
  return c.tasks.filter((t): t is ChoiceTask => t.kind === 'choice').map((t) => ({ c, t, tool: toolOf(c, t) }));
};

describe('el dictamen', () => {
  it('lee la hora de una respuesta en cualquier idioma', () => {
    expect(clockOf('Hacia las 22:15')).toBe(22 * 60 + 15);
    expect(clockOf('9:50 PM')).toBe(21 * 60 + 50);
    expect(clockOf('12:10 a.m.')).toBe(10);
    expect(clockOf('A medianoche, cuando debía entregar los libros')).toBe(0);
    expect(clockOf('Durante la final')).toBeNull();
  });

  it('un golpe de frente cae en el lado contrario; por detrás, en el mismo', () => {
    expect(sideHit('L', true)).toBe('R');
    expect(sideHit('R', true)).toBe('L');
    expect(sideHit('R', false)).toBe('R');
  });

  it('cada pregunta tiene el mismo instrumento en todos los idiomas', () => {
    for (const r of BUILTIN_REFS) {
      const es = choices(r, 'es').map((x) => x.tool.kind);
      for (const l of LANGS) expect(choices(r, l).map((x) => x.tool.kind), `${r.id} ${l}`).toEqual(es);
    }
  });

  it('en los generados la hora se pone en el reloj y la mano se prueba', () => {
    for (let seed = 1; seed <= 30; seed++)
      for (const l of LANGS)
        for (const { t, tool } of choices({ id: `gen-${seed}`, gen: { seed, difficulty: (seed % 4) + 1, minutes: 60, v: GEN_VERSION } } as never, l))
          expect(tool.kind, `${seed} ${l} ${t.id}`).toBe({ 'g-cause': 'cause', 'g-tod': 'clock', 'g-hand': 'hand' }[t.id] ?? tool.kind);
  });

  it('los textos están en los seis idiomas', () => {
    for (const l of LANGS) for (const [k, v] of Object.entries(LAB.es)) expect(JSON.stringify(LAB[l][k as keyof typeof LAB.es] ?? '').length, `${l} ${k} ${v}`).toBeGreaterThan(2);
  });
});
