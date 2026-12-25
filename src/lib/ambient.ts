// Ambiente sonoro de cada caso, sintetizado al vuelo con Web Audio (sin archivos que descargar):
// lluvia, mar, viento, gentío, zumbido de máquinas, tren o una sala en silencio con un reloj.
// Debajo, una base de música negra muy suave. Suena en la sala y en la pantalla compartida.
import { useEffect } from 'react';
import type { Ambience } from '../game/types';
import { audio, audioPrefs, onAudioRebuild, useAudioPrefs } from './sfx';
import { local, useLocal } from './storage';
import { onSpeaking } from './voice';

type Add = (stop: () => void) => void;

let want: { kind: Ambience; level: number } | null = null;
let out: GainNode | null = null;
let stops: (() => void)[] = [];
const buffers = new WeakMap<AudioContext, { white: AudioBuffer; brown: AudioBuffer }>();

const VOLUME = 0.55;
/** Igualación medida: cada ambiente sale con un volumen parecido (unos −24 dBFS en la tele) sin saturar. */
const TRIM: Record<Ambience, number> = { rain: 1.3, sea: 1.15, wind: 2.2, crowd: 2.6, hum: 2.6, night: 2.6, train: 1.35 };

/** Pone (o quita, con null) el ambiente. `level` escala el volumen (la tele más fuerte que los móviles). */
export function playAmbience(kind: Ambience | null, level = 1) {
  want = kind ? { kind, level } : null;
  restart();
}

/** Ambiente mientras el componente está montado. */
export function useAmbience(kind: Ambience | null | undefined, level = 1) {
  const prefs = useAudioPrefs();
  const { profile } = useLocal();
  useEffect(() => {
    playAmbience(kind ?? null, level);
    return () => playAmbience(null);
  }, [kind, level, prefs.ambient, profile.sound]);
}

// Mientras habla una voz, el ambiente baja para que se entienda (y vuelve poco a poco).
let duck = 1;
// Con el visor 3D abierto suenan las grabaciones de la habitación (ar/sceneSound): el sintetizado se aparta.
let scene = 1;
const target = () => (want ? VOLUME * TRIM[want.kind] * want.level * duck * scene : 0);

function retarget(tc: number) {
  const a = out ? audio() : null;
  if (!out || !a || !want) return;
  try {
    out.gain.setTargetAtTime(target(), a.currentTime, tc);
  } catch {
    /* nada */
  }
}

onSpeaking((on) => {
  duck = on ? 0.35 : 1;
  retarget(on ? 0.15 : 0.8);
});

/** Se está escuchando una llamada (lib/callSound): el ambiente se aparta. */
export function setAmbientDuck(on: boolean) {
  duck = on ? 0.08 : 1;
  retarget(on ? 0.15 : 0.8);
}

/** El visor 3D está sonando con grabaciones de verdad: el ambiente sintetizado baja casi del todo. */
export function setSceneAmbience(on: boolean) {
  const k = on ? 0.18 : 1;
  if (k === scene) return;
  scene = k;
  retarget(on ? 0.6 : 1.5);
}

// Si iOS obliga a rehacer el contexto, las capas viejas mueren con él: se montan de nuevo.
onAudioRebuild(() => {
  stopAll(stops);
  stops = [];
  out = null;
  restart();
});

function stopAll(list: (() => void)[]) {
  for (const s of list) {
    try {
      s();
    } catch {
      /* el contexto ya no existe */
    }
  }
}

function enabled() {
  return !!want && audioPrefs().ambient && local.get().profile.sound;
}

function restart() {
  // Sin ambiente que poner ni que quitar, no se toca el audio (crearlo sin un gesto da avisos).
  const a = out || enabled() ? audio() : null;
  // Fundido de salida de lo que suene
  if (out && a) {
    const old = out;
    const oldStops = stops;
    try {
      old.gain.setTargetAtTime(0, a.currentTime, 0.4);
    } catch {
      /* nada */
    }
    setTimeout(() => {
      stopAll(oldStops);
      old.disconnect();
    }, 1600);
  } else stopAll(stops);
  out = null;
  stops = [];
  if (!enabled() || !a) return;
  out = a.createGain();
  out.gain.value = 0.0001;
  out.connect(a.destination);
  out.gain.setTargetAtTime(target(), a.currentTime + 0.1, 1.2);
  const add: Add = (s) => stops.push(s);
  LAYERS[want!.kind](a, out, add);
  pad(a, out, add);
}

// ---------- Piezas ----------

function bufs(a: AudioContext) {
  let b = buffers.get(a);
  if (!b) {
    const len = a.sampleRate * 4;
    const white = a.createBuffer(1, len, a.sampleRate);
    const brown = a.createBuffer(1, len, a.sampleRate);
    const w = white.getChannelData(0);
    const br = brown.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) {
      w[i] = Math.random() * 2 - 1;
      last = (last + 0.02 * w[i]) / 1.02;
      br[i] = last * 3.5;
    }
    b = { white, brown };
    buffers.set(a, b);
  }
  return b;
}

function source(a: AudioContext, kind: 'white' | 'brown', add: Add) {
  const s = a.createBufferSource();
  s.buffer = bufs(a)[kind];
  s.loop = true;
  s.loopStart = Math.random();
  s.start(0, Math.random() * 3);
  add(() => {
    try {
      s.stop();
    } catch {
      /* ya parada */
    }
  });
  return s;
}

function filter(a: AudioContext, type: BiquadFilterType, freq: number, q = 0.7) {
  const f = a.createBiquadFilter();
  f.type = type;
  f.frequency.value = freq;
  f.Q.value = q;
  return f;
}

function gain(a: AudioContext, v: number) {
  const g = a.createGain();
  g.gain.value = v;
  return g;
}

/** Oscilador lento que mueve un parámetro alrededor de su valor. */
function lfo(a: AudioContext, param: AudioParam, freq: number, depth: number, add: Add) {
  const o = a.createOscillator();
  o.frequency.value = freq;
  const g = gain(a, depth);
  o.connect(g).connect(param);
  o.start();
  add(() => {
    try {
      o.stop();
    } catch {
      /* nada */
    }
  });
}

/** Algo que pasa de vez en cuando (un trueno, una gaviota, un tic-tac). */
function every(min: number, max: number, fn: () => void, add: Add) {
  let id: ReturnType<typeof setTimeout>;
  let alive = true;
  const loop = () => {
    if (!alive) return;
    if (document.visibilityState === 'visible') fn();
    id = setTimeout(loop, min + Math.random() * (max - min));
  };
  id = setTimeout(loop, min + Math.random() * (max - min));
  add(() => {
    alive = false;
    clearTimeout(id);
  });
}

function burst(a: AudioContext, o: AudioNode, kind: 'white' | 'brown', type: BiquadFilterType, freq: number, vol: number, attack: number, dur: number, q = 0.7) {
  const s = a.createBufferSource();
  s.buffer = bufs(a)[kind];
  const f = filter(a, type, freq, q);
  const g = gain(a, 0.0001);
  const t = a.currentTime;
  g.gain.exponentialRampToValueAtTime(vol, t + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  s.connect(f).connect(g).connect(o);
  s.start(t, Math.random() * 3);
  s.stop(t + dur + 0.05);
}

function chirp(a: AudioContext, o: AudioNode, f0: number, f1: number, dur: number, vol: number, type: OscillatorType = 'sine') {
  const osc = a.createOscillator();
  osc.type = type;
  const g = gain(a, 0.0001);
  const t = a.currentTime;
  osc.frequency.setValueAtTime(f0, t);
  osc.frequency.exponentialRampToValueAtTime(f1, t + dur);
  g.gain.exponentialRampToValueAtTime(vol, t + 0.02);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(g).connect(o);
  osc.start(t);
  osc.stop(t + dur + 0.05);
}

// ---------- Ambientes ----------

const LAYERS: Record<Ambience, (a: AudioContext, o: AudioNode, add: Add) => void> = {
  rain(a, o, add) {
    source(a, 'white', add).connect(filter(a, 'highpass', 600)).connect(filter(a, 'lowpass', 6500)).connect(gain(a, 0.22)).connect(o);
    const roof = gain(a, 0.3);
    source(a, 'brown', add).connect(filter(a, 'lowpass', 450)).connect(roof).connect(o);
    lfo(a, roof.gain, 0.06, 0.08, add);
    // Truenos lejanos
    every(18000, 45000, () => burst(a, o, 'brown', 'lowpass', 140, 0.9, 0.8, 4.5), add);
  },
  sea(a, o, add) {
    const swell = gain(a, 0.35);
    source(a, 'brown', add).connect(filter(a, 'lowpass', 650)).connect(swell).connect(o);
    lfo(a, swell.gain, 0.075, 0.25, add);
    const foam = gain(a, 0.05);
    source(a, 'white', add).connect(filter(a, 'bandpass', 2400, 0.6)).connect(foam).connect(o);
    lfo(a, foam.gain, 0.075, 0.04, add);
    // Gaviotas
    every(14000, 38000, () => {
      chirp(a, o, 1500, 950, 0.35, 0.025, 'triangle');
      setTimeout(() => chirp(a, o, 1400, 900, 0.3, 0.02, 'triangle'), 380);
    }, add);
  },
  wind(a, o, add) {
    const bp = filter(a, 'bandpass', 520, 2.2);
    const g = gain(a, 0.3);
    source(a, 'white', add).connect(bp).connect(g).connect(o);
    lfo(a, bp.frequency, 0.05, 260, add);
    lfo(a, g.gain, 0.11, 0.16, add);
    const low = gain(a, 0.18);
    source(a, 'brown', add).connect(filter(a, 'lowpass', 300)).connect(low).connect(o);
    // Rachas
    every(7000, 18000, () => burst(a, o, 'white', 'bandpass', 700 + Math.random() * 500, 0.35, 1.2, 3.2, 1.8), add);
  },
  crowd(a, o, add) {
    // Murmullo: varias «voces» de ruido filtrado que suben y bajan
    for (let i = 0; i < 5; i++) {
      const g = gain(a, 0.05);
      source(a, 'white', add).connect(filter(a, 'bandpass', 260 + i * 190, 5)).connect(g).connect(o);
      lfo(a, g.gain, 0.6 + i * 0.27, 0.04, add);
    }
    source(a, 'brown', add).connect(filter(a, 'lowpass', 500)).connect(gain(a, 0.12)).connect(o);
    // Copas que chocan
    every(4000, 12000, () => chirp(a, o, 2600 + Math.random() * 900, 2500, 0.18, 0.02), add);
  },
  hum(a, o, add) {
    const osc = a.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.value = 50;
    osc.connect(filter(a, 'lowpass', 180)).connect(gain(a, 0.05)).connect(o);
    osc.start();
    add(() => osc.stop());
    source(a, 'white', add).connect(filter(a, 'lowpass', 900)).connect(gain(a, 0.1)).connect(o);
    // Pitidos de máquinas
    every(9000, 24000, () => chirp(a, o, 1850, 1850, 0.09, 0.012, 'square'), add);
  },
  train(a, o, add) {
    const rumble = gain(a, 0.45);
    source(a, 'brown', add).connect(filter(a, 'lowpass', 170)).connect(rumble).connect(o);
    lfo(a, rumble.gain, 0.3, 0.06, add);
    source(a, 'white', add).connect(filter(a, 'bandpass', 900, 0.8)).connect(gain(a, 0.035)).connect(o);
    // Traqueteo de las juntas de la vía
    every(1500, 1700, () => {
      burst(a, o, 'white', 'bandpass', 700, 0.22, 0.004, 0.09, 1.5);
      setTimeout(() => burst(a, o, 'white', 'bandpass', 640, 0.18, 0.004, 0.09, 1.5), 130);
    }, add);
  },
  night(a, o, add) {
    const osc = a.createOscillator();
    osc.frequency.value = 65;
    osc.connect(gain(a, 0.03)).connect(o);
    osc.start();
    add(() => osc.stop());
    source(a, 'white', add).connect(filter(a, 'highpass', 1200)).connect(filter(a, 'lowpass', 4000)).connect(gain(a, 0.04)).connect(o);
    // Tic-tac de un reloj
    let tick = false;
    every(1000, 1001, () => {
      tick = !tick;
      burst(a, o, 'white', 'bandpass', tick ? 3200 : 2400, 0.12, 0.002, 0.04, 4);
    }, add);
  },
};

// La base musical calla mientras suena la música policiaca (lib/music): dos armonías a la vez chocan.
const PAD_LEVEL = 0.035;
let padOn = true;
let padGain: GainNode | null = null;
export function setAmbientPad(on: boolean) {
  if (padOn === on) return;
  padOn = on;
  const a = padGain ? audio() : null;
  if (!padGain || !a) return;
  try {
    padGain.gain.setTargetAtTime(on ? PAD_LEVEL : 0.0001, a.currentTime, on ? 3 : 0.8);
  } catch {
    /* nada */
  }
}

/** Base musical: acordes menores largos y muy suaves (Am · Fmaj7 · Dm · E). */
function pad(a: AudioContext, o: AudioNode, add: Add) {
  const chords = [
    [110, 130.81, 164.81],
    [87.31, 110, 130.81, 164.81],
    [73.42, 87.31, 110, 146.83],
    [82.41, 103.83, 123.47, 164.81],
  ];
  const lp = filter(a, 'lowpass', 800);
  const g = gain(a, 0.0001);
  lp.connect(g).connect(o);
  padGain = g;
  if (padOn) g.gain.setTargetAtTime(PAD_LEVEL, a.currentTime + 2, 3);
  const voices = [0, 1, 2, 3].map(() => {
    const osc = a.createOscillator();
    osc.type = 'triangle';
    osc.detune.value = (Math.random() - 0.5) * 8;
    osc.connect(lp);
    osc.start();
    add(() => osc.stop());
    return osc;
  });
  let i = 0;
  const set = () => {
    const ch = chords[i++ % chords.length];
    voices.forEach((v, k) => v.frequency.setTargetAtTime(ch[k % ch.length] * (k >= ch.length ? 2 : 1), a.currentTime, 1.5));
  };
  set();
  every(9000, 9001, set, add);
}

/** Para las pruebas automáticas: qué ambiente suena y cuántas piezas tiene. */
(globalThis as any).__mcAmbient = () => ({ kind: want?.kind ?? null, playing: !!out, layers: stops.length });
