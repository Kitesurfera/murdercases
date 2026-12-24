// Muestra de la fase 52: la sala de barricas («El último brindis»).
import * as THREE from 'three';
import { bx, canvasTex, cyl, type Kit, lathe, Parts, rb } from '../../ar/furniture';
import { rng } from '../../game/rng';
import { bottle, bulb, type Ctx, glow, photo, type Place, put, shade, spot, wineGlass } from './common';

const SPRING = 1.55;
const R = 1.75;

function staves(kit: Kit) {
  return canvasTex(1024, 512, (g) => {
    const im = kit.tex.oak;
    const r = rng(9);
    const n = 22;
    for (let i = 0; i < n; i++) {
      const x = (i * 1024) / n;
      const w = 1024 / n;
      g.save();
      g.beginPath();
      g.rect(x, 0, w, 512);
      g.clip();
      if (im) {
        g.translate(x + w / 2, 256);
        g.rotate(Math.PI / 2);
        g.drawImage(im, r.next() * 200, r.next() * 200, 120, 40, -256, -w / 2, 512, w);
        g.setTransform(1, 0, 0, 1, 0, 0);
      }
      g.fillStyle = `rgba(${92 + r.next() * 30},${48 + r.next() * 16},16,${0.62 + r.next() * 0.2})`;
      g.fillRect(x, 0, w, 512);
      g.fillStyle = 'rgba(15,6,2,0.85)';
      g.fillRect(x, 0, 2.5, 512);
      g.restore();
    }
  });
}

/** Barrica bordelesa tumbada a lo largo de z, con el centro en el origen. */
function barrel(kit: Kit) {
  const P = new Parts();
  const LEN = 0.94;
  const prof: [number, number][] = [];
  for (let i = 0; i <= 14; i++) {
    const u = i / 14;
    prof.push([0.275 + 0.075 * Math.sin(u * Math.PI), u * LEN - LEN / 2]);
  }
  const body = kit.mat('duelas', () => new THREE.MeshStandardMaterial({ map: staves(kit), roughness: 0.62 }));
  P.add(lathe(prof, 40), body, 0, 0, 0, [Math.PI / 2, 0, 0]);
  const head = kit.textured('pl:testa', 'oak', '#a87a4a', { roughness: 0.7 });
  const iron = kit.plain('#4c4a48', 0.42, 0.9);
  for (const s of [-1, 1]) {
    P.add(cyl(0.262, 0.262, 0.02, 40), head, 0, 0, s * (LEN / 2 - 0.035), [Math.PI / 2, 0, 0]);
    P.add(new THREE.TorusGeometry(0.268, 0.012, 8, 40), body, 0, 0, s * (LEN / 2 - 0.004));
    for (const [dz, rr] of [[0.03, 0.283], [0.13, 0.311], [0.25, 0.336]]) P.add(new THREE.CylinderGeometry(rr, rr, 0.045, 40, 1, true), iron, 0, 0, s * (LEN / 2 - dz), [Math.PI / 2, 0, 0]);
  }
  P.add(cyl(0.028, 0.034, 0.03, 14), kit.plain('#d9cdb8', 0.6), 0, 0.352, 0);
  return P.build('barrica');
}

/** Rótulo de tiza en la testa. */
function chalk(n: string) {
  const t = canvasTex(
    128,
    128,
    (g) => {
      g.strokeStyle = g.fillStyle = 'rgba(245,240,228,0.9)';
      g.font = 'bold 54px "Comic Sans MS", cursive';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText(n, 64, 60);
      g.lineWidth = 4;
      g.beginPath();
      g.moveTo(30, 94);
      g.lineTo(98, 90);
      g.stroke();
    },
    false,
  );
  return new THREE.Mesh(new THREE.PlaneGeometry(0.3, 0.3), new THREE.MeshStandardMaterial({ map: t, transparent: true, roughness: 1 }));
}

/** Tramo de bóveda de cañón (eje z) entre los ángulos a0 y a1 (0 = arranque izquierdo, π = derecho). */
function vault(cx: number, z0: number, z1: number, a0: number, a1: number, r: number, inner: boolean) {
  const nx = 26;
  const pos: number[] = [];
  const uv: number[] = [];
  const idx: number[] = [];
  for (let j = 0; j <= 1; j++)
    for (let i = 0; i <= nx; i++) {
      const a = a0 + ((a1 - a0) * i) / nx;
      const z = j ? z1 : z0;
      pos.push(cx - Math.cos(a) * r, SPRING + Math.sin(a) * r, z);
      uv.push(z / 1.3, (a * r + SPRING) / 1.3);
    }
  const n = nx + 1;
  for (let i = 0; i < nx; i++) {
    const [a, b, c, d] = [i, i + 1, n + i, n + i + 1];
    if (inner) idx.push(a, c, b, b, c, d);
    else idx.push(a, b, c, b, d, c);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/** Arco de dovelas de piedra. */
function arch(P: Parts, m: THREE.Material, cx: number, z: number, r: number, a0: number, a1: number, w = 0.3, d = 0.32) {
  const n = Math.max(3, Math.round(((a1 - a0) * r) / 0.3));
  for (let i = 0; i < n; i++) {
    const a = a0 + ((a1 - a0) * (i + 0.5)) / n;
    P.add(rb(((a1 - a0) * r) / n - 0.012, d, w, 0.018), m, cx - Math.cos(a) * (r + d / 2 - 0.1), SPRING + Math.sin(a) * (r + d / 2 - 0.1), z, [0, 0, Math.PI / 2 - a]);
  }
}

/** Botellero de hierro: filas de botellas tumbadas, vistas por el culo. */
function rack(kit: Kit, w: number, d: number) {
  const P = new Parts();
  const iron = kit.plain('#26272a', 0.5, 0.7);
  const Hh = 1.9;
  for (const x of [-w / 2 + 0.02, w / 2 - 0.02]) for (const z of [-d / 2 + 0.03, d / 2 - 0.03]) P.add(bx(0.03, Hh, 0.03), iron, x, Hh / 2, z);
  const greens = [kit.plain('#12301d', 0.12, 0.1), kit.plain('#20391f', 0.14, 0.1), kit.plain('#2a1c10', 0.14, 0.1)];
  const caps = [kit.plain('#7a1622', 0.4, 0.3), kit.plain('#b08a3c', 0.35, 0.7), kit.plain('#1b1b1e', 0.4, 0.3)];
  const r = rng(41);
  const nx = 10;
  for (let j = 0; j < 14; j++) {
    const y = 0.14 + j * 0.128;
    for (const z of [-d / 2 + 0.06, d / 2 - 0.06]) P.add(cyl(0.006, 0.006, w - 0.04, 6), iron, 0, y - 0.045, z, [0, 0, Math.PI / 2]);
    for (let i = 0; i < nx; i++) {
      if (r.next() < 0.1) continue;
      const x = -w / 2 + 0.075 + i * ((w - 0.15) / (nx - 1));
      const k = Math.floor(r.next() * 2.4);
      P.add(cyl(0.038, 0.038, 0.2, 14), greens[k], x, y, d / 2 - 0.16, [Math.PI / 2, 0, 0]);
      P.add(cyl(0.012, 0.034, 0.05, 12), greens[k], x, y, d / 2 - 0.035, [Math.PI / 2, 0, 0]);
      P.add(cyl(0.0145, 0.0145, 0.07, 10), caps[(i + j) % 3], x, y, d / 2 + 0.02, [Math.PI / 2, 0, 0]);
    }
  }
  return P.build('botellero');
}

/** Mesa de cata: dos barricas de pie y un tablón, con copas, botella y vela. */
function tasting(kit: Kit, w: number, d: number) {
  const g = new THREE.Group();
  for (const s of [-1, 1]) {
    const b = barrel(kit);
    b.rotation.x = Math.PI / 2;
    b.scale.set(0.82, 0.82, 0.86);
    b.position.set(s * 0.36, 0.405, 0);
    g.add(b);
  }
  const P = new Parts();
  const top = photo(kit, 'oldplanks', '#e2c39c', { roughness: 0.6 });
  const y = 0.84;
  for (let i = 0; i < 4; i++) P.add(rb(w, 0.045, d / 4 - 0.006, 0.008), top, 0, y, -d / 2 + (i + 0.5) * (d / 4));
  const gl = kit.mat('vidrio', () => new THREE.MeshStandardMaterial({ color: '#e6eef2', roughness: 0.04, transparent: true, opacity: 0.38, side: THREE.DoubleSide }));
  const wine = kit.plain('#5a0a18', 0.12);
  for (const [x, z, f] of [[-0.35, 0.18, 1], [-0.12, 0.24, 1], [0.18, 0.12, 0], [0.42, 0.22, 1]]) wineGlass(P, gl, x, y + 0.022, z, f ? wine : undefined);
  bottle(P, kit.plain('#12301d', 0.12, 0.1), kit.plain('#7a1622', 0.4, 0.3), 0.02, y + 0.022, -0.06, 0.32);
  bottle(P, kit.plain('#12301d', 0.12, 0.1), kit.plain('#b08a3c', 0.35, 0.7), -0.5, y + 0.022, -0.12, 0.32);
  P.add(bx(0.09, 0.09, 0.003), kit.plain('#efe6d0', 0.9), 0.02, y + 0.12, -0.0205);
  // Palmatoria con vela
  P.add(cyl(0.06, 0.045, 0.015, 20), kit.plain('#b08a3c', 0.35, 0.9), 0.34, y + 0.03, -0.12);
  P.add(cyl(0.02, 0.022, 0.13, 14), kit.plain('#f0e6cc', 0.6), 0.34, y + 0.1, -0.12);
  P.add(new THREE.SphereGeometry(0.012, 10, 10).scale(1, 2.3, 1), glow(kit, '#ffc46b', 3), 0.34, y + 0.2, -0.12);
  g.add(P.build('tablon'));
  // Dos taburetes
  const S = new Parts();
  for (const s of [-1, 1]) {
    const x = s * 0.36;
    const z = d / 2 + 0.24;
    S.add(cyl(0.17, 0.16, 0.04, 24), top, x, 0.6, z);
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2 + s;
      S.add(cyl(0.016, 0.02, 0.6, 10), top, x + Math.cos(a) * 0.12, 0.29, z + Math.sin(a) * 0.12, [Math.sin(a) * 0.12, 0, -Math.cos(a) * 0.12]);
    }
  }
  g.add(S.build('taburetes'));
  return g;
}

/** Cajas de vino de madera, con botellas asomando entre la paja. */
function wineCrates(kit: Kit) {
  const P = new Parts();
  const slat = photo(kit, 'oldplanks', '#e6c79c');
  const box = (x: number, y: number, z: number, ry: number, open: boolean) => {
    const g = new Parts();
    const [w, h, d] = [0.52, 0.26, 0.36];
    for (const s of [-1, 1]) {
      for (const k of [0, 1]) {
        g.add(bx(w, h / 2 - 0.012, 0.014), slat, 0, h / 4 + (k * h) / 2, (s * d) / 2);
        g.add(bx(0.014, h / 2 - 0.012, d - 0.02), slat, (s * w) / 2, h / 4 + (k * h) / 2, 0);
      }
    }
    if (!open) for (let i = 0; i < 4; i++) g.add(bx(w + 0.01, 0.012, d / 4 - 0.008), slat, 0, h + 0.006, -d / 2 + (i + 0.5) * (d / 4));
    else {
      g.add(bx(w - 0.03, h * 0.6, d - 0.03), kit.plain('#c9ae6e', 1), 0, h * 0.35, 0);
      for (let i = 0; i < 4; i++) for (let j = 0; j < 2; j++) bottle(g, kit.plain('#12301d', 0.12, 0.1), kit.plain('#7a1622', 0.4, 0.3), -0.18 + i * 0.12, 0.08, -0.08 + j * 0.16);
    }
    const o = g.build();
    o.position.set(x, y, z);
    o.rotation.y = ry;
    return o;
  };
  const o = P.build('cajas-vino');
  o.add(box(0, 0, 0, 0.05, false), box(0.02, 0.275, 0.01, -0.12, false), box(-0.01, 0.55, 0, 0.2, true));
  return o;
}

/** Aplique de forja con bombilla. */
function lampAt(kit: Kit, x: number, y: number, z: number) {
  const P = new Parts();
  const iron = kit.plain('#1e1d1c', 0.55, 0.7);
  P.add(cyl(0.005, 0.005, 0.7, 6), iron, 0, 0.42, 0);
  P.add(cyl(0.03, 0.14, 0.09, 24), iron, 0, 0.06, 0);
  P.add(new THREE.SphereGeometry(0.055, 16, 12), glow(kit, '#ffcf8a', 3.4), 0, -0.03, 0);
  const g = P.build('lampara');
  g.position.set(x, y, z);
  return g;
}

export function cellar(ctx: Ctx): Place {
  const { kit, L, whole } = ctx;
  const g = new THREE.Group();
  const brick = photo(kit, 'brick', '#e9cdb8');
  const stone = photo(kit, 'stone', '#e6d9c4');
  const block = photo(kit, 'stone', '#f4e8d2', {}, 0.7);
  const P = new Parts();
  const lights: THREE.Object3D[] = [];
  const add = (geo: THREE.BufferGeometry, m: THREE.Material) => {
    const me = new THREE.Mesh(geo, m);
    g.add(me);
    return me;
  };

  // Muro del fondo: piedra hasta el arranque y ladrillo en el medio punto
  const x1 = whole ? 5.35 : 1.8;
  P.add(bx(x1 + 1.8, SPRING, 0.1), stone, (x1 - 1.8) / 2, SPRING / 2, -1.75);
  const naves = whole ? [0, 3.6] : [0];
  const shellM = photo(kit, 'stone', '#b59a80', {}, 1.1);
  for (const cx of naves) {
    const sh = new THREE.Shape();
    sh.moveTo(cx - R - 0.05, SPRING);
    sh.absarc(cx, SPRING, R + 0.05, Math.PI, 0, true);
    const half = new THREE.ShapeGeometry(sh, 32);
    const uv = half.attributes.uv;
    const p = half.attributes.position;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, p.getX(i) / 1.3, p.getY(i) / 1.3);
    add(half.translate(0, 0, -1.7), brick);
    add(half.clone().scale(-1, 1, 1).translate(2 * cx, 0, -0.1).rotateY(0), kit.plain('#4a3a2e', 1)).material = kit.plain('#4a3a2e', 1);
    // Bóveda: entera al fondo y recortada en diagonal hacia delante, para ver dentro
    const steps = cx > 0 ? 1 : 28;
    for (let i = 0; i < steps; i++) {
      const depth = cx > 0 ? 0.55 : 3.5;
      const z0 = -1.7 + (i * depth) / steps;
      const z1 = -1.7 + ((i + 1) * depth) / steps;
      const end = i < 4 ? Math.PI : Math.max(0.42, 1.55 - (i - 4) * 0.045);
      const e = end;
      add(vault(cx, z0, z1, 0, e, R, true), brick);
      add(vault(cx, z0, z1, 0, e, R + 0.16, false), shellM);
      // Canto del corte
      const a = e;
      const c = new THREE.Mesh(bx(0.17, 0.02, z1 - z0), kit.plain('#5f4433', 0.98));
      c.position.set(cx - Math.cos(a) * (R + 0.08), SPRING + Math.sin(a) * (R + 0.08), (z0 + z1) / 2);
      c.rotation.z = -a;
      if (i > 3) g.add(c);
      if (i === 3 || cx > 0) {
        // Testa del anillo completo del fondo
        const ring = new THREE.Mesh(new THREE.RingGeometry(R, R + 0.16, 40, 1, 0, Math.PI), kit.plain('#5f4433', 0.98));
        ring.position.set(cx, SPRING, z1 + 0.002);
        g.add(ring);
      }
    }
    arch(P, block, cx, -1.58, R, 0, Math.PI, 0.24);
  }
  // Muro de la izquierda, con un arco que da a la nave siguiente (solo en el lugar entero)
  if (!whole) P.add(bx(0.1, SPRING, 3.6), stone, -1.75, SPRING / 2, 0);
  else {
    P.add(bx(0.22, SPRING, 1.0), stone, -1.81, SPRING / 2, -1.3);
    P.add(bx(0.22, SPRING, 0.75), stone, -1.81, SPRING / 2, 1.43);
    P.add(bx(0.22, 0.35, 1.9), stone, -1.81, SPRING - 0.1, 0.12);
    for (const z of [-0.8, 1.05]) for (let i = 0; i < 5; i++) P.add(rb(0.3, 0.27, 0.2, 0.02), block, -1.8, 0.14 + i * 0.28, z);
  }
  for (const z of [-1.55, 1.6]) {
    P.add(rb(0.24, SPRING, 0.3, 0.02), block, -1.62, SPRING / 2, z);
    P.add(rb(0.32, 0.1, 0.38, 0.02), block, -1.62, SPRING, z);
  }

  // Muebles del caso, vestidos de bodega
  for (const pl of L.props) {
    const w = Math.abs(Math.sin(pl.rot)) > 0.5 ? pl.d : pl.w;
    const d = Math.abs(Math.sin(pl.rot)) > 0.5 ? pl.w : pl.d;
    shade(g, pl.x, pl.z, w, d, 0, 0.85);
    if (pl.p === 'table') put(g, pl, tasting(kit, pl.w, pl.d));
    if (pl.p === 'shelf') put(g, pl, rack(kit, pl.w, pl.d));
    if (pl.p === 'crate') put(g, pl, wineCrates(kit));
  }
  // Barricas: dos apiladas donde quede sitio junto a la pared del fondo
  const proto = barrel(kit);
  const slat = photo(kit, 'oldplanks', '#8a7460');
  let num = 12;
  const lay = (x: number, y: number, z: number, ry: number, label = true) => {
    const b = proto.clone();
    b.position.set(x, y, z);
    b.rotation.y = ry;
    g.add(b);
    if (label) {
      const c = chalk(String(num++));
      c.position.set(x + Math.sin(ry) * 0.446, y - 0.02, z + Math.cos(ry) * 0.446);
      c.rotation.y = ry;
      g.add(c);
    }
  };
  const row = (x0: number, n: number, z: number, levels: number) => {
    P.add(bx(n * 0.74 + 0.05, 0.09, 0.09), slat, x0 + ((n - 1) * 0.74) / 2, 0.045, z - 0.25);
    P.add(bx(n * 0.74 + 0.05, 0.09, 0.09), slat, x0 + ((n - 1) * 0.74) / 2, 0.045, z + 0.25);
    shade(g, x0 + ((n - 1) * 0.74) / 2, z, n * 0.74, 0.95, 0, 0.85, whole ? 0.016 : 0.013);
    for (let l = 0; l < levels; l++) for (let i = 0; i < n - l; i++) lay(x0 + i * 0.74 + l * 0.37, 0.43 + l * 0.61, z, 0);
  };
  // Ni encima de un mueble ni del cuerpo
  const bodyNear = (a: number, b: number) => [0, 0.25, 0.5, 0.75, 1].some((k) => {
    const x = L.head.x + (L.feet.x - L.head.x) * k;
    const z = L.head.z + (L.feet.z - L.head.z) * k;
    return z < -0.45 && x > a - 0.25 && x < b + 0.25;
  });
  const free = (a: number, b: number) => !bodyNear(a, b) && !L.props.some((p) => p.rect[2] < -0.8 && p.rect[0] < b && p.rect[1] > a);
  for (let x = -1.3; x < 1.4; x += 0.1)
    if (free(x - 0.36, x + 0.36)) {
      const two = x < 0.7 && free(x + 0.36, x + 1.12);
      row(x, two ? 2 : 1, -1.2, two ? 2 : 1);
      break;
    }
  if (whole) {
    const slabs = photo(kit, 'slabs', '#f0ddc6');
    P.add(bx(3.55, 0.01, 3.6), slabs, 3.575, 0.004, 0);
    P.add(bx(7.15 + 3.2, 0.01, 1.5), slabs, 0.175, 0.004, 2.55);
    P.add(bx(3.2, 0.01, 3.6), slabs, -3.4, 0.004, 0);
    P.add(bx(10.4, 0.18, 5.15), kit.plain('#2f2620', 1), 0.15, -0.096, 0.72);
    row(2.35, 4, -1.2, 3);
    // La nave de al lado, que se ve por el arco
    for (let i = 0; i < 3; i++) {
      lay(-2.75, 0.43, -1.2 + i * 1.05, Math.PI / 2, true);
      lay(-2.75, 1.04, -0.7 + i * 1.05, Math.PI / 2, true);
      lay(-4.1, 0.43, -1.2 + i * 1.05, Math.PI / 2, false);
      lay(-4.1, 1.04, -0.7 + i * 1.05, Math.PI / 2, false);
    }
    P.add(bx(3.2, SPRING + 0.4, 0.1), stone, -3.4, (SPRING + 0.4) / 2, -1.75);
    g.add(lampAt(kit, -3.4, 2.2, 0.1));
    lights.push(bulb('#ffb765', 7, [-3.4, 2.1, 0.1], 5.5));
    // Pilar entre naves (cortado) y escalera de piedra al fondo a la derecha
    P.add(rb(0.42, 0.75, 0.42, 0.03), block, 1.8, 0.375, 1.6);
    P.add(rb(0.52, 0.12, 0.52, 0.02), block, 1.8, 0.06, 1.6);
    P.add(bx(0.4, 0.012, 0.4), kit.plain('#5f4433', 0.98), 1.8, 0.756, 1.6);
    P.add(rb(0.36, SPRING, 0.3, 0.02), block, 1.8, SPRING / 2, -1.6);
    P.add(rb(0.44, 0.1, 0.38, 0.02), block, 1.8, SPRING, -1.6);
    for (let i = 0; i < 6; i++) P.add(rb(1.1, 0.17 * (i + 1), 0.3, 0.012), block, 4.75, 0.085 * (i + 1), 1.9 - i * 0.3);
    // Barandilla de forja
    for (let i = 0; i < 6; i++) P.add(cyl(0.01, 0.01, 0.85, 8), kit.plain('#1e1d1c', 0.55, 0.7), 4.24, 0.17 * (i + 1) + 0.42, 1.9 - i * 0.3);
    P.add(cyl(0.016, 0.016, 1.78, 10), kit.plain('#1e1d1c', 0.55, 0.7), 4.24, 1.44, 1.15, [Math.PI / 2 + 0.515, 0, 0]);
    // Barriles y una carretilla en primer término
    lay(-3.9, 0.35, 2.55, 0.9, false);
    g.add(lampAt(kit, 3.6, 2.3, -0.4));
    lights.push(bulb('#ffb765', 9, [3.6, 2.2, -0.4], 5.5, true));
  }
  // Farol sobre la escena
  g.add(lampAt(kit, 0, 2.35, -0.15));
  lights.push(bulb('#ffc07a', 9, [0, 2.25, -0.15], 7, true));
  const tb = L.props.find((p) => p.p === 'table');
  if (tb) lights.push(bulb('#ff9a40', 1.6, [tb.x, 1.15, tb.z], 2.6));
  lights.push(...spot('#ffe0bd', whole ? 230 : 70, [2.8, 6.6, 6.2], [whole ? 0.7 : 0, 0.2, -0.2], whole ? 42 : 30, 0.9));
  g.add(P.build('bodega'));
  return { g, lights, env: 0.34, bg: '#120d09' };
}
