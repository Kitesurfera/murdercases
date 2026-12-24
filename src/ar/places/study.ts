// Fase 52: el despacho y la biblioteca. Una estancia noble de 7,4 m con friso de madera, cornisa y ventana con cortinas;
// el crimen ocurre en un extremo y, al otro, según el caso: la biblioteca del palacio con su escalera, el salón del
// torneo con las mesas de ajedrez, la dirección del cabaré con su caja fuerte, la del casino con la ruleta o el pazo.
import * as THREE from 'three';
import type { TexKey } from '../textures';
import { bx, canvasTex, cyl, fireTexture, floorLamp, furniture, type Kit, lathe, Parts, picture, rb, rug } from '../furniture';
import { asFloor, JOIN, seamless, type Hole, backBusy, backWindow, bottle, bulb, casement, face, glow, inFront, type LightSpec, lowBooks, marked, photo, type PlaceCtx, type PlaceMaker, type PlaceOut, shade, slot, spot, under, wallRun } from './common';

const H = 2.8;
const ZI = -1.7;
const X1 = 5.6;
const Z1 = 3.0;
const PLATE_Y = 1.45;

interface Look {
  wall: string;
  floor: string;
  cloth: string;
  rug: string;
  /** Lo que hay en la otra mitad. */
  side: 'fire' | 'books' | 'chess' | 'safe' | 'roulette';
  stone?: boolean;
}
const LOOKS: Record<string, Look> = {
  library: { wall: '#4d5a45', floor: '#c9a27c', cloth: '#6e2430', rug: '#7a1f22', side: 'books' },
  mansion: { wall: '#6a3b36', floor: '#b98f6c', cloth: '#3e4a34', rug: '#1d2a4a', side: 'fire' },
  chess: { wall: '#53685f', floor: '#c7a076', cloth: '#a58a55', rug: '#2c3b33', side: 'chess' },
  cabaret: { wall: '#6b2434', floor: '#9c6f50', cloth: '#c99a3e', rug: '#3d2430', side: 'safe' },
  casino: { wall: '#5b2f38', floor: '#a87c5a', cloth: '#a8823a', rug: '#3a1f24', side: 'roulette' },
  pazo: { wall: '#cfc6b2', floor: '#a4835f', cloth: '#5e4634', rug: '#5e4634', side: 'fire', stone: true },
};
const look = (c: PlaceCtx) => LOOKS[c.v] ?? LOOKS.mansion;

export const wood = (kit: Kit) => kit.textured('st:nogal', 'walnut', '#c9a58a', { roughness: 0.42, color: '#5a3826' });
export const brass = (kit: Kit) => kit.plain('#c39a48', 0.28, 1);

/** Damasco tono sobre tono, a la escala de la pared. */
export function damask(kit: Kit, color: string) {
  return kit.mat(`st:damasco:${color}`, () => {
    const map = canvasTex(256, 256, (g) => {
      g.fillStyle = '#ffffff';
      g.fillRect(0, 0, 256, 256);
      // Medallón: una palmeta en su orla de hojas, en tresbolillo
      const leaf = (x: number, y: number, r: number, l: number, w: number) => {
        g.save();
        g.translate(x, y);
        g.rotate(r);
        g.beginPath();
        g.moveTo(0, 0);
        g.bezierCurveTo(w, -l * 0.3, w * 0.7, -l * 0.8, 0, -l);
        g.bezierCurveTo(-w * 0.7, -l * 0.8, -w, -l * 0.3, 0, 0);
        g.fill();
        g.restore();
      };
      for (const [cx, cy] of [[64, 64], [192, 192], [64, 320], [192, -64]]) {
        g.fillStyle = 'rgba(0,0,0,0.11)';
        for (const s of [-1, 1]) {
          for (const [dy, r, l] of [[30, 0.5, 44], [30, 1.15, 40], [30, 1.9, 34], [-6, 0.75, 30]]) leaf(cx, cy + dy, s * r, l, 9);
          g.strokeStyle = 'rgba(0,0,0,0.11)';
          g.lineWidth = 5;
          g.beginPath();
          g.moveTo(cx, cy + 62);
          g.bezierCurveTo(cx + s * 70, cy + 40, cx + s * 52, cy - 34, cx, cy - 60);
          g.stroke();
        }
        leaf(cx, cy + 32, 0, 74, 15);
      }
    });
    map.wrapS = map.wrapT = THREE.RepeatWrapping;
    const m = new THREE.MeshStandardMaterial({ map, color, roughness: 0.85 });
    m.userData.tile = 0.62;
    return m;
  });
}

/** Librería de obra: armario abajo, estantes con libros y cornisa. */
export function bookcase(kit: Kit, w: number) {
  const g = new THREE.Group();
  const P = new Parts();
  const m = wood(kit);
  P.add(bx(w, 0.6, 0.42), m, 0, 0.3, 0.02);
  P.add(rb(w + 0.04, 0.03, 0.46, 0.008), m, 0, 0.615, 0.02);
  const n = Math.max(2, Math.round(w / 0.55));
  for (let i = 0; i < n; i++) {
    const x = -w / 2 + (w * (i + 0.5)) / n;
    P.add(rb(w / n - 0.05, 0.48, 0.02, 0.006), m, x, 0.31, 0.235);
    P.add(rb(w / n - 0.17, 0.36, 0.02, 0.008), m, x, 0.31, 0.243);
    P.add(new THREE.SphereGeometry(0.012, 10, 8), brass(kit), x + (i % 2 ? -1 : 1) * (w / n / 2 - 0.05), 0.34, 0.258);
  }
  P.add(rb(w + 0.1, 0.09, 0.42, 0.02), m, 0, 2.62, 0);
  P.add(rb(w + 0.04, 0.05, 0.38, 0.01), m, 0, 2.56, 0);
  g.add(P.build('libreria'));
  const s = furniture(kit, 'shelf', w, 0.35).g;
  s.position.set(0, 0.6, -0.02);
  g.add(s);
  return g;
}

/** Butaca de orejas tapizada. */
export function wingChair(kit: Kit, m: THREE.Material) {
  const P = new Parts();
  P.add(rb(0.7, 0.2, 0.62, 0.07, 3), m, 0, 0.36, 0.04);
  P.add(rb(0.56, 0.14, 0.56, 0.06, 3), m, 0, 0.48, 0.07);
  P.add(rb(0.66, 0.8, 0.16, 0.07, 3), m, 0, 0.78, -0.26, [-0.12, 0, 0]);
  for (const s of [-1, 1]) {
    P.add(rb(0.13, 0.32, 0.62, 0.06, 3), m, s * 0.34, 0.5, 0.03);
    P.add(rb(0.09, 0.42, 0.26, 0.04, 3), m, s * 0.33, 0.93, -0.17, [-0.12, s * 0.12, 0]);
    for (const z of [-0.24, 0.3]) P.add(cyl(0.025, 0.016, 0.26, 10), wood(kit), s * 0.28, 0.13, z);
  }
  return P.build('butaca');
}

/** Chimenea con repisa, brasas y morillos. `m`: la piedra o la madera del frente. */
export function fireplace(kit: Kit, m: THREE.Material) {
  const P = new Parts();
  const dark = kit.plain('#15110f', 0.95);
  P.add(bx(0.3, 1.12, 0.34), m, -0.62, 0.56, 0.17, undefined, true);
  P.add(bx(0.3, 1.12, 0.34), m, 0.62, 0.56, 0.17, undefined, true);
  P.add(bx(1.54, 0.26, 0.34), m, 0, 1.0, 0.17);
  P.add(rb(1.76, 0.07, 0.46, 0.015), m, 0, 1.165, 0.2);
  P.add(rb(1.62, 0.05, 0.4, 0.012), m, 0, 1.11, 0.18);
  for (const s of [-1, 1]) P.add(rb(0.2, 0.8, 0.02, 0.006), m, s * 0.62, 0.5, 0.345, undefined, true);
  P.add(bx(0.94, 0.87, 0.02), dark, 0, 0.435, 0.02);
  for (const s of [-1, 1]) P.add(bx(0.02, 0.87, 0.32), dark, s * 0.465, 0.435, 0.17);
  P.add(rb(1.7, 0.05, 0.5, 0.01), m, 0, 0.025, 0.55);
  const log = kit.plain('#3b2a1e', 0.95);
  P.add(cyl(0.06, 0.055, 0.6, 12), log, 0, 0.17, 0.16, [0, 0.1, Math.PI / 2]);
  P.add(cyl(0.055, 0.05, 0.56, 12), log, 0.02, 0.15, 0.28, [0, -0.14, Math.PI / 2]);
  P.add(cyl(0.05, 0.05, 0.5, 12), log, -0.02, 0.26, 0.21, [0, 0.35, Math.PI / 2]);
  const iron = kit.plain('#26241f', 0.5, 0.7);
  for (const s of [-1, 1]) {
    P.add(cyl(0.012, 0.012, 0.34, 8), iron, s * 0.27, 0.2, 0.34);
    P.add(new THREE.SphereGeometry(0.026, 12, 10), brass(kit), s * 0.27, 0.39, 0.34);
  }
  P.add(rb(0.62, 0.05, 0.26, 0.02), glow(kit, '#ff6a1e', 2.2), 0, 0.075, 0.2);
  const g = P.build('chimenea');
  const ft = fireTexture();
  const fire = new THREE.Mesh(new THREE.PlaneGeometry(0.72, 0.52), new THREE.MeshStandardMaterial({ map: ft, emissive: '#ffffff', emissiveMap: ft, emissiveIntensity: 0.9, roughness: 1 }));
  fire.position.set(0, 0.34, 0.1);
  g.add(fire);
  return g;
}

/** Lámpara de araña de latón con pantallitas. */
export function chandelier(kit: Kit, drop: number) {
  const P = new Parts();
  const m = brass(kit);
  P.add(cyl(0.007, 0.007, drop, 8), m, 0, drop / 2 + 0.1, 0);
  P.add(lathe([[0, -0.12], [0.03, -0.1], [0.06, -0.02], [0.03, 0.05], [0.045, 0.1], [0, 0.14]], 18), m, 0, 0, 0);
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI) / 3;
    const c = Math.cos(a);
    const s = Math.sin(a);
    P.add(cyl(0.008, 0.008, 0.36, 8), m, c * 0.18, -0.03, s * 0.18, [0, -a, Math.PI / 2 - 0.12]);
    P.add(cyl(0.03, 0.014, 0.025, 12), m, c * 0.36, 0.0, s * 0.36);
    P.add(cyl(0.009, 0.009, 0.07, 8), kit.plain('#f2ead6', 0.6), c * 0.36, 0.045, s * 0.36);
    P.add(cyl(0.035, 0.065, 0.085, 16), glow(kit, '#ffd9a0', 1.5), c * 0.36, 0.115, s * 0.36);
  }
  return P.build('arana');
}

const PIECE: Record<string, [number, number][]> = {
  p: [[0.013, 0], [0.013, 0.006], [0.006, 0.012], [0.006, 0.026], [0.009, 0.034], [0, 0.043]],
  r: [[0.015, 0], [0.015, 0.008], [0.009, 0.014], [0.009, 0.04], [0.013, 0.043], [0.013, 0.055], [0, 0.055]],
  k: [[0.016, 0], [0.016, 0.008], [0.008, 0.018], [0.007, 0.05], [0.012, 0.055], [0.01, 0.075], [0.003, 0.08], [0, 0.092]],
};

/** Tablero con una partida a medias. `n` cambia la posición. */
function board(kit: Kit, P: Parts, x: number, y: number, z: number, n: number) {
  const m = kit.mat('st:tablero', () => {
    const map = canvasTex(256, 256, (g) => {
      for (let i = 0; i < 64; i++) {
        g.fillStyle = (i + (i >> 3)) % 2 ? '#6b4128' : '#e6cfa4';
        g.fillRect((i % 8) * 32, (i >> 3) * 32, 32, 32);
      }
    });
    return new THREE.MeshStandardMaterial({ map, roughness: 0.4 });
  });
  P.add(rb(0.5, 0.018, 0.5, 0.004), wood(kit), x, y + 0.009, z);
  P.add(new THREE.PlaneGeometry(0.44, 0.44), m, x, y + 0.0188, z, [-Math.PI / 2, 0, 0]);
  const white = kit.plain('#eee2c4', 0.45);
  const black = kit.plain('#2a1a12', 0.4);
  const at = (c: number, r: number): [number, number] => [x + (c - 3.5) * 0.055, z + (r - 3.5) * 0.055];
  const men: [string, number, number, boolean][] = [];
  for (let c = 0; c < 8; c++) {
    if ((c + n) % 5 !== 0) men.push(['p', c, 6 - ((c * 3 + n) % 3), true]);
    if ((c * 2 + n) % 7 !== 0) men.push(['p', c, 1 + ((c * 5 + n) % 3 === 0 ? 1 : 0), false]);
  }
  men.push(['k', 4, 7, true], ['k', 6, 0, false], ['r', 0, 7, true], ['r', 5, 7, true], ['r', 5, 0, false], ['k', 3, 4, true], ['r', 3, 3, false]);
  const used = new Set<string>();
  for (const [t, c, r, w] of men) {
    if (used.has(`${c},${r}`)) continue;
    used.add(`${c},${r}`);
    const [px, pz] = at(c, r);
    P.add(lathe(PIECE[t], 12), w ? white : black, px, y + 0.019, pz);
  }
}

/** Reloj de ajedrez. */
function chessClock(kit: Kit, P: Parts, x: number, y: number, z: number) {
  P.add(rb(0.2, 0.1, 0.05, 0.01), wood(kit), x, y + 0.05, z);
  for (const s of [-1, 1]) {
    P.add(cyl(0.036, 0.036, 0.004, 24), kit.plain('#f4efe0', 0.5), x + s * 0.048, y + 0.05, z + 0.027, [Math.PI / 2, 0, 0]);
    P.add(bx(0.003, 0.028, 0.002), kit.plain('#1a1a1a', 0.5), x + s * 0.048, y + 0.062, z + 0.03, [0, 0, s * 0.6]);
    P.add(cyl(0.007, 0.007, 0.02, 8), brass(kit), x + s * 0.05, y + 0.11, z);
  }
}

function sideTable(kit: Kit) {
  const P = new Parts();
  P.add(cyl(0.24, 0.24, 0.025, 32), wood(kit), 0, 0.6, 0);
  P.add(lathe([[0.02, 0.05], [0.035, 0.12], [0.018, 0.3], [0.03, 0.5], [0.05, 0.59]], 16), wood(kit), 0, 0, 0);
  for (let i = 0; i < 3; i++) P.add(rb(0.22, 0.03, 0.04, 0.012), wood(kit), Math.cos(i * 2.094) * 0.11, 0.05, Math.sin(i * 2.094) * 0.11, [0, -i * 2.094, 0.25]);
  return P;
}

/** Lo que hay en el resto de la estancia. */
function otherHalf(ctx: PlaceCtx, g: THREE.Group, P: Parts, lights: LightSpec[]) {
  const { kit } = ctx;
  const k = look(ctx);
  const w = wood(kit);
  const m = brass(kit);
  const at = (o: THREE.Object3D, x: number, z: number, rot = 0, y = 0) => {
    o.position.set(x, y, z);
    o.rotation.y = rot;
    g.add(o);
  };
  const leather = kit.leather(k.side === 'safe' ? '#8a4a44' : '#c08a62');
  const carpet = (x: number, z: number, a: number, b: number) => {
    const r = rug(kit, a, b);
    r.position.set(x, 0, z);
    g.add(r);
  };
  const chairs = (list: [number, number, number][]) => {
    for (const [x, z, r] of list) {
      at(wingChair(kit, leather), x, z, r);
      shade(g, x, z, 0.75, 0.7, r, 0.7, 0.03);
    }
  };
  const cases = (xs: number[], cw: number) => {
    for (const x of xs) {
      at(bookcase(kit, cw), x, ZI + 0.25);
      shade(g, x, ZI + 0.3, cw, 0.6, 0, 0.7);
    }
  };
  if (k.side === 'fire') {
    const stone = k.stone ? photo(kit, 'stone', '#b9b2a4') : kit.textured('st:marmol', 'plaster', '#a39c90', { roughness: 0.3 });
    at(fireplace(kit, stone), 3.7, ZI);
    shade(g, 3.7, ZI + 0.35, 1.7, 0.7);
    lights.push(bulb('#ff7a2a', 6, [3.7, 0.7, ZI + 1.15], 4.2, { around: true, shadow: true }));
    cases([2.4, 5.0], 1.05);
    const pic = picture(kit, 1.0, 0.72);
    at(pic, 3.7, ZI + 0.02, 0, 1.82);
    P.add(rb(0.24, 0.2, 0.09, 0.02), w, 3.7, 1.3, ZI + 0.2);
    P.add(cyl(0.065, 0.065, 0.012, 28), kit.plain('#f3ecd8', 0.5), 3.7, 1.31, ZI + 0.25, [Math.PI / 2, 0, 0]);
    for (const s of [-1, 1]) {
      P.add(lathe([[0.045, 0], [0.045, 0.01], [0.01, 0.03], [0.012, 0.14], [0.026, 0.16], [0, 0.16]], 16), m, 3.7 + s * 0.6, 1.2, ZI + 0.2);
      P.add(cyl(0.01, 0.01, 0.14, 10), kit.plain('#f2ead6', 0.6), 3.7 + s * 0.6, 1.43, ZI + 0.2);
    }
    carpet(3.7, 0.35, 2.5, 1.7);
    chairs([[2.85, 0.35, Math.PI - 0.55], [4.55, 0.35, Math.PI + 0.55]]);
    const T = sideTable(kit);
    bottle(T, kit.plain('#6b3a12', 0.12), kit.plain('#c9a44a', 0.3, 1), 0.06, 0.612, -0.05, 0.27);
    for (const [x, z] of [[-0.08, 0.05], [0.04, 0.11]]) T.add(cyl(0.032, 0.028, 0.08, 16), kit.plain('#cdb98e', 0.1), x, 0.652, z);
    at(T.build('velador'), 3.7, 0.75);
    shade(g, 3.7, 0.75, 0.5, 0.5, 0, 0.55, 0.03);
    globe(kit, g, 5.05, 1.25);
  }
  if (k.side === 'books') {
    cases([2.45, 3.7, 4.95], 1.22);
    // Escalera de biblioteca apoyada
    for (const s of [-1, 1]) P.add(rb(0.035, 2.5, 0.06, 0.008), w, 4.25 + s * 0.2, 1.22, ZI + 0.83, [-0.24, 0, 0], true);
    for (let i = 0; i < 8; i++) P.add(rb(0.4, 0.025, 0.09, 0.006), w, 4.25, 0.28 + i * 0.28, ZI + 1.06 - i * 0.0685);
    carpet(3.7, 0.75, 2.9, 1.6);
    // Mesa de lectura con lámparas de banquero
    P.add(rb(2.1, 0.05, 0.9, 0.012), w, 3.7, 0.755, 0.75);
    P.add(bx(1.9, 0.09, 0.74), w, 3.7, 0.69, 0.75);
    P.add(bx(1.7, 0.002, 0.62), kit.leather('#4f6b4a'), 3.7, 0.7815, 0.75);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) P.add(lathe([[0.03, 0], [0.045, 0.06], [0.03, 0.12], [0.04, 0.4], [0.05, 0.64]], 14), w, 3.7 + sx * 0.88, 0, 0.75 + sz * 0.3);
    shade(g, 3.7, 0.75, 2.1, 0.9, 0, 0.75, 0.03);
    for (const sx of [-0.55, 0.55]) {
      P.add(cyl(0.07, 0.08, 0.02, 20), m, 3.7 + sx, 0.79, 0.72);
      P.add(cyl(0.008, 0.008, 0.3, 8), m, 3.7 + sx, 0.94, 0.72);
      P.add(new THREE.CylinderGeometry(0.075, 0.075, 0.27, 20, 1, false, 0, Math.PI), kit.mat('st:opalina', () => new THREE.MeshStandardMaterial({ color: '#1f7a4a', emissive: '#1f7a4a', emissiveIntensity: 0.5, roughness: 0.2, side: THREE.DoubleSide })), 3.7 + sx, 1.07, 0.72, [0, 0, Math.PI / 2]);
      lights.push(bulb('#ffd9a0', 1.8, [3.7 + sx, 1.02, 0.78], 2.6, { around: true }));
    }
    const paper = kit.plain('#efe6d0', 0.9);
    for (const [x, z, r] of [[3.35, 0.95, 0.1], [4.0, 0.6, -0.2]] as const) {
      P.add(rb(0.22, 0.03, 0.3, 0.006), kit.leather('#7a2a22'), x, 0.797, z, [0, r, 0]);
      P.add(bx(0.4, 0.012, 0.28), paper, x + 0.42, 0.789, z - 0.05, [0, r, 0]);
    }
    chairs([[3.1, 1.75, Math.PI], [4.3, 1.8, Math.PI + 0.15]]);
    globe(kit, g, 5.1, 1.9);
  }
  if (k.side === 'chess') {
    // El tablero mural del torneo y dos mesas más, con sus relojes
    const mural = canvasTex(512, 512, (c) => {
      c.fillStyle = '#1f2a24';
      c.fillRect(0, 0, 512, 512);
      for (let i = 0; i < 64; i++) {
        c.fillStyle = (i + (i >> 3)) % 2 ? '#5f7d63' : '#e9e4cf';
        c.fillRect(32 + (i % 8) * 56, 32 + (i >> 3) * 56, 56, 56);
      }
      c.font = '46px "DejaVu Sans", "Segoe UI Symbol", serif';
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      const put = (s: string, x: number, y: number, w2: boolean) => {
        c.fillStyle = w2 ? '#fffdf2' : '#111';
        c.strokeStyle = w2 ? '#222' : '#ddd';
        c.lineWidth = 2;
        c.strokeText(s, 60 + x * 56, 62 + y * 56);
        c.fillText(s, 60 + x * 56, 62 + y * 56);
      };
      for (const [s, x, y, w2] of [['♚', 6, 0, false], ['♜', 5, 0, false], ['♜', 0, 0, false], ['♟', 5, 1, false], ['♟', 6, 1, false], ['♟', 7, 2, false], ['♛', 3, 2, false], ['♟', 0, 1, false], ['♞', 4, 3, false], ['♟', 3, 4, true], ['♞', 5, 4, true], ['♛', 7, 4, true], ['♟', 1, 6, true], ['♟', 5, 6, true], ['♟', 6, 6, true], ['♟', 7, 6, true], ['♚', 6, 7, true], ['♜', 4, 7, true]] as const) put(s, x, y, w2);
    });
    P.add(rb(1.42, 1.42, 0.05, 0.01), w, 3.7, 1.75, ZI + 0.03);
    const mm = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 1.3), new THREE.MeshStandardMaterial({ map: mural, roughness: 0.7 }));
    mm.position.set(3.7, 1.75, ZI + 0.058);
    g.add(mm);
    for (const [x, z, n] of [[2.75, 0.2, 1], [4.6, 0.2, 2], [3.7, 1.75, 3]] as const) {
      P.add(rb(1.15, 0.04, 0.75, 0.01), w, x, 0.73, z);
      P.add(bx(1.0, 0.07, 0.6), w, x, 0.68, z);
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) P.add(cyl(0.03, 0.018, 0.68, 12), w, x + sx * 0.48, 0.34, z + sz * 0.28);
      board(kit, P, x, 0.75, z, n);
      chessClock(kit, P, x + 0.42, 0.75, z);
      shade(g, x, z, 1.15, 0.75, 0, 0.6);
      for (const s of [-1, 1]) chair(kit, P, x, z + s * 0.62, s);
      P.add(rb(0.09, 0.07, 0.004, 0.001), kit.plain('#f4efe0', 0.6), x - 0.42, 0.785, z + 0.22, [-0.35, 0, 0]);
    }
    // Cordón de terciopelo delante del público
    for (const x of [2.2, 3.35, 4.5]) {
      P.add(cyl(0.13, 0.14, 0.025, 24), m, x, 0.0125, 2.65);
      P.add(cyl(0.02, 0.02, 0.92, 12), m, x, 0.47, 2.65);
      P.add(new THREE.SphereGeometry(0.035, 14, 10), m, x, 0.95, 2.65);
    }
    for (const x of [2.2, 3.35]) P.add(new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(new THREE.Vector3(x, 0.86, 2.65), new THREE.Vector3(x + 0.575, 0.5, 2.65), new THREE.Vector3(x + 1.15, 0.86, 2.65)), 18, 0.02, 10), kit.fabric('#8c1f2c'), 0, 0, 0);
  }
  if (k.side === 'safe') {
    // La caja de caudales, abierta de par en par el libro, y los carteles del cabaré
    const steel = kit.plain('#3c4a45', 0.4, 0.6);
    P.add(rb(0.85, 1.25, 0.7, 0.03), steel, 2.5, 0.68, ZI + 0.42);
    P.add(rb(0.9, 0.08, 0.74, 0.02), kit.plain('#23211f', 0.6, 0.5), 2.5, 0.04, ZI + 0.42);
    P.add(rb(0.72, 1.08, 0.04, 0.02), steel, 2.5, 0.7, ZI + 0.785);
    P.add(cyl(0.06, 0.06, 0.03, 28), m, 2.42, 0.85, ZI + 0.82, [Math.PI / 2, 0, 0]);
    for (let i = 0; i < 3; i++) P.add(rb(0.26, 0.022, 0.022, 0.008), m, 2.62, 0.62, ZI + 0.835, [0, 0, (i * Math.PI) / 3]);
    for (const [dx, dy] of [[-0.32, 0.5], [0.32, 0.5], [-0.32, -0.5], [0.32, -0.5]]) P.add(rb(0.1, 0.1, 0.01, 0.003), m, 2.5 + dx, 0.7 + dy, ZI + 0.806);
    shade(g, 2.5, ZI + 0.42, 0.95, 0.8);
    const arts = [
      ['EDÉN', 'CONCERT', '#c8102e', '#f3d79a'],
      ['VARIETÉS', 'GRAN GALA', '#1d3a5f', '#f0c040'],
    ];
    arts.forEach(([a, b, c1, c2], i) => {
      const map = canvasTex(384, 576, (c) => {
        c.fillStyle = c1;
        c.fillRect(0, 0, 384, 576);
        c.save();
        c.translate(192, 300);
        for (let q = 0; q < 24; q++) {
          c.rotate(Math.PI / 12);
          c.fillStyle = q % 2 ? c1 : c2;
          c.globalAlpha = 0.55;
          c.beginPath();
          c.moveTo(0, 0);
          c.lineTo(-52, -420);
          c.lineTo(52, -420);
          c.fill();
        }
        c.restore();
        c.globalAlpha = 1;
        // Una chistera, unos guantes y una copa: el cabaré sin figuras
        c.fillStyle = '#141014';
        c.beginPath();
        c.ellipse(192, 372, 118, 24, 0, 0, Math.PI * 2);
        c.fill();
        c.fillRect(122, 222, 140, 150);
        c.beginPath();
        c.ellipse(192, 222, 70, 14, 0, 0, Math.PI * 2);
        c.fill();
        c.fillStyle = c2;
        c.fillRect(122, 330, 140, 22);
        c.fillStyle = c2;
        c.font = 'bold 78px Georgia, serif';
        c.textAlign = 'center';
        c.fillText(a, 192, 110, 350);
        c.font = 'bold 44px Georgia, serif';
        c.fillText(b, 192, 480, 340);
        c.font = '28px Georgia, serif';
        c.fillText('Barcelona · 1929', 192, 530);
      });
      const x = 3.55 + i * 0.95;
      P.add(rb(0.78, 1.14, 0.03, 0.008), m, x, 1.72, ZI + 0.02);
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(0.7, 1.05), new THREE.MeshStandardMaterial({ map, roughness: 0.6 }));
      mesh.position.set(x, 1.72, ZI + 0.037);
      g.add(mesh);
    });
    // Mueble bar
    P.add(rb(1.5, 0.95, 0.45, 0.02), w, 4.1, 0.475, ZI + 0.27);
    P.add(rb(1.58, 0.04, 0.52, 0.01), kit.plain('#1c1a19', 0.15), 4.1, 0.97, ZI + 0.27);
    for (let i = 0; i < 3; i++) P.add(rb(0.44, 0.76, 0.02, 0.008), w, 3.63 + i * 0.47, 0.48, ZI + 0.505);
    const caps = kit.plain('#c9a44a', 0.3, 1);
    ['#2f5a2c', '#7a3a12', '#c98a2a', '#35203a', '#7a3a12', '#2f5a2c'].forEach((c, i) => bottle(P, kit.plain(c, 0.12), caps, 3.55 + i * 0.13, 0.99, ZI + 0.2 + (i % 2) * 0.07, 0.3 + (i % 3) * 0.02));
    for (let i = 0; i < 4; i++) P.add(lathe([[0.03, 0], [0.004, 0.006], [0.004, 0.07], [0.045, 0.1], [0.04, 0.1], [0, 0.074]], 16), kit.plain('#dfe8ea', 0.05, 0.1), 4.45 + (i % 2) * 0.12, 0.99, ZI + 0.2 + (i >> 1) * 0.12);
    shade(g, 4.1, ZI + 0.27, 1.55, 0.6);
    lights.push(bulb('#ffb35a', 3.2, [4.1, 2.35, ZI + 0.5], 3.2, { around: true }));
    carpet(3.7, 0.75, 2.6, 1.8);
    chairs([[2.95, 0.55, Math.PI / 2 - 0.3], [4.5, 0.6, -Math.PI / 2 + 0.3]]);
    const T = sideTable(kit);
    T.add(cyl(0.07, 0.06, 0.015, 24), kit.plain('#d8dde0', 0.1), 0.05, 0.622, 0);
    T.add(cyl(0.008, 0.008, 0.11, 8), kit.plain('#5a3620', 0.8), 0.06, 0.636, 0, [0, 0.6, Math.PI / 2 - 0.1]);
    at(T.build('velador'), 3.72, 0.7);
    shade(g, 3.72, 0.7, 0.5, 0.5, 0, 0.55, 0.03);
    // Perchero con chistera
    P.add(cyl(0.02, 0.024, 1.75, 12), w, 5.2, 0.9, -1.2);
    P.add(cyl(0.2, 0.22, 0.03, 24), w, 5.2, 0.015, -1.2);
    P.add(cyl(0.085, 0.09, 0.15, 24), kit.fabric('#17141a', 0.5), 5.2, 1.84, -1.2);
    P.add(cyl(0.15, 0.15, 0.012, 24), kit.fabric('#17141a', 0.5), 5.2, 1.765, -1.2);
  }
  if (k.side === 'roulette') {
    cases([5.0], 1.05);
    const pic = picture(kit, 1.3, 0.8);
    at(pic, 3.3, ZI + 0.02, 0, 1.72);
    lights.push(spot('#ffdfae', 26, [3.7, 2.75, 0.55], [3.7, 0.7, 0.55], 44, 0.7, { around: true, shadow: true }));
    // Mesa de ruleta: tapete con sus casillas y la rueda
    const felt = canvasTex(1024, 512, (c) => {
      c.fillStyle = '#14663f';
      c.fillRect(0, 0, 1024, 512);
      c.strokeStyle = '#f2e9c8';
      c.lineWidth = 4;
      const RED = new Set([1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36]);
      c.font = 'bold 40px Georgia, serif';
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      for (let n = 1; n <= 36; n++) {
        const x = 330 + Math.floor((n - 1) / 3) * 54;
        const y = 320 - ((n - 1) % 3) * 96;
        c.fillStyle = RED.has(n) ? '#b3202a' : '#17171a';
        c.beginPath();
        c.ellipse(x + 27, y + 48, 22, 32, 0, 0, Math.PI * 2);
        c.fill();
        c.strokeRect(x, y, 54, 96);
        c.fillStyle = '#fff6dc';
        c.save();
        c.translate(x + 27, y + 48);
        c.rotate(-Math.PI / 2);
        c.fillText(String(n), 0, 0);
        c.restore();
      }
      c.strokeRect(282, 128, 48, 288);
      c.fillStyle = '#fff6dc';
      c.fillText('0', 306, 272);
      for (let i = 0; i < 3; i++) {
        c.strokeRect(330 + i * 216, 416, 216, 60);
        c.fillText(['1ª 12', '2ª 12', '3ª 12'][i], 438 + i * 216, 448);
      }
    });
    P.add(rb(2.6, 0.14, 1.25, 0.05), w, 3.7, 0.73, 0.55);
    for (const s of [-1, 1]) {
      P.add(rb(2.6, 0.07, 0.11, 0.035), kit.leather('#6b3a2a'), 3.7, 0.815, 0.55 + s * 0.58);
      P.add(rb(0.11, 0.07, 1.25, 0.035), kit.leather('#6b3a2a'), 3.7 + s * 1.26, 0.815, 0.55);
      P.add(lathe([[0.24, 0], [0.24, 0.05], [0.12, 0.12], [0.1, 0.4], [0.18, 0.66]], 20), w, 3.7 + s * 0.75, 0, 0.55);
    }
    const top = new THREE.Mesh(new THREE.PlaneGeometry(2.42, 1.06), new THREE.MeshStandardMaterial({ map: felt, roughness: 0.95 }));
    top.rotation.x = -Math.PI / 2;
    top.position.set(3.7, 0.803, 0.55);
    g.add(top);
    const cx = 2.82;
    P.add(cyl(0.33, 0.35, 0.08, 40), w, cx, 0.84, 0.55);
    const wheel = canvasTex(512, 512, (c) => {
      c.translate(256, 256);
      for (let i = 0; i < 37; i++) {
        c.fillStyle = i === 0 ? '#14663f' : i % 2 ? '#b3202a' : '#17171a';
        c.beginPath();
        c.moveTo(0, 0);
        c.arc(0, 0, 250, (i * Math.PI * 2) / 37, ((i + 1) * Math.PI * 2) / 37);
        c.fill();
      }
      c.fillStyle = '#6b4128';
      c.beginPath();
      c.arc(0, 0, 165, 0, Math.PI * 2);
      c.fill();
      c.strokeStyle = '#d8b26a';
      c.lineWidth = 6;
      for (const r of [165, 210, 250]) {
        c.beginPath();
        c.arc(0, 0, r, 0, Math.PI * 2);
        c.stroke();
      }
    });
    const wm = new THREE.Mesh(new THREE.CircleGeometry(0.28, 48), new THREE.MeshStandardMaterial({ map: wheel, roughness: 0.35 }));
    wm.rotation.x = -Math.PI / 2;
    wm.position.set(cx, 0.882, 0.55);
    g.add(wm);
    P.add(new THREE.TorusGeometry(0.31, 0.02, 10, 44), m, cx, 0.885, 0.55, [Math.PI / 2, 0, 0]);
    P.add(lathe([[0.05, 0], [0.05, 0.015], [0.014, 0.03], [0.014, 0.09], [0.022, 0.1], [0, 0.12]], 16), m, cx, 0.88, 0.55);
    P.add(new THREE.SphereGeometry(0.011, 12, 10), kit.plain('#ffffff', 0.2), cx + 0.2, 0.893, 0.42);
    const chips = ['#c8102e', '#1f4fa8', '#e8e2d0', '#16181c', '#d4a017'];
    for (const [i, [x, z, n]] of ([[3.6, 0.45, 5], [3.95, 0.62, 3], [4.25, 0.4, 7], [4.55, 0.7, 4], [4.7, 0.25, 9], [4.76, 0.25, 6]] as const).entries())
      for (let j = 0; j < n; j++) P.add(cyl(0.02, 0.02, 0.0038, 18), kit.plain(chips[i % 5], 0.5), x, 0.806 + j * 0.004, z);
    shade(g, 3.7, 0.55, 2.6, 1.25, 0, 0.85);
    // Lámpara de billar sobre la mesa
    P.add(cyl(0.008, 0.008, 0.7, 8), m, 3.7, 2.5, 0.55);
    P.add(new THREE.CylinderGeometry(0.1, 0.36, 0.2, 32, 1, true), kit.mat('st:verde', () => new THREE.MeshStandardMaterial({ color: '#1c5b3d', roughness: 0.3, side: THREE.DoubleSide })), 3.7, 2.05, 0.55);
    P.add(new THREE.SphereGeometry(0.06, 16, 12), glow(kit, '#ffe2b0', 2), 3.7, 1.99, 0.55);
    // Banquetas
    for (const x of [3.5, 4.2]) {
      P.add(cyl(0.19, 0.17, 0.08, 28), kit.leather('#7a2a30'), x, 0.68, 1.62);
      P.add(cyl(0.02, 0.02, 0.62, 12), m, x, 0.33, 1.62);
      P.add(cyl(0.18, 0.19, 0.02, 28), m, x, 0.01, 1.62);
      shade(g, x, 1.62, 0.4, 0.4, 0, 0.5);
    }
    chairs([[2.35, -0.95, 0.5]]);
  }
  if (k.side === 'chess') lights.push(bulb('#fff0da', 12, [3.7, 2.4, 0.8], 6, { around: true }));
  else if (k.side !== 'roulette' && k.side !== 'safe') {
    const c = chandelier(kit, 0.75);
    at(c, 3.7, 0.6, 0, 2.2);
    lights.push(bulb('#ffd3a0', 12, [3.7, 2.2, 0.6], 6, { around: true, }));
  } else if (k.side === 'safe') {
    const l = floorLamp(kit).g;
    at(l, 5.1, 1.0);
    lights.push(bulb('#ffc98a', 9, [4.95, 1.6, 0.9], 5, { around: true }));
  }
}

/** Silla de madera mirando a la mesa: `s` = lado (z). */
export function chair(kit: Kit, P: Parts, x: number, z: number, s: number) {
  const w = wood(kit);
  P.add(rb(0.42, 0.05, 0.4, 0.02), kit.leather('#8a5a3c'), x, 0.45, z);
  for (const a of [-1, 1]) {
    P.add(cyl(0.017, 0.013, 0.43, 8), w, x + a * 0.18, 0.215, z - s * 0.16);
    P.add(cyl(0.018, 0.014, 0.92, 8), w, x + a * 0.18, 0.46, z + s * 0.18);
  }
  for (const y of [0.62, 0.74, 0.86]) P.add(rb(0.36, 0.05, 0.018, 0.006), w, x, y, z + s * 0.18);
}

function globe(kit: Kit, g: THREE.Group, x: number, z: number) {
  const P = new Parts();
  const w = wood(kit);
  const m = kit.mat('st:globo', () => {
    const map = canvasTex(512, 256, (c) => {
      c.fillStyle = '#cdbb8c';
      c.fillRect(0, 0, 512, 256);
      c.fillStyle = '#9a7a48';
      // Continentes aproximados
      for (const [a, b, rx, ry, r] of [[110, 80, 46, 34, 0.3], [140, 165, 24, 46, 0.2], [270, 130, 30, 44, 0], [268, 62, 28, 20, 0.2], [360, 74, 74, 36, 0.1], [425, 178, 26, 17, 0], [330, 110, 14, 22, 0.4]]) {
        c.beginPath();
        c.ellipse(a, b, rx, ry, r, 0, Math.PI * 2);
        c.fill();
      }
      c.strokeStyle = 'rgba(90,60,30,0.35)';
      for (let i = 0; i < 12; i++) c.strokeRect(i * 42.7, 0, 0.5, 256);
      for (let i = 1; i < 6; i++) c.strokeRect(0, i * 42.7, 512, 0.5);
    });
    return new THREE.MeshStandardMaterial({ map, roughness: 0.45 });
  });
  P.add(new THREE.SphereGeometry(0.25, 36, 24), m, 0, 0.82, 0, [0, 0, 0.4]);
  P.add(new THREE.TorusGeometry(0.27, 0.009, 8, 48), brass(kit), 0, 0.82, 0, [0, 0.4, 0]);
  P.add(new THREE.TorusGeometry(0.3, 0.022, 8, 48), w, 0, 0.8, 0, [Math.PI / 2, 0, 0]);
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2 + 0.4;
    P.add(cyl(0.02, 0.026, 0.8, 10), w, Math.cos(a) * 0.29, 0.4, Math.sin(a) * 0.29);
  }
  const o = P.build('globo');
  o.position.set(x, 0, z);
  g.add(o);
  shade(g, x, z, 0.65, 0.65, 0, 0.6);
}

/** La ventana y el sitio de la placa en la pared del fondo. */
function backWall(ctx: PlaceCtx) {
  const win = backWindow(ctx, { u: 0.3, w: 1.1, y0: 0.62, h: 1.6 });
  return { win, px: slot(backBusy(ctx, win, PLATE_Y), -1.68, 1.78, 0.46, ctx.L.plateX ?? 0) ?? 1.5 };
}

function make(ctx: PlaceCtx): PlaceOut {
  const { kit, L } = ctx;
  const k = look(ctx);
  const w = wood(kit);
  const paper = k.stone ? photo(kit, 'stone', '#c9bfab') : damask(kit, k.wall);
  const { win, px } = backWall(ctx);
  const shell = new THREE.Group();
  shell.name = 'paredes';
  const extra: THREE.Object3D[] = [];
  const S = new Parts();
  const g = new THREE.Group();
  const P = new Parts();
  const wins = win ? [win] : [];
  // Friso: con balas bajas, a ras de la pared
  const wainscot = (A: Parts, a: number, b: number, own: boolean) => {
    const holes: Hole[] = own ? wins : [];
    const flat = own && marked(ctx, 'back');
    wallRun(A, holes, own ? a : a - 0.004, b, 0, H, paper, own ? -1.75 : -1.75 + JOIN, 0.1);
    if (!k.stone) {
      wallRun(A, holes, a, b, 0, 0.92, w, flat ? ZI - 0.004 : ZI + 0.012, flat ? 0.012 : 0.024);
      if (!flat) {
        wallRun(A, holes, a, b, 0.92, 0.96, w, ZI + 0.02, 0.05);
        for (let x = a + 0.08; x + 0.55 <= b + 0.01; x += 0.62) if (!holes.some((q) => x < q.u + q.w / 2 && x + 0.55 > q.u - q.w / 2)) {
          A.add(rb(0.52, 0.62, 0.016, 0.008), w, x + 0.27, 0.51, ZI + 0.026);
          A.add(rb(0.4, 0.5, 0.012, 0.006), w, x + 0.27, 0.51, ZI + 0.036);
        }
      }
    }
    wallRun(A, holes, a, b, 0, 0.12, w, ZI + (flat ? 0.002 : 0.03), flat ? 0.012 : 0.02);
    A.add(rb(b - a, 0.09, 0.12, 0.02), w, (a + b) / 2, H - 0.05, ZI + 0.04);
    A.add(rb(b - a, 0.04, 0.17, 0.012), w, (a + b) / 2, H + 0.01, ZI + 0.04);
    A.add(bx(b - a, 0.03, 0.1), kit.plain('#b9a58a', 0.8), (a + b) / 2, H + 0.035, -1.75);
  };
  wainscot(S, -1.8, 1.8, true);
  wainscot(P, 1.8, X1, false);
  // Pared de la izquierda
  const flatL = marked(ctx, 'left');
  S.add(bx(0.1, H, 3.6), paper, -1.75, H / 2, 0);
  if (!k.stone) S.add(bx(flatL ? 0.012 : 0.024, 0.92, 3.6), w, flatL ? ZI - 0.004 : ZI + 0.012, 0.46, 0);
  if (!flatL && !k.stone) {
    S.add(bx(0.05, 0.04, 3.6), w, ZI + 0.02, 0.94, 0);
    for (let z = -1.6; z + 0.55 < 1.8; z += 0.66) S.add(rb(0.016, 0.62, 0.54, 0.008), w, ZI + 0.026, 0.51, z + 0.27);
  }
  S.add(rb(0.12, 0.09, 3.6, 0.02), w, ZI + 0.04, H - 0.05, 0);
  S.add(rb(0.17, 0.04, 3.6, 0.012), w, ZI + 0.04, H + 0.01, 0);
  if (!flatL) {
    const busy = L.props.filter((p) => p.p === 'shelf' && p.rect[0] < -1.3).map((p) => [p.rect[2], p.rect[3]] as [number, number]);
    const z = slot(busy, -1.6, 1.7, 0.95, 0.3);
    if (z !== null) {
      const pic = picture(kit, 0.75, 0.56);
      pic.position.set(ZI + 0.02, 1.62, z);
      pic.rotation.y = Math.PI / 2;
      shell.add(pic);
      S.add(cyl(0.012, 0.012, 0.3, 10), brass(kit), ZI + 0.12, 2.02, z, [Math.PI / 2, 0, 0]);
    }
  }
  shell.add(S.build('estancia'));
  if (win && !ctx.glass) extra.push(casement(ctx, win, w, { cols: 2, rows: 4, drapes: kit.fabric(k.cloth), rod: brass(kit) }));

  // ——— Alrededor ———
  const fl = photo(kit, 'herringbone', k.floor, { roughness: 0.42 });
  const flo = asFloor(fl);
  P.add(bx(X1 - 1.8, 0.012, 3.6), flo, (X1 + 1.8) / 2, 0.004, 0);
  P.add(bx(X1 + 1.8, 0.012, Z1 - 1.8), flo, (X1 - 1.8) / 2, 0.004, (Z1 + 1.8) / 2);
  P.add(bx(X1 + 1.8, 0.2, Z1 + 1.8), kit.plain('#2a2019', 0.9), (X1 - 1.8) / 2, -0.102, (Z1 - 1.8) / 2);
  // Muros cortados a ras de rodilla
  const cap = kit.plain('#b9a58a', 0.8);
  P.add(bx(0.1, 0.34, Z1 + 1.8), paper, X1 + 0.05, 0.17, (Z1 - 1.8) / 2);
  P.add(bx(0.102, 0.012, Z1 + 1.8), cap, X1 + 0.05, 0.345, (Z1 - 1.8) / 2);
  // La de la izquierda sigue entera
  const lz = (Z1 + 1.8) / 2;
  P.add(bx(0.1, H, Z1 - 1.796), paper, -1.75 + JOIN, H / 2, (Z1 + 1.796) / 2);
  if (!k.stone) {
    P.add(bx(0.024, 0.92, Z1 - 1.8), w, ZI + 0.012, 0.46, lz);
    P.add(bx(0.05, 0.04, Z1 - 1.8), w, ZI + 0.02, 0.94, lz);
    P.add(rb(0.016, 0.62, 0.54, 0.008), w, ZI + 0.026, 0.51, 2.2);
  }
  P.add(rb(0.12, 0.09, Z1 - 1.8, 0.02), w, ZI + 0.04, H - 0.05, lz);
  P.add(rb(0.17, 0.04, Z1 - 1.8, 0.012), w, ZI + 0.04, H + 0.01, lz);
  const lights: LightSpec[] = [];
  otherHalf(ctx, g, P, lights);
  g.add(P.build('salon'));
  seamless(g, paper);

  // Desde dentro: el techo y las paredes que faltan
  const I = new Parts();
  const plaster = kit.textured('st:techo', 'plaster', '#d9d0bf', { roughness: 0.95 });
  I.add(face(X1 + 1.8, Z1 + 1.8), plaster, (X1 - 1.8) / 2, H + 0.02, (Z1 - 1.8) / 2, [Math.PI / 2, 0, 0]);
  I.add(face(X1 + 1.8, H), paper, (X1 - 1.8) / 2, H / 2, Z1, [0, Math.PI, 0]);
  I.add(face(Z1 + 1.8, H), paper, X1, H / 2, (Z1 - 1.8) / 2, [0, -Math.PI / 2, 0]);

  if (!k.stone) {
    I.add(face(X1 + 1.8, 0.94), w, (X1 - 1.8) / 2, 0.47, Z1 - 0.01, [0, Math.PI, 0]);
    I.add(face(Z1 + 1.8, 0.94), w, X1 - 0.01, 0.47, (Z1 - 1.8) / 2, [0, -Math.PI / 2, 0]);
  }

  const desk = L.props.find((p) => p.p === 'desk');
  if (desk) lights.push(bulb('#ffc070', 2.4, [desk.x + (desk.rot ? 0.1 : 0), 1.15, desk.z + 0.1], 3, { shadow: true }));
  lights.push(bulb('#ffcf98', 7, [0.2, 2.45, 0.2], 6));
  return {
    shell,
    extra,
    around: g,
    inside: I.build('paredes-dentro'),
    door: { x: 0, z: 1.8, nx: 0, nz: -1, leaf: false },
    sounds: { door: [0, 1.2, 2.8], window: win ? [win.u, win.y0 + win.h / 2, ZI] : [3.7, 1.5, 2.8] },
    win: win ? { c: [win.u, win.y0 + win.h / 2, ZI], n: [0, 0, 1], w: win.w, h: win.h } : undefined,
    plate: [px, PLATE_Y],
    tape: -1.81,
    lamp: spot('#ffe6c4', 120, [1.6, 6.0, 4.6], [1.3, 0, -0.2], 46, 0.85, { shadow: true }),
    lights,
    env: 0.36,
    view: { theta: 33, phi: 62, r: 9.6, target: [1.3, 0.7, 0.2], fit: 3.9 },
    bounds: [-1.85, X1 + 0.1, -0.21, -1.85, Z1],
  };
}

export const maker: PlaceMaker = {
  era: { library: 'old', cabaret: 'old', pazo: 'old', casino: 'old' },
  tex: ['stone', 'stone-n', 'herringbone'],
  floor: (c) => ({ key: 'herringbone' as unknown as TexKey, color: look(c).floor, rough: 0.42 }),
  make,
  prop(c, p) {
    // Las mesas del torneo llevan su tablero
    if (c.v === 'chess' && p.p === 'table') {
      const P = new Parts();
      const w = wood(c.kit);
      P.add(rb(p.w, 0.04, p.d, 0.01), w, 0, 0.73, 0);
      P.add(bx(p.w - 0.12, 0.07, p.d - 0.12), w, 0, 0.68, 0);
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) P.add(cyl(0.032, 0.02, 0.68, 12), w, sx * (p.w / 2 - 0.09), 0.34, sz * (p.d / 2 - 0.09));
      board(c.kit, P, 0, 0.75, 0, 0);
      chessClock(c.kit, P, 0.4, 0.75, 0);
      chair(c.kit, P, 0, p.d / 2 + 0.12, 1);
      return { g: P.build('mesa-ajedrez'), shadows: [...under(p.w, p.d, 0.5), { x: 0, z: p.d / 2 + 0.12, w: 0.42, d: 0.4, a: 0.45, blur: 0.06 }] };
    }
    if (p.p === 'shelf' && inFront(p)) return lowBooks(c.kit, p.w, p.d, c.kit.wood());
    return null;
  },
  extras(c, put) {
    const { px } = backWall(c);
    const r = () => ({ g: new THREE.Group().add(rug(c.kit, 1.9, 1.25)) as THREE.Group, shadows: [] });
    for (const [x, z] of [[0.5, 0.75], [0, 0.6], [0.6, 0.2], [-0.4, 0.8]]) if (put({ x, z, rot: 0 }, 1.9, 1.25, 0.02, r)) break;
    for (const [x, z] of [[-1.42, 1.5], [1.5, -1.42], [-1.42, -1.42]]) if ((z > 0 || Math.abs(x - px) > 0.45) && put({ x, z, rot: 0 }, 0.4, 0.4, 1.7, () => floorLamp(c.kit))) break;
  },
};
