// La habitación de la maqueta en perspectiva, dibujada en SVG y sin three.js (fase 69): se gira con el dedo, se ve desde
// arriba con un botón y admite cosas encima (hilos, maniquíes, varillas). La usan las manchas de sangre y las trayectorias
// de bala, y sirve para cualquier caso, también los generados: todo sale de `roomLayout`.
import { useMemo, useRef, useState, type KeyboardEvent, type PointerEvent as RPointerEvent, type ReactNode } from 'react';
import { WALL_T, bodyPoint, roomLayout, type PlacedProp, type RoomLayout } from '../game/roomLayout';
import type { DioramaSpec } from '../game/types';
import { useT } from '../i18n';
import { svgPoint } from '../lib/svgPoint';
import { ROOM3 } from '../i18n/room3';

export interface P2 {
  x: number;
  y: number;
  /** Píxeles por metro a esa distancia y profundidad (mayor = más lejos). */
  s: number;
  z: number;
}
export interface Cam {
  p: (x: number, y: number, z: number) => P2;
  /** Punto del plano horizontal de altura `y` bajo un punto de la pantalla. */
  floor: (sx: number, sy: number, y?: number) => { x: number; z: number };
  yaw: number;
}
/** Acercar la cámara a un punto del suelo: zoom 1 = la sala entera, 0,6 = de cerca. */
export interface Focus {
  x: number;
  z: number;
  zoom: number;
}
export interface Solid {
  z: number;
  el: ReactNode;
}

export const VIEW = { w: 360, h: 290 };
const F = 470;

function camera(yaw: number, pitch: number, k: number, focus?: Focus): Cam {
  const T = focus ? [focus.x * (1.6 - focus.zoom), 0.72 * k, focus.z * (1.6 - focus.zoom)] : [0, 0.62 * k, 0];
  const D = 7.7 * k * (focus?.zoom ?? 1);
  const [sy, cy, sp, cp] = [Math.sin(yaw), Math.cos(yaw), Math.sin(pitch), Math.cos(pitch)];
  const C = [T[0] + D * sy * cp, T[1] + D * sp, T[2] + D * cy * cp];
  const r = [cy, 0, -sy];
  const f = [-sy * cp, -sp, -cy * cp];
  const u = [-sy * sp, cp, -cy * sp];
  const cx = VIEW.w / 2;
  const mid = VIEW.h / 2 + 12;
  return {
    yaw,
    p: (x, y, z) => {
      const d = [x - C[0], y - C[1], z - C[2]];
      const depth = Math.max(0.2, d[0] * f[0] + d[1] * f[1] + d[2] * f[2]);
      const s = F / depth;
      return { x: cx + (d[0] * r[0] + d[2] * r[2]) * s, y: mid - (d[0] * u[0] + d[1] * u[1] + d[2] * u[2]) * s, s, z: depth };
    },
    floor: (px, py, y = 0) => {
      const a = (px - cx) / F;
      const b = -(py - mid) / F;
      const v = [0, 1, 2].map((i) => f[i] + r[i] * a + u[i] * b);
      const t = (y - C[1]) / Math.min(-0.02, v[1]);
      return { x: C[0] + v[0] * t, z: C[2] + v[2] * t };
    },
  };
}

const pts = (ps: { x: number; y: number }[]) => ps.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');

/** Aclara (k > 1) u oscurece un color #rrggbb. */
export function shade(hex: string, k: number) {
  const n = parseInt(hex.slice(1), 16);
  const c = [n >> 16, (n >> 8) & 255, n & 255].map((v) => Math.max(0, Math.min(255, Math.round(v * k))));
  return `rgb(${c.join(',')})`;
}

// ---------------------------------------------------------------- Muebles: cajas en coordenadas del mueble

type BoxSpec = [x: number, y: number, z: number, w: number, h: number, d: number, color: string];

function furniture({ p, w, d }: PlacedProp): BoxSpec[] {
  const wood = '#8a5f3a';
  const dark = '#5c3e26';
  switch (p) {
    case 'bed':
      return [
        [0, 0.18, 0, w, 0.24, d, dark],
        [0, 0.4, 0, w - 0.06, 0.2, d - 0.06, '#e9e1d0'],
        [0.24, 0.51, 0, w * 0.68, 0.05, d - 0.02, '#4d6b86'],
        [-w / 2 + 0.26, 0.55, 0, 0.34, 0.11, d * 0.62, '#f7f3ea'],
        [-w / 2 + 0.03, 0.45, 0, 0.06, 0.9, d, wood],
      ];
    case 'table':
      return [
        [0, 0.72, 0, w, 0.05, d, wood],
        ...([[-1, -1], [1, -1], [-1, 1], [1, 1]] as const).map(([a, b]): BoxSpec => [a * (w / 2 - 0.06), 0.35, b * (d / 2 - 0.06), 0.06, 0.7, 0.06, dark]),
        ...[-0.32, 0.32].flatMap((x): BoxSpec[] => [
          [x, 0.44, d / 2 + 0.2, 0.4, 0.05, 0.38, wood],
          [x, 0.22, d / 2 + 0.05, 0.36, 0.42, 0.04, dark],
          [x, 0.46, d / 2 + 0.39, 0.4, 0.92, 0.04, dark],
        ]),
      ];
    case 'desk':
      return [
        [0, 0.73, 0, w, 0.05, d, wood],
        [-w / 2 + 0.22, 0.36, 0, 0.4, 0.68, d - 0.06, dark],
        [w / 2 - 0.05, 0.36, 0, 0.06, 0.68, d - 0.06, dark],
        [w / 2 - 0.3, 0.79, -0.12, 0.3, 0.05, 0.22, '#e8e0cf'],
        [-w / 2 + 0.24, 0.87, -0.14, 0.06, 0.24, 0.06, '#33454a'],
        [-w / 2 + 0.24, 1.03, -0.14, 0.22, 0.12, 0.22, '#3f7d6c'],
      ];
    case 'sofa':
      return [
        [0, 0.24, 0.04, w - 0.3, 0.4, d - 0.12, '#7c3a3a'],
        [0, 0.5, -d / 2 + 0.13, w, 0.86, 0.24, '#6b2f30'],
        [-w / 2 + 0.1, 0.32, 0.04, 0.2, 0.62, d - 0.08, '#74373a'],
        [w / 2 - 0.1, 0.32, 0.04, 0.2, 0.62, d - 0.08, '#74373a'],
      ];
    case 'shelf': {
      const books = ['#7d3434', '#34567d', '#3f6b4a', '#9a7a34', '#5a4270', '#a35c38'];
      return [
        [0, 0.92, 0, w, 1.84, d, dark],
        ...[0.34, 0.78, 1.22, 1.62].flatMap((y, r) => Array.from({ length: 6 }, (_, i): BoxSpec => [-w / 2 + 0.13 + i * 0.147, y, d / 2 + 0.005, 0.125, 0.26 + ((i * 7 + r * 3) % 4) * 0.018, 0.02, books[(i + r * 2) % 6]])),
      ];
    }
    case 'crate':
      return [
        [0, 0.3, 0, w, 0.6, d, '#9b7445'],
        [0, 0.61, 0, w + 0.02, 0.05, d + 0.02, '#b0875a'],
      ];
  }
}

const FACES: [number[], number[]][] = [
  // [normal, los cuatro vértices como signos]
  [[0, 1, 0], [-1, 1, -1, 1, 1, -1, 1, 1, 1, -1, 1, 1]],
  [[0, 0, 1], [-1, -1, 1, 1, -1, 1, 1, 1, 1, -1, 1, 1]],
  [[0, 0, -1], [-1, -1, -1, 1, -1, -1, 1, 1, -1, -1, 1, -1]],
  [[1, 0, 0], [1, -1, -1, 1, -1, 1, 1, 1, 1, 1, 1, -1]],
  [[-1, 0, 0], [-1, -1, -1, -1, -1, 1, -1, 1, 1, -1, 1, -1]],
];

/** Caras visibles de una caja girada, listas para ordenar por profundidad. */
function boxFaces(cam: Cam, at: { x: number; z: number; rot: number }, [x, y, z, w, h, d, color]: BoxSpec, key: string): Solid[] {
  const c = Math.cos(at.rot);
  const s = Math.sin(at.rot);
  const out: Solid[] = [];
  FACES.forEach(([n, v], i) => {
    const q = [0, 3, 6, 9].map((k) => {
      const g = bodyPoint(at, x + (v[k] * w) / 2, z + (v[k + 2] * d) / 2);
      return cam.p(g.x, y + (v[k + 1] * h) / 2, g.z);
    });
    // Cara de frente: el área con signo en pantalla depende de la normal; se compara la profundidad del centro con la de la caja.
    const o = bodyPoint(at, x, z);
    const zc = cam.p(o.x, y, o.z).z;
    const g = bodyPoint(at, x + (n[0] * w) / 2, z + (n[2] * d) / 2);
    const zf = cam.p(g.x, y + (n[1] * h) / 2, g.z).z;
    if (zf >= zc) return;
    // La luz viene de arriba y de la izquierda.
    const wx = n[0] * c + n[2] * s;
    const wz = -n[0] * s + n[2] * c;
    const k = n[1] ? 1.18 : 0.72 - wx * 0.16 + wz * 0.1;
    out.push({ z: zf, el: <polygon key={`${key}-${i}`} points={pts(q)} fill={shade(color, k)} stroke={shade(color, 0.45)} strokeWidth="0.5" strokeLinejoin="round" /> });
  });
  return out;
}

// ---------------------------------------------------------------- Maniquí

export type Pose = 'standing' | 'low' | 'floor';
type J = [side: number, y: number, fwd: number];
interface Rig {
  head: J;
  chest: J;
  limbs: [J, J, number][];
  /** Solo quien dispara: la boca del cañón. */
  muzzle?: J;
}

const RIG: Record<Pose, Rig> = {
  standing: {
    head: [0, 1.585, 0],
    chest: [0, 1.25, 0],
    limbs: [
      [[0, 1.42, 0], [0, 1.0, 0], 0.15],
      [[-0.18, 1.39, 0], [0.18, 1.39, 0], 0.07],
      [[-0.21, 1.38, 0], [-0.28, 1.1, 0], 0.05],
      [[-0.28, 1.1, 0], [-0.25, 0.86, 0.1], 0.042],
      [[0.21, 1.38, 0], [0.28, 1.1, 0], 0.05],
      [[0.28, 1.1, 0], [0.25, 0.86, 0.1], 0.042],
      [[-0.09, 0.95, 0], [-0.11, 0.5, 0.03], 0.075],
      [[-0.11, 0.5, 0.03], [-0.12, 0.07, 0], 0.055],
      [[0.09, 0.95, 0], [0.11, 0.5, 0.03], 0.075],
      [[0.11, 0.5, 0.03], [0.12, 0.07, 0], 0.055],
      [[-0.12, 0.04, -0.03], [-0.13, 0.04, 0.17], 0.04],
      [[0.12, 0.04, -0.03], [0.13, 0.04, 0.17], 0.04],
    ],
  },
  low: {
    head: [0, 1.0, 0.03],
    chest: [0, 0.76, 0],
    limbs: [
      [[0, 0.82, 0], [0, 0.42, -0.02], 0.15],
      [[-0.18, 0.83, 0], [0.18, 0.83, 0], 0.07],
      [[-0.21, 0.82, 0], [-0.27, 0.56, 0.06], 0.05],
      [[-0.27, 0.56, 0.06], [-0.15, 0.4, 0.27], 0.042],
      [[0.21, 0.82, 0], [0.27, 0.56, 0.06], 0.05],
      [[0.27, 0.56, 0.06], [0.15, 0.4, 0.27], 0.042],
      [[-0.1, 0.36, 0], [-0.16, 0.14, 0.4], 0.075],
      [[-0.16, 0.08, 0.4], [-0.13, 0.07, -0.06], 0.055],
      [[0.1, 0.36, 0], [0.16, 0.14, 0.4], 0.075],
      [[0.16, 0.08, 0.4], [0.13, 0.07, -0.06], 0.055],
    ],
  },
  floor: {
    head: [0, 0.17, 0.42],
    chest: [0, 0.16, 0.08],
    limbs: [
      [[0, 0.16, 0.22], [0, 0.16, -0.24], 0.14],
      [[-0.18, 0.15, 0.2], [0.18, 0.15, 0.2], 0.07],
      [[-0.2, 0.13, 0.2], [-0.36, 0.08, 0.02], 0.05],
      [[-0.36, 0.08, 0.02], [-0.42, 0.06, 0.26], 0.042],
      [[0.2, 0.13, 0.2], [0.32, 0.08, -0.06], 0.05],
      [[0.32, 0.08, -0.06], [0.3, 0.06, -0.32], 0.042],
      [[-0.09, 0.13, -0.26], [-0.16, 0.11, -0.7], 0.075],
      [[-0.16, 0.11, -0.7], [-0.13, 0.08, -1.1], 0.055],
      [[0.09, 0.13, -0.26], [0.14, 0.11, -0.7], 0.075],
      [[0.14, 0.11, -0.7], [0.2, 0.08, -1.1], 0.055],
    ],
  },
};

const legs = RIG.standing.limbs.slice(6);
/** Las mismas posturas con una pistola en las manos: la boca del cañón queda a la altura propia de cada una. */
const SHOOTER: Record<Pose, Rig & { muzzle: J }> = {
  standing: {
    head: [0, 1.585, 0.02],
    chest: [0, 1.25, 0],
    muzzle: [0, 1.42, 0.74],
    limbs: [
      [[0, 1.42, 0], [0, 1.0, 0], 0.15],
      [[-0.18, 1.39, 0], [0.18, 1.39, 0], 0.07],
      [[-0.2, 1.38, 0], [-0.16, 1.33, 0.27], 0.05],
      [[-0.16, 1.33, 0.27], [-0.02, 1.37, 0.5], 0.042],
      [[0.2, 1.38, 0], [0.16, 1.33, 0.27], 0.05],
      [[0.16, 1.33, 0.27], [0.02, 1.37, 0.5], 0.042],
      ...legs,
    ],
  },
  low: {
    head: [0, 1.02, 0.02],
    chest: [0, 0.76, 0],
    muzzle: [0, 0.9, 0.74],
    limbs: [
      [[0, 0.86, 0], [0, 0.42, -0.04], 0.15],
      [[-0.18, 0.85, 0], [0.18, 0.85, 0], 0.07],
      [[-0.2, 0.84, 0], [-0.16, 0.8, 0.27], 0.05],
      [[-0.16, 0.8, 0.27], [-0.02, 0.85, 0.5], 0.042],
      [[0.2, 0.84, 0], [0.16, 0.8, 0.27], 0.05],
      [[0.16, 0.8, 0.27], [0.02, 0.85, 0.5], 0.042],
      [[-0.1, 0.38, 0], [-0.13, 0.42, 0.4], 0.075],
      [[-0.13, 0.42, 0.4], [-0.13, 0.06, 0.38], 0.055],
      [[0.1, 0.38, 0], [0.13, 0.08, 0.1], 0.075],
      [[0.13, 0.08, 0.1], [0.13, 0.07, -0.34], 0.055],
    ],
  },
  floor: {
    head: [0, 0.33, 0.12],
    chest: [0, 0.18, -0.1],
    muzzle: [0, 0.26, 0.74],
    limbs: [
      [[0, 0.2, 0], [0, 0.15, -0.42], 0.14],
      [[-0.18, 0.2, 0], [0.18, 0.2, 0], 0.07],
      [[-0.2, 0.19, 0], [-0.2, 0.06, 0.24], 0.05],
      [[-0.2, 0.06, 0.24], [-0.02, 0.2, 0.5], 0.042],
      [[0.2, 0.19, 0], [0.2, 0.06, 0.24], 0.05],
      [[0.2, 0.06, 0.24], [0.02, 0.2, 0.5], 0.042],
      [[-0.09, 0.13, -0.44], [-0.17, 0.1, -0.88], 0.075],
      [[-0.17, 0.1, -0.88], [-0.2, 0.07, -1.28], 0.055],
      [[0.09, 0.13, -0.44], [0.17, 0.1, -0.88], 0.075],
      [[0.17, 0.1, -0.88], [0.2, 0.07, -1.28], 0.055],
    ],
  },
};

/** Altura (m) de la boca del cañón del maniquí que dispara. */
export const muzzleAt = (pose: Pose) => SHOOTER[pose].muzzle[1];

/** Altura de la herida del maniquí (cabeza o pecho) en cada postura: para saber si los hilos llegan. */
export const woundHeight = (pose: Pose, wound: 'head' | 'chest') => RIG[pose][wound][1];

/** Un maniquí de articulaciones con la herida (o, si dispara, la boca del cañón) justo encima de (x, z). `dir`: hacia dónde mira (rad, atan2(z, x)). */
export function mannequin(cam: Cam, { pose, wound, x, z, dir }: { pose: Pose; wound: 'head' | 'chest' | 'muzzle'; x: number; z: number; dir: number }): Solid[] {
  const shoots = wound === 'muzzle';
  const rig = shoots ? SHOOTER[pose] : RIG[pose];
  const mark = shoots ? SHOOTER[pose].muzzle : rig[wound];
  const off = mark[2];
  const c = Math.cos(dir);
  const s = Math.sin(dir);
  const at = ([side, y, fwd]: J) => cam.p(x + (fwd - off) * c - side * s, y, z + (fwd - off) * s + side * c);
  const out: Solid[] = rig.limbs.map(([a, b, r], i) => {
    const p = at(a);
    const q = at(b);
    const w = r * (p.s + q.s);
    return {
      z: (p.z + q.z) / 2,
      el: (
        <g key={`m${i}`} strokeLinecap="round">
          <line x1={p.x} y1={p.y} x2={q.x} y2={q.y} stroke="#4c4438" strokeWidth={w + 1.6} />
          <line x1={p.x} y1={p.y} x2={q.x} y2={q.y} stroke="#cdbf9f" strokeWidth={w} />
          <line x1={p.x - w * 0.16} y1={p.y - w * 0.1} x2={q.x - w * 0.16} y2={q.y - w * 0.1} stroke="#efe6cf" strokeWidth={w * 0.36} />
          <circle cx={q.x} cy={q.y} r={w * 0.3} fill="#8d7f63" />
        </g>
      ),
    };
  });
  const h = at(rig.head);
  const w = at(mark);
  const r = 0.115 * h.s;
  out.push({
    z: h.z,
    el: (
      <g key="mh">
        <ellipse cx={h.x} cy={h.y} rx={r * 0.86} ry={r} fill="#cdbf9f" stroke="#4c4438" strokeWidth="1" />
        <ellipse cx={h.x - r * 0.25} cy={h.y - r * 0.3} rx={r * 0.35} ry={r * 0.42} fill="#f3ebd6" />
      </g>
    ),
  });
  if (shoots) {
    // La pistola: del puño a la boca del cañón
    const [mx, my, mz] = mark;
    const back = at([mx, my, mz - 0.25]);
    const grip = at([mx, my - 0.12, mz - 0.25]);
    const t = 0.05 * back.s;
    out.push({
      z: (w.z + back.z) / 2 - 0.05,
      el: (
        <g key="gun" strokeLinecap="round" fill="none">
          <path d={`M${w.x},${w.y} L${back.x},${back.y} L${grip.x},${grip.y}`} stroke="#d9dee4" strokeWidth={t + 1.8} strokeLinejoin="round" />
          <path d={`M${w.x},${w.y} L${back.x},${back.y} L${grip.x},${grip.y}`} stroke="#1c2127" strokeWidth={t} strokeLinejoin="round" />
        </g>
      ),
    });
    out.push({ z: Math.min(w.z, h.z) - 0.2, el: <g key="mz" className="r3-muzzle"><circle cx={w.x} cy={w.y} r={Math.max(4, 0.06 * w.s)} /></g> });
    return out;
  }
  out.push({
    z: Math.min(w.z, h.z) - 0.2,
    el: (
      <g key="mw" className="r3-wound">
        <circle cx={w.x} cy={w.y} r={0.075 * w.s} />
        <circle cx={w.x} cy={w.y} r={0.026 * w.s} className="dot" />
      </g>
    ),
  });
  return out;
}

/** Contorno de un cuerpo tendido (m, a lo largo de x: cabeza en −0,56 y pies en 1,05), para la tiza del suelo. */
const CHALK: [number, number][] = [
  [-0.68, 0], [-0.65, -0.09], [-0.56, -0.12], [-0.46, -0.08], [-0.4, -0.18], [-0.28, -0.26], [-0.36, -0.44], [-0.5, -0.58], [-0.44, -0.64], [-0.27, -0.52], [-0.14, -0.3], [0.02, -0.2], [0.24, -0.19], [0.62, -0.26], [0.98, -0.3], [1.06, -0.24], [0.98, -0.18], [0.62, -0.12], [0.34, -0.02], [0.64, 0.08], [1.0, 0.1], [1.07, 0.18], [0.98, 0.23], [0.6, 0.2], [0.2, 0.2], [0.02, 0.2], [0.1, 0.36], [0.28, 0.46], [0.22, 0.53], [0.02, 0.45], [-0.14, 0.27], [-0.3, 0.24], [-0.42, 0.14], [-0.47, 0.08], [-0.57, 0.12], [-0.66, 0.08],
];

// ---------------------------------------------------------------- La sala

export function Room3({
  spec,
  layout,
  label,
  under,
  solids,
  over,
  grab,
  yaw0 = 0.55,
  focus,
  children,
  ...data
}: {
  spec: DioramaSpec;
  layout?: RoomLayout;
  label: string;
  /** Pegado al suelo o a las paredes, debajo de los muebles. */
  under?: (cam: Cam) => ReactNode;
  /** Con volumen: se ordenan con los muebles por profundidad. */
  solids?: (cam: Cam) => Solid[];
  /** Encima de todo. */
  over?: (cam: Cam) => ReactNode;
  /** Algo que se arrastra por el suelo: se agarra lo que lleve data-grab. */
  grab?: { y: number; at: { x: number; z: number }; onMove: (p: { x: number; z: number }) => void; onEnd?: () => void };
  yaw0?: number;
  focus?: Focus;
  children?: ReactNode;
} & { [k: `data-${string}`]: string | number | undefined }) {
  const { lang } = useT();
  const X = ROOM3[lang];
  const L = useMemo(() => layout ?? roomLayout(spec), [layout, spec]);
  const [yaw, setYaw] = useState(yaw0);
  const [top, setTop] = useState(false);
  const k = L.size / 3.6;
  const cam = useMemo(() => camera(yaw, top ? 1.5 : 0.52, k * (top ? 1.02 : 1), focus), [yaw, top, k, focus]);
  const svg = useRef<SVGSVGElement>(null);
  const drag = useRef<{ mode: 'turn' | 'grab'; x: number; yaw: number; from?: { x: number; z: number }; at?: { x: number; z: number } } | null>(null);
  const h = L.half;
  const i = h - WALL_T;

  const local = (e: RPointerEvent) => svgPoint(svg.current!, e);
  const down = (e: RPointerEvent) => {
    e.preventDefault();
    svg.current!.setPointerCapture(e.pointerId);
    const q = local(e);
    const on = grab && (e.target as Element).closest('[data-grab]');
    drag.current = on ? { mode: 'grab', x: q.x, yaw, from: cam.floor(q.x, q.y, grab.y), at: grab.at } : { mode: 'turn', x: q.x, yaw };
  };
  const move = (e: RPointerEvent) => {
    const g = drag.current;
    if (!g) return;
    const q = local(e);
    if (g.mode === 'turn') return setYaw(g.yaw - (q.x - g.x) * 0.011);
    const p = cam.floor(q.x, q.y, grab!.y);
    const lim = i - 0.12;
    const cl = (v: number) => Math.max(-lim, Math.min(lim, v));
    grab!.onMove({ x: cl(g.at!.x + p.x - g.from!.x), z: cl(g.at!.z + p.z - g.from!.z) });
  };
  const up = () => {
    if (drag.current?.mode === 'grab') grab?.onEnd?.();
    drag.current = null;
  };
  const key = (e: KeyboardEvent) => {
    const d = e.key === 'ArrowLeft' ? -1 : e.key === 'ArrowRight' ? 1 : 0;
    const v = e.key === 'ArrowUp' ? -1 : e.key === 'ArrowDown' ? 1 : 0;
    if (!d && !v) return;
    e.preventDefault();
    if (e.shiftKey && grab) grab.onMove({ x: grab.at.x + d * 0.1, z: grab.at.z + v * 0.1 });
    else setYaw((y) => y + d * 0.2);
  };

  const quad = (a: [number, number, number][]) => pts(a.map((p) => cam.p(...p)));
  const [floorC, wallC, side = shade(wallC, 0.8)] = spec.palette;
  const cz = cam.p(0, 0.6, 0).z;
  const faces = (x: number, z: number) => cam.p(x, 0.6, z).z > cz; // pared al fondo: se ve por dentro
  const wall = (pts4: [number, number, number][], color: string, id: string) => (
    <g key={id}>
      <polygon points={quad(pts4)} fill={color} />
      <polygon points={quad(pts4.map(([x, y, z]) => [x, Math.min(y, 0.12), z] as [number, number, number]))} fill="#0003" />
    </g>
  );
  const H = L.wallH * 0.86;
  const list: Solid[] = [
    ...L.props.flatMap((p, n) => furniture(p).flatMap((b, m) => boxFaces(cam, p, b, `p${n}-${m}`))),
    ...(solids?.(cam) ?? []),
  ].sort((a, b) => b.z - a.z);
  const step = 0.45;
  const lines = Array.from({ length: Math.floor((2 * i) / step) }, (_, n) => -i + (n + 1) * step).filter((v) => v < i);

  return (
    <div className="r3" {...data}>
      <svg
        ref={svg}
        viewBox={`0 0 ${VIEW.w} ${VIEW.h}`}
        role="group"
        aria-label={label}
        tabIndex={0}
        data-yaw={yaw.toFixed(3)}
        data-top={top ? 1 : 0}
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={up}
        onPointerCancel={up}
        onKeyDown={key}
      >
        <polygon points={quad([[-h, -0.07, -h], [h, -0.07, -h], [h, -0.07, h], [-h, -0.07, h]])} fill="#0009" />
        {faces(0, -h) && wall([[-i, 0, -i], [i, 0, -i], [i, H, -i], [-i, H, -i]], wallC, 'back')}
        {faces(-h, 0) && wall([[-i, 0, i], [-i, 0, -i], [-i, H, -i], [-i, H, i]], side, 'left')}
        {spec.kind === 'elevator' && faces(h, 0) && wall([[i, 0, -i], [i, 0, i], [i, H, i], [i, H, -i]], side, 'right')}
        <polygon points={quad([[-i, 0, -i], [i, 0, -i], [i, 0, i], [-i, 0, i]])} fill={floorC} />
        <g stroke="#0000002e" strokeWidth="0.8">
          {lines.map((v) => {
            const a = cam.p(v, 0, -i);
            const b = cam.p(v, 0, i);
            return <line key={v} x1={a.x} y1={a.y} x2={b.x} y2={b.y} />;
          })}
          {lines.map((v) => {
            const a = cam.p(-i, 0, v);
            const b = cam.p(i, 0, v);
            return <line key={`z${v}`} x1={a.x} y1={a.y} x2={b.x} y2={b.y} strokeOpacity="0.5" />;
          })}
        </g>
        {/* Sombras de los muebles y la silueta de tiza */}
        {L.props.map((p, n) => (
          <polygon key={n} points={quad([[p.rect[0] - 0.03, 0, p.rect[2] - 0.03], [p.rect[1] + 0.07, 0, p.rect[2] - 0.03], [p.rect[1] + 0.07, 0, p.rect[3] + 0.07], [p.rect[0] - 0.03, 0, p.rect[3] + 0.07]])} fill="#0004" />
        ))}
        <polygon
          points={pts(CHALK.map(([lx, lz]) => bodyPoint(L.body, lx, lz)).map((g) => cam.p(g.x, 0, g.z)))}
          className="r3-chalk"
        />
        {under?.(cam)}
        {list.map((s) => s.el)}
        {over?.(cam)}
      </svg>
      <button type="button" className={`r3-top ${top ? 'on' : ''}`} data-act="room-top" aria-pressed={top} onClick={() => setTop((v) => !v)}>
        {top ? X.front : X.top}
      </button>
      <span className="r3-hint" aria-hidden="true">
        {X.turn}
      </span>
      {children}
    </div>
  );
}
