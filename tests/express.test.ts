// Fase 85: el caso exprés. Diez minutos, tres sospechosos, algo que hacer para cada rol y el giro de la llamada.
import { describe, expect, it } from 'vitest';
import { validCaseRef } from '../server/game';
import { caseKey } from '../src/game/cards';
import { buildCase } from '../src/game/catalog';
import { sanitizeRecord } from '../src/game/dossier';
import { duosOf } from '../src/game/duo';
import { validateCase, discoveredClues, refutedClues } from '../src/game/engine';
import { formOf } from '../src/game/form';
import { EXPRESS_MIN, generateCase, pickExpress } from '../src/game/gen';
import { buildSkeleton, candidates } from '../src/game/gen/skeleton';
import { rng } from '../src/game/rng';
import { piecesOf } from '../src/game/theory';
import { caseTwists } from '../src/game/twists';
import { ROLE_IDS, type Case, type GenParams, type Lang } from '../src/game/types';

const LANGS: Lang[] = ['es', 'en', 'fr', 'pt', 'it', 'de'];
const r = rng(85);
const many: GenParams[] = Array.from({ length: 300 }, () => pickExpress(new Set(), () => r.next()));
const build = (p: GenParams, lang: Lang = 'es') => buildCase({ id: `gen-${p.seed.toString(36)}`, gen: p }, lang)!;

describe('caso exprés', () => {
  it('es corto, se puede resolver entero y todos los roles tienen algo que hacer', () => {
    for (const p of many) {
      const c = build(p);
      const at = String(p.seed);
      expect(c.express, at).toBe(true);
      expect(c.minutes, at).toBe(EXPRESS_MIN);
      expect(c.suspects.length, at).toBe(3);
      expect(validateCase(c), at).toEqual([]);
      expect(c.tasks.length, at).toBeGreaterThanOrEqual(9);
      expect(c.tasks.length, at).toBeLessThanOrEqual(12);
      for (const role of ROLE_IDS) {
        const mine = c.tasks.filter((t) => t.role === role).length;
        expect(mine, `${at} ${role}`).toBeGreaterThanOrEqual(1);
        expect(mine, `${at} ${role}`).toBeLessThanOrEqual(3);
      }
      // Ni aparatos cerrados, ni informe, ni recreación.
      expect(duosOf(c).size, at).toBe(0);
      expect(formOf(c), at).toBeNull();
      expect(piecesOf(c), at).toEqual([]);
    }
  });

  it('solo cabe una persona, y lo que hace falta para saberlo está en las pistas', () => {
    for (const p of many) {
      const c = build(p);
      const at = String(p.seed);
      expect(candidates(buildSkeleton(p)).length, at).toBe(1);
      const told = new Set(c.tasks.flatMap((t) => t.reveals));
      expect(Object.keys(c.clues).filter((id) => !told.has(id) && !id.startsWith('c-story')), at).toEqual([]);
      for (const id of ['c-cause', 'c-tod', 'c-records', 'c-notes', `c-mot-${c.solution.suspectId}`, `c-cam-${c.solution.suspectId}`]) expect(told.has(id), `${at} ${id}`).toBe(true);
      expect(c.report!.key.length, at).toBeGreaterThanOrEqual(2);
      for (const x of c.suspects) if (x.id !== c.solution.suspectId) expect(c.report!.clears[x.id].length, `${at} ${x.id}`).toBeGreaterThan(0);
    }
  });

  it('la llamada llega y se cae antes de acabar, en cualquier orden', () => {
    for (const p of many.slice(0, 120)) {
      const c = build(p);
      expect(caseTwists(c).map((x) => x.kind)).toEqual(['call']);
      const o = rng(p.seed);
      const solved: Record<string, { by: string; at: number }> = {};
      let covered = 0;
      for (let n = 1; n <= c.tasks.length; n++) {
        const open = c.tasks.filter((t) => !solved[t.id] && (t.requires ?? []).every((q) => solved[q]));
        solved[open[o.int(open.length)].id] = { by: 'a', at: n };
        const got = discoveredClues(c, { solved }).map((d) => d.clue.id);
        if (got.includes('c-story-cover') && !got.includes('c-story-fall')) covered++;
      }
      expect(covered, String(p.seed)).toBeGreaterThanOrEqual(3);
      expect([...refutedClues(c, { solved })]).toEqual(['c-story-cover']);
    }
  });

  it('en los seis idiomas es el mismo caso', () => {
    const shape = (c: Case) => [c.tasks.map((t) => [t.id, t.role, t.kind, t.reveals]), Object.keys(c.clues), c.solution.suspectId];
    for (const p of many.slice(0, 25)) {
      const es = build(p);
      for (const lang of LANGS) {
        const c = build(p, lang);
        expect(shape(c), `${p.seed} ${lang}`).toEqual(shape(es));
        for (const role of ROLE_IDS) {
          expect(c.roleBriefs[role].length, `${lang} ${role}`).toBeGreaterThan(30);
          if (lang !== 'es') expect(c.roleBriefs[role], `${lang} ${role}`).not.toBe(es.roleBriefs[role]);
        }
      }
    }
  });

  it('el servidor y el expediente lo conservan, y no se confunde con el normal de la misma semilla', () => {
    const p = many[0];
    const ref = { id: 'gen-x', gen: p };
    expect(validCaseRef(ref)).toEqual(ref);
    // Solo existe en Novato.
    expect(validCaseRef({ id: 'gen-x', gen: { ...p, difficulty: 3 } }).gen!.express).toBeUndefined();
    const { express: _, ...plain } = p;
    expect(caseKey(ref)).not.toBe(caseKey({ id: 'gen-x', gen: plain }));
    expect(generateCase(plain, 'es').express).toBeUndefined();
    const rec = sanitizeRecord({ room: 'ABCD', caseRef: ref, difficulty: 1, minutes: 10, solved: true, stars: 3, timeMs: 5, hints: 0, mistakes: 0, roles: [], at: 1 });
    expect(rec!.caseRef).toEqual(ref);
  });
});
