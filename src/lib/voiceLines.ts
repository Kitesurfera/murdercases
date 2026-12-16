// Todo lo que la app dice en voz alta en un caso escrito, con quién lo dice (Fase 39).
// Lo usan tools/voices/export.mjs (qué hay que grabar) y las pruebas (que los paquetes grabados siguen al día).
// Tiene que coincidir con lo que pasan a speak() las pantallas: el narrador (lib/narration), el «Escuchar» del
// parte (Play), las votaciones (TvVote), los interrogatorios (Minigames, TvCast) y los careos (TaskView, TvCast).
import { ROLE_IDS, type Case } from '../game/types.js';
import { fmt, type Strings } from '../i18n/strings.js';
import { briefingSpeech, clueSpeech, resultSpeech } from './speechLines.js';
import { splitStage } from './speechText.js';
import { NARRATOR_SEED, spokenText, voiceKey } from './voiceKey.js';

export interface VoiceLine {
  key: string;
  /** Quién lo dice: «narrador» o el nombre del sospechoso. */
  seed: string;
  text: string;
  /** Cómo se graba: el veredicto (desenlace, votación) más lento y grave. */
  tone?: 'verdict';
  /** Cuándo suena: el parte, las pistas, los interrogatorios o el final (Fase 40: se graba antes lo que antes se oye). */
  part?: VoicePart;
}

export type VoicePart = 'brief' | 'clue' | 'talk' | 'end';

export interface VoiceSpeaker {
  seed: string;
  narrator?: boolean;
  gender?: 'f' | 'm';
  age?: number;
}

function adder(list: VoiceLine[], part?: () => VoicePart) {
  return (seed: string, text: string, tone?: VoiceLine['tone']) => {
    const key = voiceKey(seed, text);
    const p = part?.();
    if (key && !list.some((l) => l.key === key)) list.push({ key, seed, text: spokenText(text), ...(tone ? { tone } : {}), ...(p ? { part: p } : {}) });
  };
}

/** Lo que dice un personaje: lo suyo con su voz y las acotaciones con la del narrador (como en lib/voice). */
function addSaid(add: ReturnType<typeof adder>, seed: string, text: string) {
  for (const p of splitStage(text)) add(p.aside ? NARRATOR_SEED : seed, p.text);
}

/** Frases comunes del idioma: el aviso de pista nueva, el sello del desenlace, la prueba de voz y el empate. */
export function commonVoiceLines(s: Strings): VoiceLine[] {
  const lines: VoiceLine[] = [];
  const add = adder(lines);
  for (const t of clueSpeech('{x}', s).filter((x) => x !== '{x}')) add(NARRATOR_SEED, t);
  add(NARRATOR_SEED, s.settings.voiceSample);
  for (const t of [`${s.result.solved}.`, `${s.result.failed}.`, s.vote.speechTie, s.vote.teamSpeechTie]) add(NARRATOR_SEED, t, 'verdict');
  return lines;
}

/** Frases de un caso: las del narrador y las de cada sospechoso que habla, y quién habla. */
export function caseVoiceLines(c: Case, s: Strings, parts = false): { lines: VoiceLine[]; speakers: VoiceSpeaker[]; cast: VoiceSpeaker[] } {
  const lines: VoiceLine[] = [];
  let part: VoicePart = 'brief';
  const add = adder(lines, parts ? () => part : undefined);
  for (const t of briefingSpeech(c, s)) add(NARRATOR_SEED, t);
  for (const r of ROLE_IDS) if (c.roleBriefs[r]) add(NARRATOR_SEED, `${s.roles[r]}. ${c.roleBriefs[r]}`);
  part = 'clue';
  for (const k of Object.values(c.clues)) if (!k.private) for (const t of clueSpeech(k.text, s)) add(NARRATOR_SEED, t);
  part = 'end';
  for (const solved of [true, false]) for (const t of resultSpeech(c, solved, s)) add(NARRATOR_SEED, t, 'verdict');
  for (const p of c.suspects) for (const tpl of [s.vote.speech, s.vote.teamSpeech]) add(NARRATOR_SEED, fmt(tpl, { name: p.name }), 'verdict');
  const person = (p: Case['suspects'][number]): VoiceSpeaker => ({ seed: p.name, gender: p.gender, ...(p.age ? { age: p.age } : {}) });
  const speakers: VoiceSpeaker[] = [{ seed: NARRATOR_SEED, narrator: true }];
  part = 'talk';
  for (const t of c.tasks) {
    const p = 'suspectId' in t ? c.suspects.find((x) => x.id === t.suspectId) : undefined;
    if (!p) continue;
    const said = t.kind === 'interview' ? [...t.questions.map((q) => q.reply), t.lawyer] : t.kind === 'confront' ? [t.statement, t.reply] : [];
    if (!said.length) continue;
    if (!speakers.some((x) => x.seed === p.name)) speakers.push(person(p));
    for (const x of said) addSaid(add, p.name, x);
  }
  // Todos los sospechosos (también los que no hablan): el reparto no repite voz dentro de un caso.
  return { lines, speakers, cast: c.suspects.map(person) };
}
