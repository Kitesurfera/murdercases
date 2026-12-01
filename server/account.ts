// Cuentas de detective: nombre + contraseña. Guardan el progreso (chapas, casos asignados, perfil y última sala)
// en la misma base de datos que las salas, para no perderlo al recargar, cambiar de móvil o borrar el navegador.
//
// GET  /api/account?health            → ¿hay base de datos persistente?
// POST /api/account { op: 'register', user, password, playerId?, data? }
// POST /api/account { op: 'login', user, password, data? }
// POST /api/account { op: 'me' | 'sync' | 'logout', data? }   (con Authorization: Bearer <token>)
import { MIN_PASSWORD, USER_RE, mergeData, normalizeUser, sanitizeData, type AccountView, type SyncData } from '../src/game/account.js';
import { getStore, type Store } from './store.js';

const SESSION_TTL = 180 * 24 * 3600;
const FAIL_WINDOW = 15 * 60;
const MAX_FAILS = 10;
const ITERATIONS = 120_000;

interface Account {
  user: string;
  salt: string;
  hash: string;
  iter: number;
  playerId: string;
  createdAt: number;
  data: SyncData;
}

const accKey = (u: string) => `acct:${normalizeUser(u)}`;
const sessKey = (t: string) => `sess:${t}`;
const failKey = (u: string) => `fail:${normalizeUser(u)}`;

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });
const fail = (error: string, status = 400) => json({ ok: false, error }, status);

const b64 = (buf: ArrayBuffer | Uint8Array) => {
  const bytes = buf instanceof Uint8Array ? buf : new Uint8Array(buf);
  let s = '';
  for (const b of bytes) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
};
const randomToken = (n = 32) => b64(crypto.getRandomValues(new Uint8Array(n)));

async function hashPassword(password: string, salt: string, iter: number) {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: new TextEncoder().encode(salt), iterations: iter }, key, 256);
  return b64(bits);
}

/** Comparación en tiempo constante. */
function same(a: string, b: string) {
  if (a.length !== b.length) return false;
  let r = 0;
  for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return r === 0;
}

const emptyData = (): SyncData => ({ profile: { name: '', lang: 'es', vibrate: true, sound: true, at: 0 }, badges: [], assigned: [] });
const view = (a: Account): AccountView => ({ user: a.user, playerId: a.playerId, data: a.data });

/** En Vercel sin Redis, la memoria no se comparte entre instancias: una cuenta se perdería enseguida. */
function noDatabase(store: Store) {
  const env = (globalThis as any).process?.env ?? {};
  return store.kind === 'memory' && !!env.VERCEL;
}

async function startSession(store: Store, user: string) {
  const token = randomToken();
  await store.create(sessKey(token), normalizeUser(user), SESSION_TTL);
  return token;
}

/** Fusiona `incoming` en la cuenta con compare-and-set (otro móvil puede estar escribiendo a la vez). */
async function mergeInto(store: Store, key: string, incoming: SyncData | null): Promise<Account | null> {
  for (let attempt = 0; attempt < 6; attempt++) {
    const raw = await store.get(key);
    if (!raw) return null;
    const acc = JSON.parse(raw) as Account;
    if (!incoming) return acc;
    const merged = mergeData(acc.data, incoming);
    if (JSON.stringify(merged) === JSON.stringify(acc.data)) return acc;
    const next: Account = { ...acc, data: merged };
    if (await store.cas(key, raw, JSON.stringify(next), 0)) return next;
    await new Promise((r) => setTimeout(r, 20 + Math.random() * 60));
  }
  throw new Error('busy');
}

export async function handleAccount(request: Request): Promise<Response> {
  const store = getStore();
  try {
    if (request.method === 'GET') {
      const env = (globalThis as any).process?.env ?? {};
      return json({ ok: true, db: store.kind, persistent: store.kind === 'redis', hosted: !!env.VERCEL });
    }
    if (request.method !== 'POST') return fail('method', 405);
    const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
    if (!body || typeof body.op !== 'string') return fail('bad-request');
    const data = body.data === undefined ? null : sanitizeData(body.data);

    if (body.op === 'register' || body.op === 'login') {
      if (noDatabase(store)) return fail('no-db', 503);
      const user = typeof body.user === 'string' ? body.user.normalize('NFKC').trim().replace(/\s+/g, ' ') : '';
      const password = typeof body.password === 'string' ? body.password : '';
      if (!USER_RE.test(user)) return fail('bad-name');
      if (password.length < MIN_PASSWORD || password.length > 200) return fail('weak-password');

      if (body.op === 'register') {
        const salt = randomToken(16);
        const pid = typeof body.playerId === 'string' && /^[\w-]{6,64}$/.test(body.playerId) ? body.playerId : crypto.randomUUID();
        const start = data ?? emptyData();
        const acc: Account = {
          user,
          salt,
          hash: await hashPassword(password, salt, ITERATIONS),
          iter: ITERATIONS,
          playerId: pid,
          createdAt: Date.now(),
          data: { ...start, profile: { ...start.profile, name: start.profile.name || user, at: Math.max(start.profile.at, 1) } },
        };
        if (!(await store.create(accKey(user), JSON.stringify(acc), 0))) return fail('taken', 409);
        return json({ ok: true, token: await startSession(store, user), account: view(acc) });
      }

      // login
      const fails = Number((await store.get(failKey(user))) ?? 0);
      if (fails >= MAX_FAILS) return fail('rate', 429);
      const raw = await store.get(accKey(user));
      const acc = raw ? (JSON.parse(raw) as Account) : null;
      const ok = acc ? same(await hashPassword(password, acc.salt, acc.iter), acc.hash) : (await hashPassword(password, 'x', ITERATIONS), false);
      if (!acc || !ok) {
        await store.incr(failKey(user), FAIL_WINDOW);
        return fail('bad-login', 401);
      }
      await store.del(failKey(user));
      const merged = await mergeInto(store, accKey(user), data);
      return json({ ok: true, token: await startSession(store, acc.user), account: view(merged!) });
    }

    // Operaciones con sesión
    const auth = request.headers.get('authorization') ?? '';
    const token = auth.startsWith('Bearer ') ? auth.slice(7) : '';
    if (!/^[\w-]{20,64}$/.test(token)) return fail('no-session', 401);
    const who = await store.get(sessKey(token));
    if (!who) return fail('no-session', 401);

    if (body.op === 'logout') {
      await store.del(sessKey(token));
      return json({ ok: true });
    }
    if (body.op === 'me' || body.op === 'sync') {
      const acc = await mergeInto(store, `acct:${who}`, body.op === 'sync' ? data : null);
      if (!acc) return fail('no-session', 401);
      return json({ ok: true, account: view(acc) });
    }
    return fail('bad-request');
  } catch (e) {
    if (e instanceof Error && e.message === 'busy') return fail('busy', 409);
    console.error(e);
    return fail('server', 500);
  }
}
