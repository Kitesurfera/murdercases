// La casa del sospechoso en 3D (fase 87): salón y dormitorio a oscuras, con la luna (o la tormenta) en la ventana y seis
// sitios que se abren de verdad: el abrigo del perchero, los libros, un cajón del escritorio, el aparador, debajo de la
// cama y el armario. Los muebles, los colores y los cuadros cambian con la semilla de cada casa y con la época del caso.
import * as THREE from 'three';
import { HOME, HOME_START, OPENS, PIECES, type Piece, type PieceId, homeGround, homeSpots, placed, roomAt } from '../../game/homePlan';
import type { HomeSpot } from '../../game/home';
import { rng } from '../../game/rng';
import type { Ambience, HomeTask } from '../../game/types';
import { type RoomSky, type RoomSound, buildDoor, buildWindow } from '../diorama';
import type { Era } from '../era';
import { evidenceModel } from '../evidence3d';
import { type Built, Kit, Parts, bx, curtain, cyl, floorLamp, furniture, lathe, mix, nightstand, picture, rb, rug, wallClock, wallpaper } from '../furniture';
import { shade } from '../places/common';
import { skyOf } from '../sky';
import { soundPlan } from '../soundPlan';
import type { TexImages } from '../textures';
import type { WalkSet, WalkSpot } from '../walk/spots';

export interface HomeIn {
  task: Pick<HomeTask, 'seed' | 'spots'>;
  era: Era;
  ambience?: Ambience;
  tex: TexImages;
  /** El retrato de quien vive aquí, para el marco del aparador. */
  photo?: HTMLImageElement | null;
}

const ACCENTS = ['#7a2f2a', '#2f4a63', '#4b5d3a', '#8a6a2e', '#5a3f5e', '#2f5d5a', '#8c4a2f'];
const WALLS: Record<Era, string[]> = {
  old: ['#b9a184', '#9fae9a', '#b28f86', '#a9a48f'],
  '80s': ['#cbb48c', '#c3a68a', '#b7b89a', '#d0bfa2'],
  rustic: ['#d5c8b0', '#cabfa9', '#d8ccb8'],
  modern: ['#d6d3cb', '#c2cad0', '#cfc6ba', '#bfc7bb'],
};
const COATS = ['#2b2f38', '#4a3527', '#3b4236', '#5a2a2a', '#6b5b45'];
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

/** Un cajón: el frente, con su tirador, y la caja abierta por arriba. */
function drawer(kit: Kit, w: number, h: number, d: number): THREE.Group {
  const P = new Parts();
  const wood = kit.wood();
  const in_ = kit.plain('#b89a72', 0.85);
  P.add(rb(w, h, 0.022, 0.004), wood, 0, 0, 0);
  const hb = h * 0.62;
  for (const s of [-1, 1]) P.add(bx(0.012, hb, d), in_, s * (w / 2 - 0.02), -h / 2 + hb / 2 + 0.012, -d / 2);
  P.add(bx(w - 0.04, 0.008, d), in_, 0, -h / 2 + 0.016, -d / 2);
  P.add(bx(w - 0.04, hb, 0.012), in_, 0, -h / 2 + hb / 2 + 0.012, -d);
  if (kit.era === 'modern' || kit.era === '80s') P.add(cyl(0.006, 0.006, Math.min(0.16, w * 0.4), 8), kit.metal(), 0, 0.01, 0.026, [0, 0, Math.PI / 2]);
  else P.add(new THREE.SphereGeometry(0.014, 14, 10), kit.metal(), 0, 0, 0.022);
  return P.build('cajon');
}

/** Un regalo envuelto con su lazo y su tarjeta. */
function gift(kit: Kit): THREE.Group {
  const P = new Parts();
  const paper = kit.plain(mix(kit.accent, '#3f6f9a', 0.5), 0.45);
  const ribbon = kit.plain('#d9b24a', 0.35, 0.2);
  P.add(rb(0.17, 0.1, 0.13, 0.004), paper, 0, 0.05, 0);
  P.add(bx(0.022, 0.103, 0.133), ribbon, 0, 0.0505, 0);
  P.add(bx(0.173, 0.103, 0.022), ribbon, 0, 0.0505, 0);
  for (const s of [-1, 1]) P.add(new THREE.TorusGeometry(0.022, 0.006, 8, 20), ribbon, s * 0.02, 0.118, 0, [0.5, 0, s * 0.7]);
  P.add(bx(0.055, 0.002, 0.038), kit.plain('#f6f1e4', 0.9), 0.05, 0.103, 0.035, [0, 0.35, 0]);
  const g = P.build('regalo');
  g.userData.size = V(0.17, 0.14, 0.13);
  return g;
}

/** Aparador bajo con dos cajones y dos puertas. El cajón de la izquierda se abre. */
function sideboard(kit: Kit, w: number, d: number, h = 0.84): { g: THREE.Group; drawer: THREE.Group } {
  const P = new Parts();
  const wood = kit.wood();
  P.add(rb(w + 0.04, 0.035, d + 0.03, 0.008), wood, 0, h - 0.0175, 0.005);
  P.add(bx(w, 0.5, d - 0.03), wood, 0, 0.32, -0.012);
  // Alrededor de los cajones, hueco
  for (const x of [-w / 2 + 0.012, 0, w / 2 - 0.012]) P.add(bx(0.024, 0.26, d - 0.03), wood, x, 0.69, -0.012, undefined, true);
  P.add(bx(w, 0.26, 0.012), wood, 0, 0.69, -d / 2 + 0.006);
  for (const [lx, lz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) P.add(cyl(0.022, 0.016, 0.08, 10), wood, lx * (w / 2 - 0.08), 0.04, lz * (d / 2 - 0.07), undefined, true);
  for (const s of [-1, 1]) {
    P.add(rb(w / 2 - 0.03, 0.46, 0.022, 0.005), wood, (s * w) / 4, 0.32, d / 2 - 0.018);
    if (kit.era !== 'modern') P.add(rb(w / 2 - 0.16, 0.33, 0.012, 0.005), kit.darkWood(), (s * w) / 4, 0.32, d / 2 - 0.006);
    P.add(new THREE.SphereGeometry(0.013, 12, 8), kit.metal(), s * 0.06, 0.36, d / 2 + 0.006);
  }
  const g = P.build('aparador');
  const right = drawer(kit, w / 2 - 0.03, 0.17, d - 0.08);
  right.position.set(w / 4, 0.695, d / 2 - 0.018);
  const left = drawer(kit, w / 2 - 0.03, 0.17, d - 0.08);
  left.position.set(-w / 4, 0.695, d / 2 - 0.018);
  g.add(right, left);
  return { g, drawer: left };
}

/** Armario de dos puertas, con ropa colgada y una balda abajo. */
function wardrobe(kit: Kit, w: number, d: number, r: () => number): { g: THREE.Group; doors: [THREE.Group, THREE.Group] } {
  const P = new Parts();
  const wood = kit.wood();
  const dark = kit.darkWood();
  const H = 2.05;
  const t = 0.028;
  for (const s of [-1, 1]) P.add(bx(t, H - 0.06, d), wood, s * (w / 2 - t / 2), H / 2 + 0.03, 0, undefined, true);
  P.add(bx(w, t, d), wood, 0, H - t / 2, 0);
  P.add(bx(w - 2 * t, H - 0.1, 0.012), dark, 0, H / 2 + 0.03, -d / 2 + 0.008);
  P.add(rb(w + 0.02, 0.09, d + 0.01, 0.008), dark, 0, 0.045, 0);
  if (kit.era !== 'modern') P.add(rb(w + 0.1, 0.07, d + 0.06, 0.018), dark, 0, H + 0.03, 0.01);
  // Balda de los zapatos y altillo
  P.add(bx(w - 2 * t, 0.022, d - 0.04), wood, 0, 0.33, 0);
  P.add(bx(w - 2 * t, 0.022, d - 0.04), wood, 0, 1.76, 0);
  P.add(cyl(0.013, 0.013, w - 2 * t, 12), kit.metal(), 0, 1.68, 0, [0, 0, Math.PI / 2]);
  // Ropa: trajes, camisas y un par de abrigos, vistos de canto
  const colors = ['#23262d', '#e8e4da', '#5d6d7e', '#4a3b30', '#8d2f2b', '#c9b48f', '#39463b', '#cfd6dc', mix(kit.accent, '#2a2a2a', 0.3)];
  let x = -w / 2 + 0.1;
  let i = 0;
  while (x < w / 2 - 0.1) {
    const thick = 0.045 + r() * 0.035;
    // En medio queda un hueco: por ahí se ve lo de la balda
    if (Math.abs(x) > 0.2) {
      const c = kit.fabric(colors[Math.floor(r() * colors.length)]);
      const len = 0.72 + r() * 0.42;
      const g = new THREE.CylinderGeometry(0.13, 0.21, len, 14, 1).scale(thick / 0.36, 1, 1);
      P.add(g, c, x, 1.6 - len / 2, 0.0, [0, (r() - 0.5) * 0.12, (r() - 0.5) * 0.03]);
      P.add(new THREE.SphereGeometry(0.13, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2).scale(thick / 0.36, 0.45, 1), c, x, 1.6, 0);
      P.add(cyl(0.0025, 0.0025, 0.07, 6), kit.metal(), x, 1.665, 0);
    }
    x += thick + 0.02 + r() * 0.025;
    i++;
  }
  // Mantas dobladas arriba y dos pares de zapatos abajo
  for (let k = 0; k < 3; k++) P.add(rb(0.5, 0.075, 0.38, 0.03, 2), kit.fabric(colors[(k * 3 + i) % colors.length]), -0.42, 1.81 + k * 0.077, 0.02, [0, (r() - 0.5) * 0.06, 0]);
  for (const sx of [-0.55, 0.5]) for (const s of [-1, 1]) P.add(rb(0.09, 0.075, 0.27, 0.035, 3), kit.leather('#6b4a34'), sx + s * 0.055, 0.13, 0.05, [0, s * 0.05, 0]);
  const g = P.build('armario');
  const doors = [-1, 1].map((s) => {
    const D = new Parts();
    const dw = w / 2 - 0.004;
    D.add(rb(dw, H - 0.12, 0.024, 0.004), wood, (-s * dw) / 2, 0, 0.012);
    if (kit.era !== 'modern') for (const [y, hh] of [[-0.5, 0.78], [0.44, 0.9]]) D.add(rb(dw - 0.18, hh, 0.012, 0.005), dark, (-s * dw) / 2, y, 0.026);
    D.add(cyl(0.007, 0.007, 0.16, 10), kit.metal(), -s * (dw - 0.05), 0.02, 0.045);
    for (const y of [-0.05, 0.09]) D.add(cyl(0.006, 0.006, 0.03, 8), kit.metal(), -s * (dw - 0.05), y, 0.032, [Math.PI / 2, 0, 0]);
    const leaf = D.build('puerta-armario');
    leaf.position.set((s * w) / 2, H / 2 + 0.05, d / 2);
    g.add(leaf);
    return leaf;
  }) as [THREE.Group, THREE.Group];
  return { g, doors };
}

/** Perchero de pared: un abrigo que se aparta, una bufanda y un paraguas. */
function coatRack(kit: Kit, r: () => number): { g: THREE.Group; coat: THREE.Group } {
  const P = new Parts();
  const wood = kit.wood();
  const metal = kit.metal();
  P.add(rb(0.95, 0.12, 0.024, 0.006), wood, 0, 1.72, -0.12);
  for (let i = 0; i < 4; i++) {
    const x = -0.36 + i * 0.24;
    P.add(cyl(0.008, 0.008, 0.07, 10), metal, x, 1.71, -0.075, [Math.PI / 2, 0, 0]);
    P.add(new THREE.SphereGeometry(0.016, 12, 8), metal, x, 1.71, -0.038);
  }
  // Bufanda
  const scarf = kit.fabric(mix(kit.accent, '#c9a34a', 0.35));
  for (const [dx, l] of [[-0.035, 0.72], [0.035, 0.6]]) P.add(rb(0.075, l, 0.022, 0.01, 2), scarf, -0.36 + dx, 1.7 - l / 2, -0.055 + dx * 0.3, [0, 0, dx * 0.6]);
  // Paraguas en su sitio
  P.add(lathe([[0, 0], [0.012, 0.02], [0.034, 0.3], [0.026, 0.62], [0.008, 0.66], [0, 0.66]], 14), kit.plain('#1b1d22', 0.6), -0.12, 1.02, -0.06);
  P.add(new THREE.TorusGeometry(0.032, 0.007, 8, 18, Math.PI), wood, -0.12, 1.7, -0.06, [0, Math.PI / 2, Math.PI]);
  // Zapatos y felpudo debajo
  for (const s of [-1, 1]) P.add(rb(0.09, 0.075, 0.27, 0.035, 3), kit.leather('#4b3226'), -0.3 + s * 0.055, 0.04, 0, [0, s * 0.08, 0]);
  const g = P.build('perchero');
  const C = new Parts();
  const cloth = kit.fabric(COATS[Math.floor(r() * COATS.length)]);
  // Cuerpo del abrigo: hombros caídos, algo de vuelo y las mangas
  const pr = new THREE.SplineCurve([[0.03, 0], [0.1, -0.02], [0.185, -0.075], [0.2, -0.2], [0.195, -0.45], [0.205, -0.7], [0.235, -1.02]].map(([a, b]) => new THREE.Vector2(a, b))).getPoints(28);
  const body = new THREE.LatheGeometry(pr, 40);
  const bp = body.attributes.position;
  // Pliegues que se abren hacia abajo
  for (let i = 0; i < bp.count; i++) {
    const [bxx, by, bz] = [bp.getX(i), bp.getY(i), bp.getZ(i)];
    const f = 1 + Math.sin(Math.atan2(bz, bxx) * 9) * 0.05 * Math.max(0, -by - 0.35);
    bp.setXYZ(i, bxx * f, by, bz * f * 0.42);
  }
  // El perfil baja, así que las caras salen vueltas hacia dentro: se les da la vuelta para que la luz les dé por fuera
  const ix = body.index!;
  for (let i = 0; i < ix.count; i += 3) {
    const a = ix.getX(i);
    ix.setX(i, ix.getX(i + 1));
    ix.setX(i + 1, a);
  }
  body.computeVertexNormals();
  cloth.side = THREE.DoubleSide;
  C.add(body, cloth, 0, 0, 0);
  for (const s of [-1, 1]) {
    const arm = new THREE.CatmullRomCurve3([[0.12, -0.07, 0], [0.19, -0.12, 0.004], [0.222, -0.26, 0.01], [0.232, -0.45, 0.02], [0.225, -0.68, 0.045]].map(([a, b, d]) => new THREE.Vector3(s * a, b, d)));
    C.add(new THREE.TubeGeometry(arm, 26, 0.05, 14), cloth, 0, 0, 0);
    C.add(cyl(0.054, 0.052, 0.07, 14), cloth, s * 0.226, -0.655, 0.042, [-0.12, 0, 0]);
  }
  C.add(rb(0.13, 0.1, 0.05, 0.02, 2), cloth, 0, -0.035, 0.05, [0.5, 0, 0]);
  for (let k = 0; k < 4; k++) C.add(cyl(0.011, 0.011, 0.006, 12), kit.plain('#1a1512', 0.4), 0.025, -0.24 - k * 0.15, 0.087 + k * 0.004, [Math.PI / 2, 0, 0]);
  const coat = C.build('abrigo');
  coat.position.set(0.16, 1.69, 0.03);
  g.add(coat);
  return { g, coat };
}

/** Cómoda del dormitorio, con espejo. */
function chest(kit: Kit, w: number, d: number): THREE.Group {
  const P = new Parts();
  const wood = kit.wood();
  P.add(rb(w + 0.04, 0.03, d + 0.03, 0.008), wood, 0, 0.865, 0.005);
  P.add(bx(w, 0.78, d - 0.02), wood, 0, 0.46, -0.01);
  for (let i = 0; i < 4; i++) {
    P.add(rb(w - 0.04, 0.17, 0.022, 0.004), wood, 0, 0.17 + i * 0.19, d / 2 - 0.012);
    for (const s of [-1, 1]) P.add(new THREE.SphereGeometry(0.013, 12, 8), kit.metal(), s * w * 0.27, 0.17 + i * 0.19, d / 2 + 0.008);
  }
  for (const [lx, lz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) P.add(bx(0.05, 0.07, 0.05), wood, lx * (w / 2 - 0.05), 0.035, lz * (d / 2 - 0.05), undefined, true);
  return P.build('comoda');
}

/** Una planta en su maceta: hojas largas que se doblan. */
function plant(kit: Kit, r: () => number): THREE.Group {
  const P = new Parts();
  P.add(lathe([[0, 0], [0.11, 0], [0.15, 0.24], [0.16, 0.26], [0.14, 0.26], [0.13, 0.22], [0, 0.22]], 22), kit.plain('#a4593a', 0.85), 0, 0, 0);
  const leaf = kit.mat('hoja', () => new THREE.MeshStandardMaterial({ color: '#3c6b3a', roughness: 0.55, side: THREE.DoubleSide }));
  for (let i = 0; i < 16; i++) {
    const L = 0.45 + r() * 0.4;
    const g = new THREE.PlaneGeometry(0.075, L, 2, 8);
    const p = g.attributes.position;
    for (let k = 0; k < p.count; k++) {
      const u = (p.getY(k) + L / 2) / L;
      p.setXYZ(k, p.getX(k) * Math.sin(Math.PI * Math.min(0.97, 0.12 + u * 0.88)), u * L * (1 - 0.35 * u), u * u * L * 0.55 + Math.abs(p.getX(k)) * 0.4);
    }
    g.computeVertexNormals();
    P.add(g, leaf, 0, 0.22, 0, [0, (i / 16) * Math.PI * 2 + r() * 0.3, 0]);
  }
  return P.build('planta');
}

/** Libros que sobresalen un poco en el estante: detrás hay algo. */
function books(kit: Kit): THREE.Group {
  const P = new Parts();
  const cols = ['#6b1e24', '#1f3350', '#2f4a32'];
  cols.forEach((c, i) => {
    const h = 0.27 - i * 0.012;
    P.add(rb(0.036, h, 0.19, 0.004), kit.plain(c, 0.6), -0.04 + i * 0.039, h / 2, 0);
    for (const y of [0.05, h - 0.05]) P.add(bx(0.037, 0.006, 0.191), kit.plain('#caa14a', 0.4, 0.6), -0.04 + i * 0.039, y, 0.0006);
  });
  return P.build('libros');
}

/** Un marco de pie con la foto de quien vive aquí (dibujada, como en su ficha). */
function frame(kit: Kit, photo: HTMLImageElement | null | undefined): THREE.Group {
  const g = new THREE.Group();
  const P = new Parts();
  P.add(rb(0.19, 0.245, 0.016, 0.005), kit.era === 'modern' ? kit.plain('#202226', 0.4) : kit.metal(), 0, 0.122, 0);
  P.add(bx(0.03, 0.2, 0.008), kit.darkWood(), 0, 0.09, -0.05, [0.5, 0, 0]);
  g.add(P.build());
  let map: THREE.Texture | null = null;
  if (photo) {
    map = new THREE.Texture(photo);
    map.colorSpace = THREE.SRGBColorSpace;
    map.needsUpdate = true;
  }
  const m = new THREE.Mesh(new THREE.PlaneGeometry(0.155, 0.17 * 1.2), new THREE.MeshStandardMaterial({ color: map ? '#ffffff' : '#9a8a72', ...(map ? { map } : {}), roughness: 0.35 }));
  m.position.set(0, 0.122, 0.009);
  g.add(m);
  g.rotation.x = -0.14;
  return g;
}

export function buildHome(o: HomeIn): { root: THREE.Group; setup: () => WalkSet } {
  const R = rng(o.task.seed);
  const r = R.next;
  const era = o.era;
  const accent = ACCENTS[R.int(ACCENTS.length)];
  const kit = new Kit(era, accent, o.tex, r);
  const root = new THREE.Group();
  root.name = 'escena';
  const { x0, x1, z0, z1, h: H, wall: wx, thick: T, gap } = HOME;
  const put = (id: PieceId, g: THREE.Object3D, sh: Built['shadows'] = []) => {
    const p: Piece = PIECES[id];
    g.position.set(p.x, 0, p.z);
    g.rotation.y = p.rot;
    root.add(g);
    for (const s of sh) {
      const q = placed(p, s.x, s.z);
      shade(root, q.x, q.z, s.w + s.blur, s.d + s.blur, p.rot, s.a * 0.9);
    }
    return g;
  };

  // ——— La casa: suelo, paredes, techo, tabique con su hueco ———
  const S = new Parts();
  const wallC = WALLS[era][R.int(WALLS[era].length)];
  const roomC = WALLS[era][R.int(WALLS[era].length)];
  const paper = (c: string) => {
    if (era === 'modern' || era === 'rustic') return kit.textured(`home:yeso:${c}`, 'plaster', c, { roughness: 0.94 });
    return kit.mat(`home:papel:${c}`, () => {
      const map = wallpaper(kit);
      map.wrapS = map.wrapT = THREE.RepeatWrapping;
      const m = new THREE.MeshStandardMaterial({ map, color: c, roughness: 0.92 });
      m.userData.tile = 0.55;
      return m;
    });
  };
  const wm = paper(wallC);
  const bm = paper(roomC);
  const floorM = era === 'rustic' ? kit.textured('home:suelo', 'woodFloor', '#a3825c', { roughness: 0.7 }) : era === '80s' ? kit.textured('home:suelo', 'parquet', '#a77c50', { roughness: 0.5 }) : kit.textured('home:suelo', 'parquet', era === 'old' ? '#8a6040' : '#b8976c', { roughness: 0.45 });
  S.add(bx(x1 - x0 + 0.3, 0.02, z1 - z0 + 0.3), floorM, 0, -0.01, 0);
  S.add(bx(x1 - x0 + 0.3, 0.02, z1 - z0 + 0.3), kit.plain('#d9d3c6', 0.95), 0, H + 0.01, 0);
  // Pared del fondo, con el hueco de la ventana sobre el escritorio
  const W = 1.2;
  const wcx = PIECES.desk.x;
  const [wy0, wy1] = [0.95, 2.25];
  const back = (a: number, b: number, ya: number, yb: number, m: THREE.Material) => S.add(bx(b - a, yb - ya, 0.12), m, (a + b) / 2, (ya + yb) / 2, z0 - 0.06);
  back(x0, wcx - W / 2, 0, H, wm);
  back(wcx + W / 2, wx, 0, H, wm);
  back(wcx - W / 2, wcx + W / 2, 0, wy0, wm);
  back(wcx - W / 2, wcx + W / 2, wy1, H, wm);
  back(wx, x1, 0, H, bm);
  // Delante, a los lados
  S.add(bx(wx - x0, H, 0.12), wm, (x0 + wx) / 2, H / 2, z1 + 0.06);
  S.add(bx(x1 - wx, H, 0.12), bm, (x1 + wx) / 2, H / 2, z1 + 0.06);
  S.add(bx(0.12, H, z1 - z0), wm, x0 - 0.06, H / 2, 0);
  S.add(bx(0.12, H, z1 - z0), bm, x1 + 0.06, H / 2, 0);
  // El tabique: cada cara, del color de su habitación
  const DH = 2.06;
  const part = (a: number, b: number, ya: number, yb: number) => {
    S.add(bx(T / 2, yb - ya, b - a), wm, wx - T / 4, (ya + yb) / 2, (a + b) / 2);
    S.add(bx(T / 2, yb - ya, b - a), bm, wx + T / 4, (ya + yb) / 2, (a + b) / 2);
  };
  part(z0, gap[0], 0, H);
  part(gap[1], z1, 0, H);
  part(gap[0], gap[1], DH, H);
  const trim = era === 'modern' ? kit.plain('#f1efe9', 0.45) : kit.darkWood();
  for (const s of [-1, 1]) {
    const x = wx + s * (T / 2 + 0.008);
    for (const z of [gap[0] - 0.035, gap[1] + 0.035]) S.add(bx(0.018, DH + 0.07, 0.07), trim, x, (DH + 0.07) / 2, z);
    S.add(bx(0.018, 0.07, gap[1] - gap[0] + 0.14), trim, x, DH + 0.035, (gap[0] + gap[1]) / 2);
  }
  for (const z of gap) S.add(bx(T + 0.02, DH, 0.012), trim, wx, DH / 2, z);
  S.add(bx(T + 0.02, 0.012, gap[1] - gap[0]), trim, wx, DH, (gap[0] + gap[1]) / 2);
  // Rodapié y moldura del techo
  const base = (a: number, b: number, z: number) => S.add(rb(b - a, 0.1, 0.018, 0.004), trim, (a + b) / 2, 0.05, z);
  base(x0, wx, z0 + 0.009);
  base(wx, x1, z0 + 0.009);
  base(x0, HOME.door - 0.48, z1 - 0.009);
  base(HOME.door + 0.48, wx, z1 - 0.009);
  base(wx, x1, z1 - 0.009);
  for (const x of [x0 + 0.009, x1 - 0.009]) S.add(rb(0.018, 0.1, z1 - z0, 0.004), trim, x, 0.05, 0);
  for (const [a, b] of [[z0, gap[0] - 0.07], [gap[1] + 0.07, z1]]) for (const s of [-1, 1]) S.add(rb(0.016, 0.1, b - a, 0.004), trim, wx + s * (T / 2 + 0.008), 0.05, (a + b) / 2);
  if (era === 'old' || era === '80s') for (const z of [z0 + 0.03, z1 - 0.03]) S.add(rb(x1 - x0, 0.07, 0.06, 0.02), kit.plain('#e3dccd', 0.9), 0, H - 0.035, z);
  if (era === 'rustic') for (let i = 0; i < 7; i++) S.add(rb(0.16, 0.18, z1 - z0, 0.015), kit.darkWood(), x0 + 0.5 + i * 1.03, H - 0.09, 0, undefined, true);
  root.add(S.build('casa'));

  // ——— La puerta de la calle, a la espalda, y las ventanas ———
  const door = buildDoor(kit);
  door.position.set(HOME.door, 0, z1 - 0.001);
  door.rotation.y = Math.PI;
  root.add(door);
  const rain = o.ambience === 'rain';
  // Siempre con una buena luna (o con tormenta)
  const sky = skyOf({ min: 22 * 60 + 40, view: era === 'rustic' ? 'country' : 'city' }, rain ? 'rain' : 'night', o.task.seed * 8 + 3 + (o.task.seed % 3));
  const win = buildWindow(kit, true, era, W, sky, o.task.seed);
  win.position.set(wcx, 0, z0);
  root.add(win);
  const win2 = buildWindow(kit, true, era, 0.95, sky, o.task.seed + 5);
  win2.position.set(x1, 0, PIECES.chest.z);
  win2.rotation.y = -Math.PI / 2;
  root.add(win2);
  const rs: RoomSky = { light: { ...sky.light, az: -14, elev: Math.max(34, sky.light.elev) }, win: { c: [wcx, (wy0 + wy1) / 2, z0], n: [0, 0, 1], w: W, h: wy1 - wy0 }, day: false, rain, snow: false };
  root.userData.sky = rs;
  // La luz de la calle que entra en el dormitorio
  const street = new THREE.PointLight(rain ? '#8fa3c4' : '#9db4e0', 0.55, 3.6, 1.6);
  street.position.set(x1 - 0.5, 1.7, PIECES.chest.z);
  root.add(street);

  // ——— Los muebles ———
  const P = PIECES;
  const seat = furniture(kit, 'sofa', P.sofa.w, P.sofa.d);
  put('sofa', seat.g, seat.shadows);
  const dk = furniture(kit, 'desk', P.desk.w, P.desk.d);
  put('desk', dk.g, dk.shadows);
  const sh = furniture(kit, 'shelf', P.shelf.w, P.shelf.d);
  put('shelf', sh.g, sh.shadows);
  const bd = furniture(kit, 'bed', P.bed.w, P.bed.d);
  put('bed', bd.g, bd.shadows);
  const ns = nightstand(kit);
  put('night', ns.g, ns.shadows);
  const fl = floorLamp(kit);
  put('lamp', fl.g, fl.shadows);
  // A oscuras: las pantallas no dan luz
  root.traverse((x) => {
    const m = (x as THREE.Mesh).material as THREE.MeshStandardMaterial | undefined;
    if (m?.name === 'shade' || m?.name === 'bulb') m.emissiveIntensity = 0;
  });
  // Mesa baja con lo de anoche
  {
    const T = new Parts();
    const { w, d } = P.low;
    T.add(rb(w, 0.035, d, 0.012), kit.wood(), 0, 0.4, 0);
    T.add(bx(w - 0.1, 0.02, d - 0.12), kit.wood(), 0, 0.14, 0);
    for (const [lx, lz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) T.add(cyl(0.02, 0.016, 0.39, 10), kit.wood(), lx * (w / 2 - 0.05), 0.195, lz * (d / 2 - 0.05), undefined, true);
    const low = T.build('mesa-baja');
    const on = (emoji: string, x: number, y: number, z: number, ry: number) => {
      const e = evidenceModel(kit, { emoji, label: '', color: accent } as never, R.int(1e6));
      e.position.set(x, y, z);
      e.rotation.y = ry;
      low.add(e);
    };
    on('☕', 0.08, 0.418, -0.22, 0.6);
    on('📕', -0.06, 0.418, 0.14, 0.3);
    put('low', low, [{ x: 0, z: 0, w, d, a: 0.4, blur: 0.12 }]);
  }
  const side = sideboard(kit, P.sideboard.w, P.sideboard.d);
  put('sideboard', side.g, [{ x: 0, z: 0, w: P.sideboard.w, d: P.sideboard.d, a: 0.6, blur: 0.08 }]);
  const fr = frame(kit, o.photo);
  fr.position.set(-0.42, 0.84, 0.02);
  fr.rotation.y = 0.22;
  side.g.add(fr);
  {
    const D = new Parts();
    // Un jarrón y un cuenco
    D.add(lathe([[0, 0], [0.05, 0], [0.085, 0.09], [0.07, 0.2], [0.03, 0.27], [0.045, 0.31], [0.04, 0.31], [0, 0.26]], 24), kit.plain(mix(accent, '#c9c2b2', 0.35), 0.22, 0.05), 0.5, 0.84, -0.02);
    D.add(lathe([[0, 0], [0.05, 0], [0.12, 0.06], [0.115, 0.06], [0, 0.012]], 24), kit.plain('#8a6b3e', 0.4, 0.3), 0.1, 0.84, 0.02);
    side.g.add(D.build());
  }
  const wr = wardrobe(kit, P.wardrobe.w, P.wardrobe.d, r);
  put('wardrobe', wr.g, [{ x: 0, z: 0, w: P.wardrobe.w, d: P.wardrobe.d, a: 0.65, blur: 0.09 }]);
  const cr = coatRack(kit, r);
  put('coat', cr.g);
  put('chest', chest(kit, P.chest.w, P.chest.d), [{ x: 0, z: 0, w: P.chest.w, d: P.chest.d, a: 0.6, blur: 0.08 }]);

  // ——— Alfombras, cuadros, reloj y planta ———
  const r1 = rug(kit, 1.9, 1.5);
  r1.position.set(-1.45, 0, 0.0);
  root.add(r1);
  const r2 = rug(kit, 1.5, 0.95);
  r2.position.set(2.1, 0, -0.65);
  root.add(r2);
  const hang = (w: number, h: number, x: number, y: number, z: number, ry: number) => {
    const p = picture(kit, w, h);
    p.position.set(x, y, z);
    p.rotation.y = ry;
    root.add(p);
  };
  hang(0.8, 0.55, x0 + 0.02, 1.55, -0.45, Math.PI / 2);
  hang(0.4, 0.52, x0 + 0.02, 1.52, 0.42, Math.PI / 2);
  hang(0.62, 0.46, 2.6, 1.55, z0 + 0.02, 0);
  hang(0.5, 0.66, wx - T / 2 - 0.02, 1.62, -0.75, -Math.PI / 2);
  const clock = wallClock(kit);
  clock.position.set(-0.55, 1.95, z1 - 0.001);
  clock.rotation.y = Math.PI;
  root.add(clock);
  const pl = plant(kit, r);
  pl.position.set(0.28, 0, 2.08);
  root.add(pl);
  // Cortina del hueco, recogida
  const cl = new Parts();
  cl.add(curtain(0.26, 2.0), kit.fabric(mix(accent, '#bdb3a2', 0.5)), 0, 2.05, 0);
  const tie = cl.build('cortina');
  tie.position.set(wx - T / 2 - 0.02, 0, gap[1] + 0.1);
  tie.rotation.y = -Math.PI / 2;
  root.add(tie);

  // ——— Lo que se abre ———
  const ids = o.task.spots.map((s) => s.id);
  const at = new Map(homeSpots(ids).map((s) => [s.id, s]));
  const holders: Record<HomeSpot, { parent: THREE.Object3D; open: (t: number) => void; pos: [number, number, number]; crouch?: number }> = (() => {
    // El cajón del escritorio, delante del de la cajonera
    const dd = drawer(kit, 0.42, 0.188, 0.46);
    dd.position.set(OPENS.desk.at[0], 0.595, P.desk.d / 2 - 0.004);
    dk.g.add(dd);
    const bk = books(kit);
    bk.position.set(-0.12, 1.352, 0.1);
    sh.g.add(bk);
    const under = new THREE.Group();
    under.position.set(-0.15, 0.012, 0.05);
    bd.g.add(under);
    const inside = new THREE.Group();
    wr.g.add(inside);
    const pocket = new THREE.Group();
    cr.g.add(pocket);
    const behind = new THREE.Group();
    sh.g.add(behind);
    return {
      desk: { parent: dd, pos: [0, -0.068, -0.17], open: (t) => (dd.position.z = P.desk.d / 2 - 0.004 + 0.36 * t) },
      sideboard: { parent: side.drawer, pos: [0, -0.06, -0.15], open: (t) => (side.drawer.position.z = P.sideboard.d / 2 - 0.018 + 0.3 * t) },
      wardrobe: {
        parent: inside,
        pos: [0, 0.345, 0.06],
        open: (t) => {
          wr.doors[0].rotation.y = -1.85 * t;
          wr.doors[1].rotation.y = 1.85 * t;
        },
      },
      bed: { parent: under, pos: [0, 0, 0], crouch: 0.85, open: (t) => (under.position.z = 0.05 + 0.72 * t) },
      coat: {
        parent: pocket,
        pos: [0.3, 1.06, 0.02],
        open: (t) => {
          cr.coat.rotation.y = -0.9 * t;
          cr.coat.position.x = 0.16 - 0.2 * t;
          cr.coat.rotation.z = -0.1 * t;
        },
      },
      shelf: {
        parent: behind,
        pos: [-0.06, 1.352, 0.07],
        open: (t) => {
          bk.position.set(-0.12 - 0.24 * t, 1.352, 0.1 + 0.1 * t);
          bk.rotation.set(0, 0.35 * t, 0);
        },
      },
    };
  })();

  const setup = (): WalkSet => {
    const spots = o.task.spots.map((s, i): WalkSpot => {
      const p = at.get(s.id)!;
      const hd = holders[s.id];
      const obj = s.emoji === '🎁' ? gift(kit) : evidenceModel(kit, { emoji: s.emoji, label: s.label } as never, o.task.seed + i);
      const box = new THREE.Box3().setFromObject(obj);
      const dim = box.getSize(V(0, 0, 0));
      const size = Math.max(dim.x, dim.y, dim.z);
      // Que quepa en su sitio: lo grande va atravesado
      const g = new THREE.Group();
      g.add(obj);
      g.position.set(...hd.pos);
      g.visible = false;
      hd.parent.add(g);
      const piece: Piece = PIECES[s.id];
      return {
        id: s.id,
        x: p.x,
        y: p.y,
        z: p.z,
        tent: i + 1,
        uv: false,
        object: g,
        marker: null,
        size,
        front: { x: Math.sin(piece.rot), z: Math.cos(piece.rot) },
        ...(hd.crouch ? { crouch: hd.crouch } : {}),
        within: (q) => roomAt(q.x) === roomAt(p.x),
        open: (t) => {
          hd.open(t);
          g.visible = t > 0.02 && !g.userData.taken;
        },
      };
    });
    root.updateMatrixWorld(true);
    return { g: homeGround(), spots, start: HOME_START };
  };

  const plan = soundPlan({ ambience: rain ? 'rain' : 'night', era, kind: 'room', seed: o.task.seed });
  const sound: RoomSound = { plan, spots: { window: [wcx, 1.6, z0], door: [HOME.door, 1.2, z1], clock: [-0.55, 1.95, z1], stove: [x0, 0.5, 0], room: [0, 1.4, 0] } };
  // En casa de alguien no hay estufa que arda sola
  sound.plan = { ...plan, stove: false, sources: plan.sources.filter((x) => x.id !== 'fire') };
  root.userData.sound = sound;
  return { root, setup };
}
