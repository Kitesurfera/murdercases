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

/** Suelo con textura: baldosas o tarima, silueta de tiza y mancha de sangre. */
function floorTexture(spec: DioramaSpec, body: { x: number; z: number; rot: number }) {
  return canvasTex(1024, 1024, (g) => {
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
    const px = ((body.x + SIZE / 2) / SIZE) * 1024;
    const pz = ((body.z + SIZE / 2) / SIZE) * 1024;
    g.save();
    g.translate(px, pz);
    g.rotate(-body.rot);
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

/** Exporta la escena a GLB y devuelve una URL blob para model-viewer. */
export async function dioramaUrl(spec: DioramaSpec): Promise<{ url: string; scene: THREE.Group }> {
  const scene = buildDiorama(spec);
  const glb = (await new GLTFExporter().parseAsync(scene, { binary: true })) as ArrayBuffer;
  return { url: URL.createObjectURL(new Blob([glb], { type: 'model/gltf-binary' })), scene };
}
