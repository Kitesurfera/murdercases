// Datos neutros (sin idioma) para el generador de casos.
import type { Ambience, Outfit } from '../types.js';

export const FEMALE = [
  'Lucía', 'Clara', 'Marta', 'Inés', 'Sofía', 'Irene', 'Julia', 'Nora', 'Alba', 'Vera', 'Olivia', 'Adela',
  'Rosa', 'Lena', 'Carmen', 'Beatriz', 'Paula', 'Silvia', 'Teresa', 'Camille', 'Chiara', 'Helena', 'Mia', 'Greta',
] as const;

export const MALE = [
  'Hugo', 'Marco', 'Mateo', 'Bruno', 'Daniel', 'Andrés', 'Óscar', 'Leo', 'Pablo', 'Iván', 'Samuel', 'Gabriel',
  'Julián', 'Rafael', 'Adrián', 'Simón', 'Martín', 'Emilio', 'Louis', 'Luca', 'Diego', 'Nicolás', 'Rodrigo', 'Felix',
] as const;

export const SURNAMES = [
  'Ferrer', 'Duarte', 'Lemaire', 'Bellini', 'Castro', 'Navarro', 'Olmedo', 'Rivas', 'Santos', 'Moreau', 'Quintana',
  'Herrera', 'Prieto', 'Salgado', 'Costa', 'Marín', 'Ibarra', 'Sorel', 'Aguirre', 'Montes', 'Valente', 'Roca',
  'Fontaine', 'Serrano', 'Lozano', 'Bravo', 'Esteve', 'Cardoso', 'Rossi', 'Varela', 'Novak', 'Albar',
] as const;

export const SETTING_IDS = ['hotel', 'yacht', 'mansion', 'theater', 'museum', 'train', 'lodge', 'studio'] as const;
export type SettingId = (typeof SETTING_IDS)[number];

export const SETTING_META: Record<SettingId, { emoji: string; bg: [string, string]; props: string[]; decoys: string[] }> = {
  hotel: { emoji: '🏨', bg: ['#3b2a20', '#100b08'], props: ['bed', 'window'], decoys: ['🛎️', '🍾', '🗝️'] },
  yacht: { emoji: '🛥️', bg: ['#1c3346', '#060d14'], props: ['porthole'], decoys: ['🧭', '🍸', '🎣'] },
  mansion: { emoji: '🕯️', bg: ['#2e2433', '#0c0a0f'], props: ['window', 'frame'], decoys: ['🕰️', '📜', '🎻'] },
  theater: { emoji: '🎭', bg: ['#4a1b1f', '#120607'], props: ['curtain'], decoys: ['💄', '🌹', '🎟️'] },
  museum: { emoji: '🏛️', bg: ['#2f2c26', '#0d0c0a'], props: ['frame'], decoys: ['🏺', '🗿', '🖼️'] },
  train: { emoji: '🚂', bg: ['#2b2a3a', '#09090f'], props: ['window'], decoys: ['🎫', '🧳', '☕'] },
  lodge: { emoji: '🏔️', bg: ['#22323a', '#070b0d'], props: ['window'], decoys: ['🧤', '🎿', '🫖'] },
  studio: { emoji: '📺', bg: ['#1f2433', '#07080c'], props: ['spot'], decoys: ['🎤', '🎬', '📼'] },
};

/** Ambiente sonoro de cada escenario. */
export const SETTING_AMBIENCE: Record<SettingId, Ambience> = {
  hotel: 'rain',
  yacht: 'sea',
  mansion: 'rain',
  theater: 'crowd',
  museum: 'night',
  train: 'train',
  lodge: 'wind',
  studio: 'hum',
};

/** Maqueta 3D: colores (suelo, paredes, acento) y muebles por escenario. */
export const SETTING_DIORAMA: Record<SettingId, { palette: [string, string, string]; props: ('bed' | 'table' | 'sofa' | 'desk' | 'shelf' | 'crate')[] }> = {
  hotel: { palette: ['#7a5a43', '#d9cbb3', '#7b2d3a'], props: ['bed', 'table'] },
  yacht: { palette: ['#a07a52', '#e6e2d6', '#1f4e79'], props: ['sofa', 'table'] },
  mansion: { palette: ['#5b3a24', '#3f4a3a', '#8b1e2d'], props: ['desk', 'shelf'] },
  theater: { palette: ['#3a2a22', '#6b1e24', '#d4af37'], props: ['table', 'crate'] },
  museum: { palette: ['#8c8478', '#d7d2c6', '#3d2f1f'], props: ['crate', 'table', 'shelf'] },
  train: { palette: ['#4a3b30', '#7a6a55', '#2b2a3a'], props: ['bed', 'table'] },
  lodge: { palette: ['#6b4a2e', '#a88b6a', '#7a2a1a'], props: ['sofa', 'table', 'crate'] },
  studio: { palette: ['#2a2d33', '#3c4250', '#2f6bff'], props: ['desk', 'crate', 'table'] },
};

/** Ropa de los retratos: `rels` en el orden de las relaciones de cada escenario, `occ` en el de los oficios de la víctima. */
export const SETTING_OUTFITS: Record<SettingId, { rels: Outfit[]; occ: Outfit[] }> = {
  hotel: { rels: ['suit', 'casual', 'chef', 'suit', 'suit', 'evening'], occ: ['suit', 'artist', 'suit'] },
  yacht: { rels: ['uniform', 'casual', 'suit', 'evening', 'sailor', 'evening'], occ: ['suit', 'evening', 'casual'] },
  mansion: { rels: ['casual', 'suit', 'butler', 'doctor', 'casual', 'artist'], occ: ['suit', 'artist', 'artist'] },
  theater: { rels: ['evening', 'artist', 'worker', 'suit', 'artist', 'smock'], occ: ['evening', 'artist', 'suit'] },
  museum: { rels: ['suit', 'press', 'evening', 'press', 'suit', 'artist'], occ: ['suit', 'smock', 'suit'] },
  train: { rels: ['casual', 'guard', 'uniform', 'suit', 'casual', 'press'], occ: ['suit', 'suit', 'artist'] },
  lodge: { rels: ['sport', 'sport', 'chef', 'photo', 'sport', 'doctor'], occ: ['sport', 'suit', 'sport'] },
  studio: { rels: ['suit', 'casual', 'press', 'press', 'worker', 'casual'], occ: ['suit', 'press', 'suit'] },
};

export const METHODS = ['blunt', 'stab', 'poison', 'strangle', 'fall'] as const;
/** Desde la versión 3 del generador también hay disparos (con balística). */
export const METHODS_V3 = [...METHODS, 'shot'] as const;
export type MethodId = (typeof METHODS_V3)[number];
/** Métodos que puede salir en un caso de esa versión del generador. */
export const methodsFor = (v: number | undefined): readonly MethodId[] => ((v ?? 1) >= 3 ? METHODS_V3 : METHODS);

/** Un emoji por cada una de las tres variantes de arma de cada método (mismo orden que en los textos). */
export const WEAPON_EMOJI: Record<MethodId, [string, string, string]> = {
  blunt: ['🏆', '🕯️', '🍾'],
  stab: ['🔪', '✂️', '🗡️'],
  poison: ['🍷', '☕', '💊'],
  strangle: ['🧣', '👔', '🔌'],
  fall: ['🪟', '🪜', '🧱'],
  shot: ['🔫', '🔫', '🔫'],
};

export const MOTIVES = ['inheritance', 'debt', 'fraud', 'jealousy', 'blackmail', 'revenge', 'firing', 'rivalry'] as const;
export type MotiveId = (typeof MOTIVES)[number];

export const DIMS = ['hand', 'shoe', 'blood', 'hair', 'height', 'smoker'] as const;
export type Dim = (typeof DIMS)[number];

export const BLOOD_TYPES = ['O+', 'A+', 'B+', 'O−', 'A−', 'AB+'] as const;
export const HAIR = ['brown', 'blond', 'red', 'black', 'grey'] as const;
export type Hair = (typeof HAIR)[number];

export type Hand = 'L' | 'R';

export interface Attrs {
  hand: Hand;
  shoe: number;
  blood: string;
  hair: Hair;
  height: number;
  smoker: boolean;
}

/** Rango de dificultad → parámetros del caso generado. */
export const DIFF_SPEC = {
  1: { suspects: 3, dims: [2, 2], alibis: 1, liars: 0, minutes: [15, 25] },
  2: { suspects: 4, dims: [3, 3], alibis: 1, liars: 1, minutes: [30, 45] },
  3: { suspects: 5, dims: [3, 4], alibis: 2, liars: 1, minutes: [50, 70] },
  4: { suspects: 6, dims: [4, 5], alibis: 2, liars: 2, minutes: [80, 100] },
} as const;

/** Versión del generador: si cambia la lógica, los casos antiguos se siguen generando igual con su versión.
 *  v6: la duración elegida en el generador cuenta (un caso corto trae un minijuego menos; uno largo, uno más).
 *  v7: documentos en Inspector y Leyenda (firma calcada, impresora o máquina de escribir y registro retocado).
 *  v8: técnicas forenses nuevas (insectos, toxicología, huella de calzado, antenas, zumbido de la red y retrato robot),
 *      repartidas por `techSet` para que el juego varíe de un caso a otro sin amontonarlas (como mucho, dos por caso).
 *  v9: curva por nivel más marcada y más señuelos arriba. Detective cruza siempre 4 dimensiones y lleva un móvil-señuelo
 *      extra; Leyenda cruza siempre las 5, mete hasta tres técnicas y suma un segundo señuelo de cámaras y una segunda
 *      nota-señuelo en la escena. Todo es aditivo y no toca la unicidad (solo coartada y pruebas físicas deciden).
 *  v10: ADN (forense) y pelos y fibras (criminalista). Entran en el reparto de técnicas solo si la historia los admite
 *      (forcejeo; las fibras, además, con el pelo como prueba). El tope por nivel no cambia.
 *  v11: microscopio de comparación (criminalista, solo con disparo: el arma no aparece y queda el casquillo) y marcas de
 *      herramienta (inspector, solo si el culpable forzó algo: ni veneno ni caída). Mismo tope por nivel.
 *  v12: reportaje fotográfico de la escena (criminalista), desde Detective y salvo en los casos cortos. No es una técnica
 *      del sorteo (no cuenta en el tope) ni da pista: documenta la sala de la maqueta.
 *  v13: en Inspector y Leyenda, la llamada que da coartada a quien lo hizo y la que la tira (story.ts). El esqueleto y
 *      las tareas son los de la v12: solo se suman dos pistas que llegan solas. */
export const GEN_VERSION = 13;

/** Duraciones que ofrece el generador en cada nivel: corta, normal y larga. */
export function lengthOptions(d: keyof typeof DIFF_SPEC): [number, number, number] {
  const [lo, hi] = DIFF_SPEC[d].minutes;
  return [lo, Math.round((lo + hi) / 10) * 5, hi];
}

/** Si una duración es corta (−1), normal (0) o larga (+1) para su nivel: el tercio de abajo, el del medio o el de arriba. */
export function lengthBucket(d: keyof typeof DIFF_SPEC, minutes: number): -1 | 0 | 1 {
  const [lo, hi] = DIFF_SPEC[d].minutes;
  const third = (hi - lo) / 3;
  return minutes < lo + third ? -1 : minutes > hi - third ? 1 : 0;
}
