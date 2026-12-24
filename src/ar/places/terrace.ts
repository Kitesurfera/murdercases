// Fase 52: las terrazas de Barcelona. La del Gran Hotel La Florida, en el Tibidabo, una noche de viento de 1929, con
// la ciudad encendida abajo; y la del restaurante Cel, en un ático del Passeig de Gràcia, en San Valentín.
import * as THREE from 'three';
import { rng } from '../../game/rng';
import { type Built, bx, canvasTex, cyl, type Kit, lathe, Parts, rb } from '../furniture';
import type { TexKey } from '../textures';
import { bottle, bulb, glow, ground, photo, type PlaceCtx, type PlaceMaker, type PlaceOut, shade, skirt, spot, under, wineGlass } from './common';
import { boulder, bush, candle, festoon, halo, house, leaves, moon, type Pano, rail, ridge, skyFill, stars, clouds, yard, ZI } from './yard';
import { sign } from './works';

const PI = Math.PI;
const steel = (kit: Kit) => kit.plain('#c3c9cc', 0.25, 0.9);
const iron = (kit: Kit) => kit.plain('#1b1d20', 0.5, 0.6);
const brass = (kit: Kit) => kit.plain('#c39a48', 0.28, 1);
const glass = (kit: Kit) => kit.mat('te:vidrio', () => new THREE.MeshStandardMaterial({ color: '#e8eef0', roughness: 0.05, transparent: true, opacity: 0.35 }));
const at = (g: THREE.Object3D, o: THREE.Object3D, x: number, y: number, z: number, ry = 0) => {
  o.position.set(x, y, z);
  o.rotation.y = ry;
  g.add(o);
  return o;
};
const lit = (map: THREE.Texture, w: number, h: number, power = 0.8) => {
  const m = new THREE.MeshStandardMaterial({ map, emissive: '#ffffff', emissiveMap: map, emissiveIntensity: power, roughness: 0.15 });
  m.userData.glow = true;
  const q = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m);
  q.userData.noShadow = true;
  return q;
};
/** Tela de mantel hasta el suelo, con vuelo. */
function cloth(R: number, h: number, seed: number) {
  const g = new THREE.CylinderGeometry(R, R * 1.08, h, 72, 8, true);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const a = Math.atan2(p.getZ(i), p.getX(i));
    const t = 0.5 - p.getY(i) / h;
    const w = 1 + t * (0.05 * Math.sin(a * 9 + seed) + 0.035 * Math.sin(a * 14 + seed * 2));
    p.setX(i, p.getX(i) * w);
    p.setZ(i, p.getZ(i) * w);
  }
  g.computeVertexNormals();
  return g;
}

// ——— Hotel La Florida, 1929 ———
/** La ciudad vista desde arriba: la cuadrícula del Eixample encendida, el puerto y el mar con la luna. */
function cityBelow(p: Pano) {
  const { c, W, Y, X, r, k, back } = p;
  skyFill(p, [[3.6, '#070b1c'], [2.0, '#131d3c'], [1.25, '#2a3558'], [1.15, '#1a2340']]);
  stars(p, 700, 1.5);
  clouds(p, 9, 1.7, 3.2, '70,82,120', 0.2, 1.6);
  moon(p, back + 4.4, 2.75, 0.13);
  // El mar, con el reflejo
  c.fillStyle = '#131d3a';
  c.fillRect(0, Y(1.15), W, Y(0.86) - Y(1.15));
  for (let i = 0; i < 240; i++) {
    c.fillStyle = `rgba(214,224,250,${0.06 + r.next() * 0.3})`;
    c.fillRect(X(back + 4.4) + (r.next() - 0.5) * k * 0.9, Y(1.14 - r.next() * 0.26), 8 + r.next() * 26, 1.4);
  }
  c.fillStyle = '#0d1222';
  c.fillRect(0, Y(0.87), W, W);
  // Las calles, en perspectiva: puntos cada vez más juntos hacia el horizonte
  for (let i = 0; i < 9000; i++) {
    const t = r.next() ** 1.8;
    const y = 0.86 - t * 2.3;
    const x = r.next() * W;
    const row = Math.round((0.86 - y) * 14 * (1 - t * 0.4)) / 14;
    const s = 0.8 + t * 2.4;
    c.fillStyle = r.next() < 0.75 ? `rgba(255,${190 + Math.floor(r.next() * 45)},${110 + Math.floor(r.next() * 60)},${0.35 + r.next() * 0.6})` : `rgba(235,240,255,${0.2 + r.next() * 0.5})`;
    c.fillRect(x, Y(0.86 - row / (1 - t * 0.4)) + (r.next() < 0.6 ? 0 : (r.next() - 0.5) * 30 * t), s, s);
  }
  // Avenidas: rosarios de farolas hacia el mar
  for (let i = 0; i < 26; i++) {
    const x0 = r.next() * W;
    const lean = (r.next() - 0.5) * k * 2.2;
    for (let j = 0; j < 60; j++) {
      const t = (j / 60) ** 1.5;
      c.fillStyle = `rgba(255,214,140,${0.55 + 0.4 * t})`;
      const s = 1 + t * 2.6;
      c.fillRect(x0 + lean * t, Y(0.85 - t * 2.4), s, s);
    }
  }
  for (let i = 0; i < 9; i++) halo(p, r.next() * W, Y(0.5 - r.next()), k * 0.9, '255,190,110', 0.14);
  // Montjuïc, con los focos de la Exposición
  c.fillStyle = '#0a0f1f';
  c.beginPath();
  c.ellipse(X(back + 6.6), Y(0.82), k * 1.1, k * 0.32, 0, PI, 0);
  c.fill();
  for (let i = -4; i <= 4; i++) {
    const a = -PI / 2 + i * 0.13;
    const x = X(back + 6.6);
    const y = Y(1.1);
    const g = c.createLinearGradient(x, y, x + Math.cos(a) * k * 1.6, y + Math.sin(a) * k * 1.6);
    g.addColorStop(0, 'rgba(210,225,255,0.5)');
    g.addColorStop(1, 'rgba(210,225,255,0)');
    c.strokeStyle = g;
    c.lineWidth = k * 0.035;
    c.beginPath();
    c.moveTo(x, y);
    c.lineTo(x + Math.cos(a) * k * 1.6, y + Math.sin(a) * k * 1.6);
    c.stroke();
  }
}
/** El salón del hotel por el ventanal: lámpara de araña, cortinas y mesas de la cena. */
const salonTex = (seed: number) =>
  canvasTex(256, 512, (c) => {
    const r = rng(40 + seed);
    const k = c.createLinearGradient(0, 0, 0, 512);
    k.addColorStop(0, '#e8b870');
    k.addColorStop(0.55, '#f6d79a');
    k.addColorStop(1, '#8a5428');
    c.fillStyle = k;
    c.fillRect(0, 0, 256, 512);
    c.fillStyle = 'rgba(140,86,40,0.45)';
    for (let i = 0; i < 4; i++) c.fillRect(20 + i * 64, 150, 40, 190);
    c.fillStyle = '#a8763e';
    c.fillRect(0, 360, 256, 6);
    // Araña
    c.strokeStyle = '#7a5020';
    c.lineWidth = 3;
    c.beginPath();
    c.moveTo(128, 60);
    c.lineTo(128, 150);
    c.stroke();
    for (let i = 0; i < 9; i++) {
      const x = 128 + (i - 4) * 13;
      const g = c.createRadialGradient(x, 156, 0, x, 156, 16);
      g.addColorStop(0, '#fffbe8');
      g.addColorStop(1, 'rgba(255,236,170,0)');
      c.fillStyle = g;
      c.fillRect(x - 16, 140, 32, 32);
    }
    // Mesas y siluetas de los invitados
    for (let i = 0; i < 3; i++) {
      const x = 40 + i * 80 + r.next() * 20;
      c.fillStyle = '#fbf0da';
      c.beginPath();
      c.ellipse(x, 420, 40, 12, 0, 0, PI * 2);
      c.fill();
      c.fillRect(x - 38, 420, 76, 60);
      if (r.next() < 0.75) {
        c.fillStyle = '#4a2c1a';
        c.beginPath();
        c.ellipse(x + 20, 352, 10, 13, 0, 0, PI * 2);
        c.ellipse(x + 20, 394, 21, 32, 0, 0, PI * 2);
        c.fill();
      }
    }
    // Cortinas
    for (const s of [0, 1]) {
      for (let i = 0; i < 8; i++) {
        const v = 110 + (i % 2) * 34;
        c.fillStyle = `rgb(${v},${Math.floor(v * 0.24)},${Math.floor(v * 0.2)})`;
        c.fillRect(s ? 256 - 5 - i * 5 : i * 5, 0, 5, 512);
      }
    }
  });
/** Puerta-ventana de medio punto, encendida por dentro. */
function archWindow(kit: Kit, w: number, h: number, seed: number) {
  const g = new THREE.Group();
  const P = new Parts();
  const fr = kit.plain('#f2ece0', 0.45);
  const st = photo(kit, 'marble', '#e6dcc6', { roughness: 0.7 });
  const R = w / 2;
  const sh = h - R;
  const sp = new THREE.Shape();
  sp.moveTo(-R, 0);
  sp.lineTo(R, 0);
  sp.lineTo(R, sh);
  sp.absarc(0, sh, R, 0, PI, false);
  sp.lineTo(-R, 0);
  const geo = new THREE.ShapeGeometry(sp, 20);
  const p = geo.attributes.position;
  const uv = geo.attributes.uv;
  for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / w + 0.5, p.getY(i) / h);
  const pane = new THREE.Mesh<THREE.BufferGeometry, THREE.Material>(geo, lit(salonTex(seed), 1, 1, 0.85).material);
  pane.userData.noShadow = true;
  pane.position.z = 0.004;
  g.add(pane);
  // Cerco de piedra con su clave
  for (const s of [-1, 1]) P.add(rb(0.12, sh, 0.05, 0.01), st, s * (R + 0.06), sh / 2, 0.02);
  for (let i = 0; i < 11; i++) {
    const a = ((i + 0.5) / 11) * PI;
    P.add(rb(0.12, (PI * (R + 0.06)) / 11 - 0.006, 0.05, 0.008), st, Math.cos(a) * (R + 0.06), sh + Math.sin(a) * (R + 0.06), 0.02, [0, 0, a]);
  }
  P.add(rb(0.16, 0.24, 0.08, 0.015), st, 0, h + 0.08, 0.03);
  // Carpintería
  P.add(rb(0.06, sh, 0.03, 0.006), fr, 0, sh / 2, 0.02);
  P.add(rb(w, 0.05, 0.03, 0.006), fr, 0, sh, 0.02);
  for (const s of [-1, 1]) P.add(rb(0.045, sh, 0.03, 0.006), fr, s * (R - 0.02), sh / 2, 0.02);
  for (const y of [0.5, 1.0, 1.45]) if (y < sh - 0.1) P.add(bx(w, 0.022, 0.018), fr, 0, y, 0.016);
  P.add(rb(w, 0.16, 0.03, 0.006), fr, 0, 0.08, 0.018);
  for (let i = 1; i < 5; i++) P.add(bx(0.018, R, 0.016), fr, Math.cos((i * PI) / 5) * R * 0.5, sh + Math.sin((i * PI) / 5) * R * 0.5, 0.016, [0, 0, (i * PI) / 5 - PI / 2]);
  P.add(new THREE.TorusGeometry(R * 0.3, 0.01, 6, 20, PI), fr, 0, sh, 0.016);
  P.add(rb(w + 0.3, 0.05, 0.16, 0.01), st, 0, 0.02, 0.07);
  g.add(P.build('puerta-ventana'));
  return g;
}
/** Balaústre torneado. */
const baluster = () => lathe([[0.05, 0], [0.05, 0.05], [0.03, 0.07], [0.055, 0.2], [0.058, 0.27], [0.026, 0.42], [0.024, 0.5], [0.045, 0.54], [0.05, 0.6]], 14);
function balustrade(P: Parts, st: THREE.Material, a: [number, number], b: [number, number]) {
  const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const ry = -Math.atan2(b[1] - a[1], b[0] - a[0]);
  const [cx, cz] = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  P.add(rb(len, 0.14, 0.2, 0.01), st, cx, 0.07, cz, [0, ry, 0]);
  P.add(rb(len, 0.1, 0.24, 0.025), st, cx, 0.79, cz, [0, ry, 0]);
  const n = Math.round(len / 0.2);
  for (let i = 0; i < n; i++) P.add(baluster(), st, a[0] + ((b[0] - a[0]) * (i + 0.5)) / n, 0.14, a[1] + ((b[1] - a[1]) * (i + 0.5)) / n);
}
/** Velador de hierro con su mármol. */
function bistro(kit: Kit, P: Parts, x: number, z: number) {
  const I = iron(kit);
  P.add(cyl(0.33, 0.33, 0.025, 40), photo(kit, 'marble', '#f0ece2', { roughness: 0.25 }), x, 0.72, z);
  P.add(cyl(0.335, 0.335, 0.018, 40), brass(kit), x, 0.705, z);
  P.add(cyl(0.022, 0.022, 0.62, 12), I, x, 0.39, z);
  for (let i = 0; i < 3; i++) P.add(new THREE.TorusGeometry(0.16, 0.014, 7, 16, PI / 2), I, x + Math.cos((i * 2 * PI) / 3) * 0.17, 0.02, z + Math.sin((i * 2 * PI) / 3) * 0.17, [0, -(i * 2 * PI) / 3 + PI, 0]);
}
/** Silla de hierro de jardín, con volutas. */
function gardenChair(kit: Kit, cushion: string) {
  const P = new Parts();
  const I = kit.plain('#ece8dc', 0.45, 0.2);
  P.add(cyl(0.2, 0.2, 0.02, 30), I, 0, 0.45, 0);
  P.add(cyl(0.19, 0.185, 0.045, 30), kit.fabric(cushion, 0.95), 0, 0.48, 0);
  for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) P.add(cyl(0.011, 0.013, 0.46, 9), I, a * 0.16, 0.225, b * 0.16, [b * 0.08, 0, -a * 0.08]);
  P.add(new THREE.TorusGeometry(0.19, 0.013, 8, 26, PI), I, 0, 0.72, -0.2);
  for (const s of [-1, 1]) {
    P.add(cyl(0.012, 0.012, 0.28, 8), I, s * 0.19, 0.59, -0.2);
    P.add(new THREE.TorusGeometry(0.06, 0.009, 7, 20), I, s * 0.07, 0.72, -0.2);
  }
  P.add(new THREE.TorusGeometry(0.05, 0.009, 7, 20), I, 0, 0.82, -0.2);
  return P.build('silla-jardin');
}
/** Macetón con su boj recortado o su palmera. */
function planter(kit: Kit, h: number, seed: number, palm = false) {
  const P = new Parts();
  const terra = kit.plain('#b0633c', 0.85);
  P.add(lathe([[0.15, 0], [0.17, 0.02], [0.23, 0.34], [0.26, 0.35], [0.26, 0.41], [0.22, 0.41], [0.2, 0.36], [0, 0.36]], 30), terra, 0, 0, 0);
  P.add(cyl(0.2, 0.2, 0.02, 24), kit.plain('#2b2018', 1), 0, 0.37, 0);
  if (palm) {
    const m = kit.mat('te:palma', () => new THREE.MeshStandardMaterial({ color: '#3f6a3a', roughness: 0.8, side: THREE.DoubleSide }));
    const r = rng(seed);
    for (let i = 0; i < 13; i++) {
      const a = (i / 13) * PI * 2 + r.next() * 0.3;
      const L = h * (0.6 + r.next() * 0.35);
      const g = new THREE.PlaneGeometry(0.16, L, 2, 9);
      const p = g.attributes.position;
      for (let j = 0; j < p.count; j++) {
        const t = p.getY(j) / L + 0.5;
        const wide = Math.sin(Math.min(1, t * 1.15) * PI) + 0.08;
        const out = t * L * 0.62;
        p.setXYZ(j, p.getX(j) * wide, 0.36 + L * (t * 0.95 - t * t * 0.42), out + (Math.abs(p.getX(j)) > 0.01 ? -0.02 : 0));
      }
      g.computeVertexNormals();
      P.add(g, m, 0, 0, 0, [0, a, 0]);
    }
  } else {
    P.add(cyl(0.025, 0.03, h * 0.5, 10), kit.plain('#5a4430', 0.95), 0, 0.36 + h * 0.2, 0);
    bush(P, leaves(kit, '#4f7a3c'), 0, 0.36 + h * 0.5, 0, 0.24, seed);
    if (h > 1) bush(P, leaves(kit, '#4f7a3c'), 0, 0.36 + h * 0.86, 0, 0.16, seed + 1);
  }
  return P.build('maceton');
}

function florida(ctx: PlaceCtx): PlaceOut {
  const { kit } = ctx;
  const X1 = 5.5;
  const Z1 = 2.4;
  const X0 = -2.7;
  const X2 = 6.7;
  const Z2 = 4.0;
  const Y0 = -2.1;
  const h = yard(ctx, {
    busy: [[-1.55, -0.33], [0.33, 1.55]],
    sky: { box: [X0 - 0.05, X2 + 0.05, -2.35, Z2 + 0.05], y0: Y0, y1: 3.75, draw: cityBelow, glow: 1.0, zenith: '#070b1c', seed: 12 },
  });
  const { P, S, g } = h;
  const wall = kit.textured('te:estuco', 'plaster', '#ead9b4', { roughness: 0.95 });
  const st = photo(kit, 'marble', '#e6dcc6', { roughness: 0.7 });
  const H = 2.95;
  const facade = (A: Parts, a: number, b: number) => {
    const w = b - a;
    const x = (a + b) / 2;
    A.add(bx(w, H, 0.1), wall, x, H / 2, -1.75);
    A.add(rb(w, 0.34, 0.04, 0.008), st, x, 0.17, ZI + 0.01);
    A.add(rb(w, 0.08, 0.16, 0.02), st, x, H - 0.16, ZI + 0.06);
    A.add(rb(w, 0.05, 0.24, 0.015), st, x, H - 0.09, ZI + 0.08);
    A.add(bx(w, 0.06, 0.3), st, x, H - 0.03, ZI + 0.03);
    for (let q = a + 0.1; q < b; q += 0.2) A.add(rb(0.08, 0.09, 0.12, 0.008), st, q, H - 0.25, ZI + 0.05);
  };
  facade(S, -1.8, 1.8);
  facade(P, 1.8, X1);
  h.extra.push(at(new THREE.Group(), archWindow(kit, 0.86, 2.2, 1), -0.94, 0, ZI) as THREE.Object3D, at(new THREE.Group(), archWindow(kit, 0.86, 2.2, 2), 0.94, 0, ZI) as THREE.Object3D);
  at(g, archWindow(kit, 1.1, 2.3, 3), 2.75, 0, ZI);
  at(g, archWindow(kit, 1.1, 2.3, 4), 4.5, 0, ZI);
  // Faroles entre las puertas
  const lamp = (A: Parts, x: number) => {
    A.add(rb(0.05, 0.3, 0.02, 0.006), iron(kit), x, 1.98, ZI + 0.01);
    A.add(cyl(0.009, 0.009, 0.16, 8), iron(kit), x, 2.08, ZI + 0.09, [PI / 2, 0, 0]);
    A.add(cyl(0.05, 0.075, 0.2, 6), glow(kit, '#ffd89a', 1.8), x, 1.94, ZI + 0.17);
    A.add(new THREE.ConeGeometry(0.1, 0.08, 6), iron(kit), x, 2.08, ZI + 0.17);
    A.add(cyl(0.05, 0.03, 0.03, 6), iron(kit), x, 1.83, ZI + 0.17);
  };
  lamp(S, 0);
  for (const x of [1.92, 3.63, 5.28]) lamp(P, x);
  at(g, sign(2.5, 0.24, '#ead9b4', '#5a3a1c', [['GRAN HOTEL LA FLORIDA', 0.56, 62]], '#ead9b4'), 3.63, 2.58, ZI + 0.03);
  // Balaustrada de piedra a la izquierda
  balustrade(S, st, [-1.75, -1.62], [-1.75, 1.8]);
  balustrade(P, st, [-1.75, 1.8], [-1.75, Z1 - 0.05]);
  P.add(rb(0.3, 0.98, 0.3, 0.012), st, -1.75, 0.49, Z1 - 0.02);
  P.add(new THREE.SphereGeometry(0.14, 24, 16), st, -1.75, 1.12, Z1 - 0.02);
  // Barandilla de hierro: por aquí cayó
  const I = iron(kit);
  rail(P, I, [-1.6, Z1], [X1, Z1], { h: 0.98, bars: 0.13, mid: [0.09, 0.82], post: 1.75, r: 0.02 });
  rail(P, I, [X1, Z1], [X1, -1.6], { h: 0.98, bars: 0.13, mid: [0.09, 0.82], post: 1.75, r: 0.02 });
  for (let x = -1.45; x < X1; x += 0.52) P.add(new THREE.TorusGeometry(0.055, 0.007, 6, 18), I, x, 0.9, Z1);
  // Suelo de losa blanca y negra
  const chk = h.floor(photo(kit, 'slabs', '#d8d0be', { roughness: 0.4 }));
  P.add(bx(X1 - 1.8, 0.012, 3.6), chk, (X1 + 1.8) / 2, 0.004, 0);
  P.add(bx(X1 + 1.8, 0.012, Z1 - 1.75), chk, (X1 - 1.8) / 2, 0.004, (Z1 + 1.85) / 2);
  P.add(bx(X1 + 1.95, 0.12, Z1 + 1.95), st, (X1 - 1.8) / 2, -0.065, (Z1 - 1.8) / 2);
  // El muro de contención, de piedra, y las rocas del jardín quince metros más abajo
  const rough = photo(kit, 'stone', '#b9ab94');
  P.add(bx(X1 + 1.8, -Y0 - 0.12, 0.2), rough, (X1 - 1.8) / 2, (Y0 - 0.12) / 2, Z1 - 0.06);
  P.add(bx(0.2, -Y0 - 0.12, Z1 + 1.8), rough, X1 - 0.06, (Y0 - 0.12) / 2, (Z1 - 1.8) / 2);
  P.add(bx(0.2, -Y0 - 0.12, Z1 + 1.8), rough, -1.72, (Y0 - 0.12) / 2, (Z1 - 1.8) / 2);
  for (const x of [-0.6, 1.4, 3.4]) P.add(rb(0.3, -Y0 - 0.1, 0.34, 0.02), rough, x, (Y0 - 0.12) / 2, Z1 + 0.08);
  const dirt = (x: number, z: number) => Y0 + 0.42 + 0.09 * Math.sin(x * 1.7 + z) + 0.06 * Math.sin(z * 3 - x * 2.2) - 0.1 * Math.max(0, z - 2.4);
  const turf = photo(kit, 'grass', '#7f8f5a');
  P.add(ground(X0, X2, Z1, Z2, 0.12, dirt), turf, (X0 + X2) / 2, 0, (Z1 + Z2) / 2);
  P.add(ground(X1, X2, -2.3, Z1, 0.12, dirt), turf, (X1 + X2) / 2, 0, (Z1 - 2.3) / 2);
  P.add(skirt(X0, X2, -2.3, Z2, Y0 - 0.02, dirt), kit.mat('te:tierra', () => new THREE.MeshStandardMaterial({ color: '#4a3a2a', roughness: 1, side: THREE.DoubleSide })));
  const rk = photo(kit, 'rock', '#b5aca0');
  const r = rng(77);
  for (let i = 0; i < 26; i++) {
    const front = i < 19;
    const x = front ? -2.3 + r.next() * 8.6 : X1 + 0.35 + r.next() * 0.7;
    const z = front ? Z1 + 0.45 + r.next() * 0.9 : -1.6 + r.next() * 4;
    const q = 0.1 + r.next() ** 2 * 0.34;
    boulder(P, rk, x, dirt(x, z) + q * 0.2, z, q, i + 3);
  }
  for (const [x, z, R] of [[-1.9, 3.2, 0.26], [0.4, 3.6, 0.2], [2.6, 3.4, 0.28], [4.7, 3.5, 0.22], [6.2, 0.8, 0.26]]) bush(P, leaves(kit, '#46613a'), x, dirt(x, z) + R * 0.6, z, R, Math.round(x * 10) + 40);
  // Cena al aire libre: veladores, sillas, una botella y el gramófono
  for (const [x, z, a] of [[2.75, -0.55, 0], [4.35, -0.35, 1], [3.55, 1.2, 2]]) {
    bistro(kit, P, x, z);
    shade(g, x, z, 0.75, 0.75);
    for (const s of [0, 1]) {
      const t = a * 1.1 + s * PI + 0.4;
      at(g, gardenChair(kit, ['#7a2430', '#2f4a3a'][(a + s) % 2]), x + Math.sin(t) * 0.58, 0, z + Math.cos(t) * 0.58, t + PI);
      shade(g, x + Math.sin(t) * 0.58, z + Math.cos(t) * 0.58, 0.42, 0.42, 0, 0.5);
    }
    candle(P, kit.plain('#f2ead6', 0.6), glow(kit, '#ffc266', 2.6), x, 0.735, z, 0.08);
    P.add(lathe([[0.045, 0], [0.05, 0.13], [0.047, 0.13], [0.042, 0.005]], 18), glass(kit), x, 0.735, z);
    wineGlass(P, glass(kit), x - 0.17, 0.735, z + 0.06, kit.plain('#e8c36a', 0.2));
    wineGlass(P, glass(kit), x + 0.14, 0.735, z - 0.12, kit.plain('#5a0f18', 0.2));
  }
  bottle(P, kit.plain('#23402a', 0.12), kit.plain('#d9b45a', 0.3, 0.8), 2.9, 0.735, -0.36, 0.3);
  P.add(rb(0.44, 0.7, 0.4, 0.015), kit.wood(), 5.0, 0.35, -1.32);
  P.add(cyl(0.15, 0.15, 0.02, 34), kit.plain('#15120f', 0.2), 5.0, 0.72, -1.32);
  P.add(lathe([[0.012, 0], [0.018, 0.12], [0.04, 0.24], [0.11, 0.34], [0.24, 0.4]], 28), kit.mat('te:bocina', () => new THREE.MeshStandardMaterial({ color: '#c39a48', roughness: 0.3, metalness: 1, side: THREE.DoubleSide })), 5.0, 0.82, -1.42, [0.9, 0.15, 0]);
  shade(g, 5.0, -1.32, 0.5, 0.46);
  for (const [x, z, hh, palm] of [[1.98, -1.36, 1.3, 1], [3.63, -1.36, 1.05, 0], [5.15, 2.0, 1.05, 0], [-1.3, 2.05, 1.3, 1]] as const) {
    at(g, planter(kit, hh, Math.round(x * 7) + 9, !!palm), x, 0, z);
    shade(g, x, z, 0.5, 0.5);
  }
  h.lights.push(
    bulb('#ffd59a', 9, [0, 1.9, -1.1], 4.4),
    spot('#ffcf8c', 60, [0.9, 1.7, -1.66], [0.7, 0, 0.8], 55, 0.9),
    bulb('#ffd59a', 10, [3.4, 2.0, -0.9], 4.4, { around: true, shadow: true }),
    bulb('#ffb765', 3, [3.55, 1.1, 1.2], 2.2, { around: true }),
    spot('#9fb8ff', 190, [6.4, 4.2, 9.5], [1.8, -1.6, 2.4], 34, 0.8, { around: true }),
  );
  return h.done({ bounds: [X0, X2, Y0, -2.3, Z2], view: { theta: 4, phi: 51, r: 12.2, target: [1.7, -0.15, 0.6], fit: 5.1 }, env: 0.36 });
}
// ——— El Cel, ático del Passeig de Gràcia ———
/** Los tejados del Eixample de noche: la Pedrera, la Sagrada Família y el Tibidabo encendido al fondo. */
function roofs(p: Pano) {
  const { c, X, Y, r, k, back, W } = p;
  skyFill(p, [[3.6, '#0b1028'], [1.8, '#2a2a52'], [0.9, '#6a4664'], [0.5, '#a8665a']]);
  stars(p, 260, 2.0);
  clouds(p, 10, 1.7, 3.1, '120,90,130', 0.2, 1.7);
  moon(p, back + 1.0, 2.95, 0.11);
  ridge(p, 1.02, 0.36, '#1d1c38', 2);
  // El Tibidabo: el templo y la noria
  const tx = X(back + 5.6);
  c.fillStyle = '#ffdca0';
  c.fillRect(tx - 7, Y(1.42), 14, k * 0.12);
  c.fillRect(tx - 3, Y(1.52), 6, k * 0.1);
  halo(p, tx, Y(1.38), k * 0.35, '255,214,140', 0.6);
  // La Sagrada Família
  const sf = X(back + 3.0);
  c.fillStyle = '#c99a62';
  for (const [dx, h, w] of [[-34, 1.25, 11], [-20, 1.5, 12], [-5, 1.95, 15], [11, 1.55, 12], [25, 1.3, 11]]) {
    const y1 = Y(0.45 + h);
    const g = c.createLinearGradient(0, y1, 0, Y(0.4));
    g.addColorStop(0, '#f2cf94');
    g.addColorStop(1, '#6a4a44');
    c.fillStyle = g;
    c.beginPath();
    c.moveTo(sf + dx - w, Y(0.4));
    c.quadraticCurveTo(sf + dx - w * 0.7, y1 + 60, sf + dx - 1.5, y1);
    c.lineTo(sf + dx + 1.5, y1);
    c.quadraticCurveTo(sf + dx + w * 0.7, y1 + 60, sf + dx + w, Y(0.4));
    c.closePath();
    c.fill();
    c.fillStyle = 'rgba(60,34,40,0.5)';
    for (let i = 0; i < 12; i++) c.fillRect(sf + dx - w * 0.4, y1 + 40 + i * 13, w * 0.8, 3);
  }
  // Casas, en dos filas; las de delante con balcones
  for (const [y, hmin, hmax, wall, q] of [[-0.2, 0.7, 1.25, '#232444', 8], [-1.3, 1.3, 1.9, '#33304c', 13]] as const) {
    let x = 0;
    while (x < W) {
      const w = k * (0.55 + r.next() * 0.7);
      const hh = k * (hmin + r.next() * (hmax - hmin));
      house(p, x, Y(y), Math.min(w, W - x), hh, { wall, lit: r.next() < 0.7 ? '#ffca7c' : '#ffe9c4', p: 0.34, roof: '#17162c', bal: y < -1, win: q });
      if (r.next() < 0.6) {
        c.fillStyle = '#17162c';
        c.fillRect(x + w * 0.3, Y(y) - hh - k * 0.12, k * 0.05, k * 0.12);
        c.fillRect(x + w * 0.6, Y(y) - hh - k * 0.2, 2, k * 0.2);
      }
      x += w;
    }
  }
}
/** El comedor del restaurante, visto por la cristalera. */
const dining = () =>
  canvasTex(1024, 512, (c) => {
    const r = rng(14);
    const k = c.createLinearGradient(0, 0, 0, 512);
    k.addColorStop(0, '#2a1a22');
    k.addColorStop(0.35, '#6a3a3a');
    k.addColorStop(0.75, '#c07a50');
    k.addColorStop(1, '#3a2420');
    c.fillStyle = k;
    c.fillRect(0, 0, 1024, 512);
    // Botellero iluminado
    for (let i = 0; i < 6; i++) {
      c.fillStyle = 'rgba(255,190,110,0.3)';
      c.fillRect(40 + i * 170, 120, 120, 150);
      for (let y = 0; y < 3; y++)
        for (let x = 0; x < 9; x++) {
          c.fillStyle = ['#3a5a3a', '#7a2a2a', '#d8b060', '#2a3a4a'][Math.floor(r.next() * 4)];
          c.fillRect(46 + i * 170 + x * 12.5, 128 + y * 48, 6, 34);
        }
    }
    // Lámparas colgantes
    for (let i = 0; i < 9; i++) {
      const x = 60 + i * 113;
      const y = 60 + (i % 3) * 22;
      c.fillStyle = '#14100e';
      c.fillRect(x - 1, 0, 2, y);
      const g = c.createRadialGradient(x, y, 0, x, y, 46);
      g.addColorStop(0, '#fff2cc');
      g.addColorStop(0.25, 'rgba(255,214,140,0.8)');
      g.addColorStop(1, 'rgba(255,190,100,0)');
      c.fillStyle = g;
      c.fillRect(x - 46, y - 46, 92, 92);
    }
    // Mesas con parejas y velas
    for (let i = 0; i < 6; i++) {
      const x = 90 + i * 168;
      c.fillStyle = '#f4e8da';
      c.fillRect(x - 44, 392, 88, 9);
      c.fillStyle = '#d8c4b0';
      c.fillRect(x - 40, 400, 80, 54);
      for (const s of [-1, 1]) {
        if (r.next() < 0.2) continue;
        c.fillStyle = s < 0 ? '#1c1418' : '#4a1c28';
        c.beginPath();
        c.ellipse(x + s * 58, 330, 13, 17, 0, 0, PI * 2);
        c.ellipse(x + s * 62, 384, 24, 42, 0, 0, PI * 2);
        c.fill();
      }
      const g = c.createRadialGradient(x, 382, 0, x, 382, 30);
      g.addColorStop(0, '#fff6d8');
      g.addColorStop(1, 'rgba(255,190,100,0)');
      c.fillStyle = g;
      c.fillRect(x - 30, 352, 60, 60);
    }
  });
/** Sofá de exterior de fibra trenzada, con cojines. */
function wicker(kit: Kit, w: number, d: number): Built {
  const P = new Parts();
  const wk = kit.mat('te:mimbre', () => {
    const map = canvasTex(128, 128, (c) => {
      c.fillStyle = '#8a8a8a';
      c.fillRect(0, 0, 128, 128);
      for (let y = 0; y < 8; y++)
        for (let x = 0; x < 8; x++) {
          const v = (x + y) % 2;
          c.fillStyle = v ? '#d8d8d8' : '#a4a4a4';
          if (v) c.fillRect(x * 16 + 1, y * 16 + 3, 14, 10);
          else c.fillRect(x * 16 + 3, y * 16 + 1, 10, 14);
        }
    });
    map.wrapS = map.wrapT = THREE.RepeatWrapping;
    const m = new THREE.MeshStandardMaterial({ map, color: '#6a5444', roughness: 0.85 });
    m.userData.tile = 0.16;
    return m;
  });
  const cu = kit.fabric('#e4ddd2', 0.95);
  P.add(rb(w, 0.3, d, 0.02), wk, 0, 0.17, 0);
  P.add(rb(w, 0.62, 0.12, 0.03), wk, 0, 0.4, -d / 2 + 0.06);
  for (const s of [-1, 1]) P.add(rb(0.12, 0.5, d, 0.03), wk, s * (w / 2 - 0.06), 0.35, 0);
  for (const s of [-1, 1]) {
    P.add(rb((w - 0.26) / 2 - 0.01, 0.15, d - 0.16, 0.05, 3), cu, s * (w - 0.26) * 0.25, 0.39, 0.06);
    P.add(rb((w - 0.3) / 2 - 0.02, 0.36, 0.14, 0.06, 3), cu, s * (w - 0.26) * 0.25, 0.6, -d / 2 + 0.2, [-0.18, 0, 0]);
  }
  P.add(rb(0.36, 0.34, 0.12, 0.055, 3), kit.fabric('#b3243f', 0.95), -w * 0.3, 0.6, -d / 2 + 0.34, [-0.3, 0, 0.12]);
  P.add(rb(0.36, 0.34, 0.12, 0.055, 3), kit.fabric('#5a3d5c', 0.95), w * 0.28, 0.6, -d / 2 + 0.34, [-0.3, 0, -0.1]);
  return { g: P.build('sofa-mimbre'), shadows: under(w, d) };
}
/** Globo en forma de corazón. */
function heartGeo(R: number) {
  const s = new THREE.Shape();
  s.moveTo(0, -R);
  s.bezierCurveTo(-R * 1.5, 0, -R * 0.95, R * 1.05, 0, R * 0.5);
  s.bezierCurveTo(R * 0.95, R * 1.05, R * 1.5, 0, 0, -R);
  return new THREE.ExtrudeGeometry(s, { depth: R * 0.16, bevelEnabled: true, bevelThickness: R * 0.3, bevelSize: R * 0.2, bevelSegments: 5, curveSegments: 14 }).translate(0, 0, -R * 0.08);
}

function cel(ctx: PlaceCtx): PlaceOut {
  const { kit } = ctx;
  const X1 = 5.5;
  const Z1 = 2.3;
  const Y0 = -1.75;
  const X0 = -2.5;
  const X2 = 6.3;
  const Z2 = 3.2;
  const h = yard(ctx, { sky: { box: [X0, X2, -2.3, Z2], y0: Y0, y1: 3.7, draw: roofs, glow: 0.95, zenith: '#0b1028', seed: 8 } });
  const { P, S, g } = h;
  const dk = kit.plain('#2a2b30', 0.4, 0.5);
  const deck = kit.textured('te:tarima', 'woodFloor', '#9a7452', { roughness: 0.7 });
  const slat = kit.textured('te:lamas', 'walnut', '#a87a56', { roughness: 0.6, color: '#6a4830' });
  const H = 2.55;
  // La cristalera del comedor
  const inTex = dining();
  const front = (A: Parts, a: number, b: number) => {
    const w = b - a;
    const x = (a + b) / 2;
    A.add(bx(w, H, 0.1), dk, x, H / 2, -1.75);
    A.add(rb(w, 0.36, 0.14, 0.01), slat, x, H - 0.12, ZI + 0.05);
    A.add(rb(w, 0.12, 0.06, 0.008), dk, x, 0.06, ZI + 0.02);
    const n = Math.round(w / 0.9);
    for (let i = 0; i <= n; i++) A.add(rb(0.055, H - 0.3, 0.05, 0.006), dk, a + (w * i) / n, (H - 0.3) / 2, ZI + 0.02);
  };
  front(S, -1.8, 1.8);
  front(P, 1.8, X1);
  const pane = (a: number, b: number) => {
    const m = lit(inTex, b - a, H - 0.42, 0.75);
    const uv = m.geometry.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setX(i, (a + 1.8 + uv.getX(i) * (b - a)) / 4.4);
    inTex.wrapS = THREE.RepeatWrapping;
    m.position.set((a + b) / 2, (H - 0.18) / 2 + 0.03, ZI + 0.004);
    return m;
  };
  h.extra.push(pane(-1.8, 1.8));
  g.add(pane(1.8, X1));
  // El rótulo de neón
  const neon = glow(kit, '#ff6a8c', 2.6);
  const heart = new THREE.Mesh(heartGeo(0.13), neon);
  at(g, heart, 2.32, H + 0.32, ZI + 0.02);
  const tube = (pts: [number, number][], x: number) => P.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(([a, b]) => new THREE.Vector3(a, b, 0)), false, 'catmullrom', 0.2), 40, 0.02, 8), neon, x, H + 0.12, ZI + 0.02);
  tube([[0.3, 0.36], [0.2, 0.43], [0.06, 0.38], [0, 0.22], [0.06, 0.06], [0.2, 0], [0.32, 0.08]], 2.7);
  tube([[0.3, 0.42], [0.02, 0.42], [0.0, 0.4], [0.0, 0.22], [0, 0.02], [0.02, 0], [0.32, 0]], 3.2);
  tube([[0, 0.22], [0.25, 0.22]], 3.2);
  tube([[0, 0.44], [0, 0.03], [0.03, 0], [0.3, 0]], 3.7);
  P.add(rb(1.9, 0.03, 0.03, 0.006), dk, 3.1, H + 0.09, ZI + 0.02);
  // Celosía de lamas con jardín vertical a la izquierda
  const screen = (A: Parts, a: number, b: number) => {
    for (let y = 0.1; y < 2.05; y += 0.115) A.add(rb(0.035, 0.085, b - a, 0.006), slat, -1.735, y, (a + b) / 2, undefined, true);
    for (const z of [a + 0.03, b - 0.03]) A.add(rb(0.06, 2.12, 0.06, 0.006), dk, -1.76, 1.06, z);
  };
  screen(S, -1.7, 1.8);
  screen(P, 1.8, Z1);
  const ivy = leaves(kit, '#4a7a48');
  const r = rng(21);
  const green = (A: Parts, a: number, b: number, n: number) => {
    for (let i = 0; i < n; i++) bush(A, r.next() < 0.75 ? ivy : leaves(kit, '#6d8a3f'), -1.69, 1.15 + r.next() * 0.85, a + r.next() * (b - a), 0.09 + r.next() * 0.09, i + 60);
  };
  if (!h.flatL) green(S, -1.4, 1.7, 15);
  green(P, 1.8, Z1 - 0.1, 4);
  // Barandilla de cristal con pasamanos de acero
  const M = steel(kit);
  const gl = kit.mat('te:barandilla', () => new THREE.MeshStandardMaterial({ color: '#bcd4dc', roughness: 0.04, metalness: 0.2, transparent: true, opacity: 0.16, side: THREE.DoubleSide }));
  const bal = (a: [number, number], b: [number, number]) => {
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const ry = -Math.atan2(b[1] - a[1], b[0] - a[0]);
    P.add(cyl(0.024, 0.024, len, 14), M, (a[0] + b[0]) / 2, 1.05, (a[1] + b[1]) / 2, [0, ry, PI / 2]);
    P.add(rb(len, 0.09, 0.06, 0.008), M, (a[0] + b[0]) / 2, 0.045, (a[1] + b[1]) / 2, [0, ry, 0]);
    const n = Math.round(len / 1.2);
    for (let i = 0; i <= n; i++) P.add(cyl(0.017, 0.017, 1.04, 12), M, a[0] + ((b[0] - a[0]) * i) / n, 0.52, a[1] + ((b[1] - a[1]) * i) / n);
    for (let i = 0; i < n; i++) {
      const t = (i + 0.5) / n;
      P.add(new THREE.PlaneGeometry(len / n - 0.07, 0.86), gl, a[0] + (b[0] - a[0]) * t, 0.55, a[1] + (b[1] - a[1]) * t, [0, ry, 0]);
    }
  };
  bal([-1.72, Z1 - 0.02], [X1, Z1 - 0.02]);
  bal([X1, Z1 - 0.02], [X1, -1.68]);
  // La tarima
  const fl = h.floor(deck);
  P.add(bx(X1 - 1.8, 0.012, 3.6), fl, (X1 + 1.8) / 2, 0.004, 0);
  P.add(bx(X1 + 1.8, 0.012, Z1 - 1.8), fl, (X1 - 1.8) / 2, 0.004, (Z1 + 1.8) / 2);
  // La fachada modernista que baja hacia el paseo
  const st = photo(kit, 'marble', '#d8c8ae', { roughness: 0.85 });
  const W = X1 + 1.8;
  P.add(bx(W + 0.1, 0.16, Z1 + 1.9), st, (X1 - 1.8) / 2, -0.085, (Z1 - 1.8) / 2);
  P.add(rb(W + 0.34, 0.09, Z1 + 2.1, 0.03), st, (X1 - 1.75) / 2, -0.2, (Z1 - 1.75) / 2);
  P.add(bx(W, -Y0 - 0.2, Z1 + 1.75), st, (X1 - 1.8) / 2, (Y0 - 0.2) / 2, (Z1 - 1.85) / 2);
  for (let i = 0; i < 24; i++) P.add(rb(0.1, 0.12, 0.12, 0.02), st, -1.65 + i * 0.306, -0.3, Z1 + 0.0);
  for (let i = 0; i < 14; i++) P.add(rb(0.12, 0.12, 0.1, 0.02), st, X1 + 0.0, -0.3, -1.6 + i * 0.29);
  P.add(rb(X2 - X0 - 0.04, 0.1, Z2 + 2.24, 0.02), st, (X0 + X2) / 2, Y0 + 0.05, (Z2 - 2.25) / 2);
  P.add(rb(W + 0.24, 0.12, Z1 + 1.95, 0.03), st, (X1 - 1.78) / 2, Y0 + 0.16, (Z1 - 1.8) / 2);
  const room = flat();
  const bay = (x: number, z: number, ry: number) => {
    const q = lit(room, 0.72, 1.12, 0.75);
    const B = new Parts();
    B.add(new THREE.TorusGeometry(0.36, 0.05, 8, 24, PI), st, 0, 0.56, 0.02);
    for (const s of [-1, 1]) B.add(rb(0.1, 1.12, 0.08, 0.02), st, s * 0.38, 0, 0.02);
    B.add(rb(0.04, 1.12, 0.03, 0.006), kit.plain('#4a3426', 0.6), 0, 0, 0.02);
    B.add(rb(0.72, 0.03, 0.03, 0.006), kit.plain('#4a3426', 0.6), 0, 0.22, 0.02);
    // Balcón de hierro abombado
    B.add(rb(1.1, 0.07, 0.36, 0.03), st, 0, -0.6, 0.17);
    for (let i = 0; i <= 14; i++) {
      const a = -PI / 2 + (i / 14) * PI;
      const bar = new THREE.CatmullRomCurve3([[0.92, -0.57], [1.08, -0.46], [1.04, -0.34], [0.96, -0.2]].map(([f, y]) => new THREE.Vector3(Math.sin(a) * 0.52 * f, y, Math.cos(a) * 0.32 * f + 0.04)));
      B.add(new THREE.TubeGeometry(bar, 8, 0.007, 5), iron(kit));
    }
    const curve = new THREE.CatmullRomCurve3(Array.from({ length: 13 }, (_, i) => new THREE.Vector3(Math.sin(-PI / 2 + (i / 12) * PI) * 0.52, 0, Math.cos(-PI / 2 + (i / 12) * PI) * 0.32 + 0.04)));
    B.add(new THREE.TubeGeometry(curve, 30, 0.014, 7), iron(kit), 0, -0.2, 0);
    const G = new THREE.Group();
    q.position.z = 0.012;
    G.add(q, B.build('balcon'));
    at(g, G, x, -1.0, z, ry);
  };
  for (const x of [-0.9, 0.9, 2.75, 4.6]) bay(x, Z1 - 0.97 + 0.99, 0);
  for (const z of [-0.8, 1.1]) bay(X1 + 0.01, z, PI / 2);
  for (const x of [0, 1.83, 3.68]) P.add(new THREE.SphereGeometry(0.15, 20, 14).scale(1, 1, 0.35), kit.plain('#2f6b72', 0.2, 0.2), x, -0.72, Z1 + 0.02);
  // Mesas de San Valentín, estufa, barra y globos
  const linen = kit.mat('te:hilo', () => new THREE.MeshStandardMaterial({ color: '#f4efe8', roughness: 0.95, side: THREE.DoubleSide }));
  const wine = kit.plain('#e8c36a', 0.2);
  for (const [x, z] of [[3.05, 0.15], [4.55, 0.35], [3.75, 1.55]]) {
    P.add(cloth(0.4, 0.7, x * 3), linen, x, 0.38, z);
    P.add(cyl(0.4, 0.4, 0.012, 50), linen, x, 0.735, z);
    shade(g, x, z, 0.95, 0.95);
    candle(P, kit.plain('#b3243f', 0.6), glow(kit, '#ffc266', 2.6), x + 0.08, 0.742, z, 0.1);
    P.add(cyl(0.022, 0.03, 0.13, 14), glass(kit), x - 0.1, 0.81, z - 0.06);
    P.add(cyl(0.003, 0.003, 0.2, 5), kit.plain('#3a5a34', 0.8), x - 0.1, 0.92, z - 0.06, [0, 0, 0.08]);
    P.add(new THREE.SphereGeometry(0.032, 14, 10).scale(1, 1.15, 1), kit.plain('#b3122c', 0.7), x - 0.115, 1.03, z - 0.06);
    for (const s of [-1, 1]) {
      wineGlass(P, glass(kit), x + s * 0.2, 0.742, z + 0.1, wine);
      const C = new Parts();
      C.add(rb(0.42, 0.05, 0.42, 0.02), kit.fabric('#5a3d5c', 0.95), 0, 0.45, 0);
      C.add(rb(0.4, 0.36, 0.035, 0.015), kit.fabric('#5a3d5c', 0.95), 0, 0.72, -0.21, [-0.1, 0, 0]);
      for (const a of [-1, 1]) for (const b of [-1, 1]) C.add(cyl(0.012, 0.01, 0.44, 8), brass(kit), a * 0.17, 0.22, b * 0.17, [b * 0.05, 0, -a * 0.05]);
      at(g, C.build('silla-cel'), x + s * 0.66, 0, z, -s * (PI / 2));
      shade(g, x + s * 0.66, z, 0.45, 0.45, 0, 0.5);
    }
  }
  P.add(rb(2.3, 1.02, 0.42, 0.02), slat, 4.1, 0.51, -1.18);
  P.add(rb(2.4, 0.045, 0.52, 0.012), photo(kit, 'marble', '#3a3a40', { roughness: 0.2 }), 4.1, 1.04, -1.18);
  P.add(rb(2.2, 0.014, 0.014, 0.004), glow(kit, '#ff7a9c', 2), 4.1, 0.98, -0.95);
  ['#23402a', '#6a4a1c', '#dfe8ee', '#8a2432', '#1c2c44'].forEach((c, i) => bottle(P, kit.plain(c, 0.1), dk, 4.6 + i * 0.12, 1.06, -1.28, 0.28));
  P.add(lathe([[0, 0], [0.11, 0], [0.15, 0.2], [0.155, 0.21], [0.14, 0.21], [0.1, 0.01], [0, 0.01]], 28), M, 3.4, 1.06, -1.18);
  for (const s of [-0.05, 0.05]) bottle(P, kit.plain('#23402a', 0.12), kit.plain('#d9b45a', 0.3, 0.8), 3.4 + s, 1.12, -1.18, 0.3);
  for (let i = 0; i < 6; i++) wineGlass(P, glass(kit), 3.75 + (i % 3) * 0.09, 1.062, -1.25 + Math.floor(i / 3) * 0.1);
  shade(g, 4.1, -1.18, 2.4, 0.5);
  for (const x of [3.5, 4.2, 4.9]) {
    P.add(cyl(0.16, 0.18, 0.02, 24), M, x, 0.015, -0.62);
    P.add(cyl(0.02, 0.02, 0.68, 10), M, x, 0.35, -0.62);
    P.add(cyl(0.17, 0.15, 0.07, 26), kit.leather('#7a2a3a'), x, 0.72, -0.62);
    shade(g, x, -0.62, 0.36, 0.36);
  }
  // Estufa de llama
  const HX = 5.12;
  const HZ = 1.7;
  P.add(rb(0.4, 0.4, 0.4, 0.02), M, HX, 0.2, HZ);
  for (const a of [-1, 1]) for (const b of [-1, 1]) P.add(cyl(0.012, 0.012, 1.5, 8), M, HX + a * 0.13, 1.1, HZ + b * 0.13, [b * 0.045, 0, -a * 0.045]);
  P.add(cyl(0.045, 0.055, 1.25, 16), glow(kit, '#ff9a3c', 2.4), HX, 1.03, HZ);
  P.add(new THREE.ConeGeometry(0.36, 0.14, 4), M, HX, 1.92, HZ, [0, PI / 4, 0]);
  shade(g, HX, HZ, 0.5, 0.5);
  // Globos de corazón y guirnaldas de luces
  [['#c8213f', 2.2, 1.95, 1.75], ['#e05a7a', 2.42, 2.2, 1.9], ['#c8213f', 2.05, 2.25, 1.98]].forEach(([c, x, y, z]) => {
    const [X, Y, Z] = [x, y, z] as number[];
    P.add(heartGeo(0.15), kit.plain(c as string, 0.18, 0.1), X, Y, Z, [0, 0.5, 0]);
    P.add(cyl(0.002, 0.002, Y - 0.35, 4), kit.plain('#e8e0d8', 0.8), (X + 2.2) / 2, (Y - 0.15 + 0.2) / 2, Z, [0, 0, (2.2 - X) / 2]);
  });
  P.add(cyl(0.09, 0.11, 0.12, 18), brass(kit), 2.2, 0.06, 1.85);
  const wire = kit.plain('#141416', 0.8);
  const bl = [glow(kit, '#ffdc9a', 2.6)];
  for (const [x, z] of [[X1 - 0.05, Z1 - 0.08], [2.0, Z1 - 0.08], [-1.68, Z1 - 0.08]]) P.add(cyl(0.02, 0.02, 2.75, 10), dk, x, 1.37, z);
  festoon(P, wire, bl, [-1.68, 2.72, Z1 - 0.08], [1.4, H - 0.05, ZI + 0.1], 12, 0.12);
  festoon(P, wire, bl, [2.0, 2.72, Z1 - 0.08], [2.0, H - 0.05, ZI + 0.1], 12, 0.13);
  festoon(P, wire, bl, [2.0, 2.72, Z1 - 0.08], [X1 - 0.2, H - 0.05, ZI + 0.1], 15, 0.14);
  festoon(P, wire, bl, [X1 - 0.05, 2.72, Z1 - 0.08], [X1 - 0.1, H - 0.05, ZI + 0.1], 12, 0.13);
  festoon(P, wire, bl, [2.0, 2.72, Z1 - 0.08], [X1 - 0.05, 2.72, Z1 - 0.08], 11, 0.12);
  h.lights.push(
    bulb('#ffd9a0', 10, [0.3, 2.3, 0.5], 5),
    spot('#ffb676', 60, [0.2, 1.6, -1.64], [0.1, 0, 0.9], 58, 0.9),
    bulb('#ffd9a0', 11, [3.7, 2.2, 0.6], 4.6, { around: true, shadow: true }),
    bulb('#ff7a98', 3.5, [3.0, 2.6, -1.3], 2.6, { around: true }),
    bulb('#ff9a4a', 5, [HX, 1.2, HZ - 0.4], 2.6, { around: true }),
    spot('#c8b4ff', 170, [5.5, 4.0, 9.5], [1.8, -1.0, 2.2], 32, 0.8, { around: true }),
  );
  return h.done({ bounds: [X0, X2, Y0, -2.25, Z2], view: { theta: 14, phi: 55, r: 11.4, target: [1.7, 0.0, 0.4], fit: 4.8 }, env: 0.34 });
}
const flat = () =>
  canvasTex(192, 300, (c) => {
    const k = c.createLinearGradient(0, 0, 0, 300);
    k.addColorStop(0, '#f6cf8e');
    k.addColorStop(1, '#a8622e');
    c.fillStyle = k;
    c.fillRect(0, 0, 192, 300);
    c.fillStyle = 'rgba(120,60,30,0.5)';
    c.fillRect(110, 120, 60, 90);
    for (const s of [0, 1])
      for (let i = 0; i < 6; i++) {
        c.fillStyle = i % 2 ? '#e8d8bc' : '#cdb48e';
        c.fillRect(s ? 192 - 8 - i * 8 : i * 8, 0, 8, 300);
      }
  });

const MAKE: Record<string, (c: PlaceCtx) => PlaceOut> = { florida, cel };

export const maker: PlaceMaker = {
  era: { florida: 'old', cel: 'modern' },
  tex: ['marble', 'slabs', 'slabs-n', 'stone', 'stone-n', 'grass', 'rock', 'rock-n'],
  floor: (c) => (c.v === 'florida' ? { key: 'slabs' as unknown as TexKey, color: '#d8d0be', rough: 0.4 } : { key: 'woodFloor', color: '#9a7452', rough: 0.7 }),
  make: (c) => (MAKE[c.v] ?? florida)(c),
  prop(c, p) {
    const { kit } = c;
    if (p.p === 'sofa') return wicker(kit, p.w, p.d);
    if (p.p === 'crate') {
      const g = planter(kit, c.v === 'florida' ? 0.75 : 1.0, 5, c.v === 'cel');
      g.scale.setScalar(1.18);
      return { g, shadows: under(0.6, 0.6), tall: 1.2 };
    }
    if (p.p === 'table') {
      const g = new THREE.Group();
      const P = new Parts();
      const linen = kit.mat('te:hilo', () => new THREE.MeshStandardMaterial({ color: '#f4efe8', roughness: 0.95, side: THREE.DoubleSide }));
      const top = kit.fabric('#f4efe8', 0.95);
      P.add(rb(p.w, 0.02, p.d, 0.008), top, 0, 0.745, 0);
      for (const s of [-1, 1]) {
        P.add(new THREE.PlaneGeometry(p.w, 0.42), linen, 0, 0.54, s * (p.d / 2 - 0.003));
        P.add(new THREE.PlaneGeometry(p.d, 0.42), linen, s * (p.w / 2 - 0.003), 0.54, 0, [0, PI / 2, 0]);
        for (const z of [-1, 1]) P.add(cyl(0.028, 0.024, 0.73, 12), kit.wood(), s * (p.w / 2 - 0.09), 0.365, z * (p.d / 2 - 0.09));
      }
      wineGlass(P, glass(kit), -0.3, 0.756, 0.1, kit.plain('#e8c36a', 0.2));
      wineGlass(P, glass(kit), 0.24, 0.756, 0.14, kit.plain('#e8c36a', 0.2));
      bottle(P, kit.plain('#23402a', 0.12), kit.plain('#d9b45a', 0.3, 0.8), 0.02, 0.756, -0.14, 0.3);
      candle(P, kit.plain(c.v === 'cel' ? '#b3243f' : '#f2ead6', 0.6), glow(kit, '#ffc266', 2.6), 0.4, 0.756, -0.18, 0.12);
      g.add(P.build('mesa-terraza'));
      for (const x of [-0.32, 0.32]) at(g, gardenChair(kit, c.v === 'cel' ? '#5a3d5c' : '#7a2430'), x, 0, p.d / 2 + 0.2, PI);
      return { g, shadows: [...under(p.w, p.d, 0.4), ...[-0.32, 0.32].map((x) => ({ x, z: p.d / 2 + 0.2, w: 0.4, d: 0.4, a: 0.5, blur: 0.06, round: true }))] };
    }
    return null;
  },
};
