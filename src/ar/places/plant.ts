// Fase 52: las salas técnicas. La cámara frigorífica del restaurante (con la cocina al lado), la sala de servidores de
// Nimbus y la sala de máquinas de la Fuente Mágica, bajo el agua.
import * as THREE from 'three';
import { rng } from '../../game/rng';
import { bx, canvasTex, cyl, type Kit, lathe, Parts, rb } from '../furniture';
import type { TexKey } from '../textures';
import { bottle, bulb, glow, inFront, photo, type PlaceCtx, type PlaceMaker, type PlaceOut, shade, spot, under } from './common';
import { hall, tileM, ZI } from './hall';
import { rack, sign } from './works';

const PI = Math.PI;
const inox = (kit: Kit) => kit.plain('#c3c9cc', 0.3, 0.85);
const dark = (kit: Kit) => kit.plain('#1d1f22', 0.6, 0.3);
const red = (kit: Kit) => kit.plain('#b3201c', 0.35);
const at = (g: THREE.Group, o: THREE.Object3D, x: number, y: number, z: number, ry = 0) => {
  o.position.set(x, y, z);
  o.rotation.y = ry;
  g.add(o);
};

// ——— Cámara frigorífica ———
const foodShelf = (kit: Kit) => (P: Parts, y: number, i: number, room: number, w = 0.8) => {
  const n = Math.max(3, Math.round(w / 0.26));
  for (let k = 0; k < n; k++) {
    const x = -w / 2 + (w * (k + 0.5)) / n;
    const q = (k + i) % 4;
    if (q === 0) {
      P.add(rb(0.22, 0.13, 0.3, 0.012), kit.plain('#dfe6e8', 0.35), x, y + 0.065, 0);
      for (let j = 0; j < 9; j++) P.add(new THREE.SphereGeometry(0.036, 10, 8), kit.plain(['#c8301f', '#d9821f', '#5a8a34'][i % 3], 0.5), x - 0.07 + (j % 3) * 0.07, y + 0.145 + (j % 2) * 0.012, -0.09 + Math.floor(j / 3) * 0.09);
    } else if (q === 1) {
      P.add(cyl(0.1, 0.1, Math.min(0.24, room), 26), inox(kit), x, y + Math.min(0.24, room) / 2, 0);
      P.add(cyl(0.105, 0.105, 0.012, 26), inox(kit), x, y + Math.min(0.24, room) + 0.006, 0);
      P.add(cyl(0.015, 0.015, 0.03, 10), dark(kit), x, y + Math.min(0.24, room) + 0.026, 0);
    } else if (q === 2) {
      for (let j = 0; j < 2; j++) P.add(rb(0.2, 0.09, 0.3, 0.012), kit.plain(['#6fa8c8', '#e9eef0'][j], 0.3), x, y + 0.045 + j * 0.095, 0);
      P.add(rb(0.08, 0.04, 0.002, 0.001), kit.plain('#f7f3e2', 0.8), x, y + 0.05, 0.152);
    } else {
      for (let j = 0; j < 3; j++) P.add(cyl(0.033, 0.033, 0.24, 14), kit.plain(['#f4f4ef', '#cfa94a', '#8a2a22'][j], 0.35), x - 0.07 + j * 0.07, y + 0.12, 0.03);
    }
  }
};
const frost = () =>
  canvasTex(512, 512, (c) => {
    c.clearRect(0, 0, 512, 512);
    const r = rng(4);
    for (let i = 0; i < 1500; i++) {
      const x = r.next() * 512;
      const y = 512 - r.next() ** 2.4 * 512;
      const s = 6 + r.next() * 26;
      const k = c.createRadialGradient(x, y, 0, x, y, s);
      k.addColorStop(0, 'rgba(255,255,255,0.13)');
      k.addColorStop(1, 'rgba(255,255,255,0)');
      c.fillStyle = k;
      c.fillRect(x - s, y - s, s * 2, s * 2);
    }
  });

function cold(ctx: PlaceCtx): PlaceOut {
  const { kit } = ctx;
  const panel = kit.mat('pt:panel', () => {
    const map = canvasTex(256, 64, (c) => {
      c.fillStyle = '#eef3f5';
      c.fillRect(0, 0, 256, 64);
      c.fillStyle = '#c3cdd2';
      c.fillRect(0, 0, 3, 64);
      c.fillStyle = '#ffffff';
      c.fillRect(3, 0, 2, 64);
    });
    map.wrapS = map.wrapT = THREE.RepeatWrapping;
    const m = new THREE.MeshStandardMaterial({ map, roughness: 0.35 });
    m.userData.tile = 1.0;
    return m;
  });
  const fl = kit.textured('pt:suelo-frio', 'tiles', '#b9b4ab', { roughness: 0.4 });
  const h = hall(ctx, {
    h: 2.7, wall: panel, base: { m: inox(kit), h: 0.22 }, floor: fl, cut: kit.plain('#9aa6ad', 0.4, 0.6), gap: [1.8, 5.6], env: 0.42, ceil: panel,
    lamp: spot('#eef5ff', 105, [1.6, 6.2, 4.6], [1.2, 0, -0.2], 46, 0.85, { shadow: true }),
  });
  const { P, S, g } = h;
  const M = inox(kit);
  // Escarcha en las paredes de la cámara, y el evaporador con sus ventiladores
  const fm = new THREE.MeshStandardMaterial({ map: frost(), transparent: true, depthWrite: false, roughness: 0.95 });
  if (!h.flatB) {
    const f = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 1.5), fm);
    f.position.set(0.05, 0.97, ZI + 0.004);
    h.shell.add(f);
  }
  if (!h.flatL) {
    const f = new THREE.Mesh(new THREE.PlaneGeometry(3.5, 1.5), fm);
    f.position.set(ZI + 0.004, 0.97, 0);
    f.rotation.y = PI / 2;
    h.shell.add(f);
  }
  S.add(rb(1.5, 0.42, 0.36, 0.02), kit.plain('#d5dcdf', 0.4, 0.4), -0.55, 2.38, ZI + 0.2);
  for (const x of [-0.95, -0.15]) {
    S.add(cyl(0.165, 0.165, 0.02, 32), dark(kit), x, 2.38, ZI + 0.385, [PI / 2, 0, 0]);
    for (let i = 1; i < 5; i++) S.add(new THREE.TorusGeometry(0.036 * i, 0.003, 5, 30), M, x, 2.38, ZI + 0.402);
    for (let i = 0; i < 4; i++) S.add(rb(0.3, 0.05, 0.006, 0.002), M, x, 2.38, ZI + 0.394, [0.3, 0, (i * PI) / 4]);
  }
  for (let i = 0; i < 11; i++) S.add(new THREE.ConeGeometry(0.011, 0.07 + (i % 3) * 0.04, 7), kit.mat('pt:hielo', () => new THREE.MeshStandardMaterial({ color: '#dceefa', roughness: 0.06, transparent: true, opacity: 0.8 })), -1.2 + i * 0.13, 2.14 - (i % 3) * 0.02, ZI + 0.3, [PI, 0, 0]);
  // El tabique de la cámara, cortado, y su puerta: arrancada de la bisagra y apoyada en la pared de la cocina
  P.add(bx(0.12, 0.3, 2.5), panel, 1.86, 0.15, -0.55);
  P.add(bx(0.122, 0.012, 2.5), kit.plain('#9aa6ad', 0.4, 0.6), 1.86, 0.306, -0.55);
  P.add(bx(0.12, h.H, 0.12), panel, 1.86, h.H / 2, ZI + 0.04);
  const tile = tileM(kit, '#eef0ea');
  P.add(bx(3.74, h.H, 0.1), tile, 3.73, h.H / 2, -1.75);
  P.add(bx(3.74, 0.02, 0.102), kit.plain('#9aa6ad', 0.4, 0.6), 3.73, h.H + 0.01, -1.75);
  P.add(rb(0.95, 2.05, 0.1, 0.02), M, 2.45, 1.02, ZI + 0.2, [-0.09, 0, 0]);
  P.add(rb(0.8, 1.88, 0.02, 0.01), kit.plain('#e7ecee', 0.35), 2.45, 1.03, ZI + 0.255, [-0.09, 0, 0]);
  P.add(rb(0.05, 0.3, 0.07, 0.012), dark(kit), 2.8, 1.05, ZI + 0.3, [-0.09, 0, 0]);
  P.add(cyl(0.012, 0.012, 0.2, 10), M, 2.78, 1.25, ZI + 0.31, [0, 0, PI / 2]);
  for (const y of [0.35, 1.7]) P.add(rb(0.11, 0.12, 0.05, 0.008), M, 1.99, y, ZI + 0.28 - y * 0.06, [-0.09, 0, y > 1 ? 0.35 : 0]);
  shade(g, 2.45, ZI + 0.28, 1, 0.35);
  // La cocina: fogones con campana, sartenes colgadas y el pase
  P.add(rb(1.9, 0.86, 0.75, 0.012), M, 4.35, 0.43, ZI + 0.42);
  P.add(rb(1.94, 0.04, 0.79, 0.008), dark(kit), 4.35, 0.88, ZI + 0.42);
  for (let i = 0; i < 6; i++) {
    const x = 3.72 + (i % 3) * 0.6;
    const z = ZI + 0.26 + Math.floor(i / 3) * 0.33;
    P.add(cyl(0.05, 0.05, 0.02, 18), kit.plain('#7a7469', 0.4, 0.8), x, 0.91, z);
    for (let k = 0; k < 2; k++) P.add(rb(0.26, 0.014, 0.014, 0.003), dark(kit), x, 0.932, z, [0, (k * PI) / 2, 0]);
  }
  for (let i = 0; i < 7; i++) P.add(cyl(0.024, 0.024, 0.03, 16), dark(kit), 3.6 + i * 0.25, 0.77, ZI + 0.81, [PI / 2, 0, 0]);
  P.add(rb(0.75, 0.42, 0.02, 0.008), dark(kit), 3.9, 0.38, ZI + 0.8);
  P.add(rb(0.75, 0.42, 0.02, 0.008), dark(kit), 4.8, 0.38, ZI + 0.8);
  for (const x of [3.9, 4.8]) P.add(cyl(0.011, 0.011, 0.6, 10), M, x, 0.62, ZI + 0.84, [0, 0, PI / 2]);
  shade(g, 4.35, ZI + 0.45, 2, 0.85, 0, 0.7);
  const pot = (x: number, y: number, z: number, r: number, hh: number, m: THREE.Material) => {
    P.add(cyl(r, r * 0.97, hh, 30), m, x, y + hh / 2, z);
    P.add(new THREE.TorusGeometry(r, 0.006, 6, 30), m, x, y + hh, z, [PI / 2, 0, 0]);
    P.add(cyl(r * 0.94, r * 0.94, 0.004, 28), kit.plain('#7a3a1c', 0.4), x, y + hh - 0.02, z);
    for (const s of [-1, 1]) P.add(new THREE.TorusGeometry(0.03, 0.007, 6, 12, PI), m, x + s * r, y + hh * 0.75, z, [PI / 2, 0, s > 0 ? -PI / 2 : PI / 2]);
  };
  const cop = kit.plain('#b8693a', 0.25, 0.95);
  pot(3.72, 0.94, ZI + 0.28, 0.14, 0.2, M);
  pot(4.32, 0.94, ZI + 0.58, 0.12, 0.13, cop);
  P.add(cyl(0.15, 0.12, 0.045, 30), dark(kit), 4.92, 0.965, ZI + 0.58);
  P.add(rb(0.03, 0.018, 0.24, 0.006), dark(kit), 4.92, 0.985, ZI + 0.84);
  const hood = new THREE.CylinderGeometry(0.72, 1.42, 0.42, 4, 1, true).rotateY(PI / 4).scale(1, 1, 0.42);
  P.add(hood, kit.mat('pt:campana', () => new THREE.MeshStandardMaterial({ color: '#c3c9cc', roughness: 0.3, metalness: 0.85, side: THREE.DoubleSide })), 4.35, 2.22, ZI + 0.43);
  P.add(rb(2.02, 0.09, 0.86, 0.01), M, 4.35, 1.99, ZI + 0.43);
  P.add(rb(1.7, 0.02, 0.1, 0.004), glow(kit, '#fff2da', 1.6), 4.35, 1.94, ZI + 0.55);
  P.add(rb(0.6, 0.4, 0.35, 0.01), M, 4.35, 2.55, ZI + 0.25);
  P.add(rb(1.7, 0.03, 0.012, 0.004), M, 4.35, 1.62, ZI + 0.03);
  [cop, M, dark(kit), cop, M].forEach((m, i) => {
    const x = 3.7 + i * 0.32;
    const r = 0.075 + (i % 3) * 0.018;
    P.add(cyl(r, r * 0.85, 0.035, 26), m, x, 1.36 - r, ZI + 0.05, [PI / 2, 0, 0]);
    P.add(rb(0.022, 0.2, 0.01, 0.004), m, x, 1.5 - r + 0.04, ZI + 0.04);
  });
  // La isla de emplatado con su barra de calor
  P.add(rb(2.0, 0.05, 0.8, 0.008), M, 3.7, 0.88, 1.15);
  P.add(rb(1.94, 0.03, 0.74, 0.006), M, 3.7, 0.3, 1.15);
  for (const x of [-1, 1]) for (const z of [-1, 1]) P.add(cyl(0.024, 0.024, 0.86, 12), M, 3.7 + x * 0.93, 0.43, 1.15 + z * 0.34);
  shade(g, 3.7, 1.15, 2, 0.8, 0, 0.6);
  for (const x of [-0.93, 0.93]) P.add(cyl(0.014, 0.014, 0.62, 10), M, 3.7 + x, 1.2, 1.15);
  P.add(rb(1.92, 0.05, 0.16, 0.01), M, 3.7, 1.53, 1.15);
  P.add(rb(1.8, 0.012, 0.1, 0.004), glow(kit, '#ff9a4a', 1.6), 3.7, 1.5, 1.15);
  for (let i = 0; i < 4; i++) {
    const x = 3.02 + i * 0.42;
    P.add(lathe([[0, 0], [0.08, 0], [0.135, 0.014], [0.13, 0.018], [0, 0.008]], 30), kit.plain('#f8f7f2', 0.15), x, 0.907, 1.1);
    P.add(new THREE.SphereGeometry(0.03, 12, 8).scale(1.4, 0.7, 1), kit.plain(['#8a3a22', '#c98a3a'][i % 2], 0.5), x, 0.928, 1.1);
    for (let k = 0; k < 4; k++) P.add(new THREE.SphereGeometry(0.009, 8, 6), kit.plain(k % 2 ? '#4a7a34' : '#c8302a', 0.5), x + Math.cos(k * 1.7) * 0.055, 0.922, 1.1 + Math.sin(k * 1.7) * 0.055);
  }
  for (let j = 0; j < 9; j++) P.add(cyl(0.12, 0.12, 0.012, 28), kit.plain('#f8f7f2', 0.15), 3.2, 0.33 + j * 0.014, 1.15);
  P.add(rb(0.46, 0.022, 0.3, 0.006), kit.textured('pt:tabla', 'oak', '#d2a673', { roughness: 0.6 }), 4.4, 0.918, 1.35);
  P.add(rb(0.2, 0.004, 0.035, 0.002), M, 4.36, 0.932, 1.35, [0, 0.4, 0]);
  P.add(rb(0.11, 0.018, 0.024, 0.005), dark(kit), 4.5, 0.936, 1.29, [0, 0.4, 0]);
  at(g, sign(0.7, 0.24, '#1b1b1d', '#e8a13a', [['FUEGO LENTO', 0.54, 74]]), 3.32, 2.3, ZI + 0.012);
  h.lights.push(bulb('#eaf4ff', 11, [0.3, 2.4, 0.3], 5.5), bulb('#ffc890', 6, [3.7, 1.42, 1.4], 3.4, { around: true }), bulb('#fff0d8', 7, [4.35, 1.8, -0.7], 3.6, { around: true, shadow: true }));
  return h.done();
}

// ——— Servidores ———
/** Frente de un armario: equipos de 1U y 2U con sus testigos. Color y luces por separado. */
function rackFront(seed: number) {
  const draw = (lit: boolean) =>
    canvasTex(256, 768, (c) => {
      const r = rng(seed);
      c.fillStyle = lit ? '#000' : '#0b0d10';
      c.fillRect(0, 0, 256, 768);
      let y = 10;
      while (y < 740) {
        const u = r.next() < 0.6 ? 18 : 38;
        const t = r.next();
        if (!lit) {
          c.fillStyle = t < 0.12 ? '#0b0d10' : t < 0.55 ? '#23272d' : '#2f343b';
          c.fillRect(8, y, 240, u - 2);
          c.fillStyle = '#14171b';
          if (t >= 0.12) for (let x = 60; x < 190; x += 6) c.fillRect(x, y + 4, 3, u - 10);
        }
        for (let i = 0; i < 10; i++) {
          const on = r.next();
          if (t < 0.12 || on < 0.35) continue;
          c.fillStyle = on > 0.95 ? '#ff5a3a' : on > 0.78 ? '#ffb03a' : i % 3 ? '#35d07a' : '#3fb6ff';
          if (lit) c.fillRect(i < 5 ? 14 + i * 8 : 200 + (i - 5) * 8, y + 5, 5, 4);
          if (lit && u > 30) c.fillRect(i < 5 ? 14 + i * 8 : 200 + (i - 5) * 8, y + 21, 5, 4);
        }
        y += u;
      }
    });
  return new THREE.MeshStandardMaterial({ map: draw(false), emissive: '#ffffff', emissiveMap: draw(true), emissiveIntensity: 1.6, roughness: 0.4, metalness: 0.3 });
}
function cabinet(kit: Kit, w: number, d: number, h: number, seed: number) {
  const P = new Parts();
  P.add(rb(w, h, d, 0.01), kit.plain('#191b1f', 0.45, 0.5), 0, h / 2, 0);
  P.add(rb(0.012, h - 0.1, 0.012, 0.003), glow(kit, '#2f9ae0', 1.4), -w / 2 + 0.012, h / 2, d / 2 + 0.004);
  P.add(rb(0.02, 0.16, 0.02, 0.005), inox(kit), w / 2 - 0.045, h * 0.5, d / 2 + 0.012);
  const g = P.build('armario-servidores');
  const n = Math.max(1, Math.round(w / 0.62));
  for (let i = 0; i < n; i++) {
    const f = new THREE.Mesh(new THREE.PlaneGeometry(w / n - 0.05, h - 0.08), rackFront(seed + i));
    f.position.set(-w / 2 + (w * (i + 0.5)) / n, h / 2, d / 2 + 0.003);
    g.add(f);
  }
  return g;
}

function servers(ctx: PlaceCtx): PlaceOut {
  const { kit } = ctx;
  const wall = kit.textured('pt:pared-cpd', 'plaster', '#5b6672', { roughness: 0.8 });
  const fl = photo(kit, 'raised', '#aeb8c2', { roughness: 0.4 });
  const h = hall(ctx, { h: 2.8, wall, base: { m: kit.plain('#2a2f36', 0.5, 0.4), h: 0.14 }, floor: fl, under: '#17191c', cut: kit.plain('#8a949e', 0.5, 0.5), env: 0.3, lamp: spot('#dbe8ff', 80, [1.6, 6.2, 4.6], [1.2, 0, -0.2], 46, 0.85, { shadow: true }) });
  const { P, g } = h;
  const M = inox(kit);
  // Hilera contra el fondo y otra en medio, con el pasillo entre ellas
  for (let i = 0; i < 5; i++) at(g, cabinet(kit, 0.62, 0.8, 2.05, 11 + i), 2.45 + i * 0.64, 0, ZI + 0.42);
  shade(g, 3.73, ZI + 0.45, 3.3, 0.95, 0, 0.7);
  for (let i = 0; i < 3; i++) at(g, cabinet(kit, 0.62, 0.8, 1.15, 31 + i), 3.1 + i * 0.64, 0, 0.75);
  shade(g, 3.74, 0.75, 2.0, 0.95, 0, 0.7);
  // Bandejas de cables sobre los armarios
  for (const z of [ZI + 0.25, ZI + 0.55]) P.add(rb(3.6, 0.02, 0.02, 0.004), M, 3.75, 2.32, z);
  for (let x = 2.0; x < 5.55; x += 0.2) P.add(rb(0.014, 0.014, 0.3, 0.003), M, x, 2.32, ZI + 0.4);
  ['#2f7ad8', '#e8c22a', '#d8232a', '#2f7ad8', '#35b06a', '#e6e6e6'].forEach((c, i) => {
    const m = kit.plain(c, 0.6);
    P.add(cyl(0.012, 0.012, 3.55, 8), m, 3.75, 2.345, ZI + 0.29 + i * 0.045, [0, 0, PI / 2]);
    P.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([new THREE.Vector3(2.4 + i * 0.52, 2.345, ZI + 0.29 + i * 0.045), new THREE.Vector3(2.43 + i * 0.52, 2.27, ZI + 0.36 + i * 0.03), new THREE.Vector3(2.45 + i * 0.52, 2.05, ZI + 0.42)]), 12, 0.012, 7), m, 0, 0, 0);
  });
  // Botellas del gas de extinción, con su tubería y el rótulo encendido
  for (let i = 0; i < 3; i++) {
    const x = 5.32;
    const z = 0.1 + i * 0.36;
    P.add(lathe([[0.13, 0], [0.14, 0.03], [0.14, 1.15], [0.1, 1.27], [0.035, 1.33], [0.035, 1.38], [0, 1.38]], 26), red(kit), x, 0, z);
    P.add(cyl(0.028, 0.028, 0.08, 14), kit.plain('#c39a48', 0.3, 0.95), x, 1.42, z);
    P.add(cyl(0.035, 0.035, 0.02, 18), kit.plain('#f2f2ee', 0.4), x - 0.05, 1.42, z, [0, 0, PI / 2]);
    P.add(cyl(0.012, 0.012, 0.2, 8), M, x, 1.55, z);
    shade(g, x, z, 0.36, 0.36, 0, 0.65);
  }
  P.add(cyl(0.02, 0.02, 1.0, 12), red(kit), 5.32, 1.65, 0.46, [PI / 2, 0, 0]);
  const S2 = h.S;
  S2.add(cyl(0.022, 0.022, 3.4, 12), red(kit), 0.05, 2.62, -0.9, [0, 0, PI / 2]);
  for (const x of [-1.1, 0.5]) {
    S2.add(cyl(0.012, 0.012, 0.1, 8), red(kit), x, 2.56, -0.9);
    S2.add(lathe([[0.012, 0.05], [0.045, 0], [0.04, 0], [0, 0.03]], 16), M, x, 2.47, -0.9);
  }
  P.add(cyl(0.022, 0.022, 3.7, 12), red(kit), 3.6, 2.62, -0.9, [0, 0, PI / 2]);
  const warn = sign(0.72, 0.24, '#2a0706', '#ff4a34', [['GAS DE EXTINCIÓN', 0.36, 62], ['ABANDONE LA SALA', 0.7, 46]]);
  const wm = warn.material as THREE.MeshStandardMaterial;
  wm.emissive = new THREE.Color('#ffffff');
  wm.emissiveMap = wm.map;
  wm.emissiveIntensity = 1.3;
  h.shell.add(warn);
  warn.position.set(Math.min(1.2, Math.max(-1.2, h.px)), 2.24, ZI + 0.014);
  // La cabina de seguridad: consola con pantallas tras un vidrio
  P.add(rb(1.5, 0.05, 0.62, 0.01), kit.plain('#2c3138', 0.5), 4.4, 0.74, 2.05);
  for (const s of [-1, 1]) P.add(rb(0.05, 0.72, 0.56, 0.01), kit.plain('#2c3138', 0.5), 4.4 + s * 0.7, 0.36, 2.05);
  shade(g, 4.4, 2.05, 1.5, 0.62, 0, 0.7);
  const scr = canvasTex(384, 216, (c) => {
    c.fillStyle = '#071018';
    c.fillRect(0, 0, 384, 216);
    c.font = '15px monospace';
    ['ARIA > sala de servidores', '00:06 GAS LIBERADO', 'puerta CPD-01: BLOQUEADA', 'O2 ........ 8,9 %', 'desbloqueo: consola'].forEach((t, i) => {
      c.fillStyle = i === 1 || i === 2 ? '#ff6a4a' : '#5fd0ff';
      c.fillText(t, 16, 34 + i * 26);
    });
    c.strokeStyle = '#2f9ae0';
    c.beginPath();
    for (let x = 0; x < 350; x += 6) c.lineTo(16 + x, 186 - Math.max(0, 26 - x / 9) - Math.sin(x / 9) * 4);
    c.stroke();
  });
  for (const [x, r] of [[4.08, 0.18], [4.73, -0.18]] as const) {
    P.add(rb(0.6, 0.36, 0.025, 0.008), dark(kit), x, 1.1, 1.9, [0, r, 0]);
    P.add(rb(0.05, 0.16, 0.04, 0.008), dark(kit), x, 0.85, 1.88);
    const q = new THREE.Mesh(new THREE.PlaneGeometry(0.56, 0.32), new THREE.MeshStandardMaterial({ map: scr, emissive: '#ffffff', emissiveMap: scr, emissiveIntensity: 1, roughness: 0.2 }));
    q.position.set(x + Math.sin(r) * 0.0145, 1.1, 1.9 + Math.cos(r) * 0.0145);
    q.rotation.y = r;
    g.add(q);
  }
  P.add(rb(0.42, 0.02, 0.14, 0.006), dark(kit), 4.4, 0.775, 2.2);
  // Silla de oficina
  const seat = kit.fabric('#2b3340');
  P.add(rb(0.48, 0.08, 0.46, 0.03), seat, 4.35, 0.48, 2.68);
  P.add(rb(0.44, 0.55, 0.07, 0.03), seat, 4.35, 0.82, 2.9, [0.08, 0, 0]);
  P.add(cyl(0.025, 0.025, 0.34, 12), M, 4.35, 0.27, 2.68);
  for (let i = 0; i < 5; i++) P.add(rb(0.27, 0.025, 0.04, 0.008), dark(kit), 4.35 + Math.cos(i * 1.257) * 0.13, 0.08, 2.68 + Math.sin(i * 1.257) * 0.13, [0, -i * 1.257, 0]);
  shade(g, 4.35, 2.68, 0.55, 0.55);
  h.lights.push(bulb('#cfe2ff', 9, [0.3, 2.45, 0.3], 6), bulb('#4aa8ff', 7, [3.7, 1.6, -0.35], 3.6, { around: true }), bulb('#7fc4ff', 3, [4.4, 1.2, 2.3], 2, { around: true }), bulb('#ff4a34', 2.2, [warn.position.x, 2.2, ZI + 0.4], 2.2));
  return h.done();
}

// ——— La Fuente Mágica ———
const pipe = (P: Parts, m: THREE.Material, r: number, pts: [number, number, number][]) => {
  for (let i = 1; i < pts.length; i++) {
    const a = new THREE.Vector3(...pts[i - 1]);
    const b = new THREE.Vector3(...pts[i]);
    const d = b.clone().sub(a);
    const e = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize()));
    const c = a.clone().add(b).multiplyScalar(0.5);
    P.add(cyl(r, r, d.length(), 20), m, c.x, c.y, c.z, [e.x, e.y, e.z]);
    if (i < pts.length - 1) P.add(new THREE.SphereGeometry(r * 1.08, 18, 14), m, b.x, b.y, b.z);
  }
};
const flange = (kit: Kit, P: Parts, m: THREE.Material, r: number, x: number, y: number, z: number, rot: [number, number, number]) => {
  P.add(cyl(r * 1.4, r * 1.4, 0.045, 24), m, x, y, z, rot);
  void kit;
};
const wheel = (kit: Kit, P: Parts, r: number, x: number, y: number, z: number, rot: [number, number, number]) => {
  P.add(new THREE.TorusGeometry(r, r * 0.11, 8, 28), red(kit), x, y, z, rot);
  const e = new THREE.Euler(...rot);
  for (let k = 0; k < 2; k++) {
    const q = new THREE.Quaternion().setFromEuler(e).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), (k * PI) / 2));
    const f = new THREE.Euler().setFromQuaternion(q);
    P.add(cyl(r * 0.08, r * 0.08, r * 1.9, 8), red(kit), x, y, z, [f.x, f.y, f.z]);
  }
};
const gauge = (kit: Kit, P: Parts, r: number, x: number, y: number, z: number) => {
  P.add(cyl(r, r, 0.04, 26), kit.plain('#c39a48', 0.3, 0.95), x, y, z, [PI / 2, 0, 0]);
  P.add(cyl(r * 0.86, r * 0.86, 0.003, 26), kit.plain('#f4efe0', 0.4), x, y, z + 0.022, [PI / 2, 0, 0]);
  P.add(bx(0.006, r * 0.75, 0.003), dark(kit), x + r * 0.2, y + r * 0.2, z + 0.025, [0, 0, -0.8]);
};
const toolShelf = (kit: Kit) => (P: Parts, y: number, i: number, _room: number, w = 0.8) => {
  for (let k = 0; k < 4; k++) {
    const x = -w / 2 + 0.14 + k * ((w - 0.28) / 3);
    if ((k + i) % 3 === 0) gauge(kit, P, 0.065, x, y + 0.07, 0.02);
    else if ((k + i) % 3 === 1) {
      P.add(cyl(0.05, 0.055, 0.15, 18), kit.plain('#3f6a5a', 0.5), x, y + 0.075, 0);
      P.add(cyl(0.008, 0.012, 0.16, 8), kit.plain('#c39a48', 0.3, 0.95), x + 0.05, y + 0.19, 0, [0, 0, -0.7]);
    } else P.add(new THREE.TorusGeometry(0.075, 0.02, 8, 22), dark(kit), x, y + 0.022, 0, [PI / 2, 0, 0]);
  }
};

function pumps(ctx: PlaceCtx): PlaceOut {
  const { kit } = ctx;
  const tile = tileM(kit, '#dfe6dc', 0.3, 0.15);
  const green = tileM(kit, '#2c6f76', 0.3, 0.15);
  const fl = photo(kit, 'slabs', '#9aa09a');
  const h = hall(ctx, { h: 3.0, wall: tile, base: { m: green, h: 1.05, cap: kit.plain('#1d4a4e', 0.3) }, floor: fl, under: '#1b2224', x1: 5.8, view: { r: 10, target: [1.4, 0.7, 0.2] }, env: 0.36, lamp: spot('#fff0d8', 110, [1.6, 6.2, 4.6], [1.2, 0, -0.2], 46, 0.85, { shadow: true }) });
  const { P, S, g } = h;
  const paint = kit.plain('#3f6a5a', 0.4, 0.3);
  const grey = kit.plain('#6f7a7a', 0.45, 0.5);
  // El depósito: brocal alicatado, agua iluminada y barandilla por un lado
  const X = 3.95;
  const Z = 1.35;
  const W = 2.7;
  const D = 1.6;
  for (const s of [-1, 1]) {
    P.add(bx(W, 0.62, 0.16), green, X, 0.31, Z + s * (D / 2 - 0.08));
    P.add(rb(W + 0.06, 0.06, 0.24, 0.015), kit.plain('#cfd4c8', 0.4), X, 0.64, Z + s * (D / 2 - 0.08));
    P.add(bx(0.16, 0.62, D), green, X + s * (W / 2 - 0.08), 0.31, Z);
    P.add(rb(0.24, 0.06, D + 0.06, 0.015), kit.plain('#cfd4c8', 0.4), X + s * (W / 2 - 0.08), 0.64, Z);
  }
  shade(g, X, Z, W + 0.1, D + 0.1, 0, 0.7);
  const water = canvasTex(512, 512, (c) => {
    const k = c.createLinearGradient(0, 0, 512, 512);
    k.addColorStop(0, '#0f5f78');
    k.addColorStop(0.45, '#2a93a8');
    k.addColorStop(0.7, '#7a4a9a');
    k.addColorStop(1, '#b8436a');
    c.fillStyle = k;
    c.fillRect(0, 0, 512, 512);
    c.lineWidth = 2;
    for (let i = 0; i < 46; i++) {
      c.strokeStyle = `rgba(230,250,255,${0.08 + (i % 5) * 0.035})`;
      c.beginPath();
      for (let x = 0; x <= 512; x += 10) c.lineTo(x, i * 11.4 + Math.sin(x / 23 + i * 1.9) * 7 + Math.sin(x / 9 + i) * 2.5);
      c.stroke();
    }
  });
  const wat = new THREE.Mesh(new THREE.PlaneGeometry(W - 0.3, D - 0.3), new THREE.MeshStandardMaterial({ map: water, emissive: '#ffffff', emissiveMap: water, emissiveIntensity: 0.16, roughness: 0.08, metalness: 0.2 }));
  wat.rotation.x = -PI / 2;
  wat.position.set(X, 0.52, Z);
  g.add(wat);
  // Tres bombas en fila con su motor, y los colectores en la pared
  for (let i = 0; i < 3; i++) {
    const x = 2.7 + i * 1.12;
    const z = ZI + 0.75;
    P.add(rb(0.85, 0.16, 0.62, 0.015), kit.plain('#8c8f88', 0.9), x, 0.08, z);
    P.add(cyl(0.23, 0.23, 0.42, 28), paint, x - 0.12, 0.42, z, [0, 0, PI / 2]);
    for (let k = 0; k < 7; k++) P.add(new THREE.TorusGeometry(0.235, 0.008, 6, 28), paint, x - 0.28 + k * 0.053, 0.42, z, [0, PI / 2, 0]);
    P.add(rb(0.16, 0.1, 0.12, 0.012), paint, x - 0.12, 0.69, z);
    P.add(cyl(0.03, 0.03, 0.25, 12), inox(kit), x + 0.16, 0.42, z, [0, 0, PI / 2]);
    P.add(new THREE.TorusGeometry(0.19, 0.09, 14, 30), grey, x + 0.28, 0.42, z, [0, PI / 2, 0]);
    pipe(P, grey, 0.075, [[x + 0.28, 0.6, z], [x + 0.28, 1.62, z], [x + 0.28, 1.62, ZI + 0.16]]);
    flange(kit, P, grey, 0.075, x + 0.28, 0.85, z, [0, 0, 0]);
    flange(kit, P, grey, 0.075, x + 0.28, 1.42, z, [0, 0, 0]);
    wheel(kit, P, 0.13, x + 0.28, 1.14, z + 0.2, [0, 0, 0]);
    P.add(cyl(0.016, 0.016, 0.16, 8), inox(kit), x + 0.28, 1.14, z + 0.12, [PI / 2, 0, 0]);
    P.add(new THREE.SphereGeometry(0.115, 18, 14), grey, x + 0.28, 1.14, z);
    shade(g, x, z, 0.95, 0.7, 0, 0.7);
    gauge(kit, P, 0.085, x - 0.22, 1.5, ZI + 0.05);
  }
  pipe(P, grey, 0.13, [[1.95, 1.62, ZI + 0.17], [5.7, 1.62, ZI + 0.17]]);
  for (const x of [2.42, 3.54, 4.66]) flange(kit, P, grey, 0.13, x, 1.62, ZI + 0.17, [0, 0, PI / 2]);
  pipe(P, kit.plain('#2f6f74', 0.4, 0.3), 0.06, [[1.95, 2.45, ZI + 0.1], [5.7, 2.45, ZI + 0.1]]);
  S.add(cyl(0.06, 0.06, 3.65, 18), kit.plain('#2f6f74', 0.4, 0.3), 0.12, 2.45, ZI + 0.1, [0, 0, PI / 2]);
  // Cuadro eléctrico de mármol con palancas y los colores de la fuente
  const mar = photo(kit, 'marble', '#eae7de', { roughness: 0.25 });
  P.add(rb(1.5, 0.72, 0.05, 0.008), mar, 4.35, 2.02, ZI + 0.04);
  ['#d8232a', '#e8a12a', '#2f9a4a', '#2f6fd8', '#b03ab0'].forEach((c, i) => {
    const x = 3.8 + i * 0.275;
    P.add(cyl(0.05, 0.05, 0.03, 22), kit.plain('#c39a48', 0.3, 0.95), x, 2.24, ZI + 0.075, [PI / 2, 0, 0]);
    P.add(new THREE.SphereGeometry(0.036, 16, 10), glow(kit, c, i === 0 ? 1.8 : 0.5), x, 2.24, ZI + 0.09);
    P.add(rb(0.03, 0.2, 0.015, 0.004), kit.plain('#b8693a', 0.3, 0.95), x, 1.97, ZI + 0.1, [0.5, 0, 0]);
    P.add(cyl(0.013, 0.013, 0.09, 10), dark(kit), x, 2.06, ZI + 0.16, [0.5, 0, 0]);
  });
  // Un farol de mano en el brocal y la caja de herramientas del ingeniero
  P.add(cyl(0.05, 0.06, 0.04, 18), dark(kit), 2.75, 0.69, 0.66);
  P.add(cyl(0.035, 0.035, 0.1, 16), glow(kit, '#ffd694', 1.6), 2.75, 0.76, 0.66);
  P.add(cyl(0.015, 0.05, 0.05, 16), dark(kit), 2.75, 0.835, 0.66);
  P.add(rb(0.42, 0.18, 0.22, 0.012), kit.plain('#7a2a22', 0.5, 0.2), 2.2, 0.1, 0.9, [0, 0.35, 0]);
  P.add(new THREE.TorusGeometry(0.09, 0.012, 8, 18, PI), dark(kit), 2.2, 0.19, 0.9, [0, 0.35, 0]);
  shade(g, 2.2, 0.9, 0.46, 0.26, 0.35, 0.65);
  at(g, sign(1.25, 0.3, '#1d4a4e', '#f1e6c4', [['FONT MÀGICA · 1929', 0.54, 58]]), 2.95, 2.72, ZI + 0.012);
  h.lights.push(bulb('#5fd0e8', 2.6, [X - 0.6, 1.3, Z], 3.4, { around: true }), bulb('#e05a9a', 1.4, [X + 0.8, 1.2, Z + 0.2], 2.8, { around: true }), spot('#fff0d0', 55, [3.8, 3.8, 2.4], [3.9, 0.6, -0.8], 44, 0.7, { around: true, shadow: true }), bulb('#ffe6c0', 9, [0.3, 2.6, 0.3], 6));
  return h.done();
}

const MAKE: Record<string, (c: PlaceCtx) => PlaceOut> = { cold, servers, pumps };
const FLOOR: Record<string, [string, string, number]> = { cold: ['tiles', '#b9b4ab', 0.4], servers: ['raised', '#aeb8c2', 0.4], pumps: ['slabs', '#9aa09a', 0.8] };

export const maker: PlaceMaker = {
  era: {},
  tex: ['slabs', 'slabs-n', 'marble', 'raised'],
  floor: (c) => {
    const [k, color, rough] = FLOOR[c.v] ?? FLOOR.cold;
    return { key: k as unknown as TexKey, color, rough };
  },
  make: (c) => (MAKE[c.v] ?? cold)(c),
  prop(c, p) {
    const { kit } = c;
    const low = inFront(p);
    if (p.p === 'shelf') {
      if (c.v === 'servers') return { g: cabinet(kit, p.w, Math.max(p.d, 0.35), low ? 1.0 : 2.0, 3), shadows: under(p.w, p.d) };
      const f = (c.v === 'pumps' ? toolShelf : foodShelf)(kit);
      const m = c.v === 'pumps' ? kit.plain('#3f6a5a', 0.45, 0.4) : inox(kit);
      return rack(p.w, p.d, m, low ? [0.18, 0.62] : [0.18, 0.62, 1.06, 1.5], low ? 0.98 : 1.9, (P, y, i, room) => f(P, y, i, room, p.w));
    }
    if (p.p === 'table' && c.v === 'cold') {
      const P = new Parts();
      const M = inox(kit);
      P.add(rb(p.w, 0.04, p.d, 0.008), M, 0, 0.86, 0);
      P.add(rb(p.w - 0.06, 0.025, p.d - 0.06, 0.006), M, 0, 0.28, 0);
      for (const x of [-1, 1]) for (const z of [-1, 1]) P.add(cyl(0.022, 0.022, 0.85, 12), M, x * (p.w / 2 - 0.05), 0.425, z * (p.d / 2 - 0.05));
      foodShelf(kit)(P, 0.295, 1, 0.4, p.w - 0.1);
      P.add(rb(0.42, 0.02, 0.28, 0.006), kit.plain('#e9eef0', 0.4), -0.2, 0.89, 0);
      P.add(new THREE.SphereGeometry(0.09, 18, 12).scale(1.5, 0.6, 0.9), kit.plain('#b0473a', 0.5), -0.2, 0.945, 0);
      P.add(rb(0.05, 0.035, 0.11, 0.01), kit.plain('#efe0c8', 0.6), -0.08, 0.94, 0.02);
      bottle(P, kit.plain('#2f5a2c', 0.12), dark(kit), 0.32, 0.88, -0.1, 0.28);
      return { g: P.build('mesa-inox'), shadows: under(p.w, p.d, 0.5) };
    }
    return null;
  },
};
