// Fase 52: el refugio de montaña. Una cabaña de troncos con su estufa, literas, mochilas y raquetas; fuera, la nieve
// contra las paredes, los abetos, la leñera, los esquís clavados y el tejado cargado de nieve.
import * as THREE from 'three';
import { bx, canvasTex, cyl, floorLamp, type Kit, lathe, Parts, rb, rug, woodStove } from '../furniture';
import { rng } from '../../game/rng';
import { asFloor, backBusy, backWindow, bottle, bulb, casement, face, glow, inFront, type LightSpec, lowBooks, marked, photo, type PlaceCtx, type PlaceMaker, type PlaceOut, shade, slot, spot, under, wallRun } from './common';

const H = 2.35;
const ZI = -1.7;
const X1 = 4.9;
const PLATE_Y = 1.5;
/** Hasta dónde llega la nieve. */
const S = { x0: -3.7, x1: 6.7, z0: -3.9, z1: 4.1 };

const chalet = (c: PlaceCtx) => c.v === 'chalet';
const planks = (kit: Kit) => photo(kit, 'oldplanks', '#c08a5a', { roughness: 0.8 });
const logM = (kit: Kit) => kit.textured('lo:tronco', 'oak', '#a8703f', { roughness: 0.82, color: '#8a5a34' }, 1.2);
const cutM = (kit: Kit) => kit.plain('#d9b483', 0.85);
const iron = (kit: Kit) => kit.plain('#26282a', 0.55, 0.6);

/** Nieve: blanca con un punto azul, a la que la luz le saca los bultos. */
export const snowM = (kit: Kit) => kit.mat('lo:nieve', () => new THREE.MeshStandardMaterial({ color: '#e9f0f8', roughness: 0.92 }));

/** Abeto nevado: pisos de ramas caídas, cada uno con su nieve encima. */
export function fir(kit: Kit, h: number, seed: number) {
  const r = rng(seed);
  const P = new Parts();
  P.add(cyl(0.05 * h * 0.35, 0.09 * h * 0.35, h * 0.3, 10), logM(kit), 0, h * 0.13, 0);
  const green = kit.plain('#1f3b30', 0.95);
  const n = 6;
  for (let i = 0; i < n; i++) {
    const t = i / (n - 1);
    const rad = (0.34 - 0.27 * t) * h * 0.75;
    const y = h * (0.24 + 0.66 * t);
    const hh = h * (0.24 - 0.07 * t);
    const cone = (R: number, k: number, m: THREE.Material, dy: number, wob: number) => {
      const g = new THREE.ConeGeometry(R, hh * k, 18, 3);
      const p = g.attributes.position;
      for (let j = 0; j < p.count; j++) {
        const a = Math.atan2(p.getZ(j), p.getX(j));
        const d = Math.hypot(p.getX(j), p.getZ(j)) / R;
        const w = 1 + Math.sin(a * 7 + i * 2 + seed) * wob * d + (r.next() - 0.5) * wob * d;
        p.setXYZ(j, p.getX(j) * w, p.getY(j) - d * d * hh * 0.12 * (1 + Math.sin(a * 7 + i * 2 + seed)), p.getZ(j) * w);
      }
      g.computeVertexNormals();
      P.add(g, m, 0, y + dy, 0);
    };
    cone(rad, 1, green, 0, 0.14);
    cone(rad * 0.86, 0.82, snowM(kit), hh * 0.12, 0.2);
  }
  return P.build('abeto');
}

/** Litera de refugio, con mantas y sacos. */
function bunk(kit: Kit) {
  const P = new Parts();
  const w = logM(kit);
  for (const x of [-0.98, 0.98]) for (const z of [-0.42, 0.42]) P.add(cyl(0.04, 0.045, 1.75, 12), w, x, 0.875, z, undefined, true);
  const wool = [kit.fabric('#8a3330'), kit.fabric('#4a5a44')];
  [0.42, 1.28].forEach((y, i) => {
    P.add(rb(1.94, 0.09, 0.86, 0.015), planks(kit), 0, y, 0);
    P.add(rb(1.88, 0.12, 0.8, 0.05, 3), kit.fabric('#d9d2c2'), 0, y + 0.1, 0);
    P.add(rb(1.28, 0.07, 0.86, 0.03, 3), wool[i], 0.28, y + 0.16, 0);
    P.add(rb(0.05, 0.075, 0.865, 0.02), kit.fabric('#e6dcc4'), -0.2, y + 0.162, 0);
    P.add(rb(0.38, 0.12, 0.56, 0.055, 3), kit.fabric('#efe9dc'), -0.7, y + 0.2, 0);
  });
  P.add(rb(1.94, 0.1, 0.03, 0.01), w, 0.3, 1.5, 0.42);
  for (const s of [-1, 1]) P.add(cyl(0.02, 0.02, 1.5, 10), w, 0.72 + s * 0.17, 0.78, 0.5);
  for (let i = 0; i < 5; i++) P.add(cyl(0.016, 0.016, 0.36, 10), w, 0.72, 0.28 + i * 0.27, 0.5, [0, 0, Math.PI / 2]);
  return P.build('litera');
}

function backpack(kit: Kit, color: string) {
  const P = new Parts();
  const m = kit.fabric(color);
  P.add(rb(0.36, 0.56, 0.24, 0.09, 3), m, 0, 0.29, 0);
  P.add(rb(0.38, 0.14, 0.28, 0.06, 3), m, 0, 0.6, 0.01);
  P.add(rb(0.26, 0.24, 0.1, 0.04, 3), m, 0, 0.22, 0.15);
  P.add(cyl(0.075, 0.075, 0.44, 18), kit.fabric('#c98a2a'), 0, 0.73, 0, [0, 0, Math.PI / 2]);
  for (const s of [-1, 1]) {
    P.add(rb(0.035, 0.4, 0.02, 0.006), kit.leather('#3a2a20'), s * 0.09, 0.45, 0.158);
    P.add(cyl(0.045, 0.045, 0.2, 14), kit.plain('#b9c0c6', 0.3, 0.9), s * 0.21, 0.2, 0);
  }
  return P.build('mochila');
}

/** Raqueta de nieve antigua: aro de madera y malla. */
function snowshoe(kit: Kit) {
  const P = new Parts();
  const sh = new THREE.CatmullRomCurve3([[0, 0.42], [0.12, 0.32], [0.14, 0.05], [0.05, -0.25], [0, -0.48], [-0.05, -0.25], [-0.14, 0.05], [-0.12, 0.32]].map(([x, y]) => new THREE.Vector3(x, y, 0)), true);
  P.add(new THREE.TubeGeometry(sh, 40, 0.012, 8, true), logM(kit));
  const cord = kit.plain('#cdb98e', 0.9);
  for (let i = -5; i <= 6; i++) P.add(cyl(0.0022, 0.0022, 0.25 - Math.abs(i) * 0.008, 5), cord, 0, i * 0.05 + 0.02, 0, [0, 0, Math.PI / 2 + (i % 2 ? 0.35 : -0.35)]);
  for (const y of [0.22, -0.1]) P.add(rb(0.25, 0.025, 0.012, 0.004), logM(kit), 0, y, 0);
  return P.build('raqueta');
}

/** Terreno nevado con ventisqueros contra la cabaña; llano (y sin subir) por detrás, donde se lee el precinto. */
function terrain(kit: Kit, g: THREE.Group, day: boolean) {
  const w = S.x1 - S.x0;
  const d = S.z1 - S.z0;
  const cx = (S.x0 + S.x1) / 2;
  const cz = (S.z0 + S.z1) / 2;
  const geo = new THREE.PlaneGeometry(w, d, 120, 96);
  geo.rotateX(-Math.PI / 2);
  const p = geo.attributes.position;
  const n = (x: number, z: number) => Math.sin(x * 1.1 + 0.6) * Math.cos(z * 0.9) * 0.09 + Math.sin(x * 2.7 + z * 1.9) * 0.035 + Math.sin(x * 6.1 - z * 4.7) * 0.01;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i) + cx;
    const z = p.getZ(i) + cz;
    // Distancia a la planta de la cabaña
    const dx = Math.max(-1.95 - x, 0, x - (X1 + 0.15));
    const dz = Math.max(-1.95 - z, 0, z - 1.95);
    const q = Math.hypot(dx, dz);
    let y = -0.16 + n(x, z);
    if (q < 0.02) y = -0.35;
    else y += 0.5 * Math.exp(-((q / 0.75) ** 2)) * (0.65 + 0.35 * Math.sin(x * 1.7 + z * 2.1));
    if (z > 1.9 && x > -0.7 && x < 1.0) y = Math.min(y, -0.13 + n(x, z) * 0.3);
    if (z < -1.9 && Math.abs(x) < 1.4) y = Math.min(y, 0.12);
    // Borde irregular que cae
    const e = Math.min(x - S.x0, S.x1 - x, z - S.z0, S.z1 - z);
    if (e < 0.5) y -= (0.5 - e) ** 2 * 1.3;
    p.setY(i, y);
  }
  geo.computeVertexNormals();
  const m = new THREE.Mesh(geo, day ? snowM(kit) : kit.mat('lo:nieve-noche', () => new THREE.MeshStandardMaterial({ color: '#8195bd', roughness: 0.9 })));
  m.position.set(cx, 0, cz);
  m.name = 'nieve';
  g.add(m);
  // Pisadas que llegan a la puerta
  const print = new THREE.MeshStandardMaterial({ color: '#b9c9dc', roughness: 1 });
  for (let i = 0; i < 9; i++) {
    const z = 2.15 + i * 0.3;
    const x = 0.12 + Math.sin(i * 0.5) * 0.12 + (i % 2 ? 0.1 : -0.1);
    const o = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.05, 0.012, 14).scale(0.85, 1, 2.3), print);
    o.position.set(x, -0.125 + n(x, z) * 0.3, z);
    o.rotation.y = 0.08;
    g.add(o);
  }
}

function make(ctx: PlaceCtx): PlaceOut {
  const { kit, L } = ctx;
  const M = photo(kit, 'oldplanks', '#ffc994', { roughness: 0.8 });
  const T = logM(kit);
  const win = backWindow(ctx, { u: 0.25, w: 1.15, y0: 1.0, h: 0.85 });
  const wins = win ? [win] : [];
  const shell = new THREE.Group();
  shell.name = 'paredes';
  const extra: THREE.Object3D[] = [];
  const A = new Parts();
  const g = new THREE.Group();
  const P = new Parts();
  const flatB = marked(ctx, 'back');
  const flatL = marked(ctx, 'left');
  /** Troncos apilados: por dentro asoman 3 cm (o nada, si hay algo que medir); por fuera, medio tronco. */
  const D = 0.235;
  const N = 10;
  const px = slot(backBusy(ctx, win, PLATE_Y), -1.68, 1.78, 0.46, L.plateX ?? 0) ?? 1.5;
  const logs = (B: Parts, a: number, b: number, own: boolean) => {
    wallRun(B, own ? wins : [], a, b, 0, H, M, -1.75, 0.1);
    for (let i = 0; i < N; i++) {
      const y = D * (i + 0.5);
      const cut = own && win && y > win.y0 - 0.06 && y < win.y0 + win.h + 0.06 ? win : null;
      const runs: [number, number][] = cut ? [[a, cut.u - cut.w / 2], [cut.u + cut.w / 2, b]] : [[a, b]];
      for (const [q0, q1] of runs) {
        if (q1 - q0 < 0.05) continue;
        // Por fuera, sin tapar el precinto (que va a 1,81 de profundidad): van detrás de él
        if (!(own && y > 1.0 && y < 1.5)) B.add(cyl(D / 2, D / 2, q1 - q0, 14).scale(1, 1, 0.6), T, (q0 + q1) / 2, y, -1.775, [0, 0, Math.PI / 2]);
        if (!(own && flatB)) for (const [e0, e1] of own && Math.abs(y - PLATE_Y) < 0.26 && q0 < px && q1 > px ? [[q0, px - 0.27], [px + 0.27, q1]] : [[q0, q1]]) if (e1 - e0 > 0.02) B.add(cyl(D / 2, D / 2, e1 - e0, 14).scale(1, 1, 0.35), T, (e0 + e1) / 2, y, ZI - 0.008, [0, 0, Math.PI / 2]);
      }
    }
  };
  logs(A, -1.8, 1.8, true);
  logs(P, 1.798, X1, false);
  // Pared de la izquierda
  A.add(bx(0.1, H, 3.6), M, -1.75, H / 2, 0);
  for (let i = 0; i < N; i++) {
    const y = D * (i + 0.5);
    A.add(cyl(D / 2, D / 2, 3.6, 14).scale(0.7, 1, 1), T, -1.785, y, 0, [Math.PI / 2, 0, 0]);
    if (!flatL) A.add(cyl(D / 2, D / 2, 3.6, 14).scale(0.35, 1, 1), T, ZI - 0.008, y, 0, [Math.PI / 2, 0, 0]);
  }
  shell.add(A.build('cabana'));
  if (win && !ctx.glass) extra.push(casement(ctx, win, T, { cols: 2, rows: 2, drapes: undefined }));

  // ——— Alrededor ———
  terrain(kit, g, ctx.sky.elev > 0);
  // Cabezas de tronco en las esquinas
  for (let i = 0; i < N; i++) {
    const y = D * (i + 0.5);
    for (const x of [-2.05, X1 + 0.22]) P.add(cyl(D / 2, D / 2, 0.3, 14), T, x, y, -1.78, [0, 0, Math.PI / 2]);
    for (const x of [-2.202, X1 + 0.372]) P.add(cyl(D / 2 - 0.012, D / 2 - 0.012, 0.004, 14), cutM(kit), x, y, -1.78, [0, 0, Math.PI / 2]);
    P.add(cyl(D / 2, D / 2, 0.32, 14), T, -1.8, y + (y < H - D ? D / 2 : 0), -1.97, [Math.PI / 2, 0, 0]);
  }
  // Suelo de tabla y su solera; el umbral
  const fl = kit.textured('lo:suelo', 'woodFloor', '#b98d62', { roughness: 0.75 });
  const flo = asFloor(fl);
  P.add(bx(X1 - 1.8, 0.012, 3.6), flo, (X1 + 1.8) / 2, 0.004, 0);
  P.add(bx(X1 + 1.9, 0.24, 3.7), T, (X1 - 1.8) / 2, -0.122, 0.02);
  P.add(bx(0.14, 0.24, 3.75), T, X1 + 0.05, 0.12, 0.02);
  P.add(bx(0.13, 0.012, 3.75), cutM(kit), X1 + 0.05, 0.246, 0.02);
  for (const [a, b] of [[-1.8, -0.5], [0.8, X1]]) {
    P.add(bx(b - a, 0.24, 0.14), T, (a + b) / 2, 0.12, 1.86);
    P.add(bx(b - a, 0.012, 0.13), cutM(kit), (a + b) / 2, 0.246, 1.86);
  }
  P.add(rb(1.3, 0.05, 0.42, 0.012), planks(kit), 0.15, -0.03, 2.1);
  // Tejado: la vertiente de atrás, con sus cabios y medio metro de nieve
  const pitch = 0.42;
  const rl = X1 + 1.8 + 0.7;
  const rx = (X1 - 1.8) / 2;
  const back = (dist: number, up: number): [number, number, number] => [rx, H + 0.06 + Math.sin(pitch) * dist + Math.cos(pitch) * up, -2.2 + Math.cos(pitch) * dist - Math.sin(pitch) * up];
  P.add(bx(rl, 0.05, 1.5), planks(kit), ...back(0.75, 0.05), [-pitch, 0, 0]);
  P.add(rb(rl + 0.06, 0.26, 1.46, 0.11, 4), snowM(kit), ...back(0.72, 0.2), [-pitch, 0, 0]);
  for (let x = -1.7; x <= X1; x += 0.82) P.add(rb(0.09, 0.13, 1.55, 0.015), T, x, back(0.75, -0.04)[1], back(0.75, -0.04)[2], [-pitch, 0, 0]);
  // Carámbanos del alero de dentro (el corte del tejado)
  const ice = kit.mat('lo:hielo', () => new THREE.MeshStandardMaterial({ color: '#d6e8f5', roughness: 0.08, transparent: true, opacity: 0.75 }));
  const r = rng(ctx.seed);
  for (let x = -1.95; x < X1 + 0.2; x += 0.14 + r.next() * 0.16) {
    const h = 0.08 + r.next() * 0.2;
    P.add(new THREE.ConeGeometry(0.015 + h * 0.03, h, 8), ice, x, H + 0.05 - h / 2, -2.2, [Math.PI, 0, 0]);
  }
  // La estufa, con su tubo hasta el tejado, su leña y las botas a secar
  const st = woodStove(kit, H + 0.5).g;
  st.position.set(2.75, 0, -1.2);
  g.add(st);
  P.add(rb(0.95, 0.03, 0.95, 0.008), kit.plain('#4b4946', 0.8), 2.75, 0.015, -1.15);
  shade(g, 2.75, -1.2, 0.6, 0.55, 0, 0.7, 0.034);
  P.add(lathe([[0, 0], [0.1, 0], [0.12, 0.05], [0.1, 0.13], [0.05, 0.16], [0, 0.165]], 20), kit.plain('#7b2a22', 0.35), 2.86, 0.76, -1.12);
  P.add(cyl(0.012, 0.018, 0.12, 10), kit.plain('#7b2a22', 0.35), 2.985, 0.87, -1.12, [0, 0, -0.9]);
  P.add(new THREE.TorusGeometry(0.08, 0.007, 8, 20, Math.PI), iron(kit), 2.86, 0.9, -1.12);
  for (let k = 0; k < 11; k++) {
    const row = k < 5 ? 0 : k < 9 ? 1 : 2;
    const i = k - [0, 5, 9][row];
    const x = 3.42 + i * 0.13 + row * 0.065;
    P.add(cyl(0.06, 0.063, 0.42, 12), T, x, 0.065 + row * 0.112, -1.4, [Math.PI / 2, 0, 0]);
    P.add(cyl(0.053, 0.053, 0.003, 12), cutM(kit), x, 0.065 + row * 0.112, -1.188, [Math.PI / 2, 0, 0]);
  }
  for (const [x, a] of [[2.35, 0.2], [2.5, 0.05]] as const) {
    P.add(rb(0.1, 0.24, 0.12, 0.04, 3), kit.leather('#7a4a2c'), x, 0.17, -0.62, [0, a, 0]);
    P.add(rb(0.1, 0.09, 0.27, 0.035, 3), kit.leather('#7a4a2c'), x + 0.02, 0.075, -0.55, [0, a, 0]);
    P.add(rb(0.108, 0.03, 0.29, 0.01), kit.plain('#1d1b1a', 0.9), x + 0.02, 0.02, -0.55, [0, a, 0]);
  }
  // Literas al fondo
  const b = bunk(kit);
  b.position.set(4.38, 0, 0.45);
  b.rotation.y = -Math.PI / 2;
  g.add(b);
  shade(g, 4.38, 0.45, 0.95, 2.0, 0, 0.75);
  // Un par de raquetas, un piolet y los abrigos colgados
  for (const [x, s] of [[4.05, 1], [4.4, -1]] as const) {
    const q = snowshoe(kit);
    q.position.set(x, 1.62, ZI + 0.09);
    q.rotation.z = s * 0.18;
    g.add(q);
  }
  P.add(rb(0.9, 0.09, 0.03, 0.01), planks(kit), 3.42, 1.72, ZI + 0.06);
  [['#b5382c', 3.15], ['#2f5d7a', 3.42], ['#c98a2a', 3.7]].forEach(([c, x]) => {
    const m = kit.fabric(c as string);
    P.add(rb(0.24, 0.68, 0.12, 0.05, 3), m, x as number, 1.34, ZI + 0.14);
    for (const s of [-1, 1]) P.add(rb(0.075, 0.56, 0.09, 0.035, 3), m, (x as number) + s * 0.14, 1.36, ZI + 0.14, [0, 0, s * 0.09]);
    P.add(cyl(0.008, 0.008, 0.08, 8), iron(kit), x as number, 1.72, ZI + 0.1, [Math.PI / 2, 0, 0]);
  });
  // Mesa larga con bancos, el mapa y las tazas
  P.add(rb(1.5, 0.05, 0.7, 0.012), planks(kit), 2.95, 0.74, 0.75);
  for (const s of [-1, 1]) for (const t of [-1, 1]) P.add(rb(0.07, 0.86, 0.07, 0.01), T, 2.95 + s * 0.6, 0.38, 0.75, [t * 0.5, 0, 0], true);
  for (const t of [-1, 1]) {
    P.add(rb(1.4, 0.045, 0.26, 0.012), planks(kit), 2.95, 0.44, 0.75 + t * 0.62);
    for (const s of [-1, 1]) P.add(rb(0.06, 0.42, 0.22, 0.01), T, 2.95 + s * 0.55, 0.21, 0.75 + t * 0.62, undefined, true);
  }
  shade(g, 2.95, 0.75, 1.55, 1.5, 0, 0.6);
  const map = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.44), new THREE.MeshStandardMaterial({ map: topo(), roughness: 0.9 }));
  map.rotation.set(-Math.PI / 2, 0, 0.15);
  map.position.set(2.8, 0.767, 0.78);
  g.add(map);
  for (const [x, z, c] of [[3.35, 0.95, '#b5382c'], [3.42, 0.6, '#e8e2d0'], [2.4, 0.55, '#2f5d7a']] as const) {
    P.add(cyl(0.042, 0.038, 0.085, 18), kit.plain(c, 0.3), x, 0.808, z);
    P.add(new THREE.TorusGeometry(0.025, 0.006, 8, 14), kit.plain(c, 0.3), x + 0.055, 0.808, z);
  }
  bottle(P, kit.plain('#6b3a12', 0.12), kit.plain('#c9a44a', 0.3, 1), 3.55, 0.765, 0.8, 0.27);
  // Farol de la mesa y farol de la viga
  const lantern = (x: number, y: number, z: number) => {
    P.add(cyl(0.065, 0.075, 0.03, 18), iron(kit), x, y, z);
    P.add(cyl(0.045, 0.045, 0.12, 18), glow(kit, '#ffce86', 1.5), x, y + 0.08, z);
    P.add(cyl(0.02, 0.07, 0.05, 18), iron(kit), x, y + 0.165, z);
    for (const s of [-1, 1]) P.add(cyl(0.004, 0.004, 0.14, 6), iron(kit), x + s * 0.06, y + 0.08, z);
    P.add(new THREE.TorusGeometry(0.05, 0.004, 6, 18, Math.PI), iron(kit), x, y + 0.19, z);
  };
  lantern(2.6, 0.78, 1.0);
  for (const [x, z, c, q] of [[4.35, 1.62, '#a8472e', -0.4], [1.98, -1.42, '#3f6a55', 0.2]] as const) {
    const o = backpack(kit, c);
    o.position.set(x, 0, z);
    o.rotation.y = q;
    g.add(o);
    shade(g, x, z, 0.45, 0.35, q, 0.65);
  }
  // Fuera: abetos, leñera, esquís, trineo y el poste de señales
  for (const [x, z, h, n] of [[-3.0, -2.7, 3.0, 1], [-3.2, 1.2, 2.0, 2], [-2.9, 3.4, 1.4, 3], [6.0, -2.7, 3.1, 4], [6.1, 0.5, 1.9, 5], [2.9, -3.5, 2.6, 6], [5.0, -3.6, 2.0, 8]] as const) {
    const f = fir(kit, h, n);
    f.position.set(x, -0.2, z);
    g.add(f);
  }
  for (let k = 0; k < 13; k++) {
    const row = k < 6 ? 0 : k < 11 ? 1 : 2;
    const i = k - [0, 6, 11][row];
    const z = 0.0 + i * 0.17 + row * 0.085;
    P.add(cyl(0.08, 0.083, 0.5, 12), T, -2.3, 0.1 + row * 0.148, z, [0, 0, Math.PI / 2]);
    P.add(cyl(0.07, 0.07, 0.003, 12), cutM(kit), -2.551, 0.1 + row * 0.148, z, [0, 0, Math.PI / 2]);
  }
  P.add(rb(0.62, 0.1, 1.15, 0.045, 3), snowM(kit), -2.3, 0.53, 0.43);
  for (const [x, a, c] of [[5.35, 0.05, '#b5382c'], [5.47, -0.04, '#b5382c'], [5.78, 0.08, '#2f5d7a'], [5.9, 0.0, '#2f5d7a']] as const) {
    P.add(rb(0.075, 1.65, 0.014, 0.006), kit.plain(c, 0.3), x, 0.62, 2.55, [-0.08, 0, a]);
    P.add(rb(0.075, 0.16, 0.014, 0.006), kit.plain(c, 0.3), x - a * 0.85, 1.5, 2.46, [0.45, 0, a]);
  }
  for (const x of [5.22, 6.05]) {
    P.add(cyl(0.008, 0.008, 1.2, 8), kit.plain('#c9ccd1', 0.3, 0.9), x, 0.45, 2.6, [0.04, 0, 0.05]);
    P.add(cyl(0.045, 0.045, 0.006, 14), iron(kit), x, 0.0, 2.6);
  }
  P.add(cyl(0.04, 0.05, 1.7, 12), T, -1.45, 0.7, 3.25);
  [['3.0 km', 0.35, 1.38], ['1.910 m', -0.3, 1.14]].forEach(([t, ry, y]) => sign(kit, g, t as string, -1.45, y as number, 3.25, ry as number));
  P.add(rb(0.16, 0.07, 0.16, 0.03), snowM(kit), -1.45, 1.57, 3.25);
  // Trineo de rescate
  for (const s of [-1, 1]) {
    P.add(rb(0.035, 0.035, 1.25, 0.01), T, 2.9 + s * 0.2, 0.0, 3.2);
    P.add(new THREE.TorusGeometry(0.16, 0.017, 8, 16, Math.PI / 2), T, 2.9 + s * 0.2, 0.16, 3.83, [0, -Math.PI / 2, Math.PI]);
    for (const z of [2.85, 3.5]) P.add(cyl(0.012, 0.012, 0.16, 8), T, 2.9 + s * 0.2, 0.09, z);
  }
  for (let i = 0; i < 4; i++) P.add(rb(0.09, 0.02, 1.1, 0.005), planks(kit), 2.75 + i * 0.1, 0.18, 3.18);
  P.add(rb(0.34, 0.2, 0.62, 0.08, 3), kit.fabric('#c8502a'), 2.9, 0.29, 3.15);
  g.add(P.build('refugio'));

  // Desde dentro
  const I = new Parts();
  I.add(face(X1 + 1.8, 3.75), planks(kit), (X1 - 1.8) / 2, H + 0.02, 0, [Math.PI / 2, 0, 0]);
  I.add(face(X1 + 1.8, H), planks(kit), (X1 - 1.8) / 2, H / 2, 1.86, [0, Math.PI, 0]);
  I.add(face(3.7, H), planks(kit), X1 - 0.02, H / 2, 0, [0, -Math.PI / 2, 0]);
  const day = ctx.sky.elev > 0;
  const lights: LightSpec[] = [
    bulb('#ff9a4a', 9, [2.75, 0.75, -0.7], 4.6, { around: true, shadow: true }),
    bulb('#ffcf8a', 5, [2.6, 1.1, 1.0], 4, { around: true }),
    bulb('#ffc98a', 11, [0.3, 2.0, 0.1], 6),
    // El cielo de fuera, frío
    spot(day ? '#dfeaff' : '#8fa8dc', day ? 210 : 85, [-5, 7, 9], [1, -0.5, 1.5], 44, 0.9, { around: true }),
  ];
  return {
    shell,
    extra,
    around: g,
    inside: I.build('paredes-dentro'),
    door: { x: 0, z: 1.8, nx: 0, nz: -1, leaf: false },
    sounds: { door: [0.15, 1.2, 2.2], window: win ? [win.u, win.y0 + win.h / 2, ZI] : [-3, 1.5, 0], stove: [2.75, 0.5, -1.2] },
    win: win ? { c: [win.u, win.y0 + win.h / 2, ZI], n: [0, 0, 1], w: win.w, h: win.h } : undefined,
    plate: [px, PLATE_Y],
    tape: -1.83,
    lamp: spot('#ffdcb0', chalet(ctx) ? 130 : 105, [1.6, 5.6, 4.6], [1.2, 0, -0.2], 44, 0.85, { shadow: true }),
    lights,
    env: 0.36,
    view: { theta: 24, phi: 60, r: 10.2, target: [1.25, 0.35, 0.5], fit: 4.2 },
    bounds: [S.x0, S.x1, -0.75, S.z0, S.z1],
    fall: { kind: 'snow', dry: [-2.2, X1 + 0.45, -2.2, 2.0] },
  };
}

/** Mapa de la zona, con curvas de nivel. */
function topo() {
  return canvasTex(512, 364, (c) => {
    c.fillStyle = '#eee6cf';
    c.fillRect(0, 0, 512, 364);
    for (const [x, y, n] of [[170, 150, 8], [370, 230, 7], [330, 70, 4]])
      for (let i = 1; i <= n; i++) {
        c.strokeStyle = i % 4 ? 'rgba(150,95,50,0.5)' : 'rgba(150,95,50,0.95)';
        c.lineWidth = i % 4 ? 1.2 : 2.2;
        c.beginPath();
        for (let a = 0; a <= 64; a++) {
          const t = (a / 64) * Math.PI * 2;
          const r = i * 17 * (1 + 0.18 * Math.sin(t * 3 + x) + 0.1 * Math.sin(t * 5 + y));
          c.lineTo(x + Math.cos(t) * r * 1.2, y + Math.sin(t) * r * 0.85);
        }
        c.stroke();
      }
    c.strokeStyle = '#3f79b0';
    c.lineWidth = 3;
    c.beginPath();
    c.moveTo(0, 300);
    c.bezierCurveTo(140, 240, 260, 330, 512, 300);
    c.stroke();
    c.setLineDash([9, 7]);
    c.strokeStyle = '#c0302a';
    c.beginPath();
    c.moveTo(60, 340);
    c.bezierCurveTo(120, 220, 250, 250, 300, 150);
    c.stroke();
    c.setLineDash([]);
    c.fillStyle = '#c0302a';
    c.fillRect(293, 142, 14, 14);
  });
}

/** Flecha de madera con su texto. */
function sign(kit: Kit, g: THREE.Group, text: string, x: number, y: number, z: number, ry: number) {
  const s = new THREE.Shape();
  s.moveTo(-0.36, -0.08);
  s.lineTo(0.28, -0.08);
  s.lineTo(0.4, 0);
  s.lineTo(0.28, 0.08);
  s.lineTo(-0.36, 0.08);
  const o = new THREE.Group();
  o.add(new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth: 0.025, bevelEnabled: false }), planks(kit)));
  const t = canvasTex(256, 64, (c) => {
    c.fillStyle = '#c99a62';
    c.fillRect(0, 0, 256, 64);
    c.fillStyle = '#2c1c10';
    c.font = 'bold 44px Georgia, serif';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText(text, 128, 34);
  });
  const p = new THREE.Mesh(new THREE.PlaneGeometry(0.56, 0.13), new THREE.MeshStandardMaterial({ map: t, roughness: 0.9 }));
  p.position.set(-0.03, 0, 0.0265);
  o.add(p);
  o.position.set(x, y, z + 0.03);
  o.rotation.y = ry;
  g.add(o);
}

export const maker: PlaceMaker = {
  era: 'rustic',
  view: 'snow',
  tex: ['oldplanks'],
  floor: () => ({ key: 'woodFloor', color: '#b98d62', rough: 0.75 }),
  make,
  prop(c, p) {
    if (p.p === 'shelf' && inFront(p)) return lowBooks(c.kit, p.w, p.d, c.kit.wood());
    if (p.p === 'table') {
      const { kit } = c;
      const P = new Parts();
      P.add(rb(p.w, 0.05, p.d, 0.012), planks(kit), 0, 0.73, 0);
      for (const s of [-1, 1]) for (const t of [-1, 1]) P.add(rb(0.07, 0.72, 0.07, 0.012), logM(kit), s * (p.w / 2 - 0.1), 0.355, t * (p.d / 2 - 0.1), undefined, true);
      // Un taburete de tronco, el quinqué y el cuaderno del refugio
      P.add(cyl(0.17, 0.18, 0.42, 18), logM(kit), 0.1, 0.21, p.d / 2 + 0.22);
      P.add(cyl(0.16, 0.16, 0.004, 18), cutM(kit), 0.1, 0.422, p.d / 2 + 0.22);
      P.add(rb(0.24, 0.025, 0.32, 0.005), kit.leather('#6a3a24'), -0.12, 0.768, 0.05, [0, 0.2, 0]);
      P.add(lathe([[0.06, 0], [0.065, 0.02], [0.05, 0.07], [0.02, 0.09]], 18), kit.metal(), 0.35, 0.755, -0.08);
      P.add(lathe([[0.022, 0], [0.04, 0.05], [0.026, 0.12], [0.022, 0.19]], 18), glow(kit, '#ffd694', 1.2), 0.35, 0.845, -0.08);
      return { g: P.build('mesa'), shadows: [...under(p.w, p.d, 0.5), { x: 0.1, z: p.d / 2 + 0.22, w: 0.36, d: 0.36, a: 0.55, blur: 0.05, round: true }] };
    }
    return null;
  },
  extras(c, put) {
    const r = () => ({ g: new THREE.Group().add(rug(c.kit, 1.5, 1.0)) as THREE.Group, shadows: [] });
    for (const [x, z] of [[0.6, 0.8], [0, 0.7], [0.7, 0.1], [-0.5, 0.9]]) if (put({ x, z, rot: 0 }, 1.5, 1.0, 0.02, r)) break;
    for (const [x, z, rot] of [[-1.42, -1.42, 0.6], [1.45, -1.42, -0.3], [-1.42, 1.45, 1.2], [1.45, 1.45, 2.4]]) if (put({ x, z, rot }, 0.45, 0.4, 0.8, () => ({ g: backpack(c.kit, '#4f6a8a'), shadows: under(0.4, 0.3, 0.6) }))) break;
    if (chalet(c)) for (const [x, z] of [[1.5, -1.42], [-1.42, 1.5]]) if (put({ x, z, rot: 0 }, 0.4, 0.4, 1.7, () => floorLamp(c.kit))) break;
  },
};
