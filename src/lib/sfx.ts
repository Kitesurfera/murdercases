// Efectos de sonido sintetizados con Web Audio (sin archivos). Compensan que Safari en iPhone no vibra.
import { local } from './storage';

export type Sfx = 'tap' | 'type' | 'success' | 'error' | 'clue' | 'unlock' | 'stamp' | 'siren' | 'shutter';

let ctx: AudioContext | null = null;
let master: GainNode | null = null;

function audio(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (!ctx) {
    const C = window.AudioContext ?? (window as any).webkitAudioContext;
    if (!C) return null;
    ctx = new C();
    master = ctx.createGain();
    master.gain.value = 0.28;
    master.connect(ctx.destination);
  }
  if (ctx.state === 'suspended') ctx.resume().catch(() => {});
  return ctx;
}

/** iOS solo deja sonar audio tras un gesto: se desbloquea con el primer toque. */
export function installAudioUnlock() {
  if (typeof window === 'undefined') return;
  const unlock = () => {
    const a = audio();
    if (a) {
      // Un buffer vacío "despierta" el audio en Safari.
      const src = a.createBufferSource();
      src.buffer = a.createBuffer(1, 1, 22050);
      src.connect(a.destination);
      src.start(0);
    }
    window.removeEventListener('pointerdown', unlock);
  };
  window.addEventListener('pointerdown', unlock, { passive: true });
}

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

export function sfx(name: Sfx) {
  if (!local.get().profile.sound) return;
  const a = audio();
  if (!a || !master) return;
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
  }
}
