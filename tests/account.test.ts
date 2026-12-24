import { beforeEach, describe, expect, it } from 'vitest';
import { handleAccount } from '../server/account';
import { setStore } from '../server/store';
import { isHidden, mergeData, sanitizeData, type BadgeEntry, type SyncData } from '../src/game/account';

async function call(body: Record<string, unknown>, token?: string) {
  const res = await handleAccount(
    new Request('http://x/api/account', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      body: JSON.stringify(body),
    }),
  );
  return { status: res.status, ...(await res.json()) };
}

const badge = (room: string, solvedAt: number): BadgeEntry => ({
  room,
  caseRef: { id: 'ascensor-7' },
  difficulty: 1,
  minutes: 25,
  stars: 3,
  timeMs: 600000,
  hints: 0,
  mistakes: 0,
  roles: ['inspector'],
  team: ['Ana'],
  solvedAt,
});
const data = (over: Partial<SyncData> = {}): SyncData => ({
  profile: { name: 'Ana', lang: 'es', vibrate: true, sound: true, at: 1 },
  badges: [],
  assigned: [],
  ...over,
});

describe('cuentas', () => {
  beforeEach(() => {
    setStore(undefined);
    (globalThis as any).__rooms = new Map();
    delete (globalThis as any).process.env.VERCEL;
  });

  it('registra, recupera el progreso desde otro móvil y lo une', async () => {
    const reg = await call({ op: 'register', user: 'Ana Ruiz', password: 'secreto1', playerId: 'device-aaaa-1', data: data({ badges: [badge('ABCD', 10)] }) });
    expect(reg.ok).toBe(true);
    expect(reg.account.playerId).toBe('device-aaaa-1');
    expect(reg.account.data.badges).toHaveLength(1);

    // Mismo nombre con otras mayúsculas: ocupado
    expect((await call({ op: 'register', user: 'ana  ruiz', password: 'otraclave' })).error).toBe('taken');

    // Otro móvil: inicia sesión con una chapa propia y recibe las dos
    const login = await call({ op: 'login', user: 'ANA RUIZ', password: 'secreto1', data: data({ badges: [badge('WXYZ', 20)] }) });
    expect(login.ok).toBe(true);
    expect(login.account.playerId).toBe('device-aaaa-1');
    expect(login.account.data.badges.map((b: BadgeEntry) => b.room)).toEqual(['WXYZ', 'ABCD']);

    // Sincronizar desde el primero: la última sala más reciente gana y el borrado también viaja
    await call({ op: 'sync', data: data({ lastRoom: { code: 'QRST', at: 100 } }) }, reg.token);
    const cleared = await call({ op: 'sync', data: data({ lastRoom: { code: '', at: 200 } }) }, login.token);
    expect(cleared.account.data.lastRoom).toEqual({ code: '', at: 200 });
    const me = await call({ op: 'me' }, reg.token);
    expect(me.account.data.badges).toHaveLength(2);
    expect(me.account.data.lastRoom.code).toBe('');

    // Cerrar sesión invalida el token
    expect((await call({ op: 'logout' }, reg.token)).ok).toBe(true);
    expect((await call({ op: 'me' }, reg.token)).error).toBe('no-session');
    expect((await call({ op: 'me' }, login.token)).ok).toBe(true);
  });

  it('rechaza contraseñas incorrectas y frena los intentos repetidos', async () => {
    await call({ op: 'register', user: 'Bea', password: 'clave123' });
    expect((await call({ op: 'login', user: 'Bea', password: 'mala1234' })).error).toBe('bad-login');
    expect((await call({ op: 'login', user: 'Nadie', password: 'mala1234' })).error).toBe('bad-login');
    for (let i = 0; i < 10; i++) await call({ op: 'login', user: 'Bea', password: 'mala1234' });
    expect((await call({ op: 'login', user: 'Bea', password: 'clave123' })).error).toBe('rate');
  });

  it('valida nombre y contraseña', async () => {
    expect((await call({ op: 'register', user: 'x', password: 'clave123' })).error).toBe('bad-name');
    expect((await call({ op: 'register', user: 'Detective Sam', password: '123' })).error).toBe('weak-password');
    expect((await call({ op: 'me' }, 'token-falso-token-falso-1234')).error).toBe('no-session');
  });

  it('en Vercel sin base de datos no crea cuentas que se perderían', async () => {
    (globalThis as any).process.env.VERCEL = '1';
    const r = await call({ op: 'register', user: 'Carla', password: 'clave123' });
    expect(r.status).toBe(503);
    expect(r.error).toBe('no-db');
    const health = await (await handleAccount(new Request('http://x/api/account?health'))).json();
    expect(health).toMatchObject({ persistent: false, hosted: true });
    delete (globalThis as any).process.env.VERCEL;
  });

  it('mergeData no pierde nada', () => {
    const a = data({ badges: [badge('AAAA', 1)], assigned: [{ ref: { id: 'g1' }, from: { id: 'ascensor-7' }, createdAt: 1 }] });
    const b = data({ badges: [badge('AAAA', 1), badge('BBBB', 2)], profile: { name: 'Ana R.', lang: 'en', vibrate: false, sound: true, at: 5 } });
    const m = mergeData(a, b);
    expect(m.badges.map((x) => x.room)).toEqual(['BBBB', 'AAAA']);
    expect(m.assigned).toHaveLength(1);
    expect(m.profile.name).toBe('Ana R.');
    expect(mergeData(b, a).profile.name).toBe('Ana R.');
  });

  it('un caso descartado en un móvil sigue descartado al unir las copias', () => {
    const a = data({ assigned: [{ ref: { id: 'g1' }, from: { id: 'generator' }, createdAt: 1 }] });
    const b = data({ assigned: [{ ref: { id: 'g1' }, from: { id: 'generator' }, createdAt: 1, hidden: 9 }] });
    expect(mergeData(a, b).assigned[0].hidden).toBe(9);
    expect(mergeData(b, a).assigned[0].hidden).toBe(9);
  });

  it('eliminar y recuperar un caso: manda lo último, venga de donde venga', () => {
    const at = (over: object) => data({ assigned: [{ ref: { id: 'carnaval' }, from: { id: 'catalog' }, createdAt: 1, ...over }] });
    const back = at({ hidden: 9, back: 12 });
    for (const m of [mergeData(back, at({ hidden: 9 })), mergeData(at({ hidden: 9 }), back)]) expect(isHidden(m.assigned[0])).toBe(false);
    for (const m of [mergeData(back, at({ hidden: 20 })), mergeData(at({ hidden: 20 }), back)]) expect(isHidden(m.assigned[0])).toBe(true);
    expect(sanitizeData(back)!.assigned[0]).toEqual(back.assigned[0]);
  });
});

describe('cambio de nombre a Murdercase', () => {
  it('pasa los datos guardados con la clave antigua a la nueva sin pisar los nuevos', async () => {
    const m = new Map<string, string>();
    (globalThis as any).localStorage = {
      getItem: (k: string) => (m.has(k) ? m.get(k)! : null),
      setItem: (k: string, v: string) => void m.set(k, v),
      removeItem: (k: string) => void m.delete(k),
    };
    const { migrateKey } = await import('../src/lib/keys');
    m.set('expediente-nocturno:v1', '{"badges":[1]}');
    migrateKey('expediente-nocturno:v1', 'murdercase:v1');
    expect(m.get('murdercase:v1')).toBe('{"badges":[1]}');
    expect(m.has('expediente-nocturno:v1')).toBe(false);
    m.set('expediente-nocturno:v1', 'viejo');
    migrateKey('expediente-nocturno:v1', 'murdercase:v1');
    expect(m.get('murdercase:v1')).toBe('{"badges":[1]}');
    delete (globalThis as any).localStorage;
  });
});
