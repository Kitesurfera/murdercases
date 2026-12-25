// Fase 62: las piezas de la calle: texturas pintadas, el cajón que junta las mallas por material (pocas pasadas de
// dibujo), el coche patrulla de cada época y la cinta policial.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Era } from './era';

export const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

/** Azar con semilla. */
export function rng(seed: number) {
  let s = seed % 2147483647 || 7;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}

export function paint(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void, repeat = false): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d')!);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}
export const std = (color: string, rough = 0.8, metal = 0, o: THREE.MeshStandardMaterialParameters = {}) => new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal, ...o });
/** Algo que da luz: por encima de 1, resplandece. */
export const lit = (color: string, k: number, o: THREE.MeshBasicMaterialParameters = {}) => new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(k), ...o });

let glowT: THREE.Texture | null = null;
export function glow(color: string, size: number, o = 1): THREE.Sprite {
  glowT ??= paint(128, 128, (g) => {
    const r = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    r.addColorStop(0, 'rgba(255,255,255,1)');
    r.addColorStop(0.18, 'rgba(255,255,255,.5)');
    r.addColorStop(0.5, 'rgba(255,255,255,.1)');
    r.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = r;
    g.fillRect(0, 0, 128, 128);
  });
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowT, color, transparent: true, opacity: o, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
  s.scale.setScalar(size);
  return s;
}

/** Junta las mallas quietas por material. Los UV van en metros: cada textura dice cuántos mide. */
export class Kit {
  private readonly parts = new Map<THREE.Material, THREE.BufferGeometry[]>();
  readonly root = new THREE.Group();
  constructor(readonly rnd: () => number) {}

  add(geo: THREE.BufferGeometry, m: THREE.Material, x = 0, y = 0, z = 0, rot?: [number, number, number]) {
    const g = geo.index ? geo.toNonIndexed() : geo.clone();
    for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k);
    g.clearGroups();
    if (rot) g.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...rot)));
    g.translate(x, y, z);
    if (!this.parts.has(m)) this.parts.set(m, []);
    this.parts.get(m)!.push(g);
  }
  /** Una caja con los UV en metros. */
  box(w: number, h: number, d: number, m: THREE.Material, x = 0, y = 0, z = 0, rot?: [number, number, number]) {
    const g = new THREE.BoxGeometry(w, h, d);
    const uv = g.attributes.uv as THREE.BufferAttribute;
    const n = g.attributes.normal as THREE.BufferAttribute;
    for (let i = 0; i < uv.count; i++) {
      const [a, b] = Math.abs(n.getX(i)) > 0.5 ? [d, h] : Math.abs(n.getY(i)) > 0.5 ? [w, d] : [w, h];
      uv.setXY(i, uv.getX(i) * a, uv.getY(i) * b);
    }
    this.add(g, m, x, y, z, rot);
  }
  cyl(r0: number, r1: number, h: number, m: THREE.Material, x = 0, y = 0, z = 0, seg = 18, rot?: [number, number, number]) {
    this.add(new THREE.CylinderGeometry(r0, r1, h, seg), m, x, y, z, rot);
  }
  /** Una silueta con grosor (hacia atrás desde z). */
  slab(s: THREE.Shape, depth: number, m: THREE.Material, z = 0, bevel = 0) {
    const g = new THREE.ExtrudeGeometry(s, { depth: Math.max(0.001, depth - bevel * 2), bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 2, curveSegments: 20 });
    g.translate(0, 0, z - depth + bevel);
    this.add(g, m);
  }
  /** Cierra el cajón: una malla por material. */
  done(): THREE.Group {
    for (const [m, list] of this.parts) {
      const g = mergeGeometries(list);
      list.forEach((x) => x.dispose());
      const o = new THREE.Mesh(g, m);
      const flat = m instanceof THREE.MeshBasicMaterial;
      o.castShadow = !flat && !m.transparent;
      o.receiveShadow = !flat;
      this.root.add(o);
    }
    this.parts.clear();
    return this.root;
  }
}

// ── Paredes ──
const speckle = (g: CanvasRenderingContext2D, rnd: () => number, n: number, a: number, S = 1024) => {
  for (let i = 0; i < n; i++) {
    g.fillStyle = `rgba(${rnd() > 0.5 ? '255,255,255' : '0,0,0'},${rnd() * a})`;
    g.fillRect(rnd() * S, rnd() * S, 1 + rnd() * 3, 1 + rnd() * 3);
  }
};
const drips = (g: CanvasRenderingContext2D, rnd: () => number, n: number, S = 1024) => {
  for (let i = 0; i < n; i++) {
    const L = 200 + rnd() * 500;
    const y = rnd() * S * 0.6;
    const r = g.createLinearGradient(0, y, 0, y + L);
    r.addColorStop(0, 'rgba(0,0,0,.16)');
    r.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = r;
    g.fillRect(rnd() * S, y, 3 + rnd() * 14, L);
  }
};
export type WallKind = 'ashlar' | 'rubble' | 'brick' | 'plaster' | 'timber' | 'panel';
/** Una pared pintada. `m` metros por repetición. */
export function wall(kind: WallKind, base: string, rnd: () => number): THREE.MeshStandardMaterial {
  const S = 1024;
  const m = kind === 'brick' ? 3 : 5;
  const t = paint(S, S, (g) => {
    g.fillStyle = base;
    g.fillRect(0, 0, S, S);
    const course = (rows: number, per: number, line: number, a: number) => {
      const rh = S / rows;
      for (let r = 0; r < rows; r++)
        for (let i = -1; i <= per; i++) {
          const x = ((i + (r % 2) / 2) * S) / per;
          g.fillStyle = `rgba(${rnd() > 0.5 ? '255,240,215' : '20,16,14'},${0.03 + rnd() * a})`;
          g.fillRect(x, r * rh, S / per, rh);
          g.strokeStyle = 'rgba(0,0,0,.4)';
          g.lineWidth = line;
          g.strokeRect(x, r * rh, S / per, rh);
        }
    };
    if (kind === 'ashlar') course(9, 5, 2.4, 0.09);
    if (kind === 'brick') course(40, 13, 2.2, 0.2);
    if (kind === 'rubble')
      for (let i = 0; i < 900; i++) {
        const [x, y, r] = [rnd() * S, rnd() * S, 18 + rnd() * 42];
        const k = Math.floor(rnd() * 60);
        for (const ox of [0, S, -S]) {
          g.beginPath();
          for (let j = 0; j < 8; j++) g.lineTo(x + ox + Math.cos(j * 0.785) * r * (0.8 + ((j * 7 + i) % 5) * 0.08) * 1.4, y + Math.sin(j * 0.785) * r * 0.7);
          g.closePath();
          g.fillStyle = `rgba(${k + 95},${k + 88},${k + 76},.55)`;
          g.fill();
          g.strokeStyle = 'rgba(20,16,12,.5)';
          g.lineWidth = 4;
          g.stroke();
        }
      }
    if (kind === 'timber')
      for (let i = 0; i < 22; i++) {
        const y = (i * S) / 22;
        g.fillStyle = `rgba(${rnd() > 0.5 ? '255,210,150' : '0,0,0'},${rnd() * 0.16})`;
        g.fillRect(0, y, S, S / 22);
        for (let j = 0; j < 12; j++) {
          g.fillStyle = 'rgba(0,0,0,.1)';
          g.fillRect(rnd() * S, y + rnd() * 40, 100 + rnd() * 300, 1.5);
        }
        g.fillStyle = 'rgba(0,0,0,.55)';
        g.fillRect(0, y, S, 4);
        g.fillStyle = 'rgba(255,230,190,.08)';
        g.fillRect(0, y + 4, S, 3);
      }
    if (kind === 'panel')
      for (let i = 0; i < 40; i++) {
        const x = (i * S) / 40;
        const r = g.createLinearGradient(x, 0, x + S / 40, 0);
        r.addColorStop(0, 'rgba(0,0,0,.34)');
        r.addColorStop(0.5, 'rgba(255,255,255,.12)');
        r.addColorStop(1, 'rgba(0,0,0,.3)');
        g.fillStyle = r;
        g.fillRect(x, 0, S / 40, S);
      }
    speckle(g, rnd, 8000, kind === 'plaster' ? 0.05 : 0.08);
    drips(g, rnd, kind === 'panel' ? 24 : 44);
  }, true);
  t.repeat.set(1 / m, 1 / m);
  return std('#ffffff', kind === 'panel' ? 0.5 : 0.88, kind === 'panel' ? 0.35 : 0, { map: t });
}

/** Lo que se ve por una ventana encendida: cortinas, luz de lámpara y, en una, alguien mirando. */
export function litPane(rnd: () => number, someone: boolean): THREE.MeshBasicMaterial {
  const t = paint(256, 384, (g) => {
    const r = g.createRadialGradient(128, 120, 10, 128, 170, 260);
    r.addColorStop(0, '#ffe2ab');
    r.addColorStop(0.5, '#e2a052');
    r.addColorStop(1, '#6b3d18');
    g.fillStyle = r;
    g.fillRect(0, 0, 256, 384);
    if (someone) {
      g.fillStyle = 'rgba(24,12,6,.92)';
      g.beginPath();
      g.ellipse(142, 190, 27, 35, 0, 0, 7);
      g.fill();
      g.beginPath();
      g.moveTo(74, 384);
      g.quadraticCurveTo(78, 250, 130, 234);
      g.lineTo(156, 234);
      g.quadraticCurveTo(206, 250, 212, 384);
      g.fill();
    }
    for (const s of [0, 1])
      for (let i = 0; i < 6; i++) {
        g.fillStyle = `rgba(${110 + rnd() * 50},${54 + rnd() * 20},${24},${0.5 + rnd() * 0.3})`;
        g.beginPath();
        const x = s ? 256 - i * 9 : i * 9;
        g.moveTo(x, 0);
        g.quadraticCurveTo(x + (s ? -34 : 34), 190, x + (s ? 6 : -6), 384);
        g.lineTo(x + (s ? 12 : -12), 384);
        g.lineTo(x + (s ? 12 : -12), 0);
        g.fill();
      }
  });
  return new THREE.MeshBasicMaterial({ map: t, color: new THREE.Color(1.25, 1.25, 1.25) });
}

/** Letras sobre una fachada: pintadas, o de neón si `neon`. */
export function letters(text: string, w: number, h: number, color: string, neon: boolean): THREE.Mesh {
  const W = 1536;
  const H = Math.max(64, Math.round((W * h) / w));
  const t = paint(W, H, (g) => {
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    let px = H * 0.86;
    const spaced = [...text].join('\u200a');
    g.font = `bold ${px}px 'Bebas Neue', serif`;
    px *= Math.min(1, (W * 0.95) / g.measureText(spaced).width);
    g.font = `bold ${px}px 'Bebas Neue', serif`;
    if (neon) {
      g.shadowColor = color;
      g.shadowBlur = px * 0.12;
    } else {
      g.fillStyle = 'rgba(0,0,0,.5)';
      g.fillText(spaced, W / 2 + 4, H * 0.54 + 5);
    }
    g.fillStyle = color;
    g.fillText(spaced, W / 2, H * 0.54);
  });
  const o = { map: t, transparent: true, depthWrite: false } as const;
  return new THREE.Mesh(new THREE.PlaneGeometry(w, h), neon ? new THREE.MeshBasicMaterial({ ...o, color: new THREE.Color(1.12, 1.12, 1.12) }) : new THREE.MeshStandardMaterial({ ...o, roughness: 0.6 }));
}

// ── El coche patrulla (4,5 m, morro hacia +x) ──
export interface Patrol {
  root: THREE.Group;
  wheels: THREE.Object3D[];
  /** t: segundos; k: cuánto (0 apagado). */
  flash(t: number, k: number): void;
  head: THREE.SpotLight;
}

function bodyCar(era: Era, police: string): THREE.Group {
  const old = era === 'old';
  const g = new THREE.Group();
  const paintM = new THREE.MeshPhysicalMaterial({ color: old ? '#0d1016' : '#dfe4ea', roughness: 0.3, metalness: 0.1, clearcoat: 1, clearcoatRoughness: 0.08 });
  const glass = new THREE.MeshPhysicalMaterial({ color: '#05080c', roughness: 0.06, metalness: 0.2, clearcoat: 1 });
  const black = std('#0b0c0e', 0.7);
  const chrome = std('#c9ced4', 0.25, 0.85);
  const W = old ? 1.5 : 1.74;
  const ex = (s: THREE.Shape, w: number, m: THREE.Material, bevel = 0.05) => {
    const geo = new THREE.ExtrudeGeometry(s, { depth: w - bevel * 2, bevelEnabled: true, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 4, curveSegments: 18 });
    geo.translate(0, 0, -(w - bevel * 2) / 2);
    const o = new THREE.Mesh(geo, m);
    o.castShadow = true;
    g.add(o);
  };
  const put = (geo: THREE.BufferGeometry, m: THREE.Material, x: number, y: number, z: number, rx = 0, rz = 0) => {
    const o = new THREE.Mesh(geo, m);
    o.position.set(x, y, z);
    o.rotation.set(rx, 0, rz);
    g.add(o);
    return o;
  };
  const ax = old ? [-1.32, 1.42] : [-1.33, 1.36];
  const R = old ? 0.4 : 0.32;
  if (old) {
    // Un sedán de los años veinte: capó largo, cabina alta, estribos y guardabarros
    const hood = new THREE.Shape();
    hood.moveTo(0.35, 0.5);
    hood.lineTo(1.86, 0.5);
    hood.lineTo(1.86, 1.12);
    hood.quadraticCurveTo(1.1, 1.2, 0.35, 1.2);
    hood.closePath();
    ex(hood, 0.92, paintM, 0.08);
    const cab = new THREE.Shape();
    cab.moveTo(-1.86, 0.5);
    cab.lineTo(0.46, 0.5);
    cab.lineTo(0.46, 1.22);
    cab.lineTo(0.3, 1.86);
    cab.quadraticCurveTo(-0.8, 1.98, -1.72, 1.84);
    cab.quadraticCurveTo(-1.94, 1.4, -1.86, 0.5);
    ex(cab, W - 0.1, paintM, 0.07);
    for (const s of [-1, 1]) {
      for (const [x, w] of [[-1.28, 0.62], [-0.32, 0.86]]) put(new THREE.BoxGeometry(w, 0.46, 0.02), glass, x, 1.52, s * (W / 2 - 0.045));
      put(new THREE.BoxGeometry(2.0, 0.05, 0.3), black, 0.05, 0.42, s * (W / 2 + 0.05));
      for (const x of ax) {
        const f = new THREE.TorusGeometry(R + 0.1, 0.09, 8, 20, Math.PI);
        const o = put(f, paintM, x, 0.42, s * (W / 2 - 0.02));
        o.scale.z = 1.6;
      }
      put(new THREE.SphereGeometry(0.16, 18, 12), chrome, 2.0, 1.02, s * 0.5);
      put(new THREE.CylinderGeometry(0.13, 0.13, 0.02, 20), lit('#ffe0a6', 2.4), 2.14, 1.02, s * 0.5, 0, Math.PI / 2);
    }
    put(new THREE.BoxGeometry(0.05, 0.62, 0.7), chrome, 1.95, 0.86, 0);
    put(new THREE.BoxGeometry(0.03, 0.42, 1.1), glass, 0.5, 1.5, 0, 0, 0.24);
    put(new THREE.BoxGeometry(0.06, 0.08, 1.5), chrome, 2.2, 0.5, 0);
  } else {
    const b = new THREE.Shape();
    b.moveTo(-2.18, 0.34);
    b.lineTo(-1.72, 0.3);
    b.absarc(-1.33, 0.33, 0.38, Math.PI, 0, true);
    b.lineTo(0.98, 0.3);
    b.absarc(1.36, 0.33, 0.38, Math.PI, 0, true);
    b.lineTo(2.14, 0.32);
    b.quadraticCurveTo(2.24, 0.44, 2.2, 0.62);
    b.quadraticCurveTo(2.12, 0.78, 1.7, 0.84);
    b.quadraticCurveTo(1.3, 0.9, 0.98, 0.93);
    b.lineTo(-1.86, 0.97);
    b.quadraticCurveTo(-2.2, 0.95, -2.22, 0.76);
    b.closePath();
    ex(b, W, paintM, 0.07);
    const c = new THREE.Shape();
    c.moveTo(-1.78, 0.93);
    c.quadraticCurveTo(-1.42, 1.38, -0.98, 1.42);
    c.lineTo(-0.1, 1.44);
    c.quadraticCurveTo(0.3, 1.42, 1.06, 0.91);
    c.closePath();
    ex(c, W - 0.24, glass, 0.06);
    const roof = new THREE.Shape();
    roof.moveTo(-1.2, 1.4);
    roof.quadraticCurveTo(-0.5, 1.5, 0.16, 1.41);
    roof.lineTo(0.1, 1.38);
    roof.lineTo(-1.14, 1.37);
    ex(roof, W - 0.3, paintM, 0.03);
    for (const [x0, y0, x1, y1] of [[0.14, 1.42, 1.0, 0.92], [-0.42, 1.44, -0.4, 0.95], [-1.16, 1.4, -1.72, 0.95]])
      for (const s of [-1, 1]) {
        const p = put(new THREE.BoxGeometry(Math.hypot(x1 - x0, y1 - y0), 0.06, 0.05), paintM, (x0 + x1) / 2, (y0 + y1) / 2, s * (W / 2 - 0.09));
        p.rotation.set(s * 0.1, 0, Math.atan2(y1 - y0, x1 - x0));
      }
    const seventies = era === '80s';
    const band = paint(1024, 160, (k) => {
      k.fillStyle = seventies ? '#5b3a1e' : '#0c2f7a';
      k.fillRect(0, 34, 1024, 92);
      k.fillStyle = '#d9b84a';
      k.fillRect(0, 126, 1024, 7);
      k.fillStyle = '#fff';
      k.font = "bold 84px 'Bebas Neue', sans-serif";
      k.textAlign = 'center';
      k.fillText([...police].join(' '), 512, 110);
    });
    for (const s of [-1, 1]) {
      const m = put(new THREE.PlaneGeometry(2.02, 0.31), new THREE.MeshStandardMaterial({ map: band, transparent: true, roughness: 0.35 }), 0.02, 0.68, s * (W / 2 + 0.004));
      if (s < 0) m.rotation.y = Math.PI;
      for (const x of [-0.42, 0.62, -1.24]) put(new THREE.BoxGeometry(0.008, 0.56, 0.004), black, x, 0.63, s * (W / 2 + 0.003));
      for (const x of [-0.3, -1.08]) put(new THREE.BoxGeometry(0.16, 0.025, 0.03), chrome, x, 0.86, s * (W / 2 + 0.01));
      put(new THREE.SphereGeometry(0.1, 14, 10), black, 0.82, 1.0, s * (W / 2 + 0.08)).scale.set(0.7, 0.7, 1.1);
      put(new THREE.BoxGeometry(0.1, 0.12, 0.36), lit('#fff1d2', 2.2), 2.17, 0.66, s * 0.6);
      put(new THREE.BoxGeometry(0.06, 0.12, 0.34), lit('#ff1a10', 1.6), -2.24, 0.78, s * 0.62);
    }
    put(new THREE.BoxGeometry(0.06, 0.14, 0.7), black, 2.22, 0.56, 0);
    put(new THREE.BoxGeometry(0.02, 0.1, 0.46), std('#d8d8d8', 0.5), 2.27, 0.42, 0);
    put(new THREE.BoxGeometry(0.26, 0.05, 1.2), black, -0.45, 1.52, 0);
  }
  const wheels: THREE.Object3D[] = [];
  for (const s of [-1, 1])
    for (const x of ax) {
      const w = new THREE.Group();
      w.position.set(x, R, s * (W / 2 - 0.1));
      const t = new THREE.Mesh(new THREE.CylinderGeometry(R, R, old ? 0.13 : 0.2, 28), std('#0a0a0b', 0.9));
      t.rotation.x = Math.PI / 2;
      const r = new THREE.Mesh(new THREE.CylinderGeometry(R * 0.64, R * 0.64, old ? 0.14 : 0.21, old ? 24 : 8), std(old ? '#6a6250' : '#8b929a', 0.35, 0.7));
      r.rotation.x = Math.PI / 2;
      w.add(t, r);
      for (let i = 0; i < 5; i++) {
        const sp = new THREE.Mesh(new THREE.BoxGeometry(R * 1.1, 0.05, old ? 0.15 : 0.22), black);
        sp.rotation.z = (i * Math.PI) / 5;
        w.add(sp);
      }
      g.add(w);
      wheels.push(w);
    }
  g.userData.wheels = wheels;
  return g;
}

export function patrol(era: Era, police: string): Patrol {
  const root = bodyCar(era, police);
  const old = era === 'old';
  for (const s of [-1, 1]) {
    const gl = glow('#ffe8bd', 1.1, 0.42);
    gl.position.set(old ? 2.24 : 2.34, old ? 1.02 : 0.66, s * (old ? 0.5 : 0.6));
    root.add(gl);
  }
  const lamps: { m: THREE.MeshBasicMaterial; s: THREE.Sprite }[] = [];
  const y = old ? 2.04 : 1.6;
  for (const s of old ? [0] : [-1, 1]) {
    const m = new THREE.MeshBasicMaterial({ color: '#0a2cff' });
    const p = new THREE.Mesh(old ? new THREE.CylinderGeometry(0.09, 0.11, 0.18, 16) : new THREE.BoxGeometry(0.24, 0.11, 0.48), m);
    p.position.set(-0.45, y, s * 0.34);
    root.add(p);
    const gl = glow('#2f62ff', 4.6, 1);
    gl.position.set(-0.45, y + 0.04, s * 0.34);
    root.add(gl);
    lamps.push({ m, s: gl });
  }
  const l = new THREE.PointLight('#1f4dff', 0, 34, 1.25);
  l.position.set(-0.45, y + 0.7, 0);
  const head = new THREE.SpotLight('#ffe9c4', 30, 20, 0.46, 0.8, 1.5);
  head.position.set(2.3, 0.75, 0);
  head.target.position.set(9, 0.0, 0);
  root.add(l, head, head.target);
  const off = lamps.length > 1 ? 0.5 : 0;
  return {
    root,
    wheels: root.userData.wheels,
    head,
    flash(t, k) {
      let sum = 0;
      lamps.forEach((L, i) => {
        const u = (((t * 1.15 + i * off) % 1) + 1) % 1;
        // Destello doble; en los años veinte, un farol que gira
        const on = old ? Math.max(0, Math.cos(u * Math.PI * 2)) ** 3 : u < 0.1 || (u > 0.17 && u < 0.28) ? 1 : 0;
        sum = Math.max(sum, on);
        L.m.color.set('#1238ff').multiplyScalar(0.2 + on * k * 4.5);
        L.s.material.opacity = 0.03 + on * k * 0.85;
      });
      l.intensity = sum * k * 64;
    },
  };
}

// ── La cinta policial ──
export function tapeTexture(text: string): THREE.CanvasTexture {
  return paint(1024, 64, (g) => {
    g.fillStyle = '#e0ae22';
    g.fillRect(0, 0, 1024, 64);
    g.fillStyle = '#12100a';
    let px = 46;
    g.font = `bold ${px}px 'Bebas Neue', sans-serif`;
    px *= Math.min(1, 480 / g.measureText(text).width);
    g.font = `bold ${px}px 'Bebas Neue', sans-serif`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    for (let i = 0; i < 2; i++) g.fillText(text, 256 + i * 512, 35);
  }, true);
}
/** Cinta colgada entre dos puntos, con su comba y un poco de viento. */
export function tape(a: THREE.Vector3, b: THREE.Vector3, sag: number, map: THREE.Texture, gale: number) {
  const N = 36;
  const geo = new THREE.PlaneGeometry(1, 1, N, 1);
  const m = map.clone();
  m.wrapS = THREE.RepeatWrapping;
  m.repeat.x = Math.max(1, a.distanceTo(b) / 1.5);
  const o = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map: m, side: THREE.DoubleSide, roughness: 0.45 }));
  o.frustumCulled = false;
  const p = geo.attributes.position as THREE.BufferAttribute;
  const wave = (t: number) => {
    for (let i = 0; i <= N; i++) {
      const u = i / N;
      const x = a.x + (b.x - a.x) * u;
      const z = a.z + (b.z - a.z) * u + Math.sin(u * 9 + t * 5) * 0.05 * gale * Math.sin(u * Math.PI);
      const y = a.y + (b.y - a.y) * u - Math.sin(u * Math.PI) * sag + Math.sin(u * 14 + t * 7) * 0.012 * gale;
      const tw = Math.sin(u * 5 + t * 3) * 0.02 * gale;
      p.setXYZ(i, x, y + 0.038, z + tw);
      p.setXYZ(i + N + 1, x, y - 0.038, z - tw);
    }
    p.needsUpdate = true;
    geo.computeVertexNormals();
  };
  wave(0);
  return { o, wave };
}
