// Fase 34: marcas de herramienta — el modelo (anchura y mellas del filo), la tarea, los textos y el generador (versión 11).
import { describe, expect, it } from 'vitest';
import { NICK_TOL, TOOL_KINDS, TOOL_WIDTHS, markTool, markWidth, nickMatch, toolFits, toolmarkAnswer, toolmarkErrors, toolmarkOptionIds, toolmarkSpecFor, widthOk } from '../src/game/toolmark';
import { TOOLMARK_TEXT, toolmarkClue, toolmarkTask } from '../src/game/toolmarkText';
import { dictFor, registerDicts, textHash } from '../src/game/i18n';
import { rng } from '../src/game/rng';
import { generateCase } from '../src/game/gen';
import { NO_FORCE, buildSkeleton, candidates, techSet, usesToolmark } from '../src/game/gen/skeleton';
import { checkAnswer, validateCase } from '../src/game/engine';
import { LANGS, type GenParams, type Lang, type ToolmarkSpec, type ToolmarkTask } from '../src/game/types';
import type { GenText } from '../src/game/gen/text/types';
import { es as esGen } from '../src/game/gen/text/es';
import { en as enGen } from '../src/game/gen/text/en';
import { fr as frGen } from '../src/game/gen/text/fr';
import { pt as ptGen } from '../src/game/gen/text/pt';
import { it as itGen } from '../src/game/gen/text/it';
import { de as deGen } from '../src/game/gen/text/de';

const PACKS: Record<Lang, GenText> = { es: esGen, en: enGen, fr: frGen, pt: ptGen, it: itGen, de: deGen };
const post = (lang: Lang, s: string) => PACKS[lang].post?.(s) ?? s;

const IDS = ['s1', 's2', 's3', 's4', 's5'];
const spec = (seed: number, calc: 'auto' | 'manual' = 'auto'): ToolmarkSpec => toolmarkSpecFor(rng(seed), { ids: IDS, match: 's4', calc, seed });

/** Generados de la versión 11 con marcas de herramienta. */
function toolParams(n: number): GenParams[] {
  const out: GenParams[] = [];
  for (let seed = 1; out.length < n; seed++)
    for (const difficulty of [1, 2, 3, 4] as const) {
      const p = { seed: seed * 7919, difficulty, minutes: 40, v: 11 };
      if (out.length < n && buildSkeleton(p).toolmark) out.push(p);
    }
  return out;
}

describe('Marcas de herramienta: el modelo', () => {
  it('tres herramientas con sus anchuras de punta', () => {
    expect(TOOL_KINDS).toEqual(['screwdriver', 'chisel', 'crowbar']);
    for (const k of TOOL_KINDS) expect(TOOL_WIDTHS[k].length).toBeGreaterThanOrEqual(4);
  });

  it('solo la herramienta buena encaja; siempre hay otra de la misma anchura que falla por las mellas', () => {
    for (let seed = 1; seed <= 600; seed++)
      for (const calc of ['auto', 'manual'] as const) {
        const d = spec(seed, calc);
        expect(toolmarkErrors(d), `${seed} · ${calc}`).toEqual([]);
        expect(d.tools.filter((t) => toolFits(d, t.id)).map((t) => t.id)).toEqual(['s4']);
        const twins = d.tools.filter((t) => t.id !== d.match && t.width === markWidth(d));
        expect(twins.length, `${seed} · ${calc}`).toBeGreaterThanOrEqual(1);
        for (const t of twins) {
          const m = nickMatch(d, t.id);
          expect(m.hit).toBeLessThan(m.total);
          // En manual, el gemelo falla por una sola mella (casi encaja).
          if (calc === 'manual' && t.tool === markTool(d).tool && t.nicks.length === markTool(d).nicks.length) expect(m.total - m.hit).toBeGreaterThanOrEqual(1);
        }
        // En automático, las demás quedan a 2 mm o más; en manual, una a 1 mm justo (si existe esa anchura).
        const others = d.tools.filter((t) => t.width !== markWidth(d)).map((t) => Math.abs(t.width - markWidth(d)));
        if (calc === 'auto') expect(others.every((g) => g >= 2)).toBe(true);
        else expect(others.every((g) => g >= 1)).toBe(true);
        expect(markTool(d).nicks.length).toBeGreaterThanOrEqual(calc === 'manual' ? 3 : 2);
      }
  });

  it('la pinza vale a medio milímetro', () => {
    const d = spec(5);
    const w = markWidth(d);
    expect(widthOk(d, w)).toBe(true);
    expect(widthOk(d, w + 0.5)).toBe(true);
    expect(widthOk(d, w - 0.5)).toBe(true);
    expect(widthOk(d, w + 1)).toBe(false);
  });

  it('nickMatch: las mellas casan con tolerancia, cada una una sola vez', () => {
    const d = spec(9);
    const m = markTool(d);
    expect(nickMatch(d, m.id)).toEqual({ hit: m.nicks.length, total: m.nicks.length });
    const shifted: ToolmarkSpec = { ...d, tools: d.tools.map((t) => (t.id === 's1' ? { ...m, id: 's1', nicks: m.nicks.map((n) => n + NICK_TOL) } : t)) };
    expect(nickMatch(shifted, 's1').hit).toBe(m.nicks.length);
    const far: ToolmarkSpec = { ...d, tools: d.tools.map((t) => (t.id === 's1' ? { ...m, id: 's1', nicks: m.nicks.map((n, i) => (i === 0 ? n + NICK_TOL + 1 : n)) } : t)) };
    expect(nickMatch(far, 's1').hit).toBe(m.nicks.length - 1);
    expect(nickMatch(d, 'zz').hit).toBe(0);
  });

  it('las comprobaciones pillan los errores de un caso escrito', () => {
    const d = spec(3);
    const m = markTool(d);
    expect(toolmarkErrors({ ...d, place: 'roof' as ToolmarkSpec['place'] }).join()).toMatch(/sitio roof/);
    expect(toolmarkErrors({ ...d, tools: d.tools.slice(0, 1) }).join()).toMatch(/dos herramientas/);
    expect(toolmarkErrors({ ...d, match: 'zz' }).join()).toMatch(/no está entre las requisadas/);
    const bad = (patch: Partial<typeof m>) => ({ ...d, tools: d.tools.map((t) => (t.id === m.id ? { ...t, ...patch } : t)) });
    expect(toolmarkErrors(bad({ width: 99 })).join()).toMatch(/anchura 99 mm imposible/);
    expect(toolmarkErrors(bad({ nicks: [50] })).join()).toMatch(/entre dos y cinco/);
    expect(toolmarkErrors(bad({ nicks: [2, 50] })).join()).toMatch(/fuera del filo/);
    expect(toolmarkErrors(bad({ nicks: [40, 45] })).join()).toMatch(/demasiado juntas/);
    // Un gemelo idéntico: encajan dos.
    const twin = { ...d, tools: d.tools.map((t) => (t.id === 's1' ? { ...m, id: 's1' } : t)) };
    expect(toolmarkErrors(twin).join()).toMatch(/encaja\(n\) s1, s4/);
  });
});

describe('Marcas de herramienta: la tarea y los textos', () => {
  it('opciones con los nombres, respuesta y papel de inspector', () => {
    const d = spec(21);
    const names = { s1: 'Ana Ruiz', s2: 'Bruno Sanz', s3: 'Carla Vidal', s4: 'Dani Pons', s5: 'Eva Gil' };
    const t = toolmarkTask('es', { id: 'x', toolmark: d, names, reveals: [] });
    expect(t.role).toBe('inspector');
    expect(t.kind).toBe('toolmark');
    expect(t.options.map((o) => o.label)).toEqual(Object.values(names));
    expect(t.options.map((o) => o.id)).toEqual(toolmarkOptionIds(d));
    expect(t.answer).toBe(toolmarkAnswer(d));
    const c = generateCase(toolParams(1)[0], 'es');
    expect(checkAnswer(c, t, 's4', { solved: {} })).toBe(true);
    expect(checkAnswer(c, t, 's1', { solved: {} })).toBe(false);
  });

  it('pista con nombre, herramienta y sitio; dos redacciones; rótulos completos en los seis idiomas', () => {
    for (const lang of LANGS) {
      const T = TOOLMARK_TEXT[lang];
      for (const tool of TOOL_KINDS)
        for (const place of ['door', 'window', 'drawer'] as const) {
          const a = T.clue('Carla Vidal', tool, place, 0);
          const b = T.clue('Carla Vidal', tool, place, 1);
          expect(a).toContain('Carla Vidal');
          expect(b).toContain('Carla Vidal');
          expect(a).not.toBe(b);
          expect(T.story('Carla', tool, place)).toContain('Carla');
          expect(T.cast[place].length).toBeGreaterThan(4);
        }
      for (const tool of TOOL_KINDS) expect(T.tools[tool].length).toBeGreaterThan(3);
      expect(T.hints).toHaveLength(2);
      const d = spec(8);
      expect(toolmarkClue(lang, d, 'X')).toBe(T.clue('X', markTool(d).tool, d.place, 0));
    }
  });

  it('las herramientas y los sitios distintos dan pistas distintas', () => {
    for (const lang of LANGS) {
      const T = TOOLMARK_TEXT[lang];
      const all = new Set<string>();
      for (const tool of TOOL_KINDS) for (const place of ['door', 'window', 'drawer'] as const) all.add(T.clue('X', tool, place, 0));
      expect(all.size, lang).toBe(9);
    }
  });

  it('los textos fijos se traducen en los casos escritos en español', () => {
    for (const lang of LANGS) {
      if (lang === 'es') continue;
      registerDicts(lang, { 'prueba-tool': { x: 'y' } });
      const d = dictFor(lang, 'prueba-tool')!;
      for (const k of ['title', 'prompt', 'question'] as const) expect(d[textHash(TOOLMARK_TEXT.es[k])]).toBe(TOOLMARK_TEXT[lang][k]);
      expect(d[textHash(TOOLMARK_TEXT.es.hints[1])]).toBe(TOOLMARK_TEXT[lang].hints[1]);
    }
  });
});

describe('Marcas de herramienta en los generados (versión 11)', () => {
  it('la versión 10 nunca las lleva; en la 11 salen, y nunca con veneno ni caída', () => {
    let n = 0;
    for (let seed = 1; seed <= 300; seed++)
      for (const difficulty of [1, 2, 3, 4] as const) {
        const old = { seed, difficulty, minutes: 40, v: 10 };
        expect(usesToolmark(old)).toBe(false);
        expect(buildSkeleton(old).toolmark).toBeUndefined();
        const p = { ...old, v: 11 };
        const s = buildSkeleton(p);
        expect(Boolean(s.toolmark)).toBe(techSet(p).has('toolmark'));
        if (s.toolmark) {
          n++;
          expect(NO_FORCE).not.toContain(s.method);
        }
      }
    expect(n).toBeGreaterThan(40);
  });

  it('el culpable es el dueño de la herramienta buena; cuentas según el nivel; la solución sigue siendo única', () => {
    for (const p of toolParams(40)) {
      const s = buildSkeleton(p);
      const d = s.toolmark!;
      expect(toolmarkErrors(d)).toEqual([]);
      expect(d.match).toBe(s.suspects[s.culprit].id);
      expect(d.tools.map((t) => t.id)).toEqual(s.suspects.map((x) => x.id));
      expect(d.calc).toBe(p.difficulty >= 3 ? 'manual' : 'auto');
      expect(candidates(s).map((x) => x.id)).toEqual([s.suspects[s.culprit].id]);
    }
  });

  it('tarea, pista y validez en los seis idiomas', () => {
    for (const p of toolParams(20)) {
      const s = buildSkeleton(p);
      for (const lang of LANGS) {
        const c = generateCase(p, lang);
        expect(validateCase(c), `${p.seed} · ${p.difficulty} · ${lang}`).toEqual([]);
        const t = c.tasks.find((x) => x.id === 'g-tool') as ToolmarkTask;
        expect(t.kind).toBe('toolmark');
        expect(t.role).toBe('inspector');
        expect(t.requires).toEqual(['g-diorama']);
        expect(t.answer).toBe(s.suspects[s.culprit].id);
        const culprit = c.suspects.find((x) => x.id === c.solution.suspectId)!;
        expect(t.options.find((o) => o.id === t.answer)!.label).toBe(culprit.name);
        expect([0, 1].map((k) => post(lang, toolmarkClue(lang, s.toolmark!, culprit.name, k)))).toContain(c.clues['c-tool'].text);
      }
    }
  });
});
