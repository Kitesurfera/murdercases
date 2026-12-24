// Fase 52: el coche cama. El compartimento del crimen, con su litera, su mesita y su ventanilla (por la que se ve la
// hora del crimen); alrededor, el compartimento vecino, el pasillo, los bogies y la vía.
import * as THREE from 'three';
import { bx, canvasTex, cyl, type Kit, Parts, rb } from '../furniture';
import { rng } from '../../game/rng';
import type { PlacedProp } from '../../game/roomLayout';
import { windowTexture } from '../windowView';
import { bottle, bulb, face, glow, type LightSpec, marked, photo, type PlaceCtx, type PlaceMaker, type PlaceOut, put, shade, slot, spot, under, wineGlass } from './common';

const H = 2.2;
const T = 0.1;
/** Cara de dentro de la pared del fondo: a su altura van las balas, los rastros y la ventana rota. */
const ZI = -1.7;

interface Hole {
  u: number;
  w: number;
  y0: number;
  h: number;
}
const WIN = { y0: 0.98, h: 0.92, w: 1.5 };

/** Cada línea, con sus colores y el cartel de su destino. */
const LINES: Record<string, { livery: string; wool: string; blind: string; floor: string; title: string; sub: string; scene: 'hills' | 'canal' | 'domes' }> = {
  galicia: { livery: '#101c38', wool: '#7d2230', blind: '#8a2432', floor: '#663c3c', title: 'GALICIA', sub: 'por ferrocarril', scene: 'hills' },
  venezia: { livery: '#0f2f2a', wool: '#274f4a', blind: '#2f5f55', floor: '#3f5550', title: 'VENEZIA', sub: 'in treno di notte', scene: 'canal' },
  istanbul: { livery: '#3a1119', wool: '#6b2a1e', blind: '#a0642a', floor: '#5b4636', title: 'İSTANBUL', sub: 'Europa Express', scene: 'domes' },
  express: { livery: '#1a2238', wool: '#2c3f70', blind: '#33497c', floor: '#3b4664', title: 'EXPRESO', sub: 'de medianoche', scene: 'hills' },
};
const lineOf = (c: PlaceCtx) => LINES[c.v] ?? LINES.express;
const rosewood = (kit: Kit) => photo(kit, 'rosewood', '#ffffff', { roughness: 0.32 });

/** Pared exterior con ventanas: friso de palisandro, moldura de latón y paneles lacados arriba, y el techo que se curva. */
function sideWall(ctx: PlaceCtx, P: Parts, x0: number, x1: number, wins: Hole[], pane: boolean, quiet = false) {
  const { kit } = ctx;
  const line = lineOf(ctx);
  const wood = rosewood(kit);
  const cream = kit.plain('#eadfc6', 0.38);
  const brass = kit.plain('#c99a42', 0.25, 1);
  const zi = ZI;
  // Con balas bajas en esta pared, el friso va a ras (los orificios se ven) y sin cuarterones encima.
  const low = quiet && ctx.holes.some((h) => h.wall === 'back' && h.y < 0.98);
  const run = (y0: number, y1: number, m: THREE.Material, z: number, d: number) => {
    let a = x0;
    for (const w of wins.filter((q) => q.y0 < y1 - 1e-4 && q.y0 + q.h > y0 + 1e-4)) {
      if (w.u - w.w / 2 > a) P.add(bx(w.u - w.w / 2 - a, y1 - y0, d), m, (a + w.u - w.w / 2) / 2, (y0 + y1) / 2, z);
      a = w.u + w.w / 2;
      // Por debajo y por encima del hueco, si no llega de lado a lado
      if (w.y0 > y0 + 1e-4) P.add(bx(w.w, w.y0 - y0, d), m, w.u, (y0 + w.y0) / 2, z);
      if (w.y0 + w.h < y1 - 1e-4) P.add(bx(w.w, y1 - w.y0 - w.h, d), m, w.u, (y1 + w.y0 + w.h) / 2, z);
    }
    if (x1 > a) P.add(bx(x1 - a, y1 - y0, d), m, (a + x1) / 2, (y0 + y1) / 2, z);
  };
  const zc = -1.8 + T / 2;
  run(0, H, cream, zc, T);
  // Chapa de fuera, con filetes dorados
  const livery = kit.plain(line.livery, 0.22, 0.45);
  run(-0.25, H + 0.02, livery, -1.81, 0.02);
  for (const y of [0.3, 0.86, 2.05]) run(y, y + 0.025, brass, -1.822, 0.006);
  // Friso con cuarterones
  run(0, 0.9, wood, low ? zi - 0.004 : zi + 0.012, low ? 0.012 : 0.024);
  run(0, 0.1, kit.plain('#2a1712', 0.5), zi + 0.03, 0.014);
  if (!low) run(0.9, 0.93, brass, zi + 0.02, 0.04);
  for (let x = x0 + 0.1; x + 0.6 < x1 && !low; x += 0.72) {
    P.add(rb(0.6, 0.6, 0.014, 0.006), wood, x + 0.3, 0.5, zi + 0.03);
    for (const [w, h, dx, dy] of [
      [0.52, 0.006, 0, 0.26],
      [0.52, 0.006, 0, -0.26],
      [0.006, 0.52, 0.26, 0],
      [0.006, 0.52, -0.26, 0],
    ])
      P.add(bx(w, h, 0.004), brass, x + 0.3 + dx, 0.5 + dy, zi + 0.038);
  }
  // Pilastras entre ventanas
  if (pane && !(quiet && marked(ctx, 'back'))) for (const w of wins) for (const s of [-1, 1]) P.add(rb(0.09, H - 0.93, 0.03, 0.01), wood, w.u + s * (w.w / 2 + 0.12), (H + 0.93) / 2, zi + 0.014, undefined, true);
  run(H - 0.1, H, wood, zi + 0.02, 0.04);
  run(H - 0.115, H - 0.1, brass, zi + 0.025, 0.05);
  // Bóveda del techo: arranca de la pared y se curva hacia dentro
  const R = 0.95;
  const seg = 14;
  const span = 1.12;
  for (let i = 0; i < seg; i++) {
    const a = ((i + 0.5) / seg) * span;
    const len = (R * span) / seg + 0.004;
    const y = H + Math.sin(a) * R;
    const z = -1.75 + (1 - Math.cos(a)) * R;
    P.add(bx(x1 - x0, len, 0.03), cream, (x0 + x1) / 2, y, z, [Math.PI / 2 - (Math.PI / 2 - a), 0, 0]);
    P.add(bx(x1 - x0, len, 0.02), livery, (x0 + x1) / 2, y + Math.sin(a) * 0.03, z - Math.cos(a) * 0.03, [a, 0, 0]);
  }
  for (let x = x0 + 0.05; x <= x1; x += 1.2)
    for (let i = 0; i < seg; i++) {
      const a = ((i + 0.5) / seg) * span;
      P.add(bx(0.05, (R * span) / seg + 0.006, 0.02), wood, x, H + Math.sin(a) * (R - 0.025), -1.75 + (1 - Math.cos(a)) * R + Math.cos(a) * 0.025, [a, 0, 0]);
    }
  // Ventanas: marco de latón, cristal con la noche y estor a medio bajar
  const g = new THREE.Group();
  for (const { u: w, y0, h, w: W } of pane ? wins : []) {
    const F = new Parts();
    for (const s of [-1, 1]) {
      F.add(rb(0.05, h + 0.1, 0.05, 0.015), brass, w + s * (W / 2), y0 + h / 2, zi + 0.01);
      F.add(rb(W + 0.1, 0.05, 0.05, 0.015), brass, w, y0 + h / 2 + (s * h) / 2, zi + 0.01);
    }
    F.add(bx(W, 0.02, 0.02), brass, w, y0 + h * 0.72, zi - 0.02);
    F.add(rb(W + 0.2, 0.03, 0.14, 0.01), wood, w, y0 - 0.03, zi + 0.06);
    const blind = kit.fabric(line.blind);
    F.add(bx(W - 0.08, 0.2, 0.008), blind, w, y0 + h - 0.12, zi + 0.0);
    F.add(cyl(0.012, 0.012, W - 0.06, 10), brass, w, y0 + h - 0.225, zi, [0, 0, Math.PI / 2]);
    F.add(cyl(0.006, 0.006, 0.1, 8), brass, w, y0 + h - 0.28, zi);
    g.add(F.build('marco'));
    const vt = windowTexture(ctx.sky, ctx.era, ctx.seed + Math.round(w * 10), W, h);
    const view = new THREE.Mesh(new THREE.PlaneGeometry(W, h), new THREE.MeshStandardMaterial({ map: vt, emissive: '#ffffff', emissiveMap: vt, emissiveIntensity: ctx.sky.glow, roughness: 0.12, metalness: 0.2 }));
    view.name = 'paisaje';
    view.userData.noShadow = true;
    view.position.set(w, y0 + h / 2, -1.77);
    g.add(view);
    // Cortinillas recogidas
    for (const s of [-1, 1]) {
      const C = new Parts();
      for (let i = 0; i < 6; i++) C.add(cyl(0.022, 0.026, h + 0.12, 10), blind, w + s * (W / 2 - 0.02 - i * 0.03), y0 + h / 2 - 0.02, zi + 0.045 + (i % 2) * 0.016);
      g.add(C.build('cortina'));
    }
  }
  g.name = 'ventana';
  return g;
}

/** Mampara entre compartimentos (a lo largo de z), entera o cortada a `h`. */
function partition(ctx: PlaceCtx, P: Parts, x: number, h: number, side: 1 | -1, th = 0.05, bare = false) {
  const { kit } = ctx;
  const wood = rosewood(kit);
  const cream = kit.plain('#eadfc6', 0.38);
  const brass = kit.plain('#c99a42', 0.25, 1);
  const z0 = -1.7;
  const z1 = 1.8;
  const L = z1 - z0;
  const zc = (z0 + z1) / 2;
  P.add(bx(th, h, L), h < 1 ? wood : cream, x, h / 2, zc);
  const low = bare && ctx.holes.some((q) => q.wall === 'left' && q.y < 0.98);
  for (const s of h < 1 ? [1, -1] : [side]) {
    const fx = x + s * (th / 2 + (low ? 0.0005 : 0.005));
    P.add(bx(low ? 0.002 : 0.012, Math.min(h, 0.9), L), wood, fx, Math.min(h, 0.9) / 2, zc);
    P.add(bx(0.014, 0.1, L), kit.plain('#2a1712', 0.5), fx + s * 0.004, 0.05, zc);
    if (h > 0.93 && !low) P.add(bx(0.03, 0.03, L), brass, fx + s * 0.006, 0.915, zc);
    for (let z = z0 + 0.1; z + 0.6 < z1 && !low; z += 0.72) {
      const ph = Math.min(0.6, h - 0.22);
      if (ph > 0.12) P.add(rb(0.014, ph, 0.6, 0.006), wood, fx + s * 0.01, 0.2 + ph / 2, z + 0.3);
    }
  }
  if (h > 2) {
    if (!bare) for (const z of [-1.0, 0.1, 1.2]) P.add(rb(0.03, h - 0.93, 0.09, 0.01), wood, x + side * (th / 2 + 0.01), (h + 0.93) / 2, z, undefined, true);
    P.add(bx(0.05, 0.1, L), wood, x + side * (th / 2 - 0.005), h - 0.05, zc);
  } else {
    // Canto del corte
    P.add(bx(0.056, 0.012, L), kit.plain('#d8b98a', 0.7), x, h + 0.004, zc);
  }
}

/** Litera: abajo la cama hecha y arriba la segunda, desplegada, con su red y la escalerilla. */
function berth(ctx: PlaceCtx, w: number, d: number, upper: boolean) {
  const { kit } = ctx;
  const P = new Parts();
  const wood = rosewood(kit);
  const brass = kit.plain('#c99a42', 0.25, 1);
  const sheet = kit.fabric('#f1ece0', 0.9);
  const wool = kit.fabric(lineOf(ctx).wool, 0.98);
  const navy = kit.fabric('#24345c', 0.98);
  P.add(bx(w, 0.32, d - 0.04), wood, 0, 0.16, 0);
  for (const x of [-0.48, 0.48]) {
    P.add(rb(0.88, 0.22, 0.012, 0.005), wood, x, 0.17, d / 2 - 0.016);
    P.add(rb(0.12, 0.018, 0.02, 0.006), brass, x, 0.22, d / 2 - 0.004);
  }
  P.add(rb(w - 0.04, 0.2, d - 0.04, 0.05, 3), sheet, 0, 0.42, 0);
  P.add(rb(w - 0.66, 0.06, d - 0.01, 0.028, 3), wool, 0.3, 0.52, 0.01);
  P.add(rb(w - 0.66, 0.2, 0.03, 0.012), wool, 0.3, 0.43, d / 2 - 0.004);
  P.add(rb(0.14, 0.064, d - 0.004, 0.028, 2), navy, 0.72, 0.522, 0.011);
  P.add(rb(0.26, 0.05, d - 0.02, 0.022, 2), sheet, -0.42, 0.535, 0.01);
  P.add(rb(0.4, 0.14, d - 0.3, 0.065, 3), kit.fabric('#faf7f0', 0.85), -w / 2 + 0.28, 0.58, 0, [0, 0, -0.12]);
  if (upper) {
    const y = 1.5;
    P.add(rb(w, 0.07, d - 0.24, 0.02), wood, 0, y, -0.12);
    P.add(rb(w, 0.16, 0.03, 0.01), wood, 0, y + 0.06, d / 2 - 0.245);
    P.add(bx(w - 0.1, 0.008, 0.006), brass, 0, y + 0.1, d / 2 - 0.228);
    P.add(rb(w - 0.06, 0.13, d - 0.32, 0.045, 3), sheet, 0, y + 0.09, -0.13);
    P.add(rb(w - 0.8, 0.05, d - 0.32, 0.022, 2), wool, 0.32, y + 0.16, -0.13);
    P.add(rb(0.38, 0.13, d - 0.5, 0.06, 3), kit.fabric('#faf7f0', 0.85), -w / 2 + 0.26, y + 0.2, -0.13);
    // Correas al techo y barandilla
    for (const x of [-w / 2 + 0.12, w / 2 - 0.12]) P.add(bx(0.035, 0.85, 0.005), kit.leather('#c49a72'), x, y + 0.45, d / 2 - 0.42, [-0.42, 0, 0]);
    P.add(cyl(0.011, 0.011, 1.0, 12), brass, -0.3, y + 0.32, d / 2 - 0.25, [0, 0, Math.PI / 2]);
    for (const x of [-0.8, 0.2]) P.add(cyl(0.011, 0.011, 0.22, 12), brass, x, y + 0.21, d / 2 - 0.25);
    // Escalerilla
    for (const s of [-1, 1]) P.add(cyl(0.014, 0.014, 1.56, 12), brass, w / 2 - 0.3 + s * 0.15, 0.78, d / 2 + 0.03, [-0.1, 0, 0]);
    for (let i = 0; i < 5; i++) P.add(rb(0.3, 0.02, 0.05, 0.006), wood, w / 2 - 0.3, 0.26 + i * 0.27, d / 2 + 0.08 - i * 0.027);
  }
  // Aplique de lectura
  P.add(cyl(0.03, 0.03, 0.015, 16), brass, -w / 2 + 0.3, 1.18, -d / 2 + 0.01, [Math.PI / 2, 0, 0]);
  P.add(cyl(0.006, 0.006, 0.1, 8), brass, -w / 2 + 0.3, 1.2, -d / 2 + 0.06, [1.2, 0, 0]);
  P.add(cyl(0.03, 0.05, 0.08, 18), glow(kit, '#ffd9a0', 1.4), -w / 2 + 0.3, 1.2, -d / 2 + 0.12);
  return P.build('litera');
}

/** Mesita plegable de la ventanilla, con su lámpara, y un taburete. */
function foldTable(ctx: PlaceCtx, w: number, d: number) {
  const { kit } = ctx;
  const P = new Parts();
  const wood = rosewood(kit);
  const brass = kit.plain('#c99a42', 0.25, 1);
  const y = 0.74;
  const td = d - 0.2;
  P.add(rb(w - 0.2, 0.035, td, 0.012), wood, 0, y, -d / 2 + td / 2);
  P.add(rb(w - 0.19, 0.012, td + 0.012, 0.005), brass, 0, y - 0.012, -d / 2 + td / 2);
  for (const s of [-1, 1]) {
    P.add(cyl(0.018, 0.018, y, 14), brass, s * (w / 2 - 0.22), y / 2, -d / 2 + td - 0.1);
    P.add(cyl(0.04, 0.05, 0.02, 18), brass, s * (w / 2 - 0.22), 0.01, -d / 2 + td - 0.1);
  }
  // Mantelito, lámpara de mesa y servicio
  P.add(bx(0.62, 0.004, td - 0.12), kit.fabric('#f4efe4', 0.9), 0.04, y + 0.02, -d / 2 + td / 2);
  P.add(cyl(0.055, 0.065, 0.02, 20), brass, -0.38, y + 0.028, -d / 2 + 0.16);
  P.add(cyl(0.009, 0.012, 0.2, 12), brass, -0.38, y + 0.12, -d / 2 + 0.16);
  P.add(new THREE.CylinderGeometry(0.055, 0.1, 0.12, 24, 1, true), kit.mat('pantalla', () => Object.assign(new THREE.MeshStandardMaterial({ color: '#f2b48a', emissive: '#ff9a55', emissiveIntensity: 0.9, side: THREE.DoubleSide, roughness: 0.9 }), { userData: { glow: true } })), -0.38, y + 0.26, -d / 2 + 0.16);
  const cup = kit.plain('#f7f4ec', 0.2);
  P.add(cyl(0.065, 0.045, 0.012, 24), cup, 0.12, y + 0.028, -d / 2 + 0.36);
  P.add(new THREE.CylinderGeometry(0.036, 0.024, 0.055, 20, 1, true), cup, 0.12, y + 0.06, -d / 2 + 0.36);
  P.add(cyl(0.033, 0.033, 0.002, 18), kit.plain('#2a150c', 0.2), 0.12, y + 0.078, -d / 2 + 0.36);
  const gl = kit.mat('vidrio', () => new THREE.MeshStandardMaterial({ color: '#dfeaf0', roughness: 0.05, transparent: true, opacity: 0.35, side: THREE.DoubleSide }));
  bottle(P, kit.plain('#143d24', 0.12, 0.1), kit.plain('#8a1a24', 0.35, 0.4), 0.38, y + 0.018, -d / 2 + 0.2);
  wineGlass(P, gl, 0.27, y + 0.02, -d / 2 + 0.28, kit.plain('#5a0f1c', 0.2));
  // Periódico doblado
  P.add(bx(0.24, 0.01, 0.17), kit.plain('#d9d2c0', 0.95), -0.14, y + 0.026, -d / 2 + 0.44, [0, 0.35, 0]);
  // Taburete tapizado
  P.add(rb(0.42, 0.1, 0.36, 0.045, 3), kit.fabric('#24345c', 0.95), 0.12, 0.45, d / 2 + 0.18, [0, 0.25, 0]);
  for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) P.add(cyl(0.014, 0.011, 0.41, 10), brass, 0.12 + a * 0.16, 0.2, d / 2 + 0.18 + b * 0.13);
  return P.build('mesita');
}

function suitcase(ctx: PlaceCtx, w: number, h: number, d: number, color: string) {
  const { kit } = ctx;
  const P = new Parts();
  const skin = kit.leather(color);
  const brass = kit.plain('#c99a42', 0.25, 1);
  P.add(rb(w, h, d, 0.025, 3), skin, 0, h / 2, 0);
  for (const s of [-1, 1]) {
    P.add(rb(0.035, h + 0.008, d + 0.008, 0.012), kit.leather('#6b4a35'), s * w * 0.28, h / 2, 0);
    P.add(rb(0.05, 0.035, 0.012, 0.004), brass, s * w * 0.28, h * 0.62, d / 2 + 0.006);
    for (const t of [-1, 1]) P.add(new THREE.SphereGeometry(0.028, 10, 8), kit.leather('#6b4a35'), (s * w) / 2 - s * 0.018, h / 2 + t * (h / 2 - 0.018), d / 2 - 0.018);
  }
  P.add(new THREE.TorusGeometry(0.055, 0.011, 8, 18, Math.PI), kit.leather('#6b4a35'), 0, h, 0);
  return P.build('maleta');
}

/** Cartel de viaje de los años treinta, con el destino de la línea. */
function poster(line: (typeof LINES)[string]) {
  return canvasTex(820, 480, (g) => {
    const sky = g.createLinearGradient(0, 0, 0, 300);
    sky.addColorStop(0, '#e9a15a');
    sky.addColorStop(1, '#f6dca6');
    g.fillStyle = sky;
    g.fillRect(0, 0, 820, 480);
    g.fillStyle = '#c9583a';
    g.beginPath();
    g.arc(600, 170, 62, 0, 7);
    g.fill();
    const poly = (c: string, pts: [number, number][]) => {
      g.fillStyle = c;
      g.beginPath();
      pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
      g.fill();
    };
    if (line.scene === 'hills') {
      for (const [y, a, c] of [[230, 60, '#6d86a0'], [280, 40, '#3f5f7a'], [340, 24, '#2c4a44']] as const) {
        const pts: [number, number][] = [[0, 480]];
        for (let x = 0; x <= 820; x += 10) pts.push([x, y + Math.sin(x * 0.011 + y) * a + Math.sin(x * 0.027) * a * 0.4]);
        poly(c, [...pts, [820, 480]]);
      }
    } else {
      // Una ciudad sobre el agua: cúpulas y torres recortadas
      const dome = (x: number, y: number, r: number, c: string) => {
        g.fillStyle = c;
        g.fillRect(x - r, y, r * 2, 400 - y);
        g.beginPath();
        g.arc(x, y, r, Math.PI, 0);
        g.fill();
        g.fillRect(x - 2, y - r - 18, 4, 20);
      };
      const tower = (x: number, y: number, w: number, c: string) => {
        g.fillStyle = c;
        g.fillRect(x, y, w, 400 - y);
        poly(c, [[x - 3, y], [x + w / 2, y - 46], [x + w + 3, y]]);
      };
      const far = '#8c6f7e';
      const near = line.scene === 'domes' ? '#4d3b56' : '#7a3f3a';
      for (const x of [300, 470, 760]) dome(x, 300, 34, far);
      if (line.scene === 'domes') {
        dome(520, 250, 82, near);
        dome(400, 296, 40, near);
        dome(640, 296, 40, near);
        for (const x of [330, 446, 588, 704]) tower(x, 176, 12, near);
      } else {
        tower(560, 130, 44, near);
        dome(660, 270, 46, near);
        dome(730, 296, 30, near);
        for (let i = 0; i < 7; i++) {
          g.fillStyle = i % 2 ? '#b8694e' : '#d49a62';
          g.fillRect(300 + i * 36, 300 + (i % 3) * 14, 37, 110);
        }
      }
      poly('#3f7f86', [[0, 380], [820, 380], [820, 480], [0, 480]]);
      g.fillStyle = 'rgba(255,240,205,0.45)';
      for (let i = 0; i < 26; i++) g.fillRect((i * 137) % 800, 392 + ((i * 31) % 80), 26 + (i % 4) * 9, 3);
    }
    poly('#16233f', [[60, 400], [560, 330], [560, 376], [60, 452]]);
    g.fillStyle = '#ffe7a8';
    for (let i = 0; i < 12; i++) g.fillRect(90 + i * 38, 403 - i * 5.4, 20, 12);
    g.fillStyle = '#fff4d8';
    g.font = 'bold 74px Georgia, serif';
    g.fillText(line.title, 40, 96);
    g.font = '30px Georgia, serif';
    g.fillText(line.sub, 46, 136);
  });
}

/** Armario de luna del compartimento (la estantería del caso): dos puertas, un espejo y el altillo con mantas. */
function wardrobe(ctx: PlaceCtx, w: number, d: number) {
  const { kit } = ctx;
  const P = new Parts();
  const wood = rosewood(kit);
  const brass = kit.plain('#c99a42', 0.25, 1);
  P.add(rb(w, 1.78, d - 0.02, 0.02), wood, 0, 0.93, -0.01);
  P.add(rb(w + 0.03, 0.05, d + 0.02, 0.015), wood, 0, 1.84, 0);
  P.add(bx(w - 0.02, 0.07, d - 0.05), kit.plain('#2a1712', 0.5), 0, 0.035, -0.02);
  for (const s of [-1, 1]) {
    P.add(rb(w / 2 - 0.03, 1.66, 0.02, 0.008), wood, (s * w) / 4, 0.93, d / 2 - 0.015, undefined, true);
    P.add(rb(0.014, 0.12, 0.03, 0.005), brass, s * 0.035, 0.95, d / 2 + 0.008);
  }
  P.add(rb(w / 2 - 0.1, 1.2, 0.008, 0.003), brass, w / 4, 1.08, d / 2 - 0.004);
  P.add(bx(w / 2 - 0.13, 1.17, 0.006), kit.plain('#cfd8de', 0.05, 1), w / 4, 1.08, d / 2);
  for (const dy of [-0.4, 0.4]) P.add(rb(w / 2 - 0.12, 0.6, 0.012, 0.005), wood, -w / 4, 0.95 + dy, d / 2 - 0.004);
  // Mantas dobladas y una sombrerera, arriba
  P.add(rb(0.42, 0.09, d - 0.08, 0.03), kit.fabric(lineOf(ctx).wool, 0.98), -0.22, 1.91, -0.01);
  P.add(rb(0.42, 0.08, d - 0.08, 0.03), kit.fabric('#d9cdb4', 0.98), -0.22, 1.99, -0.01);
  P.add(cyl(0.15, 0.15, 0.17, 28), kit.leather('#c98f5c'), 0.24, 1.95, 0);
  P.add(cyl(0.155, 0.155, 0.035, 28), kit.leather('#6b4a35'), 0.24, 2.04, 0);
  return P.build('armario');
}

const PLATE_Y = 1.5;

function make(ctx: PlaceCtx): PlaceOut {
  const { kit, L } = ctx;
  const line = lineOf(ctx);
  const wood = rosewood(kit);
  const brass = kit.plain('#c99a42', 0.25, 1);
  const steel = kit.plain('#2b2e33', 0.45, 0.8);
  const cream = kit.plain('#eadfc6', 0.38);
  // La ventanilla; con la ventana rota de la balística, el hueco es el suyo (y su marco lo pone ella).
  const win: Hole = ctx.glass ? { u: ctx.glass.u, w: ctx.glass.w, y0: ctx.glass.y0, h: ctx.glass.h } : { u: 0.05, w: WIN.w, y0: WIN.y0, h: WIN.h };
  const clean = marked(ctx, 'left');
  const S = new Parts();
  const shell = new THREE.Group();
  shell.name = 'paredes';
  const extra: THREE.Object3D[] = [];
  extra.push(sideWall(ctx, S, -1.8, 1.8, [win], !ctx.glass, true));
  partition(ctx, S, -1.75, H + 0.5, 1, T, clean);

  const onLeft = (p: PlacedProp) => p.rect[0] < -1.3;
  // Portaequipajes de latón con red, en la mampara (donde no hay armario ni nada que medir)
  if (!clean && !L.props.some((p) => (p.p === 'shelf' || p.p === 'bed') && onLeft(p) && p.rect[3] > 0)) {
    const R = new Parts();
    const rz = 0.85;
    for (const [dx, y] of [[0.05, 1.86], [0.36, 1.86], [0.4, 1.96]] as const) R.add(cyl(0.012, 0.012, 1.7, 10), brass, -1.7 + dx, y, rz, [Math.PI / 2, 0, 0]);
    for (const z of [rz - 0.8, rz, rz + 0.8]) R.add(rb(0.38, 0.025, 0.02, 0.006), brass, -1.51, 1.85, z);
    for (let i = 0; i < 26; i++) R.add(cyl(0.0025, 0.0025, 0.34, 5), kit.plain('#d9c9a0', 0.9), -1.49, 1.862, rz - 0.82 + i * 0.066, [0, 0, Math.PI / 2]);
    const rack = R.build('portaequipajes');
    const s1 = suitcase(ctx, 0.62, 0.2, 0.36, '#b98a5c');
    s1.position.set(-1.49, 1.875, rz - 0.35);
    s1.rotation.y = Math.PI / 2 + 0.05;
    const s2 = suitcase(ctx, 0.5, 0.17, 0.33, '#7d8a6a');
    s2.position.set(-1.49, 1.875, rz + 0.38);
    s2.rotation.y = Math.PI / 2 - 0.08;
    rack.add(s1, s2);
    shell.add(rack);
    // Espejo
    S.add(rb(0.02, 0.62, 0.42, 0.008), brass, -1.69, 1.42, 1.42);
    S.add(bx(0.006, 0.56, 0.36), kit.plain('#cfd8de', 0.05, 1), -1.677, 1.42, 1.42);
  }
  // Un abrigo colgado, si queda pared libre
  if (!clean && !L.props.some((p) => onLeft(p) && p.rect[2] < 0.2 && p.rect[3] > -0.4)) {
    const C = new Parts();
    const coat = kit.fabric('#4a3f38', 0.98);
    C.add(rb(0.14, 0.95, 0.42, 0.06, 3), coat, 0, -0.5, 0);
    C.add(rb(0.1, 0.75, 0.13, 0.05, 3), coat, 0.02, -0.42, 0.25, [0.1, 0, 0]);
    C.add(rb(0.1, 0.75, 0.13, 0.05, 3), coat, 0.02, -0.42, -0.25, [-0.1, 0, 0]);
    C.add(cyl(0.008, 0.008, 0.1, 8), brass, -0.03, 0.02, 0, [0, 0, 1.2]);
    const cg = C.build('abrigo');
    cg.position.set(-1.6, 1.7, -0.12);
    shell.add(cg);
  }
  shell.add(S.build('compartimento'));

  // ——— Alrededor ———
  const g = new THREE.Group();
  const P = new Parts();
  const x0 = -3.3;
  const x1 = 5.45;
  const nw: Hole = { u: 3.65, w: WIN.w, y0: WIN.y0, h: WIN.h };
  sideWall(ctx, P, x0, -1.8, [], false);
  g.add(sideWall(ctx, P, 1.8, x1, [nw], true));
  // Compartimento vecino, con la mampara cortada para ver el nuestro
  partition(ctx, P, 1.83, 0.5, 1);
  partition(ctx, P, 5.42, 0.5, -1);
  put(g, { x: 4.35, z: -1.2, rot: 0 }, berth(ctx, 1.95, 1.0, true));
  shade(g, 4.35, -1.2, 1.95, 1);
  // Suelo del coche: moqueta del vecino, pasillo con alfombra y bastidor
  const carpet = kit.textured('pl:moqueta', 'carpet', line.floor === '#663c3c' ? '#7d4a4a' : line.floor, { roughness: 0.98 });
  P.add(bx(1.45, 0.012, 3.6), carpet, -2.55, 0.004, 0);
  P.add(bx(3.62, 0.012, 3.6), carpet, 3.63, 0.004, 0);
  P.add(bx(x1 - x0, 0.012, 1.0), kit.textured('pl:tarima', 'oak', '#8a6a4a', { roughness: 0.5 }), (x0 + x1) / 2, 0.004, 2.32);
  P.add(bx(x1 - x0, 0.016, 0.62), kit.textured('pl:corredor', 'carpet', '#2c3f70', { roughness: 0.98 }), (x0 + x1) / 2, 0.006, 2.32);
  for (const z of [2.03, 2.61]) P.add(bx(x1 - x0, 0.018, 0.02), kit.fabric('#c9a052'), (x0 + x1) / 2, 0.007, z);
  P.add(bx(x1 - x0, 0.22, 4.62), kit.plain(line.livery, 0.22, 0.45), (x0 + x1) / 2, -0.115, 0.5);
  // Tabique del pasillo cortado a ras, con el hueco de la puerta corredera de nuestro compartimento
  const low = (a: number, b: number) => {
    P.add(bx(b - a, 0.14, 0.05), wood, (a + b) / 2, 0.07, 1.83);
    P.add(bx(b - a, 0.012, 0.056), kit.plain('#d8b98a', 0.7), (a + b) / 2, 0.145, 1.83);
  };
  low(-1.8, -0.6);
  // El compartimento de al lado, a la izquierda: su tabique entero, con la puerta corredera y su cristal
  const cx = (x0 - 1.8) / 2;
  const cw = -1.8 - x0;
  P.add(bx(cw, H, 0.05), cream, cx, H / 2, 1.83);
  P.add(bx(cw, 0.9, 0.06), wood, cx, 0.45, 1.833);
  P.add(bx(cw, 0.1, 0.066), wood, cx, H - 0.05, 1.833);
  P.add(bx(cw, 0.022, 0.075), brass, cx, 0.915, 1.833);
  P.add(rb(0.78, 1.96, 0.03, 0.008), wood, cx, 0.99, 1.875, undefined, true);
  P.add(rb(0.46, 0.8, 0.012, 0.006), brass, cx, 1.4, 1.89);
  P.add(bx(0.42, 0.76, 0.012), kit.plain('#e9d9b4', 0.3), cx, 1.4, 1.893);
  P.add(rb(0.03, 0.2, 0.03, 0.008), brass, cx + 0.31, 1.0, 1.9);
  P.add(cyl(0.014, 0.014, cw - 0.1, 12), brass, cx, 0.82, 1.93, [0, 0, Math.PI / 2]);
  // Y el fondo del pasillo, con la puerta que da al coche siguiente
  P.add(bx(0.05, H, 0.98), cream, x0 + 0.025, H / 2, 2.32);
  P.add(bx(0.06, 0.9, 0.98), wood, x0 + 0.028, 0.45, 2.32);
  P.add(bx(0.066, 0.1, 0.98), wood, x0 + 0.028, H - 0.05, 2.32);
  P.add(rb(0.03, 1.94, 0.68, 0.008), wood, x0 + 0.066, 0.98, 2.32, undefined, true);
  P.add(rb(0.012, 0.72, 0.42, 0.006), brass, x0 + 0.08, 1.45, 2.32);
  P.add(bx(0.012, 0.68, 0.38), kit.plain('#16202c', 0.08, 0.6), x0 + 0.083, 1.45, 2.32);
  P.add(rb(0.03, 0.14, 0.03, 0.008), brass, x0 + 0.09, 1.0, 2.58);
  low(0.5, 3.0);
  low(4.1, x1);
  P.add(bx(1.1, 0.012, 0.09), brass, -0.05, 0.012, 1.83);
  P.add(bx(1.1, 0.012, 0.09), brass, 3.55, 0.012, 1.83);
  // Costado del pasillo, cortado
  P.add(bx(x1 - x0, 0.1, 0.05), wood, (x0 + x1) / 2, 0.05, 2.78);
  P.add(bx(x1 - x0, 0.12, 0.02), kit.plain(line.livery, 0.22, 0.45), (x0 + x1) / 2, 0.045, 2.815);
  P.add(bx(x1 - x0, 0.025, 0.006), brass, (x0 + x1) / 2, -0.06, 2.828);
  P.add(bx(x1 - x0, 0.012, 0.006), brass, (x0 + x1) / 2, -0.19, 2.828);
  P.add(bx(x1 - x0, 0.012, 0.08), kit.plain('#d8b98a', 0.7), (x0 + x1) / 2, 0.106, 2.79);
  // Bajos: bogie, ruedas, faldón y vía
  const railY = -1.12;
  for (const cx of [-1.6, 3.9]) {
    P.add(rb(2.3, 0.22, 0.14, 0.03), steel, cx, -0.62, 2.35);
    P.add(rb(2.3, 0.22, 0.14, 0.03), steel, cx, -0.62, -1.35);
    for (const dx of [-0.8, 0.8]) {
      for (const z of [2.18, -1.18]) {
        P.add(cyl(0.45, 0.45, 0.1, 40), kit.plain('#4a4d52', 0.35, 0.9), cx + dx, railY + 0.5, z, [Math.PI / 2, 0, 0]);
        P.add(cyl(0.48, 0.48, 0.03, 40), kit.plain('#8c9096', 0.25, 1), cx + dx, railY + 0.5, z - Math.sign(z) * 0.05, [Math.PI / 2, 0, 0]);
        P.add(cyl(0.1, 0.12, 0.14, 20), steel, cx + dx, railY + 0.5, z + Math.sign(z) * 0.08, [Math.PI / 2, 0, 0]);
      }
      P.add(cyl(0.06, 0.06, 3.3, 14), steel, cx + dx, railY + 0.5, 0.5, [Math.PI / 2, 0, 0]);
    }
    for (const dx of [-0.25, 0, 0.25]) P.add(new THREE.TorusGeometry(0.09, 0.022, 8, 18), steel, cx + dx, -0.5, 2.44);
  }
  P.add(rb(1.9, 0.42, 0.8, 0.03), steel, 1.15, -0.48, 2.2);
  for (let i = 0; i < 6; i++) P.add(bx(0.012, 0.3, 0.02), kit.plain('#6d7178', 0.4, 0.8), 0.4 + i * 0.3, -0.48, 2.61);
  const rail = kit.plain('#a9adb3', 0.22, 1);
  for (const z of [2.18, -1.18]) {
    P.add(bx(x1 - x0 + 1.6, 0.05, 0.07), rail, (x0 + x1) / 2, railY + 0.02, z);
    P.add(bx(x1 - x0 + 1.6, 0.1, 0.02), steel, (x0 + x1) / 2, railY - 0.05, z);
  }
  const sleeper = photo(kit, 'oldplanks', '#9a8a7a');
  for (let x = x0 - 0.6; x < x1 + 0.7; x += 0.62) P.add(rb(0.26, 0.14, 4.7, 0.02), sleeper, x, railY - 0.13, 0.5, undefined, true);
  const bal = new THREE.PlaneGeometry(x1 - x0 + 1.8, 6.6, 90, 66);
  const r = rng(5);
  const p = bal.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const e = Math.max(0, Math.abs(p.getY(i)) - 2.6) * 0.45;
    p.setZ(i, r.next() * 0.045 - e);
    p.setX(i, p.getX(i) + (r.next() - 0.5) * 0.05);
  }
  bal.computeVertexNormals();
  P.add(bal, photo(kit, 'ballast', '#b8b0a6'), (x0 + x1) / 2, railY - 0.12, 0.5, [-Math.PI / 2, 0, 0]);
  // Cuadro y apliques entre las dos ventanas
  P.add(rb(0.9, 0.56, 0.03, 0.01), brass, 2.15, 1.5, -1.68);
  const pt = new THREE.Mesh(new THREE.PlaneGeometry(0.82, 0.48), new THREE.MeshStandardMaterial({ map: poster(line), roughness: 0.7 }));
  pt.position.set(2.15, 1.5, -1.662);
  g.add(pt);
  for (const x of [1.35, 2.85]) {
    // El de la escena no puede pisar la ventana rota
    if (x < 1.8 && Math.abs(win.u - x) < win.w / 2 + 0.12) continue;
    P.add(rb(0.05, 0.16, 0.02, 0.008), brass, x, 1.5, -1.68);
    P.add(cyl(0.006, 0.006, 0.1, 8), brass, x, 1.52, -1.63, [1.3, 0, 0]);
    P.add(cyl(0.035, 0.06, 0.1, 18), glow(kit, '#ffd9a0', 1.4), x, 1.58, -1.58);
  }
  // El vecino: butaca, velador y una maleta a medio cerrar
  const A = new Parts();
  const navy = kit.fabric(line.wool, 0.95);
  A.add(rb(0.72, 0.24, 0.66, 0.07, 3), navy, 0, 0.34, 0);
  A.add(rb(0.72, 0.62, 0.16, 0.07, 3), navy, 0, 0.66, -0.28, [-0.14, 0, 0]);
  for (const s of [-1, 1]) A.add(rb(0.14, 0.42, 0.66, 0.06, 3), navy, s * 0.34, 0.42, 0);
  for (const a of [-1, 1]) for (const b of [-1, 1]) A.add(cyl(0.02, 0.014, 0.22, 10), wood, a * 0.28, 0.11, b * 0.24);
  const ag = A.build('butaca');
  ag.position.set(2.45, 0.01, -1.1);
  ag.rotation.y = 0.35;
  g.add(ag);
  shade(g, 2.45, -1.1, 0.9, 0.85, 0, 0.8, 0.014);
  const s3 = suitcase(ctx, 0.66, 0.24, 0.42, '#c98f5c');
  s3.position.set(3.05, 0.01, 0.75);
  s3.rotation.y = 0.5;
  g.add(s3);
  shade(g, 3.05, 0.75, 0.75, 0.5, -0.5, 0.8, 0.014);
  g.add(P.build('vagon'));

  // Desde dentro: el tabique del pasillo, la otra mampara y el techo
  const I = new Parts();
  I.add(face(3.6, 3.1), cream, 0, 1.55, 1.8, [0, Math.PI, 0]);
  I.add(face(3.6, 0.9), wood, 0, 0.45, 1.795, [0, Math.PI, 0]);
  I.add(face(1.0, 2.05), wood, -0.05, 1.025, 1.785, [0, Math.PI, 0], true);
  I.add(face(0.42, 0.62), kit.plain('#cfd8de', 0.05, 1), -0.05, 1.5, 1.78, [0, Math.PI, 0]);
  I.add(face(3.6, 3.1), cream, 1.8, 1.55, 0, [0, -Math.PI / 2, 0]);
  I.add(face(3.6, 0.9), wood, 1.795, 0.45, 0, [0, -Math.PI / 2, 0]);
  I.add(face(3.6, 0.4), cream, -1.7, 2.86, 0, [0, Math.PI / 2, 0]);
  I.add(face(3.6, 3.05), cream, 0, 3.03, 0.29, [Math.PI / 2, 0, 0]);
  I.add(cyl(0.2, 0.16, 0.05, 28), glow(kit, '#ffe2b0', 1.5), 0, 3.0, 0.2);

  const lights: LightSpec[] = [
    bulb('#ffb870', 3.2, [3.7, 1.25, -1.0], 3.2, { around: true }),
    bulb('#ffc890', 3, [1.05, 1.7, -1.35], 3, { around: true }),
    spot('#9fb6ee', 190, [-3, 5, 8], [1, -0.5, 1.5], 38, 0.8, { around: true }),
  ];
  const tb = L.props.find((p) => p.p === 'table');
  if (tb) {
    const side = Math.abs(Math.sin(tb.rot)) > 0.5;
    lights.push(bulb('#ff9d55', 2.2, [tb.x - (side ? 0.25 * Math.sign(Math.sin(tb.rot)) : 0.38), 1.12, tb.z - (side ? 0 : 0.25 * Math.cos(tb.rot))], 3.4, { shadow: true }));
  }
  // El número, en un hueco de la pared junto a la ventanilla
  const busy: [number, number][] = [[win.u - win.w / 2 - 0.14, win.u + win.w / 2 + 0.14], ...ctx.holes.filter((h) => h.wall === 'back' && Math.abs(h.y - PLATE_Y) < 0.35).map((h) => [h.u - 0.2, h.u + 0.2] as [number, number])];
  for (const p of L.props) if (p.p === 'shelf' && p.rect[2] < -1.3) busy.push([p.rect[0] - 0.02, p.rect[1] + 0.02]);
  const px = slot(busy, -1.68, 1.78, 0.46, L.plateX ?? 0) ?? 1.45;
  return {
    shell,
    extra,
    around: g,
    inside: I.build('paredes-dentro'),
    door: { x: 0, z: 1.8, nx: 0, nz: -1, leaf: false },
    sounds: { door: [0, 1.2, 2.5], window: [win.u, win.y0 + win.h / 2, ZI] },
    win: { c: [win.u, win.y0 + win.h / 2, ZI], n: [0, 0, 1], w: win.w, h: win.h },
    plate: [px, PLATE_Y],
    tape: -1.83,
    lamp: spot('#ffdcae', 62, [1.0, 4.6, 1.3], [0.8, 0, -0.1], 54, 0.8, { shadow: true }),
    lights,
    env: 0.42,
    view: { theta: 26, phi: 60, r: 10.4, target: [1.0, 0.3, 0.5], fit: 4.1 },
    bounds: [x0, x1, -1.32, -1.85, 3.8],
  };
}

export const maker: PlaceMaker = {
  era: 'old',
  view: 'country',
  tex: ['rosewood', 'ballast', 'oldplanks'],
  floor: (c) => ({ key: 'carpet', color: lineOf(c).floor, rough: 0.98 }),
  make,
  prop(c, p) {
    if (p.p === 'bed') {
      // Sin la litera de arriba si taparía lo que hay que medir en su pared
      const wall = p.rect[0] < -1.5 ? 'left' : p.rect[2] < -1.5 ? 'back' : null;
      // (y solo en la mampara: en otro sitio taparía la ventanilla o a la víctima)
      const upper = wall === 'left' && !marked(c, 'left');
      return { g: berth(c, p.w, p.d, upper), shadows: under(p.w, p.d), tall: upper ? 2 : undefined };
    }
    if (p.p === 'table') return { g: foldTable(c, p.w, p.d), shadows: [{ x: 0, z: -0.08, w: p.w - 0.2, d: p.d - 0.2, a: 0.4, blur: 0.12 }, { x: 0.12, z: p.d / 2 + 0.18, w: 0.4, d: 0.34, a: 0.5, blur: 0.06 }] };
    if (p.p === 'shelf') return { g: wardrobe(c, p.w, p.d), shadows: under(p.w, p.d) };
    return null;
  },
};
