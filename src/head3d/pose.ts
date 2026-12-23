// Fase 50C: del ánimo y los gestos de la cara viva (faceMotion) a los músculos de la cabeza 3D. Puro.
import type { Face, Mood } from '../ui/face';
import { restPose } from './look';
import { UNITS, type Pose } from './spec';

const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));

const MOODS: Record<Mood, Pose> = {
  calm: {},
  nervous: { worry: 0.45, wide: 0.12, press: 0.22, squint: 0.08 },
  angry: { browdown: 0.75, squint: 0.3, sneer: 0.3, press: 0.35, frown: 0.2 },
};

/** La cara en reposo de alguien, con su ánimo. */
export function moodPose(f: Face, mood: Mood = 'calm'): Pose {
  const p: Pose = { ...restPose(f) };
  const m = MOODS[mood];
  for (const u of UNITS) if (m[u]) p[u] = clamp((p[u] ?? 0) + m[u]!);
  if (mood !== 'calm') p.smirk = (p.smirk ?? 0) * (mood === 'angry' ? 0.2 : 0.5);
  return p;
}

/** Lo que la cara viva está haciendo ahora mismo (lo escribe FaceRig en el retrato). */
export interface Now {
  gx: number;
  gy: number;
  lid: number;
  open: number;
  /** Ancho de la boca: 0,88 redonda – 1,12 estirada. */
  mw: number;
  talk: boolean;
  press: boolean;
  flinch: boolean;
  brow: boolean;
  swallow: boolean;
}
export const STILL: Now = { gx: 0, gy: 0, lid: 0, open: 0, mw: 1, talk: false, press: false, flinch: false, brow: false, swallow: false };

/** El gesto al que va la cara: reposo y ánimo, más lo de este momento. */
export function livePose(base: Pose, n: Now, t: number): Pose {
  const p: Pose = { ...base };
  const add = (u: keyof Pose, x: number) => (p[u] = clamp((p[u] ?? 0) + x));
  // al mirar abajo el párpado acompaña
  p.blink = clamp(Math.max(p.blink ?? 0, n.lid, n.gy > 0 ? n.gy * 0.35 : 0));
  if (n.talk) {
    const o = clamp(n.open);
    const w = (n.mw - 1) / 0.12; // -1 redonda, 1 estirada
    p.press = (p.press ?? 0) * (1 - o) * 0.4;
    p.smirk = (p.smirk ?? 0) * 0.5;
    add('open', o * 0.62);
    add('lips', o * 0.35);
    if (w < 0) {
      add('pucker', -w * (0.25 + o * 0.35));
      add('funnel', -w * o * 0.5);
    } else {
      add('stretch', w * (0.15 + o * 0.3));
      add('smile', w * o * 0.2);
    }
    // las cejas acompañan la frase
    add('browup', 0.12 + 0.12 * Math.sin(t * 2.4) + o * 0.12);
  }
  if (n.press && !n.talk) add('press', 0.85);
  if (n.swallow && !n.talk) add('press', 0.35);
  if (n.brow) {
    add('browup', 0.7);
    add('wide', 0.35);
  }
  if (n.flinch) {
    add('wide', 0.4);
    add('stretch', 0.35);
  }
  return p;
}

/** La cabeza: respira, se balancea y da respingos (radianes y unidades del busto). */
export function liveHead(n: Now, t: number, breath: number, sway: number, kick: number) {
  const b = Math.sin((t * 2 * Math.PI) / breath);
  return {
    turn: 0.035 * sway * Math.sin(t * 0.86) + 0.02 * Math.sin(t * 0.31 + 1) + n.gx * 0.07,
    nod: 0.012 * b + 0.012 * sway * Math.sin(t * 0.63 + 2) + n.gy * 0.05 + (n.talk ? n.open * 0.03 + 0.012 * Math.sin(t * 5.1) : 0) - kick * 0.09,
    tilt: 0.018 * sway * Math.sin(t * 0.47),
    y: 0.012 * b,
    z: -kick * 0.12,
  };
}
