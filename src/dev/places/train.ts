// Muestra de la fase 52: el coche cama («Último tren a Coruña»).
import * as THREE from 'three';
import { bx, canvasTex, cyl, Parts, rb } from '../../ar/furniture';
import { rng } from '../../game/rng';
import { bottle, bulb, type Ctx, glow, photo, type Place, put, shade, spot, wineGlass } from './common';

const H = 2.2;
const T = 0.1;
const WIN = { y0: 0.98, h: 0.92, w: 1.5 };

function nightView() {
  return canvasTex(1024, 640, (g) => {
    const r = rng(77);
    const sky = g.createLinearGradient(0, 0, 0, 640);
    sky.addColorStop(0, '#0a1430');
    sky.addColorStop(0.55, '#2a3f6b');
    sky.addColorStop(0.75, '#5a6a8c');
    g.fillStyle = sky;
    g.fillRect(0, 0, 1024, 640);
    for (let i = 0; i < 90; i++) {
      g.fillStyle = `rgba(255,255,255,${0.2 + r.next() * 0.6})`;
      g.fillRect(r.next() * 1024, r.next() * 300, 1.6, 1.6);
    }
    const halo = g.createRadialGradient(760, 130, 10, 760, 130, 150);
    halo.addColorStop(0, 'rgba(240,240,255,0.7)');
    halo.addColorStop(1, 'rgba(240,240,255,0)');
    g.fillStyle = halo;
    g.fillRect(560, 0, 464, 320);
    g.fillStyle = '#f3f1e2';
    g.beginPath();
    g.arc(760, 130, 30, 0, 7);
    g.fill();
    const hill = (y: number, a: number, c: string, f: number) => {
      g.fillStyle = c;
      g.beginPath();
      g.moveTo(0, 640);
      for (let x = 0; x <= 1024; x += 8) g.lineTo(x, y + Math.sin(x * f + y) * a + Math.sin(x * f * 2.7) * a * 0.4);
      g.lineTo(1024, 640);
      g.fill();
    };
    hill(400, 50, '#2b3a5c', 0.006);
    hill(460, 34, '#1a2743', 0.009);
    // Un pueblo a lo lejos
    for (let i = 0; i < 40; i++) {
      g.fillStyle = r.next() < 0.7 ? '#ffd27a' : '#fff0c8';
      g.fillRect(180 + r.next() * 260, 468 + r.next() * 34, 3, 3);
    }
    hill(530, 20, '#0c1426', 0.013);
    // Pinos borrosos por la velocidad
    for (let i = 0; i < 26; i++) {
      const x = r.next() * 1024;
      const h = 60 + r.next() * 130;
      const gr = g.createLinearGradient(x - 40, 0, x + 40, 0);
      gr.addColorStop(0, 'rgba(5,9,18,0)');
      gr.addColorStop(0.5, 'rgba(5,9,18,0.85)');
      gr.addColorStop(1, 'rgba(5,9,18,0)');
      g.fillStyle = gr;
      g.fillRect(x - 40, 640 - h, 80, h);
    }
  });
}

/** Pared exterior con ventanas: friso de palisandro, moldura de latón y paneles lacados arriba, y el techo que se curva. */
function sideWall(ctx: Ctx, P: Parts, x0: number, x1: number, wins: number[], view: THREE.Material) {
  const { kit } = ctx;
  const wood = photo(kit, 'rosewood', '#ffffff', { roughness: 0.32 });
  const cream = kit.plain('#eadfc6', 0.38);
  const brass = kit.plain('#c99a42', 0.25, 1);
  const zi = -1.7;
  const run = (y0: number, y1: number, m: THREE.Material, z: number, d: number, cut: boolean) => {
    let a = x0;
    for (const w of cut ? wins : []) {
      P.add(bx(w - WIN.w / 2 - a, y1 - y0, d), m, (a + w - WIN.w / 2) / 2, (y0 + y1) / 2, z);
      a = w + WIN.w / 2;
    }
    P.add(bx(x1 - a, y1 - y0, d), m, (a + x1) / 2, (y0 + y1) / 2, z);
  };
  const zc = -1.8 + T / 2;
  run(0, WIN.y0, cream, zc, T, false);
  run(WIN.y0, WIN.y0 + WIN.h, cream, zc, T, true);
  run(WIN.y0 + WIN.h, H, cream, zc, T, false);
  // Chapa de fuera, azul con filetes dorados
  const livery = kit.plain('#101c38', 0.22, 0.45);
  run(-0.25, WIN.y0, livery, -1.81, 0.02, false);
  run(WIN.y0, WIN.y0 + WIN.h, livery, -1.81, 0.02, true);
  run(WIN.y0 + WIN.h, H + 0.02, livery, -1.81, 0.02, false);
  for (const y of [0.3, 0.86, 2.05]) run(y, y + 0.025, brass, -1.822, 0.006, false);
  // Friso con cuarterones
  run(0, 0.9, wood, zi + 0.012, 0.024, false);
  run(0, 0.1, kit.plain('#2a1712', 0.5), zi + 0.03, 0.014, false);
  run(0.9, 0.93, brass, zi + 0.02, 0.04, false);
  for (let x = x0 + 0.1; x + 0.6 < x1; x += 0.72) {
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
  for (const w of wins) for (const s of [-1, 1]) P.add(rb(0.09, H - 0.93, 0.03, 0.01), wood, w + s * (WIN.w / 2 + 0.12), (H + 0.93) / 2, zi + 0.014, undefined, true);
  run(H - 0.1, H, wood, zi + 0.02, 0.04, false);
  run(H - 0.115, H - 0.1, brass, zi + 0.025, 0.05, false);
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
  for (const w of wins) {
    const F = new Parts();
    const { y0, h, w: W } = WIN;
    for (const s of [-1, 1]) {
      F.add(rb(0.05, h + 0.1, 0.05, 0.015), brass, w + s * (W / 2), y0 + h / 2, zi + 0.01);
      F.add(rb(W + 0.1, 0.05, 0.05, 0.015), brass, w, y0 + h / 2 + (s * h) / 2, zi + 0.01);
    }
    F.add(bx(W, 0.02, 0.02), brass, w, y0 + h * 0.72, zi - 0.02);
    F.add(rb(W + 0.2, 0.03, 0.14, 0.01), wood, w, y0 - 0.03, zi + 0.06);
    const blind = kit.fabric('#8a2432');
    F.add(bx(W - 0.08, 0.2, 0.008), blind, w, y0 + h - 0.12, zi + 0.0);
    F.add(cyl(0.012, 0.012, W - 0.06, 10), brass, w, y0 + h - 0.225, zi, [0, 0, Math.PI / 2]);
    F.add(cyl(0.006, 0.006, 0.1, 8), brass, w, y0 + h - 0.28, zi);
    g.add(F.build('ventana'));
    const pane = new THREE.Mesh(new THREE.PlaneGeometry(W, h), view);
    pane.position.set(w, y0 + h / 2, -1.77);
    g.add(pane);
    // Cortinillas recogidas
    for (const s of [-1, 1]) {
      const C = new Parts();
      for (let i = 0; i < 6; i++) C.add(cyl(0.022, 0.026, h + 0.12, 10), blind, w + s * (W / 2 - 0.02 - i * 0.03), y0 + h / 2 - 0.02, zi + 0.045 + (i % 2) * 0.016);
      g.add(C.build('cortina'));
    }
  }
  return g;
}

/** Mampara entre compartimentos (a lo largo de z), entera o cortada a `h`. */
function partition(ctx: Ctx, P: Parts, x: number, h: number, face: 1 | -1) {
  const { kit } = ctx;
  const wood = photo(kit, 'rosewood', '#ffffff', { roughness: 0.32 });
  const cream = kit.plain('#eadfc6', 0.38);
  const brass = kit.plain('#c99a42', 0.25, 1);
  const z0 = -1.7;
  const z1 = 1.8;
  const L = z1 - z0;
  const zc = (z0 + z1) / 2;
  P.add(bx(0.05, h, L), h < 1 ? wood : cream, x, h / 2, zc);
  for (const s of h < 1 ? [1, -1] : [face]) {
    const fx = x + s * 0.03;
    P.add(bx(0.012, Math.min(h, 0.9), L), wood, fx, Math.min(h, 0.9) / 2, zc);
    P.add(bx(0.014, 0.1, L), kit.plain('#2a1712', 0.5), fx + s * 0.004, 0.05, zc);
    if (h > 0.93) P.add(bx(0.03, 0.03, L), brass, fx + s * 0.006, 0.915, zc);
    for (let z = z0 + 0.1; z + 0.6 < z1; z += 0.72) {
      const ph = Math.min(0.6, h - 0.22);
      if (ph > 0.12) P.add(rb(0.014, ph, 0.6, 0.006), wood, fx + s * 0.01, 0.2 + ph / 2, z + 0.3);
    }
  }
  if (h > 2) {
    for (const z of [-1.0, 0.1, 1.2]) P.add(rb(0.03, h - 0.93, 0.09, 0.01), wood, x + face * 0.035, (h + 0.93) / 2, z, undefined, true);
    P.add(bx(0.05, 0.1, L), wood, x + face * 0.02, h - 0.05, zc);
  } else {
    // Canto del corte
    P.add(bx(0.056, 0.012, L), kit.plain('#d8b98a', 0.7), x, h + 0.004, zc);
  }
}

/** Litera: abajo la cama hecha y arriba la segunda, desplegada, con su red y la escalerilla. */
function berth(ctx: Ctx, w: number, d: number, upper: boolean) {
  const { kit } = ctx;
  const P = new Parts();
  const wood = photo(kit, 'rosewood', '#ffffff', { roughness: 0.32 });
  const brass = kit.plain('#c99a42', 0.25, 1);
  const sheet = kit.fabric('#f1ece0', 0.9);
  const wool = kit.fabric('#7d2230', 0.98);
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
function foldTable(ctx: Ctx, w: number, d: number) {
  const { kit } = ctx;
  const P = new Parts();
  const wood = photo(kit, 'rosewood', '#ffffff', { roughness: 0.32 });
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
  P.add(new THREE.CylinderGeometry(0.055, 0.1, 0.12, 24, 1, true), kit.mat('pantalla', () => new THREE.MeshStandardMaterial({ color: '#f2b48a', emissive: '#ff9a55', emissiveIntensity: 0.9, side: THREE.DoubleSide, roughness: 0.9 })), -0.38, y + 0.26, -d / 2 + 0.16);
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

function suitcase(ctx: Ctx, w: number, h: number, d: number, color: string) {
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

/** Cartel de viaje de los años treinta. */
function poster() {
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
    for (const [y, a, c] of [[230, 60, '#6d86a0'], [280, 40, '#3f5f7a'], [340, 24, '#2c4a44']] as const) {
      g.fillStyle = c;
      g.beginPath();
      g.moveTo(0, 480);
      for (let x = 0; x <= 820; x += 10) g.lineTo(x, y + Math.sin(x * 0.011 + y) * a + Math.sin(x * 0.027) * a * 0.4);
      g.lineTo(820, 480);
      g.fill();
    }
    g.fillStyle = '#16233f';
    g.beginPath();
    g.moveTo(60, 400);
    g.lineTo(560, 330);
    g.lineTo(560, 376);
    g.lineTo(60, 452);
    g.fill();
    g.fillStyle = '#ffe7a8';
    for (let i = 0; i < 12; i++) g.fillRect(90 + i * 38, 403 - i * 5.4, 20, 12);
    g.fillStyle = '#fff4d8';
    g.font = 'bold 74px Georgia, serif';
    g.fillText('GALICIA', 40, 96);
    g.font = '30px Georgia, serif';
    g.fillText('por ferrocarril', 46, 136);
  });
}

export function train(ctx: Ctx): Place {
  const { kit, L, whole } = ctx;
  const g = new THREE.Group();
  const wood = photo(kit, 'rosewood', '#ffffff', { roughness: 0.32 });
  const brass = kit.plain('#c99a42', 0.25, 1);
  const steel = kit.plain('#2b2e33', 0.45, 0.8);
  const vt = nightView();
  const view = new THREE.MeshStandardMaterial({ map: vt, emissive: '#ffffff', emissiveMap: vt, emissiveIntensity: 0.75, roughness: 0.08, color: '#222' });
  const P = new Parts();
  const x0 = whole ? -3.3 : -1.8;
  const x1 = whole ? 5.45 : 1.8;
  g.add(sideWall(ctx, P, x0, x1, whole ? [0.05, 3.65] : [0.05], view));
  partition(ctx, P, -1.76, H + 0.5, 1);
  // Muebles del caso, en su sitio
  for (const pl of L.props) {
    if (pl.p === 'bed') put(g, pl, berth(ctx, pl.w, pl.d, true));
    if (pl.p === 'table') put(g, pl, foldTable(ctx, pl.w, pl.d));
    shade(g, pl.x, pl.z, pl.rot % Math.PI ? pl.d : pl.w, pl.rot % Math.PI ? pl.w : pl.d);
  }
  // Portaequipajes de latón con red, en la mampara
  const rz = 0.85;
  for (const [dx, y] of [[0.04, 1.86], [0.36, 1.86], [0.4, 1.96]] as const) P.add(cyl(0.012, 0.012, 1.7, 10), brass, -1.73 + dx, y, rz, [Math.PI / 2, 0, 0]);
  for (const z of [rz - 0.8, rz, rz + 0.8]) P.add(rb(0.38, 0.025, 0.02, 0.006), brass, -1.55, 1.85, z);
  for (let i = 0; i < 26; i++) P.add(cyl(0.0025, 0.0025, 0.34, 5), kit.plain('#d9c9a0', 0.9), -1.53, 1.862, rz - 0.82 + i * 0.066, [0, 0, Math.PI / 2]);
  const s1 = suitcase(ctx, 0.62, 0.2, 0.36, '#b98a5c');
  s1.position.set(-1.53, 1.875, rz - 0.35);
  s1.rotation.y = Math.PI / 2 + 0.05;
  const s2 = suitcase(ctx, 0.5, 0.17, 0.33, '#7d8a6a');
  s2.position.set(-1.53, 1.875, rz + 0.38);
  s2.rotation.y = Math.PI / 2 - 0.08;
  g.add(s1, s2);
  // Espejo, percha y abrigo
  P.add(rb(0.02, 0.62, 0.42, 0.008), brass, -1.72, 1.42, 1.42);
  P.add(bx(0.006, 0.56, 0.36), kit.plain('#cfd8de', 0.05, 1), -1.706, 1.42, 1.42);

  const lights: THREE.Object3D[] = [];
  if (whole) {
    // Compartimento vecino, con la mampara cortada para ver el nuestro
    partition(ctx, P, 1.82, 0.5, 1);
    partition(ctx, P, 5.42, 0.5, -1);
    const nb = { x: 4.35, z: -1.2, rot: 0 };
    put(g, nb, berth(ctx, 1.95, 1.0, true));
    shade(g, 4.35, -1.2, 1.95, 1);
    // Suelo del coche: moqueta del vecino, pasillo con alfombra y bastidor
    const carpet = kit.textured('pl:moqueta', 'carpet', '#7d4a4a', { roughness: 0.98 });
    P.add(bx(1.45, 0.012, 3.6), carpet, -2.55, 0.004, 0);
    P.add(bx(3.62, 0.012, 3.6), carpet, 3.63, 0.004, 0);
    P.add(bx(x1 - x0, 0.012, 1.0), kit.textured('pl:tarima', 'oak', '#8a6a4a', { roughness: 0.5 }), (x0 + x1) / 2, 0.004, 2.32);
    P.add(bx(x1 - x0, 0.016, 0.62), kit.textured('pl:corredor', 'carpet', '#2c3f70', { roughness: 0.98 }), (x0 + x1) / 2, 0.006, 2.32);
    for (const z of [2.03, 2.61]) P.add(bx(x1 - x0, 0.018, 0.02), kit.fabric('#c9a052'), (x0 + x1) / 2, 0.007, z);
    P.add(bx(x1 - x0, 0.22, 4.62), kit.plain('#101c38', 0.22, 0.45), (x0 + x1) / 2, -0.115, 0.5);
    // Tabique del pasillo cortado a ras, con el hueco de la puerta corredera de nuestro compartimento
    const low = (a: number, b: number) => {
      P.add(bx(b - a, 0.14, 0.05), wood, (a + b) / 2, 0.07, 1.83);
      P.add(bx(b - a, 0.012, 0.056), kit.plain('#d8b98a', 0.7), (a + b) / 2, 0.145, 1.83);
    };
    low(x0, -0.6);
    low(0.5, 3.0);
    low(4.1, x1);
    P.add(bx(1.1, 0.012, 0.09), brass, -0.05, 0.012, 1.83);
    P.add(bx(1.1, 0.012, 0.09), brass, 3.55, 0.012, 1.83);
    // Costado del pasillo, cortado
    P.add(bx(x1 - x0, 0.1, 0.05), wood, (x0 + x1) / 2, 0.05, 2.78);
    P.add(bx(x1 - x0, 0.12, 0.02), kit.plain('#101c38', 0.22, 0.45), (x0 + x1) / 2, 0.045, 2.815);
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
    lights.push(bulb('#ffb870', 3.2, [3.7, 1.25, -1.0], 3.2));
    lights.push(bulb('#ffc890', 3, [1.05, 1.7, -1.35], 3));
    // Cuadro y apliques entre las dos ventanas
    P.add(rb(0.9, 0.56, 0.03, 0.01), brass, 2.15, 1.5, -1.68);
    const pt = new THREE.Mesh(new THREE.PlaneGeometry(0.82, 0.48), new THREE.MeshStandardMaterial({ map: poster(), roughness: 0.7 }));
    pt.position.set(2.15, 1.5, -1.662);
    g.add(pt);
    for (const x of [1.35, 2.85]) {
      P.add(rb(0.05, 0.16, 0.02, 0.008), brass, x, 1.5, -1.68);
      P.add(cyl(0.006, 0.006, 0.1, 8), brass, x, 1.52, -1.63, [1.3, 0, 0]);
      P.add(cyl(0.035, 0.06, 0.1, 18), glow(kit, '#ffd9a0', 1.4), x, 1.58, -1.58);
    }
    // El vecino: butaca, velador y una maleta a medio cerrar
    const A = new Parts();
    const navy = kit.fabric('#2c4270', 0.95);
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
    lights.push(...spot('#9fb6ee', 190, [-3, 5, 8], [1, -0.5, 1.5], 38, 0.8, false));
  }
  // Ropa colgada
  const C = new Parts();
  const coat = kit.fabric('#4a3f38', 0.98);
  C.add(rb(0.14, 0.95, 0.42, 0.06, 3), coat, 0, -0.5, 0);
  C.add(rb(0.1, 0.75, 0.13, 0.05, 3), coat, 0.02, -0.42, 0.25, [0.1, 0, 0]);
  C.add(rb(0.1, 0.75, 0.13, 0.05, 3), coat, 0.02, -0.42, -0.25, [-0.1, 0, 0]);
  C.add(cyl(0.008, 0.008, 0.1, 8), brass, -0.03, 0.02, 0, [0, 0, 1.2]);
  const cg = C.build('abrigo');
  cg.position.set(-1.64, 1.7, -0.12);
  if (!L.props.some((p) => p.rect[0] < -1.3 && p.rect[2] < 0.2 && p.rect[3] > -0.4)) g.add(cg);
  g.add(P.build('vagon'));
  // Plafones del techo (curvo) y luz general
  lights.push(...spot('#ffdcae', whole ? 62 : 30, [whole ? 1.0 : 0.4, whole ? 4.6 : 3.6, 1.3], [whole ? 0.8 : -0.1, 0, -0.1], whole ? 54 : 52, 0.8));
  const tb = L.props.find((p) => p.p === 'table');
  if (tb) lights.push(bulb('#ff9d55', 2.2, [tb.x - (tb.rot % Math.PI ? 0.25 : 0.38), 1.12, tb.z - (tb.rot % Math.PI ? 0 : 0.25)], 3.4, true));
  return { g, lights, env: 0.42, bg: '#0d111b' };
}
