// Fase 52: crímenes en mitad de la fiesta. El claustro mudéjar de San Pedro (Teruel) en las bodas de Isabel; la gruta
// de cartón piedra de la carroza de Baltasar, en la cabalgata; y el cruceiro de Lousadela, la noche de Difuntos.
import * as THREE from 'three';
import { rng } from '../../game/rng';
import { bx, canvasTex, cyl, type Kit, lathe, Parts, rb } from '../furniture';
import type { TexKey } from '../textures';
import { bulb, glow, ground, photo, type PlaceCtx, type PlaceMaker, type PlaceOut, shade, skirt, spot, under } from './common';
import { sign } from './works';
import { boulder, bunting, bush, candle, clouds, type Ctx2, festoon, halo, house, leaves, moon, type Pano, ridge, skyFill, stars, trees, yard, ZI } from './yard';

const PI = Math.PI;
const iron = (kit: Kit) => kit.plain('#1b1d20', 0.55, 0.6);
const gold = (kit: Kit) => kit.plain('#c9a227', 0.3, 0.9);
const old = (kit: Kit, c = '#a88a68') => photo(kit, 'oldplanks', c, { roughness: 0.9 });
const straw = (kit: Kit) =>
  kit.mat('pz:paja', () => {
    const map = canvasTex(256, 256, (c) => {
      c.fillStyle = '#b08a42';
      c.fillRect(0, 0, 256, 256);
      const r = rng(4);
      for (let i = 0; i < 2600; i++) {
        const v = r.next();
        c.strokeStyle = `rgba(${190 + v * 60},${150 + v * 60},${70 + v * 50},0.8)`;
        c.lineWidth = 0.8 + r.next();
        const x = r.next() * 256;
        const y = r.next() * 256;
        const a = (r.next() - 0.5) * 1.4;
        c.beginPath();
        c.moveTo(x, y);
        c.lineTo(x + Math.cos(a) * 26, y + Math.sin(a) * 26);
        c.stroke();
      }
    });
    map.wrapS = map.wrapT = THREE.RepeatWrapping;
    const m = new THREE.MeshStandardMaterial({ map, roughness: 1 });
    m.userData.tile = 0.4;
    return m;
  });
const at = (g: THREE.Object3D, o: THREE.Object3D, x: number, y: number, z: number, ry = 0) => {
  o.position.set(x, y, z);
  o.rotation.y = ry;
  g.add(o);
  return o;
};
const soil = (kit: Kit, c = '#4a3a2a') => kit.mat(`pz:corte:${c}`, () => new THREE.MeshStandardMaterial({ color: c, roughness: 1, side: THREE.DoubleSide }));
/** Llama: dos lenguas de fuego. */
function flame(P: Parts, m: THREE.Material, x: number, y: number, z: number, h: number) {
  const f = (k: number, dx: number) => {
    const g = lathe([[0, 0], [0.2, 0.12], [0.24, 0.28], [0.14, 0.6], [0.04, 0.88], [0, 1]].map(([a, b]) => [a * h * k, b * h * k]), 12);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) p.setX(i, p.getX(i) + Math.sin((p.getY(i) / h) * 5 + dx * 40) * 0.07 * h * (p.getY(i) / h));
    g.computeVertexNormals();
    P.add(g, m, x + dx, y, z + dx * 0.5);
  };
  f(1, 0);
  f(0.62, 0.05);
}
/** Antorcha de pared o de pie. */
function torch(kit: Kit, P: Parts, x: number, y: number, z: number, standing = false) {
  if (standing) P.add(cyl(0.02, 0.026, y, 10), kit.wood(), x, y / 2, z);
  else P.add(cyl(0.014, 0.014, 0.16, 8), iron(kit), x, y - 0.1, z - 0.07, [PI / 2, 0, 0]);
  P.add(cyl(0.05, 0.03, 0.12, 12), iron(kit), x, y, z);
  P.add(new THREE.TorusGeometry(0.052, 0.008, 6, 18), iron(kit), x, y + 0.05, z, [PI / 2, 0, 0]);
  flame(P, glow(kit, '#ff9a34', 2.8), x, y + 0.05, z, 0.24);
}
/** Pendón de tela con su dibujo, colgado de una vara. */
function pennon(kit: Kit, w: number, h: number, draw: (c: Ctx2) => void, id: string) {
  const m = kit.mat(`pz:pendon:${id}`, () => {
    const map = canvasTex(256, 512, draw);
    return new THREE.MeshStandardMaterial({ map, roughness: 0.95, side: THREE.DoubleSide });
  });
  const s = new THREE.Shape([[-w / 2, h], [w / 2, h], [w / 2, h * 0.18], [0, 0], [-w / 2, h * 0.18]].map(([a, b]) => new THREE.Vector2(a, b)));
  const geo = new THREE.ShapeGeometry(s);
  const p = geo.attributes.position;
  const uv = geo.attributes.uv;
  for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / w + 0.5, p.getY(i) / h);
  const g = new THREE.Group();
  g.add(new THREE.Mesh(geo, m));
  const P = new Parts();
  P.add(cyl(0.012, 0.012, w + 0.12, 10), kit.wood(), 0, h, 0.005, [0, 0, PI / 2]);
  for (const q of [-1, 1]) P.add(new THREE.SphereGeometry(0.022, 12, 9), gold(kit), q * (w / 2 + 0.06), h, 0.005);
  g.add(P.build('vara'));
  return g;
}

// ——— El claustro de San Pedro ———
/** La torre mudéjar iluminada sobre los tejados de Teruel. */
function teruel(p: Pano) {
  const { c, X, Y, k, r, back, W } = p;
  skyFill(p, [[4.4, '#0a0f26'], [2.4, '#1f2a52'], [1.3, '#4a4468'], [0.6, '#8a5f5c']]);
  stars(p, 520, 2.2);
  clouds(p, 10, 2.4, 3.9, '96,92,130', 0.18, 1.7);
  moon(p, back + 1.3, 3.55, 0.13);
  ridge(p, 1.6, 0.3, '#22223c', 4);
  for (const [y, h0, h1, wall] of [[0.9, 0.9, 1.5, '#4a3236'], [0.2, 1.2, 1.9, '#5a3a34']] as const) {
    let x = 0;
    while (x < W) {
      const w = k * (0.5 + r.next() * 0.6);
      house(p, x, Y(y), Math.min(w, W - x), k * (h0 + r.next() * (h1 - h0)), { wall, roof: '#6a3526', p: 0.42, win: 11 });
      x += w;
    }
  }
  // La torre
  const tx = X(back + 5.6);
  const w = k * 0.62;
  const top = Y(4.05);
  const g = c.createLinearGradient(tx - w / 2, 0, tx + w / 2, 0);
  g.addColorStop(0, '#d99a5c');
  g.addColorStop(0.6, '#c07f48');
  g.addColorStop(1, '#6e4028');
  c.fillStyle = g;
  c.fillRect(tx - w / 2, top, w, Y(0) - top);
  halo(p, tx, Y(2.8), k * 1.3, '255,180,110', 0.2);
  const band = (y: number, n: number, a: string, b: string) => {
    for (let i = 0; i < n; i++)
      for (let j = 0; j < 3; j++) {
        c.fillStyle = (i + j) % 2 ? a : b;
        c.fillRect(tx - w / 2 + (w * i) / n, Y(y) + j * 5, w / n, 5);
      }
  };
  for (const y of [3.86, 3.3, 2.72, 2.2]) band(y, 14, '#2f7a5a', '#f0e6cf');
  for (const y of [3.7, 3.12, 2.55])
    for (let i = 0; i < 3; i++) {
      const x = tx + (i - 1) * w * 0.28;
      c.fillStyle = '#2a1512';
      c.beginPath();
      c.moveTo(x - w * 0.08, Y(y) + k * 0.26);
      c.lineTo(x - w * 0.08, Y(y) + k * 0.08);
      c.quadraticCurveTo(x - w * 0.06, Y(y), x, Y(y) - k * 0.04);
      c.quadraticCurveTo(x + w * 0.06, Y(y), x + w * 0.08, Y(y) + k * 0.08);
      c.lineTo(x + w * 0.08, Y(y) + k * 0.26);
      c.fill();
    }
  c.fillStyle = '#c07f48';
  for (let i = 0; i < 5; i++) c.fillRect(tx - w / 2 + (w * i) / 4.6, top - k * 0.07, w * 0.12, k * 0.08);
}
/** Lienzo de arcos apuntados con doble rosca, ventana a la galería. */
function arcade(m: THREE.Material, trim: THREE.Material, tile: THREE.Material[], w: number, H: number, n: number, place: (g: THREE.BufferGeometry, mat: THREE.Material, x: number, y: number, z: number) => void) {
  const step = w / n;
  const s = new THREE.Shape([[-w / 2, 0.55], [w / 2, 0.55], [w / 2, H], [-w / 2, H]].map(([a, b]) => new THREE.Vector2(a, b)));
  const half = step / 2 - 0.13;
  const spring = 1.42;
  const rise = half * 1.35;
  for (let i = 0; i < n; i++) {
    const x = -w / 2 + step * (i + 0.5);
    const h = new THREE.Path();
    h.moveTo(x - half, 0.56);
    h.lineTo(x - half, spring);
    h.quadraticCurveTo(x - half * 0.86, spring + rise * 0.72, x, spring + rise);
    h.quadraticCurveTo(x + half * 0.86, spring + rise * 0.72, x + half, spring);
    h.lineTo(x + half, 0.56);
    h.closePath();
    s.holes.push(h);
  }
  place(new THREE.ExtrudeGeometry(s, { depth: 0.16, bevelEnabled: false, curveSegments: 9 }), m, 0, 0, -0.16);
  place(rb(w, 0.52, 0.2, 0.01), m, 0, 0.26, -0.09);
  place(rb(w, 0.07, 0.28, 0.02), trim, 0, 0.55, -0.08);
  // Columnas pareadas con su basa y su capitel
  for (let i = 0; i <= n; i++) {
    const x = -w / 2 + step * i;
    if (i === 0 || i === n) continue;
    for (const z of [-0.15, -0.02]) {
      place(cyl(0.042, 0.046, 0.68, 16), trim, x, 1.0, z);
      place(cyl(0.05, 0.07, 0.06, 16), trim, x, 0.62, z);
      place(cyl(0.085, 0.045, 0.13, 8), trim, x, 1.36, z);
    }
    place(rb(0.24, 0.05, 0.3, 0.008), trim, x, 1.44, -0.08);
  }
  // Friso de azulejos verdes y blancos, y ladrillo en esquinilla
  const q = 0.1;
  const nt = Math.round(w / q);
  for (let i = 0; i < nt; i++)
    for (let j = 0; j < 2; j++) place(bx(w / nt - 0.005, q - 0.005, 0.014), tile[(i + j) % 2], -w / 2 + (w * (i + 0.5)) / nt, H - 0.2 + j * q - 0.05, 0.008);
  for (let i = 0; i < Math.round(w / 0.12); i++) place(rb(0.075, 0.07, 0.075, 0.003).rotateY(PI / 4), m, -w / 2 + 0.06 + i * 0.12, H - 0.36, 0.0);
}
/** El brocal del pozo, con su arco de hierro y su cubo. */
function well(kit: Kit) {
  const P = new Parts();
  const st = photo(kit, 'stone', '#d8c8a8');
  const cap = kit.textured('pz:piedra', 'plaster', '#cdbd9c', { roughness: 0.95 });
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * PI * 2;
    P.add(rb(0.44, 0.7, 0.13, 0.012), st, Math.sin(a) * 0.48, 0.35, Math.cos(a) * 0.48, [0, a, 0]);
    P.add(rb(0.49, 0.09, 0.22, 0.02), cap, Math.sin(a) * 0.48, 0.74, Math.cos(a) * 0.48, [0, a, 0]);
  }
  P.add(cyl(0.44, 0.44, 0.02, 8), kit.plain('#0c1014', 0.12), 0, 0.42, 0);
  for (const s of [-1, 1]) P.add(cyl(0.016, 0.016, 1.0, 9), iron(kit), s * 0.46, 1.28, 0);
  P.add(new THREE.TorusGeometry(0.46, 0.016, 8, 30, PI), iron(kit), 0, 1.76, 0);
  P.add(new THREE.TorusGeometry(0.09, 0.02, 8, 24), iron(kit), 0, 2.1, 0);
  P.add(cyl(0.006, 0.006, 0.95, 6), straw(kit), 0.09, 1.62, 0);
  P.add(cyl(0.12, 0.095, 0.2, 18), old(kit, '#8a6a48'), 0.09, 1.05, 0);
  P.add(new THREE.TorusGeometry(0.105, 0.007, 6, 20), iron(kit), 0.09, 1.0, 0, [PI / 2, 0, 0]);
  return P.build('pozo');
}
/** Diana de paja con las saetas de plumas doradas. */
function target(kit: Kit) {
  const g = new THREE.Group();
  const P = new Parts();
  for (const s of [-1, 1]) P.add(cyl(0.025, 0.03, 1.6, 9), kit.wood(), s * 0.34, 0.76, -0.12, [0.16, 0, s * 0.12]);
  P.add(cyl(0.025, 0.03, 1.5, 9), kit.wood(), 0, 0.7, -0.46, [-0.28, 0, 0]);
  P.add(cyl(0.46, 0.46, 0.16, 40), straw(kit), 0, 0.98, 0, [PI / 2 - 0.12, 0, 0]);
  const face = new THREE.Mesh(
    new THREE.CircleGeometry(0.43, 44),
    kit.mat('pz:diana', () => {
      const map = canvasTex(256, 256, (c) => {
        ['#e9dfc6', '#1f1c1a', '#2f5f8a', '#b03028', '#d9b03a'].forEach((col, i) => {
          c.fillStyle = col;
          c.beginPath();
          c.arc(128, 128, 126 - i * 25, 0, PI * 2);
          c.fill();
        });
      });
      return new THREE.MeshStandardMaterial({ map, roughness: 0.95 });
    }),
  );
  face.position.set(0, 0.99, 0.086);
  face.rotation.x = -0.12;
  g.add(face);
  for (const [x, y, a, b] of [[0.05, 1.03, 0.1, 0.06], [-0.13, 0.9, -0.08, 0.02], [0.2, 0.84, 0.14, -0.05]]) arrow(kit, P, x, y, 0.36, [PI / 2 + a, 0, b]);
  g.add(P.build('diana'));
  return g;
}
function arrow(kit: Kit, P: Parts, x: number, y: number, z: number, rot: [number, number, number]) {
  const e = new THREE.Euler(...rot);
  const put = (geo: THREE.BufferGeometry, m: THREE.Material, dy: number) => {
    const v = new THREE.Vector3(0, dy, 0).applyEuler(e);
    P.add(geo, m, x + v.x, y + v.y, z + v.z, rot);
  };
  put(cyl(0.005, 0.005, 0.6, 7), kit.wood(), 0);
  for (let i = 0; i < 3; i++) put(new THREE.BoxGeometry(0.05, 0.13, 0.002).rotateY((i * PI) / 3), gold(kit), 0.22);
}
/** Puesto del mercado medieval, con su toldo a rayas. */
function stall(kit: Kit, a: string, b: string) {
  const g = new THREE.Group();
  const P = new Parts();
  for (const x of [-0.72, 0.72]) for (const z of [-0.34, 0.34]) P.add(cyl(0.025, 0.03, z < 0 ? 2.0 : 1.75, 10), kit.wood(), x, (z < 0 ? 2.0 : 1.75) / 2, z);
  P.add(rb(1.56, 0.04, 0.74, 0.01), old(kit), 0, 0.82, 0);
  const n = 10;
  for (let i = 0; i < n; i++) {
    const m = kit.mat(`pz:toldo:${i % 2 ? a : b}`, () => new THREE.MeshStandardMaterial({ color: i % 2 ? a : b, roughness: 0.95, side: THREE.DoubleSide }));
    const w = 1.7 / n;
    const x = -0.85 + w * (i + 0.5);
    P.add(bx(w, 0.012, 0.98), m, x, 1.89, 0.02, [0.29, 0, 0]);
    P.add(new THREE.CircleGeometry(w / 2, 10, PI, PI), m, x, 1.752, 0.495);
    P.add(new THREE.PlaneGeometry(w, 0.6), m, x, 0.53, 0.372);
  }
  const r = rng(6);
  // Panes, quesos y jarras
  for (let i = 0; i < 6; i++) P.add(new THREE.SphereGeometry(0.075, 16, 12).scale(1.15, 0.62, 1), kit.plain('#b5762f', 0.85), -0.6 + (i % 3) * 0.17, 0.885 + (i > 2 ? 0.07 : 0), -0.08 + (i > 2 ? 0.05 : (i % 2) * 0.1));
  for (let i = 0; i < 3; i++) P.add(cyl(0.1, 0.1, 0.075, 26), kit.plain('#d9b45a', 0.6), 0.02, 0.88 + i * 0.077, -0.05);
  for (let i = 0; i < 4; i++) P.add(lathe([[0.04, 0], [0.065, 0.05], [0.06, 0.12], [0.035, 0.17], [0.042, 0.21], [0.034, 0.21], [0, 0.03]], 18), kit.plain(['#a85a34', '#2f6b5a'][i % 2], 0.35), 0.3 + i * 0.13, 0.84, -0.12 + r.next() * 0.26);
  g.add(P.build('puesto'));
  return g;
}
/** Ciprés. */
function cypress(kit: Kit, h: number, seed: number) {
  const P = new Parts();
  P.add(cyl(0.05, 0.07, 0.4, 10), kit.plain('#4a3626', 1), 0, 0.2, 0);
  const m = leaves(kit, '#2f4a34');
  const r = rng(seed);
  const g = new THREE.SphereGeometry(1, 34, 40);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)];
    const a = Math.atan2(z, x);
    const t = (y + 1) / 2;
    const w = 0.115 * h * (1.15 - t * 0.75) * (1 + 0.12 * Math.sin(a * 9 + y * 11 + seed) + 0.08 * (r.next() - 0.5));
    p.setXYZ(i, x * w, 0.25 + t * (h - 0.25), z * w);
  }
  g.computeVertexNormals();
  P.add(g, m);
  return P.build('cipres');
}

function cloister(ctx: PlaceCtx): PlaceOut {
  const { kit } = ctx;
  const X1 = 5.6;
  const Z1 = 3.5;
  const X0 = -2.42;
  const Zb = -2.3;
  const h = yard(ctx, { plateY: 1.22, sky: { box: [X0 - 0.16, X1, Zb - 0.2, Z1], r: 0.3, y0: 0, y1: 4.4, draw: teruel, zenith: '#0a0f26', seed: 6, glow: 1 } });
  const { P, S, g } = h;
  const br = photo(kit, 'brick', '#d9a878');
  const trim = kit.textured('pz:piedra', 'plaster', '#cdbd9c', { roughness: 0.95 });
  const tiles = [kit.plain('#2f7a5a', 0.18), kit.plain('#efe6d0', 0.2)];
  const inside = kit.textured('pz:galeria', 'plaster', '#d8b98c', { roughness: 0.95 });
  const pave = photo(kit, 'slabs', '#c8ac88');
  const H = 2.55;
  // Galería del fondo y de la izquierda, y su prolongación
  const back = (A: Parts) => (geo: THREE.BufferGeometry, m: THREE.Material, x: number, y: number, z: number, cx: number) => A.add(geo, m, cx + x, y, ZI + z);
  arcade(br, trim, tiles, 3.6, H, 3, (q, m, x, y, z) => back(S)(q, m, x, y, z, 0));
  arcade(br, trim, tiles, X1 - 1.8, H, 3, (q, m, x, y, z) => back(P)(q, m, x, y, z, (X1 + 1.8) / 2));
  arcade(br, trim, tiles, 3.5, H, 3, (q, m, x, y, z) => S.add(q, m, ZI + z, y, 0.05 - x, [0, PI / 2, 0]));
  arcade(br, trim, tiles, Z1 - 1.8, H, 1, (q, m, x, y, z) => P.add(q, m, ZI + z, y, (Z1 + 1.8) / 2 - x, [0, PI / 2, 0]));
  S.add(bx(4.2, H + 0.1, 0.06), inside, -0.3, H / 2, Zb + 0.03);
  S.add(bx(0.06, H + 0.1, 4.1), inside, X0 + 0.03, H / 2, -0.25);
  P.add(bx(X1 - 1.8, H + 0.1, 0.06), inside, (X1 + 1.8) / 2, H / 2, Zb + 0.03);
  P.add(bx(0.06, H + 0.1, Z1 - 1.8), inside, X0 + 0.03, H / 2, (Z1 + 1.8) / 2);
  S.add(bx(4.2, 0.03, 0.62), pave, -0.3, 0.015, -2.02);
  S.add(bx(0.62, 0.03, 3.6), pave, -2.12, 0.016, 0);
  P.add(bx(X1 - 1.8, 0.03, 0.62), pave, (X1 + 1.8) / 2, 0.015, -2.02);
  P.add(bx(0.62, 0.03, Z1 - 1.8), pave, -2.12, 0.016, (Z1 + 1.8) / 2);
  // El tejado de la galería
  const tile = photo(kit, 'rooftile', '#e8c8b0', { roughness: 0.9 });
  const roofB = (A: Parts, a: number, b: number) => A.add(bx(b - a, 0.06, 0.98), tile, (a + b) / 2, H + 0.18, -1.92, [0.3, 0, 0]);
  roofB(P, 1.8, X1);
  roofB(P, X0 - 0.1, 1.8);
  P.add(bx(0.98, 0.06, Z1 + 1.55), tile, -2.0, H + 0.18, (Z1 - 1.55) / 2, [0, 0, -0.3], true);
  // Suelo: enlosado en la esquina de la escena; alrededor, el jardín
  const f = h.floor(photo(kit, 'cobble', '#cdb794'));
  P.add(bx(X1 - 1.8, 0.012, 3.5), f, (X1 + 1.8) / 2, 0.003, 0.05);
  P.add(bx(X1 + 1.7, 0.012, Z1 - 1.8), f, (X1 - 1.7) / 2, 0.003, (Z1 + 1.8) / 2);
  P.add(bx(X1 - X0, 0.14, Z1 - Zb), soil(kit), (X1 + X0) / 2, -0.075, (Z1 + Zb) / 2);
  const turf = photo(kit, 'grass', '#7c9a58');
  const bed = (x: number, z: number, w: number, d: number) => {
    P.add(rb(w, 0.05, d, 0.02), turf, x, 0.02, z);
    for (const s of [-1, 1]) {
      P.add(rb(w + 0.06, 0.09, 0.06, 0.01), trim, x, 0.045, z + s * (d / 2));
      P.add(rb(0.06, 0.09, d, 0.01), trim, x + s * (w / 2), 0.045, z);
    }
  };
  bed(4.85, 0.35, 1.2, 1.7);
  bed(0.0, 2.85, 2.6, 0.9);
  bed(3.6, 2.85, 1.5, 0.9);
  at(g, well(kit), 2.95, 0, 0.75);
  shade(g, 2.95, 0.75, 1.15, 1.15);
  at(g, cypress(kit, 2.6, 3), 5.1, 0.03, 0.0);
  at(g, cypress(kit, 2.1, 8), 4.65, 0.03, 0.9);
  for (const [x, z, R] of [[-0.95, 2.85, 0.24], [-0.3, 2.95, 0.2], [0.35, 2.8, 0.25], [0.95, 2.95, 0.2], [3.2, 2.9, 0.24], [3.95, 2.8, 0.21]]) bush(P, leaves(kit, '#4a6a3c'), x, 0.16, z, R, Math.round(x * 9) + 30, 0.85);
  const r = rng(31);
  for (let i = 0; i < 34; i++) {
    const [x, z] = i < 22 ? [-1.2 + r.next() * 2.4, 2.5 + r.next() * 0.7] : [2.95 + r.next() * 1.3, 2.5 + r.next() * 0.7];
    P.add(new THREE.SphereGeometry(0.018, 7, 6), kit.plain(['#e05a7a', '#f2efe0', '#c8213f'][i % 3], 0.8), x, 0.3 + r.next() * 0.08, z);
  }
  // La fiesta: puesto, diana, pacas de paja, pendones y antorchas
  at(g, stall(kit, '#8a2028', '#e8dcc0'), 2.75, 0, -1.12);
  shade(g, 2.75, -1.12, 1.6, 0.8);
  at(g, target(kit), 4.45, 0, -1.1, -0.35);
  shade(g, 4.45, -1.2, 0.8, 0.6);
  for (const [x, y, z, a] of [[5.05, 0.17, 2.25, 0.3], [5.0, 0.51, 2.22, 0.9], [2.35, 0.17, 2.95, 1.45]]) {
    P.add(rb(0.62, 0.33, 0.36, 0.04), straw(kit), x, y, z, [0, a, 0]);
    if (y < 0.3) shade(g, x, z, 0.62, 0.4, a);
  }
  const arms = (bg: string, fg: string, kind: number) => (c: Ctx2) => {
    c.fillStyle = bg;
    c.fillRect(0, 0, 256, 512);
    c.strokeStyle = fg;
    c.lineWidth = 10;
    c.strokeRect(12, 12, 232, 600);
    c.fillStyle = fg;
    if (kind === 0) {
      // El torico y la estrella de Teruel
      c.beginPath();
      c.ellipse(128, 250, 62, 30, 0, 0, PI * 2);
      c.ellipse(190, 226, 24, 20, 0, 0, PI * 2);
      c.fill();
      for (const x of [82, 104, 150, 172]) c.fillRect(x, 262, 11, 54);
      c.beginPath();
      for (let i = 0; i < 16; i++) c.lineTo(128 + Math.cos((i * PI) / 8) * (i % 2 ? 14 : 36), 130 + Math.sin((i * PI) / 8) * (i % 2 ? 14 : 36));
      c.fill();
    } else {
      for (let i = 0; i < 4; i++) c.fillRect(34 + i * 54, 20, 26, 480);
    }
  };
  at(g, pennon(kit, 0.42, 0.95, arms('#7a1f28', '#e2b84a', 0), 'torico'), 3.07, 1.12, ZI + 0.05);
  at(g, pennon(kit, 0.42, 0.95, arms('#e2b84a', '#a8242a', 1), 'barras'), 4.33, 1.12, ZI + 0.05);
  torch(kit, S, -0.6, 1.72, ZI + 0.1);
  torch(kit, S, 0.6, 1.72, ZI + 0.1);
  torch(kit, P, 1.9, 1.72, ZI + 0.1);
  torch(kit, P, 2.15, 1.35, 2.35, true);
  torch(kit, P, 5.35, 1.35, 1.6, true);
  // El carcaj, colgado de una columna de la izquierda
  S.add(cyl(0.055, 0.045, 0.5, 14), kit.leather('#7a4a26'), ZI + 0.1, 1.0, 0.63, [0.14, 0, 0]);
  S.add(new THREE.TorusGeometry(0.057, 0.008, 7, 20), gold(kit), ZI + 0.1, 1.23, 0.66, [PI / 2 + 0.14, 0, 0]);
  S.add(new THREE.TorusGeometry(0.17, 0.008, 6, 24, PI), kit.leather('#5a3418'), ZI + 0.08, 1.24, 0.63, [0, PI / 2, 0]);
  for (let i = 0; i < 4; i++) arrow(kit, S, ZI + 0.085 + (i % 2) * 0.03, 1.14, 0.635 + Math.floor(i / 2) * 0.03, [0.14 + i * 0.03, i, 0]);
  const cols = ['#a8242a', '#e2b84a', '#2f6b5a', '#ece2c8'];
  bunting(kit, P, cols, [-1.6, 2.5, 3.2], [2.3, 2.45, ZI + 0.1], 16, 0.16);
  bunting(kit, P, cols, [2.3, 2.45, ZI + 0.1], [5.4, 2.4, 2.9], 16, 0.16);
  P.add(cyl(0.022, 0.028, 2.45, 10), kit.wood(), 5.4, 1.22, 2.9);
  const fire = '#ff9a48';
  h.lights.push(
    bulb(fire, 11, [0, 1.85, -1.25], 4.4),
    bulb('#ffb870', 5, [0, 1.6, -2.02], 2.6),
    bulb('#ffb870', 4, [-2.05, 1.5, 0.2], 2.6),
    bulb(fire, 11, [2.6, 1.75, 1.6], 4.6, { around: true, shadow: true }),
    bulb('#ffb870', 6, [3.7, 1.7, -2.02], 3, { around: true }),
    bulb(fire, 6, [5.2, 1.6, 1.3], 3, { around: true }),
  );
  return h.done({ bounds: [X0 - 0.2, X1 + 0.05, -0.15, Zb - 0.24, Z1 + 0.05], tape: Zb - 0.04, view: { theta: 24, phi: 56, r: 11.2, target: [1.5, 0.4, 0.5], fit: 4.6 }, env: 0.36, wet: { k: 0.8 } });
}

// ——— La carroza de Baltasar ———
/** La calle de Alcoy en la cabalgata: balcones llenos, luces de Navidad y el gentío. */
function parade(p: Pano) {
  const { c, X, Y, k, r, W, len } = p;
  skyFill(p, [[3.9, '#0a0e24'], [1.6, '#232c5a'], [0, '#3a3450']]);
  stars(p, 260, 2.6);
  let x = 0;
  while (x < W) {
    const w = k * (0.95 + r.next() * 0.6);
    const hh = k * (2.6 + r.next() * 1.0);
    house(p, x, Y(-0.55), Math.min(w, W - x), hh, { wall: ['#6a4a3a', '#7a5a44', '#54404a', '#8a6a4c', '#4a4a5a'][Math.floor(r.next() * 5)], roof: '#33201c', p: 0.72, bal: true, win: 19 });
    x += w;
  }
  // Arcos de luces de lado a lado
  for (let i = 0; i < 9; i++) {
    const cx = X((len * (i + 0.5)) / 9);
    const cy = Y(2.35 + (i % 2) * 0.35);
    for (let j = 0; j <= 46; j++) {
      const a = PI + (j / 46) * PI;
      const col = ['#ffd36a', '#ff6a6a', '#7ad0ff', '#8aff9a'][Math.floor(j / 4) % 4];
      c.fillStyle = col;
      c.beginPath();
      c.arc(cx + Math.cos(a) * k * 0.9, cy + Math.sin(a) * k * -0.28, 3, 0, PI * 2);
      c.fill();
    }
    halo(p, cx, cy + k * 0.28, k * 0.5, '255,210,130', 0.22);
    c.fillStyle = '#ffe08a';
    c.beginPath();
    for (let j = 0; j < 10; j++) c.lineTo(cx + Math.sin((j * PI) / 5) * k * (j % 2 ? 0.05 : 0.13), cy + k * 0.3 - Math.cos((j * PI) / 5) * k * (j % 2 ? 0.05 : 0.13));
    c.fill();
  }
  // El público: tres filas de cabezas, gorros y móviles en alto
  for (const [y, s, col] of [[-0.2, 0.8, 26], [-0.42, 0.95, 36], [-0.68, 1.1, 48]] as const)
    for (let q = 0; q < W; q += k * 0.17 * s) {
      const px = q + (r.next() - 0.5) * k * 0.05;
      const py = Y(y + (r.next() - 0.5) * 0.12);
      const R = k * 0.055 * s;
      const v = col + r.next() * 40;
      c.fillStyle = `rgb(${v * 1.25},${v * (0.7 + r.next() * 0.5)},${v * (0.8 + r.next() * 0.6)})`;
      c.beginPath();
      c.ellipse(px, py + R * 2.9, R * 1.7, R * 2.3, 0, 0, PI * 2);
      c.fill();
      c.fillStyle = `rgb(${150 + r.next() * 70},${105 + r.next() * 50},${80 + r.next() * 40})`;
      c.beginPath();
      c.arc(px, py, R, 0, PI * 2);
      c.fill();
      c.fillStyle = ['#a8242a', '#2a3a6a', '#2f1c14', '#d9b03a', '#2f6b5a', '#1a1412'][Math.floor(r.next() * 6)];
      c.beginPath();
      c.arc(px, py - R * 0.15, R * 1.05, PI, 0);
      c.fill();
      if (r.next() < 0.1) {
        c.fillStyle = '#dff0ff';
        c.fillRect(px + R, py - R * 2.4, R * 0.7, R * 1.15);
        halo(p, px + R * 1.3, py - R * 1.9, R * 2.4, '200,230,255', 0.4);
      }
    }
}
/** Roca de cartón piedra: lámina arrugada que se asoma por arriba como una cueva. El bulto va hacia atrás. */
function grotto(w: number, H: number, seed: number, over: number, edge = 0) {
  const nx = Math.round(w / 0.07);
  const ny = Math.round(H / 0.07);
  const g = new THREE.PlaneGeometry(w, H, nx, ny);
  const p = g.attributes.position;
  const n = (x: number, y: number) => 0.5 * Math.sin(x * 2.3 + seed) * Math.sin(y * 2.9 + seed * 2) + 0.3 * Math.sin(x * 5.3 + y * 3.1 + seed) + 0.2 * Math.sin(x * 11 - y * 9 + seed * 3) + 0.12 * Math.sin(x * 23 + seed) * Math.sin(y * 21);
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i);
    let y = p.getY(i) + H / 2;
    const t = y / H;
    // Perfil de arriba, irregular
    y *= 1 + 0.07 * n(x * 1.3, 2) + edge * (x / w) ** 2;
    const up = Math.max(0, t - 0.68) / 0.32;
    const z = -0.13 + 0.13 * n(x, y) + over * up * up;
    p.setXYZ(i, x, y, up > 0 ? z : Math.min(z, 0));
  }
  const q = g.toNonIndexed();
  q.computeVertexNormals();
  return q;
}
/** Estrella con su cola. */
function comet(kit: Kit) {
  const g = new THREE.Group();
  const P = new Parts();
  const m = glow(kit, '#ffe08a', 1.7);
  const s = new THREE.Shape();
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * PI * 2 + PI / 2;
    const R = i % 2 ? 0.1 : i % 4 ? 0.2 : 0.32;
    s.lineTo(Math.cos(a) * R, Math.sin(a) * R);
  }
  P.add(new THREE.ExtrudeGeometry(s, { depth: 0.03, bevelEnabled: true, bevelSize: 0.012, bevelThickness: 0.02, bevelSegments: 1 }), m);
  for (let i = 0; i < 5; i++) P.add(rb(0.9 - Math.abs(i - 2) * 0.17, 0.028, 0.02, 0.008), m, -0.55, -0.12 - (i - 2) * 0.055, 0, [0, 0, 0.32 + (i - 2) * 0.05]);
  g.add(P.build('estrella'));
  return g;
}
/** El trono dorado del rey. */
function throne(kit: Kit) {
  const P = new Parts();
  const G = gold(kit);
  const V = photo(kit, 'velvet', '#5a2a7a');
  P.add(rb(0.78, 0.36, 0.68, 0.03), G, 0, 0.22, 0);
  P.add(rb(0.66, 0.13, 0.6, 0.05, 3), V, 0, 0.45, 0.03);
  P.add(rb(0.82, 1.15, 0.1, 0.03), G, 0, 0.9, -0.31);
  P.add(rb(0.62, 0.9, 0.05, 0.02, 3), V, 0, 0.95, -0.25);
  P.add(new THREE.TorusGeometry(0.3, 0.05, 10, 26, PI), G, 0, 1.46, -0.31);
  P.add(new THREE.SphereGeometry(0.09, 16, 12), glow(kit, '#ff5a7a', 0.7), 0, 1.6, -0.29);
  for (const s of [-1, 1]) {
    P.add(rb(0.1, 0.1, 0.62, 0.03), G, s * 0.37, 0.72, 0.02);
    P.add(cyl(0.035, 0.045, 0.34, 12), G, s * 0.37, 0.54, 0.29);
    P.add(new THREE.SphereGeometry(0.065, 16, 12), G, s * 0.37, 0.75, 0.33);
    P.add(lathe([[0.03, 0], [0.05, 0.06], [0.02, 0.12], [0.045, 0.2], [0, 0.32]], 14), G, s * 0.4, 1.46, -0.31);
  }
  return P.build('trono');
}
/** Regalo con su lazo. */
function gift(kit: Kit, P: Parts, x: number, y: number, z: number, w: number, h: number, d: number, c: string, rib: string, ry = 0) {
  P.add(rb(w, h, d, 0.008), kit.plain(c, 0.35, 0.15), x, y + h / 2, z, [0, ry, 0]);
  const m = kit.plain(rib, 0.3, 0.3);
  P.add(rb(0.035, h + 0.006, d + 0.006, 0.003), m, x, y + h / 2, z, [0, ry, 0]);
  P.add(rb(w + 0.006, h + 0.006, 0.035, 0.003), m, x, y + h / 2, z, [0, ry, 0]);
  for (const s of [-1, 1]) P.add(new THREE.TorusGeometry(0.035, 0.012, 6, 14), m, x + s * 0.035 * Math.cos(ry), y + h + 0.025, z - s * 0.035 * Math.sin(ry), [0, ry, s * 0.5]);
}
/** El tractor que tira de la carroza (mira hacia +x). */
function tractor(kit: Kit) {
  const P = new Parts();
  const red = kit.plain('#b3261e', 0.3, 0.2);
  const blk = kit.plain('#17181a', 0.85);
  const rim = kit.plain('#e6e0d0', 0.45, 0.2);
  const met = kit.plain('#5a5e62', 0.5, 0.6);
  const wheel = (x: number, z: number, R: number, w: number) => {
    P.add(new THREE.TorusGeometry(R - w * 0.42, w * 0.46, 14, 40), blk, x, R, z);
    P.add(cyl(R - w * 0.4, R - w * 0.4, w * 0.6, 30), blk, x, R, z, [PI / 2, 0, 0]);
    P.add(cyl(R * 0.56, R * 0.56, w * 0.94, 30), rim, x, R, z, [PI / 2, 0, 0]);
    P.add(cyl(R * 0.17, R * 0.17, w * 1.06, 16), red, x, R, z, [PI / 2, 0, 0]);
    for (let i = 0; i < 22; i++) {
      const a = (i / 22) * PI * 2;
      P.add(rb(0.05, 0.045, w * 0.95, 0.008), blk, x + Math.cos(a) * (R + 0.012), R + Math.sin(a) * (R + 0.012), z, [0, i % 2 ? 0.35 : -0.35, a + PI / 2]);
    }
  };
  for (const s of [-1, 1]) {
    wheel(-0.45, s * 0.52, 0.52, 0.26);
    wheel(0.88, s * 0.44, 0.31, 0.17);
    P.add(new THREE.TorusGeometry(0.62, 0.05, 6, 22, PI * 0.72).scale(1, 1, 3.2), red, -0.45, 0.52, s * 0.5, [0, 0, PI * 0.16]);
  }
  P.add(rb(1.15, 0.42, 0.46, 0.09, 4), red, 0.62, 0.84, 0);
  P.add(rb(0.05, 0.34, 0.4, 0.015), met, 1.2, 0.82, 0);
  for (const y of [0.72, 0.8, 0.88, 0.94]) P.add(rb(0.02, 0.018, 0.34, 0.004), blk, 1.228, y, 0);
  for (const s of [-1, 1]) P.add(cyl(0.065, 0.055, 0.06, 18), glow(kit, '#fff0c8', 2.2), 1.2, 0.98, s * 0.24, [0, 0, -PI / 2]);
  P.add(rb(1.5, 0.2, 0.32, 0.03), met, 0.35, 0.52, 0);
  P.add(cyl(0.03, 0.03, 0.62, 12), met, 0.72, 1.32, -0.14);
  P.add(rb(0.44, 0.09, 0.42, 0.04), blk, -0.42, 0.96, 0);
  P.add(rb(0.09, 0.34, 0.42, 0.04), blk, -0.64, 1.14, 0);
  P.add(cyl(0.013, 0.013, 0.42, 8), met, 0.0, 1.14, 0, [0, 0, 0.6]);
  P.add(new THREE.TorusGeometry(0.16, 0.016, 8, 26), blk, -0.12, 1.31, 0, [0, PI / 2 + 0.01, 0]);
  for (const s of [-1, 1]) {
    P.add(cyl(0.02, 0.02, 1.05, 10), met, -0.72, 1.5, s * 0.32);
    P.add(cyl(0.02, 0.02, 0.98, 10), met, 0.12, 1.55, s * 0.32);
  }
  P.add(rb(1.1, 0.06, 0.86, 0.03), red, -0.3, 2.05, 0);
  return P.build('tractor');
}
function float(ctx: PlaceCtx): PlaceOut {
  const { kit } = ctx;
  const Y0 = -0.95;
  const X0 = -2.75;
  const X2 = 6.9;
  const Z2 = 2.9;
  const h = yard(ctx, { plateY: 1.35, sky: { box: [X0, X2, -2.6, Z2], y0: Y0, y1: 3.9, draw: parade, zenith: '#0a0e24', seed: 15, glow: 1 } });
  const { P, S, g } = h;
  const X1 = 3.7;
  const rk = kit.mat('pz:carton', () => {
    const map = canvasTex(256, 256, (c) => {
      c.fillStyle = '#9a7650';
      c.fillRect(0, 0, 256, 256);
      const r = rng(22);
      for (let i = 0; i < 260; i++) {
        c.fillStyle = `rgba(${r.next() > 0.5 ? '214,178,120' : '66,44,28'},${0.05 + r.next() * 0.13})`;
        c.save();
        c.translate(r.next() * 256, r.next() * 256);
        c.rotate(r.next() * 3);
        c.fillRect(-24, -10, 48 + r.next() * 30, 14 + r.next() * 14);
        c.restore();
      }
    });
    map.wrapS = map.wrapT = THREE.RepeatWrapping;
    const m = new THREE.MeshStandardMaterial({ map, roughness: 0.95, side: THREE.DoubleSide, flatShading: true });
    m.userData.tile = 0.9;
    return m;
  });
  // La gruta: por detrás y a la izquierda, con musgo y estrellas
  S.add(grotto(3.75, 2.5, 3, 0.42), rk, 0.05, 0, ZI + 0.005);
  S.add(grotto(3.6, 2.35, 9, 0.3), rk, ZI + 0.005, 0, 0, [0, PI / 2, 0]);
  S.add(grotto(0.8, 2.6, 14, 0.2), rk, -1.6, 0, -1.6, [0, PI / 4, 0]);
  P.add(grotto(X1 - 1.75, 2.5, 5, 0.3, -0.75), rk, (X1 + 1.85) / 2, 0, ZI - 0.03);
  const moss = leaves(kit, '#5a7a34');
  for (const [x, z, R] of [[-1.62, -1.62, 0.17], [0.02, -1.62, 0.1], [1.72, -1.62, 0.13], [-1.62, 0.0, 0.12]]) bush(S, moss, x, 0.03, z, R, Math.round(x * 7) + 50, 0.6);
  for (const [x, y] of [[-1.2, 2.0], [-0.55, 2.2], [0.5, 2.1], [1.15, 1.85], [1.6, 2.15]]) S.add(new THREE.SphereGeometry(0.018, 8, 6), glow(kit, '#ffe9a8', 2.4), x, y, ZI + 0.22);
  // La tarima, con faldón de terciopelo, flecos y bombillas
  const deck = h.floor(old(kit, '#b08c64'));
  const zf = 2.0;
  P.add(bx(X1 - 1.8, 0.012, 3.6), deck, (X1 + 1.8) / 2, 0.003, 0);
  P.add(bx(X1 + 1.8, 0.012, zf - 1.8), deck, (X1 - 1.8) / 2, 0.003, (zf + 1.8) / 2);
  P.add(rb(X1 + 1.95, 0.12, zf + 1.95, 0.01), old(kit, '#8a6848'), (X1 - 1.8) / 2, -0.065, (zf - 1.85) / 2);
  const velvet = kit.mat('pz:faldon', () => new THREE.MeshStandardMaterial({ color: '#3b1f6a', roughness: 0.9, side: THREE.DoubleSide }));
  const drape = (len: number) => {
    const q = new THREE.PlaneGeometry(len, 0.6, Math.round(len / 0.025), 3);
    const a = q.attributes.position;
    for (let i = 0; i < a.count; i++) {
      const t = 0.5 - a.getY(i) / 0.6;
      a.setZ(i, 0.045 * t * Math.sin(a.getX(i) * 24) + 0.02 * t);
    }
    q.computeVertexNormals();
    return q;
  };
  const W = X1 + 1.86;
  const D = zf + 1.86;
  P.add(drape(W), velvet, (X1 - 1.86) / 2 + 0.03, -0.42, zf + 0.06);
  P.add(drape(D), velvet, X1 + 0.09, -0.42, (zf - 1.8) / 2, [0, PI / 2, 0]);
  P.add(drape(D), velvet, -1.9, -0.42, (zf - 1.8) / 2, [0, -PI / 2, 0]);
  const bl = [glow(kit, '#ffd98a', 2.6)];
  for (const [y, m, s] of [[-0.1, gold(kit), 0.05], [-0.7, gold(kit), 0.03]] as const) {
    P.add(rb(W + 0.1, s, 0.03, 0.008), m, (X1 - 1.8) / 2, y, zf + 0.1);
    P.add(rb(0.03, s, D + 0.1, 0.008), m, X1 + 0.13, y, (zf - 1.8) / 2);
  }
  for (let i = 0; i < 34; i++) P.add(new THREE.SphereGeometry(0.024, 10, 8), bl[0], -1.72 + (i * (W - 0.1)) / 33, -0.02, zf + 0.09);
  for (let i = 0; i < 23; i++) P.add(new THREE.SphereGeometry(0.024, 10, 8), bl[0], X1 + 0.12, -0.02, -1.7 + (i * (D - 0.1)) / 22);
  const name = sign(2.9, 0.4, '#3b1f6a', '#ffd76a', [['REY BALTASAR', 0.55, 88]], '#c9a227');
  at(g, name, 1.0, -0.4, zf + 0.14);
  // Ruedas de la plataforma y la lanza
  for (const x of [-1.0, 2.9]) for (const z of [zf - 0.1]) {
    P.add(new THREE.TorusGeometry(0.17, 0.07, 12, 30), kit.plain('#17181a', 0.85), x, Y0 + 0.24, z);
    P.add(cyl(0.12, 0.12, 0.09, 20), kit.plain('#5a5e62', 0.5, 0.6), x, Y0 + 0.24, z, [PI / 2, 0, 0]);
  }
  P.add(rb(0.95, 0.07, 0.09, 0.01), kit.plain('#5a5e62', 0.5, 0.6), X1 + 0.4, Y0 + 0.42, 0.2);
  // La calle, con confeti y caramelos
  P.add(bx(X2 - X0, 0.06, Z2 + 2.6), h.floor(photo(kit, 'setts', '#8a8a92')), (X0 + X2) / 2, Y0 - 0.03, (Z2 - 2.6) / 2);
  const r = rng(71);
  const conf = ['#e2b84a', '#c8213f', '#4aa0d0', '#5ab06a', '#e88ac0', '#f2efe6'];
  for (let i = 0; i < 260; i++) {
    const front = r.next() < 0.72;
    P.add(new THREE.PlaneGeometry(0.03, 0.03), kit.plain(conf[i % 6], 0.8), front ? X0 + 0.1 + r.next() * (X2 - X0 - 0.2) : X1 + 0.3 + r.next() * 2.7, Y0 + 0.008, front ? zf + 0.25 + r.next() * 0.6 : -2.2 + r.next() * 4.2, [-PI / 2, 0, r.next() * 3]);
  }
  for (let i = 0; i < 46; i++) {
    const x = X0 + 0.3 + r.next() * (X2 - X0 - 0.6);
    const z = zf + 0.25 + r.next() * 0.55;
    const c = kit.plain(conf[i % 5], 0.3);
    P.add(new THREE.SphereGeometry(0.024, 8, 6).scale(1.3, 0.8, 0.8), c, x, Y0 + 0.02, z, [0, i, 0]);
  }
  at(g, tractor(kit), 5.3, Y0, 0.2);
  shade(g, 5.35, 0.2, 2.3, 1.4, 0, 0.6, Y0 + 0.004);
  // Trono, regalos, palmera de cartón y la estrella
  P.add(rb(1.4, 0.18, 1.3, 0.02), photo(kit, 'velvet', '#a8242a'), 2.85, 0.09, -0.75);
  P.add(rb(1.42, 0.03, 1.32, 0.01), gold(kit), 2.85, 0.02, -0.75);
  at(g, throne(kit), 2.85, 0.18, -0.85);
  at(g, comet(kit), 2.95, 2.55, -1.35);
  for (const [x, y, z, a, b, c, col, rib, ry] of [
    [2.2, 0, 0.55, 0.42, 0.3, 0.36, '#c8213f', '#e2c24a', 0.2],
    [2.72, 0, 0.75, 0.34, 0.4, 0.34, '#2f6b8a', '#f2efe6', -0.3],
    [3.25, 0, 0.5, 0.46, 0.24, 0.36, '#2f7a4a', '#e2c24a', 0.1],
    [2.25, 0.33, 0.55, 0.28, 0.2, 0.24, '#e2b84a', '#8a2432', 0.5],
    [3.2, 0.27, 0.5, 0.26, 0.24, 0.24, '#5a2a7a', '#e2c24a', -0.2],
    [2.35, 0, 1.3, 0.3, 0.22, 0.3, '#f2efe6', '#c8213f', 0.7],
    [3.2, 0, 1.35, 0.36, 0.3, 0.3, '#c8213f', '#f2efe6', 0.3],
  ] as const) {
    gift(kit, P, x, y, z, a, b, c, col, rib, ry);
    if (!y) shade(g, x, z, a, c, ry);
  }
  // Sacas de caramelos
  for (const [x, z] of [[2.0, -1.2], [2.75, 1.45]]) {
    P.add(lathe([[0.14, 0], [0.2, 0.08], [0.19, 0.3], [0.15, 0.36], [0.17, 0.42], [0.14, 0.4], [0.13, 0.33], [0, 0.33]], 24), kit.fabric('#b8965f', 0.95), x, 0, z);
    for (let i = 0; i < 26; i++) P.add(new THREE.SphereGeometry(0.026, 8, 6).scale(1.3, 0.8, 0.8), kit.plain(conf[i % 5], 0.3), x + (r.next() - 0.5) * 0.2, 0.36 + r.next() * 0.05, z + (r.next() - 0.5) * 0.2, [0, i, 0]);
    shade(g, x, z, 0.42, 0.42);
  }
  for (const [x, z] of [[X1 - 0.12, zf - 0.12], [-1.72, zf - 0.12], [X1 - 0.12, -1.6]]) P.add(cyl(0.022, 0.022, 2.6, 10), gold(kit), x, 1.3, z);
  const wire = kit.plain('#2a2420', 0.9);
  const colr = [glow(kit, '#ffd36a', 2.2), glow(kit, '#ff6a6a', 2.0), glow(kit, '#7ad0ff', 2.0), glow(kit, '#8aff9a', 1.8)];
  festoon(P, wire, colr, [X1 - 0.12, 2.58, zf - 0.12], [X1 - 0.12, 2.58, -1.6], 14, 0.14);
  festoon(P, wire, colr, [X1 - 0.12, 2.58, zf - 0.12], [1.75, 2.35, -1.5], 14, 0.14);
  h.lights.push(
    bulb('#ffcf8a', 11, [0, 2.0, 0.4], 4.6),
    bulb('#ffcf8a', 9, [2.7, 1.9, 0.5], 4, { around: true, shadow: true }),
    spot('#ffdca8', 120, [5.2, 3.6, 5.2], [5.2, -0.6, 0.2], 34, 0.9, { around: true }),
    bulb('#ffe0a0', 4, [2.95, 2.4, -1.0], 2.4, { around: true }),
    spot('#c8c0ff', 130, [1.0, 2.6, 7.4], [0.9, -0.9, 2.4], 36, 0.9, { around: true }),
  );
  return h.done({ bounds: [X0 - 0.03, X2 + 0.03, Y0 - 0.06, -2.65, Z2 + 0.03], tape: -2.14, view: { theta: 24, phi: 59, r: 12.4, target: [1.95, 0.05, 0.2], fit: 5.0 }, env: 0.36, wet: { k: 0.9, y: Y0 } });
}

// ——— El cruceiro de Lousadela ———
/** Montes de Ourense con niebla, la capilla y la luna de Difuntos. */
function lousadela(p: Pano) {
  const { c, X, Y, k, back } = p;
  skyFill(p, [[4.1, '#080c18'], [2.2, '#1b2738'], [1.2, '#3c4a58'], [0.6, '#5a6670']]);
  stars(p, 300, 2.6);
  moon(p, back + 2.3, 3.2, 0.2);
  clouds(p, 15, 2.3, 3.7, '120,134,156', 0.18, 2);
  ridge(p, 1.75, 0.5, '#2a3846', 1);
  clouds(p, 22, 1.2, 1.7, '150,164,176', 0.18, 1.8);
  ridge(p, 1.25, 0.36, '#1c2833', 5);
  // La capilla con su espadaña
  const x = X(back + 6.5);
  c.fillStyle = '#4a5058';
  c.fillRect(x - k * 0.4, Y(1.65), k * 0.8, k);
  c.beginPath();
  c.moveTo(x - k * 0.46, Y(1.65));
  c.lineTo(x, Y(2.0));
  c.lineTo(x + k * 0.46, Y(1.65));
  c.fill();
  c.fillRect(x - k * 0.12, Y(2.36), k * 0.24, k * 0.42);
  c.fillRect(x - k * 0.015, Y(2.56), k * 0.03, k * 0.2);
  c.fillRect(x - k * 0.06, Y(2.5), k * 0.12, k * 0.025);
  c.fillStyle = '#10151b';
  c.fillRect(x - k * 0.05, Y(2.3), k * 0.1, k * 0.16);
  c.fillStyle = '#ffc873';
  c.fillRect(x - k * 0.07, Y(1.25), k * 0.14, k * 0.3);
  halo(p, x, Y(1.1), k * 0.4, '255,190,110', 0.4);
  trees(p, 0, p.len, 0.75, 1.1, '#101a1e', 60);
  clouds(p, 40, 0.5, 1.2, '160,172,182', 0.17, 1.8);
  ridge(p, 0.5, 0.16, '#0e1614', 8);
  clouds(p, 26, 0, 0.6, '150,162,170', 0.12, 1.6);
}
const granite = (kit: Kit) => photo(kit, 'rock', '#b4b2ac', { roughness: 0.95 });
/** El cruceiro: gradas, fuste con chaflán, capitel y cruz con la imagen tallada. */
function cruceiro(kit: Kit) {
  const P = new Parts();
  const st = granite(kit);
  for (const [w, y] of [[1.7, 0], [1.25, 0.2], [0.82, 0.4]]) P.add(rb(w, 0.2, w, 0.02), st, 0, y + 0.1, 0);
  P.add(rb(0.46, 0.34, 0.46, 0.03), st, 0, 0.77, 0);
  P.add(cyl(0.1, 0.13, 1.75, 8), st, 0, 1.8, 0);
  P.add(cyl(0.21, 0.11, 0.2, 8), st, 0, 2.75, 0);
  P.add(rb(0.42, 0.08, 0.42, 0.015), st, 0, 2.88, 0);
  for (const s of [-1, 1]) P.add(new THREE.SphereGeometry(0.05, 12, 9), st, s * 0.13, 2.76, 0.12);
  P.add(rb(0.12, 0.98, 0.11, 0.015), st, 0, 3.4, 0);
  P.add(rb(0.66, 0.12, 0.11, 0.015), st, 0, 3.55, 0);
  for (const [x, y, a] of [[-0.35, 3.55, 0], [0.35, 3.55, 0], [0, 3.91, 1]]) P.add(rb(a ? 0.19 : 0.07, a ? 0.07 : 0.19, 0.12, 0.02), st, x, y, 0);
  // La talla, muy gastada: manto y brazos en relieve
  P.add(lathe([[0.045, 0], [0.06, 0.1], [0.05, 0.3], [0.055, 0.42], [0.03, 0.47]], 12), st, 0, 3.06, 0.07);
  P.add(new THREE.SphereGeometry(0.042, 12, 10), st, 0, 3.6, 0.08);
  for (const s of [-1, 1]) P.add(cyl(0.02, 0.026, 0.28, 8), st, s * 0.15, 3.53, 0.075, [0, 0, s * (PI / 2 - 0.12)]);
  // Musgo
  const m = leaves(kit, '#5a6a34');
  for (const [x, y, z, R] of [[-0.78, 0.2, 0.7, 0.09], [0.6, 0.4, -0.5, 0.08], [0.72, 0.2, 0.66, 0.07], [-0.36, 0.6, 0.34, 0.06]]) bush(P, m, x, y, z, R, Math.round(x * 40) + 90, 0.35);
  return P.build('cruceiro');
}
/** Ánima de la Compaña: un sudario gris hasta el suelo, con la capucha redonda caída sobre la cara, y una vela. */
function soul(kit: Kit, seed: number) {
  const P = new Parts();
  const w = kit.mat('pz:sudario', () => {
    const map = canvasTex(128, 256, (c) => {
      c.fillStyle = '#9da19c';
      c.fillRect(0, 0, 128, 256);
      const r = rng(12);
      for (let i = 0; i < 120; i++) {
        c.fillStyle = `rgba(${r.next() > 0.5 ? '232,234,228' : '96,98,98'},${0.05 + r.next() * 0.12})`;
        c.fillRect(r.next() * 128, r.next() * 256, 1 + r.next() * 5, 30 + r.next() * 120);
      }
      // El bajo, manchado de barro
      const k = c.createLinearGradient(0, 200, 0, 256);
      k.addColorStop(0, 'rgba(70,54,38,0)');
      k.addColorStop(1, 'rgba(70,54,38,0.75)');
      c.fillStyle = k;
      c.fillRect(0, 200, 128, 56);
    });
    map.wrapS = THREE.RepeatWrapping;
    return new THREE.MeshStandardMaterial({ map, roughness: 1, side: THREE.DoubleSide });
  });
  // De los hombros al suelo, en pliegues
  const g = lathe([[0.36, 0], [0.31, 0.1], [0.265, 0.45], [0.235, 0.85], [0.24, 1.1], [0.225, 1.26], [0.16, 1.38], [0.11, 1.44]], 60);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const a = Math.atan2(p.getZ(i), p.getX(i));
    const t = 1 - p.getY(i) / 1.45;
    const q = 1 + t * (0.1 * Math.sin(a * 8 + seed) + 0.06 * Math.sin(a * 15 + seed * 3));
    p.setXYZ(i, p.getX(i) * q, p.getY(i), p.getZ(i) * q * 0.82);
  }
  g.computeVertexNormals();
  P.add(g, w);
  // La capucha: media bola blanda que cae hacia delante; dentro, solo sombra
  const c = new THREE.SphereGeometry(0.17, 34, 24, 0, PI * 2, 0, PI * 0.72);
  const cp = c.attributes.position;
  for (let i = 0; i < cp.count; i++) {
    const [x, y, z] = [cp.getX(i), cp.getY(i), cp.getZ(i)];
    const front = Math.max(0, z / 0.17);
    const fold = 1 + 0.05 * Math.sin(Math.atan2(z, x) * 7 + seed) * Math.max(0, 0.6 - y / 0.17);
    cp.setXYZ(i, x * 0.86 * fold, y * 0.98 - front * 0.02, z * (z > 0 ? 0.9 : 1.05) * fold + Math.max(0, y) * 0.32);
  }
  const ci = c.index!;
  const keep: number[] = [];
  for (let i = 0; i < ci.count; i += 3) {
    const v = [0, 1, 2].map((q) => ci.getX(i + q));
    const [mx, my, mz] = [0, 1, 2].map((ax) => v.reduce((n, q) => n + cp.getComponent(q, ax), 0) / 3);
    // El hueco de la cara
    if (mz > 0.06 && (mx / 0.088) ** 2 + ((my + 0.045) / 0.115) ** 2 < 1) continue;
    keep.push(...v);
  }
  c.setIndex(keep);
  c.computeVertexNormals();
  P.add(c, w, 0, 1.5, 0, [0.16, 0, 0]);
  P.add(new THREE.SphereGeometry(0.128, 20, 16), kit.plain('#08090b', 1), 0, 1.47, 0.015);
  // Esclavina sobre los hombros y mangas anchas que se juntan en la vela
  P.add(lathe([[0.275, 0], [0.25, 0.09], [0.17, 0.2], [0.12, 0.25]], 40).scale(1, 1, 0.86), w, 0, 1.15, 0);
  for (const s of [-1, 1]) P.add(cyl(0.05, 0.105, 0.4, 16), w, s * 0.13, 1.06, 0.17, [-1.05, 0, s * -0.4]);
  candle(P, kit.plain('#f2ead6', 0.6), glow(kit, '#ffc266', 3), 0, 1.0, 0.34, 0.24, 0.02);
  return P.build('anima');
}
/** Hórreo gallego sobre sus pies de piedra. */
function horreo(kit: Kit) {
  const P = new Parts();
  const st = granite(kit);
  const w = old(kit, '#8a7258');
  for (const x of [-0.75, 0.75]) for (const z of [-0.32, 0.32]) {
    P.add(new THREE.ConeGeometry(0.13, 0.75, 4), st, x, 0.375, z, [0, PI / 4, 0]);
    P.add(cyl(0.2, 0.2, 0.06, 20), st, x, 0.76, z);
  }
  P.add(rb(1.95, 0.1, 0.92, 0.015), st, 0, 0.84, 0);
  for (const z of [-0.4, 0.4]) for (let i = 0; i < 21; i++) P.add(rb(0.07, 0.72, 0.025, 0.004), w, -0.87 + i * 0.087, 1.25, z, undefined, true);
  for (const x of [-0.92, 0.92]) P.add(rb(0.08, 0.76, 0.84, 0.01), st, x, 1.26, 0);
  P.add(bx(1.78, 0.7, 0.7), kit.plain('#1a130d', 1), 0, 1.25, 0);
  const t = photo(kit, 'rooftile', '#8a7a78', { roughness: 0.95 });
  for (const s of [-1, 1]) P.add(bx(2.15, 0.05, 0.66), t, 0, 1.82, s * 0.27, [s * 0.62, 0, 0]);
  for (const x of [-1.04, 1.04]) {
    P.add(rb(0.05, 0.3, 0.05, 0.01), st, x, 2.14, 0);
    P.add(rb(0.05, 0.05, 0.17, 0.01), st, x, 2.18, 0);
  }
  return P.build('horreo');
}
/** Carballo: tronco retorcido con ramas y copa rala. */
function oak(kit: Kit, h: number, seed: number) {
  const P = new Parts();
  const bark = kit.textured('pz:corteza', 'oak', '#6a5a4a', { roughness: 1, color: '#4a3c30' });
  const r = rng(seed);
  const limb = (a: THREE.Vector3, b: THREE.Vector3, R0: number, R1: number) => {
    const mid = a.clone().lerp(b, 0.5).add(new THREE.Vector3((r.next() - 0.5) * 0.2, 0, (r.next() - 0.5) * 0.2));
    const cv = new THREE.CatmullRomCurve3([a, mid, b]);
    const g = new THREE.TubeGeometry(cv, 9, 1, 9);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const t = Math.floor(i / 10) / 9;
      const q = cv.getPointAt(Math.min(1, t));
      const R = R0 + (R1 - R0) * t;
      p.setXYZ(i, q.x + (p.getX(i) - q.x) * R, q.y + (p.getY(i) - q.y) * R, q.z + (p.getZ(i) - q.z) * R);
    }
    g.computeVertexNormals();
    P.add(g, bark);
  };
  const top = new THREE.Vector3(0.1, h * 0.52, 0);
  limb(new THREE.Vector3(0, -0.1, 0), top, h * 0.07, h * 0.045);
  const m = [leaves(kit, '#5a5a2c'), leaves(kit, '#6e4e24')];
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * PI * 2 + r.next();
    const e = new THREE.Vector3(Math.cos(a) * h * 0.24, h * (0.68 + r.next() * 0.2), Math.sin(a) * h * 0.24);
    limb(top.clone(), e, h * 0.032, h * 0.012);
    bush(P, m[i % 2], e.x, e.y, e.z, h * (0.11 + r.next() * 0.05), seed + i, 0.75);
    if (i % 2) bush(P, m[0], e.x * 0.5, e.y + h * 0.1, e.z * 0.5, h * 0.1, seed + i + 20, 0.7);
  }
  return P.build('carballo');
}

function crossroads(ctx: PlaceCtx): PlaceOut {
  const { kit } = ctx;
  const X0 = -2.6;
  const X1 = 6.6;
  const Z1 = 3.6;
  const Zb = -2.5;
  const h = yard(ctx, { plateY: 1.2, sky: { box: [X0, X1, Zb, Z1], y0: -0.3, y1: 4.2, draw: lousadela, zenith: '#080c18', seed: 4, glow: 0.95 } });
  const { P, S, g } = h;
  const st = photo(kit, 'stone', '#a8a89c');
  const gr = granite(kit);
  // Los muros de piedra seca, con hiedra, y la cancela
  const wall = (A: Parts, x: number, z: number, w: number, H: number, ry: number, seed: number) => {
    A.add(bx(w, H, 0.24), st, x, H / 2 - 0.05, z, [0, ry, 0]);
    const r = rng(seed);
    const n = Math.round(w / 0.3);
    for (let i = 0; i < n; i++) {
      const q = -w / 2 + (w * (i + 0.5)) / n;
      boulder(A, gr, x + Math.cos(ry) * q, H - 0.03, z - Math.sin(ry) * q, 0.15 + r.next() * 0.05, seed + i, 0.55);
    }
  };
  wall(S, 0, -1.82, 3.6, 1.55, 0, 3);
  wall(P, 2.75, -1.82, 1.9, 1.5, 0, 40);
  wall(S, -1.82, 0.0, 3.6, 1.2, PI / 2, 80);
  wall(P, -1.82, 2.55, 1.5, 1.1, PI / 2, 120);
  const ivy = [leaves(kit, '#48602f'), leaves(kit, '#5a6a34')];
  const r = rng(17);
  for (let i = 0; i < 9; i++) bush(S, ivy[i % 2], -1.6 + r.next() * 3.3, 1.4 + r.next() * 0.2, -1.86, 0.1 + r.next() * 0.08, 200 + i, 0.8);
  if (!h.flatL) for (let i = 0; i < 6; i++) bush(S, ivy[i % 2], -1.86, 1.05 + r.next() * 0.2, -1.4 + r.next() * 2.9, 0.1 + r.next() * 0.09, 220 + i, 0.8);
  // El terreno: camino de tierra, hierba en las orillas y la cuneta delante
  const H = (x: number, z: number) => {
    const out = Math.max(0, Math.max(x - 1.8, z - 1.8));
    const k = Math.min(1, out / 0.5);
    const ditch = Math.max(0, 1 - Math.abs(z - 2.55 - 0.12 * Math.sin(x)) / 0.42);
    const verge = Math.max(0, z - 2.9) * 0.35 + Math.max(0, x - 5.2) * 0.12;
    return -0.004 + k * (0.018 * Math.sin(x * 2.1) * Math.sin(z * 1.7) + verge) - 0.3 * ditch * ditch * (3 - 2 * ditch);
  };
  const dirt = h.floor(photo(kit, 'earth', '#8a8a86'));
  P.add(ground(1.8, X1, Zb, 1.8, 0.1, H), dirt, (X1 + 1.8) / 2, 0, (1.8 + Zb) / 2);
  P.add(ground(X0, X1, 1.8, Z1, 0.1, H), dirt, (X1 + X0) / 2, 0, (Z1 + 1.8) / 2);
  P.add(ground(X0, 1.8, Zb, -1.8, 0.2, () => -0.01), dirt, (X0 + 1.8) / 2, 0, (Zb - 1.8) / 2);
  P.add(ground(X0, -1.8, -1.8, 1.8, 0.2, () => -0.01), dirt, (X0 - 1.8) / 2, 0, 0);
  P.add(skirt(X0, X1, Zb, Z1, -0.42, H), soil(kit, '#3a2c20'));
  P.add(bx(X1 - X0, 0.01, 0.62), kit.mat('pz:agua', () => new THREE.MeshStandardMaterial({ color: '#141c1e', roughness: 0.06, metalness: 0.3 })), (X0 + X1) / 2, -0.2, 2.55);
  // Hierbas, helechos y piedras en la cuneta
  const fern = kit.mat('pz:helecho', () => new THREE.MeshStandardMaterial({ color: '#6a6a34', roughness: 0.95, side: THREE.DoubleSide }));
  const tuft = (x: number, z: number, s: number) => {
    for (let i = 0; i < 7; i++) {
      const q = new THREE.PlaneGeometry(0.05 * s, 0.36 * s, 2, 4);
      const p = q.attributes.position;
      for (let j = 0; j < p.count; j++) {
        const t = p.getY(j) / (0.36 * s) + 0.5;
        p.setXYZ(j, p.getX(j) * (1 - t * 0.85), t * 0.3 * s - t * t * 0.08 * s, t * t * 0.22 * s);
      }
      q.computeVertexNormals();
      P.add(q, fern, x, H(x, z) - 0.02, z, [0, (i / 7) * PI * 2 + x, 0]);
    }
  };
  for (let i = 0; i < 38; i++) tuft(X0 + 0.2 + r.next() * (X1 - X0 - 0.4), (r.next() < 0.5 ? 2.1 : 3.0) + r.next() * 0.35, 0.7 + r.next() * 0.7);
  for (let i = 0; i < 12; i++) tuft(2 + r.next() * 1.6, -1.6 + r.next() * 0.15, 0.6 + r.next() * 0.6);
  for (let i = 0; i < 12; i++) {
    const x = X0 + 0.3 + r.next() * (X1 - X0 - 0.6);
    boulder(P, gr, x, H(x, 2.2) + 0.02, 2.12 + r.next() * 0.12, 0.07 + r.next() * 0.1, 300 + i);
  }
  // El cruceiro, con sus velas y sus flores de Difuntos
  const [cx, cz] = [3.05, 0.1];
  at(g, cruceiro(kit), cx, 0, cz, 0.12);
  shade(g, cx, cz, 1.8, 1.8, 0.12);
  const wax = kit.plain('#f2ead6', 0.6);
  const redw = kit.mat('pz:lamparilla', () => new THREE.MeshStandardMaterial({ color: '#c8242a', emissive: '#ff3a1a', emissiveIntensity: 0.8, roughness: 0.2 }));
  redw.userData.glow = true;
  const fl = glow(kit, '#ffc266', 3);
  for (let i = 0; i < 17; i++) {
    const lvl = i % 3;
    const R = [0.76, 0.53, 0.33][lvl];
    const t = r.next();
    const [a, b] = i % 2 ? [-R + t * 2 * R, R - 0.04] : [R - 0.04, -R + t * 2 * R];
    const y = [0.2, 0.4, 0.6][lvl];
    if (i % 4 === 0) {
      P.add(cyl(0.035, 0.03, 0.09, 14), redw, cx + a, y + 0.045, cz + b);
      P.add(new THREE.SphereGeometry(0.012, 7, 6).scale(1, 2, 1), fl, cx + a, y + 0.11, cz + b);
    } else candle(P, wax, fl, cx + a, y, cz + b, 0.06 + r.next() * 0.13, 0.017);
  }
  for (const [x, z, c] of [[cx - 0.55, cz + 1.0, '#e8c23a'], [cx + 0.35, cz + 1.05, '#f2efe6'], [cx + 1.0, cz + 0.5, '#b0489a']] as const) {
    P.add(cyl(0.085, 0.065, 0.14, 16), kit.plain('#a85a34', 0.85), x, 0.07, z);
    bush(P, ivy[0], x, 0.2, z, 0.1, Math.round(x * 30), 0.7);
    for (let i = 0; i < 12; i++) {
      const a = r.next() * PI * 2;
      const q = r.next() * 0.1;
      P.add(new THREE.SphereGeometry(0.028, 9, 7).scale(1, 0.7, 1), kit.plain(c, 0.9), x + Math.cos(a) * q, 0.28 - q * 0.45, z + Math.sin(a) * q);
    }
  }
  // La procesión, que baja por el camino
  [[5.95, -0.55, -0.5], [5.75, 0.2, -0.6], [5.4, 0.85, -0.8], [4.95, 1.4, -1.0], [4.35, 1.8, -1.2]].forEach(([x, z, a], i) => {
    at(g, soul(kit, i * 2.3), x, 0, z, a);
    shade(g, x, z, 0.62, 0.55);
  });
  at(g, horreo(kit), 3.95, 0, -1.72, 0.03);
  shade(g, 4.1, -1.65, 1.9, 0.9);
  at(g, oak(kit, 3.1, 6), 5.6, 0, -1.55, 0.5);
  // El poste de los caminos
  P.add(cyl(0.035, 0.045, 1.9, 10), old(kit, '#7a6248'), 1.98, 0.9, -1.3);
  const arrowSign = (t: string, y: number, ry: number) => at(g, sign(0.72, 0.17, '#d8cdb0', '#2a2018', [[t, 0.55, 58]], '#6a5238'), 1.98 + Math.sin(ry) * 0.05, y, -1.3 + Math.cos(ry) * 0.05, ry);
  arrowSign('LOUSADELA', 1.7, 0.3);
  arrowSign('CAMPOSANTO', 1.47, 0.62);
  h.lights.push(
    bulb('#ffb765', 7, [0.4, 1.3, -0.6], 3.6),
    bulb('#ffa850', 12, [cx - 0.1, 1.1, cz + 1.15], 4.4, { around: true, shadow: true }),
    bulb('#ffb765', 7, [5.0, 1.35, 0.7], 3.2, { around: true }),
    spot('#a8c4ff', 260, [7.5, 6.4, 6.5], [2.4, 0, 0.6], 44, 0.8, { around: true, shadow: true }),
  );
  return h.done({ bounds: [X0 - 0.03, X1 + 0.03, -0.44, Zb - 0.03, Z1 + 0.03], tape: -1.99, lamp: spot('#c8d8ff', 105, [2.4, 6.4, 5.0], [0.9, 0, 0], 50, 0.85, { shadow: true }), view: { theta: 23, phi: 60, r: 12.2, target: [1.95, 0.45, 0.4], fit: 4.9 }, env: 0.32 });
}

const MAKE: Record<string, (c: PlaceCtx) => PlaceOut> = { cloister, float, crossroads };

export const maker: PlaceMaker = {
  era: { cloister: 'rustic', float: 'modern', crossroads: 'rustic' },
  tex: ['brick', 'brick-n', 'stone', 'stone-n', 'slabs', 'slabs-n', 'oldplanks', 'velvet', 'cobble', 'cobble-n', 'grass', 'setts', 'rock', 'rock-n', 'rooftile', 'earth'],
  floor: (c) => (c.v === 'cloister' ? { key: 'cobble' as unknown as TexKey, color: '#cdb794', rough: 0.95 } : c.v === 'float' ? { key: 'oldplanks' as unknown as TexKey, color: '#b08c64', rough: 0.9 } : { key: 'earth' as unknown as TexKey, color: '#8a8a86', rough: 1 }),
  make: (c) => (MAKE[c.v] ?? cloister)(c),
  prop(c, p) {
    const { kit, v } = c;
    const P = new Parts();
    const w = old(kit, v === 'crossroads' ? '#8a7258' : '#a88a68');
    if (p.p === 'table') {
      if (v === 'crossroads') {
        // Mesa de granito de la romería
        const st = granite(kit);
        P.add(rb(p.w, 0.12, p.d - 0.12, 0.03), st, 0, 0.7, 0);
        for (const s of [-1, 1]) P.add(rb(0.2, 0.64, p.d - 0.34, 0.03), st, s * (p.w / 2 - 0.24), 0.32, 0);
        P.add(rb(p.w - 0.1, 0.09, 0.26, 0.02), st, 0, 0.4, p.d / 2 + 0.24);
        for (const s of [-1, 1]) P.add(rb(0.16, 0.36, 0.22, 0.02), st, s * 0.42, 0.18, p.d / 2 + 0.24);
        const wax = kit.plain('#f2ead6', 0.6);
        for (const [x, z, h] of [[-0.42, -0.1, 0.16], [-0.34, 0.02, 0.1], [0.4, -0.12, 0.13]]) candle(P, wax, glow(kit, '#ffc266', 3), x, 0.76, z, h);
        for (const x of [0.02, 0.14]) P.add(lathe([[0.04, 0], [0.075, 0.03], [0.08, 0.055], [0.07, 0.055], [0.035, 0.012], [0, 0.01]], 20), kit.plain('#ece6d6', 0.4), x, 0.76, 0.12);
        P.add(lathe([[0.055, 0], [0.09, 0.07], [0.085, 0.15], [0.045, 0.2], [0.055, 0.24], [0.045, 0.24], [0, 0.05]], 22), kit.plain('#8a5a34', 0.5), 0.08, 0.76, -0.12);
        return { g: P.build('mesa-granito'), shadows: under(p.w, p.d) };
      }
      P.add(rb(p.w, 0.05, p.d - 0.08, 0.01), w, 0, 0.74, 0);
      for (const s of [-1, 1]) {
        for (const q of [-1, 1]) P.add(rb(0.06, 0.82, 0.06, 0.008), w, s * (p.w / 2 - 0.16), 0.36, 0, [q * 0.52, 0, 0], true);
        P.add(rb(0.05, 0.05, 0.5, 0.008), w, s * (p.w / 2 - 0.16), 0.36, 0);
      }
      P.add(rb(p.w - 0.3, 0.05, 0.05, 0.008), w, 0, 0.36, 0);
      P.add(rb(p.w - 0.06, 0.04, 0.26, 0.01), w, 0, 0.44, p.d / 2 + 0.22);
      for (const s of [-1, 1]) P.add(rb(0.05, 0.42, 0.22, 0.008), w, s * 0.44, 0.21, p.d / 2 + 0.22, undefined, true);
      if (v === 'cloister') {
        const pew = kit.plain('#9a9a96', 0.35, 0.8);
        for (const [x, z] of [[-0.4, 0.12], [0.12, 0.18], [0.42, -0.06]]) P.add(lathe([[0.04, 0], [0.042, 0.006], [0.012, 0.02], [0.012, 0.07], [0.042, 0.1], [0.048, 0.17], [0.042, 0.17], [0.036, 0.11], [0, 0.09]], 18), pew, x, 0.765, z);
        P.add(lathe([[0.06, 0], [0.095, 0.08], [0.085, 0.17], [0.045, 0.23], [0.055, 0.27], [0.045, 0.27], [0, 0.05]], 22), kit.plain('#2f6b5a', 0.3), -0.12, 0.765, -0.1);
        P.add(new THREE.SphereGeometry(0.1, 18, 12).scale(1.2, 0.6, 1), kit.plain('#b5762f', 0.85), 0.28, 0.81, -0.18);
        P.add(cyl(0.16, 0.16, 0.014, 26), kit.wood(), -0.42, 0.772, -0.16);
        for (let i = 0; i < 5; i++) P.add(new THREE.SphereGeometry(0.035, 12, 9), kit.plain(i % 2 ? '#a8242a' : '#c8a23a', 0.4), -0.42 + Math.cos(i * 1.3) * 0.07, 0.81, -0.16 + Math.sin(i * 1.3) * 0.07);
      } else {
        // Figuras de barro a medio pintar, botes y pinceles
        const clay = kit.plain('#b0653c', 0.9);
        for (const [x, z, s, m] of [[-0.42, -0.08, 1, clay], [-0.22, 0.06, 0.85, kit.plain('#3a5a8a', 0.8)], [0.02, -0.1, 1.05, clay]] as const) {
          P.add(lathe([[0.055, 0], [0.05, 0.04], [0.036, 0.12], [0.03, 0.17], [0.014, 0.185]].map(([a, b]) => [a * s, b * s]), 16), m, x, 0.765, z);
          P.add(new THREE.SphereGeometry(0.026 * s, 12, 10), clay, x, 0.765 + 0.205 * s, z);
        }
        ['#c8213f', '#e2b84a', '#2f6b8a', '#f2efe6'].forEach((q, i) => {
          P.add(cyl(0.035, 0.035, 0.07, 16), kit.plain('#c8ccd0', 0.3, 0.8), 0.22 + (i % 2) * 0.1, 0.8, -0.18 + Math.floor(i / 2) * 0.12);
          P.add(cyl(0.031, 0.031, 0.004, 16), kit.plain(q, 0.3), 0.22 + (i % 2) * 0.1, 0.836, -0.18 + Math.floor(i / 2) * 0.12);
        });
        P.add(cyl(0.03, 0.028, 0.1, 14), clay, 0.48, 0.815, 0.0);
        for (let i = 0; i < 4; i++) P.add(cyl(0.004, 0.004, 0.18, 6), kit.wood(), 0.47 + i * 0.007, 0.9, 0.0, [0, 0, (i - 1.5) * 0.16]);
      }
      return { g: P.build('mesa-caballetes'), shadows: [...under(p.w, p.d - 0.1, 0.4), { x: 0, z: p.d / 2 + 0.22, w: p.w - 0.1, d: 0.28, a: 0.45, blur: 0.06 }] };
    }
    if (p.p === 'shelf') {
      if (v === 'crossroads') {
        // Peto de ánimas: hornacina de granito con su retablo, su cepillo y sus velas
        const st = granite(kit);
        P.add(rb(p.w, 0.5, p.d, 0.02), st, 0, 0.25, 0);
        P.add(rb(p.w + 0.04, 0.07, p.d + 0.04, 0.015), st, 0, 0.53, 0);
        for (const s of [-1, 1]) P.add(rb(0.14, 0.85, p.d - 0.04, 0.02), st, s * (p.w / 2 - 0.08), 0.98, 0);
        P.add(rb(p.w - 0.2, 0.85, 0.06, 0.01), st, 0, 0.98, -p.d / 2 + 0.05);
        P.add(rb(p.w + 0.06, 0.1, p.d + 0.04, 0.02), st, 0, 1.44, 0);
        P.add(new THREE.CylinderGeometry(0.3, 0.3, p.d, 3).rotateX(PI / 2).scale(1.75, 0.62, 1), st, 0, 1.58, 0);
        P.add(rb(0.05, 0.24, 0.05, 0.008), st, 0, 1.9, 0);
        P.add(rb(0.17, 0.05, 0.05, 0.008), st, 0, 1.93, 0);
        const g = P.build('peto');
        const art = new THREE.Mesh(
          new THREE.PlaneGeometry(p.w - 0.32, 0.72),
          kit.mat('pz:retablo', () => {
            const map = canvasTex(256, 280, (q) => {
              const k = q.createLinearGradient(0, 0, 0, 280);
              k.addColorStop(0, '#2a3f5a');
              k.addColorStop(0.5, '#8a5a34');
              k.addColorStop(1, '#c0401c');
              q.fillStyle = k;
              q.fillRect(0, 0, 256, 280);
              const r = rng(5);
              // Llamas y ánimas que alzan los brazos
              for (let i = 0; i < 30; i++) {
                const x = r.next() * 256;
                const H = 50 + r.next() * 80;
                q.fillStyle = `rgba(255,${120 + r.next() * 110},40,0.5)`;
                q.beginPath();
                q.moveTo(x - 12, 280);
                q.quadraticCurveTo(x - 14, 280 - H * 0.5, x + (r.next() - 0.5) * 14, 280 - H);
                q.quadraticCurveTo(x + 14, 280 - H * 0.5, x + 12, 280);
                q.fill();
              }
              for (let i = 0; i < 5; i++) {
                const x = 32 + i * 48;
                const y = 176 + (i % 2) * 16;
                q.fillStyle = '#e6c6a0';
                q.beginPath();
                q.arc(x, y, 10, 0, PI * 2);
                q.fill();
                q.strokeStyle = '#e6c6a0';
                q.lineWidth = 6;
                q.beginPath();
                q.moveTo(x - 9, y + 28);
                q.lineTo(x - 13, y - 14);
                q.moveTo(x + 9, y + 28);
                q.lineTo(x + 13, y - 14);
                q.stroke();
              }
              q.fillStyle = '#f0dca8';
              q.beginPath();
              q.arc(128, 62, 34, 0, PI * 2);
              q.fill();
              q.fillStyle = '#3a5a8a';
              q.beginPath();
              q.moveTo(128, 32);
              q.lineTo(100, 122);
              q.lineTo(156, 122);
              q.fill();
            });
            return new THREE.MeshStandardMaterial({ map, roughness: 0.9 });
          }),
        );
        art.position.set(0, 0.98, -p.d / 2 + 0.085);
        g.add(art);
        const C = new Parts();
        const wax = kit.plain('#f2ead6', 0.6);
        [-0.3, -0.2, 0.08, 0.2, 0.32].forEach((x, i) => candle(C, wax, glow(kit, '#ffc266', 3), x, 0.565, 0.08 + (i % 2) * 0.05, 0.07 + (i % 3) * 0.05));
        C.add(rb(0.16, 0.1, 0.1, 0.01), iron(kit), -0.06, 0.61, 0.1);
        g.add(C.build('velas'));
        return { g, shadows: under(p.w, p.d), tall: 2.05 };
      }
      // Estantería de tablas: cestas y jarras, o figuras y regalos
      for (const s of [-1, 1]) P.add(rb(0.05, 1.7, p.d - 0.04, 0.008), w, s * (p.w / 2 - 0.03), 0.85, 0, undefined, true);
      const ys = [0.12, 0.56, 1.0, 1.44];
      for (const y of ys) P.add(rb(p.w, 0.035, p.d, 0.006), w, 0, y, 0);
      const r = rng(8);
      ys.forEach((y, j) => {
        for (let i = 0; i < 4; i++) {
          const x = -0.36 + i * 0.24;
          const y1 = y + 0.018;
          if (v === 'cloister') {
            const q = (i + j) % 3;
            if (q === 0) P.add(lathe([[0.05, 0], [0.085, 0.07], [0.075, 0.16], [0.04, 0.21], [0.05, 0.24], [0.04, 0.24], [0, 0.04]], 18), kit.plain(['#a85a34', '#2f6b5a', '#d8cba8'][(i * 2 + j) % 3], 0.4), x, y1, 0);
            else if (q === 1) {
              P.add(cyl(0.1, 0.075, 0.12, 18), straw(kit), x, y1 + 0.06, 0);
              for (let a = 0; a < 6; a++) P.add(new THREE.SphereGeometry(0.034, 10, 8), kit.plain(j % 2 ? '#a8242a' : '#c8862f', 0.5), x + Math.cos(a) * 0.05, y1 + 0.13, Math.sin(a) * 0.05);
            } else {
              P.add(cyl(0.05, 0.05, 0.24, 14), kit.fabric(['#8a2028', '#2f5f8a', '#d9a83a'][(i + j) % 3], 0.95), x, y1 + 0.05, 0, [PI / 2, 0, 0]);
              P.add(cyl(0.045, 0.045, 0.24, 14), kit.fabric('#e8dcc0', 0.95), x + 0.03, y1 + 0.13, 0, [PI / 2, 0, 0]);
            }
          } else if ((i + j) % 2) gift(kit, P, x, y1, 0, 0.17, 0.12 + r.next() * 0.12, 0.17, ['#c8213f', '#2f6b8a', '#2f7a4a', '#e2b84a'][(i + j * 2) % 4], '#f2efe6', r.next() * 0.4);
          else {
            const m = kit.plain(['#8a2432', '#3a5a8a', '#b0653c', '#5a2a7a'][(i + j) % 4], 0.8);
            P.add(lathe([[0.065, 0], [0.06, 0.05], [0.042, 0.15], [0.034, 0.2], [0.015, 0.22]], 16), m, x, y1, 0);
            P.add(new THREE.SphereGeometry(0.03, 12, 10), kit.plain('#d9a070', 0.8), x, y1 + 0.245, 0);
            P.add(cyl(0.024, 0.03, 0.022, 12), gold(kit), x, y1 + 0.275, 0);
          }
        }
      });
      return { g: P.build('estante-tablas'), shadows: under(p.w, p.d), tall: 1.75 };
    }
    if (p.p === 'crate') {
      if (v === 'crossroads') {
        // Cesto de castañas y su manta
        P.add(cyl(0.29, 0.22, 0.34, 28), straw(kit), 0, 0.17, 0);
        P.add(new THREE.TorusGeometry(0.29, 0.022, 8, 34), straw(kit), 0, 0.34, 0, [PI / 2, 0, 0]);
        P.add(new THREE.TorusGeometry(0.28, 0.016, 8, 30, PI), straw(kit), 0, 0.34, 0);
        const r = rng(3);
        for (let i = 0; i < 60; i++) {
          const a = r.next() * PI * 2;
          const q = Math.sqrt(r.next()) * 0.25;
          P.add(new THREE.SphereGeometry(0.032, 9, 7).scale(1, 0.75, 0.9), kit.plain('#5a2a14', 0.25), Math.cos(a) * q, 0.34 + (0.25 - q) * 0.22, Math.sin(a) * q, [r.next(), a, 0]);
        }
        return { g: P.build('cesto'), shadows: under(0.6, 0.6) };
      }
      if (v === 'cloister') {
        // Tonel de vino de la fiesta
        P.add(lathe([[0.2, 0], [0.225, 0.02], [0.28, 0.24], [0.295, 0.4], [0.28, 0.56], [0.225, 0.78], [0.2, 0.8], [0.19, 0.76], [0, 0.76]], 34), w, 0, 0, 0);
        for (const [y, R] of [[0.09, 0.246], [0.24, 0.284], [0.56, 0.284], [0.71, 0.246]]) P.add(new THREE.TorusGeometry(R, 0.011, 6, 40).scale(1, 1, 2.2), iron(kit), 0, y, 0, [PI / 2, 0, 0]);
        P.add(lathe([[0.04, 0], [0.042, 0.006], [0.012, 0.02], [0.012, 0.07], [0.042, 0.1], [0.048, 0.17], [0.042, 0.17], [0, 0.09]], 18), kit.plain('#9a9a96', 0.35, 0.8), 0.08, 0.77, 0.06);
        return { g: P.build('tonel'), shadows: under(0.56, 0.56) };
      }
      gift(kit, P, 0, 0, 0, 0.62, 0.42, 0.56, '#5a2a7a', '#e2c24a');
      gift(kit, P, -0.06, 0.42, 0.02, 0.38, 0.28, 0.34, '#c8213f', '#f2efe6', 0.35);
      return { g: P.build('regalos'), shadows: under(0.64, 0.58) };
    }
    return null;
  },
};
