// Fase 29: el reparto de las técnicas nuevas (versión 8) en los casos generados.
// Blinda dos invariantes que nada más comprobaba: ningún caso amontona más técnicas nuevas de las que permite su nivel,
// y las seis salen por igual a lo largo de muchos casos (más las seis aparecen de verdad al menos una vez en el corpus).
import { describe, expect, it } from 'vitest';
import { generateCase, similarParams } from '../src/game/gen';
import { GEN_VERSION } from '../src/game/gen/data';
import { ALL_TECHS, NEW_TECHS, NO_FORCE, STRUGGLE, V10_TECHS, V11_TECHS, buildSkeleton, candidates, techFits, techSet, type NewTech, type Tech } from '../src/game/gen/skeleton';
import { es } from '../src/game/gen/text/es';
import { type Difficulty, type GenParams } from '../src/game/types';

// El tope por nivel desde la versión 9: Novato una, Leyenda tres, el resto dos. (Hasta v8 Leyenda eran dos.)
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
        for (const t of set) expect(ALL_TECHS).toContain(t);
      }
    }
  });

  it('el caso renderizado nunca supera el tope de técnicas nuevas de su nivel', () => {
    for (const d of DIFFS) {
      for (let i = 0; i < 150; i++) {
        const p = similarParams({ difficulty: d, minutes: MINUTES[d] }, `render-${d}-${i}`);
        const c = generateCase(p, 'es');
        const used = c.tasks.filter((t) => (ALL_TECHS as readonly string[]).includes(t.kind)).map((t) => t.kind);
        // Como mucho una tarea por técnica, y nunca más técnicas que el tope (la admisibilidad solo puede quitar, no añadir).
        expect(new Set(used).size, `d${d} · ${i}`).toBe(used.length);
        expect(used.length, `d${d} · ${i}`).toBeLessThanOrEqual(cap(d));
      }
    }
  });

  it('las seis técnicas salen por igual en la selección de v9, y todas aparecen de verdad en el corpus', () => {
    const picked: Record<NewTech, number> = { insects: 0, tox: 0, shoe: 0, antenna: 0, enf: 0, composite: 0 };
    const rendered = new Set<string>();
    const N = 300; // por nivel
    for (const d of DIFFS) {
      for (let i = 0; i < N; i++) {
        const p = { ...similarParams({ difficulty: d, minutes: MINUTES[d] }, `dist-${d}-${i}`), v: 9 };
        for (const t of techSet(p)) picked[t as NewTech]++;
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

  it('la versión por defecto es la 13 (las anteriores siguen disponibles para los casos guardados)', () => {
    expect(GEN_VERSION).toBe(13);
    expect(similarParams({ difficulty: 4, minutes: MINUTES[4] }, 'v9-def').v).toBe(13);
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

describe('ADN y pelos y fibras en el reparto (fase 33 · versión 10)', () => {
  it('las ocho técnicas comparten tope: Novato una, Leyenda tres, el resto dos', () => {
    for (const d of DIFFS) {
      for (let i = 0; i < 120; i++) {
        const p = { ...similarParams({ difficulty: d, minutes: MINUTES[d] }, `v10-cap-${d}-${i}`), v: 10 };
        const set = techSet(p);
        // Hay al menos seis técnicas siempre admisibles, así que el tope se llena siempre.
        expect(set.size, `d${d} · ${i}`).toBe(cap(d));
      }
    }
  });

  it('ADN y fibras solo entran cuando la historia lo permite (forcejeo; las fibras, además, con el pelo como prueba)', () => {
    const seen: Record<Tech, number> = { insects: 0, tox: 0, shoe: 0, antenna: 0, enf: 0, composite: 0, dna: 0, fibres: 0, microscope: 0, toolmark: 0 };
    for (const d of DIFFS) {
      for (let i = 0; i < 300; i++) {
        const p = { ...similarParams({ difficulty: d, minutes: MINUTES[d] }, `v10-fit-${d}-${i}`), v: 10 };
        const sk = buildSkeleton(p);
        const set = techSet(p);
        expect([...set].sort(), `d${d} · ${i}`).toEqual([...(sk.techs ?? [])].sort());
        for (const t of set) seen[t]++;
        for (const t of V10_TECHS) if (set.has(t)) expect(techFits(t, { method: sk.method, dims: sk.dims }), `${t} · d${d} · ${i}`).toBe(true);
        if (set.has('dna') || set.has('fibres')) expect(STRUGGLE).toContain(sk.method);
        if (set.has('fibres')) expect(sk.dims).toContain('hair');
        // Lo que se elige es lo que se monta.
        expect(Boolean(sk.dna)).toBe(set.has('dna'));
        expect(Boolean(sk.fibres)).toBe(set.has('fibres'));
      }
    }
    for (const t of [...NEW_TECHS, ...V10_TECHS]) expect(seen[t], `${t} sale en v10`).toBeGreaterThan(20);
    // Las de la versión 11 no entran en los casos de la 10.
    for (const t of V11_TECHS) expect(seen[t], `${t} no sale en v10`).toBe(0);
    // Las seis de siempre siguen saliendo parecido entre sí.
    const old = NEW_TECHS.map((t) => seen[t]);
    expect(Math.max(...old) / Math.min(...old)).toBeLessThan(1.6);
  });

  it('los casos guardados de v9 no cambian: nunca ADN ni fibras, y la misma selección de antes', () => {
    for (const d of DIFFS) {
      for (let i = 0; i < 120; i++) {
        const p = { ...similarParams({ difficulty: d, minutes: MINUTES[d] }, `v10-old-${d}-${i}`), v: 9 };
        const sk = buildSkeleton(p);
        expect(sk.techs, `d${d} · ${i}`).toBeUndefined();
        expect(sk.dna).toBeUndefined();
        expect(sk.fibres).toBeUndefined();
        for (const t of techSet(p)) expect(NEW_TECHS).toContain(t);
      }
    }
  });

  it('en el corpus de v10 sale algún caso con ADN y fibras a la vez, y la solución sigue siendo única', () => {
    let both = 0;
    for (const d of [3, 4] as const) {
      for (let i = 0; i < 200; i++) {
        const p = { ...similarParams({ difficulty: d, minutes: MINUTES[d] }, `v10-both-${d}-${i}`), v: 10 };
        const sk = buildSkeleton(p);
        if (sk.dna && sk.fibres) both++;
        expect(candidates(sk).map((x) => x.id), `d${d} · ${i}`).toEqual([sk.suspects[sk.culprit].id]);
      }
    }
    expect(both).toBeGreaterThan(0);
  });
});

describe('microscopio y marcas de herramienta en el reparto (fase 34 · versión 11)', () => {
  it('las diez técnicas comparten tope: Novato una, Leyenda tres, el resto dos', () => {
    for (const d of DIFFS) {
      for (let i = 0; i < 120; i++) {
        const p = similarParams({ difficulty: d, minutes: MINUTES[d] }, `v11-cap-${d}-${i}`);
        expect(p.v).toBe(GEN_VERSION);
        expect(techSet(p).size, `d${d} · ${i}`).toBe(cap(d));
      }
    }
  });

  it('el microscopio solo con disparo y las marcas solo si se forzó algo; lo elegido es lo que se monta', () => {
    const seen: Partial<Record<Tech, number>> = {};
    for (const d of DIFFS) {
      for (let i = 0; i < 300; i++) {
        const p = similarParams({ difficulty: d, minutes: MINUTES[d] }, `v11-fit-${d}-${i}`);
        const sk = buildSkeleton(p);
        const set = techSet(p);
        expect([...set].sort(), `d${d} · ${i}`).toEqual([...(sk.techs ?? [])].sort());
        for (const t of set) seen[t] = (seen[t] ?? 0) + 1;
        for (const t of [...V10_TECHS, ...V11_TECHS]) if (set.has(t)) expect(techFits(t, { method: sk.method, dims: sk.dims }), `${t} · d${d} · ${i}`).toBe(true);
        if (set.has('microscope')) expect(sk.method).toBe('shot');
        if (set.has('toolmark')) expect(NO_FORCE).not.toContain(sk.method);
        expect(Boolean(sk.micro)).toBe(set.has('microscope'));
        expect(Boolean(sk.toolmark)).toBe(set.has('toolmark'));
        // Con el microscopio, el arma es la pistola de 9 mm (la que deja casquillo).
        if (sk.micro) expect(sk.weapon).toBe(1);
        // El dueño del arma y de la herramienta buenas es el culpable, y cada sospechoso aporta la suya.
        const ids = sk.suspects.map((x) => x.id);
        if (sk.micro) {
          expect(sk.micro.match).toBe(sk.suspects[sk.culprit].id);
          expect(sk.micro.guns.map((g) => g.id)).toEqual(ids);
        }
        if (sk.toolmark) {
          expect(sk.toolmark.match).toBe(sk.suspects[sk.culprit].id);
          expect(sk.toolmark.tools.map((t) => t.id)).toEqual(ids);
        }
        // Nivel de cálculo: la app ayuda en Novato y Detective.
        for (const x of [sk.micro, sk.toolmark]) if (x) expect(x.calc).toBe(d >= 3 ? 'manual' : 'auto');
      }
    }
    for (const t of ALL_TECHS) expect(seen[t] ?? 0, `${t} sale en v11`).toBeGreaterThan(t === 'microscope' ? 10 : 20);
  });

  it('en el caso renderizado: tareas, pistas, casquillo en lugar del arma y la frase de la solución', () => {
    let micro = 0;
    let tool = 0;
    for (const d of DIFFS) {
      for (let i = 0; i < 160; i++) {
        const p = similarParams({ difficulty: d, minutes: MINUTES[d] }, `v11-render-${d}-${i}`);
        const sk = buildSkeleton(p);
        if (!sk.micro && !sk.toolmark) continue;
        const c = generateCase(p, 'es');
        const culprit = sk.suspects[sk.culprit];
        if (sk.micro) {
          micro++;
          const t = c.tasks.find((x) => x.id === 'g-micro');
          expect(t?.kind).toBe('microscope');
          expect(t?.role).toBe('csi');
          expect(t?.requires).toEqual(['g-body']);
          expect(c.clues['c-micro']?.text).toContain(culprit.name);
          // El arma no está en la escena: queda el casquillo.
          expect(c.clues['c-weapon']?.text).toBe(es.micro.casingClue);
          expect(c.solution.story.some((l) => l === es.micro.story(culprit.first))).toBe(true);
        } else expect(c.tasks.some((x) => x.kind === 'microscope')).toBe(false);
        if (sk.toolmark) {
          tool++;
          const t = c.tasks.find((x) => x.id === 'g-tool');
          expect(t?.kind).toBe('toolmark');
          expect(t?.role).toBe('inspector');
          expect(t?.requires).toEqual(['g-diorama']);
          expect(c.clues['c-tool']?.text).toContain(culprit.name);
        } else expect(c.tasks.some((x) => x.kind === 'toolmark')).toBe(false);
      }
    }
    expect(micro).toBeGreaterThan(0);
    expect(tool).toBeGreaterThan(0);
  });

  it('los casos guardados de v10 no cambian: nunca microscopio ni marcas', () => {
    for (const d of DIFFS) {
      for (let i = 0; i < 120; i++) {
        const p = { ...similarParams({ difficulty: d, minutes: MINUTES[d] }, `v11-old-${d}-${i}`), v: 10 };
        const sk = buildSkeleton(p);
        expect(sk.micro).toBeUndefined();
        expect(sk.toolmark).toBeUndefined();
        for (const t of techSet(p)) expect([...NEW_TECHS, ...V10_TECHS]).toContain(t);
      }
    }
  });

  it('la solución sigue siendo única con las técnicas de la versión 11', () => {
    for (const d of [3, 4] as const) {
      for (let i = 0; i < 200; i++) {
        const sk = buildSkeleton(similarParams({ difficulty: d, minutes: MINUTES[d] }, `v11-uniq-${d}-${i}`));
        expect(candidates(sk).map((x) => x.id), `d${d} · ${i}`).toEqual([sk.suspects[sk.culprit].id]);
      }
    }
  });
});
