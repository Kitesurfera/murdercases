// Fase 15: análisis de manchas de sangre. La geometría tiene que dar siempre una tarea resoluble:
// manchas en suelo libre, la convergencia cerca del origen y la altura dentro de la postura correcta
// aunque el jugador mida con el error máximo que se acepta.
import { describe, expect, it } from 'vitest';
import { bloodAnswer, bloodLayout, convergence, impactAngle, originHeight, postureFor, REACH, stringGap, TOL } from '../src/game/blood';
import { woundHeight } from '../src/ui/Room3';
import { roomLayout } from '../src/game/roomLayout';
import { SETTING_DIORAMA } from '../src/game/gen/data';
import { POSTURES, type BloodSpec, type BloodTask, type DioramaSpec, type Lang } from '../src/game/types';
import { BUILTIN_REFS, buildCase, caseHasLang } from '../src/game/catalog';
import { generateCase } from '../src/game/gen';

const rooms: DioramaSpec[] = [];
let k = 0;
for (const [, d] of Object.entries(SETTING_DIORAMA)) {
  for (let i = 0; i < 6; i++) rooms.push({ kind: 'room', seed: 1000 + k++ * 7919, palette: d.palette, props: d.props, tents: 4, seal: '1111', plate: '22' });
}

const LANGS: Lang[] = ['es', 'en', 'fr', 'pt', 'it', 'de'];

/** Tareas de sangre de los casos escritos (en todos sus idiomas) y de 120 casos generados. */
function caseTasks(): BloodTask[] {
  const out: BloodTask[] = [];
  for (const ref of BUILTIN_REFS)
    for (const lang of LANGS) {
      if (!caseHasLang(ref.id, lang)) continue;
      for (const t of buildCase(ref, lang)?.tasks ?? []) if (t.kind === 'blood') out.push(t);
    }
  for (let seed = 1; seed <= 60; seed++)
    for (const difficulty of [1, 3] as const) {
      const t = generateCase({ seed, difficulty, minutes: 40, v: 2 }, 'es').tasks.find((x) => x.kind === 'blood');
      if (t?.kind === 'blood') out.push(t);
    }
  return out;
}

function* specs(): Generator<[DioramaSpec, BloodSpec]> {
  let s = 1;
  for (const room of rooms)
    for (const posture of POSTURES)
      for (const wound of ['head', 'chest'] as const) yield [room, { seed: s++ * 104729, posture, wound, stains: 3 + (s % 3), castoff: s % 4, calc: 'auto' }];
  for (const t of caseTasks()) yield [t.room, t.blood];
}

describe('manchas de sangre', () => {
  it('todas las manchas caen en suelo libre, separadas y dentro de la habitación', () => {
    for (const [room, b] of specs()) {
      const lay = bloodLayout(room, b);
      expect(lay.stains.length).toBe(b.stains);
      const L = roomLayout(room);
      const inner = L.half - 0.1;
      for (const st of lay.stains) {
        expect(Math.abs(st.x)).toBeLessThan(inner);
        expect(Math.abs(st.z)).toBeLessThan(inner);
        const under = L.props.some(({ rect: [x0, x1, z0, z1] }) => st.x > x0 && st.x < x1 && st.z > z0 && st.z < z1);
        expect(under).toBe(false);
        expect(st.l).toBeGreaterThan(st.w);
        expect(st.alpha).toBeGreaterThan(10);
        expect(st.alpha).toBeLessThan(70);
      }
      expect(lay.castoff.trails.length).toBe(b.castoff);
      for (const tr of lay.castoff.trails) for (const d of tr) expect(d.v).toBeLessThan(L.wallH);
    }
  });

  it('la convergencia de los hilos cae cerca del origen y la altura da la postura correcta', () => {
    for (const [room, b] of specs()) {
      const lay = bloodLayout(room, b);
      const conv = convergence(lay.stains);
      expect(Math.hypot(conv.x - lay.origin.x, conv.z - lay.origin.z)).toBeLessThan(0.15);
      const exact = originHeight(lay.stains.map((s) => ({ d: Math.hypot(s.x - conv.x, s.z - conv.z), alpha: impactAngle(s.w, s.l) })));
      expect(postureFor(exact * 100, b.wound)).toBe(b.posture);
      // Peor caso que acepta el calibre: todas las manchas medidas a la vez hacia el mismo lado, con el
      // ángulo dentro de la tolerancia (si se sale, la tarea pide volver a medir).
      for (const sign of [-1, 1]) {
        const worst = originHeight(
          lay.stains.map((s) => {
            let a = impactAngle(s.w + sign * TOL.mm, s.l - sign * TOL.mm);
            a = Math.max(s.alpha - TOL.angle, Math.min(s.alpha + TOL.angle, a));
            return { d: Math.hypot(s.x - conv.x, s.z - conv.z), alpha: a };
          }),
        );
        expect(postureFor(worst * 100, b.wound)).toBe(b.posture);
      }
    }
  });

  it('los casos escritos y los generados con golpes llevan la tarea, con al menos dos golpes', () => {
    const tasks = caseTasks();
    const written = new Set(tasks.filter((t) => !t.id.startsWith('g-')).map((t) => t.id));
    expect(written).toEqual(new Set(['e1-f4', 'r5-f4']));
    expect(tasks.filter((t) => t.id === 'g-blood').length).toBeGreaterThan(4);
    for (const t of tasks) {
      // El primer golpe no salpica: sin rastros proyectados no se sabría que hubo más de uno.
      expect(t.blood.castoff).toBeGreaterThanOrEqual(1);
      expect(t.blows).toContain('{n}');
      expect(t.answer).toBe(bloodAnswer(t.blood));
    }
  });

  it('la respuesta incluye los golpes solo si hay rastros proyectados', () => {
    expect(bloodAnswer({ seed: 1, posture: 'low', wound: 'head', stains: 3, castoff: 2, calc: 'auto' })).toBe('low-3');
    expect(bloodAnswer({ seed: 1, posture: 'floor', wound: 'chest', stains: 3, castoff: 0, calc: 'manual' })).toBe('floor');
  });

  it('con el maniquí en el cruce, a la herida le llegan todos los hilos solo en la postura correcta', () => {
    for (const [room, b] of specs()) {
      const { stains } = bloodLayout(room, b);
      const c = convergence(stains);
      const reach = (p: (typeof POSTURES)[number]) => stains.filter((st) => stringGap(st, { ...c, y: woundHeight(p, b.wound) }) < REACH).length;
      for (const p of POSTURES) {
        if (p === b.posture) expect(reach(p), `${b.seed} ${p} ${b.wound}`).toBe(stains.length);
        else expect(reach(p), `${b.seed} ${b.posture}→${p} ${b.wound}`).toBeLessThan(stains.length);
      }
    }
  });
});
