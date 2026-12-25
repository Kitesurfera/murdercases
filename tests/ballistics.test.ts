// Fase 16: balística. La geometría tiene que dar siempre una tarea resoluble: orificios en la pared con
// ángulos medibles, rayos que se cruzan donde estaba el tirador, la altura del cañón dentro de su postura
// aunque se lea el inclinómetro con el error que se acepta, y un cristal cuyas grietas dicen el orden.
import { describe, expect, it } from 'vitest';
import {
  GUN_TOL,
  MUZZLE_BANDS,
  RANGE_LIMITS,
  RANGE_TOL,
  clipAt,
  interpolate,
  muzzleHeight,
  planDist,
  rodGap,
  rangeAnswer,
  rangeKind,
  rangeLayout,
  rangeOptionIds,
  shooterPostureFor,
  shooterSpot,
  stippleDiameter,
  trajectoryAnswer,
  trajectoryLayout,
} from '../src/game/ballistics';
import { GEN_VERSION, SETTING_DIORAMA } from '../src/game/gen/data';
import { generateCase } from '../src/game/gen';
import { REACH } from '../src/game/blood';
import { WALL_T } from '../src/game/roomLayout';
import { muzzleAt } from '../src/ui/Room3';
import { buildCase } from '../src/game/catalog';
import { validateCase } from '../src/game/engine';
import { registerDicts, type Dict } from '../src/game/i18n';
import { LANGS, POSTURES, type DioramaSpec, type GunshotTask, type Lang, type RangeSpec, type TrajectorySpec } from '../src/game/types';

// Los diccionarios de los casos escritos (en la app se cargan por idioma bajo demanda).
const mods = import.meta.glob<{ default: Record<string, Dict> }>('../src/game/cases/i18n/*/index.ts', { eager: true });
for (const [path, m] of Object.entries(mods)) registerDicts(path.split('/').at(-2) as Lang, m.default);

const rooms: DioramaSpec[] = [];
let k = 0;
for (const [, d] of Object.entries(SETTING_DIORAMA)) {
  for (let i = 0; i < 5; i++) rooms.push({ kind: 'room', seed: 3000 + k++ * 7919, palette: d.palette, props: d.props, tents: 4, seal: '1111', plate: '22' });
}
for (let i = 0; i < 6; i++) rooms.push({ kind: 'elevator', seed: 900 + i * 31, palette: ['#333', '#888', '#c00'], props: [], tents: 3, seal: '2222', plate: '7' });

function* specs(): Generator<[DioramaSpec, TrajectorySpec]> {
  let s = 1;
  for (const room of rooms)
    for (const posture of POSTURES)
      for (const holes of [2, 3]) {
        s++;
        yield [room, { seed: s * 104729, posture, holes, calc: s % 2 ? 'auto' : 'manual', ...(s % 3 ? { glass: { from: s % 2 ? 'in' : 'out', first: s % 4 < 2 ? 'A' : 'B' } } : {}) }];
      }
}

describe('balística: trayectorias', () => {
  it('cada orificio está en una pared, a la vista, con ángulos que se pueden medir', () => {
    for (const [room, g] of specs()) {
      const lay = trajectoryLayout(room, g);
      expect(lay.holes.length).toBe(g.holes);
      const inner = lay.room.half - WALL_T;
      expect(new Set(lay.holes.map((h) => h.n))).toEqual(new Set(lay.holes.map((_, i) => i + 1)));
      for (const h of lay.holes) {
        if (h.wall === 'back') expect(h.z).toBeCloseTo(-inner, 3);
        else expect(h.x).toBeCloseTo(-inner, 3);
        expect(Math.abs(h.u)).toBeLessThan(inner);
        expect(h.y).toBeGreaterThan(0.3);
        expect(h.y).toBeLessThan(lay.room.wallH - 0.2);
        expect(Math.abs(h.elev)).toBeLessThanOrEqual(26);
        expect(h.horiz).toBeGreaterThan(0);
        expect(h.horiz).toBeLessThan(180);
      }
      // Con dos paredes, los rayos se cruzan con claridad.
      expect(new Set(lay.holes.map((h) => h.wall)).size).toBe(2);
    }
  });

  it('los rayos de las varillas se cruzan donde estaba el tirador, que está en suelo libre', () => {
    for (const [room, g] of specs()) {
      const lay = trajectoryLayout(room, g);
      const p = shooterSpot(lay.holes);
      expect(Math.hypot(p.x - lay.shooter.x, p.z - lay.shooter.z)).toBeLessThan(0.01);
      const inner = lay.room.half - WALL_T;
      expect(Math.abs(lay.shooter.x)).toBeLessThan(inner);
      expect(Math.abs(lay.shooter.z)).toBeLessThan(inner);
    }
  });

  it('la altura del cañón cae en la postura correcta aunque el inclinómetro se lea con el error máximo', () => {
    for (const [room, g] of specs()) {
      const lay = trajectoryLayout(room, g);
      const p = shooterSpot(lay.holes);
      for (const err of [-GUN_TOL.elev, 0, GUN_TOL.elev]) {
        const hs = lay.holes.map((h) => muzzleHeight(h.y, planDist(h, p), h.elev + err));
        const mean = hs.reduce((a, b) => a + b, 0) / hs.length;
        expect(shooterPostureFor(mean)).toBe(g.posture);
      }
      const exact = lay.holes.map((h) => muzzleHeight(h.y, planDist(h, p), h.elev));
      for (const h of exact) expect(Math.abs(h - lay.shooter.h)).toBeLessThan(0.02);
      const [lo, hi] = MUZZLE_BANDS[g.posture];
      expect(lay.shooter.h).toBeGreaterThan(lo);
      expect(lay.shooter.h).toBeLessThan(hi);
    }
  });

  it('con el maniquí en el cruce, los láseres dan todos en la pistola solo en la postura buena', () => {
    for (const [room, g] of specs()) {
      const lay = trajectoryLayout(room, g);
      const p = shooterSpot(lay.holes);
      for (const pose of POSTURES) {
        const all = lay.holes.every((h) => rodGap(h, { x: p.x, y: muzzleAt(pose), z: p.z }) < REACH);
        expect(all, `${room.seed} ${g.posture} probando ${pose}`).toBe(pose === g.posture);
      }
    }
  });

  it('el cristal: el cráter en la cara de salida y las grietas del segundo orificio se paran en las del primero', () => {
    let withGlass = 0;
    for (const [room, g] of specs()) {
      const lay = trajectoryLayout(room, g);
      if (!g.glass || room.kind !== 'room') {
        expect(lay.glass).toBeUndefined();
        continue;
      }
      withGlass++;
      const gl = lay.glass!;
      expect(gl.crater).toBe(g.glass.from === 'in' ? 'out' : 'in');
      expect(gl.first).toBe(g.glass.first);
      const second = g.glass.first === 'A' ? 'B' : 'A';
      const stopped = gl.cracks.filter((c) => c.hole === second && c.stopped);
      expect(stopped.length).toBeGreaterThanOrEqual(2);
      // Ninguna grieta del primero se para: estaban antes.
      expect(gl.cracks.some((c) => c.hole === g.glass!.first && c.stopped)).toBe(false);
      // Ningún orificio de pared cae en la ventana.
      for (const h of lay.holes.filter((x) => x.wall === 'back')) {
        const inWin = Math.abs(h.u - gl.u) < gl.w / 2 && h.y > gl.y0 && h.y < gl.y0 + gl.h;
        expect(inWin).toBe(false);
      }
      for (const c of gl.cracks)
        for (const [x, y] of c.pts) {
          expect(x).toBeGreaterThanOrEqual(-0.001);
          expect(x).toBeLessThanOrEqual(gl.w + 0.001);
          expect(y).toBeGreaterThanOrEqual(-0.001);
          expect(y).toBeLessThanOrEqual(gl.h + 0.001);
        }
    }
    expect(withGlass).toBeGreaterThan(20);
  });

  it('recorte de grietas y respuesta', () => {
    expect(
      clipAt(
        [
          [0, 0],
          [2, 0],
        ],
        [
          [
            [1, -1],
            [1, 1],
          ],
        ],
      ),
    ).toEqual([
      [0, 0],
      [1, 0],
    ]);
    expect(clipAt([[0, 0], [1, 0]], [[[2, -1], [2, 1]]])).toBeNull();
    expect(trajectoryAnswer({ seed: 1, posture: 'low', holes: 2, calc: 'auto' })).toBe('low');
    expect(trajectoryAnswer({ seed: 1, posture: 'standing', holes: 2, calc: 'auto', glass: { from: 'in', first: 'B' } })).toBe('standing-in-B');
  });
});

describe('balística: distancia de disparo', () => {
  const ranges: RangeSpec[] = [];
  for (const weapon of ['revolver', 'pistol', 'rifle'] as const)
    for (const cm of [0, 6, 12, 18, 25, 33, 40, 48, 55, 62, 68, 80, 88, 150])
      for (const zone of ['head', 'chest'] as const) ranges.push({ seed: cm * 31 + { revolver: 0, pistol: 7, rifle: 13 }[weapon], cm, weapon, zone, calc: 'auto' });

  it('hollín solo de cerca, tatuaje hasta su límite y nada de lejos', () => {
    for (const spec of ranges) {
      const lay = rangeLayout(spec);
      const lim = RANGE_LIMITS[spec.weapon];
      expect(lay.kind).toBe(rangeKind(spec));
      expect(lay.soot > 0).toBe(spec.cm <= lim.soot);
      expect(lay.dots.length > 0).toBe(spec.cm > 0 && spec.cm <= lim.stipple);
      expect(lay.imprint).toBe(spec.cm === 0);
      expect(lay.stellate).toBe(spec.cm === 0 && spec.zone === 'head');
    }
  });

  it('el diámetro medido de punto a punto, interpolado en los disparos de prueba, da la distancia', () => {
    for (const spec of ranges) {
      const lay = rangeLayout(spec);
      if (!lay.diameter) continue;
      const xs = lay.dots.map((d) => d.x);
      expect(Math.max(...xs) - Math.min(...xs)).toBeCloseTo(lay.diameter, 1);
      expect(lay.diameter).toBeCloseTo(Math.round(stippleDiameter(spec.weapon, spec.cm)), 0);
      expect(Math.abs(lay.estimate - spec.cm)).toBeLessThan(2);
      // Con el calibre desviado el máximo que se acepta, la cifra sigue siendo la buena.
      for (const e of [-RANGE_TOL.mm, RANGE_TOL.mm]) {
        const cm = interpolate(lay.chart, lay.diameter + e);
        expect(Math.abs(cm - lay.estimate)).toBeLessThan(RANGE_TOL.cm);
      }
      // Los disparos de prueba crecen con la distancia.
      for (let i = 1; i < lay.chart.length; i++) expect(lay.chart[i].d).toBeGreaterThan(lay.chart[i - 1].d);
    }
  });

  it('las opciones: apoyado, tres cifras separadas 15 cm y larga distancia; la buena está entre ellas', () => {
    for (const spec of ranges) {
      const ids = rangeOptionIds(spec);
      expect(ids[0]).toBe('contact');
      expect(ids[4]).toBe('distant');
      expect(new Set(ids).size).toBe(5);
      const ans = rangeAnswer(spec);
      expect(ids).toContain(ans);
      const lay = rangeLayout(spec);
      if (lay.kind === 'contact') expect(ans).toBe('contact');
      else if (lay.kind === 'distant') expect(ans).toBe('distant');
      else {
        // La opción más cercana a lo que calcula un jugador (con el error que se acepta) es la buena.
        const nums = ids.slice(1, 4).map((x) => Number(x.slice(1)));
        for (const e of [-RANGE_TOL.cm + 0.5, 0, RANGE_TOL.cm - 0.5]) {
          const v = lay.estimate + e;
          const best = nums.reduce((a, b) => (Math.abs(b - v) < Math.abs(a - v) ? b : a));
          expect(`d${best}`).toBe(ans);
        }
      }
    }
  });
});

describe('balística en los casos generados (versión 3)', () => {
  it('los casos de disparo llevan distancia de disparo y trayectorias; los de versiones anteriores no cambian', () => {
    expect(GEN_VERSION).toBeGreaterThanOrEqual(3);
    let shots = 0;
    for (let seed = 1; seed <= 150; seed++)
      for (const difficulty of [1, 2, 3, 4] as const) {
        const old = generateCase({ seed, difficulty, minutes: 40, v: 2 }, 'es');
        expect(old.solution.methodId).not.toBe('m-shot');
        expect(old.tasks.some((t) => t.kind === 'trajectory' || t.kind === 'gunshot')).toBe(false);
        const c = generateCase({ seed, difficulty, minutes: 40, v: 3 }, 'es');
        const cause = c.tasks.find((t) => t.id === 'g-cause');
        expect(cause?.kind === 'choice' && cause.options.some((o) => o.id === 'm-shot')).toBe(true);
        const shot = c.solution.methodId === 'm-shot';
        const tr = c.tasks.find((t) => t.kind === 'trajectory');
        const gs = c.tasks.find((t) => t.kind === 'gunshot');
        expect(!!tr).toBe(shot);
        expect(!!gs).toBe(shot);
        if (!shot || tr?.kind !== 'trajectory' || gs?.kind !== 'gunshot') continue;
        shots++;
        expect(tr.role).toBe('csi');
        expect(gs.role).toBe('forensic');
        expect(tr.gun.calc).toBe(difficulty >= 3 ? 'manual' : 'auto');
        expect(gs.range.calc).toBe(difficulty >= 3 ? 'manual' : 'auto');
        expect(!!tr.gun.glass).toBe(difficulty >= 2);
        expect(tr.gun.holes).toBe(difficulty >= 3 ? 3 : 2);
        const body = c.tasks.find((t) => t.kind === 'body');
        expect(body?.kind === 'body' && body.marks?.some((m) => m.kind === 'gunshot' && m.zone === gs.range.zone)).toBe(true);
        expect(c.clues['c-range']?.text).toBeTruthy();
        expect(c.clues['c-traj']?.text).toBeTruthy();
      }
    expect(shots).toBeGreaterThan(50);
  });
});

describe('balística en los casos escritos (fase 17)', () => {
  // Arma y respuesta: el pelotón de «Tosca» (fusil, a diez metros), el revólver de 1957 en escena y la pistola
  // apoyada en el pecho de «Banca rota».
  const WRITTEN = { 'barcelona-2': ['rifle', 'distant'], 'funcion-continuar': ['revolver', 'distant'], 'relojero-4': ['pistol', 'contact'] } as const;

  it('los tres casos con disparo tienen la distancia de disparo, con su aviso y su pista, en los seis idiomas', () => {
    for (const [id, [weapon, answer]] of Object.entries(WRITTEN)) {
      const es = buildCase({ id }, 'es')!;
      const t = es.tasks.find((x): x is GunshotTask => x.kind === 'gunshot')!;
      expect(t.role, id).toBe('forensic');
      expect(t.range.weapon).toBe(weapon);
      expect(t.answer).toBe(answer);
      expect(rangeLayout(t.range).kind).toBe(answer);
      expect(t.requires?.length).toBeGreaterThan(0);
      expect(t.caveat).toMatch(/camisa/);
      expect(es.clues[t.reveals[0]].text).toMatch(/^Distancia de disparo/);
      expect(es.tasks.find((x) => x.kind === 'body')?.marks?.some((m) => m.kind === 'gunshot' && m.zone === t.range.zone)).toBe(true);
      for (const lang of LANGS) {
        const c = buildCase({ id }, lang)!;
        const g = c.tasks.find((x): x is GunshotTask => x.kind === 'gunshot')!;
        expect(validateCase(c), `${id} · ${lang}`).toEqual([]);
        // El arma y la distancia son datos: no se traducen.
        expect(g.range).toEqual(t.range);
        expect(g.answer).toBe(answer);
        if (lang === 'es') continue;
        expect(g.title, `${id} · ${lang}`).not.toBe(t.title);
        expect(g.prompt).not.toBe(t.prompt);
        expect(g.caveat).not.toBe(t.caveat);
        expect(c.clues[g.reveals[0]].text).not.toBe(es.clues[t.reveals[0]].text);
        expect(g.options.find((o) => o.id === answer)!.label).not.toBe(t.options.find((o) => o.id === answer)!.label);
        // «≈ 35 cm» es igual en todos los idiomas.
        expect(g.options.filter((o) => /^d\d/.test(o.id)).map((o) => o.label)).toEqual(t.options.filter((o) => /^d\d/.test(o.id)).map((o) => o.label));
      }
    }
  });

  it('«Tosca»: el «¿desde dónde?» espera a la distancia de disparo', () => {
    const c = buildCase({ id: 'barcelona-2' }, 'es')!;
    expect(c.tasks.find((t) => t.id === 'bc2-f3')?.requires).toEqual(['bc2-f2', 'bc2-f4']);
  });
});
