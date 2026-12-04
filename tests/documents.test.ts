import { describe, expect, it } from 'vitest';
import {
  GENUINE_MIN,
  TRACE_MATCH,
  changedChars,
  decodeMic,
  documentErrors,
  encodeMic,
  machineDefects,
  machinesMatching,
  micAnswer,
  rakeVisibility,
  sigDistance,
  signatureSet,
  signsOf,
  tracedFrom,
  UV_RAKE_MIN,
} from '../src/game/documents';
import { DOC_TEXT } from '../src/game/docText';
import { rng } from '../src/game/rng';
import { usesDocuments } from '../src/game/gen/skeleton';
import { generateCase } from '../src/game/gen';
import { validateCase } from '../src/game/engine';
import { LANGS } from '../src/game/types';

describe('documentos: firmas', () => {
  it('nadie firma dos veces igual; el calco coincide con su plantilla y con ninguna otra', () => {
    for (let seed = 1; seed <= 60; seed++) {
      const ids = ['a', 'b', 'c', 'd'];
      const traced = ids[seed % 4];
      const set = signatureSet(seed * 977, 'Lucía Ferrer', ids, traced);
      for (const x of ids)
        for (const y of ids) if (x < y) expect(sigDistance(set.exemplars[x], set.exemplars[y])).toBeGreaterThanOrEqual(GENUINE_MIN);
      expect(sigDistance(set.exemplars[traced], set.questioned)).toBeLessThan(TRACE_MATCH);
      expect(tracedFrom(set)).toBe(traced);
      expect(set.lifts.length).toBe(2);
      // Auténtica: no coincide con ninguna.
      const real = signatureSet(seed * 977, 'Lucía Ferrer', ids, null);
      expect(tracedFrom(real)).toBeNull();
      expect(real.lifts).toEqual([]);
    }
  });
  it('lo que se ve con la lupa: el calco tiembla, es romo y tiene levantamientos; la mano suelta, no', () => {
    expect(signsOf(true)).toEqual(['tremor', 'blunt', 'lifts']);
    expect(signsOf(false)).toEqual(['fast', 'tapered']);
  });
});

describe('documentos: luz UV y rasante', () => {
  it('el retoque cambia caracteres sin cambiar el largo', () => {
    expect(changedChars('21:50', '22:50')).toEqual([1]);
    expect(changedChars('09:50', '10:55')).toEqual([0, 1, 4]);
  });
  it('con la luz alta no se ven los surcos; tumbada, del todo', () => {
    expect(rakeVisibility(20)).toBe(0);
    expect(rakeVisibility(UV_RAKE_MIN)).toBeGreaterThan(0.5);
    expect(rakeVisibility(85)).toBe(1);
  });
});

describe('documentos: puntos amarillos', () => {
  it('la rejilla se lee igual que se escribió, con las paridades bien', () => {
    const r = rng(77);
    for (let i = 0; i < 200; i++) {
      const d = { minute: r.int(60), hour: r.int(24), day: 1 + r.int(28), month: 1 + r.int(12), year: r.int(100), serial: Array.from({ length: 4 }, () => String(r.range(10, 99))).join('') };
      const g = encodeMic(d);
      expect(decodeMic(g)).toEqual({ ...d, parityOk: true });
      // Un punto de más rompe la paridad.
      g[3][4] = !g[3][4];
      expect(decodeMic(g).parityOk).toBe(false);
    }
    expect(micAnswer('12345678', { hour: 21, minute: 5 })).toBe('12345678-1265');
  });
});

describe('documentos: máquina de escribir', () => {
  it('dos máquinas nunca comparten un defecto, y los de la carta señalan una sola', () => {
    const r = rng(5);
    const text = DOC_TEXT.es.forgedLines('Lucía Ferrer', 'Hugo Navarro').join(' ');
    for (let i = 0; i < 100; i++) {
      const defs = machineDefects(r, 4, 3);
      const keys = defs.flat().map((d) => `${d.ch}:${d.kind}`);
      expect(new Set(keys).size).toBe(keys.length);
      const machines = defs.map((d, k) => ({ id: `m${k}`, defects: d }));
      const seen = defs[1].filter((d) => text.toLowerCase().includes(d.ch));
      expect(machinesMatching(text, seen, machines)).toEqual(['m1']);
    }
  });
});

describe('documentos en los casos generados (versión 7)', () => {
  it('Inspector y Leyenda llevan la firma calcada y de dónde salió; Leyenda, además, el registro retocado; válidos en los seis idiomas', () => {
    const kinds = new Set<string>();
    for (let seed = 1; seed <= 80; seed++)
      for (const difficulty of [3, 4] as const) {
        const p = { seed, difficulty, minutes: 60, v: 7 };
        expect(usesDocuments(p)).toBe(true);
        for (const lang of LANGS) {
          const c = generateCase(p, lang);
          expect(validateCase(c)).toEqual([]);
          const sig = c.tasks.find((t) => t.id === 'g-sig');
          expect(sig?.kind).toBe('signature');
          if (sig?.kind !== 'signature') continue;
          expect(sig.questioned.traced).not.toBeNull();
          expect(sig.align).toBe(difficulty >= 4 ? 'manual' : 'auto');
          expect(sig.exemplars.length).toBe(difficulty >= 4 ? 4 : 3);
          const from = c.tasks.find((t) => t.id === 'g-dots' || t.id === 'g-type');
          expect(from?.requires).toEqual(['g-sig']);
          kinds.add(from!.kind);
          if (from?.kind === 'printdots') expect(from.calc).toBe(difficulty >= 4 ? 'manual' : 'auto');
          const uv = c.tasks.find((t) => t.id === 'g-uv');
          expect(!!uv).toBe(difficulty >= 4);
          for (const t of c.tasks) if (t.kind === 'signature' || t.kind === 'uvdoc' || t.kind === 'printdots' || t.kind === 'typewriter') expect(documentErrors(t)).toEqual([]);
        }
      }
    expect([...kinds].sort()).toEqual(['printdots', 'typewriter']);
  });

  it('los casos fáciles y los de la versión 6 no cambian', () => {
    for (let seed = 1; seed <= 40; seed++)
      for (const difficulty of [1, 2, 3, 4] as const) {
        const v6 = generateCase({ seed, difficulty, minutes: 40, v: 6 }, 'es');
        expect(v6.tasks.some((t) => ['signature', 'uvdoc', 'printdots', 'typewriter'].includes(t.kind))).toBe(false);
        const v7 = generateCase({ seed, difficulty, minutes: 40, v: 7 }, 'es');
        if (difficulty <= 2) expect(v7).toEqual(v6);
        else {
          // Lo de antes sigue igual: solo se añaden las tareas y pistas de documentos.
          const docs = new Set(['g-sig', 'g-dots', 'g-type', 'g-uv']);
          expect(v7.tasks.filter((t) => !docs.has(t.id))).toEqual(v6.tasks);
          expect(Object.keys(v7.clues).filter((k) => !['c-sig', 'c-dots', 'c-type', 'c-uv'].includes(k))).toEqual(Object.keys(v6.clues));
        }
      }
  });
});
