// Las pruebas de la escena en 3D (fase 37B): el objeto de verdad, a su tamaño real, en vez del emoji.
// Cada emoji de las pruebas de los casos tiene su modelo hecho con piezas (casquillo, colilla, cuchillo,
// copa, botella, pistola…); los que salen muy poco van en una bolsa de pruebas con su etiqueta. Las huellas,
// las gotas de sangre y los surcos no son objetos: se pintan en el suelo. Se usan en la maqueta, en la
// escena a tamaño real y sobre las tarjetas impresas.
import * as THREE from 'three';
import { rng } from '../game/rng';
import { WALL_T, type RoomLayout } from '../game/roomLayout';
import { Kit, Parts, bx, canvasTex, cyl, lathe, mix, rb } from './furniture';

/** Una prueba encontrada: su emoji, su texto (en el idioma del caso) y si solo se ve con luz UV. */
export interface Found {
  emoji: string;
  label: string;
  uv?: boolean;
}

/** Rastro pintado en el suelo (m, coordenadas de la habitación; `rot` es la dirección de la marcha). */
export interface FloorMark {
  kind: 'drops' | 'shoe' | 'heel' | 'boot' | 'drag' | 'scuff' | 'smear' | 'spill';
  x: number;
  z: number;
  rot: number;
  /** Pisadas hechas con sangre (rojo oscuro en vez de polvo). */
  blood?: boolean;
}

interface Opt {
  label: string;
  bloody: boolean;
  r: () => number;
}

type Make = (k: Kit, o: Opt) => THREE.Group;

const PI = Math.PI;
const H = PI / 2;
const has = (label: string, re: RegExp) => re.test(label);
/** «Con sangre» en los seis idiomas de los casos. */
const BLOODY = /sangr|sangu|sangl|blood|blut|\bsang\b/i;

// ——— Materiales ———

const steel = (k: Kit) => k.plain('#c4c8cc', 0.22, 1);
const gunmetal = (k: Kit) => k.plain('#26272a', 0.38, 0.85);
const brass = (k: Kit) => k.plain('#b8903f', 0.3, 1);
const bronze = (k: Kit) => k.plain('#8c6a3a', 0.38, 1);
const gold = (k: Kit) => k.plain('#d4af37', 0.25, 1);
const paper = (k: Kit) => k.plain('#f1ede2', 0.9);
const porcelain = (k: Kit) => k.plain('#f2f0ea', 0.22);
const black = (k: Kit) => k.plain('#161616', 0.4);
const blood = (k: Kit) => k.plain('#4a0609', 0.25);
const glass = (k: Kit, tint = '#e4eef0', opacity = 0.32) =>
  k.mat(`glass:${tint}:${opacity}`, () => new THREE.MeshStandardMaterial({ color: tint, roughness: 0.05, metalness: 0, transparent: true, opacity, side: THREE.DoubleSide, depthWrite: false }));
const textured = (k: Kit, id: string, w: number, h: number, draw: (g: CanvasRenderingContext2D) => void, extra: Partial<THREE.MeshStandardMaterialParameters> = {}) =>
  k.mat(`tex:${id}`, () => new THREE.MeshStandardMaterial({ map: canvasTex(w, h, draw), roughness: 0.8, ...extra }));

/** Papel escrito a mano (renglones de tinta azul). */
function writtenPaper(k: Kit) {
  return textured(k, 'written', 256, 256, (g) => {
    g.fillStyle = '#f3efe4';
    g.fillRect(0, 0, 256, 256);
    g.strokeStyle = 'rgba(30,40,110,0.75)';
    g.lineWidth = 2.2;
    for (let y = 40; y < 230; y += 22) {
      g.beginPath();
      let x = 26;
      g.moveTo(x, y);
      while (x < 220 - (y % 3) * 20) {
        x += 6 + Math.random() * 6;
        g.lineTo(x, y + Math.sin(x * 0.7) * 3);
      }
      g.stroke();
    }
  });
}

// ——— Ayudas ———

const G = (P: Parts, name = 'prueba') => P.build(name);
/** Hoja plana con un pliegue (o dos), un poco levantada por el doblez. */
function sheet(P: Parts, m: THREE.Material, w: number, d: number, fold = 0.18) {
  P.add(bx(w / 2, 0.0008, d), m, -w / 4 + 0.002, 0.004, 0, [0, 0, -fold]);
  P.add(bx(w / 2, 0.0008, d), m, w / 4 - 0.002, 0.004, 0, [0, 0, fold]);
}
/** Hoja metálica plana a partir de su contorno (en el suelo: x a lo largo, z de ancho). */
function flat(pts: [number, number][], th: number) {
  const shape = new THREE.Shape(pts.map(([x, z]) => new THREE.Vector2(x, z)));
  const g = new THREE.ExtrudeGeometry(shape, { depth: th, bevelEnabled: false, curveSegments: 6 });
  g.rotateX(H);
  g.translate(0, th, 0);
  return g;
}
/** Tubo blando por el suelo (cable, cuerda, pelo). */
function tube(points: [number, number][], r: number, y = r) {
  const curve = new THREE.CatmullRomCurve3(points.map(([x, z]) => new THREE.Vector3(x, y, z)));
  return new THREE.TubeGeometry(curve, Math.max(12, points.length * 8), r, 6, false);
}
const wiggle = (n: number, len: number, amp: number, r: () => number): [number, number][] =>
  Array.from({ length: n }, (_, i) => [(i / (n - 1) - 0.5) * len, Math.sin(i * 1.7 + r() * 2) * amp + (r() - 0.5) * amp]);
/** Vaso o copa torneada, de pie o volcada. */
function vessel(P: Parts, m: THREE.Material, prof: [number, number][], lying: boolean, seg = 22) {
  const g = lathe(prof, seg);
  if (lying) {
    const rmax = Math.max(...prof.map(([r]) => r));
    P.add(g, m, 0, rmax, 0, [0, 0, H]);
  } else P.add(g, m);
}

// ——— Modelos ———

const cigarette: Make = (k, o) => {
  const P = new Parts();
  if (has(o.label, /puro|cigar|zigarr|charuto|sigaro/i)) {
    P.add(cyl(0.0085, 0.009, 0.11, 12), k.plain('#5b3a22', 0.7), 0, 0.009, 0, [0, 0, H]);
    P.add(cyl(0.0094, 0.0094, 0.016, 12), k.plain('#a8322c', 0.45), -0.032, 0.009, 0, [0, 0, H]);
    P.add(cyl(0.0084, 0.0084, 0.008, 12), k.plain('#6a6560', 0.95), 0.059, 0.009, 0, [0, 0, H]);
  } else {
    P.add(cyl(0.0042, 0.0042, 0.019, 10), k.plain('#ece8dc', 0.8), 0.0095, 0.0042, 0, [0, 0, H]);
    P.add(cyl(0.0044, 0.0044, 0.02, 10), k.plain('#c98a4b', 0.7), -0.01, 0.0044, 0, [0, 0, H]);
    P.add(cyl(0.0039, 0.0039, 0.004, 10), k.plain('#4a4642', 0.95), 0.021, 0.0042, 0, [0, 0, H]);
  }
  return G(P);
};

const note: Make = (k) => {
  const P = new Parts();
  sheet(P, writtenPaper(k), 0.15, 0.1);
  return G(P);
};

const crumpled: Make = (k, o) => {
  const P = new Parts();
  const g = new THREE.IcosahedronGeometry(0.03, 1).toNonIndexed();
  const p = g.attributes.position;
  const jit = new Map<string, number>();
  for (let i = 0; i < p.count; i++) {
    const key = `${p.getX(i).toFixed(4)},${p.getY(i).toFixed(4)},${p.getZ(i).toFixed(4)}`;
    if (!jit.has(key)) jit.set(key, 0.7 + o.r() * 0.45);
    const s = jit.get(key)!;
    p.setXYZ(i, p.getX(i) * s, p.getY(i) * s * 0.8, p.getZ(i) * s);
  }
  g.computeVertexNormals();
  P.add(g, paper(k), 0, 0.022, 0);
  return G(P);
};

const hairOrFibre: Make = (k, o) => {
  const P = new Parts();
  const l = o.label;
  const col = has(l, /rubi|blond|loir|biond/i)
    ? '#c9a45c'
    : has(l, /pelirr|roux|ruiv|rosso|\bred\b|rot\b/i)
      ? '#8a3a1c'
      : has(l, /gris|grey|gray|cinz|grig|grau|cano/i)
        ? '#9a9692'
        : has(l, /casta|brown|chât|chat|castanh|braun/i)
          ? '#5a3a22'
          : has(l, /bramante|twine|ficelle|barbante|spago|schnur|cuerda|cord/i)
            ? '#b49a6a'
            : has(l, /azul|blue|bleu|blu|blau|lana|wool|laine|wolle/i)
              ? '#2d3f66'
              : '#1a1716';
  const thick = has(l, /bramante|twine|ficelle|barbante|spago|schnur/i) ? 0.0018 : 0.0009;
  P.add(tube(wiggle(6, 0.2, 0.02, o.r), thick, 0.002), k.plain(col, 0.6));
  return G(P);
};

const cup: Make = (k, o) => {
  const P = new Parts();
  const tea = has(o.label, /vaso|glass|verre|copo|bicchier|tee|té\b|tea|poleo/i) && !has(o.label, /café|coffee|kaffee|caffè/i);
  if (tea) {
    vessel(P, glass(k, '#e9e2c8', 0.4), [[0, 0], [0.028, 0], [0.03, 0.002], [0.032, 0.09], [0.0315, 0.09]], false);
    P.add(cyl(0.029, 0.027, 0.05, 18), k.plain('#7a4a18', 0.2), 0, 0.027, 0);
    P.add(lathe([[0.03, 0.005], [0.034, 0.005], [0.034, 0.045], [0.033, 0.045]], 18), brass(k));
    return G(P);
  }
  const ceramic = porcelain(k);
  P.add(lathe([[0, 0], [0.05, 0], [0.072, 0.008], [0.074, 0.012], [0.07, 0.012], [0.05, 0.006], [0, 0.006]], 24), ceramic);
  P.add(lathe([[0, 0.006], [0.028, 0.006], [0.036, 0.02], [0.042, 0.065], [0.0405, 0.066], [0.0395, 0.02], [0, 0.016]], 24), ceramic);
  P.add(cyl(0.039, 0.039, 0.002, 20), k.plain('#2a160c', 0.15), 0, 0.055, 0);
  P.add(new THREE.TorusGeometry(0.014, 0.004, 8, 14, PI * 1.2), ceramic, 0.048, 0.042, 0, [0, 0, -0.6 * PI]);
  return G(P);
};

const gun: Make = (k, o) => {
  const P = new Parts();
  const m = gunmetal(k);
  const wood = k.plain('#4a2a18', 0.5);
  const l = o.label;
  if (has(l, /fusil|rifle|gewehr|espingard|carabin/i)) {
    P.add(bx(0.7, 0.022, 0.03), m, 0.35, 0.02, 0);
    P.add(cyl(0.009, 0.009, 0.55, 10), m, 0.75, 0.03, 0, [0, 0, H]);
    P.add(bx(0.42, 0.04, 0.05), wood, -0.12, 0.025, 0.005);
    P.add(bx(0.22, 0.045, 0.11), wood, -0.42, 0.025, 0.03, [0, 0.12, 0]);
    P.add(cyl(0.004, 0.004, 0.06, 6), m, 0.12, 0.03, -0.03, [H, 0, 0]);
    return G(P);
  }
  if (has(l, /rev[oó]lver|tambor|drum|barillet/i)) {
    P.add(cyl(0.007, 0.007, 0.13, 10), m, 0.075, 0.014, -0.02, [0, 0, H]);
    P.add(cyl(0.019, 0.019, 0.036, 12), m, -0.002, 0.02, -0.02, [0, 0, H]);
    P.add(bx(0.05, 0.022, 0.034), m, -0.03, 0.012, -0.015);
    P.add(rb(0.034, 0.024, 0.1, 0.008), wood, -0.07, 0.012, 0.035, [0, 0.4, 0]);
    P.add(new THREE.TorusGeometry(0.014, 0.0028, 6, 14, PI), m, -0.02, 0.008, 0.01, [H, 0, 0]);
    return G(P);
  }
  P.add(rb(0.18, 0.026, 0.03, 0.004), m, 0.02, 0.013, -0.02);
  P.add(rb(0.035, 0.024, 0.11, 0.006), k.plain('#1c1c1e', 0.6), -0.05, 0.012, 0.035, [0, 0.25, 0]);
  P.add(new THREE.TorusGeometry(0.015, 0.0028, 6, 14, PI), m, 0.005, 0.008, 0.0, [H, 0, 0]);
  return G(P);
};

/** Cuchillo, navaja, abrecartas o espada: hoja plana y mango; con sangre, la punta manchada. */
function blade(k: Kit, o: Opt, len: number, w: number, handle: number, guard: boolean, handleMat: THREE.Material) {
  const P = new Parts();
  const tip: [number, number][] = [[0, -w / 2], [len * 0.72, -w / 2], [len, w * 0.15], [len * 0.7, w / 2], [0, w / 2]];
  P.add(flat(tip, 0.002), steel(k), 0, 0.006, 0);
  if (o.bloody) P.add(flat([[len * 0.45, -w / 2], [len * 0.72, -w / 2], [len, w * 0.15], [len * 0.7, w / 2], [len * 0.45, w / 2]], 0.0026), blood(k), 0, 0.0058, 0);
  if (guard) P.add(rb(0.012, 0.012, w * 2.4, 0.004), brass(k), -0.006, 0.007, 0);
  P.add(rb(handle, 0.018, Math.max(0.022, w * 0.9), 0.008), handleMat, -handle / 2 - 0.012, 0.009, 0);
  return G(P);
}
const knife: Make = (k, o) => blade(k, o, 0.18, 0.032, 0.12, false, black(k));
const dagger: Make = (k, o) =>
  has(o.label, /espada|sword|épée|epee|spada|schwert|ropera/i)
    ? blade(k, o, 0.9, 0.025, 0.16, true, k.plain('#2b1c12', 0.6))
    : blade(k, o, 0.16, 0.018, 0.09, true, k.plain('#3a2418', 0.5));

const bottle: Make = (k) => {
  const P = new Parts();
  const green = glass(k, '#1d4a2a', 0.85);
  const prof: [number, number][] = [[0, 0.004], [0.044, 0], [0.046, 0.02], [0.046, 0.19], [0.04, 0.22], [0.016, 0.26], [0.015, 0.3], [0.017, 0.305], [0.0, 0.305]];
  vessel(P, green, prof, true);
  // Tumbada: la base en x = 0 y el cuello hacia −x; la cápsula dorada y la etiqueta, encima.
  P.add(cyl(0.0175, 0.0175, 0.04, 14), gold(k), -0.28, 0.046, 0, [0, 0, H]);
  P.add(bx(0.09, 0.002, 0.07), k.plain('#ece4cf', 0.7), -0.1, 0.093, 0);
  return G(P);
};

const photos: Make = (k, o) => {
  const P = new Parts();
  const m = textured(k, 'photo', 192, 256, (g) => {
    g.fillStyle = '#f6f3ea';
    g.fillRect(0, 0, 192, 256);
    const gr = g.createLinearGradient(0, 12, 0, 230);
    gr.addColorStop(0, '#a88f6a');
    gr.addColorStop(1, '#4c3d2c');
    g.fillStyle = gr;
    g.fillRect(12, 12, 168, 210);
    g.fillStyle = 'rgba(30,22,14,0.75)';
    g.beginPath();
    g.arc(70, 110, 24, 0, PI * 2);
    g.arc(120, 104, 22, 0, PI * 2);
    g.fill();
    g.fillRect(44, 130, 50, 92);
    g.fillRect(98, 124, 46, 98);
  });
  for (let i = 0; i < 3; i++) P.add(bx(0.09, 0.0008, 0.12), m, (i - 1) * 0.05 + o.r() * 0.02, 0.001 + i * 0.0009, (o.r() - 0.5) * 0.04, [0, (o.r() - 0.5) * 1.2, 0]);
  return G(P);
};

const bust: Make = (k) => {
  const P = new Parts();
  const stone = k.plain('#a9a49a', 0.85);
  P.add(lathe([[0, 0], [0.05, 0], [0.05, 0.03], [0.035, 0.04], [0.03, 0.06], [0.0, 0.06]], 20), stone);
  P.add(lathe([[0, 0.06], [0.06, 0.07], [0.05, 0.12], [0.02, 0.14], [0, 0.14]], 20), stone);
  const head = new THREE.SphereGeometry(0.042, 16, 12);
  head.scale(0.85, 1.1, 0.95);
  P.add(head, stone, 0, 0.18, 0);
  return G(P);
};

const ticket: Make = (k) => {
  const P = new Parts();
  const m = textured(k, 'ticket', 256, 128, (g) => {
    g.fillStyle = '#efe5cc';
    g.fillRect(0, 0, 256, 128);
    g.fillStyle = '#9b2f2a';
    g.fillRect(0, 0, 256, 20);
    g.fillStyle = 'rgba(40,30,20,0.8)';
    for (let i = 0; i < 4; i++) g.fillRect(20, 38 + i * 20, 120 + (i % 2) * 40, 6);
    g.fillStyle = '#2a2a2a';
    g.beginPath();
    g.arc(210, 80, 10, 0, PI * 2);
    g.fill();
  });
  P.add(bx(0.1, 0.0008, 0.05), m, 0, 0.001, 0);
  return G(P);
};

const rose: Make = (k, o) => {
  const P = new Parts();
  const red = k.plain('#8e0f1f', 0.55);
  for (let i = 0; i < 10; i++) {
    const p = new THREE.SphereGeometry(0.014, 8, 6);
    p.scale(1, 0.12, 0.8);
    P.add(p, red, (o.r() - 0.5) * 0.4, 0.002, (o.r() - 0.5) * 0.25, [0, o.r() * PI, 0]);
  }
  P.add(cyl(0.003, 0.003, 0.3, 6), k.plain('#2e4a22', 0.7), 0.05, 0.004, 0.02, [0, 0.4, H]);
  const bud = new THREE.SphereGeometry(0.022, 12, 10);
  bud.scale(1.2, 0.9, 0.9);
  P.add(bud, red, -0.09, 0.02, -0.04);
  return G(P);
};

const oldKey: Make = (k) => {
  const P = new Parts();
  const m = brass(k);
  P.add(new THREE.TorusGeometry(0.016, 0.004, 8, 18), m, -0.05, 0.004, 0, [H, 0, 0]);
  P.add(cyl(0.0035, 0.0035, 0.08, 8), m, 0.005, 0.004, 0, [0, 0, H]);
  P.add(bx(0.014, 0.006, 0.02), m, 0.038, 0.004, 0.01);
  return G(P);
};
const key: Make = (k) => {
  const P = new Parts();
  const m = k.plain('#c9c2a8', 0.3, 1);
  P.add(rb(0.026, 0.003, 0.024, 0.008), m, -0.025, 0.0015, 0);
  P.add(flat([[-0.012, -0.005], [0.03, -0.005], [0.034, 0], [0.03, 0.004], [0.02, 0.006], [0.012, 0.004], [-0.012, 0.005]], 0.002), m, 0, 0.0005, 0);
  return G(P);
};

const glassShards: Make = (k, o) => {
  const P = new Parts();
  for (let i = 0; i < 9; i++) {
    const a = 0.02 + o.r() * 0.05;
    P.add(flat([[0, 0], [a, (o.r() - 0.5) * a], [a * o.r(), a * 0.8]], 0.003), glass(k, '#dfeef0', 0.45), (o.r() - 0.5) * 0.35, 0.0005, (o.r() - 0.5) * 0.3, [0, o.r() * PI * 2, 0]);
  }
  return G(P);
};

const wineGlass: Make = (k, o) => {
  const P = new Parts();
  const flute = has(o.label, /cava|champ|flaut|flute|sekt|espumoso|spumante|copa de borde/i);
  const prof: [number, number][] = flute
    ? [[0, 0], [0.032, 0], [0.032, 0.003], [0.004, 0.006], [0.004, 0.1], [0.022, 0.12], [0.028, 0.2], [0.027, 0.21]]
    : [[0, 0], [0.035, 0], [0.035, 0.003], [0.004, 0.006], [0.004, 0.08], [0.03, 0.092], [0.044, 0.125], [0.04, 0.17], [0.039, 0.172]];
  vessel(P, glass(k), prof, !flute);
  return G(P);
};

const cocktail: Make = (k) => {
  const P = new Parts();
  vessel(P, glass(k), [[0, 0], [0.04, 0], [0.04, 0.003], [0.004, 0.006], [0.004, 0.09], [0.06, 0.15], [0.059, 0.152]], false);
  return G(P);
};

const bricks: Make = (k, o) => {
  const P = new Parts();
  const m = k.plain('#9a4a32', 0.95);
  P.add(rb(0.215, 0.065, 0.1025, 0.006), m, 0, 0.0325, 0);
  P.add(rb(0.215, 0.065, 0.1025, 0.006), m, 0.05, 0.04, 0.13, [0.15, 0.6 + o.r(), 0]);
  return G(P);
};

const ladder: Make = (k) => {
  const P = new Parts();
  const al = k.plain('#b9bcc0', 0.35, 0.9);
  // Tumbada en el suelo, cerrada.
  for (const z of [-0.2, 0.2]) P.add(bx(1.1, 0.025, 0.05), al, 0, 0.0125, z);
  for (let i = 0; i < 4; i++) P.add(bx(0.06, 0.02, 0.4), al, -0.4 + i * 0.27, 0.03, 0);
  return G(P);
};

const skis: Make = (k) => {
  const P = new Parts();
  const c = k.plain(mix(k.accent, '#c03028', 0.5), 0.35);
  for (const z of [-0.05, 0.05]) {
    P.add(rb(1.6, 0.012, 0.07, 0.005), c, 0, 0.006, z);
    P.add(rb(0.12, 0.012, 0.07, 0.005), c, 0.85, 0.03, z, [0, 0, 0.35]);
    P.add(rb(0.12, 0.03, 0.06, 0.008), k.plain('#2a2a2c', 0.5), 0.05, 0.025, z);
  }
  return G(P);
};

const clapper: Make = (k) => {
  const P = new Parts();
  const stripes = textured(k, 'clap', 256, 32, (g) => {
    for (let x = -32; x < 256; x += 32) {
      g.fillStyle = (x / 32) % 2 ? '#f4f4f4' : '#111';
      g.beginPath();
      g.moveTo(x, 32);
      g.lineTo(x + 16, 0);
      g.lineTo(x + 48, 0);
      g.lineTo(x + 32, 32);
      g.fill();
    }
  });
  P.add(rb(0.28, 0.012, 0.24, 0.003), k.plain('#1a1a1a', 0.5), 0, 0.006, 0);
  P.add(bx(0.28, 0.014, 0.04), stripes, 0, 0.012, -0.135, [0, 0, 0]);
  return G(P);
};

const scissors: Make = (k, o) => {
  const P = new Parts();
  const m = steel(k);
  for (const s of [-1, 1]) {
    P.add(flat([[0, -0.006], [0.11, -0.002], [0.12, 0], [0.0, 0.006]], 0.002), m, 0, 0.002 + (s > 0 ? 0.002 : 0), 0, [0, s * 0.12, 0]);
    P.add(new THREE.TorusGeometry(0.016, 0.004, 6, 14), black(k), -0.03, 0.004, s * 0.022, [H, 0, 0]);
  }
  if (o.bloody) P.add(flat([[0.05, -0.006], [0.11, -0.002], [0.12, 0], [0.05, 0.006]], 0.0028), blood(k), 0, 0.0015, 0);
  return G(P);
};

const lipstick: Make = (k) => {
  const P = new Parts();
  P.add(cyl(0.009, 0.009, 0.05, 14), gold(k), 0, 0.009, 0, [0, 0, H]);
  P.add(cyl(0.007, 0.007, 0.02, 12), k.plain('#9e1b2e', 0.35), 0.035, 0.009, 0, [0, 0, H]);
  return G(P);
};

const bell: Make = (k) => {
  const P = new Parts();
  P.add(cyl(0.055, 0.058, 0.014, 24), k.plain('#2a2420', 0.4), 0, 0.007, 0);
  P.add(new THREE.SphereGeometry(0.046, 20, 10, 0, PI * 2, 0, H), brass(k), 0, 0.014, 0);
  P.add(cyl(0.006, 0.006, 0.02, 8), brass(k), 0, 0.064, 0);
  return G(P);
};

const scarf: Make = (k, o) => {
  const P = new Parts();
  const m = k.fabric(mix(k.accent, '#a0322c', 0.4), 0.95);
  let x = -0.45;
  let a = 0;
  for (let i = 0; i < 7; i++) {
    a += (o.r() - 0.5) * 0.9;
    P.add(rb(0.17, 0.012, 0.19, 0.005), m, x, 0.006 + (i % 2) * 0.002, Math.sin(i) * 0.05, [0, a, 0]);
    x += 0.14;
  }
  return G(P);
};

const violin: Make = (k) => {
  const P = new Parts();
  const shape = new THREE.Shape();
  shape.moveTo(-0.18, 0);
  shape.bezierCurveTo(-0.18, 0.11, -0.04, 0.11, -0.03, 0.07);
  shape.bezierCurveTo(-0.02, 0.055, 0.02, 0.055, 0.03, 0.065);
  shape.bezierCurveTo(0.06, 0.1, 0.17, 0.09, 0.17, 0);
  shape.bezierCurveTo(0.17, -0.09, 0.06, -0.1, 0.03, -0.065);
  shape.bezierCurveTo(0.02, -0.055, -0.02, -0.055, -0.03, -0.07);
  shape.bezierCurveTo(-0.04, -0.11, -0.18, -0.11, -0.18, 0);
  const body = new THREE.ExtrudeGeometry(shape, { depth: 0.035, bevelEnabled: true, bevelThickness: 0.004, bevelSize: 0.004, bevelSegments: 2, curveSegments: 10 });
  body.rotateX(H);
  body.translate(0, 0.04, 0);
  P.add(body, k.plain('#8a3f17', 0.25), 0, 0, 0);
  P.add(bx(0.26, 0.012, 0.028), k.plain('#121212', 0.4), 0.27, 0.045, 0);
  P.add(cyl(0.015, 0.015, 0.03, 12), k.plain('#6e3214', 0.3), 0.41, 0.04, 0, [H, 0, 0]);
  return G(P);
};

const glove: Make = (k, o) => {
  const P = new Parts();
  const latex = has(o.label, /l[aá]tex|nitril/i);
  const m = latex ? k.plain('#cfd8e6', 0.45) : k.plain('#3a2418', 0.45);
  const palm = new THREE.SphereGeometry(1, 14, 10);
  palm.scale(0.055, 0.014, 0.045);
  P.add(palm, m, 0, 0.014, 0);
  for (let i = 0; i < 4; i++) {
    const f = new THREE.CapsuleGeometry(0.009, 0.05 + (i === 1 || i === 2 ? 0.012 : 0), 4, 8);
    P.add(f, m, 0.08, 0.01, (i - 1.5) * 0.019, [0, 0, H]);
  }
  P.add(new THREE.CapsuleGeometry(0.01, 0.04, 4, 8), m, 0.03, 0.01, 0.05, [0, -0.7, H]);
  P.add(cyl(0.03, 0.032, 0.06, 14), m, -0.075, 0.016, 0, [0, 0, H]);
  return G(P);
};

const clock: Make = (k) => {
  const P = new Parts();
  const face = textured(k, 'clockface', 128, 128, (g) => {
    g.fillStyle = '#f2ecdc';
    g.fillRect(0, 0, 128, 128);
    g.strokeStyle = '#222';
    g.lineWidth = 3;
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * PI * 2;
      g.beginPath();
      g.moveTo(64 + Math.cos(a) * 50, 64 + Math.sin(a) * 50);
      g.lineTo(64 + Math.cos(a) * 58, 64 + Math.sin(a) * 58);
      g.stroke();
    }
    g.lineWidth = 4;
    g.beginPath();
    g.moveTo(64, 64);
    g.lineTo(64, 28);
    g.moveTo(64, 64);
    g.lineTo(92, 74);
    g.stroke();
  });
  P.add(rb(0.24, 0.09, 0.17, 0.02), k.darkWood(), 0, 0.045, 0);
  P.add(cyl(0.06, 0.06, 0.004, 28), face, -0.02, 0.091, 0);
  P.add(new THREE.TorusGeometry(0.062, 0.005, 8, 28), brass(k), -0.02, 0.092, 0, [H, 0, 0]);
  return G(P);
};

const cable: Make = (k, o) => {
  const P = new Parts();
  const white = k.plain('#ecebe6', 0.5);
  P.add(tube(wiggle(8, 0.7, 0.08, o.r), 0.0022), white);
  P.add(rb(0.04, 0.022, 0.03, 0.005), white, -0.37, 0.011, 0);
  P.add(rb(0.02, 0.006, 0.012, 0.002), steel(k), 0.36, 0.004, 0);
  return G(P);
};

const tie: Make = (k) => {
  const P = new Parts();
  P.add(flat([[0, -0.004], [0.36, -0.018], [0.4, -0.004], [0.42, 0], [0.4, 0.004], [0.36, 0.018], [0, 0.004], [-0.04, 0]], 0.003), k.fabric(mix(k.accent, '#7a2630', 0.5), 0.5), -0.2, 0, 0);
  return G(P);
};

const scroll: Make = (k) => {
  const P = new Parts();
  P.add(cyl(0.016, 0.016, 0.2, 16), k.plain('#e6dcc0', 0.85), 0, 0.016, 0, [H, 0, 0]);
  P.add(bx(0.12, 0.0008, 0.2), writtenPaper(k), 0.075, 0.001, 0);
  return G(P);
};

const suitcase: Make = (k, o) => {
  const P = new Parts();
  const small = has(o.label, /malet[ií]n|brief|porte-doc|pasta|valigett|akten|carteira/i);
  const [w, h, d] = small ? [0.42, 0.1, 0.32] : [0.6, 0.22, 0.42];
  P.add(rb(w, h, d, 0.02), k.leather(), 0, h / 2, 0);
  P.add(new THREE.TorusGeometry(0.035, 0.007, 8, 16, PI), black(k), 0, h / 2, d / 2 + 0.004, [0, 0, 0]);
  for (const x of [-w / 3, w / 3]) P.add(bx(0.03, 0.012, 0.008), brass(k), x, h * 0.8, d / 2);
  return G(P);
};

const compass: Make = (k) => {
  const P = new Parts();
  const face = textured(k, 'compass', 128, 128, (g) => {
    g.fillStyle = '#efe7d2';
    g.fillRect(0, 0, 128, 128);
    g.fillStyle = '#a8322c';
    g.beginPath();
    g.moveTo(64, 14);
    g.lineTo(72, 64);
    g.lineTo(56, 64);
    g.fill();
    g.fillStyle = '#222';
    g.beginPath();
    g.moveTo(64, 114);
    g.lineTo(72, 64);
    g.lineTo(56, 64);
    g.fill();
  });
  P.add(cyl(0.032, 0.033, 0.014, 24), brass(k), 0, 0.007, 0);
  P.add(cyl(0.027, 0.027, 0.002, 24), face, 0, 0.0145, 0);
  return G(P);
};

const microphone: Make = (k) => {
  const P = new Parts();
  P.add(lathe([[0, 0], [0.012, 0], [0.02, 0.16], [0.024, 0.17], [0, 0.17]], 14), black(k), 0, 0.022, 0, [0, 0, H]);
  P.add(new THREE.SphereGeometry(0.028, 14, 10), k.plain('#9a9ea4', 0.45, 0.8), -0.19, 0.028, 0);
  return G(P);
};

const vhs: Make = (k) => {
  const P = new Parts();
  const lab = textured(k, 'vhs', 256, 64, (g) => {
    g.fillStyle = '#f2efe6';
    g.fillRect(0, 0, 256, 64);
    g.strokeStyle = 'rgba(30,40,110,0.8)';
    g.lineWidth = 3;
    g.beginPath();
    g.moveTo(14, 36);
    for (let x = 14; x < 180; x += 8) g.lineTo(x, 36 + Math.sin(x) * 4);
    g.stroke();
  });
  P.add(rb(0.187, 0.025, 0.103, 0.003), k.plain('#121212', 0.35), 0, 0.0125, 0);
  P.add(bx(0.12, 0.001, 0.03), lab, 0, 0.0255, 0.02);
  P.add(bx(0.06, 0.001, 0.02), glass(k, '#555b60', 0.7), 0, 0.0255, -0.025);
  return G(P);
};

const vase: Make = (k, o) => {
  const P = new Parts();
  const isGlass = has(o.label, /cristal|glass|verre|vidro|vetro|glas/i);
  const m = isGlass ? glass(k, '#dbe8ea', 0.45) : k.plain(mix(k.accent, '#d8d2c4', 0.6), 0.25);
  vessel(P, m, [[0, 0], [0.05, 0], [0.07, 0.06], [0.075, 0.12], [0.05, 0.2], [0.035, 0.25], [0.045, 0.27], [0.043, 0.272]], true);
  const sh = glassShards(k, o);
  for (const c of sh.children) P.add((c as THREE.Mesh).geometry.clone().translate(0.2, 0, 0.08), m);
  if (o.bloody) {
    const b = new THREE.SphereGeometry(0.03, 10, 8);
    b.scale(1.2, 0.3, 1);
    P.add(b, blood(k), -0.02, 0.075, 0.03);
  }
  return G(P);
};

const teapot: Make = (k) => {
  const P = new Parts();
  const m = porcelain(k);
  P.add(lathe([[0, 0], [0.05, 0], [0.07, 0.04], [0.068, 0.09], [0.045, 0.12], [0.03, 0.125], [0, 0.125]], 24), m);
  P.add(new THREE.SphereGeometry(0.012, 10, 8), m, 0, 0.13, 0);
  P.add(cyl(0.008, 0.014, 0.09, 10), m, 0.09, 0.08, 0, [0, 0, -0.8]);
  P.add(new THREE.TorusGeometry(0.032, 0.007, 8, 14, PI), m, -0.075, 0.07, 0, [0, 0, H]);
  return G(P);
};

const pills: Make = (k, o) => {
  const P = new Parts();
  P.add(rb(0.09, 0.003, 0.045, 0.001), k.plain('#c8ccd0', 0.3, 0.8), 0, 0.0015, 0);
  for (let i = 0; i < 5; i++) for (let j = 0; j < 2; j++) {
    const b = new THREE.SphereGeometry(0.006, 8, 6, 0, PI * 2, 0, H);
    b.scale(1, 0.6, 1);
    P.add(b, glass(k, '#f4f4f4', 0.5), -0.034 + i * 0.017, 0.003, -0.01 + j * 0.02);
  }
  for (let i = 0; i < 3; i++) {
    const pl = new THREE.SphereGeometry(0.0055, 10, 6);
    pl.scale(1.3, 0.5, 1);
    P.add(pl, k.plain('#f6f2e8', 0.5), 0.07 + o.r() * 0.05, 0.003, (o.r() - 0.5) * 0.06);
  }
  return G(P);
};

const candle: Make = (k, o) => {
  const P = new Parts();
  const lit = has(o.label, /encendid|lit\b|allum|accesa|brennend|acesa/i);
  const silver = has(o.label, /plata|silver|argent|prata|silber|candelab/i);
  const m = silver ? k.plain('#d4d6d8', 0.2, 1) : brass(k);
  const wax = k.plain('#efe6cf', 0.6);
  if (lit) {
    P.add(lathe([[0, 0], [0.05, 0], [0.045, 0.012], [0.012, 0.03], [0.01, 0.12], [0.03, 0.14], [0.028, 0.15], [0, 0.15]], 18), m);
    P.add(cyl(0.011, 0.011, 0.12, 12), wax, 0, 0.21, 0);
    P.add(new THREE.SphereGeometry(0.008, 8, 6).scale(1, 1.8, 1), k.mat('flame', () => new THREE.MeshStandardMaterial({ color: '#ffb347', emissive: '#ff9a2e', emissiveIntensity: 2 })), 0, 0.285, 0);
  } else {
    P.add(lathe([[0, 0], [0.05, 0], [0.045, 0.012], [0.012, 0.03], [0.01, 0.2], [0.03, 0.22], [0, 0.22]], 18), m, 0, 0.05, 0, [0, 0, H]);
    P.add(cyl(0.011, 0.011, 0.12, 12), wax, -0.29, 0.03, 0.01, [0, 0, H]);
    if (o.bloody) P.add(new THREE.SphereGeometry(0.03, 10, 6).scale(1, 0.4, 1.2), blood(k), 0.0, 0.045, 0);
  }
  return G(P);
};

const rod: Make = (k) => {
  const P = new Parts();
  P.add(lathe([[0.004, 0], [0.012, 0], [0.01, 0.4], [0.004, 1.6], [0, 1.6]], 8), k.plain('#3a3a2a', 0.4), -0.8, 0.012, 0, [0, 0, -H]);
  P.add(cyl(0.03, 0.03, 0.025, 16), k.plain('#9aa0a6', 0.4, 0.8), -0.55, 0.03, 0.03, [H, 0, 0]);
  return G(P);
};

const trophy: Make = (k, o) => {
  const P = new Parts();
  const m = bronze(k);
  vessel(P, m, [[0, 0], [0.05, 0], [0.05, 0.04], [0.02, 0.05], [0.012, 0.12], [0.05, 0.16], [0.065, 0.24], [0.06, 0.25], [0, 0.17]], true);
  if (o.bloody) P.add(new THREE.SphereGeometry(0.03, 10, 6).scale(0.6, 0.6, 1.2), blood(k), 0.01, 0.05, 0.02);
  return G(P);
};

const casing: Make = (k) => {
  const P = new Parts();
  P.add(cyl(0.0048, 0.0048, 0.019, 12), brass(k), 0, 0.0048, 0, [0, 0, H]);
  P.add(cyl(0.005, 0.005, 0.0015, 12), brass(k), -0.010, 0.005, 0, [0, 0, H]);
  return G(P);
};

const hammer: Make = (k, o) => {
  const P = new Parts();
  const mallet = has(o.label, /mazo|mallet|maillet|maço|mazza|holzhammer|pis[oó]n/i);
  const head = mallet ? (has(o.label, /bronce|bronze/i) ? bronze(k) : k.plain('#8a6a48', 0.7)) : steel(k);
  P.add(cyl(0.013, 0.015, 0.3, 10), k.plain('#9a7448', 0.6), 0, 0.015, 0, [0, 0, H]);
  P.add(mallet ? cyl(0.045, 0.045, 0.14, 16) : bx(0.03, 0.03, 0.11), head, 0.16, mallet ? 0.045 : 0.017, 0, mallet ? [H, 0, 0] : [0, 0, 0]);
  if (o.bloody) P.add(new THREE.SphereGeometry(0.025, 10, 6).scale(1, 0.5, 1), blood(k), 0.17, mallet ? 0.09 : 0.03, 0.03);
  return G(P);
};

const syringe: Make = (k) => {
  const P = new Parts();
  P.add(cyl(0.007, 0.007, 0.08, 12), glass(k, '#eef4f6', 0.5), 0, 0.007, 0, [0, 0, H]);
  P.add(cyl(0.004, 0.004, 0.05, 8), k.plain('#f4f4f4', 0.5), -0.055, 0.007, 0, [0, 0, H]);
  P.add(cyl(0.009, 0.009, 0.003, 12), k.plain('#f4f4f4', 0.5), -0.08, 0.009, 0, [0, 0, H]);
  P.add(cyl(0.0006, 0.0006, 0.03, 4), steel(k), 0.055, 0.007, 0, [0, 0, H]);
  return G(P);
};

const glasses: Make = (k) => {
  const P = new Parts();
  const m = black(k);
  for (const s of [-1, 1]) {
    P.add(new THREE.TorusGeometry(0.024, 0.0025, 6, 20), m, 0, 0.004, s * 0.032, [H, 0, 0]);
    P.add(cyl(0.0022, 0.0022, 0.13, 6), m, -0.07, 0.004, s * 0.058, [0, 0, H]);
  }
  P.add(bx(0.006, 0.003, 0.016), m, 0, 0.004, 0);
  return G(P);
};

const notebook: Make = (k, o) => {
  const P = new Parts();
  const col = has(o.label, /roj|red|roug|verm|ross|rot/i) ? '#8a1f22' : mix(k.accent, '#2a2420', 0.4);
  P.add(rb(0.15, 0.016, 0.21, 0.003), k.plain(col, 0.6), 0, 0.008, 0);
  P.add(bx(0.144, 0.012, 0.004), paper(k), 0.0, 0.008, 0.104);
  return G(P);
};

const folder: Make = (k) => {
  const P = new Parts();
  P.add(bx(0.24, 0.002, 0.32), k.plain('#c9a96a', 0.8), 0, 0.001, 0);
  P.add(bx(0.21, 0.002, 0.297), writtenPaper(k), 0.02, 0.003, 0.01, [0, 0.08, 0]);
  return G(P);
};

const ring: Make = (k) => {
  const P = new Parts();
  P.add(new THREE.TorusGeometry(0.012, 0.0018, 8, 24), gold(k), 0, 0.002, 0, [H, 0, 0]);
  return G(P);
};

const envelope: Make = (k, o) => {
  const P = new Parts();
  const red = has(o.label, /roj|red|roug|verm|ross|rot/i);
  P.add(bx(0.16, 0.002, 0.11), k.plain(red ? '#a3202c' : '#efe9dc', 0.8), 0, 0.001, 0);
  P.add(flat([[-0.08, -0.055], [0.08, -0.055], [0, 0.01]], 0.001), k.plain(red ? '#8a1822' : '#e2dccb', 0.8), 0, 0.002, 0);
  return G(P);
};

const gear: Make = (k) => {
  const P = new Parts();
  const pts: [number, number][] = [];
  const n = 14;
  for (let i = 0; i < n * 2; i++) {
    const a = (i / (n * 2)) * PI * 2;
    const r = i % 2 ? 0.028 : 0.034;
    pts.push([Math.cos(a) * r, Math.sin(a) * r]);
  }
  P.add(flat(pts, 0.004), brass(k));
  P.add(cyl(0.005, 0.005, 0.01, 10), steel(k), 0, 0.005, 0);
  return G(P);
};

const card: Make = (k) => {
  const P = new Parts();
  const m = textured(k, 'ace', 128, 176, (g) => {
    g.fillStyle = '#fbfaf5';
    g.fillRect(0, 0, 128, 176);
    g.fillStyle = '#111';
    g.font = 'bold 90px serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText('♠', 64, 92);
    g.font = 'bold 22px serif';
    g.fillText('A', 16, 20);
  });
  P.add(bx(0.063, 0.0006, 0.088), m, 0, 0.0008, 0);
  return G(P);
};

const rope: Make = (k, o) => {
  const P = new Parts();
  const col = has(o.label, /naranj|orange|laranj|arancio/i) ? '#e0661f' : has(o.label, /blanc|white|branc|bianc|weiß|weiss/i) ? '#ece8de' : has(o.label, /terciopel|velvet|velours|veludo|vellut|samt/i) ? '#7a1a2a' : '#b49a6a';
  P.add(tube(wiggle(9, 0.6, 0.09, o.r), 0.006), k.plain(col, 0.85));
  return G(P);
};

const figurine: Make = (k) => {
  const P = new Parts();
  const clay = k.plain('#b0673e', 0.85);
  P.add(lathe([[0, 0], [0.025, 0], [0.022, 0.03], [0.016, 0.07], [0, 0.075]], 14), clay, 0, 0.022, 0, [0, 0, H]);
  P.add(new THREE.SphereGeometry(0.012, 10, 8), clay, -0.085, 0.018, 0);
  return G(P);
};

const smallBottle: Make = (k) => {
  const P = new Parts();
  vessel(P, k.plain('#f0f2f4', 0.4), [[0, 0], [0.016, 0], [0.016, 0.05], [0.008, 0.06], [0.006, 0.075], [0, 0.075]], true);
  return G(P);
};

const awl: Make = (k, o) => {
  const P = new Parts();
  P.add(lathe([[0, 0], [0.014, 0.005], [0.016, 0.06], [0.01, 0.1], [0, 0.1]], 12), k.plain('#7a4a26', 0.6), -0.05, 0.015, 0, [0, 0, -H]);
  P.add(cyl(0.0035, 0.0008, 0.09, 8), steel(k), 0.09, 0.01, 0, [0, 0, -H]);
  if (o.bloody) P.add(cyl(0.0042, 0.002, 0.04, 8), blood(k), 0.11, 0.01, 0, [0, 0, -H]);
  return G(P);
};

// ——— Pruebas sueltas de los casos escritos ———

/** Color de una tela o pluma según el texto (azul marino, rojo, blanco…). */
const clothColor = (l: string, fallback: string) =>
  has(l, /marino|navy|marine/i)
    ? '#1c2740'
    : has(l, /azul|blue|bleu|blu|blau/i)
      ? '#2d4f8a'
      : has(l, /roj|red\b|roug|ross|rot\b|vermelh/i)
        ? '#9a1c22'
        : has(l, /blanc|white|weiß|weiss|bianc|branc/i)
          ? '#ece9e2'
          : has(l, /negr|black|noir|nero|schwarz|pret/i)
            ? '#17181c'
            : fallback;

/** Bulto blando (trapo, piedra): una esfera deformada con un ruido que depende de la dirección, sin grietas. */
function lump(r: number, sx: number, sy: number, sz: number, seed: number, amp = 0.28) {
  const g = new THREE.SphereGeometry(r, 20, 14);
  const p = g.attributes.position;
  const v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i).normalize();
    const n = Math.sin(v.x * 5.1 + seed) * Math.cos(v.z * 4.3 - seed * 0.7) + 0.6 * Math.sin(v.y * 7.7 + v.x * 3.1 + seed * 1.9);
    const k = r * (1 + amp * n * 0.6);
    p.setXYZ(i, v.x * k * sx, v.y * k * sy, v.z * k * sz);
  }
  g.computeVertexNormals();
  return g;
}

/** Lámina plana (tela, papel, plástico) a partir de su contorno en el suelo. */
function film(pts: [number, number][], y: number) {
  const g = new THREE.ShapeGeometry(new THREE.Shape(pts.map(([x, z]) => new THREE.Vector2(x, z))));
  g.rotateX(H);
  g.translate(0, y, 0);
  return g;
}
const twoSided = (k: Kit, color: string, rough = 0.6) =>
  k.mat(`two:${color}:${rough}`, () => new THREE.MeshStandardMaterial({ color, roughness: rough, side: THREE.DoubleSide }));

const feather: Make = (k, o) => {
  const P = new Parts();
  const col = clothColor(o.label, '#17181c');
  const light = col === '#ece9e2';
  // Barbas: la de fuera, estrecha; la de dentro, ancha; con algún hueco donde se separan
  for (const [side, w] of [[1, 0.03], [-1, 0.017]] as const) {
    const pts: [number, number][] = [[-0.07, 0]];
    for (let i = 1; i < 18; i++) {
      const u = i / 18;
      const gap = o.r() < 0.18 ? 0.55 : 1;
      pts.push([-0.07 + u * 0.2, side * w * Math.sin(PI * Math.pow(u, 0.75)) * gap]);
    }
    pts.push([0.13, 0]);
    P.add(film(pts, 0.0022 + (side > 0 ? 0 : 0.0003)), twoSided(k, col, 0.5));
  }
  // Plumón junto al cañón
  P.add(film([[-0.09, 0], [-0.08, 0.016], [-0.065, 0.02], [-0.06, 0], [-0.065, -0.014], [-0.08, -0.012]], 0.0021), twoSided(k, mix(col, '#9a9a9a', 0.35), 0.9));
  // Raquis y cañón
  P.add(cyl(0.0008, 0.0021, 0.24, 6), k.plain(light ? '#f6f3ec' : '#3a3a40', 0.45), 0.01, 0.0024, 0, [0, 0, H]);
  return G(P);
};

const wrench: Make = (k, o) => {
  const P = new Parts();
  const m = steel(k);
  P.add(rb(0.17, 0.009, 0.024, 0.004), m, -0.03, 0.0045, 0);
  // Cabeza con la boca abierta y el tornillo sin fin
  P.add(flat([[0.05, -0.022], [0.085, -0.03], [0.1, -0.012], [0.1, 0.008], [0.085, 0.008], [0.085, -0.008], [0.065, -0.008], [0.055, 0.02], [0.05, 0.02]], 0.011), m);
  P.add(flat([[0.072, 0.012], [0.1, 0.012], [0.105, 0.034], [0.08, 0.03]], 0.01), m);
  P.add(cyl(0.006, 0.006, 0.014, 12), k.plain('#8d9196', 0.35, 1), 0.066, 0.006, 0.024, [H, 0, 0]);
  if (o.bloody) P.add(new THREE.SphereGeometry(0.02, 10, 6).scale(1, 0.25, 1), blood(k), 0.08, 0.011, 0);
  return G(P);
};

const fountainPen: Make = (k) => {
  const P = new Parts();
  const lacquer = k.plain('#121214', 0.15);
  P.add(cyl(0.0062, 0.0055, 0.085, 14), lacquer, -0.02, 0.0062, 0, [0, 0, H]);
  P.add(cyl(0.0068, 0.0068, 0.004, 14), gold(k), 0.024, 0.0068, 0, [0, 0, H]);
  P.add(cyl(0.0045, 0.0035, 0.014, 12), lacquer, 0.033, 0.0062, 0, [0, 0, H]);
  // Plumín de oro, plano
  P.add(flat([[0.039, -0.0035], [0.06, 0], [0.039, 0.0035]], 0.0008), gold(k), 0, 0.0052, 0);
  // El capuchón, al lado, con su clip
  P.add(cyl(0.007, 0.0068, 0.06, 14), lacquer, -0.015, 0.007, 0.022, [0, 0, H]);
  P.add(bx(0.045, 0.002, 0.003), gold(k), -0.02, 0.0145, 0.022);
  return G(P);
};

const sequins: Make = (k, o) => {
  const P = new Parts();
  const m = k.plain(clothColor(o.label, '#c9a23a'), 0.15, 0.9);
  for (let i = 0; i < 26; i++) {
    const a = o.r() * PI * 2;
    const d = Math.sqrt(o.r()) * 0.07;
    P.add(cyl(0.0035, 0.0035, 0.0006, 10), m, Math.cos(a) * d * 1.4, 0.0004 + o.r() * 0.0006, Math.sin(a) * d, [(o.r() - 0.5) * 0.4, 0, (o.r() - 0.5) * 0.4]);
  }
  return G(P);
};

/** Tira de tela (venda, jirón) que serpentea un poco por el suelo. */
function strip(P: Parts, m: THREE.Material, len: number, w: number, r: () => number) {
  const n = 12;
  const mid = Array.from({ length: n + 1 }, (_, i) => [(i / n - 0.5) * len, Math.sin(i * 0.9 + r() * 2) * w * 0.8] as [number, number]);
  const ragged = (u: number) => w / 2 * (0.85 + r() * 0.3) * (u === 0 || u === n ? 0.7 : 1);
  const top = mid.map(([x, z], i) => [x, z + ragged(i)] as [number, number]);
  const bot = mid.map(([x, z], i) => [x, z - ragged(i)] as [number, number]).reverse();
  P.add(film([...top, ...bot], 0.002), m);
}

const bandage: Make = (k, o) => {
  const P = new Parts();
  strip(P, twoSided(k, has(o.label, /lino|linen|lin\b|leinen/i) ? '#d3c6a4' : '#efeae0', 0.95), 0.32, 0.045, o.r);
  return G(P);
};

const clothScrap: Make = (k, o) => {
  const P = new Parts();
  const pts: [number, number][] = [];
  for (let i = 0; i < 11; i++) {
    const a = (i / 11) * PI * 2;
    const rr = 0.035 * (0.6 + o.r() * 0.7);
    pts.push([Math.cos(a) * rr * 1.5, Math.sin(a) * rr]);
  }
  P.add(film(pts, 0.002), twoSided(k, clothColor(o.label, '#3a3f4a'), 0.95));
  // Hilos sueltos del desgarro
  for (let i = 0; i < 3; i++) P.add(tube(wiggle(4, 0.03, 0.004, o.r), 0.0005, 0.0025), k.plain(clothColor(o.label, '#3a3f4a'), 0.9), 0.06, 0, (i - 1) * 0.008);
  return G(P);
};

const badge: Make = (k, o) => {
  const P = new Parts();
  if (has(o.label, /medall|medal|médaill|medaglia|medaille/i)) {
    P.add(cyl(0.02, 0.02, 0.003, 28), gold(k), 0.02, 0.0015, 0);
    P.add(bx(0.05, 0.0015, 0.028), k.fabric('#8a1c24', 0.8), -0.024, 0.001, 0);
  } else {
    // Escudo de solapa con su alfiler
    P.add(flat([[-0.018, -0.016], [0.012, -0.016], [0.022, 0], [0.012, 0.016], [-0.018, 0.016], [-0.024, 0]], 0.003), gold(k));
    P.add(cyl(0.008, 0.008, 0.0012, 20), k.plain('#1e2a5a', 0.3), 0, 0.0034, 0);
    P.add(cyl(0.0006, 0.0006, 0.03, 4), steel(k), 0, 0.0007, 0.006, [0, 0, H]);
  }
  return G(P);
};

const leadWeight: Make = (k, o) => {
  const P = new Parts();
  if (has(o.label, /plomo|lead|plomb|chumbo|piombo|blei|péndulo|pendul/i)) {
    // Lenteja del péndulo con el vástago roto
    P.add(new THREE.CylinderGeometry(0.06, 0.06, 0.03, 28).scale(1, 1, 1), k.plain('#6e7277', 0.5, 0.6), 0, 0.015, 0);
    P.add(cyl(0.004, 0.004, 0.16, 8), brass(k), -0.13, 0.015, 0, [0, 0, H]);
  } else {
    P.add(lump(0.05, 1.1, 0.7, 0.95, o.r() * 9, 0.35), k.plain('#7c776f', 0.95), 0, 0.033, 0);
  }
  if (o.bloody) P.add(new THREE.SphereGeometry(0.03, 10, 6).scale(1.3, 0.3, 1), blood(k), 0.02, 0.03, 0.01);
  return G(P);
};

const bowl: Make = (k, o) => {
  const P = new Parts();
  const silver = has(o.label, /plata|silver|argent|silber|prata/i);
  vessel(P, silver ? k.plain('#d7d9dc', 0.2, 1) : porcelain(k), [[0, 0], [0.03, 0], [0.034, 0.004], [0.06, 0.035], [0.062, 0.04], [0.058, 0.04], [0.03, 0.007], [0, 0.007]], false, 28);
  if (has(o.label, /resto|residu|résidu|rückst|restos|white|blanc/i)) P.add(cyl(0.025, 0.025, 0.002, 20), k.plain('#f4f2ec', 0.95), 0, 0.009, 0);
  return G(P);
};

const map: Make = (k) => {
  const P = new Parts();
  const m = textured(k, 'map', 512, 340, (g) => {
    g.fillStyle = '#e8dfc4';
    g.fillRect(0, 0, 512, 340);
    // Curvas de nivel
    g.strokeStyle = 'rgba(140,96,52,0.55)';
    g.lineWidth = 1.5;
    for (let j = 0; j < 9; j++) {
      g.beginPath();
      for (let x = 0; x <= 512; x += 16) g.lineTo(x, 60 + j * 30 + Math.sin(x / 60 + j) * 22);
      g.stroke();
    }
    g.fillStyle = 'rgba(120,160,190,0.6)';
    g.fillRect(0, 300, 512, 40);
    // La ruta, en rojo y a trazos
    g.strokeStyle = '#b02020';
    g.lineWidth = 4;
    g.setLineDash([12, 8]);
    g.beginPath();
    g.moveTo(40, 280);
    g.bezierCurveTo(160, 220, 260, 140, 470, 60);
    g.stroke();
    g.setLineDash([]);
    g.strokeStyle = 'rgba(60,50,40,0.5)';
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(256, 0);
    g.lineTo(256, 340);
    g.moveTo(0, 170);
    g.lineTo(512, 170);
    g.stroke();
  });
  sheet(P, m, 0.32, 0.22, 0.08);
  return G(P);
};

const iceAxe: Make = (k, o) => {
  const P = new Parts();
  P.add(cyl(0.014, 0.012, 0.62, 12), k.plain('#7c5a36', 0.55), 0, 0.014, 0, [0, 0, H]);
  P.add(cyl(0.004, 0.012, 0.06, 10), steel(k), 0.34, 0.012, 0, [0, 0, -H]);
  // Cabeza: el pico curvado a un lado y la pala al otro
  P.add(flat([[-0.33, -0.01], [-0.3, -0.01], [-0.3, -0.13], [-0.315, -0.15], [-0.33, -0.12]], 0.012), steel(k), 0, 0.008, 0);
  P.add(flat([[-0.33, 0.01], [-0.3, 0.01], [-0.29, 0.09], [-0.34, 0.09]], 0.01), steel(k), 0, 0.009, 0);
  if (o.bloody) P.add(new THREE.SphereGeometry(0.02, 10, 6).scale(1, 0.4, 2), blood(k), -0.315, 0.02, -0.11);
  return G(P);
};

const lantern: Make = (k, o) => {
  const P = new Parts();
  const iron = k.plain('#2b2a28', 0.55, 0.6);
  P.add(bx(0.14, 0.2, 0.14), iron, 0, 0.1, 0);
  P.add(cyl(0.05, 0.05, 0.012, 24), k.mat('lens:red', () => new THREE.MeshStandardMaterial({ color: '#a01010', roughness: 0.1, emissive: '#3a0000' })), 0.073, 0.11, 0, [0, 0, H]);
  P.add(cyl(0.02, 0.07, 0.05, 4), iron, 0, 0.225, 0, [0, PI / 4, 0]);
  P.add(new THREE.TorusGeometry(0.035, 0.005, 6, 18, PI), iron, 0, 0.25, 0);
  if (o.bloody) P.add(new THREE.SphereGeometry(0.04, 10, 6).scale(1.4, 0.15, 1), blood(k), 0.06, 0.002, 0.04);
  return G(P);
};

const lighterOrBrazier: Make = (k, o) => {
  const P = new Parts();
  if (has(o.label, /braser|brazier|braseiro|brasero|kohlebeck|bracier/i)) {
    vessel(P, k.plain('#8a5a32', 0.35, 1), [[0, 0], [0.2, 0], [0.24, 0.07], [0.26, 0.08], [0.24, 0.08], [0.2, 0.012], [0, 0.012]], false, 32);
    P.add(cyl(0.19, 0.19, 0.02, 28), k.mat('embers', () => new THREE.MeshStandardMaterial({ color: '#2a1a14', roughness: 0.95, emissive: '#5a1a04', emissiveIntensity: 0.6 })), 0, 0.03, 0);
  } else {
    P.add(rb(0.058, 0.012, 0.036, 0.004), k.plain('#c7c9cc', 0.25, 1), 0, 0.006, 0);
    P.add(bx(0.012, 0.004, 0.022), k.plain('#7c7e80', 0.4, 1), 0.024, 0.014, 0);
    P.add(cyl(0.008, 0.008, 0.0008, 18), brass(k), -0.008, 0.0122, 0);
  }
  return G(P);
};

const purse: Make = (k) => {
  const P = new Parts();
  const velvet = k.fabric('#5a1a2a', 0.9);
  P.add(new THREE.SphereGeometry(0.05, 18, 12).scale(1.2, 0.45, 1), velvet, 0, 0.022, 0);
  P.add(cyl(0.018, 0.03, 0.03, 14), velvet, -0.065, 0.02, 0, [0, 0, H]);
  P.add(new THREE.TorusGeometry(0.03, 0.0018, 6, 24), gold(k), -0.1, 0.002, 0.01, [H, 0, 0]);
  return G(P);
};

const cross: Make = (k) => {
  const P = new Parts();
  const silver = k.plain('#cfd2d6', 0.25, 1);
  P.add(cyl(0.014, 0.014, 1.3, 12), k.plain('#4a2e1a', 0.5), 0.2, 0.014, 0, [0, 0, H]);
  P.add(bx(0.4, 0.025, 0.05), silver, -0.6, 0.016, 0);
  P.add(bx(0.05, 0.025, 0.28), silver, -0.66, 0.016, 0);
  P.add(cyl(0.022, 0.022, 0.06, 12), silver, -0.39, 0.022, 0, [0, 0, H]);
  return G(P);
};

const spatula: Make = (k, o) => {
  const P = new Parts();
  if (has(o.label, /espátul|spatul|spachtel/i)) {
    P.add(flat([[0, -0.012], [0.07, -0.022], [0.075, 0], [0.07, 0.022], [0, 0.012]], 0.0012), steel(k));
    P.add(cyl(0.009, 0.007, 0.1, 10), k.plain('#7a4a26', 0.6), -0.05, 0.009, 0, [0, 0, H]);
  } else {
    P.add(new THREE.SphereGeometry(0.02, 14, 8, 0, PI * 2, PI / 2, PI / 2).scale(1.4, 0.4, 1), steel(k), 0.06, 0.008, 0);
    P.add(bx(0.12, 0.003, 0.01), steel(k), -0.03, 0.004, 0);
  }
  if (has(o.label, /resina|resin|résine|harz/i)) P.add(new THREE.SphereGeometry(0.012, 10, 6).scale(1.5, 0.35, 1), k.mat('resin', () => new THREE.MeshStandardMaterial({ color: '#c88a2a', roughness: 0.15, transparent: true, opacity: 0.85 })), 0.05, 0.003, 0);
  return G(P);
};

const cameraCase: Make = (k) => {
  const P = new Parts();
  const lea = k.plain('#5a3820', 0.55);
  P.add(rb(0.15, 0.1, 0.085, 0.015), lea, 0, 0.05, 0);
  P.add(rb(0.152, 0.012, 0.087, 0.006), k.plain('#4a2c18', 0.5), 0, 0.094, 0);
  P.add(tube([[0.075, 0], [0.15, 0.05], [0.2, -0.04], [0.12, -0.1]], 0.004, 0.004), lea);
  return G(P);
};

const topHat: Make = (k) => {
  const P = new Parts();
  const felt = k.fabric('#141416', 0.85);
  // Tumbado de lado: el ala toca el suelo
  P.add(lathe([[0, 0], [0.16, 0], [0.165, 0.008], [0.1, 0.012], [0.095, 0.16], [0, 0.16]], 28), felt, 0, 0.16, 0, [0, 0, H]);
  P.add(cyl(0.097, 0.097, 0.03, 28), k.fabric('#2a2a2c', 0.6), -0.03, 0.16, 0, [0, 0, H]);
  P.add(bx(0.006, 0.02, 0.05), paper(k), -0.03, 0.26, 0.03);
  return G(P);
};

const fuse: Make = (k, o) => {
  const P = new Parts();
  P.add(tube(wiggle(7, 0.34, 0.03, o.r), 0.0028, 0.003), k.plain('#3c3a36', 0.85));
  P.add(new THREE.SphereGeometry(0.006, 8, 6), k.plain('#121110', 1), 0.17, 0.004, 0);
  return G(P);
};

const rag: Make = (k, o) => {
  const P = new Parts();
  P.add(lump(0.06, 1.35, 0.42, 1, o.r() * 9, 0.5), k.fabric('#8c8270', 0.95), 0, 0.022, 0);
  // Una punta suelta del trapo
  P.add(film([[0.06, -0.02], [0.13, -0.035], [0.14, 0.01], [0.07, 0.025]], 0.002), twoSided(k, '#8c8270', 0.95));
  return G(P);
};

const pick: Make = (k) => {
  const P = new Parts();
  P.add(flat([[-0.012, -0.012], [0.016, -0.014], [0.02, 0], [0.016, 0.014], [-0.012, 0.012], [-0.016, 0]], 0.0009), k.plain('#7a3e1a', 0.2));
  return G(P);
};

const quiver: Make = (k) => {
  const P = new Parts();
  const lea = k.plain('#6a4426', 0.6);
  P.add(cyl(0.045, 0.035, 0.6, 16), lea, 0, 0.045, 0, [0, 0, H]);
  P.add(cyl(0.047, 0.047, 0.02, 16), k.plain('#3a2414', 0.6), -0.29, 0.047, 0, [0, 0, H]);
  P.add(tube([[-0.25, 0.04], [0, 0.09], [0.25, 0.04]], 0.006, 0.006), k.plain('#3a2414', 0.6));
  return G(P);
};

const amulet: Make = (k) => {
  const P = new Parts();
  const rings: [number, string][] = [[0.022, '#1a3fa0'], [0.015, '#f2f2f2'], [0.01, '#5ab0e0'], [0.005, '#101010']];
  rings.forEach(([r, c], i) => P.add(cyl(r, r, 0.004, 28), k.plain(c, 0.08), 0, 0.002 + i * 0.0006, 0));
  P.add(new THREE.TorusGeometry(0.004, 0.0012, 6, 12), steel(k), -0.026, 0.0016, 0, [H, 0, 0]);
  return G(P);
};

const bucket: Make = (k) => {
  const P = new Parts();
  vessel(P, k.plain('#b52a22', 0.45, 0.3), [[0, 0], [0.11, 0], [0.14, 0.27], [0.145, 0.275], [0.135, 0.275], [0.105, 0.008], [0, 0.008]], false, 28);
  P.add(cyl(0.13, 0.13, 0.01, 24), k.plain('#d8c39a', 0.98), 0, 0.235, 0);
  // El asa, caída sobre el borde
  P.add(new THREE.TorusGeometry(0.145, 0.003, 6, 24, PI), steel(k), 0, 0.272, 0, [-1.35, 0, 0]);
  return G(P);
};

const anchor: Make = (k) => {
  const P = new Parts();
  const m = k.plain('#3c4148', 0.4, 0.8);
  P.add(cyl(0.006, 0.006, 0.11, 10), m, 0, 0.008, 0, [0, 0, H]);
  P.add(new THREE.TorusGeometry(0.012, 0.003, 6, 16), m, -0.065, 0.008, 0, [H, 0, 0]);
  P.add(bx(0.006, 0.008, 0.06), m, -0.04, 0.006, 0);
  P.add(new THREE.TorusGeometry(0.045, 0.005, 6, 20, PI), m, 0.01, 0.008, 0, [H, 0, -H]);
  return G(P);
};

const heelShoe: Make = (k, o) => {
  const P = new Parts();
  const lea = k.plain(clothColor(o.label, '#7a1018'), 0.28);
  const dark = k.plain('#1a1414', 0.45);
  const broken = has(o.label, /rot|broken|cass|partid|zerbroch/i);
  // De pie: la planta del pie apoyada, el arco subiendo hasta el talón y el tacón de aguja
  P.add(bx(0.085, 0.005, 0.062), dark, 0.05, 0.0025, 0);
  P.add(bx(0.142, 0.005, 0.056), dark, -0.05, 0.0405, 0, [0, 0, -0.559]);
  P.add(new THREE.SphereGeometry(0.045, 18, 10, 0, PI * 2, 0, H).scale(1.3, 0.72, 0.75), lea, 0.045, 0.004, 0);
  const inner = k.mat(`shoeIn:${(lea as THREE.MeshStandardMaterial).color.getHexString()}`, () => new THREE.MeshStandardMaterial({ color: (lea as THREE.MeshStandardMaterial).color, roughness: 0.28, side: THREE.DoubleSide }));
  P.add(new THREE.CylinderGeometry(0.031, 0.029, 0.038, 18, 1, true, PI, PI), inner, -0.09, 0.097, 0);
  // Los laterales del zapato, del empeine al talón
  const side = new THREE.Shape([[0.035, 0.004], [0.0, 0.004], [-0.105, 0.079], [-0.12, 0.116], [-0.085, 0.108], [-0.025, 0.064], [0.035, 0.034]].map(([x, y]) => new THREE.Vector2(x, y)));
  for (const z of [-0.03, 0.03]) P.add(new THREE.ShapeGeometry(side), inner, 0, 0, z);
  P.add(cyl(0.009, 0.004, broken ? 0.025 : 0.077, 10), dark, -0.105, broken ? 0.066 : 0.0385, 0);
  if (broken) P.add(cyl(0.004, 0.008, 0.05, 10), dark, -0.06, 0.006, 0.07, [0, 0.8, H]);
  return G(P);
};

/** Tamaño del lienzo de un rastro suelto (m): a lo largo y de ancho. */
const MARK_W = 1.1;
const MARK_D = 0.42;

/** Dibuja un rastro en un lienzo de MARK_W × MARK_D; con `floor`, sobre una baldosa de terrazo. */
function markCanvas(kind: FloorMark['kind'], bloody: boolean, floor: boolean) {
  const s = 560 / MARK_W;
  const H2 = Math.round(MARK_D * s);
  return canvasTex(560, H2, (g) => {
    if (floor) {
      g.fillStyle = '#c9bfae';
      g.fillRect(0, 0, 560, H2);
      const r = rng(7);
      for (let i = 0; i < 900; i++) {
        g.fillStyle = `rgba(${r.next() < 0.5 ? '90,80,70' : '245,240,230'},${0.12 + r.next() * 0.2})`;
        g.fillRect(r.next() * 560, r.next() * H2, 1 + r.next() * 3, 1 + r.next() * 3);
      }
      g.strokeStyle = 'rgba(80,70,60,0.35)';
      g.lineWidth = 2;
      g.strokeRect(1, 1, 558, H2 - 2);
    }
    const x0 = kind === 'drops' ? 0.06 : kind === 'drag' ? 0.05 : 0.15;
    // Dos pasadas: tiene que leerse bien.
    for (let i = 0; i < 2; i++) drawMark(g, { kind, x: x0, z: MARK_D / 2, rot: 0, blood: bloody }, (v) => v * s, s);
  }, floor);
}

/** Trozo de suelo con el rastro, para las tarjetas impresas: una pisada o unas gotas no se levantan como un objeto. */
export function markTile(kit: Kit, f: Found): THREE.Group | null {
  const kind = markOf(f.emoji, f.label);
  if (!kind) return null;
  const bloody = BLOODY.test(f.label);
  const m = kit.mat(`tile:${kind}:${bloody}`, () => new THREE.MeshStandardMaterial({ map: markCanvas(kind, bloody, true), roughness: 0.7 }));
  const P = new Parts();
  P.add(bx(MARK_W, 0.012, MARK_D), kit.plain('#a89e8e', 0.8), 0, 0.006, 0);
  P.add(new THREE.PlaneGeometry(MARK_W, MARK_D).rotateX(-H), m, 0, 0.0122, 0);
  const g = G(P, 'rastro');
  g.userData.size = new THREE.Vector3(MARK_W, 0.0122, MARK_D);
  return g;
}

/**
 * El rastro solo, sin baldosa (lámina transparente para pegarla en un suelo de verdad, en la lente RA). Empieza
 * en x = 0 y sigue hacia +x; está en el plano xy (hay que tumbarlo).
 */
export function markDecal(kit: Kit, f: Found): THREE.Mesh | null {
  const kind = markOf(f.emoji, f.label);
  if (!kind) return null;
  const bloody = BLOODY.test(f.label);
  const m = kit.mat(`decal:${kind}:${bloody}`, () => new THREE.MeshStandardMaterial({ map: markCanvas(kind, bloody, false), roughness: 0.6, transparent: true, depthWrite: false }));
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(MARK_W, MARK_D).translate(MARK_W / 2, 0, 0), m);
  mesh.name = 'rastro';
  return mesh;
}

/**
 * Pruebas que están en algo fijo de la habitación (una puerta forzada, el pestillo, la caja fuerte, la
 * palanca del cuadro): en la escena solo llevan su marcador, no un objeto suelto.
 */
const FIXTURES = new Set(['🚪', '🗄️', '🔓', '🔒', '🧯', '🎚️', '🛏️']);
export const isFixture = (emoji: string) => FIXTURES.has(emoji);

/** Bolsa de pruebas de plástico con el precinto rojo y la etiqueta: para lo que no tiene modelo propio. */
const bag = (emoji: string): Make => (k) => {
  const P = new Parts();
  P.add(rb(0.16, 0.012, 0.24, 0.005), k.mat('bagplastic', () => new THREE.MeshStandardMaterial({ color: '#f4f6f8', roughness: 0.25, transparent: true, opacity: 0.55, depthWrite: false })), 0, 0.006, 0);
  P.add(bx(0.16, 0.014, 0.03), k.plain('#b3242a', 0.5), 0, 0.007, -0.1);
  const lab = textured(k, `bag:${emoji}`, 256, 160, (g) => {
    g.fillStyle = '#fbfaf6';
    g.fillRect(0, 0, 256, 160);
    g.fillStyle = '#b3242a';
    g.fillRect(0, 0, 256, 18);
    g.font = '84px sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(emoji, 64, 92);
    g.fillStyle = 'rgba(30,30,30,0.75)';
    for (let i = 0; i < 4; i++) g.fillRect(128, 44 + i * 24, 108 - (i % 2) * 30, 5);
  });
  P.add(bx(0.11, 0.001, 0.07), lab, 0, 0.0128, 0.05);
  P.add(new THREE.SphereGeometry(0.03, 10, 8).scale(1.4, 0.15, 1), k.plain('#6a6058', 0.7), 0, 0.006, -0.02);
  return G(P);
};

// ——— Qué modelo lleva cada emoji ———

const MODELS: Record<string, Make> = {
  '📄': note,
  '📝': crumpled,
  '🗒️': note,
  '🎁': note,
  '🧵': hairOrFibre,
  '🚬': cigarette,
  '☕': cup,
  '🍵': cup,
  '🔫': gun,
  '🍾': bottle,
  '🖼️': photos,
  '🗿': bust,
  '🎫': ticket,
  '🎟️': ticket,
  '🌹': rose,
  '🗝️': oldKey,
  '🔑': key,
  '🧱': bricks,
  '🍸': cocktail,
  '🪜': ladder,
  '🎿': skis,
  '🎬': clapper,
  '✂️': scissors,
  '💄': lipstick,
  '🛎️': bell,
  '🧣': scarf,
  '🎻': violin,
  '🧤': glove,
  '🕰️': clock,
  '🗡️': dagger,
  '🔪': knife,
  '🔌': cable,
  '💡': cable,
  '👔': tie,
  '🪟': glassShards,
  '🍷': wineGlass,
  '🥂': wineGlass,
  '📜': scroll,
  '🧳': suitcase,
  '💼': suitcase,
  '🧭': compass,
  '🎤': microphone,
  '📼': vhs,
  '🏺': vase,
  '🫖': teapot,
  '💊': pills,
  '🕯️': candle,
  '🎣': rod,
  '🏆': trophy,
  '🔨': hammer,
  '💉': syringe,
  '👓': glasses,
  '📕': notebook,
  '📒': notebook,
  '📓': notebook,
  '📁': folder,
  '📂': folder,
  '💍': ring,
  '💌': envelope,
  '⚙️': gear,
  '♠️': card,
  '🪢': rope,
  '🐑': figurine,
  '🧺': figurine,
  '🪆': figurine,
  '👑': figurine,
  '🧴': smallBottle,
  '🪛': awl,
  '🪶': feather,
  '🔧': wrench,
  '🖋️': fountainPen,
  '✨': sequins,
  '🩹': bandage,
  '🧥': clothScrap,
  '🏅': badge,
  '🪨': leadWeight,
  '🥣': bowl,
  '🗺️': map,
  '⛏️': iceAxe,
  '🏮': lantern,
  '🔥': lighterOrBrazier,
  '👛': purse,
  '✝️': cross,
  '🥄': spatula,
  '📷': cameraCase,
  '🎩': topHat,
  '🧨': fuse,
  '🧻': rag,
  '🎸': pick,
  '🏹': quiver,
  '🧿': amulet,
  '🪣': bucket,
  '⚓': anchor,
  '👠': heelShoe,
};

/** Huellas y rastros que se pintan en el suelo en vez de ser un objeto. */
function markOf(emoji: string, label: string): FloorMark['kind'] | null {
  switch (emoji) {
    case '🩸':
      return 'drops';
    case '👞':
      return 'shoe';
    case '🥾':
      return 'boot';
    case '👠':
      return has(label, /rot|broken|cass|partid|zerbroch/i) ? null : 'heel';
    case '👣':
    case '〰️':
      return has(label, /arrastr|drag|traîn|train|trascin|schleif|surco/i) ? 'drag' : 'shoe';
    default:
      return null;
  }
}

/** Rastros del suelo (sangre, huellas, surcos): no son un objeto que se pueda levantar. */
export const isMark = (emoji: string) => ['🩸', '👞', '🥾', '👣', '〰️'].includes(emoji);

/** Si tiene modelo propio (si no, va en una bolsa de pruebas). */
export const hasModel = (emoji: string) => emoji in MODELS;

/** Objeto 3D de una prueba (a tamaño real, apoyado en el suelo y centrado). Sin modelo propio, en su bolsa. */
export function evidenceModel(kit: Kit, f: Found, seed = 1): THREE.Group {
  const r = rng(seed);
  const make = MODELS[f.emoji] ?? (f.emoji === '🔩' && has(f.label, /casquill|casing|douille|cartuch|cápsul|bossol|hülse|cartridge/i) ? casing : bag(f.emoji));
  const g = make(kit, { label: f.label, bloody: BLOODY.test(f.label), r: r.next });
  // Centrado en el suelo, para colocarlo junto a su marcador.
  const box = new THREE.Box3().setFromObject(g);
  const c = box.getCenter(new THREE.Vector3());
  for (const ch of g.children) ch.position.sub(new THREE.Vector3(c.x, 0, c.z));
  g.userData.size = box.getSize(new THREE.Vector3());
  return g;
}

// ——— Rastros pintados en el suelo ———

/** Pinta un rastro en el lienzo del suelo. `P` pasa de metros a píxeles; `s` son píxeles por metro. */
export function drawMark(g: CanvasRenderingContext2D, m: FloorMark, P: (v: number) => number, s: number) {
  const r = rng(Math.round((m.x * 1000) ^ (m.z * 7919)) >>> 0);
  g.save();
  g.translate(P(m.x), P(m.z));
  g.rotate(-m.rot);
  const drop = (x: number, z: number, rad: number, a: number) => {
    g.fillStyle = `rgba(78,6,12,${a})`;
    g.beginPath();
    g.ellipse(x * s, z * s, rad * s * 1.25, rad * s, 0, 0, PI * 2);
    g.fill();
    // Espinas hacia donde iba quien sangraba
    g.beginPath();
    g.moveTo((x + rad * 0.9) * s, (z - rad * 0.4) * s);
    g.lineTo((x + rad * 2.4) * s, z * s);
    g.lineTo((x + rad * 0.9) * s, (z + rad * 0.4) * s);
    g.fill();
  };
  const sole = (x: number, z: number, len: number, wid: number, heel: boolean, lugs: boolean, a: number, flip: number) => {
    g.save();
    g.translate(x * s, z * s);
    g.fillStyle = m.blood ? `rgba(84,8,14,${a * 1.4})` : `rgba(42,32,26,${a})`;
    g.beginPath();
    g.ellipse(len * 0.18 * s, 0, len * 0.32 * s, wid * 0.5 * s, 0, 0, PI * 2);
    g.fill();
    g.beginPath();
    if (heel) g.arc(-len * 0.38 * s, 0, wid * 0.18 * s, 0, PI * 2);
    else g.ellipse(-len * 0.32 * s, 0, len * 0.17 * s, wid * 0.4 * s, 0, 0, PI * 2);
    g.fill();
    // Dibujo de la suela
    g.strokeStyle = `rgba(250,245,235,${a * 0.35})`;
    g.lineWidth = Math.max(1, 0.004 * s);
    const step = lugs ? 0.022 : 0.014;
    for (let u = -len * 0.12; u < len * 0.45; u += step) {
      g.beginPath();
      g.moveTo(u * s, -wid * 0.38 * s * flip);
      g.lineTo((u + 0.008) * s, wid * 0.38 * s * flip);
      g.stroke();
    }
    g.restore();
  };
  switch (m.kind) {
    case 'drops': {
      let x = 0;
      for (let i = 0; i < 8; i++) {
        drop(x, (r.next() - 0.5) * 0.05, 0.007 + r.next() * 0.008, 0.85);
        x += 0.09 + r.next() * 0.06;
      }
      break;
    }
    case 'shoe':
    case 'boot':
    case 'heel': {
      const big = m.kind === 'boot' ? 1.12 : m.kind === 'heel' ? 0.85 : 1;
      for (let i = 0; i < 3; i++) sole(i * 0.34, (i % 2 ? 0.06 : -0.06), 0.28 * big, 0.1 * big, m.kind === 'heel', m.kind === 'boot', 0.5 - i * 0.12, i % 2 ? -1 : 1);
      break;
    }
    case 'drag': {
      g.fillStyle = 'rgba(55,45,38,0.28)';
      for (const z of [-0.09, 0.09]) {
        g.beginPath();
        g.ellipse(0.45 * s, z * s, 0.48 * s, 0.035 * s, 0, 0, PI * 2);
        g.fill();
      }
      break;
    }
    case 'scuff': {
      g.strokeStyle = 'rgba(40,32,28,0.35)';
      g.lineWidth = 0.012 * s;
      g.lineCap = 'round';
      for (let i = 0; i < 6; i++) {
        const a = r.next() * PI;
        const x = (r.next() - 0.5) * 0.3;
        const z = (r.next() - 0.5) * 0.3;
        g.beginPath();
        g.moveTo(x * s, z * s);
        g.lineTo((x + Math.cos(a) * 0.12) * s, (z + Math.sin(a) * 0.12) * s);
        g.stroke();
      }
      break;
    }
    case 'smear':
    case 'spill': {
      g.fillStyle = m.kind === 'spill' ? 'rgba(96,10,34,0.7)' : 'rgba(70,6,10,0.85)';
      const R = m.kind === 'spill' ? 0.09 : 0.035;
      g.beginPath();
      for (let i = 0; i <= 24; i++) {
        const a = (i / 24) * PI * 2;
        const rr = R * (1 + 0.25 * Math.sin(3 * a + r.next()));
        if (i) g.lineTo(Math.cos(a) * rr * s, Math.sin(a) * rr * s * 0.8);
        else g.moveTo(Math.cos(a) * rr * s, Math.sin(a) * rr * s * 0.8);
      }
      g.fill();
      break;
    }
  }
  g.restore();
}

// ——— Colocación en la habitación ———

type Seg = [number, number, number, number, number];

/** Punto de un segmento más cercano a otro punto (en el suelo). */
function nearest(px: number, pz: number, [ax, az, bx2, bz]: Seg | [number, number, number, number]) {
  const dx = bx2 - ax;
  const dz = bz - az;
  const l2 = dx * dx + dz * dz;
  const t = l2 ? Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / l2)) : 0;
  return { x: ax + t * dx, z: az + t * dz };
}

/** Distancia de un punto a un segmento (en el suelo). */
function segDist(px: number, pz: number, [ax, az, bx2, bz]: Seg | [number, number, number, number]) {
  const dx = bx2 - ax;
  const dz = bz - az;
  const l2 = dx * dx + dz * dz;
  const t = l2 ? Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / l2)) : 0;
  return Math.hypot(px - ax - t * dx, pz - az - t * dz);
}

export interface PlacedEvidence {
  tents: { x: number; z: number; rot: number; n: number }[];
  objects: THREE.Object3D[];
  marks: FloorMark[];
  /** Donde ha quedado cada prueba (para que nada más caiga encima). */
  spots: { x: number; z: number }[];
  /** Rastros limpiados con lejía: solo brillan con luminol y luz UV (el visor de la maqueta los dibuja). */
  traces: { x: number; z: number; n: number }[];
}

/**
 * Coloca los marcadores y, junto a cada uno, la prueba que señala: fuera del cuerpo, de los muebles y de
 * las paredes. Los marcadores de la distribución se quedan donde están (solo se apartan si caen encima de la
 * víctima); si hay más pruebas que marcadores, los que faltan se ponen alrededor del cuerpo.
 * `bones` son los huesos de la víctima ya colocados (x0, z0, x1, z1, radio).
 */
export function placeEvidence(kit: Kit, L: RoomLayout, items: Found[], bones: Seg[], seed: number): PlacedEvidence {
  const r = rng((seed * 7919) ^ 0xe71d);
  const lo = -L.half + WALL_T + 0.06;
  const hi = L.half - 0.06;
  const inRoom = (x: number, z: number, m: number) => x > lo + m && x < hi - m && z > lo + m && z < hi - m;
  const propDist = (x: number, z: number) => Math.min(9, ...L.props.map((p) => Math.hypot(Math.max(p.rect[0] - x, 0, x - p.rect[1]), Math.max(p.rect[2] - z, 0, z - p.rect[3]))));
  const boneDist = (x: number, z: number) => Math.min(9, ...bones.map((b) => segDist(x, z, b) - b[4]));
  const out: PlacedEvidence = { tents: [], objects: [], marks: [], spots: [], traces: [] };
  const taken: { x: number; z: number; r: number }[] = [];
  const freeOf = (x: number, z: number, rad: number) => taken.every((t) => Math.hypot(t.x - x, t.z - z) >= t.r + rad);

  // Marcadores: los de siempre, apartados de la víctima si hace falta.
  const tents = L.tents.map((t, i) => {
    let { x, z } = t;
    for (let k = 0; k < 12 && boneDist(x, z) < 0.12; k++) {
      // Hacia fuera del hueso más cercano, en perpendicular
      const bn = bones.reduce((best, bb) => (segDist(x, z, bb) - bb[4] < segDist(x, z, best) - best[4] ? bb : best));
      const c = nearest(x, z, bn);
      const l = Math.hypot(x - c.x, z - c.z) || 1;
      const nx = x + ((x - c.x) / l) * 0.06;
      const nz = z + ((z - c.z) / l) * 0.06;
      if (!inRoom(nx, nz, 0.1) || propDist(nx, nz) < 0.05) break;
      x = nx;
      z = nz;
    }
    return { x, z, rot: t.rot, n: i + 1 };
  });
  for (const t of tents) taken.push({ x: t.x, z: t.z, r: 0.07 });

  items.forEach((it, i) => {
    let tent = tents[i];
    if (!tent) {
      // Un marcador más, alrededor del cuerpo y en un hueco libre.
      let best: { x: number; z: number } | null = null;
      // Cada vez menos exigente, hasta encontrar sitio.
      for (let k = 0; k < 240 && !best; k++) {
        const easy = k < 120 ? 1 : 0.55;
        const a = r.next() * PI * 2;
        const d = 0.6 + r.next() * 0.9;
        const x = L.body.x + Math.cos(a) * d;
        const z = L.body.z + Math.sin(a) * d;
        if (inRoom(x, z, 0.12) && propDist(x, z) > 0.18 * easy && boneDist(x, z) > 0.25 * easy && freeOf(x, z, 0.3 * easy)) best = { x, z };
      }
      if (!best) return;
      tent = { ...best, rot: r.next() * 6, n: i + 1 };
      tents.push(tent);
      taken.push({ x: tent.x, z: tent.z, r: 0.07 });
    }
    // Un rastro limpiado (sin luz UV no se ve) o algo fijo de la habitación: solo el marcador.
    if (it.uv) {
      // El rastro, a un palmo del marcador y lejos del cuerpo (sin tocar el azar de lo demás).
      const a = Math.atan2(tent.z - L.body.z, tent.x - L.body.x);
      const near = [0.3, 0.2, 0].map((d) => ({ x: tent.x + Math.cos(a) * d, z: tent.z + Math.sin(a) * d })).find((p) => inRoom(p.x, p.z, 0.15));
      const p = near ?? tent;
      out.traces.push({ x: p.x, z: p.z, n: tent.n });
      return;
    }
    if (isFixture(it.emoji)) return;
    const mark = markOf(it.emoji, it.label);
    // Dirección que se aleja del cuerpo
    const away = Math.atan2(tent.z - L.body.z, tent.x - L.body.x);
    if (mark) {
      const len = mark === 'drag' ? 0.9 : mark === 'drops' ? 0.8 : 0.75;
      for (const da of [0, 0.6, -0.6, 1.2, -1.2, PI]) {
        const a = away + da;
        const x0 = tent.x + Math.cos(a) * 0.12;
        const z0 = tent.z + Math.sin(a) * 0.12;
        if (!inRoom(x0 + Math.cos(a) * len, z0 + Math.sin(a) * len, 0.05)) continue;
        out.marks.push({ kind: mark, x: x0, z: z0, rot: -a, blood: BLOODY.test(it.label) });
        break;
      }
      out.spots.push({ x: tent.x, z: tent.z });
      return;
    }
    let obj = evidenceModel(kit, it, seed * 31 + i);
    for (let attempt = 0; attempt < 3; attempt++) {
      // Tercer intento: la bolsa, aunque roce otra prueba (no el cuerpo ni los muebles).
      const loose = attempt === 2;
      const size = obj.userData.size as THREE.Vector3;
      const long = Math.max(size.x, size.z);
      const wide = Math.min(size.x, size.z);
      const alongX = size.x >= size.z;
      let done = false;
      for (const d of loose ? [0.05, 0.1, 0.16, 0.24, 0.34, 0.46] : [0.08, 0.14, 0.22, 0.32]) {
        for (let k = 0; k < (loose ? 12 : 10) && !done; k++) {
          const a = away + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 0.55;
          // Lado largo hacia fuera del marcador o de través; el giro de three lleva x a (cos, −sen).
          const th = (k % 3 === 0 ? a : a + H) + (r.next() - 0.5) * 0.3;
          const yaw = alongX ? -th : H - th;
          // Centro: a `d` del marcador, más medio objeto en esa dirección
          const reach = d + wide / 2 + (Math.abs(Math.cos(th - a)) * (long - wide)) / 2;
          const cx = tent.x + Math.cos(a) * reach;
          const cz = tent.z + Math.sin(a) * reach;
          const ax = Math.cos(th);
          const az = Math.sin(th);
          const half = (long - wide) / 2;
          const pts = [-1, -0.5, 0, 0.5, 1].map((u) => [cx + ax * half * u, cz + az * half * u]);
          const ok = pts.every(([x, z]) => inRoom(x, z, wide / 2) && propDist(x, z) > wide / 2 + 0.02 && boneDist(x, z) > wide / 2 + (loose ? 0.01 : 0.04) && (loose || freeOf(x, z, wide / 2 + 0.02)));
          if (!ok) continue;
          obj.position.set(cx, 0.011, cz);
          obj.rotation.y = yaw;
          obj.userData.tent = tent.n;
          for (const [x, z] of pts) taken.push({ x, z, r: wide / 2 });
          out.objects.push(obj);
          out.spots.push({ x: cx, z: cz });
          if (BLOODY.test(it.label) && long < 0.5) out.marks.push({ kind: 'smear', x: cx + (r.next() - 0.5) * 0.05, z: cz + (r.next() - 0.5) * 0.05, rot: 0 });
          if (it.emoji === '🍷' || (it.emoji === '🍾' && has(it.label, /rot|broken|cass|partid|zerbroch|vino|wine|vin|wein/i))) out.marks.push({ kind: 'spill', x: cx + Math.cos(a) * 0.1, z: cz + Math.sin(a) * 0.1, rot: 0 });
          done = true;
        }
        if (done) break;
      }
      if (done || attempt === 1) {
        if (done) break;
        continue;
      }
      // No cabe: a la bolsa de pruebas, que es pequeña.
      obj = bag(it.emoji)(kit, { label: it.label, bloody: false, r: r.next });
      const box = new THREE.Box3().setFromObject(obj);
      const c = box.getCenter(new THREE.Vector3());
      for (const ch of obj.children) ch.position.sub(new THREE.Vector3(c.x, 0, c.z));
      obj.userData.size = box.getSize(new THREE.Vector3());
    }
  });
  out.tents = tents;
  for (const t of tents) out.spots.push({ x: t.x, z: t.z });
  return out;
}

