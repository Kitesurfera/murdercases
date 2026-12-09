// Rasgos de cada personaje, deterministas a partir de su semilla. Los usan el retrato y el cadáver.
// Nada de lo que es una pista sale aquí: el pelo siempre es oscuro (estética de foto en blanco y negro),
// la cabeza está siempre a la misma altura y nadie sale fumando.
import { rng } from '../game/rng.js';
import type { Outfit, Person } from '../game/types.js';

export const SKINS: [base: string, shade: string, lip: string][] = [
  ['#ecd3be', '#c7a48b', '#b8827a'],
  ['#e0bd9f', '#b88f70', '#ab7566'],
  ['#cfa17f', '#a2755a', '#99654f'],
  ['#b18062', '#855a41', '#7d4c3c'],
  ['#8e6047', '#663f2c', '#5e3528'],
  ['#6b4634', '#4a2d20', '#43271c'],
];
export const HAIR_INK = '#1c1a1b';
export const HAIR_SHINE = '#5c544e';

export type HairStyle = 'crop' | 'side' | 'slick' | 'receding' | 'bald' | 'curly' | 'afro' | 'bob' | 'long' | 'bun' | 'pixie' | 'waves';
export type Beard = 'none' | 'stubble' | 'mustache' | 'beard' | 'goatee';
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
  eye: 'almond' | 'round' | 'hooded' | 'narrow';
  look: number;
  brow: 'flat' | 'arched' | 'stern' | 'worried';
  browW: number;
  nose: 'straight' | 'wide' | 'hooked' | 'button';
  noseY: number;
  mouth: 'neutral' | 'thin' | 'full' | 'smirk' | 'frown';
  mouthW: number;
  lipstick: boolean;
  hair: HairStyle;
  part: 1 | -1;
  beard: Beard;
  glasses: null | 'round' | 'rect' | 'shades';
  earrings: null | 'gold' | 'pearl';
  /** Lado iluminado: la otra mitad de la cara queda en sombra. */
  light: 1 | -1;
  build: number;
  /** Color principal de la ropa y secundario (corbata, pañuelo…). */
  tone: string;
  accent: string;
}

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

export function faceOf(p: Pick<Person, 'gender' | 'avatar' | 'age' | 'outfit'>): Face {
  const key = `${p.gender}${p.avatar}${p.age}${p.outfit}`;
  const hit = cache.get(key);
  if (hit) return hit;
  const female = p.gender === 'f';
  const r = rng(((p.avatar + 1) * 2654435761) ^ (female ? 0x5bd1e995 : 0x1b873593));
  const age = p.age ?? 28 + (p.avatar % 37);
  const outfit = p.outfit ?? 'casual';
  const [skin, shade, lip] = SKINS[r.int(SKINS.length)];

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
  };
  cache.set(key, f);
  return f;
}
