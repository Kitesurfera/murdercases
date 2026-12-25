// Fase 84: buzón de fallos («Algo va mal»).
//
// POST /api/fault { kind, where, info, text?, seen? } → { ok, code }
// GET  /api/fault?list        → los últimos avisos, solo con lo que apunta la app (sin lo escrito a mano)
// GET  /api/fault?code=12-ABC → un aviso entero, para quien tenga su código
import { cleanFault, type FaultReport } from '../src/game/fault.js';
import { getStore } from './store.js';

const TTL = 180 * 24 * 3600;
const COUNT_TTL = 10 * 365 * 24 * 3600;
/** Avisos por hora entre todo el mundo: de sobra para jugar y poco para llenar la base de datos. */
const PER_HOUR = 60;
const LIST = 40;
const CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

interface Saved extends FaultReport {
  n: number;
  at: number;
  pass: string;
}

const key = (n: number) => `fault:${n}`;
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });
const fail = (error: string, status = 400) => json({ ok: false, error }, status);
const pass = () => [...crypto.getRandomValues(new Uint8Array(6))].map((b) => CHARS[b % CHARS.length]).join('');

export async function handleFault(request: Request): Promise<Response> {
  const store = getStore();
  try {
    if (request.method === 'GET') {
      const q = new URL(request.url).searchParams;
      const code = q.get('code');
      if (code !== null) {
        const m = /^(\d{1,7})-([A-Z2-9]{6})$/.exec(code.trim().toUpperCase());
        const raw = m && (await store.get(key(Number(m[1]))));
        const saved = raw ? (JSON.parse(raw) as Saved) : null;
        if (!m || !saved || saved.pass !== m[2]) return fail('not-found', 404);
        const { pass: _p, ...rest } = saved;
        return json({ ok: true, fault: rest });
      }
      const last = Number((await store.get('faults:n')) ?? 0);
      const raws = await store.mget(Array.from({ length: Math.min(LIST, last) }, (_, i) => key(last - i)));
      const faults = raws.filter((r): r is string => !!r).map((r) => {
        const { pass: _p, text, seen: _s, ...rest } = JSON.parse(r) as Saved;
        return { ...rest, written: !!text };
      });
      return json({ ok: true, total: last, faults });
    }
    if (request.method !== 'POST') return fail('method', 405);
    const raw = await request.text();
    if (raw.length > 12_000) return fail('bad-request');
    let body: unknown;
    try {
      body = JSON.parse(raw);
    } catch {
      return fail('bad-request');
    }
    const fault = cleanFault(body);
    if (!fault) return fail('bad-request');
    const now = Date.now();
    if ((await store.incr(`faults:h:${Math.floor(now / 3600_000)}`, 7200)) > PER_HOUR) return fail('rate', 429);
    const n = await store.incr('faults:n', COUNT_TTL);
    const saved: Saved = { ...fault, n, at: now, pass: pass() };
    await store.create(key(n), JSON.stringify(saved), TTL);
    return json({ ok: true, code: `${n}-${saved.pass}` });
  } catch (e) {
    console.error(e);
    return fail('server', 500);
  }
}
