// Fase 52: crímenes junto al mar. La linterna del faro de Punta Negra en plena tormenta, el cobertizo de barcas de
// Villamar la noche de San Juan de 1987 y la carpa de la copa de kite en la playa de Valdevaqueros, a mediodía.
import * as THREE from 'three';
import { rng } from '../../game/rng';
import { bx, canvasTex, cyl, type Kit, lathe, Parts, rb } from '../furniture';
import type { TexKey } from '../textures';
import { bulb, glow, ground, photo, type PlaceCtx, type PlaceMaker, type PlaceOut, shade, skirt, spot, under } from './common';
import { gear, sign } from './works';
import { boulder, bunting, clouds, festoon, halo, house, moon, type Pano, rail, ridge, skyFill, stars, trees, yard, ZI } from './yard';

const PI = Math.PI;
const iron = (kit: Kit) => kit.plain('#1b1d20', 0.55, 0.6);
const steel = (kit: Kit) => kit.plain('#c3c9cc', 0.25, 0.9);
const old = (kit: Kit, c = '#a88a68') => photo(kit, 'oldplanks', c, { roughness: 0.9 });
const sand = (kit: Kit, c: string) => photo(kit, 'sand', c, { roughness: 1 });
const both = (kit: Kit, id: string, o: THREE.MeshStandardMaterialParameters) => kit.mat(`sh:${id}`, () => new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 0.9, ...o }));
const at = (g: THREE.Object3D, o: THREE.Object3D, x: number, y: number, z: number, ry = 0) => {
  o.position.set(x, y, z);
  o.rotation.y = ry;
  g.add(o);
  return o;
};
/** Agua con sus olas (la altura la da `h`) y espuma pintada. */
function water(kit: Kit, id: string, deep: string, light: string, foam: number) {
  return kit.mat(`sh:mar:${id}`, () => {
    const map = canvasTex(512, 512, (c) => {
      c.fillStyle = deep;
      c.fillRect(0, 0, 512, 512);
      const r = rng(19);
      for (let i = 0; i < 420; i++) {
        c.globalAlpha = 0.08 + r.next() * 0.16;
        c.strokeStyle = light;
        c.lineWidth = 1 + r.next() * 3;
        const x = r.next() * 512;
        const y = r.next() * 512;
        c.beginPath();
        c.moveTo(x, y);
        c.quadraticCurveTo(x + 20, y - 8 + r.next() * 16, x + 34 + r.next() * 40, y);
        c.stroke();
      }
      for (let i = 0; i < foam; i++) {
        c.globalAlpha = 0.12 + r.next() * 0.35;
        c.fillStyle = '#f2f8fa';
        c.beginPath();
        c.ellipse(r.next() * 512, r.next() * 512, 3 + r.next() * 22, 1 + r.next() * 4, (r.next() - 0.5) * 0.7, 0, PI * 2);
        c.fill();
      }
      c.globalAlpha = 1;
    });
    map.wrapS = map.wrapT = THREE.RepeatWrapping;
    const m = new THREE.MeshStandardMaterial({ map, roughness: 0.12, metalness: 0.05 });
    m.userData.tile = 2.2;
    return m;
  });
}

/** Espuma de la orilla: una franja plana de borde roto, tendida sobre el agua. */
function surf(kit: Kit, P: Parts, pts: THREE.Vector3[], w: number, seed: number) {
  const m = kit.mat('sh:orilla', () => {
    const map = canvasTex(512, 64, (c) => {
      c.clearRect(0, 0, 512, 64);
      const r = rng(8);
      for (let i = 0; i < 900; i++) {
        const y = r.next() ** 1.7 * 62;
        c.fillStyle = `rgba(255,255,255,${(1 - y / 64) * (0.25 + r.next() * 0.5)})`;
        c.beginPath();
        c.ellipse(r.next() * 512, y, 2 + r.next() * 12, 1 + r.next() * 3.5, (r.next() - 0.5) * 0.8, 0, PI * 2);
        c.fill();
      }
    }, false);
    map.wrapS = THREE.RepeatWrapping;
    return new THREE.MeshStandardMaterial({ map, roughness: 1, transparent: true, side: THREE.DoubleSide, depthWrite: false });
  });
  const cv = new THREE.CatmullRomCurve3(pts);
  const N = 80;
  const pos: number[] = [];
  const uv: number[] = [];
  const idx: number[] = [];
  for (let i = 0; i <= N; i++) {
    const v = cv.getPointAt(i / N);
    const k = w * (0.7 + 0.35 * Math.sin(i * 0.55 + seed) + 0.2 * Math.sin(i * 1.3));
    pos.push(v.x - 0.03, v.y, v.z, v.x + k, v.y + 0.004, v.z);
    uv.push((i / N) * 5, 1, (i / N) * 5, 0);
    if (i < N) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  P.add(g, m);
}

// ——— El faro de Punta Negra ———
/** Temporal en la Costa da Morte: nubes bajas, lluvia, un rayo y las olas rotas; y el haz del faro. */
function tempest(p: Pano) {
  const { c, X, Y, k, r, back, W, H } = p;
  skyFill(p, [[3.8, '#0c1118'], [1.8, '#222c38'], [0.7, '#4a5866'], [0.35, '#2a3844']]);
  clouds(p, 46, 1.2, 3.8, '70,82,98', 0.3, 2.2);
  clouds(p, 30, 1.6, 3.6, '14,18,26', 0.42, 2);
  clouds(p, 14, 0.7, 1.4, '134,150,164', 0.16, 1.8);
  // El rayo
  const bolt = (x: number, y: number, dx: number, w: number, n: number) => {
    c.strokeStyle = '#eef4ff';
    c.shadowColor = '#a8c4ff';
    c.shadowBlur = 26;
    c.lineWidth = w;
    c.beginPath();
    c.moveTo(x, y);
    for (let i = 0; i < n; i++) {
      x += dx + (r.next() - 0.5) * 30;
      y += (Y(0.4) - Y(3.4)) / 15;
      c.lineTo(x, y);
      if (w > 2 && i % 4 === 2) {
        const [sx, sy] = [x, y];
        c.stroke();
        bolt(sx, sy, (r.next() - 0.5) * 34, 1.6, 4);
        c.strokeStyle = '#eef4ff';
        c.lineWidth = w;
        c.beginPath();
        c.moveTo(sx, sy);
      }
    }
    c.stroke();
    c.shadowBlur = 0;
  };
  halo(p, X(back + 6.3), Y(2.6), k * 2, '170,196,240', 0.35);
  bolt(X(back + 6.4), Y(3.5), -4, 4, 15);
  // El mar
  c.fillStyle = '#16222c';
  c.fillRect(0, Y(0.42), W, H);
  for (let i = 0; i < 900; i++) {
    const t = r.next();
    const y = Y(0.42 - t * t * 2.6);
    c.strokeStyle = r.next() < 0.3 ? `rgba(224,236,240,${0.15 + t * 0.45})` : `rgba(92,118,132,${0.12 + r.next() * 0.25})`;
    c.lineWidth = 0.8 + t * 3;
    const w = (10 + r.next() * 50) * (0.4 + t * 1.6);
    const x = r.next() * W;
    c.beginPath();
    c.moveTo(x, y);
    c.quadraticCurveTo(x + w / 2, y - w * 0.16, x + w, y);
    c.stroke();
  }
  // Los haces del faro, que barren la lluvia
  for (const s of [back + 0.7, back + 7.9]) {
    const [x0, y0] = [X(back + 5), Y(1.35)];
    const g = c.createLinearGradient(x0, y0, X(s), y0);
    g.addColorStop(0, 'rgba(255,240,196,0.55)');
    g.addColorStop(1, 'rgba(255,240,196,0.04)');
    c.fillStyle = g;
    c.beginPath();
    c.moveTo(x0, y0 - k * 0.06);
    c.lineTo(X(s), Y(2.1));
    c.lineTo(X(s), Y(0.85));
    c.lineTo(x0, y0 + k * 0.06);
    c.fill();
  }
  c.lineWidth = 1.2;
  for (let i = 0; i < 2400; i++) {
    const x = r.next() * W;
    const y = r.next() * H;
    const l = 14 + r.next() * 34;
    c.strokeStyle = `rgba(190,208,222,${0.05 + r.next() * 0.16})`;
    c.beginPath();
    c.moveTo(x, y);
    c.lineTo(x - l * 0.35, y + l);
    c.stroke();
  }
}
/** Lente de Fresnel sobre su flotador de mercurio, con el engranaje que la hace girar. */
function fresnel(kit: Kit) {
  const P = new Parts();
  const B = kit.plain('#c39a48', 0.28, 1);
  const green = kit.plain('#2f4f46', 0.4, 0.3);
  const gl = kit.mat('sh:prisma', () => new THREE.MeshStandardMaterial({ color: '#cfe6e0', roughness: 0.04, metalness: 0.15, transparent: true, opacity: 0.4, side: THREE.DoubleSide, emissive: '#ffe6a8', emissiveIntensity: 0.28 }));
  gl.userData.glow = true;
  P.add(lathe([[0.42, 0], [0.42, 0.06], [0.3, 0.1], [0.24, 0.16], [0.22, 0.56], [0.3, 0.62], [0.34, 0.64], [0.34, 0.7], [0, 0.7]], 40), green);
  P.add(gear(0.4, 40, 0.035, 6), B, 0, 0.74, 0, [PI / 2, 0, 0]);
  P.add(gear(0.09, 12, 0.05, 0), B, 0.5, 0.74, 0, [PI / 2, 0, 0]);
  P.add(rb(0.26, 0.34, 0.24, 0.02), green, 0.52, 0.52, 0);
  P.add(cyl(0.02, 0.02, 0.36, 10), steel(kit), 0.52, 0.18, 0);
  P.add(cyl(0.38, 0.38, 0.045, 40), B, 0, 0.8, 0);
  // Tambor: anillos de prismas arriba y abajo, y la gota central
  for (let i = 0; i < 15; i++) {
    const t = (i - 7) / 7;
    const R = 0.39 * Math.cos(t * 0.85);
    P.add(new THREE.CylinderGeometry(R * 0.985, R, 0.058, 8, 1, true), gl, 0, 1.45 + t * 0.56, 0);
    P.add(new THREE.TorusGeometry(R, 0.008, 5, 8), gl, 0, 1.45 + t * 0.56 + 0.03, 0, [PI / 2, 0, 0]);
  }
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * PI * 2;
    const pts = Array.from({ length: 9 }, (_, j) => {
      const t = (j - 4) / 4;
      return new THREE.Vector3(Math.cos(a) * 0.4 * Math.cos(t * 0.85), 1.45 + t * 0.6, Math.sin(a) * 0.4 * Math.cos(t * 0.85));
    });
    P.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 18, 0.012, 6), B);
    if (i % 2 === 0) {
      const b = a + PI / 8;
      for (const R of [0.05, 0.1, 0.15]) P.add(new THREE.TorusGeometry(R, 0.01, 6, 26), gl, Math.cos(b) * 0.37, 1.45, Math.sin(b) * 0.37, [0, PI / 2 - b, 0]);
    }
  }
  P.add(lathe([[0.27, 0], [0.25, 0.05], [0.1, 0.12], [0.05, 0.2], [0, 0.22]], 26), B, 0, 2.03, 0);
  P.add(cyl(0.035, 0.035, 0.24, 14), glow(kit, '#fff4cc', 5), 0, 1.45, 0);
  P.add(cyl(0.05, 0.06, 0.4, 14), B, 0, 1.05, 0);
  return P.build('optica');
}
function lantern(ctx: PlaceCtx): PlaceOut {
  const { kit } = ctx;
  const Y0 = -2.6;
  const X0 = -2.75;
  const X2 = 6.0;
  const Z2 = 3.7;
  const h = yard(ctx, { plateY: 1.42, sky: { box: [X0, X2, -2.55, Z2], y0: Y0, y1: 3.4, draw: tempest, zenith: '#0c1118', seed: 9, glow: 1.0 } });
  const { P, S, g } = h;
  const white = kit.plain('#e6e8e6', 0.45, 0.1);
  const red = kit.plain('#a83228', 0.4, 0.2);
  const gl = kit.mat('sh:cristal', () => {
    const map = canvasTex(256, 512, (c) => {
      c.clearRect(0, 0, 256, 512);
      c.fillStyle = 'rgba(170,200,214,0.14)';
      c.fillRect(0, 0, 256, 512);
      const r = rng(33);
      for (let i = 0; i < 90; i++) {
        const x = r.next() * 256;
        const y = r.next() * 512;
        c.strokeStyle = `rgba(226,240,246,${0.1 + r.next() * 0.3})`;
        c.lineWidth = 1 + r.next() * 1.6;
        c.beginPath();
        c.moveTo(x, y);
        c.lineTo(x + (r.next() - 0.5) * 7, y + 20 + r.next() * 80);
        c.stroke();
      }
    }, false);
    return new THREE.MeshStandardMaterial({ map, roughness: 0.05, metalness: 0.1, transparent: true, side: THREE.DoubleSide });
  });
  const X1 = 4.55;
  const H = 2.35;
  // La linterna: antepecho de chapa remachada, montantes y cristales
  const glaze = (A: Parts, a: [number, number], b: [number, number], n: number) => {
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const ry = -Math.atan2(b[1] - a[1], b[0] - a[0]);
    const lerp = (t: number): [number, number] => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
    const [cx, cz] = lerp(0.5);
    A.add(rb(len, 0.72, 0.07, 0.01), white, cx, 0.36, cz, [0, ry, 0]);
    A.add(rb(len, 0.05, 0.13, 0.012), red, cx, 0.74, cz, [0, ry, 0]);
    A.add(rb(len, 0.12, 0.12, 0.015), red, cx, H, cz, [0, ry, 0]);
    A.add(rb(len, 0.03, 0.045, 0.006), white, cx, 1.62, cz, [0, ry, 0]);
    for (let i = 0; i <= n; i++) {
      const [x, z] = lerp(i / n);
      A.add(rb(0.055, H - 0.72, 0.075, 0.008), white, x, (H + 0.72) / 2, z, [0, ry, 0]);
    }
    for (let i = 0; i < Math.round(len / 0.12); i++) {
      const [x, z] = lerp((i + 0.5) / Math.round(len / 0.12));
      for (const y of [0.06, 0.66]) A.add(new THREE.SphereGeometry(0.009, 6, 5), white, x, y, z + (Math.abs(ry) < 0.1 ? 0.036 : 0));
    }
    for (let i = 0; i < n; i++) {
      const [x, z] = lerp((i + 0.5) / n);
      const m = new THREE.Mesh(new THREE.PlaneGeometry(len / n - 0.05, H - 0.82), gl);
      m.position.set(x, (H + 0.72) / 2, z);
      m.rotation.y = ry;
      m.userData.noShadow = true;
      if (A === S) h.extra.push(m);
      else g.add(m);
    }
  };
  glaze(S, [-1.78, -1.76], [1.8, -1.76], 4);
  glaze(S, [-1.76, 1.8], [-1.76, -1.76], 4);
  glaze(P, [1.8, -1.76], [3.4, -1.76], 2);
  glaze(P, [3.4, -1.76], [X1, -0.6], 2);
  // La plaquita va en el montante ancho
  S.add(rb(0.52, 0.34, 0.03, 0.008), white, h.px, 1.42, ZI - 0.02);
  for (const s of [-1, 1]) S.add(rb(0.03, H - 0.75, 0.05, 0.006), white, h.px + s * 0.25, (H + 0.72) / 2, ZI - 0.035);
  // Suelo de chapa y la galería, en ochavo
  const fl = h.floor(kit.textured('sh:suelo', 'linoleum', '#8c9698', { roughness: 0.6 }));
  const shape = new THREE.Shape([[-1.85, -1.85], [3.45, -1.85], [X1 + 0.1, -0.68], [X1 + 0.1, 1.3], [3.75, 2.75], [-0.9, 2.75], [-1.85, 1.9]].map(([a, b]) => new THREE.Vector2(a, -b)));
  const deck = new THREE.ExtrudeGeometry(shape, { depth: 0.12, bevelEnabled: false }).rotateX(-PI / 2);
  P.add(deck, fl, 0, -0.127, 0);
  // Las juntas de las chapas
  for (const x of [1.8, 3.2]) P.add(rb(0.05, 0.012, 3.5, 0.003), steel(kit), x, 0.002, 0.05);
  P.add(rb(5.2, 0.012, 0.05, 0.003), steel(kit), 0.85, 0.002, 1.82);
  const rl: [number, number][] = [[X1 + 0.02, -0.62], [X1 + 0.02, 1.27], [3.71, 2.67], [-0.87, 2.67], [-1.78, 1.87]];
  for (let i = 0; i + 1 < rl.length; i++) rail(P, white, rl[i], rl[i + 1], { h: 1.1, bars: 0.3, mid: [0.08, 0.42, 0.76], post: 1.4, r: 0.02 });
  // La torre, con su franja roja, y el escollo
  const cx = 1.35;
  const cz = 0.42;
  const tw = (y0: number, y1: number, r0: number, r1: number, m: THREE.Material) => P.add(new THREE.CylinderGeometry(r1, r0, y1 - y0, 8).rotateY(PI / 8).toNonIndexed(), m, cx, (y0 + y1) / 2, cz);
  tw(-0.34, -0.13, 1.95, 2.72, white);
  tw(-0.95, -0.34, 1.98, 1.94, white);
  tw(-1.5, -0.95, 2.02, 1.98, red);
  tw(Y0, -1.5, 2.12, 2.02, white);
  const rk = photo(kit, 'rock', '#6e7274', { roughness: 0.6 });
  const wet = photo(kit, 'rock', '#4e5458', { roughness: 0.35 });
  const r = rng(51);
  const near = (x: number, z: number) => Math.hypot(x - cx, z - cz);
  for (let i = 0; i < 70; i++) {
    const a = r.next() * PI * 2;
    const R = 2.2 + r.next() * 1.8;
    const [x, z] = [cx + Math.cos(a) * R * 1.12, cz + Math.sin(a) * R * 0.86];
    if (x < X0 + 0.35 || x > X2 - 0.35 || z < -2.2 || z > Z2 - 0.35) continue;
    const q = 0.16 + r.next() * 0.34 - (R - 2.2) * 0.06;
    boulder(P, i % 2 ? rk : wet, x, Y0 + 0.16 + r.next() * 0.12, z, q, 400 + i, 0.8);
  }
  // El mar, alto y revuelto, y la espuma contra las rocas
  const sea = (x: number, z: number) => {
    const d = near(x, z);
    return Y0 + 0.2 + 0.09 * Math.sin(x * 1.9 + z * 0.7) + 0.07 * Math.sin(z * 2.9 - x * 1.3) + 0.12 * Math.max(0, d - 3) * (0.5 + 0.5 * Math.sin(x * 1.1 + z * 1.6));
  };
  P.add(ground(X0, X2, -2.5, Z2, 0.11, sea), water(kit, 'temporal', '#22343e', '#7a98a4', 150), (X0 + X2) / 2, 0, (Z2 - 2.5) / 2);
  P.add(skirt(X0, X2, -2.5, Z2, Y0 - 0.02, sea), both(kit, 'corte-mar', { color: '#1c3038', roughness: 0.3 }));
  const foam = kit.mat('sh:espuma', () => new THREE.MeshStandardMaterial({ color: '#dfe9ec', roughness: 1 }));
  // Cada ola rota: gotas finas, muchas abajo y pocas arriba, que se abren al subir
  for (const [x, z, k] of [[4.75, 2.0, 1], [-1.55, 2.7, 0.8], [2.9, 3.0, 0.9], [5.1, -0.9, 0.8], [0.3, 3.05, 0.6]]) {
    for (let i = 0; i < 230; i++) {
      const t = r.next() ** 1.5;
      const a = r.next() * PI * 2;
      const q = (0.1 + t * 0.45) * Math.sqrt(r.next()) * k;
      P.add(new THREE.IcosahedronGeometry(0.008 + (1 - t) * r.next() * 0.032, 0), foam, x + Math.cos(a) * q * 1.3, sea(x, z) + t * 1.0 * k, z + Math.sin(a) * q);
    }
  }
  // La óptica, su cuadro eléctrico y los útiles del torrero
  at(g, fresnel(kit), 3.0, 0, -0.35, 0.2);
  shade(g, 3.0, -0.35, 1.05, 1.05);
  P.add(rb(0.52, 0.72, 0.2, 0.012), kit.plain('#5a6a6a', 0.45, 0.4), 2.25, 1.15, -1.6);
  for (let i = 0; i < 6; i++) P.add(cyl(0.018, 0.018, 0.02, 12), glow(kit, ['#5aff8a', '#ff5a4a', '#ffd34a'][i % 3], 2), 2.1 + (i % 3) * 0.15, 1.3 - Math.floor(i / 3) * 0.12, -1.49, [PI / 2, 0, 0]);
  P.add(rb(0.1, 0.16, 0.05, 0.01), red, 2.36, 1.0, -1.48);
  for (const x of [2.1, 2.4]) P.add(cyl(0.014, 0.014, 0.8, 8), steel(kit), x, 0.4, -1.62);
  const oil = (x: number, z: number, c: string) => {
    P.add(cyl(0.11, 0.11, 0.3, 24), kit.plain(c, 0.4, 0.3), x, 0.15, z);
    P.add(lathe([[0.11, 0], [0.05, 0.05], [0.025, 0.06], [0.025, 0.1], [0, 0.1]], 18), kit.plain('#c39a48', 0.28, 1), x, 0.3, z);
    P.add(new THREE.TorusGeometry(0.09, 0.008, 6, 20, PI), iron(kit), x, 0.33, z);
    shade(g, x, z, 0.28, 0.28);
  };
  oil(3.75, -1.0, '#a83228');
  oil(4.0, -0.75, '#2f4f46');
  // Escotilla de la escalera y salvavidas
  P.add(new THREE.TorusGeometry(0.34, 0.03, 8, 36), red, 3.35, 0.012, 1.45, [PI / 2, 0, 0]);
  P.add(cyl(0.32, 0.32, 0.01, 32), kit.plain('#0a0c0e', 1), 3.35, 0.012, 1.45);
  for (const s of [-1, 1]) {
    P.add(cyl(0.016, 0.016, 0.9, 9), steel(kit), 3.35 + s * 0.2, 0.45, 1.13);
    P.add(new THREE.TorusGeometry(0.1, 0.016, 7, 14, PI), steel(kit), 3.35 + s * 0.2, 0.9, 1.23, [0, PI / 2, 0]);
  }
  P.add(new THREE.TorusGeometry(0.26, 0.065, 12, 40), kit.plain('#e8e4da', 0.6), 1.2, 0.62, 2.74);
  for (let i = 0; i < 4; i++) P.add(new THREE.TorusGeometry(0.26, 0.068, 12, 8, 0.4), red, 1.2, 0.62, 2.74, [0, 0, (i * PI) / 2 + 0.6]);
  h.lights.push(
    bulb('#fff0c8', 13, [2.45, 1.5, 0.15], 5.2, { around: true, shadow: true }),
    bulb('#ffe6b8', 7, [0.2, 2.0, -0.5], 4.2),
    spot('#a8c4ea', 280, [6.8, 4.4, 8.6], [1.8, -1.6, 1.4], 38, 0.8, { around: true }),
  );
  return h.done({
    bounds: [X0 - 0.03, X2 + 0.03, Y0 - 0.02, -2.58, Z2 + 0.03],
    lamp: spot('#d2deee', 105, [2.4, 6.4, 5.0], [1.1, 0, 0], 50, 0.85, { shadow: true }),
    view: { theta: 23, phi: 59, r: 13.0, target: [1.6, -0.45, 0.5], fit: 5.3 },
    env: 0.3,
    wet: { k: 0.55, rain: false },
    fall: { kind: 'rain', dry: [-1.85, X1 + 0.1, -1.85, 1.85] },
  });
}

// ——— El cobertizo de barcas de Villamar ———
/** El puerto en San Juan: el pueblo en cuesta, los fuegos, las hogueras y el mar con la luna. */
function villamar(p: Pano) {
  const { c, X, Y, k, r, back, W, H, len } = p;
  skyFill(p, [[4.0, '#070b1e'], [1.8, '#152147'], [0.9, '#33406a']]);
  stars(p, 520, 1.6);
  moon(p, back + 7.0, 3.1, 0.12);
  ridge(p, 1.5, 0.5, '#101a30', 3);
  // Las casas de colores, apiladas en la ladera
  for (let row = 0; row < 4; row++) {
    let s = -0.2 + row * 0.15;
    while (s < back + 4.6) {
      const w = 0.32 + r.next() * 0.26;
      const y = 1.35 - row * 0.32;
      house(p, X(s), Y(y - 0.32), w * k, (0.42 + r.next() * 0.22) * k, { wall: ['#6a7a92', '#927a62', '#8a5a52', '#7a8a76', '#a0987e'][Math.floor(r.next() * 5)], roof: '#5a2c22', p: 0.5, win: 9 });
      s += w + 0.02;
    }
  }
  trees(p, back + 4.4, back + 6.4, 1.1, 0.5, '#0d1626', 16);
  // Fuegos artificiales
  for (const [s, y, R, col] of [[back + 5.6, 2.9, 0.62, '255,120,90'], [back + 4.4, 3.25, 0.44, '255,216,110'], [1.4, 2.8, 0.55, '120,200,255'], [len - 3.5, 2.8, 0.6, '255,140,200']] as const) {
    halo(p, X(s), Y(y), R * k * 1.4, col, 0.25);
    for (let i = 0; i < 46; i++) {
      const a = (i / 46) * PI * 2;
      const q = R * k * (0.75 + r.next() * 0.3);
      const g = c.createLinearGradient(X(s), Y(y), X(s) + Math.cos(a) * q, Y(y) + Math.sin(a) * q);
      g.addColorStop(0.1, `rgba(${col},0)`);
      g.addColorStop(1, `rgba(${col},0.95)`);
      c.strokeStyle = g;
      c.lineWidth = 2;
      c.beginPath();
      c.moveTo(X(s), Y(y));
      c.quadraticCurveTo(X(s) + Math.cos(a) * q * 0.6, Y(y) + Math.sin(a) * q * 0.6, X(s) + Math.cos(a) * q, Y(y) + Math.sin(a) * q + k * 0.06);
      c.stroke();
    }
  }
  // El mar y los reflejos
  c.fillStyle = '#0e1a30';
  c.fillRect(0, Y(0.42), W, H);
  for (let i = 0; i < 900; i++) {
    const x = r.next() * W;
    const y = 0.42 - r.next() ** 1.6 * 0.95;
    c.fillStyle = `rgba(${x < X(back + 4.6) ? '255,196,116' : '190,206,240'},${0.08 + r.next() * 0.28})`;
    c.fillRect(x, Y(y), 8 + r.next() * 26, 1.6);
  }
  // Barcos fondeados con sus luces
  for (const s of [back + 5.4, back + 6.5, 1.8, len - 2]) {
    const x = X(s);
    const y = Y(0.36);
    c.fillStyle = '#080d18';
    c.beginPath();
    c.moveTo(x - k * 0.24, y - k * 0.07);
    c.lineTo(x + k * 0.28, y - k * 0.1);
    c.lineTo(x + k * 0.2, y + k * 0.02);
    c.lineTo(x - k * 0.2, y + k * 0.02);
    c.fill();
    c.fillRect(x - k * 0.14, y - k * 0.2, k * 0.13, k * 0.12);
    c.fillRect(x + k * 0.05, y - k * 0.42, 2, k * 0.34);
    c.fillStyle = '#ffe2a0';
    c.fillRect(x + k * 0.05 - 2, y - k * 0.44, 6, 6);
    halo(p, x + k * 0.05, y - k * 0.43, k * 0.12, '255,220,150', 0.7);
  }
}
/** Barca de madera: casco por cuadernas, regala, bancadas y remos. */
function dinghy(kit: Kit, L: number, hull: string, rim: string, name?: string) {
  const g = new THREE.Group();
  const P = new Parts();
  const N = 26;
  const M = 14;
  const at2 = (t: number, u: number): [number, number, number] => {
    // t: de popa (0) a proa (1); u: de borda a borda (−1..1)
    const wide = 0.52 * Math.pow(Math.sin(Math.min(1, 0.32 + t * 0.7) * PI * 0.99), 0.62) * (t > 0.97 ? 0.35 : 1);
    const sheer = 0.44 + 0.2 * (t - 0.35) ** 2 * 2.2;
    const a = u * (PI / 2);
    return [(t - 0.5) * L, sheer * (1 - Math.pow(Math.cos(a), 0.62)) + 0.16 * Math.max(0, t - 0.78) ** 1 * 2 * (1 - Math.abs(u)), Math.sin(a) * wide];
  };
  const shell = (off: number) => {
    const pos: number[] = [];
    const uv: number[] = [];
    const idx: number[] = [];
    for (let i = 0; i <= N; i++)
      for (let j = 0; j <= M; j++) {
        const [x, y, z] = at2(i / N, (j / M) * 2 - 1);
        pos.push(x * (1 - off * 0.04), y + off * 0.025, z * (1 - off * 0.05));
        uv.push(i / N, j / M);
      }
    for (let i = 0; i < N; i++)
      for (let j = 0; j < M; j++) {
        const a = i * (M + 1) + j;
        idx.push(a, a + 1, a + M + 1, a + 1, a + M + 2, a + M + 1);
      }
    const q = new THREE.BufferGeometry();
    q.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    q.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    q.setIndex(idx);
    q.computeVertexNormals();
    return q;
  };
  P.add(shell(0), both(kit, `casco:${hull}`, { color: hull, roughness: 0.45 }));
  P.add(shell(1), both(kit, 'forro', { color: '#a87c4e', roughness: 0.7 }));
  for (const s of [-1, 1]) {
    const c = new THREE.CatmullRomCurve3(Array.from({ length: 15 }, (_, i) => new THREE.Vector3(...at2(i / 14, s))));
    P.add(new THREE.TubeGeometry(c, 34, 0.026, 8), kit.plain(rim, 0.5));
  }
  const [bx0, by0] = at2(0, 1);
  P.add(rb(0.035, by0 * 0.9, 0.72, 0.01), kit.plain(rim, 0.5), bx0 + 0.02, by0 * 0.52, 0);
  for (const t of [0.24, 0.5, 0.73]) {
    const [x, , z] = at2(t, 1);
    P.add(rb(0.2, 0.03, z * 1.8, 0.008), old(kit, '#c8a06a'), x, 0.33, 0);
  }
  for (const s of [-1, 1]) {
    P.add(cyl(0.016, 0.016, L * 0.62, 10), kit.wood(), -0.1, 0.42, s * 0.17, [0, s * 0.05, PI / 2]);
    P.add(rb(0.36, 0.014, 0.11, 0.006), kit.wood(), -0.1 + L * 0.36, 0.42, s * 0.18, [0, s * 0.05, 0]);
  }
  g.add(P.build('barca'));
  if (name) {
    const q = sign(0.72, 0.17, hull, '#f4efe2', [[name, 0.56, 88]], hull);
    q.position.set(L * 0.12, 0.35, 0.525);
    q.rotation.x = 0.1;
    g.add(q);
  }
  return g;
}
/** La hoguera de San Juan. */
function bonfire(kit: Kit) {
  const P = new Parts();
  const w = kit.textured('sh:leña', 'oak', '#5a4230', { roughness: 1, color: '#3a2a1c' });
  for (let i = 0; i < 11; i++) {
    const a = (i / 11) * PI * 2;
    P.add(cyl(0.028, 0.04, 1.0, 8), w, Math.cos(a) * 0.23, 0.42, Math.sin(a) * 0.23, [Math.sin(a) * -0.5, 0, Math.cos(a) * 0.5]);
  }
  const f = [glow(kit, '#ff7a1e', 2.6), glow(kit, '#ffb03a', 3), glow(kit, '#ffe28a', 3.4)];
  const r = rng(5);
  for (let i = 0; i < 17; i++) {
    const a = r.next() * PI * 2;
    const q = r.next() * 0.2;
    const hh = (1.15 - q * 2.6) * (0.7 + r.next() * 0.5);
    const g = lathe([[0, 0], [0.1, 0.14], [0.11, 0.3], [0.055, 0.66], [0.016, 0.9], [0, 1]].map(([x, y]) => [x * hh * 1.15, y * hh]), 9);
    const p = g.attributes.position;
    for (let j = 0; j < p.count; j++) {
      const y = p.getY(j) / hh;
      p.setX(j, p.getX(j) + Math.sin(y * 5 + i) * 0.07 * y);
      p.setZ(j, p.getZ(j) + Math.cos(y * 4 + i * 2) * 0.06 * y);
    }
    g.computeVertexNormals();
    P.add(g, f[i % 3], Math.cos(a) * q, 0.14, Math.sin(a) * q);
  }
  for (let i = 0; i < 26; i++) P.add(new THREE.IcosahedronGeometry(0.006 + r.next() * 0.008, 0), f[1], (r.next() - 0.5) * 0.7, 1.1 + r.next() * 1.1, (r.next() - 0.5) * 0.7);
  for (let i = 0; i < 13; i++) {
    const a = (i / 13) * PI * 2;
    boulder(P, photo(kit, 'rock', '#7a746c'), Math.cos(a) * 0.52, 0.04, Math.sin(a) * 0.5, 0.1, 700 + i);
  }
  return P.build('hoguera');
}
function net(kit: Kit, w: number, h: number) {
  const m = kit.mat('sh:red', () => {
    const map = canvasTex(256, 256, (c) => {
      c.clearRect(0, 0, 256, 256);
      c.strokeStyle = '#5a8a7a';
      c.lineWidth = 5;
      for (let i = -8; i < 16; i++) {
        c.beginPath();
        c.moveTo(i * 32, 0);
        c.lineTo(i * 32 + 256, 256);
        c.moveTo(i * 32 + 256, 0);
        c.lineTo(i * 32, 256);
        c.stroke();
      }
    }, false);
    map.wrapS = map.wrapT = THREE.RepeatWrapping;
    return new THREE.MeshStandardMaterial({ map, transparent: true, alphaTest: 0.4, roughness: 1, side: THREE.DoubleSide });
  });
  const g = new THREE.PlaneGeometry(w, h, 18, 8);
  const p = g.attributes.position;
  const uv = g.attributes.uv;
  for (let i = 0; i < p.count; i++) {
    const t = p.getY(i) / h + 0.5;
    const x = p.getX(i);
    p.setY(i, p.getY(i) - 0.12 * h * Math.cos(((x / w) * 3 + 0.5) * PI * 2) * t * -0.5 - 0.1);
    p.setZ(i, 0.03 * Math.sin(x * 9) * (1 - t));
    uv.setXY(i, uv.getX(i) * w * 2.6, uv.getY(i) * h * 2.6);
  }
  g.computeVertexNormals();
  const q = new THREE.Mesh(g, m);
  q.userData.noShadow = true;
  return q;
}
function boathouse(ctx: PlaceCtx): PlaceOut {
  const { kit } = ctx;
  const Y0 = -0.62;
  const X0 = -2.45;
  const X2 = 6.9;
  const Z2 = 3.8;
  const Zb = -2.4;
  const h = yard(ctx, { plateY: 1.5, sky: { box: [X0, X2, Zb, Z2], y0: Y0, y1: 4.0, draw: villamar, zenith: '#070b1e', seed: 3, glow: 1 } });
  const { P, S, g } = h;
  const bd = old(kit, '#8a9490');
  const beam = old(kit, '#7a5a3e');
  const H = 2.2;
  // Las paredes de tabla, pintadas de azul gastado por fuera, y la cubierta cortada
  const blue = old(kit, '#7a9ab0');
  for (let i = 0; i < 20; i++) S.add(rb(0.172, H, 0.035, 0.004), i % 5 === 3 ? blue : bd, -1.71 + i * 0.18, H / 2, -1.72 - (i % 2) * 0.006, undefined, true);
  for (let i = 0; i < 20; i++) S.add(rb(0.035, H - 0.06 + (i / 19) * 0.0, 0.172, 0.004), i % 6 === 2 ? blue : bd, -1.72 - (i % 2) * 0.006, H / 2 - 0.03, -1.71 + i * 0.18, undefined, true);
  S.add(rb(3.62, 0.09, 0.09, 0.008), beam, 0, H, -1.75);
  S.add(rb(0.09, 0.09, 3.62, 0.008), beam, -1.75, H, 0, undefined, true);
  for (const [x, z] of [[-1.75, -1.75], [1.8, -1.76], [-1.76, 1.8]]) S.add(rb(0.12, H + 0.05, 0.12, 0.01), beam, x, H / 2, z, undefined, true);
  // Pared trasera hasta la cumbrera
  const gable = new THREE.Shape([[-1.8, 0], [1.8, 0], [0, 0.72]].map(([a, b]) => new THREE.Vector2(a, b)));
  P.add(new THREE.ExtrudeGeometry(gable, { depth: 0.03, bevelEnabled: false }), bd, 0, H + 0.03, -1.77);
  const tile = photo(kit, 'rooftile', '#9a786c', { roughness: 0.95 });
  for (const s of [-1, 1]) P.add(bx(2.1, 0.05, 0.62), tile, s * 0.96, H + 0.41, -1.75, [0, 0, -s * 0.38], true);
  P.add(rb(3.62, 0.1, 0.1, 0.01), beam, 0, H - 0.02, 1.76);
  P.add(rb(0.12, H + 0.05, 0.12, 0.01), beam, 1.8, H / 2, 1.76, undefined, true);
  P.add(rb(0.1, 0.1, 3.5, 0.01), beam, 1.8, H, 0, undefined, true);
  // Aparejos colgados de la pared
  const nt = net(kit, 1.5, 0.75);
  if (!h.flatL) h.extra.push(at(new THREE.Group(), nt, -1.69, 1.5, -0.4, PI / 2) as THREE.Mesh);
  for (const [z, c] of [[-1.35, '#e0632a'], [-1.12, '#e8c23a'], [0.55, '#e0632a']] as const) {
    S.add(new THREE.SphereGeometry(0.105, 20, 14), kit.plain(c, 0.45), -1.6, 1.2 + (z > 0 ? 0.1 : 0), z);
    S.add(cyl(0.006, 0.006, 0.5, 6), kit.plain('#d8cfb8', 0.9), -1.62, 1.5, z);
  }
  if (Math.abs(h.px + 0.55) > 0.5) S.add(new THREE.TorusGeometry(0.2, 0.05, 10, 34), kit.plain('#e8e2d2', 0.7), -0.55, 1.5, -1.65);
  // Bombilla del techo
  S.add(cyl(0.005, 0.005, 0.32, 6), iron(kit), 0, 2.03, -1.5);
  S.add(new THREE.SphereGeometry(0.045, 14, 10), glow(kit, '#ffdc9a', 3), 0, 1.84, -1.5);
  S.add(lathe([[0.03, 0.1], [0.05, 0.08], [0.15, 0]], 24), both(kit, 'pantalla', { color: '#2f5a4a', roughness: 0.4 }), 0, 1.86, -1.5);
  // Suelo del cobertizo, playa y mar
  const wood = h.floor(old(kit, '#a8977e'));
  P.add(bx(3.8, 0.1, 3.8), wood, 0, -0.058, 0);
  const shoreX = (z: number) => 4.6 + 0.35 * Math.sin(z * 1.1);
  const beach = (x: number, z: number) => {
    const dx = x - 1.7;
    const dz = z - 1.8;
    const s = -0.1 - 0.13 * Math.max(0, dx) - 0.1 * Math.max(0, dz) + 0.02 * Math.sin(x * 3.1 + z) * Math.sin(z * 2.6);
    return Math.max(Y0 + 0.02, x > shoreX(z) - 0.4 ? s - 0.12 * (x - shoreX(z) + 0.4) : s);
  };
  const sd = sand(kit, '#c8b088');
  P.add(ground(1.7, X2, Zb, Z2, 0.12, beach), sd, (1.7 + X2) / 2, 0, (Zb + Z2) / 2);
  P.add(ground(X0, 1.7, 1.7, Z2, 0.12, beach), sd, (X0 + 1.7) / 2, 0, (1.7 + Z2) / 2);
  P.add(ground(X0, 1.7, Zb, -1.7, 0.2, () => -0.12), sd, (X0 + 1.7) / 2, 0, (Zb - 1.7) / 2);
  P.add(ground(X0, -1.7, -1.7, 1.7, 0.2, () => -0.12), sd, (X0 - 1.7) / 2, 0, 0);
  P.add(skirt(X0, X2, Zb, Z2, Y0 - 0.02, (x, z) => Math.max(beach(x, z), x > 4 ? -0.46 : -9)), both(kit, 'corte-arena', { color: '#6a5a44', roughness: 1 }));
  const sea = (x: number, z: number) => -0.47 + 0.02 * Math.sin(x * 3 + z) + 0.018 * Math.sin(z * 4 - x);
  P.add(ground(3.0, X2, Zb, Z2, 0.12, sea), water(kit, 'noche', '#12304a', '#8ab4d0', 24), (3.0 + X2) / 2, 0, (Zb + Z2) / 2);
  surf(kit, P, Array.from({ length: 22 }, (_, i) => {
    const z = Zb + 0.05 + (i / 21) * (Z2 - Zb - 0.1);
    let x = 3.0;
    while (x < X2 && beach(x, z) > sea(x, z)) x += 0.02;
    return new THREE.Vector3(x, sea(x, z) + 0.022, z);
  }), 0.3, 1);
  // La rampa y las barcas
  for (let i = 0; i < 12; i++) P.add(rb(0.16, 0.05, 1.0, 0.008), beam, 2.05 + i * 0.24, beach(2.05 + i * 0.24, -0.9) + 0.03, -0.9, [0, 0, -0.12]);
  const b1 = at(g, dinghy(kit, 2.3, '#2f5f8a', '#e8e2d2', 'MARUXA'), 3.3, -0.2, -0.85, 0.06);
  b1.rotation.z = -0.13;
  shade(g, 3.3, -0.85, 2.3, 1.15, 0, 0.6, -0.17);
  const b2 = at(g, dinghy(kit, 1.9, '#a83228', '#e8e2d2'), 5.8, -0.55, 0.75, 0.9);
  b2.rotation.x = 0.04;
  // El muelle
  for (let i = 0; i < 15; i++) P.add(rb(0.17, 0.04, 0.8, 0.006), beam, 4.35 + i * 0.178, -0.04, -1.9);
  for (const x of [4.4, 5.3, 6.2, 6.8]) for (const z of [-2.24, -1.56]) P.add(cyl(0.05, 0.055, 1.0, 12), beam, x, -0.2, z);
  for (const x of [5.3, 6.2]) {
    P.add(cyl(0.02, 0.02, 1.3, 8), beam, x, 0.75, -1.56);
    P.add(cyl(0.045, 0.06, 0.14, 8), glow(kit, '#ffcf7a', 2.6), x, 1.36, -1.56);
    P.add(new THREE.ConeGeometry(0.085, 0.07, 8), iron(kit), x, 1.47, -1.56);
  }
  // Hoguera, troncos y la verbena
  const [fx, fz] = [3.7, 1.95];
  at(g, bonfire(kit), fx, beach(fx, fz) - 0.02, fz);
  for (const [x, z, a] of [[2.75, 2.6, 0.9], [2.6, 1.45, 1.9]]) {
    P.add(cyl(0.11, 0.12, 0.85, 14), kit.textured('sh:leña', 'oak', '#5a4230', { roughness: 1, color: '#3a2a1c' }), x, beach(x, z) + 0.09, z, [0, a, PI / 2]);
    shade(g, x, z, 0.9, 0.3, a, 0.5, beach(x, z) + 0.03);
  }
  // El radiocasete, una nevera y la cámara de vídeo en su trípode
  const bb = (x: number, z: number, ry: number) => {
    const Q = new Parts();
    const c = kit.plain('#2a2c30', 0.4, 0.3);
    Q.add(rb(0.52, 0.25, 0.13, 0.02), c, 0, 0.125, 0);
    for (const s of [-1, 1]) {
      Q.add(cyl(0.085, 0.085, 0.012, 24), steel(kit), s * 0.165, 0.11, 0.066, [PI / 2, 0, 0]);
      Q.add(cyl(0.07, 0.07, 0.016, 24), kit.plain('#101113', 0.9), s * 0.165, 0.11, 0.068, [PI / 2, 0, 0]);
    }
    Q.add(rb(0.14, 0.08, 0.012, 0.004), kit.plain('#7a8086', 0.2, 0.4), 0, 0.1, 0.066);
    Q.add(rb(0.3, 0.022, 0.012, 0.003), glow(kit, '#ff6a3a', 1.6), 0, 0.215, 0.066);
    Q.add(new THREE.TorusGeometry(0.2, 0.012, 7, 24, PI).scale(1, 0.4, 1), steel(kit), 0, 0.25, 0);
    at(g, Q.build('radiocasete'), x, beach(x, z) + 0.2, z, ry);
  };
  bb(2.72, 2.62, 0.5);
  const cam = new Parts();
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * PI * 2 + 0.5;
    cam.add(cyl(0.012, 0.012, 1.26, 8), iron(kit), Math.cos(a) * 0.19, 0.6, Math.sin(a) * 0.19, [Math.sin(a) * -0.31, 0, Math.cos(a) * 0.31]);
  }
  cam.add(rb(0.13, 0.17, 0.34, 0.015), kit.plain('#1e2024', 0.45), 0, 1.3, 0);
  cam.add(cyl(0.05, 0.05, 0.14, 20), kit.plain('#101113', 0.3), 0, 1.31, 0.22, [PI / 2, 0, 0]);
  cam.add(rb(0.035, 0.05, 0.14, 0.01), iron(kit), 0.09, 1.38, -0.12);
  cam.add(new THREE.SphereGeometry(0.009, 8, 6), glow(kit, '#ff2a2a', 4), 0.045, 1.39, 0.172);
  at(g, cam.build('videocamara'), 2.35, beach(2.35, 0.55), 0.55, 0.9);
  shade(g, 2.35, 0.55, 0.5, 0.5, 0, 0.4, beach(2.35, 0.55) + 0.02);
  // Nasas y cabos junto a la puerta
  const cage = (x: number, z: number, y: number) => {
    P.add(rb(0.5, 0.03, 0.36, 0.006), beam, x, y + 0.02, z);
    for (let i = 0; i < 4; i++) P.add(new THREE.TorusGeometry(0.17, 0.012, 6, 16, PI), beam, x - 0.22 + i * 0.147, y + 0.04, z, [0, PI / 2, 0]);
    for (let i = 0; i < 6; i++) {
      const a = (i / 5) * PI;
      P.add(cyl(0.006, 0.006, 0.46, 5), kit.plain('#5a8a7a', 0.9), x, y + 0.04 + Math.sin(a) * 0.17, z + Math.cos(a) * 0.17, [0, 0, PI / 2]);
    }
  };
  cage(-1.2, 2.35, beach(-1.2, 2.35));
  cage(-0.6, 2.55, beach(-0.6, 2.55));
  cage(-0.95, 2.42, beach(-0.95, 2.42) + 0.23);
  P.add(new THREE.TorusGeometry(0.16, 0.03, 8, 26), kit.plain('#c8b890', 0.95), 0.35, beach(0.35, 2.5) + 0.03, 2.5, [PI / 2, 0, 0]);
  P.add(new THREE.TorusGeometry(0.11, 0.03, 8, 26), kit.plain('#c8b890', 0.95), 0.36, beach(0.35, 2.5) + 0.08, 2.5, [PI / 2, 0, 0]);
  const rk = photo(kit, 'rock', '#6a6864', { roughness: 0.7 });
  const r = rng(61);
  for (let i = 0; i < 16; i++) {
    const [x, z] = i < 9 ? [5.1 + r.next() * 1.5, 2.6 + r.next() * 0.9] : [-2.1 + r.next() * 1.2, 3.1 + r.next() * 0.45];
    boulder(P, rk, x, beach(x, z) + 0.06, z, 0.13 + r.next() * 0.22, 800 + i);
  }
  // Guirnaldas de la verbena
  const wire = kit.plain('#141416', 0.8);
  const col = [glow(kit, '#ff5a4a', 2.2), glow(kit, '#ffd34a', 2.2), glow(kit, '#5ad07a', 2), glow(kit, '#5ab0ff', 2.2)];
  const poles: [number, number][] = [[5.35, 3.35], [5.0, -0.1]];
  for (const [x, z] of poles) P.add(cyl(0.025, 0.03, 2.9, 10), beam, x, beach(x, z) + 1.3, z);
  const top = (i: number): [number, number, number] => [poles[i][0], beach(...poles[i]) + 2.7, poles[i][1]];
  festoon(P, wire, col, [1.8, H, 1.76], top(0), 13, 0.14, 0.032);
  festoon(P, wire, col, top(0), top(1), 15, 0.18, 0.032);
  festoon(P, wire, col, top(1), [1.8, H, -1.7], 15, 0.18, 0.032);
  bunting(kit, P, ['#c8213f', '#f2efe6', '#2f6b8a', '#e2b84a'], [1.8, H - 0.1, 1.7], [top(1)[0], top(1)[1] - 0.12, top(1)[2]], 13, 0.16, 0.17);
  h.lights.push(
    bulb('#ffd69a', 10, [0, 1.75, -0.7], 4.4),
    bulb('#ff8a3a', 16, [fx - 0.1, 0.85, fz], 5.4, { around: true, shadow: true }),
    bulb('#ffd08a', 5, [4.4, 1.9, -0.6], 3.4, { around: true }),
    spot('#9ab8ff', 170, [7.4, 5.4, 7.4], [2.2, -0.4, 0.6], 42, 0.8, { around: true }),
  );
  return h.done({ bounds: [X0 - 0.03, X2 + 0.03, Y0 - 0.03, Zb - 0.03, Z2 + 0.03], tape: -1.86, view: { theta: 22, phi: 58, r: 12.8, target: [2.0, 0.1, 0.45], fit: 5.1 }, env: 0.34 });
}

// ——— La carpa de la copa, en Valdevaqueros ———
/** El Estrecho con levante: la duna, el mar turquesa rizado, Marruecos al fondo y las cometas. */
function tarifa(p: Pano) {
  const { c, X, Y, k, r, back, W, H, len } = p;
  skyFill(p, [[3.6, '#3f86c8'], [1.6, '#8cc0e2'], [0.8, '#dcebee']]);
  clouds(p, 12, 1.6, 3.2, '255,255,255', 0.34, 1.7);
  ridge(p, 1.0, 0.24, '#93adc0', 7);
  c.fillStyle = '#1f7f9c';
  c.fillRect(0, Y(0.82), W, H);
  const g = c.createLinearGradient(0, Y(0.82), 0, Y(-0.4));
  g.addColorStop(0, '#1c6f98');
  g.addColorStop(0.5, '#2fa3ae');
  g.addColorStop(1, '#8fd6cc');
  c.fillStyle = g;
  c.fillRect(0, Y(0.82), W, H);
  for (let i = 0; i < 1300; i++) {
    const t = r.next();
    c.fillStyle = `rgba(255,255,255,${0.14 + r.next() * 0.55})`;
    c.fillRect(r.next() * W, Y(0.81 - t * t * 1.1), 4 + t * 26, 1 + t * 2.2);
  }
  // La duna grande, a la izquierda, con pinos
  c.fillStyle = '#ecd9ac';
  c.beginPath();
  c.moveTo(0, H);
  c.lineTo(0, Y(0.5));
  c.bezierCurveTo(X(1.2), Y(1.3), X(back - 1.9), Y(2.2), X(back + 1.4), Y(0.9));
  c.quadraticCurveTo(X(back + 2.6), Y(0.55), X(back + 3.6), Y(0.4));
  c.lineTo(X(back + 3.6), H);
  c.fill();
  c.strokeStyle = 'rgba(180,150,96,0.35)';
  c.lineWidth = 2;
  for (let i = 0; i < 46; i++) {
    const s = r.next() * (back + 1);
    const y = 0.3 + r.next() * 1.1;
    c.beginPath();
    c.moveTo(X(s), Y(y));
    c.quadraticCurveTo(X(s + 0.3), Y(y + 0.05), X(s + 0.6), Y(y - 0.02));
    c.stroke();
  }
  trees(p, back - 2.6, back - 1.1, 1.45, 0.3, '#3f6a44', 14);
  // Las cometas: arcos de colores con sus líneas hasta el rider
  const kites = ['#f05a28', '#e8c23a', '#d8345a', '#5a3aa8', '#2fb06a', '#ffffff', '#1c4f9c'];
  for (let i = 0; i < 26; i++) {
    const s = back + 1.2 + r.next() * (len - back - 1.8);
    const y = 1.35 + r.next() * 1.8;
    const R = k * (0.1 + r.next() * 0.13);
    const a = (r.next() - 0.5) * 1.2;
    const x = X(s);
    const wx = x + (r.next() - 0.3) * k * 0.5;
    const wy = Y(0.62 - r.next() * 0.3);
    c.strokeStyle = 'rgba(60,70,90,0.35)';
    c.lineWidth = 1;
    c.beginPath();
    c.moveTo(x - R * 0.8, Y(y));
    c.lineTo(wx, wy);
    c.lineTo(x + R * 0.8, Y(y));
    c.stroke();
    c.fillStyle = '#22303c';
    c.fillRect(wx - 1.5, wy - 7, 3, 9);
    c.fillStyle = 'rgba(255,255,255,0.9)';
    c.fillRect(wx, wy + 2, 16, 2);
    c.save();
    c.translate(x, Y(y));
    c.rotate(a);
    c.fillStyle = kites[i % 7];
    c.beginPath();
    c.arc(0, 0, R, PI * 1.08, PI * 1.92);
    c.quadraticCurveTo(0, -R * 0.95, -R * 0.97, -R * 0.24);
    c.fill();
    c.fillStyle = kites[(i + 3) % 7];
    c.beginPath();
    c.arc(0, 0, R, PI * 1.4, PI * 1.6);
    c.lineTo(R * 0.24, -R * 0.62);
    c.lineTo(-R * 0.24, -R * 0.62);
    c.fill();
    c.restore();
  }
}
/** Cometa inflable de kite: arco con su borde de ataque hinchado y sus costillas. */
function kite(kit: Kit, span: number, a: string, b: string) {
  const P = new Parts();
  const N = 26;
  const at3 = (t: number, u: number): [number, number, number] => {
    const an = (t - 0.5) * 2.3;
    const chord = 0.62 * Math.cos((t - 0.5) * 2.2) ** 0.6 + 0.06;
    const sweep = 0.4 * (2 * t - 1) ** 2;
    const y = Math.cos(an) * span * 0.5 - Math.cos(1.15) * span * 0.5 + 0.12 * Math.sin(u * PI) * 0.8;
    return [Math.sin(an) * span * 0.5, y, -chord * 0.5 + u * chord - sweep * -1 * (1 - u * 0.4)];
  };
  for (const [m, i0, i1] of [[a, 0, 8], [b, 8, 18], [a, 18, N]] as const) {
    const pos: number[] = [];
    const uv: number[] = [];
    const idx: number[] = [];
    for (let i = i0; i <= i1; i++)
      for (let j = 0; j <= 6; j++) {
        pos.push(...at3(i / N, j / 6));
        uv.push(i / N, j / 6);
      }
    for (let i = 0; i < i1 - i0; i++)
      for (let j = 0; j < 6; j++) {
        const q = i * 7 + j;
        idx.push(q, q + 1, q + 7, q + 1, q + 8, q + 7);
      }
    const q = new THREE.BufferGeometry();
    q.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    q.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    q.setIndex(idx);
    q.computeVertexNormals();
    P.add(q, both(kit, `vela:${m}`, { color: m, roughness: 0.6 }));
  }
  const lead = new THREE.CatmullRomCurve3(Array.from({ length: 19 }, (_, i) => new THREE.Vector3(...at3(i / 18, 1))));
  P.add(new THREE.TubeGeometry(lead, 44, 0.055, 10), kit.plain('#1e2a36', 0.6));
  for (const t of [0.2, 0.35, 0.5, 0.65, 0.8]) {
    const c = new THREE.CatmullRomCurve3(Array.from({ length: 6 }, (_, i) => new THREE.Vector3(...at3(t, i / 5))));
    P.add(new THREE.TubeGeometry(c, 10, 0.026, 7), kit.plain('#f4f4f0', 0.6));
  }
  return P.build('cometa');
}
/** Tabla de kite, con sus agarres y sus quillas. */
function board(kit: Kit, P: Parts, x: number, y: number, z: number, rot: [number, number, number], a: string, b: string) {
  const L = 1.36;
  const e = new THREE.Euler(...rot);
  const put = (g: THREE.BufferGeometry, m: THREE.Material, dx: number, dy: number, dz: number) => {
    const v = new THREE.Vector3(dx, dy, dz).applyEuler(e);
    P.add(g, m, x + v.x, y + v.y, z + v.z, rot);
  };
  put(rb(0.4, L, 0.022, 0.011, 3), kit.plain(a, 0.25), 0, 0, 0);
  put(rb(0.3, L * 0.45, 0.026, 0.01, 3), kit.plain(b, 0.25), 0, 0, 0);
  for (const s of [-1, 1]) {
    put(rb(0.24, 0.1, 0.05, 0.02, 3), kit.plain('#17181a', 0.8), 0, s * 0.24, 0.04);
    for (const q of [-1, 1]) put(rb(0.05, 0.05, 0.05, 0.006), kit.plain('#17181a', 0.5), q * 0.15, s * (L / 2 - 0.05), -0.03);
  }
}
const canvasM = (kit: Kit, c: string) => {
  const m = kit.mat(`sh:lona:${c}`, () => {
    const map = canvasTex(256, 256, (q) => {
      q.fillStyle = '#f0f0f0';
      q.fillRect(0, 0, 256, 256);
      const r = rng(6);
      for (let i = 0; i < 40; i++) {
        const v = r.next() > 0.5 ? '255,255,255' : '160,166,172';
        const x = r.next() * 256;
        const g = q.createLinearGradient(x - 24, 0, x + 24, 0);
        g.addColorStop(0, `rgba(${v},0)`);
        g.addColorStop(0.5, `rgba(${v},${0.06 + r.next() * 0.1})`);
        g.addColorStop(1, `rgba(${v},0)`);
        q.fillStyle = g;
        q.fillRect(x - 24, 0, 48, 256);
      }
    });
    map.wrapS = map.wrapT = THREE.RepeatWrapping;
    const t = new THREE.MeshStandardMaterial({ map, color: c, roughness: 0.9, side: THREE.DoubleSide });
    t.userData.tile = 1.4;
    return t;
  });
  return m;
};
function tent(ctx: PlaceCtx): PlaceOut {
  const { kit } = ctx;
  const Y0 = -0.5;
  const X0 = -2.6;
  const X2 = 7.0;
  const Z2 = 3.9;
  const Zb = -2.45;
  const h = yard(ctx, { plateY: 1.5, sky: { box: [X0, X2, Zb, Z2], y0: Y0, y1: 3.8, draw: tarifa, zenith: '#3f86c8', seed: 23, glow: 0.85 } });
  const { P, S, g } = h;
  const al = kit.plain('#d2d6d8', 0.3, 0.85);
  const white = canvasM(kit, '#f6f4ec');
  const blue = canvasM(kit, '#2f7fa8');
  const H = 2.1;
  const wall = (len: number, amp: number) => {
    const q = new THREE.PlaneGeometry(len, H, Math.round(len / 0.06), 10);
    const p = q.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const t = 0.5 - p.getY(i) / H;
      p.setZ(i, -amp * (0.5 + 0.5 * Math.sin(p.getX(i) * 7 + t * 1.5)) * (0.3 + t));
    }
    q.computeVertexNormals();
    return q;
  };
  // Paredes de lona ondulada, con su banda azul, y la estructura
  S.add(wall(3.56, 0.05), white, 0, H / 2, ZI - 0.005);
  S.add(wall(3.56, 0.05), white, ZI - 0.005, H / 2, 0, [0, PI / 2, 0]);
  S.add(rb(3.56, 0.3, 0.02, 0.004), blue, 0, 0.15, ZI + 0.0);
  S.add(rb(0.02, 0.3, 3.56, 0.004), blue, ZI, 0.15, 0);
  const post = (A: Parts, x: number, z: number) => {
    A.add(rb(0.05, H + 0.02, 0.05, 0.006), al, x, H / 2, z);
    A.add(rb(0.16, 0.015, 0.16, 0.004), al, x, 0.01, z);
  };
  post(S, -1.76, -1.76);
  post(S, 1.78, -1.76);
  post(S, -1.76, 1.78);
  post(P, 1.78, 1.78);
  S.add(rb(3.56, 0.045, 0.045, 0.006), al, 0, H, -1.76);
  S.add(rb(0.045, 0.045, 3.56, 0.006), al, -1.76, H, 0);
  P.add(rb(3.56, 0.045, 0.045, 0.006), al, 0, H, 1.78);
  P.add(rb(0.045, 0.045, 3.56, 0.006), al, 1.78, H, 0);
  // La cubierta a cuatro aguas: el fondo y la izquierda; el resto, cortado
  const apex = new THREE.Vector3(0, H + 0.85, 0);
  for (const [x, z] of [[-1.76, -1.76], [1.78, -1.76], [-1.76, 1.78], [1.78, 1.78]]) P.add(new THREE.TubeGeometry(new THREE.LineCurve3(new THREE.Vector3(x, H, z), apex), 2, 0.018, 8), al);
  const flap = (ax: number, az: number, bx0: number, bz: number, m: THREE.Material) => {
    const f = 0.42;
    const pt = (x: number, z: number, t: number, sag: number) => [x + (apex.x - x) * t, H + 0.03 + (apex.y - H) * t - sag, z + (apex.z - z) * t];
    const pos: number[] = [];
    const uv: number[] = [];
    const n = 14;
    for (let i = 0; i < n; i++)
      for (let j = 0; j < 4; j++) {
        const c = (a: number, t: number) => {
          const u = a / n;
          return pt(ax + (bx0 - ax) * u, az + (bz - az) * u, (t / 4) * f, 0.1 * Math.sin(u * PI) * (t / 4));
        };
        const [p0, p1, p2, p3] = [c(i, j), c(i + 1, j), c(i + 1, j + 1), c(i, j + 1)];
        pos.push(...p0, ...p1, ...p2, ...p0, ...p2, ...p3);
        for (let q = 0; q < 6; q++) uv.push(0, 0);
      }
    const q = new THREE.BufferGeometry();
    q.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    q.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    q.computeVertexNormals();
    P.add(q, m);
  };
  flap(-1.8, -1.8, 1.82, -1.8, blue);
  flap(-1.8, 1.82, -1.8, -1.8, white);
  // Faldón con el nombre de la copa (por delante del travesaño del fondo)
  at(g, sign(1.9, 0.3, '#f05a28', '#ffffff', [['COPA DE LEVANTE · TARIFA', 0.56, 52]], '#f05a28'), 0.75, H - 0.1, ZI + 0.05);
  // Arena, orilla y mar
  const shoreX = (z: number) => 5.3 + 0.3 * Math.sin(z * 0.9 + 1);
  const dune = (x: number, z: number) => {
    const inside = x < 1.85 && z < 1.85;
    if (inside) return -0.008;
    const d = Math.min(1, Math.max(0, Math.max(x - 1.85, z - 1.85)) / 0.8);
    const s = d * (0.05 * Math.sin(x * 1.5 + z * 0.8) + 0.012 * Math.sin(x * 9 + z * 5 + Math.sin(z * 2) * 1.2) + 0.09 * Math.max(0, z - 2.6));
    const k = Math.max(0, x - shoreX(z) + 0.9);
    return Math.max(Y0 + 0.03, s - 0.16 * k - 0.05 * k * k);
  };
  const sd = h.floor(sand(kit, '#ecd6a4'));
  P.add(ground(1.8, X2, Zb, Z2, 0.1, dune), sd, (1.8 + X2) / 2, 0, (Zb + Z2) / 2);
  P.add(ground(X0, 1.8, 1.8, Z2, 0.1, dune), sd, (X0 + 1.8) / 2, 0, (1.8 + Z2) / 2);
  P.add(ground(X0, 1.8, Zb, -1.8, 0.2, () => -0.008), sd, (X0 + 1.8) / 2, 0, (Zb - 1.8) / 2);
  P.add(ground(X0, -1.8, -1.8, 1.8, 0.2, () => -0.008), sd, (X0 - 1.8) / 2, 0, 0);
  const sea = (x: number, z: number) => -0.2 + 0.025 * Math.sin(x * 4 + z * 1.3) + 0.02 * Math.sin(z * 3.4 - x * 2);
  P.add(skirt(X0, X2, Zb, Z2, Y0 - 0.02, (x, z) => Math.max(dune(x, z), x > shoreX(z) ? sea(x, z) : -9)), both(kit, 'corte-playa', { color: '#c8ac78', roughness: 1 }));
  P.add(ground(5.0, X2, Zb, Z2, 0.1, sea), water(kit, 'turquesa', '#1f7f94', '#a8dcd8', 60), (5.0 + X2) / 2, 0, (Zb + Z2) / 2);
  const edge = (dx: number) => Array.from({ length: 26 }, (_, i) => {
    const z = Zb + 0.05 + (i / 25) * (Z2 - Zb - 0.1);
    let x = 3.4;
    while (x < X2 && dune(x, z) > sea(x, z)) x += 0.02;
    x = Math.min(X2 - 0.1, x + dx + (dx ? 0.08 * Math.sin(i * 1.3) : 0));
    return new THREE.Vector3(x, sea(x, z) + 0.024, z);
  });
  surf(kit, P, edge(0), 0.36, 2);
  surf(kit, P, edge(0.62), 0.22, 5);
  // Material de la copa: cometas, tablas, manga de viento, bandera y cabo de boyas
  const k1 = at(g, kite(kit, 2.0, '#f05a28', '#ffffff'), 2.75, 0.07, 2.75, 0.2);
  k1.rotation.x = 0.12;
  shade(g, 2.75, 2.7, 2.1, 0.9, 0.2, 0.4, 0.08);
  const k2 = at(g, kite(kit, 1.9, '#2f6f8f', '#e8c23a'), 3.35, 0.03, -1.35, -0.12);
  k2.rotation.x = 0.1;
  shade(g, 3.35, -1.35, 2.0, 0.8, -0.12, 0.4, 0.05);
  const [bx0, bz] = [2.55, 0.55];
  P.add(rb(0.05, 0.75, 1.5, 0.01), kit.wood(), bx0 + 0.18, 0.37, bz, [0, 0, 0.0]);
  for (const s of [-1, 1]) P.add(rb(0.5, 0.05, 0.05, 0.008), kit.wood(), bx0 + 0.15, 0.03, bz + s * 0.66);
  [['#f05a28', '#ffffff'], ['#1c4f9c', '#e8c23a'], ['#ffffff', '#d8345a'], ['#2fb06a', '#17181a']].forEach(([a, b], i) => board(kit, P, bx0 + 0.02, 0.7, bz - 0.54 + i * 0.37, [0, PI / 2, 0.16], a, b));
  shade(g, bx0 + 0.1, bz, 0.6, 1.6);
  const mast = (x: number, z: number, hh: number) => P.add(cyl(0.02, 0.028, hh, 12), al, x, dune(x, z) + hh / 2, z);
  mast(4.75, 0.6, 3.0);
  // La manga, tiesa por el levante
  for (let i = 0; i < 5; i++) P.add(new THREE.CylinderGeometry(0.15 - i * 0.022 - 0.022, 0.15 - i * 0.022, 0.23, 20, 1, true), both(kit, `manga${i % 2}`, { color: i % 2 ? '#ffffff' : '#f05a28' }), 4.75 - 0.18 - i * 0.225, 2.88 - i * i * 0.008, 0.6, [0, 0, PI / 2 + 0.05 + i * 0.02]);
  const flag = (x: number, z: number, c1: string, c2: string) => {
    mast(x, z, 2.3);
    const q = new THREE.PlaneGeometry(0.42, 1.55, 6, 14);
    const p = q.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const t = p.getY(i) / 1.55 + 0.5;
      const u = (0.21 - p.getX(i)) / 0.42;
      p.setXYZ(i, p.getX(i) + (t > 0.85 ? -(t - 0.85) * 0.3 * u : 0) - 0.21, p.getY(i), 0.05 * Math.sin(u * 4 + t * 5) * u);
    }
    q.computeVertexNormals();
    P.add(q, both(kit, `bandera:${c1}`, { color: c1 }), x, dune(x, z) + 1.48, z);
    P.add(new THREE.PlaneGeometry(0.3, 0.5), both(kit, `bandera:${c2}`, { color: c2 }), x - 0.23, dune(x, z) + 1.7, z + 0.05);
  };
  flag(2.3, -2.0, '#2f6f8f', '#ffffff');
  flag(-1.95, 2.75, '#f05a28', '#ffffff');
  // Cabo de boyas naranjas, adujado y hacia el agua
  const rope = new THREE.CatmullRomCurve3([[2.4, 1.75], [3.0, 1.55], [3.7, 1.35], [4.4, 1.6], [5.1, 1.35], [5.9, 1.55], [6.6, 1.2]].map(([x, z]) => new THREE.Vector3(x, Math.max(dune(x, z), x > 5.6 ? sea(x, z) : -9) + 0.03, z)));
  P.add(new THREE.TubeGeometry(rope, 70, 0.013, 7), kit.plain('#f0d27a', 0.9));
  for (let i = 0; i < 9; i++) {
    const v = rope.getPointAt((i + 0.5) / 9);
    P.add(new THREE.SphereGeometry(0.085, 18, 12).scale(1.25, 1, 1), kit.plain('#f0641e', 0.4), v.x, v.y + 0.045, v.z);
  }
  // La nevera, la sombrilla y las toallas del público
  const [ux, uz] = [4.35, 3.0];
  P.add(cyl(0.018, 0.018, 1.7, 10), kit.plain('#f4f4f0', 0.5), ux, 0.8, uz, [0.08, 0, 0.06]);
  for (let i = 0; i < 10; i++) P.add(new THREE.ConeGeometry(0.72, 0.3, 3, 1, true, (i / 10) * PI * 2, PI / 5), both(kit, `sombrilla${i % 2}`, { color: i % 2 ? '#f6f4ec' : '#c8402c' }), ux - 0.05, 1.62, uz + 0.06, [0.08, 0, 0.06]);
  shade(g, ux - 0.1, uz - 0.05, 1.4, 1.2, 0, 0.45, 0.05);
  P.add(rb(0.55, 0.02, 1.1, 0.008), kit.fabric('#e8c23a', 1), 4.05, dune(4.05, 3.1) + 0.03, 3.1, [0, 0.1, 0]);
  P.add(rb(0.44, 0.28, 0.28, 0.03), kit.plain('#2f6f8f', 0.45), 0.7, dune(0.7, 2.6) + 0.14, 2.6, [0, 0.3, 0]);
  P.add(rb(0.46, 0.07, 0.3, 0.02), kit.plain('#f4f4f0', 0.45), 0.7, dune(0.7, 2.6) + 0.31, 2.6, [0, 0.3, 0]);
  // Rocas de Punta Paloma
  const rk = photo(kit, 'rock', '#c8b498');
  const r = rng(91);
  for (let i = 0; i < 13; i++) {
    const x = 4.6 + r.next() * 1.9;
    const z = -2.05 + r.next() * 0.9;
    boulder(P, rk, x, Math.max(dune(x, z), -0.25) + 0.08, z, 0.14 + r.next() * 0.3, 900 + i);
  }
  bunting(kit, P, ['#f05a28', '#ffffff', '#2f6f8f', '#e8c23a'], [1.78, H, 1.78], [4.75, 2.5, 0.6], 14, 0.18, 0.18);
  h.lights.push(
    spot('#fff6e0', 130, [6.5, 7.0, 6.0], [3.4, 0, 0.8], 42, 0.7, { around: true, shadow: true }),
    bulb('#ffffff', 2.5, [0, 1.9, 0.6], 4.5),
  );
  return h.done({
    bounds: [X0 - 0.03, X2 + 0.03, Y0 - 0.03, Zb - 0.03, Z2 + 0.03],
    tape: -1.86,
    lamp: spot('#fff4dc', 150, [2.9, 6.4, 5.0], [0.9, 0, 0], 48, 0.7, { shadow: true }),
    view: { theta: 23, phi: 59, r: 12.8, target: [2.05, 0.15, 0.45], fit: 5.1 },
    env: 0.5,
  });
}

const MAKE: Record<string, (c: PlaceCtx) => PlaceOut> = { lantern, boathouse, tent };

export const maker: PlaceMaker = {
  era: { lantern: 'modern', boathouse: '80s', tent: 'modern' },
  tex: ['oldplanks', 'rock', 'rock-n', 'sand', 'rooftile'],
  floor: (c) => (c.v === 'lantern' ? { key: 'linoleum', color: '#8c9698', rough: 0.6 } : c.v === 'boathouse' ? { key: 'oldplanks' as unknown as TexKey, color: '#a8977e', rough: 0.9 } : { key: 'sand' as unknown as TexKey, color: '#ecd6a4', rough: 1 }),
  make: (c) => (MAKE[c.v] ?? tent)(c),
  prop(c, p) {
    const { kit, v } = c;
    const P = new Parts();
    const St = steel(kit);
    if (p.p === 'table') {
      if (v === 'lantern') {
        // Banco de trabajo del torrero: engranaje de repuesto, llave inglesa y su cajón
        const m = kit.plain('#2f4f46', 0.45, 0.3);
        P.add(rb(p.w, 0.045, p.d - 0.1, 0.008), old(kit, '#9a7a58'), 0, 0.8, 0);
        for (const s of [-1, 1]) for (const z of [-1, 1]) P.add(rb(0.05, 0.78, 0.05, 0.006), m, s * (p.w / 2 - 0.06), 0.39, z * (p.d / 2 - 0.11));
        P.add(rb(p.w - 0.1, 0.025, p.d - 0.2, 0.004), m, 0, 0.22, 0);
        P.add(rb(0.4, 0.12, 0.05, 0.008), m, -0.36, 0.71, p.d / 2 - 0.07);
        P.add(gear(0.15, 22, 0.035, 5), kit.plain('#c39a48', 0.28, 1), 0.3, 0.845, -0.02, [PI / 2, 0, 0]);
        P.add(rb(0.34, 0.016, 0.036, 0.006), St, -0.22, 0.835, 0.12, [0, 0.35, 0]);
        P.add(new THREE.TorusGeometry(0.036, 0.013, 8, 20, PI * 1.55), St, -0.04, 0.836, 0.055, [PI / 2, 0, 0.6]);
        P.add(cyl(0.05, 0.05, 0.12, 18), kit.plain('#a83228', 0.4, 0.3), -0.5, 0.88, -0.14);
        P.add(cyl(0.004, 0.012, 0.13, 8), St, -0.46, 0.98, -0.14, [0, 0, -0.5]);
        P.add(rb(0.24, 0.015, 0.32, 0.004), kit.fabric('#1c2c4c', 1), 0.02, 0.83, -0.12, [0, 0.4, 0]);
        P.add(rb(0.3, 0.02, 0.22, 0.004), kit.leather('#3a2a20'), -0.28, 0.835, -0.14, [0, -0.12, 0]);
        P.add(rb(0.44, 0.24, 0.26, 0.015), kit.plain('#a83228', 0.45, 0.3), 0.25, 0.355, 0);
        P.add(new THREE.TorusGeometry(0.08, 0.01, 6, 18, PI), iron(kit), 0.25, 0.475, 0);
        return { g: P.build('banco-faro'), shadows: under(p.w, p.d - 0.1, 0.5) };
      }
      if (v === 'boathouse') {
        const w = old(kit, '#9a7a58');
        P.add(rb(p.w, 0.05, p.d - 0.06, 0.008), w, 0, 0.76, 0);
        for (const s of [-1, 1]) for (const z of [-1, 1]) P.add(rb(0.08, 0.74, 0.08, 0.01), w, s * (p.w / 2 - 0.08), 0.37, z * (p.d / 2 - 0.1), undefined, true);
        P.add(rb(p.w - 0.2, 0.08, 0.04, 0.008), w, 0, 0.66, p.d / 2 - 0.08);
        // Farol, cinta de vídeo, casetes, latas y un cabo
        P.add(cyl(0.07, 0.08, 0.05, 20), iron(kit), -0.42, 0.81, -0.12);
        P.add(cyl(0.05, 0.06, 0.15, 18), glow(kit, '#ffcf7a', 2.2), -0.42, 0.91, -0.12);
        P.add(cyl(0.025, 0.065, 0.06, 18), iron(kit), -0.42, 1.01, -0.12);
        P.add(new THREE.TorusGeometry(0.075, 0.005, 6, 22), iron(kit), -0.42, 1.0, -0.12);
        for (let i = 0; i < 3; i++) {
          P.add(rb(0.19, 0.026, 0.105, 0.004), kit.plain('#17181a', 0.5), 0.05 + i * 0.012, 0.8 + i * 0.027, 0.1, [0, 0.2 + i * 0.13, 0]);
          P.add(rb(0.12, 0.003, 0.06, 0.001), kit.plain('#f2efe6', 0.8), 0.05 + i * 0.012, 0.815 + i * 0.027, 0.1, [0, 0.2 + i * 0.13, 0]);
        }
        for (const [x, z, q] of [[0.36, -0.1, '#c8213f'], [0.45, 0.02, '#e2b84a'], [-0.18, -0.2, '#2f7a4a']] as const) P.add(cyl(0.033, 0.033, 0.12, 18), kit.plain(q, 0.25, 0.6), x, 0.845, z);
        P.add(new THREE.TorusGeometry(0.1, 0.022, 8, 24), kit.plain('#c8b890', 0.95), 0.44, 0.81, 0.24, [PI / 2, 0, 0]);
        P.add(cyl(0.16, 0.16, 0.04, 22), w, -0.15, 0.44, p.d / 2 + 0.2);
        for (let i = 0; i < 4; i++) P.add(cyl(0.015, 0.018, 0.44, 8), w, -0.15 + Math.cos(i * 1.57 + 0.8) * 0.12, 0.21, p.d / 2 + 0.2 + Math.sin(i * 1.57 + 0.8) * 0.12);
        return { g: P.build('mesa-cobertizo'), shadows: [...under(p.w, p.d, 0.45), { x: -0.15, z: p.d / 2 + 0.2, w: 0.34, d: 0.34, a: 0.5, blur: 0.06, round: true }] };
      }
      // Mesa plegable de reparaciones: resina epoxi, lijas, una quilla y el portátil del jurado
      P.add(rb(p.w, 0.04, p.d - 0.12, 0.012), kit.plain('#eceae2', 0.5), 0, 0.73, 0);
      for (const s of [-1, 1]) {
        for (const z of [-1, 1]) P.add(cyl(0.014, 0.014, 0.72, 10), kit.plain('#5a5e62', 0.5, 0.6), s * (p.w / 2 - 0.12), 0.36, z * (p.d / 2 - 0.16));
        P.add(cyl(0.012, 0.012, p.d - 0.32, 8), kit.plain('#5a5e62', 0.5, 0.6), s * (p.w / 2 - 0.12), 0.16, 0, [PI / 2, 0, 0]);
      }
      board(kit, P, -0.05, 0.775, 0.08, [-PI / 2, 0, PI / 2 + 0.1], '#e8c23a', '#1c4f9c');
      for (const [x, q, hh] of [[-0.46, '#f4f4f0', 0.2], [-0.33, '#e8d8a0', 0.15]] as const) {
        P.add(cyl(0.05, 0.05, hh, 20), kit.plain(q, 0.4), x, 0.75 + hh / 2, -0.24);
        P.add(cyl(0.025, 0.04, 0.05, 16), kit.plain('#d8345a', 0.5), x, 0.77 + hh, -0.24);
      }
      P.add(rb(0.3, 0.014, 0.21, 0.005), kit.plain('#5a5e62', 0.4, 0.6), 0.4, 0.757, -0.18);
      P.add(rb(0.3, 0.2, 0.01, 0.005), kit.plain('#5a5e62', 0.4, 0.6), 0.4, 0.855, -0.3, [-0.25, 0, 0]);
      P.add(rb(0.27, 0.17, 0.004, 0.002), glow(kit, '#bfe4ff', 0.9), 0.4, 0.856, -0.292, [-0.25, 0, 0]);
      P.add(cyl(0.05, 0.05, 0.05, 20), kit.plain('#e8c23a', 0.6), 0.02, 0.775, -0.26, [PI / 2, 0, 0]);
      // Silla plegable
      const bl = kit.plain('#2f6f8f', 0.7);
      P.add(rb(0.42, 0.025, 0.36, 0.01), bl, 0.2, 0.43, p.d / 2 + 0.2);
      P.add(rb(0.42, 0.24, 0.02, 0.01), bl, 0.2, 0.75, p.d / 2 + 0.4, [0.15, 0, 0]);
      for (const s of [-1, 1]) for (const q of [-1, 1]) P.add(cyl(0.011, 0.011, q > 0 ? 0.95 : 0.52, 8), St, 0.2 + s * 0.21, q > 0 ? 0.44 : 0.22, p.d / 2 + 0.24, [q * 0.36, 0, 0]);
      return { g: P.build('mesa-plegable'), shadows: [...under(p.w, p.d - 0.1, 0.4), { x: 0.2, z: p.d / 2 + 0.22, w: 0.42, d: 0.4, a: 0.45, blur: 0.08 }] };
    }
    if (p.p === 'shelf') {
      const w = v === 'tent' ? St : old(kit, '#8a7258');
      const ys = [0.14, 0.62, 1.1, 1.56];
      if (v === 'tent') for (const s of [-1, 1]) for (const z of [-1, 1]) P.add(cyl(0.014, 0.014, 1.75, 10), w, s * (p.w / 2 - 0.02), 0.875, z * (p.d / 2 - 0.02));
      else for (const s of [-1, 1]) P.add(rb(0.045, 1.7, p.d - 0.03, 0.006), w, s * (p.w / 2 - 0.025), 0.85, 0, undefined, true);
      for (const y of ys) P.add(rb(p.w, 0.03, p.d, 0.005), w, 0, y, 0);
      const r = rng(12);
      ys.forEach((y0, j) => {
        const y = y0 + 0.016;
        if (v === 'tent') {
          if (j === 0) {
            // Bolsas de cometa
            for (const s of [-1, 1]) P.add(rb(0.44, 0.24, 0.3, 0.09, 3), kit.fabric(s > 0 ? '#f05a28' : '#17263a', 0.95), s * 0.24, y + 0.12, 0);
          } else if (j === 1) {
            for (let i = 0; i < 3; i++) {
              P.add(cyl(0.018, 0.018, 0.42, 10), kit.plain('#17181a', 0.4), -0.28 + i * 0.28, y + 0.05 + i * 0.01, 0.02, [0, 0.2, PI / 2]);
              P.add(new THREE.TorusGeometry(0.075, 0.018, 8, 22), kit.plain(['#d8345a', '#f0d27a', '#2f8fa8'][i], 0.7), -0.28 + i * 0.28, y + 0.09, 0.09, [0.4, 0, 0]);
            }
          } else if (j === 2) {
            // Cascos y chalecos
            for (let i = 0; i < 3; i++) P.add(new THREE.SphereGeometry(0.115, 22, 14, 0, PI * 2, 0, PI * 0.62).scale(1, 1, 1.15), both(kit, `casco-kite:${i}`, { color: ['#ffffff', '#f05a28', '#1c4f9c'][i], roughness: 0.3 }), -0.3 + i * 0.29, y + 0.05, 0);
          } else for (let i = 0; i < 4; i++) P.add(rb(0.22, 0.05 + r.next() * 0.03, 0.26, 0.02, 3), kit.fabric(['#2f8fa8', '#e8c23a', '#f4f4f0', '#d8345a'][i], 0.95), -0.36 + (i % 2) * 0.27, y + 0.03 + Math.floor(i / 2) * 0.07, 0);
          return;
        }
        for (let i = 0; i < 4; i++) {
          const x = -0.35 + i * 0.235;
          const q = (i + j * 2) % 5;
          if (q === 0) {
            P.add(cyl(0.075, 0.075, 0.16, 20), kit.plain(['#a83228', '#2f5f8a', '#d8cba8'][(i + j) % 3], 0.4, 0.2), x, y + 0.08, 0);
            P.add(cyl(0.078, 0.078, 0.012, 20), St, x, y + 0.16, 0);
          } else if (q === 1) for (let a = 0; a < 3; a++) P.add(new THREE.TorusGeometry(0.075, 0.018, 7, 20), kit.plain('#c8b890', 0.95), x, y + 0.02 + a * 0.032, 0, [PI / 2, 0, 0]);
          else if (q === 2) P.add(new THREE.SphereGeometry(0.095, 18, 12), kit.plain('#e0632a', 0.45), x, y + 0.095, 0);
          else if (q === 3) P.add(rb(0.2, 0.13, 0.24, 0.008), kit.wood(), x, y + 0.065, 0);
          else {
            P.add(cyl(0.032, 0.036, 0.2, 14), kit.plain('#23402a', 0.12), x - 0.04, y + 0.1, 0);
            P.add(cyl(0.032, 0.036, 0.2, 14), kit.plain('#6a4a1c', 0.12), x + 0.05, y + 0.1, 0.04);
          }
        }
      });
      return { g: P.build('estante-playa'), shadows: under(p.w, p.d), tall: 1.75 };
    }
    if (p.p === 'crate') {
      if (v === 'lantern') {
        // Cajón de baterías con su asa
        const m = kit.plain('#5a6a6a', 0.5, 0.4);
        P.add(rb(0.62, 0.42, 0.5, 0.015), m, 0, 0.23, 0);
        P.add(rb(0.65, 0.05, 0.53, 0.012), kit.plain('#e8c23a', 0.5), 0, 0.46, 0);
        for (const s of [-1, 1]) P.add(new THREE.TorusGeometry(0.06, 0.01, 7, 18, PI), iron(kit), s * 0.32, 0.28, 0, [0, PI / 2, s * -0.5]);
        for (const x of [-0.16, 0.16]) P.add(rb(0.05, 0.08, 0.02, 0.004), St, x, 0.42, 0.262);
        P.add(new THREE.TorusGeometry(0.13, 0.02, 8, 26), kit.plain('#17181a', 0.7), 0.05, 0.51, 0.02, [PI / 2, 0, 0]);
        P.add(new THREE.TorusGeometry(0.1, 0.02, 8, 26), kit.plain('#17181a', 0.7), 0.06, 0.545, 0.03, [PI / 2, 0, 0]);
        return { g: P.build('baterias'), shadows: under(0.64, 0.52) };
      }
      const box = (y: number, a: string, ry: number) => {
        const m = kit.plain(a, 0.6);
        const R = (dx: number, dz: number): [number, number] => [Math.cos(ry) * dx + Math.sin(ry) * dz, -Math.sin(ry) * dx + Math.cos(ry) * dz];
        P.add(rb(0.56, 0.03, 0.4, 0.008), m, 0, y + 0.03, 0, [0, ry, 0]);
        for (const s of [-1, 1]) {
          for (const dy of [0.07, 0.16, 0.25]) {
            const [x, z] = R(0, s * 0.19);
            P.add(rb(0.56, 0.055, 0.02, 0.006), m, x, y + dy, z, [0, ry, 0]);
            const [x2, z2] = R(s * 0.27, 0);
            P.add(rb(0.02, 0.055, 0.4, 0.006), m, x2, y + dy, z2, [0, ry, 0]);
          }
          for (const q of [-1, 1]) {
            const [x, z] = R(s * 0.26, q * 0.18);
            P.add(rb(0.04, 0.27, 0.04, 0.008), m, x, y + 0.14, z, [0, ry, 0]);
          }
        }
      };
      if (v === 'tent') {
        box(0, '#1c4f9c', 0.05);
        box(0.28, '#f05a28', -0.12);
        const r = rng(7);
        for (let i = 0; i < 9; i++) P.add(cyl(0.05, 0.05, 0.3, 12), kit.fabric(['#ffffff', '#e8c23a', '#d8345a', '#2fb06a'][i % 4], 0.9), -0.16 + (i % 3) * 0.16, 0.42 + Math.floor(i / 3) * 0.08, (r.next() - 0.5) * 0.06, [PI / 2, 0, r.next() * 0.4]);
      } else {
        // Cajas de pescado con la red encima
        box(0, '#2f6b8a', 0.06);
        box(0.28, '#d8d2c0', -0.1);
        const r = rng(9);
        for (let i = 0; i < 16; i++) P.add(new THREE.TorusGeometry(0.06 + r.next() * 0.08, 0.013, 6, 16), kit.plain(i % 3 ? '#4a7a6a' : '#5a8a7a', 0.95), (r.next() - 0.5) * 0.3, 0.44 + r.next() * 0.12, (r.next() - 0.5) * 0.18, [PI / 2 + (r.next() - 0.5), r.next(), 0]);
        for (let i = 0; i < 4; i++) P.add(new THREE.SphereGeometry(0.032, 12, 9), kit.plain('#e0632a', 0.5), -0.18 + i * 0.12, 0.57, 0.06 - (i % 2) * 0.1);
      }
      return { g: P.build('cajas-playa'), shadows: under(0.6, 0.44) };
    }
    return null;
  },
};
