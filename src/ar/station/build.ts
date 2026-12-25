// «Vuestra comisaría» en 3D (fase 88): un despacho de policía de los de antes, con su zócalo verde, su ventana a la hora
// que sea de verdad, la vitrina de los casos resueltos, el corcho con la foto del equipo y la pared de los diplomas. Los
// muebles van llegando según se resuelven casos (game/station.ts dice cuáles y dónde).
import * as THREE from 'three';
import type { Piece } from '../../game/homePlan';
import { rng } from '../../game/rng';
import { CORK, DESKS, type DeskId, type PerkId, ROOM, SHELF, stationStart, frameAt, medalAt, perksFor, pieces, slotAt, souvenirAt, stationGround } from '../../game/station';
import { type RoomSky, type RoomSound, buildDoor, buildWindow } from '../diorama';
import { type Built, Kit, Parts, bx, canvasTex, cyl, floorLamp, furniture, lathe, rb, rug, wallClock } from '../furniture';
import { glow, shade } from '../places/common';
import { skyOf } from '../sky';
import { soundPlan } from '../soundPlan';
import type { TexImages } from '../textures';
import type { WalkSet, WalkSpot } from '../walk/spots';
import { onStand } from './souvenirs';
import { type Tank, fishTank } from './tank';

export interface StationIn {
  /** Casos distintos resueltos: decide los muebles. */
  n: number;
  tex: TexImages;
  /** La hora del reloj de quien juega, en minutos, y el mes: la luz de la ventana es la de ahora. */
  min: number;
  month: number;
  /** Por hueco de la vitrina: el objeto, su etiqueta y si es nuevo desde la última visita. */
  items: { slot: number; id: string; emoji: string; tag: HTMLCanvasElement; fresh: boolean }[];
  team: HTMLCanvasElement | null;
  /** Fotos de los últimos casos, para el corcho. */
  covers: HTMLImageElement[];
  diplomas: { id: string; at: number; pic: HTMLCanvasElement }[];
  medals: { id: string; pic: HTMLCanvasElement }[];
  sign: string;
}

const GREEN = '#47635a';
const CREAM = '#cdbf9f';
const steelOf = (kit: Kit) => kit.plain('#b9bec4', 0.3, 1);

function picture(src: HTMLCanvasElement | HTMLImageElement): THREE.MeshStandardMaterial {
  const map = src instanceof HTMLCanvasElement ? new THREE.CanvasTexture(src) : new THREE.Texture(src);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  map.needsUpdate = true;
  return new THREE.MeshStandardMaterial({ map, roughness: 0.6 });
}

/** La vitrina: nogal, cuatro baldas, una tira de luz bajo cada una y el canto para las etiquetas. */
function cabinet(kit: Kit): THREE.Group {
  const P = new Parts();
  const wood = kit.wood();
  const dark = kit.darkWood();
  const { w, d, rows, top } = SHELF;
  const t = 0.03;
  P.add(bx(w, top - 0.02, 0.014), kit.fabric('#a59a78', 0.95), 0, top / 2, -d / 2 + 0.008);
  P.add(rb(w + 0.02, 0.14, d + 0.02, 0.008), dark, 0, 0.07, 0);
  P.add(bx(w, 0.2, d - 0.03), wood, 0, 0.23, -0.01);
  P.add(rb(w + 0.1, 0.07, d + 0.08, 0.016), dark, 0, top + 0.03, 0.02);
  for (let i = 0; i <= 4; i++) P.add(bx(t, top - 0.14, d - 0.01), wood, (i / 4 - 0.5) * (w - t), top / 2 + 0.07, 0, undefined, true);
  const strip = glow(kit, '#ffdca6', 1.5);
  rows.forEach((y, i) => {
    P.add(bx(w - 0.02, 0.026, d - 0.02), wood, 0, y - 0.013, 0.004);
    // El canto, con su listón de latón para las etiquetas
    P.add(bx(w - 0.02, 0.046, 0.008), kit.plain('#7b5c2c', 0.4, 0.7), 0, y - 0.013, d / 2 - 0.002);
    const up = rows[i + 1] ?? top;
    for (let k = 0; k < 4; k++) P.add(bx(w / 4 - 0.12, 0.008, 0.012), strip, ((k + 0.5) / 4 - 0.5) * (w - t), up - (i < rows.length - 1 ? 0.0265 : 0.032), d / 2 - 0.05);
  });
  return P.build('vitrina');
}

/** Un archivador de chapa con cuatro cajones. */
function files(kit: Kit, w: number, d: number): THREE.Group {
  const P = new Parts();
  const paint = kit.plain('#5d6b60', 0.5, 0.35);
  const n = 3;
  const cw = w / n;
  const h = 1.18;
  for (let i = 0; i < n; i++) {
    const x = (i - (n - 1) / 2) * cw;
    P.add(rb(cw - 0.008, h, d - 0.03, 0.006), paint, x, h / 2, -0.015);
    for (let k = 0; k < 4; k++) {
      const y = 0.06 + (k + 0.5) * 0.275;
      P.add(rb(cw - 0.04, 0.262, 0.02, 0.005), paint, x, y, d / 2 - 0.022);
      P.add(rb(0.11, 0.018, 0.024, 0.008), steelOf(kit), x, y + 0.02, d / 2 + 0.002);
      P.add(bx(0.1, 0.045, 0.004), steelOf(kit), x, y + 0.078, d / 2 - 0.01);
      P.add(bx(0.088, 0.034, 0.005), kit.plain('#ece3ca', 0.9), x, y + 0.078, d / 2 - 0.0095);
    }
  }
  return P.build('archivadores');
}

/** Las cajas de la mudanza: lo que hay al estrenar el despacho. */
function boxes(kit: Kit): THREE.Group {
  const P = new Parts();
  const card = kit.textured('station:carton', 'plaster', '#a97f50', { roughness: 0.95 });
  const tape = kit.plain('#c9ab77', 0.45);
  const one = (x: number, y: number, z: number, w: number, h: number, d: number, ry: number) => {
    P.add(rb(w, h, d, 0.004), card, x, y + h / 2, z, [0, ry, 0]);
    P.add(bx(0.06, 0.002, d + 0.001), tape, x, y + h + 0.001, z, [0, ry, 0]);
    P.add(bx(w * 0.4, 0.004, 0.02), kit.plain('#5b4024', 0.9), x + Math.sin(ry) * (d / 2), y + h * 0.7, z + Math.cos(ry) * (d / 2), [0, ry, 0]);
  };
  one(-0.2, 0, 0, 0.5, 0.36, 0.4, 0.08);
  one(-0.16, 0.36, -0.02, 0.4, 0.28, 0.32, -0.16);
  one(0.3, 0, 0.03, 0.36, 0.3, 0.34, -0.22);
  const g = P.build('cajas');
  return g;
}

/** La cafetera de goteo, con la jarra medio llena, y dos tazas. */
function coffee(kit: Kit): THREE.Group {
  const P = new Parts();
  const black = kit.plain('#17181a', 0.35, 0.2);
  const steel = steelOf(kit);
  P.add(rb(0.22, 0.035, 0.26, 0.01), black, 0, 0.018, 0);
  P.add(rb(0.22, 0.36, 0.09, 0.012), black, 0, 0.18, -0.085);
  P.add(rb(0.22, 0.11, 0.25, 0.014), black, 0, 0.32, -0.005);
  P.add(rb(0.2, 0.03, 0.01, 0.004), steel, 0, 0.32, 0.122);
  P.add(cyl(0.07, 0.07, 0.008, 28), steel, 0, 0.04, 0.03);
  P.add(new THREE.SphereGeometry(0.006, 10, 8), glow(kit, '#ff5a3a', 2), 0.07, 0.295, 0.121);
  P.add(lathe([[0, 0], [0.06, 0], [0.072, 0.03], [0.068, 0.085], [0, 0.085]], 28), kit.plain('#5b2c12', 0.15), 0, 0.047, 0.03);
  const glass = kit.mat('station:jarra', () => new THREE.MeshStandardMaterial({ color: '#dfe8ea', roughness: 0.05, metalness: 0.1, transparent: true, opacity: 0.18, depthWrite: false }));
  P.add(lathe([[0.062, 0], [0.076, 0.03], [0.07, 0.1], [0.05, 0.14], [0.054, 0.155]], 28), glass, 0, 0.046, 0.03);
  P.add(new THREE.TorusGeometry(0.038, 0.008, 10, 20, Math.PI), black, 0.07, 0.12, 0.03, [0, 0, -Math.PI / 2]);
  for (const [x, z, c] of [[0.24, 0.05, '#e9e2d2'], [0.34, -0.04, '#7c2b26']] as const) {
    P.add(lathe([[0, 0], [0.034, 0], [0.04, 0.012], [0.042, 0.092], [0.037, 0.092], [0.034, 0.014], [0, 0.012]], 24), kit.plain(c, 0.25), x, 0, z);
    P.add(new THREE.TorusGeometry(0.024, 0.006, 8, 16, Math.PI), kit.plain(c, 0.25), x + 0.041, 0.047, z, [0, 0, -Math.PI / 2]);
  }
  return P.build('cafetera');
}

/** Una planta de interior: hojas anchas en tallos que se abren. */
function plant(kit: Kit): THREE.Group {
  const P = new Parts();
  P.add(lathe([[0, 0], [0.12, 0], [0.155, 0.26], [0.17, 0.27], [0.165, 0.29], [0.145, 0.29], [0.135, 0.25], [0, 0.25]], 28), kit.plain('#9c5638', 0.85), 0, 0, 0);
  P.add(cyl(0.135, 0.135, 0.01, 24), kit.plain('#2b2019', 1), 0, 0.25, 0);
  const leaf = kit.mat('station:hoja', () => new THREE.MeshStandardMaterial({ color: '#3f7044', roughness: 0.42, side: THREE.DoubleSide }));
  const stem = kit.plain('#4d6b3a', 0.7);
  const r = kit.rnd;
  for (let i = 0; i < 15; i++) {
    const a = i * 2.4;
    const h = 0.5 + (i / 15) * 0.65;
    const out = 0.16 + r() * 0.14;
    const tip = new THREE.Vector3(Math.cos(a) * out, h, Math.sin(a) * out);
    const c = new THREE.CatmullRomCurve3([new THREE.Vector3(Math.cos(a) * 0.02, 0.25, Math.sin(a) * 0.02), new THREE.Vector3(tip.x * 0.35, 0.25 + (h - 0.25) * 0.6, tip.z * 0.35), tip]);
    P.add(new THREE.TubeGeometry(c, 10, 0.005, 6), stem, 0, 0, 0);
    // La hoja: ovalada, con el nervio hundido y la punta caída
    const L = 0.24 + r() * 0.08;
    const W = 0.15;
    const g = new THREE.PlaneGeometry(W, L, 6, 10);
    const p = g.attributes.position;
    for (let k = 0; k < p.count; k++) {
      const u = (p.getY(k) + L / 2) / L;
      const x = p.getX(k) * Math.pow(Math.sin(Math.PI * Math.min(0.985, 0.04 + u * 0.95)), 0.7);
      p.setXYZ(k, x, -u * u * L * 0.45 + Math.abs(x) * 0.35, u * L * 0.85);
    }
    g.computeVertexNormals();
    P.add(g, leaf, tip.x, tip.y, tip.z, [0, Math.PI / 2 - a, 0]);
  }
  return P.build('planta');
}

/** La diana, con tres dardos. */
function darts(kit: Kit): THREE.Group {
  const g = new THREE.Group();
  const tex = canvasTex(512, 512, (c) => {
    c.translate(256, 256);
    c.fillStyle = '#121212';
    c.beginPath();
    c.arc(0, 0, 256, 0, 7);
    c.fill();
    const ring = (r0: number, r1: number, a: string, b: string) => {
      for (let i = 0; i < 20; i++) {
        const t = ((i - 0.5) / 20) * Math.PI * 2 - Math.PI / 2;
        c.fillStyle = i % 2 ? b : a;
        c.beginPath();
        c.arc(0, 0, r1, t, t + Math.PI / 10);
        c.arc(0, 0, r0, t + Math.PI / 10, t, true);
        c.fill();
      }
    };
    ring(0, 192, '#15130f', '#e6d8b4');
    ring(182, 194, '#a8261e', '#1f6b3c');
    ring(108, 120, '#a8261e', '#1f6b3c');
    c.fillStyle = '#1f6b3c';
    c.beginPath();
    c.arc(0, 0, 18, 0, 7);
    c.fill();
    c.fillStyle = '#a8261e';
    c.beginPath();
    c.arc(0, 0, 8, 0, 7);
    c.fill();
    c.fillStyle = '#e9e4d6';
    c.font = 'bold 34px "Bebas Neue", sans-serif';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    [20, 1, 18, 4, 13, 6, 10, 15, 2, 17, 3, 19, 7, 16, 8, 11, 14, 9, 12, 5].forEach((n, i) => {
      const t = (i / 20) * Math.PI * 2 - Math.PI / 2;
      c.fillText(String(n), Math.cos(t) * 223, Math.sin(t) * 223);
    });
  });
  const face = new THREE.Mesh(new THREE.CircleGeometry(0.225, 48), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.95 }));
  face.position.z = 0.032;
  g.add(face);
  const P = new Parts();
  P.add(cyl(0.232, 0.232, 0.03, 48), kit.plain('#1c1a17', 0.8), 0, 0, 0.015, [Math.PI / 2, 0, 0]);
  for (const [x, y, c] of [[0.02, 0.05, '#c8352b'], [-0.05, 0.015, '#c8352b'], [0.07, -0.08, '#d9b04a']] as const) {
    const rot: [number, number, number] = [Math.PI / 2 - 0.12, 0, 0];
    P.add(cyl(0.0012, 0.0012, 0.04, 6), steelOf(kit), x, y, 0.045, rot);
    P.add(cyl(0.004, 0.0032, 0.05, 10), kit.plain('#b8923f', 0.3, 0.9), x, y + 0.005, 0.085, rot);
    P.add(cyl(0.002, 0.002, 0.04, 6), kit.plain('#1b1b1b', 0.5), x, y + 0.01, 0.128, rot);
    for (const a of [0, Math.PI / 2]) P.add(bx(0.03, 0.034, 0.001).rotateX(Math.PI / 2).rotateZ(a), kit.plain(c, 0.5), x, y + 0.014, 0.16);
  }
  g.add(P.build('dardos'));
  g.name = 'diana';
  return g;
}

/** El neón: el nombre en tubo rojo, con su halo en la pared. */
function neon(text: string): THREE.Group {
  const g = new THREE.Group();
  const draw = (halo: boolean) => {
    const c = document.createElement('canvas');
    c.width = 1024;
    c.height = 256;
    const x = c.getContext('2d')!;
    let px = 170;
    x.font = `${px}px "Bebas Neue", "Arial Narrow", sans-serif`;
    px = Math.min(170, (px * 900) / x.measureText(text).width);
    x.font = `${px}px "Bebas Neue", "Arial Narrow", sans-serif`;
    x.textAlign = 'center';
    x.textBaseline = 'middle';
    x.lineJoin = 'round';
    if (halo) {
      x.shadowColor = '#ff2a1a';
      x.shadowBlur = 46;
      x.strokeStyle = 'rgba(255,60,40,.5)';
      x.lineWidth = 12;
      x.strokeText(text, 512, 132);
      x.strokeText(text, 512, 132);
    } else {
      x.strokeStyle = '#ff4a34';
      x.lineWidth = 11;
      x.strokeText(text, 512, 132);
      x.strokeStyle = '#ffe1d6';
      x.lineWidth = 4;
      x.strokeText(text, 512, 132);
    }
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  };
  for (const halo of [true, false]) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 0.375), new THREE.MeshBasicMaterial({ map: draw(halo), transparent: true, depthWrite: false, ...(halo ? { blending: THREE.AdditiveBlending } : {}) }));
    m.position.z = halo ? 0.01 : 0.03;
    m.userData.noShadow = true;
    m.renderOrder = halo ? 1 : 2;
    g.add(m);
  }
  const back = new THREE.Mesh(rb(1.12, 0.31, 0.012, 0.006), new THREE.MeshBasicMaterial({ color: '#14100f' }));
  back.position.z = 0.002;
  g.add(back);
  const l = new THREE.PointLight('#ff4530', 0.7, 2.6, 1.7);
  l.position.z = 0.3;
  g.add(l);
  g.name = 'neon';
  return g;
}

/** El plano de la ciudad, con un alfiler por caso resuelto. */
function cityMap(kit: Kit, n: number): THREE.Group {
  const g = new THREE.Group();
  const [w, h] = [1.25, 0.86];
  const [cw, ch] = [1280, 880];
  const r = rng(1929);
  const tex = canvasTex(cw, ch, (c) => {
    c.fillStyle = '#e4d6b2';
    c.fillRect(0, 0, cw, ch);
    // Manzanas del ensanche, giradas, y el casco viejo en medio
    c.save();
    c.translate(cw / 2, ch / 2);
    c.rotate(-0.21);
    for (let i = -14; i < 15; i++)
      for (let k = -11; k < 12; k++) {
        const [x, y] = [i * 62, k * 62];
        const d = Math.hypot(x + 60, y - 30);
        if (d < 170) continue;
        c.fillStyle = r.next() < 0.07 ? '#a9b98a' : ['#cdb98c', '#c6b081', '#d2c198'][Math.floor(r.next() * 3)];
        c.fillRect(x + 5, y + 5, 51, 51);
      }
    for (let i = 0; i < 90; i++) {
      const a = r.next() * 6.283;
      const d = Math.sqrt(r.next()) * 150;
      c.save();
      c.translate(-60 + Math.cos(a) * d, 30 + Math.sin(a) * d);
      c.rotate(r.next() * 3);
      c.fillStyle = '#b89a66';
      c.fillRect(-12, -9, 14 + r.next() * 18, 12 + r.next() * 12);
      c.restore();
    }
    c.restore();
    // El río y las avenidas
    const line = (pts: number[][], lw: number, col: string) => {
      c.strokeStyle = col;
      c.lineWidth = lw;
      c.lineCap = 'round';
      c.beginPath();
      c.moveTo(pts[0][0], pts[0][1]);
      c.bezierCurveTo(pts[1][0], pts[1][1], pts[2][0], pts[2][1], pts[3][0], pts[3][1]);
      c.stroke();
    };
    line([[-20, 690], [330, 560], [600, 930], [1300, 640]], 74, '#7fa3ab');
    line([[-20, 690], [330, 560], [600, 930], [1300, 640]], 62, '#93b5bb');
    line([[0, 210], [400, 330], [800, 300], [1300, 90]], 20, '#efe5c8');
    line([[330, -10], [380, 300], [620, 560], [760, 900]], 20, '#efe5c8');
    c.strokeStyle = '#4b3a24';
    c.lineWidth = 6;
    c.strokeRect(24, 24, cw - 48, ch - 48);
    // La rosa de los vientos
    c.fillStyle = '#4b3a24';
    for (let i = 0; i < 4; i++) {
      c.save();
      c.translate(1150, 750);
      c.rotate((i * Math.PI) / 2);
      c.beginPath();
      c.moveTo(0, -62);
      c.lineTo(12, 0);
      c.lineTo(-12, 0);
      c.fill();
      c.restore();
    }
    // Las dobleces
    for (const x of [cw / 3, (cw * 2) / 3]) {
      c.fillStyle = 'rgba(70,50,20,.12)';
      c.fillRect(x, 0, 4, ch);
    }
    c.fillStyle = 'rgba(70,50,20,.12)';
    c.fillRect(0, ch / 2, cw, 4);
  });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.9 }));
  m.position.z = 0.008;
  g.add(m);
  const P = new Parts();
  for (const s of [-1, 1]) {
    P.add(rb(w + 0.07, 0.035, 0.026, 0.005), kit.wood(), 0, s * (h / 2 + 0.0175), 0.013);
    P.add(rb(0.035, h, 0.026, 0.005), kit.wood(), s * (w / 2 + 0.0175), 0, 0.013, undefined, true);
  }
  const cols = ['#c8352b', '#e0b23c', '#3f7fb0', '#4c8f5a'];
  for (let i = 0; i < Math.min(60, n); i++) {
    const [x, y] = [(r.next() - 0.5) * (w - 0.2), (r.next() - 0.5) * (h - 0.2)];
    P.add(new THREE.SphereGeometry(0.0105, 12, 8), kit.plain(cols[i % 4], 0.25), x, y, 0.03);
    P.add(cyl(0.0014, 0.0014, 0.022, 6), kit.metal(), x, y, 0.018, [Math.PI / 2, 0, 0]);
  }
  g.add(P.build('plano'));
  return g;
}

/** El corcho, con la foto del equipo, los últimos casos y el hilo rojo que los une. */
function cork(kit: Kit, o: StationIn): THREE.Group {
  const g = new THREE.Group();
  const { w, h } = CORK;
  const P = new Parts();
  const tex = canvasTex(1024, Math.round((1024 * h) / w), (c) => {
    c.fillStyle = '#b1804b';
    c.fillRect(0, 0, 1024, 700);
    const r = rng(5);
    for (let i = 0; i < 9000; i++) {
      c.fillStyle = ['rgba(92,56,24,.35)', 'rgba(226,178,118,.35)', 'rgba(60,34,14,.25)'][i % 3];
      c.beginPath();
      c.ellipse(r.next() * 1024, r.next() * 640, 1 + r.next() * 3.5, 1 + r.next() * 2, r.next() * 3, 0, 7);
      c.fill();
    }
  });
  const back = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: tex, roughness: 1 }));
  back.position.z = 0.014;
  g.add(back);
  const wood = kit.wood();
  for (const s of [-1, 1]) {
    P.add(rb(w + 0.09, 0.045, 0.032, 0.006), wood, 0, s * (h / 2 + 0.02), 0.014);
    P.add(rb(0.045, h, 0.032, 0.006), wood, s * (w / 2 + 0.02), 0, 0.014, undefined, true);
  }
  const pin = (x: number, y: number, c: string) => {
    P.add(new THREE.SphereGeometry(0.009, 12, 8), kit.plain(c, 0.3), x, y, 0.036);
    P.add(cyl(0.0015, 0.0015, 0.02, 6), kit.metal(), x, y, 0.026, [Math.PI / 2, 0, 0]);
  };
  const paper = (x: number, y: number, pw: number, ph: number, m: THREE.Material, rz: number, k: number) => {
    const s = new THREE.Mesh(new THREE.PlaneGeometry(pw, ph), m);
    s.position.set(x, y, 0.019 + k * 0.0012);
    s.rotation.z = rz;
    g.add(s);
  };
  const at: [number, number][] = [];
  if (o.team) {
    paper(-0.26, 0.05, 0.86, 0.6, picture(o.team), 0.02, 4);
    pin(-0.26, 0.325, '#c8352b');
    at.push([-0.26, 0.325]);
  }
  const white = kit.plain('#efe9da', 0.85);
  o.covers.slice(0, 3).forEach((im, i) => {
    const [x, y, r] = ([[0.47, 0.27, -0.06], [0.52, -0.03, 0.05], [0.45, -0.32, -0.03]] as const)[i];
    paper(x, y, 0.36, 0.25, white, r, i + 5);
    paper(x, y + 0.006, 0.335, 0.21, picture(im), r, i + 5.5);
    pin(x, y + 0.11, ['#e0b23c', '#3f7fb0', '#4c8f5a'][i]);
    at.push([x, y + 0.11]);
  });
  // Notas sueltas abajo
  const note = kit.plain('#ead98a', 0.9);
  if (!o.team) {
    paper(-0.45, 0.18, 0.14, 0.14, note, 0.08, 2);
    paper(-0.22, 0.05, 0.21, 0.28, white, -0.05, 3);
    pin(-0.45, 0.23, '#c8352b');
    pin(-0.22, 0.17, '#3f7fb0');
  } else {
    paper(-0.6, -0.37, 0.12, 0.12, note, -0.08, 2);
    paper(-0.4, -0.38, 0.17, 0.12, white, 0.05, 3);
    pin(-0.6, -0.33, '#3f7fb0');
    pin(-0.4, -0.34, '#e0b23c');
  }
  const red = kit.plain('#b01f22', 0.7);
  for (let i = 1; i < at.length; i++) {
    const [a, b] = [at[i - 1], at[i]];
    const mid = new THREE.Vector3((a[0] + b[0]) / 2, (a[1] + b[1]) / 2 - 0.02, 0.034);
    P.add(new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(new THREE.Vector3(...a, 0.036), mid, new THREE.Vector3(...b, 0.036)), 14, 0.0018, 6), red, 0, 0, 0);
  }
  g.add(P.build('corcho'));
  return g;
}

const CINE_LAMPS = 3.4;

export function buildStation(o: StationIn): { root: THREE.Group; setup: () => WalkSet; tank: Tank | null; light: (cine: boolean) => void } {
  const R = rng(88);
  const kit = new Kit('old', '#3d5a4c', o.tex, R.next);
  // Roble teñido en vez de la caoba de los muebles antiguos, que de noche tira a morado
  kit.textured('wood:mahogany', 'oak', '#a9713f', { roughness: 0.55, color: '#8a5a30' });
  const root = new THREE.Group();
  root.name = 'escena';
  const { x0, x1, z0, z1, h: H } = ROOM;
  const have = new Set<PerkId>(perksFor(o.n));
  const all = new Set<DeskId>(pieces(o.n));
  const put = (id: DeskId, g: THREE.Object3D, sh: Built['shadows'] = []) => {
    const p: Piece = DESKS[id];
    g.position.set(p.x, 0, p.z);
    g.rotation.y = p.rot;
    root.add(g);
    if (!sh.length) sh = [{ x: 0, z: 0, w: p.w, d: p.d, a: 0.6, blur: 0.08 }];
    const [c, s] = [Math.cos(p.rot), Math.sin(p.rot)];
    for (const q of sh) shade(root, p.x + q.x * c + q.z * s, p.z - q.x * s + q.z * c, q.w + q.blur, q.d + q.blur, p.rot, q.a * 0.9);
  };

  // ——— Suelo, techo y paredes: zócalo verde hasta el listón y crema por encima ———
  const S = new Parts();
  const cream = kit.textured('station:crema', 'plaster', CREAM, { roughness: 0.92 });
  const green = kit.textured('station:verde', 'plaster', GREEN, { roughness: 0.6 });
  const dark = kit.darkWood();
  const floor = kit.textured('station:suelo', 'parquet', '#8d6443', { roughness: 0.42 });
  S.add(bx(x1 - x0 + 0.3, 0.02, z1 - z0 + 0.3), floor, 0, -0.01, 0);
  S.add(bx(x1 - x0 + 0.3, 0.02, z1 - z0 + 0.3), kit.plain('#d5ccb6', 0.95), 0, H + 0.01, 0);
  const ZY = 1.02;
  const W = ROOM.winW;
  const [wy0, wy1] = [0.95, 2.25];
  const wx = ROOM.win;
  // El trozo de pared de a…b y de ya…yb, partido por el listón
  const wall = (a: number, b: number, ya: number, yb: number, side: 'back' | 'front' | 'left' | 'right') => {
    for (const [lo, hi, m] of [[ya, Math.min(yb, ZY), green], [Math.max(ya, ZY), yb, cream]] as const) {
      if (hi - lo < 0.005) continue;
      const [mid, l, y, hh] = [(a + b) / 2, b - a, (lo + hi) / 2, hi - lo];
      if (side === 'back') S.add(bx(l, hh, 0.12), m, mid, y, z0 - 0.06);
      else if (side === 'front') S.add(bx(l, hh, 0.12), m, mid, y, z1 + 0.06);
      else S.add(bx(0.12, hh, l), m, side === 'left' ? x0 - 0.06 : x1 + 0.06, y, mid);
    }
  };
  wall(x0, wx - W / 2, 0, H, 'back');
  wall(wx + W / 2, x1, 0, H, 'back');
  wall(wx - W / 2, wx + W / 2, 0, wy0, 'back');
  wall(wx - W / 2, wx + W / 2, wy1, H, 'back');
  wall(x0, x1, 0, H, 'front');
  wall(z0, z1, 0, H, 'left');
  wall(z0, z1, 0, H, 'right');
  const rail = (a: number, b: number, side: 'back' | 'front' | 'left' | 'right', y: number, h: number, t: number) => {
    const g = side === 'back' || side === 'front' ? rb(b - a, h, t, 0.006) : rb(t, h, b - a, 0.006);
    const mid = (a + b) / 2;
    if (side === 'back') S.add(g, dark, mid, y, z0 + t / 2);
    else if (side === 'front') S.add(g, dark, mid, y, z1 - t / 2);
    else S.add(g, dark, side === 'left' ? x0 + t / 2 : x1 - t / 2, y, mid);
  };
  for (const [y, h, t] of [[0.07, 0.14, 0.02], [ZY, 0.05, 0.026]] as const) {
    if (y > 1) (rail(x0, wx - W / 2 - 0.1, 'back', y, h, t), rail(wx + W / 2 + 0.1, x1, 'back', y, h, t));
    else rail(x0, x1, 'back', y, h, t);
    rail(x0, ROOM.door - 0.48, 'front', y, h, t);
    rail(ROOM.door + 0.48, x1, 'front', y, h, t);
    rail(z0, z1, 'right', y, h, t);
  }
  for (const s of ['back', 'front'] as const) S.add(rb(x1 - x0, 0.08, 0.07, 0.024), kit.plain('#cfc5ad', 0.9), 0, H - 0.04, s === 'back' ? z0 + 0.035 : z1 - 0.035);
  for (const s of [-1, 1]) S.add(rb(0.07, 0.08, z1 - z0, 0.024), kit.plain('#cfc5ad', 0.9), s * (x1 - 0.035), H - 0.04, 0);
  root.add(S.build('casa'));

  // ——— La puerta y la ventana, con la hora de verdad ———
  const door = buildDoor(kit);
  door.position.set(ROOM.door, 0, z1 - 0.001);
  door.rotation.y = Math.PI;
  root.add(door);
  const sky = skyOf({ min: o.min, month: o.month, view: 'city' }, 'night', 3);
  const win = buildWindow(kit, false, 'old', W, sky, 88);
  win.position.set(wx, 0, z0);
  root.add(win);
  const day = sky.elev > 0;
  const rs: RoomSky = { light: sky.light, win: { c: [wx, (wy0 + wy1) / 2, z0], n: [0, 0, 1], w: W, h: wy1 - wy0 }, day, rain: false, snow: false };
  root.userData.sky = rs;

  // ——— Las luces: dos tulipas colgadas y la de la vitrina ———
  for (const [x, z] of [[-1.1, 0.35], [1.35, 0.1]] as const) {
    const P = new Parts();
    P.add(cyl(0.055, 0.055, 0.02, 20), kit.metal(), 0, H - 0.01, 0);
    P.add(cyl(0.005, 0.005, 0.42, 8), kit.metal(), 0, H - 0.22, 0);
    P.add(lathe([[0.03, 0.12], [0.05, 0.1], [0.12, 0.05], [0.19, 0], [0.186, 0], [0.115, 0.046], [0.045, 0.094], [0.026, 0.115]], 36), kit.plain('#24483a', 0.3, 0.3), 0, H - 0.55, 0);
    P.add(new THREE.SphereGeometry(0.045, 18, 12), glow(kit, '#ffe4b0', 2.4), 0, H - 0.535, 0);
    const g = P.build('tulipa');
    g.position.set(x, 0, z);
    root.add(g);
    const l = new THREE.PointLight('#ffd9a0', day ? 0.7 : 1.5, 5.5, 1.5);
    l.position.set(x, H - 0.66, z);
    root.add(l);
  }
  for (const z of [-1.05, 1.05]) {
    const l = new THREE.PointLight('#ffd6a0', 0.75, 2.3, 1.5);
    l.position.set(x0 + 0.95, 1.55, z);
    root.add(l);
  }

  // ——— Los muebles ———
  put('shelf', cabinet(kit));
  const dk = furniture(kit, 'desk', DESKS.desk.w, DESKS.desk.d);
  put('desk', dk.g, dk.shadows);
  const fl = files(kit, DESKS.files.w, DESKS.files.d);
  put('files', fl);
  if (have.has('coffee')) {
    const c = coffee(kit);
    c.position.set(-0.42, 1.18, 0);
    fl.add(c);
  }
  if (all.has('boxes')) put('boxes', boxes(kit), [{ x: -0.2, z: 0, w: 0.5, d: 0.42, a: 0.6, blur: 0.08 }, { x: 0.3, z: 0.03, w: 0.38, d: 0.36, a: 0.6, blur: 0.08 }]);
  if (all.has('sofa')) {
    const s = furniture(kit, 'sofa', DESKS.sofa.w, DESKS.sofa.d);
    put('sofa', s.g, s.shadows);
  }
  if (all.has('lamp')) {
    const l = floorLamp(kit);
    put('lamp', l.g, l.shadows);
    const g = rug(kit, 2.5, 1.7);
    g.position.set(-0.35, 0, 0.35);
    root.add(g);
  }
  if (all.has('plant')) put('plant', plant(kit), [{ x: 0, z: 0, w: 0.34, d: 0.34, a: 0.6, blur: 0.08 }]);
  let tank: Tank | null = null;
  if (all.has('tank')) {
    tank = fishTank(kit, DESKS.tank.w, DESKS.tank.d);
    put('tank', tank.g);
  }
  const clock = wallClock(kit);
  clock.position.set(0.55, 2.1, z1 - 0.001);
  clock.rotation.y = Math.PI;
  root.add(clock);
  if (have.has('darts')) {
    const d = darts(kit);
    d.position.set(-2.05, 1.68, z1 - 0.002);
    d.rotation.y = Math.PI;
    root.add(d);
  }
  if (have.has('neon')) {
    const g = neon(o.sign);
    g.position.set(CORK.x, 2.4, z0 + 0.01);
    root.add(g);
  }

  const map = cityMap(kit, o.n);
  map.position.set(1.75, 1.66, z1);
  map.rotation.y = Math.PI;
  root.add(map);

  // ——— El corcho, los diplomas y las campañas ———
  const ck = cork(kit, o);
  ck.position.set(CORK.x, CORK.y, z0);
  root.add(ck);
  const hang = (pic: HTMLCanvasElement, w: number, h: number, y: number, z: number, m: THREE.Material) => {
    const g = new THREE.Group();
    const P = new Parts();
    const f = 0.02;
    for (const s of [-1, 1]) {
      P.add(rb(w + f * 2, f, 0.024, 0.005), m, 0, s * (h / 2 + f / 2), 0.012);
      P.add(rb(f, h, 0.024, 0.005), m, s * (w / 2 + f / 2), 0, 0.012, undefined, true);
    }
    g.add(P.build('marco'));
    const p = new THREE.Mesh(new THREE.PlaneGeometry(w, h), picture(pic));
    p.position.z = 0.008;
    g.add(p);
    g.position.set(x1, y, z);
    g.rotation.y = -Math.PI / 2;
    root.add(g);
  };
  o.diplomas.forEach((d, i) => hang(d.pic, 0.3, 0.215, frameAt(i).y, frameAt(i).z, dark));
  o.medals.forEach((m, i) => hang(m.pic, 0.36, 0.27, medalAt(i).y, medalAt(i).z, kit.metal()));

  // ——— La vitrina llena ———
  const shelf = root.getObjectByName('vitrina')!;
  const items = new Map<string, { g: THREE.Group; size: number; flat: boolean; h: number }>();
  for (const it of o.items) {
    const s = slotAt(it.slot);
    const holder = new THREE.Group();
    holder.position.set(s.x, s.y, -0.005);
    const m = onStand(kit, it.emoji, it.slot * 31 + 7);
    if (m.stand) holder.add(m.stand);
    holder.add(m.item);
    shelf.add(holder);
    items.set(it.id, { g: m.item, size: m.size, flat: !!m.stand, h: m.h });
    const tag = new THREE.Mesh(new THREE.PlaneGeometry(0.215, 0.036), picture(it.tag));
    tag.position.set(s.x, s.y - 0.013, SHELF.d / 2 + 0.0035);
    tag.userData.noShadow = true;
    shelf.add(tag);
  }

  const setup = (): WalkSet => {
    const front = { x: 1, z: 0 };
    const spots: WalkSpot[] = o.items.map((it, i) => {
      const m = items.get(it.id)!;
      return { id: it.id, ...souvenirAt(it.slot), tent: i + 1, uv: false, object: m.g, marker: null, size: m.size, again: true, quiet: !it.fresh, front, hold: m.flat ? { pitch: -0.2, tilt: 1.2, drop: -0.02 } : { pitch: -0.1, tilt: 0.2, drop: m.h / 2 - 0.02 } };
    });
    const plain = { tent: 0, uv: false, object: null, marker: null, size: 0.4, again: true, quiet: true } as const;
    if (o.team) spots.push({ ...plain, id: 'team', size: 0.86, x: CORK.x - 0.26, y: CORK.y, z: z0 + 0.02, hung: 0.95, front: { x: 0, z: 1 } });
    o.diplomas.forEach((d, i) => spots.push({ ...plain, id: `dipl:${d.id}`, x: x1 - 0.02, ...frameAt(i), hung: 0.6, front: { x: -1, z: 0 } }));
    o.medals.forEach((d, i) => spots.push({ ...plain, id: `medal:${d.id}`, x: x1 - 0.02, ...medalAt(i), hung: 0.6, front: { x: -1, z: 0 } }));
    root.updateMatrixWorld(true);
    return { g: stationGround(o.n), spots, start: stationStart(o.items.find((x) => x.fresh)?.slot ?? 0) };
  };

  const plan = soundPlan({ ambience: 'night', era: 'old', kind: 'room', seed: 88 });
  const sound: RoomSound = { plan: { ...plan, stove: false, sources: plan.sources.filter((x) => x.id !== 'fire') }, spots: { window: [wx, 1.6, z0], door: [ROOM.door, 1.2, z1], clock: [0.55, 2.1, z1], room: [0, 1.4, 0] } };
  root.userData.sound = sound;
  // Con la imagen «de cine» (los móviles con buena gráfica) la claridad general baja: las lámparas alumbran más
  const lamps: { l: THREE.PointLight; k: number }[] = [];
  root.traverse((x) => {
    const l = x as THREE.PointLight;
    if (l.isPointLight && l.parent?.name !== 'neon') lamps.push({ l, k: l.intensity });
  });
  const light = (cine: boolean) => {
    for (const { l, k } of lamps) l.intensity = k * (cine ? CINE_LAMPS : 1);
  };
  return { root, setup, tank, light };
}
