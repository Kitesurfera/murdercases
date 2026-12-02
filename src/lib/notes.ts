// Notas personales de la herramienta «Notas»: un bloc por sala (o uno general fuera de las salas),
// guardado solo en este móvil. Las del equipo viven en la sala (RoomState.notes).
import { useEffect, useState } from 'react';

const PREFIX = 'mc:notes:';
const SEEN = 'mc:notes-seen:';
const POS = 'mc:notes-fab';
/** Las notas de salas viejas se borran a los 60 días. */
const KEEP = 60 * 24 * 3600_000;

function read(key: string): string {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return '';
    const d = JSON.parse(raw) as { v?: unknown };
    return typeof d.v === 'string' ? d.v : '';
  } catch {
    return '';
  }
}

function write(key: string, v: string) {
  try {
    if (!v.trim()) localStorage.removeItem(key);
    else localStorage.setItem(key, JSON.stringify({ v, at: Date.now() }));
  } catch {
    /* sin almacenamiento: la nota dura lo que la pantalla */
  }
}

/** El bloc personal de una sala (`scope` = código) o el general (`scope` = 'general'). */
export function useMyNotes(scope: string): [string, (v: string) => void] {
  const key = PREFIX + scope;
  const [text, setText] = useState(() => read(key));
  useEffect(() => setText(read(key)), [key]);
  return [
    text,
    (v: string) => {
      setText(v);
      write(key, v);
    },
  ];
}

/** Hasta qué nota del equipo ha leído este móvil (marca de tiempo), para el globo de «nuevas». */
export function notesSeen(code: string): number {
  try {
    return Number(localStorage.getItem(SEEN + code)) || 0;
  } catch {
    return 0;
  }
}

export function markNotesSeen(code: string, at: number) {
  try {
    localStorage.setItem(SEEN + code, String(at));
  } catch {
    /* nada */
  }
}

/** Altura del botón flotante (px desde abajo): se puede arrastrar para que no tape nada. */
export function fabPos(): number | null {
  try {
    const v = Number(localStorage.getItem(POS));
    return v > 0 ? v : null;
  } catch {
    return null;
  }
}

export function saveFabPos(y: number) {
  try {
    localStorage.setItem(POS, String(Math.round(y)));
  } catch {
    /* nada */
  }
}

export function purgeNotes() {
  try {
    for (let i = localStorage.length - 1; i >= 0; i--) {
      const k = localStorage.key(i);
      if (!k) continue;
      if (k.startsWith(PREFIX) && k !== PREFIX + 'general') {
        const d = JSON.parse(localStorage.getItem(k) ?? '{}') as { at?: number };
        if (!d.at || Date.now() - d.at > KEEP) localStorage.removeItem(k);
      } else if (k.startsWith(SEEN) && Date.now() - Number(localStorage.getItem(k)) > KEEP) localStorage.removeItem(k);
    }
  } catch {
    /* nada */
  }
}
