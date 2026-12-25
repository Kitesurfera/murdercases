import { useCallback, useEffect, useRef, useState } from 'react';
import type { Action, ActionResponse, PollResponse, RoomState } from '../game/types';
import { local } from './storage';
import { caseReady, ensureCase } from './caseFiles';
import { isLocalCode, loadLocalRoom, localAct } from './localRoom';

const ENDPOINT = '/api/game';

export async function sendAction(code: string | undefined, action: Action): Promise<ActionResponse> {
  try {
    const res = await fetch(ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ code, playerId: local.get().profile.playerId, action }),
    });
    const json = (await res.json().catch(() => null)) as ActionResponse | null;
    return json ?? { ok: false, error: 'generic', now: Date.now() };
  } catch {
    return { ok: false, error: 'network', now: Date.now() };
  }
}

export async function health(): Promise<'redis' | 'memory' | null> {
  try {
    const res = await fetch(`${ENDPOINT}?health`);
    const j = await res.json();
    return j.storage ?? null;
  } catch {
    return null;
  }
}

/** Mantiene sincronizado el estado de una sala por sondeo (Vercel no permite WebSockets persistentes). */
export function useRoom(code: string) {
  const [state, setState] = useState<RoomState | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [offline, setOffline] = useState(false);
  const rev = useRef(-1);
  const offset = useRef(0);
  /** Cambia con cada sala: lo que llegue tarde de la anterior no entra. */
  const room = useRef(0);

  const accept = useCallback(function take(s: RoomState | undefined, now: number) {
    offset.current = now - Date.now();
    // La sala no se enseña hasta tener su caso (y su traducción). Si falla, se prueba otra vez con la siguiente consulta.
    const lang = local.get().profile.lang;
    if (s && !caseReady(s.caseRef, lang)) {
      const at = Date.now();
      const run = room.current;
      ensureCase(s.caseRef, lang).then(
        () => run === room.current && take(s, now + Date.now() - at),
        () => setOffline(true),
      );
      return;
    }
    if (s && s.rev >= rev.current) {
      rev.current = s.rev;
      setState(s);
    }
  }, []);

  useEffect(() => {
    let alive = true;
    let timer: ReturnType<typeof setTimeout>;
    room.current++;
    rev.current = -1;
    setState(null);
    setError(null);
    // Partida en este móvil: no hay servidor al que preguntar.
    if (isLocalCode(code)) {
      const st = loadLocalRoom(code);
      if (st) accept(st, Date.now());
      else setError('not-found');
      return;
    }
    const tick = async () => {
      if (!alive) return;
      if (document.visibilityState === 'visible') {
        try {
          const res = await fetch(`${ENDPOINT}?code=${encodeURIComponent(code)}&rev=${rev.current}&p=${encodeURIComponent(local.get().profile.playerId)}`, { cache: 'no-store' });
          const j = (await res.json()) as PollResponse;
          if (!alive) return;
          setOffline(false);
          if (j.error) setError(j.error);
          else {
            setError(null);
            if (j.changed) accept(j.state, j.now);
            else offset.current = j.now - Date.now();
          }
        } catch {
          if (alive) setOffline(true);
        }
      }
      timer = setTimeout(tick, 1500);
    };
    tick();
    const onVis = () => document.visibilityState === 'visible' && (clearTimeout(timer), tick());
    document.addEventListener('visibilitychange', onVis);
    return () => {
      alive = false;
      clearTimeout(timer);
      document.removeEventListener('visibilitychange', onVis);
    };
  }, [code, accept]);

  const act = useCallback(
    async (action: Action) => {
      const r = isLocalCode(code) ? localAct(code, action) : await sendAction(code, action);
      if (r.ok) accept(r.state, r.now);
      return r;
    },
    [code, accept],
  );

  const now = useCallback(() => Date.now() + offset.current, []);

  return { state, error, offline, act, now };
}

/** ¿Hay conexión? (el navegador lo sabe; se actualiza al perderla o recuperarla). */
export function useOnline(): boolean {
  const [on, setOn] = useState(() => typeof navigator === 'undefined' || navigator.onLine);
  useEffect(() => {
    const u = () => setOn(navigator.onLine);
    window.addEventListener('online', u);
    window.addEventListener('offline', u);
    return () => {
      window.removeEventListener('online', u);
      window.removeEventListener('offline', u);
    };
  }, []);
  return on;
}
