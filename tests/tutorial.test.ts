import { describe, expect, it } from 'vitest';
import { ascensor7 } from '../src/game/cases/ascensor7';
import { buildCase } from '../src/game/catalog';
import { guideProgress, guideStep, isGuided, tvTip } from '../src/game/tutorial';
import type { Player, RoleId, RoomState } from '../src/game/types';

const c = ascensor7('es');
const player = (id: string, roles: RoleId[]): Player => ({ id, name: id, color: 0, roles, joinedAt: 0, seenAt: 0 });
const room = (solved: string[], pins: Record<string, string> = {}): Pick<RoomState, 'solved' | 'players' | 'pins'> => ({
  players: [player('A', ['inspector', 'forensic', 'archivist']), player('B', ['csi', 'analyst', 'interrogator'])],
  solved: Object.fromEntries(solved.map((id, i) => [id, { at: i + 1, by: 'x' }])),
  pins,
});

describe('tutorial guiado', () => {
  it('solo el tutorial va guiado', () => {
    expect(isGuided(c)).toBe(true);
    expect(isGuided(buildCase({ id: 'carnaval' }, 'es')!)).toBe(false);
  });

  it('empieza por lo que ayuda al equipo: el inspector, por la maqueta (da el precinto al criminalista)', () => {
    const s = guideStep(c, room([]), 'A');
    expect(s.kind).toBe('task');
    expect(s.kind === 'task' && s.task.id).toBe('t-i0');
  });

  it('quien espera un código hace antes lo demás (y abre tareas de otros)', () => {
    const s = guideStep(c, room([]), 'B');
    // El maletín y el móvil esperan datos que aún no hay: primero las cámaras, que abren tareas del inspector.
    expect(s.kind === 'task' && s.task.id).toBe('t-a3');
  });

  it('al encontrar algo que solo ve él, le dice que lo diga en voz alta a quien lo necesita', () => {
    const s = guideStep(c, room(['t-i0']), 'A');
    expect(s.kind).toBe('share');
    if (s.kind !== 'share') return;
    expect(s.clueId).toBe('c-seal');
    expect(s.task.id).toBe('t-c1');
    expect(s.to?.id).toBe('B');
    // Una vez dicho (lo marca él), pasa a lo siguiente.
    expect(guideStep(c, room(['t-i0']), 'A', new Set(['c-seal'])).kind).toBe('task');
    // Si el criminalista ya abrió el maletín, no hace falta decirlo.
    expect(guideStep(c, room(['t-i0', 't-c1']), 'A').kind).toBe('task');
  });

  it('al que le falta un código le dice a quién pedírselo', () => {
    const s = guideStep(c, room(['t-a3', 't-n1', 't-n2', 't-n3', 't-i0']), 'B');
    expect(s.kind).toBe('ask');
    if (s.kind !== 'ask') return;
    expect(['t-c1', 't-a1']).toContain(s.task.id);
    expect(s.from?.id).toBe('A');
  });

  it('si solo le quedan tareas bloqueadas, dice qué falta y quién lo tiene', () => {
    const all = c.tasks.filter((t) => ['inspector', 'forensic', 'archivist'].includes(t.role) && t.id !== 't-i2').map((t) => t.id);
    const s = guideStep(c, room(all, {}), 'A', new Set(['c-seal', 'c-birth']));
    expect(s.kind).toBe('wait');
    if (s.kind !== 'wait') return;
    expect(s.task.id).toBe('t-i2');
    expect(s.needs.map((n) => n.task.id).sort()).toEqual(['t-a2', 't-a3', 't-n1']);
    expect(s.needs.every((n) => n.who?.id === 'B')).toBe(true);
  });

  it('al terminar: al tablón; el inspector, a acusar en cuanto está la cronología', () => {
    const everything = c.tasks.map((t) => t.id);
    expect(guideStep(c, room(everything), 'B').kind).toBe('board');
    expect(guideStep(c, room(everything), 'A').kind).toBe('accuse');
    expect(guideProgress(c, room(everything), 'A')).toEqual({ done: 10, total: 10 });
    expect(guideProgress(c, room([]), 'B')).toEqual({ done: 0, total: 8 });
  });

  it('la tele da el consejo que toca', () => {
    expect(tvTip(c, room([]))).toBe('start');
    expect(tvTip(c, room(['t-i0']))).toBe('private');
    expect(tvTip(c, room(['t-i0', 't-c1']))).toBe('pins');
    expect(tvTip(c, room(['t-i0', 't-c1'], { 'c-suspects': 's1' }))).toBe('timeline');
    expect(tvTip(c, room(c.tasks.map((t) => t.id)))).toBe('accuse');
  });
});
