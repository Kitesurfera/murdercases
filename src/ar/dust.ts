// Fase 44C: polvo en suspensión. Miles de motas flotan despacio por la habitación y solo se ven donde les da una
// luz fuerte: dentro del haz de la linterna y en el rayo de sol (o de luna) que entra por la ventana, que así se
// ve como una columna de luz. Con el relámpago, todo el rayo de la ventana se enciende un instante.
import * as THREE from 'three';
import { rng } from '../game/rng';

const vertexShader = /* glsl */ `
attribute vec4 seed;
uniform float time;
uniform float k;
uniform float px;
uniform vec3 tPos;
uniform vec3 tDir;
uniform float tIn;
uniform float tOut;
uniform float tOn;
uniform vec3 sDir;
uniform float sOn;
uniform vec3 wC;
uniform vec3 wN;
uniform vec3 wU;
uniform vec2 wSize;
varying vec3 vCol;
uniform vec3 tCol;
uniform vec3 sCol;
void main() {
  // Deriva lenta, distinta para cada mota (unos centímetros, en ciclos de medio minuto)
  vec3 p = position + vec3(
    sin(time * (0.05 + 0.12 * seed.x) + seed.y * 6.283),
    0.6 * sin(time * (0.04 + 0.09 * seed.y) + seed.z * 6.283) - 0.15,
    cos(time * (0.05 + 0.1 * seed.z) + seed.x * 6.283)
  ) * 0.09 * k;
  // Linterna: dentro del cono, más fuerte cerca
  vec3 tp = p - tPos;
  float td = length(tp);
  float bt = tOn * smoothstep(tOut, tIn, dot(tp / max(td, 1e-4), tDir)) / (1.0 + 0.5 * td * td / (k * k));
  // Rayo de la ventana: hacia atrás, por donde entró la luz, ¿pasa por el hueco?
  float sd = dot(sDir, wN);
  float s = dot(p - wC, wN) / max(sd, 1e-3);
  vec3 r = p - sDir * s - wC;
  vec3 wV = cross(wN, wU);
  float inWin = step(0.0, s) * step(abs(dot(r, wU)), wSize.x * 0.5) * step(abs(dot(r, wV)), wSize.y * 0.5);
  float bs = sOn * inWin * step(0.01, sd);
  // Casi todas apenas se ven; unas pocas, más grandes, brillan al girar (titilan)
  float g = 0.3 + 1.4 * seed.w * seed.w * seed.w;
  float tw = 0.6 + 0.4 * sin(time * (0.8 + 2.5 * seed.x) + seed.z * 40.0);
  vCol = (tCol * bt + sCol * bs) * g * tw;
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  float size = px * (0.35 + 0.65 * seed.w) * k / max(-mv.z, 1e-3);
  gl_PointSize = (bt + bs) < 0.004 ? 0.0 : clamp(size, 1.0, 5.0);
  gl_Position = projectionMatrix * mv;
}
`;

const fragmentShader = /* glsl */ `
varying vec3 vCol;
void main() {
  float d = length(gl_PointCoord - 0.5);
  float a = smoothstep(0.5, 0.05, d);
  gl_FragColor = vec4(vCol * a, 1.0);
}
`;

export interface DustLights {
  /** La linterna: dónde está, hacia dónde apunta, el ángulo de su haz (grados, el pleno y el borde) y si está encendida. */
  torch?: { pos: THREE.Vector3; dir: THREE.Vector3; inner: number; outer: number; on: number; color?: THREE.ColorRepresentation };
  /** El rayo de la ventana: hacia dónde va la luz y lo fuerte que es (0 = nada). */
  sun?: { dir: THREE.Vector3; on: number; color?: THREE.ColorRepresentation };
}

/**
 * Las motas de polvo de una habitación (`box`, en coordenadas del mundo; `k`, la escala de la habitación).
 * `win`: el hueco de la ventana en el mundo (centro, normal hacia dentro, eje horizontal y su tamaño).
 */
export class Dust {
  readonly points: THREE.Points;
  private mat: THREE.ShaderMaterial;

  constructor(box: THREE.Box3, k: number, win: { c: THREE.Vector3; n: THREE.Vector3; u: THREE.Vector3; w: number; h: number } | null, count = 5000, seed = 7) {
    const r = rng(seed).next;
    const pos = new Float32Array(count * 3);
    const sd = new Float32Array(count * 4);
    const size = box.getSize(new THREE.Vector3());
    for (let i = 0; i < count; i++) {
      pos[i * 3] = box.min.x + r() * size.x;
      // Más polvo abajo que arriba
      pos[i * 3 + 1] = box.min.y + Math.pow(r(), 1.4) * size.y;
      pos[i * 3 + 2] = box.min.z + r() * size.z;
      for (let j = 0; j < 4; j++) sd[i * 4 + j] = r();
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('seed', new THREE.BufferAttribute(sd, 4));
    // Que nunca se descarte por estar fuera de la vista: las motas se mueven
    geo.boundingSphere = new THREE.Sphere(box.getCenter(new THREE.Vector3()), size.length());
    this.mat = new THREE.ShaderMaterial({
      vertexShader,
      fragmentShader,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: {
        time: { value: 0 },
        k: { value: k },
        px: { value: 7 },
        tPos: { value: new THREE.Vector3() },
        tDir: { value: new THREE.Vector3(0, -1, 0) },
        tIn: { value: 1 },
        tOut: { value: 1 },
        tOn: { value: 0 },
        tCol: { value: new THREE.Color('#fff1d6').multiplyScalar(1.3) },
        sDir: { value: new THREE.Vector3(0, -1, 0) },
        sOn: { value: 0 },
        sCol: { value: new THREE.Color('#fff4e4').multiplyScalar(0.5) },
        wC: { value: win?.c.clone() ?? new THREE.Vector3(0, -1e6, 0) },
        wN: { value: win?.n.clone() ?? new THREE.Vector3(0, 0, 1) },
        wU: { value: win?.u.clone() ?? new THREE.Vector3(1, 0, 0) },
        wSize: { value: new THREE.Vector2(win?.w ?? 0, win?.h ?? 0) },
      },
    });
    this.points = new THREE.Points(geo, this.mat);
    this.points.name = 'polvo';
    this.points.frustumCulled = false;
    this.points.renderOrder = 3;
  }

  /** Tamaño de las motas: píxeles a un metro (ya con la densidad de la pantalla). */
  setPixels(px: number) {
    this.mat.uniforms.px.value = px;
  }

  update(time: number, l: DustLights) {
    const u = this.mat.uniforms;
    u.time.value = time;
    if (l.torch) {
      u.tPos.value.copy(l.torch.pos);
      u.tDir.value.copy(l.torch.dir);
      u.tIn.value = Math.cos((l.torch.inner * Math.PI) / 180);
      u.tOut.value = Math.cos((l.torch.outer * Math.PI) / 180);
      if (l.torch.color) u.tCol.value.set(l.torch.color).multiplyScalar(1.3);
    }
    u.tOn.value = l.torch?.on ?? 0;
    if (l.sun) {
      u.sDir.value.copy(l.sun.dir);
      if (l.sun.color) u.sCol.value.set(l.sun.color).multiplyScalar(0.5);
    }
    u.sOn.value = l.sun?.on ?? 0;
  }

  /** ¿Se ve algo? (si no, no hace falta seguir dibujando para que se muevan). */
  get visible() {
    return this.mat.uniforms.tOn.value > 0 || this.mat.uniforms.sOn.value > 0;
  }

  dispose() {
    this.points.geometry.dispose();
    this.mat.dispose();
  }
}

const shaftVertex = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

const shaftFragment = /* glsl */ `
uniform vec3 color;
uniform float op;
varying vec2 vUv;
void main() {
  // Bordes de cada cara difuminados y la luz que se apaga hacia el suelo
  float edge = smoothstep(0.0, 0.3, vUv.x) * smoothstep(1.0, 0.7, vUv.x);
  float along = smoothstep(0.0, 0.06, vUv.y) * (1.0 - 0.55 * vUv.y);
  gl_FragColor = vec4(color * op * edge * along, 1.0);
}
`;

/** La columna de luz que entra por la ventana: del hueco al suelo, apenas visible (aire con polvo). */
export class Shaft {
  readonly mesh: THREE.Mesh;
  private mat: THREE.ShaderMaterial;

  constructor(win: { c: THREE.Vector3; n: THREE.Vector3; u: THREE.Vector3; w: number; h: number }, dir: THREE.Vector3, floorY: number, color: THREE.ColorRepresentation) {
    const v = new THREE.Vector3().crossVectors(win.n, win.u).normalize();
    const corner = (a: number, b: number) => win.c.clone().addScaledVector(win.u, (a * win.w) / 2).addScaledVector(v, (b * win.h) / 2);
    const end = (p: THREE.Vector3) => p.clone().addScaledVector(dir, Math.max(0, (p.y - floorY) / Math.max(0.05, -dir.y)));
    const ring = [corner(-1, -1), corner(1, -1), corner(1, 1), corner(-1, 1)];
    const pos: number[] = [];
    const uv: number[] = [];
    for (let i = 0; i < 4; i++) {
      const a = ring[i];
      const b = ring[(i + 1) % 4];
      const a2 = end(a);
      const b2 = end(b);
      // Dos triángulos por cara: u a lo ancho de la cara, v a lo largo del rayo
      for (const [p, uu, vv] of [
        [a, 0, 0],
        [b, 1, 0],
        [b2, 1, 1],
        [a, 0, 0],
        [b2, 1, 1],
        [a2, 0, 1],
      ] as const) {
        pos.push(p.x, p.y, p.z);
        uv.push(uu, vv);
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    this.mat = new THREE.ShaderMaterial({
      vertexShader: shaftVertex,
      fragmentShader: shaftFragment,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      uniforms: { color: { value: new THREE.Color(color) }, op: { value: 0 } },
    });
    this.mesh = new THREE.Mesh(geo, this.mat);
    this.mesh.name = 'rayo-de-luz';
    this.mesh.renderOrder = 2;
  }

  set(op: number, color?: THREE.ColorRepresentation) {
    this.mat.uniforms.op.value = op;
    if (color) this.mat.uniforms.color.value.set(color);
    this.mesh.visible = op > 0.001;
  }

  dispose() {
    this.mesh.geometry.dispose();
    this.mat.dispose();
  }
}
