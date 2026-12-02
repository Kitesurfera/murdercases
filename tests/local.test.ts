import { beforeEach, describe, expect, it } from 'vitest';

// Partidas en un solo móvil: la misma lógica que el servidor, guardada en el teléfono.
describe('partida en este móvil', () => {
  beforeEach(() => {
    const m = new Map<string, string>();
    (globalThis as any).localStorage = {
      getItem: (k: string) => (m.has(k) ? m.get(k)! : null),
      setItem: (k: string, v: string) => void m.set(k, v),
      removeItem: (k: string) => void m.delete(k),
      key: (i: number) => [...m.keys()][i] ?? null,
      get length() {
        return m.size;
      },
    };
  });

  it('crea la sala ya en juego, con los seis papeles, y aplica acciones como el servidor', async () => {
    const { createLocalRoom, isLocalCode, loadLocalRoom, localAct } = await import('../src/lib/localRoom');
    const code = createLocalRoom({ id: 'ascensor-7' }, 'Ana');
    expect(isLocalCode(code)).toBe(true);
    expect(isLocalCode('ABCD')).toBe(false);
    const st = loadLocalRoom(code)!;
    expect(st.phase).toBe('playing');
    expect(st.players).toHaveLength(1);
    expect(st.players[0].roles).toHaveLength(6);

    const ok = localAct(code, { type: 'solve', taskId: 't-i1' });
    expect(ok.ok).toBe(true);
    expect(loadLocalRoom(code)!.solved['t-i1']).toBeTruthy();
    const wrong = localAct(code, { type: 'solve', taskId: 't-i0', answer: '0000' });
    expect(wrong.correct).toBe(false);
    expect(loadLocalRoom(code)!.mistakes).toBe(1);
    expect(localAct(code, { type: 'note', text: 'PIN 1984' }).state!.notes).toHaveLength(1);
    expect(localAct('9999', { type: 'ping' }).error).toBe('not-found');
  });
});
