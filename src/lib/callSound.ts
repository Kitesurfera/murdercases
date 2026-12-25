// Fase 86: el timbre y la llamada anónima. La voz y lo que se oye detrás van en archivos aparte y suenan a la vez, con un
// mando que baja una y sube otra. Web Audio (en iPhone, un <audio> no deja cambiar el volumen).
import { audio } from './sfx';
import { setMusicDuck } from './music';
import { setAmbientDuck } from './ambient';

const cache = new WeakMap<BaseAudioContext, Map<string, Promise<AudioBuffer>>>();
const bytes = new Map<string, Promise<ArrayBuffer>>();

/** Descarga un sonido sin tocarlo (para que esté listo al contestar). */
export function fetchCall(file: string): Promise<ArrayBuffer> {
  let p = bytes.get(file);
  if (!p) {
    p = fetch(file).then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(String(r.status)))));
    p.catch(() => bytes.delete(file));
    bytes.set(file, p);
  }
  return p;
}

function decode(a: AudioContext, file: string): Promise<AudioBuffer> {
  let m = cache.get(a);
  if (!m) cache.set(a, (m = new Map()));
  let p = m.get(file);
  if (!p) {
    p = fetchCall(file).then(
      (b) =>
        new Promise<AudioBuffer>((ok, no) => {
          // Una copia (decodeAudioData se queda con el búfer) y con la forma de callback (Safari antiguo).
          const q = a.decodeAudioData(b.slice(0), ok, no) as Promise<AudioBuffer> | undefined;
          q?.catch?.(no);
        }),
    );
    p.catch(() => m!.delete(file));
    m.set(file, p);
  }
  return p;
}

/** 0: solo la voz; 1: solo el fondo. En medio, los dos casi enteros. */
export const callMix = (x: number) => ({ voice: Math.min(1, 2 * (1 - x)) ** 1.6, back: 0.16 + 1.5 * Math.min(1, x * 1.25) ** 1.4 });

export interface CallPlayer {
  stop: () => void;
  mix: (x: number) => void;
  /** Nivel de cada franja (0–1), de graves a agudos: la aguja de la grabadora. */
  levels: (n: number) => number[];
  at: () => number;
  seconds: number;
}

/** Empieza la llamada. Null si este aparato no puede sonar. */
export async function playCall(voice: string, back: string, x: number, onEnd: () => void): Promise<CallPlayer | null> {
  const a = audio();
  if (!a) return null;
  const [v, b] = await Promise.all([decode(a, voice), decode(a, back)]);
  const out = a.createGain();
  out.gain.value = 0.95;
  const an = a.createAnalyser();
  an.fftSize = 512;
  an.smoothingTimeConstant = 0.72;
  out.connect(an);
  an.connect(a.destination);
  const line = (buf: AudioBuffer, level: number) => {
    const src = a.createBufferSource();
    src.buffer = buf;
    const g = a.createGain();
    g.gain.value = level;
    src.connect(g).connect(out);
    return { src, g };
  };
  const m = callMix(x);
  const [lv, lb] = [line(v, m.voice), line(b, m.back)];
  const t0 = a.currentTime + 0.04;
  lv.src.start(t0);
  lb.src.start(t0);
  setMusicDuck(true);
  setAmbientDuck(true);
  let live = true;
  const close = () => {
    if (!live) return false;
    live = false;
    setMusicDuck(false);
    setAmbientDuck(false);
    return true;
  };
  lb.src.onended = () => close() && onEnd();
  const bins = new Uint8Array(an.frequencyBinCount);
  return {
    seconds: b.duration,
    at: () => Math.max(0, Math.min(b.duration, a.currentTime - t0)),
    mix(k) {
      const q = callMix(k);
      lv.g.gain.setTargetAtTime(q.voice, a.currentTime, 0.06);
      lb.g.gain.setTargetAtTime(q.back, a.currentTime, 0.06);
    },
    levels(n) {
      an.getByteFrequencyData(bins);
      // Franjas iguales en octavas, de 170 Hz a 5,6 kHz.
      const hz = a.sampleRate / an.fftSize;
      return Array.from({ length: n }, (_, i) => {
        const lo = Math.floor((170 * Math.pow(33, i / n)) / hz);
        const hi = Math.max(lo + 1, Math.ceil((170 * Math.pow(33, (i + 1) / n)) / hz));
        let top = 0;
        for (let k = lo; k < hi && k < bins.length; k++) top = Math.max(top, bins[k]);
        return top / 255;
      });
    },
    stop() {
      if (!close()) return;
      out.gain.setTargetAtTime(0, a.currentTime, 0.03);
      const end = a.currentTime + 0.2;
      lv.src.stop(end);
      lb.src.stop(end);
    },
  };
}

/** El timbre, en bucle hasta que se para. */
export function ring(file: string, level: number): () => void {
  let alive = true;
  let src: AudioBufferSourceNode | null = null;
  let g: GainNode | null = null;
  const a = audio();
  if (a)
    decode(a, file).then(
      (buf) => {
        if (!alive) return;
        src = a.createBufferSource();
        src.buffer = buf;
        src.loop = true;
        g = a.createGain();
        g.gain.value = level;
        src.connect(g).connect(a.destination);
        src.start();
      },
      () => {},
    );
  return () => {
    alive = false;
    if (!src || !g || !a) return;
    g.gain.setTargetAtTime(0, a.currentTime, 0.02);
    src.stop(a.currentTime + 0.12);
  };
}
