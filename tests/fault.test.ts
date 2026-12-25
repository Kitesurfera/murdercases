import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { cleanFault, scrub } from '../src/game/fault';
import { FAULT } from '../src/i18n/fault';
import { handleFault } from '../server/fault';
import { setStore } from '../server/store';

const post = (body: unknown) => handleFault(new Request('http://x/api/fault', { method: 'POST', body: typeof body === 'string' ? body : JSON.stringify(body) }));
const get = (q: string) => handleFault(new Request(`http://x/api/fault?${q}`));
const good = { kind: 'read', where: 'tv', info: { screen: 'room', caseId: 'ascensor-7', task: 'x', errors: ['boom'] }, text: 'No veo nada', seen: 'Lo que se leía' };

beforeEach(() => ((globalThis as any).__rooms = new Map(), setStore(undefined)));
afterEach(() => setStore(undefined));

describe('algo va mal', () => {
  it('se guarda, la lista no enseña lo escrito y el código sí', async () => {
    const a = await (await post(good)).json();
    expect(a.code).toMatch(/^1-[A-Z2-9]{6}$/);
    const list = await (await get('list')).json();
    expect(list.faults[0]).toMatchObject({ n: 1, kind: 'read', where: 'tv', written: true, info: { task: 'x' } });
    expect(JSON.stringify(list)).not.toMatch(/No veo nada|Lo que se leía|pass/);
    expect(JSON.stringify(list)).not.toContain(a.code.split('-')[1]);
    const one = await (await get(`code=${a.code.toLowerCase()}`)).json();
    expect(one.fault).toMatchObject({ text: 'No veo nada', seen: 'Lo que se leía' });
    expect((await get('code=1-AAAAAA')).status).toBe(404);
  });
  it('rechaza lo que no es un aviso y frena una avalancha', async () => {
    expect((await post('{')).status).toBe(400);
    expect((await post({ kind: 'nope' })).status).toBe(400);
    expect((await post({ ...good, text: 'x'.repeat(20_000) })).status).toBe(400);
    const st = [];
    for (let i = 0; i < 62; i++) st.push((await post(good)).status);
    expect(st.filter((x) => x === 429).length).toBe(2);
  });
  it('recorta, quita lo que sobra y tacha los nombres', () => {
    const f = cleanFault({ ...good, name: 'Ana', info: { ...good.info, code: 'ABCD', solved: Array(100).fill('t') } })!;
    expect(f).not.toHaveProperty('name');
    expect(f.info).not.toHaveProperty('code');
    expect(f.info.solved!.length).toBe(60);
    expect(scrub('Ana y Ana María en ABCD', ['Ana', 'Ana María', 'ABCD', ''])).toBe('▮ y ▮ en ▮');
  });
  it('tiene los mismos textos en los seis idiomas', () => {
    const keys = JSON.stringify(Object.keys(FAULT.es));
    for (const t of Object.values(FAULT)) {
      expect(JSON.stringify(Object.keys(t))).toBe(keys);
      for (const v of [...Object.values(t), ...Object.values(t.kinds)]) expect(v).toBeTruthy();
    }
  });
});
