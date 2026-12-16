// El narrador: lee el parte al empezar, cada pista nueva del tablón y el desenlace.
// Lo hace la tele; sin tele, el móvil que tenga activado «Narrador en este móvil» (Ajustes).
import { useEffect, useRef } from 'react';
import { boardClues } from '../game/engine';
import type { Case, Lang, RoomState } from '../game/types';
import type { Strings } from '../i18n/strings';
import { briefingSpeech, clueSpeech, resultSpeech } from './speechLines';
import { speak, VOICE_STYLE } from './voice';

export { briefingSpeech, clueSpeech, resultSpeech };

export const NARRATOR = { narrator: true, seed: 'narrador' } as const;

// Una partida se narra una vez por aparato aunque se recargue la página.
function once(key: string): boolean {
  try {
    if (sessionStorage.getItem(key)) return false;
    sessionStorage.setItem(key, '1');
  } catch {
    /* sin sessionStorage: se narra igual */
  }
  return true;
}

/** Al cargar a mitad de partida no se lee lo que pasó hace rato: solo lo de los últimos 90 s. */
const FRESH_MS = 90_000;

/** Narra la partida en este aparato mientras `active` (tele, o móvil narrador). */
export function useNarrator(c: Case | undefined, state: RoomState | null | undefined, lang: Lang, s: Strings, active: boolean) {
  const phase = state?.phase;
  const code = state?.code;
  const board = c && state ? boardClues(c, state) : [];
  const seen = useRef<number | null>(null);

  // El parte, al empezar la partida.
  useEffect(() => {
    if (!active || !c || !state || phase !== 'playing' || !state.startedAt) return;
    if (Date.now() - state.startedAt > FRESH_MS) return;
    if (!once(`mc:narr:${code}:brief`)) return;
    speak(briefingSpeech(c, s), lang, NARRATOR);
  }, [active, phase, code, !!c]);

  // Pistas nuevas en el tablón (de cualquiera).
  useEffect(() => {
    if (!c || !state || phase !== 'playing') return;
    if (seen.current === null || !active) {
      seen.current = board.length;
      return;
    }
    if (board.length > seen.current) {
      for (const b of board.slice(seen.current)) speak(clueSpeech(b.clue.text, s), lang, NARRATOR);
      seen.current = board.length;
    }
  }, [active, board.length, phase]);

  // El desenlace.
  useEffect(() => {
    if (!active || !c || !state || phase !== 'ended' || !state.result) return;
    const at = state.endedAt ?? Date.now();
    if (Date.now() - at > FRESH_MS) return;
    if (!once(`mc:narr:${code}:result`)) return;
    speak(resultSpeech(c, state.result.solved, s), lang, NARRATOR, { ...VOICE_STYLE.verdict, interrupt: true });
  }, [active, phase, code, !!c]);
}
