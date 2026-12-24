// Rasgos de cada personaje, deterministas a partir de su semilla. Los usan el retrato y el cadáver.
// Nada de lo que es una pista sale aquí: la cabeza está siempre a la misma altura y nadie sale fumando. El color del
// pelo es el de su ficha; en los casos en que el pelo es una pista (`hair: 'clue'`), la foto es en blanco y negro y
// todos llevan el mismo tono neutro. El color de los ojos no es nunca una pista.
// También arma la cara del avatar del jugador (fase 51), con los rasgos que elige en el editor.
import { rng } from '../game/rng.js';
import type { Outfit, Person } from '../game/types.js';
import { decodeAvatar, type Avatar, type AvatarValue } from '../game/avatar.js';

export const SKINS: [base: string, shade: string, lip: string][] = [
  ['#ecd3be', '#c7a48b', '#b8827a'],
  ['#e0bd9f', '#b88f70', '#ab7566'],
  ['#cfa17f', '#a2755a', '#99654f'],
  ['#b18062', '#855a41', '#7d4c3c'],
  ['#8e6047', '#663f2c', '#5e3528'],
  ['#6b4634', '#4a2d20', '#43271c'],
];
export const HAIR_INK = '#1c1a1b';

/** Mezcla dos colores #rrggbb (t = 0 el primero, 1 el segundo). */
export function mixHex(a: string, b: string, t: number): string {
  const h = (c: string, i: number) => parseInt(c.slice(1 + i * 2, 3 + i * 2), 16);
  return '#' + [0, 1, 2].map((i) => Math.round(h(a, i) + (h(b, i) - h(a, i)) * t).toString(16).padStart(2, '0')).join('');
}

/** Tinta del pelo: base, sombra y brillo. */
export type Ink = [base: string, dark: string, shine: string];
export const HAIR_COLOURS: Record<AvatarValue<'hairC'>, Ink> = {
  black: ['#262226', '#121013', '#6a6672'],
  espresso: ['#3b2a22', '#1f1511', '#85695a'],
  brown: ['#5d3f2b', '#362216', '#a67c5a'],
  chestnut: ['#74442a', '#452515', '#bd8055'],
  auburn: ['#80382a', '#4b1c15', '#c97158'],
  red: ['#b04a24', '#6e2711', '#ea8f58'],
  copper: ['#c96f34', '#854117', '#f6b176'],
  darkblond: ['#97733f', '#5f4623', '#d3b073'],
  blond: ['#c99f58', '#8b6730', '#f0d596'],
  golden: ['#dfb553', '#a07a26', '#fbe59c'],
  platinum: ['#e4dac2', '#aa9d84', '#fffaf0'],
  salt: ['#64605f', '#383536', '#b9b5b3'],
  grey: ['#97969a', '#626167', '#d3d2d6'],
  white: ['#dcdbdc', '#a2a1a8', '#ffffff'],
  wine: ['#7a1f3a', '#451021', '#c75c78'],
  pink: ['#e07ba2', '#a64a70', '#ffc3d8'],
  purple: ['#6e469e', '#402663', '#af88da'],
  blue: ['#2f62ad', '#193a6c', '#7dabe8'],
  teal: ['#1f8b88', '#0f5352', '#70d0ca'],
  green: ['#467f4a', '#274c2b', '#91c78f'],
};
/** El tono neutro de las fotos en blanco y negro. */
export const NEUTRAL_INK: Ink = ['#2b282a', '#151314', '#6f6a6b'];
export const IRIS: Record<AvatarValue<'iris'>, [base: string, light: string]> = {
  black: ['#2a1c16', '#4c352a'],
  brown: ['#50311e', '#8a5c38'],
  amber: ['#8a5518', '#d99a3e'],
  hazel: ['#6b5426', '#a8954f'],
  olive: ['#565c2a', '#96a052'],
  green: ['#2f6b3f', '#74b678'],
  teal: ['#1d6a6c', '#5fbcb6'],
  blue: ['#25579a', '#6fa8e2'],
  ice: ['#5b8fb5', '#b4dcf2'],
  grey: ['#5a636e', '#a4afb9'],
  violet: ['#5b3f93', '#a486da'],
};
/** Ojos del retrato robot a medio hacer: sin color. */
export const NEUTRAL_IRIS: [base: string, light: string] = ['#5a5552', '#8f8984'];

export type HairStyle = 'crop' | 'side' | 'slick' | 'receding' | 'bald' | 'curly' | 'afro' | 'bob' | 'long' | 'bun' | 'pixie' | 'waves';
/** El corte concreto: cada peinado de los personajes tiene varios; el avatar elige cualquiera. */
export type Cut = AvatarValue<'hair'>;
export type Beard = AvatarValue<'beard'>;
export type Hat = Exclude<AvatarValue<'hat'>, 'none'> | 'chef';
export type Wear = Outfit | AvatarValue<'wear'>;
export type Pose = AvatarValue<'pose'>;
export type Mood = 'calm' | 'nervous' | 'angry';

export interface Face {
  female: boolean;
  age: number;
  outfit: Outfit;
  skin: string;
  shade: string;
  lip: string;
  /** Geometría de la cara (en el sistema del retrato: 100 × 110, cara centrada en x = 50). */
  fw: number;
  jaw: number;
  chin: number;
  chinY: number;
  topY: number;
  eyeY: number;
  eyeSp: number;
  eye: AvatarValue<'eyes'>;
  look: number;
  brow: AvatarValue<'brow'>;
  browW: number;
  nose: AvatarValue<'nose'>;
  noseY: number;
  mouth: AvatarValue<'mouth'> | 'smirk' | 'frown';
  mouthW: number;
  lipstick: boolean;
  hair: HairStyle;
  part: 1 | -1;
  beard: Beard;
  glasses: null | Exclude<AvatarValue<'glasses'>, 'none'>;
  earrings: null | Exclude<AvatarValue<'jewel'>, 'none'>;
  /** Lado iluminado: la otra mitad de la cara queda en sombra. */
  light: 1 | -1;
  build: number;
  /** Color principal de la ropa y secundario (corbata, pañuelo…). */
  tone: string;
  accent: string;
  /** Corte de pelo concreto (sin valor: el normal de `hair`). */
  cut?: Cut;
  ink: Ink;
  iris: [base: string, light: string];
  mark?: Exclude<AvatarValue<'mark'>, 'none'>;
  /** Solo en el avatar: ropa que no llevan los personajes, sombrero y su color, pintalabios, gesto y fondo. */
  wear?: Wear;
  hat?: Hat;
  hatC?: string;
  lipC?: string;
  pose?: Pose;
  bg?: AvatarValue<'bg'>;
  /** El pelo es una pista en este caso: foto en blanco y negro. */
  bw?: boolean;
}

/** Lo que hace falta de una persona para dibujar su cara. */
export type FacePerson = Pick<Person, 'gender' | 'avatar' | 'age' | 'outfit' | 'hair' | 'look'>;

const pickW = <T,>(r: ReturnType<typeof rng>, items: [T, number][]): T => {
  const total = items.reduce((a, [, w]) => a + w, 0);
  let x = r.next() * total;
  for (const [v, w] of items) if ((x -= w) < 0) return v;
  return items[items.length - 1][0];
};

const TONES: Partial<Record<Outfit, string[]>> = {
  suit: ['#2b2f36', '#3a332c', '#2d3542', '#3b3d40', '#42352e'],
  casual: ['#5b5a3c', '#6b3b3b', '#7a6a3a', '#3e4e5a', '#5c4a5e', '#4b4f55'],
  sport: ['#7a3330', '#2f5f63', '#a0632a', '#3d5a3a'],
  evening: ['#141518'],
  chef: ['#e4e0d6'],
  uniform: ['#1f2a44'],
  sailor: ['#e6e2d8'],
  butler: ['#121316'],
  doctor: ['#e8e6e0'],
  artist: ['#16171a', '#2a2228'],
  worker: ['#3d5470', '#4a4a3e'],
  press: ['#9fb3c8', '#d8d4ca', '#b9a98c'],
  guard: ['#141518'],
  photo: ['#4e5240', '#5a4634'],
  smock: ['#b9ad94', '#8e9a92'],
  detective: ['#9c8460', '#7d6a4f', '#5e5546', '#3c3a36'],
};
const ACCENTS = ['#7a2630', '#24344f', '#5a4a1e', '#2f4a3a', '#5b2a4a'];
const DRESSES = ['#4a1d2a', '#1b2a3f', '#2f3d2c', '#141518'];

const cache = new Map<string, Face>();

/** Cortes de cada peinado de los personajes (el primero, el de siempre). */
const CUTS: Record<HairStyle, Cut[]> = {
  crop: ['crop', 'caesar', 'quiff', 'buzz'],
  side: ['side', 'sweep'],
  slick: ['slick', 'pomp'],
  receding: ['receding'],
  bald: ['bald'],
  curly: ['curltop', 'curly'],
  afro: ['afro'],
  bob: ['bob', 'bangs', 'lob'],
  long: ['long', 'longbangs'],
  bun: ['bun', 'lowbun', 'ponytail'],
  pixie: ['pixie'],
  waves: ['waves'],
};

/** Color de pelo creíble para su piel (0 clara … 5 oscura) y su edad. */
function naturalInk(r: ReturnType<typeof rng>, skin: number, age: number): Ink {
  const C = HAIR_COLOURS;
  if (r.next() < (age - 48) / 22) return pickW(r, [[C.salt, 3], [C.grey, 4], [C.white, age > 64 ? 3 : 0.5]] as [Ink, number][]);
  if (skin >= 4) return pickW(r, [[C.black, 5], [C.espresso, 3], [C.brown, 0.8]] as [Ink, number][]);
  if (skin === 3) return pickW(r, [[C.black, 4], [C.espresso, 4], [C.brown, 2], [C.chestnut, 1]] as [Ink, number][]);
  return pickW(r, [[C.black, 1.6], [C.espresso, 2.4], [C.brown, 3], [C.chestnut, 2.2], [C.auburn, 1.1], [C.red, 1.2], [C.copper, 0.6], [C.darkblond, 2], [C.blond, 1.8], [C.golden, 0.6]] as [Ink, number][]);
}

/** El color de pelo de la ficha (casos generados) en el dibujo. */
const NOTED: Record<'brown' | 'blond' | 'red' | 'black' | 'grey', Ink[]> = {
  brown: [HAIR_COLOURS.brown, HAIR_COLOURS.chestnut],
  blond: [HAIR_COLOURS.blond, HAIR_COLOURS.golden],
  red: [HAIR_COLOURS.red, HAIR_COLOURS.copper],
  black: [HAIR_COLOURS.black],
  grey: [HAIR_COLOURS.grey, HAIR_COLOURS.white],
};

function naturalIris(r: ReturnType<typeof rng>, skin: number): Face['iris'] {
  const I = IRIS;
  if (skin >= 4) return pickW(r, [[I.black, 4], [I.brown, 4], [I.amber, 1.2], [I.hazel, 0.8]] as [Face['iris'], number][]);
  if (skin === 3) return pickW(r, [[I.black, 2], [I.brown, 4], [I.amber, 1.5], [I.hazel, 1.5], [I.green, 0.8]] as [Face['iris'], number][]);
  return pickW(r, [[I.brown, 3], [I.amber, 1], [I.hazel, 1.6], [I.olive, 1], [I.green, 1.6], [I.teal, 0.5], [I.blue, 2.4], [I.ice, 1], [I.grey, 1.2]] as [Face['iris'], number][]);
}

export function faceOf(p: FacePerson): Face {
  if (p.look) return faceOfAvatar(p.look);
  const key = `${p.gender}${p.avatar}${p.age}${p.outfit}${p.hair ?? ''}`;
  const hit = cache.get(key);
  if (hit) return hit;
  const female = p.gender === 'f';
  const r = rng(((p.avatar + 1) * 2654435761) ^ (female ? 0x5bd1e995 : 0x1b873593));
  const age = p.age ?? 28 + (p.avatar % 37);
  const outfit = p.outfit ?? 'casual';
  const tint = r.int(SKINS.length);
  const [skin, shade, lip] = SKINS[tint];

  const fw = (female ? 15 : 16) + r.next() * 1.6;
  const shape = r.int(4); // 0 ovalada, 1 redonda, 2 cuadrada, 3 alargada
  const jaw = fw - (female ? 4.2 : 3.2) + (shape === 2 ? 1.6 : shape === 1 ? 1 : 0) - (shape === 3 ? 0.8 : 0);
  const chin = (female ? 3.4 : 4.4) + (shape === 2 ? 1.4 : 0) + r.next() * 0.8;
  const chinY = 67.5 + (shape === 3 ? 1.6 : shape === 1 ? -0.8 : 0) + r.next() * 0.8;

  const men: [HairStyle, number][] =
    age < 35
      ? [['crop', 3], ['side', 3], ['curly', 2], ['slick', 2], ['afro', 1]]
      : age < 56
        ? [['crop', 3], ['side', 3], ['slick', 2], ['receding', 3], ['curly', 1]]
        : [['receding', 4], ['bald', 3], ['side', 2], ['crop', 2]];
  const women: [HairStyle, number][] =
    age < 56
      ? [['bob', 3], ['long', 3], ['bun', 2], ['pixie', 1], ['waves', 3], ['curly', 1], ['afro', 1]]
      : [['bob', 3], ['bun', 3], ['pixie', 2], ['waves', 2]];
  const picked = pickW(r, female ? women : men);
  // Bajo el sombrero del expediente no cabe un moño ni un afro: asoman por encima de la copa.
  const hair: HairStyle = outfit === 'detective' && (picked === 'bun' || picked === 'afro') ? (female ? 'waves' : 'crop') : picked;

  const beard: Beard = female
    ? 'none'
    : outfit === 'butler' || outfit === 'uniform'
      ? pickW(r, [['none', 3], ['mustache', 1]] as [Beard, number][])
      : pickW(r, [['none', 4], ['stubble', 2], ['mustache', 1.4], ['beard', 1.6], ['goatee', 1]] as [Beard, number][]);

  const glassesP = 0.14 + (outfit === 'artist' || outfit === 'smock' || outfit === 'press' ? 0.3 : 0) + (age >= 55 ? 0.2 : 0);
  const glasses: Face['glasses'] = outfit === 'guard' && r.bool(0.6) ? 'shades' : r.bool(glassesP) ? (r.bool() ? 'round' : 'rect') : null;

  const tones = TONES[outfit] ?? TONES.casual!;
  const tone = female && outfit === 'evening' ? DRESSES[r.int(DRESSES.length)] : tones[r.int(tones.length)];

  const f: Face = {
    female,
    age,
    outfit,
    skin,
    shade,
    lip,
    fw,
    jaw,
    chin,
    chinY,
    topY: 27 + r.next() * 1.6,
    eyeY: 46.6 + r.next() * 1.2,
    eyeSp: 6.3 + r.next() * 0.9,
    eye: pickW(r, [['almond', 4], ['round', 2], ['hooded', 2], ['narrow', 2]] as [Face['eye'], number][]),
    look: (r.next() - 0.5) * 0.9,
    brow: pickW(r, [['flat', 3], ['arched', female ? 3 : 1], ['stern', 2], ['worried', 1]] as [Face['brow'], number][]),
    browW: female ? 1.1 + r.next() * 0.4 : 1.5 + r.next() * 0.7,
    nose: pickW(r, [['straight', 4], ['wide', 2], ['hooked', 1.5], ['button', female ? 2 : 1]] as [Face['nose'], number][]),
    noseY: 55.4 + r.next() * 1.6,
    mouth: pickW(r, [['neutral', 4], ['thin', 2], ['full', female ? 3 : 1], ['smirk', 1.5], ['frown', 1.5]] as [Face['mouth'], number][]),
    mouthW: (female ? 4 : 4.6) + r.next() * 1,
    lipstick: female && r.bool(0.6),
    hair,
    part: r.bool() ? 1 : -1,
    beard,
    glasses,
    earrings: female && r.bool(0.55) ? (r.bool() ? 'gold' : 'pearl') : null,
    light: r.bool() ? 1 : -1,
    build: 0.92 + r.next() * 0.2,
    tone,
    accent: ACCENTS[r.int(ACCENTS.length)],
    ink: NEUTRAL_INK,
    iris: IRIS.brown,
  };
  // Lo nuevo del dibujo (fase 50) sale de otra tirada: los rasgos de siempre (y los retratos robot) no cambian.
  const r2 = rng(((p.avatar + 5) * 1597334677) ^ (female ? 0x2f6e2b1 : 0x7a14c03));
  const cuts = CUTS[f.hair];
  f.cut = f.hair === 'curly' && female ? 'curls' : cuts[r2.int(cuts.length)];
  const bw = p.hair === 'clue';
  const ink = p.hair && p.hair !== 'clue' ? NOTED[p.hair][r2.int(NOTED[p.hair].length)] : naturalInk(r2, tint, age);
  f.ink = bw ? NEUTRAL_INK : ink;
  f.iris = naturalIris(r2, tint);
  if (bw) f.bw = true;
  const m = r2.next();
  if (m < 0.12 && tint < 3) f.mark = 'freckles';
  else if (m < 0.2) f.mark = 'mole';
  else if (m < 0.26 && female) f.mark = 'beauty';
  else if (m < 0.24 && !female) f.mark = 'scar';
  cache.set(key, f);
  return f;
}

// ---------- El avatar del jugador (fase 51) ----------

const AV_SKINS: Record<AvatarValue<'skin'>, [string, string, string]> = {
  porcelain: ['#f4e0d1', '#d3ad97', '#c48a83'],
  fair: SKINS[0],
  rose: ['#edc6b0', '#c5907a', '#b87770'],
  beige: SKINS[1],
  olive: ['#d3b186', '#a78359', '#9f6d55'],
  honey: SKINS[2],
  tan: ['#c08c64', '#926344', '#8b5744'],
  brown: ['#a5714f', '#774c34', '#714434'],
  deep: ['#7f5340', '#573627', '#512e24'],
  ebony: ['#573a2e', '#38231b', '#3b221c'],
};
/** Muestra de color de cada piel, para el editor. */
export const skinColour = (k: AvatarValue<'skin'>) => AV_SKINS[k][0];

export const CLOTH_COLOURS: Record<AvatarValue<'wearC'>, string> = {
  camel: '#a88a5e', brown: '#5d4433', black: '#17181b', charcoal: '#3a3d43', navy: '#22304e', blue: '#3a679c', teal: '#24686a', green: '#3d5f42',
  mustard: '#bd8f2e', rust: '#a3532a', red: '#a22b33', wine: '#5f1f31', purple: '#574079', pink: '#c9788f', cream: '#ddd3bd', white: '#eceae5',
};
export const LIP_COLOURS: Record<Exclude<AvatarValue<'lips'>, 'none'>, string> = { rose: '#c4687a', coral: '#d8644f', red: '#b3202c', wine: '#742035', plum: '#6a3358', black: '#2b2026' };

const SHAPES: Record<AvatarValue<'shape'>, { fw: number; jaw: number; chin: number; chinY: number }> = {
  oval: { fw: 15.9, jaw: 12, chin: 4, chinY: 68.2 },
  round: { fw: 16.9, jaw: 13.6, chin: 5, chinY: 67 },
  square: { fw: 16.5, jaw: 14.3, chin: 6.2, chinY: 68 },
  long: { fw: 15.1, jaw: 11.3, chin: 4.2, chinY: 70 },
  heart: { fw: 16.7, jaw: 11.2, chin: 3, chinY: 68.4 },
  diamond: { fw: 16.1, jaw: 11, chin: 3.6, chinY: 69.2 },
};
const AGES: Record<AvatarValue<'age'>, number> = { young: 24, adult: 38, mature: 52, senior: 68 };
const HAIR_KIND: Partial<Record<Cut, HairStyle>> = { bald: 'bald', receding: 'receding', side: 'side', slick: 'slick', curly: 'curly', curltop: 'curly', curls: 'curly', afro: 'afro', bob: 'bob', long: 'long', waves: 'waves', bun: 'bun', pixie: 'pixie' };

const avCache = new Map<string, Face>();

/** La cara del avatar a partir de su código. */
export function faceOfAvatar(code: string): Face {
  const hit = avCache.get(code);
  if (hit) return hit;
  const a: Avatar = decodeAvatar(code);
  const female = a.body === 'f';
  const [skin, shade, lip] = AV_SKINS[a.skin];
  const g = SHAPES[a.shape];
  const k = female ? 0.95 : 1;
  const f: Face = {
    female,
    age: AGES[a.age],
    outfit: 'casual',
    skin,
    shade,
    lip,
    fw: g.fw * k,
    jaw: g.jaw * k - (female ? 0.5 : 0),
    chin: g.chin * (female ? 0.86 : 1),
    chinY: g.chinY,
    topY: 27.6,
    eyeY: 47.2,
    eyeSp: 6.8,
    eye: a.eyes,
    look: 0,
    brow: a.brow,
    browW: { thin: 1.05, medium: 1.55, thick: 2.15 }[a.browW],
    nose: a.nose,
    noseY: 56,
    mouth: a.mouth,
    mouthW: (female ? 4.4 : 4.9) + (a.mouth === 'wide' ? 1 : a.mouth === 'small' ? -0.9 : 0),
    lipstick: a.lips !== 'none',
    lipC: a.lips === 'none' ? undefined : LIP_COLOURS[a.lips],
    hair: HAIR_KIND[a.hair] ?? 'crop',
    cut: a.hair,
    part: 1,
    beard: a.beard,
    glasses: a.glasses === 'none' ? null : a.glasses,
    earrings: a.jewel === 'none' ? null : a.jewel,
    light: -1,
    build: { slim: 0.9, medium: 1, broad: 1.12 }[a.build],
    tone: CLOTH_COLOURS[a.wearC],
    accent: ACCENTS[0],
    ink: HAIR_COLOURS[a.hairC],
    iris: IRIS[a.iris],
    mark: a.mark === 'none' ? undefined : a.mark,
    wear: a.wear,
    hat: a.hat === 'none' ? undefined : a.hat,
    hatC: CLOTH_COLOURS[a.hatC],
    pose: a.pose,
    bg: a.bg,
  };
  if (avCache.size > 400) avCache.clear();
  avCache.set(code, f);
  return f;
}
