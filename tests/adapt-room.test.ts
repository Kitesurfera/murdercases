// Campañas adaptativas (fase B): cada móvil con cuenta manda su rango; al empezar, el capítulo queda al nivel del equipo.
import { beforeEach, describe, expect, it } from 'vitest';
import { handleGame } from '../server/handler';
import { setStore } from '../server/store';
import { buildCase } from '../src/game/catalog';
import type { Action, ActionResponse, CaseRef } from '../src/game/types';

async function post(body: { code?: string; playerId: string; action: Action }): Promise<ActionResponse> {
  const res = await handleGame(new Request('http://x/api/game', { method: 'POST', body: JSON.stringify(body) }));
  return res.json();
}

/** Crea la sala con A, une a B y empieza. Devuelve el caso de la partida ya fijado. */
async function startWith(caseRef: CaseRef, a: { rank?: unknown; fixed?: boolean }, b: { rank?: unknown }) {
  const created = await post({ playerId: 'player-lv-a', action: { type: 'create', caseRef, name: 'Ana', ...(a as object) } as Action });
  expect(created.ok).toBe(true);
  const code = created.state!.code;
  expect((await post({ code, playerId: 'player-lv-b', action: { type: 'join', name: 'Bea', ...(b as object) } as Action })).ok).toBe(true);
  const started = await post({ code, playerId: 'player-lv-a', action: { type: 'start' } });
  expect(started.ok).toBe(true);
  return { code, state: started.state! };
}

describe('nivel del capítulo en la sala', () => {
  beforeEach(() => setStore(undefined));

  // relojero-2 está escrito en nivel 2 (Intermedio).
  const CH: CaseRef = { id: 'relojero-2' };

  it('guarda el rango de quien crea y de quien entra; en la sala de espera el capítulo aún no se toca', async () => {
    const created = await post({ playerId: 'player-lv-a', action: { type: 'create', caseRef: CH, name: 'Ana', rank: 6 } });
    const code = created.state!.code;
    expect(created.state!.players[0].rank).toBe(6);
    expect(created.state!.caseRef).toEqual(CH);
    const joined = await post({ code, playerId: 'player-lv-b', action: { type: 'join', name: 'Bea', rank: 3 } });
    expect(joined.state!.players.map((p) => p.rank)).toEqual([6, 3]);
    // Al volver a entrar con otro rango (subió en otra partida), se actualiza.
    const again = await post({ code, playerId: 'player-lv-b', action: { type: 'join', name: 'Bea', rank: 4 } });
    expect(again.state!.players.map((p) => p.rank)).toEqual([6, 4]);
    expect(again.state!.caseRef).toEqual(CH);
  });

  it('un rango alto sube el capítulo y queda fijado en la partida (mismo caso para todos)', async () => {
    const { state } = await startWith(CH, { rank: 8 }, {}); // Bea sin cuenta: no cuenta
    expect(state.caseRef).toEqual({ id: 'relojero-2', lvl: 4 });
    const c = buildCase(state.caseRef, 'es')!;
    expect(c.difficulty).toBe(4);
    expect(c.adapt).toEqual({ written: 2, level: 4 });
  });

  it('se usa la media del equipo', async () => {
    expect((await startWith(CH, { rank: 0 }, { rank: 8 })).state.caseRef).toEqual(CH); // media 4: como está escrito
    expect((await startWith(CH, { rank: 1 }, { rank: 2 })).state.caseRef).toEqual({ id: 'relojero-2', lvl: 1 }); // 1,5: baja
    expect((await startWith(CH, { rank: 5 }, { rank: 6 })).state.caseRef).toEqual({ id: 'relojero-2', lvl: 3 }); // 5,5: sube
  });

  it('sin nadie con cuenta, o con rangos que no son válidos, el capítulo va como está escrito', async () => {
    expect((await startWith(CH, {}, {})).state.caseRef).toEqual(CH);
    expect((await startWith(CH, { rank: 99 }, { rank: 'x' })).state.caseRef).toEqual(CH);
    expect((await startWith(CH, { rank: 3.5 }, { rank: -1 })).state.caseRef).toEqual(CH);
  });

  it('«Como está escrito» en Ajustes deja el capítulo tal cual aunque el equipo sea de Leyendas', async () => {
    const { state } = await startWith(CH, { rank: 8, fixed: true }, { rank: 8 });
    expect(state.fixedLevel).toBe(true);
    expect(state.caseRef).toEqual(CH);
  });

  it('los casos sueltos y los generados no se adaptan', async () => {
    expect((await startWith({ id: 'ascensor-7' }, { rank: 8 }, { rank: 8 })).state.caseRef).toEqual({ id: 'ascensor-7' });
  });

  it('una vez empezada, el nivel ya no cambia aunque alguien vuelva a entrar con otro rango', async () => {
    const { code, state } = await startWith(CH, { rank: 8 }, {});
    expect(state.caseRef.lvl).toBe(4);
    const rejoin = await post({ code, playerId: 'player-lv-b', action: { type: 'join', name: 'Bea', rank: 0 } });
    expect(rejoin.state!.caseRef).toEqual({ id: 'relojero-2', lvl: 4 });
  });

  it('un nivel adaptado enviado a mano solo vale en capítulos de campaña', async () => {
    const bad = await post({ playerId: 'player-lv-a', action: { type: 'create', caseRef: { id: 'ascensor-7', lvl: 4 }, name: 'Ana' } });
    expect(bad.ok).toBe(false);
  });
});

describe('nivel del capítulo en una partida en este móvil', () => {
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

  it('se adapta al rango del jugador, salvo que lo quiera como está escrito', async () => {
    const { createLocalRoom, loadLocalRoom } = await import('../src/lib/localRoom');
    // La llamada anónima (fase 86) va desde el nivel 2: el capítulo adaptado a 1 no la lleva.
    expect(loadLocalRoom(createLocalRoom(CH_LOCAL, 'Ana', { rank: 0 }))!.caseRef).toEqual({ id: 'europa-3', lvl: 1 });
    expect(loadLocalRoom(createLocalRoom(CH_LOCAL, 'Ana', { rank: 8 }))!.caseRef).toEqual({ id: 'europa-3', lvl: 4, call: true, home: true });
    expect(loadLocalRoom(createLocalRoom(CH_LOCAL, 'Ana', { rank: 8, fixed: true }))!.caseRef).toEqual({ ...CH_LOCAL, call: true, home: true });
    expect(loadLocalRoom(createLocalRoom(CH_LOCAL, 'Ana'))!.caseRef).toEqual({ ...CH_LOCAL, call: true, home: true });
  });
});

const CH_LOCAL: CaseRef = { id: 'europa-3' }; // escrito en nivel 2
