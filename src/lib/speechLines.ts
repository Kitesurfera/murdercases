// Lo que dice el narrador, sin nada del navegador: lo usan la narración (lib/narration), las frases a grabar
// (lib/voiceLines) y el servidor de voces de los casos generados (server/tts, Fase 40).
import type { Case } from '../game/types.js';
import { fmt, type Strings } from '../i18n/strings.js';

/** La voz del narrador. */
export const NARRATOR = { narrator: true, seed: 'narrador' } as const;

/** El parte: título, lugar e introducción del caso. */
export function briefingSpeech(c: Case, _s?: Strings): string[] {
  return [`${c.title}.`, `${c.place}.`, ...c.intro];
}

/** Una pista nueva: el aviso («Nueva pista:») y la pista, por separado (cada trozo tiene su grabación). */
export function clueSpeech(text: string, s: Strings): string[] {
  const [before, after = ''] = s.voice.newClue.split('{text}');
  if (!s.voice.newClue.includes('{text}')) return [fmt(s.voice.newClue, { text })];
  return [before.trim(), text, after.trim()].filter(Boolean);
}

/** El desenlace: el sello (resuelto o no) y la historia de lo que pasó. */
export function resultSpeech(c: Case, solved: boolean, s: Strings): string[] {
  return [`${solved ? s.result.solved : s.result.failed}.`, ...c.solution.story];
}
