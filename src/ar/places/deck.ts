// Fase 52: lugares con el paisaje encima. El coche panorámico parado en la nieve del Albula, el salón del yate con su
// cubierta y el mar, y la casa de compuertas en lo alto de la presa de Lousadela.
import * as THREE from 'three';
import { rng } from '../../game/rng';
import { type Built, bx, canvasTex, cyl, type Kit, lathe, Parts, rb } from '../furniture';
import type { TexKey } from '../textures';
import { bottle, bulb, glow, inFront, photo, type PlaceCtx, type PlaceMaker, type PlaceOut, shade, spot, under, wineGlass } from './common';
import { hall, ZI } from './hall';
import { fir, snowM } from './lodge';
import { gear, rack, sign } from './works';

const PI = Math.PI;
const steel = (kit: Kit) => kit.plain('#c3c9cc', 0.25, 0.9);
const dark = (kit: Kit) => kit.plain('#22252a', 0.5, 0.4);
const glass = (kit: Kit) => kit.mat('de:vidrio', () => new THREE.MeshStandardMaterial({ color: '#e8eef0', roughness: 0.05, transparent: true, opacity: 0.4 }));
const at = (g: THREE.Group, o: THREE.Object3D, x: number, y: number, z: number, ry = 0) => {
  o.position.set(x, y, z);
  o.rotation.y = ry;
  g.add(o);
  return o;
};
/** Superficie con relieve sobre un rectángulo de x0…x1 y z0…z1. */
function ground(x0: number, x1: number, z0: number, z1: number, step: number, h: (x: number, z: number) => number) {
  const w = x1 - x0;
  const d = z1 - z0;
  const geo = new THREE.PlaneGeometry(w, d, Math.round(w / step), Math.round(d / step)).rotateX(-PI / 2);
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) p.setY(i, h(p.getX(i) + (x0 + x1) / 2, p.getZ(i) + (z0 + z1) / 2));
  geo.computeVertexNormals();
  return geo;
}
/** El canto de ese terreno, para que la maqueta quede maciza por los lados que se ven. */
function skirt(x0: number, x1: number, z0: number, z1: number, base: number, h: (x: number, z: number) => number) {
  const pos: number[] = [];
  const quad = (ax: number, az: number, bx2: number, bz: number) => {
    const ay = h(ax, az);
    const by = h(bx2, bz);
    pos.push(ax, base, az, bx2, base, bz, bx2, by, bz, ax, base, az, bx2, by, bz, ax, ay, az);
  };
  const n = 60;
  for (let i = 0; i < n; i++) {
    const a = x0 + ((x1 - x0) * i) / n;
    const b = x0 + ((x1 - x0) * (i + 1)) / n;
    quad(a, z1, b, z1);
    const c = z1 - ((z1 - z0) * i) / n;
    const d = z1 - ((z1 - z0) * (i + 1)) / n;
    quad(x1, c, x1, d);
    quad(x0, z0 + ((z1 - z0) * i) / n, x0, z0 + ((z1 - z0) * (i + 1)) / n);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array((pos.length / 3) * 2), 2));
  geo.computeVertexNormals();
  return geo;
}

// ——— El coche panorámico ———
const RED = '#a8191c';
/** Butaca giratoria de primera. */
function trainSeat(kit: Kit, low = false) {
  const P = new Parts();
  const c = kit.fabric('#2f4f7a', 0.95);
  const l = kit.leather('#c9b08a');
  P.add(cyl(0.06, 0.09, 0.26, 18), dark(kit), 0, 0.13, 0);
  P.add(rb(0.52, 0.16, 0.5, 0.05, 3), c, 0, 0.38, 0.02);
  if (low) P.add(rb(0.5, 0.34, 0.12, 0.05, 3), c, 0, 0.6, -0.22, [-0.12, 0, 0]);
  else P.add(rb(0.5, 0.66, 0.14, 0.06, 3), c, 0, 0.78, -0.24, [-0.16, 0, 0]);
  if (!low) P.add(rb(0.36, 0.17, 0.1, 0.04, 3), l, 0, 1.06, -0.22, [-0.16, 0, 0]);
  if (!low) for (const s of [-1, 1]) {
    P.add(rb(0.07, 0.05, 0.4, 0.02), l, s * 0.28, 0.6, 0.0);
    P.add(rb(0.05, 0.24, 0.08, 0.015), dark(kit), s * 0.28, 0.47, -0.1);
  }
  return P.build('butaca-tren');
}
function coachTable(kit: Kit, P: Parts, x: number, z: number, w: number, d: number, set = true) {
  P.add(rb(w, 0.035, d, 0.015), kit.textured('de:arce', 'oak', '#e0c49a', { roughness: 0.35 }), x, 0.73, z);
  P.add(rb(w + 0.012, 0.018, d + 0.012, 0.008), steel(kit), x, 0.722, z);
  P.add(cyl(0.03, 0.045, 0.7, 14), steel(kit), x, 0.36, z);
  if (!set) return;
  P.add(cyl(0.035, 0.05, 0.02, 18), steel(kit), x, 0.757, z - d / 2 + 0.12);
  P.add(cyl(0.008, 0.008, 0.16, 8), steel(kit), x, 0.84, z - d / 2 + 0.12);
  P.add(cyl(0.035, 0.065, 0.08, 20), glow(kit, '#ffd9a0', 1.4), x, 0.95, z - d / 2 + 0.12);
}
function luggage(kit: Kit): Built {
  const P = new Parts();
  const bag = (x: number, y: number, z: number, w: number, h: number, d: number, c: string, ry: number) => {
    P.add(rb(w, h, d, 0.04, 3), kit.plain(c, 0.35, 0.1), x, y + h / 2, z, [0, ry, 0]);
    for (let i = -2; i <= 2; i++) P.add(rb(0.012, h - 0.08, d + 0.012, 0.005), kit.plain(c, 0.35, 0.1), x + Math.cos(ry) * i * w * 0.17, y + h / 2, z - Math.sin(ry) * i * w * 0.17, [0, ry, 0]);
    P.add(new THREE.TorusGeometry(0.055, 0.009, 6, 16, PI), dark(kit), x, y + h, z, [0, ry, 0]);
  };
  bag(-0.12, 0.03, -0.05, 0.4, 0.62, 0.26, '#8a2432', 0.1);
  bag(0.16, 0.03, 0.17, 0.36, 0.46, 0.22, '#2a4a5a', -0.25);
  P.add(rb(0.42, 0.22, 0.24, 0.07, 3), kit.leather('#a87a4a'), -0.1, 0.8, -0.05, [0, 0.2, 0]);
  // Un par de esquís envueltos, de pie detrás
  for (const s of [-1, 1]) P.add(rb(0.07, 1.25, 0.022, 0.008), kit.plain(s > 0 ? '#e8b23a' : '#d8d8d4', 0.3), 0.2 + s * 0.045, 0.64, -0.2, [0.06, 0, s * 0.03]);
  return { g: P.build('equipaje'), shadows: under(0.62, 0.6) };
}

function panorama(ctx: PlaceCtx): PlaceOut {
  const { kit } = ctx;
  const wall = kit.plain('#e4e2da', 0.4);
  const trim = kit.textured('de:arce', 'oak', '#e0c49a', { roughness: 0.35 });
  const fl = kit.textured('de:moqueta', 'carpet', '#43526a', { roughness: 0.98 });
  const h = hall(ctx, {
    h: 2.1, x1: 5.5, z1: 2.05, wall, base: { m: trim, h: 0.7, cap: steel(kit) }, floor: fl, under: RED, cut: steel(kit), env: 0.36,
    win: { u: 0, w: 1.9, y0: 0.82, h: 1.12 }, frame: kit.plain('#d9dcdc', 0.3, 0.5), panes: [1, 1],
    holes: [{ u: 3.05, w: 1.75, y0: 0.82, h: 1.12 }, { u: 4.75, w: 1.1, y0: 0.82, h: 1.12 }],
    view: { r: 11.4, phi: 61, target: [1.75, 0.2, 0.55], fit: 4.8 },
    lamp: spot('#cfdcff', 105, [1.6, 6.0, 4.8], [1.0, 0, 0], 50, 0.85, { shadow: true }),
  });
  const { P, S, g } = h;
  const M = steel(kit);
  const red = kit.plain(RED, 0.22, 0.35);
  // El cristal que se curva hacia el techo, con sus costillas
  const pane = kit.mat('de:techo', () => new THREE.MeshStandardMaterial({ color: '#9fc0dc', roughness: 0.04, metalness: 0.2, transparent: true, opacity: 0.26, side: THREE.DoubleSide }));
  const R = 0.62;
  const curve = (A: Parts, x0: number, x1: number) => {
    A.add(new THREE.CylinderGeometry(R, R, x1 - x0, 20, 1, true, 0, PI / 2), pane, (x0 + x1) / 2, h.H, ZI - 0.03 + R, [0, PI, PI / 2]);
    A.add(rb(x1 - x0, 0.06, 0.09, 0.015), red, (x0 + x1) / 2, h.H + 0.02, ZI - 0.03);
    A.add(rb(x1 - x0, 0.05, 0.07, 0.015), red, (x0 + x1) / 2, h.H + R, ZI - 0.03 + R);
  };
  const rib = (A: Parts, x: number) => A.add(new THREE.TorusGeometry(R, 0.028, 8, 18, PI / 2), M, x, h.H, ZI - 0.03 + R, [0, PI / 2, 0]);
  curve(S, -1.8, 1.8);
  for (const x of [-1.76, -1.0, 1.0]) rib(S, x);
  curve(P, 1.8, 5.5);
  for (const x of [2.1, 4.06, 5.45]) rib(P, x);
  // Portaequipajes de cristal con maletas
  P.add(rb(3.3, 0.02, 0.36, 0.006), glass(kit), 3.8, 2.0, ZI + 0.2);
  P.add(cyl(0.012, 0.012, 3.3, 10), M, 3.8, 2.01, ZI + 0.38, [0, 0, PI / 2]);
  [[2.6, 0.5, '#6a4a30'], [3.3, 0.42, '#2a4a5a'], [4.5, 0.55, '#8a2432']].forEach(([x, w, c]) => P.add(rb(w as number, 0.2, 0.28, 0.03), kit.plain(c as string, 0.5), x as number, 2.11, ZI + 0.2));
  // Las otras ventanas: la nieve de fuera
  const out = snowy();
  for (const [u, w] of [[3.05, 1.75], [4.75, 1.1]]) {
    at(g, new THREE.Mesh(new THREE.PlaneGeometry(w, 1.12), new THREE.MeshStandardMaterial({ map: out, emissive: '#ffffff', emissiveMap: out, emissiveIntensity: 0.55, roughness: 0.1 })), u, 1.38, ZI - 0.05);
    for (const s of [-1, 1]) {
      P.add(rb(0.05, 1.2, 0.05, 0.012), M, u + s * (w / 2 + 0.005), 1.38, ZI + 0.01);
      P.add(rb(w + 0.1, 0.05, 0.05, 0.012), M, u, 1.38 + s * 0.57, ZI + 0.01);
    }
  }
  // La puerta del coche siguiente, al fondo
  const dz = h.left(0.9, 1.1);
  if (dz !== null) {
    S.add(rb(0.03, 1.98, 0.86, 0.012), M, ZI + 0.02, 0.99, dz);
    S.add(rb(0.035, 1.9, 0.76, 0.012), kit.plain('#c9ccc8', 0.35, 0.3), ZI + 0.024, 0.97, dz);
    S.add(rb(0.012, 0.95, 0.46, 0.005), kit.plain('#16202c', 0.08, 0.6), ZI + 0.043, 1.32, dz);
    S.add(cyl(0.013, 0.013, 0.5, 10), M, ZI + 0.075, 1.0, dz + 0.3);
    S.add(rb(0.012, 0.09, 0.3, 0.004), glow(kit, '#3fd07a', 0.9), ZI + 0.012, 2.04, dz);
  }
  // Compartimentos: butacas enfrentadas con su mesa, a los dos lados del pasillo
  const seats: [number, number, number][] = [[2.3, -1.15, PI / 2], [3.85, -1.15, -PI / 2], [4.3, -1.15, PI / 2], [2.3, 1.45, PI / 2], [3.85, 1.45, -PI / 2], [4.45, 1.45, PI / 2]];
  for (const [x, z, r] of seats) {
    at(g, trainSeat(kit), x, 0, z, r);
    shade(g, x, z, 0.6, 0.6);
  }
  coachTable(kit, P, 3.08, -1.25, 0.8, 0.72);
  coachTable(kit, P, 3.08, 1.5, 0.8, 0.72);
  coachTable(kit, P, 5.05, -1.25, 0.6, 0.72);
  // La fiesta interrumpida: tarta, copas y un antifaz de cumpleaños
  P.add(cyl(0.12, 0.12, 0.09, 30), kit.plain('#f6ead8', 0.6), 3.08, 0.795, 1.55);
  P.add(cyl(0.122, 0.122, 0.02, 30), kit.plain('#6a3420', 0.5), 3.08, 0.835, 1.55);
  for (let i = 0; i < 6; i++) P.add(cyl(0.004, 0.004, 0.06, 6), kit.plain(['#c8232a', '#e8c36a'][i % 2], 0.5), 3.08 + Math.cos(i) * 0.07, 0.87, 1.55 + Math.sin(i) * 0.07);
  for (const [x, z] of [[2.85, 1.35], [3.3, 1.4], [2.9, -1.1], [3.25, -1.05]]) wineGlass(P, glass(kit), x, 0.748, z, kit.plain('#e8c36a', 0.2));
  bottle(P, kit.plain('#23402a', 0.12), kit.plain('#d9b45a', 0.3, 0.8), 3.3, 0.748, 1.7, 0.3);
  // La moqueta del pasillo y la puerta del coche siguiente
  P.add(bx(3.68, 0.014, 0.75), kit.textured('de:pasillo', 'carpet', '#7a2430', { roughness: 0.98 }), 3.65, 0.006, 0.18);
  // Costado cortado, con la librea y el rótulo
  const L = h.X1 + 1.9;
  const cx = (h.X1 - 1.8) / 2;
  P.add(bx(L, 0.72, 0.06), red, cx, -0.28, h.Z1 + 0.06);
  P.add(bx(0.06, 0.72, h.Z1 + 1.86), red, h.X1 + 0.12, -0.28, (h.Z1 - 1.8) / 2);
  P.add(bx(L, 0.03, 0.07), kit.plain('#e8e4d8', 0.3), cx, 0.02, h.Z1 + 0.062);
  P.add(bx(L, 0.02, 0.07), kit.plain('#e8e4d8', 0.3), cx, -0.54, h.Z1 + 0.062);
  const name = new THREE.Mesh(
    new THREE.PlaneGeometry(3.6, 0.34),
    new THREE.MeshStandardMaterial({
      map: canvasTex(1024, 96, (c) => {
        c.fillStyle = RED;
        c.fillRect(0, 0, 1024, 96);
        c.fillStyle = '#f4efe2';
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.font = 'bold 62px Arial, sans-serif';
        c.fillText('ALBULA · PANORAMA', 512, 52, 980);
      }),
      roughness: 0.25,
      metalness: 0.2,
    }),
  );
  at(g, name, 2.6, -0.24, h.Z1 + 0.095);
  // El alud: nieve hasta los estribos, un lomo enorme sobre la cabeza del coche, abetos tronchados y rocas
  const r = rng(6);
  const hill = (x: number, z: number) => {
    const n = 0.05 * Math.sin(x * 2.3 + z * 1.1) + 0.04 * Math.sin(z * 3.1 - x * 1.7) + 0.02 * Math.sin(x * 7 + z * 5);
    const dx = Math.max(0, x - 5.4);
    const heap = 1.75 * (1 - Math.exp(-((dx / 0.75) ** 2))) * (0.75 + 0.25 * Math.sin(z * 1.3 + 1));
    const side = x < 5.4 ? 0.35 * Math.exp(-(((5.4 - x) / 1.1) ** 2)) : 0;
    const front = z > 2.2 ? 0.22 * Math.min(1, (z - 2.2) / 0.8) * Math.sin(x * 0.9 + 0.6) : 0;
    return -0.68 + n + heap + side * (z > 2.1 ? 1 : 0) + front;
  };
  const X0 = -2.6;
  const X2 = 6.9;
  const Z2 = 3.5;
  P.add(ground(X0, X2, -1.86, Z2, 0.09, hill), snowM(kit), (X0 + X2) / 2, 0, (Z2 - 1.86) / 2);
  P.add(skirt(X0, X2, -1.86, Z2, -1.15, hill), kit.mat('de:nieve-corte', () => new THREE.MeshStandardMaterial({ color: '#b9cbdc', roughness: 0.95, side: THREE.DoubleSide })));
  for (let i = 0; i < 26; i++) {
    const x = 5.65 + r.next() * 1.1;
    const z = -1.4 + r.next() * 4.6;
    const q = 0.07 + r.next() * 0.15;
    P.add(new THREE.DodecahedronGeometry(q), i % 4 ? snowM(kit) : kit.plain('#5a5f66', 0.95), x, hill(x, z) + q * 0.4, z, [r.next() * 3, r.next() * 3, 0]);
  }
  for (const [x, z, hh, tx, tz] of [[6.35, 0.9, 1.5, 0.3, -0.75], [6.2, -0.9, 1.2, -0.35, 0.5]]) {
    const t = fir(kit, hh, Math.round(x * 10));
    t.rotation.set(tx, 0, tz);
    t.position.set(x, hill(x, z) - 0.12, z);
    g.add(t);
  }
  const f2 = fir(kit, 1.25, 4);
  f2.position.set(-2.2, hill(-2.2, 2.7) - 0.05, 2.75);
  g.add(f2);
  h.lights.push(
    bulb('#ffe0b0', 9, [0.3, 1.95, 0.4], 5),
    bulb('#ffd8a0', 7, [3.1, 1.75, -0.7], 3.4, { around: true, shadow: true }),
    bulb('#ffd8a0', 5, [4.4, 1.6, 1.0], 3.2, { around: true }),
    spot('#a9c4ff', 170, [7, 6, 7], [4.6, -0.3, 1.4], 40, 0.8, { around: true }),
  );
  return h.done({ bounds: [X0, X2, -1.15, -1.86, Z2], sounds: { door: [0, 1.2, 1.9], window: [h.win?.u ?? 0, 1.3, ZI] } });
}
/** La ladera de noche, nevando: lo que se ve por las otras ventanas del coche. */
const snowy = () =>
  canvasTex(512, 384, (c) => {
    const k = c.createLinearGradient(0, 0, 0, 384);
    k.addColorStop(0, '#101a34');
    k.addColorStop(0.6, '#33456c');
    k.addColorStop(1, '#8fa6cc');
    c.fillStyle = k;
    c.fillRect(0, 0, 512, 384);
    const r = rng(8);
    for (const [y, a, col] of [[190, 90, '#2a3a5e'], [240, 60, '#5a72a0'], [300, 34, '#a9bfe0']] as const) {
      c.fillStyle = col;
      c.beginPath();
      c.moveTo(0, 384);
      for (let x = 0; x <= 512; x += 8) c.lineTo(x, y - a * Math.abs(Math.sin(x / 97 + y)) - 9 * Math.sin(x / 19 + y));
      c.lineTo(512, 384);
      c.closePath();
      c.fill();
    }
    for (let i = 0; i < 12; i++) {
      const x = r.next() * 512;
      const y = 300 + r.next() * 40;
      const h = 40 + r.next() * 50;
      c.fillStyle = '#16243c';
      c.beginPath();
      c.moveTo(x, y - h);
      c.lineTo(x + h * 0.24, y);
      c.lineTo(x - h * 0.24, y);
      c.closePath();
      c.fill();
    }
    for (let i = 0; i < 260; i++) {
      c.fillStyle = `rgba(255,255,255,${0.25 + r.next() * 0.6})`;
      c.beginPath();
      c.arc(r.next() * 512, r.next() * 384, 0.8 + r.next() * 2.6, 0, PI * 2);
      c.fill();
    }
  });

// ——— El yate ———
/** Tablones de teca con su calafateado negro. */
const teak = (kit: Kit) =>
  kit.mat('de:teca', () => {
    const map = canvasTex(512, 512, (c) => {
      const r = rng(17);
      for (let i = 0; i < 8; i++) {
        const v = r.next();
        c.fillStyle = `rgb(${176 + v * 26},${128 + v * 22},${82 + v * 16})`;
        c.fillRect(0, i * 64, 512, 64);
        for (let j = 0; j < 46; j++) {
          c.fillStyle = `rgba(90,55,25,${0.05 + r.next() * 0.1})`;
          c.fillRect(r.next() * 512, i * 64 + r.next() * 62, 60 + r.next() * 180, 1.4);
        }
        c.fillStyle = '#1c1916';
        c.fillRect(0, i * 64, 512, 5);
        c.fillRect((i * 173) % 512, i * 64, 5, 64);
      }
    });
    map.wrapS = map.wrapT = THREE.RepeatWrapping;
    const m = new THREE.MeshStandardMaterial({ map, roughness: 0.6 });
    m.userData.tile = 0.8;
    return m;
  });
function lounger(kit: Kit) {
  const P = new Parts();
  const c = kit.fabric('#f2efe6', 0.95);
  P.add(rb(0.66, 0.06, 1.25, 0.015), teak(kit), 0, 0.27, 0.32);
  for (const z of [-0.2, 0.85]) for (const s of [-1, 1]) P.add(rb(0.05, 0.25, 0.05, 0.008), teak(kit), s * 0.28, 0.125, z);
  P.add(rb(0.62, 0.1, 1.2, 0.04, 3), c, 0, 0.345, 0.32);
  P.add(rb(0.62, 0.1, 0.72, 0.04, 3), c, 0, 0.55, -0.52, [0.65, 0, 0]);
  P.add(rb(0.64, 0.04, 0.72, 0.012), teak(kit), 0, 0.49, -0.55, [0.65, 0, 0]);
  P.add(rb(0.5, 0.09, 0.2, 0.04, 3), kit.fabric('#1f4e79', 0.95), 0, 0.74, -0.68, [0.65, 0, 0]);
  return P.build('tumbona');
}

function yacht(ctx: PlaceCtx): PlaceOut {
  const { kit } = ctx;
  const wall = kit.plain('#f1efe8', 0.25);
  const wal = kit.textured('de:nogal', 'walnut', '#c9a58a', { roughness: 0.3, color: '#6a4430' });
  const h = hall(ctx, {
    h: 2.35, x1: 3.0, z1: 2.3, wall, base: { m: wal, h: 0.62, cap: steel(kit) }, top: wal, floor: kit.textured('de:tarima', 'woodFloor', '#b98a5c', { roughness: 0.6 }), under: '#f3f3ef', cut: kit.plain('#d5dadc', 0.3, 0.4), env: 0.4,
    win: { u: 0, w: 1.75, y0: 1.0, h: 0.72 }, frame: steel(kit), panes: [1, 1],
    view: { r: 11, phi: 61, target: [1.55, 0.1, 0.45], fit: 4.6 },
    lamp: spot('#fff0dc', 105, [1.6, 6.2, 4.8], [1.1, 0, 0], 50, 0.85, { shadow: true }),
  });
  const { P, g } = h;
  const M = steel(kit);
  const hull = kit.plain('#f7f7f3', 0.12, 0.05);
  const navy = kit.plain('#1b3558', 0.2, 0.1);
  // El bar del salón, junto a la puerta de cubierta
  P.add(rb(0.95, 1.02, 0.42, 0.02), wal, 2.42, 0.51, ZI + 0.24);
  P.add(rb(1.05, 0.04, 0.52, 0.012), photo(kit, 'marble', '#eeeae2', { roughness: 0.2 }), 2.42, 1.04, ZI + 0.25);
  P.add(rb(0.95, 0.02, 0.2, 0.005), glass(kit), 2.42, 1.55, ZI + 0.12);
  for (let i = 0; i < 5; i++) bottle(P, kit.plain(['#6a4a1c', '#23402a', '#dfe8ee', '#1c2c44', '#8a3a1c'][i], 0.1), dark(kit), 2.06 + i * 0.17, 1.56, ZI + 0.12, 0.27);
  for (let i = 0; i < 4; i++) wineGlass(P, glass(kit), 2.1 + i * 0.12, 1.06, ZI + 0.32);
  P.add(rb(0.9, 0.012, 0.012, 0.003), glow(kit, '#ffd9a0', 1.8), 2.42, 1.53, ZI + 0.2);
  P.add(rb(0.9, 0.012, 0.012, 0.003), glow(kit, '#8fd0ff', 1.8), 2.42, 0.06, ZI + 0.47);
  shade(g, 2.42, ZI + 0.26, 1.0, 0.5);
  for (const x of [2.2, 2.65]) {
    P.add(cyl(0.15, 0.17, 0.02, 26), M, x, 0.02, -0.95);
    P.add(cyl(0.02, 0.02, 0.68, 12), M, x, 0.36, -0.95);
    P.add(cyl(0.17, 0.15, 0.07, 28), kit.leather('#e6dcc6'), x, 0.73, -0.95);
    shade(g, x, -0.95, 0.34, 0.34);
  }
  // Timón antiguo en la pared de la izquierda
  P.add(new THREE.TorusGeometry(0.27, 0.022, 10, 40), wal, -1.68, 1.5, 2.05, [0, PI / 2, 0]);
  for (let i = 0; i < 4; i++) P.add(cyl(0.012, 0.012, 0.74, 10), wal, -1.68, 1.5, 2.05, [(i * PI) / 4, 0, 0]);
  P.add(cyl(0.05, 0.05, 0.05, 20), kit.plain('#c39a48', 0.28, 1), -1.68, 1.5, 2.05, [0, 0, PI / 2]);
  // La cubierta de popa
  const DX = 5.95;
  const cx = (3.1 + DX) / 2;
  const cd = (h.Z1 - 1.8) / 2;
  P.add(bx(DX - 3.05, 0.012, h.Z1 + 1.8), teak(kit), cx, 0.004, cd);
  P.add(cyl(0.018, 0.018, 2.35, 12), M, 3.05, 1.175, ZI + 0.02);
  // El casco: blanco, con su franja azul, y las ventanas de los camarotes
  const HL = DX + 1.85;
  const hx = (DX - 1.85) / 2;
  P.add(bx(HL, 1.1, 0.08), hull, hx, -0.55, h.Z1 + 0.04);
  P.add(bx(0.08, 1.1, h.Z1 + 1.88), hull, DX + 0.04, -0.55, cd);
  P.add(rb(HL + 0.06, 0.06, 0.13, 0.025), M, hx, 0.0, h.Z1 + 0.05);
  P.add(rb(0.13, 0.06, h.Z1 + 1.9, 0.025), M, DX + 0.05, 0.0, cd);
  P.add(bx(HL + 0.01, 0.12, 0.09), navy, hx, -0.76, h.Z1 + 0.042);
  P.add(bx(0.09, 0.12, h.Z1 + 1.89), navy, DX + 0.042, -0.76, cd);
  for (let i = 0; i < 4; i++) {
    P.add(rb(0.72, 0.2, 0.03, 0.014), M, -0.9 + i * 1.25, -0.36, h.Z1 + 0.08);
    P.add(rb(0.67, 0.155, 0.034, 0.01), i % 2 ? glow(kit, '#ffdca0', 1.1) : kit.plain('#0e1a28', 0.05, 0.6), -0.9 + i * 1.25, -0.36, h.Z1 + 0.082);
  }
  const nm = sign(1.35, 0.26, '#f7f7f3', '#1b3558', [['ESTRELLA', 0.54, 82]], '#f7f7f3');
  at(g, nm, DX + 0.085, -0.34, 0.4, PI / 2);
  // Barandilla de acero con su flotador
  const rail = (x0: number, z0: number, x1: number, z1: number) => {
    const len = Math.hypot(x1 - x0, z1 - z0);
    const a = -Math.atan2(z1 - z0, x1 - x0);
    for (const [y, q] of [[0.9, 0.02], [0.62, 0.009], [0.34, 0.009]]) P.add(cyl(q, q, len, 12), M, (x0 + x1) / 2, y, (z0 + z1) / 2, [0, a, PI / 2]);
    const n = Math.max(1, Math.round(len / 0.9));
    for (let i = 0; i <= n; i++) P.add(cyl(0.014, 0.018, 0.9, 12), M, x0 + ((x1 - x0) * i) / n, 0.45, z0 + ((z1 - z0) * i) / n);
  };
  rail(3.15, -1.74, DX - 0.04, -1.74);
  rail(DX - 0.04, -1.74, DX - 0.04, h.Z1 - 0.05);
  rail(3.15, h.Z1 - 0.05, DX - 0.04, h.Z1 - 0.05);
  const ring = kit.plain('#f4f2ea', 0.5);
  P.add(new THREE.TorusGeometry(0.24, 0.06, 14, 44), ring, 4.6, 0.62, -1.66);
  for (let i = 0; i < 4; i++) P.add(new THREE.TorusGeometry(0.24, 0.063, 14, 10, 0.42), kit.plain('#d8431f', 0.5), 4.6, 0.62, -1.66, [0, 0, i * (PI / 2) + 0.57]);
  // Tumbonas, mesa de teca con el champán y farolillos
  at(g, lounger(kit), 4.05, 0.01, -0.55, 0.12);
  at(g, lounger(kit), 5.0, 0.01, -0.55, -0.1);
  shade(g, 4.05, -0.4, 0.75, 1.7, 0.12);
  shade(g, 5.0, -0.4, 0.75, 1.7, -0.1);
  const T = teak(kit);
  P.add(cyl(0.44, 0.44, 0.035, 44), T, 4.6, 0.72, 1.45);
  P.add(cyl(0.04, 0.05, 0.7, 14), M, 4.6, 0.36, 1.45);
  P.add(cyl(0.24, 0.26, 0.025, 30), M, 4.6, 0.02, 1.45);
  shade(g, 4.6, 1.45, 0.9, 0.9, 0, 0.6);
  P.add(lathe([[0, 0], [0.08, 0], [0.105, 0.17], [0.112, 0.175], [0.1, 0.175], [0.075, 0.01], [0, 0.01]], 28), M, 4.6, 0.738, 1.42);
  bottle(P, kit.plain('#23402a', 0.12), kit.plain('#d9b45a', 0.3, 0.8), 4.6, 0.8, 1.42, 0.3);
  for (const [x, z] of [[4.36, 1.6], [4.82, 1.62], [4.78, 1.22]]) wineGlass(P, glass(kit), x, 0.738, z, kit.plain('#e8c36a', 0.2));
  for (const [x, z, a] of [[3.85, 1.5, PI / 2], [5.35, 1.45, -PI / 2]]) {
    const C = new Parts();
    C.add(rb(0.48, 0.05, 0.46, 0.015), T, 0, 0.42, 0);
    C.add(rb(0.46, 0.08, 0.44, 0.035, 3), kit.fabric('#1f4e79', 0.95), 0, 0.48, 0);
    C.add(rb(0.48, 0.5, 0.045, 0.015), T, 0, 0.7, -0.23, [-0.18, 0, 0]);
    for (const p of [-1, 1]) for (const q of [-1, 1]) C.add(rb(0.045, 0.42, 0.045, 0.01), T, p * 0.2, 0.21, q * 0.19);
    for (const p of [-1, 1]) C.add(rb(0.05, 0.03, 0.46, 0.01), T, p * 0.24, 0.63, 0);
    at(g, C.build('sillon-teca'), x, 0.01, z, a);
    shade(g, x, z, 0.52, 0.52);
  }
  for (const [x, z] of [[5.7, -1.45], [3.4, 2.0], [5.7, 2.05]]) {
    P.add(cyl(0.05, 0.06, 0.02, 18), dark(kit), x, 0.02, z);
    P.add(cyl(0.045, 0.045, 0.14, 18), glow(kit, '#ffd08a', 1.7), x, 0.1, z);
    P.add(cyl(0.02, 0.055, 0.04, 18), dark(kit), x, 0.19, z);
  }
  // Un cabo adujado en espiral
  for (let i = 0; i < 6; i++) P.add(new THREE.TorusGeometry(0.05 + i * 0.03, 0.014, 7, 30), kit.plain('#a8946a', 0.95), 3.42, 0.025, -1.25, [PI / 2, 0, 0]);
  // El mar
  const wave = (x: number, z: number) => {
    const n = 0.055 * Math.sin(x * 1.7 + z * 0.9) + 0.04 * Math.sin(z * 2.6 - x * 1.2) + 0.022 * Math.sin(x * 5.1 + z * 3.7) + 0.012 * Math.sin(x * 9 - z * 8);
    return -0.92 + n;
  };
  const X0 = -2.7;
  const X2 = 7.1;
  const Z2 = 3.7;
  const sea = kit.mat('de:mar', () => new THREE.MeshStandardMaterial({ color: '#1c5a78', roughness: 0.12, metalness: 0.25 }));
  P.add(ground(X0, X2, -1.86, Z2, 0.08, wave), sea, (X0 + X2) / 2, 0, (Z2 - 1.86) / 2);
  P.add(skirt(X0, X2, -1.86, Z2, -1.5, wave), kit.mat('de:mar-corte', () => new THREE.MeshStandardMaterial({ color: '#123f58', roughness: 0.2, side: THREE.DoubleSide })));
  // Espuma junto al casco
  const foam = canvasTex(1024, 64, (c) => {
    c.clearRect(0, 0, 1024, 64);
    const r = rng(5);
    for (let i = 0; i < 700; i++) {
      c.fillStyle = `rgba(240,250,252,${0.1 + r.next() * 0.35})`;
      c.beginPath();
      c.ellipse(r.next() * 1024, 6 + r.next() ** 2 * 50, 4 + r.next() * 12, 2 + r.next() * 3, 0, 0, PI * 2);
      c.fill();
    }
  }, false);
  const fm = new THREE.MeshStandardMaterial({ map: foam, transparent: true, depthWrite: false, roughness: 1 });
  const f1 = new THREE.Mesh(new THREE.PlaneGeometry(HL, 0.34), fm);
  f1.rotation.x = -PI / 2;
  f1.position.set(hx, -0.79, h.Z1 + 0.25);
  const f3 = new THREE.Mesh(new THREE.PlaneGeometry(h.Z1 + 1.9, 0.34), fm);
  f3.rotation.set(-PI / 2, 0, PI / 2);
  f3.position.set(DX + 0.25, -0.79, cd);
  g.add(f1, f3);
  h.lights.push(
    bulb('#ffe2b8', 9, [0.3, 2.1, 0.4], 5),
    bulb('#ffd49a', 5, [2.4, 1.9, -0.7], 3, { around: true }),
    bulb('#ffc88a', 6, [4.6, 1.6, 0.6], 3.6, { around: true, shadow: true }),
    spot('#9fc0ff', 170, [6, 6, 8], [3.6, -0.6, 1.6], 42, 0.8, { around: true }),
  );
  return h.done({ bounds: [X0, X2, -1.5, -1.86, Z2], sounds: { door: [3.0, 1.2, 0.4], window: [h.win?.u ?? 0, 1.35, ZI] } });
}

// ——— La casa de compuertas ———
const concrete = (kit: Kit, color = '#9a9c98') =>
  kit.mat(`de:hormigon:${color}`, () => {
    const map = canvasTex(512, 512, (c) => {
      c.fillStyle = '#d6d6d2';
      c.fillRect(0, 0, 512, 512);
      const r = rng(23);
      for (let i = 0; i < 110; i++) {
        const x = r.next() * 512;
        const y = r.next() * 512;
        const q = 30 + r.next() * 90;
        const col = r.next() > 0.5 ? '40,40,38' : '255,255,250';
        const k = c.createRadialGradient(x, y, 0, x, y, q);
        k.addColorStop(0, `rgba(${col},${0.05 + r.next() * 0.1})`);
        k.addColorStop(1, `rgba(${col},0)`);
        c.fillStyle = k;
        c.fillRect(x - q, y - q, q * 2, q * 2);
      }
      for (let i = 0; i < 2600; i++) {
        c.fillStyle = `rgba(${r.next() > 0.5 ? '40,40,38' : '255,255,250'},${0.05 + r.next() * 0.14})`;
        c.fillRect(r.next() * 512, r.next() * 512, 1 + r.next() * 2, 1 + r.next() * 2);
      }
      // Tablas del encofrado, separadores y chorreones
      c.fillStyle = 'rgba(40,40,38,0.32)';
      for (let i = 0; i < 4; i++) c.fillRect(0, i * 128, 512, 2.5);
      c.fillRect(0, 0, 2.5, 512);
      c.fillRect(256, 0, 2.5, 512);
      for (let y = 0; y < 2; y++) for (let x = 0; x < 2; x++) {
        c.beginPath();
        c.arc(64 + x * 256 + 60, 64 + y * 256, 5, 0, PI * 2);
        c.fill();
      }
      for (let i = 0; i < 16; i++) {
        const x = r.next() * 512;
        const k = c.createLinearGradient(0, 0, 0, 420);
        k.addColorStop(0, 'rgba(60,52,40,0.2)');
        k.addColorStop(1, 'rgba(60,52,40,0)');
        c.fillStyle = k;
        c.fillRect(x, 0, 4 + r.next() * 14, 200 + r.next() * 220);
      }
    });
    map.wrapS = map.wrapT = THREE.RepeatWrapping;
    const m = new THREE.MeshStandardMaterial({ map, color, roughness: 0.92 });
    m.userData.tile = 2.0;
    return m;
  });
const toolShelf = (kit: Kit) => (P: Parts, y: number, i: number, room: number, w = 0.8) => {
  const n = 3;
  for (let k = 0; k < n; k++) {
    const x = -w / 2 + (w * (k + 0.5)) / n;
    const q = (k + i) % 3;
    if (q === 0) {
      P.add(rb(0.2, 0.17, 0.26, 0.008), kit.plain('#3f5a6a', 0.5, 0.2), x, y + 0.086, 0);
      P.add(rb(0.12, 0.05, 0.004, 0.002), kit.plain('#f2efe2', 0.8), x, y + 0.1, 0.132);
    } else if (q === 1) {
      // Casco de obra
      P.add(new THREE.SphereGeometry(0.11, 24, 14, 0, PI * 2, 0, PI / 2).scale(1, 0.9, 1.2), kit.plain(['#e8b21f', '#f2f0e8'][i % 2], 0.3), x, y + 0.012, 0);
      P.add(cyl(0.125, 0.125, 0.01, 28).scale(1, 1, 1.25), kit.plain(['#e8b21f', '#f2f0e8'][i % 2], 0.3), x, y + 0.012, 0.012);
    } else {
      P.add(cyl(0.06, 0.06, Math.min(0.24, room), 22), kit.plain('#b3201c', 0.35), x, y + Math.min(0.24, room) / 2, 0);
      P.add(cyl(0.02, 0.05, 0.04, 16), dark(kit), x, y + Math.min(0.24, room) + 0.02, 0);
    }
  }
};
/** Mecanismo de una compuerta: husillo, caja de engranajes con motor y volante de mano. */
function gateHoist(kit: Kit) {
  const P = new Parts();
  const paint = kit.plain('#2f5f7a', 0.4, 0.3);
  const y = kit.plain('#e0a32e', 0.4, 0.1);
  const M = steel(kit);
  for (const s of [-1, 1]) {
    P.add(rb(0.16, 1.1, 0.16, 0.012), y, s * 0.46, 0.55, 0);
    P.add(rb(0.3, 0.04, 0.34, 0.008), dark(kit), s * 0.46, 0.02, 0);
    for (const a of [-1, 1]) for (const b of [-1, 1]) P.add(cyl(0.017, 0.017, 0.03, 6), M, s * 0.46 + a * 0.1, 0.05, b * 0.12);
  }
  P.add(rb(1.2, 0.2, 0.28, 0.015), y, 0, 1.18, 0);
  P.add(cyl(0.18, 0.2, 0.24, 30), paint, 0, 1.4, 0);
  P.add(cyl(0.19, 0.19, 0.04, 30), paint, 0, 1.53, 0);
  for (let i = 0; i < 8; i++) P.add(cyl(0.013, 0.013, 0.02, 6), M, Math.cos((i * PI) / 4) * 0.155, 1.56, Math.sin((i * PI) / 4) * 0.155);
  // Husillo roscado
  P.add(cyl(0.042, 0.042, 2.5, 18), kit.plain('#8f8a7e', 0.3, 0.9), 0, 1.25, 0);
  for (let i = 0; i < 34; i++) P.add(new THREE.TorusGeometry(0.044, 0.006, 6, 18), M, 0, 1.6 + i * 0.026, 0, [PI / 2, 0, 0]);
  P.add(cyl(0.06, 0.06, 0.03, 18), M, 0, 2.51, 0);
  // Motor
  P.add(cyl(0.12, 0.12, 0.34, 24), paint, 0.36, 1.42, 0, [0, 0, PI / 2]);
  for (let i = 0; i < 6; i++) P.add(new THREE.TorusGeometry(0.123, 0.007, 6, 24), paint, 0.25 + i * 0.045, 1.42, 0, [0, PI / 2, 0]);
  P.add(rb(0.12, 0.08, 0.1, 0.01), dark(kit), 0.36, 1.56, 0);
  // Volante de mano, de cara
  P.add(cyl(0.022, 0.022, 0.26, 12), M, -0.02, 1.4, 0.27, [PI / 2, 0, 0]);
  P.add(new THREE.TorusGeometry(0.27, 0.024, 10, 40), kit.plain('#b3201c', 0.35), -0.02, 1.4, 0.38);
  for (let i = 0; i < 3; i++) P.add(cyl(0.014, 0.014, 0.52, 10), kit.plain('#b3201c', 0.35), -0.02, 1.4, 0.38, [0, 0, (i * PI) / 3]);
  P.add(cyl(0.05, 0.05, 0.05, 20), M, -0.02, 1.4, 0.38, [PI / 2, 0, 0]);
  // La hoja de la compuerta, asomando de su ranura
  P.add(rb(0.74, 0.5, 0.07, 0.008), kit.plain('#5f5a50', 0.7, 0.5), 0, 0.2, 0);
  for (const q of [-0.22, 0, 0.22]) P.add(rb(0.04, 0.5, 0.1, 0.006), kit.plain('#5f5a50', 0.7, 0.5), q, 0.2, 0);
  return P.build('compuerta');
}

function sluice(ctx: PlaceCtx): PlaceOut {
  const { kit } = ctx;
  const wall = concrete(kit, '#a9aca6');
  const green = kit.plain('#4f6f66', 0.5, 0.05);
  const fl = concrete(kit, '#7d827f');
  const DX = 2.55;
  const h = hall(ctx, {
    h: 2.8, x1: 5.7, z1: 2.2, wall, base: { m: green, h: 1.0 }, floor: fl, under: '#8b8e88', cut: kit.plain('#c9cbc4', 0.9), env: 0.38,
    win: { u: 0, w: 1.3, y0: 1.15, h: 0.8 }, frame: kit.plain('#3a4a46', 0.5, 0.4), panes: [3, 2],
    holes: [{ u: DX, w: 0.95, y0: 0, h: 2.08 }, { u: 4.55, w: 1.7, y0: 1.75, h: 0.62 }],
    view: { r: 11, phi: 62, target: [1.45, 0.25, 0.4], fit: 4.4 },
    lamp: spot('#ffe2c0', 105, [1.6, 6.4, 4.8], [1.2, 0, 0], 48, 0.85, { shadow: true }),
  });
  const { P, S, g } = h;
  const M = steel(kit);
  // La puerta de atrás, forzada: marco reventado, hoja abierta hacia dentro, y el valle al amanecer
  const dawn = valley();
  const paintOn = (w: number, hh: number, x: number, y: number, z: number) => at(g, new THREE.Mesh(new THREE.PlaneGeometry(w, hh), new THREE.MeshStandardMaterial({ map: dawn, emissive: '#ffffff', emissiveMap: dawn, emissiveIntensity: 0.7, roughness: 0.9 })), x, y, z);
  paintOn(0.95, 2.08, DX, 1.04, ZI - 0.09);
  paintOn(1.7, 0.62, 4.55, 2.06, ZI - 0.07);
  const fr = kit.plain('#3a4a46', 0.5, 0.4);
  for (const s of [-1, 1]) P.add(rb(0.07, 2.12, 0.08, 0.01), fr, DX + s * 0.49, 1.06, ZI + 0.015);
  P.add(rb(1.06, 0.07, 0.08, 0.01), fr, DX, 2.1, ZI + 0.015);
  const D = new Parts();
  D.add(rb(0.9, 2.0, 0.045, 0.008), kit.plain('#5f7a70', 0.5, 0.3), 0.45, 1.02, 0);
  for (const y of [0.55, 1.5]) D.add(rb(0.62, 0.7, 0.05, 0.008), kit.plain('#577066', 0.5, 0.3), 0.45, y, 0);
  D.add(rb(0.05, 0.16, 0.08, 0.008), M, 0.84, 1.03, 0, [0, 0, 0.5]);
  D.add(cyl(0.011, 0.011, 0.12, 8), M, 0.8, 1.04, 0.06, [0.5, 0, 1.2]);
  const leaf = D.build('puerta-forzada');
  leaf.position.set(DX + 0.47, 0, ZI + 0.06);
  leaf.rotation.set(0.02, -1.95 + PI, 0.03);
  leaf.rotation.y = -(PI - 0.95);
  g.add(leaf);
  const splinter = kit.plain('#d8c9a8', 0.9);
  for (let i = 0; i < 7; i++) P.add(new THREE.ConeGeometry(0.008, 0.09 + (i % 3) * 0.05, 5), splinter, DX - 0.46 + (i % 2) * 0.02, 0.86 + i * 0.05, ZI + 0.07, [0, 0, 0.7 + (i % 3) * 0.5]);
  P.add(rb(0.62, 0.028, 0.03, 0.01), dark(kit), DX - 0.15, 0.03, ZI + 0.55, [0, 0.5, 0]);
  // Las dos compuertas sobre su foso con rejilla
  P.add(bx(2.7, 0.02, 0.62), kit.plain('#0c1114', 0.9), 4.35, 0.004, -0.72);
  for (let i = 0; i < 34; i++) if (Math.abs(((i * 0.08) % 1.34) - 0.63) > 0.42) P.add(bx(0.014, 0.03, 0.62), M, 3.04 + i * 0.08, 0.016, -0.72);
  for (const z of [-1.03, -0.41]) P.add(rb(2.74, 0.035, 0.045, 0.006), kit.plain('#e0a32e', 0.4), 4.35, 0.018, z);
  at(g, gateHoist(kit), 3.67, 0, -0.72);
  at(g, gateHoist(kit), 5.01, 0, -0.72);
  shade(g, 3.67, -0.72, 1.3, 0.5, 0, 0.5, 0.03);
  shade(g, 5.01, -0.72, 1.3, 0.5, 0, 0.5, 0.03);
  // Cuadro de mando con sus relojes, pilotos y palancas
  P.add(rb(1.5, 0.95, 0.42, 0.015), kit.plain('#6a7f7a', 0.45, 0.3), 4.55, 0.475, ZI + 0.24);
  P.add(rb(1.5, 0.06, 0.52, 0.012), dark(kit), 4.55, 0.97, ZI + 0.27);
  P.add(rb(1.5, 0.6, 0.12, 0.012), kit.plain('#6a7f7a', 0.45, 0.3), 4.55, 1.3, ZI + 0.1);
  for (let i = 0; i < 3; i++) {
    const x = 4.05 + i * 0.27;
    P.add(cyl(0.1, 0.1, 0.03, 30), dark(kit), x, 1.4, ZI + 0.17, [PI / 2, 0, 0]);
    P.add(cyl(0.085, 0.085, 0.004, 30), kit.plain('#f4efe0', 0.4), x, 1.4, ZI + 0.187, [PI / 2, 0, 0]);
    P.add(bx(0.005, 0.07, 0.003), kit.plain('#b3201c', 0.5), x + 0.015, 1.42, ZI + 0.191, [0, 0, -0.5 + i * 0.5]);
  }
  for (let i = 0; i < 5; i++) P.add(new THREE.SphereGeometry(0.02, 14, 10), glow(kit, ['#ff4a34', '#3fd07a', '#ffb03a', '#3fd07a', '#ff4a34'][i], i % 2 ? 0.5 : 2), 4.86 + (i % 3) * 0.12, 1.45 - Math.floor(i / 3) * 0.13, ZI + 0.17);
  for (let i = 0; i < 4; i++) {
    P.add(cyl(0.008, 0.008, 0.13, 8), M, 4.05 + i * 0.24, 1.06, ZI + 0.32, [0.4, 0, 0]);
    P.add(new THREE.SphereGeometry(0.024, 14, 10), kit.plain('#b3201c', 0.3), 4.05 + i * 0.24, 1.12, ZI + 0.345);
  }
  shade(g, 4.55, ZI + 0.27, 1.55, 0.5);
  at(g, sign(0.86, 0.36, '#e8b21f', '#17181a', [['PERIGO', 0.32, 88], ['caída de auga', 0.7, 60]]), 3.34, 0.72, h.Z1 - 0.09);
  at(h.shell, sign(0.9, 0.24, '#2f4a56', '#f1ead2', [['ENCORO DE LOUSADELA', 0.36, 42], ['Casa de comportas · 1964', 0.7, 32]]), Math.max(-1.1, Math.min(1.1, h.px)), 2.3, ZI + 0.012);
  // Tubos y luces de jaula en la pared de la escena
  if (!h.flatB) {
    S.add(cyl(0.028, 0.028, 3.4, 14), kit.plain('#e0a32e', 0.4), 0.05, 2.58, ZI + 0.06, [0, 0, PI / 2]);
    for (const x of [-1.2, 1.2]) S.add(new THREE.TorusGeometry(0.036, 0.009, 6, 16), dark(kit), x, 2.58, ZI + 0.06, [0, PI / 2, 0]);
  }
  P.add(cyl(0.028, 0.028, 3.85, 14), kit.plain('#e0a32e', 0.4), 3.72, 2.58, ZI + 0.06, [0, 0, PI / 2]);
  // Diferencial de cadena en su viga
  P.add(rb(0.1, 0.18, 1.25, 0.01), kit.plain('#e0a32e', 0.4), 4.34, 2.72, ZI + 0.62);
  P.add(rb(0.2, 0.2, 0.26, 0.02), kit.plain('#b3201c', 0.4), 4.34, 2.54, ZI + 0.95);
  for (let i = 0; i < 20; i++) P.add(new THREE.TorusGeometry(0.014, 0.004, 5, 10).scale(0.7, 1.3, 1), M, 4.34, 2.43 - i * 0.031, ZI + 0.95, [0, i % 2 ? PI / 2 : 0, 0]);
  P.add(new THREE.TorusGeometry(0.045, 0.012, 8, 18, PI * 1.4), dark(kit), 4.34, 1.77, ZI + 0.95, [0, 0, 2.6]);
  // Barandilla amarilla al borde y pasarela
  const yel = kit.plain('#e0a32e', 0.4, 0.1);
  const ZR = h.Z1 - 0.12;
  for (const y of [0.95, 0.5]) P.add(cyl(0.02, 0.02, 3.6, 12), yel, 3.78, y, ZR, [0, 0, PI / 2]);
  for (let i = 0; i < 5; i++) P.add(cyl(0.02, 0.02, 0.95, 12), yel, 2.0 + i * 0.89, 0.475, ZR);
  P.add(rb(3.6, 0.1, 0.012, 0.004), yel, 3.78, 0.06, ZR);
  // Volante de repuesto, engranajes y bidones
  at(g, new THREE.Mesh(gear(0.32, 22, 0.07), kit.plain('#5f5a50', 0.6, 0.6)), 2.45, 0.34, 1.05, 0.5).rotation.x = -0.18;
  P.add(cyl(0.27, 0.27, 0.8, 34), kit.plain('#2f5f7a', 0.4, 0.4), 5.25, 0.4, 0.85);
  for (const y of [0.02, 0.28, 0.54, 0.79]) P.add(new THREE.TorusGeometry(0.272, 0.012, 8, 36), kit.plain('#2f5f7a', 0.4, 0.4), 5.25, y, 0.85, [PI / 2, 0, 0]);
  shade(g, 5.25, 0.85, 0.6, 0.6);
  shade(g, 2.45, 1.1, 0.6, 0.35);
  P.add(rb(0.95, 0.05, 0.36, 0.01), kit.textured('de:banco', 'oak', '#b98a5a', { roughness: 0.7 }), 3.8, 0.46, 1.05);
  for (const s of [-1, 1]) P.add(rb(0.05, 0.44, 0.32, 0.008), dark(kit), 3.8 + s * 0.4, 0.22, 1.05);
  P.add(cyl(0.04, 0.034, 0.1, 18), kit.plain('#d8d4c8', 0.4), 4.05, 0.535, 1.05);
  P.add(rb(0.3, 0.012, 0.21, 0.003), kit.plain('#f2efe2', 0.9), 3.62, 0.492, 1.05, [0, 0.2, 0]);
  shade(g, 3.8, 1.05, 1.0, 0.4);
  // El paramento de la presa, que baja al embalse vacío: chorreones, marcas de nivel y barro agrietado
  const face = dam();
  const top = -0.2;
  const HH = 1.35;
  const LL = h.X1 + 1.9;
  const mid = (h.X1 - 1.8) / 2;
  const fm = new THREE.MeshStandardMaterial({ map: face, roughness: 0.95 });
  const f1 = new THREE.Mesh(new THREE.PlaneGeometry(LL, HH), fm);
  f1.position.set(mid, top - HH / 2, h.Z1 + 0.16);
  f1.rotation.x = -0.12;
  g.add(f1);
  P.add(rb(LL + 0.06, 0.1, 0.2, 0.015), concrete(kit, '#b9bcb6'), mid, -0.16, h.Z1 + 0.06);
  P.add(bx(0.12, HH, h.Z1 + 1.86), concrete(kit, '#9a9c98'), h.X1 + 0.05, top - HH / 2, (h.Z1 - 1.8) / 2);
  for (const x of [1.0, 3.67, 5.01]) {
    P.add(rb(0.7, 0.5, 0.08, 0.01), kit.plain('#3a3a36', 0.8, 0.4), x, -0.85, h.Z1 + 0.19, [-0.12, 0, 0]);
    for (const s of [-1, 1]) P.add(rb(0.09, 0.95, 0.12, 0.01), concrete(kit, '#b9bcb6'), x + s * 0.42, -0.72, h.Z1 + 0.18, [-0.12, 0, 0]);
  }
  const mud = (x: number, z: number) => -1.5 + 0.05 * Math.sin(x * 1.9 + z) + 0.035 * Math.sin(z * 3.3 - x) + (z > 3 ? 0.08 * (z - 3) : 0);
  const X0 = -2.4;
  const X2 = 6.5;
  const Z2 = 3.75;
  const cr = cracked();
  cr.wrapS = cr.wrapT = THREE.RepeatWrapping;
  cr.repeat.set(4, 1.6);
  P.add(ground(X0, X2, 1.9, Z2, 0.1, mud), new THREE.MeshStandardMaterial({ map: cr, roughness: 1 }), (X0 + X2) / 2, 0, (Z2 + 1.9) / 2);
  P.add(skirt(X0, X2, 1.9, Z2, -1.85, mud), kit.mat('de:barro-corte', () => new THREE.MeshStandardMaterial({ color: '#5a4a38', roughness: 1, side: THREE.DoubleSide })));
  // Cruces del cementerio ahogado, con las velas de los vecinos
  for (const [x, z, hh, t] of [[-1.5, 3.3, 0.36, 0.1], [-0.7, 3.45, 0.3, -0.14], [0.2, 3.25, 0.4, 0.05], [1.7, 3.4, 0.33, -0.08], [2.5, 3.3, 0.26, 0.2]]) {
    const y = mud(x, z);
    const st = kit.plain('#8a8a80', 0.95);
    P.add(rb(0.05, hh, 0.045, 0.008), st, x, y + hh / 2, z, [0, 0, t]);
    P.add(rb(hh * 0.6, 0.05, 0.045, 0.008), st, x - t * hh * 0.7, y + hh * 0.68, z, [0, 0, t]);
    P.add(rb(0.22, 0.06, 0.16, 0.012), st, x, y + 0.02, z);
    P.add(cyl(0.012, 0.012, 0.05, 10), kit.plain('#f2ead6', 0.6), x + 0.14, y + 0.03, z + 0.07);
    P.add(new THREE.SphereGeometry(0.011, 8, 6).scale(0.8, 1.8, 0.8), glow(kit, '#ffc266', 2.6), x + 0.14, y + 0.07, z + 0.07);
  }
  h.lights.push(
    bulb('#ffe2b4', 8, [0.3, 2.4, 0.4], 5.5),
    spot('#ffb48a', 90, [DX, 2.4, -1.3], [DX + 0.4, 0, 1.2], 36, 0.7, { around: true }),
    bulb('#ffe0b0', 8, [4.3, 2.3, 0.2], 4, { around: true, shadow: true }),
    bulb('#ffb45a', 2.4, [0.2, -1.1, 3.55], 2.4, { around: true }),
    spot('#b9c9ff', 110, [2, 5, 9], [2, -1, 2.6], 40, 0.8, { around: true }),
  );
  return h.done({ bounds: [X0, X2, -1.85, -1.86, Z2] });
}
/** El valle al amanecer, con la niebla en el fondo. */
const valley = () =>
  canvasTex(384, 512, (c) => {
    const k = c.createLinearGradient(0, 0, 0, 512);
    k.addColorStop(0, '#4a5a86');
    k.addColorStop(0.45, '#e8a07a');
    k.addColorStop(0.6, '#f6d2a0');
    k.addColorStop(1, '#6a6a5a');
    c.fillStyle = k;
    c.fillRect(0, 0, 384, 512);
    for (const [y, a, col] of [[270, 60, '#8a7a8e'], [320, 46, '#5f6470'], [372, 40, '#3f4a42'], [430, 30, '#2b352c']] as const) {
      c.fillStyle = col;
      c.beginPath();
      c.moveTo(0, 512);
      for (let x = 0; x <= 384; x += 6) c.lineTo(x, y - a * Math.abs(Math.sin(x / 83 + y)) - 5 * Math.sin(x / 13 + y));
      c.lineTo(384, 512);
      c.closePath();
      c.fill();
      c.fillStyle = 'rgba(246,220,190,0.16)';
      c.fillRect(0, y - 8, 384, 44);
    }
  });
/** El paramento: hormigón con las marcas de los niveles del agua y su escala. */
const dam = () =>
  canvasTex(1536, 256, (c) => {
    c.fillStyle = '#a3a59e';
    c.fillRect(0, 0, 1536, 256);
    const r = rng(41);
    ['#8f9288', '#7c7f74', '#6c6a5c', '#5d594a'].forEach((q, i) => {
      c.fillStyle = q;
      c.fillRect(0, 70 + i * 44, 1536, 256);
      c.fillStyle = 'rgba(235,235,225,0.35)';
      c.fillRect(0, 70 + i * 44, 1536, 2.5);
    });
    for (let i = 0; i < 150; i++) {
      c.fillStyle = r.next() > 0.4 ? `rgba(40,36,28,${0.05 + r.next() * 0.16})` : `rgba(240,240,232,${0.05 + r.next() * 0.14})`;
      c.fillRect(r.next() * 1536, r.next() * 60, 2 + r.next() * 12, 60 + r.next() * 190);
    }
    c.fillStyle = 'rgba(30,30,28,0.35)';
    for (let i = 1; i < 8; i++) c.fillRect(i * 192, 0, 2.5, 256);
    c.fillStyle = '#f2f0e6';
    c.fillRect(800, 0, 46, 256);
    c.font = 'bold 20px Arial, sans-serif';
    for (let i = 0; i < 13; i++) {
      c.fillStyle = '#17181a';
      c.fillRect(800, i * 20, i % 2 ? 14 : 24, 9);
      if (i % 3 === 0) c.fillText(String(412 - i), 827, i * 20 + 16, 20);
    }
  });
/** Barro seco, agrietado en placas. */
const cracked = () =>
  canvasTex(512, 512, (c) => {
    const r = rng(19);
    const n = 9;
    const pts: [number, number][][] = [];
    for (let y = 0; y <= n; y++) {
      pts.push([]);
      for (let x = 0; x <= n; x++) pts[y].push([(x + (x % n ? (r.next() - 0.5) * 0.7 : 0)) * (512 / n), (y + (y % n ? (r.next() - 0.5) * 0.7 : 0)) * (512 / n)]);
    }
    c.fillStyle = '#3f3224';
    c.fillRect(0, 0, 512, 512);
    for (let y = 0; y < n; y++)
      for (let x = 0; x < n; x++) {
        const q = [pts[y][x], pts[y][x + 1], pts[y + 1][x + 1], pts[y + 1][x]];
        const mx = (q[0][0] + q[1][0] + q[2][0] + q[3][0]) / 4;
        const my = (q[0][1] + q[1][1] + q[2][1] + q[3][1]) / 4;
        const v = Math.floor(r.next() * 22);
        c.fillStyle = `rgb(${142 + v},${120 + v},${92 + v})`;
        c.beginPath();
        q.forEach(([a, b], i) => (i ? c.lineTo(mx + (a - mx) * 0.9, my + (b - my) * 0.9) : c.moveTo(mx + (a - mx) * 0.9, my + (b - my) * 0.9)));
        c.closePath();
        c.fill();
      }
  });

const MAKE: Record<string, (c: PlaceCtx) => PlaceOut> = { panorama, yacht, sluice };

/** Sofá del yate: blanco, bajo, con zócalo de nogal y cojines marineros. */
function yachtSofa(kit: Kit, w: number, d: number): Built {
  const P = new Parts();
  const c = kit.fabric('#f1ece0', 0.8);
  const wal = kit.textured('de:nogal', 'walnut', '#c9a58a', { roughness: 0.3, color: '#6a4430' });
  P.add(rb(w, 0.16, d, 0.02), wal, 0, 0.1, 0);
  for (let i = 0; i < 3; i++) P.add(rb((w - 0.3) / 3 - 0.01, 0.2, d - 0.22, 0.06, 3), c, -w / 2 + 0.15 + ((w - 0.3) * (i + 0.5)) / 3, 0.28, 0.08);
  P.add(rb(w - 0.02, 0.46, 0.2, 0.07, 3), c, 0, 0.5, -d / 2 + 0.12);
  for (const s of [-1, 1]) P.add(rb(0.15, 0.34, d - 0.04, 0.05, 3), c, s * (w / 2 - 0.08), 0.34, 0);
  ['#1f4e79', '#f4f2ea', '#1f4e79'].forEach((q, i) => P.add(rb(0.4, 0.38, 0.13, 0.06, 3), kit.fabric(q, 0.95), -w * 0.3 + i * w * 0.3, 0.54, -d / 2 + 0.29, [-0.25, 0, (i - 1) * 0.08]));
  return { g: P.build('sofa-yate'), shadows: under(w, d) };
}
/** Dos butacas de tren gemelas, juntas, donde el caso pone un sofá. */
function coachPair(kit: Kit, w: number, d: number): Built {
  const g = new THREE.Group();
  const P = new Parts();
  const c = kit.fabric('#2f4f7a', 0.95);
  const l = kit.leather('#c9b08a');
  P.add(rb(w - 0.1, 0.2, d - 0.25, 0.02), dark(kit), 0, 0.12, 0);
  const n = 3;
  const q = (w - 0.16) / n;
  for (let i = 0; i < n; i++) {
    const x = -w / 2 + 0.08 + q * (i + 0.5);
    P.add(rb(q - 0.04, 0.18, d - 0.22, 0.06, 3), c, x, 0.34, 0.08);
    P.add(rb(q - 0.04, 0.72, 0.16, 0.06, 3), c, x, 0.76, -d / 2 + 0.2, [-0.14, 0, 0]);
    P.add(rb(q - 0.2, 0.18, 0.11, 0.045, 3), l, x, 1.05, -d / 2 + 0.22, [-0.14, 0, 0]);
  }
  for (let i = 0; i <= n; i++) P.add(rb(0.06, 0.05, d - 0.35, 0.02), l, -w / 2 + 0.08 + q * i, 0.58, 0.06);
  for (let i = 0; i <= n; i++) P.add(rb(0.045, 0.34, 0.1, 0.012), dark(kit), -w / 2 + 0.08 + q * i, 0.4, -0.08);
  g.add(P.build('asientos-tren'));
  return { g, shadows: under(w, d) };
}

export const maker: PlaceMaker = {
  era: { panorama: 'modern', yacht: 'modern', sluice: '80s' },
  tex: ['marble'],
  floor: (c) => (c.v === 'panorama' ? { key: 'carpet', color: '#43526a', rough: 0.98 } : c.v === 'yacht' ? { key: 'woodFloor', color: '#b98a5c', rough: 0.6 } : { key: 'linoleum' as TexKey, color: '#7d827f', rough: 0.9 }),
  make: (c) => (MAKE[c.v] ?? yacht)(c),
  prop(c, p) {
    const { kit } = c;
    if (p.p === 'shelf' && c.v === 'sluice') {
      const low = inFront(p);
      return rack(p.w, p.d, kit.plain('#4f6f66', 0.5, 0.3), low ? [0.18, 0.62] : [0.18, 0.62, 1.06, 1.5], low ? 0.98 : 1.9, (P, y, i, room) => toolShelf(kit)(P, y, i, room, p.w - 0.06));
    }
    if (c.v === 'panorama') {
      if (p.p === 'sofa') return coachPair(kit, p.w, p.d);
      if (p.p === 'crate') return luggage(kit);
      if (p.p === 'table') {
        const g = new THREE.Group();
        const P = new Parts();
        coachTable(kit, P, 0, -0.05, p.w, p.d - 0.1);
        wineGlass(P, glass(kit), 0.25, 0.748, 0.1, kit.plain('#5a0f18', 0.2));
        P.add(rb(0.3, 0.004, 0.21, 0.001), kit.plain('#f2efe2', 0.9), -0.3, 0.75, 0.08, [0, 0.2, 0]);
        g.add(P.build('mesa-tren'));
        for (const x of [-0.36, 0.36]) at(g, trainSeat(kit, true), x, 0, p.d / 2 + 0.13, PI).scale.setScalar(0.92);
        return { g, shadows: [...under(p.w, p.d, 0.4), ...[-0.36, 0.36].map((x) => ({ x, z: p.d / 2 + 0.13, w: 0.5, d: 0.48, a: 0.5, blur: 0.07 }))] };
      }
    }
    if (c.v === 'yacht' && p.p === 'sofa') return yachtSofa(kit, p.w, p.d);
    return null;
  },
};
