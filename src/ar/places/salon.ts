// Fase 52: salas y comedores. La cueva camerino del Sacromonte con su tablao, el comedor del pazo en Nochebuena,
// el reservado de Le Train Bleu y la habitación de hotel.
import * as THREE from 'three';
import { rng } from '../../game/rng';
import { type Built, bx, canvasTex, cyl, type Kit, lathe, Parts, rb } from '../furniture';
import type { TexKey } from '../textures';
import { bottle, bulb, drape, glow, inFront, photo, type PlaceCtx, type PlaceMaker, type PlaceOut, shade, spot, under, wineGlass } from './common';
import { hall, tileM, ZI } from './hall';
import { brass, chair, chandelier, damask, fireplace, wingChair, wood } from './study';
import { rack, sign } from './works';

const PI = Math.PI;
const white = (kit: Kit) => kit.plain('#f4f1ea', 0.35);
const dark = (kit: Kit) => kit.plain('#1d1b1a', 0.6, 0.3);
const gilt = (kit: Kit) => kit.plain('#d2a23c', 0.32, 0.9);
const at = (g: THREE.Group, o: THREE.Object3D, x: number, y: number, z: number, ry = 0) => {
  o.position.set(x, y, z);
  o.rotation.y = ry;
  g.add(o);
  return o;
};
const decal = (map: THREE.Texture, w: number, h: number, extra: Partial<THREE.MeshStandardMaterialParameters> = {}) => new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map, roughness: 0.8, ...extra }));

/** Mantel redondo con su caída y sus pliegues. */
function roundCloth(r: number, h: number, drop: number, seed = 0) {
  const geo = new THREE.CylinderGeometry(r, r * 1.05, drop, 72, 8, true);
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const a = Math.atan2(p.getZ(i), p.getX(i));
    const t = 0.5 - p.getY(i) / drop;
    const k = 1 + t * (0.05 * Math.sin(a * 11 + seed) + 0.03 * Math.sin(a * 17 + seed * 2));
    p.setX(i, p.getX(i) * k);
    p.setZ(i, p.getZ(i) * k);
  }
  geo.translate(0, h - drop / 2, 0);
  geo.computeVertexNormals();
  return geo;
}
const plate = (kit: Kit, P: Parts, x: number, y: number, z: number, r = 0.125, m = kit.plain('#f8f7f2', 0.15)) => P.add(lathe([[0, 0], [r * 0.6, 0], [r, 0.014], [r * 0.96, 0.018], [0, 0.007]], 30), m, x, y, z);
const cutlery = (kit: Kit, P: Parts, x: number, y: number, z: number, side: 1 | -1) => {
  for (const s of [-1, 1]) P.add(rb(0.012, 0.004, 0.19, 0.002), kit.plain('#cfd3d6', 0.2, 0.95), x + s * 0.165, y + 0.003, z + side * 0.01);
};
const candle = (kit: Kit, P: Parts, x: number, y: number, z: number, h = 0.16, color = '#f2ead6') => {
  P.add(cyl(0.012, 0.013, h, 12), kit.plain(color, 0.6), x, y + h / 2, z);
  P.add(new THREE.SphereGeometry(0.01, 10, 8).scale(0.8, 2, 0.8), glow(kit, '#ffc266', 2.4), x, y + h + 0.018, z);
};

// ——— La cueva de la Candela ———
/** Media bóveda encalada: el encuentro de la pared con el techo de la cueva. */
function cove(len: number, r: number, seed: number) {
  const nx = Math.round(len * 10);
  const geo = new THREE.PlaneGeometry(len, 1, nx, 14);
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i);
    const a = ((p.getY(i) + 0.5) * PI) / 2;
    const k = r * (1 + 0.035 * Math.sin(x * 3.1 + seed) * Math.sin(a * 2) + 0.02 * Math.sin(x * 7.7 + a * 5 + seed));
    p.setY(i, -r + k * Math.sin(a));
    p.setZ(i, r - k * Math.cos(a));
  }
  geo.computeVertexNormals();
  return geo;
}
/** Paño de pared con un arco de medio punto. */
function archWall(w: number, h: number, aw: number, ah: number, d: number) {
  const s = new THREE.Shape();
  s.moveTo(-w / 2, 0);
  s.lineTo(w / 2, 0);
  s.lineTo(w / 2, h);
  s.lineTo(-w / 2, h);
  s.closePath();
  const q = new THREE.Path();
  const sy = ah - aw / 2;
  q.moveTo(-aw / 2, 0.001);
  q.lineTo(-aw / 2, sy);
  q.absarc(0, sy, aw / 2, PI, 0, true);
  q.lineTo(aw / 2, 0.001);
  q.closePath();
  s.holes.push(q);
  return new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: false, curveSegments: 28 });
}
/** Silla de enea pintada. */
function rushChair(kit: Kit, color: string) {
  const P = new Parts();
  const m = kit.plain(color, 0.45);
  for (const x of [-1, 1]) {
    P.add(cyl(0.018, 0.016, 0.46, 10), m, x * 0.18, 0.23, 0.17);
    P.add(cyl(0.018, 0.016, 0.98, 10), m, x * 0.17, 0.49, -0.17, [-0.05, 0, 0]);
    P.add(new THREE.SphereGeometry(0.024, 12, 10), m, x * 0.17, 0.985, -0.195);
    for (const y of [0.14, 0.27]) P.add(cyl(0.01, 0.01, 0.34, 8), m, x * 0.18, y, 0, [PI / 2, 0, 0]);
  }
  for (const z of [-0.17, 0.17]) for (const y of [0.17, 0.3]) P.add(cyl(0.01, 0.01, 0.34, 8), m, 0, y, z, [0, 0, PI / 2]);
  for (const y of [0.62, 0.76, 0.9]) P.add(rb(0.33, 0.055, 0.015, 0.006), m, 0, y, -0.175 - (y - 0.5) * 0.045);
  const enea = kit.mat('sa:enea', () => {
    const map = canvasTex(128, 128, (c) => {
      c.fillStyle = '#c9a860';
      c.fillRect(0, 0, 128, 128);
      for (let q = 0; q < 4; q++) {
        c.save();
        c.translate(64, 64);
        c.rotate((q * PI) / 2);
        c.beginPath();
        c.moveTo(0, 0);
        c.lineTo(-64, -64);
        c.lineTo(64, -64);
        c.closePath();
        c.clip();
        for (let y = -64; y < 0; y += 5) {
          c.fillStyle = y % 2 ? '#a98440' : '#dcbf7c';
          c.fillRect(-64, y, 128, 2.4);
        }
        c.restore();
      }
    });
    return new THREE.MeshStandardMaterial({ map, roughness: 0.95 });
  });
  const g = P.build('silla-enea');
  const seat = new THREE.Mesh(rb(0.4, 0.045, 0.38, 0.015), enea);
  seat.position.set(0, 0.46, 0);
  const uv = seat.geometry.attributes.uv;
  const ps = seat.geometry.attributes.position;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, ps.getX(i) / 0.4 + 0.5, ps.getZ(i) / 0.38 + 0.5);
  g.add(seat);
  return g;
}
/** Guitarra flamenca de pie, apoyada hacia atrás. */
function guitar(kit: Kit) {
  const P = new Parts();
  const s = new THREE.Shape();
  s.moveTo(0, 0);
  s.bezierCurveTo(0.2, 0, 0.21, 0.2, 0.125, 0.25);
  s.bezierCurveTo(0.12, 0.3, 0.17, 0.33, 0.14, 0.42);
  s.bezierCurveTo(0.12, 0.48, 0.05, 0.48, 0, 0.48);
  s.bezierCurveTo(-0.05, 0.48, -0.12, 0.48, -0.14, 0.42);
  s.bezierCurveTo(-0.17, 0.33, -0.12, 0.3, -0.125, 0.25);
  s.bezierCurveTo(-0.21, 0.2, -0.2, 0, 0, 0);
  const body = new THREE.ExtrudeGeometry(s, { depth: 0.09, bevelEnabled: true, bevelSize: 0.006, bevelThickness: 0.004, curveSegments: 20 });
  P.add(body, kit.plain('#d99a4a', 0.28), 0, 0, 0);
  P.add(cyl(0.043, 0.043, 0.002, 26), dark(kit), 0, 0.31, 0.0955, [PI / 2, 0, 0]);
  P.add(new THREE.TorusGeometry(0.05, 0.005, 6, 30), kit.plain('#7a3a22', 0.5), 0, 0.31, 0.095);
  P.add(rb(0.17, 0.024, 0.01, 0.003), kit.plain('#4a2a18', 0.5), 0, 0.12, 0.098);
  P.add(rb(0.052, 0.5, 0.022, 0.006), kit.plain('#2b1a12', 0.4), 0, 0.62, 0.096);
  P.add(rb(0.07, 0.18, 0.02, 0.006), kit.plain('#7a3a22', 0.4), 0, 0.95, 0.085, [-0.18, 0, 0]);
  for (let i = 0; i < 6; i++) P.add(bx(0.0014, 0.76, 0.0014), kit.plain('#e8e2d0', 0.3), -0.019 + i * 0.0076, 0.5, 0.111);
  for (const x of [-1, 1]) for (let i = 0; i < 3; i++) P.add(cyl(0.006, 0.006, 0.03, 8), white(kit), x * 0.046, 0.9 + i * 0.045, 0.08, [0, 0, PI / 2]);
  return P.build('guitarra');
}
/** Tela de lunares. */
const dots = (kit: Kit, bg: string, fg: string) =>
  kit.mat(`sa:lunares:${bg}:${fg}`, () => {
    const map = canvasTex(256, 256, (c) => {
      c.fillStyle = bg;
      c.fillRect(0, 0, 256, 256);
      c.fillStyle = fg;
      for (let y = 0; y < 8; y++)
        for (let x = 0; x < 16; x++) {
          c.beginPath();
          c.ellipse(x * 16 + (y % 2) * 8 + 4, y * 32 + 16, 4, 6.5, 0, 0, PI * 2);
          c.fill();
        }
    });
    map.wrapS = map.wrapT = THREE.RepeatWrapping;
    return new THREE.MeshStandardMaterial({ map, roughness: 0.85, side: THREE.DoubleSide });
  });
/** Bata de cola en su percha: cuerpo ceñido y falda de volantes. */
function flamencoDress(kit: Kit, bg: string, fg: string) {
  const g = new THREE.Group();
  const cloth = dots(kit, bg, fg);
  const skin = (pts: [number, number][], m: THREE.Material, wave = 0) => {
    const geo = lathe(pts, 48);
    const p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const a = Math.atan2(p.getZ(i), p.getX(i));
      const r = Math.hypot(p.getX(i), p.getZ(i));
      const k = 1 + wave * Math.sin(a * 14) * Math.max(0, r - 0.12) * 5;
      p.setX(i, p.getX(i) * k);
      p.setZ(i, p.getZ(i) * k * 0.62);
    }
    geo.computeVertexNormals();
    g.add(new THREE.Mesh(geo, m));
  };
  skin([[0.13, 1.42], [0.155, 1.32], [0.115, 1.12], [0.15, 0.98], [0.17, 0.72]], cloth);
  for (let i = 0; i < 3; i++) {
    const y = 0.78 - i * 0.22;
    const r = 0.17 + i * 0.045;
    skin([[r, y], [r + 0.03, y - 0.05], [r + 0.075, y - 0.25]], cloth, 0.16);
    skin([[r + 0.073, y - 0.24], [r + 0.082, y - 0.268]], kit.mat(`sa:puntilla:${fg}`, () => new THREE.MeshStandardMaterial({ color: fg, roughness: 0.9, side: THREE.DoubleSide })), 0.16);
  }
  const P = new Parts();
  for (const s of [-1, 1]) P.add(cyl(0.05, 0.062, 0.2, 14), cloth, s * 0.17, 1.33, 0, [0, 0, s * 0.35]);
  P.add(cyl(0.007, 0.007, 0.3, 8), brass(kit), 0, 1.44, 0, [0, 0, PI / 2]);
  P.add(new THREE.TorusGeometry(0.03, 0.005, 6, 14, PI * 1.4), brass(kit), 0, 1.5, 0);
  g.add(P.build('percha'));
  return g;
}
const potteryShelf = (kit: Kit) => (P: Parts, y: number, i: number, room: number, w = 0.8) => {
  const blue = kit.plain('#2a4f9a', 0.25);
  for (let k = 0; k < 4; k++) {
    const x = -w / 2 + 0.13 + (k * (w - 0.26)) / 3;
    const q = (k + i * 2) % 4;
    if (q === 0) P.add(lathe([[0, 0], [0.045, 0], [0.085, 0.07], [0.075, 0.15], [0.035, 0.19], [0.045, 0.23], [0, 0.22]], 22), white(kit), x, y, 0), P.add(new THREE.TorusGeometry(0.083, 0.008, 8, 26), blue, x, y + 0.085, 0, [PI / 2, 0, 0]);
    else if (q === 1) for (let j = 0; j < 3; j++) P.add(lathe([[0, 0], [0.05, 0], [0.09, 0.03], [0.085, 0.034], [0, 0.012]], 24), j % 2 ? blue : kit.plain('#3f8a4a', 0.25), x, y + j * 0.022, 0);
    else if (q === 2) {
      // Peineta de carey, de pie
      P.add(new THREE.TorusGeometry(0.07, 0.022, 8, 20, PI), kit.plain('#7a3a16', 0.2), x, y + 0.1, 0);
      for (let j = 0; j < 7; j++) P.add(bx(0.006, 0.1, 0.006), kit.plain('#7a3a16', 0.2), x - 0.06 + j * 0.02, y + 0.05, 0);
    } else {
      // Sombrero cordobés
      P.add(cyl(0.15, 0.15, 0.008, 30), dark(kit), x, y + 0.006, 0);
      P.add(cyl(0.085, 0.09, Math.min(0.1, room), 26), dark(kit), x, y + 0.055, 0);
      P.add(cyl(0.092, 0.093, 0.02, 26), kit.plain('#b3261e', 0.6), x, y + 0.02, 0);
    }
  }
};
/** Mantón de Manila: flores bordadas y flecos. */
const shawlTex = () =>
  canvasTex(512, 512, (c) => {
    c.clearRect(0, 0, 512, 512);
    c.fillStyle = '#17120f';
    c.beginPath();
    c.moveTo(0, 0);
    c.lineTo(512, 0);
    c.lineTo(256, 400);
    c.closePath();
    c.fill();
    c.strokeStyle = '#17120f';
    c.lineWidth = 2;
    for (let i = 0; i <= 90; i++) {
      const t = i / 90;
      const x = 512 * t;
      const y = 400 * (1 - Math.abs(t - 0.5) * 2);
      c.beginPath();
      c.moveTo(x, y - 6);
      c.lineTo(x + Math.sin(i) * 3, y + 92);
      c.stroke();
    }
    const flower = (x: number, y: number, r: number, col: string) => {
      for (let k = 0; k < 9; k++) {
        const a = (k * PI * 2) / 9;
        c.fillStyle = k % 2 ? col : '#f3c9b4';
        c.beginPath();
        c.ellipse(x + Math.cos(a) * r * 0.55, y + Math.sin(a) * r * 0.55, r * 0.46, r * 0.28, a, 0, PI * 2);
        c.fill();
      }
      c.fillStyle = '#e8b23a';
      c.beginPath();
      c.arc(x, y, r * 0.24, 0, PI * 2);
      c.fill();
    };
    c.strokeStyle = '#4f8a4a';
    c.lineWidth = 5;
    for (const [a, b, d, e] of [[110, 50, 250, 150], [400, 50, 262, 150], [256, 150, 256, 330]]) {
      c.beginPath();
      c.moveTo(a, b);
      c.quadraticCurveTo((a + d) / 2, (b + e) / 2 + 40, d, e);
      c.stroke();
    }
    flower(256, 130, 62, '#c8232a');
    flower(112, 56, 40, '#d8623a');
    flower(400, 56, 40, '#d8623a');
    flower(190, 220, 30, '#e8e0d0');
    flower(322, 220, 30, '#e8e0d0');
    flower(256, 290, 38, '#c8232a');
  }, false);

function cave(ctx: PlaceCtx): PlaceOut {
  const { kit } = ctx;
  const cal = kit.textured('sa:cal', 'plaster', '#f0ebdf', { roughness: 0.95 });
  const fl = photo(kit, 'slabs', '#b5775a');
  const AX = 3.55;
  const h = hall(ctx, {
    h: 2.7, wall: cal, floor: fl, under: '#4a3427', cut: kit.plain('#b98a62', 0.95), z1: 3.1, env: 0.34,
    holes: [{ u: AX, w: 2.0, y0: 0, h: 2.3 }],
    lamp: spot('#ffdca8', 92, [1.6, 6.2, 4.6], [1.2, 0, -0.2], 46, 0.85, { shadow: true }),
  });
  const { P, S, g } = h;
  const cv = kit.mat('sa:cal2', () => {
    const m = cal.clone();
    m.side = THREE.DoubleSide;
    return m;
  });
  // La bóveda, que baja hacia las paredes
  S.add(cove(3.5, 0.42, 1), cv, 0.05, h.H, ZI, undefined);
  S.add(cove(3.5, 0.42, 4), cv, ZI, h.H, 0.05, [0, PI / 2, 0]);
  P.add(cove(3.8, 0.42, 7), cv, 3.7, h.H, ZI);
  P.add(cove(1.3, 0.42, 2), cv, ZI, h.H, 2.45, [0, PI / 2, 0]);
  // El arco del tablao, con su hondura
  P.add(archWall(2.02, 2.3, 1.8, 2.12, 0.1), cal, AX, 0, -1.8);
  const deep = 1.05;
  const sy = 2.12 - 0.9;
  P.add(bx(1.95, 2.2, 0.06), cal, AX, 1.1, -1.8 - deep);
  for (const s of [-1, 1]) P.add(bx(0.06, sy, deep), cal, AX + s * 0.93, sy / 2, -1.8 - deep / 2);
  const vault = new THREE.CylinderGeometry(0.91, 0.91, deep, 36, 1, true, PI / 2, PI);
  P.add(vault, cv, AX, sy, -1.8 - deep / 2, [PI / 2, 0, 0]);
  const boards = photo(kit, 'oldplanks', '#a8683c', { roughness: 0.55 });
  P.add(bx(1.86, 0.2, deep + 0.9), boards, AX, 0.1, -1.8 - deep / 2 + 0.45);
  P.add(bx(1.88, 0.2, 0.02), kit.plain('#7a1f1a', 0.5), AX, 0.1, -1.8 + 0.91);
  shade(g, AX, -0.95, 2.0, 0.4, 0, 0.6);
  const ch1 = rushChair(kit, '#2f6a3a');
  at(g, ch1, AX - 0.48, 0.2, -2.3, 0.35);
  at(g, rushChair(kit, '#a8261e'), AX + 0.42, 0.2, -2.35, -0.3);
  const gt = guitar(kit);
  gt.rotation.x = -0.24;
  gt.position.set(AX + 0.02, 0.2, -2.35);
  g.add(gt);
  P.add(rb(0.3, 0.47, 0.3, 0.012), kit.textured('sa:cajon', 'oak', '#c98a4a', { roughness: 0.5 }), AX - 0.05, 0.435, -1.45, [0, 0.3, 0]);
  // Cobres colgados en el fondo del arco y en la pared
  const cop = kit.plain('#c0693a', 0.25, 0.95);
  const pan = (x: number, y: number, z: number, r: number) => {
    P.add(lathe([[0, 0], [r * 0.82, 0], [r, 0.05], [r * 0.95, 0.052], [r * 0.78, 0.008], [0, 0.008]], 30), cop, x, y, z, [PI / 2, 0, 0]);
    P.add(rb(0.022, r * 1.5, 0.01, 0.004), cop, x, y + r * 1.6, z + 0.012);
  };
  [[-0.55, 1.15, 0.12], [-0.22, 1.42, 0.15], [0.16, 1.5, 0.13], [0.5, 1.22, 0.14], [-0.05, 1.02, 0.1]].forEach(([x, y, r]) => pan(AX + x, y, -1.8 - deep + 0.035, r));
  // Platos granadinos alrededor del arco
  const blue = kit.plain('#2a4f9a', 0.25);
  const green = kit.plain('#3f8a4a', 0.25);
  const dish = (x: number, y: number, r: number, i: number) => {
    P.add(cyl(r, r * 0.7, 0.03, 30), white(kit), x, y, ZI + 0.015, [PI / 2, 0, 0]);
    P.add(new THREE.TorusGeometry(r * 0.82, r * 0.07, 6, 30), i % 2 ? blue : green, x, y, ZI + 0.031);
    for (let k = 0; k < 6; k++) P.add(new THREE.SphereGeometry(r * 0.14, 8, 6).scale(1, 1, 0.25), i % 2 ? green : blue, x + Math.cos((k * PI) / 3) * r * 0.42, y + Math.sin((k * PI) / 3) * r * 0.42, ZI + 0.031);
    P.add(new THREE.SphereGeometry(r * 0.16, 8, 6).scale(1, 1, 0.25), kit.plain('#b3261e', 0.3), x, y, ZI + 0.031);
  };
  [[2.12, 1.75, 0.13], [2.3, 1.35, 0.1], [4.78, 1.95, 0.13], [2.06, 1.02, 0.09]].forEach(([x, y, r], i) => dish(x, y, r, i));
  // Los trajes en su barra y una farola de forja
  P.add(cyl(0.016, 0.016, 1.05, 12), dark(kit), 5.08, 1.7, ZI + 0.32, [0, 0, PI / 2]);
  for (const x of [4.6, 5.52]) P.add(cyl(0.014, 0.014, 0.32, 10), dark(kit), x, 1.7, ZI + 0.16, [PI / 2, 0, 0]);
  [['#b3261e', '#fbf3e6'], ['#fbf3e6', '#1c1a1a'], ['#17457a', '#fbf3e6']].forEach(([a, b], i) => at(g, flamencoDress(kit, a, b), 4.74 + i * 0.33, 0.18, ZI + 0.32, PI / 2 - 0.25));
  shade(g, 5.06, ZI + 0.35, 1.1, 0.5, 0, 0.55);
  // Mesas del público, con su vino y sus velas, y más sillas
  const table = (x: number, z: number, seed: number) => {
    P.add(roundCloth(0.36, 0.72, 0.28, seed), kit.mat('sa:mantel-rojo', () => new THREE.MeshStandardMaterial({ color: '#9a2420', roughness: 0.9, side: THREE.DoubleSide })), x, 0, z);
    P.add(cyl(0.36, 0.36, 0.012, 48), kit.plain('#9a2420', 0.9), x, 0.72, z);
    P.add(cyl(0.035, 0.05, 0.7, 14), dark(kit), x, 0.35, z);
    P.add(cyl(0.2, 0.22, 0.03, 24), dark(kit), x, 0.015, z);
    bottle(P, kit.plain('#3a2a14', 0.12), dark(kit), x - 0.12, 0.726, z - 0.1, 0.27);
    wineGlass(P, kit.mat('sa:vidrio', () => new THREE.MeshStandardMaterial({ color: '#e8eef0', roughness: 0.05, transparent: true, opacity: 0.4 })), x + 0.12, 0.726, z - 0.05, kit.plain('#d9a13a', 0.2));
    P.add(cyl(0.04, 0.035, 0.06, 18), kit.plain('#b3261e', 0.3), x + 0.02, 0.756, z + 0.13);
    P.add(new THREE.SphereGeometry(0.012, 10, 8).scale(0.8, 1.8, 0.8), glow(kit, '#ffc266', 2.4), x + 0.02, 0.8, z + 0.13);
    shade(g, x, z, 0.8, 0.8, 0, 0.6);
  };
  table(2.75, 0.75, 1);
  table(4.45, 0.95, 5);
  [[2.45, 1.35, 2.7, '#a8261e'], [3.2, 1.2, -2.5, '#2f6a3a'], [4.05, 1.5, 2.6, '#d9a13a'], [5.0, 1.45, -2.4, '#2a5a9a']].forEach(([x, z, r, c]) => {
    at(g, rushChair(kit, c as string), x as number, 0, z as number, r as number);
    shade(g, x as number, z as number, 0.42, 0.42, r as number, 0.6);
  });
  at(g, sign(0.62, 0.86, '#f1e2bd', '#8f1d18', [['TABLAO', 0.13, 64], ['LA', 0.3, 60], ['CANDELA', 0.46, 84], ['cante · toque · baile', 0.68, 36], ['SACROMONTE', 0.86, 46]]), -1.69, 1.55, 2.4, PI / 2);
  // En la pared de la escena, el mantón (si no hay nada que medir)
  if (!h.flatB && h.px > -0.4) {
    const m = decal(shawlTex(), 1.15, 1.15, { transparent: true, alphaTest: 0.35, side: THREE.DoubleSide, roughness: 0.7 });
    m.position.set(-1.0, 1.78, ZI + 0.02);
    h.shell.add(m);
  }
  // Farolillos de cobre calado
  for (const [x, y, z] of [[2.55, 2.2, 0.2], [4.6, 2.3, 0.3]] as const) {
    P.add(cyl(0.004, 0.004, h.H - y, 6), dark(kit), x, (h.H + y) / 2, z);
    P.add(cyl(0.02, 0.1, 0.09, 8), cop, x, y, z);
    P.add(cyl(0.09, 0.09, 0.17, 8), glow(kit, '#ffb65c', 1.5), x, y - 0.13, z);
    P.add(cyl(0.1, 0.04, 0.05, 8), cop, x, y - 0.24, z);
  }
  h.lights.push(
    bulb('#ffb870', 11, [0.3, 2.2, 0.4], 5.5),
    bulb('#ff9a4a', 7, [AX, 1.7, -2.05], 2.6, { around: true }),
    bulb('#ffb060', 6, [2.55, 1.9, 0.35], 3.4, { around: true }),
    bulb('#ffb060', 7, [4.6, 2.0, 0.4], 3.8, { around: true, shadow: true }),
  );
  return h.done({ bounds: [-1.85, h.X1 + 0.1, -0.21, -2.9, h.Z1], sounds: { door: [AX, 1.2, -2.6], window: [3.7, 1.6, ZI], stove: [0.9, 0.3, 0.9] } });
}

// ——— El comedor del pazo en Nochebuena ———
/** Árbol de Navidad con bolas, luces y estrella. */
function xmasTree(kit: Kit, h: number) {
  const P = new Parts();
  const r = rng(24);
  const green = kit.plain('#1f4a30', 0.95);
  P.add(cyl(0.16, 0.12, 0.26, 18), kit.plain('#8a4a2c', 0.8), 0, 0.13, 0);
  P.add(cyl(0.04, 0.05, 0.4, 10), kit.plain('#5a3a22', 0.9), 0, 0.4, 0);
  for (let i = 0; i < 7; i++) {
    const t = i / 6;
    const R = (0.36 - 0.29 * t) * h * 0.95;
    const hh = h * 0.24;
    const geo = new THREE.ConeGeometry(R, hh, 32, 4);
    const p = geo.attributes.position;
    for (let j = 0; j < p.count; j++) {
      const a = Math.atan2(p.getZ(j), p.getX(j));
      const d = Math.hypot(p.getX(j), p.getZ(j)) / R;
      const w = 1 + (Math.sin(a * 9 + i * 2) * 0.13 + (r.next() - 0.5) * 0.12) * d;
      p.setXYZ(j, p.getX(j) * w, p.getY(j) - d * d * hh * 0.1 * Math.sin(a * 9 + i * 2), p.getZ(j) * w);
    }
    geo.computeVertexNormals();
    const y = 0.42 + (h - 0.6) * t * 0.88;
    P.add(geo, green, 0, y + hh / 2 - 0.1, 0);
    const n = Math.round(12 - 8 * t);
    for (let k = 0; k < n; k++) {
      const a = (k / n) * PI * 2 + i;
      const x = Math.cos(a) * R * 0.97;
      const z = Math.sin(a) * R * 0.97;
      P.add(new THREE.SphereGeometry(0.036, 14, 10), kit.plain(['#c8232a', '#d9a13a', '#e8e4da'][(k + i) % 3], 0.18, 0.5), x, y - 0.1, z);
      P.add(new THREE.SphereGeometry(0.013, 8, 6), glow(kit, '#ffd48a', 2.2), Math.cos(a + 0.3) * R * 0.85, y - 0.02, Math.sin(a + 0.3) * R * 0.85);
    }
  }
  const st = new THREE.Shape();
  for (let k = 0; k < 10; k++) {
    const a = (k * PI) / 5 + PI / 2;
    const q = k % 2 ? 0.045 : 0.11;
    if (k) st.lineTo(Math.cos(a) * q, Math.sin(a) * q);
    else st.moveTo(Math.cos(a) * q, Math.sin(a) * q);
  }
  P.add(new THREE.ExtrudeGeometry(st, { depth: 0.02, bevelEnabled: false }), glow(kit, '#ffd060', 1.6), 0, h + 0.03, -0.01);
  return P.build('arbol');
}
/** El belén de la casa: portal, figuras, montes de corcho, río y musgo. */
function crib(kit: Kit, w: number, d: number) {
  const P = new Parts();
  const r = rng(12);
  const moss = kit.plain('#5c7a34', 1);
  const cork = kit.plain('#8a6440', 1);
  P.add(rb(w, 0.03, d, 0.01), moss, 0, 0.015, 0);
  for (let i = 0; i < 26; i++) P.add(new THREE.SphereGeometry(0.03 + r.next() * 0.04, 9, 7).scale(1.3, 0.5, 1), i % 3 ? moss : kit.plain('#7a944a', 1), (r.next() - 0.5) * (w - 0.1), 0.03, (r.next() - 0.5) * (d - 0.1));
  for (let i = 0; i < 9; i++) {
    const hh = 0.14 + r.next() * 0.2;
    P.add(new THREE.ConeGeometry(0.09 + r.next() * 0.07, hh, 6), i % 2 ? cork : kit.plain('#a07a52', 1), -w / 2 + 0.08 + (i / 8) * (w - 0.16), hh / 2 + 0.02, -d / 2 + 0.08 + r.next() * 0.05, [0, r.next() * 3, 0]);
  }
  for (let i = 0; i < 9; i++) P.add(cyl(0.035, 0.035, 0.004, 14).scale(1.7, 1, 1), kit.plain('#7fb4d8', 0.08, 0.5), -w * 0.4 + i * 0.05, 0.034, 0.02 + Math.sin(i * 0.8) * 0.05);
  // El portal
  for (const x of [-0.13, 0.13]) for (const z of [-0.08, 0.06]) P.add(cyl(0.011, 0.012, 0.22, 8), cork, 0.18 + x, 0.14, z - 0.05);
  for (const s of [-1, 1]) P.add(rb(0.2, 0.014, 0.22, 0.004), kit.plain('#c9a45a', 1), 0.18 + s * 0.082, 0.285, -0.06, [0, 0, -s * 0.5]);
  P.add(bx(0.28, 0.2, 0.01), cork, 0.18, 0.13, -0.14);
  const fig = (x: number, z: number, c: string, s = 1, hood = c) => {
    P.add(cyl(0.012 * s, 0.03 * s, 0.085 * s, 12), kit.plain(c, 0.75), x, 0.03 + 0.043 * s, z);
    P.add(new THREE.SphereGeometry(0.015 * s, 12, 9), kit.plain('#e0b48e', 0.7), x, 0.03 + 0.1 * s, z + 0.003);
    P.add(new THREE.SphereGeometry(0.0175 * s, 12, 8, 0, PI * 2, 0, PI * 0.55), kit.plain(hood, 0.75), x, 0.031 + 0.102 * s, z - 0.002);
  };
  fig(0.12, -0.02, '#3a62a8', 1.05, '#f0ece0');
  fig(0.25, -0.02, '#7a4a2a', 1.15, '#4a3020');
  P.add(rb(0.05, 0.024, 0.034, 0.006), kit.plain('#d9b45a', 1), 0.185, 0.045, 0.02);
  P.add(new THREE.SphereGeometry(0.01, 10, 8), kit.plain('#e8c0a0', 0.7), 0.185, 0.064, 0.02);
  [[-0.1, 0.16, '#a8322a'], [0.0, 0.2, '#2f7a4a'], [-0.2, 0.2, '#6a3a8a'], [0.42, 0.12, '#8a6a4a'], [-0.42, 0.12, '#c9a45a']].forEach(([x, z, c]) => fig(x as number, z as number, c as string, 1, '#d9b45a'));
  // La lavandera de barro, junto al río: la figura que sobra
  fig(-0.3, 0.1, '#b5663a', 1.1, '#c4754a');
  for (let i = 0; i < 6; i++) {
    const x = 0.3 + (i % 3) * 0.08;
    const z = 0.14 + Math.floor(i / 3) * 0.06;
    P.add(new THREE.SphereGeometry(0.019, 10, 8).scale(1.4, 1, 0.9), kit.plain('#f2efe6', 1), x, 0.055, z);
    P.add(new THREE.SphereGeometry(0.009, 8, 6), kit.plain('#3a322c', 1), x + 0.026, 0.064, z);
  }
  P.add(new THREE.SphereGeometry(0.018, 10, 8), glow(kit, '#ffe08a', 2.4), 0.18, 0.37, -0.04);
  for (let i = 0; i < 12; i++) P.add(new THREE.SphereGeometry(0.007, 8, 6), glow(kit, ['#ffd48a', '#ff7a5a', '#7ac8ff'][i % 3], 2), -w / 2 + 0.05 + (i * (w - 0.1)) / 11, 0.05, d / 2 - 0.02);
  return P.build('belen');
}
/** Guirnalda de acebo entre dos puntos. */
function garland(kit: Kit, P: Parts, x0: number, x1: number, y: number, z: number, sag: number) {
  const n = Math.round((x1 - x0) / 0.055);
  const r = rng(9);
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const yy = y - sag * 4 * t * (1 - t);
    P.add(new THREE.SphereGeometry(0.045, 8, 6).scale(1.2, 0.75, 0.75), kit.plain(i % 2 ? '#24502f' : '#2f6438', 0.9), x0 + (x1 - x0) * t, yy + (r.next() - 0.5) * 0.02, z, [r.next() * 3, r.next() * 3, 0]);
    if (i % 4 === 1) P.add(new THREE.SphereGeometry(0.015, 9, 7), kit.plain('#c8232a', 0.3), x0 + (x1 - x0) * t, yy + 0.02, z + 0.04);
    if (i % 4 === 3) P.add(new THREE.SphereGeometry(0.011, 8, 6), glow(kit, '#ffd48a', 2.2), x0 + (x1 - x0) * t, yy + 0.01, z + 0.045);
  }
}
const chinaShelf = (kit: Kit) => (P: Parts, y: number, i: number, _room: number, w = 0.8) => {
  const n = Math.max(3, Math.round(w / 0.24));
  const rim = kit.plain('#2a4f9a', 0.25);
  for (let k = 0; k < n; k++) {
    const x = -w / 2 + (w * (k + 0.5)) / n;
    if (i % 2) {
      P.add(cyl(0.095, 0.07, 0.014, 30), kit.plain('#f8f7f2', 0.15), x, y + 0.095, -0.08, [PI / 2 - 0.16, 0, 0]);
      P.add(new THREE.TorusGeometry(0.082, 0.006, 6, 30), rim, x, y + 0.095, -0.071, [-0.16, 0, 0]);
    } else if (k % 2) {
      P.add(lathe([[0, 0], [0.04, 0], [0.075, 0.05], [0.07, 0.11], [0.04, 0.13], [0, 0.145]], 24), kit.plain('#f8f7f2', 0.15), x, y, 0);
      P.add(cyl(0.008, 0.013, 0.09, 8), kit.plain('#f8f7f2', 0.15), x + 0.09, y + 0.085, 0, [0, 0, -0.9]);
    } else for (let j = 0; j < 4; j++) P.add(cyl(0.085, 0.06, 0.012, 26), j % 2 ? rim : kit.plain('#f8f7f2', 0.15), x, y + 0.006 + j * 0.013, 0);
  }
};

function nativity(ctx: PlaceCtx): PlaceOut {
  const { kit } = ctx;
  const stone = photo(kit, 'stone', '#c9c3b6');
  const w = wood(kit);
  const fl = kit.textured('sa:castano', 'woodFloor', '#a8764a', { roughness: 0.5 });
  const h = hall(ctx, {
    h: 2.9, z1: 3.1, wall: stone, base: { m: w, h: 0.95, cap: w }, top: w, floor: fl, under: '#2a211b', cut: kit.plain('#8f887a', 0.95), env: 0.32,
    win: { u: 0.0, w: 0.95, y0: 1.05, h: 1.15 }, frame: w, drapes: kit.fabric('#7a1f22', 0.95), rod: brass(kit),
    lamp: spot('#ffd9a4', 88, [1.6, 6.2, 4.6], [1.2, 0, -0.2], 46, 0.85, { shadow: true }),
  });
  const { P, S, g } = h;
  // Vigas del techo, cortadas sobre la pared
  for (const x of [-1.2, 0, 1.2]) S.add(rb(0.16, 0.18, 0.4, 0.015), w, x, h.H - 0.14, ZI + 0.2);
  for (const x of [2.4, 3.6, 4.8]) P.add(rb(0.16, 0.18, 0.4, 0.015), w, x, h.H - 0.14, ZI + 0.2);
  // La chimenea grande, con su guirnalda, los calcetines y las velas de la repisa
  const fx = 3.15;
  const f = fireplace(kit, photo(kit, 'stone', '#d8d2c4'));
  f.name = 'chimenea';
  f.scale.setScalar(1.12);
  at(g, f, fx, 0, ZI);
  P.add(bx(1.25, h.H - 1.32, 0.3), stone, fx, (h.H + 1.32) / 2, ZI + 0.15);
  garland(kit, P, fx - 0.95, fx + 0.95, 1.4, ZI + 0.5, 0.14);
  ['#b3261e', '#2f6438', '#b3261e'].forEach((c, i) => {
    const x = fx - 0.42 + i * 0.42;
    P.add(rb(0.1, 0.22, 0.035, 0.014), kit.fabric(c), x, 1.1, ZI + 0.55);
    P.add(rb(0.17, 0.085, 0.036, 0.016), kit.fabric(c), x + 0.035, 1.0, ZI + 0.55);
    P.add(rb(0.12, 0.05, 0.042, 0.014), white(kit), x, 1.215, ZI + 0.55);
  });
  for (const x of [-0.75, -0.62, 0.68]) candle(kit, P, fx + x, 1.35, ZI + 0.3, 0.14 + Math.abs(x) * 0.1);
  P.add(rb(0.62, 0.78, 0.03, 0.008), gilt(kit), fx, 2.15, ZI + 0.32);
  at(g, decal(ancestor(), 0.52, 0.68, { roughness: 0.45 }), fx, 2.15, ZI + 0.339);
  // La butaca del patriarca, vuelta al fuego
  at(g, wingChair(kit, kit.leather('#6a2e22')), 2.45, 0, -0.35, 2.75);
  shade(g, 2.45, -0.35, 0.8, 0.8);
  // El árbol y los regalos
  at(g, xmasTree(kit, 2.25), 5.0, 0, -0.98);
  shade(g, 5.0, -0.98, 1.4, 1.2);
  [[4.45, -0.55, 0.3, 0.2, '#b3261e', '#e8c36a'], [4.72, -0.3, 0.22, 0.16, '#2f6438', '#f2ead6'], [5.15, -0.28, 0.32, 0.12, '#e8e0d0', '#b3261e']].forEach(([x, z, s, hh, c, k]) => {
    const [X, Z, D, HH] = [x, z, s, hh] as number[];
    P.add(rb(D, HH, D * 0.8, 0.008), kit.plain(c as string, 0.4), X, HH / 2, Z, [0, X, 0]);
    P.add(rb(D + 0.004, HH + 0.004, 0.035, 0.002), kit.plain(k as string, 0.35), X, HH / 2, Z, [0, X, 0]);
    P.add(rb(0.035, HH + 0.004, D * 0.8 + 0.004, 0.002), kit.plain(k as string, 0.35), X, HH / 2, Z, [0, X, 0]);
    for (const q of [-1, 1]) P.add(new THREE.TorusGeometry(0.03, 0.009, 6, 14), kit.plain(k as string, 0.35), X + q * 0.03, HH + 0.02, Z, [0.4, X, 0]);
  });
  // La mesa de la cena, puesta, con la queimada en el centro
  const TX = 3.75;
  const TZ = 1.35;
  const linen = kit.fabric('#f2eee4', 0.95);
  P.add(rb(2.3, 0.035, 1.0, 0.012), linen, TX, 0.755, TZ);
  for (const s of [-1, 1]) {
    P.add(rb(2.3, 0.24, 0.014, 0.004), linen, TX, 0.65, TZ + s * 0.493);
    P.add(rb(0.014, 0.24, 1.0, 0.004), linen, TX + s * 1.143, 0.65, TZ);
    for (const z of [-1, 1]) P.add(cyl(0.035, 0.028, 0.74, 12), w, TX + s * 1.02, 0.37, TZ + z * 0.38);
  }
  P.add(rb(2.34, 0.006, 0.26, 0.002), kit.fabric('#9a2420', 0.95), TX, 0.776, TZ);
  shade(g, TX, TZ, 2.3, 1.05, 0, 0.55);
  for (const x of [-0.72, 0, 0.72])
    for (const s of [-1, 1] as const) {
      plate(kit, P, TX + x, 0.775, TZ + s * 0.33);
      cutlery(kit, P, TX + x, 0.775, TZ + s * 0.33, s);
      wineGlass(P, kit.mat('sa:vidrio', () => new THREE.MeshStandardMaterial({ color: '#e8eef0', roughness: 0.05, transparent: true, opacity: 0.4 })), TX + x + 0.16, 0.775, TZ + s * 0.2, kit.plain('#5a0f18', 0.2));
      chair(kit, P, TX + x, TZ + s * 0.72, s);
    }
  P.add(lathe([[0, 0], [0.09, 0], [0.13, 0.05], [0.15, 0.12], [0.135, 0.12], [0.11, 0.05], [0, 0.04]], 30), kit.plain('#b5673a', 0.6), TX - 0.36, 0.78, TZ);
  for (let i = 0; i < 9; i++) P.add(new THREE.ConeGeometry(0.022, 0.1 + (i % 3) * 0.045, 9), glow(kit, i % 3 ? '#4a7aff' : '#a8c8ff', 1.9), TX - 0.36 + Math.cos(i * 0.9) * 0.06, 0.94, TZ + Math.sin(i * 0.9) * 0.06);
  P.add(rb(0.34, 0.05, 0.2, 0.02), kit.plain('#9a5a2a', 0.7), TX + 0.36, 0.8, TZ);
  for (const x of [-0.95, 0.75]) {
    P.add(lathe([[0, 0], [0.05, 0], [0.015, 0.03], [0.012, 0.14], [0.03, 0.17], [0, 0.17]], 18), brass(kit), TX + x, 0.78, TZ);
    candle(kit, P, TX + x, 0.945, TZ, 0.17);
  }
  at(g, chandelier(kit, 0.75), TX, 2.05, TZ - 0.2);
  // El belén, en su mesa del rincón de la izquierda
  P.add(rb(0.62, 0.04, 1.2, 0.01), w, -1.33, 0.78, 2.4);
  for (const z of [-0.5, 0.5]) for (const x of [-0.24, 0.24]) P.add(cyl(0.026, 0.022, 0.76, 10), w, -1.33 + x, 0.38, 2.4 + z);
  at(g, crib(kit, 1.15, 0.56), -1.33, 0.8, 2.4, PI / 2);
  shade(g, -1.33, 2.4, 0.62, 1.2);
  h.lights.push(
    bulb('#ffc07a', 8, [0.4, 2.2, 0.4], 5),
    bulb('#ff7a2a', 9, [fx, 0.6, ZI + 0.85], 3.4, { around: true, shadow: true }),
    bulb('#ffd49a', 8, [TX, 2.0, TZ - 0.2], 4, { around: true }),
    bulb('#5a86ff', 0.5, [TX - 0.36, 1.15, TZ], 1.6, { around: true }),
    bulb('#ffd48a', 2.2, [-1.0, 1.45, 2.4], 1.8, { around: true }),
    bulb('#ffcf8a', 2.4, [4.5, 1.4, -0.3], 2.2, { around: true }),
  );
  return h.done({ sounds: { door: [0, 1.2, h.Z1 - 0.2], window: [h.win?.u ?? 0, 1.6, ZI], stove: [fx, 0.6, ZI + 0.4] } });
}

/** Retrato al óleo del abuelo del pazo: gabán oscuro, barba blanca y fondo de claroscuro. */
const ancestor = () =>
  canvasTex(260, 340, (c) => {
    const bg = c.createRadialGradient(90, 120, 10, 130, 170, 230);
    bg.addColorStop(0, '#7a5c3c');
    bg.addColorStop(0.5, '#4a3524');
    bg.addColorStop(1, '#1c140f');
    c.fillStyle = bg;
    c.fillRect(0, 0, 260, 340);
    const blob = (x: number, y: number, a: number, b: number, col: string, rot = 0) => {
      c.fillStyle = col;
      c.beginPath();
      c.ellipse(x, y, a, b, rot, 0, PI * 2);
      c.fill();
    };
    // Hombros, solapas, camisa y corbatín
    c.fillStyle = '#1d2029';
    c.beginPath();
    c.moveTo(18, 340);
    c.quadraticCurveTo(24, 238, 98, 214);
    c.lineTo(166, 214);
    c.quadraticCurveTo(236, 238, 244, 340);
    c.closePath();
    c.fill();
    c.fillStyle = '#e9dfca';
    c.beginPath();
    c.moveTo(108, 206);
    c.lineTo(156, 206);
    c.lineTo(134, 300);
    c.closePath();
    c.fill();
    for (const s of [-1, 1]) {
      c.fillStyle = '#2c303c';
      c.beginPath();
      c.moveTo(132 + s * 28, 206);
      c.lineTo(132 + s * 56, 236);
      c.lineTo(133, 318);
      c.closePath();
      c.fill();
    }
    blob(132, 226, 17, 8, '#5a1a1c');
    // Cabeza, con la luz por la izquierda
    blob(132, 190, 26, 30, '#b98560');
    blob(132, 138, 43, 56, '#c9966e');
    blob(118, 132, 27, 44, 'rgba(240,196,152,0.6)');
    blob(162, 146, 14, 42, 'rgba(90,50,30,0.4)');
    blob(90, 144, 7, 13, '#bd8862');
    blob(174, 144, 7, 13, '#96684a');
    // Pelo y barba blancos
    for (const s of [-1, 1]) blob(132 + s * 39, 122, 9, 29, '#cfc8ba', s * -0.12);
    blob(132, 86, 37, 14, '#d8d2c4');
    blob(132, 186, 36, 36, '#d3ccbd');
    blob(122, 190, 22, 30, '#ebe5d8');
    blob(132, 160, 25, 8, '#f0eadd');
    blob(132, 170, 12, 3.4, '#8a4a3c');
    // Cejas, ojos y nariz
    for (const s of [-1, 1]) {
      blob(132 + s * 17, 123, 12, 3.6, '#ded7c8', s * 0.14);
      blob(132 + s * 17, 133, 8, 4.4, '#efe6d6');
      blob(131 + s * 17, 133, 3.8, 4, '#2c2620');
    }
    blob(133, 146, 7.5, 13, '#b98058');
    blob(130, 143, 3.5, 11, '#e2b088');
    const v = c.createRadialGradient(130, 160, 90, 130, 170, 230);
    v.addColorStop(0, 'rgba(20,10,4,0)');
    v.addColorStop(1, 'rgba(20,10,4,0.65)');
    c.fillStyle = v;
    c.fillRect(0, 0, 260, 340);
  });

// ——— Le Train Bleu ———
/** Fresco de paisaje: costa mediterránea, montañas o el puerto, con la pincelada del 1900. */
function fresco(kind: number, W = 640, H = 420) {
  return canvasTex(W, H, (c) => {
    const r = rng(70 + kind);
    const sky = c.createLinearGradient(0, 0, 0, H * 0.6);
    const tones = [['#7fa4c8', '#f3dcae'], ['#8f86b0', '#f4b98a'], ['#6f9cc4', '#dfeaf0'], ['#4a6a9c', '#f0a878'], ['#9ab0b8', '#f6e6c2']][kind % 5];
    sky.addColorStop(0, tones[0]);
    sky.addColorStop(1, tones[1]);
    c.fillStyle = sky;
    c.fillRect(0, 0, W, H);
    for (let i = 0; i < 26; i++) {
      c.fillStyle = `rgba(255,248,232,${0.1 + r.next() * 0.2})`;
      c.beginPath();
      c.ellipse(r.next() * W, H * (0.08 + r.next() * 0.28), 30 + r.next() * 70, 8 + r.next() * 14, 0, 0, PI * 2);
      c.fill();
    }
    const ridge = (y: number, amp: number, col: string, seed: number) => {
      c.fillStyle = col;
      c.beginPath();
      c.moveTo(0, H);
      for (let x = 0; x <= W; x += 6) c.lineTo(x, y - amp * (0.5 + 0.5 * Math.sin(x / 71 + seed)) - amp * 0.4 * Math.sin(x / 23 + seed * 2) - amp * 0.12 * Math.sin(x / 7 + seed));
      c.lineTo(W, H);
      c.closePath();
      c.fill();
    };
    const far = ['#8ea3b8', '#9a86a0', '#dfe8f0', '#6a6a94', '#a3b0a8'][kind % 5];
    ridge(H * 0.52, H * [0.2, 0.09, 0.34, 0.12, 0.26][kind % 5], far, 1 + kind * 2.3);
    ridge(H * 0.57, H * [0.12, 0.05, 0.16, 0.05, 0.1][kind % 5], ['#7c8f86', '#7a6a80', '#7f97ac', '#4f5478', '#6f8a6a'][kind % 5], 3 + kind * 1.7);
    // El mar o el lago
    const sea = c.createLinearGradient(0, H * 0.56, 0, H * 0.84);
    sea.addColorStop(0, ['#9cc0c4', '#eab48e', '#b8d4dc', '#d89a80', '#a8c8b4'][kind % 5]);
    sea.addColorStop(1, ['#2f7a94', '#4a5a8a', '#2a6a8e', '#2c3f70', '#3a806a'][kind % 5]);
    c.fillStyle = sea;
    c.fillRect(0, H * 0.57, W, H * 0.3);
    for (let i = 0; i < 90; i++) {
      c.fillStyle = `rgba(250,240,210,${0.12 + r.next() * 0.22})`;
      c.fillRect(r.next() * W, H * (0.58 + r.next() * 0.25), 12 + r.next() * 34, 1.6);
    }
    for (let i = 0; i < 4; i++) {
      const x = W * (0.2 + i * 0.17 + r.next() * 0.06);
      const y = H * (0.62 + r.next() * 0.1);
      const s = 0.6 + r.next() * 0.7;
      c.fillStyle = '#f8f0dc';
      c.beginPath();
      c.moveTo(x, y);
      c.lineTo(x, y - 40 * s);
      c.lineTo(x + 20 * s, y);
      c.closePath();
      c.fill();
      c.fillStyle = '#6a4630';
      c.fillRect(x - 12 * s, y, 36 * s, 4 * s);
    }
    // La orilla: tierra, matas floridas, un pino o unas palmeras, y las casas
    ridge(H * 0.9, H * 0.08, '#a88a52', 5 + kind);
    for (let i = 0; i < 9; i++) {
      const x = W * ((kind % 2 ? 0.56 : 0.44) + i * 0.045 * (640 / W));
      const hh = 26 + r.next() * 34;
      c.fillStyle = ['#f0dcb4', '#e8c79a', '#f6ead0'][i % 3];
      c.fillRect(x, H * 0.86 - hh, 26, hh + 8);
      c.fillStyle = '#b5603a';
      c.fillRect(x - 2, H * 0.86 - hh - 6, 30, 7);
      c.fillStyle = '#6a5a4a';
      c.fillRect(x + 6, H * 0.86 - hh + 8, 5, 8);
      c.fillRect(x + 16, H * 0.86 - hh + 8, 5, 8);
    }
    for (let i = 0; i < 260; i++) {
      c.fillStyle = ['#5a7a3a', '#7c9a4a', '#3f6236', '#c8504a', '#e8b0b8'][Math.floor(r.next() * 5)];
      c.beginPath();
      c.ellipse(r.next() * W, H * (0.88 + r.next() * 0.12), 5 + r.next() * 9, 4 + r.next() * 5, r.next() * 3, 0, PI * 2);
      c.fill();
    }
    const palm = (x: number, y: number, hh: number) => {
      c.strokeStyle = '#6a4a30';
      c.lineWidth = 7;
      c.beginPath();
      c.moveTo(x, y);
      c.quadraticCurveTo(x + 12, y - hh * 0.5, x + 4, y - hh);
      c.stroke();
      c.lineWidth = 5;
      for (let k = 0; k < 11; k++) {
        const a = -PI * (0.02 + k * 0.096);
        c.strokeStyle = k % 2 ? '#4a7040' : '#6a8c4a';
        c.beginPath();
        c.moveTo(x + 4, y - hh);
        c.quadraticCurveTo(x + 4 + Math.cos(a) * 34, y - hh + Math.sin(a) * 34, x + 4 + Math.cos(a) * 62, y - hh + Math.sin(a) * 40 + 30);
        c.stroke();
      }
    };
    const pine = (x: number, y: number, hh: number) => {
      c.strokeStyle = '#5a3c28';
      c.lineWidth = 9;
      c.beginPath();
      c.moveTo(x, y);
      c.quadraticCurveTo(x - 16, y - hh * 0.5, x + 6, y - hh);
      c.stroke();
      for (let k = 0; k < 16; k++) {
        c.fillStyle = k % 2 ? '#3f6236' : '#54783f';
        c.beginPath();
        c.ellipse(x + 6 + (r.next() - 0.5) * 120, y - hh - r.next() * 34, 34, 15, 0, 0, PI * 2);
        c.fill();
      }
    };
    if (kind % 2) {
      palm(W * 0.13, H * 0.96, H * 0.52);
      palm(W * 0.24, H * 0.98, H * 0.4);
    } else pine(W * 0.17, H * 0.98, H * 0.56);
    if (kind === 3) {
      // Un faro encendido en la punta
      const fx = W * 0.72;
      const fy = H * 0.72;
      c.fillStyle = '#5a4a44';
      c.beginPath();
      c.ellipse(fx, fy, 70, 16, 0, 0, PI * 2);
      c.fill();
      const beam = c.createLinearGradient(fx, 0, 0, 0);
      beam.addColorStop(0, 'rgba(255,240,180,0.75)');
      beam.addColorStop(1, 'rgba(255,240,180,0)');
      c.fillStyle = beam;
      c.beginPath();
      c.moveTo(fx, fy - 160);
      c.lineTo(0, fy - 240);
      c.lineTo(0, fy - 130);
      c.closePath();
      c.fill();
      c.fillStyle = '#f4ead6';
      c.beginPath();
      c.moveTo(fx - 17, fy);
      c.lineTo(fx - 10, fy - 150);
      c.lineTo(fx + 10, fy - 150);
      c.lineTo(fx + 17, fy);
      c.closePath();
      c.fill();
      c.fillStyle = '#b5402e';
      c.fillRect(fx - 14, fy - 62, 28, 24);
      c.fillRect(fx - 12, fy - 116, 24, 22);
      c.fillRect(fx - 12, fy - 180, 24, 8);
      c.fillStyle = '#ffe9a8';
      c.fillRect(fx - 8, fy - 172, 16, 22);
    }
    // Barniz
    c.fillStyle = 'rgba(190,140,60,0.12)';
    c.fillRect(0, 0, W, H);
  });
}
/** Un cuadro del comedor: el fresco en su marco dorado con rosetas. */
function mural(kit: Kit, kind: number, w: number, h: number) {
  const g = new THREE.Group();
  const P = new Parts();
  const m = gilt(kit);
  for (const s of [-1, 1]) {
    P.add(rb(w + 0.16, 0.09, 0.06, 0.02), m, 0, s * (h / 2 + 0.035), 0.02);
    P.add(rb(0.09, h + 0.16, 0.06, 0.02), m, s * (w / 2 + 0.035), 0, 0.02);
    for (const t of [-1, 1]) P.add(new THREE.SphereGeometry(0.065, 14, 10).scale(1, 1, 0.55), m, s * (w / 2 + 0.035), t * (h / 2 + 0.035), 0.045);
  }
  P.add(new THREE.SphereGeometry(0.1, 16, 12).scale(1.5, 0.8, 0.5), m, 0, h / 2 + 0.07, 0.045);
  for (const s of [-1, 1]) P.add(new THREE.TorusGeometry(0.07, 0.018, 8, 20, PI * 1.5), m, s * 0.2, h / 2 + 0.06, 0.045, [0, 0, s > 0 ? -0.4 : PI + 0.4 - PI / 2]);
  g.add(P.build('marco-dorado'));
  const q = decal(h > w ? fresco(kind, 520, 640) : fresco(kind), w, h, { roughness: 0.6 });
  q.position.z = 0.012;
  g.add(q);
  return g;
}
/** Banqueta corrida de cuero azul con su barra de latón. */
function banquette(kit: Kit, w: number, d: number) {
  const P = new Parts();
  const l = kit.plain('#234a8c', 0.38);
  const m = wood(kit);
  P.add(rb(w, 0.16, d - 0.08, 0.012), m, 0, 0.08, 0.02);
  const n = Math.max(2, Math.round(w / 0.62));
  for (let i = 0; i < n; i++) {
    const x = -w / 2 + (w * (i + 0.5)) / n;
    P.add(rb(w / n - 0.012, 0.28, d - 0.2, 0.06, 3), l, x, 0.32, 0.06);
    P.add(rb(w / n - 0.012, 0.6, 0.16, 0.06, 3), l, x, 0.74, -d / 2 + 0.17, [-0.1, 0, 0]);
    for (const a of [-1, 0, 1]) for (const y of [0.64, 0.84]) P.add(new THREE.SphereGeometry(0.012, 8, 6), brass(kit), x + a * (w / n) * 0.28, y, -d / 2 + 0.262 - (y - 0.74) * 0.1);
  }
  P.add(rb(w, 1.08, 0.05, 0.01), m, 0, 0.54, -d / 2 + 0.03);
  P.add(rb(w + 0.04, 0.04, 0.12, 0.012), m, 0, 1.1, -d / 2 + 0.06);
  for (const s of [-1, 1]) {
    P.add(rb(0.05, 0.62, d - 0.06, 0.012), m, s * (w / 2 - 0.02), 0.31, 0);
    P.add(cyl(0.012, 0.012, 0.18, 8), brass(kit), s * (w / 2 - 0.1), 1.2, -d / 2 + 0.06);
  }
  P.add(cyl(0.013, 0.013, w - 0.2, 10), brass(kit), 0, 1.29, -d / 2 + 0.06, [0, 0, PI / 2]);
  return P.build('banqueta');
}
const glassware = (kit: Kit) => (P: Parts, y: number, i: number, room: number, w = 0.8) => {
  const n = Math.max(4, Math.round(w / 0.11));
  const gl = kit.mat('sa:vidrio', () => new THREE.MeshStandardMaterial({ color: '#e8eef0', roughness: 0.05, transparent: true, opacity: 0.4 }));
  for (let k = 0; k < n; k++) {
    const x = -w / 2 + (w * (k + 0.5)) / n;
    if (i % 2) for (const z of [-0.07, 0.07]) wineGlass(P, gl, x, y, z);
    else bottle(P, kit.plain(['#23402a', '#3a1c14', '#6a4a1c', '#1c2c44'][(k + i) % 4], 0.12), kit.plain(k % 3 ? '#8f1d18' : '#c9a24a', 0.4), x, y, 0, Math.min(0.3, room));
  }
};
/** El vestíbulo de la estación de noche, tras el ventanal: bóveda de hierro, reloj y un tren en el andén. */
const station = () =>
  canvasTex(640, 768, (c) => {
    const k = c.createLinearGradient(0, 0, 0, 768);
    k.addColorStop(0, '#0c1426');
    k.addColorStop(0.5, '#2a3048');
    k.addColorStop(1, '#4a3a30');
    c.fillStyle = k;
    c.fillRect(0, 0, 640, 768);
    // La marquesina, en fuga hacia el centro
    c.strokeStyle = '#56607a';
    for (let i = 0; i < 9; i++) {
      const s = 1 - i * 0.1;
      c.lineWidth = 9 * s;
      c.beginPath();
      c.ellipse(320, 470 - i * 6, 430 * s * s + 60, 380 * s * s + 40, 0, PI, PI * 2);
      c.stroke();
    }
    c.lineWidth = 2;
    for (let i = 0; i <= 14; i++) {
      const a = PI + (i * PI) / 14;
      c.beginPath();
      c.moveTo(320 + Math.cos(a) * 120, 422 + Math.sin(a) * 100);
      c.lineTo(320 + Math.cos(a) * 520, 470 + Math.sin(a) * 430);
      c.stroke();
    }
    for (let i = 0; i < 6; i++)
      for (const s of [-1, 1]) {
        const x = 320 + s * (60 + i * 46);
        const y = 420 - i * 34;
        const q = c.createRadialGradient(x, y, 0, x, y, 26 + i * 9);
        q.addColorStop(0, 'rgba(255,226,160,0.95)');
        q.addColorStop(1, 'rgba(255,200,120,0)');
        c.fillStyle = q;
        c.fillRect(x - 80, y - 80, 160, 160);
      }
    // Andenes y vías
    c.fillStyle = '#6a5a4a';
    c.beginPath();
    c.moveTo(300, 470);
    c.lineTo(350, 470);
    c.lineTo(560, 768);
    c.lineTo(150, 768);
    c.closePath();
    c.fill();
    c.fillStyle = 'rgba(255,220,150,0.18)';
    c.fillRect(290, 500, 70, 268);
    // El tren azul, a la derecha
    c.fillStyle = '#1c3f7a';
    c.beginPath();
    c.moveTo(362, 440);
    c.lineTo(640, 250);
    c.lineTo(640, 768);
    c.lineTo(560, 740);
    c.lineTo(362, 480);
    c.closePath();
    c.fill();
    c.strokeStyle = '#d9b45a';
    c.lineWidth = 5;
    c.beginPath();
    c.moveTo(362, 463);
    c.lineTo(640, 560);
    c.stroke();
    c.fillStyle = '#ffd88a';
    for (let i = 0; i < 5; i++) {
      const x = 384 + i * i * 13 + i * 12;
      const w = 12 + i * 11;
      c.beginPath();
      c.moveTo(x, 446 - i * 17);
      c.lineTo(x + w, 440 - i * 25);
      c.lineTo(x + w, 474 + i * 7);
      c.lineTo(x, 464 + i * 3);
      c.closePath();
      c.fill();
    }
    // El reloj de la estación
    c.fillStyle = '#20242e';
    c.beginPath();
    c.arc(208, 330, 50, 0, PI * 2);
    c.fill();
    c.fillStyle = '#fff4d8';
    c.beginPath();
    c.arc(208, 330, 42, 0, PI * 2);
    c.fill();
    c.strokeStyle = '#1a1a1a';
    c.lineWidth = 5;
    c.beginPath();
    c.moveTo(208, 330);
    c.lineTo(182, 316);
    c.moveTo(208, 330);
    c.lineTo(220, 300);
    c.stroke();
  });

function bleu(ctx: PlaceCtx): PlaceOut {
  const { kit } = ctx;
  const cream = kit.textured('sa:crema', 'plaster', '#ead9b4', { roughness: 0.7 });
  const w = wood(kit);
  const fl = photo(kit, 'herringbone', '#a8764a', { roughness: 0.4 });
  const h = hall(ctx, {
    h: 3.3, x1: 5.8, z1: 3.1, wall: cream, base: { m: w, h: 1.0, cap: brass(kit) }, top: gilt(kit), floor: fl, under: '#2a1f18', cut: kit.plain('#b99a62', 0.8), env: 0.36,
    view: { r: 10.3, target: [1.4, 0.85, 0.2] },
    lamp: spot('#ffdfb0', 100, [1.6, 6.6, 4.6], [1.2, 0, -0.2], 46, 0.85, { shadow: true }),
  });
  const { P, S, g } = h;
  const m = gilt(kit);
  // Pilastras doradas y frescos
  const pil = (A: Parts, x: number) => {
    A.add(rb(0.2, h.H - 1.2, 0.05, 0.012), kit.plain('#f4e8cc', 0.6), x, (h.H + 0.95) / 2, ZI + 0.02);
    A.add(rb(0.12, h.H - 1.6, 0.012, 0.004), m, x, (h.H + 0.95) / 2, ZI + 0.048);
    A.add(rb(0.27, 0.14, 0.1, 0.02), m, x, h.H - 0.24, ZI + 0.05);
    A.add(rb(0.25, 0.08, 0.08, 0.015), m, x, 1.1, ZI + 0.04);
  };
  for (const x of [2.0, 3.72, 5.55]) pil(P, x);
  if (!h.flatB) {
    at(h.shell, mural(kit, 0, 1.5, 0.92), -0.82, 2.42, ZI + 0.004);
    at(h.shell, mural(kit, 1, 1.5, 0.92), 0.92, 2.42, ZI + 0.004);
  }
  if (!h.flatL) at(h.shell, mural(kit, 2, 1.9, 0.92), ZI + 0.004, 2.42, 0, PI / 2);
  at(g, mural(kit, 3, 1.3, 1.6), 2.86, 2.08, ZI + 0.004);
  at(g, mural(kit, 4, 0.9, 0.92), -1.69, 2.42, 2.45, PI / 2);
  // El ventanal sobre la estación
  const WX = 4.63;
  const vt = station();
  const pane = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 1.9), new THREE.MeshStandardMaterial({ map: vt, emissive: '#ffffff', emissiveMap: vt, emissiveIntensity: 0.75, roughness: 0.1 }));
  at(g, pane, WX, 2.05, ZI + 0.006);
  for (const s of [-1, 1]) {
    P.add(rb(0.09, 2.05, 0.07, 0.015), m, WX + s * 0.73, 2.05, ZI + 0.03);
    P.add(rb(1.55, 0.09, 0.07, 0.015), m, WX, 2.05 + s * 0.98, ZI + 0.03);
  }
  P.add(rb(0.05, 1.9, 0.03, 0.006), w, WX, 2.05, ZI + 0.02);
  for (const y of [1.6, 2.35]) P.add(rb(1.4, 0.035, 0.03, 0.006), w, WX, y, ZI + 0.02);
  // Banquetas y mesas puestas
  at(g, banquette(kit, 1.7, 0.7), 2.85, 0, ZI + 0.36);
  at(g, banquette(kit, 1.55, 0.7), 4.63, 0, ZI + 0.36);
  shade(g, 3.7, ZI + 0.36, 3.5, 0.75, 0, 0.6);
  const linen = kit.mat('sa:hilo', () => new THREE.MeshStandardMaterial({ color: '#f6f2e8', roughness: 0.95, side: THREE.DoubleSide }));
  const gl = kit.mat('sa:vidrio', () => new THREE.MeshStandardMaterial({ color: '#e8eef0', roughness: 0.05, transparent: true, opacity: 0.4 }));
  const set = (x: number, z: number, seed: number, chairs: [number, number, 1 | -1][]) => {
    P.add(roundCloth(0.46, 0.76, 0.46, seed), linen, x, 0, z);
    P.add(cyl(0.46, 0.46, 0.012, 60), linen, x, 0.758, z);
    P.add(cyl(0.05, 0.06, 0.5, 12), w, x, 0.25, z);
    P.add(cyl(0.24, 0.26, 0.03, 24), w, x, 0.015, z);
    for (const [a, r] of [[0, 1], [PI, 2]] as const) {
      const px = x + Math.sin(a) * 0.28;
      const pz = z + Math.cos(a) * 0.28;
      plate(kit, P, px, 0.766, pz);
      P.add(new THREE.TorusGeometry(0.115, 0.004, 6, 34), m, px, 0.782, pz, [PI / 2, 0, 0]);
      cutlery(kit, P, px, 0.766, pz, r === 1 ? 1 : -1);
      wineGlass(P, gl, x + (r === 1 ? 0.22 : -0.22), 0.766, z + Math.cos(a) * 0.12, r === 1 ? kit.plain('#5a0f18', 0.2) : undefined);
    }
    // Lamparita de latón con pantalla
    P.add(lathe([[0, 0], [0.05, 0], [0.045, 0.015], [0.01, 0.03], [0.009, 0.2], [0, 0.2]], 18), brass(kit), x, 0.766, z);
    P.add(cyl(0.05, 0.085, 0.09, 24), glow(kit, '#ffca86', 1.3), x, 0.985, z);
    for (const [cx, cz, s] of chairs) chair(kit, P, x + cx, z + cz, s);
    shade(g, x, z, 1.0, 1.0, 0, 0.5);
  };
  set(2.85, -0.45, 2, [[0, 0.72, 1]]);
  set(4.63, -0.45, 5, [[0, 0.72, 1]]);
  set(3.2, 1.9, 8, [[0, 0.72, 1], [0, -0.72, -1]]);
  set(4.85, 1.95, 11, [[0, 0.72, 1], [0, -0.72, -1]]);
  at(g, chandelier(kit, 0.6), 3.76, 2.5, 1.2);
  // Perchero de latón con un abrigo y un sombrero
  P.add(cyl(0.016, 0.02, 1.8, 14), brass(kit), -1.42, 0.9, 2.55);
  P.add(cyl(0.17, 0.2, 0.04, 26), brass(kit), -1.42, 0.02, 2.55);
  for (let i = 0; i < 4; i++) P.add(cyl(0.008, 0.008, 0.2, 8), brass(kit), -1.42 + Math.cos((i * PI) / 2) * 0.08, 1.74, 2.55 + Math.sin((i * PI) / 2) * 0.08, [Math.sin((i * PI) / 2) * 0.9, 0, -Math.cos((i * PI) / 2) * 0.9]);
  P.add(rb(0.17, 0.92, 0.4, 0.07, 3), kit.fabric('#5a4636'), -1.3, 1.18, 2.55);
  P.add(cyl(0.15, 0.15, 0.01, 28), kit.fabric('#2b2622'), -1.42, 1.83, 2.55);
  P.add(cyl(0.08, 0.095, 0.11, 26), kit.fabric('#2b2622'), -1.42, 1.885, 2.55);
  at(g, sign(0.98, 0.26, '#12305c', '#e8c36a', [['LE TRAIN BLEU', 0.54, 66]]), 2.86, 1.16, ZI + 0.03);
  // Apliques en la pared de la escena
  if (!h.flatB) for (const x of [-1.62, 1.72]) {
    S.add(rb(0.06, 0.2, 0.03, 0.01), m, x, 1.55, ZI + 0.015);
    S.add(cyl(0.03, 0.05, 0.1, 18), glow(kit, '#ffd9a0', 1.4), x, 1.72, ZI + 0.09);
  }
  h.lights.push(
    bulb('#ffd09a', 10, [0.3, 2.5, 0.4], 6),
    bulb('#ffd49a', 11, [3.8, 2.4, 0.5], 5, { around: true, shadow: true }),
    bulb('#ffb870', 2.4, [2.85, 1.15, -0.2], 1.9, { around: true }),
    bulb('#ffb870', 2.4, [4.63, 1.15, -0.2], 1.9, { around: true }),
    spot('#ffe6c0', 60, [3.4, 3.4, 1.6], [3.5, 2.0, -1.7], 44, 0.8, { around: true }),
  );
  return h.done();
}

// ——— La habitación de hotel ———
function hotel(ctx: PlaceCtx): PlaceOut {
  const { kit } = ctx;
  const paper = damask(kit, '#c9b48c');
  const panel = kit.textured('sa:panel', 'mahogany', '#8a5a40', { roughness: 0.4 });
  const fl = kit.textured('sa:moqueta', 'carpet', '#6a2f3a', { roughness: 0.98 });
  const h = hall(ctx, {
    h: 2.7, z1: 3.1, wall: paper, base: { m: panel, h: 0.85, cap: panel }, top: white(kit), floor: fl, under: '#241a18', cut: kit.plain('#d9cbb3', 0.8), env: 0.34,
    win: { u: 0, w: 1.15, y0: 0.95, h: 1.3 }, frame: white(kit), panes: [2, 1], drapes: kit.fabric('#7b2d3a', 0.95), rod: brass(kit), gap: [3.5, 5.6],
    lamp: spot('#ffe2bc', 96, [1.6, 6.2, 4.6], [1.2, 0, -0.2], 46, 0.85, { shadow: true }),
  });
  const { P, g } = h;
  const chrome = kit.plain('#d3d8db', 0.12, 1);
  // El rincón de la habitación: escritorio con espejo, y dos butacas junto a la lámpara
  P.add(rb(1.25, 0.04, 0.48, 0.01), panel, 2.62, 0.75, ZI + 0.27);
  for (const s of [-1, 1]) P.add(rb(0.04, 0.73, 0.44, 0.008), panel, 2.62 + s * 0.58, 0.365, ZI + 0.27);
  P.add(rb(0.44, 0.13, 0.42, 0.008), panel, 2.92, 0.66, ZI + 0.27);
  P.add(new THREE.SphereGeometry(0.013, 10, 8), brass(kit), 2.92, 0.66, ZI + 0.49);
  shade(g, 2.62, ZI + 0.28, 1.25, 0.5);
  P.add(cyl(0.36, 0.36, 0.03, 48), brass(kit), 2.62, 1.55, ZI + 0.02, [PI / 2, 0, 0]);
  P.add(cyl(0.325, 0.325, 0.034, 48), kit.plain('#cfd8de', 0.05, 1), 2.62, 1.55, ZI + 0.022, [PI / 2, 0, 0]);
  P.add(rb(0.3, 0.004, 0.21, 0.002), white(kit), 2.45, 0.774, ZI + 0.3, [0, 0.1, 0]);
  P.add(rb(0.17, 0.05, 0.15, 0.015), dark(kit), 2.98, 0.795, ZI + 0.22);
  P.add(rb(0.2, 0.03, 0.05, 0.012), dark(kit), 2.98, 0.835, ZI + 0.22);
  P.add(lathe([[0, 0], [0.07, 0], [0.08, 0.05], [0.03, 0.2], [0, 0.22]], 22), brass(kit), 2.2, 0.77, ZI + 0.2);
  P.add(new THREE.CylinderGeometry(0.08, 0.13, 0.17, 26, 1, true), glow(kit, '#ffdca6', 1.1), 2.2, 1.06, ZI + 0.2);
  const ac = kit.fabric('#4a5a6a', 0.95);
  at(g, wingChair(kit, ac), 2.35, 0, 2.2, 2.4);
  at(g, wingChair(kit, ac), 3.35, 0, 2.25, -2.5);
  shade(g, 2.35, 2.2, 0.8, 0.8);
  shade(g, 3.35, 2.25, 0.8, 0.8);
  P.add(cyl(0.24, 0.24, 0.03, 32), panel, 2.86, 0.55, 2.45);
  P.add(cyl(0.02, 0.02, 0.54, 12), brass(kit), 2.86, 0.27, 2.45);
  P.add(cyl(0.15, 0.17, 0.025, 26), brass(kit), 2.86, 0.013, 2.45);
  P.add(cyl(0.03, 0.026, 0.09, 18), kit.mat('sa:vidrio', () => new THREE.MeshStandardMaterial({ color: '#e8eef0', roughness: 0.05, transparent: true, opacity: 0.4 })), 2.92, 0.61, 2.42);
  P.add(rb(0.2, 0.012, 0.27, 0.003), kit.plain('#2a4a6a', 0.4), 2.78, 0.572, 2.5, [0, 0.4, 0]);
  // El baño, detrás de su tabique cortado: mármol, lavabo con espejo de luz y bañera
  const mar = photo(kit, 'marble', '#eeeae2', { roughness: 0.22 });
  const BX = 3.55;
  P.add(bx(X(BX, 5.6), h.H, 0.1), mar, (BX + 5.6) / 2 - 0.025, h.H / 2, -1.75);
  P.add(bx(X(BX, 5.6), 0.02, 0.102), kit.plain('#d9cbb3', 0.8), (BX + 5.6) / 2 - 0.025, h.H + 0.01, -1.75);
  P.add(bx(0.1, h.H, 0.12), paper, 3.55, h.H / 2, ZI + 0.03);
  P.add(bx(0.1, 0.3, 2.35), paper, 3.55, 0.15, -0.55);
  P.add(bx(0.102, 0.012, 2.35), kit.plain('#d9cbb3', 0.8), 3.55, 0.306, -0.55);
  P.add(bx(0.75, 0.3, 0.1), paper, 3.88, 0.15, 0.62);
  P.add(bx(0.65, 0.3, 0.1), paper, 5.27, 0.15, 0.62);
  for (const [x, l] of [[3.88, 0.75], [5.27, 0.65]]) P.add(bx(l, 0.012, 0.102), kit.plain('#d9cbb3', 0.8), x, 0.306, 0.62);
  const tile = tileM(kit, '#e6e2da', 0.3, 0.3, false);
  P.add(bx(2.0, 0.016, 2.3), tile, 4.6, 0.006, -0.55);
  // Bañera contra el fondo, con el agua a medias y la cortina recogida
  const tub = kit.plain('#fbfaf6', 0.1);
  for (const s of [-1, 1]) {
    P.add(rb(1.62, 0.56, 0.07, 0.03), tub, 4.75, 0.28, ZI + 0.38 + s * 0.33);
    P.add(rb(0.07, 0.56, 0.72, 0.03), tub, 4.75 + s * 0.78, 0.28, ZI + 0.38);
  }
  P.add(rb(1.5, 0.05, 0.62, 0.01), tub, 4.75, 0.1, ZI + 0.38);
  P.add(bx(1.48, 0.01, 0.6), kit.plain('#bcd8de', 0.05, 0.3), 4.75, 0.36, ZI + 0.38);
  P.add(cyl(0.012, 0.012, 0.16, 10), chrome, 5.3, 0.68, ZI + 0.1, [PI / 2, 0, 0]);
  P.add(cyl(0.014, 0.014, 1.2, 10), chrome, 5.42, 1.35, ZI + 0.04);
  P.add(cyl(0.07, 0.02, 0.04, 22), chrome, 5.42, 1.96, ZI + 0.2);
  P.add(cyl(0.012, 0.012, 0.2, 10), chrome, 5.42, 1.97, ZI + 0.12, [PI / 2, 0, 0]);
  P.add(cyl(0.012, 0.012, 1.7, 12), chrome, 4.75, 2.1, ZI + 0.74, [0, 0, PI / 2]);
  P.add(drape(0.34, 1.75, 5, 0.03), kit.mat('sa:cortina-bano', () => new THREE.MeshStandardMaterial({ color: '#f4f2ea', roughness: 0.8, side: THREE.DoubleSide })), 4.06, 1.22, ZI + 0.74);
  shade(g, 4.75, ZI + 0.4, 1.75, 0.85);
  // Lavabo de mármol
  P.add(rb(0.5, 0.05, 0.95, 0.012), mar, 5.3, 0.84, -0.02);
  P.add(rb(0.44, 0.78, 0.9, 0.01), panel, 5.32, 0.4, -0.02);
  P.add(lathe([[0, 0], [0.1, 0], [0.18, 0.1], [0.17, 0.1], [0.09, 0.015], [0, 0.015]], 30), tub, 5.27, 0.866, -0.02);
  P.add(cyl(0.011, 0.011, 0.24, 10), chrome, 5.47, 0.98, -0.02);
  P.add(cyl(0.011, 0.011, 0.15, 10), chrome, 5.4, 1.09, -0.02, [0, 0, PI / 2]);
  for (let i = 0; i < 3; i++) P.add(cyl(0.02, 0.02, 0.09, 12), kit.plain(['#c9a24a', '#e8e0d0', '#6a8a7a'][i], 0.3), 5.2 + i * 0.05, 0.91, -0.4);
  P.add(rb(0.3, 0.1, 0.2, 0.03), white(kit), 5.27, 0.92, 0.3);
  shade(g, 5.3, -0.02, 0.55, 1.0);
  P.add(rb(0.62, 0.02, 0.42, 0.008), white(kit), 4.35, 0.022, -0.35);
  // El pasillo, con el carrito del servicio de habitaciones
  P.add(bx(1.95, 0.016, 2.35), kit.textured('sa:pasillo', 'carpet', '#3a3226', { roughness: 0.98 }), 4.62, 0.007, 1.85);
  for (const s of [-1, 1]) P.add(bx(0.03, 0.018, 2.35), kit.fabric('#c9a24a'), 4.62 + s * 0.8, 0.008, 1.85);
  const CX = 4.65;
  const CZ = 1.75;
  P.add(rb(0.95, 0.03, 0.55, 0.01), white(kit), CX, 0.78, CZ);
  const linen = kit.fabric('#f6f2e8', 0.95);
  for (const s of [-1, 1]) {
    P.add(rb(0.97, 0.4, 0.014, 0.004), linen, CX, 0.6, CZ + s * 0.28);
    P.add(rb(0.014, 0.4, 0.57, 0.004), linen, CX + s * 0.48, 0.6, CZ);
    for (const z of [-1, 1]) {
      P.add(cyl(0.013, 0.013, 0.74, 10), brass(kit), CX + s * 0.43, 0.42, CZ + z * 0.23);
      P.add(cyl(0.045, 0.045, 0.025, 16), dark(kit), CX + s * 0.43, 0.045, CZ + z * 0.23, [0, 0, PI / 2]);
    }
  }
  P.add(cyl(0.014, 0.014, 0.5, 10), brass(kit), CX + 0.55, 0.88, CZ, [PI / 2, 0, 0]);
  shade(g, CX, CZ, 1.0, 0.6);
  P.add(cyl(0.17, 0.17, 0.012, 34), chrome, CX - 0.2, 0.803, CZ);
  P.add(new THREE.SphereGeometry(0.145, 30, 16, 0, PI * 2, 0, PI / 2), chrome, CX - 0.2, 0.81, CZ);
  P.add(new THREE.SphereGeometry(0.018, 12, 10), brass(kit), CX - 0.2, 0.968, CZ);
  P.add(lathe([[0, 0], [0.08, 0], [0.105, 0.17], [0.112, 0.175], [0.1, 0.175], [0.075, 0.01], [0, 0.01]], 28), chrome, CX + 0.2, 0.796, CZ - 0.08);
  bottle(P, kit.plain('#23402a', 0.12), kit.plain('#d9b45a', 0.3, 0.8), CX + 0.2, 0.86, CZ - 0.08, 0.3);
  wineGlass(P, kit.mat('sa:vidrio', () => new THREE.MeshStandardMaterial({ color: '#e8eef0', roughness: 0.05, transparent: true, opacity: 0.4 })), CX + 0.12, 0.796, CZ + 0.16, kit.plain('#e8c36a', 0.2));
  wineGlass(P, kit.mat('sa:vidrio', () => new THREE.MeshStandardMaterial({ color: '#e8eef0', roughness: 0.05, transparent: true, opacity: 0.4 })), CX + 0.3, 0.796, CZ + 0.16);
  P.add(lathe([[0, 0], [0.025, 0], [0.018, 0.12], [0, 0.12]], 14), white(kit), CX - 0.02, 0.796, CZ + 0.17);
  P.add(new THREE.SphereGeometry(0.03, 12, 10), kit.plain('#b3261e', 0.6), CX - 0.02, 0.95, CZ + 0.17);
  // Maleta en su banqueta, en la pared de la izquierda
  P.add(rb(0.45, 0.24, 0.72, 0.03), kit.leather('#8a5a34'), -1.4, 0.56, 2.45);
  for (const z of [-0.2, 0.2]) P.add(rb(0.455, 0.245, 0.035, 0.008), kit.leather('#5a3820'), -1.4, 0.56, 2.45 + z);
  for (const z of [-0.26, 0.26]) for (const s of [-1, 1]) P.add(cyl(0.011, 0.011, 0.5, 8), brass(kit), -1.4, 0.22, 2.45 + z, [0, 0, s * 0.62]);
  shade(g, -1.4, 2.45, 0.5, 0.75);
  h.lights.push(
    bulb('#ffd9a8', 10, [0.4, 2.3, 0.4], 5.5),
    bulb('#ffc98a', 3.5, [2.2, 1.15, ZI + 0.45], 2.4, { around: true }),
    bulb('#fff4e4', 9, [4.6, 2.3, -0.5], 3.4, { around: true, shadow: true }),
    bulb('#ffd9a8', 6, [3.6, 2.3, 1.9], 4, { around: true }),
  );
  return h.done();
}
const X = (a: number, b: number) => b - a;

const MAKE: Record<string, (c: PlaceCtx) => PlaceOut> = { cave, nativity, bleu, hotel };
const FLOOR: Record<string, [string, string, number]> = { cave: ['slabs', '#b5775a', 0.85], nativity: ['woodFloor', '#a8764a', 0.5], bleu: ['herringbone', '#a8764a', 0.4], hotel: ['carpet', '#6a2f3a', 0.98] };

/** El diván de la Candela: cama turca encalada con colcha, mantón y cojines. */
function divan(kit: Kit, w: number, d: number): Built {
  const P = new Parts();
  P.add(rb(w, 0.3, d, 0.05, 3), kit.textured('sa:cal', 'plaster', '#f0ebdf', { roughness: 0.95 }), 0, 0.15, 0);
  P.add(rb(w - 0.04, 0.16, d - 0.03, 0.06, 3), kit.fabric('#a8261e', 0.95), 0, 0.37, 0);
  P.add(rb(0.75, 0.012, d - 0.01, 0.004), dots(kit, '#17120f', '#c8504a'), 0.42, 0.453, 0.005);
  P.add(rb(0.75, 0.2, 0.012, 0.004), dots(kit, '#17120f', '#c8504a'), 0.42, 0.36, d / 2 - 0.006);
  for (let i = 0; i < 24; i++) P.add(bx(0.004, 0.09, 0.004), kit.plain('#17120f', 0.9), 0.06 + i * 0.031, 0.215, d / 2 - 0.002);
  ['#d9a13a', '#2f6a5a', '#7a1f4a', '#e8dcc0'].forEach((c, i) => P.add(rb(0.42, 0.42, 0.15, 0.07, 3), kit.fabric(c, 0.95), -w / 2 + 0.3 + i * ((w - 0.6) / 3), 0.62, -d / 2 + 0.16, [-0.28, 0, (i % 2 ? 1 : -1) * 0.08]));
  return { g: P.build('divan'), shadows: under(w, d) };
}
/** Tocador con su espejo, velas y peinetas. */
function vanity(kit: Kit, w: number, d: number): Built {
  const P = new Parts();
  const m = wood(kit);
  P.add(rb(w, 0.045, d * 0.72, 0.012), m, 0, 0.76, -d * 0.1);
  P.add(rb(w - 0.08, 0.13, d * 0.66, 0.008), m, 0, 0.675, -d * 0.1);
  for (const x of [-0.32, 0.32]) P.add(new THREE.SphereGeometry(0.014, 10, 8), brass(kit), x, 0.675, d * 0.235);
  for (const x of [-1, 1]) for (const z of [-1, 1]) P.add(cyl(0.028, 0.016, 0.62, 12), m, x * (w / 2 - 0.07), 0.31, -d * 0.1 + z * d * 0.28);
  P.add(cyl(0.25, 0.25, 0.025, 44).scale(0.85, 1, 1.12), brass(kit), 0, 1.1, -d / 2 + 0.12, [PI / 2 - 0.08, 0, 0]);
  P.add(cyl(0.225, 0.225, 0.028, 44).scale(0.85, 1, 1.12), kit.plain('#cfd8de', 0.05, 1), 0, 1.1, -d / 2 + 0.122, [PI / 2 - 0.08, 0, 0]);
  potteryShelf(kit)(P, 0.785, 2, 0.2, w * 0.45);
  candle(kit, P, -w / 2 + 0.14, 0.785, -0.15, 0.15);
  candle(kit, P, w / 2 - 0.14, 0.785, -0.15, 0.11);
  P.add(cyl(0.04, 0.045, 0.02, 14), kit.plain('#c8232a', 0.6), 0.36, 0.795, 0.05);
  // El taburete
  P.add(cyl(0.19, 0.19, 0.07, 28), kit.fabric('#a8261e'), 0, 0.46, d / 2 + 0.12);
  for (let i = 0; i < 4; i++) P.add(cyl(0.016, 0.014, 0.43, 8), m, Math.cos((i * PI) / 2 + 0.8) * 0.13, 0.215, d / 2 + 0.12 + Math.sin((i * PI) / 2 + 0.8) * 0.13);
  return { g: P.build('tocador'), shadows: [...under(w, d * 0.75, 0.45), { x: 0, z: d / 2 + 0.12, w: 0.36, d: 0.36, a: 0.5, blur: 0.06, round: true }] };
}
/** Mesa de restaurante de mantel blanco, servida para el café. */
function dinnerTable(kit: Kit, w: number, d: number, festive: boolean): Built {
  const P = new Parts();
  const linen = kit.fabric('#f6f2e8', 0.95);
  const m = wood(kit);
  P.add(rb(w, 0.035, d, 0.012), linen, 0, 0.755, 0);
  for (const s of [-1, 1]) {
    P.add(rb(w, 0.3, 0.014, 0.004), linen, 0, 0.62, s * (d / 2 - 0.006));
    P.add(rb(0.014, 0.3, d, 0.004), linen, s * (w / 2 - 0.006), 0.62, 0);
    for (const z of [-1, 1]) P.add(cyl(0.03, 0.024, 0.74, 12), m, s * (w / 2 - 0.09), 0.37, z * (d / 2 - 0.09));
  }
  if (festive) P.add(rb(0.3, 0.006, d + 0.03, 0.002), kit.fabric('#9a2420', 0.95), 0, 0.775, 0);
  const gl = kit.mat('sa:vidrio', () => new THREE.MeshStandardMaterial({ color: '#e8eef0', roughness: 0.05, transparent: true, opacity: 0.4 }));
  for (const x of [-0.36, 0.36]) {
    plate(kit, P, x, 0.774, 0.18, 0.08);
    P.add(lathe([[0, 0], [0.024, 0], [0.038, 0.05], [0.035, 0.05], [0.02, 0.006], [0, 0.006]], 22), kit.plain('#f8f7f2', 0.15), x, 0.782, 0.18);
    P.add(cyl(0.032, 0.03, 0.003, 20), kit.plain('#2a1608', 0.2), x, 0.822, 0.18);
    P.add(new THREE.TorusGeometry(0.014, 0.004, 6, 12), kit.plain('#f8f7f2', 0.15), x + 0.046, 0.81, 0.18);
    wineGlass(P, gl, x + 0.15, 0.774, 0.0, kit.plain('#5a0f18', 0.2));
  }
  P.add(lathe([[0, 0], [0.05, 0], [0.045, 0.015], [0.01, 0.03], [0.009, 0.2], [0, 0.2]], 18), brass(kit), 0, 0.776, -0.16);
  if (festive) candle(kit, P, 0, 0.976, -0.16, 0.12);
  else P.add(cyl(0.05, 0.085, 0.09, 24), glow(kit, '#ffca86', 1.2), 0, 0.995, -0.16);
  for (const x of [-0.36, 0.36]) chair(kit, P, x, d / 2 + 0.16, 1);
  return { g: P.build('mesa-servida'), shadows: [...under(w, d, 0.45), ...[-0.36, 0.36].map((x) => ({ x, z: d / 2 + 0.16, w: 0.4, d: 0.36, a: 0.5, blur: 0.06 }))] };
}
/** Brasero de cobre en su tarima, con el picón encendido. */
function brazier(kit: Kit): Built {
  const P = new Parts();
  const cop = kit.plain('#c0693a', 0.3, 0.9);
  P.add(cyl(0.27, 0.28, 0.05, 8), wood(kit), 0, 0.025, 0);
  P.add(lathe([[0.02, 0.05], [0.14, 0.05], [0.2, 0.12], [0.25, 0.13], [0.25, 0.138], [0.19, 0.135], [0.12, 0.075], [0, 0.075]], 36), cop, 0, 0, 0);
  const r = rng(3);
  for (let i = 0; i < 40; i++) {
    const a = r.next() * PI * 2;
    const q = Math.sqrt(r.next()) * 0.15;
    P.add(new THREE.DodecahedronGeometry(0.018 + r.next() * 0.012), i % 3 ? kit.plain('#3a332f', 1) : glow(kit, '#ff5a1e', 2), Math.cos(a) * q, 0.105 + r.next() * 0.015, Math.sin(a) * q);
  }
  for (const s of [-1, 1]) P.add(new THREE.TorusGeometry(0.04, 0.007, 8, 16), cop, s * 0.25, 0.15, 0, [0, PI / 2, 0]);
  P.add(cyl(0.006, 0.006, 0.34, 8), brass(kit), 0.16, 0.16, 0.12, [0, 0.8, 1.35]);
  return { g: P.build('brasero'), shadows: [{ x: 0, z: 0, w: 0.56, d: 0.56, a: 0.6, blur: 0.06, round: true }] };
}

export const maker: PlaceMaker = {
  era: { cave: 'rustic', nativity: 'old', bleu: 'old', hotel: 'modern' },
  tex: ['slabs', 'slabs-n', 'oldplanks', 'stone', 'stone-n', 'herringbone', 'marble'],
  floor: (c) => {
    const [k, color, rough] = FLOOR[c.v] ?? FLOOR.hotel;
    return { key: k as unknown as TexKey, color, rough };
  },
  make: (c) => (MAKE[c.v] ?? hotel)(c),
  prop(c, p) {
    const { kit } = c;
    const low = inFront(p);
    if (c.v === 'hotel') return null;
    if (p.p === 'shelf') {
      const lv = low ? [0.18, 0.62] : [0.18, 0.62, 1.06, 1.5];
      const hh = low ? 0.98 : 1.95;
      const f = (c.v === 'cave' ? potteryShelf : c.v === 'bleu' ? glassware : chinaShelf)(kit);
      return rack(p.w, p.d, c.v === 'cave' ? kit.plain('#3a6a5a', 0.6) : wood(kit), lv, hh, (P, y, i, room) => f(P, y, i, room, p.w - 0.06), c.v === 'cave' || low ? undefined : wood(kit));
    }
    if (p.p === 'table') return c.v === 'cave' ? vanity(kit, p.w, p.d) : dinnerTable(kit, p.w, p.d, c.v === 'nativity');
    if (p.p === 'sofa' && c.v === 'cave') return divan(kit, p.w, p.d);
    if (p.p === 'sofa' && c.v === 'bleu') return { g: banquette(kit, p.w, p.d), shadows: under(p.w, p.d) };
    return null;
  },
  extras(c, put) {
    // El brasero, de donde salió el monóxido
    if (c.v !== 'cave') return;
    for (const [x, z] of [[0.9, 0.9], [-0.9, 0.9], [1.1, 0], [-1.1, 0], [0, 1.2], [1.2, 1.2], [-1.2, -1.1], [1.2, -1.1]]) if (put({ x, z, rot: 0.4 }, 0.56, 0.56, 0.2, () => brazier(c.kit))) return;
  },
};
