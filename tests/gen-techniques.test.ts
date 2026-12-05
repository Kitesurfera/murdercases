// Fase 29: el reparto de las técnicas nuevas (versión 8) en los casos generados.
// Blinda dos invariantes que nada más comprobaba: ningún caso amontona más técnicas nuevas de las que permite su nivel,
// y las seis salen por igual a lo largo de muchos casos (más las seis aparecen de verdad al menos una vez en el corpus).
import { describe, expect, it } from 'vitest';
import { generateCase, similarParams } from '../src/game/gen';
import { GEN_VERSION } from '../src/game/gen/data';
import { NEW_TECHS, techSet, type NewTech } from '../src/game/gen/skeleton';
import { type Difficulty, type GenParams } from '../src/game/types';

// El tope por nivel, igual que `TECH_CAP` en el esqueleto (Novato una; el resto, dos).
const cap = (d: Difficulty) => (d === 1 ? 1 : 2);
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
