// Fase 29: el reparto de las técnicas nuevas (versión 8) en los casos generados.
// Blinda dos invariantes que nada más comprobaba: ningún caso amontona más técnicas nuevas de las que permite su nivel,
// y las seis salen por igual a lo largo de muchos casos (más las seis aparecen de verdad al menos una vez en el corpus).
import { describe, expect, it } from 'vitest';
import { generateCase, similarParams } from '../src/game/gen';
import { GEN_VERSION } from '../src/game/gen/data';
import { NEW_TECHS, buildSkeleton, candidates, techSet, type NewTech } from '../src/game/gen/skeleton';
import { es } from '../src/game/gen/text/es';
import { type Difficulty, type GenParams } from '../src/game/types';

// El tope por nivel en la versión actual (9): Novato una, Leyenda tres, el resto dos. (Hasta v8 Leyenda eran dos.)
const cap = (d: Difficulty) => (d === 1 ? 1 : d === 4 ? 3 : 2);
const MINUTES: Record<Difficulty, number> = { 1: 15, 2: 40, 3: 60, 4: 90 };
const DIFFS: Difficulty[] = [1, 2, 3, 4];

describe('reparto de técnicas nuevas en los generados (fase 29)', () => {
  it('las versiones 1 a 7 no llevan ninguna técnica nueva', () => {
    for (const v of [1, 2, 3, 4, 5, 6, 7]) {
      for (const d of DIFFS) {
        const p: GenParams = { ...similarParams({ difficulty: d, minutes: MINUTES[d] }, `old-${v}-${d}`), v };
        expect(techSet(p).size, `v${v} · d${d}`).toBe(0);
      }
    }
  });

  it('cada caso elige como mucho el tope de técnicas de su nivel, y nunca una repetida', () => {
    for (const d of DIFFS) {
      for (let i = 0; i < 200; i++) {
        const p = similarParams({ difficulty: d, minutes: MINUTES[d] }, `cap-${d}-${i}`);
        expect(p.v).toBe(GEN_VERSION);
        const set = techSet(p);
        expect(set.size, `d${d} · ${i}`).toBeLessThanOrEqual(cap(d));
        for (const t of set) expect(NEW_TECHS).toContain(t);
      }
    }
  });

  it('el caso renderizado nunca supera el tope de técnicas nuevas de su nivel', () => {
    for (const d of DIFFS) {
      for (let i = 0; i < 150; i++) {
        const p = similarParams({ difficulty: d, minutes: MINUTES[d] }, `render-${d}-${i}`);
        const c = generateCase(p, 'es');
        const used = c.tasks.filter((t) => (NEW_TECHS as readonly string[]).includes(t.kind)).map((t) => t.kind);
        // Como mucho una tarea por técnica, y nunca más técnicas que el tope (la admisibilidad solo puede quitar, no añadir).
        expect(new Set(used).size, `d${d} · ${i}`).toBe(used.length);
        expect(used.length, `d${d} · ${i}`).toBeLessThanOrEqual(cap(d));
      }
    }
  });

  it('las seis técnicas salen por igual en la selección, y todas aparecen de verdad en el corpus', () => {
    const picked: Record<NewTech, number> = { insects: 0, tox: 0, shoe: 0, antenna: 0, enf: 0, composite: 0 };
    const rendered = new Set<string>();
    const N = 300; // por nivel
    for (const d of DIFFS) {
      for (let i = 0; i < N; i++) {
        const p = similarParams({ difficulty: d, minutes: MINUTES[d] }, `dist-${d}-${i}`);
        for (const t of techSet(p)) picked[t]++;
        for (const t of generateCase(p, 'es').tasks) if ((NEW_TECHS as readonly string[]).includes(t.kind)) rendered.add(t.kind);
      }
    }
    // La selección es un barajado puro: cada técnica debería salir en torno a `N·Σcap/6` veces, con holgura amplia.
    const total = DIFFS.reduce((s, d) => s + N * cap(d), 0);
    const expected = total / NEW_TECHS.length;
    for (const t of NEW_TECHS) {
      expect(picked[t], `selección de ${t}`).toBeGreaterThan(expected * 0.6);
      expect(picked[t], `selección de ${t}`).toBeLessThan(expected * 1.4);
    }
    // Y tras la criba de admisibilidad, las seis aparecen al menos una vez en casos reales.
    for (const t of NEW_TECHS) expect(rendered.has(t), `${t} aparece en algún caso`).toBe(true);
  });
});

describe('curva por nivel y más señuelos arriba (frente D · versión 9)', () => {
  const herrings = (sk: ReturnType<typeof buildSkeleton>) => sk.suspects.filter((s) => s.seen?.kind === 'herring').length;

  it('en v9 la versión por defecto es la 9', () => {
    expect(GEN_VERSION).toBe(9);
    expect(similarParams({ difficulty: 4, minutes: MINUTES[4] }, 'v9-def').v).toBe(9);
  });

  it('Leyenda admite tres técnicas en v9 (dos hasta v8); el resto de niveles no cambia', () => {
    for (let i = 0; i < 100; i++) {
      const base = similarParams({ difficulty: 4, minutes: MINUTES[4] }, `v9-cap-${i}`);
      expect(techSet({ ...base, v: 9 }).size, `v9 d4 · ${i}`).toBe(3);
      expect(techSet({ ...base, v: 8 }).size, `v8 d4 · ${i}`).toBe(2);
    }
    for (let i = 0; i < 60; i++) {
      expect(techSet(similarParams({ difficulty: 1, minutes: MINUTES[1] }, `v9-cap1-${i}`)).size).toBeLessThanOrEqual(1);
      expect(techSet({ ...similarParams({ difficulty: 3, minutes: MINUTES[3] }, `v9-cap3-${i}`), v: 9 }).size).toBe(2);
    }
  });

  it('en el corpus de Leyenda (v9) algún caso renderiza tres técnicas; en v8 como mucho dos', () => {
    let maxV9 = 0;
    let maxV8 = 0;
    for (let i = 0; i < 500; i++) {
      const base = similarParams({ difficulty: 4, minutes: MINUTES[4] }, `v9-rend-${i}`);
      const count = (v: number) => generateCase({ ...base, v }, 'es').tasks.filter((t) => (NEW_TECHS as readonly string[]).includes(t.kind)).length;
      maxV9 = Math.max(maxV9, count(9));
      maxV8 = Math.max(maxV8, count(8));
    }
    expect(maxV9, 'v9 d4 llega a tres técnicas en algún caso').toBe(3);
    expect(maxV8, 'v8 d4 nunca pasa de dos (byte a byte)').toBe(2);
  });

  it('Detective cruza siempre 4 dimensiones en v9 (3 o 4 hasta v8); Leyenda siempre las 5', () => {
    for (let i = 0; i < 120; i++) {
      const d3 = similarParams({ difficulty: 3, minutes: MINUTES[3] }, `v9-dim3-${i}`);
      const d4 = similarParams({ difficulty: 4, minutes: MINUTES[4] }, `v9-dim4-${i}`);
      expect(buildSkeleton({ ...d3, v: 9 }).dims.length, `v9 d3 · ${i}`).toBe(4);
      expect(buildSkeleton({ ...d4, v: 9 }).dims.length, `v9 d4 · ${i}`).toBe(5);
      expect([3, 4], `v8 d3 · ${i}`).toContain(buildSkeleton({ ...d3, v: 8 }).dims.length);
      expect([4, 5], `v8 d4 · ${i}`).toContain(buildSkeleton({ ...d4, v: 8 }).dims.length);
    }
  });

  it('Detective lleva un móvil-señuelo de más en v9 (tres en vez de dos); Leyenda no cambia', () => {
    for (let i = 0; i < 120; i++) {
      const d3 = similarParams({ difficulty: 3, minutes: MINUTES[3] }, `v9-mot3-${i}`);
      const d4 = similarParams({ difficulty: 4, minutes: MINUTES[4] }, `v9-mot4-${i}`);
      expect(buildSkeleton({ ...d3, v: 9 }).decoyMotives.length, `v9 d3 · ${i}`).toBe(3);
      expect(buildSkeleton({ ...d3, v: 8 }).decoyMotives.length, `v8 d3 · ${i}`).toBe(2);
      expect(buildSkeleton({ ...d4, v: 9 }).decoyMotives.length, `d4 v9 · ${i}`).toBe(2);
      expect(buildSkeleton({ ...d4, v: 8 }).decoyMotives.length, `d4 v8 · ${i}`).toBe(2);
    }
  });

  it('Leyenda suma un segundo señuelo de cámaras en v9 (dos en vez de uno); Detective no', () => {
    for (let i = 0; i < 120; i++) {
      const d4 = similarParams({ difficulty: 4, minutes: MINUTES[4] }, `v9-cam-${i}`);
      expect(herrings(buildSkeleton({ ...d4, v: 9 })), `v9 d4 · ${i}`).toBe(2);
      expect(herrings(buildSkeleton({ ...d4, v: 8 })), `v8 d4 · ${i}`).toBe(1);
      const d3 = similarParams({ difficulty: 3, minutes: MINUTES[3] }, `v9-cam3-${i}`);
      expect(herrings(buildSkeleton({ ...d3, v: 9 })), `v9 d3 · ${i}`).toBe(1);
    }
  });

  it('en v9 Leyenda añade una segunda nota-señuelo en el tablón; en v8 nunca', () => {
    let v9 = 0;
    let v8 = 0;
    for (let i = 0; i < 200; i++) {
      const base = similarParams({ difficulty: 4, minutes: MINUTES[4] }, `v9-note2-${i}`);
      if (generateCase({ ...base, v: 9 }, 'es').clues['c-herring-2']) v9++;
      if (generateCase({ ...base, v: 8 }, 'es').clues['c-herring-2']) v8++;
    }
    expect(v9, 'v9 d4 lleva la segunda nota-señuelo').toBeGreaterThan(0);
    expect(v8, 'v8 nunca la lleva (byte a byte)').toBe(0);
  });

  it('las dos notas-señuelo de Leyenda apuntan a inocentes distintos y nunca al culpable', () => {
    let checked = 0;
    for (let i = 0; i < 200; i++) {
      const p = { ...similarParams({ difficulty: 4, minutes: MINUTES[4] }, `v9-note2u-${i}`), v: 9 };
      const c = generateCase(p, 'es');
      const h1 = c.clues['c-herring'];
      const h2 = c.clues['c-herring-2'];
      if (!h2) continue;
      checked++;
      const culprit = c.suspects.find((s) => s.id === c.solution.suspectId)!;
      const named = (t: string) => c.suspects.filter((s) => t.includes(s.name));
      expect(h2.text.includes(culprit.name), `${i}: la 2.ª nota no nombra al culpable`).toBe(false);
      const n1 = named(h1.text);
      const n2 = named(h2.text);
      expect(n2.length, `${i}: la 2.ª nota nombra a alguien`).toBeGreaterThan(0);
      expect(n2.every((s) => s.id !== c.solution.suspectId), `${i}: solo inocentes`).toBe(true);
      expect(n1.some((a) => n2.some((b) => b.id === a.id)), `${i}: inocentes distintos`).toBe(false);
    }
    expect(checked, 'se comprobó algún caso con segunda nota').toBeGreaterThan(0);
  });

  it('la solución sigue siendo única en v9 (Detective y Leyenda), pese a los señuelos de más', () => {
    for (const d of [3, 4] as const) {
      for (let i = 0; i < 150; i++) {
        const p = { ...similarParams({ difficulty: d, minutes: MINUTES[d] }, `v9-uniq-${d}-${i}`), v: 9 };
        const sk = buildSkeleton(p);
        expect(candidates(sk).map((x) => x.id), `d${d} · ${i}`).toEqual([sk.suspects[sk.culprit].id]);
      }
    }
  });
});

describe('variedad de redacción de las pistas genéricas (B1)', () => {
  it('la plantilla sin índice es exactamente la redacción 0, y las tres son distintas', () => {
    // Byte a byte como antes: llamar sin índice equivale a pedir la redacción 0.
    expect(es.clues.shoe(42)).toBe(es.clues.shoe(42, 0));
    expect(es.clues.hair('black')).toBe(es.clues.hair('black', 0));
    expect(es.clues.smoker()).toBe(es.clues.smoker(0));
    expect(es.clues.sample('AB-12')).toBe(es.clues.sample('AB-12', 0));
    // Hay tres redacciones reales, todas diferentes.
    expect(new Set([0, 1, 2].map((k) => es.clues.shoe(42, k))).size).toBe(3);
    expect(new Set([0, 1, 2].map((k) => es.clues.hair('black', k))).size).toBe(3);
    expect(new Set([0, 1, 2].map((k) => es.clues.smoker(k))).size).toBe(3);
    expect(new Set([0, 1, 2].map((k) => es.clues.sample('AB-12', k))).size).toBe(3);
  });

  it('en v8 las pistas genéricas cambian de redacción de un caso a otro', () => {
    const seen: Record<string, Set<string>> = { 'c-shoe': new Set(), 'c-hair': new Set(), 'c-smoker': new Set(), 'c-sample': new Set() };
    for (let i = 0; i < 500; i++) {
      const c = generateCase(similarParams({ difficulty: 2, minutes: 40 }, `vary-${i}`), 'es');
      for (const id of Object.keys(seen)) if (c.clues[id]) seen[id].add(c.clues[id].text);
    }
    for (const id of Object.keys(seen)) {
      expect(seen[id].size, `${id} debe aparecer en el corpus`).toBeGreaterThan(0);
      expect(seen[id].size, `${id} debe mostrar más de una redacción`).toBeGreaterThan(1);
    }
  });

  it('en v<8 la colilla usa siempre la redacción de siempre (byte a byte)', () => {
    let seen = 0;
    for (let i = 0; i < 400; i++) {
      const base = similarParams({ difficulty: 2, minutes: 40 }, `old-smoke-${i}`);
      const c = generateCase({ ...base, v: 7 }, 'es');
      if (!c.clues['c-smoker']) continue;
      seen++;
      expect(c.clues['c-smoker'].text).toBe(es.clues.smoker(0));
    }
    expect(seen, 'algún caso v7 lleva colilla').toBeGreaterThan(0);
  });
});

// Los tres comportamientos del señuelo de cámaras, por su trozo de texto en español.
const HERRING = ['se detiene junto a', 'discute con alguien junto a', 'merodea junto a'];
const herringKinds = (c: ReturnType<typeof generateCase>) => {
  const kinds = new Set<number>();
  for (const cl of Object.values(c.clues)) HERRING.forEach((frag, i) => cl.text.includes(frag) && kinds.add(i));
  return kinds;
};

describe('señuelo de cámaras enriquecido (B3a)', () => {
  it('en v8 el señuelo llega a Detective; en v<8 se queda en Experto (byte a byte)', () => {
    let v8d2 = 0;
    let v7d2 = 0;
    for (let i = 0; i < 300; i++) {
      const base = similarParams({ difficulty: 2, minutes: 40 }, `herr-${i}`);
      if (herringKinds(generateCase({ ...base, v: 8 }, 'es')).size) v8d2++;
      if (herringKinds(generateCase({ ...base, v: 7 }, 'es')).size) v7d2++;
    }
    expect(v8d2, 'en v8 hay señuelos en Detective').toBeGreaterThan(0);
    expect(v7d2, 'en v7 no hay señuelos en Detective').toBe(0);
  });

  it('en v8 el comportamiento del señuelo varía; en v<8 solo es el de siempre', () => {
    const v8 = new Set<number>();
    const v7 = new Set<number>();
    for (let i = 0; i < 300; i++) {
      const base = similarParams({ difficulty: 3, minutes: 60 }, `herrk-${i}`);
      herringKinds(generateCase({ ...base, v: 8 }, 'es')).forEach((k) => v8.add(k));
      herringKinds(generateCase({ ...base, v: 7 }, 'es')).forEach((k) => v7.add(k));
    }
    expect(v8.size, 'en v8 salen varios comportamientos').toBeGreaterThan(1);
    expect([...v7], 'en v7 solo el comportamiento 0').toEqual([0]);
  });
});

describe('señuelo independiente en el tablón (B3b)', () => {
  it('en v8 la nota-señuelo sale en todos los niveles, y en v<8 nunca', () => {
    for (const d of DIFFS) {
      let v8 = 0;
      let v7 = 0;
      for (let i = 0; i < 100; i++) {
        const base = similarParams({ difficulty: d, minutes: MINUTES[d] }, `note-${d}-${i}`);
        if (generateCase({ ...base, v: 8 }, 'es').clues['c-herring']) v8++;
        if (generateCase({ ...base, v: 7 }, 'es').clues['c-herring']) v7++;
      }
      expect(v8, `v8 d${d} lleva la nota-señuelo`).toBeGreaterThan(0);
      expect(v7, `v7 d${d} no la lleva (byte a byte)`).toBe(0);
    }
  });

  it('la nota-señuelo apunta a un inocente y nunca al culpable, y no rompe la unicidad', () => {
    let checked = 0;
    for (let i = 0; i < 300; i++) {
      const p = similarParams({ difficulty: 3, minutes: 60 }, `note-u-${i}`);
      const c = generateCase(p, 'es');
      const h = c.clues['c-herring'];
      if (!h) continue;
      checked++;
      const culprit = c.suspects.find((s) => s.id === c.solution.suspectId)!;
      expect(h.text.includes(culprit.name), `${i}: el señuelo no nombra al culpable`).toBe(false);
      const named = c.suspects.filter((s) => h.text.includes(s.name));
      expect(named.length, `${i}: el señuelo nombra a un sospechoso`).toBeGreaterThan(0);
      expect(named.every((s) => s.id !== c.solution.suspectId), `${i}: solo inocentes`).toBe(true);
      // La solución sigue siendo única pese al señuelo.
      const sk = buildSkeleton(p);
      expect(candidates(sk).map((x) => x.id)).toEqual([sk.suspects[sk.culprit].id]);
    }
    expect(checked, 'se comprobó algún caso con nota-señuelo').toBeGreaterThan(0);
  });
});
