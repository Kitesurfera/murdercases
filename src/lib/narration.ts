// El narrador: lee el parte al empezar, cada pista nueva del tablón y el desenlace.
// Lo hace la tele; sin tele, el móvil que tenga activado «Narrador en este móvil» (Ajustes). En la tele, lo que sale en
// una escena (la apertura, cada pista en grande, el desenlace) lo lee la propia escena, para que la voz y la imagen
// vayan a la vez (lib/tvScenes); aquí queda el parte cuando no hay apertura.
import { useEffect, useRef } from 'react';
import { CALL_CLUE } from '../game/call';
import { boardClues } from '../game/engine';
import { foundTwists } from '../game/twists';
import type { Case, Lang, RoomState } from '../game/types';
import type { Strings } from '../i18n/strings';
import { NARRATOR, briefingSpeech, clueSpeech, resultSpeech } from './speechLines';
import { clueMs } from './tvLayout';
import { TWIST_AT, twistMs } from './twistTime';
import { audioPrefs } from './sfx';
import { speak, VOICE_STYLE } from './voice';

export { NARRATOR, briefingSpeech, clueSpeech, resultSpeech };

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

/**
 * Narra la partida en este aparato mientras `active` (tele, o móvil narrador). `tv`: en la tele, las pistas y el
 * desenlace los leen sus escenas, y el parte también si sale la apertura (`tv()`).
 */
export function useNarrator(c: Case | undefined, state: RoomState | null | undefined, lang: Lang, s: Strings, active: boolean, tv?: () => boolean) {
  const phase = state?.phase;
  const code = state?.code;
  const board = c && state ? boardClues(c, state) : [];
  const seen = useRef<number | null>(null);
  // Un giro no se cuenta antes de que se vea: la voz espera a que salga el texto en la escena.
  const waiting = useRef(new Set<ReturnType<typeof setTimeout>>());
  useEffect(() => {
    if (active && phase === 'playing') return;
    waiting.current.forEach(clearTimeout);
    waiting.current.clear();
  }, [active, phase]);
  useEffect(() => () => waiting.current.forEach(clearTimeout), []);

  // El parte, al empezar la partida.
  useEffect(() => {
    if (!active || !c || !state || phase !== 'playing' || !state.startedAt) return;
    if (Date.now() - state.startedAt > FRESH_MS) return;
    if (!once(`mc:narr:${code}:brief`) || tv?.()) return;
    speak(briefingSpeech(c, s), lang, NARRATOR);
  }, [active, phase, code, !!c]);

  // Pistas nuevas en el tablón (de cualquiera).
  useEffect(() => {
    if (!c || !state || phase !== 'playing' || tv) return;
    if (seen.current === null || !active) {
      seen.current = board.length;
      return;
    }
    if (board.length > seen.current) {
      const twists = new Set(foundTwists(c, state).map((t) => t.clue));
      let at = 0;
      // El giro va primero, como en la tele.
      const fresh = board.slice(seen.current).sort((a, b) => Number(twists.has(b.clue.id)) - Number(twists.has(a.clue.id)));
      for (const b of fresh) {
        // La llamada anónima no está grabada: con voces realistas, no se lee (la voz del aparato desentona).
        if (b.clue.id === CALL_CLUE && audioPrefs().realVoice) continue;
        const say = () => speak(clueSpeech(b.clue.text, s), lang, NARRATOR);
        const twist = twists.has(b.clue.id);
        // Sin giros por delante, a la cola de la voz enseguida; detrás de uno, cuando acaba su escena.
        if (!twist && !at) {
          say();
          continue;
        }
        const t = setTimeout(() => {
          waiting.current.delete(t);
          say();
        }, at + (twist ? TWIST_AT.text : 0));
        waiting.current.add(t);
        at += twist ? twistMs(b.clue.text) : clueMs(b.clue.text);
      }
      seen.current = board.length;
    }
  }, [active, board.length, phase]);

  // El desenlace.
  useEffect(() => {
    if (!active || !c || !state || phase !== 'ended' || !state.result || tv) return;
    const at = state.endedAt ?? Date.now();
    if (Date.now() - at > FRESH_MS) return;
    if (!once(`mc:narr:${code}:result`)) return;
    speak(resultSpeech(c, state.result.solved, s), lang, NARRATOR, { ...VOICE_STYLE.verdict, interrupt: true });
  }, [active, phase, code, !!c]);
}
