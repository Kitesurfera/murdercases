// Fase 52: el museo. Una sala alta de mármol con vitrinas, focos y cordones: la exposición egipcia con el sarcófago
// de la sacerdotisa, la galería alta del Salón Oval con su balaustrada, o la sala de pintura de los casos generados.
import * as THREE from 'three';
import type { TexKey } from '../textures';
import { bx, canvasTex, curtain, cyl, type Kit, lathe, Parts, picture, rb } from '../furniture';
import { asFloor, JOIN, seamless, backBusy, casement, face, glow, bulb, inFront, type Hole, type LightSpec, marked, photo, type PlaceCtx, type PlaceMaker, type PlaceOut, shade, slot, spot, under, wallRun } from './common';

const H = 3.2;
const ZI = -1.7;
const X1 = 5.6;
const Z1 = 3.0;
const PLATE_Y = 1.5;

const LOOKS: Record<string, { wall: string; floor: string; trim: string }> = {
  egypt: { wall: '#2f4a52', floor: '#cbbfa8', trim: '#c9b48a' },
  oval: { wall: '#7d4a3e', floor: '#d8cbb4', trim: '#e9dcc0' },
  fine: { wall: '#6b3038', floor: '#d6d0c6', trim: '#e6dfd0' },
};
/** Los balcones de la galería oval. */
const BAYS: Hole[] = [2.8, 4.55].map((u) => ({ u, w: 0.85, y0: 0.45, h: 1.95 }));
const look = (c: PlaceCtx) => LOOKS[c.v] ?? LOOKS.fine;

const marble = (kit: Kit, color = '#ffffff') => photo(kit, 'marble', color, { roughness: 0.25 });
const brass = (kit: Kit) => kit.plain('#c39a48', 0.28, 1);
const gold = (kit: Kit) => kit.plain('#d9a93a', 0.3, 0.9);
const glassM = (kit: Kit) =>
  kit.mat('mu:vidrio', () => {
    const m = new THREE.MeshStandardMaterial({ color: '#dff0f2', roughness: 0.04, metalness: 0.1, transparent: true, opacity: 0.16, depthWrite: false });
    return m;
  });

/** Vitrina de mesa: pie, bandeja de lino y urna de cristal con sus cantos de latón. */
function tableCase(kit: Kit, w: number, d: number, fill: (P: Parts, y: number) => void) {
  const P = new Parts();
  const body = kit.plain('#26282b', 0.5);
  P.add(rb(w - 0.06, 0.72, d - 0.06, 0.012), body, 0, 0.4, 0);
  P.add(bx(w - 0.14, 0.05, d - 0.14), kit.plain('#121314', 0.8), 0, 0.025, 0);
  P.add(rb(w, 0.04, d, 0.008), brass(kit), 0, 0.78, 0);
  P.add(bx(w - 0.05, 0.012, d - 0.05), kit.fabric('#d9cdb2'), 0, 0.806, 0);
  fill(P, 0.812);
  for (const x of [-1, 1]) for (const z of [-1, 1]) P.add(bx(0.012, 0.36, 0.012), brass(kit), x * (w / 2 - 0.012), 0.98, z * (d / 2 - 0.012), undefined, true);
  for (const z of [-1, 1]) P.add(bx(w - 0.012, 0.012, 0.012), brass(kit), 0, 1.16, z * (d / 2 - 0.012));
  for (const x of [-1, 1]) P.add(bx(0.012, 0.012, d - 0.012), brass(kit), x * (w / 2 - 0.012), 1.16, 0);
  const g = P.build('vitrina');
  const glass = new THREE.Mesh(new THREE.BoxGeometry(w - 0.03, 0.35, d - 0.03), glassM(kit));
  glass.position.y = 0.982;
  glass.userData.noShadow = true;
  g.add(glass);
  return g;
}

/** Vitrina alta contra la pared, con baldas de cristal. */
function tallCase(kit: Kit, w: number, d: number, fill: (P: Parts, y: number, i: number) => void) {
  const P = new Parts();
  const m = brass(kit);
  P.add(rb(w, 0.42, d, 0.01), kit.plain('#26282b', 0.5), 0, 0.21, 0);
  P.add(rb(w, 0.12, d, 0.01), kit.plain('#26282b', 0.5), 0, 1.92, 0);
  P.add(bx(w - 0.03, 1.44, 0.015), kit.fabric('#cfc2a4'), 0, 1.14, -d / 2 + 0.012);
  for (const x of [-1, 1]) for (const z of [-1, 1]) P.add(bx(0.016, 1.46, 0.016), m, x * (w / 2 - 0.01), 1.14, z * (d / 2 - 0.01), undefined, true);
  P.add(bx(0.01, 1.44, 0.012), m, 0, 1.14, d / 2 - 0.008);
  P.add(bx(w - 0.1, 0.012, 0.04), glow(kit, '#ffe9c4', 1.4), 0, 1.853, d / 2 - 0.06);
  [0.43, 0.94, 1.42].forEach((y, i) => {
    if (i) P.add(bx(w - 0.04, 0.01, d - 0.05), kit.plain('#b9d2d2', 0.1), 0, y - 0.006, 0);
    fill(P, y, i);
  });
  const g = P.build('vitrina-alta');
  const glass = new THREE.Mesh(new THREE.BoxGeometry(w - 0.02, 1.43, d - 0.02), glassM(kit));
  glass.position.y = 1.14;
  glass.userData.noShadow = true;
  g.add(glass);
  return g;
}

/** Vaso canopo, ushebti, escarabeo, ánfora…: piezas de una vitrina. */
const clay = (kit: Kit, i: number) => kit.plain(['#b5673a', '#c98f5a', '#8a4a2c', '#d8c39a'][i % 4], 0.8);
function vase(kit: Kit, P: Parts, x: number, y: number, z: number, h: number, i: number) {
  const s = h / 0.3;
  P.add(lathe(([[0.045, 0], [0.05, 0.01], [0.085, 0.1], [0.09, 0.15], [0.06, 0.22], [0.032, 0.25], [0.035, 0.28], [0.05, 0.3], [0, 0.29]] as [number, number][]).map(([a, b]) => [a * s, b * s] as [number, number]), 22), clay(kit, i), x, y, z);
  P.add(new THREE.TorusGeometry(0.0905 * s, 0.004 * s, 6, 26), kit.plain('#26221e', 0.8), x, y + 0.14 * s, z, [Math.PI / 2, 0, 0]);
}
function ushebti(kit: Kit, P: Parts, x: number, y: number, z: number, h: number, color = '#2f8f94') {
  const m = kit.plain(color, 0.35);
  const s = h / 0.2;
  P.add(lathe(([[0.02, 0], [0.024, 0.01], [0.02, 0.05], [0.034, 0.12], [0.03, 0.145], [0.014, 0.155]] as [number, number][]).map(([a, b]) => [a * s, b * s] as [number, number]), 16).scale(1, 1, 0.75), m, x, y, z);
  P.add(new THREE.SphereGeometry(0.021 * s, 14, 10), m, x, y + 0.172 * s, z);
  P.add(rb(0.05 * s, 0.05 * s, 0.03 * s, 0.01 * s), kit.plain('#1d3f63', 0.4), x, y + 0.168 * s, z - 0.012 * s);
}
function scarab(kit: Kit, P: Parts, x: number, y: number, z: number, s = 1) {
  P.add(new THREE.SphereGeometry(0.035 * s, 18, 12).scale(1, 0.55, 1.35), kit.plain('#1f6f8a', 0.25, 0.2), x, y + 0.016 * s, z);
  P.add(new THREE.SphereGeometry(0.018 * s, 14, 10).scale(1.3, 0.7, 0.8), kit.plain('#1f6f8a', 0.25, 0.2), x, y + 0.014 * s, z + 0.05 * s);
  P.add(rb(0.1 * s, 0.006, 0.14 * s, 0.002), gold(kit), x, y + 0.003, z + 0.004);
}
const treasures = (kit: Kit, egypt: boolean) => (P: Parts, y: number, i = 0) => {
  if (egypt) {
    if (i === 0) for (let k = 0; k < 4; k++) vase(kit, P, -0.33 + k * 0.22, y, 0, 0.24 + (k % 2) * 0.08, k);
    else if (i === 1) for (let k = 0; k < 5; k++) ushebti(kit, P, -0.34 + k * 0.17, y, 0.01, 0.19 + (k % 2) * 0.03);
    else for (let k = 0; k < 4; k++) (k % 2 ? scarab(kit, P, -0.3 + k * 0.2, y, 0.02) : vase(kit, P, -0.3 + k * 0.2, y, 0, 0.16, k + 1));
  } else {
    for (let k = 0; k < 4 - (i % 2); k++) {
      const x = -0.32 + k * 0.21 + (i % 2) * 0.1;
      if ((k + i) % 3 === 0) vase(kit, P, x, y, 0, 0.27, k + i);
      else if ((k + i) % 3 === 1) P.add(lathe([[0.04, 0], [0.045, 0.01], [0.012, 0.04], [0.014, 0.09], [0.07, 0.15], [0.075, 0.21], [0.07, 0.21], [0, 0.13]], 22), gold(kit), x, y, 0);
      else P.add(lathe([[0.05, 0], [0.055, 0.02], [0.03, 0.05], [0.05, 0.12], [0.02, 0.2], [0.026, 0.24], [0, 0.24]], 20), kit.plain('#3f6fa8', 0.2), x, y, 0);
    }
  }
};

/** Escritura jeroglífica: signos sueltos, dibujados a trazo. */
function glyphs(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, size: number, color: string, seed = 1) {
  c.save();
  c.strokeStyle = c.fillStyle = color;
  c.lineWidth = Math.max(1.5, size * 0.09);
  c.lineCap = 'round';
  let n = seed;
  for (let yy = y; yy + size <= y + h; yy += size * 1.25)
    for (let xx = x; xx + size <= x + w; xx += size * 1.15) {
      n = (n * 73 + 41) % 997;
      const s = size;
      c.save();
      c.translate(xx + s / 2, yy + s / 2);
      c.beginPath();
      switch (n % 9) {
        case 0: // ojo
          c.ellipse(0, 0, s * 0.42, s * 0.18, 0, 0, 7);
          c.moveTo(s * 0.12, 0);
          c.arc(0, 0, s * 0.12, 0, 7);
          break;
        case 1: // agua
          for (let k = 0; k <= 6; k++) c.lineTo(-s * 0.42 + k * s * 0.14, k % 2 ? -s * 0.1 : s * 0.1);
          break;
        case 2: // anj
          c.ellipse(0, -s * 0.22, s * 0.14, s * 0.2, 0, 0, 7);
          c.moveTo(0, 0);
          c.lineTo(0, s * 0.44);
          c.moveTo(-s * 0.26, s * 0.08);
          c.lineTo(s * 0.26, s * 0.08);
          break;
        case 3: // ave
          c.ellipse(0, 0, s * 0.28, s * 0.16, 0.4, 0, 7);
          c.moveTo(-s * 0.14, -s * 0.12);
          c.lineTo(-s * 0.2, -s * 0.36);
          c.lineTo(-s * 0.36, -s * 0.32);
          c.moveTo(0, s * 0.14);
          c.lineTo(0, s * 0.42);
          c.lineTo(-s * 0.12, s * 0.42);
          break;
        case 4: // sol
          c.arc(0, 0, s * 0.26, 0, 7);
          c.moveTo(s * 0.05, 0);
          c.arc(0, 0, s * 0.05, 0, 7);
          break;
        case 5: // caña
          c.moveTo(0, s * 0.44);
          c.lineTo(0, -s * 0.1);
          c.ellipse(s * 0.05, -s * 0.24, s * 0.09, s * 0.2, 0.2, 0, 7);
          break;
        case 6: // casa
          c.rect(-s * 0.34, -s * 0.18, s * 0.68, s * 0.4);
          break;
        case 7: // cuerda
          c.moveTo(-s * 0.1, s * 0.4);
          c.bezierCurveTo(s * 0.4, s * 0.1, -s * 0.4, -s * 0.1, s * 0.1, -s * 0.4);
          break;
        default: // pan y trazos
          c.arc(0, -s * 0.05, s * 0.24, Math.PI, 0);
          c.closePath();
          for (const q of [-1, 0, 1]) {
            c.moveTo(q * s * 0.16, s * 0.14);
            c.lineTo(q * s * 0.16, s * 0.4);
          }
      }
      c.stroke();
      c.restore();
    }
  c.restore();
}

function papyrus() {
  return canvasTex(768, 512, (c) => {
    c.fillStyle = '#d9bd84';
    c.fillRect(0, 0, 768, 512);
    c.globalAlpha = 0.12;
    c.fillStyle = '#6b4518';
    for (let i = 0; i < 90; i++) c.fillRect(0, i * 5.7, 768, i % 3);
    for (let i = 0; i < 120; i++) c.fillRect(i * 6.5, 0, i % 4 ? 1 : 3, 512);
    c.globalAlpha = 1;
    c.fillStyle = '#8c2f1c';
    c.fillRect(20, 20, 728, 10);
    c.fillRect(20, 482, 728, 10);
    glyphs(c, 30, 44, 210, 420, 34, '#2c1a0c', 5);
    glyphs(c, 540, 44, 210, 420, 34, '#2c1a0c', 11);
    // La balanza del juicio de Osiris: pluma y corazón
    c.strokeStyle = '#2c1a0c';
    c.lineWidth = 7;
    c.beginPath();
    c.moveTo(390, 130);
    c.lineTo(390, 440);
    c.moveTo(340, 440);
    c.lineTo(440, 440);
    c.moveTo(285, 165);
    c.lineTo(495, 165);
    c.stroke();
    c.lineWidth = 3;
    for (const x of [285, 495]) {
      c.beginPath();
      c.moveTo(x, 165);
      c.lineTo(x - 34, 290);
      c.lineTo(x + 34, 290);
      c.closePath();
      c.stroke();
      c.fillStyle = '#b98a2c';
      c.fillRect(x - 40, 290, 80, 9);
    }
    c.fillStyle = '#a5352a';
    c.beginPath();
    c.ellipse(285, 268, 17, 22, 0, 0, 7);
    c.fill();
    c.fillStyle = '#2f7f86';
    c.beginPath();
    c.ellipse(495, 250, 9, 38, 0.12, 0, 7);
    c.fill();
    c.fillStyle = '#c98f1e';
    c.beginPath();
    c.arc(390, 98, 28, 0, 7);
    c.fill();
  });
}

/** Contorno de un ataúd antropomorfo visto desde arriba (los pies en −y). */
function coffinShape(k: number) {
  const s = new THREE.Shape();
  s.moveTo(-0.17 * k, -0.95 * k);
  s.lineTo(0.17 * k, -0.95 * k);
  s.bezierCurveTo(0.2 * k, -0.5 * k, 0.34 * k, 0.1 * k, 0.33 * k, 0.42 * k);
  s.bezierCurveTo(0.33 * k, 0.56 * k, 0.2 * k, 0.56 * k, 0.21 * k, 0.68 * k);
  s.bezierCurveTo(0.22 * k, 1.0 * k, -0.22 * k, 1.0 * k, -0.21 * k, 0.68 * k);
  s.bezierCurveTo(-0.2 * k, 0.56 * k, -0.33 * k, 0.56 * k, -0.33 * k, 0.42 * k);
  s.bezierCurveTo(-0.34 * k, 0.1 * k, -0.2 * k, -0.5 * k, -0.17 * k, -0.95 * k);
  return s;
}

/** La tapa pintada: tocado a rayas, collar, alas y columnas de escritura (sin rasgos realistas). */
function coffinLid() {
  return canvasTex(512, 1400, (c) => {
    c.fillStyle = '#cf9a2f';
    c.fillRect(0, 0, 512, 1400);
    // Tocado (arriba), en bandas
    for (let i = 0; i < 26; i++) {
      c.fillStyle = i % 2 ? '#1f4a7a' : '#d9ab3c';
      c.fillRect(0, i * 17, 512, 17);
    }
    c.fillStyle = '#d9a75a';
    c.beginPath();
    c.ellipse(256, 215, 92, 128, 0, 0, 7);
    c.fill();
    c.strokeStyle = '#17202c';
    c.fillStyle = '#17202c';
    c.lineWidth = 7;
    for (const s of [-1, 1]) {
      c.beginPath();
      c.ellipse(256 + s * 38, 196, 23, 10, 0, 0, 7);
      c.stroke();
      c.beginPath();
      c.arc(256 + s * 38, 196, 8, 0, 7);
      c.fill();
      c.beginPath();
      c.moveTo(256 + s * 61, 196);
      c.lineTo(256 + s * 88, 200);
      c.moveTo(256 + s * 14, 172);
      c.quadraticCurveTo(256 + s * 40, 158, 256 + s * 66, 174);
      c.stroke();
    }
    c.lineWidth = 5;
    c.beginPath();
    c.moveTo(250, 236);
    c.lineTo(262, 236);
    c.moveTo(232, 274);
    c.quadraticCurveTo(256, 284, 280, 274);
    c.stroke();
    // Collar
    for (let i = 0; i < 6; i++) {
      c.strokeStyle = ['#b5352a', '#1f4a7a', '#d9ab3c', '#2f8f94', '#b5352a', '#1f4a7a'][i];
      c.lineWidth = 18;
      c.beginPath();
      c.ellipse(256, 370, 100 + i * 21, 60 + i * 21, 0, 0, Math.PI);
      c.stroke();
    }
    // Alas de Isis
    for (const s of [-1, 1])
      for (let i = 0; i < 9; i++) {
        c.strokeStyle = ['#1f4a7a', '#2f8f94', '#b5352a'][i % 3];
        c.lineWidth = 15;
        c.beginPath();
        c.moveTo(256 + s * 14, 640 + i * 3);
        c.quadraticCurveTo(256 + s * 130, 580 + i * 24, 256 + s * 250, 600 + i * 34);
        c.stroke();
      }
    c.fillStyle = '#b5352a';
    c.beginPath();
    c.arc(256, 612, 34, 0, 7);
    c.fill();
    // Columnas de texto y bandas
    c.fillStyle = '#ecd9a4';
    c.fillRect(196, 900, 120, 480);
    glyphs(c, 204, 912, 104, 460, 46, '#17202c', 7);
    for (let i = 0; i < 5; i++) {
      c.fillStyle = i % 2 ? '#b5352a' : '#1f4a7a';
      c.fillRect(0, 930 + i * 95, 186, 16);
      c.fillRect(326, 930 + i * 95, 186, 16);
    }
    c.strokeStyle = '#17202c';
    c.lineWidth = 5;
    c.strokeRect(196, 900, 120, 480);
  });
}

/** Ataúd en pie o tumbado: caja, tapa pintada y canto. La tapa mira a +z; los pies abajo. */
function coffin(kit: Kit, k: number) {
  const g = new THREE.Group();
  const P = new Parts();
  P.add(new THREE.ExtrudeGeometry(coffinShape(k), { depth: 0.24 * k, bevelEnabled: true, bevelSize: 0.012, bevelThickness: 0.012, bevelSegments: 2, curveSegments: 14 }), kit.plain('#7a4a22', 0.7), 0, 0, -0.26 * k);
  P.add(new THREE.ExtrudeGeometry(coffinShape(k * 1.01), { depth: 0.02, bevelEnabled: false, curveSegments: 14 }), gold(kit), 0, 0, -0.012);
  g.add(P.build('ataud'));
  const geo = new THREE.ExtrudeGeometry(coffinShape(k * 0.97), { depth: 0.001, bevelEnabled: true, bevelSize: 0.05, bevelOffset: -0.05, bevelThickness: 0.06, bevelSegments: 5, curveSegments: 18 });
  const p = geo.attributes.position;
  const uv = geo.attributes.uv;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i);
    const y = p.getY(i);
    uv.setXY(i, x / (0.68 * k) + 0.5, (y + 0.95 * k) / (1.88 * k));
  }
  const lid = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map: coffinLid(), roughness: 0.35, metalness: 0.25 }));
  lid.position.z = 0.068;
  g.add(lid);
  return g;
}

/** Cordón de terciopelo entre postes. */
function ropes(kit: Kit, P: Parts, pts: [number, number][], color = '#8c1f2c') {
  const m = brass(kit);
  for (const [x, z] of pts) {
    P.add(cyl(0.13, 0.14, 0.025, 24), m, x, 0.0125, z);
    P.add(cyl(0.02, 0.02, 0.9, 12), m, x, 0.46, z);
    P.add(new THREE.SphereGeometry(0.034, 14, 10), m, x, 0.93, z);
  }
  for (let i = 1; i < pts.length; i++) {
    const [a, b] = [pts[i - 1], pts[i]];
    P.add(new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(new THREE.Vector3(a[0], 0.85, a[1]), new THREE.Vector3((a[0] + b[0]) / 2, 0.45, (a[1] + b[1]) / 2), new THREE.Vector3(b[0], 0.85, b[1])), 18, 0.02, 10), kit.fabric(color), 0, 0, 0);
  }
}

/** Banco de museo: asiento acolchado sin respaldo. */
function bench(kit: Kit, w: number, color: string) {
  const P = new Parts();
  P.add(rb(w, 0.14, 0.5, 0.05, 3), kit.leather(color), 0, 0.4, 0);
  P.add(rb(w - 0.08, 0.05, 0.44, 0.01), kit.darkWood(), 0, 0.31, 0);
  for (const x of [-1, 1]) P.add(rb(0.06, 0.29, 0.42, 0.01), kit.darkWood(), x * (w / 2 - 0.2), 0.145, 0);
  return P.build('banco');
}

/** Cartela con unas líneas de texto. */
function label(g: THREE.Group, title: string, x: number, y: number, z: number, w = 0.26) {
  const t = canvasTex(256, 160, (c) => {
    c.fillStyle = '#f5f1e6';
    c.fillRect(0, 0, 256, 160);
    c.fillStyle = '#1d1b18';
    c.font = 'bold 28px Georgia, serif';
    c.fillText(title, 16, 44, 224);
    c.fillStyle = '#8a8478';
    for (let i = 0; i < 4; i++) c.fillRect(16, 68 + i * 20, i === 3 ? 120 : 220, 7);
  });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, w * 0.625), new THREE.MeshStandardMaterial({ map: t, roughness: 0.8 }));
  m.position.set(x, y, z);
  g.add(m);
}

/** Columna con basa y capitel; con `lotus`, papiriforme. */
function column(kit: Kit, P: Parts, x: number, z: number, h: number, m: THREE.Material, lotus: boolean) {
  P.add(rb(0.5, 0.1, 0.5, 0.01), m, x, 0.05, z);
  P.add(cyl(0.2, 0.23, 0.08, 28), m, x, 0.14, z);
  if (lotus) {
    P.add(lathe([[0.17, 0.18], [0.19, 0.5], [0.17, h - 0.6], [0.15, h - 0.5], [0.19, h - 0.42], [0.28, h - 0.12], [0.2, h - 0.12]], 28), m, x, 0, z);
    for (const [y, c] of [[h - 0.62, '#1f4a7a'], [h - 0.68, '#b5352a'], [h - 0.74, '#d9a93a']] as const) P.add(cyl(0.178, 0.178, 0.045, 28), kit.plain(c, 0.6), x, y, z);
  } else {
    P.add(cyl(0.155, 0.18, h - 0.5, 28), m, x, (h - 0.5) / 2 + 0.18, z);
    P.add(cyl(0.25, 0.16, 0.16, 28), m, x, h - 0.24, z);
  }
  P.add(rb(0.52, 0.14, 0.52, 0.01), m, x, h - 0.07, z);
}

function around(ctx: PlaceCtx, g: THREE.Group, P: Parts, lights: LightSpec[]) {
  const { kit } = ctx;
  const at = (o: THREE.Object3D, x: number, z: number, rot = 0, y = 0) => {
    o.position.set(x, y, z);
    o.rotation.y = rot;
    g.add(o);
  };
  const m = brass(kit);
  if (ctx.v === 'egypt') {
    const sand = photo(kit, 'marble', '#e2c48c', { roughness: 0.75 });
    // El sarcófago abierto de la sacerdotisa sobre su tarima, tras el cordón
    P.add(rb(2.5, 0.16, 1.35, 0.01), kit.plain('#1f2a30', 0.6), 3.75, 0.08, 0.55);
    P.add(rb(2.3, 0.5, 1.05, 0.02), sand, 3.75, 0.41, 0.55);
    P.add(rb(2.38, 0.06, 1.13, 0.012), sand, 3.75, 0.68, 0.55);
    const box = coffin(kit, 1.02);
    box.rotation.set(-Math.PI / 2, 0, Math.PI / 2, 'XYZ');
    box.position.set(3.75, 0.99, 0.55);
    g.add(box);
    shade(g, 3.75, 0.55, 2.5, 1.35, 0, 0.7);
    ropes(kit, P, [[2.3, 1.75], [3.75, 1.85], [5.2, 1.75]], '#1f4a7a');
    // Contra el fondo: segundo ataúd en pie en su vitrina, papiro y estela
    const up = coffin(kit, 0.98);
    up.position.set(2.75, 1.12, ZI + 0.36);
    g.add(up);
    P.add(rb(0.95, 0.16, 0.7, 0.01), kit.plain('#1f2a30', 0.6), 2.75, 0.08, ZI + 0.38);
    P.add(rb(0.95, 0.08, 0.7, 0.01), kit.plain('#1f2a30', 0.6), 2.75, 2.24, ZI + 0.38);
    for (const x of [-1, 1]) for (const z of [0.05, 0.71]) P.add(bx(0.018, 2.05, 0.018), m, 2.75 + x * 0.46, 1.18, ZI + z);
    const gl = new THREE.Mesh(new THREE.BoxGeometry(0.92, 2.04, 0.66), glassM(kit));
    gl.position.set(2.75, 1.18, ZI + 0.38);
    gl.userData.noShadow = true;
    g.add(gl);
    shade(g, 2.75, ZI + 0.38, 1, 0.75);
    P.add(rb(1.34, 0.94, 0.04, 0.008), kit.darkWood(), 4.25, 1.72, ZI + 0.03);
    const pp = new THREE.Mesh(new THREE.PlaneGeometry(1.24, 0.84), new THREE.MeshStandardMaterial({ map: papyrus(), roughness: 0.75 }));
    pp.position.set(4.25, 1.72, ZI + 0.053);
    g.add(pp);
    label(g, 'Libro de los Muertos', 4.25, 1.08, ZI + 0.012);
    label(g, 'Meritamón', 3.35, 1.2, ZI + 0.012);
    column(kit, P, 5.3, ZI + 0.32, H - 0.12, sand, true);
    column(kit, P, 1.98, ZI + 0.3, H - 0.12, sand, true);
    shade(g, 5.3, ZI + 0.32, 0.5, 0.5);
    shade(g, 1.98, ZI + 0.3, 0.5, 0.5);
    // Vasos canopos en su pedestal
    P.add(rb(1.1, 0.8, 0.36, 0.01), kit.plain('#1f2a30', 0.6), 4.25, 0.4, ZI + 0.25);
    for (let i = 0; i < 4; i++) {
      const x = 3.87 + i * 0.25;
      P.add(lathe([[0.055, 0], [0.06, 0.01], [0.085, 0.14], [0.07, 0.2], [0, 0.2]], 22), kit.plain('#e6d5ab', 0.6), x, 0.8, ZI + 0.25);
      P.add(new THREE.SphereGeometry(0.052, 18, 12).scale(1, 1.05, 1), kit.plain(['#c98f5a', '#3a3230', '#8a5a34', '#c9a36a'][i], 0.6), x, 1.035, ZI + 0.25);
      if (i !== 0) for (const s of [-1, 1]) P.add(new THREE.ConeGeometry(0.016, 0.05, 8), kit.plain(['#c98f5a', '#3a3230', '#8a5a34', '#c9a36a'][i], 0.6), x + s * 0.028, 1.1, ZI + 0.25);
    }
    shade(g, 4.25, ZI + 0.25, 1.15, 0.45);
    // Obelisco de granito con sus columnas de escritura
    const face4 = canvasTex(160, 1024, (c) => {
      c.fillStyle = '#7d5a4c';
      c.fillRect(0, 0, 160, 1024);
      for (let i = 0; i < 2600; i++) {
        c.fillStyle = ['rgba(40,25,22,0.35)', 'rgba(220,180,160,0.3)', 'rgba(120,70,60,0.4)'][i % 3];
        c.fillRect((i * 97) % 160, (i * 389) % 1024, 2, 2);
      }
      glyphs(c, 46, 40, 74, 960, 60, '#2b1814', 9);
    });
    const ob = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.25, 1.75, 4, 1).rotateY(Math.PI / 4), new THREE.MeshStandardMaterial({ map: face4, roughness: 0.4 }));
    const uv = ob.geometry.attributes.uv;
    for (let i = 0; i < 10; i++) uv.setX(i, i % 5);
    face4.wrapS = THREE.RepeatWrapping;
    ob.position.set(5.2, 1.27, -0.62);
    g.add(ob);
    P.add(new THREE.ConeGeometry(0.17, 0.2, 4).rotateY(Math.PI / 4), gold(kit), 5.2, 2.245, -0.62);
    P.add(rb(0.62, 0.4, 0.62, 0.012), sand, 5.2, 0.2, -0.62);
    shade(g, 5.2, -0.62, 0.66, 0.66, 0, 0.75);
    lights.push(spot('#ffdf9e', 60, [3.75, 3.6, 2.4], [3.75, 0.8, 0.5], 32, 0.6, { around: true, shadow: true }));
    lights.push(spot('#ffe2ae', 30, [3.4, 3.3, 0.6], [3.4, 1.4, ZI], 42, 0.7, { around: true }));
    return;
  }
  if (ctx.v === 'oval') {
    // La galería alta: balaustrada sobre el vacío, cortinajes con cordones y la baranda curva
    const st = marble(kit, '#efe6d6');
    const bal: [number, number][] = [[0.045, 0], [0.045, 0.03], [0.028, 0.06], [0.055, 0.2], [0.03, 0.36], [0.022, 0.46], [0.045, 0.52], [0.045, 0.56]];
    const run = (n: number, f: (t: number) => [number, number, number]) => {
      for (let i = 0; i <= n; i++) {
        const [x, z] = f(i / n);
        if (i % 7 === 0) P.add(rb(0.24, 0.84, 0.24, 0.015), st, x, 0.42, z);
        else P.add(lathe(bal, 14), st, x, 0.16, z);
      }
      for (let i = 0; i < n; i++) {
        const [x0, z0] = f(i / n);
        const [x1, z1] = f((i + 1) / n);
        const l = Math.hypot(x1 - x0, z1 - z0) + 0.012;
        const a = -Math.atan2(z1 - z0, x1 - x0);
        P.add(bx(l, 0.16, 0.2), st, (x0 + x1) / 2, 0.08, (z0 + z1) / 2, [0, a, 0]);
        P.add(rb(l, 0.09, 0.26, 0.02), st, (x0 + x1) / 2, 0.77, (z0 + z1) / 2, [0, a, 0]);
      }
    };
    run(35, (t) => [-1.6 + t * 7.0, 2.72 - Math.sin(t * Math.PI) * -0.0 - 0.5 * (2 * t - 1) ** 2, 0]);
    const vel = kit.fabric('#8c1f2c');
    for (const { u: x } of BAYS) {
      for (const s of [-1, 1]) P.add(curtain(0.3, 2.55), vel, x + s * 0.56, 2.55, ZI + 0.14);
      P.add(rb(1.4, 0.34, 0.14, 0.03), vel, x, 2.62, ZI + 0.16);
      for (let i = 0; i < 9; i++) P.add(new THREE.SphereGeometry(0.075, 14, 10).scale(1, 0.8, 0.5), vel, x - 0.6 + i * 0.15, 2.45, ZI + 0.19);
      P.add(rb(1.46, 0.05, 0.18, 0.012), gold(kit), x, 2.81, ZI + 0.16);
      for (const s of [-1, 1]) {
        P.add(new THREE.TorusGeometry(0.15, 0.016, 10, 28).scale(1.05, 0.8, 1), gold(kit), x + s * 0.56, 1.12, ZI + 0.15, [Math.PI / 2, 0, 0]);
        P.add(cyl(0.012, 0.012, 0.28, 8), gold(kit), x + s * 0.5, 0.98, ZI + 0.27);
        P.add(cyl(0.02, 0.045, 0.14, 16), gold(kit), x + s * 0.5, 0.8, ZI + 0.27);
      }
      g.add(casement(ctx, BAYS.find((q) => q.u === x)!, st, { cols: 2, rows: 4 }));
    }
    for (const x of [1.95, 3.67, 5.38]) {
      column(kit, P, x, ZI + 0.28, H - 0.12, st, false);
      shade(g, x, ZI + 0.28, 0.5, 0.5);
    }
    // El rótulo de la Exposición y dos banquetas
    const sign = canvasTex(512, 640, (c) => {
      c.fillStyle = '#14324f';
      c.fillRect(0, 0, 512, 640);
      c.fillStyle = '#e9c24a';
      for (let i = 0; i < 9; i++) {
        c.save();
        c.translate(256, 420);
        c.rotate(((i - 4) * Math.PI) / 16);
        c.fillRect(-9, -330, 18, 250);
        c.restore();
      }
      c.beginPath();
      c.arc(256, 420, 70, Math.PI, 0);
      c.fill();
      c.fillRect(60, 420, 392, 12);
      c.font = 'bold 44px Georgia, serif';
      c.textAlign = 'center';
      c.fillText('EXPOSICIÓN', 256, 500);
      c.font = '32px Georgia, serif';
      c.fillText('Barcelona 1929', 256, 556);
    });
    P.add(rb(0.62, 0.78, 0.03, 0.006), gold(kit), 5.1, 1.18, 1.1, [-0.14, -0.35, 0]);
    const s = new THREE.Mesh(new THREE.PlaneGeometry(0.56, 0.7), new THREE.MeshStandardMaterial({ map: sign, roughness: 0.7 }));
    s.position.set(5.094, 1.183, 1.118);
    s.rotation.set(-0.14, -0.35, 0);
    s.rotation.order = 'XYZ';
    g.add(s);
    for (const a of [-1, 1]) P.add(cyl(0.014, 0.014, 1.55, 8), kit.darkWood(), 5.1 + a * 0.24, 0.76, 1.08, [-0.14, 0, a * -0.1]);
    P.add(cyl(0.014, 0.014, 1.5, 8), kit.darkWood(), 5.18, 0.73, 0.84, [0.24, 0, 0]);
    at(bench(kit, 1.5, '#8c1f2c'), 3.7, 0.45);
    shade(g, 3.7, 0.45, 1.5, 0.5, 0, 0.65);
    // Araña de cristal
    const C = new Parts();
    const cr = kit.plain('#f4f0e4', 0.05, 0.1);
    C.add(cyl(0.008, 0.008, 0.8, 8), gold(kit), 0, 0.5, 0);
    for (const [r, y, n] of [[0.42, 0, 12], [0.27, 0.16, 8]] as const) {
      C.add(new THREE.TorusGeometry(r, 0.012, 8, 40), gold(kit), 0, y, 0, [Math.PI / 2, 0, 0]);
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2;
        C.add(cyl(0.012, 0.012, 0.08, 8), glow(kit, '#ffe6b8', 1.8), Math.cos(a) * r, y + 0.05, Math.sin(a) * r);
        for (let j = 0; j < 3; j++) C.add(new THREE.OctahedronGeometry(0.017), cr, Math.cos(a + 0.13) * r, y - 0.035 - j * 0.04, Math.sin(a + 0.13) * r);
      }
    }
    C.add(new THREE.OctahedronGeometry(0.06), cr, 0, -0.12, 0);
    at(C.build('arana'), 3.7, 0.9, 0, 2.3);
    lights.push(bulb('#ffd9a0', 13, [3.7, 2.2, 0.9], 6, { around: true, shadow: true }));
    return;
  }
  // Sala de pintura: cuadros con su lámpara, escultura en el centro, banco y cordón
  [[2.55, 0.95, 0.72], [3.75, 1.05, 0.8], [4.95, 0.9, 0.68]].forEach(([x, w, h], i) => {
    at(picture(kit, w, h), x, ZI + 0.02, 0, 1.68);
    P.add(cyl(0.014, 0.014, w * 0.5, 10), m, x, 1.68 + h / 2 + 0.15, ZI + 0.16, [0, 0, Math.PI / 2]);
    P.add(cyl(0.006, 0.006, 0.17, 6), m, x, 1.68 + h / 2 + 0.13, ZI + 0.08, [Math.PI / 2, 0, 0]);
    label(g, ['El valle', 'Atardecer', 'Tormenta'][i], x + w / 2 + 0.13, 1.35, ZI + 0.012, 0.15);
  });
  ropes(kit, P, [[2.1, -0.95], [3.2, -0.95], [4.3, -0.95], [5.35, -0.95]]);
  const st = marble(kit, '#f2efe8');
  P.add(rb(0.52, 0.95, 0.52, 0.012), kit.plain('#2a2c30', 0.5), 4.2, 0.475, 0.75);
  P.add(rb(0.56, 0.04, 0.56, 0.01), kit.plain('#2a2c30', 0.5), 4.2, 0.96, 0.75);
  // Escultura abstracta: tres aros de mármol entrelazados
  P.add(new THREE.TorusKnotGeometry(0.22, 0.062, 160, 16, 2, 3), st, 4.2, 1.4, 0.75);
  P.add(cyl(0.05, 0.12, 0.12, 20), st, 4.2, 1.04, 0.75);
  shade(g, 4.2, 0.75, 0.56, 0.56, 0, 0.75);
  label(g, 'Infinito', 4.2, 0.75, 1.014, 0.2);
  at(bench(kit, 1.5, '#3a2c28'), 2.7, 1.6);
  shade(g, 2.7, 1.6, 1.5, 0.5, 0, 0.65);
  const c = tableCase(kit, 1.1, 0.6, (Q, y) => {
    const f = treasures(kit, false);
    f(Q, y, 1);
  });
  at(c, 4.55, 2.35);
  shade(g, 4.55, 2.35, 1.1, 0.6, 0, 0.75);
  lights.push(spot('#fff0d6', 55, [3.7, 3.7, 2.6], [4.0, 0.9, 0.5], 40, 0.7, { around: true, shadow: true }));
  lights.push(spot('#ffe9c6', 34, [3.75, 3.4, 0.8], [3.75, 1.6, ZI], 50, 0.7, { around: true }));
}

function make(ctx: PlaceCtx): PlaceOut {
  const { kit, L } = ctx;
  const k = look(ctx);
  const paint = kit.textured(`mu:pared:${k.wall}`, 'plaster', k.wall, { roughness: 0.92 });
  const trim = ctx.v === 'egypt' ? photo(kit, 'marble', '#e2c48c', { roughness: 0.75 }) : marble(kit, k.trim);
  const win: Hole | null = ctx.glass ? { u: ctx.glass.u, w: ctx.glass.w, y0: ctx.glass.y0, h: ctx.glass.h } : null;
  const shell = new THREE.Group();
  shell.name = 'paredes';
  const extra: THREE.Object3D[] = [];
  const g = new THREE.Group();
  const S = new Parts();
  const P = new Parts();
  const flatB = marked(ctx, 'back');
  const flatL = marked(ctx, 'left');
  const wall = (A: Parts, a: number, b: number, own: boolean) => {
    const holes = own ? (win ? [win] : []) : ctx.v === 'oval' ? BAYS : [];
    const flat = own && flatB;
    wallRun(A, holes, own ? a : a - 0.004, b, 0, H, paint, own ? -1.75 : -1.75 + JOIN, 0.1);
    wallRun(A, holes, a, b, 0, 0.2, trim, ZI + (flat ? -0.003 : 0.012), flat ? 0.012 : 0.03);
    if (!flat) wallRun(A, holes, a, b, 2.35, 2.4, trim, ZI + 0.01, 0.03);
    A.add(rb(b - a, 0.12, 0.14, 0.02), trim, (a + b) / 2, H - 0.06, ZI + 0.05);
    A.add(rb(b - a, 0.05, 0.2, 0.012), trim, (a + b) / 2, H + 0.02, ZI + 0.05);
    A.add(bx(b - a, 0.04, 0.1), trim, (a + b) / 2, H + 0.02, -1.75);
  };
  wall(S, -1.8, 1.8, true);
  wall(P, 1.8, X1, false);
  S.add(bx(0.1, H, 3.6), paint, -1.75, H / 2, 0);
  S.add(bx(flatL ? 0.012 : 0.03, 0.2, 3.6), trim, ZI + (flatL ? -0.003 : 0.012), 0.1, 0);
  if (!flatL) S.add(bx(0.03, 0.05, 3.6), trim, ZI + 0.01, 2.375, 0);
  S.add(rb(0.14, 0.12, 3.6, 0.02), trim, ZI + 0.05, H - 0.06, 0);
  S.add(rb(0.2, 0.05, 3.6, 0.012), trim, ZI + 0.05, H + 0.02, 0);
  // Friso pintado (egipcio) sobre la línea de los cuadros
  if (ctx.v === 'egypt') {
    const fr = canvasTex(1024, 192, (c) => {
      c.fillStyle = '#d8bd86';
      c.fillRect(0, 0, 1024, 192);
      for (const y of [6, 172]) for (let i = 0; i < 64; i++) {
        c.fillStyle = ['#1f4a7a', '#b5352a', '#2f8f94', '#cf9a2f'][i % 4];
        c.fillRect(i * 16, y, 14, 14);
      }
      glyphs(c, 14, 34, 1000, 130, 56, '#5b2f16', 3);
      glyphs(c, 14, 100, 1000, 66, 56, '#1f3f63', 17);
    });
    fr.wrapS = THREE.RepeatWrapping;
    const mat = new THREE.MeshStandardMaterial({ map: fr, roughness: 0.85 });
    const strip = (len: number, x: number, z: number, ry: number, to: THREE.Group) => {
      const q = new THREE.PlaneGeometry(len, 0.42);
      const uv = q.attributes.uv;
      for (let i = 0; i < uv.count; i++) uv.setX(i, (uv.getX(i) * len) / 2.24);
      const o = new THREE.Mesh(q, mat);
      o.position.set(x, 2.66, z);
      o.rotation.y = ry;
      to.add(o);
    };
    strip(3.4, 0.05, ZI + 0.004, 0, shell);
    strip(3.5, ZI + 0.004, 0.02, Math.PI / 2, shell);
    strip(X1 - 1.8, (X1 + 1.8) / 2, ZI + 0.004, 0, g);
    strip(Z1 - 1.77, ZI + 0.004, (Z1 + 1.77) / 2, Math.PI / 2, g);
  }
  // Un cuadro o un papiro en la pared de la izquierda, si cabe
  if (!flatL) {
    const busy = L.props.filter((p) => p.p !== 'table' && p.rect[0] < -1.3).map((p) => [p.rect[2], p.rect[3]] as [number, number]);
    const z = slot(busy, -1.6, 1.7, 1.15, 0.3);
    if (z !== null) {
      let o: THREE.Object3D;
      if (ctx.v === 'egypt') {
        o = new THREE.Group();
        o.add(new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.7, 0.03), kit.darkWood()));
        const q = new THREE.Mesh(new THREE.PlaneGeometry(0.92, 0.62), new THREE.MeshStandardMaterial({ map: papyrus(), roughness: 0.75 }));
        q.position.z = 0.017;
        o.add(q);
      } else o = picture(kit, 0.95, 0.7);
      o.position.set(ZI + 0.02, 1.68, z);
      o.rotation.y = Math.PI / 2;
      shell.add(o);
    }
  }
  shell.add(S.build('sala'));

  // ——— Alrededor ———
  const fl = marble(kit, k.floor);
  const flo = asFloor(fl);
  P.add(bx(X1 - 1.8, 0.012, 3.6), flo, (X1 + 1.8) / 2, 0.004, 0);
  P.add(bx(X1 + 1.8, 0.012, Z1 - 1.8), flo, (X1 - 1.8) / 2, 0.004, (Z1 + 1.8) / 2);
  P.add(bx(X1 + 1.8, 0.2, Z1 + 1.8), kit.plain('#2a2826', 0.9), (X1 - 1.8) / 2, -0.102, (Z1 - 1.8) / 2);
  P.add(bx(0.1, 0.3, Z1 + 1.8), paint, X1 + 0.05, 0.15, (Z1 - 1.8) / 2);
  P.add(bx(0.102, 0.012, Z1 + 1.8), trim, X1 + 0.05, 0.306, (Z1 - 1.8) / 2);
  // La de la izquierda sigue entera
  const lz = (Z1 + 1.8) / 2;
  P.add(bx(0.1, H, Z1 - 1.796), paint, -1.75 + JOIN, H / 2, (Z1 + 1.796) / 2);
  P.add(bx(0.03, 0.2, Z1 - 1.8), trim, ZI + 0.012, 0.1, lz);
  P.add(bx(0.03, 0.05, Z1 - 1.8), trim, ZI + 0.01, 2.375, lz);
  P.add(rb(0.14, 0.12, Z1 - 1.8, 0.02), trim, ZI + 0.05, H - 0.06, lz);
  P.add(rb(0.2, 0.05, Z1 - 1.8, 0.012), trim, ZI + 0.05, H + 0.02, lz);
  P.add(bx(0.1, 0.04, Z1 - 1.8), trim, -1.75, H + 0.02, lz);
  const lights: LightSpec[] = [];
  around(ctx, g, P, lights);
  // Raíl de focos (moderno)
  if (ctx.v !== 'oval') {
    const E = new Parts();
    const blk = kit.plain('#17181a', 0.5, 0.4);
    E.add(bx(3.3, 0.03, 0.04), blk, 0.05, H - 0.03, -0.35);
    for (const x of [-1.2, 0, 1.2]) {
      E.add(cyl(0.012, 0.012, 0.08, 8), blk, x, H - 0.08, -0.35);
      E.add(cyl(0.045, 0.035, 0.15, 18), blk, x, H - 0.17, -0.38, [0.5, 0, 0]);
      E.add(cyl(0.036, 0.036, 0.004, 18), glow(kit, '#fff0d2', 2), x, H - 0.237, -0.345 - 0.071, [0.5, 0, 0]);
    }
    extra.push(E.build('focos'));
  }
  g.add(P.build('museo'));
  seamless(g, paint);

  const I = new Parts();
  const ceil = kit.textured('mu:techo', 'plaster', '#d9d4c8', { roughness: 0.95 });
  I.add(face(X1 + 1.8, Z1 + 1.8), ceil, (X1 - 1.8) / 2, H + 0.03, (Z1 - 1.8) / 2, [Math.PI / 2, 0, 0]);
  I.add(face(X1 + 1.8, H), paint, (X1 - 1.8) / 2, H / 2, Z1, [0, Math.PI, 0]);
  I.add(face(Z1 + 1.8, H), paint, X1, H / 2, (Z1 - 1.8) / 2, [0, -Math.PI / 2, 0]);

  lights.push(bulb('#ffe0b4', 9, [0.2, 2.7, 0.2], 6));
  const px = slot(backBusy(ctx, win, PLATE_Y), -1.68, 1.78, 0.46, L.plateX ?? 0) ?? 1.5;
  return {
    shell,
    extra,
    around: g,
    inside: I.build('paredes-dentro'),
    door: { x: 0, z: 1.8, nx: 0, nz: -1, leaf: false },
    sounds: { door: [0, 1.2, 2.8], window: win ? [win.u, win.y0 + win.h / 2, ZI] : [3.7, 1.8, -1.6] },
    win: win ? { c: [win.u, win.y0 + win.h / 2, ZI], n: [0, 0, 1], w: win.w, h: win.h } : undefined,
    plate: [px, PLATE_Y],
    tape: -1.81,
    lamp: spot(ctx.v === 'egypt' ? '#ffe2b6' : '#ffeed8', 115, [1.6, 6.4, 4.6], [1.2, 0, -0.2], 46, 0.85, { shadow: true }),
    lights,
    env: 0.38,
    view: { theta: 33, phi: 62, r: 9.9, target: [1.3, 0.8, 0.2], fit: 3.9 },
    bounds: [-1.85, X1 + 0.1, -0.21, -1.85, Z1],
  };
}

export const maker: PlaceMaker = {
  era: { oval: 'old' },
  tex: ['marble'],
  floor: (c) => ({ key: 'marble' as unknown as TexKey, color: look(c).floor, rough: 0.25 }),
  make,
  prop(c, p) {
    const { kit } = c;
    const egypt = c.v === 'egypt';
    if (p.p === 'table') return { g: tableCase(kit, p.w, p.d, (P, y) => {
      if (egypt) {
        for (let i = 0; i < 5; i++) scarab(kit, P, -p.w / 2 + 0.2 + i * ((p.w - 0.4) / 4), y, 0.12, 0.85);
        for (let i = 0; i < 3; i++) P.add(new THREE.TorusGeometry(0.07 + i * 0.018, 0.007, 8, 32, Math.PI * 1.6), i === 1 ? kit.plain('#1f6f8a', 0.3) : gold(kit), -0.15, y + 0.01, -0.1, [Math.PI / 2, 0, 0.6]);
        ushebti(kit, P, 0.25, y, -0.08, 0.2);
      } else treasures(kit, false)(P, y, 1);
    }), shadows: under(p.w, p.d) };
    if (p.p === 'shelf' && inFront(p)) return { g: tableCase(kit, p.w, p.d, (P, y) => treasures(kit, egypt)(P, y, 1)), shadows: under(p.w, p.d) };
    if (p.p === 'shelf') return { g: tallCase(kit, p.w, p.d, treasures(kit, egypt)), shadows: under(p.w, p.d) };
    if (p.p === 'sofa') return { g: bench(kit, p.w, c.v === 'oval' ? '#8c1f2c' : '#3a2c28'), shadows: under(p.w, 0.5) };
    return null;
  },
};
