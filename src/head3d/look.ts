// Fase 50: de los rasgos de cada personaje (faceOf) a su cabeza 3D. Puro y determinista: la misma persona sale igual en
// la ficha, la tele, el interrogatorio y el cartel. Los rasgos que usa el retrato robot (pelo, ojos, nariz, gafas, barba)
// tienen que reconocerse a simple vista. El pelo va siempre oscuro y sin canas: su color puede ser una pista.
import { rng } from '../game/rng';
import type { Outfit, Person } from '../game/types';
import { faceOf, SKINS, type Face, type HairStyle } from '../ui/face';
import type { Weights } from './mesh';
import type { Extra, HeadSpec, Pose } from './spec';

export const HAIR_DARK = '#241b16';

/** Peinados de cada estilo, por sexo. `puff`: cuánto se ahueca. */
type Hair = { piece: string; puff?: number };
export const HAIRS: Record<HairStyle, { f: Hair[]; m: Hair[] }> = {
  crop: { m: [{ piece: 'hair-crop-soft' }, { piece: 'hair-crop-wave' }, { piece: 'hair-crop-flat' }], f: [{ piece: 'hair-crop-soft' }] },
  side: { m: [{ piece: 'hair-side-swept' }, { piece: 'hair-crop-wave' }], f: [{ piece: 'hair-side-swept' }] },
  slick: { m: [{ piece: 'hair-quiff' }, { piece: 'hair-crop-flat' }], f: [{ piece: 'hair-quiff' }] },
  receding: { m: [], f: [] },
  bald: { m: [], f: [] },
  curly: { m: [{ piece: 'curl-short' }], f: [{ piece: 'curl-mid' }, { piece: 'curl-long' }] },
  afro: { m: [{ piece: 'curl-afro' }], f: [{ piece: 'curl-afro' }] },
  bob: { f: [{ piece: 'hair-bob-side' }, { piece: 'hair-bob-fringe' }, { piece: 'hair-bob-under' }, { piece: 'hair-bob-angled' }, { piece: 'hair-bob-round' }], m: [{ piece: 'hair-bob-side' }] },
  long: { f: [{ piece: 'hair-long-smooth' }, { piece: 'hair-long-straight' }, { piece: 'hair-long-layers' }, { piece: 'hair-long-loose' }], m: [{ piece: 'hair-long-smooth' }] },
  bun: { f: [{ piece: 'hair-bun-high' }, { piece: 'hair-bun-braid' }, { piece: 'hair-bun-braids' }], m: [{ piece: 'hair-bun-low' }] },
  pixie: { f: [{ piece: 'hair-crop-soft' }, { piece: 'hair-side-swept' }], m: [{ piece: 'hair-crop-soft' }] },
  waves: { f: [{ piece: 'hair-waves-mid' }, { piece: 'hair-waves-full' }, { piece: 'hair-waves-loose' }, { piece: 'hair-curls-cloud' }], m: [{ piece: 'hair-waves-loose' }] },
};

type Cloth = { piece: string; tint?: string | null };
/** Ropa de cada oficio. `tint: null` deja el color de la prenda; sin `tint`, va del color del personaje. */
const CLOTHES: Record<Outfit, { f: Cloth[]; m: Cloth[] }> = {
  suit: {
    m: [{ piece: 'cloth-suit-plain' }, { piece: 'cloth-suit-tie' }, { piece: 'cloth-suit-double' }, { piece: 'cloth-suit-classic' }, { piece: 'cloth-suit-stripe', tint: null }],
    f: [{ piece: 'cloth-lady-double' }, { piece: 'cloth-lady-suit' }],
  },
  evening: { m: [{ piece: 'cloth-dinner', tint: null }, { piece: 'cloth-suit-bow' }], f: [{ piece: 'cloth-dress-shift' }, { piece: 'cloth-dress-halter' }, { piece: 'cloth-dress-keyhole' }] },
  casual: {
    m: [{ piece: 'cloth-shirt' }, { piece: 'cloth-sweater-rib' }, { piece: 'cloth-sweater-cable' }, { piece: 'cloth-jacket' }, { piece: 'cloth-shirt-stripe', tint: null }, { piece: 'cloth-polo' }],
    f: [{ piece: 'cloth-sweater-rib' }, { piece: 'cloth-sweater-cable' }, { piece: 'cloth-blouse-stripe', tint: null }, { piece: 'cloth-cardigan' }, { piece: 'cloth-sweater-high' }],
  },
  chef: { m: [{ piece: 'cloth-shirt', tint: '#e9e6df' }], f: [{ piece: 'cloth-shirt', tint: '#e9e6df' }] },
  uniform: { m: [{ piece: 'cloth-suit-plain', tint: '#1f2a44' }], f: [{ piece: 'cloth-suit-plain', tint: '#1f2a44' }] },
  sailor: { m: [{ piece: 'cloth-sweater-high', tint: '#26334a' }], f: [{ piece: 'cloth-sweater-high', tint: '#26334a' }] },
  butler: { m: [{ piece: 'cloth-suit-bow', tint: '#141518' }], f: [{ piece: 'cloth-lady-double', tint: '#141518' }] },
  doctor: { m: [{ piece: 'cloth-jacket', tint: '#e8e6e0' }], f: [{ piece: 'cloth-jacket', tint: '#e8e6e0' }] },
  artist: { m: [{ piece: 'cloth-sweater-high' }, { piece: 'cloth-jacket' }, { piece: 'cloth-shirt' }], f: [{ piece: 'cloth-sweater-high' }, { piece: 'cloth-blouse-lace', tint: null }, { piece: 'cloth-nordic', tint: null }] },
  worker: { m: [{ piece: 'cloth-coveralls' }, { piece: 'cloth-dungarees', tint: null }, { piece: 'cloth-shirt' }], f: [{ piece: 'cloth-coveralls' }, { piece: 'cloth-shirt' }] },
  sport: { m: [{ piece: 'cloth-hoodie' }, { piece: 'cloth-tee-ringer' }], f: [{ piece: 'cloth-hoodie' }, { piece: 'cloth-tee-ringer' }] },
  press: { m: [{ piece: 'cloth-shirt' }, { piece: 'cloth-jacket' }], f: [{ piece: 'cloth-shirt' }, { piece: 'cloth-cardigan' }] },
  guard: { m: [{ piece: 'cloth-coveralls', tint: '#23272e' }], f: [{ piece: 'cloth-coveralls', tint: '#23272e' }] },
  photo: { m: [{ piece: 'cloth-shirt' }, { piece: 'cloth-jacket' }], f: [{ piece: 'cloth-shirt' }, { piece: 'cloth-jacket' }] },
  smock: { m: [{ piece: 'cloth-coveralls' }, { piece: 'cloth-shirt' }], f: [{ piece: 'cloth-coveralls' }, { piece: 'cloth-shirt' }] },
  detective: { m: [{ piece: 'cloth-jacket' }], f: [{ piece: 'cloth-jacket' }] },
};

const HATS: Partial<Record<Outfit, { piece: string; tint?: string }>> = { chef: { piece: 'hat-chef' }, detective: { piece: 'hat-fedora' } };
const EXTRAS: Partial<Record<Outfit, Extra[]>> = {
  chef: ['buttons', 'neckerchief'],
  uniform: ['cap', 'badge'],
  doctor: ['stethoscope'],
  guard: ['badge'],
  press: ['lanyard'],
  photo: ['strap'],
};

const mix = (a: string, b: string, t: number) => {
  const p = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const A = p(a), B = p(b);
  return '#' + A.map((x, i) => Math.round(x + (B[i] - x) * t).toString(16).padStart(2, '0')).join('');
};

/** Edad y origen: las formas base de la cabeza. */
export function baseShape(female: boolean, age: number, origin: { cau: number; afr: number; asi: number }): Weights {
  const s = female ? 'f' : 'm';
  const old = Math.min(1, Math.max(0, (age - 28) / 52));
  const w: Weights = {};
  for (const [k, n] of [['cau', 'caucasian'], ['afr', 'african'], ['asi', 'asian']] as const)
    if (origin[k] > 0) {
      w[`${s}-young-${n}`] = origin[k] * (1 - old);
      w[`${s}-old-${n}`] = origin[k] * old;
    }
  return w;
}

const ORIGIN: { cau: number; afr: number; asi: number }[] = [
  { cau: 1, afr: 0, asi: 0 },
  { cau: 1, afr: 0, asi: 0 },
  { cau: 0.85, afr: 0, asi: 0.15 },
  { cau: 0.6, afr: 0.4, asi: 0 },
  { cau: 0.3, afr: 0.7, asi: 0 },
  { cau: 0.1, afr: 0.9, asi: 0 },
];

const EYE: Record<Face['eye'], Weights> = {
  almond: { 'eye-corner2-up': 0.35 },
  round: { 'eye-height2-incr': 0.42, 'eye-height1-incr': 0.3, 'eye-height3-incr': 0.3, 'eye-scale-incr': 0.3 },
  hooded: { 'eye-eyefold-down': 0.9, 'eye-eyefold-convex': 0.7, 'eye-height2-decr': 0.35, 'eye-corner2-down': 0.4 },
  narrow: { 'eye-height1-decr': 0.7, 'eye-height2-decr': 0.8, 'eye-height3-decr': 0.7, 'eye-scale-decr': 0.2 },
};
const NOSE: Record<Face['nose'], Weights> = {
  straight: { 'nose-hump-decr': 0.2 },
  wide: { 'nose-scale-horiz-incr': 0.65, 'nose-width2-incr': 0.5, 'nose-width3-incr': 0.6, 'nose-flaring-incr': 0.6, 'nose-point-width-incr': 0.5 },
  hooked: { 'nose-hump-incr': 0.9, 'nose-curve-convex': 0.7, 'nose-point-down': 0.6, 'nose-scale-depth-incr': 0.55, 'nose-scale-vert-incr': 0.3 },
  button: { 'nose-point-up': 0.6, 'nose-scale-vert-decr': 0.45, 'nose-curve-concave': 0.6, 'nose-scale-depth-decr': 0.3, 'nose-point-width-incr': 0.4 },
};
const MOUTH: Record<Face['mouth'], Weights> = {
  neutral: {},
  thin: { 'mouth-lowerlip-volume-decr': 0.7, 'mouth-upperlip-volume-decr': 0.8, 'mouth-upperlip-height-decr': 0.5, 'mouth-lowerlip-height-decr': 0.4 },
  full: { 'mouth-lowerlip-volume-incr': 0.55, 'mouth-upperlip-volume-incr': 0.6, 'mouth-lowerlip-height-incr': 0.35, 'mouth-upperlip-height-incr': 0.4, 'mouth-cupidsbow-incr': 0.5 },
  smirk: {},
  frown: { 'mouth-angles-down': 0.6 },
};
const BROW: Record<Face['brow'], Weights> = {
  flat: {},
  arched: { 'eyebrows-trans-up': 0.4, 'eyebrows-angle-up': 0.3 },
  stern: { 'eyebrows-trans-down': 0.35, 'eyebrows-angle-up': 0.45, 'eyebrows-trans-forward': 0.4 },
  worried: { 'eyebrows-angle-down': 0.6 },
};
/** Suaviza la cabeza de las mujeres: la de MakeHuman, sin nada más, sale dura. */
const SOFT: Weights = {
  'chin-width-decr': 0.3, 'chin-bones-decr': 0.25, 'nose-scale-horiz-decr': 0.25, 'nose-scale-vert-decr': 0.2, 'nose-point-width-decr': 0.2, 'eye-scale-incr': 0.3, 'eye-height2-incr': 0.12,
  'eyebrows-trans-up': 0.3, 'mouth-lowerlip-volume-incr': 0.2, 'mouth-upperlip-volume-incr': 0.25, 'neck-scale-horiz-decr': 0.45, 'forehead-scale-vert-decr': 0.2, 'cheek-volume-incr': 0.15,
};
/** Variación propia de cada cara, para que no haya dos iguales (con signo: menos / más). */
const QUIRKS: [string, string, number][] = [
  ['cheek-bones-decr', 'cheek-bones-incr', 0.6],
  ['cheek-volume-decr', 'cheek-volume-incr', 0.55],
  ['chin-prominent-decr', 'chin-prominent-incr', 0.5],
  ['chin-height-decr', 'chin-height-incr', 0.4],
  ['chin-bones-decr', 'chin-bones-incr', 0.5],
  ['forehead-scale-vert-decr', 'forehead-scale-vert-incr', 0.4],
  ['forehead-trans-backward', 'forehead-trans-forward', 0.4],
  ['nose-scale-depth-decr', 'nose-scale-depth-incr', 0.35],
  ['nose-base-down', 'nose-base-up', 0.35],
  ['nose-volume-decr', 'nose-volume-incr', 0.35],
  ['mouth-cupidsbow-decr', 'mouth-cupidsbow-incr', 0.5],
  ['mouth-trans-down', 'mouth-trans-up', 0.3],
  ['ear-scale-decr', 'ear-scale-incr', 0.5],
  ['eye-corner1-down', 'eye-corner1-up', 0.4],
  ['neck-scale-horiz-decr', 'neck-scale-horiz-incr', 0.3],
];

/** El estilo de videojuego: cara redonda, nariz pequeña, cejas altas y las comisuras un poco hacia arriba. */
const TOON: Weights = {
  'cheek-bones-decr': 0.35, 'cheek-volume-incr': 0.85, 'head-fat-incr': 0.15, 'eye-bag-decr': 0.5, 'head-round': 0.25, 'nose-scale-depth-decr': 0.5, 'nose-scale-vert-decr': 0.4, 'nose-point-up': 0.35, 'nose-hump-decr': 0.4,
  'nose-scale-horiz-decr': 0.2, 'eyebrows-trans-up': 0.45, 'eye-scale-incr': 0.55, 'eye-trans-out': 0.15, 'mouth-angles-up': 0.4, 'mouth-lowerlip-volume-incr': 0.2, 'mouth-upperlip-volume-incr': 0.2, 'eye-height1-incr': 0.5, 'eye-height2-incr': 0.75, 'eye-height3-incr': 0.5, 'neck-scale-horiz-decr': 0.2,
};
/** Las cejas, dibujadas a la manera de cada uno. */
const BROWS: Record<Face['brow'], { tilt: number; arch: number }> = {
  flat: { tilt: -0.012, arch: 0.028 },
  arched: { tilt: -0.02, arch: 0.062 },
  stern: { tilt: 0.035, arch: 0.03 },
  worried: { tilt: -0.075, arch: 0.04 },
};
/** Cuánto pesan los rasgos fuertes: se reconocen, pero sin caricatura fea. */
const GENTLE = 0.62;

const add = (w: Weights, x: Weights, k = 1) => {
  for (const n in x) w[n] = (w[n] ?? 0) + x[n] * k;
};
/** Una medida con dos sentidos: valor negativo, el primero; positivo, el segundo. */
const both = (w: Weights, lo: string, hi: string, x: number) => add(w, { [x < 0 ? lo : hi]: Math.min(1, Math.abs(x)) });

/** Ceja, gesto de reposo y parpadeo: lo que la cara lleva puesto siempre. */
export function restPose(f: Face): Pose {
  const p: Pose = {};
  if (f.mouth === 'smirk') p.smirk = 0.4;
  if (f.mouth === 'frown') p.frown = 0.12;
  else if (f.mouth !== 'smirk') p.smile = 0.2;
  if (f.brow === 'stern') p.browdown = 0.12;
  if (f.brow === 'worried') p.worry = 0.25;
  if (f.brow === 'arched') p.browup = 0.08;
  p.blink = f.eye === 'hooded' ? 0.14 : 0.05;
  if (f.eye === 'narrow') p.squint = 0.1;
  return p;
}

type Who = Pick<Person, 'gender' | 'avatar' | 'age' | 'outfit'>;

export function lookOf(p: Who, face: Face = faceOf(p)): HeadSpec {
  const f = face;
  const r = rng(((p.avatar + 7) * 40503) ^ (f.female ? 0x2f6e2b1 : 0x51ed270));
  const n = () => (r.next() + r.next() + r.next()) / 1.5 - 1;
  const g = f.female ? 'f' : 'm';
  const si = Math.max(0, SKINS.findIndex((x) => x[0] === f.skin));
  // la edad se nota en la forma, pero a medias: del todo, la cara se descuelga
  const w = baseShape(f.female, 28 + Math.max(0, f.age - 28) * 0.5, ORIGIN[si]);
  // peso: del retrato (anchura de hombros) y de la edad
  const old = Math.min(1, Math.max(0, (f.age - 28) / 52));
  const kg = (f.build - 1) * 4 + n() * 0.45 + 0.05;
  both(w, `${g}-young-min`, `${g}-young-max`, kg * (1 - old));
  both(w, `${g}-old-min`, `${g}-old-max`, kg * old);
  if (f.female) add(w, SOFT);
  // contorno
  const base = f.female ? 15.8 : 16.8;
  both(w, 'head-scale-horiz-decr', 'head-scale-horiz-incr', (f.fw - base) * 0.55);
  const d = f.fw - f.jaw - (f.female ? 4.2 : 3.2);
  if (d < -1.3) add(w, { 'head-square': 0.6, 'chin-width-incr': 0.4 });
  else if (d < -0.5) add(w, { 'head-round': 0.65 });
  else if (d > 0.5) add(w, { 'head-rectangular': 0.45, 'chin-height-incr': 0.35 });
  else add(w, { 'head-oval': 0.5 });
  both(w, 'eye-trans-in', 'eye-trans-out', (f.eyeSp - 6.75) * 0.7);
  both(w, 'mouth-scale-horiz-decr', 'mouth-scale-horiz-incr', (f.mouthW - (f.female ? 4.5 : 5.1)) * 0.8);
  for (const x of [EYE[f.eye], NOSE[f.nose], MOUTH[f.mouth], BROW[f.brow]]) add(w, x, GENTLE);
  for (const [lo, hi, k] of QUIRKS) both(w, lo, hi, n() * k * GENTLE);
  add(w, TOON);
  if (f.age > 45) add(w, { 'eye-bag-incr': Math.min(0.35, (f.age - 45) / 70), 'mouth-laugh-lines-in': Math.min(0.4, (f.age - 45) / 70) });
  if (f.age > 58 && kg > 0) add(w, { 'neck-double-incr': 0.3 });
  if (!f.female && r.bool(0.18)) add(w, { 'chin-cleft-incr': 0.6 });

  const age = f.age < 40 ? 'you' : f.age < 60 ? 'mid' : 'old';
  const skin = `${g}-${age}-${si >= 4 ? 'afr' : 'cau'}`;
  const eyes = si >= 3 ? (r.bool(0.85) ? 'brown' : 'brownlight') : r.pick(['brown', 'brown', 'brown', 'brownlight', 'brownlight', 'green', 'grey', 'blue']);
  const brows = f.female ? ['brow-soft', 'brow-arch', 'brow-fine', 'brow-light'] : ['brow-thick', 'brow-straight', 'brow-full', 'brow-strong'];

  const hats = HATS[f.outfit];
  const cut = f.hair === 'bald' ? { sides: 0.35, top: 0 } : f.hair === 'receding' ? { sides: 0.8, top: 0.55 } : undefined;
  const hair = cut ? undefined : r.pick(HAIRS[f.hair][g]);
  const cl = r.pick(CLOTHES[f.outfit][g]);
  const extras = [...(EXTRAS[f.outfit] ?? [])];
  if (f.outfit === 'evening' && f.female && cl.piece !== 'cloth-dress-halter' && r.bool(0.6)) extras.push('necklace');
  const tint = cl.tint === null ? undefined : (cl.tint ?? f.tone);
  return {
    shape: w,
    skin,
    tone: f.skin,
    eyes,
    brow: r.pick(brows),
    brows: { ...BROWS[f.brow], thick: f.female ? 0.03 + 0.004 * n() : 0.043 + 0.008 * n() },
    hairColor: HAIR_DARK,
    grey: 0,
    hair: hair?.piece,
    puff: hair?.puff,
    flip: f.part < 0,
    shaved: cut,
    stubble: f.beard === 'stubble' ? 0.75 : f.beard === 'goatee' ? 0.35 : f.beard === 'mustache' ? 0.12 : 0,
    beard: f.beard === 'goatee' ? 'goatee' : undefined,
    beardPiece: f.beard === 'beard' ? 'beard-full' : f.beard === 'mustache' ? r.pick(['beard-moustache', 'beard-moustache-short']) : undefined,
    glasses: f.glasses ?? undefined,
    hat: hats && { ...hats, tint: f.outfit === 'detective' ? mix(f.tone, '#1d1b19', 0.55) : undefined },
    cloth: { piece: cl.piece, tint },
    lipstick: f.lipstick ? (si >= 4 ? '#6f2430' : r.pick(['#a3333b', '#8f2f3c', '#b04a4a'])) : undefined,
    earrings: f.earrings ?? undefined,
    extras,
    accent: f.accent,
    seed: p.avatar,
  };
}
