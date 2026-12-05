// Fase 22: las técnicas nuevas (hora de la muerte, informática forense, documentos) en los casos escritos difíciles.
import { describe, expect, it } from 'vitest';
import { buildCase } from '../src/game/catalog';
import { validateCase } from '../src/game/engine';
import { deathWindow } from '../src/game/deathtime';
import { registerDicts, type Dict } from '../src/game/i18n';
import { LANGS, type Case, type Lang, type Task } from '../src/game/types';

// Los diccionarios de los casos escritos (en la app se cargan por idioma bajo demanda).
const mods = import.meta.glob<{ default: Record<string, Dict> }>('../src/game/cases/i18n/*/index.ts', { eager: true });
for (const [path, m] of Object.entries(mods)) registerDicts(path.split('/').at(-2) as Lang, m.default);

// Caso → tareas nuevas: [id, tipo, papel, respuesta].
const WRITTEN: Record<string, [string, Task['kind'], Task['role'], string][]> = {
  'vhs-1987': [
    ['vhs-r4', 'signature', 'archivist', 'tr-ex-b'],
    ['vhs-r5', 'typewriter', 'archivist', 'm-band'],
  ],
  carnaval: [
    ['cv-r3', 'signature', 'archivist', 'tr-ex-a'],
    ['cv-r4', 'printdots', 'archivist', `27184063-${23 * 60 + 41}`],
  ],
  'codigo-medianoche': [['cm-a4', 'recover', 'analyst', `t${23 * 60 + 52}`]],
  'relojero-5': [['r5-f2', 'deathtime', 'forensic', '']],
  'europa-5': [['e5-a0', 'pattern', 'analyst', '872361']],
  'viento-levante': [['vl-a4', 'exif', 'analyst', `t${10 * 60 + 14}`]],
};

const task = (c: Case, id: string) => c.tasks.find((t) => t.id === id)!;

describe('técnicas nuevas en los casos escritos (fase 22)', () => {
  it('cada caso difícil tiene sus tareas nuevas, con la misma respuesta y traducidas en los seis idiomas', () => {
    for (const [id, tasks] of Object.entries(WRITTEN)) {
      const es = buildCase({ id }, 'es')!;
      expect(es.difficulty, id).toBeGreaterThanOrEqual(3);
      for (const [tid, kind, role, answer] of tasks) {
        const t = task(es, tid);
        expect(t?.kind, `${id} · ${tid}`).toBe(kind);
        expect(t.role).toBe(role);
        if (answer) expect('answer' in t && t.answer).toBe(answer);
        expect(t.reveals.length, tid).toBeGreaterThanOrEqual(kind === 'pattern' ? 0 : 1);
        for (const r of t.reveals) expect(es.clues[r]?.text, `${tid} → ${r}`).toBeTruthy();
      }
      for (const lang of LANGS) {
        const c = buildCase({ id }, lang)!;
        expect(validateCase(c), `${id} · ${lang}`).toEqual([]);
        for (const [tid] of tasks) {
          const t = task(c, tid);
          const e = task(es, tid);
          expect('answer' in t && t.answer, `${tid} · ${lang}`).toBe('answer' in e && e.answer);
          if (lang === 'es') continue;
          expect(t.title, `${tid} · ${lang}`).not.toBe(e.title);
          for (const r of t.reveals) expect(c.clues[r].text, `${tid} → ${r} · ${lang}`).not.toBe(es.clues[r].text);
        }
      }
    }
  });

  it('«Relojero 5»: la ventana de la hora de la muerte contiene las 23:47 y la pista la cita', () => {
    const c = buildCase({ id: 'relojero-5' }, 'es')!;
    const t = task(c, 'r5-f2');
    if (t.kind !== 'deathtime') throw new Error('r5-f2');
    const w = deathWindow(t.death);
    // Minutos desde la medianoche del hallazgo: las 23:47 del día anterior son −13.
    const death = 23 * 60 + 47 - 24 * 60;
    expect(w.from).toBeLessThanOrEqual(death);
    expect(w.to).toBeGreaterThanOrEqual(death);
    expect(c.clues['c-window'].text).toMatch(/20:55 y las 02:20/);
  });

  it('«Última parada»: el móvil de Dieter se abre con el patrón y ya no hay PIN', () => {
    const c = buildCase({ id: 'europa-5' }, 'es')!;
    expect(c.clues['c-pin']).toBeUndefined();
    expect(c.tasks.some((t) => t.kind === 'code' && t.id === 'e5-a0')).toBe(false);
    expect(task(c, 'e5-a1').requires).toEqual(['e5-a0']);
  });

  it('«Viento de levante»: solo la foto de Sergio no sirve de coartada', () => {
    const t = task(buildCase({ id: 'viento-levante' }, 'es')!, 'vl-a4');
    if (t.kind !== 'exif') throw new Error('vl-a4');
    expect(t.photos.filter((p) => !p.genuine).map((p) => p.owner)).toEqual(['s1']);
    expect(t.summer).toBe(true);
  });
});

// Fase 30: las técnicas de la versión 8 (huella, zumbido de la red, antenas, toxicología y retrato robot) repartidas por
// los casos escritos difíciles, para que no solo salgan en los generados. Cada una lleva su pista a medida traducida.
const V8_WRITTEN: Record<string, [string, Task['kind'], string]> = {
  'viento-levante': ['vl-c4', 'shoe', 'c-shoe'],
  'belenista-3': ['b3-a4', 'enf', 'c-enf'],
  'codigo-medianoche': ['cm-a5', 'antenna', 'c-antenna'],
  'cupido-3': ['v3-f5', 'tox', 'c-tox'],
  'barcelona-5': ['bc5-n4', 'composite', 'c-composite'],
};

describe('técnicas de la versión 8 en los casos escritos (fase 30)', () => {
  it('cada técnica nueva está colocada en su caso difícil, coherente y con su pista traducida a los seis idiomas', () => {
    for (const [id, [tid, kind, clueId]] of Object.entries(V8_WRITTEN)) {
      const es = buildCase({ id }, 'es')!;
      expect(es.difficulty, id).toBeGreaterThanOrEqual(3);
      const et = task(es, tid);
      expect(et.kind, `${id} · ${tid}`).toBe(kind);
      expect(et.reveals, `${id} · ${tid}`).toContain(clueId);
      expect(es.clues[clueId]?.text, `${id} → ${clueId}`).toBeTruthy();
      const esAnswer = 'answer' in et && et.answer;
      for (const lang of LANGS) {
        const c = buildCase({ id }, lang)!;
        expect(validateCase(c), `${id} · ${lang}`).toEqual([]);
        const t = task(c, tid);
        expect(t.kind, `${tid} · ${lang}`).toBe(kind);
        expect(t.role, `${tid} · ${lang}`).toBe(et.role); // misma estructura en todos los idiomas
        expect('answer' in t && t.answer, `${tid} · ${lang}`).toBe(esAnswer);
        if (lang === 'es') continue;
        // El título y la pista a medida llegan traducidos a la tarea (no quedan en español).
        expect(t.title, `${tid} · ${lang}`).not.toBe(et.title);
        expect(c.clues[clueId].text, `${id} → ${clueId} · ${lang}`).not.toBe(es.clues[clueId].text);
      }
    }
  });
});
