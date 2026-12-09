// Campañas adaptativas (fase A): el capítulo al nivel del equipo, sin romper nada del caso escrito.
import { describe, expect, it } from 'vitest';
import { adaptCase, averageRank, calcOf, maxDecoys, rankOffset, scaleMinutes, teamLevel, trimDecoys, withCalc } from '../src/game/adapt';
import { CHAPTER_IDS } from '../src/game/campaign';
import { buildCase } from '../src/game/catalog';
import { sanitizeRecord } from '../src/game/dossier';
import { checkAnswer, hintSteps, validateCase } from '../src/game/engine';
import { HINT_COST, SOLUTION_COST, hintCost, hintPrice } from '../src/game/score';
import type { Case, ChoiceTask, Difficulty, Task } from '../src/game/types';
import { validCaseRef } from '../server/game';

const LEVELS: Difficulty[] = [1, 2, 3, 4];
const TRIMMED = new Set(['choice', 'frames', 'prints']);
const chapter = (id: string, lvl?: Difficulty) => buildCase(lvl ? { id, lvl } : { id }, 'es')!;
const answerOf = (t: Task) => JSON.stringify((t as unknown as { answer?: unknown }).answer ?? null);
const optionIds = (t: Task) => ((t as unknown as { options?: { id: string }[] }).options ?? []).map((o) => o.id);

describe('nivel del equipo', () => {
  it('el rango medio sube o baja el capítulo (Cadete −1 … Leyenda +2)', () => {
    expect(rankOffset([])).toBe(0);
    expect(rankOffset([0])).toBe(-1);
    expect(rankOffset([1, 2])).toBe(-1); // media 1,5
    expect(rankOffset([2])).toBe(0);
    expect(rankOffset([4, 4])).toBe(0);
    expect(rankOffset([5])).toBe(1);
    expect(rankOffset([6, 7])).toBe(1); // media 6,5
    expect(rankOffset([7])).toBe(2);
    expect(rankOffset([8, 8, 8])).toBe(2);
  });

  it('los invitados (sin rango) no cuentan y el nivel se queda entre Novato y Leyenda', () => {
    expect(rankOffset([Number.NaN, -1])).toBe(0);
    expect(teamLevel(1, [0])).toBe(1);
    expect(teamLevel(4, [8])).toBe(4);
    expect(teamLevel(1, [8])).toBe(3);
    expect(teamLevel(4, [0, 1])).toBe(3);
    expect(teamLevel(2, [])).toBe(2);
    expect(averageRank([])).toBeUndefined();
    expect(averageRank([2, 5])).toBe(4);
  });

  it('el tiempo objetivo se escala un 15 % por nivel y en múltiplos de 5', () => {
    expect(scaleMinutes(45, 0)).toBe(45);
    expect(scaleMinutes(25, 2)).toBe(20);
    expect(scaleMinutes(90, -1)).toBe(105);
    expect(scaleMinutes(10, 2)).toBe(10);
  });
});

describe('cada capítulo a cada nivel', () => {
  for (const id of CHAPTER_IDS) {
    it(`${id}: sigue siendo resoluble y con las mismas respuestas`, () => {
      const base = chapter(id);
      expect(base.adapt).toBeUndefined();
      for (const lvl of LEVELS) {
        const c = chapter(id, lvl);
        expect(validateCase(c), `${id} @${lvl}`).toEqual([]);
        expect(c.difficulty).toBe(lvl);
        expect(c.tasks.map((t) => t.id)).toEqual(base.tasks.map((t) => t.id));
        expect(c.solution).toEqual(base.solution);
        if (lvl === base.difficulty) {
          // Con el nivel escrito, el caso queda tal cual.
          expect(JSON.stringify(c)).toBe(JSON.stringify(base));
          continue;
        }
        const delta = lvl - base.difficulty;
        expect(c.adapt).toEqual({ written: base.difficulty, level: lvl });
        expect(c.minutes).toBe(scaleMinutes(base.minutes, delta));
        c.tasks.forEach((t, i) => {
          const b = base.tasks[i];
          expect(answerOf(t)).toBe(answerOf(b));
          // La respuesta escrita recibe el mismo veredicto que en el caso escrito.
          const ans = (b as unknown as { answer?: unknown }).answer;
          const room = { solved: {}, hints: [], errs: {} } as never;
          if (typeof ans === 'string') expect(checkAnswer(c, t, ans, room), `${t.id} answer`).toBe(checkAnswer(base, b, ans, room));
          // Cálculo: a mano al subir a Inspector/Leyenda, la app al bajar a Novato/Detective; si no, el escrito.
          const was = calcOf(b);
          if (was) {
            const want = delta > 0 && lvl >= 3 ? 'manual' : delta < 0 && lvl <= 2 ? 'auto' : was;
            expect(calcOf(t), `${t.id} calc`).toBe(want);
          }
          // Señuelos: solo por debajo del nivel escrito y solo en preguntas, cámaras y huellas.
          const before = optionIds(b);
          const after = optionIds(t);
          if (delta < 0 && TRIMMED.has(t.kind) && typeof ans === 'string') {
            expect(after).toContain(ans);
            expect(after.length - 1).toBe(Math.min(before.length - 1, maxDecoys(lvl)));
            // Se conserva el orden escrito.
            expect(after).toEqual(before.filter((x) => after.includes(x)));
          } else {
            expect(after).toEqual(before);
          }
        });
      }
    });
  }

  it('la caché distingue niveles y no mezcla el capítulo adaptado con el escrito', () => {
    const id = 'relojero-3';
    const a = chapter(id, 4);
    const b = chapter(id);
    const c = chapter(id, 1);
    expect(a.difficulty).toBe(4);
    expect(b.difficulty).toBe(2);
    expect(c.difficulty).toBe(1);
    expect(chapter(id, 4)).toBe(a);
  });

  it('el recorte de señuelos es siempre el mismo para la misma tarea', () => {
    const t: ChoiceTask = {
      id: 'x-choice',
      kind: 'choice',
      role: 'inspector',
      icon: '❓',
      title: 't',
      question: 'q',
      options: ['a', 'b', 'c', 'd', 'e', 'f'].map((id) => ({ id, label: id })),
      answer: 'd',
      clue: 'k',
    } as unknown as ChoiceTask;
    const one = trimDecoys(t, 1);
    expect(trimDecoys(t, 1)).toEqual(one);
    expect(one.options.map((o) => o.id)).toContain('d');
    expect(one.options).toHaveLength(3);
    expect(trimDecoys(t, 2).options).toHaveLength(4);
    expect(trimDecoys(t, 4)).toBe(t); // 5 falsas: con 5 permitidas no se toca
  });

  it('withCalc cambia el modo en la tarea o en su ficha sin tocar la original', () => {
    const all = [...CHAPTER_IDS].flatMap((id) => chapter(id).tasks).filter((t) => calcOf(t));
    expect(all.length).toBeGreaterThan(0);
    for (const t of all) {
      const before = JSON.stringify(t);
      for (const m of ['auto', 'manual'] as const) expect(calcOf(withCalc(t, m))).toBe(m);
      expect(JSON.stringify(t)).toBe(before);
      expect(withCalc(t, calcOf(t)!)).toBe(t);
    }
  });
});

describe('ayudas en un capítulo adaptado', () => {
  const task = { id: 't', kind: 'choice', hints: ['a', 'b'] } as unknown as Task;
  const bare = { id: 'u', kind: 'choice', hints: [] } as unknown as Task;
  const down = { written: 3, level: 2 } as Case['adapt'];
  const up = { written: 2, level: 4 } as Case['adapt'];

  it('sin adaptar, como siempre', () => {
    expect(hintPrice(task, 1)).toBe(HINT_COST);
    expect(hintPrice(task, 3)).toBe(SOLUTION_COST);
    expect(hintSteps(task)).toBe(3);
    expect(hintCost(task, 3)).toBe(2 * HINT_COST + SOLUTION_COST);
  });

  it('por debajo: la primera ayuda escrita es gratis', () => {
    expect(hintPrice(task, 1, down)).toBe(0);
    expect(hintPrice(task, 2, down)).toBe(HINT_COST);
    expect(hintPrice(bare, 1, down)).toBe(SOLUTION_COST); // sin ayudas escritas, la solución no es gratis
    expect(hintSteps(task, down)).toBe(3);
  });

  it('por encima: la mitad más y sin nivel de solución', () => {
    expect(hintPrice(task, 1, up)).toBe(Math.round(HINT_COST * 1.5));
    expect(hintSteps(task, up)).toBe(2);
    expect(hintSteps(bare, up)).toBe(1);
    expect(hintPrice(bare, 1, up)).toBe(Math.round(SOLUTION_COST * 1.5));
  });

  it('adaptCase al mismo nivel devuelve el mismo objeto', () => {
    const c = chapter('europa-2');
    expect(adaptCase(c, c.difficulty)).toBe(c);
  });
});

describe('referencias y registros', () => {
  it('el servidor acepta el nivel solo en capítulos de campaña', () => {
    expect(validCaseRef({ id: 'europa-3', lvl: 4 })).toEqual({ id: 'europa-3', lvl: 4 });
    expect(validCaseRef({ id: 'europa-3' })).toEqual({ id: 'europa-3' });
    expect(() => validCaseRef({ id: 'europa-3', lvl: 7 })).toThrow();
    expect(() => validCaseRef({ id: 'ascensor-7', lvl: 2 })).toThrow();
  });

  it('el Expediente guarda el nivel jugado', () => {
    const base = { room: 'ABCD', at: 1, solved: true, difficulty: 4, roles: ['inspector'] };
    expect(sanitizeRecord({ ...base, caseRef: { id: 'europa-1', lvl: 3 } })?.caseRef).toEqual({ id: 'europa-1', lvl: 3 });
    expect(sanitizeRecord({ ...base, caseRef: { id: 'europa-1', lvl: 9 } })?.caseRef).toEqual({ id: 'europa-1' });
  });
});
