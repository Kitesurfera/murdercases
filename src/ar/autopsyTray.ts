// Fase 53: los efectos personales en la bandeja, uno a uno, según lo que dice el hallazgo («Un pañuelo, unas monedas
// y las llaves»), y lo que la víctima lleva encima: el reloj, el botón que arrancó y la etiqueta del pie.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';

type Draw = (g: CanvasRenderingContext2D, w: number, h: number) => void;

export function paint(w: number, h: number, draw: Draw): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d') as CanvasRenderingContext2D, w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}
export const metal = (color: number, roughness = 0.3) => new THREE.MeshStandardMaterial({ color, metalness: 0.92, roughness });
export const matte = (color: number, roughness = 0.7) => new THREE.MeshStandardMaterial({ color, roughness });

export function box(p: THREE.Object3D, w: number, h: number, d: number, x: number, y: number, z: number, m: THREE.Material, r = 0.003, seg = 2): THREE.Mesh {
  const o = new THREE.Mesh(new RoundedBoxGeometry(w, h, d, seg, Math.min(r, w / 2.01, h / 2.01, d / 2.01)), m);
  o.position.set(x, y, z);
  o.castShadow = o.receiveShadow = true;
  p.add(o);
  return o;
}
export function cyl(p: THREE.Object3D, r1: number, r2: number, h: number, x: number, y: number, z: number, m: THREE.Material | THREE.Material[], n = 32): THREE.Mesh {
  const o = new THREE.Mesh(new THREE.CylinderGeometry(r1, r2, h, n), m);
  o.position.set(x, y, z);
  o.castShadow = o.receiveShadow = true;
  p.add(o);
  return o;
}
function ring(p: THREE.Object3D, r: number, t: number, x: number, y: number, z: number, m: THREE.Material, flat = true): THREE.Mesh {
  const o = new THREE.Mesh(new THREE.TorusGeometry(r, t, 8, 36), m);
  if (flat) o.rotation.x = Math.PI / 2;
  o.position.set(x, y, z);
  o.castShadow = true;
  p.add(o);
  return o;
}
/** Una cosa plana con dibujo por encima. */
function card(p: THREE.Object3D, w: number, d: number, h: number, x: number, z: number, side: number, draw: Draw, px = 256): THREE.Mesh {
  const e = matte(side, 0.6);
  const top = new THREE.MeshStandardMaterial({ map: paint(px, Math.round((px * d) / w), draw), roughness: 0.6 });
  const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), [e, e, top, e, e, e]);
  o.position.set(x, h / 2, z);
  o.castShadow = o.receiveShadow = true;
  p.add(o);
  return o;
}
function flat(p: THREE.Object3D, pts: [number, number][], h: number, m: THREE.Material, holes: [number, number, number][] = []): THREE.Mesh {
  const s = new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y)));
  for (const [x, y, r] of holes) s.holes.push(new THREE.Path().absarc(x, y, r, 0, Math.PI * 2, true) as THREE.Path);
  const o = new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth: h, bevelEnabled: true, bevelSize: 0.0004, bevelThickness: 0.0004, bevelSegments: 1, curveSegments: 14 }), m);
  o.rotation.x = -Math.PI / 2;
  o.castShadow = o.receiveShadow = true;
  p.add(o);
  return o;
}

/** Una llave, tumbada: la cabeza en el origen y la hoja hacia −z. */
function key(p: THREE.Object3D, m: THREE.Material, L = 0.055, old = false): THREE.Group {
  const g = new THREE.Group();
  if (old) {
    ring(g, 0.0085, 0.0018, 0, 0.002, 0, m);
    const s = cyl(g, 0.0021, 0.0021, L - 0.01, 0, 0.002, -L / 2 - 0.004, m, 12);
    s.rotation.x = Math.PI / 2;
    box(g, 0.01, 0.0022, 0.004, 0.006, 0.002, -L + 0.004, m, 0.0005);
    box(g, 0.008, 0.0022, 0.003, 0.005, 0.002, -L + 0.011, m, 0.0005);
  } else {
    const h: [number, number][] = [];
    for (let i = 0; i <= 14; i++) {
      const a = -Math.PI / 2 + 0.42 + ((Math.PI * 2 - 0.84) * i) / 14;
      h.push([Math.cos(a + Math.PI) * 0.0095, Math.sin(a + Math.PI) * 0.0085]);
    }
    const T = 0.0085;
    const teeth: [number, number][] = [[-0.0035, T], [-0.0035, L - 0.003], [0, L]];
    for (let i = 0; i < 6; i++) teeth.push([0.0034 - (i % 2) * 0.0019, L - 0.004 - i * 0.005]);
    teeth.push([0.0035, T]);
    const o = flat(g, [...h.map(([x, y]) => [x, y] as [number, number])], 0.0016, m, [[0, -0.003, 0.0026]]);
    o.position.y = 0.0005;
    flat(g, teeth, 0.0014, m).position.y = 0.0006;
  }
  p.add(g);
  return g;
}

const ITEMS: Record<string, (g: THREE.Group, arg?: string) => [w: number, d: number]> = {
  hanky(g) {
    const m = new THREE.MeshStandardMaterial({
      map: paint(256, 256, (c, w, h) => {
        c.fillStyle = '#eeece4';
        c.fillRect(0, 0, w, h);
        c.strokeStyle = '#6f8fb8';
        for (const [k, l] of [[18, 5], [30, 2]]) {
          c.lineWidth = l;
          c.strokeRect(k, k, w - 2 * k, h - 2 * k);
        }
      }),
      roughness: 0.95,
      side: THREE.DoubleSide,
    });
    for (let i = 0; i < 3; i++) {
      const o = box(g, 0.078 - i * 0.003, 0.0045, 0.078 - i * 0.002, i * 0.0015, 0.0025 + i * 0.004, i * 0.001, m, 0.002);
      o.rotation.y = 0.04 * i;
    }
    return [0.084, 0.084];
  },
  coins(g) {
    [[0, 0, 0.0121, 0xb8a46a], [0.021, 0.009, 0.0105, 0xb8a46a], [0.006, 0.022, 0.0116, 0xb0774a], [0.009, 0.007, 0.0128, 0xb9bcc0]].forEach(([x, z, r, c], i) => {
      cyl(g, r, r, 0.002, x - 0.01, 0.001 + (i === 3 ? 0.002 : 0), z - 0.01, metal(c, 0.35), 40);
      ring(g, r * 0.86, 0.0004, x - 0.01, 0.0021 + (i === 3 ? 0.002 : 0), z - 0.01, metal(c, 0.25));
    });
    return [0.055, 0.055];
  },
  keys(g) {
    const br = metal(0xb9a46a, 0.32);
    const st = metal(0xc4c8cd, 0.28);
    ring(g, 0.0135, 0.0009, 0, 0.003, 0.012, st);
    key(g, st).rotation.y = -0.45;
    key(g, br, 0.048).rotation.y = 0.2;
    key(g, st, 0.06, true).rotation.y = 0.85;
    return [0.085, 0.085];
  },
  key(g) {
    ring(g, 0.012, 0.0009, 0, 0.003, 0.011, metal(0xc4c8cd));
    key(g, metal(0xb9a46a, 0.32), 0.058, true);
    return [0.036, 0.085];
  },
  keyring(g) {
    // El aro abierto: falta una llave.
    const o = new THREE.Mesh(new THREE.TorusGeometry(0.0145, 0.0011, 8, 36, Math.PI * 1.72), metal(0xc4c8cd));
    o.rotation.x = Math.PI / 2;
    o.position.set(0, 0.0025, 0.012);
    o.castShadow = true;
    g.add(o);
    key(g, metal(0xc4c8cd)).rotation.y = -0.5;
    key(g, metal(0xb9a46a), 0.046).rotation.y = 0.1;
    return [0.07, 0.085];
  },
  tag(g, n = '') {
    key(g, metal(0xc9a24e, 0.3), 0.042).rotation.y = 0.25;
    ring(g, 0.0085, 0.0007, 0, 0.0025, 0.0095, metal(0xc4c8cd));
    const o = card(g, 0.05, 0.03, 0.0012, 0.008, 0.036, 0xd8c37c, (c, w, h) => {
      c.fillStyle = '#ead79a';
      c.fillRect(0, 0, w, h);
      c.strokeStyle = '#8a7440';
      c.lineWidth = 6;
      c.strokeRect(6, 6, w - 12, h - 12);
      c.fillStyle = '#2a2216';
      c.font = `bold ${n.length > 4 ? 62 : 96}px "Special Elite", "Courier New", monospace`;
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText(n, w / 2, h / 2 + 6, w - 30);
    });
    o.rotation.y = -0.1;
    return [0.062, 0.1];
  },
  wallet(g) {
    const l = matte(0x3d271a, 0.55);
    box(g, 0.105, 0.007, 0.085, 0, 0.0035, 0, l, 0.003);
    box(g, 0.103, 0.006, 0.083, 0.001, 0.0095, -0.001, l, 0.003);
    for (const z of [-0.038, 0.037]) box(g, 0.098, 0.0004, 0.0006, 0.001, 0.0126, z, matte(0xa98a5c), 0.0002, 1);
    return [0.11, 0.09];
  },
  card(g) {
    card(g, 0.0856, 0.054, 0.0012, 0, 0, 0xf2f2f0, (c, w, h) => {
      const q = c.createLinearGradient(0, 0, w, 0);
      q.addColorStop(0, '#e9ecef');
      q.addColorStop(1, '#cfd8de');
      c.fillStyle = q;
      c.fillRect(0, 0, w, h);
      c.fillStyle = '#1f3e5c';
      c.fillRect(0, 0, w, 30);
      c.fillStyle = '#7d8b96';
      c.fillRect(18, 48, 58, 74);
      c.fillStyle = '#4a5560';
      c.beginPath();
      c.arc(47, 76, 14, 0, 7);
      c.fill();
      c.fillRect(27, 94, 40, 28);
      for (const [y, l] of [[56, 120], [76, 90], [96, 104]]) c.fillRect(96, y, l, 8);
    });
    return [0.088, 0.058];
  },
  phone(g) {
    box(g, 0.072, 0.0078, 0.148, 0, 0.0039, 0, matte(0x1a1c1f, 0.35), 0.0036, 4);
    const o = new THREE.Mesh(new THREE.PlaneGeometry(0.066, 0.14), new THREE.MeshStandardMaterial({ color: 0x05070a, roughness: 0.06, metalness: 0.3 }));
    o.rotation.x = -Math.PI / 2;
    o.position.y = 0.00795;
    g.add(o);
    return [0.076, 0.15];
  },
  glasses(g) {
    const m = matte(0x2b1c14, 0.3);
    for (const s of [-1, 1]) {
      const o = ring(g, 0.021, 0.0016, s * 0.0265, 0.02, 0, m, false);
      o.scale.y = 0.82;
      const l = new THREE.Mesh(new THREE.CircleGeometry(0.0205, 28), new THREE.MeshStandardMaterial({ color: 0xcfe0e8, transparent: true, opacity: 0.22, roughness: 0.05, metalness: 0.2, side: THREE.DoubleSide }));
      l.scale.y = 0.82;
      l.position.set(s * 0.0265, 0.02, 0);
      g.add(l);
      box(g, 0.0024, 0.0032, 0.112, s * 0.049, 0.0235, -0.056, m, 0.001).rotation.x = 0.14;
    }
    box(g, 0.012, 0.0024, 0.0024, 0, 0.0245, 0, m, 0.001);
    g.children.forEach((o) => (o.position.z += 0.05));
    return [0.106, 0.124];
  },
  lighter(g) {
    const m = metal(0xaeb4ba, 0.22);
    box(g, 0.036, 0.012, 0.038, 0, 0.006, 0.008, m, 0.002);
    box(g, 0.036, 0.012, 0.016, 0, 0.006, -0.0195, m, 0.002);
    return [0.04, 0.06];
  },
  thermometer(g) {
    const s = cyl(g, 0.0019, 0.0019, 0.11, 0, 0.002, -0.03, metal(0xc9ced3), 12);
    s.rotation.x = Math.PI / 2;
    const d = cyl(g, 0.0165, 0.0165, 0.008, 0, 0.0165, 0.034, [metal(0xb9bec4), new THREE.MeshStandardMaterial({
      map: paint(128, 128, (c) => {
        c.fillStyle = '#f7f5ee';
        c.fillRect(0, 0, 128, 128);
        c.translate(64, 64);
        c.strokeStyle = '#222';
        c.lineWidth = 3;
        for (let i = 0; i <= 10; i++) {
          c.save();
          c.rotate(-2.4 + i * 0.48);
          c.beginPath();
          c.moveTo(0, -56);
          c.lineTo(0, -44);
          c.stroke();
          c.restore();
        }
        c.strokeStyle = '#c0202c';
        c.lineWidth = 5;
        c.beginPath();
        c.moveTo(0, 0);
        c.lineTo(-34, 22);
        c.stroke();
      }),
      roughness: 0.4,
    }), metal(0x8a9096)]);
    d.rotation.x = 0.9;
    return [0.036, 0.13];
  },
  pen(g) {
    const b = matte(0x1d2b45, 0.3);
    for (const [r, h, z, m] of [[0.0048, 0.066, 0.03, b], [0.0052, 0.056, -0.031, b], [0.0054, 0.004, -0.002, metal(0xd0b060)]] as [number, number, number, THREE.Material][])
      cyl(g, r, r, h, 0, 0.0055, z, m, 20).rotation.x = Math.PI / 2;
    box(g, 0.0022, 0.0016, 0.038, 0, 0.0112, -0.034, metal(0xd0b060), 0.0006);
    return [0.016, 0.135];
  },
  pencil(g) {
    cyl(g, 0.0037, 0.0037, 0.12, 0, 0.0037, 0.01, matte(0xd2a02a, 0.45), 6).rotation.x = Math.PI / 2;
    cyl(g, 0.0004, 0.0037, 0.014, 0, 0.0037, -0.057, matte(0xe0bd8a), 12).rotation.x = -Math.PI / 2;
    return [0.014, 0.14];
  },
  pencase(g) {
    // El estuche de la pluma de adrenalina, abierto y vacío.
    box(g, 0.036, 0.012, 0.16, -0.019, 0.006, 0, matte(0x22384f, 0.5), 0.005, 4);
    box(g, 0.02, 0.004, 0.142, -0.019, 0.0105, 0, matte(0x0c141c, 0.95), 0.002);
    const l = box(g, 0.036, 0.009, 0.16, 0.021, 0.0045, 0.003, matte(0x22384f, 0.5), 0.004, 4);
    l.rotation.y = 0.05;
    box(g, 0.026, 0.001, 0.06, -0.001, 0.0002, 0, matte(0xe7c02c), 0.0004, 1);
    return [0.08, 0.165];
  },
  note(g) {
    const o = card(g, 0.075, 0.095, 0.0007, 0, 0, 0xefe9d8, (c, w, h) => {
      c.fillStyle = '#f1ead6';
      c.fillRect(0, 0, w, h);
      c.strokeStyle = '#25324f';
      c.lineWidth = 3;
      for (let i = 0; i < 9; i++) {
        c.beginPath();
        const y = 46 + i * 28;
        const L = 26 + ((i * 53) % 60) + (w - 130);
        for (let x = 26; x < L; x += 5) c.lineTo(x, y + Math.sin(x * 0.7 + i) * 4 + Math.sin(x * 0.23) * 3);
        c.stroke();
      }
      c.fillStyle = '#00000014';
      c.fillRect(0, h / 2 - 2, w, 4);
    });
    o.position.y = 0.001;
    return [0.08, 0.1];
  },
  notebook(g) {
    box(g, 0.075, 0.009, 0.105, 0, 0.0045, 0, matte(0x26313a, 0.65), 0.002);
    box(g, 0.071, 0.006, 0.102, 0.003, 0.0046, 0, matte(0xe6dfca, 0.9), 0.001);
    return [0.08, 0.11];
  },
  headlamp(g) {
    const s = new THREE.Mesh(new THREE.TorusGeometry(0.04, 0.006, 8, 40), matte(0x9b2b24, 0.9));
    s.rotation.x = Math.PI / 2;
    s.scale.set(1, 1.25, 1.6);
    s.position.y = 0.009;
    s.castShadow = true;
    g.add(s);
    box(g, 0.042, 0.026, 0.022, 0, 0.014, 0.052, matte(0x25282b, 0.5), 0.006, 3);
    cyl(g, 0.0095, 0.0095, 0.006, 0, 0.014, 0.064, metal(0xdfe4e8, 0.1)).rotation.x = Math.PI / 2;
    return [0.1, 0.13];
  },
  castanets(g) {
    const w = matte(0x5a2f1c, 0.35);
    for (const [x, z, a] of [[-0.016, 0, 0.3], [0.024, 0.024, -0.6]])
      for (const s of [0, 1]) {
        const o = new THREE.Mesh(new THREE.SphereGeometry(0.03, 28, 12, 0, Math.PI * 2, 0, Math.PI / 2), w);
        o.scale.set(0.9, 0.34, 1);
        if (s) o.rotation.z = Math.PI;
        o.position.set(x, 0.0105 + (s ? -0.0005 : 0.0005), z);
        o.rotation.y = a;
        o.castShadow = o.receiveShadow = true;
        g.add(o);
      }
    const c = ring(g, 0.014, 0.0012, 0.0, 0.011, -0.03, matte(0xb3202e));
    c.scale.x = 0.7;
    return [0.105, 0.09];
  },
  loupe(g) {
    ring(g, 0.024, 0.003, 0, 0.005, -0.028, metal(0xc9a24e, 0.25));
    const l = new THREE.Mesh(new THREE.CircleGeometry(0.0235, 36), new THREE.MeshStandardMaterial({ color: 0xd9ecf4, transparent: true, opacity: 0.35, roughness: 0.03, metalness: 0.4 }));
    l.rotation.x = -Math.PI / 2;
    l.position.set(0, 0.0055, -0.028);
    g.add(l);
    cyl(g, 0.0042, 0.0055, 0.06, 0, 0.0055, 0.028, matte(0x2a1a12, 0.4), 16).rotation.x = Math.PI / 2;
    return [0.056, 0.115];
  },
  ticket(g) {
    card(g, 0.09, 0.05, 0.0006, 0, 0, 0xf0e8d2, (c, w, h) => {
      c.fillStyle = '#f4ead0';
      c.fillRect(0, 0, w, h);
      c.fillStyle = '#b3202e';
      c.fillRect(0, 0, w, 26);
      c.fillStyle = '#2a2216';
      c.font = 'bold 52px Georgia, serif';
      c.textAlign = 'center';
      c.fillText('✶ ✶ ✶ ✶ ✶', w / 2, 88, w - 40);
      c.fillRect(30, 108, w - 60, 4);
      c.fillRect(30, 120, w - 110, 4);
    });
    return [0.094, 0.054];
  },
  rosary(g) {
    const m = matte(0x3a1f16, 0.35);
    for (let i = 0; i < 34; i++) {
      const a = (i / 34) * Math.PI * 2;
      const r = 0.032 + 0.004 * Math.sin(a * 3 + 1);
      const b = new THREE.Mesh(new THREE.SphereGeometry(i % 11 ? 0.0024 : 0.0033, 10, 8), m);
      b.position.set(Math.cos(a) * r, 0.0026, Math.sin(a) * r * 0.85 - 0.016);
      b.castShadow = true;
      g.add(b);
    }
    for (let i = 0; i < 5; i++) {
      const b = new THREE.Mesh(new THREE.SphereGeometry(0.0024, 10, 8), m);
      b.position.set(0.002 * i, 0.0026, 0.015 + i * 0.0055);
      g.add(b);
    }
    const s = metal(0xc0c4c8);
    box(g, 0.0028, 0.002, 0.024, 0.011, 0.0015, 0.055, s, 0.0006);
    box(g, 0.015, 0.002, 0.0028, 0.011, 0.0015, 0.051, s, 0.0006);
    return [0.075, 0.115];
  },
  mic(g) {
    cyl(g, 0.0045, 0.0045, 0.013, 0, 0.0045, -0.03, matte(0x17191b, 0.9), 16).rotation.x = Math.PI / 2;
    const c = new THREE.CatmullRomCurve3([[0, -0.024], [0.006, 0], [-0.012, 0.018], [0.01, 0.034], [0.022, 0.02], [0.03, 0.036]].map(([x, z]) => new THREE.Vector3(x, 0.0014, z)));
    const o = new THREE.Mesh(new THREE.TubeGeometry(c, 40, 0.0009, 6), matte(0x17191b, 0.6));
    o.castShadow = true;
    g.add(o);
    box(g, 0.0016, 0.0008, 0.006, 0.0318, 0.0015, 0.0385, metal(0xc87840), 0.0003, 1);
    return [0.06, 0.09];
  },
  ring(g) {
    box(g, 0.05, 0.022, 0.05, 0, 0.011, 0, matte(0x5a1424, 0.8), 0.004, 3);
    box(g, 0.043, 0.004, 0.043, 0, 0.0215, 0, matte(0xe9e2d6, 0.9), 0.002);
    const l = box(g, 0.05, 0.05, 0.012, 0, 0.044, -0.029, matte(0x5a1424, 0.8), 0.004, 3);
    l.rotation.x = -0.25;
    ring(g, 0.0095, 0.0011, 0, 0.0285, 0.002, metal(0xe3e6e9, 0.12), false);
    const d = new THREE.Mesh(new THREE.OctahedronGeometry(0.0042), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.02, metalness: 0.5, flatShading: true }));
    d.position.set(0, 0.0405, 0.002);
    g.add(d);
    return [0.054, 0.066];
  },
  candle(g) {
    cyl(g, 0.0115, 0.0115, 0.1, 0, 0.0115, 0.005, matte(0xf0e8d0, 0.5), 24).rotation.x = Math.PI / 2;
    cyl(g, 0.0009, 0.0009, 0.009, 0, 0.0115, -0.049, matte(0x15120f), 8).rotation.x = Math.PI / 2;
    return [0.026, 0.115];
  },
  whistle(g) {
    const m = metal(0xc9ccd1, 0.2);
    const o = cyl(g, 0.0095, 0.0095, 0.016, 0, 0.0098, 0.012, m);
    o.rotation.z = Math.PI / 2;
    box(g, 0.013, 0.007, 0.03, 0, 0.0145, -0.01, m, 0.0015);
    box(g, 0.009, 0.0012, 0.004, 0, 0.0182, -0.003, matte(0x111111), 0.0004, 1);
    ring(g, 0.0045, 0.0007, 0, 0.0098, 0.026, m, false).rotation.y = Math.PI / 2;
    return [0.026, 0.06];
  },
  vial(g) {
    cyl(g, 0.0155, 0.0155, 0.05, 0, 0.0155, 0.008, new THREE.MeshStandardMaterial({ color: 0xb4682a, transparent: true, opacity: 0.86, roughness: 0.12 })).rotation.x = Math.PI / 2;
    const l = cyl(g, 0.0157, 0.0157, 0.03, 0, 0.0155, 0.01, matte(0xf3f1ea));
    l.rotation.x = Math.PI / 2;
    const s = cyl(g, 0.0158, 0.0158, 0.005, 0, 0.0155, 0.017, matte(0x2b7a8a));
    s.rotation.x = Math.PI / 2;
    cyl(g, 0.0165, 0.0165, 0.013, 0, 0.0165, -0.024, matte(0xf6f6f4, 0.4)).rotation.x = Math.PI / 2;
    return [0.036, 0.07];
  },
  binoculars(g) {
    const m = matte(0x16181a, 0.55);
    for (const s of [-1, 1]) {
      const a = cyl(g, 0.0245, 0.021, 0.06, s * 0.031, 0.025, -0.028, m);
      a.rotation.x = -Math.PI / 2;
      const b = cyl(g, 0.017, 0.0125, 0.045, s * 0.026, 0.025, 0.024, m);
      b.rotation.x = -Math.PI / 2;
      cyl(g, 0.013, 0.013, 0.012, s * 0.026, 0.025, 0.05, matte(0x050505, 0.4)).rotation.x = Math.PI / 2;
      const l = new THREE.Mesh(new THREE.CircleGeometry(0.022, 28), new THREE.MeshStandardMaterial({ color: 0x40305a, roughness: 0.05, metalness: 0.7 }));
      l.rotation.y = Math.PI;
      l.position.set(s * 0.031, 0.025, -0.0585);
      g.add(l);
    }
    box(g, 0.026, 0.009, 0.045, 0, 0.032, 0.002, m, 0.003);
    return [0.115, 0.12];
  },
  medal(g) {
    const m = metal(0xc9cdd2, 0.28);
    cyl(g, 0.0125, 0.0125, 0.002, 0, 0.0015, 0, m, 40).scale.z = 1.25;
    const o = ring(g, 0.0125, 0.0009, 0, 0.0022, 0, m);
    o.scale.y = 1.25;
    ring(g, 0.0032, 0.0006, 0, 0.0016, -0.0185, m);
    const b = matte(0x9aa0a6, 0.5);
    b.metalness = 0.8;
    const f = new THREE.Mesh(new THREE.ConeGeometry(0.0052, 0.013, 14), b);
    f.scale.y = 1;
    f.scale.z = 0.25;
    f.rotation.x = -Math.PI / 2;
    f.position.set(0, 0.0026, 0.002);
    g.add(f);
    const h = new THREE.Mesh(new THREE.SphereGeometry(0.0022, 12, 8), b);
    h.scale.y = 0.4;
    h.position.set(0, 0.0028, -0.006);
    g.add(h);
    const c = new THREE.CatmullRomCurve3([[0, -0.021], [0.02, -0.03], [0.034, -0.008], [0.026, 0.02], [0.006, 0.03], [-0.02, 0.022], [-0.032, 0], [-0.02, -0.026]].map(([x, z]) => new THREE.Vector3(x, 0.0012, z)), true);
    g.add(new THREE.Mesh(new THREE.TubeGeometry(c, 90, 0.0006, 5, true), m));
    return [0.075, 0.07];
  },
  match(g) {
    box(g, 0.0022, 0.0022, 0.042, 0, 0.0012, 0, matte(0xe0c594, 0.8), 0.0003, 1);
    const h = new THREE.Mesh(new THREE.SphereGeometry(0.0021, 12, 8), matte(0x8c1c1c, 0.9));
    h.scale.z = 1.7;
    h.position.set(0, 0.0016, -0.021);
    g.add(h);
    return [0.014, 0.05];
  },
  cigcase(g) {
    const m = metal(0xc6cacf, 0.2);
    box(g, 0.082, 0.009, 0.098, 0, 0.0045, 0, m, 0.0035, 4);
    for (let i = -4; i <= 4; i++) box(g, 0.0006, 0.0004, 0.088, i * 0.0085, 0.0091, 0, metal(0x8f959b, 0.4), 0.0001, 1);
    return [0.086, 0.102];
  },
};

/** Los objetos de la bandeja, repartidos sin pisarse. El origen queda en el centro de la bandeja (.36 × .24 m). */
export function trayItems(kind: 'keys' | 'effects', art?: string): THREE.Group {
  const out = new THREE.Group();
  const names = (art ?? (kind === 'keys' ? 'wallet keys' : 'hanky coins keys')).split(' ');
  const parts = names.flatMap((n) => {
    const [name, arg] = n.split(':');
    const f = ITEMS[name];
    if (!f) return [];
    const g = new THREE.Group();
    const [w, d] = f(g, arg);
    return [{ g, w, d }];
  });
  // En filas de lo que cabe a lo ancho (.26 m).
  const rows: (typeof parts)[] = [[]];
  let w = 0;
  for (const p of parts) {
    if (w && w + p.w > 0.25) {
      rows.push([]);
      w = 0;
    }
    rows[rows.length - 1].push(p);
    w += p.w + 0.014;
  }
  const deep = rows.map((r) => Math.max(0, ...r.map((p) => p.d)));
  let z = -(deep.reduce((a, d) => a + d, 0) + 0.02 * (rows.length - 1)) / 2;
  let n = 0;
  rows.forEach((r, k) => {
    const gap = Math.min(0.03, Math.max(0.008, (0.25 - r.reduce((a, p) => a + p.w, 0)) / Math.max(1, r.length)));
    let x = -(r.reduce((a, p) => a + p.w, 0) + gap * (r.length - 1)) / 2;
    for (const p of r) {
      p.g.position.set(x + p.w / 2, 0, z + deep[k] / 2);
      p.g.rotation.y = [0.1, -0.13, 0.07, -0.09][n++ % 4] * (p.w > 0.08 ? 0.6 : 1);
      x += p.w + gap;
      out.add(p.g);
    }
    z += deep[k] + 0.02;
  });
  return out;
}
/** Los nombres que se pueden poner en el caso (para las pruebas). */
export const TRAY_ITEMS = Object.keys(ITEMS);

/** La esfera del reloj, con las agujas en su hora y, si se rompió, el cristal rajado. */
export function dial(time: string, look: 'steel' | 'gold' | 'smart', broken: boolean): THREE.CanvasTexture {
  const [hh, mm] = time.split(':').map(Number);
  return paint(256, 256, (c) => {
    c.fillStyle = look === 'smart' ? '#06080b' : look === 'gold' ? '#f4ead0' : '#eef0f1';
    c.fillRect(0, 0, 256, 256);
    c.translate(128, 128);
    if (look === 'smart') {
      c.fillStyle = '#e9f4ff';
      c.font = 'bold 74px Helvetica, Arial, sans-serif';
      c.textAlign = 'center';
      c.fillText(time, 0, 6, 190);
      c.strokeStyle = '#ff4252';
      c.lineWidth = 6;
      c.beginPath();
      [[-70, 50], [-34, 50], [-24, 30], [-12, 72], [0, 50], [70, 50]].forEach(([x, y]) => c.lineTo(x, y));
      c.stroke();
      return;
    }
    c.strokeStyle = c.fillStyle = '#1b1b1d';
    for (let i = 0; i < 60; i++) {
      c.save();
      c.rotate((i * Math.PI) / 30);
      c.fillRect(-(i % 5 ? 1 : 3.5), -118, i % 5 ? 2 : 7, i % 5 ? 7 : 20);
      c.restore();
    }
    const hand = (a: number, l: number, w: number, col = '#1b1b1d') => {
      c.save();
      c.rotate(a);
      c.fillStyle = col;
      c.fillRect(-w / 2, -l, w, l + 14);
      c.restore();
    };
    hand((((hh % 12) + mm / 60) * Math.PI) / 6, 62, 11);
    hand((mm * Math.PI) / 30, 98, 7);
    hand(2.1, 104, 2.5, '#b3202e');
    c.beginPath();
    c.arc(0, 0, 8, 0, 7);
    c.fill();
    if (broken) {
      c.strokeStyle = '#ffffffd0';
      let s = 11;
      const R = () => (s = (s * 16807) % 2147483647) / 2147483647;
      for (let i = 0; i < 11; i++) {
        c.lineWidth = 1 + R() * 2.4;
        c.beginPath();
        let [x, y] = [42, -34];
        const a = i * 0.57 + R() * 0.3;
        c.moveTo(x, y);
        for (let k = 0; k < 6; k++) c.lineTo((x += Math.cos(a + (R() - 0.5) * 0.7) * 34), (y += Math.sin(a + (R() - 0.5) * 0.7) * 34));
        c.stroke();
      }
    }
  });
}

/** El reloj de bolsillo, con su cadena. */
export function pocketWatch(time: string): THREE.Group {
  const g = new THREE.Group();
  const m = metal(0xcfa94e, 0.22);
  cyl(g, 0.0235, 0.0235, 0.008, 0, 0.005, 0, [m, new THREE.MeshStandardMaterial({ map: dial(time, 'gold', false), roughness: 0.25 }), m], 48).rotation.y = Math.PI / 2;
  ring(g, 0.0235, 0.0021, 0, 0.0088, 0, m);
  cyl(g, 0.0032, 0.0032, 0.008, 0.028, 0.005, 0, m, 14).rotation.z = Math.PI / 2;
  ring(g, 0.0062, 0.001, 0.037, 0.004, 0, m);
  const c = new THREE.CatmullRomCurve3([[0.043, 0], [0.06, 0.012], [0.062, 0.036], [0.04, 0.045], [0.02, 0.038], [-0.004, 0.05], [-0.03, 0.044]].map(([x, z]) => new THREE.Vector3(x, 0.0014, z)));
  for (let i = 0; i <= 46; i++) {
    const p = c.getPointAt(i / 46);
    const l = new THREE.Mesh(new THREE.TorusGeometry(0.0019, 0.0005, 5, 10), m);
    l.position.copy(p);
    l.rotation.set(i % 2 ? Math.PI / 2 : 0.5, 0, i);
    g.add(l);
  }
  return g;
}

/** El botón arrancado, con su trozo de hilo. */
export function tornButton(art = ''): THREE.Group {
  const g = new THREE.Group();
  const [shape, thread = '#2a2a30'] = art.split(' ');
  const m = metal(shape === 'anchor' ? 0xb08a3e : 0xd9b04a, 0.25);
  cyl(g, 0.0108, 0.0114, 0.003, 0, 0.0018, 0, m, 40);
  ring(g, 0.0103, 0.0009, 0, 0.0034, 0, m);
  const dk = metal(0x6b5122, 0.5);
  if (shape === 'anchor') {
    box(g, 0.0013, 0.0009, 0.0105, 0, 0.0035, 0, dk, 0.0003, 1);
    box(g, 0.0062, 0.0009, 0.0012, 0, 0.0035, -0.003, dk, 0.0003, 1);
    ring(g, 0.0014, 0.0004, 0, 0.0036, -0.0062, dk);
    const a = new THREE.Mesh(new THREE.TorusGeometry(0.0046, 0.0006, 6, 20, Math.PI), dk);
    a.rotation.x = Math.PI / 2;
    a.position.set(0, 0.0035, 0.0012);
    g.add(a);
  } else if (shape === 'star') {
    const p: [number, number][] = [];
    for (let i = 0; i < 10; i++) p.push([Math.sin((i * Math.PI) / 5) * (i % 2 ? 0.0028 : 0.0068), Math.cos((i * Math.PI) / 5) * (i % 2 ? 0.0028 : 0.0068)]);
    flat(g, p, 0.0004, dk).position.y = 0.0032;
  } else for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) cyl(g, 0.0011, 0.0011, 0.0005, x * 0.0026, 0.0034, z * 0.0026, matte(0x15110a), 10);
  const c = new THREE.CatmullRomCurve3([[0, 0.002, 0.004], [0.008, 0.004, 0.012], [0.004, 0.002, 0.02], [0.013, 0.003, 0.026], [0.02, 0.002, 0.022]].map((v) => new THREE.Vector3(...(v as [number, number, number]))));
  g.add(new THREE.Mesh(new THREE.TubeGeometry(c, 30, 0.0006, 5), matte(new THREE.Color(thread).getHex(), 0.9)));
  return g;
}

/** La etiqueta del dedo del pie, con el número de la ficha. */
export function toeTag(n: string): THREE.Mesh {
  const t = paint(256, 150, (c, w, h) => {
    c.fillStyle = '#e9dcb8';
    c.fillRect(0, 0, w, h);
    c.fillStyle = '#7a6a45';
    c.beginPath();
    c.arc(26, h / 2, 9, 0, 7);
    c.fill();
    c.fillStyle = '#2a2216';
    c.font = 'bold 74px "Special Elite", "Courier New", monospace';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText(n, w / 2 + 14, h / 2 - 8);
    c.fillRect(52, h - 30, w - 76, 3);
  });
  const o = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.0008, 0.044), [0, 1, 2, 3, 4, 5].map((i) => (i === 2 ? new THREE.MeshStandardMaterial({ map: t, roughness: 0.8 }) : matte(0xd8caa2))));
  o.castShadow = true;
  return o;
}

/** El dibujo del tatuaje, en blanco sobre transparente: la tinta la pone el sombreador de la piel. */
export function tattooTexture(art: string): THREE.CanvasTexture {
  return paint(256, 256, (c) => {
    c.clearRect(0, 0, 256, 256);
    c.translate(128, 128);
    c.strokeStyle = c.fillStyle = '#fff';
    c.lineWidth = 7;
    c.lineCap = c.lineJoin = 'round';
    const P = (d: string, fill = false) => (fill ? c.fill(new Path2D(d)) : c.stroke(new Path2D(d)));
    const dot = (x: number, y: number, r: number, fill = false) => {
      c.beginPath();
      c.arc(x, y, r, 0, 7);
      if (fill) c.fill();
      else c.stroke();
    };
    switch (art) {
      case 'compass': {
        dot(0, 0, 92);
        dot(0, 0, 76);
        for (let i = 0; i < 8; i++) {
          c.save();
          c.rotate((i * Math.PI) / 4);
          const L = i % 2 ? 58 : 106;
          P(`M0 ${-L} L${i % 2 ? 9 : 15} -14 L0 0 Z`, true);
          P(`M0 ${-L} L${i % 2 ? -9 : -15} -14 L0 0 Z`);
          c.restore();
        }
        break;
      }
      case 'grapes':
        for (let r = 0; r < 5; r++) for (let i = 0; i < 5 - r; i++) dot((i - (4 - r) / 2) * 34, -34 + r * 29, 16);
        P('M0 -52 Q4 -84 20 -104 M8 -76 Q-30 -112 -70 -88 Q-62 -52 -26 -56 Q-6 -58 8 -76');
        break;
      case 'knife':
        P('M-14 -104 Q34 -60 26 44 L-14 44 Z');
        P('M-16 52 L26 52 L22 104 Q4 114 -14 104 Z', true);
        break;
      case 'ankh':
        c.lineWidth = 17;
        P('M0 0 C-58 -44 -38 -104 0 -104 C38 -104 58 -44 0 0 L0 106 M-54 14 L54 14');
        break;
      case 'star': {
        let d = '';
        for (let i = 0; i < 10; i++) d += `${i ? 'L' : 'M'}${Math.sin((i * Math.PI) / 5) * (i % 2 ? 40 : 100)} ${-Math.cos((i * Math.PI) / 5) * (i % 2 ? 40 : 100)} `;
        P(`${d}Z`);
        for (let i = 0; i < 5; i++) {
          c.save();
          c.rotate((i * Math.PI * 2) / 5);
          P('M0 -100 L23.5 -32 L0 0 Z', true);
          c.restore();
        }
        break;
      }
      case 'swallow':
        P('M-104 -40 Q-46 -62 -8 -14 Q18 -78 92 -104 Q70 -42 34 -2 Q56 14 82 12 Q62 30 38 28 Q8 56 -38 98 Q-30 64 -36 56 Q-60 62 -88 58 Q-46 40 -24 14 Q-60 -26 -104 -40 Z', true);
        break;
      case 'edelweiss':
        for (let i = 0; i < 9; i++) {
          c.save();
          c.rotate((i * Math.PI * 2) / 9);
          P(`M0 -22 Q-22 -60 0 ${i % 2 ? -100 : -84} Q22 -60 0 -22`);
          c.restore();
        }
        for (const [x, y] of [[0, 0], [15, 0], [-8, 13], [-8, -13]]) dot(x, y, 7, true);
        break;
      case 'rose':
        P('M0 -30 q-14 -20 6 -28 q26 0 22 26 q-8 28 -36 20 q-26 -16 -14 -46 q18 -30 50 -18 q28 18 16 56 q-22 34 -62 20 q-34 -22 -20 -66');
        P('M-2 10 Q8 60 -8 106 M2 60 Q42 30 64 48 Q46 80 2 66 M-2 78 Q-40 56 -58 74 Q-38 98 -4 88');
        break;
      case 'loco':
        P('M-96 40 L-96 -44 L-44 -44 L-44 -8 L62 -8 L62 40 Z M-82 -30 h24 v20 h-24 Z M34 -8 L28 -52 L56 -52 L50 -8');
        for (const x of [-72, -26, 14, 48]) dot(x, 52, 18);
        P('M62 40 L92 58 L62 58 M44 -66 q14 -24 40 -18 q22 -20 34 4');
        break;
      case 'clapper':
        P('M-90 -18 H90 V84 H-90 Z M-92 -30 L84 -66 L78 -96 L-98 -60 Z');
        for (const x of [-70, -18, 34]) P(`M${x} ${-36 - (x + 92) * 0.2} l22 -26 l22 -4 l-22 26 Z`, true);
        P('M-66 20 H60 M-66 50 H20');
        break;
      case 'eagle':
        P('M0 -46 Q-14 -76 8 -84 Q30 -82 26 -62 L40 -56 L22 -50 Q44 -60 108 -72 Q96 -36 74 -26 Q80 -10 58 -4 Q58 14 34 14 L28 46 L48 84 L0 70 L-48 84 L-28 46 L-34 14 Q-58 14 -58 -4 Q-80 -10 -74 -26 Q-96 -36 -108 -72 Q-44 -60 0 -46 Z', true);
        break;
      default: {
        // Un texto o un número, con letra de imprenta o de mano (~).
        const hand = art.startsWith('~');
        const text = hand ? art.slice(1) : art;
        const words = text.split(' ');
        let size = 110;
        const font = () => `${hand ? 'italic ' : 'bold '}${size}px ${hand ? '"Brush Script MT", "Segoe Script", Georgia, serif' : 'Georgia, serif'}`;
        c.font = font();
        const wide = Math.max(...words.map((w) => c.measureText(w).width));
        size = Math.min(110, (size * 236) / wide);
        c.font = font();
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        words.forEach((w, i) => c.fillText(w, 0, (i - (words.length - 1) / 2) * size * 1.02));
        if (hand) P(`M-90 ${size * 0.55} Q0 ${size * 0.75} 96 ${size * 0.45}`);
      }
    }
  });
}
