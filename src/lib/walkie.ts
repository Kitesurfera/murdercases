// Walkie-talkie de la partida a distancia: grabar con el micrófono, comprimir la voz y reproducirla con
// sonido de radio. La voz va a 8 kHz en IMA ADPCM (4 bits por muestra, 4 KB por segundo): se codifica y se
// decodifica aquí, en JavaScript, así que suena igual en iPhone y en Android sin depender de los códecs de cada
// navegador. Al reproducirla, un filtro de banda de teléfono, un chasquido al abrir y el pitido de fin de mensaje.
import { VOICE_MAX_MS } from '../game/types';
import { audio, setRecordingSession } from './sfx';

export const VOICE_RATE = 8000;

// ---------- IMA ADPCM (puro, para poder probarlo) ----------

const STEPS = [
  7, 8, 9, 10, 11, 12, 13, 14, 16, 17, 19, 21, 23, 25, 28, 31, 34, 37, 41, 45, 50, 55, 60, 66, 73, 80, 88, 97, 107, 118, 130, 143, 157, 173, 190, 209, 230, 253, 279, 307, 337,
  371, 408, 449, 494, 544, 598, 658, 724, 796, 876, 963, 1060, 1166, 1282, 1411, 1552, 1707, 1878, 2066, 2272, 2499, 2749, 3024, 3327, 3660, 4026, 4428, 4871, 5358, 5894, 6484,
  7132, 7845, 8630, 9493, 10442, 11487, 12635, 13899, 15289, 16818, 18500, 20350, 22385, 24623, 27086, 29794, 32767,
];
const INDEX = [-1, -1, -1, -1, 2, 4, 6, 8, -1, -1, -1, -1, 2, 4, 6, 8];
const clamp = (v: number, lo: number, hi: number) => (v < lo ? lo : v > hi ? hi : v);

/** PCM de 16 bits → ADPCM (dos muestras por byte, la primera en los 4 bits bajos). */
export function adpcmEncode(pcm: Int16Array): Uint8Array {
  const out = new Uint8Array(Math.ceil(pcm.length / 2));
  let pred = 0;
  let idx = 0;
  for (let i = 0; i < pcm.length; i++) {
    let step = STEPS[idx];
    let diff = pcm[i] - pred;
    let nib = 0;
    if (diff < 0) {
      nib = 8;
      diff = -diff;
    }
    let vp = step >> 3;
    if (diff >= step) {
      nib |= 4;
      diff -= step;
      vp += step;
    }
    step >>= 1;
    if (diff >= step) {
      nib |= 2;
      diff -= step;
      vp += step;
    }
    step >>= 1;
    if (diff >= step) {
      nib |= 1;
      vp += step;
    }
    pred = clamp(nib & 8 ? pred - vp : pred + vp, -32768, 32767);
    idx = clamp(idx + INDEX[nib], 0, 88);
    if (i & 1) out[i >> 1] |= nib << 4;
    else out[i >> 1] = nib;
  }
  return out;
}

/** ADPCM → PCM de 16 bits. */
export function adpcmDecode(data: Uint8Array, samples = data.length * 2): Int16Array {
  const out = new Int16Array(samples);
  let pred = 0;
  let idx = 0;
  for (let i = 0; i < samples; i++) {
    const nib = i & 1 ? data[i >> 1] >> 4 : data[i >> 1] & 15;
    const step = STEPS[idx];
    let vp = step >> 3;
    if (nib & 4) vp += step;
    if (nib & 2) vp += step >> 1;
    if (nib & 1) vp += step >> 2;
    pred = clamp(nib & 8 ? pred - vp : pred + vp, -32768, 32767);
    idx = clamp(idx + INDEX[nib], 0, 88);
    out[i] = pred;
  }
  return out;
}

/** Baja la frecuencia de muestreo promediando (así no quedan pitidos por el solapamiento) y pasa a 16 bits. */
export function downsample(input: Float32Array, from: number, to = VOICE_RATE): Int16Array {
  const ratio = from / to;
  const n = Math.floor(input.length / ratio);
  const out = new Int16Array(n);
  for (let i = 0; i < n; i++) {
    const a = Math.floor(i * ratio);
    const b = Math.max(a + 1, Math.floor((i + 1) * ratio));
    let sum = 0;
    for (let j = a; j < b && j < input.length; j++) sum += input[j];
    out[i] = clamp(Math.round((sum / (b - a)) * 32767), -32768, 32767);
  }
  return out;
}

/** Sube a la frecuencia del aparato (interpolando) para reproducir: algunos Safari no aceptan búferes de 8 kHz. */
export function upsample(pcm: Int16Array, from: number, to: number): Float32Array {
  const ratio = to / from;
  const n = Math.floor(pcm.length * ratio);
  const out = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const x = i / ratio;
    const a = Math.floor(x);
    const t = x - a;
    const v0 = pcm[a] ?? 0;
    const v1 = pcm[a + 1] ?? v0;
    out[i] = (v0 + (v1 - v0) * t) / 32768;
  }
  return out;
}

/** Sube el volumen de una grabación floja (sin pasarse) para que todas suenen parecido. */
export function normalize(pcm: Int16Array, target = 22000): Int16Array {
  let peak = 0;
  for (let i = 0; i < pcm.length; i++) peak = Math.max(peak, Math.abs(pcm[i]));
  if (peak < 200) return pcm;
  const g = Math.min(6, target / peak);
  if (g <= 1) return pcm;
  return pcm.map((v) => clamp(Math.round(v * g), -32768, 32767));
}

export function toBase64(bytes: Uint8Array): string {
  let bin = '';
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(bin);
}
export function fromBase64(b64: string): Uint8Array {
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

// ---------- Grabar ----------

export type MicError = 'denied' | 'unsupported';

export interface Recording {
  /** Nivel de la voz ahora (0–1), para el vúmetro. */
  level: () => number;
  /** Milisegundos grabados. */
  elapsed: () => number;
  /** Para y devuelve el audio (base64) y su duración; null si es demasiado corto. */
  stop: () => Promise<{ data: string; ms: number } | null>;
  /** Para y lo tira. */
  cancel: () => void;
}

/** Empieza a grabar. Para solo a los 20 s (llama a `onLimit`). */
export async function startRecording(onLimit: () => void): Promise<Recording> {
  const md = navigator.mediaDevices;
  const ctx = audio();
  if (!md?.getUserMedia || !ctx) throw 'unsupported' as MicError;
  setRecordingSession(true);
  let stream: MediaStream;
  try {
    stream = await md.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true, channelCount: 1 } });
  } catch (e) {
    setRecordingSession(false);
    const name = (e as DOMException)?.name;
    throw (name === 'NotAllowedError' || name === 'SecurityError' ? 'denied' : 'unsupported') as MicError;
  }
  if (ctx.state !== 'running') await ctx.resume().catch(() => {});
  const source = ctx.createMediaStreamSource(stream);
  const proc = ctx.createScriptProcessor(4096, 1, 1);
  const mute = ctx.createGain();
  mute.gain.value = 0;
  const chunks: Float32Array[] = [];
  let level = 0;
  let samples = 0;
  const rate = ctx.sampleRate;
  const started = performance.now();
  let done = false;
  proc.onaudioprocess = (e) => {
    if (done) return;
    const d = e.inputBuffer.getChannelData(0);
    chunks.push(new Float32Array(d));
    samples += d.length;
    let sum = 0;
    for (let i = 0; i < d.length; i += 4) sum += d[i] * d[i];
    level = Math.min(1, Math.sqrt(sum / (d.length / 4)) * 4);
    if ((samples / rate) * 1000 >= VOICE_MAX_MS) onLimit();
  };
  source.connect(proc);
  proc.connect(mute);
  mute.connect(ctx.destination);

  const close = () => {
    done = true;
    try {
      source.disconnect();
      proc.disconnect();
      mute.disconnect();
    } catch {
      /* ya estaba */
    }
    stream.getTracks().forEach((t) => t.stop());
    setRecordingSession(false);
  };
  return {
    level: () => level,
    elapsed: () => performance.now() - started,
    cancel: close,
    async stop() {
      // Lo último que queda en el búfer del micrófono.
      await new Promise((r) => setTimeout(r, 120));
      close();
      const all = new Float32Array(samples);
      let o = 0;
      for (const c of chunks) {
        all.set(c, o);
        o += c.length;
      }
      const ms = Math.min(VOICE_MAX_MS, Math.round((samples / rate) * 1000));
      if (ms < 400) return null;
      const pcm = normalize(downsample(all.subarray(0, Math.round((ms / 1000) * rate)), rate));
      return { data: toBase64(adpcmEncode(pcm)), ms };
    },
  };
}

// ---------- Reproducir ----------

const cache = new Map<string, Promise<Int16Array>>();

/** Descarga (una vez) el audio de un mensaje de voz. */
export function loadClip(code: string, id: string): Promise<Int16Array> {
  const key = `${code}:${id}`;
  let p = cache.get(key);
  if (!p) {
    p = fetch(`/api/game?code=${encodeURIComponent(code)}&clip=${encodeURIComponent(id)}`, { cache: 'force-cache' })
      .then((r) => r.json())
      .then((j: { data?: string }) => {
        if (!j.data) throw new Error('clip');
        return adpcmDecode(fromBase64(j.data));
      });
    p.catch(() => cache.delete(key));
    cache.set(key, p);
  }
  return p;
}

let chain: Promise<void> = Promise.resolve();
let playingId: string | null = null;
const listeners = new Set<(id: string | null) => void>();
const setPlaying = (id: string | null) => {
  playingId = id;
  listeners.forEach((l) => l(id));
};
/** Avisa de qué mensaje suena ahora (o null). */
export function onPlaying(l: (id: string | null) => void) {
  listeners.add(l);
  l(playingId);
  return () => void listeners.delete(l);
}

/** Chasquido de radio: un poco de ruido filtrado. */
function squelch(ctx: AudioContext, at: number, out: AudioNode, len = 0.07, vol = 0.18) {
  const n = Math.floor(ctx.sampleRate * len);
  const buf = ctx.createBuffer(1, n, ctx.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n);
  const src = ctx.createBufferSource();
  src.buffer = buf;
  const g = ctx.createGain();
  g.gain.value = vol;
  src.connect(g).connect(out);
  src.start(at);
}

/** El pitido de fin de mensaje («cambio»). */
function roger(ctx: AudioContext, at: number, out: AudioNode) {
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.type = 'sine';
  o.frequency.setValueAtTime(1400, at);
  o.frequency.setValueAtTime(1050, at + 0.08);
  g.gain.setValueAtTime(0, at);
  g.gain.linearRampToValueAtTime(0.12, at + 0.01);
  g.gain.setValueAtTime(0.12, at + 0.15);
  g.gain.linearRampToValueAtTime(0, at + 0.17);
  o.connect(g).connect(out);
  o.start(at);
  o.stop(at + 0.2);
}

/** Reproduce un mensaje de voz con sonido de radio. Los mensajes se ponen en cola: nunca suenan dos a la vez. */
export function playVoice(code: string, id: string): Promise<void> {
  const run = async () => {
    const ctx = audio();
    if (!ctx) throw new Error('audio');
    const pcm = await loadClip(code, id);
    if (ctx.state !== 'running') await ctx.resume().catch(() => {});
    const data = upsample(pcm, VOICE_RATE, ctx.sampleRate);
    const buf = ctx.createBuffer(1, data.length, ctx.sampleRate);
    buf.getChannelData(0).set(data);
    const out = ctx.createGain();
    out.gain.value = 0.95;
    out.connect(ctx.destination);
    // Banda de teléfono y un poco de saturación: suena a radio de la policía.
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 320;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 3300;
    const shaper = ctx.createWaveShaper();
    const curve = new Float32Array(256);
    for (let i = 0; i < 256; i++) {
      const x = i / 128 - 1;
      curve[i] = Math.tanh(x * 1.6) / Math.tanh(1.6);
    }
    shaper.curve = curve;
    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.connect(hp).connect(lp).connect(shaper).connect(out);
    const t0 = ctx.currentTime + 0.05;
    squelch(ctx, t0, out);
    src.start(t0 + 0.06);
    const end = t0 + 0.06 + buf.duration;
    roger(ctx, end + 0.02, out);
    squelch(ctx, end + 0.22, out, 0.05, 0.12);
    setPlaying(id);
    await new Promise<void>((r) => setTimeout(r, (end + 0.3 - ctx.currentTime) * 1000));
    setPlaying(null);
    setTimeout(() => out.disconnect(), 200);
  };
  const p = chain.then(run, run);
  chain = p.catch(() => setPlaying(null));
  return p;
}
