// Fase 52: la bodega. Una nave con bóveda de cañón, botelleros, mesa de cata y cajas de vino; alrededor, la nave de al
// lado por el arco, la andana de barricas y la escalera. De ladrillo o toda de granito (la adega gallega).
import * as THREE from 'three';
import { bx, canvasTex, cyl, type Kit, lathe, Parts, rb } from '../furniture';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { rng } from '../../game/rng';
import type { TexKey } from '../textures';
import { bottle, bulb, face, glow, type LightSpec, photo, type PlaceCtx, type PlaceMaker, type PlaceOut, shade, slot, spot, under, wineGlass } from './common';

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
    if (inner) idx.push(a, b, c, b, d, c);
    else idx.push(a, c, b, b, c, d);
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

/** Los muros: piedra con bóveda de ladrillo o granito de arriba abajo. */
function walls(c: PlaceCtx) {
  const { kit } = c;
  const g = c.v === 'granite';
  return {
    brick: g ? photo(kit, 'stone', '#c9c6bf') : photo(kit, 'brick', '#e9cdb8'),
    stone: g ? photo(kit, 'stone', '#dcdad4') : photo(kit, 'stone', '#e6d9c4'),
    block: g ? photo(kit, 'stone', '#eeece6', {}, 0.7) : photo(kit, 'stone', '#f4e8d2', {}, 0.7),
    shell: photo(kit, 'stone', g ? '#a9a59d' : '#b59a80', {}, 1.1),
    cut: kit.plain(g ? '#5a5650' : '#5f4433', 0.98),
    slabs: photo(kit, 'slabs', g ? '#dcd8d0' : '#f0ddc6'),
  };
}

const LABEL = { n: 12 };

/** Una barrica tumbada (con su número de tiza). */
function layer(kit: Kit) {
  const proto = barrel(kit);
  return (root: THREE.Object3D, x: number, y: number, z: number, ry: number, label = true) => {
    const b = proto.clone();
    b.position.set(x, y, z);
    b.rotation.y = ry;
    root.add(b);
    if (!label) return;
    const c = chalk(String(LABEL.n++));
    c.position.set(x + Math.sin(ry) * 0.446, y - 0.02, z + Math.cos(ry) * 0.446);
    c.rotation.y = ry;
    root.add(c);
  };
}

/** Andana de `n` barricas y `levels` alturas sobre sus durmientes, con el centro de la primera en x0. */
function stack(kit: Kit, root: THREE.Object3D, x0: number, n: number, z: number, levels: number) {
  const P = new Parts();
  const slat = photo(kit, 'oldplanks', '#8a7460');
  for (const dz of [-0.25, 0.25]) P.add(bx(n * 0.74 + 0.05, 0.09, 0.09), slat, x0 + ((n - 1) * 0.74) / 2, 0.045, z + dz);
  root.add(P.build('durmientes'));
  const lay = layer(kit);
  for (let l = 0; l < levels; l++) for (let i = 0; i < n - l; i++) lay(root, x0 + i * 0.74 + l * 0.37, 0.43 + l * 0.61, z, 0);
}

function make(ctx: PlaceCtx): PlaceOut {
  const { kit, L } = ctx;
  const M = walls(ctx);
  LABEL.n = 12;
  const shell = new THREE.Group();
  shell.name = 'paredes';
  const g = new THREE.Group();
  const S = new Parts();
  const P = new Parts();
  const mesh = (to: THREE.Object3D, geo: THREE.BufferGeometry, m: THREE.Material) => {
    const me = new THREE.Mesh(geo, m);
    to.add(me);
    return me;
  };
  // Muro del fondo: piedra hasta el arranque y el medio punto encima. La nave del crimen y la de al lado.
  S.add(bx(3.6, SPRING, 0.1), M.stone, 0, SPRING / 2, -1.75);
  P.add(bx(3.55, SPRING, 0.1), M.stone, 3.575, SPRING / 2, -1.75);
  for (const cx of [0, 3.6]) {
    const to = cx ? g : shell;
    const own = cx ? P : S;
    const sh = new THREE.Shape();
    sh.moveTo(cx - R - 0.05, SPRING);
    sh.absarc(cx, SPRING, R + 0.05, Math.PI, 0, true);
    const half = new THREE.ShapeGeometry(sh, 32);
    const uv = half.attributes.uv;
    const p = half.attributes.position;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, p.getX(i) / 1.3, p.getY(i) / 1.3);
    mesh(to, half.translate(0, 0, -1.7), M.brick);
    const rear = new THREE.CircleGeometry(R + 0.16, 40, 0, Math.PI);
    mesh(to, rear.rotateY(Math.PI).translate(cx, SPRING, -1.8), M.shell);
    // Bóveda: entera al fondo y recortada en diagonal hacia delante, para ver dentro
    const inn: THREE.BufferGeometry[] = [];
    const out: THREE.BufferGeometry[] = [];
    const steps = cx ? 1 : 28;
    const depth = cx ? 0.55 : 3.5;
    for (let i = 0; i < steps; i++) {
      const z0 = -1.7 + (i * depth) / steps;
      const z1 = -1.7 + ((i + 1) * depth) / steps;
      const e = i < 4 ? Math.PI : Math.max(0.42, 1.55 - (i - 4) * 0.045);
      inn.push(vault(cx, z0, z1, 0, e, R, true));
      out.push(vault(cx, z0 - (i ? 0 : 0.1), z1, 0, e, R + 0.16, false));
      // Canto del corte
      if (i > 3) own.add(bx(0.17, 0.02, z1 - z0), M.cut, cx - Math.cos(e) * (R + 0.08), SPRING + Math.sin(e) * (R + 0.08), (z0 + z1) / 2, [0, 0, -e]);
      if (i === 3 || cx) mesh(to, new THREE.RingGeometry(R, R + 0.16, 40, 1, 0, Math.PI).translate(cx, SPRING, z1 + 0.002), M.cut);
    }
    mesh(to, mergeGeometries(inn), M.brick);
    mesh(to, mergeGeometries(out), M.shell);
    arch(own, M.block, cx, -1.58, R, 0, Math.PI, 0.24);
  }
  // Muro de la izquierda, con el arco que da a la nave siguiente
  S.add(bx(0.22, SPRING, 1.0), M.stone, -1.81, SPRING / 2, -1.3);
  S.add(bx(0.22, SPRING, 0.75), M.stone, -1.81, SPRING / 2, 1.43);
  S.add(bx(0.22, 0.35, 1.9), M.stone, -1.81, SPRING - 0.1, 0.12);
  for (const z of [-0.8, 1.05]) for (let i = 0; i < 5; i++) S.add(rb(0.3, 0.27, 0.2, 0.02), M.block, -1.8, 0.14 + i * 0.28, z);
  for (const z of [-1.55, 1.6]) {
    S.add(rb(0.24, SPRING, 0.3, 0.02), M.block, -1.62, SPRING / 2, z);
    S.add(rb(0.32, 0.1, 0.38, 0.02), M.block, -1.62, SPRING, z);
  }
  shell.add(lampAt(kit, 0, 2.35, -0.15));
  shell.add(S.build('bodega'));

  // ——— Alrededor ———
  P.add(bx(3.55, 0.01, 3.6), M.slabs, 3.575, 0.004, 0);
  P.add(bx(10.35, 0.01, 1.5), M.slabs, 0.175, 0.004, 2.55);
  P.add(bx(3.2, 0.01, 3.6), M.slabs, -3.4, 0.004, 0);
  P.add(bx(10.4, 0.18, 5.15), kit.plain('#2f2620', 1), 0.15, -0.096, 0.72);
  stack(kit, g, 2.35, 4, -1.2, 3);
  shade(g, 3.46, -1.2, 2.96, 0.95, 0, 0.85, 0.016);
  const lay = layer(kit);
  // La nave de al lado, que se ve por el arco
  for (let i = 0; i < 3; i++)
    for (const [x, l] of [[-2.75, true], [-4.1, false]] as const) {
      lay(g, x, 0.43, -1.2 + i * 1.05, Math.PI / 2, l);
      lay(g, x, 1.04, -0.7 + i * 1.05, Math.PI / 2, l);
    }
  shade(g, -2.75, -0.1, 1, 3.2, 0, 0.8, 0.016);
  P.add(bx(3.2, SPRING + 0.4, 0.1), M.stone, -3.4, (SPRING + 0.4) / 2, -1.75);
  g.add(lampAt(kit, -3.4, 2.2, 0.1));
  // Pilar entre naves (cortado) y escalera de piedra
  P.add(rb(0.42, 0.75, 0.42, 0.03), M.block, 2.02, 0.375, 1.6);
  P.add(rb(0.52, 0.12, 0.52, 0.02), M.block, 2.08, 0.06, 1.6);
  P.add(bx(0.4, 0.012, 0.4), M.cut, 2.02, 0.756, 1.6);
  P.add(rb(0.3, SPRING, 0.3, 0.02), M.block, 1.96, SPRING / 2, -1.6);
  P.add(rb(0.38, 0.1, 0.38, 0.02), M.block, 1.96, SPRING, -1.6);
  const iron = kit.plain('#1e1d1c', 0.55, 0.7);
  for (let i = 0; i < 6; i++) {
    P.add(rb(1.1, 0.17 * (i + 1), 0.3, 0.012), M.block, 4.75, 0.085 * (i + 1), 1.9 - i * 0.3);
    P.add(cyl(0.01, 0.01, 0.85, 8), iron, 4.24, 0.17 * (i + 1) + 0.42, 1.9 - i * 0.3);
  }
  P.add(cyl(0.016, 0.016, 1.78, 10), iron, 4.24, 1.44, 1.15, [Math.PI / 2 + 0.515, 0, 0]);
  lay(g, -3.9, 0.35, 2.55, 0.9, false);
  shade(g, -3.9, 2.55, 0.75, 0.95, 0.9, 0.8, 0.016);
  g.add(lampAt(kit, 3.6, 2.3, -0.4));
  g.add(P.build('naves'));

  // Desde dentro, el resto de la bóveda (el corte solo se ve desde fuera)
  const inside = new THREE.Group();
  inside.name = 'paredes-dentro';
  // …y los muros que cierran la nave por delante y por los lados
  const I = new Parts();
  const top = SPRING + 1.75;
  I.add(face(10.35, top), M.stone, 0.175, top / 2, 3.3, [0, Math.PI, 0]);
  I.add(face(5.15, top), M.stone, 5.35, top / 2, 0.72, [0, -Math.PI / 2, 0]);
  I.add(face(5.15, top), M.stone, -5, top / 2, 0.72, [0, Math.PI / 2, 0]);
  I.add(face(10.35, 1.5), M.brick, 0.175, top, 2.55, [Math.PI / 2, 0, 0]);
  I.add(face(3.2, 3.6), M.brick, -3.4, SPRING + 0.4, 0, [Math.PI / 2, 0, 0]);
  inside.add(I.build('cierre'));
  mesh(inside, vault(3.6, -1.15, 1.8, Math.PI / 2, Math.PI, R - 0.004, true), M.brick);
  mesh(inside, vault(0, -1.1, 1.8, 0.42, Math.PI, R - 0.004, true), M.brick);

  const lights: LightSpec[] = [
    bulb('#ffc07a', 9, [0, 2.25, -0.15], 7, { shadow: true }),
    bulb('#ffb765', 7, [-3.4, 2.1, 0.1], 5.5, { around: true }),
    bulb('#ffb765', 9, [3.6, 2.2, -0.4], 5.5, { around: true }),
  ];
  const tb = L.props.find((p) => p.p === 'table');
  if (tb) lights.push(bulb('#ff9a40', 1.6, [tb.x, 1.15, tb.z], 2.6));
  const busy: [number, number][] = L.props.filter((p) => p.p === 'shelf' && p.rect[2] < -1.3).map((p) => [p.rect[0], p.rect[1]]);
  return {
    shell,
    extra: [],
    around: g,
    inside,
    door: { x: 0, z: 1.8, nx: 0, nz: -1, leaf: false },
    sounds: { door: [-2.6, 1.2, 0.1], window: [4.8, 1.6, 0.4] },
    plate: [slot(busy, -1.4, 1.5, 0.46, L.plateX ?? 0) ?? 0, 1.36],
    tape: -1.81,
    lamp: spot('#ffe0bd', 230, [2.8, 6.6, 6.2], [0.7, 0.2, -0.2], 42, 0.9, { shadow: true }),
    lights,
    env: 0.34,
    view: { theta: 22, phi: 63, r: 10, target: [0.6, 0.9, 0], fit: 4.2 },
    bounds: [-5.0, 5.35, -0.19, -1.85, 3.3],
  };
}

export const maker: PlaceMaker = {
  era: 'rustic',
  tex: ['brick', 'brick-n', 'stone', 'stone-n', 'slabs', 'slabs-n', 'oldplanks'],
  floor: (c) => ({ key: 'slabs' as unknown as TexKey, color: c.v === 'granite' ? '#b4b0a8' : '#c4b49f', rough: 0.75 }),
  make,
  prop(c, p) {
    const g = new THREE.Group();
    if (p.p === 'table') return { g: tasting(c.kit, p.w, p.d), shadows: [...[-0.36, 0.36].map((x) => ({ x, z: 0, w: 0.62, d: 0.62, a: 0.7, blur: 0.08, round: true })), ...[-0.36, 0.36].map((x) => ({ x, z: p.d / 2 + 0.24, w: 0.32, d: 0.32, a: 0.5, blur: 0.06, round: true }))] };
    if (p.p === 'shelf') return { g: rack(c.kit, p.w, p.d), shadows: under(p.w, p.d) };
    if (p.p === 'crate') return { g: g.add(wineCrates(c.kit)) as THREE.Group, shadows: under(0.6, 0.45, 0.7) };
    return null;
  },
  extras(c, put) {
    // Barricas junto a la pared del fondo, dos apiladas si caben
    const one = (n: number, levels: number) => () => {
      const g = new THREE.Group();
      stack(c.kit, g, (-(n - 1) * 0.74) / 2, n, 0, levels);
      return { g, shadows: under(n * 0.74, 0.9, 0.7) };
    };
    for (const [n, lv, h] of [[2, 2, 1.4], [1, 1, 0.8]] as const)
      for (let x = -1.3; x <= 1.45; x += 0.1) if (put({ x, z: -1.18, rot: 0 }, n * 0.74, 0.95, h, one(n, lv))) return;
  },
};
