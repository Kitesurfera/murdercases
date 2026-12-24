// Fase 53: qué se ve en el cuerpo y dónde. Traduce las marcas del caso (las mismas del dibujo) a señales sobre la
// piel, lesiones por dentro para el escáner y objetos de verdad, todo en el cuerpo de referencia. No dibuja nada.
import type { BodyMark, BodyZone } from '../game/types';
import type { RestMesh } from './autopsyData';
import { type Joints, type Pose, type V3, armWeight } from './autopsyPose';

/** Lo que pinta el sombreador de la piel (autopsyShader.ts lleva los mismos números). */
export const DECAL = { bruise: 1, slit: 2, finger: 3, graze: 4, bullet: 5, groove: 6, scar: 7, tattoo: 8, tear: 9, burn: 10, seal: 11, foam: 12, crack: 13 } as const;
export type DecalKind = keyof typeof DECAL;

/** Un sitio del cuerpo: por delante o por detrás a esa altura, o lo que se vea de un brazo. */
export interface Spot {
  x: number;
  y: number;
  from: 'front' | 'back' | 'arm';
}
export interface Decal {
  kind: DecalKind;
  zone: BodyZone;
  spot: Spot;
  /** Tamaño (m): el radio, o la mitad del largo si es alargada. */
  r: number;
  /** Giro sobre la piel (grados), desde el eje del cuerpo. */
  turn?: number;
}
export type Lesion =
  | { kind: 'track'; zone: BodyZone; from: Spot; to: V3; bullet?: boolean }
  | { kind: 'crack'; zone: BodyZone; spot: Spot; r: number }
  | { kind: 'organ'; zone: BodyZone; name: string; tone: 'red' | 'toxic' | 'air' }
  | { kind: 'soft'; zone: BodyZone; spot: Spot; r: number };

export interface MarkPlan {
  decals: Decal[];
  lesions: Lesion[];
  /** Labios: azulados o rojo cereza. */
  lips: 'normal' | 'blue' | 'cherry';
  /** Puntos rojos en los párpados. */
  petechiae: boolean;
  nails: 'normal' | 'blue';
  blood: { L: boolean; R: boolean };
  /** Livideces rojo cereza (monóxido de carbono). */
  cherry: boolean;
  watch: 'L' | 'R' | null;
  button: 'L' | 'R' | null;
  tray: 'keys' | 'effects' | null;
  tattoo: string | null;
  /** Zonas cuyo hallazgo está por detrás: para verlo hay que dar la vuelta al cuerpo. */
  behind: BodyZone[];
}

const SIDE = { L: -1, R: 1 } as const;
type Side = keyof typeof SIDE;

export function planMarks(marks: BodyMark[] = [], female = false, answer: BodyZone[] = []): MarkPlan {
  const p: MarkPlan = {
    decals: [], lesions: [], lips: 'normal', petechiae: false, nails: 'normal', blood: { L: false, R: false }, cherry: false,
    watch: null, button: null, tray: null, tattoo: null, behind: [],
  };
  const both = (m: BodyMark): Side[] => (m.side ? [m.side] : ['L', 'R']);
  for (const m of marks) {
    const { zone, kind } = m;
    const s = SIDE[m.side ?? 'R'];
    const add = (d: Omit<Decal, 'zone'>) => p.decals.push({ zone, ...d });
    const hurt = (l: Lesion) => p.lesions.push(l);
    const from = m.back ? 'back' : 'front';
    if (m.back || kind === 'drag') p.behind.push(zone);
    switch (kind) {
      case 'contusion': {
        if (zone === 'arms') {
          const sides: Side[] = m.art === 'fingers' ? ['L', 'R'] : [m.side ?? 'R'];
          for (const k of sides) {
            const y = SIDE[k];
            if (m.art === 'seal') {
              add({ kind: 'bruise', spot: { x: 0.3, y, from: 'arm' }, r: 0.03 });
              add({ kind: 'seal', spot: { x: 0.3, y, from: 'arm' }, r: 0.0085 });
            } else for (let i = 0; i < 4; i++) add({ kind: 'finger', spot: { x: 0.33 - i * 0.021, y, from: 'arm' }, r: 0.0105 });
            hurt({ kind: 'soft', zone, spot: { x: 0.3, y, from: 'arm' }, r: 0.016 });
          }
          break;
        }
        // De frente, en la sien; por detrás, en la nuca. Sin lado, en el centro.
        const spot: Spot = m.back ? { x: 0.752, y: m.side ? s * 0.03 : 0.004, from } : { x: 0.744, y: s * (m.side ? 0.058 : 0.04), from };
        const grave = answer.includes(zone);
        add({ kind: 'bruise', spot, r: grave ? 0.026 : 0.017 });
        if (grave) {
          add({ kind: 'tear', spot, r: 0.0135, turn: 28 * s });
          hurt({ kind: 'crack', zone, spot, r: 0.04 });
        } else hurt({ kind: 'soft', zone, spot, r: 0.012 });
        break;
      }
      case 'stab': {
        // Por delante, entre las costillas (en la mujer, por encima del paño); por detrás, bajo el omóplato.
        const y = m.side ? s * 0.055 : -0.05;
        const spot: Spot = m.back ? { x: 0.385, y: s * 0.075, from } : { x: female ? 0.478 : 0.402, y, from };
        add({ kind: 'bruise', spot, r: 0.02 });
        add({ kind: 'slit', spot, r: 0.0125, turn: 62 * s });
        hurt({ kind: 'track', zone, from: spot, to: s < 0 || !m.side ? [0.425, -0.022, 0.1] : [0.43, 0.06, 0.085] });
        hurt({ kind: 'organ', zone, name: s < 0 || !m.side ? 'heart' : 'lungs', tone: 'red' });
        break;
      }
      case 'gunshot': {
        const head = zone === 'head';
        const y = m.side ? s : -1;
        const spot: Spot = head ? { x: 0.748, y: y * 0.06, from } : { x: female ? 0.476 : 0.412, y: y * 0.045, from };
        add({ kind: 'bullet', spot, r: 0.0065 });
        hurt({ kind: 'track', zone, from: spot, to: head ? [0.765, -y * 0.018, 0.07] : [0.418, y * 0.028, m.back ? 0.115 : 0.055], bullet: true });
        if (head) hurt({ kind: 'crack', zone, spot, r: 0.02 });
        else hurt({ kind: 'organ', zone, name: y < 0 ? 'heart' : 'lungs', tone: 'red' });
        break;
      }
      case 'chemical':
        if (m.art === 'cherry') {
          p.cherry = true;
          hurt({ kind: 'organ', zone, name: 'lungs', tone: 'red' });
        } else if (zone === 'hands') p.nails = 'blue';
        else {
          if (p.lips === 'normal') p.lips = 'blue';
          hurt({ kind: 'organ', zone, name: 'stomach', tone: 'toxic' });
        }
        break;
      case 'hypoxia':
        if (zone === 'head') {
          p.lips = m.art === 'cherry' ? 'cherry' : 'blue';
          if (m.art === 'cherry') p.cherry = true;
          else p.petechiae = true;
          if (m.art === 'foam') add({ kind: 'foam', spot: { x: 0.652, y: 0.012, from: 'front' }, r: 0.017 });
          hurt({ kind: 'organ', zone, name: 'lungs', tone: m.art === 'cherry' ? 'red' : 'air' });
        } else hurt({ kind: 'organ', zone, name: 'trachea', tone: 'air' });
        break;
      case 'ligature':
        p.petechiae = true;
        add({ kind: 'groove', spot: { x: 0.588, y: 0, from: 'front' }, r: 0.0042 });
        hurt({ kind: 'crack', zone, spot: { x: 0.606, y: 0, from: 'front' }, r: 0.018 });
        hurt({ kind: 'organ', zone, name: 'trachea', tone: 'red' });
        break;
      case 'throttle':
        if (!m.back) p.petechiae = true;
        // El pulgar a un lado y las yemas de los otros dedos al otro.
        for (let i = 0; i < 4; i++) add({ kind: 'finger', spot: { x: 0.628 - i * 0.0165, y: 0.04 + (i % 2) * 0.004, from }, r: 0.0095 });
        add({ kind: 'finger', spot: { x: 0.612, y: -0.04, from }, r: 0.0125 });
        hurt(m.back ? { kind: 'soft', zone, spot: { x: 0.61, y: 0.01, from }, r: 0.014 } : { kind: 'crack', zone, spot: { x: 0.606, y: 0, from: 'front' }, r: 0.018 });
        break;
      case 'fracture':
        for (const k of both(m)) {
          const spot: Spot = { x: -0.6, y: SIDE[k] * 0.098, from: 'front' };
          add({ kind: 'bruise', spot, r: 0.046 });
          add({ kind: 'graze', spot: { ...spot, x: -0.575 }, r: 0.022, turn: 70 });
          hurt({ kind: 'crack', zone, spot, r: 0.045 });
        }
        // El empujón que lo tiró, si el informe lo cuenta.
        if (m.art === 'push') add({ kind: 'bruise', spot: { x: female ? 0.472 : 0.42, y: 0, from: 'front' }, r: 0.034 });
        break;
      case 'drag':
        for (const y of [-1, 1]) {
          add({ kind: 'graze', spot: { x: -0.825, y: y * 0.102, from: 'back' }, r: 0.03 });
          add({ kind: 'graze', spot: { x: -0.72, y: y * 0.1, from: 'back' }, r: 0.022 });
        }
        break;
      case 'grip':
        for (const k of both(m)) {
          for (let i = 0; i < 3; i++) add({ kind: 'finger', spot: { x: 0.058 - i * 0.017, y: SIDE[k], from: 'arm' }, r: 0.0088 });
          hurt({ kind: 'soft', zone, spot: { x: 0.04, y: SIDE[k], from: 'arm' }, r: 0.012 });
        }
        break;
      case 'defense':
        for (const k of both(m))
          [
            [0.19, 0.016, 62],
            [0.145, 0.021, 74],
            [0.098, 0.014, 55],
          ].forEach(([x, r, turn]) => add({ kind: 'slit', spot: { x, y: SIDE[k], from: 'arm' }, r, turn: turn * SIDE[k] }));
        break;
      case 'nails':
        for (const k of both(m)) p.blood[k] = true;
        break;
      case 'button':
        p.button = m.side ?? 'R';
        break;
      case 'watch':
        p.watch = m.side ?? 'L';
        break;
      case 'scar':
        if (zone === 'chest') add({ kind: 'scar', spot: { x: 0.4, y: 0, from: 'front' }, r: 0.085 });
        else if (zone === 'legs') add({ kind: 'scar', spot: { x: -0.36, y: s * 0.092, from: 'front' }, r: 0.032, turn: 12 });
        else if (zone === 'arms') add({ kind: 'burn', spot: { x: 0.13, y: s, from: 'arm' }, r: 0.024 });
        else if (m.art === 'gallbladder') add({ kind: 'scar', spot: { x: 0.262, y: 0.066, from: 'front' }, r: 0.042, turn: 48 });
        else if (m.art === 'cesarean') add({ kind: 'scar', spot: { x: 0.18, y: 0, from: 'front' }, r: 0.05, turn: 90 });
        else if (m.art === 'hernia') add({ kind: 'scar', spot: { x: 0.222, y: 0.012, from: 'front' }, r: 0.026, turn: 4 });
        else add({ kind: 'scar', spot: { x: 0.186, y: (m.side ? s : 1) * 0.074, from: 'front' }, r: 0.024, turn: 52 * (m.side ? s : 1) });
        break;
      case 'tattoo':
        p.tattoo = m.art ?? 'compass';
        add(zone === 'legs' ? { kind: 'tattoo', spot: { x: -0.755, y: s * 0.112, from: 'front' }, r: 0.017 } : { kind: 'tattoo', spot: { x: 0.098, y: s, from: 'arm' }, r: 0.0225 });
        break;
      case 'keys':
      case 'effects':
        p.tray = kind;
        break;
    }
  }
  return p;
}

/** Cada antebrazo, vuelto para que se le vea el dorso; si en la mano hay algo, con la palma arriba. */
export function twistFor(p: MarkPlan, prone: boolean): [left: number, right: number] {
  if (prone) return [0, 0];
  return [p.button === 'L' ? 0 : 105, p.button === 'R' ? 0 : 105];
}

export interface Hit {
  p: V3;
  n: V3;
}

/** El punto de la piel (o del hueso) que toca un sitio: el primero que se encuentra, por delante o por detrás. */
export function hitSpot(m: RestMesh, spot: Spot, pose?: Pose): Hit {
  const { pos, nor, idx } = m;
  if (spot.from === 'arm') {
    // Lo que se ve del brazo en esta postura: hacia arriba y un poco hacia fuera.
    const side = Math.sign(spot.y) || 1;
    let best = -9;
    let at = 0;
    const q: V3 = [0, 0, 0];
    const e: V3 = [0, 0, 0];
    for (let i = 0; i < pos.length; i += 3) {
      const [x, y, z] = [pos[i], pos[i + 1], pos[i + 2]];
      if (y * side < 0.1 || Math.abs(x - spot.x) > 0.02 || armWeight(x, y) < 0.9) continue;
      let up = nor[i + 2];
      let out = nor[i + 1] * side;
      if (pose) {
        pose.at([x, y, z], q);
        pose.at([x + nor[i] * 0.001, y + nor[i + 1] * 0.001, z + nor[i + 2] * 0.001], e);
        up = (e[2] - q[2]) / 0.001;
        out = ((e[1] - q[1]) / 0.001) * side * (pose.spec.prone ? -1 : 1);
      }
      const v = up * 0.8 + out * 0.6 - Math.abs(x - spot.x) * 14;
      if (v > best) {
        best = v;
        at = i;
      }
    }
    return { p: [pos[at], pos[at + 1], pos[at + 2]], n: [nor[at], nor[at + 1], nor[at + 2]] };
  }
  const sg = spot.from === 'front' ? 1 : -1;
  let z = -9;
  let n: V3 = [0, 0, sg];
  let near = 9;
  let alt = 0;
  for (let t = 0; t < idx.length; t += 3) {
    const [a, b, c] = [idx[t] * 3, idx[t + 1] * 3, idx[t + 2] * 3];
    const [ax, ay, bx, by, cx, cy] = [pos[a], pos[a + 1], pos[b], pos[b + 1], pos[c], pos[c + 1]];
    const d = (ax - spot.x) ** 2 + (ay - spot.y) ** 2;
    if (d < near) {
      near = d;
      alt = a;
    }
    const D = (by - cy) * (ax - cx) + (cx - bx) * (ay - cy);
    if (Math.abs(D) < 1e-12) continue;
    const u = ((by - cy) * (spot.x - cx) + (cx - bx) * (spot.y - cy)) / D;
    const v = ((cy - ay) * (spot.x - cx) + (ax - cx) * (spot.y - cy)) / D;
    const w = 1 - u - v;
    if (u < 0 || v < 0 || w < 0) continue;
    const h = pos[a + 2] * u + pos[b + 2] * v + pos[c + 2] * w;
    if (h * sg > z * (z === -9 ? 1 : sg) || z === -9) {
      z = h;
      n = [nor[a] * u + nor[b] * v + nor[c] * w, nor[a + 1] * u + nor[b + 1] * v + nor[c + 1] * w, nor[a + 2] * u + nor[b + 2] * v + nor[c + 2] * w];
    }
  }
  if (z === -9) return { p: [pos[alt], pos[alt + 1], pos[alt + 2]], n: [nor[alt], nor[alt + 1], nor[alt + 2]] };
  const l = Math.hypot(...n) || 1;
  return { p: [spot.x, spot.y, z], n: [n[0] / l, n[1] / l, n[2] / l] };
}

/** Los ejes de una señal sobre la piel: a lo largo del cuerpo (girado `turn` grados) y a lo ancho. */
export function axes(n: V3, turn = 0): [u: V3, v: V3] {
  const d = n[0];
  let u: V3 = [1 - n[0] * d, -n[1] * d, -n[2] * d];
  if (Math.hypot(...u) < 0.2) u = [-n[1] * n[2], -n[1] * n[1], 1 - n[2] * n[2]];
  const l = Math.hypot(...u) || 1;
  u = [u[0] / l, u[1] / l, u[2] / l];
  const v: V3 = [n[1] * u[2] - n[2] * u[1], n[2] * u[0] - n[0] * u[2], n[0] * u[1] - n[1] * u[0]];
  const a = (turn * Math.PI) / 180;
  const [c, s] = [Math.cos(a), Math.sin(a)];
  return [
    [u[0] * c + v[0] * s, u[1] * c + v[1] * s, u[2] * c + v[2] * s],
    [v[0] * c - u[0] * s, v[1] * c - u[1] * s, v[2] * c - u[2] * s],
  ];
}

/** Dónde va el punto tocable de cada zona (la mesita de los efectos personales la pone la sala). */
export function zoneSpots(prone: boolean, female: boolean): Partial<Record<BodyZone, Spot[]>> {
  const from = prone ? 'back' : 'front';
  return {
    head: [{ x: prone ? 0.775 : 0.752, y: 0, from }],
    neck: [{ x: prone ? 0.625 : 0.592, y: 0, from }],
    chest: [{ x: female && !prone ? 0.468 : 0.42, y: 0, from }],
    abdomen: [{ x: 0.225, y: 0, from }],
    arms: [-1, 1].map((y) => ({ x: 0.22, y, from: 'arm' as const })),
    hands: [-1, 1].map((y) => ({ x: -0.055, y, from: 'arm' as const })),
    legs: [-0.1, 0.1].map((y) => ({ x: -0.6, y, from })),
  };
}

export type { Joints };
