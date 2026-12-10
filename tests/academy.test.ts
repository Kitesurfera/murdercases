// Academia (fase 38): ejercicios sueltos de cada técnica difícil, sacados de casos generados, y los diplomas.
import { describe, expect, it } from 'vitest';
import { academyExercise, examSeeds, exerciseCorrect, exerciseSolution, exerciseParams } from '../src/game/academy';
import { COURSES, COURSE_IDS, DIPLOMA_XP, EXAM_SIZE, cleanDiplomaIds, mergeDiplomas, sanitizeDiplomas, type Diploma } from '../src/game/diplomas';
import { mergeData, sanitizeData, type SyncData } from '../src/game/account';
import { buildDossier, RANK_XP } from '../src/game/dossier';
import { LANGS, type Task } from '../src/game/types';
import { rng } from '../src/game/rng';

/** El modo de cálculo de la técnica, leído de los datos de la tarea. */
function calcOf(t: Task): string | undefined {
  switch (t.kind) {
    case 'blood':
      return t.blood.calc;
    case 'gunshot':
      return t.range.calc;
    case 'trajectory':
      return t.gun.calc;
    case 'deathtime':
      return t.death.calc;
    case 'insects':
      return t.insects.calc;
    case 'tox':
      return t.tox.calc;
    case 'dna':
      return t.dna.calc;
    case 'microscope':
      return t.micro.calc;
    case 'antenna':
      return t.antenna.calc;
    case 'enf':
      return t.enf.calc;
    default:
      return undefined;
  }
}

const answerOf = (t: Task) => (t as Task & { answer: string }).answer;

describe('academia: ejercicios', () => {
  it('cada curso da un ejercicio de su técnica, en los dos modos, con el cálculo que toca', () => {
    const r = rng(38);
    for (const c of COURSES)
      for (const mode of ['auto', 'manual'] as const)
        for (let k = 0; k < 6; k++) {
          const seed = Math.floor(r.next() * 0x100000000) >>> 0;
          const ex = academyExercise(c.id, mode, seed, 'es');
          expect(ex.task.kind).toBe(c.kind);
          expect(ex.c.difficulty).toBe(c[mode]);
          expect(calcOf(ex.task)).toBe(mode);
          expect(ex.task.requires).toBeUndefined();
        }
  });

  it('la misma semilla da el mismo ejercicio; otra semilla, otros datos', () => {
    for (const c of COURSES) {
      const a = academyExercise(c.id, 'manual', 1234, 'es');
      const b = academyExercise(c.id, 'manual', 1234, 'es');
      expect(JSON.stringify(b.task)).toBe(JSON.stringify(a.task));
      const other = academyExercise(c.id, 'manual', 987654321, 'es');
      expect(JSON.stringify(other.task)).not.toBe(JSON.stringify(a.task));
    }
  });

  it('sale en los seis idiomas con los mismos datos', () => {
    for (const c of COURSES) {
      const es = academyExercise(c.id, 'manual', 77, 'es');
      for (const lang of LANGS) {
        const x = academyExercise(c.id, 'manual', 77, lang);
        expect(x.seed).toBe(es.seed);
        expect(answerOf(x.task)).toBe(answerOf(es.task));
      }
    }
  });

  it('se corrige como en las partidas y tiene solución en texto', () => {
    for (const c of COURSES) {
      const ex = academyExercise(c.id, 'manual', 4242, 'es');
      expect(exerciseCorrect(ex, answerOf(ex.task))).toBe(true);
      expect(exerciseCorrect(ex, `${answerOf(ex.task)}-x`)).toBe(false);
      expect(exerciseCorrect(ex, undefined)).toBe(false);
      expect(exerciseSolution(ex).length).toBeGreaterThan(0);
      expect(ex.task.hints?.length ?? 0).toBeGreaterThan(0);
    }
  });

  it('los parámetros son los del generador actual y la semilla queda en 32 bits', () => {
    const p = exerciseParams('blood', 'manual', 0xffffffff + 5);
    expect(p.seed).toBe(4);
    expect(p.difficulty).toBe(3);
  });

  it('el examen tiene semillas distintas', () => {
    const r = rng(9);
    for (let k = 0; k < 20; k++) {
      const s = examSeeds(EXAM_SIZE, () => r.next());
      expect(s).toHaveLength(EXAM_SIZE);
      expect(new Set(s).size).toBe(EXAM_SIZE);
    }
  });
});

describe('academia: diplomas', () => {
  const d = (id: string, at: number) => ({ id, at }) as Diploma;

  it('uno por curso: el primero que se ganó, en el orden de los cursos', () => {
    const m = mergeDiplomas([d('dna', 50), d('blood', 30)], [d('blood', 10), d('dna', 90)]);
    expect(m).toEqual([d('blood', 10), d('dna', 50)]);
  });

  it('el servidor descarta cursos que no existen y datos raros', () => {
    expect(sanitizeDiplomas([d('blood', 1), { id: 'hacking', at: 2 }, { id: 'tox' }, null, 'x', d('tox', Number.NaN), d('tox', 5)])).toEqual([d('blood', 1), d('tox', 5)]);
    expect(sanitizeDiplomas('nope')).toEqual([]);
    expect(cleanDiplomaIds(['dna', 'zzz', 'blood', 'dna'])).toEqual(['blood', 'dna']);
    expect(cleanDiplomaIds([])).toBeUndefined();
    expect(cleanDiplomaIds('blood')).toBeUndefined();
  });

  it('se sincronizan con la cuenta sin perderse', () => {
    const base: SyncData = { profile: { name: 'A', lang: 'es', vibrate: true, sound: true, at: 1 }, badges: [], assigned: [] };
    const a: SyncData = { ...base, diplomas: [d('tox', 20)] };
    const b: SyncData = { ...base, diplomas: [d('blood', 5), d('tox', 40)] };
    expect(mergeData(a, b).diplomas).toEqual([d('blood', 5), d('tox', 20)]);
    expect(mergeData(base, base).diplomas).toBeUndefined();
    expect(sanitizeData({ ...b, diplomas: [...b.diplomas!, { id: 'x', at: 1 }] })!.diplomas).toEqual([d('blood', 5), d('tox', 40)]);
  });

  it('cada diploma suma experiencia al rango del Expediente', () => {
    const none = buildDossier([], []);
    const all = buildDossier([], [], COURSE_IDS.map((id, i) => d(id, i)));
    expect(none.xp).toBe(0);
    expect(all.academyXp).toBe(COURSE_IDS.length * DIPLOMA_XP);
    expect(all.xp).toBe(COURSE_IDS.length * DIPLOMA_XP);
    expect(all.diplomas).toHaveLength(COURSE_IDS.length);
    expect(all.rank.index).toBeGreaterThan(0);
    expect(RANK_XP[all.rank.index]).toBeLessThanOrEqual(all.xp);
    // Un diploma repetido no cuenta dos veces.
    expect(buildDossier([], [], [d('blood', 1), d('blood', 2)]).academyXp).toBe(DIPLOMA_XP);
  });
});
