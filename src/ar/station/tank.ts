// La pecera de la comisaría (fase 88): agua, plantas, un castillo y seis peces que nadan de verdad mientras se la mira.
import * as THREE from 'three';
import { type Kit, Parts, bx, cyl, rb } from '../furniture';
import { glow } from '../places/common';

export interface Tank {
  g: THREE.Group;
  /** Mueve los peces a la hora `t` (s). */
  swim: (t: number) => void;
}

/** Un pez visto de perfil: cuerpo ovalado, aletas y cola, mirando a +x. */
function fish(body: THREE.Material, fin: THREE.Material, l: number): { g: THREE.Group; tail: THREE.Object3D } {
  const g = new THREE.Group();
  const b = new THREE.SphereGeometry(0.5, 18, 12);
  const p = b.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i);
    const k = 1 - Math.max(0, -x) * 0.9;
    p.setXYZ(i, x * l, p.getY(i) * l * 0.52 * k, p.getZ(i) * l * 0.24 * k);
  }
  b.computeVertexNormals();
  g.add(new THREE.Mesh(b, body));
  const eye = new THREE.MeshStandardMaterial({ color: '#0a0a0a', roughness: 0.1 });
  for (const s of [-1, 1]) {
    const e = new THREE.Mesh(new THREE.SphereGeometry(l * 0.05, 8, 6), eye);
    e.position.set(l * 0.32, l * 0.05, s * l * 0.085);
    g.add(e);
  }
  const tri = (pts: [number, number][]) => new THREE.Mesh(new THREE.ShapeGeometry(new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x * l, y * l)))), fin);
  g.add(tri([[0.1, 0.22], [-0.25, 0.18], [-0.2, 0.42], [0.0, 0.38]]));
  g.add(tri([[0.05, -0.22], [-0.2, -0.15], [-0.18, -0.36]]));
  const tail = new THREE.Group();
  tail.position.x = -0.4 * l;
  tail.add(tri([[0.04, 0], [-0.3, 0.27], [-0.22, 0], [-0.3, -0.27]]));
  g.add(tail);
  return { g, tail };
}

export function fishTank(kit: Kit, w: number, d: number): Tank {
  const g = new THREE.Group();
  const y0 = 0.72;
  const h = 0.46;
  const P = new Parts();
  // El mueble
  const wood = kit.wood();
  P.add(rb(w, 0.04, d, 0.008), wood, 0, y0 - 0.02, 0);
  P.add(bx(w - 0.04, y0 - 0.1, d - 0.03), wood, 0, (y0 - 0.1) / 2 + 0.06, -0.005);
  P.add(rb(w, 0.07, d, 0.006), kit.darkWood(), 0, 0.035, 0);
  for (const s of [-1, 1]) {
    P.add(rb(w / 2 - 0.05, y0 - 0.17, 0.018, 0.005), wood, (s * w) / 4, y0 / 2 + 0.02, d / 2 - 0.016);
    P.add(new THREE.SphereGeometry(0.012, 12, 8), kit.metal(), s * 0.05, y0 / 2 + 0.05, d / 2);
  }
  // Los cantos, la tapa con su tubo de luz y la grava
  const black = kit.plain('#141516', 0.45);
  const [iw, id] = [w - 0.1, d - 0.08];
  P.add(bx(iw + 0.02, 0.022, id + 0.02), black, 0, y0 + 0.011, 0);
  P.add(rb(iw + 0.03, 0.05, id + 0.03, 0.01), black, 0, y0 + h, 0);
  P.add(bx(iw - 0.1, 0.008, 0.05), glow(kit, '#d8f2ff', 2.2), 0, y0 + h - 0.03, 0);
  for (const x of [-1, 1]) for (const z of [-1, 1]) P.add(bx(0.008, h, 0.008), black, (x * iw) / 2, y0 + h / 2, (z * id) / 2);
  P.add(bx(iw - 0.01, h - 0.04, 0.004), kit.mat('pecera:fondo', () => new THREE.MeshStandardMaterial({ color: '#0e3f52', emissive: '#0d4a62', emissiveIntensity: 0.7, roughness: 0.9 })), 0, y0 + h / 2, -id / 2 + 0.006);
  const r = kit.rnd;
  const sand = [kit.plain('#b99b6b', 0.95), kit.plain('#8c744e', 0.95), kit.plain('#d8c49a', 0.95)];
  P.add(rb(iw - 0.02, 0.03, id - 0.02, 0.006), sand[0], 0, y0 + 0.035, 0);
  for (let i = 0; i < 90; i++) P.add(new THREE.IcosahedronGeometry(0.006 + r() * 0.007, 0), sand[i % 3], (r() - 0.5) * (iw - 0.05), y0 + 0.051, (r() - 0.5) * (id - 0.05));
  // El castillo
  const stone = kit.plain('#77736a', 0.9);
  for (const [x, hh] of [[-0.3, 0.13], [-0.2, 0.17]] as const) {
    P.add(cyl(0.028, 0.032, hh, 12), stone, x, y0 + 0.05 + hh / 2, -0.05);
    for (let k = 0; k < 6; k++) P.add(bx(0.011, 0.014, 0.011), stone, x + Math.cos(k * 1.047) * 0.024, y0 + 0.055 + hh, -0.05 + Math.sin(k * 1.047) * 0.024);
  }
  P.add(bx(0.1, 0.085, 0.022), stone, -0.25, y0 + 0.09, -0.05);
  P.add(cyl(0.016, 0.016, 0.024, 14, ), kit.plain('#15130f', 1), -0.25, y0 + 0.07, -0.048, [Math.PI / 2, 0, 0]);
  // Las algas
  const weed = kit.mat('pecera:alga', () => new THREE.MeshStandardMaterial({ color: '#3f8f4a', roughness: 0.6, side: THREE.DoubleSide, emissive: '#143d1c', emissiveIntensity: 0.6 }));
  for (let i = 0; i < 16; i++) {
    const L = 0.14 + r() * 0.2;
    const leaf = new THREE.PlaneGeometry(0.016, L, 1, 8);
    const p = leaf.attributes.position;
    const ph = r() * 6;
    for (let k = 0; k < p.count; k++) {
      const u = (p.getY(k) + L / 2) / L;
      p.setXYZ(k, p.getX(k) * (1 - u * 0.7) + Math.sin(u * 5 + ph) * 0.014, u * L, Math.cos(u * 4 + ph) * 0.01);
    }
    leaf.computeVertexNormals();
    P.add(leaf, weed, (i < 10 ? 0.16 + r() * 0.26 : -0.42 + r() * 0.08), y0 + 0.045, -0.06 + (r() - 0.5) * 0.12, [0, r() * 3, 0]);
  }
  g.add(P.build('pecera'));
  // El agua y el cristal
  const glass = new THREE.Mesh(bx(iw, h - 0.03, id), new THREE.MeshStandardMaterial({ color: '#a8dcec', roughness: 0.04, metalness: 0.1, transparent: true, opacity: 0.14, depthWrite: false }));
  glass.position.y = y0 + h / 2 + 0.005;
  glass.userData.noShadow = true;
  g.add(glass);
  const light = new THREE.PointLight('#a9e4ff', 0.6, 1.9, 1.6);
  light.position.set(0, y0 + h * 0.7, d / 2 + 0.12);
  g.add(light);
  // Los peces
  const kinds = [
    ['#ff7a1f', '#ffae4d', 0.085],
    ['#ff7a1f', '#ffd27a', 0.07],
    ['#f3efe6', '#ff5a3a', 0.08],
    ['#3f7de0', '#8fc3ff', 0.055],
    ['#3f7de0', '#8fc3ff', 0.05],
    ['#f2c630', '#fff0a0', 0.06],
  ] as const;
  const school = kinds.map(([c, f, l], i) => {
    const body = new THREE.MeshStandardMaterial({ color: c, roughness: 0.35, metalness: 0.15, emissive: c, emissiveIntensity: 0.22 });
    const fin = new THREE.MeshStandardMaterial({ color: f, roughness: 0.5, side: THREE.DoubleSide, transparent: true, opacity: 0.85, emissive: f, emissiveIntensity: 0.25 });
    const x = fish(body, fin, l);
    x.g.traverse((o) => (o.userData.noShadow = true));
    g.add(x.g);
    return { ...x, ph: i * 1.9, sp: 0.16 + (i % 3) * 0.045, y: y0 + 0.15 + ((i * 0.37) % 1) * 0.22, z: ((i * 0.61) % 1) * 0.16 - 0.03 };
  });
  const swim = (t: number) => {
    const rx = iw / 2 - 0.09;
    for (const f of school) {
      // Van y vuelven por una órbita aplastada: dan la vuelta en vez de ir marcha atrás
      const a = t * f.sp * 2 + f.ph;
      const rz = 0.045;
      const [x, z] = [Math.sin(a) * rx, Math.cos(a) * rz];
      f.g.position.set(x, f.y + Math.sin(t * 0.7 + f.ph) * 0.018, f.z * 0.6 + z);
      f.g.rotation.y = Math.atan2(Math.sin(a) * rz, Math.cos(a) * rx);
      f.tail.rotation.y = Math.sin(t * 9 + f.ph) * 0.5;
    }
  };
  swim(0);
  return { g, swim };
}
