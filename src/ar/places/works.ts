// Fase 52: los talleres. La pirotecnia reventada de Ruzafa, la fragua de la espadería (fría), la sala de máquinas de la
// torre del reloj, el obrador de la floristería y la lampistería de Canfranc.
import * as THREE from 'three';
import type { PlacedProp } from '../../game/roomLayout';
import { rng } from '../../game/rng';
import { type Built, bx, canvasTex, cyl, type Kit, lathe, Parts, rb } from '../furniture';
import type { TexKey } from '../textures';
import { bottle, bulb, glow, inFront, photo, type PlaceCtx, type PlaceMaker, type PlaceOut, shade, spot, under } from './common';
import { hall, tileM, ZI } from './hall';

const PI = Math.PI;
const iron = (kit: Kit) => kit.plain('#2b2c2e', 0.5, 0.65);
const steel = (kit: Kit) => kit.plain('#b9bfc4', 0.28, 0.9);
const brass = (kit: Kit) => kit.plain('#c39a48', 0.3, 0.95);
const oldwood = (kit: Kit) => photo(kit, 'oldplanks', '#d8a878', { roughness: 0.85 });
const rope = (kit: Kit) => kit.plain('#c7a56a', 0.95);

/** Estantería abierta: montantes, baldas y lo que lleve cada una. */
export function rack(w: number, d: number, m: THREE.Material, levels: number[], h: number, fill: (P: Parts, y: number, i: number, room: number) => void, back?: THREE.Material): Built {
  const P = new Parts();
  for (const x of [-1, 1]) for (const z of [-1, 1]) P.add(bx(0.045, h, 0.045), m, x * (w / 2 - 0.023), h / 2, z * (d / 2 - 0.023), undefined, true);
  if (back) P.add(bx(w - 0.04, h - 0.1, 0.012), back, 0, h / 2, -d / 2 + 0.008);
  levels.forEach((y, i) => {
    P.add(bx(w, 0.03, d), m, 0, y - 0.015, 0);
    fill(P, y, i, (levels[i + 1] ?? h + 0.3) - y - 0.05);
  });
  return { g: P.build('estanteria'), shadows: under(w, d) };
}
const LEVELS = [0.18, 0.62, 1.06, 1.5];
const LOW = [0.18, 0.62];

/** Banco de trabajo robusto. */
export function workbench(kit: Kit, w: number, d: number, top: (P: Parts, y: number) => void, m = oldwood(kit)): Built {
  const P = new Parts();
  P.add(rb(w, 0.07, d, 0.01), m, 0, 0.82, 0);
  for (const x of [-1, 1]) for (const z of [-1, 1]) P.add(rb(0.09, 0.79, 0.09, 0.01), m, x * (w / 2 - 0.09), 0.395, z * (d / 2 - 0.08), undefined, true);
  P.add(rb(w - 0.14, 0.04, d - 0.12, 0.008), m, 0, 0.24, 0);
  top(P, 0.855);
  return { g: P.build('banco'), shadows: under(w, d, 0.55) };
}

const decal = (map: THREE.Texture, w: number, h: number, extra: Partial<THREE.MeshStandardMaterialParameters> = {}) => new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map, roughness: 0.8, ...extra }));

/** Cartel de chapa o de papel. */
export function sign(w: number, h: number, bg: string, fg: string, lines: [string, number, number][], border = fg) {
  const W = Math.round(512 * Math.min(1, w / h));
  const Hh = Math.round(512 * Math.min(1, h / w));
  const map = canvasTex(W, Hh, (c) => {
    c.fillStyle = bg;
    c.fillRect(0, 0, W, Hh);
    c.strokeStyle = border;
    c.lineWidth = 8;
    c.strokeRect(10, 10, W - 20, Hh - 20);
    c.fillStyle = fg;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    for (const [t, y, s] of lines) {
      c.font = `bold ${s}px Georgia, serif`;
      c.fillText(t, W / 2, Hh * y, W - 40);
    }
  });
  return decal(map, w, h, { roughness: 0.45 });
}
const at = (g: THREE.Group, o: THREE.Object3D, x: number, y: number, z: number, ry = 0) => {
  o.position.set(x, y, z);
  o.rotation.y = ry;
  g.add(o);
};

// ——— Pirotecnia ———
function bomb(kit: Kit, P: Parts, x: number, y: number, z: number, r: number, i = 0) {
  P.add(new THREE.SphereGeometry(r, 18, 14), kit.plain(['#a9743f', '#8f5c32', '#b98650'][i % 3], 0.9), x, y + r, z);
  P.add(new THREE.TorusGeometry(r * 1.005, r * 0.05, 6, 22), rope(kit), x, y + r, z, [0, 0.4 * i, 0]);
  P.add(new THREE.TorusGeometry(r * 1.005, r * 0.05, 6, 22), rope(kit), x, y + r, z, [PI / 2, 0, 0]);
  P.add(cyl(r * 0.09, r * 0.09, r * 0.8, 8), kit.plain('#4a6a3a', 0.9), x, y + r * 2.2, z, [0, 0, 0.3]);
}
const pyroShelf = (kit: Kit) => (P: Parts, y: number, i: number, room: number, w = 0.8) => {
  if (i % 2 === 0) for (let k = 0; k < 4; k++) bomb(kit, P, -w / 2 + 0.14 + k * ((w - 0.28) / 3), y, (k % 2) * 0.05 - 0.02, Math.min(0.085, room / 2.6), k + i);
  else
    for (let k = 0; k < 8; k++) {
      const h = Math.min(room, 0.26 + (k % 3) * 0.03);
      P.add(cyl(0.026, 0.026, h, 14), kit.plain(['#c8302a', '#e0b030', '#2f5fa8', '#3f8a4a'][(k + i) % 4], 0.7), -w / 2 + 0.09 + k * ((w - 0.18) / 7), y + h / 2, 0);
      P.add(new THREE.ConeGeometry(0.03, 0.05, 14), kit.plain('#efe6d0', 0.8), -w / 2 + 0.09 + k * ((w - 0.18) / 7), y + h + 0.025, 0);
    }
};

function pyro(ctx: PlaceCtx): PlaceOut {
  const { kit } = ctx;
  const wall = kit.textured('wo:cal', 'plaster', '#cbb89a', { roughness: 0.95 });
  const br = photo(kit, 'brick', '#c6c8c6');
  const h = hall(ctx, {
    h: 2.7, wall, base: { m: br, h: 0.75 }, floor: photo(kit, 'slabs', '#a89a86'), win: { u: 0.3, w: 0.9, y0: 1.15, h: 0.95 }, frame: oldwood(kit), panes: [2, 2], gap: [3.0, 5.0],
    ceil: oldwood(kit), lamp: spot('#ffe9cc', 125, [1.6, 6.2, 4.6], [1.4, 0, -0.2], 46, 0.85, { shadow: true }),
  });
  const { P, g } = h;
  // El boquete de la explosión, con la calle detrás
  const s = new THREE.Shape();
  s.moveTo(3.0, 0);
  s.lineTo(5.0, 0);
  s.lineTo(5.0, 2.7);
  s.lineTo(3.0, 2.7);
  const r = rng(77);
  const hole = new THREE.Path();
  const edge: [number, number][] = [];
  for (let i = 0; i < 26; i++) {
    const a = (i / 26) * PI * 2;
    const k = 0.86 + r.next() * 0.24;
    edge.push([4.02 + Math.cos(a) * 0.82 * k, Math.max(0.28, 1.28 + Math.sin(a) * 1.0 * k)]);
  }
  edge.forEach(([x, y], i) => (i ? hole.lineTo(x, y) : hole.moveTo(x, y)));
  s.holes.push(hole);
  P.add(new THREE.ExtrudeGeometry(s, { depth: 0.1, bevelEnabled: false }), br, 0, 0, -1.8);
  const crust = new THREE.Shape([[3.0, 0.75], [5.0, 0.75], [5.0, 2.7], [3.0, 2.7]].map(([x, y]) => new THREE.Vector2(x, y)));
  const wide = new THREE.Path();
  edge.forEach(([x, y], i) => {
    const X = 4.02 + (x - 4.02) * (1.13 + 0.1 * Math.sin(i * 2.3));
    const Y = Math.min(2.62, Math.max(0.78, 1.28 + (y - 1.28) * (1.14 + 0.1 * Math.cos(i * 1.7))));
    if (i) wide.lineTo(X, Y);
    else wide.moveTo(X, Y);
  });
  crust.holes.push(wide);
  P.add(new THREE.ExtrudeGeometry(crust, { depth: 0.012, bevelEnabled: false }), wall, 0, 0, ZI - 0.01);
  // La fachada de enfrente, al sol de Fallas
  const street = canvasTex(512, 512, (c) => {
    const k = c.createLinearGradient(0, 0, 0, 512);
    k.addColorStop(0, '#7fb4e6');
    k.addColorStop(1, '#dcecf5');
    c.fillStyle = k;
    c.fillRect(0, 0, 512, 512);
    c.fillStyle = '#d9a35e';
    c.fillRect(0, 90, 300, 422);
    c.fillStyle = '#c9705a';
    c.fillRect(300, 150, 212, 362);
    for (let i = 0; i < 3; i++) for (let j = 0; j < 4; j++) {
      const x = 30 + i * 92;
      const y = 120 + j * 96;
      c.fillStyle = '#3f5a4a';
      c.fillRect(x, y, 46, 66);
      c.fillStyle = '#2a2a2c';
      c.fillRect(x - 8, y + 50, 62, 4);
      for (let q = 0; q < 9; q++) c.fillRect(x - 6 + q * 7, y + 50, 2, 20);
    }
    for (let i = 0; i < 2; i++) for (let j = 0; j < 3; j++) {
      c.fillStyle = '#efe4cc';
      c.fillRect(330 + i * 92, 185 + j * 104, 50, 72);
      c.fillStyle = '#4a6a8a';
      c.fillRect(336 + i * 92, 191 + j * 104, 38, 60);
    }
    for (let i = 0; i < 22; i++) {
      c.fillStyle = i % 2 ? '#d8232a' : '#f2c21a';
      c.beginPath();
      c.moveTo(i * 24, 70 + Math.sin(i / 3.5) * 14);
      c.lineTo(i * 24 + 18, 70 + Math.sin((i + 1) / 3.5) * 14);
      c.lineTo(i * 24 + 9, 98 + Math.sin(i / 3.5) * 14);
      c.fill();
    }
  });
  at(g, decal(street, 2.3, 2.5, { emissive: '#ffffff', emissiveMap: street, emissiveIntensity: 0.42 }), 4.02, 1.3, -1.95);
  // Hollín alrededor del boquete
  const soot = canvasTex(256, 256, (c) => {
    c.clearRect(0, 0, 256, 256);
    const k = c.createRadialGradient(128, 128, 50, 128, 128, 126);
    k.addColorStop(0, 'rgba(12,9,7,0.95)');
    k.addColorStop(0.55, 'rgba(18,14,11,0.6)');
    k.addColorStop(1, 'rgba(20,16,12,0)');
    c.fillStyle = k;
    c.fillRect(0, 0, 256, 256);
  });
  const burn = decal(soot, 3.6, 2.9, { transparent: true, depthWrite: false, roughness: 1 });
  burn.rotation.x = -PI / 2;
  burn.position.set(3.9, 0.018, -0.35);
  burn.renderOrder = 1;
  g.add(burn);
  // Cascotes y ladrillos
  const rr = rng(5);
  for (let i = 0; i < 95; i++) {
    const a = rr.next() * PI;
    const d = 0.1 + rr.next() ** 1.5 * 1.75;
    const x = 4.0 + Math.cos(a) * d * 1.05;
    const z = -1.5 + Math.sin(a) * d;
    const near = Math.max(0, 0.42 - d * 0.32);
    const k = 0.5 + rr.next() * 0.7;
    P.add(rb(0.22 * k, 0.07 * Math.min(1, k + 0.2), 0.11, 0.008), i % 4 ? br : wall, Math.min(5.45, x), 0.04 + rr.next() * near, Math.max(-1.62, z), [rr.next() * 0.9 - 0.45, rr.next() * 3, rr.next() * 0.9 - 0.45]);
  }
  const char = kit.plain('#1a1512', 0.95);
  P.add(rb(0.12, 0.14, 2.5, 0.01), char, 3.55, 0.55, -0.75, [0.42, 0.35, 0.1]);
  P.add(rb(0.12, 0.13, 1.8, 0.01), char, 4.75, 0.34, -0.6, [0.3, -0.5, 0]);
  // Banco de trabajo con carcasas, morteros y cubos de estrellas
  P.add(rb(1.9, 0.07, 0.75, 0.01), oldwood(kit), 3.6, 0.8, 1.55);
  for (const x of [-1, 1]) for (const z of [-1, 1]) P.add(rb(0.09, 0.77, 0.09, 0.01), oldwood(kit), 3.6 + x * 0.85, 0.385, 1.55 + z * 0.29, undefined, true);
  shade(g, 3.6, 1.55, 1.9, 0.75, 0, 0.65);
  [0.15, 0.12, 0.1, 0.12].forEach((q, i) => bomb(kit, P, 2.95 + i * 0.3, 0.835, 1.42 + (i % 2) * 0.12, q, i));
  for (let i = 0; i < 3; i++) P.add(new THREE.TorusGeometry(0.07, 0.022, 8, 22), rope(kit), 4.2, 0.857 + i * 0.03, 1.5, [PI / 2, 0, 0]);
  P.add(rb(0.34, 0.008, 0.46, 0.002), kit.plain('#b08a58', 0.95), 3.75, 0.84, 1.72, [0, 0.3, 0]);
  for (let i = 0; i < 5; i++) {
    const x = 5.15 - (i % 2) * 0.32;
    const z = 0.35 + i * 0.36;
    const q = 0.09 + (i % 3) * 0.025;
    P.add(cyl(q, q, 0.75 + (i % 3) * 0.12, 24), iron(kit), x, 0.38 + (i % 3) * 0.06, z);
    P.add(cyl(q * 0.86, q * 0.86, 0.006, 24), kit.plain('#080808', 1), x, 0.758 + (i % 3) * 0.12, z);
    P.add(cyl(q * 1.5, q * 1.6, 0.05, 24), oldwood(kit), x, 0.025, z);
    shade(g, x, z, q * 3, q * 3, 0, 0.6);
  }
  // Traca colgada de la pared y barriles de pólvora
  for (let i = 0; i < 30; i++) P.add(cyl(0.017, 0.017, 0.075, 8), kit.plain(['#c8302a', '#e0b030', '#2f5fa8', '#3f8a4a', '#d86a2a'][i % 5], 0.8), 2.05 + (i % 15) * 0.058, 2.18 - Math.sin(((i % 15) / 14) * PI) * 0.34 - (i > 14 ? 0.26 : 0), ZI + 0.06, [0, 0, 0.25 * Math.cos(((i % 15) / 14) * PI)]);
  for (const [x, z] of [[2.2, -1.3], [2.72, -1.38], [2.45, -0.88]]) {
    P.add(lathe([[0.17, 0], [0.21, 0.15], [0.22, 0.29], [0.21, 0.43], [0.17, 0.58], [0, 0.565]], 24), oldwood(kit), x, 0, z);
    for (const y of [0.09, 0.2, 0.38, 0.49]) P.add(new THREE.TorusGeometry(0.2 + (Math.abs(y - 0.29) < 0.12 ? 0.018 : 0), 0.008, 6, 28), iron(kit), x, y, z, [PI / 2, 0, 0]);
    shade(g, x, z, 0.5, 0.5, 0, 0.6);
  }
  at(g, sign(0.3, 0.3, '#f07c1a', '#16100a', [['EXPLOSIVO', 0.42, 72], ['1.1 G', 0.68, 84]]), 2.45, 0.34, -0.65);
  const fallas = sign(0.62, 0.86, '#d8481f', '#fff2cf', [['PIROTECNIA', 0.16, 62], ['LLORCA', 0.3, 84], ['Mascletà', 0.58, 54], ['14:00 h', 0.74, 66], ['València', 0.9, 42]]);
  const z = h.left(0.9);
  if (z !== null) {
    fallas.position.set(ZI + 0.012, 1.7, z);
    fallas.rotation.y = PI / 2;
    h.shell.add(fallas);
  }
  h.lights.push(spot('#fff1d6', 60, [4.0, 2.6, -2.6], [3.7, 0, 1.4], 48, 0.6, { around: true }), bulb('#ffd9a8', 8, [0.3, 2.3, 0.3], 5.5));
  return h.done();
}

// ——— Fragua ———
/** Espada ropera: hoja, lazo y pomo (punta hacia +y). */
function rapier(kit: Kit) {
  const P = new Parts();
  P.add(new THREE.ConeGeometry(0.013, 0.98, 4).scale(1, 1, 0.35), steel(kit), 0, 0.62, 0);
  P.add(cyl(0.012, 0.014, 0.13, 10), kit.leather('#3a2418'), 0, 0.05, 0);
  P.add(new THREE.SphereGeometry(0.022, 14, 10), brass(kit), 0, -0.03, 0);
  P.add(cyl(0.007, 0.007, 0.24, 8), brass(kit), 0, 0.13, 0, [0, 0, PI / 2]);
  P.add(new THREE.SphereGeometry(0.055, 16, 8, 0, PI * 2, 0, PI / 2), brass(kit), 0, 0.11, 0);
  P.add(new THREE.TorusGeometry(0.07, 0.005, 6, 20, PI), brass(kit), 0, 0.05, 0, [0, 0, -PI / 2]);
  return P.build('espada');
}
function anvil(kit: Kit, P: Parts, x: number, z: number, r = 0) {
  const m = kit.plain('#4a4d50', 0.38, 0.8);
  P.add(cyl(0.25, 0.28, 0.5, 20), oldwood(kit), x, 0.25, z);
  P.add(rb(0.36, 0.08, 0.2, 0.02), m, x, 0.54, z, [0, r, 0]);
  P.add(rb(0.18, 0.12, 0.12, 0.02), m, x, 0.63, z, [0, r, 0]);
  P.add(rb(0.42, 0.11, 0.15, 0.012), m, x, 0.735, z, [0, r, 0]);
  P.add(new THREE.ConeGeometry(0.066, 0.26, 18), m, x + Math.cos(r) * 0.33, 0.745, z - Math.sin(r) * 0.33, [0, r, -PI / 2]);
  P.add(rb(0.05, 0.05, 0.14, 0.008), iron(kit), x - 0.05, 0.815, z, [0, r + 0.5, 0]);
  P.add(cyl(0.012, 0.014, 0.3, 8), oldwood(kit), x + 0.07, 0.815, z + 0.07, [0, r + 0.5, PI / 2]);
}
const swordRack = (kit: Kit) => (P: Parts, y: number, i: number, _room: number, w = 0.8) => {
  if (i === 0) for (let k = 0; k < 5; k++) P.add(rb(0.05, 0.05, w * 0.9, 0.008), k % 2 ? iron(kit) : steel(kit), 0, y + 0.03 + (k > 2 ? 0.055 : 0), -0.08 + (k % 3) * 0.075, [0, PI / 2, 0]);
  else if (i === 1) for (let k = 0; k < 4; k++) {
    P.add(new THREE.SphereGeometry(0.055, 16, 8, 0, PI * 2, 0, PI / 2), brass(kit), -w / 2 + 0.13 + k * ((w - 0.26) / 3), y, 0);
    P.add(cyl(0.011, 0.013, 0.13, 8), kit.leather('#3a2418'), -w / 2 + 0.13 + k * ((w - 0.26) / 3), y + 0.11, 0);
  } else for (let k = 0; k < 3; k++) {
    P.add(rb(0.17, 0.12 + (k % 2) * 0.05, 0.2, 0.01), k % 2 ? oldwood(kit) : iron(kit), -w / 2 + 0.17 + k * ((w - 0.34) / 2), y + 0.07, 0);
    P.add(cyl(0.035, 0.035, 0.16, 14), kit.plain('#6a5a3a', 0.6), -w / 2 + 0.3 + k * ((w - 0.34) / 2.6), y + 0.08, 0.08);
  }
};

function forge(ctx: PlaceCtx): PlaceOut {
  const { kit } = ctx;
  const wall = photo(kit, 'stone', '#a08e78');
  const h = hall(ctx, { h: 2.85, wall, floor: photo(kit, 'slabs', '#8c8276'), under: '#1c1916', win: { u: 0.3, w: 0.8, y0: 1.25, h: 0.95 }, frame: iron(kit), panes: [3, 4], ceil: oldwood(kit), env: 0.32 });
  const { P, g } = h;
  const br = photo(kit, 'brick', '#a8968c');
  const I = iron(kit);
  // El hogar, frío y con la ceniza gris, bajo su campana
  P.add(bx(1.7, 0.78, 1.0), br, 3.75, 0.39, ZI + 0.5);
  P.add(rb(1.8, 0.07, 1.1, 0.01), photo(kit, 'stone', '#8d8378'), 3.75, 0.81, ZI + 0.53);
  P.add(bx(1.05, 0.02, 0.62), kit.plain('#141210', 1), 3.75, 0.853, ZI + 0.52);
  const r = rng(12);
  for (let i = 0; i < 60; i++) P.add(new THREE.DodecahedronGeometry(0.03 + r.next() * 0.028), kit.plain(['#1b1a19', '#2a2826', '#4a4744'][i % 3], 1), 3.75 + (r.next() - 0.5) * 0.92, 0.875 + r.next() * 0.035, ZI + 0.52 + (r.next() - 0.5) * 0.5, [r.next() * 3, r.next() * 3, 0]);
  const hood = new THREE.CylinderGeometry(0.32, 1.15, 0.75, 4, 1, true).rotateY(PI / 4).scale(1.02, 1, 0.66);
  P.add(hood, kit.mat('wo:campana', () => new THREE.MeshStandardMaterial({ color: '#33322f', roughness: 0.55, metalness: 0.6, side: THREE.DoubleSide })), 3.75, 1.95, ZI + 0.55);
  P.add(bx(0.46, 0.55, 0.3), br, 3.75, 2.58, ZI + 0.3);
  P.add(rb(1.72, 0.05, 1.12, 0.01), I, 3.75, 1.57, ZI + 0.56);
  for (const x of [-1, 1]) P.add(cyl(0.022, 0.022, 0.75, 10), I, 3.75 + x * 0.8, 1.2, ZI + 1.06);
  shade(g, 3.75, ZI + 0.55, 1.9, 1.15, 0, 0.75);
  // Fuelle
  const bel = new THREE.Shape();
  bel.moveTo(-0.5, 0);
  bel.bezierCurveTo(-0.4, 0.32, 0.3, 0.32, 0.45, 0.06);
  bel.lineTo(0.45, -0.06);
  bel.bezierCurveTo(0.3, -0.32, -0.4, -0.32, -0.5, 0);
  for (const [y, m] of [[0.62, oldwood(kit)], [0.98, oldwood(kit)]] as const) P.add(new THREE.ExtrudeGeometry(bel, { depth: 0.035, bevelEnabled: false }).rotateX(PI / 2), m, 5.05, y, -0.75, [0, 0.9, y > 0.8 ? 0.14 : 0]);
  for (let i = 0; i < 5; i++) P.add(new THREE.ExtrudeGeometry(bel, { depth: 0.04, bevelEnabled: false }).rotateX(PI / 2).scale(i % 2 ? 0.86 : 0.95, 1, i % 2 ? 0.86 : 0.95), kit.leather('#5a3a24'), 5.05, 0.67 + i * 0.06, -0.75, [0, 0.9, i * 0.025]);
  for (const [x, z] of [[4.85, -0.5], [5.28, -1.0]]) P.add(rb(0.07, 0.62, 0.07, 0.008), oldwood(kit), x, 0.31, z);
  shade(g, 5.05, -0.75, 0.9, 0.7, 0.9, 0.6);
  anvil(kit, P, 3.0, 0.35, 0.3);
  shade(g, 3.0, 0.35, 0.65, 0.6);
  // Tina de temple
  P.add(lathe([[0.3, 0], [0.33, 0.3], [0.32, 0.62], [0.29, 0.62], [0.29, 0.52], [0, 0.52]], 28), oldwood(kit), 4.2, 0, 0.4);
  P.add(cyl(0.288, 0.288, 0.01, 28), kit.plain('#1c2a2e', 0.05, 0.2), 4.2, 0.53, 0.4);
  for (const y of [0.12, 0.48]) P.add(new THREE.TorusGeometry(0.33, 0.01, 6, 32), I, 4.2, y, 0.4, [PI / 2, 0, 0]);
  shade(g, 4.2, 0.4, 0.72, 0.72);
  // Piedra de afilar
  P.add(cyl(0.34, 0.34, 0.09, 36), photo(kit, 'stone', '#b5ada0'), 5.0, 0.72, 1.35, [0, 0, PI / 2]);
  P.add(cyl(0.02, 0.02, 0.46, 10), I, 5.0, 0.72, 1.35, [0, 0, PI / 2]);
  for (const s of [-1, 1]) for (const q of [-1, 1]) P.add(rb(0.06, 0.9, 0.06, 0.008), oldwood(kit), 5.0 + s * 0.14, 0.4, 1.35 + q * 0.2, [q * 0.42, 0, 0], true);
  shade(g, 5.0, 1.35, 0.5, 0.9);
  // Mesa de montaje con espadas en curso
  P.add(rb(1.6, 0.07, 0.7, 0.01), oldwood(kit), 3.3, 0.8, 1.75);
  for (const x of [-1, 1]) for (const z of [-1, 1]) P.add(rb(0.09, 0.77, 0.09, 0.01), oldwood(kit), 3.3 + x * 0.7, 0.385, 1.75 + z * 0.26, undefined, true);
  shade(g, 3.3, 1.75, 1.6, 0.7, 0, 0.65);
  for (let i = 0; i < 3; i++) {
    const e = rapier(kit);
    e.position.set(2.75 + i * 0.03, 0.85, 1.55 + i * 0.17);
    e.rotation.set(0, 0.05 * (i - 1), -PI / 2);
    e.rotation.order = 'YZX';
    g.add(e);
  }
  // La panoplia: abanico de espadas y rodela, en la pared del fondo a la izquierda del hogar
  P.add(cyl(0.2, 0.2, 0.03, 32), steel(kit), 2.4, 1.75, ZI + 0.05, [PI / 2, 0, 0]);
  P.add(new THREE.SphereGeometry(0.06, 16, 10), brass(kit), 2.4, 1.75, ZI + 0.06);
  for (let i = 0; i < 6; i++) {
    const e = rapier(kit);
    const a = (i / 6) * PI * 2 + 0.52;
    e.position.set(2.4 - Math.sin(a) * 0.62, 1.75 + Math.cos(a) * 0.62, ZI + 0.03);
    e.rotation.z = a + PI;
    e.scale.setScalar(0.62);
    g.add(e);
  }
  // Tenazas y martillos colgados
  P.add(rb(0.75, 0.05, 0.03, 0.006), I, 5.0, 1.72, ZI + 0.04);
  for (let i = 0; i < 5; i++) {
    const x = 4.72 + i * 0.14;
    P.add(cyl(0.009, 0.009, 0.45, 8), i % 2 ? oldwood(kit) : I, x, 1.47, ZI + 0.05);
    P.add(i % 2 ? rb(0.11, 0.05, 0.05, 0.008) : new THREE.TorusGeometry(0.03, 0.009, 6, 14, PI * 1.5), I, x, i % 2 ? 1.25 : 1.22, ZI + 0.05);
  }
  const z = h.left(1.3);
  if (z !== null) for (const [q, y] of [[-1, 0], [1, 0]] as const) {
    const e = rapier(kit);
    e.position.set(ZI + 0.03, 1.38 + y, z + q * 0.34);
    e.rotation.set(-q * 0.7, PI / 2, 0, 'XYZ');
    h.shell.add(e);
  }
  h.lights.push(spot('#ffe6c8', 75, [3.6, 3.8, 2.6], [3.6, 0.6, -0.4], 46, 0.8, { around: true, shadow: true }), bulb('#ffcf98', 13, [0.4, 2.4, 0.3], 6), bulb('#ffb870', 5, [3.4, 2.0, 1.4], 4, { around: true }));
  return h.done();
}

// ——— Torre del reloj ———
/** Rueda dentada con radios. */
export function gear(R: number, teeth: number, depth: number, spokes = 5) {
  const s = new THREE.Shape();
  const t = Math.min(R * 0.12, (PI * R) / teeth);
  for (let i = 0; i < teeth; i++) {
    const a = (i / teeth) * PI * 2;
    const w = (PI * 2) / teeth;
    for (const [da, r] of [[0, R - t], [0.28 * w, R - t], [0.38 * w, R], [0.62 * w, R], [0.72 * w, R - t]] as const) {
      const x = Math.cos(a + da) * r;
      const y = Math.sin(a + da) * r;
      if (i || da) s.lineTo(x, y);
      else s.moveTo(x, y);
    }
  }
  if (R > 0.1)
    for (let i = 0; i < spokes; i++) {
      const p = new THREE.Path();
      const a0 = (i / spokes) * PI * 2 + 0.14;
      const a1 = ((i + 1) / spokes) * PI * 2 - 0.14;
      p.absarc(0, 0, R * 0.74, a0, a1, false);
      p.absarc(0, 0, R * 0.26, a1 - 0.12, a0 + 0.12, true);
      s.holes.push(p);
    }
  return new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: false, curveSegments: 8 }).translate(0, 0, -depth / 2);
}

function clockShelf(kit: Kit) {
  return (P: Parts, y: number, i: number, room: number, w = 0.8) => {
    for (let k = 0; k < 3; k++) {
      const x = -w / 2 + 0.16 + k * ((w - 0.32) / 2);
      if ((k + i) % 3 === 2) P.add(gear(0.1, 22, 0.012), brass(kit), x, y + 0.1, 0.02, [-0.25, 0, 0]);
      else {
        const h = Math.min(room, 0.3);
        P.add(rb(0.19, h * 0.75, 0.12, 0.02), kit.darkWood(), x, y + h * 0.375, 0);
        P.add(cyl(0.095, 0.095, 0.12, 24).rotateX(PI / 2), kit.darkWood(), x, y + h * 0.72, 0);
        P.add(cyl(0.068, 0.068, 0.006, 28), kit.plain('#f1e8d0', 0.4), x, y + h * 0.68, 0.063, [PI / 2, 0, 0]);
        P.add(new THREE.TorusGeometry(0.07, 0.006, 6, 28), brass(kit), x, y + h * 0.68, 0.065);
        P.add(bx(0.004, 0.05, 0.003), iron(kit), x - 0.008, y + h * 0.68 + 0.02, 0.068, [0, 0, 0.35]);
      }
    }
  };
}

function tower(ctx: PlaceCtx): PlaceOut {
  const { kit } = ctx;
  const wall = photo(kit, 'brick', '#cfd2d0');
  const wd = oldwood(kit);
  const h = hall(ctx, { h: 3.3, wall, floor: photo(kit, 'oldplanks', '#a88e76', { roughness: 0.65 }), under: '#241d17', win: { u: 0.3, w: 0.7, y0: 1.35, h: 1.0 }, frame: wd, panes: [2, 3], ceil: wd, holes: [{ u: 4.05, w: 2.3, y0: 0.62, h: 2.3 }], view: { r: 10, target: [1.35, 0.95, 0.1] }, env: 0.32 });
  const { P, g } = h;
  const I = iron(kit);
  const B = brass(kit);
  // La esfera, vista por dentro (los números, del revés) y a contraluz: las 23:47
  const dial = canvasTex(1024, 1024, (c) => {
    c.translate(1024, 0);
    c.scale(-1, 1);
    const k = c.createRadialGradient(512, 512, 60, 512, 512, 512);
    k.addColorStop(0, '#fff2cf');
    k.addColorStop(1, '#d9bd86');
    c.fillStyle = k;
    c.fillRect(0, 0, 1024, 1024);
    c.translate(512, 512);
    c.strokeStyle = c.fillStyle = '#2a2018';
    for (const [r, w] of [[500, 14], [452, 6], [318, 6], [90, 8]]) {
      c.lineWidth = w;
      c.beginPath();
      c.arc(0, 0, r, 0, PI * 2);
      c.stroke();
    }
    for (let i = 0; i < 60; i++) {
      c.save();
      c.rotate((i / 60) * PI * 2);
      c.fillRect(-(i % 5 ? 2 : 5), -494, i % 5 ? 4 : 10, 40);
      c.restore();
    }
    c.font = 'bold 92px Georgia, serif';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    ['XII', 'I', 'II', 'III', 'IIII', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'].forEach((t, i) => {
      c.save();
      c.rotate((i / 12) * PI * 2);
      c.fillText(t, 0, -385);
      c.restore();
    });
    c.lineWidth = 5;
    for (let i = 0; i < 12; i++) {
      c.save();
      c.rotate(((i + 0.5) / 12) * PI * 2);
      c.beginPath();
      c.moveTo(0, -90);
      c.lineTo(0, -318);
      c.stroke();
      c.restore();
    }
    const hand = (a: number, l: number, w: number) => {
      c.save();
      c.rotate(a);
      c.beginPath();
      c.moveTo(-w, 70);
      c.lineTo(-w * 0.6, -l * 0.7);
      c.lineTo(0, -l);
      c.lineTo(w * 0.6, -l * 0.7);
      c.lineTo(w, 70);
      c.fill();
      c.restore();
    };
    hand(((11 + 47 / 60) / 12) * PI * 2, 290, 20);
    hand((47 / 60) * PI * 2, 440, 13);
    c.beginPath();
    c.arc(0, 0, 34, 0, PI * 2);
    c.fill();
  });
  const face = new THREE.Mesh(new THREE.CircleGeometry(1.1, 64), new THREE.MeshStandardMaterial({ map: dial, emissive: '#ffffff', emissiveMap: dial, emissiveIntensity: 0.55, roughness: 0.4 }));
  face.position.set(4.05, 1.77, -1.755);
  g.add(face);
  P.add(new THREE.TorusGeometry(1.13, 0.05, 12, 72), I, 4.05, 1.77, -1.72);
  // Enjutas de la abertura cuadrada
  const sp = new THREE.Shape();
  sp.moveTo(-1.15, -1.15);
  sp.lineTo(1.15, -1.15);
  sp.lineTo(1.15, 1.15);
  sp.lineTo(-1.15, 1.15);
  const ci = new THREE.Path();
  ci.absarc(0, 0, 1.1, 0, PI * 2, false);
  sp.holes.push(ci);
  P.add(new THREE.ExtrudeGeometry(sp, { depth: 0.08, bevelEnabled: false, curveSegments: 40 }), wall, 4.05, 1.77, -1.79);
  // La máquina: bastidor de hierro con su tren de ruedas y el eje hasta la esfera
  const mz = -0.15;
  for (const s of [-1, 1]) {
    P.add(rb(1.9, 0.07, 0.07, 0.01), I, 4.0, 0.62, mz + s * 0.36);
    P.add(rb(1.9, 0.07, 0.07, 0.01), I, 4.0, 1.62, mz + s * 0.36);
    for (const x of [-0.92, 0, 0.92]) P.add(cyl(0.032, 0.04, 1.62, 12), I, 4.0 + x, 0.81, mz + s * 0.36);
    for (const x of [-0.92, 0.92]) P.add(new THREE.SphereGeometry(0.055, 14, 10), B, 4.0 + x, 1.7, mz + s * 0.36);
  }
  for (const x of [-0.92, 0.92]) for (const y of [0.62, 1.62]) P.add(rb(0.07, 0.07, 0.72, 0.01), I, 4.0 + x, y, mz);
  const wheels: [number, number, number, number, number][] = [[3.45, 1.08, 0.18, 0.4, 56], [4.0, 1.25, 0.18, 0.18, 26], [4.42, 1.08, 0.18, 0.28, 40], [3.72, 1.42, -0.1, 0.17, 24], [4.2, 1.46, -0.1, 0.24, 34], [3.4, 1.0, -0.16, 0.26, 36], [4.55, 1.3, -0.16, 0.14, 20]];
  for (const [x, y, z, R, t] of wheels) {
    P.add(gear(R, t, 0.03), B, x, y, mz + z, [0, 0, x * 7]);
    P.add(cyl(0.017, 0.017, 0.74, 10), steel(kit), x, y, mz, [PI / 2, 0, 0]);
    P.add(cyl(0.04, 0.04, 0.05, 14), steel(kit), x, y, mz + z, [PI / 2, 0, 0]);
  }
  P.add(cyl(0.022, 0.022, 1.3, 12), steel(kit), 4.05, 1.77, -1.08, [PI / 2, 0, 0]);
  P.add(gear(0.16, 22, 0.03), B, 4.05, 1.77, -0.45);
  // Tambor con su cable y las pesas
  P.add(cyl(0.11, 0.11, 0.5, 22), wd, 3.45, 1.08, mz - 0.05, [PI / 2, 0, 0]);
  for (let i = 0; i < 9; i++) P.add(new THREE.TorusGeometry(0.114, 0.007, 6, 22), steel(kit), 3.45, 1.08, mz - 0.22 + i * 0.03);
  for (const [x, z, y] of [[2.6, -1.25, 0.85], [2.95, -1.3, 1.35]] as const) {
    P.add(cyl(0.005, 0.005, 3.2 - y, 6), steel(kit), x, (3.2 + y) / 2, z);
    P.add(cyl(0.11, 0.11, 0.42, 24), I, x, y - 0.2, z);
    P.add(new THREE.TorusGeometry(0.03, 0.007, 6, 14), I, x, y + 0.04, z);
  }
  // Péndulo
  P.add(cyl(0.012, 0.012, 1.15, 8), steel(kit), 4.7, 0.98, mz + 0.42, [0, 0, 0.12]);
  P.add(cyl(0.17, 0.17, 0.05, 32), B, 4.77, 0.42, mz + 0.42, [PI / 2, 0, 0]);
  shade(g, 4.0, mz, 2.05, 0.95, 0, 0.75);
  // Vigas del techo, contra el fondo
  P.add(rb(3.7, 0.18, 0.16, 0.015), wd, 3.72, h.H - 0.12, ZI + 0.12);
  for (const x of [2.1, 5.35]) P.add(rb(0.14, 0.14, 0.9, 0.012), wd, x, h.H - 0.42, ZI + 0.35, [-0.8, 0, 0]);
  // Banco del relojero, con su lámpara, y escalera de mano
  P.add(rb(1.2, 0.06, 0.6, 0.01), wd, 2.6, 0.8, 1.95);
  for (const x of [-1, 1]) for (const z of [-1, 1]) P.add(rb(0.07, 0.77, 0.07, 0.008), wd, 2.6 + x * 0.52, 0.385, 1.95 + z * 0.22, undefined, true);
  shade(g, 2.6, 1.95, 1.2, 0.6);
  for (let i = 0; i < 6; i++) P.add(gear(0.035 + (i % 3) * 0.02, 14 + i * 2, 0.008), B, 2.25 + i * 0.13, 0.836, 1.85 + (i % 2) * 0.18, [-PI / 2, 0, i]);
  P.add(cyl(0.07, 0.08, 0.02, 18), I, 3.05, 0.84, 1.8);
  P.add(cyl(0.008, 0.008, 0.38, 8), B, 3.05, 1.03, 1.8);
  P.add(new THREE.CylinderGeometry(0.035, 0.1, 0.1, 20, 1, true), kit.mat('wo:pantalla', () => new THREE.MeshStandardMaterial({ color: '#1c5b3d', roughness: 0.3, side: THREE.DoubleSide })), 2.98, 1.22, 1.8, [0, 0, -0.4]);
  P.add(new THREE.SphereGeometry(0.03, 12, 10), glow(kit, '#ffe2b0', 2), 2.97, 1.19, 1.8);
  h.lights.push(bulb('#ffdca6', 7, [4.05, 1.8, -1.2], 4.2, { around: true }), bulb('#ffd29a', 5, [2.95, 1.15, 1.8], 3, { around: true, shadow: true }), bulb('#ffd6a8', 20, [0.3, 2.7, 0.3], 7), spot('#ffe6c4', 110, [3.6, 4.4, 2.8], [3.9, 0.7, -0.2], 44, 0.7, { around: true, shadow: true }));
  return h.done();
}

// ——— Floristería ———
const ROSES = ['#b3122a', '#c81e3a', '#a00f24'];
function bucket(kit: Kit, P: Parts, x: number, y: number, z: number, n: number, seed: number, colors = ROSES, s = 1) {
  const zinc = kit.plain('#9fa9ad', 0.4, 0.75);
  P.add(lathe([[0.1 * s, 0], [0.135 * s, 0.3 * s], [0.142 * s, 0.31 * s], [0.13 * s, 0.31 * s], [0, 0.25 * s]], 22), zinc, x, y, z);
  const r = rng(seed);
  const stem = kit.plain('#2f5a34', 0.9);
  const leaf = kit.plain('#3a7040', 0.8);
  for (let i = 0; i < n; i++) {
    const a = i * 2.4;
    const d = Math.sqrt(i / n) * 0.15 * s;
    const top = y + (0.62 - (d / s) * 0.7) * s + r.next() * 0.03;
    const X = x + Math.cos(a) * d;
    const Z = z + Math.sin(a) * d;
    P.add(new THREE.CylinderGeometry(0.004, 0.004, top - y - 0.2 * s, 4), stem, X, (top + y + 0.2 * s) / 2, Z);
    const c = kit.plain(colors[i % colors.length], 0.7);
    P.add(new THREE.SphereGeometry(0.032 * s, 8, 6).scale(1, 1.05, 1), c, X, top, Z);
    P.add(new THREE.TorusGeometry(0.021 * s, 0.012 * s, 5, 8), c, X, top + 0.018 * s, Z, [PI / 2 + 0.25, 0, a]);
    if (i % 2) P.add(new THREE.SphereGeometry(0.03 * s, 6, 4).scale(1.3, 0.25, 0.7), leaf, X + Math.cos(a) * 0.03, top - 0.07 * s, Z + Math.sin(a) * 0.03, [0, -a, 0.5]);
  }
}
const flowerShelf = (kit: Kit) => (P: Parts, y: number, i: number, _room: number, w = 0.8) => {
  if (i === 3) return void [0, 1, 2, 3].forEach((k) => P.add(cyl(0.05, 0.05, 0.1, 18), kit.plain(['#c8102e', '#e8c9a0', '#d98a9a', '#f2efe8'][k], 0.6), -w / 2 + 0.13 + k * ((w - 0.26) / 3), y + 0.05, 0));
  for (let k = 0; k < 4; k++) {
    const x = -w / 2 + 0.13 + k * ((w - 0.26) / 3);
    if ((k + i) % 2) P.add(lathe([[0.05, 0], [0.055, 0.02], [0.04, 0.14], [0.06, 0.24], [0.054, 0.24], [0, 0.03]], 20), kit.plain(['#7fb0a0', '#d8e4e6', '#b7c9d9'][k % 3], 0.1, 0.1), x, y, 0);
    else P.add(lathe([[0.05, 0], [0.075, 0.13], [0.082, 0.15], [0.07, 0.15], [0, 0.12]], 20), kit.plain(['#c9704a', '#e6dfd0'][i % 2], 0.85), x, y, 0);
  }
};
function florist(ctx: PlaceCtx): PlaceOut {
  const { kit } = ctx;
  const wall = kit.textured('wo:flor', 'plaster', '#d7dccb', { roughness: 0.92 });
  const tile = tileM(kit, '#3a7d68', 0.2, 0.2, false);
  const wd = kit.textured('wo:pino', 'oak', '#c99a68', { roughness: 0.6 });
  const h = hall(ctx, { h: 2.7, wall, base: { m: tile, h: 1.0, cap: kit.plain('#e9e4d2', 0.4) }, floor: kit.textured('wo:suelo-flor', 'tiles', '#c98f6a', { roughness: 0.5 }), win: { u: 0.3, w: 1.0, y0: 1.1, h: 1.05 }, frame: kit.plain('#e9e6da', 0.5), panes: [2, 2] });
  const { P, g } = h;
  // La mesa de montar ramos
  P.add(rb(2.1, 0.06, 0.85, 0.01), wd, 3.7, 0.86, 0.65);
  for (const x of [-1, 1]) for (const z of [-1, 1]) P.add(rb(0.08, 0.83, 0.08, 0.008), wd, 3.7 + x * 0.95, 0.415, 0.65 + z * 0.33, undefined, true);
  P.add(rb(1.9, 0.04, 0.7, 0.008), wd, 3.7, 0.28, 0.65);
  shade(g, 3.7, 0.65, 2.1, 0.85, 0, 0.65);
  const kraft = kit.plain('#b98f5e', 0.95);
  P.add(cyl(0.07, 0.07, 0.75, 22), kraft, 4.55, 0.96, 0.65, [PI / 2, 0, 0]);
  P.add(rb(0.75, 0.004, 0.65, 0.001), kraft, 4.15, 0.893, 0.65);
  for (let i = 0; i < 3; i++) {
    // Ramos envueltos, tumbados
    const x = 2.95 + i * 0.42;
    P.add(new THREE.ConeGeometry(0.13, 0.42, 16, 1, true), kit.mat('wo:papel', () => new THREE.MeshStandardMaterial({ color: '#e8dcc6', roughness: 0.9, side: THREE.DoubleSide })), x, 0.99, 0.72, [PI / 2 - 0.12, 0, 0]);
    for (let k = 0; k < 12; k++) P.add(new THREE.SphereGeometry(0.032, 8, 6), kit.plain(ROSES[k % 3], 0.7), x + Math.cos(k * 2.4) * 0.03 * Math.sqrt(k), 1.01 + Math.sin(k * 2.4) * 0.028 * Math.sqrt(k), 0.95 + (k % 3) * 0.012);
    P.add(new THREE.TorusGeometry(0.035, 0.012, 6, 16), kit.plain('#c8102e', 0.4), x, 0.96, 0.53);
  }
  for (let i = 0; i < 4; i++) P.add(cyl(0.045, 0.045, 0.03, 20), kit.plain(['#c8102e', '#e8c9a0', '#d98a9a', '#f2efe8'][i], 0.4), 4.1 + i * 0.1, 0.905, 0.36);
  // Cubos de rosas por el suelo y en grada
  P.add(rb(2.6, 0.24, 0.4, 0.01), wd, 3.8, 0.12, ZI + 0.55);
  P.add(rb(2.6, 0.5, 0.35, 0.01), wd, 3.8, 0.25, ZI + 0.2);
  shade(g, 3.8, ZI + 0.4, 2.7, 0.85, 0, 0.7);
  for (let i = 0; i < 7; i++) {
    bucket(kit, P, 2.68 + i * 0.37, 0.24, ZI + 0.56, 13, i + 1, i % 3 === 1 ? ['#f2d6d8', '#e9b7c0'] : ROSES, 0.95);
    bucket(kit, P, 2.68 + i * 0.37, 0.5, ZI + 0.2, 13, i + 20, i % 4 === 2 ? ['#f4efe2', '#ece3c8'] : ROSES, 0.95);
  }
  for (const [x, z, n] of [[2.3, 1.75, 1], [2.68, 2.1, 2], [2.25, 2.3, 3], [5.1, 1.7, 4], [5.2, 2.15, 5], [4.85, 2.35, 6]] as const) {
    bucket(kit, P, x, 0, z, 17, 40 + n, n === 5 ? ['#f2d6d8', '#e9b7c0'] : ROSES, 1.15);
    shade(g, x, z, 0.36, 0.36, 0, 0.6);
  }
  // Rótulo, ramos secos colgados y la pizarra de encargos
  const rot = sign(1.7, 0.42, '#2f5a4c', '#f2e4be', [['FLORISTERÍA BENJUMEA', 0.4, 62], ['Triana', 0.76, 36]]);
  at(g, rot, 3.8, 2.38, ZI + 0.012);
  P.add(cyl(0.012, 0.012, 2.4, 8), wd, 3.8, 2.45, -0.6, [0, 0, PI / 2]);
  for (const x of [2.7, 4.9]) P.add(cyl(0.004, 0.004, 0.27, 6), rope(kit), x, 2.58, -0.6);
  for (let i = 0; i < 6; i++) {
    const x = 2.8 + i * 0.4;
    P.add(new THREE.ConeGeometry(0.02, 0.22, 8), kit.plain('#6a7a4a', 0.95), x, 2.32, -0.6);
    for (let k = 0; k < 9; k++) P.add(new THREE.SphereGeometry(0.03, 7, 5), kit.plain(['#8a5a5e', '#a88a5a', '#7a6a8a'][i % 3], 0.95), x + Math.cos(k * 2.4) * 0.024 * Math.sqrt(k), 2.17 - (k % 3) * 0.02, -0.6 + Math.sin(k * 2.4) * 0.024 * Math.sqrt(k));
  }
  const z = h.left(1.0);
  if (z !== null) {
    const pz = sign(0.62, 0.8, '#23302b', '#f3f0e2', [['14 de febrero', 0.13, 50], ['600 rosas', 0.33, 60], ['Tomares  24', 0.52, 44], ['Mairena  36', 0.66, 44], ['Bormujos  18', 0.8, 44]], '#b98f5e');
    pz.position.set(ZI + 0.02, 1.72, z);
    pz.rotation.y = PI / 2;
    h.shell.add(pz);
  }
  h.lights.push(spot('#fff0dc', 50, [3.7, 3.5, 2.4], [3.7, 0.7, -0.2], 46, 0.7, { around: true, shadow: true }), bulb('#ffe0b8', 9, [0.3, 2.35, 0.3], 5.5));
  return h.done();
}

// ——— Lampistería ———
const GLASS = ['#d8232a', '#2f9a4a', '#f0b429', '#f4ead0'];
/** Farol de señales ferroviario. */
function lantern(kit: Kit, P: Parts, x: number, y: number, z: number, i: number, on = false, s = 1, r = 0) {
  const m = kit.plain(['#2f3a34', '#3a2f2a', '#26292c'][i % 3], 0.5, 0.5);
  P.add(rb(0.13 * s, 0.17 * s, 0.13 * s, 0.012), m, x, y + 0.1 * s, z, [0, r, 0]);
  P.add(cyl(0.035 * s, 0.075 * s, 0.05 * s, 18), m, x, y + 0.21 * s, z);
  P.add(cyl(0.028 * s, 0.028 * s, 0.05 * s, 14), brass(kit), x, y + 0.255 * s, z);
  P.add(new THREE.TorusGeometry(0.06 * s, 0.005 * s, 6, 18, PI), iron(kit), x, y + 0.25 * s, z, [0, r, 0]);
  const c = GLASS[i % 4];
  P.add(cyl(0.045 * s, 0.045 * s, 0.03 * s, 22), on ? glow(kit, c, 1.8) : kit.plain(c, 0.08, 0.1), x + Math.sin(r) * 0.072 * s, y + 0.105 * s, z + Math.cos(r) * 0.072 * s, [PI / 2, 0, -r]);
  P.add(new THREE.TorusGeometry(0.047 * s, 0.007 * s, 6, 22), brass(kit), x + Math.sin(r) * 0.085 * s, y + 0.105 * s, z + Math.cos(r) * 0.085 * s, [0, r, 0]);
}
const lampShelf = (kit: Kit) => (P: Parts, y: number, i: number, _room: number, w = 0.8) => {
  const n = Math.floor((w - 0.06) / 0.18);
  for (let k = 0; k < n; k++) lantern(kit, P, -w / 2 + (w * (k + 0.5)) / n, y, 0, k + i * 2, (k + i) % 5 === 0);
};
function lamps(ctx: PlaceCtx): PlaceOut {
  const { kit } = ctx;
  const wall = kit.textured('wo:canfranc', 'plaster', '#a9b09a', { roughness: 0.95 });
  const wd = kit.textured('wo:friso', 'oak', '#6d7f6a', { roughness: 0.6 });
  const fl = kit.textured('wo:suelo-lamp', 'woodFloor', '#8a6a4c', { roughness: 0.75 });
  const h = hall(ctx, { h: 2.9, wall, base: { m: wd, h: 1.05, cap: wd }, top: wd, floor: fl, win: { u: 0.3, w: 0.95, y0: 1.2, h: 1.15 }, frame: wd, panes: [2, 3], holes: [{ u: 4.55, w: 1.5, y0: 0, h: 2.45 }] });
  const { P, g } = h;
  const I = iron(kit);
  // La puerta grande al andén: la locomotora de vapor entre la nieve
  const out = canvasTex(512, 836, (c) => {
    const k = c.createLinearGradient(0, 0, 0, 836);
    k.addColorStop(0, '#0d1526');
    k.addColorStop(1, '#3a4a66');
    c.fillStyle = k;
    c.fillRect(0, 0, 512, 836);
    c.fillStyle = '#1f2a3e';
    c.beginPath();
    c.moveTo(0, 420);
    for (const [x, y] of [[70, 300], [140, 370], [240, 220], [330, 330], [420, 250], [512, 360], [512, 836], [0, 836]]) c.lineTo(x, y);
    c.fill();
    // Vapor
    for (let i = 0; i < 26; i++) {
      const x = 256 + Math.sin(i * 1.7) * (20 + i * 7);
      const y = 430 - i * 13;
      const r = 28 + i * 3.2;
      const s = c.createRadialGradient(x, y, 2, x, y, r);
      s.addColorStop(0, 'rgba(230,235,245,0.32)');
      s.addColorStop(1, 'rgba(230,235,245,0)');
      c.fillStyle = s;
      c.fillRect(x - r, y - r, r * 2, r * 2);
    }
    // La locomotora de frente: cabina, caldera con su puerta, chimenea, pasarelas, topes y quitanieves
    const met = c.createLinearGradient(130, 0, 382, 0);
    met.addColorStop(0, '#0c0d10');
    met.addColorStop(0.32, '#3a3f48');
    met.addColorStop(0.55, '#1a1c21');
    met.addColorStop(1, '#08090b');
    c.fillStyle = '#101216';
    c.fillRect(122, 476, 268, 170);
    c.fillStyle = '#e8b860';
    for (const x of [136, 338]) c.fillRect(x, 492, 38, 34);
    c.fillStyle = met;
    c.fillRect(228, 414, 56, 72);
    c.fillRect(218, 404, 76, 14);
    c.beginPath();
    c.arc(256, 574, 108, 0, 7);
    c.fill();
    c.fillStyle = '#23262c';
    c.beginPath();
    c.arc(256, 574, 86, 0, 7);
    c.fill();
    c.strokeStyle = '#59606b';
    c.lineWidth = 4;
    for (const q of [86, 104]) {
      c.beginPath();
      c.arc(256, 574, q, 0, 7);
      c.stroke();
    }
    c.fillStyle = '#59606b';
    for (let i = 0; i < 16; i++) c.fillRect(253 + Math.cos((i * PI) / 8) * 95, 571 + Math.sin((i * PI) / 8) * 95, 6, 6);
    c.fillRect(176, 540, 82, 7);
    c.fillRect(176, 600, 82, 7);
    c.lineWidth = 6;
    c.beginPath();
    c.arc(256, 574, 16, 0, 7);
    c.stroke();
    c.fillStyle = '#c39a48';
    c.fillRect(214, 634, 84, 20);
    c.fillStyle = '#16181c';
    c.fillRect(92, 655, 328, 34);
    c.fillStyle = '#7d1c22';
    c.fillRect(86, 688, 340, 32);
    for (const x of [128, 384]) {
      c.fillStyle = '#3b4048';
      c.beginPath();
      c.arc(x, 704, 25, 0, 7);
      c.fill();
      c.fillStyle = '#747b86';
      c.beginPath();
      c.arc(x - 4, 700, 15, 0, 7);
      c.fill();
    }
    c.fillStyle = '#14161a';
    c.beginPath();
    c.moveTo(150, 720);
    c.lineTo(362, 720);
    c.lineTo(392, 758);
    c.lineTo(120, 758);
    c.fill();
    for (const x of [140, 372]) {
      const s = c.createRadialGradient(x, 660, 4, x, 660, 90);
      s.addColorStop(0, '#fff6d8');
      s.addColorStop(0.2, 'rgba(255,225,150,0.8)');
      s.addColorStop(1, 'rgba(255,210,120,0)');
      c.fillStyle = s;
      c.fillRect(x - 90, 570, 180, 180);
    }
    c.fillStyle = '#d7e0ec';
    c.fillRect(0, 760, 512, 76);
    c.fillStyle = '#5a5048';
    c.fillRect(150, 740, 12, 96);
    c.fillRect(350, 740, 12, 96);
  });
  at(g, decal(out, 1.5, 2.45, { emissive: '#ffffff', emissiveMap: out, emissiveIntensity: 0.75 }), 4.55, 1.225, -1.79);
  for (const s of [-1, 1]) {
    P.add(rb(0.1, 2.5, 0.16, 0.012), wd, 4.55 + s * 0.8, 1.25, ZI, undefined, true);
    // Hojas abiertas hacia dentro
    P.add(rb(0.05, 2.4, 0.7, 0.01), wd, 4.55 + s * 0.79, 1.22, ZI + 0.42, [0, s * -0.12, 0]);
  }
  P.add(rb(1.75, 0.12, 0.16, 0.012), wd, 4.55, 2.5, ZI);
  // Estantería corrida de faroles
  const R = rack(1.7, 0.36, wd, [0.18, 0.55, 0.92, 1.29, 1.66], 2.0, (Q, y, i, room) => lampShelf(kit)(Q, y, i, room, 1.7), wd);
  at(g, R.g, 2.78, 0, ZI + 0.23);
  shade(g, 2.78, ZI + 0.25, 1.75, 0.45);
  // Banco con aceiteras, mechas y trapos
  P.add(rb(1.7, 0.06, 0.7, 0.01), wd, 3.35, 0.84, 0.85);
  for (const x of [-1, 1]) for (const z of [-1, 1]) P.add(rb(0.08, 0.81, 0.08, 0.008), wd, 3.35 + x * 0.75, 0.405, 0.85 + z * 0.27, undefined, true);
  shade(g, 3.35, 0.85, 1.7, 0.7, 0, 0.65);
  const cop = kit.plain('#b06a3a', 0.3, 0.9);
  for (const [x, z, s] of [[2.75, 0.75, 1], [3.02, 1.0, 0.75]] as const) {
    P.add(lathe([[0.09, 0], [0.09, 0.12], [0.03, 0.2], [0.03, 0.23], [0, 0.23]].map(([a, b]) => [a * s, b * s] as [number, number]), 22), cop, x, 0.87, z);
    P.add(cyl(0.006 * s, 0.014 * s, 0.26 * s, 10), cop, x + 0.13 * s, 0.87 + 0.17 * s, z, [0, 0, -0.85]);
    P.add(new THREE.TorusGeometry(0.05 * s, 0.007 * s, 6, 14, PI), cop, x - 0.075 * s, 0.87 + 0.12 * s, z, [0, 0, PI / 2]);
  }
  lantern(kit, P, 3.55, 0.87, 0.8, 2, true, 1.5, 0.3);
  lantern(kit, P, 3.95, 0.87, 0.95, 0, false, 1.2, -0.4);
  P.add(rb(0.3, 0.02, 0.22, 0.008), kit.fabric('#c8302a'), 3.25, 0.88, 0.68, [0, 0.3, 0]);
  // Carretilla de equipajes con baúles y banderines
  P.add(rb(1.15, 0.06, 0.62, 0.01), wd, 4.7, 0.36, 2.0);
  for (const x of [-0.4, 0.4]) for (const z of [-0.3, 0.3]) {
    P.add(new THREE.TorusGeometry(0.14, 0.022, 8, 26), I, 4.7 + x, 0.165, 2.0 + z);
    for (let k = 0; k < 3; k++) P.add(cyl(0.008, 0.008, 0.27, 6), I, 4.7 + x, 0.165, 2.0 + z, [0, 0, (k * PI) / 3]);
  }
  P.add(new THREE.TorusGeometry(0.3, 0.018, 8, 20, PI), I, 5.27, 0.62, 2.0, [0, PI / 2, 0]);
  for (const s of [-1, 1]) P.add(cyl(0.018, 0.018, 0.3, 8), I, 5.27, 0.5, 2.0 + s * 0.3);
  shade(g, 4.7, 2.0, 1.2, 0.7, 0, 0.7);
  const trunk = (x: number, y: number, z: number, w: number, hh: number, c: string) => {
    P.add(rb(w, hh, 0.42, 0.02), kit.leather(c), x, y + hh / 2, z);
    for (const s of [-0.3, 0.3]) P.add(rb(0.045, hh + 0.012, 0.432, 0.008), kit.leather('#c08a5a'), x + s * w, y + hh / 2, z);
    P.add(rb(0.07, 0.05, 0.015, 0.004), brass(kit), x, y + hh * 0.68, z + 0.213);
  };
  trunk(4.55, 0.39, 2.0, 0.78, 0.36, '#6a4028');
  trunk(4.62, 0.75, 2.0, 0.58, 0.22, '#3f4a3a');
  // Rótulo de la estación, reloj de andén y banderas de señales
  at(g, sign(1.15, 0.3, '#1d3a63', '#f4f1e4', [['CANFRANC', 0.54, 96]]), 2.78, 2.35, ZI + 0.012);
  P.add(cyl(0.2, 0.2, 0.08, 36), I, 3.68, 2.35, ZI + 0.06, [PI / 2, 0, 0]);
  P.add(cyl(0.175, 0.175, 0.004, 36), glow(kit, '#fff4d8', 0.7), 3.68, 2.35, ZI + 0.102, [PI / 2, 0, 0]);
  P.add(bx(0.012, 0.13, 0.004), I, 3.688, 2.29, ZI + 0.108, [0, 0, 0.15]);
  P.add(bx(0.016, 0.09, 0.004), I, 3.65, 2.38, ZI + 0.108, [0, 0, 0.75]);
  for (const [x, c] of [[2.05, '#c8302a'], [2.2, '#e8c22a'], [2.35, '#2f8a4a']] as const) {
    P.add(cyl(0.009, 0.009, 0.8, 8), kit.wood(), x, 0.42, 2.35, [0.08, 0, 0.06]);
    P.add(cyl(0.035, 0.02, 0.4, 10), kit.fabric(c), x + 0.01, 0.6, 2.36, [0.08, 0, 0.06]);
  }
  P.add(cyl(0.15, 0.13, 0.32, 22), I, 2.2, 0.16, 2.35);
  const z = h.left(1.0);
  if (z !== null) {
    const m = sign(0.6, 0.85, '#e9dfc4', '#5a2a1c', [['PIRINEO', 0.14, 74], ['Tren histórico', 0.6, 46], ['7 de marzo', 0.72, 46], ['Canfranc', 0.86, 60]]);
    m.position.set(ZI + 0.02, 1.8, z);
    m.rotation.y = PI / 2;
    h.shell.add(m);
  }
  h.lights.push(bulb('#ffcf8a', 7, [3.55, 1.5, 1.0], 4, { around: true, shadow: true }), spot('#c9d8ff', 36, [4.55, 2.2, -2.4], [4.2, 0, 1.2], 42, 0.7, { around: true }), bulb('#ffd3a0', 9, [0.3, 2.45, 0.3], 5.8));
  return h.done();
}

const MAKE: Record<string, (c: PlaceCtx) => PlaceOut> = { pyro, forge, tower, florist, lamps };
const FILL: Record<string, (kit: Kit) => (P: Parts, y: number, i: number, room: number, w?: number) => void> = { pyro: pyroShelf, forge: swordRack, tower: clockShelf, florist: flowerShelf, lamps: lampShelf };
const FLOOR: Record<string, [string, string, number]> = {
  pyro: ['slabs', '#a89a86', 0.9],
  forge: ['slabs', '#8c8276', 0.9],
  tower: ['oldplanks', '#a88e76', 0.65],
  florist: ['tiles', '#c98f6a', 0.5],
  lamps: ['woodFloor', '#8a6a4c', 0.75],
};

function bench(c: PlaceCtx, p: PlacedProp): Built {
  const { kit } = c;
  const wd = c.v === 'florist' ? kit.textured('wo:pino', 'oak', '#c99a68', { roughness: 0.6 }) : c.v === 'lamps' ? kit.textured('wo:friso', 'oak', '#6d7f6a', { roughness: 0.6 }) : oldwood(kit);
  return workbench(kit, p.w, p.d, (P, y) => {
    const x0 = -p.w / 2;
    if (c.v === 'pyro') {
      [0.1, 0.08, 0.11].forEach((r, i) => bomb(kit, P, x0 + 0.2 + i * 0.26, y, -0.05 + (i % 2) * 0.1, r, i));
      P.add(cyl(0.035, 0.035, 0.3, 14), kit.plain('#c8302a', 0.7), 0.3, y + 0.035, 0.12, [0, 0.4, PI / 2]);
    } else if (c.v === 'forge') {
      const m = iron(kit);
      P.add(rb(0.16, 0.12, 0.2, 0.015), m, x0 + 0.2, y + 0.06, p.d / 2 - 0.12);
      P.add(rb(0.18, 0.06, 0.05, 0.008), steel(kit), x0 + 0.2, y + 0.15, p.d / 2 - 0.04);
      P.add(rb(0.62, 0.012, 0.035, 0.003), steel(kit), 0.1, y + 0.008, 0.02, [0, 0.2, 0]);
      P.add(rb(0.1, 0.05, 0.05, 0.008), m, 0.25, y + 0.03, -0.12, [0, 0.7, 0]);
      P.add(cyl(0.011, 0.013, 0.28, 8), oldwood(kit), 0.13, y + 0.03, -0.02, [0, 0.7, PI / 2]);
    } else if (c.v === 'tower') {
      for (let i = 0; i < 5; i++) P.add(gear(0.04 + (i % 3) * 0.02, 14 + i * 3, 0.008), brass(kit), x0 + 0.18 + i * 0.17, y + 0.006, (i % 2) * 0.16 - 0.08, [-PI / 2, 0, i]);
      P.add(cyl(0.045, 0.055, 0.05, 20), brass(kit), 0.32, y + 0.025, -0.12);
      P.add(cyl(0.02, 0.02, 0.13, 12), kit.plain('#d9ded9', 0.1), -0.05, y + 0.065, -0.17);
    } else if (c.v === 'florist') {
      bucket(kit, P, x0 + 0.22, y, 0, 13, 9);
      P.add(cyl(0.06, 0.06, 0.5, 20), kit.plain('#b98f5e', 0.95), 0.15, y + 0.06, -0.12, [0, 0, PI / 2]);
      for (let i = 0; i < 5; i++) {
        P.add(cyl(0.004, 0.004, 0.42, 5), kit.plain('#2f5a34', 0.9), 0.12, y + 0.02, 0.06 + i * 0.03, [0, 0.1 * i, PI / 2]);
        P.add(new THREE.SphereGeometry(0.03, 8, 6), kit.plain(ROSES[i % 3], 0.7), 0.33, y + 0.03, 0.05 + i * 0.028 - 0.02 * i);
      }
    } else {
      lantern(kit, P, x0 + 0.24, y, 0, 0, true, 1.3, 0.2);
      bottle(P, kit.plain('#6b3a12', 0.12), iron(kit), 0, y, -0.1, 0.24);
      P.add(rb(0.28, 0.02, 0.2, 0.008), kit.fabric('#8a3a30'), 0.25, y + 0.01, 0.05, [0, 0.4, 0]);
    }
  }, wd);
}

export const maker: PlaceMaker = {
  era: {},
  tex: ['stone', 'stone-n', 'brick', 'brick-n', 'slabs', 'slabs-n', 'oldplanks'],
  floor: (c) => {
    const [k, color, rough] = FLOOR[c.v] ?? FLOOR.forge;
    return { key: k as unknown as TexKey, color, rough };
  },
  make: (c) => (MAKE[c.v] ?? forge)(c),
  prop(c, p) {
    const { kit } = c;
    if (p.p === 'shelf') {
      const low = inFront(p);
      const f = (FILL[c.v] ?? swordRack)(kit);
      const m = c.v === 'florist' ? kit.textured('wo:pino', 'oak', '#c99a68', { roughness: 0.6 }) : c.v === 'lamps' ? kit.textured('wo:friso', 'oak', '#6d7f6a', { roughness: 0.6 }) : oldwood(kit);
      return rack(p.w, p.d, m, low ? LOW : LEVELS, low ? 0.98 : 1.95, (P, y, i, room) => f(P, y, i, room, p.w));
    }
    if (p.p === 'table') return bench(c, p);
    return null;
  },
};
