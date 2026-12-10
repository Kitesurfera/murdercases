// Maqueta 3D de la escena del crimen, generada en el móvil y exportada a GLB.
// model-viewer la abre en AR Quick Look (iPhone, convierte a USDZ al vuelo), WebXR (Android) o en 3D.
import * as THREE from 'three';
import { GLTFExporter } from 'three/examples/jsm/exporters/GLTFExporter.js';
import { rng } from '../game/rng';
import type { BloodSpec, DioramaProp, DioramaSpec, TrajectorySpec } from '../game/types';
import { bloodLayout, convergence } from '../game/blood';
import { trajectoryLayout } from '../game/ballistics';
import { BODY_K, REAL_SIZE, WALL_T, roomLayout } from '../game/roomLayout';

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
 * Suelo con textura: baldosas o tarima, mancha de sangre y el testigo métrico junto al cuerpo.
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
    // Sin silueta de tiza (fase 36, realismo): la policía no la dibuja y el cuerpo sigue en la escena.
    // Junto al cuerpo, el testigo métrico en L de las fotos de la científica (tramos de 5 cm, blanco y negro).
    const arm = 54;
    const seg = arm / 6;
    g.translate(-20, 62);
    for (let i = 0; i < 6; i++) {
      g.fillStyle = i % 2 ? '#f4f1e8' : '#151515';
      g.fillRect(i * seg, 0, seg, 7);
      g.fillRect(0, -i * seg - seg, 7, seg);
    }
    g.strokeStyle = 'rgba(20,20,20,0.9)';
    g.lineWidth = 1.2;
    g.strokeRect(0, 0, arm, 7);
    g.strokeRect(0, -arm, 7, arm);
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
export { REAL_SIZE };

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
export function buildRoom(spec: DioramaSpec, blood?: BloodSpec, gun?: TrajectorySpec): THREE.Group {
  // Misma distribución que la maqueta (game/roomLayout.ts): el cuerpo, los muebles y los marcadores caen en el mismo sitio.
  const L = roomLayout(spec);
  const root = new THREE.Group();
  root.name = 'escena';
  const [floorC, wallC, accent] = spec.palette;
  const { size, half, wallH, body } = L;
  const t = WALL_T;

  const floor = new THREE.Mesh(new THREE.BoxGeometry(size, 0.01, size), [
    mat(floorC),
    mat(floorC),
    new THREE.MeshStandardMaterial({ map: floorTexture(spec, body, size, (BODY_K * SIZE) / size, 2048), roughness: 0.9 }),
    mat(floorC),
    mat(floorC),
    mat(floorC),
  ]);
  floor.name = 'suelo';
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
    plate.position.set(L.plateX ?? 0, 1.65, -half + t + 0.005);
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
  for (const pl of L.props) {
    const { g } = realProp(pl.p, accent);
    g.position.set(pl.x, 0, pl.z);
    g.rotation.y = pl.rot;
    root.add(g);
  }

  const b = new THREE.Group();
  addBody(b, 0, 0, 0);
  // Tumbado en el suelo: algo más plano que el muñeco de la maqueta.
  b.scale.set(BODY_K, BODY_K * 0.62, BODY_K);
  b.position.set(body.x, 0.01, body.z);
  b.rotation.y = body.rot;
  root.add(b);

  // Marcadores de pruebas alrededor del cuerpo (los mismos números que en la maqueta)
  L.tents.forEach((tp, i) => {
    const tg = new THREE.Group();
    addTent(tg, i + 1, 0, 0, 0);
    tg.scale.setScalar(8);
    tg.position.set(tp.x, 0.01, tp.z);
    tg.rotation.y = tp.rot;
    root.add(tg);
  });
  if (blood) addBloodstains(root, spec, blood);
  if (gun) addBallistics(root, spec, gun);
  return root;
}

/** Etiqueta blanca de mancha («S1»…) para el suelo. */
function stainLabelTexture(text: string) {
  return canvasTex(128, 80, (g) => {
    g.fillStyle = '#f7f5ef';
    g.fillRect(0, 0, 128, 80);
    g.strokeStyle = '#b3121c';
    g.lineWidth = 6;
    g.strokeRect(3, 3, 122, 74);
    g.fillStyle = '#b3121c';
    g.font = 'bold 52px sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(text, 64, 44);
  });
}

/**
 * Manchas de sangre a tamaño real: la salpicadura en el suelo, las etiquetas de las manchas medidas, los
 * hilos tendidos desde cada una hasta la zona de origen (método de los hilos), el poste de la convergencia
 * y los rastros proyectados en la pared. Las gotas se dibujan algo más grandes para que se vean en la RA.
 */
function addBloodstains(root: THREE.Group, spec: DioramaSpec, blood: BloodSpec) {
  const lay = bloodLayout(spec, blood);
  const conv = convergence(lay.stains);
  const size = REAL_SIZE[spec.kind];
  const half = size / 2;
  const K = 2.5;
  const g = new THREE.Group();
  g.name = 'sangre';

  // Suelo: salpicadura y manchas medidas (textura transparente sobre el suelo).
  const PX = 2048;
  const toPx = (m: number) => ((m + half) / size) * PX;
  const mm = PX / (size * 1000);
  const decal = new THREE.Mesh(
    new THREE.PlaneGeometry(size, size),
    new THREE.MeshStandardMaterial({
      map: canvasTex(PX, PX, (c) => {
        c.fillStyle = 'rgba(105,8,16,0.92)';
        for (const d of lay.spatter) {
          c.save();
          c.translate(toPx(d.x), toPx(d.z));
          c.rotate(d.dir);
          c.beginPath();
          c.ellipse(0, 0, Math.max(1, d.r * d.e * mm * K), Math.max(1, d.r * mm * K), 0, 0, Math.PI * 2);
          c.fill();
          c.restore();
        }
        for (const st of lay.stains) {
          c.save();
          c.translate(toPx(st.x), toPx(st.z));
          c.rotate(st.dir);
          c.beginPath();
          c.ellipse(0, 0, (st.l / 2) * mm * K, (st.w / 2) * mm * K, 0, 0, Math.PI * 2);
          c.fill();
          c.beginPath();
          c.moveTo((st.l / 2) * mm * K * 0.8, (-st.w / 4) * mm * K);
          c.lineTo((st.l / 2 + st.tail) * mm * K, 0);
          c.lineTo((st.l / 2) * mm * K * 0.8, (st.w / 4) * mm * K);
          c.fill();
          c.restore();
        }
      }),
      transparent: true,
      depthWrite: false,
      roughness: 0.6,
    }),
  );
  decal.rotation.x = -Math.PI / 2;
  decal.position.y = 0.012;
  g.add(decal);

  const stringMat = mat('#d0141f', { roughness: 0.5 });
  const up = new THREE.Vector3(0, 1, 0);
  let lo = Infinity;
  let hi = 0;
  for (const st of lay.stains) {
    const d = Math.hypot(st.x - conv.x, st.z - conv.z);
    const h = d * Math.tan((st.alpha * Math.PI) / 180);
    lo = Math.min(lo, h);
    hi = Math.max(hi, h);
    // Hilo: de la mancha a la vertical de la convergencia, con el ángulo de impacto.
    const a = new THREE.Vector3(st.x, 0.015, st.z);
    const b = new THREE.Vector3(conv.x, h, conv.z);
    const len = a.distanceTo(b);
    const thread = new THREE.Mesh(new THREE.CylinderGeometry(0.003, 0.003, len, 6), stringMat);
    thread.position.copy(a).add(b).multiplyScalar(0.5);
    thread.quaternion.setFromUnitVectors(up, b.clone().sub(a).normalize());
    g.add(thread);
    // Etiqueta junto a la mancha, por detrás de la cola.
    const label = new THREE.Mesh(new THREE.PlaneGeometry(0.08, 0.05), new THREE.MeshStandardMaterial({ map: stainLabelTexture(`S${st.n}`), roughness: 0.7 }));
    label.rotation.x = -Math.PI / 2;
    label.rotation.z = -st.dir - Math.PI / 2;
    label.position.set(st.x - Math.cos(st.dir) * 0.09, 0.014, st.z - Math.sin(st.dir) * 0.09);
    g.add(label);
  }
  // Poste en la convergencia y caja de la zona de origen.
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, hi + 0.15, 8), mat('#e8e4da', { roughness: 0.4 }));
  pole.position.set(conv.x, (hi + 0.15) / 2, conv.z);
  g.add(pole);
  const zone = new THREE.Mesh(
    new THREE.BoxGeometry(0.2, Math.max(0.08, hi - lo + 0.06), 0.2),
    new THREE.MeshStandardMaterial({ color: '#ff2a3a', transparent: true, opacity: 0.35, roughness: 0.3, depthWrite: false }),
  );
  zone.name = 'zona-origen';
  zone.position.set(conv.x, (lo + hi) / 2, conv.z);
  g.add(zone);

  // Rastros proyectados en la pared más cercana.
  const drops = lay.castoff.trails.flat();
  if (drops.length) {
    const us = drops.map((d) => d.u);
    const vs = drops.map((d) => d.v);
    const u0 = Math.min(...us) - 0.1;
    const u1 = Math.max(...us) + 0.1;
    const v0 = Math.min(...vs) - 0.1;
    const v1 = Math.max(...vs) + 0.1;
    const W = u1 - u0;
    const H = v1 - v0;
    const px = 1000; // ~1 px por milímetro
    const wall = new THREE.Mesh(
      new THREE.PlaneGeometry(W, H),
      new THREE.MeshStandardMaterial({
        map: canvasTex(Math.round(W * px), Math.round(H * px), (c) => {
          c.fillStyle = 'rgba(100,8,15,0.95)';
          for (const d of drops) {
            c.save();
            c.translate((d.u - u0) * px, (v1 - d.v) * px);
            c.rotate(-d.a);
            c.beginPath();
            c.ellipse(0, 0, (d.l / 2) * 2, (d.w / 2) * 2, 0, 0, Math.PI * 2);
            c.fill();
            c.restore();
          }
        }),
        transparent: true,
        depthWrite: false,
      }),
    );
    wall.name = 'rastros';
    const t = WALL_T + 0.006;
    const uc = (u0 + u1) / 2;
    const vc = (v0 + v1) / 2;
    if (lay.castoff.wall === 'back') wall.position.set(uc, vc, -half + t);
    else if (lay.castoff.wall === 'left') {
      wall.position.set(-half + t, vc, -uc);
      wall.rotation.y = Math.PI / 2;
    } else {
      wall.position.set(half - t, vc, uc);
      wall.rotation.y = -Math.PI / 2;
    }
    g.add(wall);
  }
  root.add(g);
}

/** Etiqueta amarilla de orificio de bala («1», «2»…) para la pared. */
function holeLabelTexture(text: string) {
  return canvasTex(96, 96, (g) => {
    g.fillStyle = '#f2c230';
    g.fillRect(0, 0, 96, 96);
    g.strokeStyle = '#111';
    g.lineWidth = 5;
    g.strokeRect(3, 3, 90, 90);
    g.fillStyle = '#111';
    g.font = 'bold 64px sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(text, 48, 52);
  });
}

/**
 * Balística a tamaño real: los orificios de bala en las paredes con su etiqueta, una varilla en cada uno con
 * el ángulo de la bala, el láser que sale de cada varilla hacia atrás hasta la boca del cañón y, allí, la
 * silueta del tirador. Con ventana, el cristal con los dos orificios y sus grietas.
 */
function addBallistics(root: THREE.Group, spec: DioramaSpec, gun: TrajectorySpec) {
  const lay = trajectoryLayout(spec, gun);
  const half = REAL_SIZE[spec.kind] / 2;
  const inner = half - WALL_T;
  const g = new THREE.Group();
  g.name = 'balistica';
  const up = new THREE.Vector3(0, 1, 0);
  const rodMat = mat('#f29a0c', { roughness: 0.4 });
  const laserMat = new THREE.MeshStandardMaterial({ color: '#ff1a1a', emissive: '#ff0000', emissiveIntensity: 1.4, roughness: 0.3 });
  const holeMat = mat('#111111', { roughness: 1 });
  const muzzle = new THREE.Vector3(lay.shooter.x, lay.shooter.h, lay.shooter.z);
  const stick = (a: THREE.Vector3, b: THREE.Vector3, r: number, m: THREE.Material, name: string) => {
    const len = a.distanceTo(b);
    const c = new THREE.Mesh(new THREE.CylinderGeometry(r, r, len, 8), m);
    c.name = name;
    c.position.copy(a).add(b).multiplyScalar(0.5);
    c.quaternion.setFromUnitVectors(up, b.clone().sub(a).normalize());
    g.add(c);
  };
  for (const h of lay.holes) {
    const n = h.wall === 'back' ? new THREE.Vector3(0, 0, 1) : new THREE.Vector3(1, 0, 0);
    const at = new THREE.Vector3(h.x, h.y, h.z);
    // Orificio y etiqueta (algo más grandes de lo real, para que se vean en la RA).
    const hole = new THREE.Mesh(new THREE.CircleGeometry(0.012, 16), holeMat);
    hole.position.copy(at).addScaledVector(n, 0.003);
    if (h.wall === 'left') hole.rotation.y = Math.PI / 2;
    g.add(hole);
    const label = new THREE.Mesh(new THREE.PlaneGeometry(0.07, 0.07), new THREE.MeshStandardMaterial({ map: holeLabelTexture(String(h.n)), roughness: 0.7 }));
    label.position.set(h.x, h.y + 0.08, h.z).addScaledVector(n, 0.003);
    if (h.wall === 'left') label.rotation.y = Math.PI / 2;
    g.add(label);
    // Varilla: 35 cm hacia el tirador, con el ángulo de la bala; láser desde su punta hasta la boca del cañón.
    const e = (h.elev * Math.PI) / 180;
    const dir = new THREE.Vector3(Math.cos(h.dir) * Math.cos(e), Math.sin(e), Math.sin(h.dir) * Math.cos(e));
    const tip = at.clone().addScaledVector(dir, 0.35);
    stick(at, tip, 0.004, rodMat, 'varilla');
    stick(tip, muzzle, 0.0025, laserMat, 'laser');
  }
  // El tirador: una silueta translúcida hasta la boca del cañón y un punto rojo en ella.
  const tall = gun.posture === 'standing' ? 1.75 : gun.posture === 'low' ? 1.15 : 0.32;
  const ghostMat = new THREE.MeshStandardMaterial({ color: '#3a74ff', transparent: true, opacity: 0.22, roughness: 0.4, depthWrite: false });
  const ghost = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.2, tall, 16), ghostMat);
  ghost.name = 'tirador';
  if (gun.posture === 'floor') {
    ghost.geometry = new THREE.CylinderGeometry(0.16, 0.16, 1.6, 16);
    ghost.rotation.z = Math.PI / 2;
    ghost.rotation.y = Math.atan2(lay.shooter.z, -lay.shooter.x);
    ghost.position.set(lay.shooter.x, 0.17, lay.shooter.z);
  } else ghost.position.set(lay.shooter.x, tall / 2, lay.shooter.z);
  g.add(ghost);
  const dot = new THREE.Mesh(new THREE.SphereGeometry(0.03, 16, 12), laserMat);
  dot.name = 'boca-del-canon';
  dot.position.copy(muzzle);
  g.add(dot);

  // La ventana: un hueco oscuro (la noche) con su marco y el cristal agrietado delante.
  const gl = lay.glass;
  if (gl) {
    const z = -inner;
    const cx = gl.u;
    const cy = gl.y0 + gl.h / 2;
    const night = new THREE.Mesh(new THREE.PlaneGeometry(gl.w, gl.h), mat('#0d1624', { roughness: 1 }));
    night.position.set(cx, cy, z + 0.002);
    g.add(night);
    const frameM = mat('#5b4632', { roughness: 0.7 });
    g.add(box(gl.w + 0.1, 0.05, 0.05, frameM, cx, gl.y0 - 0.025, z + 0.025));
    g.add(box(gl.w + 0.1, 0.05, 0.05, frameM, cx, gl.y0 + gl.h + 0.025, z + 0.025));
    g.add(box(0.05, gl.h, 0.05, frameM, cx - gl.w / 2 - 0.025, cy, z + 0.025));
    g.add(box(0.05, gl.h, 0.05, frameM, cx + gl.w / 2 + 0.025, cy, z + 0.025));
    const px = 1000;
    const pane = new THREE.Mesh(
      new THREE.PlaneGeometry(gl.w, gl.h),
      new THREE.MeshStandardMaterial({
        map: canvasTex(Math.round(gl.w * px), Math.round(gl.h * px), (c) => {
          c.fillStyle = 'rgba(190,220,235,0.18)';
          c.fillRect(0, 0, gl.w * px, gl.h * px);
          c.strokeStyle = 'rgba(245,250,255,0.95)';
          c.lineCap = 'round';
          for (const k of gl.cracks) {
            c.lineWidth = k.kind === 'radial' ? 2.4 : 1.6;
            c.beginPath();
            k.pts.forEach(([x, y], i) => (i ? c.lineTo(x * px, (gl.h - y) * px) : c.moveTo(x * px, (gl.h - y) * px)));
            c.stroke();
          }
          for (const hh of gl.holes) {
            c.fillStyle = '#05080c';
            c.beginPath();
            c.arc(hh.x * px, (gl.h - hh.y) * px, 7, 0, Math.PI * 2);
            c.fill();
            c.fillStyle = '#f2c230';
            c.font = 'bold 44px sans-serif';
            c.fillText(hh.id, hh.x * px + 14, (gl.h - hh.y) * px - 14);
          }
        }),
        transparent: true,
        depthWrite: false,
        roughness: 0.1,
        metalness: 0.2,
      }),
    );
    pane.name = 'cristal';
    pane.position.set(cx, cy, z + 0.03);
    g.add(pane);
  }
  root.add(g);
}

/** Exporta la escena a GLB y devuelve una URL blob para model-viewer. */
export async function dioramaUrl(spec: DioramaSpec, real = false, blood?: BloodSpec, gun?: TrajectorySpec): Promise<{ url: string; scene: THREE.Group }> {
  const scene = real ? buildRoom(spec, blood, gun) : buildDiorama(spec);
  const glb = (await new GLTFExporter().parseAsync(scene, { binary: true })) as ArrayBuffer;
  return { url: URL.createObjectURL(new Blob([glb], { type: 'model/gltf-binary' })), scene };
}
