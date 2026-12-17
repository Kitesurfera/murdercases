// Fase 41A: la cara viva del sospechoso (interrogatorio y careo, en el móvil y en la tele).
// Aquí solo está lo que se puede probar sin pantalla: cuánto suda, cuándo parpadea, adónde mira, cuándo traga
// saliva y los gestos de un momento (el gesto de la mentira en los niveles fáciles y el respingo al apretarle).
// Lo que mueve la cara con estos números está en `useLiveFace` (LiveFace.ts) y en las clases `lf-*` del CSS.

/** Lo que necesita una cara para estar viva. */
export interface LiveSpec {
  /** Nervios del medidor (0–100). En el careo: tranquilo antes de la prueba, pillado después. */
  nerves: number;
  /** Quién es (la semilla de su voz): la cara reacciona cuando suena su voz. */
  seed?: string;
  /**
   * Niveles fáciles: un gesto leve al decir la mentira del careo (mirada abajo y a un lado, labios apretados,
   * tragar saliva). En los difíciles no se pasa: la cara solo sigue a los nervios y no delata nada.
   */
  tells?: boolean;
}

export type Rnd = () => number;

const clamp = (v: number, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));
const between = (rnd: Rnd, a: number, b: number) => a + (b - a) * rnd();

/** Lo que no cambia de un momento a otro: va en variables CSS del retrato. */
export interface LiveLook {
  /** Segundos por respiración. */
  breath: number;
  /** Cuánto se balancea la cabeza (grados). */
  sway: number;
  /** Sudor (0–1): gotas en la frente y brillo. */
  sweat: number;
  /** Rubor en mejillas y frente (0–1). */
  flush: number;
}

export function liveLook(nerves: number): LiveLook {
  const n = clamp(nerves / 100);
  return {
    breath: Math.round((4.4 - 2.6 * n) * 100) / 100,
    sway: Math.round((0.5 + 0.9 * n) * 100) / 100,
    sweat: Math.round(clamp((nerves - 55) / 35) * 100) / 100,
    flush: Math.round(clamp((nerves - 35) / 65) * 100) / 100,
  };
}

/** Milisegundos hasta el próximo parpadeo: tranquilo, cada 2,5–6 s; muy nervioso, cada 0,7–2 s. */
export function nextBlink(nerves: number, rnd: Rnd): number {
  if (nerves >= 75) return Math.round(between(rnd, 700, 2100));
  if (nerves >= 45) return Math.round(between(rnd, 1200, 3500));
  return Math.round(between(rnd, 2500, 6000));
}

/** Si el parpadeo es doble (más a menudo con nervios). */
export function doubleBlink(nerves: number, rnd: Rnd): boolean {
  return rnd() < 0.1 + clamp(nerves / 100) * 0.25;
}

/** Hacia dónde mira (desplazamiento de las pupilas, en unidades del retrato) y cuánto tiempo. */
export interface Gaze {
  gx: number;
  gy: number;
  /** Cuánto baja el párpado de arriba (0–1): mirar abajo lo baja un poco. */
  lid: number;
  hold: number;
}

/** El límite de las pupilas dentro del ojo. */
export const GAZE_X = 1.3;
export const GAZE_Y = 0.7;

/**
 * La siguiente mirada. Tranquilo: casi siempre a la cámara, con algún vistazo de lado. Nervioso: aparta la vista
 * a menudo, hacia abajo y a los lados, y vuelve enseguida. Enfadado: clava la mirada.
 */
export function nextGaze(nerves: number, rnd: Rnd, angry = false): Gaze {
  const side = rnd() < 0.5 ? -1 : 1;
  const camera = (hold: number): Gaze => ({ gx: round(between(rnd, -0.2, 0.2)), gy: round(between(rnd, -0.12, 0.12)), lid: 0, hold: Math.round(hold) });
  const away = (x: number, y: number, hold: number): Gaze => {
    const gy = round(clamp(y, -GAZE_Y, GAZE_Y));
    return { gx: round(clamp(side * x, -GAZE_X, GAZE_X)), gy, lid: gy > 0.3 ? round((gy - 0.3) * 0.6) : 0, hold: Math.round(hold) };
  };
  if (angry || nerves >= 100) return rnd() < 0.85 ? camera(between(rnd, 2000, 4200)) : away(0.6, -0.1, between(rnd, 400, 800));
  if (nerves >= 75)
    return rnd() < 0.35 ? camera(between(rnd, 500, 1300)) : away(between(rnd, 0.8, 1.3), between(rnd, 0.2, 0.7), between(rnd, 300, 1000));
  if (nerves >= 45)
    return rnd() < 0.5 ? camera(between(rnd, 900, 2200)) : away(between(rnd, 0.7, 1.2), between(rnd, 0.1, 0.6), between(rnd, 450, 1500));
  return rnd() < 0.75 ? camera(between(rnd, 1400, 3600)) : away(between(rnd, 0.5, 1), between(rnd, -0.25, 0.3), between(rnd, 500, 1200));
}

/** Milisegundos hasta que vuelve a tragar saliva. */
export function nextSwallow(nerves: number, rnd: Rnd): number {
  if (nerves >= 75) return Math.round(between(rnd, 5000, 10000));
  if (nerves >= 45) return Math.round(between(rnd, 9000, 18000));
  return Math.round(between(rnd, 25000, 45000));
}

/** Un paso de un gesto: a los `at` ms, lo que cambia. */
export interface Beat {
  at: number;
  /** Mirada fija (el bucle de miradas espera); null la devuelve a la cámara y al bucle. */
  gaze?: [number, number, number] | null;
  blink?: true;
  swallow?: true;
  /** Labios apretados durante estos ms. */
  press?: number;
  /** Respingo (cabeza atrás y cejas arriba) durante estos ms. */
  flinch?: number;
  /** Cejas arriba durante estos ms. */
  brows?: number;
}

/**
 * El gesto de la mentira (solo niveles fáciles): al empezar a hablar aparta la mirada abajo y a un lado,
 * aprieta los labios, vuelve a la cámara con dos parpadeos seguidos y traga saliva. Leve: dura dos segundos.
 */
export function tellBeats(side: 1 | -1): Beat[] {
  return [
    { at: 300, gaze: [side * 1.15, 0.55, 0.3] },
    { at: 450, press: 650 },
    { at: 1250, gaze: null },
    { at: 1450, blink: true },
    { at: 1650, blink: true },
    { at: 2050, swallow: true },
  ];
}

/**
 * El gesto de la mentira cuando suena su voz: mientras habla, solo la mirada (abajo y a un lado) y los parpadeos;
 * los labios apretados y el tragar saliva, al acabar la frase (`tellEndBeats`), que con la boca hablando no se ven.
 */
export function tellSpeakBeats(side: 1 | -1): Beat[] {
  return tellBeats(side).filter((b) => !b.press && !b.swallow);
}

/** Al acabar de decir la mentira: aprieta los labios y traga saliva. */
export function tellEndBeats(): Beat[] {
  return [
    { at: 120, press: 650 },
    { at: 650, swallow: true },
  ];
}

/** La boca al hablar, en variables CSS: `--open` (0–1) y `--mw` (ancho: redonda 0,88, estirada 1,12). */
export function mouthVars(open: number, wide: number): { open: number; mw: number } {
  return { open: round(clamp(open)), mw: round(0.88 + 0.24 * clamp(wide)) };
}

/** El respingo cuando una pregunta le aprieta (los nervios suben de golpe): en todos los niveles. */
export function startleBeats(side: 1 | -1, jump: number): Beat[] {
  const beats: Beat[] = [
    { at: 0, flinch: 420, brows: 650 },
    { at: 80, blink: true },
    { at: 260, gaze: [side * 0.9, 0.35, 0.15] },
    { at: 1100, gaze: null },
  ];
  if (jump >= 15) beats.push({ at: 1400, swallow: true });
  return beats;
}

/** Los niveles en los que la cara delata la mentira (los fáciles). */
export const TELL_MAX_LEVEL = 2;

/**
 * La cara del careo. Antes de la prueba está entera (lo tiene ensayado); pillado, nervioso. La declaración del careo
 * es siempre mentira: en los niveles fáciles se le escapa un gesto al decirla; en los difíciles, nada.
 */
export function confrontFace(c: { difficulty: number }, seed: string, solved: boolean): LiveSpec {
  return { nerves: solved ? 82 : 30, seed, tells: !solved && c.difficulty <= TELL_MAX_LEVEL };
}

/** Cuánto tienen que subir los nervios de golpe para el respingo. */
export const STARTLE_JUMP = 10;

const round = (v: number) => Math.round(v * 100) / 100;
