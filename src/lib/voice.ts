// Narración por voz. Dos fuentes, frase a frase:
// - Grabaciones (Fase 39, lib/voicePack): las frases de los casos escritos, grabadas con voces neuronales. Suenan
//   por Web Audio (en iPhone también con el interruptor de silencio, como el ambiente).
// - La voz del aparato (Web Speech API, speechSynthesis) para todo lo demás: casos generados, frases sin grabar o
//   si se quitan las «Voces realistas» en Ajustes.
//
// Voz del aparato:
// - Cada personaje tiene su voz: entre las voces del idioma se elige una de su sexo (cuando el nombre de la
//   voz lo dice) con una semilla estable, y se le da un tono y una velocidad propios. Así el mismo sospechoso
//   suena igual en todos los móviles.
// - El narrador (tele, o el móvil que haga de narrador) usa una voz grave y algo más lenta.
// - Chrome corta las frases de más de unos 15 s: el texto se trocea por frases y se encola.
//
// Interpretación y ambiente (Fase 39B, lib/voiceFx): los nervios del interrogatorio, la sala, la cinta del careo
// y el tono del veredicto. Las acotaciones de una réplica («…se lo juro.» Se sube el cuello…) las dice el narrador.
// - iPhone: la voz solo arranca después de un toque (se «despierta» con una frase muda en el primer gesto) y,
//   a diferencia de Web Audio, el interruptor de silencio la apaga: no hay forma web de saltárselo.
import type { Lang } from '../game/types';
import { audio, audioPrefs } from './sfx';
import { clipBuffer, findClip, type Clip } from './voicePack';
import { cleanForSpeech, splitStage } from './speechText';
import { audioTrack, sampleTrack, textTrack, TextMouth, type Mouth, type MouthTrack } from './lipsync';
import { ttsTone, voiceChain, type VoiceChain, type VoiceFx, type VoiceSpace } from './voiceFx';
import { NARRATOR_SEED } from './voiceKey';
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

import { splitForSpeech } from './speechText';
export { cleanForSpeech, splitForSpeech } from './speechText';

// ---------------------------------------------------------------- En el navegador

function synth(): SpeechSynthesis | null {
  return typeof window !== 'undefined' && 'speechSynthesis' in window && typeof SpeechSynthesisUtterance !== 'undefined' ? window.speechSynthesis : null;
}

function webAudio(): boolean {
  return typeof window !== 'undefined' && !!(window.AudioContext ?? (window as any).webkitAudioContext);
}

export function speechSupported(): boolean {
  return !!synth();
}

/** ¿Puede hablar este aparato? (voz del sistema o, al menos, las grabaciones por Web Audio). */
export function voiceSupported(): boolean {
  return !!synth() || webAudio();
}

/** ¿Suenan las voces en este aparato? (sonido general y preferencia de voz). */
export function voiceOn(): boolean {
  return voiceSupported() && local.get().profile.sound && audioPrefs().voice;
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

/** Alguien empieza o deja de hablar (fase 41: la cara del sospechoso reacciona cuando suena su voz). */
export interface SpeechEvent {
  /** La semilla de la voz (el nombre del personaje) o la del narrador. */
  seed: string;
  on: boolean;
  via: 'clip' | 'tts';
  text: string;
  /** Fase 41B: la boca en este instante (de la grabación que suena o, con la voz del aparato, del texto). */
  mouth?: () => Mouth;
}
const speechListeners = new Set<(e: SpeechEvent) => void>();
export function onSpeech(l: (e: SpeechEvent) => void) {
  speechListeners.add(l);
  return () => void speechListeners.delete(l);
}
/** Letras por segundo de la voz del aparato a velocidad 1 (para la boca, que luego ajustan los avisos de palabra). */
const TTS_CPS = 14;
/** Cuánto se adelantan los labios al sonido (s). */
const LIPS_AHEAD = 0.06;
const nowS = () => (typeof performance !== 'undefined' ? performance.now() : Date.now()) / 1000;
function outputLatency(ctx: AudioContext): number {
  const c = ctx as AudioContext & { outputLatency?: number };
  return c.outputLatency || c.baseLatency || 0;
}
// La boca de cada grabación se calcula una vez (al sonar por primera vez) y se guarda con el audio.
const mouths = new WeakMap<AudioBuffer, MouthTrack>();
function clipMouth(buf: AudioBuffer): MouthTrack {
  let t = mouths.get(buf);
  if (!t) {
    t = audioTrack(buf.getChannelData(0), buf.sampleRate);
    mouths.set(buf, t);
  }
  return t;
}

function emitSpeech(e: SpeechEvent) {
  speechListeners.forEach((l) => {
    try {
      l(e);
    } catch {
      /* una cara que falla no para la voz */
    }
  });
}

export interface SpeakOptions {
  /** Corta lo que se esté diciendo (interrogatorios). Por defecto se encola (narrador). Con 'narrator', solo si lo que
   *  suena es el narrador: a un sospechoso no se le pisa. */
  interrupt?: boolean | 'narrator';
  /** Habla aunque la voz esté apagada en Ajustes (botón «Escuchar», prueba de voz). */
  force?: boolean;
  /** Nervios del sospechoso (0–100, el medidor del interrogatorio): la voz se acelera y tiembla. */
  nerves?: number;
  /** Dónde suena: la sala de interrogatorios o la cinta de la declaración del careo. */
  space?: VoiceSpace;
  /** El veredicto (desenlace y votación): el narrador más lento y grave. */
  tone?: 'verdict';
}

/** Lo que cambia la voz en `speak()`. */
export type VoiceStyle = Pick<SpeakOptions, 'nerves' | 'space' | 'tone'>;

const NARRATOR_SPEC: VoiceSpec = { narrator: true, seed: NARRATOR_SEED };

/** Cómo suena cada momento de la partida. */
export const VOICE_STYLE = {
  /** El interrogatorio: en la sala, con los nervios del medidor. */
  interview: (nerves: number): VoiceStyle => ({ space: 'room', nerves }),
  /** La declaración del careo: una grabación en cinta. */
  statement: { space: 'tape' } as VoiceStyle,
  /** La réplica del careo al presentarle la prueba: en la sala, pillado. */
  caught: { space: 'room', nerves: 72 } as VoiceStyle,
  /** El desenlace y la votación. */
  verdict: { tone: 'verdict' } as VoiceStyle,
};

// ---------------------------------------------------------------- Cola de frases

/** Una frase: su grabación (si la hay) o la voz del aparato. */
interface Job {
  text: string;
  clip: Clip | null;
  lang: Lang;
  spec: VoiceSpec;
  fx: VoiceFx;
  line: LineState;
}

/** Lo que se dijo de una vez con `say()`: avisa de cuándo empieza a oírse y de cuándo acaba. */
export interface Line {
  /** true cuando empieza a sonar; false si se corta antes. */
  started: Promise<boolean>;
  /** true cuando se ha dicho entero; false si se corta. */
  done: Promise<boolean>;
  /** Se calla (solo esta: lo demás sigue en la cola). */
  stop(): void;
}
class LineState implements Line {
  left = 0;
  private start!: (ok: boolean) => void;
  private end!: (ok: boolean) => void;
  started = new Promise<boolean>((res) => (this.start = res));
  done = new Promise<boolean>((res) => (this.end = res));
  over = false;
  begin() {
    this.start(true);
  }
  said() {
    if (--this.left <= 0) this.finish(true);
  }
  finish(ok: boolean) {
    this.over = true;
    this.start(ok);
    this.end(ok);
  }
  stop() {
    if (this.over) return;
    if (current?.line === this) {
      // Lo que otros tengan en la cola se sigue diciendo.
      const rest = queue.filter((j) => j.line !== this);
      queue.length = 0;
      stopSpeaking();
      queue.push(...rest);
      setPending(rest.length);
    } else {
      const mine = queue.filter((j) => j.line === this).length;
      const rest = queue.filter((j) => j.line !== this);
      queue.length = 0;
      queue.push(...rest);
      setPending(pending - mine);
    }
    this.finish(false);
  }
}

/** Lo que ha sonado (para las pruebas: window.__voice). */
export interface VoiceLogEntry {
  via: 'clip' | 'tts';
  text: string;
  key?: string;
  /** Quién lo dice (la semilla de su voz). */
  seed?: string;
  fx?: VoiceFx;
}
const log: VoiceLogEntry[] = [];
if (typeof window !== 'undefined') (window as any).__voice = { log, now: () => (source ? current?.text : undefined) };

const queue: Job[] = [];
let busy = false;
let current: Job | null = null;
// Cada «interrupt» abre una generación nueva: lo que estaba en marcha deja de contar.
let generation = 0;
let source: { node: AudioBufferSourceNode; chain: VoiceChain } | null = null;
// Se cumple al cortar: lo que se estaba esperando (descarga, final de una frase) deja de esperar.
let abortNow: () => void = () => {};
let aborted: Promise<false> = newAbort();
function newAbort(): Promise<false> {
  return new Promise<false>((res) => (abortNow = () => res(false)));
}

function realVoices(): boolean {
  return audioPrefs().realVoice;
}

/** Dice un texto con la voz de un personaje (o del narrador). Devuelve si hay algo que decir. */
export function speak(text: string | string[], lang: Lang, spec: VoiceSpec, opts: SpeakOptions = {}): boolean {
  return !!say(text, lang, spec, opts);
}

/** Como `speak`, y devuelve la frase para seguirla (o null si no hay nada que decir). */
export function say(text: string | string[], lang: Lang, spec: VoiceSpec, opts: SpeakOptions = {}): Line | null {
  if (!opts.force && !voiceOn()) return null;
  const line = new LineState();
  const real = realVoices() && webAudio();
  const fx: VoiceFx = {};
  if (opts.nerves !== undefined) fx.nerves = opts.nerves;
  if (opts.space) fx.space = opts.space;
  if (opts.tone) fx.tone = opts.tone;
  const job = (t: string, who: VoiceSpec, f: VoiceFx): Job => ({ text: t, clip: real ? findClip(who.narrator ? NARRATOR_SEED : who.seed, t) : null, lang, spec: who, fx: f, line });
  const jobs: Job[] = (Array.isArray(text) ? text : [text])
    .filter((t) => cleanForSpeech(t))
    // Un personaje no lee sus acotaciones: las dice el narrador, fuera de la sala.
    .flatMap((t) => (spec.narrator ? [job(t, spec, fx)] : splitStage(t).map((p) => (p.aside ? job(p.text, NARRATOR_SPEC, { aside: true }) : job(p.text, spec, fx)))));
  // Sin voz del sistema solo se puede decir lo grabado.
  const usable = synth() ? jobs : jobs.filter((j) => j.clip);
  if (!usable.length) return null;
  if (opts.interrupt === true || (opts.interrupt && current?.spec.narrator)) stopSpeaking();
  line.left = usable.length;
  queue.push(...usable);
  setPending(pending + usable.length);
  if (!busy) void run();
  return line;
}

/** ¿Puede sonar ya la voz? Los navegadores no dejan hasta que alguien toca la página (salvo en modo quiosco). */
export function voiceAwake(): boolean {
  return (navigator as Navigator & { userActivation?: { hasBeenActive: boolean } }).userActivation?.hasBeenActive !== false || audio()?.state === 'running';
}

// A qué ritmo lee de verdad la voz del aparato (letras por segundo a velocidad 1), según va hablando.
const pace = new Map<Lang, number>();

/** Lo que tardará en decirse un texto (ms). Con grabación, lo que dura (y la deja lista para sonar); si no, a ojo. */
export async function speechMs(text: string | string[], lang: Lang, spec: VoiceSpec, style: VoiceStyle = {}): Promise<{ ms: number; exact: boolean }> {
  let ms = 0;
  let exact = true;
  for (const t of Array.isArray(text) ? text : [text]) {
    const clip = realVoices() && webAudio() ? findClip(spec.narrator ? NARRATOR_SEED : spec.seed, t) : null;
    const buf = clip && (await clipBuffer(clip));
    if (buf) ms += buf.duration * 1000;
    else {
      exact = false;
      ms += guessMs(t, lang, spec, style);
    }
  }
  return { ms, exact };
}

/** A ojo: por lo largo que es, al ritmo de esa voz. */
export function guessMs(text: string, lang: Lang, spec: VoiceSpec, style: VoiceStyle = {}): number {
  const rate = ttsTone(pickVoice(voices(), lang, spec), { nerves: style.nerves, tone: style.tone }).rate;
  return 250 + (cleanForSpeech(text).length / ((pace.get(lang) ?? TTS_CPS) * rate)) * 1000;
}

async function run() {
  busy = true;
  while (queue.length) {
    const gen = generation;
    const job = queue.shift()!;
    current = job;
    const stop = aborted;
    const played = job.clip ? await Promise.race([playClip(job, gen), stop]) : false;
    if (gen !== generation) continue;
    if (!played) await Promise.race([sayTts(job, gen), stop]);
    if (gen !== generation) continue;
    current = null;
    setPending(pending - 1);
    job.line.said();
  }
  busy = false;
}

/** Suena la grabación. false si no se pudo (sin paquete a tiempo, sin audio): entonces habla el aparato. */
async function playClip(job: Job, gen: number): Promise<boolean> {
  const clip = job.clip!;
  const buf = await clipBuffer(clip);
  const ctx = audio();
  if (!buf || !ctx || gen !== generation) return false;
  if (ctx.state !== 'running') {
    await ctx.resume().catch(() => {});
    if ((ctx.state as string) !== 'running' || gen !== generation) return false;
  }
  log.push({ via: 'clip', text: job.text, key: clip.key, seed: job.spec.narrator ? NARRATOR_SEED : job.spec.seed, fx: job.fx });
  if (log.length > 60) log.shift();
  return new Promise<boolean>((res) => {
    const node = ctx.createBufferSource();
    node.buffer = buf;
    const chain = voiceChain(ctx, node, job.fx);
    const me = { node, chain };
    const seed = job.spec.narrator ? NARRATOR_SEED : job.spec.seed;
    let done = false;
    const end = () => {
      if (done) return;
      done = true;
      emitSpeech({ seed, on: false, via: 'clip', text: job.text });
      if (source === me) source = null;
      // La cola de la sala (o el soplido de la cinta) se apaga sola; luego se desconecta.
      setTimeout(() => chain.dispose(), chain.tail * 1000 + 300);
      res(true);
    };
    node.onended = end;
    source = me;
    const t0 = ctx.currentTime;
    chain.start(t0);
    job.line.begin();
    const track = clipMouth(buf);
    emitSpeech({
      seed,
      on: true,
      via: 'clip',
      text: job.text,
      // El segundo de la grabación que se oye ahora (lo que tarda el audio en salir, descontado), un pelín por delante:
      // los labios se adelantan al sonido.
      mouth: () => sampleTrack(track, (ctx.currentTime - outputLatency(ctx) - t0 - chain.lead) * chain.rate + LIPS_AHEAD),
    });
    // Por si «ended» no llega (pestaña en segundo plano): se sigue al acabar la duración.
    setTimeout(end, (chain.lead + buf.duration / chain.rate) * 1000 + 1500);
  });
}

/** La voz del aparato: la frase troceada (Chrome corta las de más de ~15 s), espera a que acabe. */
function sayTts(job: Job, gen: number): Promise<void> {
  const s = synth();
  const parts = splitForSpeech(job.text);
  if (!s || !parts.length) return Promise.resolve();
  log.push({ via: 'tts', text: job.text, seed: job.spec.narrator ? NARRATOR_SEED : job.spec.seed, fx: job.fx });
  if (log.length > 60) log.shift();
  const pick = pickVoice(voices(), job.lang, job.spec);
  const tone = ttsTone(pick, job.fx);
  const seed = job.spec.narrator ? NARRATOR_SEED : job.spec.seed;
  // La boca sale del texto, al ritmo de la voz, y se pone en hora con cada aviso de palabra.
  const offsets: number[] = [];
  parts.reduce((at, p) => (offsets.push(at), at + p.length + 1), 0);
  const words = textTrack(parts.join(' '), TTS_CPS * tone.rate);
  const began = nowS();
  const lips = new TextMouth(words.track, words.charTimes, began);
  job.line.begin();
  return new Promise<void>((resolve) => {
    let finished = false;
    const res = () => {
      if (finished) return;
      finished = true;
      emitSpeech({ seed, on: false, via: 'tts', text: job.text });
      resolve();
    };
    emitSpeech({ seed, on: true, via: 'tts', text: job.text, mouth: () => lips.at(nowS()) });
    let left = parts.length;
    for (const [i, p] of parts.entries()) {
      const u = new SpeechSynthesisUtterance(p);
      u.onstart = () => lips.boundary(offsets[i], nowS());
      u.onboundary = (e) => lips.boundary(offsets[i] + e.charIndex, nowS());
      u.lang = pick.lang;
      if (pick.voice) u.voice = pick.voice;
      u.pitch = tone.pitch;
      u.rate = tone.rate;
      u.volume = tone.volume;
      let done = false;
      const end = () => {
        if (done) return;
        done = true;
        if (--left === 0 || gen !== generation) {
          // Con una frase larga dicha entera, se aprende su ritmo.
          const cps = job.text.length / Math.max(0.1, nowS() - began) / tone.rate;
          if (gen === generation && job.text.length > 60 && cps > 6 && cps < 30) pace.set(job.lang, (pace.get(job.lang) ?? cps) * 0.5 + cps * 0.5);
          res();
        }
      };
      u.onend = end;
      u.onerror = end;
      s.speak(u);
    }
    // Safari a veces se queda en pausa tras volver de segundo plano.
    if (s.paused) s.resume();
    // Hay navegadores que no avisan del final: como mucho, lo que tardaría a 8 caracteres por segundo.
    setTimeout(res, 3000 + (job.text.length / 8) * 1000);
  });
}

export function stopSpeaking() {
  generation++;
  abortNow();
  aborted = newAbort();
  const cut = new Set(queue.map((j) => j.line));
  if (current) cut.add(current.line);
  current = null;
  queue.length = 0;
  const playing = source;
  source = null;
  try {
    playing?.node.stop();
  } catch {
    /* ya parado */
  }
  playing?.chain.dispose();
  synth()?.cancel();
  setPending(0);
  cut.forEach((l) => l.finish(false));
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
  if (s) {
    s.getVoices();
    s.addEventListener?.('voiceschanged', () => voices());
    const kick = () => {
      unlockSpeechNow();
      for (const ev of ['pointerdown', 'touchend', 'keydown'] as const) window.removeEventListener(ev, kick, true);
    };
    for (const ev of ['pointerdown', 'touchend', 'keydown'] as const) window.addEventListener(ev, kick, { capture: true, passive: true });
  }
  // Al irse a segundo plano se calla: al volver no seguiría donde iba.
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') stopSpeaking();
  });
}
