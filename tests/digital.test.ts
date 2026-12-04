import { describe, expect, it } from 'vitest';
import {
  addDot,
  caseDateFor,
  exifDate,
  fillsGap,
  idGaps,
  isSummer,
  isValidPattern,
  lastSunday,
  localMinutes,
  midDot,
  offsetAt,
  overlaps,
  patternFor,
  patternSegments,
  patternsMatching,
  unixOf,
  utcText,
} from '../src/game/digital';
import { rng } from '../src/game/rng';
import { buildSkeleton, candidates, usesDigital } from '../src/game/gen/skeleton';
import { generateCase } from '../src/game/gen';
import { validateCase } from '../src/game/engine';
import { LANGS } from '../src/game/types';

describe('informática forense: patrón de desbloqueo', () => {
  it('las reglas de Android: sin repetir, al menos cuatro puntos y sin saltar puntos sin tocar', () => {
    expect(midDot(0, 2)).toBe(1);
    expect(midDot(0, 8)).toBe(4);
    expect(midDot(2, 6)).toBe(4);
    expect(midDot(0, 5)).toBeNull();
    expect(isValidPattern([0, 1, 2, 5])).toBe(true);
    expect(isValidPattern([0, 2, 5, 8])).toBe(false);
    expect(isValidPattern([1, 0, 2, 5])).toBe(true);
    expect(isValidPattern([0, 1, 2])).toBe(false);
    expect(isValidPattern([0, 1, 0, 3])).toBe(false);
    // Al pasar por encima de un punto sin tocar, el móvil lo añade.
    expect(addDot([0], 2)).toEqual([0, 1, 2]);
    expect(addDot([1, 0], 2)).toEqual([1, 0, 2]);
  });

  it('los patrones generados se leen sin dudas: con los tramos y el punto de inicio sale uno solo', () => {
    const r = rng(2020);
    for (let i = 0; i < 400; i++) {
      const len = 4 + r.int(4);
      const p = patternFor(r, len);
      expect(isValidPattern(p)).toBe(true);
      expect(overlaps(p)).toBe(false);
      expect(p.length).toBe(len);
      const found = patternsMatching(patternSegments(p), p[0]);
      expect(found).toEqual([p]);
      // Sin saber dónde empieza hay dos lecturas: la buena y la del revés.
      expect(patternsMatching(patternSegments(p), p[p.length - 1])).toEqual([[...p].reverse()]);
    }
  });
});

describe('informática forense: hora local', () => {
  it('el horario de verano va del último domingo de marzo al último de octubre', () => {
    expect(lastSunday(2025, 3)).toBe(30);
    expect(lastSunday(2025, 10)).toBe(26);
    expect(isSummer(Date.UTC(2025, 2, 30, 0, 59) / 1000)).toBe(false);
    expect(isSummer(Date.UTC(2025, 2, 30, 1, 0) / 1000)).toBe(true);
    expect(isSummer(Date.UTC(2025, 9, 26, 0, 59) / 1000)).toBe(true);
    expect(isSummer(Date.UTC(2025, 9, 26, 1, 0) / 1000)).toBe(false);
    expect(offsetAt(60, Date.UTC(2025, 6, 1) / 1000)).toBe(120);
    expect(offsetAt(0, Date.UTC(2025, 0, 10) / 1000)).toBe(0);
  });

  it('hora local → Unix → hora local, en invierno y en verano, en Madrid y en Lisboa', () => {
    const r = rng(77);
    for (let i = 0; i < 200; i++) {
      const date = caseDateFor(r, r.bool());
      for (const base of [0, 60]) {
        const min = r.range(8 * 60, 23 * 60 + 59);
        const u = unixOf(base, date, min);
        expect(localMinutes(base, date, u)).toBe(min);
      }
    }
    // 14 de julio de 2025 a las 21:30 en Madrid es las 19:30 UTC.
    expect(utcText(unixOf(60, { y: 2025, m: 7, d: 14 }, 21 * 60 + 30))).toBe('2025-07-14 19:30:00');
    expect(utcText(unixOf(60, { y: 2025, m: 1, d: 14 }, 21 * 60 + 30))).toBe('2025-01-14 20:30:00');
    expect(exifDate({ y: 2025, m: 7, d: 14 }, 21 * 60 + 30, 7)).toBe('2025:07:14 21:30:07');
  });
});

describe('informática forense: mensajes borrados', () => {
  it('los huecos en la numeración y los registros que los llenan', () => {
    const rows = [100, 101, 104, 105, 106, 110].map((id) => ({ id }));
    const gaps = idGaps(rows);
    expect(gaps).toEqual([
      [102, 103],
      [107, 109],
    ]);
    expect(fillsGap(gaps, { id: 103, kind: 'deleted' })).toBe(true);
    expect(fillsGap(gaps, { id: 105, kind: 'old' })).toBe(false);
    expect(fillsGap(gaps, { id: 108, kind: 'other' })).toBe(false);
  });
});

describe('informática forense en los casos generados (versión 5)', () => {
  it('Inspector y Leyenda llevan patrón, mensajes borrados y fotos, válidos en los seis idiomas', () => {
    let n = 0;
    for (let seed = 1; seed <= 120; seed++)
      for (const difficulty of [3, 4] as const) {
        const p = { seed, difficulty, minutes: 60, v: 5 };
        const s = buildSkeleton(p);
        expect(usesDigital(p)).toBe(true);
        const d = s.digital!;
        expect(isValidPattern(d.path) && !overlaps(d.path)).toBe(true);
        expect(d.path.length).toBeGreaterThanOrEqual(difficulty >= 4 ? 6 : 4);
        expect(d.faint).toBe(difficulty >= 4);
        // La foto del culpable se manda en plena ventana y se hizo antes de que empezara.
        expect(d.photoSent).toBeGreaterThan(s.window!.from);
        expect(d.photoSent).toBeLessThan(s.window!.to);
        expect(d.photoTaken).toBeLessThan(s.window!.from - 30);
        expect(candidates(s).map((x) => x.id)).toEqual([s.suspects[s.culprit].id]);
        for (const lang of LANGS) {
          const c = generateCase(p, lang);
          expect(validateCase(c)).toEqual([]);
          const phone = c.tasks.find((x) => x.id === 'g-phone');
          const chat = c.tasks.find((x) => x.id === 'g-chat');
          const photo = c.tasks.find((x) => x.id === 'g-photo');
          expect([phone?.kind, chat?.kind, photo?.kind]).toEqual(['pattern', 'recover', 'exif']);
          if (chat?.kind !== 'recover' || photo?.kind !== 'exif') continue;
          expect(chat.db.calc).toBe(difficulty >= 4 ? 'manual' : 'auto');
          expect(chat.requires).toEqual(['g-phone']);
          // Los mensajes borrados son los de los móviles: se recuperan con su pista.
          const deleted = chat.db.carved.filter((x) => x.kind === 'deleted');
          expect(deleted.length).toBe(chat.reveals.length);
          expect(chat.reveals.every((r) => r.startsWith('c-mot-'))).toBe(true);
          const fake = photo.photos.filter((x) => !x.genuine);
          expect(fake.map((x) => x.owner)).toEqual([s.suspects[s.culprit].id]);
          expect(photo.photos.length).toBeGreaterThanOrEqual(2);
          if (difficulty >= 4) expect(fake[0].offset === undefined && fake[0].software && fake[0].thumbClock).toBeTruthy();
          // Con patrón, la fecha de nacimiento no es una pista para decir en voz alta.
          expect(c.clues['c-birth'].private).toBeUndefined();
        }
        n++;
      }
    expect(n).toBe(240);
  });

  it('los casos fáciles y los de la versión 4 no cambian', () => {
    for (let seed = 1; seed <= 60; seed++)
      for (const difficulty of [1, 2, 3, 4] as const) {
        const v4 = generateCase({ seed, difficulty, minutes: 40, v: 4 }, 'es');
        expect(v4.tasks.some((t) => t.kind === 'pattern' || t.kind === 'recover' || t.kind === 'exif')).toBe(false);
        expect(v4.clues['c-birth'].private).toBe(true);
        if (difficulty <= 2) expect(generateCase({ seed, difficulty, minutes: 40, v: 5 }, 'es')).toEqual({ ...v4 });
        else {
          const v5 = buildSkeleton({ seed, difficulty, minutes: 40, v: 5 });
          const old = buildSkeleton({ seed, difficulty, minutes: 40, v: 4 });
          expect({ ...v5, p: old.p, digital: undefined }).toEqual({ ...old, digital: undefined });
        }
      }
  });
});
