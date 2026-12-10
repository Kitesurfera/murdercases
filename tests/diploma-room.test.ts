// Academia (fase 38C): los diplomas de cada jugador viajan con él a la sala y salen junto a su nombre.
import { beforeEach, describe, expect, it } from 'vitest';
import { handleGame } from '../server/handler';
import { setStore } from '../server/store';
import type { Action, ActionResponse } from '../src/game/types';

async function post(body: { code?: string; playerId: string; action: Action }): Promise<ActionResponse> {
  const res = await handleGame(new Request('http://x/api/game', { method: 'POST', body: JSON.stringify(body) }));
  return res.json();
}

describe('diplomas en la sala', () => {
  beforeEach(() => setStore(undefined));

  it('quien crea y quien entra llevan sus diplomas; los cursos que no existen se descartan', async () => {
    const created = await post({ playerId: 'player-dp-a', action: { type: 'create', caseRef: { id: 'ascensor-7' }, name: 'Ana', dipl: ['antenna', 'hacking', 'blood'] } as Action });
    expect(created.ok).toBe(true);
    const code = created.state!.code;
    expect(created.state!.players[0].dipl).toEqual(['blood', 'antenna']);
    const joined = await post({ code, playerId: 'player-dp-b', action: { type: 'join', name: 'Bea' } });
    expect(joined.state!.players[1].dipl).toBeUndefined();
    // Bea saca un diploma y vuelve a entrar: se actualiza.
    const again = await post({ code, playerId: 'player-dp-b', action: { type: 'join', name: 'Bea', dipl: ['tox'] } });
    expect(again.state!.players.map((p) => p.dipl)).toEqual([['blood', 'antenna'], ['tox']]);
  });

  it('datos raros no rompen la sala ni se guardan', async () => {
    const created = await post({ playerId: 'player-dp-c', action: { type: 'create', caseRef: { id: 'ascensor-7' }, name: 'Cris', dipl: 'blood' } as unknown as Action });
    expect(created.ok).toBe(true);
    expect(created.state!.players[0].dipl).toBeUndefined();
    const code = created.state!.code;
    const joined = await post({ code, playerId: 'player-dp-d', action: { type: 'join', name: 'Dani', dipl: [{ id: 'blood' }, 7, null] } as unknown as Action });
    expect(joined.ok).toBe(true);
    expect(joined.state!.players[1].dipl).toBeUndefined();
  });
});
