// La víctima en 3D (fase 37B): una figura vestida, tumbada en el suelo, con las proporciones de una persona
// de su sexo y su edad y la misma ropa y el mismo pelo que su retrato. Sin heridas: lo único que dice cómo
// murió es la sangre del suelo, y solo cuando el método la deja (golpe, arma blanca o disparo; el veneno,
// la asfixia o el estrangulamiento no sangran). Todo en metros; la cabeza mira hacia la x local negativa.
import * as THREE from 'three';
import { rng } from '../game/rng';
import type { Outfit, Person } from '../game/types';
import { faceOf, type HairStyle } from '../ui/face';
import { Kit, Parts, mix, rb } from './furniture';

export type VictimPerson = Pick<Person, 'gender' | 'avatar' | 'age' | 'outfit'>;

export type { Bleed } from './era';

/** Extremos del cuerpo a lo largo (m) para una persona de 1,74 m: coronilla y suelas. */
export const HEAD_X = -0.69;
export const FEET_X = 1.05;

const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const UP = new THREE.Vector3(0, 1, 0);

/** Miembro: un huso redondeado de `a` a `b` que adelgaza de r1 a r2. */
function limb(a: THREE.Vector3, b: THREE.Vector3, r1: number, r2: number, seg = 14) {
  const len = a.distanceTo(b);
  const pts: THREE.Vector2[] = [];
  const N = 4;
  for (let i = 0; i <= N; i++) {
    const t = -Math.PI / 2 + (i / N) * (Math.PI / 2);
    pts.push(new THREE.Vector2(r1 * Math.cos(t), r1 * Math.sin(t)));
  }
  for (let i = 0; i <= N; i++) {
    const t = (i / N) * (Math.PI / 2);
    pts.push(new THREE.Vector2(r2 * Math.cos(t), len + r2 * Math.sin(t)));
  }
  const geo = new THREE.LatheGeometry(pts, seg);
  geo.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(UP, b.clone().sub(a).normalize()));
  geo.translate(a.x, a.y, a.z);
  return geo;
}

/** Elipsoide con centro `c`, semiejes (x a lo largo del cuerpo, y vertical, z de lado) y giro opcional. */
function ell(c: THREE.Vector3, rx: number, ry: number, rz: number, rot?: THREE.Euler, seg = 18) {
  const g = new THREE.SphereGeometry(1, seg, Math.round(seg * 0.7));
  g.scale(rx, ry, rz);
  if (rot) g.applyQuaternion(new THREE.Quaternion().setFromEuler(rot));
  g.translate(c.x, c.y, c.z);
  return g;
}

/**
 * Pieza torneada tumbada a lo largo del cuerpo: el perfil [semiancho, t] avanza por t hacia `dir`
 * (−1, hacia la cabeza; +1, hacia los pies) desde x0. `flat` es el grosor frente al ancho.
 */
function lying(profile: [number, number][], flat: number, x0: number, yc: number, dir: 1 | -1, seg = 24) {
  const g = new THREE.LatheGeometry(
    profile.map(([r, t]) => new THREE.Vector2(r, t)),
    seg,
  );
  g.scale(flat, 1, 1);
  g.rotateZ(dir === -1 ? Math.PI / 2 : -Math.PI / 2);
  g.translate(x0, yc, 0);
  return g;
}

interface Clothes {
  top: string;
  sleeves: 'long' | 'short' | 'none';
  bottom: string;
  /** Falda o vestido hasta la rodilla o hasta el tobillo; bata hasta medio muslo o la rodilla. */
  skirt?: 'knee' | 'long';
  coat?: 'thigh' | 'knee';
  /** Medias o piel bajo la falda. */
  legs?: string;
  shoes: string;
  heels?: boolean;
  shirt?: string;
  tie?: string;
}

const SHIRT = '#ebe8e1';
const BLACK = '#141416';

/** La ropa de su retrato, pieza a pieza. */
function clothesOf(outfit: Outfit, female: boolean, tone: string, accent: string, skin: string, r: ReturnType<typeof rng>): Clothes {
  const darker = mix(tone, '#000000', 0.2);
  const tights = r.bool(0.5) ? '#2a2422' : mix(skin, '#8a7a70', 0.3);
  switch (outfit) {
    case 'evening':
      return female
        ? { top: tone, sleeves: 'none', bottom: tone, skirt: r.bool(0.6) ? 'long' : 'knee', legs: tights, shoes: accent, heels: true }
        : { top: BLACK, sleeves: 'long', bottom: BLACK, shoes: '#0c0c0d', shirt: SHIRT, tie: '#0b0b0c' };
    case 'chef':
      return { top: '#e4e0d6', sleeves: 'long', bottom: '#2c2c2e', shoes: '#1d1d1f' };
    case 'uniform':
      return { top: '#1f2a44', sleeves: 'long', bottom: '#1c253c', shoes: '#0f0f10', shirt: '#dfe3e8', tie: '#151b2b' };
    case 'sailor':
      return { top: '#e6e2d8', sleeves: 'long', bottom: '#1f2a44', shoes: '#0f0f10' };
    case 'butler':
    case 'guard':
      return { top: '#141518', sleeves: 'long', bottom: '#141518', shoes: '#0c0c0d', shirt: SHIRT, tie: '#0b0b0c' };
    case 'doctor':
      return { top: '#e8e6e0', sleeves: 'long', bottom: '#3a3f48', coat: 'knee', shoes: '#1b1714' };
    case 'smock':
      return { top: tone, sleeves: 'long', bottom: '#3a3f48', coat: 'knee', shoes: '#2a2018', ...(female && r.bool(0.5) ? { skirt: 'knee' as const, legs: tights } : {}) };
    case 'artist':
      return { top: tone, sleeves: 'long', bottom: '#1a1a1c', shoes: '#111112', ...(female && r.bool(0.4) ? { skirt: 'knee' as const, legs: tights } : {}) };
    case 'worker':
      return { top: tone, sleeves: 'long', bottom: tone, shoes: '#4a3626' };
    case 'sport':
      return { top: tone, sleeves: r.bool(0.5) ? 'short' : 'long', bottom: darker, shoes: '#e8e6e2' };
    case 'press':
      return { top: tone, sleeves: 'long', bottom: '#5a5045', shoes: '#4a3626' };
    case 'photo':
      return { top: tone, sleeves: 'long', bottom: '#3b3a35', shoes: '#4a3626' };
    case 'casual':
      return { top: tone, sleeves: r.bool(0.3) ? 'short' : 'long', bottom: r.bool(0.6) ? '#3b4a63' : mix(tone, '#3a3530', 0.6), shoes: r.bool(0.5) ? '#5a3e2a' : '#e2ded6' };
    default:
      // Traje (y el resto): chaqueta y pantalón, o falda y medias; camisa y corbata ellos.
      return female && r.bool(0.5)
        ? { top: tone, sleeves: 'long', bottom: tone, skirt: 'knee', legs: tights, shoes: '#1b1714', heels: r.bool(0.5), shirt: SHIRT }
        : { top: tone, sleeves: 'long', bottom: darker, shoes: '#1b1714', shirt: SHIRT, ...(female ? {} : { tie: accent }) };
  }
}

/** Pelo sobre la cabeza (en las coordenadas de la cabeza: cara hacia +y, coronilla hacia −x). */
function addHair(P: { add: (g: THREE.BufferGeometry, m: THREE.Material) => unknown }, m: THREE.Material, hair: HairStyle, s: number, hx: number, hy: number, hz: number) {
  if (hair === 'bald') return;
  const big = hair === 'afro' ? 1.28 : hair === 'curly' ? 1.12 : 1.05;
  const back = hair === 'receding' ? 0.03 : 0.022;
  P.add(ell(v(-0.02 * s - (hair === 'receding' ? 0.015 * s : 0), -back * s, 0), hx * big, hy * big, hz * (big + 0.02)), m);
  if (hair === 'bun') P.add(ell(v(-0.115 * s, -0.04 * s, 0), 0.045 * s, 0.04 * s, 0.045 * s), m);
  if (hair === 'bob') P.add(ell(v(-0.01 * s, -0.05 * s, 0), 0.1 * s, 0.05 * s, 0.1 * s), m);
}

/**
 * Construye la víctima tumbada: boca arriba o boca abajo, con los brazos y las piernas como cayó
 * (siempre igual para el mismo personaje). Origen en el centro del cuerpo, sobre el suelo.
 */
/** La estatura (m) del muñeco de una persona: la misma que su maniquí en la reconstrucción (fase 46). */
export function statureOf(person: VictimPerson): number {
  const f = faceOf(person);
  const r = rng(((person.avatar + 7) * 2246822519) ^ 0xb0d1e5);
  return (f.female ? 1.58 + r.next() * 0.12 : 1.7 + r.next() * 0.14) - (f.age > 70 ? 0.03 : 0);
}

export function buildVictim(kit: Kit, person: VictimPerson): THREE.Group {
  const f = faceOf(person);
  const female = f.female;
  const r = rng(((person.avatar + 7) * 2246822519) ^ 0xb0d1e5);
  // Estatura: ellos 1,70–1,84 m, ellas 1,58–1,70 m; algo menos con la edad.
  const H = (female ? 1.58 + r.next() * 0.12 : 1.7 + r.next() * 0.14) - (f.age > 70 ? 0.03 : 0);
  const s = H / 1.74;
  const b = f.build;
  const X = (frac: number) => (FEET_X - 1.74 * frac) * s;
  const skin = mix(f.skin, '#b9c1ca', 0.38);
  const c = clothesOf(f.outfit, female, f.tone, f.accent, f.skin, r);
  const prone = r.bool(0.3);

  const P = new Parts();
  /** Huesos en el suelo (x0, z0, x1, z1, radio): para no dejar nada encima del cuerpo. */
  const bones: [number, number, number, number, number][] = [];
  const bone = (a: THREE.Vector3, b2: THREE.Vector3, rad: number) => bones.push([a.x, a.z, b2.x, b2.z, rad]);
  const mSkin = kit.plain(skin, 0.62);
  const mHair = kit.plain(f.ink[0], 0.7);
  const mTop = kit.fabric(c.top, 0.92);
  const mBottom = kit.fabric(c.bottom, 0.92);
  const mShoe = kit.plain(c.shoes, c.shoes === '#e8e6e2' || c.shoes === '#e2ded6' ? 0.7 : 0.32);
  const mSole = kit.plain('#2a2622', 0.8);
  const mLegs = c.legs ? kit.plain(c.legs, c.legs === '#2a2422' ? 0.5 : 0.62) : mBottom;

  // ——— Tronco ———
  const crotch = X(0.47);
  const flat = 0.62;
  const w = (n: number) => n * s * b;
  const torso: [number, number][] = female
    ? [[0, 0], [w(0.1), 0.01 * s], [w(0.165), 0.06 * s], [w(0.178), 0.12 * s], [w(0.15), 0.2 * s], [w(0.128), 0.27 * s], [w(0.145), 0.35 * s], [w(0.155), 0.43 * s], [w(0.16), 0.5 * s], [w(0.155), 0.56 * s], [w(0.12), 0.6 * s], [w(0.06), 0.625 * s], [0, 0.635 * s]]
    : [[0, 0], [w(0.1), 0.01 * s], [w(0.15), 0.06 * s], [w(0.16), 0.12 * s], [w(0.148), 0.2 * s], [w(0.142), 0.27 * s], [w(0.158), 0.35 * s], [w(0.172), 0.43 * s], [w(0.182), 0.5 * s], [w(0.178), 0.565 * s], [w(0.14), 0.6 * s], [w(0.07), 0.625 * s], [0, 0.635 * s]];
  const torsoY = w(female ? 0.165 : 0.18) * flat;
  // La parte de abajo (cadera) con el pantalón o la falda; la de arriba con la chaqueta.
  const cut = 0.17 * s;
  const lower = torso.filter(([, t]) => t <= cut);
  const upper = torso.filter(([, t]) => t >= cut);
  const atCut = (() => {
    const i = torso.findIndex(([, t]) => t > cut);
    const [r0, t0] = torso[i - 1];
    const [r1, t1] = torso[i];
    return r0 + ((r1 - r0) * (cut - t0)) / (t1 - t0);
  })();
  lower.push([atCut, cut], [0, cut]);
  upper.unshift([0, cut], [atCut, cut]);
  P.add(lying(lower, flat, crotch, torsoY, -1), c.skirt ? kit.fabric(c.bottom, 0.92) : mBottom);
  P.add(lying(upper, flat, crotch, torsoY, -1), mTop);
  const top = (t: number) => torsoY + flat * (torso.find(([, tt]) => tt >= t)?.[0] ?? 0);
  if (!prone) {
    if (female) for (const side of [-1, 1]) P.add(ell(v(X(0.725), top(0.47 * s) - 0.03 * s, side * 0.06 * s), 0.055 * s, 0.045 * s, 0.058 * s), mTop);
    if (c.shirt) P.add(ell(v(X(0.8), top(0.58 * s) - 0.03 * s, 0), 0.085 * s, 0.036 * s, 0.045 * s), kit.fabric(c.shirt, 0.85));
    if (c.tie) P.add(ell(v(X(0.72), top(0.45 * s) - 0.012 * s, 0), 0.13 * s, 0.018 * s, 0.024 * s), kit.fabric(c.tie, 0.6));
  }

  // ——— Cuello y cabeza ———
  P.add(limb(v(X(0.83), 0.075 * s, 0), v(X(0.875), 0.08 * s, 0), 0.05 * s, 0.048 * s), mSkin);
  // La cabeza se arma derecha (cara hacia +y) y se gira hacia un lado, como cae.
  const turn = (r.bool() ? 1 : -1) * (prone ? Math.PI - 1.25 : 0.35 + r.next() * 0.35);
  // Boca arriba, la cabeza descansa sobre el pelo (más alto cuanto más pelo).
  const lift = f.hair === 'bald' ? 0.1 : f.hair === 'afro' ? 0.148 : f.hair === 'curly' ? 0.135 : 0.125;
  const headM = new THREE.Matrix4().compose(v(X(0.935), prone ? 0.082 * s : lift * s, 0), new THREE.Quaternion().setFromEuler(new THREE.Euler(turn, 0, 0)), v(1, 1, 1));
  const Hd = { add: (geo: THREE.BufferGeometry, m: THREE.Material) => P.add(geo.applyMatrix4(headM), m) };
  const hx = 0.112 * s;
  const hy = 0.1 * s;
  const hz = 0.078 * s;
  Hd.add(ell(v(0, 0, 0), hx, hy, hz), mSkin);
  Hd.add(ell(v(0.06 * s, 0.015 * s, 0), 0.062 * s, 0.072 * s, 0.058 * s), mSkin);
  Hd.add(ell(v(0.03 * s, 0.1 * s, 0), 0.028 * s, 0.02 * s, 0.014 * s), mSkin);
  for (const side of [-1, 1]) Hd.add(ell(v(0.005 * s, 0, side * hz), 0.03 * s, 0.018 * s, 0.01 * s), mSkin);
  addHair(Hd, mHair, f.hair, s, hx, hy, hz);
  // Melena: se abre por el suelo, alrededor de la cabeza.
  if (f.hair === 'long' || f.hair === 'waves') P.add(ell(v(X(0.97), 0.012 * s, 0), 0.17 * s, 0.012 * s, 0.15 * s), mHair);

  // ——— Brazos ———
  const sleeve = c.sleeves === 'none' ? mSkin : mTop;
  const forearm = c.sleeves === 'long' ? mTop : mSkin;
  for (const side of [-1, 1] as const) {
    const a = 0.32 + r.next() * 1.05;
    const bend = (r.next() - 0.35) * 1.1;
    const sh = v(X(0.81), 0.062 * s, side * w(0.14));
    const d1 = v(Math.cos(a), 0, side * Math.sin(a));
    const el = sh.clone().addScaledVector(d1, 0.3 * s);
    el.y = 0.047 * s;
    const a2 = a + bend;
    const d2 = v(Math.cos(a2), 0, side * Math.sin(a2));
    const wr = el.clone().addScaledVector(d2, 0.26 * s);
    wr.y = 0.033 * s;
    P.add(limb(sh, el, 0.058 * s * b, 0.046 * s * b), sleeve);
    P.add(limb(el, wr, 0.046 * s * b, 0.032 * s), forearm);
    bone(sh, el, 0.05 * s);
    bone(el, wr.clone().addScaledVector(d2, 0.17 * s), 0.045 * s);
    const hc = wr.clone().addScaledVector(d2, 0.085 * s);
    hc.y = 0.022 * s;
    const yaw = Math.atan2(-d2.z, d2.x);
    P.add(ell(hc, 0.085 * s, 0.02 * s, 0.043 * s, new THREE.Euler(0, yaw, 0)), mSkin);
    const thumb = hc.clone().addScaledVector(v(-d2.z * side, 0, d2.x * side), -0.035 * s).addScaledVector(d2, -0.01 * s);
    P.add(limb(wr.clone().addScaledVector(d2, 0.03 * s), thumb.addScaledVector(d2, 0.04 * s), 0.013 * s, 0.01 * s, 8), mSkin);
  }

  // ——— Piernas y zapatos ———
  // Con falda o bata las piernas van más juntas y finas: caben enteras bajo la tela y nada la atraviesa.
  const dress = !!(c.skirt || c.coat);
  const bent = r.bool(0.45) ? (r.bool() ? 1 : -1) : 0;
  for (const side of [-1, 1] as const) {
    const g = 0.04 + r.next() * 0.12;
    const hip = v(X(0.51), 0.095 * s, side * w(dress ? 0.07 : 0.085));
    const open = g + (bent !== side ? 0 : dress ? 0.03 : 0.35);
    const d1 = v(Math.cos(open), 0, side * Math.sin(open));
    const knee = hip.clone().addScaledVector(d1, 0.4 * s);
    knee.y = 0.065 * s;
    const g2 = bent === side ? -0.25 : g * 0.6;
    const d2 = v(Math.cos(g2), 0, side * Math.sin(g2));
    const ankle = knee.clone().addScaledVector(d2, 0.42 * s);
    ankle.y = 0.043 * s;
    const thigh = dress ? 0.078 : female ? 0.1 : 0.095;
    const short = c.skirt === 'knee' ? 0.5 : c.skirt === 'long' ? 1 : 0;
    P.add(limb(hip, knee, thigh * s * b, 0.064 * s), short > 0 ? mLegs : mBottom);
    P.add(limb(knee, ankle, 0.064 * s, 0.042 * s), short > 0.9 ? kit.fabric(c.bottom, 0.92) : c.skirt ? mLegs : mBottom);
    bone(hip, knee, 0.09 * s);
    bone(knee, ankle.clone().addScaledVector(d2, 0.12 * s), 0.07 * s);
    // Zapato: boca arriba, la puntera hacia arriba y caída hacia fuera; boca abajo, plano y con la suela arriba.
    const yaw = Math.atan2(-d2.z, d2.x);
    const len = (female ? 0.24 : 0.27) * s;
    const shoeM = new THREE.Matrix4().compose(ankle.clone().setY(prone ? 0 : 0.026 * s), new THREE.Quaternion().setFromEuler(new THREE.Euler(prone ? 0 : side * 0.55, yaw, 0, 'YXZ')), v(1, 1, 1));
    const shoe = (geo: THREE.BufferGeometry, m: THREE.Material, x: number, y: number, z: number) => P.add(geo.translate(x, y, z).applyMatrix4(shoeM), m);
    if (prone) {
      shoe(rb(len, 0.08 * s, 0.09 * s, 0.03 * s), mShoe, len / 2 - 0.03 * s, 0.04 * s, 0);
      shoe(rb(len - 0.01 * s, 0.014 * s, 0.085 * s, 0.006 * s), mSole, len / 2 - 0.03 * s, 0.083 * s, 0);
    } else {
      shoe(rb(0.09 * s, len, 0.09 * s, 0.03 * s), mShoe, 0.02 * s, len / 2, 0);
      shoe(rb(0.016 * s, len - 0.01 * s, 0.085 * s, 0.006 * s), mSole, 0.068 * s, len / 2, 0);
      if (c.heels) shoe(rb(0.05 * s, 0.02 * s, 0.03 * s, 0.006 * s), mSole, 0.09 * s, 0.01 * s, 0);
    }
  }

  // ——— Falda o bata, por encima de los muslos ———
  if (c.skirt || c.coat) {
    const long = c.skirt === 'long' ? 0.5 : c.coat === 'thigh' ? 0.2 : 0.3;
    const len = long * 1.74 * s;
    const from = X(0.6);
    const hem = (c.skirt === 'long' ? 0.26 : 0.24) * s * Math.max(1, b);
    const prof: [number, number][] = [[0, 0], [w(0.15), 0.005 * s], [w(0.185), 0.1 * s], [hem, len - 0.02 * s], [hem * 0.97, len], [0, len]];
    const fl = c.coat ? 0.54 : 0.46;
    // Apoyada en el suelo: el centro, a la mitad del grosor máximo.
    const yc = Math.max(...prof.map(([rr]) => rr)) * fl + 0.002;
    P.add(lying(prof, fl, from, yc, 1), c.coat ? mTop : kit.fabric(c.bottom, 0.92));
  }

  // Tronco y cabeza
  bone(v(crotch, 0, 0), v(X(0.83), 0, 0), w(0.18));
  bone(v(X(0.9), 0, 0), v(X(0.98), 0, 0), 0.1 * s);
  if (c.skirt || c.coat) bone(v(X(0.55), 0, 0), v(X(c.skirt === 'long' ? 0.1 : 0.3), 0, 0), 0.22 * s);
  const g = P.build('victima');
  g.userData.bones = bones;
  /** Escala de la figura respecto a una persona de 1,74 m. */
  g.userData.scale = s;
  return g;
}
