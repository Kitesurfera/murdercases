// Fase 41B: los labios del sospechoso siguen a su voz.
// Con voz grabada (paquetes Kokoro y Azure), la boca sale del propio audio: cuánto se abre, de la energía; cuánto se
// estira (e, i, s) o se redondea (o, u), del timbre (agudos frente a graves, por la energía de la derivada). Con la voz
// del aparato no hay audio que mirar: la boca sale del texto, letra a letra, y se ajusta con los avisos de palabra
// (`onboundary`) cuando el navegador los da.

/** La boca en un instante: cuánto se abre y cuánto se estira (0 redonda, 1 estirada). */
export interface Mouth {
  open: number;
  wide: number;
}

export const CLOSED: Mouth = { open: 0, wide: 0.5 };

/** La boca a lo largo de una frase, a `fps` fotogramas por segundo. */
export interface MouthTrack {
  fps: number;
  open: number[];
  wide: number[];
}

const clamp = (v: number, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));
const r3 = (v: number) => Math.round(v * 1000) / 1000;

function percentile(xs: number[], p: number): number {
  if (!xs.length) return 0;
  const s = [...xs].sort((a, b) => a - b);
  return s[Math.min(s.length - 1, Math.max(0, Math.round((s.length - 1) * p)))];
}

/**
 * La boca a partir del audio (muestras mono). Energía por ventana → apertura, relativa a lo más fuerte de la frase
 * (así da igual el volumen de la grabación); timbre (derivada / señal) → estirada o redonda, relativo a la propia voz
 * (así da igual la voz y la frecuencia de muestreo); las sibilantes cierran los dientes y estiran.
 */
export function audioTrack(samples: Float32Array, sampleRate: number, fps = 60): MouthTrack {
  const hop = Math.max(1, Math.round(sampleRate / fps));
  const win = hop * 2;
  const n = Math.max(1, Math.ceil(samples.length / hop));
  const db: number[] = [];
  const bright: number[] = [];
  for (let i = 0; i < n; i++) {
    const a = Math.max(0, i * hop - (hop >> 1));
    const b = Math.min(samples.length, a + win);
    let e = 0;
    let ed = 0;
    for (let k = a; k < b; k++) {
      const x = samples[k];
      const dx = k > 0 ? x - samples[k - 1] : 0;
      e += x * x;
      ed += dx * dx;
    }
    const len = Math.max(1, b - a);
    const rms = Math.sqrt(e / len);
    db.push(20 * Math.log10(rms + 1e-7));
    bright.push(rms > 1e-5 ? Math.sqrt(ed / len) / rms : 0);
  }
  // Lo más fuerte de la frase (sin contar picos sueltos) y el suelo de ruido.
  const loud = percentile(db, 0.95);
  const floor = Math.max(loud - 34, percentile(db, 0.1) + 6);
  const rawOpen = db.map((v) => clamp((v - floor) / Math.max(8, loud - floor)) ** 1.6);
  // El timbre de la propia voz: entre lo más grave y lo más agudo de sus vocales.
  const voiced = bright.filter((_, i) => rawOpen[i] > 0.35);
  // (Las sibilantes, muy agudas, quedan por encima: no cuentan para el «agudo» de las vocales.)
  const lo = percentile(voiced, 0.15);
  const hi = Math.max(lo + 1e-3, percentile(voiced, 0.65));
  const open: number[] = [];
  const wide: number[] = [];
  let o = 0;
  let w = 0.5;
  for (let i = 0; i < n; i++) {
    const t = clamp((bright[i] - lo) / (hi - lo));
    // Sibilante: mucho más agudo que sus vocales; los dientes casi cerrados y los labios estirados.
    const fric = rawOpen[i] > 0.05 ? clamp((bright[i] - 1.5 * hi) / hi) : 0;
    const targetO = rawOpen[i] * (1 - 0.7 * fric);
    const targetW = rawOpen[i] > 0.05 ? clamp(Math.max(t, fric * 0.9)) : 0.5;
    // Abre deprisa y cierra algo más despacio (los labios no son instantáneos).
    o += (targetO - o) * (targetO > o ? 0.65 : 0.4);
    w += (targetW - w) * 0.35;
    open.push(r3(o));
    wide.push(r3(w));
  }
  return { fps, open, wide };
}

/** La boca en el segundo `t` de la pista (entre fotogramas, interpolada). Fuera de la pista, cerrada. */
export function sampleTrack(track: MouthTrack, t: number): Mouth {
  const x = t * track.fps;
  if (!(x >= 0) || x > track.open.length - 1) return CLOSED;
  const i = Math.floor(x);
  const f = x - i;
  const j = Math.min(track.open.length - 1, i + 1);
  return { open: track.open[i] + (track.open[j] - track.open[i]) * f, wide: track.wide[i] + (track.wide[j] - track.wide[i]) * f };
}

/** Lo que dura (en letras) cada signo: una pausa en la coma, más en el punto. */
const PAUSE: Record<string, number> = { ',': 3, ';': 4, ':': 4, '.': 6, '…': 7, '?': 6, '!': 6, '—': 3, '-': 1 };

/** Forma de cada vocal: a abierta, e e i estiradas, o y u redondas. */
const VOWEL: Record<string, Mouth> = {
  a: { open: 0.95, wide: 0.55 },
  e: { open: 0.6, wide: 0.8 },
  i: { open: 0.4, wide: 1 },
  o: { open: 0.75, wide: 0.15 },
  u: { open: 0.45, wide: 0 },
  y: { open: 0.4, wide: 0.95 },
};

/** Forma de cada consonante: m, b, p cierran; f y v muerden el labio; s, z, c… los dientes casi juntos. */
function consonant(ch: string, next: string): Mouth | null {
  if ('mbpw'.includes(ch)) return { open: 0, wide: 0.45 };
  if ('fv'.includes(ch)) return { open: 0.12, wide: 0.55 };
  if ('szxçß'.includes(ch) || (ch === 'c' && 'eiéí'.includes(next))) return { open: 0.18, wide: 0.85 };
  if ('lnrdtñ'.includes(ch)) return { open: 0.3, wide: 0.6 };
  if ('kgqjhc'.includes(ch)) return { open: 0.35, wide: 0.5 };
  return null;
}

/** Quita acentos (á → a) sin tocar la ñ ni la ç. */
function base(ch: string): string {
  if (ch === 'ñ' || ch === 'ç') return ch;
  return ch.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
}

/**
 * La boca a partir del texto (para la voz del aparato): cada letra dura 1/cps segundos, las vocales abren con su
 * forma, las consonantes cierran o muerden, los espacios y signos cierran (los signos con pausa). Devuelve también
 * cuándo empieza cada letra, para ajustarla con los avisos de palabra del navegador.
 */
export function textTrack(text: string, cps = 14, fps = 60): { track: MouthTrack; charTimes: number[] } {
  const chars = [...text.toLowerCase()];
  const charTimes: number[] = [];
  const keys: { t: number; m: Mouth }[] = [{ t: 0, m: CLOSED }];
  let t = 0.04;
  const step = 1 / cps;
  chars.forEach((raw, i) => {
    charTimes.push(t);
    const ch = base(raw);
    const next = base(chars[i + 1] ?? '');
    if (VOWEL[ch]) {
      keys.push({ t: t + step * 0.45, m: VOWEL[ch] });
      t += step * 1.1;
    } else if (/\p{L}/u.test(ch)) {
      const m = consonant(ch, next);
      if (m) keys.push({ t: t + step * 0.4, m });
      t += step * (ch === 'h' ? 0.4 : 0.9);
    } else if (/\d/.test(ch)) {
      // Un número se dice con varias sílabas.
      keys.push({ t: t + step, m: VOWEL.e }, { t: t + step * 2.2, m: { open: 0.3, wide: 0.6 } }, { t: t + step * 3.2, m: VOWEL.o });
      t += step * 4;
    } else {
      const p = PAUSE[ch] ?? (ch === ' ' ? 0.6 : 0);
      if (p) keys.push({ t: t + step * 0.3, m: { open: ch === ' ' ? 0.12 : 0, wide: 0.5 } });
      t += step * p;
    }
  });
  keys.push({ t: t + 0.08, m: CLOSED });
  const n = Math.ceil((t + 0.1) * fps) + 1;
  const open: number[] = [];
  const wide: number[] = [];
  let k = 0;
  for (let f = 0; f < n; f++) {
    const time = f / fps;
    while (k < keys.length - 2 && keys[k + 1].t <= time) k++;
    const a = keys[k];
    const b = keys[Math.min(keys.length - 1, k + 1)];
    const u = b.t > a.t ? clamp((time - a.t) / (b.t - a.t)) : 1;
    // Curva suave entre posiciones (como una boca de verdad, no a saltos).
    const s = u * u * (3 - 2 * u);
    open.push(r3(a.m.open + (b.m.open - a.m.open) * s));
    wide.push(r3(a.m.wide + (b.m.wide - a.m.wide) * s));
  }
  return { track: { fps, open, wide }, charTimes };
}

/**
 * Un reloj para la boca de la voz del aparato: empieza al hablar y, en cada aviso de palabra, se pone en la hora
 * de esa letra (si el navegador va más deprisa o más despacio de lo calculado, la boca le sigue).
 */
export class TextMouth {
  private t0: number;
  constructor(
    readonly track: MouthTrack,
    private charTimes: number[],
    now: number,
  ) {
    this.t0 = now;
  }
  /** El navegador dice que va por la letra `index` del texto. */
  boundary(index: number, now: number) {
    const at = this.charTimes[Math.min(this.charTimes.length - 1, Math.max(0, index))];
    if (at !== undefined) this.t0 = now - at;
  }
  at(now: number): Mouth {
    return sampleTrack(this.track, now - this.t0);
  }
}
