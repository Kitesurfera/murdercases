// Música policiaca: jazz de cine negro sintetizado al vuelo con Web Audio (sin archivos que descargar).
// Contrabajo que camina, platos y escobillas, un piano eléctrico que acompaña y una trompeta con sordina
// que de vez en cuando toca el tema del caso. Cada caso tiene su tonalidad y su tempo, y la música se
// anima según avanza la investigación: empieza a dos (el bajo en la 1 y la 3), luego camina, entran las
// escobillas y la trompeta, y en la votación final suena todo.
// Suena en la tele; sin tele, solo en el móvil de quien abrió la sala (varios móviles a destiempo se pisan).
import { useEffect } from 'react';
import type { RoomState } from '../game/types';
import { tvPresent } from '../game/cast';
import { audio, audioPrefs, onAudioRebuild, useAudioPrefs } from './sfx';
import { local, useLocal } from './storage';
import { onSpeaking } from './voice';
import { setAmbientPad } from './ambient';

const VOLUME = 0.6;
/** Un jugador cuenta como conectado si el servidor lo ha visto hace menos de esto. */
const HOST_STALE_MS = 60_000;

type Kind = 'm7' | 'maj7' | '7' | '7b9';
type Chord = readonly [root: number, kind: Kind];

/** Ocho compases en menor: i · iv · ♭VI · V, y una B con el ♭VII (forma A A B A, 32 compases). */
const PROG_A: readonly Chord[] = [[0, 'm7'], [0, 'm7'], [5, 'm7'], [5, 'm7'], [8, 'maj7'], [7, '7b9'], [0, 'm7'], [7, '7b9']];
const PROG_B: readonly Chord[] = [[0, 'm7'], [0, 'm7'], [10, '7'], [10, '7'], [8, 'maj7'], [8, 'maj7'], [7, '7b9'], [7, '7b9']];
const TONES: Record<Kind, readonly number[]> = { m7: [0, 3, 7, 10], maj7: [0, 4, 7, 11], '7': [0, 4, 7, 10], '7b9': [0, 4, 7, 10, 13] };
/** Voces del piano sin la fundamental (la pone el bajo): terceras, séptimas y novenas. */
const VOICING: Record<Kind, readonly number[]> = { m7: [3, 7, 10, 14], maj7: [4, 7, 11, 14], '7': [4, 9, 10, 14], '7b9': [4, 7, 10, 13] };
/** Escala de blues menor (para la trompeta). */
const BLUES = [0, 3, 5, 6, 7, 10];
/** Ritmos de la trompeta (en partes del compás: [inicio, duración]); las corcheas van con swing. */
const CELLS: readonly (readonly [number, number][])[] = [
  [[0, 0.67], [0.67, 0.33], [1, 1], [2, 1.5]],
  [[0.67, 0.33], [1, 0.67], [1.67, 1.33], [3, 0.9]],
  [[0, 1.5], [1.67, 0.33], [2, 0.67], [2.67, 1.2]],
  [[0, 0.33], [0.33, 0.33], [0.67, 0.33], [1, 2.5]],
  [[1, 0.67], [1.67, 0.33], [2, 1.9]],
];
/** El tema del caso: 5 · ♭6 · 5 … ♭3 · 2 · 1 (dos compases). */
const MOTIF: readonly [number, number, number][] = [
  [0, 1, 7],
  [1, 1, 8],
  [2, 2, 7],
  [4, 0.67, 3],
  [4.67, 0.33, 2],
  [5, 2.6, 0],
];

const mtof = (m: number) => 440 * Math.pow(2, (m - 69) / 12);

function hash(s: string) {
  let h = 2166136261;
  for (const ch of s) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  return h >>> 0;
}
function prng(seed: number) {
  let t = seed;
  return () => {
    t = (t + 0x6d2b79f5) | 0;
    let r = Math.imul(t ^ (t >>> 15), 1 | t);
    r = (r + Math.imul(r ^ (r >>> 7), 61 | r)) ^ r;
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}

const noiseBufs = new WeakMap<BaseAudioContext, AudioBuffer>();
function noise(a: BaseAudioContext) {
  let b = noiseBufs.get(a);
  if (!b) {
    b = a.createBuffer(1, a.sampleRate * 2, a.sampleRate);
    const d = b.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    noiseBufs.set(a, b);
  }
  return b;
}

/** Sala de jazz pequeña: reverberación hecha con ruido que se apaga en 1,8 s. */
function room(a: BaseAudioContext) {
  const len = Math.floor(a.sampleRate * 1.8);
  const ir = a.createBuffer(2, len, a.sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const d = ir.getChannelData(ch);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3);
  }
  const c = a.createConvolver();
  c.buffer = ir;
  return c;
}

export interface Song {
  /** De 0 (empieza la investigación) a 1 (votación final). */
  intensity: number;
  bpm: number;
  /** Programa las notas hasta ese momento del reloj de audio. */
  scheduleUntil(t: number): void;
  /** Reengancha el reloj si el contexto estuvo parado (pestaña dormida, móvil bloqueado). */
  resync(t: number): void;
  stop(): void;
  notes: number;
}

/** Una canción para un caso: misma semilla, misma tonalidad, tempo y tema. */
export function createSong(a: BaseAudioContext, dest: AudioNode, seed: string, start = a.currentTime + 0.1): Song {
  const rnd = prng(hash(seed));
  const pc = [2, 0, 4, 9, 7, 5][Math.floor(rnd() * 6)];
  const bpm = Math.round(88 + rnd() * 14);
  const bassRoot = 36 + pc; // C2…A2
  const leadRoot = 60 + pc; // C4…A4
  const longLived: (() => void)[] = [];

  // Mezcla: cada instrumento a su bus; el piano, la trompeta y la caja pasan algo por la sala.
  const master = a.createGain();
  master.gain.value = 1;
  const comp = a.createDynamicsCompressor();
  comp.threshold.value = -18;
  comp.ratio.value = 3;
  comp.attack.value = 0.01;
  comp.release.value = 0.25;
  master.connect(comp).connect(dest);
  const verb = room(a);
  const wet = a.createGain();
  wet.gain.value = 0.22;
  verb.connect(wet).connect(master);
  const busOf = (v: number, send = 0) => {
    const g = a.createGain();
    g.gain.value = v;
    g.connect(master);
    if (send) {
      const s = a.createGain();
      s.gain.value = send;
      g.connect(s).connect(verb);
    }
    return g;
  };
  const bassBus = busOf(0.3);
  const drumBus = busOf(1, 0.25);
  const keysBus = busOf(1.1, 0.6);
  const leadBus = busOf(0.9, 0.8);
  const padBus = busOf(0.0001, 0.6);

  // Trémolo del piano eléctrico
  const trem = a.createOscillator();
  trem.frequency.value = 4.6;
  const tremDepth = a.createGain();
  tremDepth.gain.value = 0.12;
  trem.connect(tremDepth).connect(keysBus.gain);
  trem.start(start);
  longLived.push(() => trem.stop());

  const beatDur = () => 60 / song.bpm;
  const chordAt = (bar: number): Chord => {
    const cycle = bar % 32;
    return (Math.floor(cycle / 8) === 2 ? PROG_B : PROG_A)[cycle % 8];
  };
  const inRange = (m: number, lo: number, hi: number) => {
    while (m < lo) m += 12;
    while (m >= hi) m -= 12;
    return m;
  };

  // ---------- Instrumentos ----------
  function bass(t: number, midi: number, dur: number, vel: number) {
    const f = mtof(midi);
    const lp = a.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(1400, t);
    lp.frequency.exponentialRampToValueAtTime(500, t + 0.25);
    const g = a.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vel, t + 0.008);
    g.gain.exponentialRampToValueAtTime(vel * 0.45, t + 0.18);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    lp.connect(g).connect(bassBus);
    // Fundamental y armónicos (sin ellos, en el altavoz de un móvil el bajo no se oye).
    for (const [mult, type, lvl] of [
      [1, 'sine', 0.8],
      [1, 'triangle', 0.5],
      [2, 'sine', 0.55],
      [3, 'sine', 0.25],
    ] as const) {
      const o = a.createOscillator();
      o.type = type;
      o.frequency.value = f * mult;
      const og = a.createGain();
      og.gain.value = lvl;
      o.connect(og).connect(lp);
      o.start(t);
      o.stop(t + dur + 0.05);
    }
    song.notes++;
  }

  function hit(t: number, type: BiquadFilterType, freq: number, q: number, vel: number, decay: number, attack = 0.002) {
    const s = a.createBufferSource();
    s.buffer = noise(a);
    const f = a.createBiquadFilter();
    f.type = type;
    f.frequency.value = freq;
    f.Q.value = q;
    const g = a.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vel, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + attack + decay);
    s.connect(f).connect(g).connect(drumBus);
    s.start(t, Math.random() * 1.5);
    s.stop(t + attack + decay + 0.05);
    song.notes++;
  }
  const ride = (t: number, vel: number) => {
    hit(t, 'highpass', 6500, 0.7, vel, 0.32);
    hit(t, 'bandpass', 4200, 6, vel * 0.6, 0.5);
  };
  const chick = (t: number) => hit(t, 'bandpass', 3000, 1.2, 0.3, 0.045);
  const brush = (t: number, vel: number) => hit(t, 'bandpass', 1800, 0.9, vel, 0.2, 0.012);
  function kick(t: number, vel: number) {
    const o = a.createOscillator();
    o.frequency.setValueAtTime(110, t);
    o.frequency.exponentialRampToValueAtTime(48, t + 0.12);
    const g = a.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vel, t + 0.005);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.28);
    o.connect(g).connect(drumBus);
    o.start(t);
    o.stop(t + 0.3);
  }

  /** Piano eléctrico: FM con ataque de campana que se apaga. */
  function keys(t: number, midis: number[], dur: number, vel: number) {
    for (const m of midis) {
      const f = mtof(m);
      const car = a.createOscillator();
      car.frequency.value = f;
      const mod = a.createOscillator();
      mod.frequency.value = f;
      const idx = a.createGain();
      idx.gain.setValueAtTime(f * 2.2, t);
      idx.gain.exponentialRampToValueAtTime(f * 0.25, t + 0.35);
      mod.connect(idx).connect(car.frequency);
      const g = a.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(vel, t + 0.006);
      g.gain.exponentialRampToValueAtTime(vel * 0.55, t + 0.3);
      g.gain.setTargetAtTime(0.0001, t + dur, 0.12);
      car.connect(g).connect(keysBus);
      car.start(t);
      mod.start(t);
      car.stop(t + dur + 0.6);
      mod.stop(t + dur + 0.6);
      song.notes++;
    }
  }

  /** Trompeta con sordina: sierra nasal con vibrato que entra tarde y una pequeña subida al atacar. */
  function horn(t: number, midi: number, dur: number, vel: number) {
    const f = mtof(midi);
    const o1 = a.createOscillator();
    o1.type = 'sawtooth';
    const o2 = a.createOscillator();
    o2.type = 'square';
    for (const o of [o1, o2]) {
      o.frequency.value = f;
      o.detune.setValueAtTime(-40, t);
      o.detune.linearRampToValueAtTime(0, t + 0.07);
    }
    const vib = a.createOscillator();
    vib.frequency.value = 5.3;
    const vibDepth = a.createGain();
    vibDepth.gain.setValueAtTime(0, t);
    vibDepth.gain.linearRampToValueAtTime(dur > 0.5 ? 14 : 4, t + Math.min(0.35, dur));
    vib.connect(vibDepth);
    vibDepth.connect(o1.detune);
    vibDepth.connect(o2.detune);
    const mute = a.createBiquadFilter();
    mute.type = 'bandpass';
    mute.frequency.value = 1500;
    mute.Q.value = 1.4;
    const lp = a.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(1200, t);
    lp.frequency.linearRampToValueAtTime(3200, t + 0.06);
    lp.frequency.setTargetAtTime(2200, t + 0.1, 0.2);
    const sq = a.createGain();
    sq.gain.value = 0.35;
    const g = a.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vel, t + 0.045);
    g.gain.setTargetAtTime(vel * 0.8, t + 0.06, 0.2);
    g.gain.setTargetAtTime(0.0001, t + dur, 0.06);
    o1.connect(mute);
    o2.connect(sq).connect(mute);
    mute.connect(lp).connect(g).connect(leadBus);
    for (const o of [o1, o2, vib]) {
      o.start(t);
      o.stop(t + dur + 0.4);
    }
    song.notes++;
  }

  /** Cuerdas de tensión sobre la dominante (solo con la música a tope). */
  function strings(t: number, midis: number[], dur: number) {
    const lp = a.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 1100;
    const g = a.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.06, t + dur * 0.6);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    lp.connect(g).connect(padBus);
    for (const m of midis)
      for (const d of [-7, 7]) {
        const o = a.createOscillator();
        o.type = 'sawtooth';
        o.frequency.value = mtof(m);
        o.detune.value = d;
        o.connect(lp);
        o.start(t);
        o.stop(t + dur + 0.1);
      }
  }

  // ---------- Partitura ----------
  function bassLine(bar: number): [beat: number, midi: number, dur: number][] {
    const [r, kind] = chordAt(bar);
    const tones = TONES[kind];
    const root = inRange(bassRoot + r, 33, 46);
    const next = inRange(bassRoot + chordAt(bar + 1)[0], 33, 46);
    // Al principio, «a dos»: blancas en la 1 y la 3.
    if (song.intensity < 0.2) return [[0, root, 1.9], [2, inRange(root + tones[2], 33, 50), 1.9]];
    const pick = (opts: number[]) => opts[Math.floor(rnd() * opts.length)];
    const b2 = inRange(root + pick([tones[1], tones[2], 12]), 33, 52);
    const b3 = inRange(root + pick([tones[2], tones[3], 9]), 33, 52);
    const b4 = next + (rnd() < 0.5 ? -1 : 1);
    return [[0, root, 0.95], [1, b2, 0.9], [2, b3, 0.9], [3, b4, 0.85]];
  }

  function compPattern(): [number, number][] {
    const i = song.intensity;
    if (i < 0.2) return rnd() < 0.6 ? [[0, 3.6]] : [];
    const opts: [number, number][][] = [
      [[0, 0.5], [1.67, 0.9]],
      [[1.67, 0.33], [3, 0.6]],
      [[0.67, 0.33], [2.67, 0.9]],
      [[0, 1.8], [2.67, 0.33]],
    ];
    return opts[Math.floor(rnd() * opts.length)];
  }

  let phraseBusyUntil = -1;
  function leadPhrase(bar: number, t0: number, motif: boolean) {
    const bd = beatDur();
    const vel = 0.16 + song.intensity * 0.06;
    if (motif) {
      for (const [b, d, n] of MOTIF) horn(t0 + b * bd, leadRoot + n + 12 * (n === 0 ? 1 : 0), d * bd * 0.95, vel);
      phraseBusyUntil = bar + 2;
      return;
    }
    let deg = Math.floor(rnd() * BLUES.length) + BLUES.length; // a partir de la octava de arriba
    for (let k = 0; k < 2; k++) {
      const cell = CELLS[Math.floor(rnd() * CELLS.length)];
      const [cr, kind] = chordAt(bar + k);
      cell.forEach(([b, d], j) => {
        deg = Math.max(2, Math.min(BLUES.length * 2 + 2, deg + Math.floor(rnd() * 5) - 2));
        let m = leadRoot + BLUES[deg % BLUES.length] + 12 * Math.floor(deg / BLUES.length) - 12;
        // La última nota de la frase cae en una nota del acorde.
        if (k === 1 && j === cell.length - 1) {
          const opts = TONES[kind].map((x) => inRange(leadRoot + cr + x, leadRoot - 2, leadRoot + 14));
          m = opts.reduce((best, x) => (Math.abs(x - m) < Math.abs(best - m) ? x : best), opts[0]);
        }
        horn(t0 + (k * 4 + b) * bd, m, d * bd * 0.92, vel * (0.85 + rnd() * 0.25));
      });
    }
    phraseBusyUntil = bar + 2;
  }

  function scheduleBar(bar: number, t: number) {
    const bd = beatDur();
    const swing = bd * (2 / 3);
    const i = song.intensity;
    const [r, kind] = chordAt(bar);
    const cycle = bar % 32;

    for (const [b, m, d] of bassLine(bar)) bass(t + b * bd, m, d * bd, 0.5);

    for (let b = 0; b < 4; b++) {
      const tb = t + b * bd;
      ride(tb, b % 2 ? 0.3 : 0.26);
      if (b % 2 && i >= 0.12) ride(tb + swing, 0.2);
      if (b % 2 && i >= 0.12) chick(tb);
      if (b % 2 && i >= 0.35) brush(tb, 0.3);
      if (b % 2 === 0) kick(tb, i >= 0.35 ? 0.09 : 0.06);
      if (b === 2 && i >= 0.6 && rnd() < 0.4) brush(tb + swing, 0.12);
    }
    // Redoble de escobillas al final de cada frase de 8 compases
    if (cycle % 8 === 7 && i >= 0.6) for (let k = 0; k < 3; k++) brush(t + 3 * bd + (k * bd) / 3, 0.16 + k * 0.05);

    const voices = VOICING[kind].map((x) => inRange(leadRoot - 12 + r + x, 52, 74)).sort((x, y) => x - y);
    for (const [b, d] of compPattern()) keys(t + b * bd, voices, d * bd, 0.07);

    if (kind === '7b9' && i >= 0.67) strings(t, [inRange(leadRoot + r + 4, 60, 72), inRange(leadRoot + r + 10, 60, 72)], 4 * bd);

    // La trompeta: el tema al empezar cada vuelta; después, frases sueltas cada vez más a menudo.
    if (bar <= phraseBusyUntil || i < 0.3 || cycle % 4 !== 0) return;
    if (cycle === 0) leadPhrase(bar, t, true);
    else if (rnd() < 0.15 + i * 0.6) leadPhrase(bar, t, false);
  }

  let bar = 0;
  let next = start;
  const song: Song = {
    intensity: 0,
    bpm,
    notes: 0,
    scheduleUntil(t) {
      while (next < t) {
        scheduleBar(bar, next);
        next += 4 * beatDur();
        bar++;
      }
    },
    resync(t) {
      if (next < t - 0.05) next = t + 0.08;
    },
    stop() {
      for (const s of longLived) {
        try {
          s();
        } catch {
          /* ya parado */
        }
      }
      try {
        master.disconnect();
      } catch {
        /* ya desconectado */
      }
    },
  };
  return song;
}

// ---------- Reproductor en vivo ----------

let want: { seed: string; intensity: number; level: number } | null = null;
let out: GainNode | null = null;
let song: Song | null = null;
let timer: ReturnType<typeof setInterval> | null = null;
let duck = 1;

function enabled() {
  return !!want && audioPrefs().music && local.get().profile.sound;
}

function level() {
  return VOLUME * (want?.level ?? 1) * duck;
}

function stopNow() {
  if (timer) clearInterval(timer);
  timer = null;
  const a = out ? audio() : null;
  const old = out;
  const oldSong = song;
  out = null;
  song = null;
  if (old && a) {
    try {
      old.gain.setTargetAtTime(0, a.currentTime, 0.5);
    } catch {
      /* nada */
    }
    setTimeout(() => {
      oldSong?.stop();
      old.disconnect();
    }, 2500);
  } else oldSong?.stop();
  setAmbientPad(true);
}

function start() {
  const a = audio();
  if (!a || !want) return;
  out = a.createGain();
  out.gain.value = 0.0001;
  out.connect(a.destination);
  out.gain.setTargetAtTime(level(), a.currentTime + 0.1, 1.5);
  song = createSong(a, out, want.seed);
  song.intensity = want.intensity;
  setAmbientPad(false);
  const tick = () => {
    if (!song) return;
    song.resync(a.currentTime);
    // En segundo plano los temporizadores van a 1 por segundo: se programa más adelante.
    song.scheduleUntil(a.currentTime + (document.hidden ? 2.5 : 0.6));
  };
  tick();
  timer = setInterval(tick, 150);
}

function apply() {
  const on = enabled();
  if (!on) {
    if (out || song) stopNow();
    return;
  }
  if (song && (song as any).__seed !== want!.seed) stopNow();
  if (!song) {
    start();
    if (song) (song as any).__seed = want!.seed;
  } else {
    song.intensity = want!.intensity;
    const a = audio();
    if (out && a) out.gain.setTargetAtTime(level(), a.currentTime, 0.8);
  }
}

/** Pone la música de un caso (o la quita con null). `intensity` de 0 a 1; `level` escala el volumen. */
export function playMusic(seed: string | null, intensity = 0, lvl = 1) {
  want = seed ? { seed, intensity: Math.max(0, Math.min(1, intensity)), level: lvl } : null;
  apply();
}

/** Música mientras el componente está montado. */
export function useMusic(seed: string | null | undefined, intensity: number, lvl = 1) {
  const prefs = useAudioPrefs();
  const { profile } = useLocal();
  const step = Math.round(intensity * 20) / 20;
  useEffect(() => {
    playMusic(seed ?? null, step, lvl);
  }, [seed, step, lvl, prefs.music, profile.sound]);
  useEffect(() => () => playMusic(null), []);
}

onSpeaking((on) => {
  duck = on ? 0.3 : 1;
  const a = out ? audio() : null;
  if (out && a) out.gain.setTargetAtTime(level(), a.currentTime, on ? 0.15 : 1);
});

onAudioRebuild(() => {
  if (timer) clearInterval(timer);
  timer = null;
  song = null;
  out = null;
  apply();
});

/** Cómo va la investigación: de 0 a 1 según las tareas resueltas, y a tope en la votación final. */
export function musicIntensity(state: RoomState, totalTasks: number) {
  if (state.vote && !state.vote.revealedAt) return 1;
  const solved = Object.keys(state.solved).length;
  return totalTasks ? Math.min(0.95, solved / totalTasks) : 0;
}

/** Sin tele, la música suena en un solo móvil: el del primer jugador conectado (normalmente quien abrió la sala). */
export function musicHost(state: RoomState, now: number) {
  return state.players.find((p) => now - p.seenAt < HOST_STALE_MS)?.id ?? state.players[0]?.id;
}

/** ¿Suena la música en este móvil? Con tele, nunca (suena allí); sin tele, solo en el del anfitrión. */
export function musicHere(state: RoomState, playerId: string, now: number) {
  return !tvPresent(state, now) && musicHost(state, now) === playerId;
}

/** Para las pruebas automáticas: si suena, con qué semilla, a qué intensidad y cuántas notas lleva. */
(globalThis as any).__mcMusic = () => ({ playing: !!song, seed: want?.seed ?? null, intensity: song?.intensity ?? 0, notes: song?.notes ?? 0, bpm: song?.bpm ?? 0 });
