// Fase 26: antenas de telefonía (sector + avance de tiempo → cruce) y la localización del móvil del culpable en el
// generador (versión 8).
import { describe, expect, it } from 'vitest';
import {
  MAP,
  STEP,
  antennaAnswer,
  antennaErrors,
  antennaOptionIds,
  antennaSpecFor,
  bandOf,
  distM,
  fitsTower,
  matchCount,
  sectorOf,
  servingTower,
} from '../src/game/antenna';
import { ANTENNA_TEXT, antennaClue, antennaTask } from '../src/game/antennaText';
import { dictFor, registerDicts, textHash } from '../src/game/i18n';
import { rng } from '../src/game/rng';
import { generateCase } from '../src/game/gen';
import { buildSkeleton, usesAntenna } from '../src/game/gen/skeleton';
import { checkAnswer, validateCase } from '../src/game/engine';
import { LANGS, type AntennaTask, type GenParams } from '../src/game/types';

const sample = () => antennaSpecFor(rng(321), { seed: 9, calc: 'manual', decoys: 3 });

/** Generados de la versión 8 con antenas. */
function antennaParams(n: number): GenParams[] {
  const out: GenParams[] = [];
  for (let seed = 1; out.length < n; seed++)
    for (const difficulty of [1, 2, 3, 4] as const) {
      const p = { seed: seed * 4517, difficulty, minutes: 40, v: 8 };
      if (usesAntenna(p) && buildSkeleton(p).antenna && out.length < n) out.push(p);
    }
  return out;
}

describe('antenas de telefonía: el modelo', () => {
  it('el sector y la banda salen de la geometría', () => {
    const c = { x: 50, y: 50 };
    expect(sectorOf(c, { x: 50, y: 20 })).toBe(0); // norte (arriba)
    expect(sectorOf(c, { x: 80, y: 50 })).toBe(2); // este
    expect(sectorOf(c, { x: 50, y: 80 })).toBe(4); // sur
    expect(sectorOf(c, { x: 20, y: 50 })).toBe(6); // oeste
    expect(bandOf(500)).toBe(0);
    expect(bandOf(1000)).toBe(1);
    expect(bandOf(1500)).toBe(1);
    expect(bandOf(3000)).toBe(2);
    expect(bandOf(3500)).toBe(2);
    // El avance de tiempo por 550 reconstruye la distancia de cada antena (con el redondeo del propio ta).
    const d = sample();
    for (const t of d.towers) expect(t.dist).toBe(t.ta * STEP);
  });

  it('con las tres antenas encendidas solo queda la escena, y cada una descarta o confirma', () => {
    for (let seed = 1; seed < 400; seed++) {
      const d = antennaSpecFor(rng(seed), { seed, calc: 'auto', decoys: 3 });
      const left = d.places.filter((p) => d.towers.every((t) => fitsTower(d, t, p)));
      expect(left.map((p) => p.id), String(seed)).toEqual(['scene']);
    }
  });

  it('una localización válida: tres antenas, la escena en el cruce y señuelos que fallan', () => {
    const d = sample();
    expect(antennaErrors(d)).toEqual([]);
    expect(d.towers).toHaveLength(3);
    expect(antennaAnswer(d)).toBe('scene');
    expect(d.places.map((p) => p.id)).toContain('scene');
    const scene = d.places.find((p) => p.id === 'scene')!;
    // La escena coincide en las tres antenas; ningún otro sitio lo hace.
    expect(matchCount(d.towers, scene, scene)).toBe(3);
    const full = d.places.filter((p) => matchCount(d.towers, scene, p) === 3);
    expect(full).toHaveLength(1);
    // La antena servidora es la más cercana.
    expect(servingTower(d).dist).toBe(Math.min(...d.towers.map((t) => t.dist)));
    // Cada antena apunta de verdad a la escena.
    for (const t of d.towers) expect(t.sector).toBe(sectorOf(t, scene));
  });

  it('miles de casos salen válidos, con la escena única en el cruce', () => {
    for (let seed = 1; seed <= 400; seed++)
      for (const calc of ['auto', 'manual'] as const) {
        const d = antennaSpecFor(rng(seed ^ 0xa17e), { seed, calc, decoys: calc === 'auto' ? 2 : 3 });
        expect(antennaErrors(d), `${seed} ${calc}`).toEqual([]);
        const scene = d.places.find((p) => p.id === 'scene')!;
        expect(d.places.filter((p) => matchCount(d.towers, scene, p) === 3)).toHaveLength(1);
        for (const t of d.towers) expect(distM(t, scene)).toBeGreaterThan(300);
      }
  });

  it('las comprobaciones pillan los errores de un caso escrito', () => {
    const d = sample();
    const bad1 = { ...d, towers: d.towers.map((t, i) => (i === 0 ? { ...t, ta: t.ta + 2 } : t)) };
    expect(antennaErrors(bad1).join()).toMatch(/avance de tiempo|distancia/);
    const scene = d.places.find((p) => p.id === 'scene')!;
    const bad2 = { ...d, places: [...d.places, { id: 'px', x: scene.x, y: scene.y }] };
    expect(antennaErrors(bad2).join()).toMatch(/también cae en el cruce/);
  });
});

describe('antenas de telefonía: la tarea y los textos', () => {
  it('opciones con su etiqueta, respuesta y pista', () => {
    const d = sample();
    const labels: Record<string, string> = Object.fromEntries(d.places.map((p, i) => [p.id, p.id === 'scene' ? 'el salón' : `sitio ${i}`]));
    const t = antennaTask('es', { id: 'x', antenna: d, labels, reveals: [] });
    expect(t.role).toBe('analyst');
    expect(t.kind).toBe('antenna');
    expect(t.options.map((o) => o.id)).toEqual(antennaOptionIds(d));
    expect(t.options.find((o) => o.id === 'scene')!.label).toBe('el salón');
    expect(t.answer).toBe('scene');
    const c = generateCase(antennaParams(1)[0], 'es');
    expect(checkAnswer(c, t, 'scene', { solved: {} })).toBe(true);
    expect(checkAnswer(c, t, d.places.find((p) => p.id !== 'scene')!.id, { solved: {} })).toBe(false);
    expect(antennaClue('es', 'Ana', 'el salón', '23:10')).toBe('Antenas de telefonía: el móvil de Ana se conectó junto a el salón sobre las 23:10, en la escena y a la hora de la muerte.');
    expect(antennaClue('de', 'Ana', 'dem Salon', '23:10')).toMatch(/^Funkzellen: Anas Handy verband sich nahe dem Salon gegen 23:10, am Tatort und zur Todeszeit\.$/);
    // La redacción alternativa (k=1) sitúa el móvil igual.
    expect(antennaClue('es', 'Ana', 'el salón', '23:10', 1)).toBe('Antenas de telefonía: a las 23:10, la hora de la muerte, el móvil de Ana enganchó la antena junto a el salón, a un paso del crimen.');
  });

  it('los textos fijos se traducen en los casos escritos en español', () => {
    for (const lang of LANGS) {
      if (lang === 'es') continue;
      registerDicts(lang, { 'prueba-antenna': { x: 'y' } });
      const d = dictFor(lang, 'prueba-antenna')!;
      expect(d[textHash(ANTENNA_TEXT.es.title)]).toBe(ANTENNA_TEXT[lang].title);
      expect(d[textHash(ANTENNA_TEXT.es.prompt)]).toBe(ANTENNA_TEXT[lang].prompt);
      expect(d[textHash(ANTENNA_TEXT.es.hints[0])]).toBe(ANTENNA_TEXT[lang].hints[0]);
      expect(d[textHash(ANTENNA_TEXT.es.question)]).toBe(ANTENNA_TEXT[lang].question);
    }
  });
});

describe('antenas de telefonía en los generados (versión 8)', () => {
  it('la versión 7 no las tiene; en la 8 salen en varios casos', () => {
    let n = 0;
    for (let seed = 1; seed <= 300; seed++)
      for (const difficulty of [1, 2, 3, 4] as const) {
        expect(usesAntenna({ seed, difficulty, minutes: 40, v: 7 })).toBe(false);
        if (buildSkeleton({ seed, difficulty, minutes: 40, v: 8 }).antenna) n++;
      }
    expect(n).toBeGreaterThan(30);
  });

  it('la localización es del culpable; tarea, pista y validez en los seis idiomas', () => {
    for (const p of antennaParams(40)) {
      const s = buildSkeleton(p);
      const d = s.antenna!;
      expect(antennaErrors(d)).toEqual([]);
      expect(d.calc).toBe(p.difficulty >= 3 ? 'manual' : 'auto');
      for (const lang of LANGS) {
        const c = generateCase(p, lang);
        expect(validateCase(c), `${p.seed} · ${p.difficulty} · ${lang}`).toEqual([]);
        const t = c.tasks.find((x) => x.id === 'g-antenna') as AntennaTask;
        expect(t.kind).toBe('antenna');
        expect(t.role).toBe('analyst');
        expect(t.requires).toEqual(['g-phone']);
        expect(t.answer).toBe('scene');
        // En el mapa van sitios de la ciudad, no habitaciones del mismo edificio, y sin repetir.
        const spots = ANTENNA_TEXT[lang].spots;
        const labels = t.options.map((o) => o.label);
        expect(new Set(labels).size).toBe(labels.length);
        for (const o of t.options) expect(spots.includes(o.label), o.label).toBe(o.id !== 'scene');
        const culprit = c.suspects.find((x) => x.id === c.solution.suspectId)!;
        // La pista nombra al culpable.
        expect(c.clues['c-antenna'].text).toContain(culprit.name);
      }
    }
  });
});

// `MAP` se exporta para la pantalla; aquí solo comprobamos que el mapa es cuadrado.
it('el mapa es de 0 a 100', () => expect(MAP).toBe(100));
