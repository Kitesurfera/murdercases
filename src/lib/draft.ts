// Borradores: lo que llevas hecho dentro de una tarea (preguntas del interrogatorio, pruebas encontradas,
// zonas examinadas, cifras tecleadas…) y en qué pantalla estabas. Se guardan en el móvil, por sala y por
// tarea, para que recargar la página o volver a la app te deje exactamente donde estabas.
import { createContext, useContext, useEffect, useState, type Dispatch, type SetStateAction } from 'react';

const PREFIX = 'mc:draft:';
/** Prefijo de cuando la app se llamaba «Expediente Nocturno»: esos borradores se borran. */
const OLD_PREFIX = 'en:draft:';
const TTL = 24 * 3600_000;

/** Ámbito de los borradores: el código de sala, o «sala:tarea» dentro de una tarea. */
export const DraftScope = createContext<string | null>(null);

function read<T>(key: string): T | undefined {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return undefined;
    const d = JSON.parse(raw) as { v: T; at: number };
    if (Date.now() - d.at > TTL) {
      localStorage.removeItem(key);
      return undefined;
    }
    return d.v;
  } catch {
    return undefined;
  }
}

function write(key: string, v: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify({ v, at: Date.now() }));
  } catch {
    /* sin almacenamiento: el borrador dura lo que la pantalla */
  }
}

/** Como useState, pero sobrevive a recargar. Con `enabled = false` (tarea ya resuelta) es un useState normal. */
export function useDraft<T>(name: string, initial: T, enabled = true): [T, Dispatch<SetStateAction<T>>] {
  const scope = useContext(DraftScope);
  const key = scope && enabled ? `${PREFIX}${scope}:${name}` : null;
  const [v, setV] = useState<T>(() => (key ? (read<T>(key) ?? initial) : initial));
  useEffect(() => {
    if (key) write(key, v);
  }, [key, v]);
  return [v, setV];
}

/** Borra los borradores de más de un día (salas que ya no existen). */
export function purgeDrafts() {
  try {
    for (let i = localStorage.length - 1; i >= 0; i--) {
      const k = localStorage.key(i);
      if (k?.startsWith(OLD_PREFIX)) localStorage.removeItem(k);
      else if (k?.startsWith(PREFIX)) read(k);
    }
  } catch {
    /* nada */
  }
}

/** Borra lo que estaba a medias en una tarea. */
export function dropDrafts(scope: string) {
  try {
    for (let i = localStorage.length - 1; i >= 0; i--) {
      const k = localStorage.key(i);
      if (k?.startsWith(`${PREFIX}${scope}:`)) localStorage.removeItem(k);
    }
  } catch {
    /* nada */
  }
}
