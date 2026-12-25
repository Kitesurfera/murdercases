// Fase 52: la base común de los lugares al aire libre. En vez de cuatro paredes, lo que haya detrás y a la izquierda
// (una fachada, una arcada, un muro) y, alrededor de todo, un cielo pintado en redondo, como en los dioramas de los
// museos: solo se ve por dentro, así que desde fuera nunca tapa la escena.
import * as THREE from 'three';
import { rng } from '../../game/rng';
import { canvasTex, cyl, type Kit, Parts, rb } from '../furniture';
import { asFloor, backBusy, type Hole, type LightSpec, marked, type PlaceCtx, type PlaceOut, slot, spot } from './common';

const PI = Math.PI;
export const ZI = -1.7;

export type Ctx2 = CanvasRenderingContext2D;
/** Lienzo del cielo en redondo, en metros: `s` es el recorrido (izquierda, fondo, derecha y delante) e `y`, la altura. */
export interface Pano {
  c: Ctx2;
  W: number;
  H: number;
  /** Largo total y dónde empieza y acaba lo que se ve desde fuera (la izquierda y el fondo). */
  len: number;
  back: number;
  seen: number;
  X(s: number): number;
  Y(y: number): number;
  /** Píxeles por metro. */
  k: number;
  r: ReturnType<typeof rng>;
}
export interface PanoSpec {
  box: [number, number, number, number];
  y0: number;
  y1: number;
  draw(p: Pano): void;
  /** Cuánto brilla (de noche, poco). */
  glow?: number;
  /** El color de arriba, para el techo del cielo. */
  zenith: string;
  seed?: number;
  /** Radio de las esquinas. */
  r?: number;
}

/** Cielo pintado en redondo, con las esquinas curvas. */
export function pano(kit: Kit, o: PanoSpec) {
  const [x0, x1, z0, z1] = o.box;
  const R = o.r ?? 0.9;
  // Recorrido: de la esquina de delante a la izquierda, hacia el fondo, y vuelta
  const pts: [number, number][] = [];
  const arc = (cx: number, cz: number, a0: number) => {
    for (let i = 0; i <= 8; i++) {
      const a = a0 + (i / 8) * (PI / 2);
      pts.push([cx + Math.cos(a) * R, cz + Math.sin(a) * R]);
    }
  };
  arc(x0 + R, z0 + R, PI);
  const back = pts.length;
  arc(x1 - R, z0 + R, -PI / 2);
  arc(x1 - R, z1 - R, 0);
  arc(x0 + R, z1 - R, PI / 2);
  // Empieza en la izquierda, delante
  const start = pts[pts.length - 1];
  const loop = [start, ...pts];
  const acc = [0];
  for (let i = 1; i < loop.length; i++) acc.push(acc[i - 1] + Math.hypot(loop[i][0] - loop[i - 1][0], loop[i][1] - loop[i - 1][1]));
  const len = acc[acc.length - 1];
  const HH = o.y1 - o.y0;
  const W = 4096;
  const k = W / len;
  const H = Math.round(HH * k);
  const map = canvasTex(W, H, (c) => o.draw({ c, W, H, len, back: acc[5], seen: acc[back + 5], X: (s) => s * k, Y: (y) => (o.y1 - y) * k, k, r: rng(o.seed ?? 5) }));
  const pos: number[] = [];
  const uv: number[] = [];
  for (let i = 1; i < loop.length; i++) {
    const [ax, az] = loop[i - 1];
    const [bx, bz] = loop[i];
    const [ua, ub] = [acc[i - 1] / len, acc[i] / len];
    // Miran hacia dentro
    pos.push(ax, o.y0, az, bx, o.y0, bz, bx, o.y1, bz, ax, o.y0, az, bx, o.y1, bz, ax, o.y1, az);
    uv.push(ua, 0, ub, 0, ub, 1, ua, 0, ub, 1, ua, 1);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.computeVertexNormals();
  const m = kit.mat('ya:cielo', () => new THREE.MeshStandardMaterial({ color: '#000000', map, emissive: '#ffffff', emissiveMap: map, emissiveIntensity: o.glow ?? 0.9, roughness: 1 }));
  m.userData.glow = true;
  const g = new THREE.Group();
  g.name = 'cielo';
  g.add(new THREE.Mesh(geo, m));
  const lid = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0, z1 - z0), kit.mat('ya:cenit', () => new THREE.MeshStandardMaterial({ color: '#000000', emissive: o.zenith, emissiveIntensity: o.glow ?? 0.9, roughness: 1 })));
  lid.material.userData.glow = true;
  lid.rotation.x = PI / 2;
  lid.position.set((x0 + x1) / 2, o.y1, (z0 + z1) / 2);
  g.add(lid);
  g.traverse((q) => (q.userData.noShadow = true));
  return g;
}

// ——— Pinceles del cielo ———
export function skyFill({ c, W, H, Y }: Pano, stops: [number, string][]) {
  const g = c.createLinearGradient(0, 0, 0, H);
  for (const [y, col] of stops) g.addColorStop(Math.max(0, Math.min(1, Y(y) / H)), col);
  c.fillStyle = g;
  c.fillRect(0, 0, W, H);
}
export function stars({ c, W, Y, r }: Pano, n: number, from: number) {
  for (let i = 0; i < n; i++) {
    c.fillStyle = `rgba(255,250,235,${0.25 + r.next() * 0.7})`;
    c.beginPath();
    c.arc(r.next() * W, r.next() * Y(from), 0.7 + r.next() ** 3 * 2, 0, PI * 2);
    c.fill();
  }
}
export function halo({ c }: Pano, x: number, y: number, R: number, col: string, a: number) {
  const g = c.createRadialGradient(x, y, 0, x, y, R);
  g.addColorStop(0, `rgba(${col},${a})`);
  g.addColorStop(1, `rgba(${col},0)`);
  c.fillStyle = g;
  c.fillRect(x - R, y - R, R * 2, R * 2);
}
export function moon(p: Pano, s: number, y: number, rad: number) {
  const { c, X, Y, k } = p;
  halo(p, X(s), Y(y), rad * k * 6, '200,215,255', 0.4);
  c.fillStyle = '#f4f1e2';
  c.beginPath();
  c.arc(X(s), Y(y), rad * k, 0, PI * 2);
  c.fill();
  c.fillStyle = 'rgba(150,150,150,0.35)';
  for (const [a, b, q] of [[-0.3, -0.2, 0.25], [0.25, 0.1, 0.32], [-0.1, 0.4, 0.18]]) {
    c.beginPath();
    c.arc(X(s) + a * rad * k, Y(y) + b * rad * k, q * rad * k, 0, PI * 2);
    c.fill();
  }
}
/** Nubes en jirones: `col` como «r,g,b». */
export function clouds({ c, W, Y, r, k }: Pano, n: number, y0: number, y1: number, col: string, a: number, big = 1) {
  for (let i = 0; i < n; i++) {
    const x = r.next() * W;
    const y = Y(y0 + r.next() * (y1 - y0));
    for (let j = 0; j < 9; j++) {
      const R = (0.16 + r.next() * 0.3) * k * big;
      const cx = x + (r.next() - 0.5) * k * 1.8 * big;
      const cy = y + (r.next() - 0.5) * k * 0.16 * big;
      const g = c.createRadialGradient(cx, cy, 0, cx, cy, R);
      g.addColorStop(0, `rgba(${col},${a * (0.4 + r.next() * 0.6)})`);
      g.addColorStop(1, `rgba(${col},0)`);
      c.save();
      c.translate(cx, cy);
      c.scale(1.7, 0.55);
      c.translate(-cx, -cy);
      c.fillStyle = g;
      c.fillRect(cx - R, cy - R, R * 2, R * 2);
      c.restore();
    }
  }
}
/** Una loma o un horizonte: altura media, amplitud y color, hasta abajo. Cierra bien en la costura. */
export function ridge({ c, W, H, Y, k }: Pano, y: number, amp: number, col: string, seed: number) {
  c.fillStyle = col;
  c.beginPath();
  c.moveTo(0, H);
  for (let x = 0; x <= W; x += 6) {
    const t = (x / W) * PI * 2;
    c.lineTo(x, Y(y) - k * amp * (0.5 * Math.sin(t * 3 + seed) + 0.3 * Math.sin(t * 7 + seed * 2) + 0.14 * Math.sin(t * 17 + seed * 3) + 0.05 * Math.sin(t * 53 + seed)));
  }
  c.lineTo(W, H);
  c.closePath();
  c.fill();
}
/** Una casa con sus ventanas encendidas (o no). `x`, `y` y tamaños en píxeles. */
export function house({ c, r }: Pano, x: number, y: number, w: number, h: number, o: { wall: string; lit?: string; p?: number; roof?: string; bal?: boolean; win?: number }) {
  c.fillStyle = o.wall;
  c.fillRect(x, y - h, w, h);
  if (o.roof) {
    c.fillStyle = o.roof;
    c.fillRect(x - w * 0.02, y - h - h * 0.02, w * 1.04, Math.max(2, h * 0.035));
  }
  const q = o.win ?? 16;
  const nx = Math.max(1, Math.floor(w / (q * 2)));
  const ny = Math.max(1, Math.floor(h / (q * 2.9)));
  for (let i = 0; i < nx; i++)
    for (let j = 0; j < ny; j++) {
      const on = r.next() < (o.p ?? 0.4);
      const wx = x + (w * (i + 0.5)) / nx - q / 2;
      const wy = y - h + (h * (j + 0.4)) / ny - q * 0.7;
      c.fillStyle = on ? (o.lit ?? '#ffc873') : 'rgba(8,10,18,0.55)';
      c.fillRect(wx, wy, q, q * 1.7);
      if (on) {
        c.fillStyle = 'rgba(255,200,120,0.14)';
        c.fillRect(wx - q * 0.4, wy - q * 0.4, q * 1.8, q * 2.5);
      }
      c.fillStyle = 'rgba(0,0,0,0.35)';
      c.fillRect(wx + q * 0.45, wy, q * 0.1, q * 1.7);
      if (o.bal) {
        c.fillStyle = 'rgba(10,10,14,0.8)';
        c.fillRect(wx - q * 0.4, wy + q * 1.05, q * 1.8, q * 0.08);
        for (let b = 0; b <= 8; b++) c.fillRect(wx - q * 0.4 + (q * 1.8 * b) / 8, wy + q * 1.05, q * 0.05, q * 0.75);
        c.fillRect(wx - q * 0.4, wy + q * 1.75, q * 1.8, q * 0.12);
      }
    }
}
/** Copas de árboles oscuras a lo largo de un tramo. */
export function trees({ c, X, Y, r, k }: Pano, s0: number, s1: number, y: number, h: number, col: string, n: number, pine = false) {
  c.fillStyle = col;
  for (let i = 0; i < n; i++) {
    const x = X(s0 + r.next() * (s1 - s0));
    const hh = h * k * (0.6 + r.next() * 0.6);
    const y0 = Y(y);
    if (pine) {
      for (let j = 0; j < 6; j++) {
        const t = j / 6;
        c.beginPath();
        c.moveTo(x, y0 - hh);
        c.lineTo(x + hh * 0.24 * (1 - t * 0.7), y0 - hh * t);
        c.lineTo(x - hh * 0.24 * (1 - t * 0.7), y0 - hh * t);
        c.closePath();
        c.fill();
      }
    } else {
      c.fillRect(x - hh * 0.03, y0 - hh * 0.6, hh * 0.06, hh * 0.6);
      for (let j = 0; j < 9; j++) {
        c.beginPath();
        c.arc(x + (r.next() - 0.5) * hh * 0.5, y0 - hh * (0.5 + r.next() * 0.45), hh * (0.12 + r.next() * 0.1), 0, PI * 2);
        c.fill();
      }
    }
  }
}

// ——— Piezas ———
/** Una guirnalda de bombillas colgada entre dos puntos. */
export function festoon(P: Parts, wire: THREE.Material, bulbs: THREE.Material[], a: [number, number, number], b: [number, number, number], n: number, sag: number, R = 0.028) {
  const at = (t: number): [number, number, number] => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - 4 * sag * t * (1 - t), a[2] + (b[2] - a[2]) * t];
  const curve = new THREE.CatmullRomCurve3(Array.from({ length: 13 }, (_, i) => new THREE.Vector3(...at(i / 12))));
  P.add(new THREE.TubeGeometry(curve, 30, 0.006, 5), wire);
  for (let i = 0; i < n; i++) {
    const [x, y, z] = at((i + 0.5) / n);
    P.add(cyl(0.009, 0.012, 0.03, 8), wire, x, y - 0.02, z);
    P.add(new THREE.SphereGeometry(R, 12, 9), bulbs[i % bulbs.length], x, y - 0.035 - R, z);
  }
}
/** Banderines de tela colgados entre dos puntos. */
export function bunting(kit: Kit, P: Parts, colors: string[], a: [number, number, number], b: [number, number, number], n: number, sag: number, size = 0.2) {
  const at = (t: number): [number, number, number] => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - 4 * sag * t * (1 - t), a[2] + (b[2] - a[2]) * t];
  const curve = new THREE.CatmullRomCurve3(Array.from({ length: 13 }, (_, i) => new THREE.Vector3(...at(i / 12))));
  P.add(new THREE.TubeGeometry(curve, 30, 0.005, 5), kit.plain('#d8cfb8', 0.9));
  const ry = -Math.atan2(b[2] - a[2], b[0] - a[0]);
  for (let i = 0; i < n; i++) {
    const [x, y, z] = at((i + 0.5) / n);
    const g = new THREE.BufferGeometry();
    const w = size * 0.4;
    const flap = Math.sin(i * 1.9) * 0.03;
    g.setAttribute('position', new THREE.Float32BufferAttribute([-w, 0, 0, 0, -size, flap, w, 0, 0], 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 1, 0.5, 0, 1, 1], 2));
    g.computeVertexNormals();
    const c = colors[i % colors.length];
    P.add(g, kit.mat(`ya:banderin:${c}`, () => new THREE.MeshStandardMaterial({ color: c, roughness: 0.9, side: THREE.DoubleSide })), x, y, z, [0, ry, 0]);
  }
}
/** Mata o copa: bola de hojas irregular. */
export function bush(P: Parts, m: THREE.Material, x: number, y: number, z: number, R: number, seed: number, sy = 1) {
  const r = rng(seed);
  const g = new THREE.IcosahedronGeometry(R, 4);
  const p = g.attributes.position;
  const [a, b, c] = [r.next() * 9, r.next() * 9, r.next() * 9];
  for (let i = 0; i < p.count; i++) {
    const [px, py, pz] = [p.getX(i) / R, p.getY(i) / R, p.getZ(i) / R];
    const w = 1 + 0.1 * Math.sin(px * 7 + a) * Math.sin(py * 6 + b) + 0.09 * Math.sin(pz * 9 + c) + 0.07 * Math.sin(px * 23 + a) * Math.sin(pz * 21 + b) * Math.sin(py * 19 + c);
    p.setXYZ(i, px * R * w, py * R * w * sy, pz * R * w);
  }
  g.computeVertexNormals();
  P.add(g, m, x, y, z);
}
/** Hojas: verde moteado, para que las copas no parezcan de plástico. */
export const leaves = (kit: Kit, color: string) =>
  kit.mat(`ya:hojas:${color}`, () => {
    const map = canvasTex(256, 256, (c) => {
      c.fillStyle = '#7c7c7c';
      c.fillRect(0, 0, 256, 256);
      const r = rng(9);
      for (let i = 0; i < 1500; i++) {
        const v = Math.floor(70 + r.next() * 185);
        c.fillStyle = `rgb(${v},${v},${Math.floor(v * 0.85)})`;
        c.beginPath();
        c.ellipse(r.next() * 256, r.next() * 256, 3 + r.next() * 6, 1.5 + r.next() * 2.5, r.next() * PI, 0, PI * 2);
        c.fill();
      }
    });
    map.wrapS = map.wrapT = THREE.RepeatWrapping;
    const m = new THREE.MeshStandardMaterial({ map, color, roughness: 0.9 });
    m.userData.tile = 0.5;
    return m;
  });
/** Roca: bola machacada, con foto de piedra. */
export function boulder(P: Parts, m: THREE.Material, x: number, y: number, z: number, R: number, seed: number, sy = 0.7) {
  const r = rng(seed);
  const g = new THREE.IcosahedronGeometry(R, 3);
  const p = g.attributes.position;
  const cuts = Array.from({ length: 9 }, () => new THREE.Vector3(r.next() - 0.5, r.next() - 0.5, r.next() - 0.5).normalize().multiplyScalar(0.72 + r.next() * 0.2));
  const v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.set(p.getX(i), p.getY(i), p.getZ(i)).divideScalar(R);
    for (const q of cuts) {
      const d = q.length();
      const t = v.dot(q) / d;
      if (t > d) v.addScaledVector(q, (d - t) / d);
    }
    p.setXYZ(i, v.x * R, v.y * R * sy, v.z * R);
  }
  g.computeVertexNormals();
  P.add(g, m, x, y, z, [0, r.next() * 6, 0]);
}
/** Vela encendida. */
export function candle(P: Parts, wax: THREE.Material, flame: THREE.Material, x: number, y: number, z: number, h = 0.1, r = 0.018) {
  P.add(cyl(r, r * 1.08, h, 12), wax, x, y + h / 2, z);
  P.add(new THREE.SphereGeometry(r * 0.55, 8, 7).scale(0.8, 2, 0.8), flame, x, y + h + r * 0.95, z);
}
/** Barandilla de barrotes entre dos puntos. */
export function rail(P: Parts, m: THREE.Material, a: [number, number], b: [number, number], o: { h: number; bars: number; r?: number; y0?: number; mid?: number[]; post?: number }) {
  const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const ry = -Math.atan2(b[1] - a[1], b[0] - a[0]);
  const [cx, cz] = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  const y0 = o.y0 ?? 0;
  const R = o.r ?? 0.018;
  P.add(cyl(R, R, len, 12), m, cx, y0 + o.h, cz, [0, ry, PI / 2]);
  for (const y of o.mid ?? [0.08]) P.add(cyl(R * 0.6, R * 0.6, len, 8), m, cx, y0 + y, cz, [0, ry, PI / 2]);
  const n = Math.max(1, Math.round(len / o.bars));
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    P.add(cyl(R * 0.5, R * 0.5, o.h, 7), m, a[0] + (b[0] - a[0]) * t, y0 + o.h / 2, a[1] + (b[1] - a[1]) * t);
  }
  if (o.post) {
    const k = Math.max(1, Math.round(len / o.post));
    for (let i = 0; i <= k; i++) P.add(rb(R * 2.4, o.h + 0.06, R * 2.4, 0.005), m, a[0] + ((b[0] - a[0]) * i) / k, y0 + (o.h + 0.06) / 2, a[1] + ((b[1] - a[1]) * i) / k);
  }
}

// ——— El recinto ———
export interface Yard {
  kit: Kit;
  /** Lo de alrededor: grupo y piezas. */
  g: THREE.Group;
  P: Parts;
  /** Lo del cuadrado de la escena (va también a la RA). */
  S: Parts;
  shell: THREE.Group;
  extra: THREE.Object3D[];
  lights: LightSpec[];
  px: number;
  flatL: boolean;
  flatB: boolean;
  floor(m: THREE.Material): THREE.Material;
  done(o: Pick<PlaceOut, 'bounds'> & Partial<PlaceOut>): PlaceOut;
}
export function yard(ctx: PlaceCtx, o: { plateY?: number; win?: Hole | null; busy?: [number, number][]; sky: PanoSpec }): Yard {
  const { kit, L } = ctx;
  const plateY = o.plateY ?? 1.5;
  const busy = backBusy(ctx, null, plateY);
  busy.push(...(o.busy ?? []));
  const px = slot(busy, -1.68, 1.72, 0.46, L.plateX ?? 0) ?? 0;
  const g = new THREE.Group();
  const P = new Parts();
  const S = new Parts();
  const shell = new THREE.Group();
  shell.name = 'paredes';
  const extra: THREE.Object3D[] = [];
  const lights: LightSpec[] = [];
  return {
    kit, g, P, S, shell, extra, lights, px,
    flatB: marked(ctx, 'back'),
    flatL: marked(ctx, 'left'),
    floor: asFloor,
    done(more) {
      shell.add(S.build('estancia'));
      g.add(P.build('alrededores'));
      g.add(pano(kit, o.sky));
      return {
        shell,
        extra,
        around: g,
        door: { x: 0, z: 1.8, nx: 0, nz: -1, leaf: false },
        sounds: { door: [2.4, 1.2, 1.9], window: [0, 1.5, -2.2] },
        plate: [px, plateY],
        tape: -1.83,
        lamp: spot('#dfe6ff', 105, [2.4, 6.4, 5.0], [1.1, 0, 0], 50, 0.85, { shadow: true }),
        lights,
        env: 0.34,
        open: true,
        view: { theta: 33, phi: 61, r: 11, target: [1.5, 0.3, 0.4], fit: 4.5 },
        ...more,
      };
    },
  };
}
