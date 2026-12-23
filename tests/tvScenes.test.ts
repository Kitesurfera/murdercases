// La voz y la imagen de la tele van a la vez (src/lib/tvScenes.ts y el plan de la historia, src/lib/storyTime.ts).
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { STRIKES } from '../src/game/cases/strikes';
import { BUILTIN_REFS, buildCase } from '../src/game/catalog';
import { SAY_AFTER, SAY_GAP, spokenMs, storyAt, storyPlan } from '../src/lib/storyTime';

const voice = vi.hoisted(() => ({ said: [] as { at: number; text: string[] }[], stopped: 0, takes: 4000, wait: 0, awake: true, any: true }));
vi.mock('../src/lib/voice', () => ({
  voiceAwake: () => voice.awake,
  guessMs: (t: string) => t.length * 70,
  say: (text: string[]) => {
    if (!voice.any) return null;
    let start!: (ok: boolean) => void;
    let end!: (ok: boolean) => void;
    const started = new Promise<boolean>((r) => (start = r));
    const done = new Promise<boolean>((r) => (end = r));
    const a = setTimeout(() => {
      voice.said.push({ at: performance.now(), text });
      start(true);
    }, voice.wait);
    const b = setTimeout(() => end(true), voice.wait + voice.takes);
    return {
      started,
      done,
      stop: () => {
        voice.stopped++;
        clearTimeout(a);
        clearTimeout(b);
        start(false);
        end(false);
      },
    };
  },
}));
const { playScene } = await import('../src/lib/tvScenes');

const TEXT = 'Un párrafo de la historia con unas cuantas palabras para leer.';
const o = { voice: true, lang: 'es' as const };

describe('una escena de la tele', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'performance'] });
    Object.assign(voice, { said: [], stopped: 0, takes: 4000, wait: 0, awake: true, any: true });
  });
  afterEach(() => vi.useRealTimers());
  /** Cuánto dura la escena (ms), o null si no acaba en dos minutos. */
  const run = async (sc: Parameters<typeof playScene>[0], opts = o) => {
    const t0 = performance.now();
    let end: number | null = null;
    const off = playScene(sc, opts, () => (end = performance.now() - t0));
    for (let i = 0; i < 1200 && end === null; i++) await vi.advanceTimersByTimeAsync(100);
    off();
    return end as number | null;
  };

  it('la voz empieza después del texto y la escena no acaba hasta que acaba la voz', async () => {
    const t0 = performance.now();
    voice.takes = 21_000;
    const ms = (await run({ ms: 14_000, say: [TEXT.repeat(4)] }))!;
    expect(voice.said[0].at - t0).toBeCloseTo(SAY_AFTER, -1);
    expect(ms).toBeGreaterThanOrEqual(SAY_AFTER + 21_000 + SAY_GAP - 5);
    expect(ms).toBeLessThan(SAY_AFTER + 21_000 + SAY_GAP + 200);
  });

  it('si la voz acaba antes de lo calculado, no se espera de más', async () => {
    voice.takes = 5000;
    expect((await run({ ms: 14_000, say: [TEXT] }))!).toBeLessThan(6500);
  });

  it('sin voz, sin permiso del navegador o sin nada que decir, dura lo que se tarda en leer', async () => {
    expect((await run({ ms: 7000, say: [TEXT] }, { ...o, voice: false }))!).toBeCloseTo(7000, -2);
    voice.awake = false;
    expect((await run({ ms: 7000, say: [TEXT] }))!).toBeCloseTo(7000, -2);
    voice.awake = true;
    voice.any = false;
    expect((await run({ ms: 7000, say: [TEXT] }))!).toBeCloseTo(7000, -2);
    expect(voice.said).toEqual([]);
  });

  it('una voz que «acaba» en nada no ha sonado: se deja tiempo para leer', async () => {
    voice.takes = 10;
    expect((await run({ ms: 7000, say: [TEXT] }))!).toBeCloseTo(7000, -2);
  });

  it('nunca se queda colgada: ni si la voz no empieza ni si no acaba', async () => {
    voice.wait = 1e6;
    expect((await run({ ms: 7000, say: [TEXT] }))!).toBeLessThan(13_000);
    voice.wait = 0;
    voice.takes = 1e6;
    expect((await run({ ms: 7000, say: [TEXT] }))!).toBeLessThan(30_000);
  });

  it('al quitarla se calla y no avisa', async () => {
    const end = vi.fn();
    const off = playScene({ ms: 5000, say: [TEXT] }, o, end);
    await vi.advanceTimersByTimeAsync(2000);
    off();
    await vi.advanceTimersByTimeAsync(20_000);
    expect(voice.stopped).toBe(1);
    expect(end).not.toHaveBeenCalled();
  });
});

describe('el plan de la historia', () => {
  const written = BUILTIN_REFS.map((r) => buildCase(r, 'es')!);
  it('cada párrafo dura lo que su voz, y la 3D va por donde va el párrafo', () => {
    const c = written[0];
    const plan = storyPlan(c, c.solution.story.map((_, i) => ({ ms: 9000 + i * 1000, exact: true })));
    expect(plan.ms).toEqual(c.solution.story.map((_, i) => spokenMs(9000 + i * 1000)));
    expect(storyAt(plan, 0, 0)).toBe(0);
    expect(storyAt(plan, 1, 0)).toBe(plan.ms[0]);
    expect(storyAt(plan, 1, 3000)).toBe(plan.ms[0] + 3000);
    // Si la voz se retrasa, la imagen la espera al principio del siguiente; en el último, sigue.
    expect(storyAt(plan, 0, 60_000)).toBe(plan.starts[1]);
    expect(storyAt(plan, plan.ms.length - 1, 60_000)).toBe(plan.starts[plan.ms.length - 1] + 60_000);
  });

  it('con la duración a ojo, frena antes de llegar (sin pararse de golpe ni pasarse)', () => {
    const c = written[0];
    const plan = storyPlan(c, c.solution.story.map(() => ({ ms: 9000, exact: false })));
    let last = 0;
    for (let t = 0; t < 40_000; t += 100) {
      const x = storyAt(plan, 0, t);
      expect(x).toBeGreaterThanOrEqual(last);
      expect(x - last).toBeLessThan(101);
      expect(x).toBeLessThanOrEqual(plan.starts[1]);
      last = x;
    }
    expect(last).toBeGreaterThan(plan.starts[1] - 50);
  });

  // La frase del golpe en cada caso, para que la tabla no se quede vieja si cambia un texto.
  const TOLD: Record<string, string> = {
    'ascensor-7': 'lo golpeó de frente',
    carnaval: 'el abrecartas le alcanzó',
    ventisca: 'le golpeó en la nuca',
    'compana-4': 'Inés le disparó',
    'europa-4': 'lo apuñaló',
    'europa-5': 'lo asfixió',
    'relojero-3': 'lo atravesó',
    'jaque-mate': 'cayó sobre el tablero',
    'barcelona-5': 'Lo estranguló',
  };
  it('cada caso escrito dice dónde se cuenta el golpe', () => {
    for (const c of written) {
      const at = STRIKES[c.id];
      expect(at, c.id).toBeTruthy();
      expect(at[0], c.id).toBeLessThan(c.solution.story.length);
    }
    for (const [id, phrase] of Object.entries(TOLD)) {
      const c = written.find((x) => x.id === id)!;
      const p = c.solution.story[STRIKES[id][0]];
      expect(p, id).toContain(phrase);
      expect(Math.abs(p.indexOf(phrase) / p.length - STRIKES[id][1]), id).toBeLessThan(0.02);
    }
  });

  it('en los generados, es la frase del método', () => {
    for (const seed of [1, 2, 3, 4, 5, 6]) {
      const c = buildCase({ id: 'gen', gen: { seed, difficulty: 3, minutes: 60, v: 13 } }, 'es')!;
      const [p] = c.solution.strike!;
      expect(c.solution.story[p]).toMatch(/^Hacia las/);
      expect(storyPlan(c, null).strike).toBeGreaterThan(storyPlan(c, null).starts[p]);
    }
  });
});
