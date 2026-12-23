import { existsSync, readFileSync, statSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { HEAD_CREDITS } from '../src/head3d/credits';
import { CURLS } from '../src/head3d/curls';
import { HAIR_DARK, lookOf } from '../src/head3d/look';
import { fit, morph, smooth } from '../src/head3d/mesh';
import { parseBase, parsePiece, type HeadIndex } from '../src/head3d/pack';
import { livePose, moodPose, STILL } from '../src/head3d/pose';
import { UNITS } from '../src/head3d/spec';
import type { Outfit } from '../src/game/types';
import { faceOf } from '../src/ui/face';

const DIR = 'public/heads/';
const ix = JSON.parse(readFileSync(DIR + 'index.json', 'utf8')) as HeadIndex;
const bytes = (f: string) => {
  const b = readFileSync(DIR + f);
  return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer;
};
const base = parseBase(ix, bytes('base.bin'));
const OUTFITS = ['suit', 'evening', 'casual', 'chef', 'uniform'] as Outfit[];

/** Muchas personas distintas: las dos complexiones, todas las edades y ropas. */
const people = Array.from({ length: 400 }, (_, i) => ({
  gender: (i % 2 ? 'f' : 'm') as 'f' | 'm',
  avatar: i * 7919 + 13,
  age: 20 + ((i * 7) % 60),
  outfit: OUTFITS[i % OUTFITS.length],
}));

describe('cabezas 3D: datos', () => {
  it('cada pieza del índice tiene sus archivos y pesa poco', () => {
    let total = 0;
    for (const [name, m] of Object.entries(ix.pieces)) {
      const files = [`${name}.bin`, m.tex, m.nor].filter(Boolean) as string[];
      for (const f of files) {
        if (f.endsWith('.bin') && !existsSync(DIR + f)) throw new Error(`falta ${f}`);
        expect(existsSync(DIR + f), f).toBe(true);
        total += statSync(DIR + f).size;
      }
    }
    expect(total).toBeLessThan(20e6);
    expect(ix.v).toMatch(/^[0-9a-f]{10}$/);
  });

  it('las piezas se cuelgan de vértices que existen y quedan cerca de la cabeza', () => {
    for (const name of ['hair-bob-side', 'cloth-suit-tie', 'beard-full', 'teeth']) {
      const p = parsePiece(name, ix.pieces[name], bytes(`${name}.bin`));
      expect(Math.max(...p.ref)).toBeLessThan(base.v.length / 3);
      expect(fit(p, base.v).every(Number.isFinite)).toBe(true);
      expect(Math.max(...p.i)).toBeLessThan(p.uv.length / 2);
    }
  });

  it('un rasgo mueve la malla y el suavizado no la rompe', () => {
    const t = Object.keys(ix.targets)[0];
    const moved = morph(base, { [t]: 1 });
    expect(moved.some((x, i) => x !== base.v[i])).toBe(true);
    const S = smooth(base, moved);
    expect(S.length).toBeGreaterThan(moved.length);
    expect(S.every(Number.isFinite)).toBe(true);
  });

  it('se cita a quien pide que se le cite', () => {
    const readme = readFileSync('tools/heads/README.md', 'utf8');
    const by = new Set([...readme.matchAll(/\| ([^|(]+?)(?: \([^|]*\))? \| CC-BY \|/g)].map((m) => m[1].trim()));
    expect([...by].sort()).toEqual(HEAD_CREDITS.map((c) => c.by).sort());
    for (const m of readme.matchAll(/\| \[([^\]]+)\]\([^)]*\) \| [^|]+ \| CC-BY \|/g)) expect(HEAD_CREDITS.some((c) => c.what.includes(m[1])), m[1]).toBe(true);
  });
});

describe('cabezas 3D: de la persona a su cabeza', () => {
  it('siempre sale la misma cabeza, con piezas y rasgos que existen', () => {
    for (const p of people) {
      const s = lookOf(p);
      expect(lookOf(p)).toEqual(s);
      for (const k in s.shape) expect(k in ix.targets, k).toBe(true);
      for (const n of [s.hair, s.beardPiece, s.hat, s.cloth, s.brow].map((x) => (typeof x === 'object' ? x.piece : x))) if (n) expect(n in ix.pieces || n in CURLS, String(n)).toBe(true);
      // nadie sale sin ropa
      expect(s.cloth).toBeTruthy();
    }
  });

  it('el color del pelo no delata a nadie: es una pista', () => {
    for (const p of people) {
      const s = lookOf(p);
      expect(s.hairColor).toBe(HAIR_DARK);
      expect(s.grey).toBe(0);
    }
  });

  it('hay variedad: casi nadie se repite', () => {
    const seen = new Set(people.map((p) => JSON.stringify({ ...lookOf(p), seed: 0 })));
    expect(seen.size).toBeGreaterThan(people.length * 0.97);
  });
});

describe('cabezas 3D: gestos', () => {
  const f = faceOf(people[0]);
  it('los gestos no se pasan de su recorrido', () => {
    for (const mood of ['calm', 'nervous', 'angry'] as const)
      for (const open of [0, 0.5, 1])
        for (const mw of [0.88, 1, 1.12]) {
          const p = livePose(moodPose(f, mood), { gx: 1, gy: 1, lid: 1, open, mw, talk: true, press: true, flinch: true, brow: true, swallow: true }, 3);
          for (const u of UNITS) {
            expect(p[u] ?? 0).toBeGreaterThanOrEqual(0);
            expect(p[u] ?? 0).toBeLessThanOrEqual(1);
          }
        }
  });

  it('la boca sigue a la voz: abre, redondea y estira', () => {
    const at = (o: object) => livePose({}, { ...STILL, talk: true, ...o }, 0);
    expect(at({ open: 0.9 }).open!).toBeGreaterThan(at({ open: 0.2 }).open!);
    expect(at({ open: 0.5, mw: 0.88 }).pucker!).toBeGreaterThan(0.3);
    expect(at({ open: 0.5, mw: 1.12 }).stretch!).toBeGreaterThan(0.2);
    expect(at({ open: 0.5, mw: 1.12 }).pucker ?? 0).toBe(0);
    expect(livePose({}, { ...STILL, open: 0.9 }, 0).open ?? 0).toBe(0);
  });

  it('parpadea del todo y aprieta los labios', () => {
    expect(livePose({}, { ...STILL, lid: 1 }, 0).blink).toBe(1);
    expect(livePose({}, { ...STILL, press: true }, 0).press!).toBeGreaterThan(0.8);
  });
});
