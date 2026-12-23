// Fase 48A: los movimientos reales de la reconstrucción. Toma las bibliotecas CC0 de Quaternius («Universal
// Animation Library» 1 y 2, versión «Standard») y deja en un solo archivo pequeño lo que usa el juego: los dos
// cuerpos de maniquí (hombre y mujer) y los movimientos elegidos, recortados. Formato propio: una cabecera JSON y
// los datos en bruto (lo lee src/ar/mocap.ts).
//
// Uso: node tools/mocap/build.mjs UAL1_Standard.glb UAL2_Standard.glb Mannequin_F.glb
// Se bajan de quaternius.itch.io/universal-animation-library y …/universal-animation-library-2 (gratis, CC0 1.0).
// `meshoptimizer` ya viene con @types/three; solo hace falta aquí, el juego no lo lleva.
import { readFileSync, writeFileSync } from 'node:fs';
import { MeshoptSimplifier } from 'meshoptimizer';

const [p1, p2, pf] = process.argv.slice(2);
if (!pf) throw new Error('Uso: node tools/mocap/build.mjs UAL1.glb UAL2.glb Mannequin_F.glb');
const OUT = new URL('../../src/ar/mocap/maniquies.bin', import.meta.url);
/** Triángulos de cada cuerpo (el original trae unos 14.000). */
const TRIS = 9000;

/** Los movimientos: de qué clip salen, de qué segundo a cuál y a cuántas muestras por segundo se guardan. */
const CLIPS = [
  // De pie y hablando
  { id: 'idle', src: 'Idle_Loop', fps: 12, loop: true },
  { id: 'talk', src: 'Idle_Talking_Loop', fps: 20, loop: true },
  { id: 'no', src: 'Idle_No_Loop', fps: 20, loop: true },
  // Andar
  { id: 'walk', src: 'Walk_Loop', fps: 24, loop: true },
  { id: 'formal', src: 'Walk_Formal_Loop', fps: 24, loop: true },
  { id: 'sneak', src: 'Crouch_Fwd_Loop', fps: 24, loop: true },
  { id: 'stagger', src: 'Zombie_Walk_Fwd_Loop', fps: 24, loop: true },
  // Agachado y de rodillas
  { id: 'crouch', src: 'Crouch_Idle_Loop', fps: 12, loop: true },
  { id: 'kneel', src: 'Fixing_Kneeling', from: 0.75, to: 4.2, fps: 16, loop: true },
  // Los golpes: el brazo armado arriba y el golpe; el directo (la puñalada); empujar
  { id: 'swing', src: 'TreeChopping_Loop', fps: 30, loop: true },
  { id: 'stab', src: 'Punch_Cross', fps: 30 },
  { id: 'push', src: 'Push_Loop', fps: 16, loop: true },
  // La pistola
  { id: 'aim', src: 'Pistol_Idle_Loop', fps: 12, loop: true },
  // Dar y beber
  // Lo que le pasa a la víctima
  { id: 'hitChest', src: 'Hit_Chest', fps: 30 },
  { id: 'hitHead', src: 'Hit_Head', fps: 30 },
  { id: 'recoil', src: 'Idle_Shield_Break', fps: 24 },
  { id: 'fall', src: 'Death01', fps: 24 },
  { id: 'lie', src: 'LayToIdle', from: 0, to: 0.05, fps: 20 },
];
/** Las manos: de qué clip y segundo salen los dedos de cada una. */
const HANDS = { relax: ['Idle_Loop', 0], open: ['Push_Loop', 0.5], fist: ['Punch_Cross', 0.2], gun: ['Pistol_Idle_Loop', 0] };

function glb(path) {
  const b = readFileSync(path);
  if (b.readUInt32LE(0) !== 0x46546c67) throw new Error(`${path}: no es un GLB`);
  const n = b.readUInt32LE(12);
  const j = JSON.parse(b.subarray(20, 20 + n).toString('utf8'));
  const bin = b.subarray(20 + n + 8);
  const T = { 5120: [Int8Array, 1], 5121: [Uint8Array, 1], 5122: [Int16Array, 2], 5123: [Uint16Array, 2], 5125: [Uint32Array, 4], 5126: [Float32Array, 4] };
  const K = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 };
  const read = (i) => {
    const a = j.accessors[i];
    const v = j.bufferViews[a.bufferView];
    const [C, sz] = T[a.componentType];
    const k = K[a.type];
    const stride = v.byteStride ?? sz * k;
    const out = new C(a.count * k);
    const at = (v.byteOffset ?? 0) + (a.byteOffset ?? 0);
    const dv = new DataView(bin.buffer, bin.byteOffset + at);
    const get = { 5120: 'getInt8', 5121: 'getUint8', 5122: 'getInt16', 5123: 'getUint16', 5125: 'getUint32', 5126: 'getFloat32' }[a.componentType];
    for (let r = 0; r < a.count; r++) for (let c = 0; c < k; c++) out[r * k + c] = dv[get](r * stride + c * sz, true);
    return { a: out, k, n: a.count, norm: a.normalized, max: { 5121: 255, 5123: 65535 }[a.componentType] };
  };
  return { j, read };
}

const A = glb(p1);
const B = glb(p2);
const F = glb(pf);

// ---- Los huesos (sin las puntas, que no mueven nada)
const leaf = (n) => /_leaf/.test(n);
const finger = (n) => /^(index|middle|ring|pinky|thumb)_/.test(n);
function skeleton(g) {
  const names = g.j.skins[0].joints.map((i) => g.j.nodes[i].name);
  const up = {};
  g.j.nodes.forEach((n) => (n.children ?? []).forEach((c) => (up[g.j.nodes[c].name] = n.name)));
  const node = Object.fromEntries(g.j.nodes.map((n) => [n.name, n]));
  return { names, up, node };
}
const SA = skeleton(A);
const SF = skeleton(F);
if (SA.names.join() !== SF.names.join()) throw new Error('los dos cuerpos no tienen los mismos huesos');
const bones = SA.names.filter((n) => !leaf(n));
const parent = bones.map((n) => bones.indexOf(SA.up[n]));
const body = bones.filter((n) => !finger(n) && n !== 'root');
const fingers = bones.filter(finger);

// ---- Los cuerpos: sin coordenadas de textura, con los vértices repetidos unidos y menos triángulos
const chunks = [];
let size = 0;
function put(arr) {
  const pad = (4 - (size % 4)) % 4;
  if (pad) chunks.push(Buffer.alloc(pad));
  size += pad;
  const at = size;
  chunks.push(Buffer.from(arr.buffer, arr.byteOffset, arr.byteLength));
  size += arr.byteLength;
  return [at, arr.length];
}
const r5 = (v) => +v.toFixed(5);

function mesh(g, sk) {
  const skin = g.j.skins[0];
  const ibm = g.read(skin.inverseBindMatrices).a;
  const map = sk.names.map((n) => bones.indexOf(leaf(n) ? sk.up[n] : n));
  const P = [];
  const N = [];
  const J = [];
  const W = [];
  const parts = [];
  const seen = new Map();
  const m = g.j.meshes[0];
  for (const pr of m.primitives) {
    const at = Object.fromEntries(Object.entries(pr.attributes).map(([k, i]) => [k, g.read(i)]));
    const idx = g.read(pr.indices).a;
    const which = /Joint/.test(g.j.materials[pr.material].name) ? 1 : 0;
    const remap = new Uint32Array(at.POSITION.n);
    for (let v = 0; v < at.POSITION.n; v++) {
      const p = [0, 1, 2].map((c) => at.POSITION.a[v * 3 + c]);
      const n = [0, 1, 2].map((c) => at.NORMAL.a[v * 3 + c]);
      const ws = [0, 1, 2, 3].map((c) => [map[at.JOINTS_0.a[v * 4 + c]], at.WEIGHTS_0.a[v * 4 + c] / (at.WEIGHTS_0.norm ? at.WEIGHTS_0.max : 1)]);
      // Las puntas pesan en su hueso
      const by = new Map();
      for (const [b, w] of ws) if (w > 0) by.set(b, (by.get(b) ?? 0) + w);
      const s = [...by].sort((x, y) => y[1] - x[1]).slice(0, 4);
      const tot = s.reduce((x, y) => x + y[1], 0) || 1;
      const q = s.map(([b, w]) => [b, Math.round((w / tot) * 255)]);
      while (q.length < 4) q.push([0, 0]);
      q[0][1] += 255 - q.reduce((x, y) => x + y[1], 0);
      const key = [which, ...p.map((x) => Math.round(x * 20000)), ...n.map((x) => Math.round(x * 24)), ...q.flat()].join();
      let i = seen.get(key);
      if (i === undefined) {
        i = P.length / 3;
        seen.set(key, i);
        P.push(...p);
        N.push(...n);
        J.push(...q.map((x) => x[0]));
        W.push(...q.map((x) => x[1]));
      }
      remap[v] = i;
    }
    parts.push({ which, idx: Uint32Array.from(idx, (i) => remap[i]) });
  }
  const pos = Float32Array.from(P);
  const total = parts.reduce((n, p) => n + p.idx.length / 3, 0);
  for (const p of parts) {
    const want = Math.round((TRIS * p.idx.length) / 3 / total) * 3;
    if (p.idx.length > want) {
      const [s, err] = MeshoptSimplifier.simplifyWithAttributes(p.idx, pos, 3, Float32Array.from(N), 3, [0.4, 0.4, 0.4], null, want, 0.02);
      console.log(`  parte ${p.which}: ${p.idx.length / 3} → ${s.length / 3} triángulos (error ${err.toFixed(4)})`);
      p.idx = s;
    }
  }
  // Solo los vértices que quedan
  const keep = new Map();
  for (const p of parts) p.idx = Uint16Array.from(p.idx, (i) => (keep.has(i) ? keep.get(i) : (keep.set(i, keep.size), keep.size - 1)));
  const n = keep.size;
  const lo = [Infinity, Infinity, Infinity];
  const hi = [-Infinity, -Infinity, -Infinity];
  for (const i of keep.keys()) for (let c = 0; c < 3; c++) (lo[c] = Math.min(lo[c], P[i * 3 + c])), (hi[c] = Math.max(hi[c], P[i * 3 + c]));
  const qp = new Uint16Array(n * 3);
  const qn = new Int8Array(n * 3);
  const qj = new Uint8Array(n * 4);
  const qw = new Uint8Array(n * 4);
  for (const [i, k] of keep)
    for (let c = 0; c < 4; c++) {
      if (c < 3) {
        qp[k * 3 + c] = Math.round(((P[i * 3 + c] - lo[c]) / (hi[c] - lo[c])) * 65535);
        qn[k * 3 + c] = Math.round(N[i * 3 + c] * 127);
      }
      qj[k * 4 + c] = J[i * 4 + c];
      qw[k * 4 + c] = W[i * 4 + c];
    }
  const inv = new Float32Array(bones.length * 16);
  bones.forEach((b, i) => inv.set(ibm.subarray(sk.names.indexOf(b) * 16, sk.names.indexOf(b) * 16 + 16), i * 16));
  // La postura de reposo de cada hueso (dónde cuelga del anterior)
  const rest = bones.map((b) => {
    const x = sk.node[b];
    if (x.scale && x.scale.some((s) => Math.abs(s - 1) > 1e-3)) throw new Error(`${b}: con escala`);
    return [...(x.translation ?? [0, 0, 0]), ...(x.rotation ?? [0, 0, 0, 1])].map(r5);
  });
  console.log(`  ${n} vértices, ${parts.reduce((s, p) => s + p.idx.length / 3, 0)} triángulos, alto ${(hi[1] - lo[1]).toFixed(3)} (y ${lo[1].toFixed(3)})`);
  return {
    lo: lo.map(r5),
    hi: hi.map(r5),
    n,
    pos: put(qp),
    nor: put(qn),
    joints: put(qj),
    weights: put(qw),
    parts: parts.sort((a, b) => a.which - b.which).map((p) => put(p.idx)),
    inv: put(inv),
    rest,
  };
}

// ---- Los movimientos
const anims = new Map();
for (const g of [B, A]) for (const a of g.j.animations) anims.set(a.name, { g, a });
function sampler(name) {
  const { g, a } = anims.get(name) ?? (() => { throw new Error(`falta el clip ${name}`); })();
  const tr = new Map();
  for (const c of a.channels) {
    const s = a.samplers[c.sampler];
    tr.set(`${g.j.nodes[c.target.node].name}.${c.target.path}`, { t: g.read(s.input).a, v: g.read(s.output).a, step: s.interpolation === 'STEP' });
  }
  const dur = Math.max(...[...tr.values()].map((x) => x.t[x.t.length - 1]));
  const at = (bone, path, t) => {
    const x = tr.get(`${bone}.${path}`);
    const k = path === 'rotation' ? 4 : 3;
    if (!x) {
      const n = SA.node[bone];
      return (path === 'rotation' ? n.rotation ?? [0, 0, 0, 1] : n.translation ?? [0, 0, 0]).slice();
    }
    let i = 0;
    while (i + 1 < x.t.length && x.t[i + 1] <= t) i++;
    const a0 = [...x.v.subarray(i * k, i * k + k)];
    if (i + 1 >= x.t.length || x.step) return a0;
    const b0 = [...x.v.subarray((i + 1) * k, (i + 1) * k + k)];
    const u = Math.max(0, (t - x.t[i]) / (x.t[i + 1] - x.t[i]));
    const s = k === 4 && a0.reduce((d, v, c) => d + v * b0[c], 0) < 0 ? -1 : 1;
    const o = a0.map((v, c) => v + (b0[c] * s - v) * u);
    if (k === 4) {
      const l = Math.hypot(...o);
      return o.map((v) => v / l);
    }
    return o;
  };
  return { at, dur };
}
const q16 = (v) => Math.max(-32767, Math.min(32767, Math.round(v * 32767)));

await MeshoptSimplifier.ready;
console.log('hombre');
const male = mesh(A, SA);
console.log('mujer');
const female = mesh(F, SF);

const clips = {};
for (const c of CLIPS) {
  const s = sampler(c.src);
  const from = c.from ?? 0;
  const to = Math.min(c.to ?? s.dur, s.dur);
  const n = Math.max(2, Math.round((to - from) * c.fps) + 1);
  const rot = new Int16Array(n * body.length * 4);
  const pos = new Int16Array(n * 3);
  for (let i = 0; i < n; i++) {
    const t = from + ((to - from) * i) / (n - 1);
    const root = s.at('root', 'translation', t);
    if (Math.hypot(...root) > 1e-3) throw new Error(`${c.src}: la raíz se mueve`);
    body.forEach((b, k) => {
      const q = s.at(b, 'rotation', t);
      // El mismo signo que la muestra anterior: así se mezclan por el camino corto.
      if (i) {
        let d = 0;
        for (let x = 0; x < 4; x++) d += q[x] * rot[((i - 1) * body.length + k) * 4 + x];
        if (d < 0) for (let x = 0; x < 4; x++) q[x] = -q[x];
      }
      for (let x = 0; x < 4; x++) rot[(i * body.length + k) * 4 + x] = q16(q[x]);
    });
    const p = s.at('pelvis', 'translation', t);
    for (let x = 0; x < 3; x++) pos[i * 3 + x] = Math.round(p[x] * 10000);
  }
  clips[c.id] = { dur: r5(to - from), n, loop: !!c.loop, rot: put(rot), pos: put(pos) };
}
const hands = {};
for (const [id, [src, t]] of Object.entries(HANDS)) {
  const s = sampler(src);
  hands[id] = put(Int16Array.from(fingers.flatMap((b) => s.at(b, 'rotation', t).map(q16))));
}

const head = Buffer.from(JSON.stringify({ v: 1, credit: 'Quaternius, Universal Animation Library 1 y 2 (CC0 1.0)', bones, parent, body, fingers, male, female, clips, hands }));
const pre = Buffer.alloc(8 + Math.ceil(head.length / 4) * 4, 0x20);
pre.write('MCMQ', 0, 'latin1');
pre.writeUInt32LE(pre.length - 8, 4);
head.copy(pre, 8);
const out = Buffer.concat([pre, ...chunks]);
writeFileSync(OUT, out);
console.log(`${OUT.pathname}: ${(out.length / 1024).toFixed(0)} KB, ${Object.keys(clips).length} movimientos`);
