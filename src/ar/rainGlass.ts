// Fase 44B: el cristal de la ventana con lluvia (o con la ventisca), solo en el visor 3D. Gotas quietas que se
// forman y se secan, gotas que resbalan dejando un reguero limpio, y el resto del cristal empañado. Cada gota es
// una lente: se ve el paisaje de detrás, deformado. Con el relámpago, el cielo se ilumina (y a veces se ve el rayo).
// Sombreador propio (sin código de terceros).
import * as THREE from 'three';
import { canvasTex } from './furniture';
import { rng } from '../game/rng';

const vertexShader = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

const fragmentShader = /* glsl */ `
uniform sampler2D map;
uniform sampler2D bolt;
uniform float time;
uniform float flash;
uniform float glow;
uniform float aspect;
uniform float boltX;
uniform float boltOn;
uniform float snow;
varying vec2 vUv;

float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
vec2 hash2(vec2 p) { return vec2(hash(p), hash(p + 19.19)); }

// Gotas quietas: una (o ninguna) por celda; aparecen y se evaporan despacio.
vec3 still(vec2 st, float cells, float seed) {
  vec2 g = st * cells;
  vec2 id = floor(g) + seed;
  vec2 f = fract(g) - 0.5;
  vec2 c = (hash2(id) - 0.5) * 0.6;
  float rad = 0.1 + 0.22 * hash(id + 7.0);
  float life = fract(time * (0.03 + 0.04 * hash(id + 3.0)) + hash(id + 11.0));
  float on = step(0.4, hash(id + 5.0)) * smoothstep(0.0, 0.08, life) * smoothstep(1.0, 0.75, life);
  vec2 d = f - c;
  float m = smoothstep(rad, rad * 0.65, length(d)) * on;
  return vec3(d / rad * m, m);
}

// Gotas que resbalan: una por columna y tramo, con un vaivén y un reguero detrás.
vec4 runner(vec2 st, float cols) {
  vec2 g = vec2(st.x * cols, st.y * 1.5);
  vec2 id = floor(g);
  vec2 f = fract(g);
  float h = hash(id + 31.0);
  float speed = 0.12 + 0.18 * h;
  float y = 1.0 - fract(time * speed + h);
  float x = 0.5 + 0.28 * (h - 0.5) + 0.06 * sin(f.y * 9.0 + h * 40.0);
  vec2 d = (f - vec2(x, y)) * vec2(1.5 / cols, 1.0);
  d.y *= 1.25;
  float rad = 0.035 + 0.02 * hash(id + 2.0);
  float m = smoothstep(rad, rad * 0.6, length(d));
  float above = f.y - y;
  float tr = smoothstep(0.03, 0.0, abs(f.x - x) * cols * 0.12) * smoothstep(0.35, 0.0, above) * step(0.0, above);
  // El reguero deja gotitas
  float bits = smoothstep(0.35, 0.15, length(vec2((f.x - x) * 2.2, fract(above * 26.0) - 0.5))) * tr;
  return vec4(d / rad * m, m, max(tr * 0.85, bits));
}

void main() {
  vec2 uv = vUv;
  vec2 st = vec2(uv.x * aspect, uv.y);
  vec2 n = vec2(0.0);
  float wet = 0.0;
  float clear = 0.0;
  if (snow < 0.5) {
    vec3 a = still(st, 26.0, 0.0);
    vec3 b = still(st, 13.0, 50.0);
    vec4 r = runner(st, 7.0);
    n = a.xy + b.xy * 1.4 + r.xy * 1.6;
    wet = max(max(a.z, b.z), r.z);
    clear = max(wet, r.w);
  }
  // Cada gota invierte y encoge lo que hay detrás (una lente); el resto, empañado.
  vec4 sharp = texture2D(map, uv - n * 0.035);
  vec4 fog = texture2D(map, uv, 2.5);
  float fogged = snow > 0.5 ? 0.25 : 0.75;
  vec3 col = mix(fog.rgb * (1.0 + 0.08 * fogged), sharp.rgb, max(clear, 1.0 - fogged));
  // Brillo arriba de cada gota y borde oscuro
  // (de noche el brillo es poco: lo que refleja la gota es lo poco que hay de luz)
  float lum = dot(fog.rgb, vec3(0.3, 0.59, 0.11));
  col += pow(max(0.0, dot(normalize(n + 1e-4), vec2(-0.4, 0.9))), 6.0) * (0.11 + 0.6 * lum) * wet * length(n);
  col *= 1.0 - 0.3 * smoothstep(0.55, 1.0, length(n)) * wet;
  // Copos que pasan en diagonal (ventisca)
  if (snow > 0.5) {
    for (int k = 0; k < 3; k++) {
      float fk = float(k);
      vec2 p = st * (8.0 + fk * 6.0) + vec2(time * (0.9 + fk * 0.5), time * (1.6 + fk * 0.6));
      vec2 id = floor(p);
      vec2 f = fract(p) - 0.5 - (hash2(id + fk) - 0.5) * 0.6;
      col += smoothstep(0.07 - fk * 0.015, 0.0, length(f)) * step(0.55, hash(id + 9.0 + fk)) * 0.8;
    }
  }
  col *= glow;
  // El relámpago: el cielo se aclara (lo de abajo, los montes y las casas, sigue a contraluz) y, a veces, se ve el rayo.
  col *= 1.0 + flash * 1.2;
  col += flash * vec3(0.55, 0.62, 0.8) * smoothstep(0.35, 1.0, uv.y) * 0.85;
  vec2 bu = vec2((uv.x - boltX) * aspect * 1.6 + 0.5, uv.y);
  if (boltOn > 0.5 && bu.x > 0.0 && bu.x < 1.0) col += texture2D(bolt, bu).a * flash * vec3(1.6, 1.7, 2.0);
  gl_FragColor = vec4(col, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

/** El rayo: una línea quebrada con ramas, blanca con halo azulado, sobre fondo transparente. */
export function boltTexture(seed: number): THREE.CanvasTexture {
  const r = rng(seed >>> 0 || 1).next;
  const W = 128;
  const H = 256;
  return canvasTex(
    W,
    H,
    (g) => {
      const branch = (x: number, y: number, len: number, w: number, depth: number) => {
        g.beginPath();
        g.moveTo(x, y);
        let px = x;
        let py = y;
        const steps = Math.round(len / 9);
        for (let i = 0; i < steps; i++) {
          px += (r() - 0.5) * 16;
          py += 6 + r() * 6;
          g.lineTo(px, py);
          if (depth < 2 && r() < 0.12) {
            const save = [px, py] as const;
            g.stroke();
            branch(save[0], save[1], len * (0.25 + r() * 0.3), w * 0.55, depth + 1);
            g.beginPath();
            g.moveTo(save[0], save[1]);
          }
        }
        g.lineWidth = w;
        g.stroke();
      };
      g.lineCap = 'round';
      g.lineJoin = 'round';
      g.strokeStyle = 'rgba(255,255,255,1)';
      g.shadowColor = 'rgba(170,190,255,1)';
      g.shadowBlur = 10;
      branch(W * (0.35 + r() * 0.3), 0, H * 0.62, 2.4, 0);
    },
    false,
  );
}

export interface RainGlass {
  mat: THREE.ShaderMaterial;
  set(time: number, flash: number): void;
  strike(boltX: number, on: boolean): void;
  dispose(): void;
}

/** El material del cristal mojado para la ventana (`map`: el paisaje; `glow`: lo claro que se ve). */
export function rainGlass(map: THREE.Texture, glow: number, w: number, h: number, snow: boolean, seed: number): RainGlass {
  const bolt = boltTexture(seed);
  const mat = new THREE.ShaderMaterial({
    vertexShader,
    fragmentShader,
    uniforms: {
      map: { value: map },
      bolt: { value: bolt },
      time: { value: 0 },
      flash: { value: 0 },
      glow: { value: glow * 1.1 + 0.12 },
      aspect: { value: w / h },
      boltX: { value: 0.5 },
      boltOn: { value: 0 },
      snow: { value: snow ? 1 : 0 },
    },
  });
  return {
    mat,
    set(time, flash) {
      mat.uniforms.time.value = time;
      mat.uniforms.flash.value = flash;
    },
    strike(x, on) {
      mat.uniforms.boltX.value = x;
      mat.uniforms.boltOn.value = on ? 1 : 0;
    },
    dispose() {
      mat.dispose();
      bolt.dispose();
    },
  };
}
