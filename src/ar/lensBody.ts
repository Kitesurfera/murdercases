// El cuerpo en la lente RA (fase 37C): la víctima de verdad (la misma figura que en la maqueta), tapada con una
// sábana que cae sobre ella y se queda lisa en el suelo, y la sangre que sale por debajo según el método.
// Los pies asoman por el extremo de la sábana y, si tiene los brazos abiertos, una mano por el costado.
// Todo en el marco de la figura: y hacia arriba, la cabeza hacia la x negativa.
import * as THREE from 'three';
import { rng } from '../game/rng';
import type { Bleed } from './era';
import { FEET_X, HEAD_X, buildVictim, type VictimPerson } from './figure';
import { canvasTex, type Kit } from './furniture';
import { poolMesh, poolOf } from './pool';

/** Altura del suelo a la que queda la sábana donde no hay cuerpo: por encima del charco. */
const SHEET_FLOOR = 0.018;

/**
 * La sábana: una malla que cae sobre la figura. La altura sale de la propia figura (el punto más alto de cada
 * celda), y la tela se apoya en ella y baja hasta el suelo a unos centímetros; después se suaviza para que no
 * marque cada pieza, sin bajar nunca de lo que tapa.
 */
function sheet(body: THREE.Object3D, len: [number, number], half: number, soak: { x: number; z: number; r: number } | null, seed: number) {
  const [X0, X1] = len;
  const NX = 90;
  const NZ = 52;
  const dx = (X1 - X0) / NX;
  const dz = (2 * half) / NZ;
  const r = rng(seed ^ 0x5ee7);
  const ph = [r.next() * 6.3, r.next() * 6.3, r.next() * 6.3];
  const at = (i: number, j: number) => j * (NX + 1) + i;
  // Lo más alto de la figura en cada celda
  const raw = new Float32Array((NX + 1) * (NZ + 1));
  body.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(body.matrixWorld).invert();
  const splat = (x: number, y: number, z: number) => {
    const i = Math.round((x - X0) / dx);
    const j = Math.round((z + half) / dz);
    if (i < 0 || j < 0 || i > NX || j > NZ) return;
    raw[at(i, j)] = Math.max(raw[at(i, j)], y + body.position.y);
  };
  // Se recorre cada triángulo entero (un brazo es un cilindro largo con vértices solo en los extremos).
  const A = new THREE.Vector3();
  const B = new THREE.Vector3();
  const C = new THREE.Vector3();
  const step = Math.min(dx, dz) * 0.5;
  body.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh) return;
    const m = new THREE.Matrix4().multiplyMatrices(inv, mesh.matrixWorld);
    const p = mesh.geometry.attributes.position;
    const index = mesh.geometry.index;
    const tris = index ? index.count / 3 : p.count / 3;
    for (let t = 0; t < tris; t++) {
      const ia = index ? index.getX(t * 3) : t * 3;
      const ib = index ? index.getX(t * 3 + 1) : t * 3 + 1;
      const ic = index ? index.getX(t * 3 + 2) : t * 3 + 2;
      A.fromBufferAttribute(p, ia).applyMatrix4(m);
      B.fromBufferAttribute(p, ib).applyMatrix4(m);
      C.fromBufferAttribute(p, ic).applyMatrix4(m);
      const n = Math.min(40, Math.ceil(Math.max(A.distanceTo(B), B.distanceTo(C), C.distanceTo(A)) / step));
      for (let u = 0; u <= n; u++)
        for (let w = 0; w <= n - u; w++) {
          const a = u / n;
          const b = w / n;
          const c = 1 - a - b;
          splat(A.x * c + B.x * a + C.x * b, A.y * c + B.y * a + C.y * b, A.z * c + B.z * a + C.z * b);
        }
    }
  });
  // La tela cae desde cada punto alto hasta el suelo en unos 10 cm (más ancho cuanto más alto).
  let h = new Float32Array(raw.length);
  const R = 6;
  for (let j = 0; j <= NZ; j++)
    for (let i = 0; i <= NX; i++) {
      let top = raw[at(i, j)];
      for (let dj = -R; dj <= R; dj++)
        for (let di = -R; di <= R; di++) {
          const ii = i + di;
          const jj = j + dj;
          if (ii < 0 || jj < 0 || ii > NX || jj > NZ) continue;
          const hn = raw[at(ii, jj)];
          if (hn <= top) continue;
          const d = Math.hypot(di * dx, dj * dz);
          const reach = 0.04 + hn * 0.6;
          if (d < reach) top = Math.max(top, hn * Math.sqrt(1 - (d / reach) ** 2));
        }
      h[at(i, j)] = top;
    }
  // Suavizado: la tela no marca cada pieza (pero no baja de lo que tapa).
  for (let pass = 0; pass < 3; pass++) {
    const out = new Float32Array(h.length);
    for (let j = 0; j <= NZ; j++)
      for (let i = 0; i <= NX; i++) {
        let sum = 0;
        let n = 0;
        for (let dj = -1; dj <= 1; dj++)
          for (let di = -1; di <= 1; di++) {
            const ii = i + di;
            const jj = j + dj;
            if (ii < 0 || jj < 0 || ii > NX || jj > NZ) continue;
            sum += h[at(ii, jj)];
            n++;
          }
        out[at(i, j)] = Math.max(raw[at(i, j)], sum / n);
      }
    h = out;
  }
  const pos: number[] = [];
  const uv: number[] = [];
  for (let j = 0; j <= NZ; j++)
    for (let i = 0; i <= NX; i++) {
      const x = X0 + ((X1 - X0) * i) / NX;
      const z = -half + (2 * half * j) / NZ;
      const lift = h[at(i, j)] > 0.004 ? h[at(i, j)] + 0.012 : 0;
      // Arrugas: más donde la tela cae del cuerpo al suelo
      const fold = Math.min(1, lift / 0.05) * (1 - Math.min(1, lift / 0.22));
      const wr = fold * 0.008 * (Math.sin(x * 21 + z * 9 + ph[0]) + 0.6 * Math.sin(z * 31 - x * 5 + ph[1]));
      pos.push(x, Math.max(SHEET_FLOOR, lift + wr), z);
      uv.push(i / NX, 1 - j / NZ);
    }
  const idx: number[] = [];
  for (let j = 0; j < NZ; j++)
    for (let i = 0; i < NX; i++) {
      const a = at(i, j);
      const b = at(i + 1, j);
      const c = at(i, j + 1);
      const d = at(i + 1, j + 1);
      idx.push(a, c, b, b, c, d);
    }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  // La tela: algodón blanco roto, con su trama y, si sangra, la mancha calada
  const W = 512;
  const H = Math.round((W * 2 * half) / (X1 - X0));
  const map = canvasTex(W, H, (g) => {
    g.fillStyle = '#dedad0';
    g.fillRect(0, 0, W, H);
    g.globalAlpha = 0.05;
    for (let y = 0; y < H; y += 3) {
      g.fillStyle = y % 6 ? '#ffffff' : '#9a968c';
      g.fillRect(0, y, W, 1);
    }
    g.globalAlpha = 1;
    if (soak) {
      const px = ((soak.x - X0) / (X1 - X0)) * W;
      const py = ((soak.z + half) / (2 * half)) * H;
      const rr = (soak.r / (X1 - X0)) * W;
      const gr = g.createRadialGradient(px, py, rr * 0.1, px, py, rr);
      gr.addColorStop(0, 'rgba(78,6,12,0.92)');
      gr.addColorStop(0.55, 'rgba(96,10,18,0.7)');
      gr.addColorStop(1, 'rgba(120,30,30,0)');
      g.fillStyle = gr;
      g.beginPath();
      g.ellipse(px, py, rr, rr * 0.8, 0.3, 0, Math.PI * 2);
      g.fill();
    }
  });
  const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map, roughness: 0.95, side: THREE.DoubleSide }));
  m.name = 'sabana';
  return m;
}

/** El cuerpo tapado, la sangre y la sábana, en el marco de la figura. */
export function coveredBody(kit: Kit, person: VictimPerson, bleed: Bleed | undefined, seed: number): THREE.Group {
  const g = new THREE.Group();
  const victim = buildVictim(kit, person);
  victim.position.y = 0.01;
  g.add(victim);
  // El charco, algo mayor que en la maqueta: sale por debajo de la sábana.
  const pool = poolOf({ x: 0, z: 0, rot: 0 }, bleed ?? null, seed);
  if (pool) {
    const k = 1.3;
    pool.pts = pool.pts.map(([x, z]) => [pool.x + (x - pool.x) * k, pool.z + (z - pool.z) * k]);
    g.add(poolMesh(pool));
  }
  // La sábana tapa de la cabeza a los tobillos: las suelas asoman.
  const s = (victim.userData.scale as number) ?? 1;
  const len: [number, number] = [HEAD_X * s - 0.16, (FEET_X - 0.11) * s];
  g.add(sheet(victim, len, 0.52, pool ? { x: pool.x, z: pool.z, r: 0.3 } : null, seed));
  return g;
}
