// Datos neutros (sin idioma) para el generador de casos.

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

export const METHODS = ['blunt', 'stab', 'poison', 'strangle', 'fall'] as const;
export type MethodId = (typeof METHODS)[number];

/** Un emoji por cada una de las tres variantes de arma de cada método (mismo orden que en los textos). */
export const WEAPON_EMOJI: Record<MethodId, [string, string, string]> = {
  blunt: ['🏆', '🕯️', '🍾'],
  stab: ['🔪', '✂️', '🗡️'],
  poison: ['🍷', '☕', '💊'],
  strangle: ['🧣', '👔', '🔌'],
  fall: ['🪟', '🪜', '🧱'],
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

/** Versión del generador: si cambia la lógica, los casos antiguos se siguen generando igual con su versión. */
export const GEN_VERSION = 1;
