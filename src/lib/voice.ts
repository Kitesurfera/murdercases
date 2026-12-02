// Narración por voz con la Web Speech API (speechSynthesis): sin archivos, sin servidor y sin conexión.
//
// - Cada personaje tiene su voz: entre las voces del idioma se elige una de su sexo (cuando el nombre de la
//   voz lo dice) con una semilla estable, y se le da un tono y una velocidad propios. Así el mismo sospechoso
//   suena igual en todos los móviles.
// - El narrador (tele, o el móvil que haga de narrador) usa una voz grave y algo más lenta.
// - Chrome corta las frases de más de unos 15 s: el texto se trocea por frases y se encola.
// - iPhone: la voz solo arranca después de un toque (se «despierta» con una frase muda en el primer gesto) y,
//   a diferencia de Web Audio, el interruptor de silencio la apaga: no hay forma web de saltárselo.
import type { Lang } from '../game/types';
import { audioPrefs } from './sfx';
import { local } from './storage';

/** Lo que usamos de SpeechSynthesisVoice (para poder probarlo sin navegador). */
export interface VoiceLike {
  name: string;
  lang: string;
  default?: boolean;
  localService?: boolean;
}

export interface VoiceSpec {
  gender?: 'f' | 'm';
  /** Semilla estable del personaje (su nombre): misma voz en todos los móviles. */
  seed: string;
  narrator?: boolean;
}

export interface VoicePick<V extends VoiceLike = VoiceLike> {
  voice: V | null;
  pitch: number;
  rate: number;
  lang: string;
}

/** Variante regional preferida de cada idioma (los textos de portugués e inglés son europeos). */
export const SPEECH_LANG: Record<Lang, string> = { es: 'es-ES', en: 'en-GB', fr: 'fr-FR', pt: 'pt-PT', it: 'it-IT', de: 'de-DE' };

// Nombres de voces conocidas (Apple, Google, Microsoft, Android) por sexo. La API no dice el sexo de la voz.
const FEMALE = new Set(
  'monica paulina marisol soledad angelica isabela samantha karen moira tessa fiona veena victoria allison ava susan serena kate amelie audrey aurelie marie joana luciana catarina fernanda alice federica paola elsa anna petra helena sabina laura zira hazel hedda katja elvira dalia denise francisca raquel isabella elena lucia conchita penelope ines vitoria celine lea vicki marlene bianca carla giorgia jenny aria sonia libby emma amy salli joanna kendra kimberly ivy nicole raveena mia chantal julie hortense heloise eloise sylvie brigitte yvonne gisela leonie katharina seraphina amala ximena abril estrella irene vera zoe female mujer femme frau donna'.split(' '),
);
const MALE = new Set(
  'jorge diego juan carlos enrique pablo alvaro raul daniel alex fred tom aaron arthur gordon oliver rishi thomas nicolas henri paul luca cosimo markus yannick martin stefan conrad hans rui duarte felipe cristiano giorgio mathieu guy ryan brian matthew joey justin george mark david james andrew eddy reed rocko grandpa jacques claude remy antoine florian killian christoph ralf bernd jonas kasper alessio diego benigno gerardo jose antonio arnau dario saul tristan male hombre homme mann uomo'.split(' '),
);

function words(name: string): string[] {
  return name
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .split(/[^a-z]+/)
    .filter(Boolean);
}

/** Sexo de una voz por su nombre, si se conoce. */
export function voiceGender(name: string): 'f' | 'm' | undefined {
  const w = words(name);
  // «Google UK English Male»: la última palabra manda sobre un nombre propio suelto.
  if (w.includes('female')) return 'f';
  if (w.includes('male')) return 'm';
  if (w.some((x) => FEMALE.has(x))) return 'f';
  if (w.some((x) => MALE.has(x))) return 'm';
  return undefined;
}

function hash(s: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h;
}

/** Voz, tono y velocidad de un personaje. Determinista: depende solo de las voces, el idioma y la semilla. */
export function pickVoice<V extends VoiceLike>(voices: readonly V[], lang: Lang, spec: VoiceSpec): VoicePick<V> {
  const want = SPEECH_LANG[lang];
  const base = lang.toLowerCase();
  const of = (v: V) => v.lang.replace('_', '-').toLowerCase();
  const all = voices.filter((v) => of(v).split('-')[0] === base);
  // Primero la variante regional del texto (es-ES, pt-PT…); si no hay, cualquiera del idioma.
  const regional = all.filter((v) => of(v) === want.toLowerCase());
  const pool = regional.length ? regional : all;
  const h = hash(`${spec.narrator ? 'narrador' : 'voz'}:${spec.seed}`);
  // Variación propia del personaje: ±0,1 de tono y ±0,06 de velocidad.
  const jitterP = ((h % 21) - 10) / 100;
  const jitterR = (((h >>> 8) % 13) - 6) / 100;
  // Las voces locales suenan antes y sin red; las de red (Google) solo si no hay otras.
  const locals = pool.filter((v) => v.localService !== false);
  const usable = locals.length ? locals : pool;
  const gender = spec.gender ?? (spec.narrator ? 'm' : undefined);
  const same = gender ? usable.filter((v) => voiceGender(v.name) === gender) : [];
  const unknown = usable.filter((v) => !voiceGender(v.name));
  const list = !gender ? usable : same.length ? same : unknown.length ? unknown : usable;
  const voice = list.length ? list[h % list.length] : null;
  let pitch = 1 + jitterP;
  let rate = 1 + jitterR;
  // Sin voz de su sexo: se corrige con el tono (un hombre con voz de mujer, más grave; y al revés).
  if (gender && voice && !same.length) pitch += gender === 'm' ? -0.25 : 0.2;
  if (spec.narrator) {
    pitch = Math.min(pitch, 0.95);
    rate = 0.94;
  }
  const r2 = (n: number) => Math.round(n * 100) / 100;
  return { voice, pitch: r2(Math.max(0.5, Math.min(1.6, pitch))), rate: r2(Math.max(0.8, Math.min(1.15, rate))), lang: voice?.lang ?? want };
}

/** Texto apto para leer en voz alta: sin emojis, comillas ni separadores visuales. */
export function cleanForSpeech(text: string): string {
  return text
    .replace(/\p{Extended_Pictographic}|️|‍/gu, '')
    .replace(/\s+·\s+/g, '. ')
    .replace(/\s+[—–]\s+/g, ', ')
    .replace(/[«»“”„"]/g, '')
    .replace(/(^|[\s(])[‘‚']|[‘’'](?=[\s).,;:!?]|$)/g, '$1')
    .replace(/…/g, '...')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Trocea en frases (y las muy largas, por comas) de como mucho `max` caracteres. */
export function splitForSpeech(text: string, max = 200): string[] {
  const clean = cleanForSpeech(text);
  if (!clean) return [];
  const sentences = clean.match(/[^.!?…]+(?:[.!?…]+|$)/g)?.map((x) => x.trim()).filter(Boolean) ?? [clean];
  const out: string[] = [];
  const push = (piece: string) => {
    const last = out[out.length - 1];
    if (last && last.length + 1 + piece.length <= max) out[out.length - 1] = `${last} ${piece}`;
    else out.push(piece);
  };
  for (const sen of sentences) {
    if (sen.length <= max) {
      push(sen);
      continue;
    }
    let cur = '';
    for (const part of sen.split(/(?<=[,;:])\s+/)) {
      if (cur && cur.length + 1 + part.length > max) {
        out.push(cur);
        cur = part;
      } else cur = cur ? `${cur} ${part}` : part;
    }
    if (cur) out.push(cur);
  }
  return out;
}

// ---------------------------------------------------------------- En el navegador

function synth(): SpeechSynthesis | null {
  return typeof window !== 'undefined' && 'speechSynthesis' in window && typeof SpeechSynthesisUtterance !== 'undefined' ? window.speechSynthesis : null;
}

export function speechSupported(): boolean {
  return !!synth();
}

/** ¿Suenan las voces en este aparato? (sonido general y preferencia de voz). */
export function voiceOn(): boolean {
  return !!synth() && local.get().profile.sound && audioPrefs().voice;
}

let voiceCache: SpeechSynthesisVoice[] = [];
function voices(): SpeechSynthesisVoice[] {
  const s = synth();
  if (!s) return [];
  const v = s.getVoices();
  if (v.length) voiceCache = v;
  return voiceCache;
}

/** Hay alguna voz instalada para el idioma (Chrome las carga tarde: puede ser false al principio). */
export function hasVoiceFor(lang: Lang): boolean {
  return voices().some((v) => v.lang.toLowerCase().startsWith(lang));
}

// Cuántas frases quedan por decir: sirve para bajar el ambiente mientras se habla.
let pending = 0;
const speakingListeners = new Set<(on: boolean) => void>();
export function onSpeaking(l: (on: boolean) => void) {
  speakingListeners.add(l);
  return () => void speakingListeners.delete(l);
}
function setPending(n: number) {
  const was = pending > 0;
  pending = Math.max(0, n);
  if (was !== pending > 0) speakingListeners.forEach((l) => l(pending > 0));
}

export interface SpeakOptions {
  /** Corta lo que se esté diciendo (interrogatorios). Por defecto se encola (narrador). */
  interrupt?: boolean;
  /** Habla aunque la voz esté apagada en Ajustes (botón «Escuchar», prueba de voz). */
  force?: boolean;
}

/** Dice un texto con la voz de un personaje (o del narrador). Devuelve si hay algo que decir. */
export function speak(text: string | string[], lang: Lang, spec: VoiceSpec, opts: SpeakOptions = {}): boolean {
  const s = synth();
  if (!s || (!opts.force && !voiceOn())) return false;
  const parts = (Array.isArray(text) ? text : [text]).flatMap((t) => splitForSpeech(t));
  if (!parts.length) return false;
  if (opts.interrupt) stopSpeaking();
  const pick = pickVoice(voices(), lang, spec);
  for (const p of parts) {
    const u = new SpeechSynthesisUtterance(p);
    u.lang = pick.lang;
    if (pick.voice) u.voice = pick.voice;
    u.pitch = pick.pitch;
    u.rate = pick.rate;
    let done = false;
    const end = () => {
      if (done) return;
      done = true;
      setPending(pending - 1);
    };
    u.onend = end;
    u.onerror = end;
    setPending(pending + 1);
    s.speak(u);
  }
  // Safari a veces se queda en pausa tras volver de segundo plano.
  if (s.paused) s.resume();
  return true;
}

export function stopSpeaking() {
  const s = synth();
  if (!s) return;
  s.cancel();
  setPending(0);
}

let unlocked = false;
/** Frase muda dentro de un gesto: a partir de ahí, iPhone (y Chrome) dejan hablar sin tocar. */
export function unlockSpeechNow() {
  const s = synth();
  if (!s || unlocked) return;
  unlocked = true;
  try {
    const u = new SpeechSynthesisUtterance(' ');
    u.volume = 0;
    s.speak(u);
  } catch {
    /* nada */
  }
}

/** iPhone: la primera frase tiene que salir de un toque. Se dice una frase muda en el primer gesto. */
export function installSpeechUnlock() {
  const s = synth();
  if (!s) return;
  s.getVoices();
  s.addEventListener?.('voiceschanged', () => voices());
  const kick = () => {
    unlockSpeechNow();
    for (const ev of ['pointerdown', 'touchend', 'keydown'] as const) window.removeEventListener(ev, kick, true);
  };
  for (const ev of ['pointerdown', 'touchend', 'keydown'] as const) window.addEventListener(ev, kick, { capture: true, passive: true });
  // Al irse a segundo plano se calla: al volver no seguiría donde iba.
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') stopSpeaking();
  });
}
