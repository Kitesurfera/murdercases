// Fase 47: titulares del corcho de la tele. La tele enseña una frase corta por pista; el texto entero sigue en
// el móvil. Blinda el recorte automático (casos sin titular escrito), que los generados traigan titular en los
// seis idiomas, y que un titular sin traducir no salga en español en una partida en otro idioma.
import { describe, expect, it } from 'vitest';
import { HEADLINE_MAX, autoHeadline, clueHeadline, glueUnits, stripClock } from '../src/game/headline';
import { generateCase } from '../src/game/gen/index';
import { GEN_VERSION } from '../src/game/gen/data';
import { localizeCase, registerDicts, textHash, type Dict } from '../src/game/i18n';
import { LANGS, type Case, type Difficulty, type Lang } from '../src/game/types';
import { BUILTIN_REFS, buildCase } from '../src/game/catalog';
import { HEADLINES, registerHeadlines, type Heads } from '../src/game/cases/headlines/index';

const LOADED = import.meta.glob<{ default: Record<string, Dict>; heads: Heads }>('../src/game/cases/i18n/*/index.ts', { eager: true });
for (const [path, m] of Object.entries(LOADED)) {
  const lang = path.split('/').at(-2) as Lang;
  registerHeadlines(lang, m.heads);
  registerDicts(lang, m.default);
}

describe('titulares: hora y recorte', () => {
  it('quita la hora del principio (sola o en franja, con dos puntos, «h» o punto)', () => {
    expect(stripClock('22:52 · Cámara del pasillo')).toBe('Cámara del pasillo');
    expect(stripClock('22:15–22:40 · Alguien entra')).toBe('Alguien entra');
    expect(stripClock('9h05 - Llega el tren')).toBe('Llega el tren');
    expect(stripClock('21.30 · Cena')).toBe('Cena');
    expect(stripClock('El tren llega a las 23:00')).toBe('El tren llega a las 23:00');
  });

  it('un texto corto se queda entero, sin el punto final', () => {
    expect(autoHeadline('El agresor es zurdo.')).toBe('El agresor es zurdo');
    expect(autoHeadline('22:40 · Pilar llama a Lucas.')).toBe('Pilar llama a Lucas');
  });

  it('si la primera frase cabe, el titular es esa frase', () => {
    const t = 'La huella del asa del farol es de Elisa Lanuza. Coincide en doce puntos con la ficha que se tomó en comisaría.';
    expect(autoHeadline(t)).toBe('La huella del asa del farol es de Elisa Lanuza');
  });

  it('si no, se corta en una pausa tardía o en una palabra, con «…», y nunca pasa del máximo', () => {
    const t = 'Causa de la muerte: golpes en la sien con un farol de señales de hierro, con sangre en la base y en el asa';
    const h = autoHeadline(t);
    expect(h.endsWith('…')).toBe(true);
    // No se queda en la pausa temprana («Causa de la muerte»).
    expect(h.startsWith('Causa de la muerte: golpes')).toBe(true);
    expect(h.length).toBeLessThanOrEqual(HEADLINE_MAX + 1);
    // Corta entre palabras.
    expect(t.startsWith(h.slice(0, -1))).toBe(true);
    expect(/\s/.test(t[h.length - 1] ?? ' ')).toBe(true);
  });

  it('cierra las comillas que deja abiertas el recorte', () => {
    const h = autoHeadline('Elisa a Lucas: «Tengo las facturas que me pediste, las de los talleres de Zaragoza, y no cuadran con nada de lo que firmaste»');
    expect(h).toMatch(/…»$/);
    expect((h.match(/«/g) ?? []).length).toBe((h.match(/»/g) ?? []).length);
  });

  it('el titular escrito manda (sin la hora); si no hay, se recorta el texto', () => {
    expect(clueHeadline({ text: 'Un texto muy largo que no se va a usar', headline: '22:52 · Alguien entra en la lampistería' })).toBe('Alguien entra en la lampistería');
    expect(clueHeadline({ text: 'El agresor es zurdo.' })).toBe('El agresor es zurdo');
    expect(clueHeadline({ text: 'El agresor es zurdo.', headline: '  ' })).toBe('El agresor es zurdo');
  });
});

describe('titulares: lo que no se parte al saltar de línea', () => {
  it('número y unidad, intervalos, hora francesa y signos franceses', () => {
    expect(glueUnits('Alguien de 1,60–1,70 m')).toBe('Alguien de 1,60\u2060–\u20601,70\u00a0m');
    expect(glueUnits('Mort entre 22 h 45 et 23 h 15')).toBe('Mort entre 22\u00a0h\u00a045 et 23\u00a0h\u00a015');
    expect(glueUnits('Un billet : « Aller simple »')).toBe('Un billet\u00a0: «\u00a0Aller simple\u00a0»');
    expect(glueUnits('Elena, a las 23 horas')).toBe('Elena, a las 23 horas');
  });
});

describe('titulares en los casos generados', () => {
  const DIFFS: Difficulty[] = [1, 2, 3, 4];
  const cases: { lang: string; c: Case }[] = [];
  for (const lang of LANGS) for (const d of DIFFS) for (let i = 0; i < 6; i++) cases.push({ lang, c: generateCase({ seed: 7919 * (i + 1) + d, difficulty: d, minutes: [15, 40, 60, 90][d - 1], v: GEN_VERSION }, lang) });

  it('cada pista del tablón lleva titular, sin hora delante, corto y distinto de su texto entero si este es largo', () => {
    let n = 0;
    for (const { lang, c } of cases) {
      for (const [id, k] of Object.entries(c.clues)) {
        if (k.private) continue;
        n++;
        expect(k.headline, `${lang} · ${c.id} · ${id}`).toBeTruthy();
        const h = k.headline!;
        expect(stripClock(h), `${lang} · ${id}: ${h}`).toBe(h);
        expect(h.length, `${lang} · ${id}: ${h}`).toBeLessThanOrEqual(80);
        expect(h.length, `${lang} · ${id}: ${h}`).toBeGreaterThanOrEqual(4);
        expect(h, `${lang} · ${id}`).not.toMatch(/undefined|NaN|\[object/);
        if (k.text.length > 90) expect(h.length).toBeLessThan(k.text.length);
      }
    }
    expect(n).toBeGreaterThan(500);
  });

  it('los titulares no se repiten dentro de un caso (cada nota dice algo distinto)', () => {
    for (const { lang, c } of cases) {
      const seen = new Map<string, string>();
      for (const [id, k] of Object.entries(c.clues)) {
        if (k.private || !k.headline) continue;
        const prev = seen.get(k.headline);
        // Dos pistas pueden decir lo mismo con datos distintos solo si su texto también es el mismo.
        if (prev) expect(c.clues[prev].text, `${lang} · ${c.id}: «${k.headline}» en ${prev} y ${id}`).toBe(k.text);
        seen.set(k.headline, id);
      }
    }
  });
});

describe('titulares en la traducción de los casos escritos', () => {
  const base: Case = {
    id: 'prueba',
    title: 'Caso de prueba',
    victim: { name: 'Lucas Barrachina' },
    suspects: [{ name: 'Elisa Lanuza' }],
    tasks: [],
    clues: {
      a: { id: 'a', text: 'La huella del asa del farol es de Elisa.', headline: 'Huella de Elisa en el farol' },
      b: { id: 'b', text: 'El agresor es zurdo.', headline: 'Agresor zurdo' },
    },
  } as unknown as Case;

  it('se traduce si el diccionario lo tiene; si no, se quita (la tele recorta el texto traducido) y no cuenta como hueco', () => {
    const dict = {
      [textHash('Caso de prueba')]: 'Test case',
      [textHash('La huella del asa del farol es de Elisa.')]: 'The print on the lamp handle is Elisa’s.',
      [textHash('Huella de Elisa en el farol')]: 'Elisa’s print on the lamp',
      [textHash('El agresor es zurdo.')]: 'The attacker is left-handed.',
    };
    const misses: unknown[] = [];
    const out = localizeCase(base, dict, misses as never);
    expect(out.clues.a.headline).toBe('Elisa’s print on the lamp');
    expect(out.clues.b.headline).toBeUndefined();
    expect(clueHeadline(out.clues.b)).toBe('The attacker is left-handed');
    expect(misses).toEqual([]);
    // El original no se toca.
    expect(base.clues.b.headline).toBe('Agresor zurdo');
  });
});

describe.each([...LANGS])('titulares escritos de los casos escritos (%s)', (lang) => {
  const es = HEADLINES[lang] ?? {};

  it('cada pista del tablón de cada caso escrito tiene titular escrito, corto y sin la hora delante', () => {
    let n = 0;
    for (const ref of BUILTIN_REFS) {
      const c = buildCase(ref, lang)!;
      for (const [id, k] of Object.entries(c.clues)) {
        if (k.private) continue;
        n++;
        // Los de las llamadas van con su texto (storyText.ts).
        const h = id === c.story?.cover || id === c.story?.fall ? k.headline : es[ref.id]?.[id];
        expect(h, `${ref.id} · ${id}: falta titular`).toBeTruthy();
        expect(c.clues[id].headline, `${ref.id} · ${id}`).toBe(h);
        expect(stripClock(h!), `${ref.id} · ${id}: ${h}`).toBe(h);
        expect(h!.length, `${ref.id} · ${id}: ${h}`).toBeLessThanOrEqual(HEADLINE_MAX);
        expect(h!.trim(), `${ref.id} · ${id}`).toBe(h);
        expect(h, `${ref.id} · ${id}: sin punto final`).not.toMatch(/\.$/);
        // Ni comillas ni apóstrofos de máquina de escribir, ni comillas sin cerrar.
        expect(h, `${ref.id} · ${id}`).not.toMatch(/["']/);
        expect(h!.split('«').length, `${ref.id} · ${id}: ${h}`).toBe(h!.split('»').length);
      }
    }
    expect(n).toBeGreaterThan(1000);
  });

  it('ningún titular apunta a una pista que no existe o que no sale en el tablón', () => {
    const ids = new Set(BUILTIN_REFS.map((r) => r.id));
    for (const [caseId, heads] of Object.entries(es)) {
      expect(ids.has(caseId), `caso desconocido: ${caseId}`).toBe(true);
      const c = buildCase({ id: caseId }, lang)!;
      for (const id of Object.keys(heads)) {
        expect(c.clues[id], `${caseId} · ${id}: no existe`).toBeTruthy();
        expect(c.clues[id].private, `${caseId} · ${id}: es privada`).toBeFalsy();
      }
    }
  });

  it('dentro de un caso, cada titular es distinto', () => {
    for (const [caseId, heads] of Object.entries(es)) {
      const seen = new Map<string, string>();
      for (const [id, h] of Object.entries(heads)) {
        expect(seen.get(h), `${caseId}: «${h}» en ${seen.get(h)} y ${id}`).toBeUndefined();
        seen.set(h, id);
      }
    }
  });
});
