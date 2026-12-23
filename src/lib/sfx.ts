// Sonido de la app: efectos (grabados con instrumentos de verdad, ver tools/music/sfx.py, o sintetizados) y ambiente.
//
// iPhone (Safari y app en la pantalla de inicio), lo que hacemos y por qué:
// - Web Audio solo suena tras un gesto: el contexto se crea y se reanuda en cada toque.
// - Por defecto iOS trata Web Audio como sonido «ambiente» y lo silencia con el interruptor de silencio.
//   Con `navigator.audioSession.type = 'playback'` (Safari 16.4+) suena igual que un vídeo. En iOS más
//   antiguos, un <audio> silencioso en bucle pasa el audio al canal multimedia (el truco de unmute-ios-audio).
// - Al volver de segundo plano (sobre todo en la app de la pantalla de inicio) el contexto puede quedarse
//   «interrupted» o mudo: se reanuda al volver y, si no responde, se rehace en el siguiente toque.
// - Safari no vibra (no hay navigator.vibrate): ver `haptic()` en Kit.
import { useEffect, useState } from 'react';
import { local } from './storage';
import { SFX_SAMPLES } from './sfxSamples';

/** `solved` y `wrong`: el caso resuelto y la acusación equivocada. */
export type Sfx = 'tap' | 'type' | 'success' | 'error' | 'clue' | 'unlock' | 'stamp' | 'siren' | 'shutter' | 'solved' | 'wrong' | 'twist';

// ---------- Preferencias de audio de este aparato (no viajan con la cuenta: la tele no es el móvil) ----------

export interface AudioPrefs {
  /** Ambiente sonoro del caso (lluvia, mar, tren…). */
  ambient: boolean;
  /** iPhone: sonar aunque el interruptor de silencio esté puesto. */
  ignoreMute: boolean;
  /** Voces: los sospechosos hablan en los interrogatorios y la tele narra (ver lib/voice). */
  voice: boolean;
  /** Este móvil hace de narrador (para jugar sin tele). */
  narrator: boolean;
  /** Música policiaca mientras se juega (ver lib/music). */
  music: boolean;
  /** Voces realistas: las grabaciones de los casos escritos en vez de la voz del aparato (ver lib/voicePack). */
  realVoice: boolean;
}
const PREFS_KEY = 'mc:audio';
const prefListeners = new Set<() => void>();
let prefs: AudioPrefs = loadPrefs();

function loadPrefs(): AudioPrefs {
  try {
    const p = JSON.parse(localStorage.getItem(PREFS_KEY) ?? '{}') as Partial<AudioPrefs>;
    return { ambient: p.ambient !== false, ignoreMute: p.ignoreMute !== false, voice: p.voice !== false, narrator: p.narrator === true, music: p.music !== false, realVoice: p.realVoice !== false };
  } catch {
    return { ambient: true, ignoreMute: true, voice: true, narrator: false, music: true, realVoice: true };
  }
}

export function audioPrefs(): AudioPrefs {
  return prefs;
}

export function setAudioPrefs(p: Partial<AudioPrefs>) {
  prefs = { ...prefs, ...p };
  try {
    localStorage.setItem(PREFS_KEY, JSON.stringify(prefs));
  } catch {
    /* nada */
  }
  applySession();
  prefListeners.forEach((l) => l());
}

export function useAudioPrefs(): AudioPrefs {
  const [, bump] = useState(0);
  useEffect(() => {
    const l = () => bump((n) => n + 1);
    prefListeners.add(l);
    return () => void prefListeners.delete(l);
  }, []);
  return prefs;
}

export const isIOS = typeof navigator !== 'undefined' && (/iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1));

// ---------- Contexto de audio ----------

let ctx: AudioContext | null = null;
let master: GainNode | null = null;
const rebuildListeners = new Set<() => void>();

/** El contexto compartido (efectos y ambiente). Se crea al primer uso; null si el navegador no tiene Web Audio. */
export function audio(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (!ctx) {
    const C = window.AudioContext ?? (window as any).webkitAudioContext;
    if (!C) return null;
    ctx = new C();
    master = ctx.createGain();
    master.gain.value = 0.28;
    master.connect(ctx.destination);
  }
  if (ctx.state !== 'running' && document.visibilityState === 'visible') ctx.resume().catch(() => {});
  return ctx;
}

/** Avisa cuando el contexto se ha rehecho (el ambiente vuelve a montar sus capas). */
export function onAudioRebuild(l: () => void) {
  rebuildListeners.add(l);
  return () => void rebuildListeners.delete(l);
}

function rebuild() {
  const old = ctx;
  ctx = null;
  master = null;
  old?.close().catch(() => {});
  audio();
  rebuildListeners.forEach((l) => l());
}

/** Estado del audio, para la prueba de sonido de Ajustes. */
export function audioState(): string {
  return ctx?.state ?? 'none';
}

// iOS: sesión «playback» para saltarse el interruptor de silencio (o el <audio> silencioso en iOS antiguos).
let silentEl: HTMLAudioElement | null = null;
/** Mientras el walkie-talkie graba, la sesión de audio es «play-and-record»; al acabar se vuelve a la de siempre. */
let recording = false;
export function setRecordingSession(on: boolean) {
  recording = on;
  const session = (navigator as any).audioSession as { type: string } | undefined;
  if (session && on) {
    try {
      session.type = 'play-and-record';
    } catch {
      /* nada */
    }
    return;
  }
  applySession();
}
function applySession() {
  if (recording) return;
  const want = prefs.ignoreMute && (local.get().profile.sound || prefs.ambient);
  const session = (navigator as any).audioSession as { type: string } | undefined;
  if (session) {
    try {
      session.type = want ? 'playback' : 'auto';
    } catch {
      /* nada */
    }
    return;
  }
  if (!isIOS) return;
  if (want) {
    if (!silentEl) {
      silentEl = new Audio(silentWav());
      silentEl.loop = true;
      silentEl.setAttribute('x-webkit-airplay', 'deny');
      (silentEl as any).playsInline = true;
    }
    silentEl.play().catch(() => {});
  } else silentEl?.pause();
}

/** WAV de medio segundo de silencio (8 kHz, 8 bits), como data URI. */
export function silentWav(): string {
  const n = 4000;
  const bytes = new Uint8Array(44 + n);
  const v = new DataView(bytes.buffer);
  const str = (o: number, s: string) => [...s].forEach((c, i) => v.setUint8(o + i, c.charCodeAt(0)));
  str(0, 'RIFF');
  v.setUint32(4, 36 + n, true);
  str(8, 'WAVEfmt ');
  v.setUint32(16, 16, true);
  v.setUint16(20, 1, true);
  v.setUint16(22, 1, true);
  v.setUint32(24, 8000, true);
  v.setUint32(28, 8000, true);
  v.setUint16(32, 1, true);
  v.setUint16(34, 8, true);
  str(36, 'data');
  v.setUint32(40, n, true);
  bytes.fill(128, 44);
  let bin = '';
  bytes.forEach((b) => (bin += String.fromCharCode(b)));
  return `data:audio/wav;base64,${btoa(bin)}`;
}

/** Desbloqueo y recuperación: en cada gesto, el audio se reanuda (o se rehace si iOS lo dejó colgado). */
export function installAudioUnlock() {
  if (typeof window === 'undefined') return;
  let checking = false;
  const kick = () => {
    applySession();
    const a = audio();
    if (!a) return;
    if (local.get().profile.sound) loadSamples();
    if (a.state === 'running') {
      // Un buffer vacío «despierta» el audio en Safari la primera vez.
      const src = a.createBufferSource();
      src.buffer = a.createBuffer(1, 1, 22050);
      src.connect(a.destination);
      src.start(0);
      return;
    }
    if (checking) return;
    checking = true;
    a.resume()
      .catch(() => {})
      .finally(() => {
        setTimeout(() => {
          checking = false;
          // iOS a veces deja el contexto en «interrupted» o «suspended» y ya no vuelve: se rehace.
          if (ctx && ctx.state !== 'running' && document.visibilityState === 'visible') rebuild();
        }, 250);
      });
  };
  for (const ev of ['pointerdown', 'touchend', 'keydown'] as const) window.addEventListener(ev, kick, { capture: true, passive: true });
  const onVisible = () => {
    if (!ctx) return;
    if (document.visibilityState === 'hidden') ctx.suspend().catch(() => {});
    else ctx.resume().catch(() => {});
  };
  document.addEventListener('visibilitychange', onVisible);
  window.addEventListener('pageshow', onVisible);
}

// ---------- Efectos ----------

function tone(a: AudioContext, freq: number, start: number, dur: number, type: OscillatorType = 'sine', vol = 0.6, glideTo?: number) {
  const o = a.createOscillator();
  const g = a.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, start);
  if (glideTo) o.frequency.exponentialRampToValueAtTime(glideTo, start + dur);
  g.gain.setValueAtTime(0.0001, start);
  g.gain.exponentialRampToValueAtTime(vol, start + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, start + dur);
  o.connect(g).connect(master!);
  o.start(start);
  o.stop(start + dur + 0.02);
}

function noise(a: AudioContext, start: number, dur: number, filter: BiquadFilterType, freq: number, vol = 0.5) {
  const len = Math.max(1, Math.floor(a.sampleRate * dur));
  const buf = a.createBuffer(1, len, a.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = a.createBufferSource();
  src.buffer = buf;
  const f = a.createBiquadFilter();
  f.type = filter;
  f.frequency.value = freq;
  const g = a.createGain();
  g.gain.value = vol;
  src.connect(f).connect(g).connect(master!);
  src.start(start);
}

// ---------- Efectos grabados ----------
// Se descargan en el primer toque (unos 220 KB en total, y el service worker los guarda) y se decodifican
// en el contexto de audio. Mientras no están, o si algo falla, suena la versión sintetizada.

/** Volumen de los efectos grabados (ya igualados entre sí): parecido al de los sintetizados. */
const SAMPLE_LEVEL = 0.7;
let samplesPlayed = 0;
let lastSfx: Sfx | null = null;
let sampleBytes: Map<string, ArrayBuffer> | null = null;
const decoded = new WeakMap<BaseAudioContext, Map<string, AudioBuffer | 'pending'>>();

function loadSamples() {
  if (sampleBytes || typeof fetch === 'undefined') return;
  sampleBytes = new Map();
  for (const x of SFX_SAMPLES)
    fetch(x.file)
      .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(String(r.status)))))
      .then((b) => {
        sampleBytes!.set(x.id, b);
        const a = audio();
        if (a) decode(a, x.id);
      })
      .catch(() => {});
}

function decode(a: AudioContext, id: string) {
  let m = decoded.get(a);
  if (!m) decoded.set(a, (m = new Map()));
  const bytes = sampleBytes?.get(id);
  if (!bytes || m.has(id)) return;
  m.set(id, 'pending');
  const done = (buf: AudioBuffer) => m!.set(id, buf);
  const fail = () => m!.delete(id);
  try {
    // Se decodifica una copia (decodeAudioData se queda con el búfer) y con la forma de callback (Safari antiguo).
    const p = a.decodeAudioData(bytes.slice(0), done, fail) as Promise<AudioBuffer> | undefined;
    p?.catch?.(fail);
  } catch {
    fail();
  }
}

/** Toca el efecto grabado si ya está listo; si no, false (y suena el sintetizado). */
function playSample(a: AudioContext, name: Sfx): boolean {
  const x = SFX_SAMPLES.find((y) => y.id === name);
  if (!x) return false;
  const buf = decoded.get(a)?.get(name);
  if (!(buf instanceof AudioBuffer)) {
    if (sampleBytes?.has(name)) decode(a, name);
    else loadSamples();
    return false;
  }
  const src = a.createBufferSource();
  src.buffer = buf;
  const g = a.createGain();
  g.gain.value = SAMPLE_LEVEL * Math.pow(10, x.gain / 20);
  src.connect(g).connect(a.destination);
  src.start(a.currentTime + 0.005);
  samplesPlayed++;
  return true;
}

export function sfx(name: Sfx) {
  if (!local.get().profile.sound) return;
  const a = audio();
  if (!a || !master) return;
  lastSfx = name;
  if (playSample(a, name)) return;
  const t = a.currentTime + 0.005;
  switch (name) {
    case 'tap':
      noise(a, t, 0.025, 'bandpass', 2400, 0.35);
      break;
    case 'type':
      noise(a, t, 0.03, 'highpass', 1800, 0.5);
      tone(a, 180, t, 0.03, 'square', 0.08);
      break;
    case 'success':
      tone(a, 660, t, 0.12, 'triangle', 0.5);
      tone(a, 990, t + 0.1, 0.22, 'triangle', 0.45);
      break;
    case 'error':
      tone(a, 150, t, 0.25, 'square', 0.18, 110);
      break;
    case 'clue':
      tone(a, 1250, t, 0.05, 'sine', 0.35);
      tone(a, 1250, t + 0.08, 0.05, 'sine', 0.35);
      noise(a, t + 0.14, 0.18, 'lowpass', 2600, 0.18);
      break;
    case 'unlock':
      tone(a, 523, t, 0.1, 'triangle', 0.4);
      tone(a, 659, t + 0.08, 0.1, 'triangle', 0.4);
      tone(a, 784, t + 0.16, 0.2, 'triangle', 0.4);
      break;
    case 'stamp':
      tone(a, 120, t, 0.18, 'sine', 0.9, 45);
      noise(a, t, 0.08, 'lowpass', 900, 0.6);
      break;
    case 'siren':
      for (let i = 0; i < 4; i++) tone(a, i % 2 ? 740 : 980, t + i * 0.28, 0.28, 'sawtooth', 0.07);
      break;
    case 'shutter':
      noise(a, t, 0.05, 'highpass', 3000, 0.6);
      noise(a, t + 0.07, 0.04, 'bandpass', 1500, 0.4);
      break;
    case 'solved':
      for (const [i, f] of [523, 659, 784, 1047].entries()) tone(a, f, t + i * 0.1, 0.35, 'triangle', 0.4);
      break;
    case 'twist':
      // Redoble que crece y golpe grave a los 0,85 s, cuando cae el título.
      for (let i = 0; i < 12; i++) tone(a, 73, t + i * 0.07, 0.07, 'sine', 0.12 + i * 0.05, 60);
      tone(a, 73, t + 0.85, 1.6, 'sawtooth', 0.16, 55);
      tone(a, 78, t + 0.85, 1.3, 'sawtooth', 0.12, 58);
      tone(a, 110, t + 0.85, 0.5, 'sine', 0.95, 40);
      noise(a, t + 0.85, 0.25, 'lowpass', 700, 0.7);
      break;
    case 'wrong':
      tone(a, 150, t, 0.45, 'sawtooth', 0.12, 75);
      tone(a, 120, t + 0.05, 0.3, 'sine', 0.8, 45);
      break;
  }
}

/** Para las pruebas: cuántos efectos grabados hay listos y cuántos han sonado. */
(globalThis as any).__mcSfx = () => {
  const m = ctx ? decoded.get(ctx) : undefined;
  return { ready: m ? [...m].filter(([, v]) => v instanceof AudioBuffer).map(([k]) => k) : [], played: samplesPlayed, last: lastSfx, total: SFX_SAMPLES.length };
};
