// Qué pieza suena y cuánto silencio va entre una y otra (sin DOM: lo usan el reproductor y las pruebas).
import type { MusicMood, MusicTrack } from './musicTracks';

/** A partir de esta parte del caso resuelta, la música se anima. */
export const HOT_AT = 0.5;

/** Silencio entre pieza y pieza (ms), según el ambiente: solo queda el ambiente del caso. En la votación, ninguno. */
export const REST: Record<MusicMood, readonly [number, number]> = { calm: [40_000, 90_000], hot: [15_000, 35_000], verdict: [0, 0] };

/** De la intensidad (0 al empezar, 1 en la votación) al ambiente de la música. */
export function musicMood(intensity: number): MusicMood {
  return intensity >= 1 ? 'verdict' : intensity >= HOT_AT ? 'hot' : 'calm';
}

export function restMs(mood: MusicMood, rnd: () => number = Math.random): number {
  const [lo, hi] = REST[mood];
  return Math.round(lo + (hi - lo) * rnd());
}

/**
 * La siguiente pieza del ambiente pedido. Las de otra campaña no suenan; el tema de la campaña del caso,
 * si no ha sonado en las dos últimas, va primero; si no, la que hace más que no suena (a igualdad, al azar).
 * Así nunca se repite una pieza seguida y todas se turnan.
 */
export function pickTrack(tracks: readonly MusicTrack[], mood: MusicMood, campaign: string | null, recent: readonly string[], rnd: () => number = Math.random): MusicTrack | null {
  const pool = tracks.filter((t) => t.moods.includes(mood) && (!t.campaign || t.campaign === campaign));
  if (!pool.length) return null;
  const theme = pool.find((t) => t.campaign && !recent.slice(-2).includes(t.id));
  if (theme) return theme;
  const age = (t: MusicTrack) => {
    const i = recent.lastIndexOf(t.id);
    return i < 0 ? Infinity : recent.length - i;
  };
  const oldest = Math.max(...pool.map(age));
  const cands = pool.filter((t) => age(t) === oldest);
  return cands[Math.min(cands.length - 1, Math.floor(rnd() * cands.length))];
}

/** Añade una pieza al historial (las últimas 12). */
export function remember(recent: readonly string[], id: string): string[] {
  return [...recent, id].slice(-12);
}
