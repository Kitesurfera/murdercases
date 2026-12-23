import { describe, expect, it } from 'vitest';
import { adaptCase } from '../src/game/adapt';
import { BUILTIN_REFS, buildCase } from '../src/game/catalog';
import { boardClues, discoveredClues, refutedClues, storyMoments } from '../src/game/engine';
import { GEN_VERSION } from '../src/game/gen/data';
import { clueHeadline } from '../src/game/headline';
import { rng } from '../src/game/rng';
import { STORY_COVER, STORY_FALL } from '../src/game/story';
import { STORY_CASES } from '../src/game/storyText';
import { caseTwists, clockTimes, foundTwists, namesSuspect } from '../src/game/twists';
import type { Case, Difficulty, Lang, Task } from '../src/game/types';

const LANGS: Lang[] = ['es', 'en', 'fr', 'pt', 'it', 'de'];
const hard = BUILTIN_REFS.map((r) => buildCase(r, 'es')!).filter((c) => c.difficulty >= 3 && !c.tutorial);
const gen = (seed: number, difficulty: Difficulty, v = GEN_VERSION, lang: Lang = 'es') => buildCase({ id: 'gen', gen: { seed, difficulty, minutes: 60, v } } as any, lang)!;

/** Un orden posible: en cada paso, cualquiera de las tareas abiertas. */
function order(c: Case, seed: number): Task[] {
  const r = rng(seed);
  const left = [...c.tasks];
  const out: Task[] = [];
  const done = new Set<string>();
  while (left.length) {
    const open = left.filter((t) => (t.requires ?? []).every((x) => done.has(x)));
    const t = open[r.int(open.length)];
    out.push(t);
    done.add(t.id);
    left.splice(left.indexOf(t), 1);
  }
  return out;
}
const room = (tasks: Task[]) => ({ solved: Object.fromEntries(tasks.map((t, i) => [t.id, { by: 'a', at: i + 1 }])) }) as any;

describe('las llamadas de la historia', () => {
  it('las tienen todos los casos escritos difíciles, y ninguno más', () => {
    expect(hard.map((c) => c.id).sort()).toEqual([...STORY_CASES].sort());
    for (const ref of BUILTIN_REFS) {
      const c = buildCase(ref, 'es')!;
      expect(!!c.story, c.id).toBe(c.difficulty >= 3 && !c.tutorial);
      if (c.story) expect(c.story.suspect).toBe(c.solution.suspectId);
    }
  });

  it('en los seis idiomas nombran a quien hizo el crimen, caben en el corcho y no dan ninguna hora', () => {
    for (const { id } of hard) {
      for (const lang of LANGS) {
        const c = buildCase({ id }, lang)!;
        const two = [c.clues[STORY_COVER], c.clues[STORY_FALL]];
        for (const x of two) {
          expect(namesSuspect(c, x.id, c.solution.suspectId), `${id} ${lang}: ${x.text}`).toBe(true);
          expect(x.text + x.headline, `${id} ${lang}`).not.toMatch(/[{}]|culpable|guilty|coupable|colpevole|schuldig/);
          expect(clueHeadline(x).length, `${id} ${lang}: ${x.headline}`).toBeLessThanOrEqual(58);
          expect(x.text.length, `${id} ${lang}: ${x.text}`).toBeLessThanOrEqual(190);
        }
        for (const w of c.story!.callers) expect(w.length, `${id} ${lang}: ${w}`).toBeLessThanOrEqual(28);
        // La de la muerte la halla el equipo: la llamada puede llegar antes.
        for (const x of two) expect(clockTimes(x.text + x.headline), `${id} ${lang}`).toEqual([]);
      }
    }
  });

  it('en cualquier orden, la coartada llega a media investigación y siempre se cae', () => {
    const cases = [...hard, ...Array.from({ length: 30 }, (_, i) => gen(4000 + i, i % 2 ? 4 : 3))];
    let told = 0;
    let runs = 0;
    for (const c of cases) {
      const avoid = new Set(c.story!.avoid);
      for (let k = 0; k < 25; k++) {
        const ord = order(c, k * 97 + 3);
        const m = storyMoments(c, ord);
        runs++;
        if (m.cover === undefined) {
          expect(m.fall, c.id).toBeUndefined();
          continue;
        }
        told++;
        expect(m.fall, `${c.id} ${k}: se cae`).toBeDefined();
        expect((m.cover + 1) / ord.length, c.id).toBeLessThanOrEqual(0.6);
        expect(m.fall! - m.cover, c.id).toBeGreaterThanOrEqual(3);
        expect(ord[m.cover].reveals.some((x) => avoid.has(x)), `${c.id}: no a la vez que otro giro`).toBe(false);
        // Una vez que llegan, no se mueven.
        for (let i = 1; i <= ord.length; i++) {
          const got = discoveredClues(c, room(ord.slice(0, i))).map((d) => d.clue.id);
          expect(got.includes(STORY_COVER)).toBe(i > m.cover);
          expect(got.includes(STORY_FALL)).toBe(i > m.fall!);
        }
      }
    }
    // Casi siempre hay llamada: solo falta si los demás giros le quitan el sitio.
    expect(told / runs).toBeGreaterThan(0.98);
  });

  it('la segunda es un giro, desmiente a la primera y dice quién llamó', () => {
    const c = buildCase({ id: 'vhs-1987' }, 'es')!;
    const ord = order(c, 1);
    const m = storyMoments(c, ord);
    const before = room(ord.slice(0, m.fall!));
    const after = room(ord.slice(0, m.fall! + 1));
    expect([...refutedClues(c, before)]).toEqual([]);
    expect([...refutedClues(c, after)]).toEqual([STORY_COVER]);
    expect(boardClues(c, before).find((b) => b.clue.id === STORY_COVER)?.call).toBe('Archivo judicial');
    expect(foundTwists(c, after).find((t) => t.kind === 'call')).toMatchObject({ clue: STORY_FALL, call: 'La viuda del batería' });
  });

  it('los generados guardados y los niveles bajos se quedan como estaban', () => {
    for (let i = 0; i < 10; i++) {
      for (const d of [3, 4] as Difficulty[]) {
        const old = gen(700 + i, d, 12);
        const now = gen(700 + i, d);
        expect(old.story).toBeUndefined();
        expect(now.tasks).toEqual(old.tasks);
        const { [STORY_COVER]: a, [STORY_FALL]: b, ...rest } = now.clues;
        expect(a && b).toBeTruthy();
        expect(rest).toEqual(old.clues);
        expect(clockTimes(a.text + b.text)).toEqual([]);
      }
      for (const d of [1, 2] as Difficulty[]) expect(gen(700 + i, d).story).toBeUndefined();
    }
    // Un capítulo de Inspector jugado por un equipo novato: sin giros y sin llamadas.
    const c = adaptCase(buildCase({ id: 'cupido-3' }, 'es')!, 2);
    const all = room(order(c, 5));
    expect(c.difficulty).toBe(2);
    expect(caseTwists(c)).toEqual([]);
    expect(discoveredClues(c, all).some((d) => d.call)).toBe(false);
  });
});
