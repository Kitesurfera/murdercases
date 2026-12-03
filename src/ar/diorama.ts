// Maqueta 3D de la escena del crimen, generada en el móvil y exportada a GLB.
// model-viewer la abre en AR Quick Look (iPhone, convierte a USDZ al vuelo), WebXR (Android) o en 3D.
import * as THREE from 'three';
import { GLTFExporter } from 'three/examples/jsm/exporters/GLTFExporter.js';
import { rng } from '../game/rng';
import type { DioramaProp, DioramaSpec } from '../game/types';

const SIZE = 0.5; // metros: cabe en una mesa
const WALL_H = 0.2;
const T = 0.012;

function canvasTex(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d')!);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

const mat = (color: string, extra: Partial<THREE.MeshStandardMaterialParameters> = {}) =>
  new THREE.MeshStandardMaterial({ color, roughness: 0.85, metalness: 0.05, ...extra });

function box(w: number, h: number, d: number, m: THREE.Material, x: number, y: number, z: number) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
  mesh.position.set(x, y, z);
  return mesh;
}

/**
 * Suelo con textura: baldosas o tarima, silueta de tiza y mancha de sangre.
 * `size` es el lado del suelo en metros; `k` escala la silueta (1 = maqueta, en una textura de 1024 px).
 */
function floorTexture(spec: DioramaSpec, body: { x: number; z: number; rot: number }, size = SIZE, k = 1, px = 1024) {
  return canvasTex(px, px, (g) => {
    g.scale(px / 1024, px / 1024);
    g.fillStyle = spec.palette[0];
    g.fillRect(0, 0, 1024, 1024);
    g.strokeStyle = 'rgba(0,0,0,0.18)';
    g.lineWidth = 3;
    if (spec.kind === 'elevator') {
      for (let i = 0; i < 1024; i += 64) {
        g.beginPath();
        g.moveTo(i, 0);
        g.lineTo(i, 1024);
        g.stroke();
      }
    } else {
      for (let i = 0; i < 1024; i += 96) {
        g.beginPath();
        g.moveTo(0, i);
        g.lineTo(1024, i);
        g.stroke();
      }
    }
    const bx = ((body.x + size / 2) / size) * 1024;
    const bz = ((body.z + size / 2) / size) * 1024;
    g.save();
    g.translate(bx, bz);
    g.rotate(-body.rot);
    g.scale(k, k);
    // Charco de sangre
    g.fillStyle = 'rgba(110,8,16,0.85)';
    g.beginPath();
    g.ellipse(-92, 22, 46, 30, 0.4, 0, Math.PI * 2);
    g.fill();
    // Silueta de tiza
    g.strokeStyle = 'rgba(245,245,240,0.95)';
    g.lineWidth = 7;
    g.lineJoin = 'round';
    g.beginPath();
    g.arc(-118, 0, 34, 0, Math.PI * 2);
    g.moveTo(-84, -40);
    g.lineTo(40, -44);
    g.lineTo(150, -70);
    g.lineTo(160, -40);
    g.lineTo(56, -14);
    g.lineTo(56, 14);
    g.lineTo(160, 40);
    g.lineTo(150, 70);
    g.lineTo(40, 44);
    g.lineTo(-84, 40);
    g.closePath();
    g.stroke();
    g.restore();
  });
}

function tentTexture(n: number) {
  return canvasTex(128, 128, (g) => {
    g.fillStyle = '#f2c230';
    g.fillRect(0, 0, 128, 128);
    g.fillStyle = '#111';
    g.font = 'bold 92px sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(String(n), 64, 70);
  });
}

/** Cinta policial con el número del precinto (va por fuera de la pared del fondo). */
function sealTexture(seal: string) {
  return canvasTex(1024, 128, (g) => {
    for (let x = -128; x < 1024; x += 64) {
      g.fillStyle = (x / 64) % 2 === 0 ? '#f2c230' : '#111';
      g.beginPath();
      g.moveTo(x, 128);
      g.lineTo(x + 64, 0);
      g.lineTo(x + 128, 0);
      g.lineTo(x + 64, 128);
      g.fill();
    }
    g.fillStyle = '#fff';
    g.fillRect(300, 14, 424, 100);
    g.strokeStyle = '#111';
    g.lineWidth = 6;
    g.strokeRect(300, 14, 424, 100);
    g.fillStyle = '#111';
    // Código de barras decorativo
    let bx = 340;
    for (let i = 0; bx < 690; i++) {
      const w = 3 + ((i * 7 + seal.charCodeAt(i % seal.length)) % 4) * 2;
      g.fillRect(bx, 22, w, 26);
      bx += w + 4;
    }
    g.textAlign = 'center';
    g.font = 'bold 64px monospace';
    g.fillText(seal.split('').join(' '), 512, 104);
  });
}

function plateTexture(text: string) {
  return canvasTex(256, 128, (g) => {
    g.fillStyle = '#d8c28a';
    g.fillRect(0, 0, 256, 128);
    g.strokeStyle = '#6b5a2f';
    g.lineWidth = 10;
    g.strokeRect(5, 5, 246, 118);
    g.fillStyle = '#2b2410';
    g.font = 'bold 78px serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(text, 128, 68);
  });
}

function addProp(group: THREE.Group, p: DioramaProp, x: number, z: number, accent: string) {
  const wood = mat('#6b4a2e');
  const cloth = mat(accent);
  const g = new THREE.Group();
  switch (p) {
    case 'bed':
      g.add(box(0.2, 0.04, 0.13, wood, 0, 0.02, 0));
      g.add(box(0.19, 0.022, 0.12, mat('#e9e4d8'), 0, 0.05, 0));
      g.add(box(0.01, 0.08, 0.13, wood, -0.1, 0.04, 0));
      g.add(box(0.05, 0.015, 0.08, mat('#ffffff'), -0.07, 0.068, 0));
      break;
    case 'table':
      g.add(box(0.12, 0.008, 0.08, wood, 0, 0.065, 0));
      for (const [lx, lz] of [[-0.055, -0.035], [0.055, -0.035], [-0.055, 0.035], [0.055, 0.035]]) g.add(box(0.008, 0.065, 0.008, wood, lx, 0.032, lz));
      break;
    case 'desk':
      g.add(box(0.14, 0.008, 0.07, wood, 0, 0.07, 0));
      g.add(box(0.05, 0.07, 0.07, wood, 0.045, 0.035, 0));
      g.add(box(0.008, 0.07, 0.07, wood, -0.066, 0.035, 0));
      g.add(box(0.03, 0.02, 0.02, mat('#222'), -0.02, 0.085, 0));
      break;
    case 'sofa':
      g.add(box(0.16, 0.035, 0.07, cloth, 0, 0.018, 0));
      g.add(box(0.16, 0.06, 0.018, cloth, 0, 0.04, -0.035));
      g.add(box(0.018, 0.05, 0.07, cloth, -0.08, 0.03, 0));
      g.add(box(0.018, 0.05, 0.07, cloth, 0.08, 0.03, 0));
      break;
    case 'shelf':
      g.add(box(0.1, 0.16, 0.035, wood, 0, 0.08, 0));
      for (const y of [0.04, 0.08, 0.12]) g.add(box(0.09, 0.005, 0.03, mat('#3d2a18'), 0, y, 0.004));
      g.add(box(0.02, 0.03, 0.02, mat(accent), -0.025, 0.098, 0.006));
      break;
    case 'crate':
      g.add(box(0.06, 0.05, 0.06, mat('#8a6a3a'), 0, 0.025, 0));
      g.add(box(0.045, 0.035, 0.045, mat('#9a7a48'), 0.02, 0.068, -0.005));
      break;
  }
  g.position.set(x, 0, z);
  group.add(g);
}

function addBody(group: THREE.Group, x: number, z: number, rot: number) {
  const cloth = mat('#3a4250');
  const skin = mat('#cfae94');
  const b = new THREE.Group();
  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.018, 0.055, 6, 12), cloth);
  torso.rotation.z = Math.PI / 2;
  torso.position.set(0, 0.018, 0);
  b.add(torso);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.014, 16, 12), skin);
  head.position.set(-0.058, 0.016, 0);
  b.add(head);
  for (const side of [-1, 1]) {
    const leg = new THREE.Mesh(new THREE.CapsuleGeometry(0.009, 0.06, 4, 8), mat('#23272e'));
    leg.rotation.z = Math.PI / 2;
    leg.rotation.y = side * 0.18;
    leg.position.set(0.07, 0.01, side * 0.014);
    b.add(leg);
    const arm = new THREE.Mesh(new THREE.CapsuleGeometry(0.006, 0.045, 4, 8), cloth);
    arm.rotation.z = Math.PI / 2;
    arm.rotation.y = side * 0.9;
    arm.position.set(-0.012, 0.01, side * 0.034);
    b.add(arm);
  }
  b.position.set(x, 0.002, z);
  b.rotation.y = rot;
  group.add(b);
}

function addTent(group: THREE.Group, n: number, x: number, z: number, rot: number) {
  const m = new THREE.MeshStandardMaterial({ map: tentTexture(n), roughness: 0.6 });
  const yellow = mat('#f2c230');
  const t = new THREE.Group();
  for (const side of [-1, 1]) {
    const card = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.018, 0.0015), [yellow, yellow, yellow, yellow, m, m]);
    card.position.set(0, 0.008, side * 0.0035);
    card.rotation.x = side * 0.35;
    t.add(card);
  }
  t.position.set(x, 0, z);
  t.rotation.y = rot;
  group.add(t);
}

/** Construye la escena (en metros; el origen es el centro de la base). */
export function buildDiorama(spec: DioramaSpec): THREE.Group {
  const r = rng(spec.seed);
  const root = new THREE.Group();
  root.name = 'diorama';
  const [floorC, wallC, accent] = spec.palette;
  const half = SIZE / 2;

  // Base de madera
  root.add(box(SIZE + 0.03, 0.02, SIZE + 0.03, mat('#2e2219'), 0, -0.011, 0));

  const body = { x: r.range(-60, 40) / 1000, z: r.range(-20, 90) / 1000, rot: (r.range(0, 360) * Math.PI) / 180 };
  const floor = new THREE.Mesh(new THREE.BoxGeometry(SIZE, 0.002, SIZE), [
    mat(floorC),
    mat(floorC),
    new THREE.MeshStandardMaterial({ map: floorTexture(spec, body), roughness: 0.9 }),
    mat(floorC),
    mat(floorC),
    mat(floorC),
  ]);
  floor.position.y = 0.001;
  root.add(floor);

  // Paredes (corte de maqueta: fondo e izquierda; el ascensor también tiene la derecha)
  const wallM = mat(wallC, spec.kind === 'elevator' ? { metalness: 0.6, roughness: 0.35 } : {});
  root.add(box(SIZE, WALL_H, T, wallM, 0, WALL_H / 2, -half + T / 2));
  root.add(box(T, WALL_H, SIZE, wallM, -half + T / 2, WALL_H / 2, 0));
  if (spec.kind === 'elevator') {
    root.add(box(T, WALL_H, SIZE, wallM, half - T / 2, WALL_H / 2, 0));
    // Botonera con la planta iluminada
    const panel = new THREE.Mesh(
      new THREE.BoxGeometry(0.004, 0.06, 0.04),
      [mat('#1b1f24'), new THREE.MeshStandardMaterial({ map: plateTexture(spec.plate), emissive: '#332200', roughness: 0.4 }), mat('#1b1f24'), mat('#1b1f24'), mat('#1b1f24'), mat('#1b1f24')],
    );
    panel.position.set(half - T - 0.002, 0.12, 0.05);
    root.add(panel);
  } else {
    // Placa con un número señuelo en la pared del fondo (por dentro)
    const plate = new THREE.Mesh(new THREE.PlaneGeometry(0.06, 0.03), new THREE.MeshStandardMaterial({ map: plateTexture(spec.plate), roughness: 0.5 }));
    plate.position.set(r.range(-120, 120) / 1000, 0.15, -half + T + 0.001);
    root.add(plate);
    // Zócalo de color
    root.add(box(SIZE, 0.012, 0.004, mat(accent), 0, 0.006, -half + T + 0.002));
  }

  // Precinto: cinta policial por fuera de la pared del fondo (hay que rodear la maqueta).
  const tape = new THREE.Mesh(new THREE.PlaneGeometry(0.32, 0.04), new THREE.MeshStandardMaterial({ map: sealTexture(spec.seal), roughness: 0.5, side: THREE.FrontSide }));
  tape.position.set(0, 0.11, -half - 0.001);
  tape.rotation.y = Math.PI;
  root.add(tape);

  // Muebles
  const spots = r.shuffle([
    [0.13, -0.15],
    [-0.14, -0.16],
    [0.16, 0.13],
    [-0.16, 0.14],
  ]);
  spec.props.forEach((p, i) => addProp(root, p, spots[i % spots.length][0], spots[i % spots.length][1], accent));

  addBody(root, body.x, body.z, body.rot);

  // Marcadores de pruebas alrededor del cuerpo
  for (let i = 0; i < spec.tents; i++) {
    const a = (i / spec.tents) * Math.PI * 2 + r.next();
    const d = 0.09 + r.next() * 0.05;
    addTent(root, i + 1, Math.max(-0.21, Math.min(0.21, body.x + Math.cos(a) * d)), Math.max(-0.2, Math.min(0.21, body.z + Math.sin(a) * d)), r.next() * 6);
  }
  return root;
}

// ——— Escena a tamaño real ———
// La misma habitación que la maqueta (misma semilla, misma disposición), pero a escala 1:1 y con muebles
// de medidas reales, para colocarla en el suelo y entrar caminando (AR Quick Look, Scene Viewer o WebXR).

/** Lado de la habitación a tamaño real, en metros (el ascensor es más pequeño). */
export const REAL_SIZE = { room: 3.6, elevator: 2.2 } as const;
const REAL_WALL_H = { room: 2.5, elevator: 2.3 } as const;
/** El cuerpo es el de la maqueta multiplicado por esto (mide 1,75 m). */
const BODY_K = 9.6;

/** Mueble de medidas reales; `w` va a lo largo de la pared, `d` hacia dentro. Devuelve el grupo y su huella. */
function realProp(p: DioramaProp, accent: string): { g: THREE.Group; w: number; d: number } {
  const wood = mat('#6b4a2e');
  const dark = mat('#3d2a18');
  const cloth = mat(accent);
  const g = new THREE.Group();
  let w = 1;
  let d = 1;
  switch (p) {
    case 'bed':
      [w, d] = [1.95, 1.0];
      g.add(box(w, 0.3, d, wood, 0, 0.15, 0));
      g.add(box(w - 0.06, 0.2, d - 0.06, mat('#e9e4d8'), 0, 0.4, 0));
      g.add(box(0.08, 0.95, d, wood, -w / 2 + 0.04, 0.475, 0));
      g.add(box(0.5, 0.12, 0.7, mat('#ffffff'), -w / 2 + 0.38, 0.56, 0));
      g.add(box(1.1, 0.06, d - 0.02, cloth, 0.38, 0.53, 0));
      break;
    case 'table':
      [w, d] = [1.3, 0.85];
      g.add(box(w, 0.05, d, wood, 0, 0.73, 0));
      for (const [lx, lz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) g.add(box(0.06, 0.71, 0.06, wood, lx * (w / 2 - 0.08), 0.355, lz * (d / 2 - 0.08)));
      // Dos sillas
      for (const side of [-1, 1]) {
        const ch = new THREE.Group();
        ch.add(box(0.44, 0.04, 0.44, dark, 0, 0.46, 0));
        ch.add(box(0.44, 0.5, 0.04, dark, 0, 0.71, 0.2));
        for (const [lx, lz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) ch.add(box(0.035, 0.46, 0.035, dark, lx * 0.19, 0.23, lz * 0.19));
        ch.position.set(side * 0.35, 0, d / 2 + 0.22);
        g.add(ch);
      }
      g.add(box(0.3, 0.02, 0.22, mat('#f3efe6'), 0.2, 0.765, -0.05));
      break;
    case 'desk':
      [w, d] = [1.4, 0.7];
      g.add(box(w, 0.04, d, wood, 0, 0.74, 0));
      g.add(box(0.45, 0.72, d, wood, w / 2 - 0.225, 0.36, 0));
      g.add(box(0.04, 0.72, d, wood, -w / 2 + 0.02, 0.36, 0));
      for (const y of [0.18, 0.42, 0.62]) g.add(box(0.12, 0.025, 0.02, mat('#c9a95a', { metalness: 0.6, roughness: 0.4 }), w / 2 - 0.225, y, d / 2 + 0.01));
      g.add(box(0.5, 0.32, 0.03, mat('#1d2127'), -0.15, 0.95, -d / 2 + 0.18));
      g.add(box(0.06, 0.18, 0.06, mat('#1d2127'), -0.15, 0.8, -d / 2 + 0.18));
      g.add(box(0.42, 0.02, 0.14, mat('#2a2e35'), -0.15, 0.77, 0.08));
      break;
    case 'sofa':
      [w, d] = [2.0, 0.9];
      g.add(box(w, 0.42, d, cloth, 0, 0.21, 0));
      g.add(box(w, 0.45, 0.2, cloth, 0, 0.62, -d / 2 + 0.1));
      g.add(box(0.2, 0.25, d, cloth, -w / 2 + 0.1, 0.545, 0));
      g.add(box(0.2, 0.25, d, cloth, w / 2 - 0.1, 0.545, 0));
      for (const x of [-0.45, 0.45]) g.add(box(0.78, 0.12, d - 0.25, mat(accent, { roughness: 0.95 }), x, 0.48, 0.08));
      break;
    case 'shelf':
      [w, d] = [1.0, 0.36];
      g.add(box(0.03, 1.95, d, wood, -w / 2 + 0.015, 0.975, 0));
      g.add(box(0.03, 1.95, d, wood, w / 2 - 0.015, 0.975, 0));
      g.add(box(w, 1.95, 0.02, dark, 0, 0.975, -d / 2 + 0.01));
      for (const y of [0.02, 0.45, 0.9, 1.35, 1.93]) g.add(box(w, 0.03, d, wood, 0, y, 0));
      // Libros
      for (let i = 0; i < 9; i++) {
        const h = 0.22 + ((i * 37) % 9) / 60;
        g.add(box(0.05, h, 0.24, mat(i % 3 === 0 ? accent : i % 3 === 1 ? '#5a2a24' : '#2b3b4a'), -0.42 + i * 0.065, 0.465 + h / 2, 0.02));
      }
      g.add(box(0.18, 0.25, 0.18, mat(accent), 0.25, 1.05, 0));
      break;
    case 'crate':
      [w, d] = [0.7, 0.7];
      g.add(box(0.6, 0.5, 0.6, mat('#8a6a3a'), -0.03, 0.25, 0));
      g.add(box(0.45, 0.36, 0.45, mat('#9a7a48'), 0.05, 0.68, -0.03));
      break;
  }
  return { g, w, d };
}

/** Construye la escena a tamaño real (en metros; el origen es el centro del suelo). */
export function buildRoom(spec: DioramaSpec): THREE.Group {
  // Misma secuencia aleatoria que la maqueta: el cuerpo, los muebles y los marcadores caen en el mismo sitio.
  const r = rng(spec.seed);
  const root = new THREE.Group();
  root.name = 'escena';
  const [floorC, wallC, accent] = spec.palette;
  const size = REAL_SIZE[spec.kind];
  const wallH = REAL_WALL_H[spec.kind];
  const half = size / 2;
  const K = size / SIZE;
  const t = 0.1;

  const db = { x: r.range(-60, 40) / 1000, z: r.range(-20, 90) / 1000, rot: (r.range(0, 360) * Math.PI) / 180 };
  // A tamaño real el cuerpo se queda más cerca del centro, para dejar sitio a los muebles junto a las paredes.
  const body = { x: db.x * K * 0.6, z: db.z * K * 0.6, rot: db.rot };
  const floor = new THREE.Mesh(new THREE.BoxGeometry(size, 0.01, size), [
    mat(floorC),
    mat(floorC),
    new THREE.MeshStandardMaterial({ map: floorTexture(spec, body, size, (BODY_K * SIZE) / size, 2048), roughness: 0.9 }),
    mat(floorC),
    mat(floorC),
    mat(floorC),
  ]);
  floor.position.y = 0.005;
  root.add(floor);

  const wallM = mat(wallC, spec.kind === 'elevator' ? { metalness: 0.6, roughness: 0.35 } : {});
  root.add(box(size, wallH, t, wallM, 0, wallH / 2, -half + t / 2));
  root.add(box(t, wallH, size, wallM, -half + t / 2, wallH / 2, 0));
  if (spec.kind === 'elevator') {
    root.add(box(t, wallH, size, wallM, half - t / 2, wallH / 2, 0));
    // Pasamanos y botonera con la planta iluminada
    root.add(box(0.04, 0.04, size - 0.4, mat('#c8ccd2', { metalness: 0.9, roughness: 0.25 }), -half + t + 0.06, 0.9, 0));
    const panel = new THREE.Mesh(
      new THREE.BoxGeometry(0.03, 0.42, 0.28),
      [mat('#1b1f24'), new THREE.MeshStandardMaterial({ map: plateTexture(spec.plate), emissive: '#332200', roughness: 0.4 }), mat('#1b1f24'), mat('#1b1f24'), mat('#1b1f24'), mat('#1b1f24')],
    );
    panel.position.set(half - t - 0.015, 1.25, 0.45);
    root.add(panel);
  } else {
    const plate = new THREE.Mesh(new THREE.PlaneGeometry(0.4, 0.2), new THREE.MeshStandardMaterial({ map: plateTexture(spec.plate), roughness: 0.5 }));
    plate.position.set((r.range(-120, 120) / 1000) * K * 0.8, 1.65, -half + t + 0.005);
    root.add(plate);
    root.add(box(size, 0.1, 0.02, mat(accent), 0, 0.05, -half + t + 0.01));
    root.add(box(0.02, 0.1, size, mat(accent), -half + t + 0.01, 0.05, 0));
  }

  // Precinto: la cinta policial va por fuera de la pared del fondo. Hay que salir y rodearla.
  const tape = new THREE.Mesh(new THREE.PlaneGeometry(2.24, 0.28), new THREE.MeshStandardMaterial({ map: sealTexture(spec.seal), roughness: 0.5, side: THREE.FrontSide }));
  tape.position.set(0, 1.25, -half - 0.005);
  tape.rotation.y = Math.PI;
  root.add(tape);

  // Muebles, contra la pared más cercana y sin salirse de la habitación.
  const spots = r.shuffle([
    [0.13, -0.15],
    [-0.14, -0.16],
    [0.16, 0.13],
    [-0.16, 0.14],
  ]);
  const clamp = (v: number, a: number) => Math.max(-a, Math.min(a, v));
  spec.props.forEach((p, i) => {
    const [sx, sz] = spots[i % spots.length];
    const { g, w, d } = realProp(p, accent);
    const m = 0.04;
    if (Math.abs(sz) >= Math.abs(sx)) {
      // Contra la pared del fondo (o el borde de delante, de cara al fondo)
      const zSide = Math.sign(sz);
      g.position.set(clamp(sx * K, half - t - w / 2 - m), 0, zSide * (half - (zSide < 0 ? t : 0) - d / 2 - m));
      g.rotation.y = zSide < 0 ? 0 : Math.PI;
    } else {
      const xSide = Math.sign(sx);
      g.position.set(xSide * (half - (xSide < 0 || spec.kind === 'elevator' ? t : 0) - d / 2 - m), 0, clamp(sz * K, half - t - w / 2 - m));
      g.rotation.y = xSide < 0 ? Math.PI / 2 : -Math.PI / 2;
    }
    root.add(g);
  });

  const b = new THREE.Group();
  addBody(b, 0, 0, 0);
  // Tumbado en el suelo: algo más plano que el muñeco de la maqueta.
  b.scale.set(BODY_K, BODY_K * 0.62, BODY_K);
  b.position.set(body.x, 0.01, body.z);
  b.rotation.y = body.rot;
  root.add(b);

  // Marcadores de pruebas alrededor del cuerpo (los mismos números que en la maqueta)
  for (let i = 0; i < spec.tents; i++) {
    const a = (i / spec.tents) * Math.PI * 2 + r.next();
    const dd = (0.09 + r.next() * 0.05) * K * 0.75;
    const tg = new THREE.Group();
    addTent(tg, i + 1, 0, 0, 0);
    tg.scale.setScalar(8);
    tg.position.set(clamp(body.x + Math.cos(a) * dd, half - 0.3), 0.01, clamp(body.z + Math.sin(a) * dd, half - 0.3));
    tg.rotation.y = r.next() * 6;
    root.add(tg);
  }
  return root;
}

/** Exporta la escena a GLB y devuelve una URL blob para model-viewer. */
export async function dioramaUrl(spec: DioramaSpec, real = false): Promise<{ url: string; scene: THREE.Group }> {
  const scene = real ? buildRoom(spec) : buildDiorama(spec);
  const glb = (await new GLTFExporter().parseAsync(scene, { binary: true })) as ArrayBuffer;
  return { url: URL.createObjectURL(new Blob([glb], { type: 'model/gltf-binary' })), scene };
}
