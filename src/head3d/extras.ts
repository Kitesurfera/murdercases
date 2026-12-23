// Fase 50: lo que no viene en los paquetes de MakeHuman y se hace a mano: gafas de montura, pendientes, collar, gorra de
// plato, insignia, botones, fonendo, acreditación y correa de la cámara. Todo se mide sobre la cabeza ya modelada.
import * as THREE from 'three';
import type { Base } from './pack';
import type { Extra, HeadSpec } from './spec';

export interface Body {
  base: Base;
  /** Malla base ya modelada, ojos (medio ancho, alto, fondo) y la superficie de ropa y piel vista de frente. */
  V: Float32Array;
  eyes: [number, number, number];
  front(x: number, y: number): number | null;
}

/** Superficie vista de frente: la z más cercana de unas mallas en (x, y). */
export function frontOf(meshes: { p: ArrayLike<number>; i: ArrayLike<number> }[]): Body['front'] {
  return (x, y) => {
    let best: number | null = null;
    for (const { p, i } of meshes)
      for (let t = 0; t < i.length; t += 3) {
        const a = i[t] * 3, b = i[t + 1] * 3, c = i[t + 2] * 3;
        const x0 = p[a] - x, x1 = p[b] - x, x2 = p[c] - x;
        if ((x0 > 0 && x1 > 0 && x2 > 0) || (x0 < 0 && x1 < 0 && x2 < 0)) continue;
        const y0 = p[a + 1] - y, y1 = p[b + 1] - y, y2 = p[c + 1] - y;
        if ((y0 > 0 && y1 > 0 && y2 > 0) || (y0 < 0 && y1 < 0 && y2 < 0)) continue;
        const w2 = x0 * y1 - x1 * y0, w0 = x1 * y2 - x2 * y1, w1 = x2 * y0 - x0 * y2;
        const s = w0 + w1 + w2;
        if (!s || w0 / s < 0 || w1 / s < 0 || w2 / s < 0) continue;
        const z = (p[a + 2] * w0 + p[b + 2] * w1 + p[c + 2] * w2) / s;
        if (best === null || z > best) best = z;
      }
    return best;
  };
}

/** Contorno de la cabeza o el cuello a una altura: medio ancho, delante y detrás. */
function ring(b: Body, y: number, h = 0.09, maxX = 1.2): { w: number; f: number; k: number } {
  let w = 0, f = -9, k = 9;
  const { V, eyes } = b;
  // solo la piel del cuerpo (las orejas se apartan mirando el fondo)
  for (let i = 0; i < b.base.body * 3; i += 3) {
    if (Math.abs(V[i + 1] - eyes[1] - y) > h || Math.abs(V[i]) > maxX) continue;
    w = Math.max(w, Math.abs(V[i]));
    f = Math.max(f, V[i + 2]);
    k = Math.min(k, V[i + 2]);
  }
  return { w, f, k };
}

const metal = (c: string, r = 0.25) => new THREE.MeshPhysicalMaterial({ color: c, metalness: 1, roughness: r });
const tube = (pts: THREE.Vector3[], r: number, m: THREE.Material, n = 80, closed = false) => new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, closed), n, r, 10, closed), m);

/** Cinta plana que sigue un camino, tumbada sobre el pecho. */
function ribbon(pts: THREE.Vector3[], w: number, m: THREE.Material, n = 90): THREE.Mesh {
  const c = new THREE.CatmullRomCurve3(pts);
  const P: number[] = [], I: number[] = [];
  const mid = new THREE.Vector3(0, 0, pts.reduce((a, p) => Math.min(a, p.z), 9) - 0.6);
  for (let i = 0; i <= n; i++) {
    const p = c.getPointAt(i / n), t = c.getTangentAt(i / n);
    const out = p.clone().sub(mid).setY(0).normalize().add(new THREE.Vector3(0, 0.35, 0));
    const s = t.cross(out).normalize().multiplyScalar(w / 2);
    P.push(p.x - s.x, p.y - s.y, p.z - s.z, p.x + s.x, p.y + s.y, p.z + s.z);
    if (i) I.push(2 * i - 2, 2 * i - 1, 2 * i, 2 * i - 1, 2 * i + 1, 2 * i);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  g.setIndex(I);
  g.computeVertexNormals();
  m.side = THREE.DoubleSide;
  return new THREE.Mesh(g, m);
}

export function glasses(b: Body, kind: 'round' | 'rect' | 'shades', seed: number): THREE.Object3D[] {
  const [ex, ey, ez] = b.eyes;
  const rect = kind === 'rect';
  const wire = !rect && kind !== 'shades' && seed % 3 !== 0;
  const frame = wire ? metal(seed % 2 ? '#a8894a' : '#8d9096', 0.3) : new THREE.MeshPhysicalMaterial({ color: rect && seed % 2 ? '#2b1a10' : '#141210', roughness: 0.3, clearcoat: 1 });
  const lens = new THREE.MeshPhysicalMaterial(
    kind === 'shades' ? { color: '#0b0b0d', roughness: 0.05, transparent: true, opacity: 0.93, clearcoat: 1, envMapIntensity: 1.4 } : { color: '#dfe8ee', roughness: 0.03, transparent: true, opacity: 0.1, envMapIntensity: 1.6, depthWrite: false },
  );
  const nose = b.front(0, ey - 0.02) ?? ez + 0.15;
  const z = Math.max(nose + 0.03, ez + 0.2);
  const y = ey - (kind === 'shades' ? 0.06 : 0.05);
  const w = kind === 'shades' ? 0.285 : rect ? 0.265 : 0.235;
  const h = kind === 'shades' ? 0.2 : rect ? 0.165 : 0.215;
  const e = kind === 'shades' ? 0.7 : rect ? 0.45 : 1;
  const r = wire ? 0.009 : kind === 'shades' ? 0.015 : 0.017;
  const cx = Math.max(ex, w + 0.075);
  const bend = (x: number) => z - x * x * 0.16;
  const out: THREE.Object3D[] = [];
  const temple = ring(b, 0.34, 0.08).w;
  for (const q of [-1, 1]) {
    const pts = Array.from({ length: 56 }, (_, i) => {
      const a = (i / 56) * Math.PI * 2;
      const u = Math.sign(Math.cos(a)) * Math.abs(Math.cos(a)) ** e * w;
      let v = Math.sign(Math.sin(a)) * Math.abs(Math.sin(a)) ** e * h;
      if (kind === 'shades' && v < 0) v *= 1 - 0.18 * (q * u > 0 ? 1 : 0);
      return new THREE.Vector3(q * cx + u, y + v, bend(q * cx + u));
    });
    out.push(tube(pts, r, frame, 110, true));
    const g = new THREE.ShapeGeometry(new THREE.Shape(pts.map((p) => new THREE.Vector2(p.x, p.y))), 1);
    const P = g.getAttribute('position');
    for (let i = 0; i < P.count; i++) P.setZ(i, bend(P.getX(i)) - 0.004);
    g.computeVertexNormals();
    const l = new THREE.Mesh(g, lens);
    l.renderOrder = 5;
    l.userData.noShadow = kind !== 'shades';
    out.push(l);
    const ox = q * (cx + w);
    out.push(tube([new THREE.Vector3(ox, y + 0.07, bend(ox)), new THREE.Vector3(ox + q * 0.012, y + 0.075, bend(ox) - 0.05), new THREE.Vector3((ox + q * (temple + 0.01)) / 2 + q * 0.03, y + 0.08, (bend(ox) + ez - 0.72) / 2), new THREE.Vector3(q * (temple + 0.02), y + 0.07, ez - 0.75), new THREE.Vector3(q * temple, y - 0.02, ez - 1.25)], r, frame, 48));
  }
  const ix = cx - w;
  out.push(tube([new THREE.Vector3(-ix - 0.01, y + 0.04, bend(ix)), new THREE.Vector3(0, y + 0.085, z + 0.02), new THREE.Vector3(ix + 0.01, y + 0.04, bend(ix))], r, frame, 16));
  return out;
}

/** El punto más bajo de cada lóbulo. */
function lobes(b: Body): THREE.Vector3[] {
  const r = b.base.v;
  let ry = 0, rz = 0;
  for (const i of b.base.eyeL) {
    ry += r[i * 3 + 1] / b.base.eyeL.length;
    rz += r[i * 3 + 2] / b.base.eyeL.length;
  }
  return [1, -1].map((q) => {
    let at = 0, low = 9;
    for (let i = 0; i < b.base.body; i++) {
      const x = r[i * 3] * q, y = r[i * 3 + 1] - ry, z = r[i * 3 + 2] - rz;
      if (x < 0.7 || y < -0.75 || y > 0.1 || z > -0.6 || z < -1.5) continue;
      if (y - x * 0.35 < low) {
        low = y - x * 0.35;
        at = i;
      }
    }
    return new THREE.Vector3(b.V[at * 3], b.V[at * 3 + 1], b.V[at * 3 + 2]);
  });
}

export function earrings(b: Body, kind: 'gold' | 'pearl'): THREE.Object3D[] {
  return lobes(b).map((p) => {
    if (kind === 'pearl') {
      const m = new THREE.Mesh(new THREE.SphereGeometry(0.052, 24, 18), new THREE.MeshPhysicalMaterial({ color: '#efe6da', roughness: 0.25, clearcoat: 0.6, sheen: 1, sheenColor: new THREE.Color('#ffd7e0') }));
      m.position.set(p.x * 1.02, p.y + 0.02, p.z + 0.05);
      return m;
    }
    const m = new THREE.Mesh(new THREE.TorusGeometry(0.095, 0.014, 12, 36), metal('#d2a24a', 0.22));
    m.position.set(p.x * 1.03, p.y - 0.06, p.z + 0.03);
    m.rotation.y = 0.75 * Math.sign(p.x);
    return m;
  });
}

/** Cinta alrededor del cuello que cae por el pecho hasta (x, y). */
function neckline(b: Body, end: [number, number], lift: number, wide = 0.02, start = -1.42): THREE.Vector3[] {
  const y0 = b.eyes[1];
  const n = ring(b, -1.18, 0.06, 0.8);
  const side = (q: number) => {
    const pts: THREE.Vector3[] = [];
    const sx = q * (n.w + wide);
    for (let i = 0; i <= 9; i++) {
      const t = i / 9;
      const x = sx + (end[0] + q * 0.012 - sx) * t;
      const y = y0 + start - 0.1 + (end[1] - start + 0.1) * t;
      const z = b.front(x, y);
      if (z !== null) pts.push(new THREE.Vector3(x, y, z + lift));
    }
    // que no se hunda entre pliegues: cada punto, al menos la media de sus vecinos
    for (let i = 1; i < pts.length - 1; i++) pts[i].z = Math.max(pts[i].z, (pts[i - 1].z + pts[i + 1].z) / 2);
    return pts;
  };
  const back = [new THREE.Vector3(-n.w - wide, y0 + start + 0.08, (n.f + n.k) / 2 + 0.1), new THREE.Vector3(0, y0 + start + 0.3, n.k - 0.06), new THREE.Vector3(n.w + wide, y0 + start + 0.08, (n.f + n.k) / 2 + 0.1)];
  return [...side(-1).reverse(), ...back, ...side(1)];
}

/** Gorra de plato: cinta, copa que se abre, cordón dorado, visera de charol y escudo. */
function cap(b: Body, tone: string): THREE.Object3D[] {
  const [, ey, ez] = b.eyes;
  const y = 0.46;
  const r = ring(b, y + 0.12, 0.12);
  const w = r.w + 0.07, d = (r.f - r.k) / 2 + 0.08, cz = (r.f + r.k) / 2;
  const cloth = new THREE.MeshPhysicalMaterial({ color: tone, roughness: 0.85, sheen: 0.4, sheenRoughness: 0.7, sheenColor: new THREE.Color('#8b9bb8'), side: THREE.DoubleSide });
  const band = new THREE.MeshPhysicalMaterial({ color: '#0d1220', roughness: 0.75, sheen: 0.3, side: THREE.DoubleSide });
  const g = new THREE.Group();
  // perfil: [radio, alto delante, alto detrás]
  const shell = (prof: [number, number, number][], m: THREE.Material) => {
    const S = 72, P: number[] = [], I: number[] = [];
    prof.forEach(([k, yf, yb]) => {
      for (let i = 0; i <= S; i++) {
        const a = (i / S) * Math.PI * 2;
        const c = Math.cos(a) * 0.5 + 0.5; // 1 delante
        P.push(Math.sin(a) * w * k, yb + (yf - yb) * c, Math.cos(a) * d * k);
      }
    });
    for (let j = 0; j < prof.length - 1; j++)
      for (let i = 0; i < S; i++) {
        const a = j * (S + 1) + i;
        I.push(a, a + 1, a + S + 1, a + 1, a + S + 2, a + S + 1);
      }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
    geo.setIndex(I);
    geo.computeVertexNormals();
    const mesh = new THREE.Mesh(geo, m);
    g.add(mesh);
  };
  shell([[1, 0, -0.02], [1.012, 0.02, 0], [1.012, 0.2, 0.18], [1, 0.22, 0.2]], band);
  shell([[1, 0.2, 0.18], [1.03, 0.25, 0.2], [1.12, 0.42, 0.26], [1.17, 0.56, 0.31], [1.16, 0.6, 0.33], [1.08, 0.625, 0.35], [0.8, 0.63, 0.38], [0.4, 0.62, 0.41], [0.01, 0.61, 0.43]], cloth);
  // visera
  const P: number[] = [], I: number[] = [];
  const S = 40, R = 8;
  for (let j = 0; j <= R; j++)
    for (let i = 0; i <= S; i++) {
      const a = (i / S - 0.5) * 2.1;
      const t = j / R;
      const out = t * 0.36 * Math.cos((a / 2.1) * Math.PI) ** 0.6;
      P.push(Math.sin(a) * (w * 1.01 + out * 0.4), 0.02 - out * 0.52 - Math.abs(Math.sin(a)) * 0.03 * t, Math.cos(a) * (d * 1.01) + out);
    }
  for (let j = 0; j < R; j++) for (let i = 0; i < S; i++) {
    const a = j * (S + 1) + i;
    I.push(a, a + S + 1, a + 1, a + 1, a + S + 1, a + S + 2);
  }
  const vg = new THREE.BufferGeometry();
  vg.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  vg.setIndex(I);
  vg.computeVertexNormals();
  g.add(new THREE.Mesh(vg, new THREE.MeshPhysicalMaterial({ color: '#08090b', roughness: 0.18, clearcoat: 1, side: THREE.DoubleSide })));
  const gold = metal('#c9a24a', 0.35);
  g.add(tube(Array.from({ length: 19 }, (_, i) => { const a = (i / 18 - 0.5) * 2.2; return new THREE.Vector3(Math.sin(a) * w * 1.03, 0.045, Math.cos(a) * d * 1.03); }), 0.014, gold));
  const em = emblem(gold);
  em.scale.setScalar(1.15);
  em.position.set(0, 0.29, d * 1.075);
  em.rotation.x = -0.28;
  g.add(em);
  g.position.set(0, ey + y, cz);
  g.rotation.x = -0.05;
  void ez;
  return [g];
}

/** Escudo pequeño: placa con estrella. */
function emblem(m: THREE.Material): THREE.Group {
  const g = new THREE.Group();
  const s = new THREE.Shape();
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2 + Math.PI / 2;
    const r = i % 2 ? 0.075 : 0.11;
    s[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r);
  }
  g.add(new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth: 0.012, bevelSize: 0.008, bevelThickness: 0.008, bevelSegments: 2 }), m));
  const c = new THREE.Mesh(new THREE.SphereGeometry(0.045, 20, 12), m);
  c.scale.z = 0.4;
  c.position.z = 0.025;
  g.add(c);
  return g;
}

export function extra(b: Body, kind: Extra, spec: HeadSpec): THREE.Object3D[] {
  const ey = b.eyes[1];
  const at = (x: number, y: number, lift = 0) => new THREE.Vector3(x, ey + y, (b.front(x, ey + y) ?? 0) + lift);
  switch (kind) {
    case 'cap':
      return cap(b, '#1f2a44');
    case 'badge': {
      const g = emblem(metal(spec.extras?.includes('cap') ? '#c9a24a' : '#b9bec6', 0.3));
      g.position.copy(at(0.86, -2.22, 0.02));
      g.rotation.y = 0.25;
      return [g];
    }
    case 'buttons': {
      const m = new THREE.MeshPhysicalMaterial({ color: '#f4f1ea', roughness: 0.35, clearcoat: 0.5 });
      return [-0.26, 0.26].flatMap((x) => [-1.98, -2.28, -2.58].map((y) => {
        const o = new THREE.Mesh(new THREE.SphereGeometry(0.05, 20, 14), m);
        o.scale.z = 0.5;
        o.position.copy(at(x, y, 0.012));
        return o;
      }));
    }
    case 'neckerchief': {
      const m = new THREE.MeshPhysicalMaterial({ color: spec.accent ?? '#7a2630', roughness: 0.8, sheen: 0.5, side: THREE.DoubleSide });
      const r = ring(b, -1.15, 0.06, 0.8);
      const cz = (r.f + r.k) / 2, d = (r.f - r.k) / 2;
      const loop = Array.from({ length: 28 }, (_, i) => {
        const a = (i / 28) * Math.PI * 2;
        const f = Math.cos(a) * 0.5 + 0.5;
        return new THREE.Vector3(Math.sin(a) * (r.w + 0.1), ey - 1.32 - f * 0.26 + Math.sin(a * 5) * 0.012, cz + Math.cos(a) * (d + 0.08 + f * 0.1));
      });
      const t = tube(loop, 0.1, m, 120, true);
      const zf = cz + d + 0.26;
      const knot = new THREE.Mesh(new THREE.SphereGeometry(0.1, 20, 16), m);
      knot.scale.set(0.9, 1, 0.8);
      knot.position.set(0, ey - 1.62, zf);
      const tail = (q: number) => {
        const s = new THREE.Shape();
        s.moveTo(-0.03, 0);
        s.quadraticCurveTo(q * 0.02, -0.2, q * 0.12, -0.4);
        s.lineTo(q * 0.26, -0.34);
        s.quadraticCurveTo(q * 0.16, -0.15, 0.03, 0);
        const o = new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth: 0.012, bevelSize: 0.006, bevelThickness: 0.006 }), m);
        o.position.set(0, ey - 1.66, zf + 0.03);
        o.rotation.x = 0.12;
        return o;
      };
      return [t, knot, tail(-1), tail(1)];
    }
    case 'stethoscope': {
      const rub = new THREE.MeshPhysicalMaterial({ color: '#1b2330', roughness: 0.35, clearcoat: 0.4 });
      const n = neckline(b, [0, -3], 0.045, 0.1, -1.45);
      // dos ramas que caen rectas a los lados en vez de juntarse
      const pts = n.map((p) => (p.y < ey - 1.75 ? new THREE.Vector3(Math.sign(p.x) * 0.52, p.y, p.z) : p)).map((p) => {
        if (p.y >= ey - 1.75) return p;
        const z = b.front(p.x, p.y);
        return z === null ? p : p.setZ(z + 0.045);
      });
      return [tube(pts, 0.036, rub, 140)];
    }
    case 'lanyard': {
      const m = new THREE.MeshPhysicalMaterial({ color: spec.accent ?? '#24344f', roughness: 0.7 });
      const n = neckline(b, [0, -2.42], 0.02);
      const end = at(0, -2.42, 0.03);
      const card = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.8, 0.015), new THREE.MeshPhysicalMaterial({ color: '#f1efe9', roughness: 0.3, clearcoat: 0.8 }));
      card.position.set(0, end.y - 0.45, end.z + 0.03);
      const bar = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.17, 0.018), m);
      bar.position.set(0, end.y - 0.13, end.z + 0.031);
      const clip = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.1, 0.03), metal('#b9bec6', 0.3));
      clip.position.set(0, end.y - 0.02, end.z + 0.03);
      return [ribbon(n, 0.075, m), card, bar, clip];
    }
    case 'strap': {
      const m = new THREE.MeshPhysicalMaterial({ color: '#17171a', roughness: 0.6 });
      return [ribbon(neckline(b, [0, -3.1], 0.03, 0.1), 0.16, m)];
    }
    case 'necklace': {
      const pearl = new THREE.MeshPhysicalMaterial({ color: '#efe6da', roughness: 0.25, clearcoat: 0.6, sheen: 1, sheenColor: new THREE.Color('#ffd7e0') });
      const c = new THREE.CatmullRomCurve3(neckline(b, [0, -1.98], 0.03, 0.0, -1.42));
      const n = Math.round(c.getLength() / 0.085);
      const o = new THREE.InstancedMesh(new THREE.SphereGeometry(0.042, 16, 12), pearl, n);
      c.getSpacedPoints(n - 1).forEach((p, i) => o.setMatrixAt(i, new THREE.Matrix4().makeTranslation(p.x, p.y, p.z)));
      return [o];
    }
  }
}
