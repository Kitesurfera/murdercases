import { describe, expect, it } from 'vitest';
import { ascensor7 } from '../src/game/cases/ascensor7';
import { BUILTIN_REFS, UPCOMING, buildCase } from '../src/game/catalog';
import { validateCase } from '../src/game/engine';
import { generateCase, lengthBucket, lengthOptions, pickParams, settingOf, similarParams } from '../src/game/gen';
import { GEN_VERSION } from '../src/game/gen/data';
import { hashString } from '../src/game/rng';
import { buildSkeleton, candidates } from '../src/game/gen/skeleton';
import { LANGS, type Difficulty } from '../src/game/types';

describe('tutorial', () => {
  for (const lang of LANGS) {
    it(`is valid in ${lang}`, () => {
      expect(validateCase(ascensor7(lang))).toEqual([]);
    });
  }
});

describe('casos escritos a mano', () => {
  for (const ref of BUILTIN_REFS) {
    it(`${ref.id}: resoluble y coherente en los cuatro idiomas`, () => {
      const base = buildCase(ref, 'es')!;
      for (const lang of LANGS) {
        const c = buildCase(ref, lang)!;
        expect(validateCase(c)).toEqual([]);
        // Misma estructura en todos los idiomas: solo cambian los textos.
        expect(c.tasks.map((t) => `${t.id}:${t.kind}:${t.role}:${JSON.stringify((t as any).answer ?? null)}:${(t.requires ?? []).join(',')}:${t.reveals.join(',')}`)).toEqual(
          base.tasks.map((t) => `${t.id}:${t.kind}:${t.role}:${JSON.stringify((t as any).answer ?? null)}:${(t.requires ?? []).join(',')}:${t.reveals.join(',')}`),
        );
        expect(c.solution).toMatchObject({ suspectId: base.solution.suspectId, methodId: base.solution.methodId, motiveId: base.solution.motiveId });
        for (const [id, clue] of Object.entries(c.clues)) {
          expect(clue.id).toBe(id);
          expect(clue.text.length).toBeGreaterThan(10);
          // Toda pista sale de alguna tarea, salvo las dos llamadas de la historia
          expect(c.tasks.some((t) => t.reveals.includes(id))).toBe(id !== c.story?.cover && id !== c.story?.fall);
        }
        for (const t of c.tasks) {
          expect(t.title.length).toBeGreaterThan(2);
          if (t.kind !== 'read') expect((t.hints ?? []).length).toBeGreaterThanOrEqual(2);
          // El dibujo del cadáver enseña lo que dicen los hallazgos relevantes
          if (t.kind === 'body') for (const z of t.answer) expect(t.marks?.some((m) => m.zone === z)).toBe(true);
        }
        // Las pistas del tablón con hora alimentan la cronología
        expect(c.timelineTask && c.tasks.some((t) => t.id === c.timelineTask)).toBe(true);
        // La hora de la muerte se marca en la cronología
        expect(Object.values(c.clues).filter((x) => x.tod && typeof x.time === 'number').length).toBe(1);
        expect(JSON.stringify(c)).not.toMatch(/undefined|\[object /);
        // Cada caso suena a algo
        expect(c.ambience).toBeTruthy();
      }
      expect(UPCOMING.some((u) => u.id === ref.id)).toBe(false);
    });
  }
});

describe('generator', () => {
  const diffs: Difficulty[] = [1, 2, 3, 4];
  for (const d of diffs) {
    it(
      `produces solvable, unique cases at difficulty ${d}`,
      () => {
        for (let i = 0; i < 300; i++) {
          const p = similarParams({ difficulty: d, minutes: [15, 40, 60, 90][d - 1] }, `test-${d}-${i}`);
          const sk = buildSkeleton(p);
          const cands = candidates(sk);
          expect(cands.map((c) => c.id)).toEqual([sk.suspects[sk.culprit].id]);
          for (const lang of LANGS) {
            const c = generateCase(p, lang);
            expect(validateCase(c)).toEqual([]);
            expect(c.difficulty).toBe(d);
            expect(c.timelineTask).toBe('g-timeline');
            expect(c.tasks.filter((t) => t.role === 'inspector').length).toBeGreaterThanOrEqual(2);
            expect(c.clues['c-tod'].tod).toBe(true);
            expect(c.ambience).toBeTruthy();
          }
        }
      },
      // 300 casos × 6 idiomas: en v8, con hasta dos técnicas nuevas por caso, d3/d4 rozan el límite de 5 s por defecto
      // cuando el banco de pruebas corre en paralelo. Un margen holgado evita cortes por tiempo (no por fallo real).
      20000,
    );
  }

  it('is deterministic and language-independent in structure', () => {
    const p = similarParams({ difficulty: 2, minutes: 40 }, 'same');
    const a = generateCase(p, 'es');
    const b = generateCase(p, 'en');
    expect(a.tasks.map((t) => [t.id, t.role, t.kind, (t as any).answer])).toEqual(
      b.tasks.map((t) => [t.id, t.role, t.kind, (t as any).answer]),
    );
    expect(a.solution.suspectId).toBe(b.solution.suspectId);
    expect(generateCase(p, 'es')).toEqual(a);
  });

  it('adds one minigame module per difficulty level, and every module shows up (v5)', () => {
    const seen = new Set<string>();
    for (const d of [1, 2, 3, 4] as const) {
      for (let i = 0; i < 120; i++) {
        const c = generateCase({ ...similarParams({ difficulty: d, minutes: 30 }, `mods-${d}-${i}`), v: 5 }, 'es');
        const mods = c.tasks.filter((t) => ['match', 'cipher', 'prints', 'frames'].includes(t.kind)).map((t) => t.kind);
        expect(mods.length).toBe(d);
        mods.forEach((m) => seen.add(m));
        // Siempre: autopsia interactiva y entrevistas con preguntas.
        expect(c.tasks.some((t) => t.kind === 'body')).toBe(true);
        expect(c.tasks.some((t) => t.kind === 'interview')).toBe(true);
      }
    }
    expect([...seen].sort()).toEqual(['cipher', 'frames', 'match', 'prints']);
  });

  it('keeps difficulty and similar minutes', () => {
    for (let i = 0; i < 50; i++) {
      const p = similarParams({ difficulty: 1, minutes: 15 }, `x${i}`);
      expect(p.difficulty).toBe(1);
      expect(p.minutes).toBeGreaterThanOrEqual(15);
      expect(p.minutes).toBeLessThanOrEqual(25);
    }
  });

  it('v6: the chosen length counts (short: one minigame less; long: one more, up to four)', () => {
    const MODS = ['match', 'cipher', 'prints', 'frames'];
    for (const d of [1, 2, 3, 4] as const) {
      const [short, normal, long] = lengthOptions(d);
      expect([lengthBucket(d, short), lengthBucket(d, normal), lengthBucket(d, long)]).toEqual([-1, 0, 1]);
      for (let i = 0; i < 40; i++) {
        const seed = hashString(`len-${d}-${i}`);
        const count = (minutes: number) => generateCase({ seed, difficulty: d, minutes, v: 6 }, 'es').tasks.filter((t) => MODS.includes(t.kind)).length;
        const forced = generateCase({ seed, difficulty: d, minutes: short, v: 6 }, 'es').tasks.some((t) => t.kind === 'frames') ? 1 : 0;
        expect(count(short)).toBe(Math.max(forced, d - 1));
        expect(count(normal)).toBe(d);
        expect(count(long)).toBe(Math.min(4, d + 1));
        // Y la v5 no cambia con la duración.
        expect(generateCase({ seed, difficulty: d, minutes: short, v: 5 }, 'es').tasks.filter((t) => MODS.includes(t.kind)).length).toBe(d);
      }
    }
  });

  it('the generator avoids settings already in the list', () => {
    let k = 0;
    const random = () => ((k = (k * 1103515245 + 12345) % 2 ** 31), k / 2 ** 31);
    const busy = new Set<string>();
    for (let i = 0; i < 7; i++) {
      const p = pickParams(2, 40, busy, random);
      expect(p).toMatchObject({ difficulty: 2, minutes: 40, v: GEN_VERSION });
      expect(busy.has(settingOf(p))).toBe(false);
      busy.add(settingOf(p));
    }
    expect(busy.size).toBe(7);
  });
});
