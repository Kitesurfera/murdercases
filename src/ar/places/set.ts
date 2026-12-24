// Fase 52: la televisión. El camerino de las campanadas, con el plató de Nochevieja al otro lado del tabique, y el
// estudio de los casos generados: mesa del informativo, pantalla gigante, cámaras y parrilla de focos.
import * as THREE from 'three';
import { rng } from '../../game/rng';
import { type Built, bx, canvasTex, cyl, type Kit, lathe, Parts, rb } from '../furniture';
import type { TexKey } from '../textures';
import { bulb, drape, glow, inFront, type PlaceCtx, type PlaceMaker, type PlaceOut, shade, spot, under } from './common';
import { hall, ZI } from './hall';
import { rack, sign } from './works';

const PI = Math.PI;
const black = (kit: Kit) => kit.plain('#17181b', 0.5, 0.35);
const steel = (kit: Kit) => kit.plain('#b9bfc4', 0.28, 0.9);
const gold = (kit: Kit) => kit.plain('#d9ae3c', 0.28, 0.95);
const at = (g: THREE.Group, o: THREE.Object3D, x: number, y: number, z: number, ry = 0) => {
  o.position.set(x, y, z);
  o.rotation.y = ry;
  g.add(o);
  return o;
};
const screen = (map: THREE.Texture, w: number, h: number, k = 1) => new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map, emissive: '#ffffff', emissiveMap: map, emissiveIntensity: k, roughness: 0.25 }));

/** Cámara de estudio en su pedestal. */
function tvCamera(kit: Kit) {
  const P = new Parts();
  const k = black(kit);
  P.add(cyl(0.075, 0.09, 0.62, 20), kit.plain('#767c84', 0.4, 0.6), 0, 0.5, 0);
  P.add(cyl(0.05, 0.05, 0.4, 18), steel(kit), 0, 0.9, 0);
  for (let i = 0; i < 3; i++) {
    const a = (i * PI * 2) / 3 + 0.5;
    P.add(rb(0.44, 0.07, 0.09, 0.02), k, Math.cos(a) * 0.22, 0.14, Math.sin(a) * 0.22, [0, -a, 0]);
    P.add(cyl(0.065, 0.065, 0.05, 18), k, Math.cos(a) * 0.42, 0.065, Math.sin(a) * 0.42, [PI / 2, 0, 0]);
  }
  P.add(new THREE.TorusGeometry(0.2, 0.013, 8, 34), steel(kit), 0, 0.82, 0, [PI / 2, 0, 0]);
  P.add(rb(0.2, 0.08, 0.26, 0.015), k, 0, 1.13, 0);
  P.add(rb(0.24, 0.27, 0.46, 0.025), kit.plain('#5a6068', 0.42, 0.4), 0, 1.31, -0.02);
  P.add(rb(0.25, 0.05, 0.3, 0.01), kit.plain('#9aa0a6', 0.4, 0.6), 0, 1.455, -0.05);
  P.add(rb(0.21, 0.21, 0.34, 0.02), k, 0, 1.31, 0.37);
  P.add(cyl(0.088, 0.088, 0.06, 28), k, 0, 1.31, 0.56, [PI / 2, 0, 0]);
  P.add(cyl(0.074, 0.074, 0.004, 28), kit.plain('#2a3a6a', 0.03, 0.9), 0, 1.31, 0.592, [PI / 2, 0, 0]);
  for (const s of [-1, 1]) P.add(rb(0.02, 0.16, 0.14, 0.004), k, s * 0.12, 1.33, 0.66, [0, s * 0.4, 0]);
  P.add(rb(0.26, 0.02, 0.14, 0.004), k, 0, 1.45, 0.65, [0.3, 0, 0]);
  P.add(rb(0.3, 0.2, 0.05, 0.012), k, 0, 1.6, -0.22, [0.15, 0, 0]);
  P.add(rb(0.26, 0.16, 0.004, 0.002), glow(kit, '#6fa8d8', 0.9), 0, 1.6, -0.248, [0.15, 0, 0]);
  P.add(rb(0.05, 0.03, 0.03, 0.008), glow(kit, '#ff2a1a', 2.4), 0, 1.505, 0.14);
  for (const s of [-1, 1]) {
    P.add(cyl(0.011, 0.011, 0.5, 10), steel(kit), s * 0.15, 1.12, -0.4, [1.25, 0, s * 0.25]);
    P.add(cyl(0.017, 0.017, 0.12, 12), k, s * 0.2, 1.05, -0.62, [1.25, 0, s * 0.25]);
  }
  return P.build('camara-tv');
}
/** Tramo de celosía de aluminio con sus focos. */
function truss(kit: Kit, P: Parts, x0: number, x1: number, y: number, z: number, lamps: [number, string][]) {
  const m = steel(kit);
  const L = x1 - x0;
  for (const a of [-1, 1]) for (const b of [-1, 1]) P.add(cyl(0.016, 0.016, L, 10), m, (x0 + x1) / 2, y + a * 0.1, z + b * 0.1, [0, 0, PI / 2]);
  const n = Math.round(L / 0.24);
  for (let i = 0; i < n; i++) for (const b of [-1, 1]) P.add(cyl(0.007, 0.007, 0.31, 7), m, x0 + (L * (i + 0.5)) / n, y, z + b * 0.1, [0, 0, i % 2 ? 0.86 : -0.86]);
  for (const [x, c] of lamps) {
    P.add(rb(0.03, 0.08, 0.03, 0.006), black(kit), x, y - 0.14, z);
    P.add(cyl(0.085, 0.075, 0.24, 20), black(kit), x, y - 0.27, z + 0.05, [0.75, 0, 0]);
    P.add(cyl(0.074, 0.074, 0.012, 24), glow(kit, c, 2.2), x, y - 0.355, z + 0.13, [0.75, 0, 0]);
    for (const s of [-1, 1]) P.add(rb(0.004, 0.11, 0.1, 0.001), black(kit), x + s * 0.09, y - 0.38, z + 0.16, [0.75, 0, 0]);
  }
}
/** Silla de director, de tijera. */
function directorChair(kit: Kit, color: string) {
  const P = new Parts();
  const w = kit.textured('se:haya', 'oak', '#3a2a20', { roughness: 0.5 });
  const c = kit.fabric(color, 0.95);
  for (const s of [-1, 1]) {
    P.add(rb(0.03, 0.9, 0.035, 0.006), w, s * 0.26, 0.6, -0.17);
    P.add(rb(0.03, 0.66, 0.035, 0.006), w, s * 0.26, 0.47, 0.17);
    P.add(rb(0.05, 0.025, 0.42, 0.008), w, s * 0.26, 0.67, 0);
    P.add(rb(0.03, 0.03, 0.42, 0.006), w, s * 0.26, 0.03, 0);
  }
  for (const z of [-0.17, 0.17]) for (const s of [-1, 1]) P.add(rb(0.66, 0.03, 0.02, 0.005), w, 0, 0.25, z + s * 0.012, [0, 0, s * 0.62]);
  P.add(rb(0.5, 0.018, 0.38, 0.006), c, 0, 0.46, 0);
  P.add(rb(0.53, 0.2, 0.014, 0.005), c, 0, 0.94, -0.17);
  return P.build('silla-director');
}
/** Espejo de camerino con su marco de bombillas (de pie sobre la mesa o en la pared; mira a +z). */
function bulbMirror(kit: Kit, P: Parts, x: number, y: number, z: number, w: number, h: number) {
  P.add(rb(w + 0.18, h + 0.18, 0.04, 0.012), kit.plain('#2a2028', 0.4), x, y, z);
  P.add(rb(w, h, 0.006, 0.002), kit.plain('#cfd8de', 0.05, 1), x, y, z + 0.022);
  const b = glow(kit, '#ffe6bc', 2.6);
  const nx = Math.max(3, Math.round(w / 0.17));
  const ny = Math.max(3, Math.round(h / 0.17));
  for (let i = 0; i < nx; i++) P.add(new THREE.SphereGeometry(0.023, 14, 10), b, x - w / 2 + (w * (i + 0.5)) / nx, y + h / 2 + 0.04, z + 0.036);
  for (let i = 0; i < ny; i++) for (const s of [-1, 1]) P.add(new THREE.SphereGeometry(0.023, 14, 10), b, x + s * (w / 2 + 0.04), y - h / 2 + (h * (i + 0.5)) / ny, z + 0.036);
}
/** Lo que hay sobre un tocador: brochas, barras, botes y polveras. */
function makeup(kit: Kit, P: Parts, x: number, y: number, z: number, w: number, seed: number) {
  const r = rng(seed);
  P.add(cyl(0.035, 0.032, 0.1, 18), kit.plain('#2a2a30', 0.3), x - w * 0.36, y + 0.05, z);
  for (let i = 0; i < 7; i++) {
    const a = r.next() * 6;
    P.add(cyl(0.004, 0.004, 0.17, 6), kit.plain(['#c9a24a', '#17181b', '#c8506a'][i % 3], 0.3), x - w * 0.36 + Math.cos(a) * 0.015, y + 0.15, z + Math.sin(a) * 0.015, [Math.sin(a) * 0.15, 0, -Math.cos(a) * 0.15]);
    P.add(new THREE.SphereGeometry(0.011, 8, 6).scale(1, 1.5, 1), kit.plain('#b98a6a', 1), x - w * 0.36 + Math.cos(a) * 0.028, y + 0.245, z + Math.sin(a) * 0.028);
  }
  for (let i = 0; i < 5; i++) P.add(cyl(0.009, 0.009, 0.06, 12), i % 2 ? gold(kit) : kit.plain(['#a81f3a', '#17181b', '#d8506a'][i % 3], 0.3), x - w * 0.16 + i * 0.032, y + 0.03, z - 0.05);
  P.add(rb(0.17, 0.012, 0.1, 0.004), black(kit), x + w * 0.08, y + 0.006, z + 0.05, [0, 0.2, 0]);
  for (let i = 0; i < 8; i++) P.add(cyl(0.015, 0.015, 0.003, 14), kit.plain(['#c98a6a', '#8a4a5a', '#d8b08a', '#5a4a6a', '#e0c0a8', '#a8664a', '#c86a7a', '#4a3a3a'][i], 0.8), x + w * 0.08 - 0.06 + (i % 4) * 0.04, y + 0.014, z + 0.028 + Math.floor(i / 4) * 0.042);
  for (let i = 0; i < 3; i++) P.add(lathe([[0, 0], [0.028, 0], [0.028, 0.05], [0.012, 0.062], [0.012, 0.1], [0, 0.1]], 18), kit.plain(['#d8c0e0', '#e8d8b0', '#b8d8d8'][i], 0.12), x + w * 0.26 + i * 0.07, y, z - 0.04 + i * 0.03);
}
/** Barra de vestuario con ruedas. */
function wardrobe(kit: Kit, w: number, colors: string[]) {
  const P = new Parts();
  const m = steel(kit);
  for (const s of [-1, 1]) {
    P.add(cyl(0.014, 0.014, 1.6, 12), m, s * (w / 2), 0.86, 0);
    P.add(cyl(0.014, 0.014, 0.5, 12), m, s * (w / 2), 0.07, 0, [PI / 2, 0, 0]);
    for (const z of [-0.24, 0.24]) P.add(cyl(0.035, 0.035, 0.02, 16), black(kit), s * (w / 2), 0.035, z, [0, 0, PI / 2]);
  }
  P.add(cyl(0.014, 0.014, w, 12), m, 0, 1.66, 0, [0, 0, PI / 2]);
  P.add(cyl(0.01, 0.01, w, 10), m, 0, 0.12, 0, [0, 0, PI / 2]);
  colors.forEach((c, i) => {
    const x = -w / 2 + 0.1 + (i * (w - 0.2)) / (colors.length - 1);
    const sparkle = i % 3 === 1;
    const f = sparkle ? kit.plain(c, 0.25, 0.75) : kit.fabric(c, 0.95);
    const L = 0.8 + ((i * 7) % 4) * 0.12;
    P.add(rb(0.055, L, 0.4, 0.024, 3), f, x, 1.55 - L / 2, 0, [0, 0.06 * (i % 3), 0]);
    for (const s of [-1, 1]) P.add(rb(0.05, L * 0.72, 0.11, 0.024, 3), f, x, 1.5 - L * 0.36, s * 0.23, [s * 0.1, 0, 0]);
    P.add(new THREE.TorusGeometry(0.022, 0.004, 6, 12, PI * 1.4), m, x, 1.64, 0, [0, PI / 2, 0]);
  });
  return P.build('vestuario');
}
const wigShelf = (kit: Kit) => (P: Parts, y: number, i: number, room: number, w = 0.8) => {
  const n = 3;
  for (let k = 0; k < n; k++) {
    const x = -w / 2 + (w * (k + 0.5)) / n;
    const q = (k + i) % 3;
    if (q === 0 && room > 0.34) {
      // Peluca en su cabeza de corcho
      P.add(cyl(0.035, 0.05, 0.09, 16), kit.plain('#e8e3da', 0.8), x, y + 0.045, 0);
      P.add(new THREE.SphereGeometry(0.075, 20, 16).scale(0.85, 1.15, 1), kit.plain('#e8e3da', 0.8), x, y + 0.17, 0.008);
      const c = kit.plain(['#5a3020', '#c9a24a', '#17120f'][(k + i * 2) % 3], 0.7);
      P.add(new THREE.SphereGeometry(0.088, 22, 14, 0, PI * 2, 0, PI * 0.52).scale(0.95, 1.15, 1.02), c, x, y + 0.18, -0.008);
      for (const s of [-1, 1]) P.add(rb(0.04, 0.2, 0.11, 0.018), c, x + s * 0.068, y + 0.14, -0.02);
    } else if (q === 1) {
      for (const s of [-1, 1]) {
        P.add(rb(0.075, 0.035, 0.23, 0.016), kit.plain(i % 2 ? '#a81f3a' : '#17181b', 0.2), x + s * 0.055, y + 0.022, 0.0);
        P.add(rb(0.068, 0.05, 0.09, 0.016), kit.plain(i % 2 ? '#a81f3a' : '#17181b', 0.2), x + s * 0.055, y + 0.052, -0.065);
      }
    } else {
      P.add(rb(0.22, 0.13, 0.26, 0.008), kit.plain(['#4a3a6a', '#c9a227', '#8a3a4a'][(i + k) % 3], 0.6), x, y + 0.066, 0);
      P.add(rb(0.226, 0.03, 0.266, 0.006), kit.plain('#f0ece2', 0.6), x, y + 0.13, 0);
    }
  }
};
/** Mesa de maquillaje del caso: tablero blanco, espejo de bombillas y silla de director. */
function makeupTable(kit: Kit, w: number, d: number): Built {
  const P = new Parts();
  const top = kit.plain('#f2efe8', 0.25);
  P.add(rb(w, 0.045, d * 0.66, 0.01), top, 0, 0.76, -d * 0.15);
  for (const s of [-1, 1]) {
    P.add(rb(0.36, 0.72, d * 0.6, 0.008), top, s * (w / 2 - 0.2), 0.37, -d * 0.15);
    for (let i = 0; i < 3; i++) {
      P.add(rb(0.33, 0.2, 0.012, 0.004), kit.plain('#e4dfd4', 0.3), s * (w / 2 - 0.2), 0.14 + i * 0.23, d * 0.155);
      P.add(rb(0.1, 0.012, 0.014, 0.004), gold(kit), s * (w / 2 - 0.2), 0.14 + i * 0.23, d * 0.165);
    }
  }
  bulbMirror(kit, P, 0, 1.2, -d / 2 + 0.06, 0.82, 0.62);
  makeup(kit, P, 0, 0.783, -0.06, w * 0.8, 5);
  const g = P.build('mesa-maquillaje');
  const c = directorChair(kit, '#7a2a4a');
  c.position.set(0, 0, d / 2 + 0.1);
  c.rotation.y = PI + 0.2;
  c.scale.setScalar(0.95);
  g.add(c);
  return { g, shadows: [...under(w, d * 0.7, 0.55), { x: 0, z: d / 2 + 0.1, w: 0.52, d: 0.42, a: 0.5, blur: 0.07 }] };
}
/** Cajas de material de rodaje, con cantoneras. */
function flightCase(kit: Kit, w: number, d: number): Built {
  const P = new Parts();
  const k = kit.plain('#1f2126', 0.6);
  const al = steel(kit);
  const box = (y: number, bw: number, bh: number, bd: number, ry: number) => {
    P.add(rb(bw, bh, bd, 0.012), k, 0, y + bh / 2, 0, [0, ry, 0]);
    const c = Math.cos(ry);
    const s = Math.sin(ry);
    const q = (x: number, z: number): [number, number] => [x * c + z * s, -x * s + z * c];
    for (const a of [-1, 1]) for (const b of [-1, 1]) {
      const [x, z] = q((a * bw) / 2, (b * bd) / 2);
      P.add(rb(0.035, bh, 0.035, 0.006), al, x, y + bh / 2, z, [0, ry, 0]);
      for (const t of [0.02, bh - 0.02]) P.add(new THREE.SphereGeometry(0.032, 12, 10), al, x, y + t, z);
    }
    for (const b of [-1, 1]) {
      const [x, z] = q(0, (b * bd) / 2);
      P.add(rb(bw, 0.03, 0.012, 0.004), al, x, y + bh * 0.62, z, [0, ry, 0]);
      const [x2, z2] = q(0, b * (bd / 2 + 0.008));
      P.add(rb(0.1, 0.07, 0.014, 0.006), al, x2, y + bh * 0.62, z2, [0, ry, 0]);
    }
  };
  box(0.07, w - 0.06, 0.42, d - 0.08, 0);
  for (const a of [-1, 1]) for (const b of [-1, 1]) P.add(cyl(0.035, 0.035, 0.03, 14), k, a * (w / 2 - 0.1), 0.035, b * (d / 2 - 0.1), [0, 0, PI / 2]);
  box(0.49, w - 0.22, 0.27, d - 0.26, 0.16);
  for (let i = 0; i < 4; i++) P.add(new THREE.TorusGeometry(0.1 - i * 0.004, 0.011, 7, 26), kit.plain('#2f6bff', 0.6), 0.03, 0.775 + i * 0.018, 0.02, [PI / 2, 0, 0]);
  return { g: P.build('cajas-rodaje'), shadows: under(w, d) };
}

// ——— El camerino de las campanadas ———
/** Mamparo de lentejuelas: puntos dorados con brillo desigual. */
const sequins = (a: string, b: string, c0: string) =>
  canvasTex(512, 512, (c) => {
    c.fillStyle = a;
    c.fillRect(0, 0, 512, 512);
    const r = rng(12);
    for (let y = 0; y < 42; y++)
      for (let x = 0; x < 42; x++) {
        const q = r.next();
        c.fillStyle = q > 0.86 ? '#fff6d8' : q > 0.5 ? b : c0;
        c.beginPath();
        c.arc(x * 12.4 + (y % 2) * 6, y * 12.4 + 5, 5.4, 0, PI * 2);
        c.fill();
      }
  });
/** El reloj de la Puerta, a las doce, encendido. */
const clockFace = () =>
  canvasTex(512, 512, (c) => {
    c.fillStyle = '#fff3d2';
    c.fillRect(0, 0, 512, 512);
    c.fillStyle = '#20160c';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.font = 'bold 58px Georgia, serif';
    ['XII', 'I', 'II', 'III', 'IIII', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'].forEach((t, i) => {
      const a = (i * PI) / 6 - PI / 2;
      c.save();
      c.translate(256 + Math.cos(a) * 190, 256 + Math.sin(a) * 190);
      c.rotate(a + PI / 2);
      c.fillText(t, 0, 0);
      c.restore();
    });
    c.lineWidth = 5;
    c.strokeStyle = '#20160c';
    for (const q of [236, 150]) {
      c.beginPath();
      c.arc(256, 256, q, 0, PI * 2);
      c.stroke();
    }
  });
const monitorTex = (draw: (c: CanvasRenderingContext2D) => void) =>
  canvasTex(480, 270, (c) => {
    c.fillStyle = '#120a24';
    c.fillRect(0, 0, 480, 270);
    draw(c);
  });

function dressing(ctx: PlaceCtx): PlaceOut {
  const { kit } = ctx;
  const wall = kit.textured('se:ciruela', 'plaster', '#6a5674', { roughness: 0.85 });
  const fl = kit.textured('se:suelo', 'linoleum', '#8a8490', { roughness: 0.35 });
  const PX = 3.72;
  const h = hall(ctx, {
    h: 2.75, x1: 5.9, z1: 3.1, wall, base: { m: kit.plain('#3a2f42', 0.5), h: 0.12 }, floor: fl, under: '#19151d', cut: kit.plain('#b9a6c2', 0.7), gap: [PX, 5.9], tall: ['table'], env: 0.32,
    view: { r: 10.1, target: [1.45, 0.75, 0.2] },
    lamp: spot('#fff0dc', 92, [1.6, 6.2, 4.6], [1.2, 0, -0.2], 46, 0.85, { shadow: true }),
  });
  const { P, g } = h;
  const w = kit.plain('#f2efe8', 0.25);
  // Los otros puestos de maquillaje
  P.add(rb(1.62, 0.05, 0.5, 0.01), w, 2.78, 0.76, ZI + 0.27);
  for (const x of [2.02, 2.78, 3.54]) P.add(rb(0.05, 0.74, 0.46, 0.008), w, x, 0.37, ZI + 0.27);
  for (const x of [2.4, 3.16]) {
    bulbMirror(kit, P, x, 1.36, ZI + 0.02, 0.5, 0.66);
    makeup(kit, P, x, 0.786, ZI + 0.28, 0.6, Math.round(x * 10));
  }
  shade(g, 2.78, ZI + 0.3, 1.65, 0.55);
  at(g, directorChair(kit, '#24242c'), 2.42, 0, -0.75, PI - 0.25);
  at(g, directorChair(kit, '#24242c'), 3.14, 0, -0.68, PI + 0.3);
  shade(g, 2.42, -0.75, 0.6, 0.5);
  shade(g, 3.14, -0.68, 0.6, 0.5);
  at(g, wardrobe(kit, 1.55, ['#17181b', '#d9ae3c', '#a81f3a', '#2a3a6a', '#d8d4cc', '#5a2a6a', '#17181b', '#c9a227', '#7a8a9a', '#a81f3a']), 3.2, 0, 1.55, PI / 2 + 0.06);
  shade(g, 3.2, 1.55, 0.6, 1.6);
  // El nombre en la puerta y el cartel del programa
  at(g, sign(0.5, 0.66, '#241a30', '#e8c36a', [['★', 0.24, 150], ['JORDI', 0.56, 78], ['MASSANA', 0.78, 78]]), -1.69, 1.55, 2.45, PI / 2);
  const air = sign(0.62, 0.2, '#3a0806', '#ff5a44', [['EN DIRECTO', 0.54, 90]]);
  const am = air.material as THREE.MeshStandardMaterial;
  am.emissive = new THREE.Color('#ffffff');
  am.emissiveMap = am.map;
  am.emissiveIntensity = 1.4;
  at(h.shell, air, Math.max(-1.2, Math.min(1.2, h.px)), 2.25, ZI + 0.012);
  // El tabique y el plató de Nochevieja
  P.add(bx(0.1, h.H, 0.12), wall, PX, h.H / 2, ZI + 0.03);
  P.add(bx(0.1, 0.3, 3.6), wall, PX, 0.15, 0.1);
  P.add(bx(0.102, 0.012, 3.6), kit.plain('#b9a6c2', 0.7), PX, 0.306, 0.1);
  const sq = sequins('#5a3a10', '#e8b83a', '#a87a1c');
  sq.wrapS = sq.wrapT = THREE.RepeatWrapping;
  sq.repeat.set(3, 3.6);
  const sm = new THREE.MeshStandardMaterial({ map: sq, roughness: 0.3, metalness: 0.65, side: THREE.DoubleSide });
  P.add(bx(5.9 - PX, h.H + 0.3, 0.06), kit.plain('#15101c', 0.9), (5.9 + PX) / 2, (h.H + 0.3) / 2, -1.78);
  P.add(drape(5.9 - PX - 0.15, h.H + 0.15, 13, 0.035), sm, (5.9 + PX) / 2, (h.H + 0.15) / 2, ZI);
  P.add(bx(5.9 - PX - 0.05, 0.014, Z(h.Z1)), kit.plain('#1a1026', 0.08, 0.3), (5.9 + PX) / 2 + 0.02, 0.008, (h.Z1 - 1.75) / 2);
  const CX = 4.85;
  const face = clockFace();
  const ck = new THREE.Mesh(new THREE.CircleGeometry(0.62, 56), new THREE.MeshStandardMaterial({ map: face, emissive: '#ffffff', emissiveMap: face, emissiveIntensity: 0.85, roughness: 0.25 }));
  at(g, ck, CX, 1.95, ZI + 0.13);
  P.add(new THREE.TorusGeometry(0.66, 0.055, 14, 60), gold(kit), CX, 1.95, ZI + 0.12);
  for (let i = 0; i < 24; i++) P.add(new THREE.SphereGeometry(0.022, 12, 9), glow(kit, '#fff0c0', 2.2), CX + Math.cos((i * PI) / 12) * 0.66, 1.95 + Math.sin((i * PI) / 12) * 0.66, ZI + 0.18);
  P.add(rb(0.03, 0.44, 0.012, 0.004), black(kit), CX + 0.006, 2.14, ZI + 0.145);
  P.add(rb(0.04, 0.3, 0.012, 0.004), black(kit), CX - 0.006, 2.08, ZI + 0.15);
  P.add(cyl(0.035, 0.035, 0.02, 18), gold(kit), CX, 1.95, ZI + 0.155, [PI / 2, 0, 0]);
  // Tarima redonda con luz, la mesa de las uvas y los atriles
  P.add(cyl(0.98, 0.98, 0.16, 64), kit.plain('#241636', 0.1, 0.3), CX, 0.08, -0.35);
  P.add(new THREE.TorusGeometry(0.985, 0.018, 8, 70), glow(kit, '#e85ad0', 1.9), CX, 0.13, -0.35, [PI / 2, 0, 0]);
  P.add(cyl(0.05, 0.08, 0.85, 20), gold(kit), CX, 0.58, -0.45);
  P.add(cyl(0.3, 0.3, 0.03, 40), kit.plain('#f4f2ec', 0.12), CX, 1.02, -0.45);
  for (const s of [-1, 1]) {
    P.add(lathe([[0, 0], [0.045, 0], [0.012, 0.02], [0.012, 0.06], [0.07, 0.09], [0.09, 0.15], [0.085, 0.15], [0.06, 0.09], [0, 0.075]], 26), kit.mat('se:cristal', () => new THREE.MeshStandardMaterial({ color: '#e8eef0', roughness: 0.05, transparent: true, opacity: 0.42 })), CX + s * 0.13, 1.035, -0.45);
    for (let i = 0; i < 12; i++) P.add(new THREE.SphereGeometry(0.018, 10, 8), kit.plain('#a8c04a', 0.25), CX + s * 0.13 + Math.cos(i * 2.1) * 0.045 * (i < 9 ? 1 : 0.3), 1.15 + Math.floor(i / 9) * 0.03, -0.45 + Math.sin(i * 2.1) * 0.045 * (i < 9 ? 1 : 0.3));
  }
  for (const s of [-1, 1]) {
    P.add(cyl(0.16, 0.18, 0.03, 26), black(kit), CX + s * 0.52, 0.175, -0.1);
    P.add(cyl(0.02, 0.02, 0.6, 12), steel(kit), CX + s * 0.52, 0.47, -0.1);
    P.add(cyl(0.17, 0.16, 0.06, 28), kit.fabric('#7a2a4a'), CX + s * 0.52, 0.79, -0.1);
  }
  // Globos del año, serpentinas y confeti
  const r = rng(31);
  for (let i = 0; i < 60; i++) P.add(rb(0.03, 0.003, 0.016, 0.001), kit.plain(['#e8c36a', '#c8506a', '#5a8ad8', '#e8e4dc'][i % 4], 0.3, 0.5), 3.85 + r.next() * 1.95, 0.02, -0.4 + r.next() * 3.2, [0, r.next() * 3, 0]);
  for (let i = 0; i < 9; i++) {
    const x = 5.35 + (i % 3) * 0.16;
    const y = 0.24 + Math.floor(i / 3) * 0.23;
    P.add(new THREE.SphereGeometry(0.13, 20, 16).scale(1, 1.12, 1), kit.plain(['#d9ae3c', '#5a2a6a', '#d8d4cc'][(i * 2) % 3], 0.12, 0.55), x, y, 0.95 + (i % 2) * 0.16);
  }
  at(g, tvCamera(kit), 4.55, 0, 1.75, PI - 0.12);
  shade(g, 4.55, 1.75, 0.95, 0.95, 0, 0.7, 0.018);
  // Monitor de programa colgado sobre el tabique
  const mon = monitorTex((c) => {
    const q = c.createRadialGradient(240, 120, 10, 240, 120, 260);
    q.addColorStop(0, '#e8b83a');
    q.addColorStop(1, '#3a1450');
    c.fillStyle = q;
    c.fillRect(0, 0, 480, 270);
    c.fillStyle = '#fff6dc';
    c.textAlign = 'center';
    c.font = 'bold 92px Georgia, serif';
    c.fillText('00:00', 240, 150);
    c.fillStyle = '#c8232a';
    c.fillRect(0, 214, 480, 56);
    c.fillStyle = '#ffffff';
    c.font = 'bold 30px Georgia, serif';
    c.fillText('LAS CAMPANADAS', 240, 252);
  });
  P.add(rb(0.78, 0.46, 0.05, 0.012), black(kit), 2.78, 2.17, ZI + 0.09, [0.12, 0, 0]);
  const sc = screen(mon, 0.72, 0.4, 1);
  sc.rotation.x = 0.12;
  sc.position.set(2.78, 2.17, ZI + 0.118);
  g.add(sc);
  h.lights.push(
    bulb('#ffe0b4', 9, [0.3, 2.3, 0.4], 5.5),
    bulb('#ffe4bc', 5, [2.78, 1.4, -1.1], 2.8, { around: true }),
    spot('#ffd890', 80, [4.6, 3.6, 2.2], [4.85, 0.8, -0.6], 34, 0.6, { around: true, shadow: true }),
    bulb('#e85ad0', 3.4, [CX, 0.5, 0.75], 2.6, { around: true }),
    bulb('#ffd27a', 4, [CX, 1.9, -1.1], 2.6, { around: true }),
  );
  return h.done();
}
const Z = (z1: number) => z1 + 1.75;

// ——— El estudio del informativo ———
/** La pantalla gigante: mapamundi de puntos, ondas y rótulo. */
const videoWall = () =>
  canvasTex(1024, 512, (c) => {
    const k = c.createLinearGradient(0, 0, 1024, 512);
    k.addColorStop(0, '#071436');
    k.addColorStop(0.55, '#0e3a8a');
    k.addColorStop(1, '#0a1a4a');
    c.fillStyle = k;
    c.fillRect(0, 0, 1024, 512);
    c.lineWidth = 2;
    for (let i = 0; i < 22; i++) {
      c.strokeStyle = `rgba(120,190,255,${0.07 + (i % 4) * 0.05})`;
      c.beginPath();
      for (let x = 0; x <= 1024; x += 16) c.lineTo(x, 300 + i * 7 + Math.sin(x / 120 + i * 0.32) * (40 - i));
      c.stroke();
    }
    const blobs: [number, number, number, number][] = [[250, 150, 95, 60], [310, 300, 48, 85], [520, 130, 60, 38], [535, 240, 62, 85], [690, 140, 150, 65], [800, 300, 52, 32], [640, 215, 30, 34]];
    for (let y = 40; y < 400; y += 11)
      for (let x = 60; x < 970; x += 11)
        if (blobs.some(([a, b, p, q]) => ((x - a) / p) ** 2 + ((y - b) / q) ** 2 + 0.14 * Math.sin(x / 19) * Math.cos(y / 13) < 1)) {
          c.fillStyle = 'rgba(150,215,255,0.8)';
          c.fillRect(x, y, 5, 5);
        }
    c.fillStyle = '#d8232a';
    c.fillRect(0, 432, 1024, 80);
    c.fillStyle = '#ffffff';
    c.fillRect(0, 426, 1024, 6);
    c.font = 'bold 54px Arial, sans-serif';
    c.textBaseline = 'middle';
    c.fillText('NEWS 24', 48, 474);
    c.font = 'bold 34px Arial, sans-serif';
    c.fillText('LIVE  •  23:00', 700, 474);
  });
/** Paneles acústicos en cuña, gris y azul. */
const foam = (kit: Kit) =>
  kit.mat('se:espuma', () => {
    const map = canvasTex(256, 256, (c) => {
      for (let y = 0; y < 2; y++)
        for (let x = 0; x < 2; x++)
          for (let i = 0; i < 8; i++) {
            const v = i % 2 ? 0 : 1;
            c.fillStyle = v ? '#d6d9de' : '#8a8f98';
            if ((x + y) % 2) c.fillRect(x * 128 + i * 16, y * 128, 16, 128);
            else c.fillRect(x * 128, y * 128 + i * 16, 128, 16);
          }
      c.strokeStyle = '#3a3d44';
      c.lineWidth = 3;
      c.strokeRect(0, 0, 128, 128);
      c.strokeRect(128, 128, 128, 128);
    });
    map.wrapS = map.wrapT = THREE.RepeatWrapping;
    const m = new THREE.MeshStandardMaterial({ map, color: '#4a5262', roughness: 1 });
    m.userData.tile = 1.0;
    return m;
  });

function studio(ctx: PlaceCtx): PlaceOut {
  const { kit } = ctx;
  const wall = foam(kit);
  const fl = kit.textured('se:plato', 'linoleum', '#4a4e58', { roughness: 0.28 });
  const h = hall(ctx, {
    h: 2.9, x1: 5.9, z1: 3.1, wall, base: { m: black(kit), h: 0.16 }, floor: fl, under: '#101216', cut: kit.plain('#7a828e', 0.7), env: 0.3,
    view: { r: 10.3, target: [1.45, 0.8, 0.2] },
    lamp: spot('#e6eeff', 92, [1.6, 6.4, 4.6], [1.2, 0, -0.2], 46, 0.85, { shadow: true }),
  });
  const { P, S, g } = h;
  // Pantalla gigante, tarima y mesa del informativo
  const VX = 3.9;
  P.add(rb(3.3, 1.72, 0.1, 0.015), black(kit), VX, 1.55, ZI + 0.06);
  at(g, screen(videoWall(), 3.2, 1.6, 0.95), VX, 1.55, ZI + 0.115);
  for (let i = 1; i < 4; i++) P.add(bx(0.006, 1.6, 0.002), black(kit), VX - 1.6 + i * 0.8, 1.55, ZI + 0.117);
  P.add(bx(3.2, 0.006, 0.002), black(kit), VX, 1.55, ZI + 0.117);
  P.add(rb(3.4, 0.16, 1.55, 0.02), kit.plain('#1b2230', 0.12, 0.3), VX, 0.08, -0.75);
  P.add(rb(3.42, 0.018, 0.02, 0.004), glow(kit, '#3f8aff', 2.2), VX, 0.13, 0.03);
  shade(g, VX, 0.02, 3.4, 0.4, 0, 0.6);
  const arc = (r0: number, r1: number, y: number, hh: number, m: THREE.Material) => {
    const s = new THREE.Shape();
    const a0 = PI * 0.17;
    const a1 = PI * 0.83;
    s.absarc(0, 0, r1, a0, a1, false);
    s.absarc(0, 0, r0, a1, a0, true);
    s.closePath();
    P.add(new THREE.ExtrudeGeometry(s, { depth: hh, bevelEnabled: false, curveSegments: 40 }), m, VX, y, -1.35, [PI / 2, 0, 0]);
  };
  arc(0.82, 1.24, 0.98, 0.04, kit.plain('#dfe8f2', 0.08, 0.1));
  arc(1.12, 1.16, 0.94, 0.7, kit.plain('#e8ecf2', 0.2));
  arc(1.16, 1.168, 0.62, 0.05, glow(kit, '#3f8aff', 2));
  arc(1.16, 1.168, 0.34, 0.02, glow(kit, '#d8232a', 1.8));
  for (const s of [-1, 1]) {
    P.add(rb(0.26, 0.17, 0.012, 0.004), black(kit), VX + s * 0.42, 1.07, -0.42, [-0.45, 0, 0]);
    P.add(rb(0.21, 0.004, 0.29, 0.001), kit.plain('#f7f5ee', 0.8), VX + s * 0.14, 0.986, -0.33, [0, s * 0.2, 0]);
    P.add(cyl(0.03, 0.026, 0.1, 18), kit.mat('se:cristal', () => new THREE.MeshStandardMaterial({ color: '#e8eef0', roughness: 0.05, transparent: true, opacity: 0.42 })), VX + s * 0.66, 1.03, -0.5);
    // Sillas de los presentadores
    P.add(rb(0.44, 0.07, 0.42, 0.03), kit.leather('#23262d'), VX + s * 0.45, 0.62, -0.98);
    P.add(rb(0.42, 0.52, 0.07, 0.03), kit.leather('#23262d'), VX + s * 0.45, 0.93, -1.18, [-0.08, 0, 0]);
    P.add(cyl(0.025, 0.025, 0.4, 12), steel(kit), VX + s * 0.45, 0.4, -0.98);
    P.add(cyl(0.2, 0.22, 0.03, 26), steel(kit), VX + s * 0.45, 0.18, -0.98);
  }
  // Las cámaras, con su teleprónter, y el puesto de realización
  at(g, tvCamera(kit), 3.05, 0, 1.55, PI + 0.42);
  at(g, tvCamera(kit), 4.85, 0, 1.45, PI - 0.5);
  shade(g, 3.05, 1.55, 0.95, 0.95, 0, 0.7);
  shade(g, 4.85, 1.45, 0.95, 0.95, 0, 0.7);
  const cable = (pts: [number, number][]) => P.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(([x, z]) => new THREE.Vector3(x, 0.016, z))), 40, 0.012, 7), black(kit), 0, 0, 0);
  cable([[3.05, 1.75], [2.7, 2.2], [2.3, 2.0], [2.1, 2.5], [2.6, 2.8], [3.6, 2.6], [4.3, 2.9]]);
  cable([[4.85, 1.65], [5.1, 2.1], [4.7, 2.4], [5.0, 2.8], [5.7, 2.7]]);
  at(g, directorChair(kit, '#1d1f26'), 2.35, 0, 0.75, PI - 0.7);
  shade(g, 2.35, 0.75, 0.6, 0.5, 0, 0.6);
  // Monitores de control en la pared de la izquierda
  const shots = [
    monitorTex((c) => {
      ['#d8d8d8', '#d8d020', '#20c8c8', '#20b83a', '#c030b0', '#c82a2a', '#2a3ac8'].forEach((q, i) => {
        c.fillStyle = q;
        c.fillRect(i * 69, 0, 69, 200);
      });
      c.fillStyle = '#101010';
      c.fillRect(0, 200, 480, 70);
    }),
    monitorTex((c) => {
      c.fillStyle = '#0e3a8a';
      c.fillRect(0, 0, 480, 270);
      c.fillStyle = '#e8ecf2';
      c.fillRect(80, 190, 320, 80);
      c.fillStyle = '#2a2a34';
      for (const x of [170, 310]) {
        c.beginPath();
        c.arc(x, 110, 30, 0, PI * 2);
        c.fill();
        c.fillRect(x - 48, 142, 96, 60);
      }
    }),
  ];
  for (let i = 0; i < 4; i++) {
    const z = 2.12 + (i % 2) * 0.62;
    const y = 1.35 + Math.floor(i / 2) * 0.42;
    P.add(rb(0.05, 0.38, 0.58, 0.01), black(kit), -1.67, y, z);
    at(g, screen(shots[(i + Math.floor(i / 2)) % 2], 0.54, 0.31, 0.9), -1.643, y, z, PI / 2);
  }
  P.add(rb(0.5, 0.05, 1.3, 0.01), kit.plain('#2c3138', 0.5), -1.42, 0.78, 2.43);
  for (const z of [1.85, 3.0]) P.add(rb(0.46, 0.76, 0.05, 0.01), kit.plain('#2c3138', 0.5), -1.42, 0.38, z);
  P.add(rb(0.36, 0.05, 0.95, 0.01), black(kit), -1.4, 0.825, 2.43, [0, 0, -0.12]);
  for (let i = 0; i < 14; i++) for (let j = 0; j < 3; j++) P.add(rb(0.03, 0.012, 0.03, 0.004), glow(kit, ['#ff4a34', '#ffb03a', '#3fd07a', '#3fa6ff', '#e8ecf2'][(i * 3 + j) % 5], 0.9), -1.5 + j * 0.075, 0.862 - (j - 1) * 0.009, 2.02 + i * 0.063);
  shade(g, -1.42, 2.43, 0.5, 1.3);
  // Parrilla de focos sobre el fondo
  truss(kit, S, -1.6, 1.79, 2.72, ZI + 0.32, [[-1.1, '#fff0d8'], [0, '#bcd8ff'], [1.1, '#fff0d8']]);
  truss(kit, P, 1.8, 5.8, 2.72, ZI + 0.32, [[2.4, '#bcd8ff'], [3.3, '#fff0d8'], [4.4, '#fff0d8'], [5.4, '#bcd8ff']]);
  const air = sign(0.62, 0.22, '#3a0806', '#ff5a44', [['ON AIR', 0.54, 110]]);
  const am = air.material as THREE.MeshStandardMaterial;
  am.emissive = new THREE.Color('#ffffff');
  am.emissiveMap = am.map;
  am.emissiveIntensity = 1.4;
  if (!h.flatL) at(h.shell, air, ZI + 0.012, 2.2, 0.9, PI / 2);
  h.lights.push(
    bulb('#e2ebff', 9, [0.3, 2.4, 0.4], 5.5),
    bulb('#4a8cff', 8, [VX, 1.6, -0.9], 3.6, { around: true }),
    spot('#fff2dc', 70, [3.9, 3.8, 1.8], [3.9, 0.8, -0.8], 36, 0.6, { around: true, shadow: true }),
    bulb('#6fa8ff', 2.6, [-1.0, 1.6, 2.4], 2.2, { around: true }),
  );
  return h.done();
}

const MAKE: Record<string, (c: PlaceCtx) => PlaceOut> = { dressing, studio };

export const maker: PlaceMaker = {
  era: 'modern',
  tex: [],
  floor: (c) => ({ key: 'linoleum' as TexKey, color: c.v === 'studio' ? '#4a4e58' : '#8a8490', rough: 0.3 }),
  make: (c) => (MAKE[c.v] ?? studio)(c),
  prop(c, p) {
    const { kit } = c;
    if (p.p === 'crate') return flightCase(kit, p.w, p.d);
    if (c.v !== 'dressing') return null;
    if (p.p === 'shelf') {
      const low = inFront(p);
      return rack(p.w, p.d, kit.plain('#e8e3da', 0.4), low ? [0.12, 0.55] : [0.12, 0.55, 1.0, 1.45], low ? 0.98 : 1.9, (P, y, i, room) => wigShelf(kit)(P, y, i, room, p.w - 0.06));
    }
    if (p.p === 'table') return makeupTable(kit, p.w, p.d);
    return null;
  },
};
