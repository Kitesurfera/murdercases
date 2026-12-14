// Interpretación y ambiente de las voces (Fase 39B). Las grabaciones suenan por Web Audio y aquí se les pone:
// - Nervios (interrogatorios): cuanto más nervioso, la voz sube un poco, se acelera y tiembla (un temblor de
//   5–7 Hz en el tono y el volumen, como el de una voz que no se controla). Por debajo de 30 no se nota nada.
// - Sala: la sala de interrogatorios, pequeña y de paredes duras. Un eco muy corto (≈0,4 s) que pierde agudos.
// - Cinta: la declaración del careo es una grabación. Banda estrecha, algo de saturación, el vaivén de la cinta
//   (wow y flutter), el soplido y el «clac» del botón de play.
// - Acotaciones: las cuenta el narrador, sin sala, un poco más bajo y tras una pausa.
// La voz del aparato (speechSynthesis) no pasa por Web Audio: solo se le cambian tono, velocidad y volumen.

export type VoiceSpace = 'room' | 'tape';

export interface VoiceFx {
  /** Nervios del sospechoso, 0–100 (el medidor del interrogatorio). */
  nerves?: number;
  space?: VoiceSpace;
  /** Acotación del narrador dentro de una réplica. */
  aside?: boolean;
  /** El veredicto: el narrador más lento y grave (las grabaciones ya vienen así). */
  tone?: 'verdict';
}

/** Cuánto se notan los nervios: nada hasta 30, del todo a 100. */
export function nervesLevel(nerves = 0): number {
  const k = Math.max(0, Math.min(1, (nerves - 30) / 70));
  return k * k * (3 - 2 * k);
}

/** Velocidad de reproducción de la grabación (sube tono y ritmo a la vez): hasta un 3 % con los nervios a tope. */
export function nervesRate(nerves = 0): number {
  return 1 + 0.03 * nervesLevel(nerves);
}

/** La voz del aparato: tono, velocidad y volumen según los nervios, el veredicto o la acotación. */
export function ttsTone(base: { pitch: number; rate: number }, fx: VoiceFx = {}): { pitch: number; rate: number; volume: number } {
  const k = nervesLevel(fx.nerves);
  let pitch = base.pitch + 0.12 * k;
  let rate = base.rate + 0.08 * k;
  if (fx.tone === 'verdict') {
    pitch -= 0.04;
    rate -= 0.06;
  }
  const r2 = (n: number) => Math.round(n * 100) / 100;
  return { pitch: r2(Math.max(0.5, Math.min(1.6, pitch))), rate: r2(Math.max(0.75, Math.min(1.2, rate))), volume: fx.aside ? 0.85 : 1 };
}

/** Generador pseudoaleatorio estable (la misma sala en todos los aparatos). */
function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return (s / 2 ** 32) * 2 - 1;
  };
}

/** Primeras reflexiones de la sala (ms, ganancia): la mesa, el suelo y las paredes cercanas. */
const EARLY: [number, number][] = [
  [2.9, 0.42],
  [5.3, -0.33],
  [8.1, 0.27],
  [11.6, -0.22],
  [15.2, 0.17],
  [19.8, -0.13],
  [26.5, 0.1],
];

/**
 * Respuesta al impulso de una sala de interrogatorios: primeras reflexiones y una cola de ruido que se apaga en
 * `rt60` segundos y pierde los agudos antes que los graves. Energía total 1 (el nivel lo pone la mezcla).
 */
export function roomImpulse(sampleRate: number, rt60 = 0.42, seed = 12): Float32Array {
  const n = Math.round(sampleRate * rt60 * 1.15);
  const h = new Float32Array(n);
  const rnd = rng(seed);
  let lp = 0;
  const pre = Math.round(sampleRate * 0.004);
  for (let i = pre; i < n; i++) {
    const t = i / sampleRate;
    // Filtro de un polo que se va cerrando: al principio pasa casi todo, al final solo graves.
    const a = 0.15 + 0.7 * Math.min(1, t / rt60);
    lp = lp * a + rnd() * (1 - a);
    const env = Math.pow(10, (-3 * t) / rt60);
    const fadeIn = Math.min(1, (i - pre) / (sampleRate * 0.008));
    h[i] = lp * env * fadeIn * 1.8;
  }
  for (const [ms, g] of EARLY) {
    const i = Math.round((sampleRate * ms) / 1000);
    if (i < n) h[i] += g;
  }
  let e = 0;
  for (let i = 0; i < n; i++) e += h[i] * h[i];
  const k = 1 / Math.sqrt(e || 1);
  for (let i = 0; i < n; i++) h[i] *= k;
  return h;
}

/** Cuánto eco de sala se mezcla con la voz (≈ −11 dB). */
export const ROOM_WET = 0.28;

const irCache = new WeakMap<BaseAudioContext, AudioBuffer>();
function roomBuffer(ctx: BaseAudioContext): AudioBuffer {
  let b = irCache.get(ctx);
  if (!b) {
    const h = roomImpulse(ctx.sampleRate);
    b = ctx.createBuffer(1, h.length, ctx.sampleRate);
    b.getChannelData(0).set(h);
    irCache.set(ctx, b);
  }
  return b;
}

const noiseCache = new WeakMap<BaseAudioContext, AudioBuffer>();
function noiseBuffer(ctx: BaseAudioContext): AudioBuffer {
  let b = noiseCache.get(ctx);
  if (!b) {
    const n = Math.round(ctx.sampleRate * 2);
    b = ctx.createBuffer(1, n, ctx.sampleRate);
    const d = b.getChannelData(0);
    const rnd = rng(99);
    for (let i = 0; i < n; i++) d[i] = rnd();
    noiseCache.set(ctx, b);
  }
  return b;
}

/** Saturación suave de la cinta: el nivel normal pasa igual y solo se redondean los picos. */
function tapeCurve(): Float32Array<ArrayBuffer> {
  const n = 1024;
  const c = new Float32Array(n);
  const drive = 1.5;
  for (let i = 0; i < n; i++) {
    const x = (i / (n - 1)) * 2 - 1;
    c[i] = Math.tanh(drive * x) / drive;
  }
  return c;
}

export interface VoiceChain {
  /** Segundos de silencio antes de la voz (clac de la cinta, pausa de la acotación). */
  lead: number;
  /** Velocidad de reproducción (nervios). */
  rate: number;
  /** Lo que sigue sonando tras la voz (cola de la sala, soplido de la cinta). */
  tail: number;
  /** Arranca la voz (y lo que la acompaña) en `when`. */
  start(when?: number): void;
  /** Para lo que quede sonando y desconecta todo. */
  dispose(): void;
}

/**
 * Conecta una grabación a la salida con su interpretación y su ambiente. No arranca nada hasta `start()`.
 * Sirve igual para el AudioContext del juego que para un OfflineAudioContext (muestras, pruebas).
 */
export function voiceChain(ctx: BaseAudioContext, src: AudioBufferSourceNode, fx: VoiceFx = {}, out: AudioNode = ctx.destination): VoiceChain {
  const nodes: AudioNode[] = [src];
  const sources: AudioScheduledSourceNode[] = [];
  const k = nervesLevel(fx.nerves);
  const tape = fx.space === 'tape';
  const room = fx.space === 'room';
  const rate = nervesRate(fx.nerves);
  src.playbackRate.value = rate;
  const lead = tape ? 0.35 : fx.aside ? 0.25 : 0;
  const dur = (src.buffer?.duration ?? 0) / rate;
  const add = <T extends AudioNode>(n: T) => (nodes.push(n), n);
  const gain = (v: number) => {
    const g = add(ctx.createGain());
    g.gain.value = v;
    return g;
  };
  const osc = (freq: number) => {
    const o = ctx.createOscillator();
    o.frequency.value = freq;
    nodes.push(o);
    sources.push(o);
    return o;
  };

  let head: AudioNode = src;
  // Temblor de la voz (nervios) y vaivén de la cinta: una línea de retardo modulada cambia el tono sin cortes.
  if (k > 0 || tape) {
    const delay = add(ctx.createDelay(0.05));
    delay.delayTime.value = 0.008;
    src.connect(delay);
    head = delay;
    if (k > 0) {
      // Dos osciladores sin relación entera: el temblor no suena a efecto de guitarra.
      const f = 5.4 + 1.4 * k;
      const o1 = osc(f);
      const o2 = osc(f * 1.37);
      o1.connect(gain(0.00026 * k)).connect(delay.delayTime);
      o2.connect(gain(0.00011 * k)).connect(delay.delayTime);
      // El volumen tiembla con el tono.
      const trem = gain(1 - 0.07 * k);
      o1.connect(gain(0.07 * k)).connect(trem.gain);
      head.connect(trem);
      head = trem;
    }
    if (tape) {
      osc(0.62).connect(gain(0.0006)).connect(delay.delayTime);
      osc(10.7).connect(gain(0.00003)).connect(delay.delayTime);
    }
  }

  const bus = gain(1);
  if (room) {
    head.connect(gain(0.94)).connect(bus);
    const conv = add(ctx.createConvolver());
    conv.normalize = false;
    conv.buffer = roomBuffer(ctx);
    head.connect(conv).connect(gain(ROOM_WET)).connect(bus);
  } else head.connect(bus);

  let last: AudioNode = bus;
  if (tape) {
    // Banda de una grabadora de interrogatorios: sin graves, sin brillo, con presencia en los medios.
    // Filtros dobles (24 dB/octava): el corte se oye como el de una cinta, no como un simple ecualizador.
    const biquad = (type: BiquadFilterType, freq: number, q = 0.7, g = 0) => {
      const f = add(ctx.createBiquadFilter());
      f.type = type;
      f.frequency.value = freq;
      f.Q.value = q;
      f.gain.value = g;
      return f;
    };
    const hp = biquad('highpass', 240);
    const hp2 = biquad('highpass', 240);
    const mid = biquad('peaking', 1600, 0.9, 4);
    const lp = biquad('lowpass', 4300);
    const lp2 = biquad('lowpass', 4300);
    const sat = add(ctx.createWaveShaper());
    sat.curve = tapeCurve();
    sat.oversample = '2x';
    last = bus.connect(hp).connect(hp2).connect(mid).connect(lp).connect(lp2).connect(sat);
  }
  last.connect(fx.aside ? gain(0.82).connect(out) : out);

  // Soplido y clac de la cinta.
  let hiss: AudioBufferSourceNode | null = null;
  let hissGain: GainNode | null = null;
  let click: AudioBufferSourceNode | null = null;
  if (tape) {
    hiss = ctx.createBufferSource();
    hiss.buffer = noiseBuffer(ctx);
    hiss.loop = true;
    nodes.push(hiss);
    sources.push(hiss);
    const hf = add(ctx.createBiquadFilter());
    hf.type = 'bandpass';
    hf.frequency.value = 5200;
    hf.Q.value = 0.5;
    hissGain = gain(0);
    hiss.connect(hf).connect(hissGain).connect(out);
    const cb = ctx.createBuffer(1, Math.round(ctx.sampleRate * 0.04), ctx.sampleRate);
    const d = cb.getChannelData(0);
    const rnd = rng(5);
    for (let i = 0; i < d.length; i++) d[i] = rnd() * Math.exp(-i / (ctx.sampleRate * 0.004)) * 0.3;
    click = ctx.createBufferSource();
    click.buffer = cb;
    nodes.push(click);
    sources.push(click);
    // El botón de play: un golpe seco en los medios, sin graves.
    const cf = add(ctx.createBiquadFilter());
    cf.type = 'bandpass';
    cf.frequency.value = 1400;
    cf.Q.value = 0.8;
    click.connect(cf).connect(out);
  }

  const tail = room ? 0.5 : tape ? 0.3 : 0;
  let disposed = false;
  return {
    lead,
    rate,
    tail,
    start(when = ctx.currentTime) {
      for (const s of sources) if (s !== hiss && s !== click) s.start(when);
      if (hiss && hissGain) {
        const g = hissGain;
        const end = when + lead + dur + tail;
        g.gain.setValueAtTime(0, when);
        g.gain.linearRampToValueAtTime(0.018, when + 0.08);
        g.gain.setValueAtTime(0.018, Math.max(when + 0.08, end - 0.15));
        g.gain.linearRampToValueAtTime(0, end);
        hiss.start(when);
        hiss.stop(end + 0.05);
      }
      click?.start(when + 0.02);
      src.start(when + lead);
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      for (const s of sources) {
        try {
          s.stop();
        } catch {
          /* sin arrancar o ya parado */
        }
      }
      for (const n of nodes) n.disconnect();
    },
  };
}
