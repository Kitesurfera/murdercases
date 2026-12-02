import { describe, expect, it } from 'vitest';
import {
  CAMPAIGNS,
  CHAPTER_IDS,
  campaignById,
  campaignDone,
  campaignOf,
  campaignOpen,
  chapterStatuses,
  inSeason,
  nextChapter,
  seasonInfo,
} from '../src/game/campaign';
import { BUILTIN_REFS, CATALOG_REFS, buildCase } from '../src/game/catalog';
import { STRINGS } from '../src/i18n/strings';
import { LANGS } from '../src/game/types';

const d = (y: number, m: number, day: number) => new Date(y, m - 1, day, 12);

describe('campañas', () => {
  it('cada capítulo existe, dice a qué campaña pertenece y en qué orden', () => {
    for (const def of CAMPAIGNS) {
      def.chapters.forEach((id, i) => {
        const c = buildCase({ id }, 'es')!;
        expect(c, id).toBeTruthy();
        expect(c.campaign).toMatchObject({ id: def.id, chapter: i + 1 });
        expect(c.campaign!.dossier.length).toBeGreaterThan(20);
      });
    }
  });

  it('los capítulos no salen en la lista normal de casos', () => {
    expect(CATALOG_REFS.some((r) => CHAPTER_IDS.has(r.id))).toBe(false);
    for (const id of CHAPTER_IDS) expect(BUILTIN_REFS.some((r) => r.id === id)).toBe(true);
  });

  it('un capítulo pertenece a una sola campaña', () => {
    const all = CAMPAIGNS.flatMap((c) => c.chapters);
    expect(new Set(all).size).toBe(all.length);
    expect(campaignOf('belenista-3')?.id).toBe('belenista');
    expect(campaignOf('relojero-2')?.id).toBe('relojero');
    expect(campaignOf('ascensor-7')).toBeUndefined();
  });

  it('cada capítulo abre el siguiente de su campaña', () => {
    const bel = campaignById('belenista')!;
    expect(chapterStatuses(bel, new Set())).toEqual(['open', 'locked', 'locked', 'locked']);
    expect(chapterStatuses(bel, new Set(['belenista-1']))).toEqual(['solved', 'open', 'locked', 'locked']);
    // Resolver capítulos de otra campaña no abre nada aquí.
    expect(chapterStatuses(bel, new Set(['relojero-1', 'relojero-2']))).toEqual(['open', 'locked', 'locked', 'locked']);
    expect(nextChapter('belenista-1')).toBe('belenista-2');
    expect(nextChapter('belenista-4')).toBeNull();
    expect(nextChapter('relojero-5')).toBeNull();
    expect(nextChapter('ascensor-7')).toBeNull();
    expect(campaignDone(bel, new Set(bel.chapters))).toBe(true);
  });

  it('cada campaña tiene sus textos en los seis idiomas', () => {
    for (const lang of LANGS)
      for (const def of CAMPAIGNS) {
        const t = (STRINGS[lang].campaigns as Record<string, Record<string, string>>)[def.id];
        expect(t, `${lang}/${def.id}`).toBeTruthy();
        for (const k of ['name', 'pitch', 'dossier', 'newClue', 'done']) expect(t[k].length, `${lang}/${def.id}.${k}`).toBeGreaterThan(3);
      }
  });
});

describe('temporadas', () => {
  const xmas = campaignById('belenista')!.season!;

  it('Navidad va del 1 de diciembre al 7 de enero, cruzando el año', () => {
    expect(inSeason(xmas, d(2026, 11, 30))).toBe(false);
    expect(inSeason(xmas, d(2026, 12, 1))).toBe(true);
    expect(inSeason(xmas, d(2026, 12, 31))).toBe(true);
    expect(inSeason(xmas, d(2027, 1, 1))).toBe(true);
    expect(inSeason(xmas, d(2027, 1, 7))).toBe(true);
    expect(inSeason(xmas, d(2027, 1, 8))).toBe(false);
    expect(inSeason(xmas, d(2027, 7, 15))).toBe(false);
  });

  it('abierta: hasta cuándo y cuántos días quedan (también al cruzar el año)', () => {
    expect(seasonInfo(xmas, d(2026, 12, 2))).toMatchObject({ open: true, days: 36 });
    expect(seasonInfo(xmas, d(2026, 12, 2)).date.getFullYear()).toBe(2027);
    expect(seasonInfo(xmas, d(2027, 1, 5))).toMatchObject({ open: true, days: 2 });
    expect(seasonInfo(xmas, d(2027, 1, 7))).toMatchObject({ open: true, days: 0 });
  });

  it('cerrada: cuándo vuelve y cuántos días faltan', () => {
    const feb = seasonInfo(xmas, d(2027, 2, 10));
    expect(feb.open).toBe(false);
    expect([feb.date.getFullYear(), feb.date.getMonth() + 1, feb.date.getDate()]).toEqual([2027, 12, 1]);
    expect(seasonInfo(xmas, d(2027, 11, 30))).toMatchObject({ open: false, days: 1 });
    // Justo después de acabar, vuelve el año siguiente.
    expect(seasonInfo(xmas, d(2027, 1, 8)).date.getFullYear()).toBe(2027);
  });

  it('una temporada dentro del mismo año (San Valentín, por ejemplo)', () => {
    const val = { from: [2, 1], to: [2, 15] } as const;
    expect(inSeason(val, d(2027, 2, 14))).toBe(true);
    expect(inSeason(val, d(2027, 2, 16))).toBe(false);
    expect(seasonInfo(val, d(2027, 3, 1)).date.getFullYear()).toBe(2028);
    expect(seasonInfo(val, d(2027, 1, 20))).toMatchObject({ open: false, days: 12 });
  });

  it('las campañas normales están siempre abiertas; las especiales, solo en su temporada', () => {
    expect(campaignOpen(campaignById('relojero')!, d(2027, 7, 15))).toBe(true);
    expect(campaignOpen(campaignById('belenista')!, d(2027, 7, 15))).toBe(false);
    expect(campaignOpen(campaignById('belenista')!, d(2026, 12, 24))).toBe(true);
  });
});
