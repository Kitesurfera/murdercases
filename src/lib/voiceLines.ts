// Todo lo que la app dice en voz alta en un caso escrito, con quién lo dice (Fase 39).
// Lo usan tools/voices/export.mjs (qué hay que grabar) y las pruebas (que los paquetes grabados siguen al día).
// Tiene que coincidir con lo que pasan a speak() las pantallas: el narrador (lib/narration), el «Escuchar» del
// parte (Play), las votaciones (TvVote), los interrogatorios (Minigames, TvCast) y los careos (TaskView, TvCast).
import { ROLE_IDS, type Case } from '../game/types';
import { fmt, type Strings } from '../i18n/strings';
import { briefingSpeech, clueSpeech, resultSpeech } from './narration';
import { NARRATOR_SEED, spokenText, voiceKey } from './voiceKey';

export interface VoiceLine {
  key: string;
  /** Quién lo dice: «narrador» o el nombre del sospechoso. */
  seed: string;
  text: string;
}

export interface VoiceSpeaker {
  seed: string;
  narrator?: boolean;
  gender?: 'f' | 'm';
  age?: number;
}

function adder(list: VoiceLine[]) {
  return (seed: string, text: string) => {
    const key = voiceKey(seed, text);
    if (key && !list.some((l) => l.key === key)) list.push({ key, seed, text: spokenText(text) });
  };
}

/** Frases comunes del idioma: el aviso de pista nueva, el sello del desenlace, la prueba de voz y el empate. */
export function commonVoiceLines(s: Strings): VoiceLine[] {
  const lines: VoiceLine[] = [];
  const add = adder(lines);
  for (const t of clueSpeech('{x}', s).filter((x) => x !== '{x}')) add(NARRATOR_SEED, t);
  for (const t of [`${s.result.solved}.`, `${s.result.failed}.`, s.settings.voiceSample, s.vote.speechTie, s.vote.teamSpeechTie]) add(NARRATOR_SEED, t);
  return lines;
}

/** Frases de un caso: las del narrador y las de cada sospechoso que habla, y quién habla. */
export function caseVoiceLines(c: Case, s: Strings): { lines: VoiceLine[]; speakers: VoiceSpeaker[]; cast: VoiceSpeaker[] } {
  const lines: VoiceLine[] = [];
  const add = adder(lines);
  for (const t of briefingSpeech(c, s)) add(NARRATOR_SEED, t);
  for (const r of ROLE_IDS) if (c.roleBriefs[r]) add(NARRATOR_SEED, `${s.roles[r]}. ${c.roleBriefs[r]}`);
  for (const k of Object.values(c.clues)) if (!k.private) for (const t of clueSpeech(k.text, s)) add(NARRATOR_SEED, t);
  for (const solved of [true, false]) for (const t of resultSpeech(c, solved, s)) add(NARRATOR_SEED, t);
  for (const p of c.suspects) for (const tpl of [s.vote.speech, s.vote.teamSpeech]) add(NARRATOR_SEED, fmt(tpl, { name: p.name }));
  const person = (p: Case['suspects'][number]): VoiceSpeaker => ({ seed: p.name, gender: p.gender, ...(p.age ? { age: p.age } : {}) });
  const speakers: VoiceSpeaker[] = [{ seed: NARRATOR_SEED, narrator: true }];
  for (const t of c.tasks) {
    const p = 'suspectId' in t ? c.suspects.find((x) => x.id === t.suspectId) : undefined;
    if (!p) continue;
    const said = t.kind === 'interview' ? [...t.questions.map((q) => q.reply), t.lawyer] : t.kind === 'confront' ? [t.statement, t.reply] : [];
    if (!said.length) continue;
    if (!speakers.some((x) => x.seed === p.name)) speakers.push(person(p));
    for (const x of said) add(p.name, x);
  }
  // Todos los sospechosos (también los que no hablan): el reparto no repite voz dentro de un caso.
  return { lines, speakers, cast: c.suspects.map(person) };
}
