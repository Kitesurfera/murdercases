// Punto de entrada HTTP, independiente de la plataforma: Request → Response.
// GET  /api/game?code=ABCD&rev=12  → sondeo del estado
// POST /api/game  { code?, playerId, action } → aplica una acción
import { VOICE_MAX_B64, type ActionRequest, type ActionResponse, type PollResponse, type RoomState } from '../src/game/types.js';
import '../src/game/catalog.js';
import { GameError, applyAction, newRoom } from './game.js';
import { redactVote } from '../src/game/vote.js';
import { getStore } from './store.js';

const TTL = 8 * 60 * 60;
const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
const key = (code: string) => `room:${code}`;
/** El audio de un mensaje de voz del walkie-talkie: aparte de la sala, para no engordar cada sondeo. */
const clipKey = (code: string, id: string) => `clip:${code}:${id}`;
const validClip = (id: unknown): id is string => typeof id === 'string' && /^[a-z0-9]{6,24}$/.test(id);

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
  });

const validCode = (c: unknown): c is string => typeof c === 'string' && /^[A-Z]{4}$/.test(c);

function randomCode() {
  let s = '';
  for (let i = 0; i < 4; i++) s += CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)];
  return s;
}

export async function handleGame(request: Request): Promise<Response> {
  const store = getStore();
  const now = Date.now();
  try {
    if (request.method === 'GET') {
      const url = new URL(request.url);
      const code = (url.searchParams.get('code') ?? '').toUpperCase();
      if (url.searchParams.get('health') !== null) return json({ ok: true, storage: store.kind, now });
      if (!validCode(code)) return json({ changed: false, now, error: 'bad-request' } satisfies PollResponse, 400);
      // GET /api/game?code=ABCD&clip=id → el audio de un mensaje de voz (base64).
      const clip = url.searchParams.get('clip');
      if (clip !== null) {
        if (!validClip(clip)) return json({ ok: false, error: 'bad-request', now }, 400);
        const data = await store.get(clipKey(code, clip));
        return data ? json({ ok: true, data, now }) : json({ ok: false, error: 'not-found', now }, 404);
      }
      const raw = await store.get(key(code));
      if (!raw) return json({ changed: false, now, error: 'not-found' } satisfies PollResponse, 404);
      const state = JSON.parse(raw) as RoomState;
      const rev = Number(url.searchParams.get('rev') ?? -1);
      if (state.rev === rev) return json({ changed: false, now } satisfies PollResponse);
      // Votación secreta: cada móvil ve solo su voto hasta que se revela (?p= es quién pregunta).
      return json({ changed: true, state: redactVote(state, url.searchParams.get('p') ?? undefined), now } satisfies PollResponse);
    }

    if (request.method !== 'POST') return json({ ok: false, error: 'method', now }, 405);

    const body = (await request.json().catch(() => null)) as ActionRequest | null;
    if (!body || typeof body.playerId !== 'string' || body.playerId.length < 6 || body.playerId.length > 64 || !body.action) {
      return json({ ok: false, error: 'bad-request', now } satisfies ActionResponse, 400);
    }
    const { playerId, action } = body;

    if (action.type === 'create') {
      for (let i = 0; i < 8; i++) {
        const code = randomCode();
        const state = newRoom(code, playerId, action, now);
        if (await store.create(key(code), JSON.stringify(state), TTL)) {
          return json({ ok: true, state, now, storage: store.kind } satisfies ActionResponse);
        }
      }
      return json({ ok: false, error: 'busy', now } satisfies ActionResponse, 503);
    }

    const code = String(body.code ?? '').toUpperCase();
    if (!validCode(code)) return json({ ok: false, error: 'bad-request', now } satisfies ActionResponse, 400);

    // Walkie-talkie: el audio se guarda aparte (caduca con la sala) y a la sala solo llega su id.
    let act = action;
    if (action.type === 'voice') {
      const data = action.data;
      if (typeof data !== 'string' || !data.length || data.length > VOICE_MAX_B64 || !/^[A-Za-z0-9+/=]+$/.test(data)) {
        return json({ ok: false, error: 'bad-request', now } satisfies ActionResponse, 400);
      }
      const raw = await store.get(key(code));
      if (!raw) return json({ ok: false, error: 'not-found', now } satisfies ActionResponse, 404);
      const room = JSON.parse(raw) as RoomState;
      if (!room.remote || !room.players.some((p) => p.id === playerId)) return json({ ok: false, error: 'bad-request', now } satisfies ActionResponse, 400);
      const clip = `${now.toString(36)}${Math.random().toString(36).slice(2, 8)}`;
      await store.create(clipKey(code, clip), data, TTL);
      act = { type: 'voice', ms: action.ms, ...(action.to !== undefined ? { to: action.to } : {}), clip };
    }

    for (let attempt = 0; attempt < 6; attempt++) {
      const raw = await store.get(key(code));
      if (!raw) return json({ ok: false, error: 'not-found', now } satisfies ActionResponse, 404);
      const prev = JSON.parse(raw) as RoomState;
      const result = applyAction(prev, playerId, act, Date.now());
      if (!result.dirty) return json({ ok: true, state: redactVote(prev, playerId), correct: result.correct, now } satisfies ActionResponse);
      if (await store.cas(key(code), raw, JSON.stringify(result.state), TTL)) {
        return json({ ok: true, state: redactVote(result.state, playerId), correct: result.correct, now } satisfies ActionResponse);
      }
      await new Promise((r) => setTimeout(r, 30 + Math.random() * 90));
    }
    return json({ ok: false, error: 'busy', now } satisfies ActionResponse, 409);
  } catch (e) {
    if (e instanceof GameError) return json({ ok: false, error: e.message, now } satisfies ActionResponse, 400);
    console.error(e);
    return json({ ok: false, error: 'server', now } satisfies ActionResponse, 500);
  }
}
