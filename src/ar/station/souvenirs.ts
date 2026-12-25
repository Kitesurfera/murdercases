// Los recuerdos de la vitrina (fase 88): los que no son una prueba tal cual (la máscara del Médico, el faro, la
// locomotora, los reyes de ajedrez…) y cómo se coloca cada uno: de pie, o recostado en su atril si es plano.
import * as THREE from 'three';
import { evidenceModel } from '../evidence3d';
import { type Kit, Parts, bx, canvasTex, cyl, lathe, rb } from '../furniture';

const HALF = Math.PI / 2;
const ball = (r: number, a = 20, b = 14) => new THREE.SphereGeometry(r, a, b);
const steel = (k: Kit) => k.plain('#b9bec4', 0.3, 1);
const gold = (k: Kit) => k.plain('#c79a3c', 0.28, 0.95);
const glass = (k: Kit, op = 0.22) => k.mat(`station:cristal:${op}`, () => new THREE.MeshStandardMaterial({ color: '#e6f0f2', roughness: 0.04, metalness: 0.15, transparent: true, opacity: op, depthWrite: false, side: THREE.DoubleSide }));
/** Peana redonda de madera oscura. */
const base = (P: Parts, k: Kit, r: number, h = 0.022) => P.add(lathe([[0, 0], [r, 0], [r, h * 0.6], [r * 0.9, h], [0, h]], 36), k.darkWood(), 0, 0, 0);

/** Una figurita de barro del belén: túnica, capa, cara y lo que lleve en la cabeza. */
function clay(k: Kit, robe: string, cape: string, crown: boolean): THREE.Group {
  const P = new Parts();
  const skin = k.plain('#a5673f', 0.75);
  P.add(lathe([[0, 0], [0.052, 0], [0.05, 0.02], [0.036, 0.1], [0.028, 0.142], [0, 0.146]], 28), k.plain(robe, 0.7), 0, 0, 0);
  const c = new THREE.LatheGeometry([[0.062, 0.004], [0.052, 0.07], [0.038, 0.13], [0.022, 0.156]].map(([x, y]) => new THREE.Vector2(x, y)), 26, HALF * 0.75, Math.PI * 1.25);
  const m = k.mat(`station:capa:${cape}`, () => new THREE.MeshStandardMaterial({ color: cape, roughness: 0.65, side: THREE.DoubleSide }));
  P.add(c, m, 0, 0, 0, [0, 0, 0]);
  P.add(ball(0.027), skin, 0, 0.172, 0);
  for (const s of [-1, 1]) {
    P.add(ball(0.0032, 8, 6), k.plain('#1a120c', 0.4), s * 0.0095, 0.176, 0.0252);
    P.add(new THREE.CapsuleGeometry(0.011, 0.045, 6, 12), k.plain(robe, 0.7), s * 0.032, 0.108, 0.02, [1.1, 0, s * -0.5]);
    P.add(ball(0.0095, 10, 8), skin, s * 0.014, 0.103, 0.045);
  }
  P.add(ball(0.0045, 8, 6), skin, 0, 0.169, 0.028);
  if (crown) {
    P.add(new THREE.CylinderGeometry(0.0275, 0.0245, 0.016, 24, 1, true), k.mat('station:corona', () => new THREE.MeshStandardMaterial({ color: '#d9a93e', roughness: 0.25, metalness: 0.9, side: THREE.DoubleSide })), 0, 0.194, 0);
    for (let i = 0; i < 7; i++) P.add(new THREE.ConeGeometry(0.0065, 0.018, 8), gold(k), Math.sin((i / 7) * 6.283) * 0.0262, 0.21, Math.cos((i / 7) * 6.283) * 0.0262);
    P.add(rb(0.026, 0.018, 0.02, 0.003), gold(k), 0, 0.112, 0.052);
    P.add(lathe([[0.023, 0.158], [0.017, 0.142], [0.004, 0.132]].reverse() as [number, number][], 16), k.plain('#2a1a12', 0.9), 0, 0, 0.007);
  } else {
    // La barretina, caída a un lado
    P.add(ball(0.0275), k.plain('#a8231c', 0.85), 0, 0.182, -0.003);
    P.add(new THREE.CapsuleGeometry(0.013, 0.02, 6, 12), k.plain('#a8231c', 0.85), 0.02, 0.198, 0, [0, 0, 1.1]);
    P.add(new THREE.TorusGeometry(0.025, 0.005, 8, 26), k.plain('#1d1714', 0.9), 0, 0.178, 0, [HALF, 0, 0]);
  }
  P.add(lathe([[0, 0], [0.066, 0], [0.066, 0.01], [0.058, 0.014], [0, 0.014]], 28), k.plain('#6f5a34', 0.95), 0, -0.012, 0);
  return P.build();
}

type Make = (k: Kit) => THREE.Object3D;

const OWN: Record<string, Make> = {
  // La máscara del Médico de la peste, en su soporte
  '🎭': (k) => {
    const P = new Parts();
    base(P, k, 0.062);
    P.add(cyl(0.006, 0.006, 0.12, 10), gold(k), 0, 0.075, -0.02);
    const white = k.mat('station:mascara', () => new THREE.MeshStandardMaterial({ color: '#efe6d2', roughness: 0.42, side: THREE.DoubleSide }));
    P.add(new THREE.SphereGeometry(0.075, 34, 24, Math.PI * 0.02, Math.PI * 0.96, 0.25, 2.35).scale(0.9, 1.2, 0.72), white, 0, 0.19, -0.01);
    const beak = new THREE.CatmullRomCurve3([new THREE.Vector3(0, 0.185, 0.03), new THREE.Vector3(0, 0.172, 0.08), new THREE.Vector3(0, 0.142, 0.125), new THREE.Vector3(0, 0.1, 0.148)]);
    const g = new THREE.TubeGeometry(beak, 26, 1, 20);
    const p = g.attributes.position;
    const o = new THREE.Vector3();
    for (let i = 0; i <= 26; i++) {
      beak.getPointAt(i / 26, o);
      const r = 0.03 * (1 - i / 26) ** 0.7 + 0.0025;
      for (let j = 0; j <= 20; j++) {
        const q = i * 21 + j;
        p.setXYZ(q, o.x + (p.getX(q) - o.x) * r, o.y + (p.getY(q) - o.y) * r, o.z + (p.getZ(q) - o.z) * r);
      }
    }
    g.computeVertexNormals();
    P.add(g, white, 0, 0, 0);
    for (const s of [-1, 1]) {
      P.add(new THREE.TorusGeometry(0.0165, 0.0035, 10, 26), gold(k), s * 0.029, 0.212, 0.043, [-0.1, s * 0.42, 0]);
      P.add(new THREE.CircleGeometry(0.0155, 24), k.plain('#12161a', 0.08, 0.4), s * 0.029, 0.212, 0.0435, [-0.1, s * 0.42, 0]);
      P.add(new THREE.TorusGeometry(0.02, 0.0015, 6, 20, Math.PI), gold(k), s * 0.03, 0.225, 0.0415, [-0.2, s * 0.42, 0]);
    }
    for (let i = 0; i < 9; i++) P.add(ball(0.0025, 8, 6), gold(k), (i - 4) * 0.0125, 0.252 - Math.abs(i - 4) * 0.0022, 0.0375 - Math.abs(i - 4) * 0.0028);
    P.add(rb(0.004, 0.012, 0.13, 0.001), k.plain('#2a1512', 0.8), 0.066, 0.19, -0.04, [0, 0.35, 0]);
    P.add(rb(0.004, 0.012, 0.13, 0.001), k.plain('#2a1512', 0.8), -0.066, 0.19, -0.04, [0, -0.35, 0]);
    return P.build();
  },
  // El faro de Punta Negra
  '🗼': (k) => {
    const P = new Parts();
    P.add(new THREE.IcosahedronGeometry(0.06, 1).scale(1, 0.42, 1), k.plain('#4c4a46', 0.95), 0, 0.012, 0);
    P.add(new THREE.IcosahedronGeometry(0.03, 0).scale(1, 0.6, 1), k.plain('#5b5852', 0.95), 0.045, 0.012, 0.025);
    const [w, r] = [k.plain('#f0ebdf', 0.5), k.plain('#b3271f', 0.5)];
    const at = (y: number) => 0.036 - (y / 0.17) * 0.015;
    for (let i = 0; i < 5; i++) P.add(cyl(at((i + 1) * 0.034), at(i * 0.034), 0.034, 30), i % 2 ? r : w, 0, 0.045 + i * 0.034, 0);
    P.add(cyl(0.031, 0.024, 0.007, 30), k.plain('#23272b', 0.5), 0, 0.203, 0);
    P.add(new THREE.TorusGeometry(0.03, 0.0011, 6, 30), k.plain('#23272b', 0.5), 0, 0.22, 0, [HALF, 0, 0]);
    for (let i = 0; i < 12; i++) P.add(cyl(0.0009, 0.0009, 0.015, 5), k.plain('#23272b', 0.5), Math.cos(i * 0.5236) * 0.03, 0.213, Math.sin(i * 0.5236) * 0.03);
    P.add(cyl(0.009, 0.009, 0.022, 14), k.mat('station:farol', () => new THREE.MeshStandardMaterial({ color: '#fff2c4', emissive: '#ffd66e', emissiveIntensity: 1.8 })), 0, 0.219, 0);
    P.add(new THREE.CylinderGeometry(0.0165, 0.0165, 0.028, 20, 1, true), glass(k, 0.3), 0, 0.22, 0);
    P.add(lathe([[0.021, 0], [0.013, 0.013], [0.002, 0.02], [0, 0.03]], 24), r, 0, 0.234, 0);
    P.add(rb(0.013, 0.026, 0.004, 0.002), k.plain('#3b2a1c', 0.7), 0, 0.045, 0.0345);
    return P.build();
  },
  // La locomotora del último tren, en su trozo de vía
  '🚂': (k) => {
    const P = new Parts();
    const [g, b, m, r] = [k.plain('#1f3f33', 0.35, 0.2), k.plain('#17181a', 0.45, 0.3), gold(k), k.plain('#8e2620', 0.5)];
    P.add(rb(0.25, 0.016, 0.085, 0.004), k.darkWood(), 0, 0.008, 0);
    for (const z of [-0.024, 0.024]) P.add(bx(0.24, 0.005, 0.004), steel(k), 0, 0.019, z);
    P.add(rb(0.19, 0.012, 0.05, 0.003), r, 0, 0.05, 0);
    P.add(cyl(0.0265, 0.0265, 0.115, 28), g, -0.028, 0.083, 0, [0, 0, HALF]);
    for (const x of [-0.075, -0.045, -0.01]) P.add(new THREE.TorusGeometry(0.0268, 0.0016, 8, 30), m, x, 0.083, 0, [0, HALF, 0]);
    P.add(cyl(0.028, 0.028, 0.008, 28), b, -0.089, 0.083, 0, [0, 0, HALF]);
    P.add(cyl(0.009, 0.009, 0.004, 16), m, -0.095, 0.083, 0, [0, 0, HALF]);
    P.add(lathe([[0.007, 0], [0.008, 0.026], [0.013, 0.036], [0.013, 0.041], [0, 0.041]], 20), b, -0.066, 0.106, 0);
    P.add(ball(0.0105), m, -0.026, 0.111, 0);
    P.add(rb(0.056, 0.068, 0.058, 0.004), g, 0.058, 0.088, 0);
    P.add(rb(0.07, 0.006, 0.07, 0.003), b, 0.058, 0.125, 0);
    for (const z of [-1, 1]) {
      P.add(rb(0.026, 0.024, 0.002, 0.001), k.plain('#e9d9a6', 0.4), 0.058, 0.101, z * 0.0295);
      for (const [x, q] of [[-0.066, 0.012], [-0.034, 0.012], [0.012, 0.019], [0.058, 0.019]] as const) {
        P.add(new THREE.TorusGeometry(q - 0.002, 0.0026, 8, 24), r, x, 0.021 + q, z * 0.03);
        P.add(cyl(0.003, 0.003, 0.006, 10), m, x, 0.021 + q, z * 0.03, [HALF, 0, 0]);
        for (let i = 0; i < 3; i++) P.add(bx(0.0016, q * 1.8, 0.0016), r, x, 0.021 + q, z * 0.03, [0, 0, i * 1.047]);
      }
      P.add(rb(0.064, 0.004, 0.003, 0.001), steel(k), 0.035, 0.034, z * 0.036);
    }
    P.add(new THREE.ConeGeometry(0.03, 0.03, 4, 1).rotateY(Math.PI / 4).scale(0.7, 1, 1), r, -0.103, 0.036, 0, [0, 0, HALF * 0.8]);
    return P.build();
  },
  // Jaque mate: el rey blanco en pie y el negro caído
  '♟️': (k) => {
    const P = new Parts();
    const board = canvasTex(256, 256, (g) => {
      for (let i = 0; i < 16; i++) {
        g.fillStyle = (i + (i >> 2)) % 2 ? '#5b3219' : '#dcc08c';
        g.fillRect((i % 4) * 64, (i >> 2) * 64, 64, 64);
      }
    });
    P.add(rb(0.2, 0.014, 0.17, 0.004), k.darkWood(), 0, 0.007, 0);
    const king = (m: THREE.Material, x: number, y: number, z: number, rot: [number, number, number]) => {
      const q = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...rot));
      const add = (geo: THREE.BufferGeometry, yy: number) => P.add(geo.translate(0, yy, 0).applyMatrix4(q), m, x, y, z);
      add(lathe([[0, 0], [0.026, 0], [0.026, 0.009], [0.019, 0.018], [0.02, 0.022], [0.0115, 0.04], [0.0095, 0.085], [0.0165, 0.092], [0.0105, 0.098], [0.0155, 0.12], [0.011, 0.126], [0, 0.129]], 30), 0);
      add(bx(0.0045, 0.02, 0.0045), 0.138);
      add(bx(0.014, 0.0045, 0.0045), 0.139);
    };
    king(k.plain('#e6d6b0', 0.3), -0.045, 0.0155, -0.015, [0, 0.3, 0]);
    king(k.plain('#241712', 0.25), 0.075, 0.041, 0.035, [0, 0.35, HALF - 0.09]);
    const g = P.build();
    const top = new THREE.Mesh(new THREE.PlaneGeometry(0.188, 0.158), new THREE.MeshStandardMaterial({ map: board, roughness: 0.35 }));
    top.rotation.x = -HALF;
    top.position.y = 0.0146;
    g.add(top);
    return g;
  },
  // La cometa del levante
  '🪁': (k) => {
    const P = new Parts();
    base(P, k, 0.05);
    P.add(cyl(0.003, 0.003, 0.15, 8), steel(k), 0, 0.09, -0.012);
    const cols = ['#d9472b', '#f0b429', '#2f7fb8', '#efe7d2'];
    const [top, bot, l, r, c] = [[0, 0.13], [0, -0.13], [-0.08, 0.035], [0.08, 0.035], [0, 0.035]];
    [[top, l], [r, top], [l, bot], [bot, r]].forEach(([a, b], i) => {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute([...c, 0.012, ...a, 0, ...b, 0].map((v) => v), 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 0, 1], 2));
      g.computeVertexNormals();
      P.add(g, k.mat(`station:cometa:${i}`, () => new THREE.MeshStandardMaterial({ color: cols[i], roughness: 0.6, side: THREE.DoubleSide })), 0, 0.185, 0, [-0.12, 0, 0.16]);
    });
    P.add(cyl(0.0018, 0.0018, 0.26, 6), k.wood(), 0, 0.185, -0.003, [-0.12, 0, 0.16]);
    P.add(cyl(0.0018, 0.0018, 0.16, 6), k.wood(), -0.005, 0.219, -0.006, [0, 0, HALF + 0.16]);
    const tail = new THREE.CatmullRomCurve3([[0.021, 0.057, 0.014], [0.05, 0.04, 0.03], [0.075, 0.06, 0.03], [0.1, 0.035, 0.035], [0.115, 0.012, 0.05]].map((v) => new THREE.Vector3(...(v as [number, number, number]))));
    P.add(new THREE.TubeGeometry(tail, 30, 0.0012, 6), k.plain('#efe7d2', 0.8), 0, 0, 0);
    for (let i = 1; i < 5; i++) {
      const p = tail.getPointAt(i / 5);
      for (const s of [-1, 1]) P.add(new THREE.ConeGeometry(0.006, 0.015, 8), k.plain(cols[i % 3], 0.7), p.x + s * 0.0075, p.y, p.z, [0, 0, s * HALF]);
    }
    return P.build();
  },
  // La bola de nieve con el refugio
  '🏔️': (k) => {
    const P = new Parts();
    P.add(lathe([[0, 0], [0.066, 0], [0.066, 0.012], [0.056, 0.02], [0.054, 0.036], [0, 0.036]], 40), k.darkWood(), 0, 0, 0);
    P.add(rb(0.044, 0.012, 0.004, 0.002), gold(k), 0, 0.027, 0.054);
    const snow = k.plain('#f4f7fa', 0.85);
    P.add(new THREE.SphereGeometry(0.056, 28, 10, 0, 7, 0, HALF).scale(1, 0.2, 1), snow, 0, 0.044, 0);
    const rock = k.plain('#5d6873', 0.9);
    for (const [x, z, h, r] of [[-0.012, -0.022, 0.064, 0.034], [0.022, -0.018, 0.046, 0.026]] as const) {
      P.add(new THREE.ConeGeometry(r, h, 7), rock, x, 0.047 + h / 2, z);
      P.add(new THREE.ConeGeometry(r * 0.47, h * 0.47, 7), snow, x, 0.048 + h * 0.775, z);
    }
    P.add(rb(0.024, 0.015, 0.018, 0.001), k.plain('#7b4a29', 0.8), -0.006, 0.06, 0.02);
    for (const s of [-1, 1]) P.add(bx(0.028, 0.003, 0.016), snow, -0.006, 0.0715, 0.02 + s * 0.0055, [s * 0.75, 0, 0]);
    P.add(rb(0.005, 0.006, 0.002, 0.001), k.mat('station:ventanita', () => new THREE.MeshStandardMaterial({ color: '#ffd98a', emissive: '#ffb84a', emissiveIntensity: 1.6 })), -0.003, 0.061, 0.0295);
    for (const [x, z] of [[0.022, 0.022], [-0.03, 0.012]] as const) for (let i = 0; i < 3; i++) P.add(new THREE.ConeGeometry(0.0085 - i * 0.002, 0.012, 9), k.plain('#2f5a3f', 0.9), x, 0.06 + i * 0.0075, z);
    for (let i = 0; i < 46; i++) {
      const a = i * 2.4;
      const y = ((i * 0.618) % 1) * 1.5 - 0.5;
      const r = Math.sqrt(Math.max(0, 1 - y * y)) * 0.049 * ((i * 0.37) % 1);
      P.add(ball(0.0012, 5, 4), snow, Math.cos(a) * r, 0.096 + y * 0.048, Math.sin(a) * r);
    }
    P.add(ball(0.06, 40, 28), glass(k, 0.16), 0, 0.092, 0);
    return P.build();
  },
  // El robot de Código Medianoche
  '🤖': (k) => {
    const P = new Parts();
    const [b, d, r] = [k.plain('#8fa3ac', 0.35, 0.6), k.plain('#2b3338', 0.5, 0.3), k.plain('#b23a26', 0.4, 0.2)];
    const eye = k.mat('station:ojo', () => new THREE.MeshStandardMaterial({ color: '#7ff0c0', emissive: '#38d79a', emissiveIntensity: 1.6 }));
    for (const s of [-1, 1]) {
      P.add(rb(0.036, 0.016, 0.052, 0.005), d, s * 0.025, 0.008, 0.005);
      P.add(cyl(0.011, 0.012, 0.04, 14), b, s * 0.025, 0.035, 0);
      P.add(ball(0.0125), d, s * 0.057, 0.112, 0);
      P.add(cyl(0.008, 0.009, 0.046, 12), b, s * 0.064, 0.086, 0.006, [-0.2, 0, s * 0.18]);
      P.add(new THREE.TorusGeometry(0.0095, 0.0035, 8, 18, Math.PI * 1.45), r, s * 0.069, 0.057, 0.012, [0, 0, Math.PI * 0.78]);
      P.add(cyl(0.0095, 0.0095, 0.006, 20), eye, s * 0.0155, 0.166, 0.0265, [HALF, 0, 0]);
      P.add(new THREE.TorusGeometry(0.0105, 0.002, 8, 22), d, s * 0.0155, 0.166, 0.0285);
      P.add(cyl(0.006, 0.006, 0.008, 14), r, s * 0.036, 0.163, 0, [0, 0, HALF]);
    }
    P.add(rb(0.094, 0.076, 0.056, 0.008), b, 0, 0.09, 0);
    P.add(rb(0.05, 0.03, 0.003, 0.002), d, 0, 0.1, 0.0285);
    for (let i = 0; i < 3; i++) P.add(cyl(0.0042, 0.0042, 0.004, 12), [r, gold(k), eye][i], -0.015 + i * 0.015, 0.1, 0.031, [HALF, 0, 0]);
    P.add(cyl(0.012, 0.012, 0.012, 16), d, 0, 0.133, 0);
    P.add(rb(0.068, 0.05, 0.05, 0.008), b, 0, 0.161, 0);
    for (let i = 0; i < 5; i++) P.add(bx(0.0035, 0.007, 0.002), d, -0.012 + i * 0.006, 0.146, 0.026);
    P.add(cyl(0.0014, 0.0014, 0.026, 6), steel(k), 0, 0.198, 0);
    P.add(ball(0.005, 12, 8), r, 0, 0.212, 0);
    return P.build();
  },
  // El cohete de la noche de San Juan
  '🎆': (k) => {
    const P = new Parts();
    base(P, k, 0.045);
    const wrap = canvasTex(256, 128, (g) => {
      g.fillStyle = '#b3261e';
      g.fillRect(0, 0, 256, 128);
      g.fillStyle = '#e8c56a';
      for (let i = 0; i < 9; i++) {
        g.save();
        g.translate(18 + (i % 5) * 55, i < 5 ? 36 : 92);
        g.beginPath();
        for (let q = 0; q < 10; q++) g.lineTo(Math.cos((q * Math.PI) / 5) * (q % 2 ? 7 : 17), Math.sin((q * Math.PI) / 5) * (q % 2 ? 7 : 17));
        g.fill();
        g.restore();
      }
    });
    const m = k.mat('station:cohete', () => new THREE.MeshStandardMaterial({ map: wrap, roughness: 0.55 }));
    P.add(cyl(0.0026, 0.0026, 0.24, 8), k.wood(), 0.019, 0.135, -0.008);
    P.add(cyl(0.021, 0.021, 0.1, 26), m, 0, 0.165, 0);
    for (const y of [0.116, 0.214]) P.add(cyl(0.022, 0.022, 0.005, 26), gold(k), 0, y, 0);
    P.add(new THREE.ConeGeometry(0.0235, 0.045, 26), k.plain('#243f6b', 0.45), 0, 0.239, 0);
    const fuse = new THREE.CatmullRomCurve3([[0, 0.115, 0], [0, 0.095, 0.004], [0.008, 0.078, 0.014], [0.002, 0.062, 0.022]].map((v) => new THREE.Vector3(...(v as [number, number, number]))));
    P.add(new THREE.TubeGeometry(fuse, 18, 0.0016, 6), k.plain('#d8cba8', 0.9), 0, 0, 0);
    return P.build();
  },
  // El abanico de las bulerías
  '🪭': (k) => {
    const P = new Parts();
    base(P, k, 0.05);
    P.add(rb(0.012, 0.03, 0.026, 0.003), gold(k), 0, 0.032, 0);
    const [R0, R1, A] = [0.062, 0.15, 2.5];
    const n = 24;
    const pos: number[] = [];
    const uv: number[] = [];
    const idx: number[] = [];
    for (let i = 0; i <= n; i++) {
      const a = HALF + A / 2 - (i / n) * A;
      const z = i % 2 ? 0.0035 : -0.0035;
      for (const [r, v] of [[R0, 0], [R1, 1]] as const) {
        pos.push(Math.cos(a) * r, Math.sin(a) * r, z);
        uv.push(i / n, v);
      }
      if (i < n) idx.push(i * 2, i * 2 + 2, i * 2 + 1, i * 2 + 1, i * 2 + 2, i * 2 + 3);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(idx);
    g.computeVertexNormals();
    const cloth = canvasTex(1024, 256, (c) => {
      c.fillStyle = '#8f1c22';
      c.fillRect(0, 0, 1024, 256);
      c.fillStyle = '#e2b655';
      c.fillRect(0, 0, 1024, 14);
      for (let i = 0; i < 7; i++) {
        const x = 90 + i * 140;
        const y = 120 + (i % 2) * 30;
        for (let q = 0; q < 7; q++) {
          c.fillStyle = q % 2 ? '#f0d9c8' : '#e58d86';
          c.beginPath();
          c.ellipse(x + Math.cos(q * 0.9) * 20, y + Math.sin(q * 0.9) * 20, 21, 13, q * 0.9, 0, 7);
          c.fill();
        }
        c.fillStyle = '#e2b655';
        c.beginPath();
        c.arc(x, y, 10, 0, 7);
        c.fill();
      }
    });
    P.add(g, k.mat('station:abanico', () => new THREE.MeshStandardMaterial({ map: cloth, roughness: 0.7, side: THREE.DoubleSide })), 0, 0.05, 0);
    for (let i = 0; i <= 12; i++) {
      const a = HALF + A / 2 - (i / 12) * A;
      P.add(rb(0.0045, 0.075, 0.0016, 0.0006), k.plain('#1c120c', 0.4), Math.cos(a) * 0.036, 0.05 + Math.sin(a) * 0.036, i * 0.0004 - 0.002, [0, 0, a - HALF]);
    }
    P.add(cyl(0.004, 0.004, 0.012, 14), gold(k), 0, 0.05, 0, [HALF, 0, 0]);
    return P.build();
  },
  // Las fichas de la banca rota
  '🎰': (k) => {
    const P = new Parts();
    const chip = (c: string, x: number, z: number, n: number) => {
      for (let i = 0; i < n; i++) {
        const [dx, dz] = [Math.sin(i * 2.3) * 0.0016, Math.cos(i * 1.7) * 0.0016];
        P.add(cyl(0.024, 0.024, 0.0062, 34), k.plain(c, 0.45), x + dx, 0.0035 + i * 0.0068, z + dz);
        for (let q = 0; q < 6; q++) P.add(bx(0.0075, 0.0064, 0.002), k.plain('#f0e8d6', 0.5), x + dx + Math.sin(q * 1.047 + i) * 0.0235, 0.0035 + i * 0.0068, z + dz + Math.cos(q * 1.047 + i) * 0.0235, [0, q * 1.047 + i, 0]);
      }
      P.add(new THREE.CircleGeometry(0.0145, 26), k.plain('#f0e8d6', 0.6), x, 0.0068 * n + 0.0004, z, [-HALF, 0, 0]);
    };
    chip('#a8231f', -0.055, -0.01, 15);
    chip('#1f3f7a', 0, -0.022, 21);
    chip('#17181a', 0.055, -0.006, 10);
    chip('#2f7a48', 0.012, 0.038, 5);
    P.add(cyl(0.024, 0.024, 0.0062, 34), k.plain('#c79a3c', 0.4, 0.4), 0.075, 0.021, 0.048, [1.15, 0, -0.2]);
    return P.build();
  },
  // El cencerro del Albula
  '🔔': (k) => {
    const P = new Parts();
    const br = k.plain('#a77b34', 0.35, 0.9);
    P.add(lathe([[0.066, 0], [0.07, 0.006], [0.062, 0.014], [0.053, 0.05], [0.046, 0.092], [0.03, 0.115], [0, 0.12]], 40), br, 0, 0.012, 0);
    P.add(new THREE.TorusGeometry(0.0655, 0.0032, 8, 42), gold(k), 0, 0.024, 0, [HALF, 0, 0]);
    P.add(ball(0.012), k.plain('#3a3a3c', 0.5, 0.7), 0.01, 0.012, 0.02);
    P.add(new THREE.TorusGeometry(0.02, 0.0045, 10, 24, Math.PI), br, 0, 0.13, 0);
    P.add(new THREE.TorusGeometry(0.052, 0.012, 10, 40, Math.PI).scale(1, 1, 1.9), k.leather('#8f5a34'), 0, 0.15, 0);
    for (let i = 0; i < 5; i++) P.add(cyl(0.0045, 0.0045, 0.003, 12), k.plain(i % 2 ? '#c9342a' : '#f0e8d6', 0.5), Math.cos(0.5 + i * 0.535) * 0.053, 0.15 + Math.sin(0.5 + i * 0.535) * 0.053, 0.0235, [HALF, 0, 0]);
    const cross = k.plain('#f0e8d6', 0.6);
    P.add(cyl(0.017, 0.017, 0.002, 26), k.plain('#b3271f', 0.5), 0, 0.07, 0.0515, [HALF - 0.16, 0, 0]);
    P.add(bx(0.018, 0.0055, 0.002), cross, 0, 0.07, 0.0528, [-0.16, 0, 0]);
    P.add(bx(0.0055, 0.018, 0.002), cross, 0, 0.07, 0.0528, [-0.16, 0, 0]);
    return P.build();
  },
  // La noria del Tibidabo
  '🎡': (k) => {
    const P = new Parts();
    P.add(rb(0.15, 0.014, 0.085, 0.004), k.darkWood(), 0, 0.007, 0);
    const red = k.plain('#a92c22', 0.45, 0.2);
    const [cy, R] = [0.15, 0.1];
    for (const z of [-0.024, 0.024]) {
      for (const s of [-1, 1]) P.add(cyl(0.0032, 0.0032, 0.146, 10), steel(k), s * 0.026, 0.083, z, [0, 0, s * 0.37]);
      P.add(new THREE.TorusGeometry(R, 0.0026, 8, 54), red, 0, cy, z * 0.62);
      P.add(new THREE.TorusGeometry(R * 0.55, 0.0016, 8, 40), red, 0, cy, z * 0.62);
      for (let i = 0; i < 5; i++) P.add(cyl(0.0014, 0.0014, R * 2, 6), gold(k), 0, cy, z * 0.62, [0, 0, i * 0.6283]);
    }
    P.add(cyl(0.007, 0.007, 0.056, 16), gold(k), 0, cy, 0, [HALF, 0, 0]);
    const cols = ['#e3b23c', '#2f7fb8', '#4c8f5a', '#efe7d2', '#d9722b'];
    for (let i = 0; i < 10; i++) {
      const a = i * 0.6283;
      const [x, y] = [Math.cos(a) * R, cy + Math.sin(a) * R];
      P.add(rb(0.021, 0.013, 0.02, 0.003), k.plain(cols[i % 5], 0.5), x, y - 0.017, 0);
      P.add(rb(0.024, 0.003, 0.022, 0.0014), k.plain('#f0e8d6', 0.6), x, y - 0.002, 0);
      for (const s of [-1, 1]) P.add(cyl(0.0008, 0.0008, 0.012, 5), steel(k), x + s * 0.0095, y - 0.007, 0.008);
    }
    return P.build();
  },
  // La rosa, en su campana de cristal
  '🌹': (k) => {
    const P = new Parts();
    base(P, k, 0.06, 0.026);
    const st = new THREE.CatmullRomCurve3([[0.006, 0.026, 0], [-0.004, 0.08, 0.004], [0.002, 0.13, 0], [0, 0.158, 0.004]].map((v) => new THREE.Vector3(...(v as [number, number, number]))));
    P.add(new THREE.TubeGeometry(st, 22, 0.0024, 8), k.plain('#3b6335', 0.7), 0, 0, 0);
    const petal = k.mat('station:petalo', () => new THREE.MeshStandardMaterial({ color: '#a3131f', roughness: 0.6, side: THREE.DoubleSide }));
    for (let i = 0; i < 17; i++) {
      const t = i / 16;
      const g = new THREE.SphereGeometry(0.011 + t * 0.0125, 12, 8, 0, 2.1, 0.2, 1.45);
      P.add(g, petal, 0, 0.166 - t * 0.006, 0.004, [t * 0.42, i * 2.4, 0]);
    }
    for (let i = 0; i < 5; i++) P.add(new THREE.ConeGeometry(0.004, 0.018, 6), k.plain('#3b6335', 0.7), Math.cos(i * 1.257) * 0.01, 0.158, 0.004 + Math.sin(i * 1.257) * 0.01, [Math.sin(i * 1.257) * 1.9, 0, -Math.cos(i * 1.257) * 1.9]);
    const leaf = k.mat('station:hojita', () => new THREE.MeshStandardMaterial({ color: '#3f7044', roughness: 0.5, side: THREE.DoubleSide }));
    for (const [y, r] of [[0.085, 0.4], [0.115, 3.4]] as const) P.add(new THREE.CircleGeometry(0.02, 16).scale(1, 0.52, 1).translate(0.021, 0, 0), leaf, 0, y, 0, [-0.7, r, 0.35]);
    for (const [x, z] of [[0.028, 0.024], [-0.03, 0.018]] as const) P.add(new THREE.SphereGeometry(0.011, 10, 6, 0, 3, 0.3, 1).scale(1, 0.4, 1), petal, x, 0.024, z);
    P.add(lathe([[0.051, 0], [0.051, 0.12], [0.044, 0.16], [0.027, 0.185], [0.004, 0.194]], 40), glass(k, 0.15), 0, 0.026, 0);
    P.add(ball(0.006, 14, 10), glass(k, 0.5), 0, 0.226, 0);
    return P.build();
  },
  // La cruz de la procesión, en su pie
  '✝️': (k) => {
    const P = new Parts();
    base(P, k, 0.052, 0.026);
    P.add(cyl(0.0055, 0.007, 0.08, 14), k.wood(), 0, 0.066, 0);
    P.add(ball(0.0125), gold(k), 0, 0.112, 0);
    const g = gold(k);
    P.add(rb(0.015, 0.125, 0.009, 0.003), g, 0, 0.182, 0);
    P.add(rb(0.088, 0.015, 0.009, 0.003), g, 0, 0.202, 0);
    for (const [x, y] of [[0, 0.248], [-0.047, 0.202], [0.047, 0.202]]) for (const [a, b] of [[0, 0.006], [-0.006, 0], [0.006, 0], [0, -0.005]]) P.add(ball(0.0062, 12, 8), g, x + a, y + b, 0);
    P.add(new THREE.TorusGeometry(0.0225, 0.0022, 8, 34), g, 0, 0.202, 0);
    for (let i = 0; i < 8; i++) P.add(new THREE.ConeGeometry(0.0022, 0.016, 6), g, Math.cos(i * 0.785 + 0.39) * 0.03, 0.202 + Math.sin(i * 0.785 + 0.39) * 0.03, 0, [0, 0, i * 0.785 + 0.39 - HALF]);
    P.add(ball(0.0055, 14, 10), k.plain('#8e1722', 0.12, 0.2), 0, 0.202, 0.005);
    return P.build();
  },
  // La aljaba, con sus flechas
  '🏹': (k) => {
    const P = new Parts();
    base(P, k, 0.05);
    const hide = k.leather('#9a6238');
    P.add(lathe([[0, 0], [0.022, 0], [0.026, 0.01], [0.034, 0.15], [0.036, 0.155], [0.032, 0.155], [0.024, 0.02], [0, 0.02]], 30), hide, 0, 0.022, 0);
    for (const [y, r] of [[0.045, 0.0275], [0.155, 0.0355]]) P.add(new THREE.TorusGeometry(r, 0.0032, 8, 34), gold(k), 0, y, 0, [HALF, 0, 0]);
    for (let i = 0; i < 5; i++) {
      const a = i * 1.257 + 0.3;
      const [x, z, h] = [Math.cos(a) * 0.015, Math.sin(a) * 0.015, 0.23 + (i % 3) * 0.012];
      P.add(cyl(0.0017, 0.0017, 0.13, 6), k.wood(), x * 1.3, h - 0.045, z * 1.3, [z * 2.5, 0, -x * 2.5]);
      for (let q = 0; q < 3; q++) P.add(rb(0.0135, 0.036, 0.0008, 0.0003).translate(0.0065, 0, 0), k.plain(q ? '#efe7d2' : '#b3271f', 0.8), x * 1.5, h - 0.012, z * 1.5, [z * 2.5, q * 2.09 + a, -x * 2.5]);
    }
    return P.build();
  },
  // El ánfora de la sala 12, entera y repintada
  '🏺': (k) => {
    const P = new Parts();
    base(P, k, 0.05);
    const paint = canvasTex(1024, 512, (g) => {
      g.fillStyle = '#c9793f';
      g.fillRect(0, 0, 1024, 512);
      g.fillStyle = '#1b1511';
      for (const y of [40, 66, 170, 372, 398, 470]) g.fillRect(0, y, 1024, y === 470 ? 42 : 10);
      // Greca y, en medio, ojos de Horus
      for (let x = 0; x < 1024; x += 64) {
        g.lineWidth = 8;
        g.strokeStyle = '#1b1511';
        g.beginPath();
        g.moveTo(x, 150);
        g.lineTo(x, 92);
        g.lineTo(x + 46, 92);
        g.lineTo(x + 46, 132);
        g.lineTo(x + 24, 132);
        g.lineTo(x + 24, 114);
        g.stroke();
      }
      for (let i = 0; i < 4; i++) {
        const x = 128 + i * 256;
        g.lineWidth = 11;
        g.beginPath();
        g.ellipse(x, 270, 66, 34, 0, 0, 7);
        g.stroke();
        g.beginPath();
        g.arc(x, 270, 20, 0, 7);
        g.fill();
        g.beginPath();
        g.moveTo(x - 74, 216);
        g.quadraticCurveTo(x, 186, x + 82, 226);
        g.moveTo(x + 8, 304);
        g.lineTo(x + 8, 350);
        g.moveTo(x - 20, 302);
        g.quadraticCurveTo(x - 40, 350, x - 78, 340);
        g.stroke();
      }
    });
    const m = k.mat('station:anfora', () => new THREE.MeshStandardMaterial({ map: paint, roughness: 0.55 }));
    P.add(lathe([[0.024, 0], [0.026, 0.008], [0.018, 0.018], [0.036, 0.05], [0.057, 0.1], [0.055, 0.135], [0.03, 0.172], [0.02, 0.19], [0.022, 0.212], [0.031, 0.222]], 44), m, 0, 0.022, 0);
    P.add(cyl(0.026, 0.026, 0.003, 26), k.plain('#120d0a', 1), 0, 0.239, 0);
    for (const s of [-1, 1]) {
      const h = new THREE.CatmullRomCurve3([[0.021, 0.226, 0], [0.05, 0.224, 0], [0.062, 0.195, 0], [0.05, 0.166, 0]].map(([x, y, z]) => new THREE.Vector3(s * x, y, z)));
      P.add(new THREE.TubeGeometry(h, 20, 0.0044, 10), k.plain('#1b1511', 0.5), 0, 0, 0);
    }
    return P.build();
  },
  '🪆': (k) => clay(k, '#e9e2d0', '#5a4632', false),
  '👑': (k) => clay(k, '#7c2036', '#27407a', true),
  '🧺': (k) => clay(k, '#4f6f8a', '#b9853f', false),
};

/** Los que se hacen aquí, y no con el modelo de la prueba. */
export const ownSouvenirs = Object.keys(OWN);

/** Cómo se pone de pie lo que en una escena del crimen está tirado (giro en z), o si se recuesta aunque sea grueso. */
const UP: Record<string, number> = { '🍾': -HALF, '🍷': -HALF, '🥂': -HALF, '🕯️': -HALF, '🏆': -HALF, '🎩': -HALF, '🐑': -HALF, '💄': HALF, '🎤': -HALF, '🎻': HALF };
const LEAN = new Set(['🕰️']);

/** Un objeto de la vitrina: lo pequeño, algo ampliado; lo plano, recostado en su atril para verlo de frente. */
export function onStand(kit: Kit, emoji: string, seed: number): { item: THREE.Group; stand: THREE.Object3D | null; size: number; h: number } {
  const raw = OWN[emoji]?.(kit) ?? evidenceModel(kit, { emoji, label: '' } as never, seed);
  if (UP[emoji]) raw.rotation.z = UP[emoji];
  // El violín, de cara y no de canto
  if (emoji === '🎻') raw.rotation.set(HALF, 0, HALF, 'YXZ');
  const obj = new THREE.Group();
  obj.add(raw);
  if (emoji === '🥂') {
    const two = raw.clone();
    two.position.set(0.05, 0, 0.03);
    raw.position.x -= 0.05;
    obj.add(two);
  }
  // Centrado y apoyado
  let box = new THREE.Box3().setFromObject(obj);
  const c = box.getCenter(new THREE.Vector3());
  for (const ch of obj.children) ch.position.sub(new THREE.Vector3(c.x, box.min.y, c.z));
  box = new THREE.Box3().setFromObject(obj);
  const s = box.getSize(new THREE.Vector3());
  const flat = LEAN.has(emoji) || (!OWN[emoji] && !UP[emoji] && s.y < 0.3 * Math.max(s.x, s.z));
  const [mw, mh] = [0.27, 0.31];
  let k = Math.min(1, mw / Math.max(s.x, flat ? 0 : s.z), mh / (flat ? s.z * 0.92 + s.y : s.y));
  const big = Math.max(s.x, s.y, s.z) * k;
  const want = OWN[emoji] ? 0.24 : UP[emoji] ? 0.2 : 0.13;
  if (big < want) k = Math.min(k * Math.min(2.6, want / big), mw / s.x, mh / (flat ? s.z : s.y));
  obj.scale.setScalar(k);
  const item = new THREE.Group();
  item.add(obj);
  const size = Math.max(s.x, s.y, s.z) * k;
  if (!flat) return { item, stand: null, size, h: s.y * k };
  // El atril: una cuña forrada de lino claro, con su tope de latón
  const tilt = 1.02;
  const len = s.z * k;
  const w = Math.min(0.28, Math.max(0.08, s.x * k * 0.9));
  item.rotation.x = tilt;
  item.position.set(0, (Math.sin(tilt) * len) / 2 + 0.014, -0.012);
  const [dz, dy] = [Math.cos(tilt) * len * 0.96, Math.sin(tilt) * len * 0.96];
  const sh = new THREE.Shape([new THREE.Vector2(dz / 2, 0), new THREE.Vector2(-dz / 2, dy), new THREE.Vector2(-dz / 2 - 0.012, dy), new THREE.Vector2(-dz / 2 - 0.03, 0)]);
  const wedge = new THREE.ExtrudeGeometry(sh, { depth: w, bevelEnabled: false }).translate(0, 0, -w / 2).rotateY(-HALF);
  const P = new Parts();
  P.add(wedge, kit.plain('#d3c49f', 0.95), 0, 0.004, -0.016);
  P.add(bx(w, 0.018, 0.012), kit.plain('#8a6b32', 0.4, 0.7), 0, 0.009, dz / 2 + 0.006);
  return { item, stand: P.build('atril'), size, h: s.y * k };
}
