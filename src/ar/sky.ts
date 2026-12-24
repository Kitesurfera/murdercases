// Fase 44: el cielo de la hora del crimen. Por la ventana de la habitación 3D se ve la hora y el tiempo que
// hacía cuando murió la víctima (la pista de la hora de la muerte), y por ella entra la luz del sol o de la luna.
// Nada de este archivo toca three ni el DOM: lo usan la habitación, el visor y las pruebas.
import { CAMPAIGNS } from '../game/campaign';
import type { Ambience, Case } from '../game/types';
import type { Era } from './era';

/** Lo que se ve por la ventana. */
export type SkyView = 'city' | 'country' | 'sea' | 'snow';
export type SkyPhase = 'night' | 'dawn' | 'day' | 'dusk';

/** Lo que el caso dice del cielo: la hora (minutos desde medianoche), el mes, si se sabe, y el paisaje. */
export interface SkyIn {
  min: number;
  month?: number;
  view: SkyView;
}

/** Casos cuyo mes no sale de la temporada de su campaña. */
const MONTH: Record<string, number> = { ventisca: 1 };
/** Paisajes que no salen del ambiente ni de la época. */
const VIEW: Record<string, SkyView> = { ventisca: 'snow', 'europa-1': 'snow', 'europa-4': 'snow', 'relojero-3': 'country' };

/** La hora del crimen: la de la pista de la hora de la muerte (el centro del intervalo si lo hay). */
export function crimeMinutes(c: Pick<Case, 'clues'>): number | undefined {
  const tod = Object.values(c.clues).find((x) => x.tod && x.time != null);
  if (!tod || tod.time == null) return undefined;
  const t = tod.until != null ? (tod.time + tod.until) / 2 : tod.time;
  return ((Math.round(t) % 1440) + 1440) % 1440;
}

export function caseSky(c: Pick<Case, 'id' | 'clues' | 'ambience'>, era: Era): SkyIn | undefined {
  const min = crimeMinutes(c);
  if (min === undefined) return undefined;
  const camp = CAMPAIGNS.find((k) => k.chapters.includes(c.id));
  const month = MONTH[c.id] ?? camp?.season?.from[0];
  const view: SkyView = VIEW[c.id] ?? (c.ambience === 'sea' ? 'sea' : era === 'rustic' ? 'country' : 'city');
  return { min, month, view };
}

/** Salida y puesta del sol en España (hora local, en minutos) por meses; sin mes, la de un día de primavera. */
const SUN: Record<number, [number, number]> = {
  1: [515, 1100],
  2: [495, 1125],
  3: [470, 1160],
  4: [465, 1250],
  5: [425, 1285],
  6: [405, 1305],
  7: [420, 1305],
  8: [450, 1275],
  9: [480, 1225],
  10: [510, 1180],
  11: [490, 1080],
  12: [515, 1070],
};
const SPRING: [number, number] = [465, 1215];

/** Altura del sol en grados (negativa de noche): un arco entre la salida y la puesta, y otro por debajo. */
export function sunElevation(min: number, month?: number): number {
  const [rise, set] = (month && SUN[month]) || SPRING;
  const m = ((min % 1440) + 1440) % 1440;
  const peak = month ? 72 - 46 * Math.abs(((month - 6.5) / 6) % 2) : 55;
  if (m >= rise && m <= set) return peak * Math.sin((Math.PI * (m - rise)) / (set - rise));
  const night = 1440 - (set - rise);
  const after = (m - set + 1440) % 1440;
  // De noche el sol baja deprisa: el crepúsculo dura menos de una hora.
  return -60 * Math.sin((Math.PI * after) / night);
}

export function phaseOf(elev: number, min: number): SkyPhase {
  if (elev >= 15) return 'day';
  if (elev <= -10) return 'night';
  return min < 780 ? 'dawn' : 'dusk';
}

/** Lo que entra por la ventana: sol directo, luna, la claridad gris de un día nublado o nada. */
export type SkyLightKind = 'sun' | 'moon' | 'diffuse' | null;

export interface Sky {
  min: number;
  view: SkyView;
  phase: SkyPhase;
  /** Altura del sol (grados). */
  elev: number;
  /** 0 despejado … 1 cubierto (lluvia, ventisca). */
  overcast: number;
  rain: boolean;
  snow: boolean;
  /** Fracción iluminada de la luna (0 nueva … 1 llena). */
  moon: number;
  /** Colores del cielo: arriba y en el horizonte. */
  top: string;
  horizon: string;
  /** Ventanas encendidas en los edificios de enfrente (0–1). */
  lit: number;
  /** Lo claro que se ve el cristal (emisivo). */
  glow: number;
  light: { kind: SkyLightKind; color: string; power: number; elev: number; az: number };
}

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
function lerpHex(a: string, b: string, t: number): string {
  const pa = parseInt(a.slice(1), 16);
  const pb = parseInt(b.slice(1), 16);
  const ch = (s: number) => Math.round(lerp((pa >> s) & 255, (pb >> s) & 255, t));
  return '#' + ((ch(16) << 16) | (ch(8) << 8) | ch(0)).toString(16).padStart(6, '0');
}
/** Color en una rampa [valor, color] ordenada de mayor a menor valor. */
function ramp(stops: [number, string][], v: number): string {
  if (v >= stops[0][0]) return stops[0][1];
  for (let i = 1; i < stops.length; i++) {
    const [a, ca] = stops[i - 1];
    const [b, cb] = stops[i];
    if (v >= b) return lerpHex(cb, ca, (v - b) / (a - b));
  }
  return stops[stops.length - 1][1];
}
/** El gris de un cielo cubierto con la misma luz. */
function grey(c: string, dim = 1): string {
  const p = parseInt(c.slice(1), 16);
  const l = Math.round(((((p >> 16) & 255) * 0.3 + ((p >> 8) & 255) * 0.55 + (p & 255) * 0.15) * dim) | 0);
  const g = (x: number) => Math.max(0, Math.min(255, x));
  return '#' + ((g(l - 4) << 16) | (g(l) << 8) | g(l + 6)).toString(16).padStart(6, '0');
}

const TOP: [number, string][] = [
  [30, '#3f78c0'],
  [12, '#5384c0'],
  [3, '#4a64a0'],
  [-3, '#2a3866'],
  [-8, '#131c3c'],
  [-14, '#060a14'],
];
const HORIZON: [number, string][] = [
  [30, '#b4d0ea'],
  [12, '#ead6b0'],
  [3, '#f39a5c'],
  [-3, '#cf6e62'],
  [-8, '#3e4270'],
  [-14, '#1a2438'],
];
const SUNLIGHT: [number, string][] = [
  [35, '#fff4e4'],
  [15, '#ffe6c0'],
  [5, '#ffbc7c'],
  [0, '#ff9a5a'],
];

/**
 * El cielo de una hora y un tiempo. Sin datos del caso, una noche despejada de ciudad a las once (lo que se
 * veía hasta la fase 43). `seed` decide la luna y de qué lado entra la luz.
 */
export function skyOf(s: SkyIn | undefined, ambience: Ambience | undefined, seed: number): Sky {
  const min = s?.min ?? 23 * 60;
  const view = s?.view ?? 'city';
  const elev = sunElevation(min, s?.month);
  const phase = phaseOf(elev, min);
  const snow = view === 'snow';
  const rain = !snow && ambience === 'rain';
  const overcast = snow || rain ? 1 : ambience === 'wind' ? 0.45 : ambience === 'sea' ? 0.2 : 0.1;
  const u = Math.abs(seed | 0);
  const moon = [0.15, 0.4, 0.7, 0.95, 1, 0.85, 0.55, 0.25][u % 8];
  let top = ramp(TOP, elev);
  let horizon = ramp(HORIZON, elev);
  if (overcast >= 1) {
    // Cubierto: gris, más oscuro con lluvia; de noche, el resplandor anaranjado de la ciudad en las nubes.
    const dim = rain ? 0.78 : 0.95;
    top = grey(lerpHex(top, '#8d97a3', elev > 0 ? 0.55 : 0.12), dim);
    horizon = grey(lerpHex(horizon, '#b0b6bd', elev > 0 ? 0.55 : 0.12), dim);
    if (elev < -8 && view === 'city') horizon = lerpHex(horizon, '#3a2c26', 0.6);
  } else if (overcast > 0.3) {
    top = lerpHex(top, grey(top), 0.3);
  }
  const lit = elev >= 6 ? 0.04 : elev >= -4 ? 0.22 : min >= 60 && min < 360 ? 0.16 : 0.38;
  const glow = elev >= 15 ? 0.95 : elev >= 0 ? 0.8 : elev >= -8 ? 0.6 : 0.45;
  // La luz que entra: por la mañana de un lado y por la tarde del otro.
  const side = u % 2 ? 1 : -1;
  const az = side * Math.max(-1, Math.min(1, (min - 825) / 360)) * 38;
  let light: Sky['light'];
  if (elev > 0 && overcast < 1) {
    const warm = ramp(SUNLIGHT, elev);
    light = { kind: 'sun', color: warm, power: Math.min(1, 0.35 + elev / 30) * (1 - overcast * 0.6), elev: Math.max(38, Math.min(62, elev)), az };
  } else if (elev > -6) {
    // Nublado de día o la claridad del crepúsculo: una luz blanda, sin sombras marcadas.
    light = { kind: 'diffuse', color: elev > 0 ? '#dfe6ee' : lerpHex('#8fa0c8', '#e0a080', Math.max(0, (elev + 6) / 6)), power: elev > 0 ? 0.45 : 0.2, elev: 50, az };
  } else if (overcast < 0.6 && moon >= 0.4) {
    light = { kind: 'moon', color: '#9db4e6', power: moon * (1 - overcast), elev: 46, az: side * -20 };
  } else light = { kind: null, color: '#000000', power: 0, elev: 45, az: 0 };
  return { min, view, phase, elev, overcast, rain, snow, moon, top, horizon, lit, glow, light };
}
