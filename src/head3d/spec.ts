// Fase 50: qué lleva una cabeza. Lo rellena look.ts a partir de los rasgos de cada personaje, y el editor de avatar.
import type { Weights } from './mesh';

export interface HeadSpec {
  /** Estilo: 0, realista; 1, de videojuego (lo normal). */
  toon?: number;
  /** Cejas dibujadas: inclinación (positiva, el extremo más alto: severa), arco, grosor y altura. */
  brows?: { tilt: number; arch: number; thick: number; lift?: number };
  /** Rasgos de la cara (nombres de base.bin) y su fuerza. */
  shape: Weights;
  /** Piel: la textura (sexo, edad y origen) y el tono al que se lleva. */
  skin: string;
  tone: string;
  /** Iris. */
  eyes: string;
  brow: string;
  /** Color del pelo y cuántas canas (0–1). */
  hairColor: string;
  grey: number;
  /** Peinado (una pieza) y pelo muy corto pegado a la cabeza (0–1), con o sin coronilla. */
  hair?: string;
  /** Cuánto se ahueca el pelo (1, tal cual) y si va con la raya al otro lado. */
  puff?: number;
  flip?: boolean;
  shaved?: { sides: number; top: number };
  /** Barba: la sombra de unos días (0–1) y la pieza. */
  stubble: number;
  beard?: 'goatee';
  /** Barba o bigote con volumen (una pieza). */
  beardPiece?: string;
  glasses?: 'round' | 'rect' | 'shades';
  hat?: { piece: string; tint?: string };
  cloth: { piece: string; tint?: string };
  lipstick?: string;
  earrings?: 'gold' | 'pearl';
  /** Complementos del oficio, y su color (pañuelo, galones). */
  extras?: Extra[];
  accent?: string;
  /** Lo mismo siempre para la misma persona (ladeo de la cabeza, asimetrías). */
  seed: number;
}

/** Complementos hechos a mano (extras.ts). */
export type Extra = 'buttons' | 'neckerchief' | 'cap' | 'badge' | 'stethoscope' | 'lanyard' | 'strap' | 'necklace';

/** Los gestos: nombres sin la «u-» de base.bin. */
export type Unit =
  | 'blink' | 'wide' | 'squint' | 'open' | 'lips' | 'pucker' | 'funnel' | 'stretch' | 'smile' | 'smirk' | 'frown' | 'press'
  | 'browup' | 'worry' | 'browdown' | 'sneer';
export const UNITS: Unit[] = ['blink', 'wide', 'squint', 'open', 'lips', 'pucker', 'funnel', 'stretch', 'smile', 'smirk', 'frown', 'press', 'browup', 'worry', 'browdown', 'sneer'];
export type Pose = Partial<Record<Unit, number>>;
