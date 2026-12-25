// La ciudad de noche de las antenas (fase 54): un barrio visto desde el aire, con sus manzanas, su río y sus ventanas
// encendidas. Cada antena ilumina el trozo de ciudad donde pudo estar el móvil (hacia un lado y a una distancia) y lo
// demás se apaga; donde coinciden las luces, brilla. Todo se pinta con dos materiales propios (sin luces ni sombras de
// three), para que vaya suelto en un móvil, y solo se repinta cuando algo cambia.
import * as THREE from 'three';

export interface Arc {
  x: number;
  y: number;
  /** Rumbo del centro del sector, en grados (0 = norte, en el sentido del reloj); sin él, la vuelta entera. */
  deg?: number;
  /** Distancia (unidades del mapa) y margen; sin ella, todo el alcance. */
  dist?: number;
  half?: number;
  /** `ask`, a prueba (azul, sin apagar nada); `lit`, confirmada. */
  state: 'off' | 'ask' | 'lit';
}

const MAX = 3;
const V2 = THREE.Vector2;

function seeded(seed: number) {
  let s = Math.max(1, Math.floor(Math.abs(seed) * 7919 + 13) % 2147483647);
  return () => ((s = (s * 16807) % 2147483647), s / 2147483647);
}

const ARCS = /* glsl */ `
uniform vec4 aPos[${MAX}];
uniform vec4 aRad[${MAX}];
uniform float uTime;
const float PI = 3.14159265;
float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
/** Cuánto está dentro (x) y cuánto en el borde (y) de lo que ilumina una antena. */
vec2 arc(vec2 p, vec4 A, vec4 B){
  vec2 d = p - A.xy;
  float r = length(d);
  float da = abs(mod(atan(d.x, -d.y) - A.z + PI, 2.0 * PI) - PI);
  float e = min(r - B.x, B.y - r);
  if (B.z < 3.0) e = min(e, (B.z - da) * r);
  return vec2(smoothstep(-0.35, 0.35, e), exp(-abs(e) * 2.6));
}
vec3 light(vec3 base, vec2 p, float up){
  float lit = 0.0, all = 1.0, any = 0.0;
  // Con más antenas encendidas, cada arco suelto pesa menos: manda donde coinciden.
  float weight = 0.0;
  for (int i = 0; i < ${MAX}; i++) if (aPos[i].w > 1.5) weight += aRad[i].w;
  weight = 1.0 / (1.0 + 1.1 * max(0.0, weight - 1.0));
  vec3 add = vec3(0.0);
  for (int i = 0; i < ${MAX}; i++) {
    float st = aPos[i].w;
    float k = aRad[i].w;
    if (st < 0.5 || k <= 0.0) continue;
    vec2 a = arc(p, aPos[i], aRad[i]);
    float r = length(p - aPos[i].xy);
    // La luz sale de la antena y llega hasta su sitio.
    float front = smoothstep(0.0, 6.0, k * (aRad[i].y + 12.0) - r);
    a *= front;
    float ping = exp(-pow((r - k * (aRad[i].y + 12.0)) * 0.55, 2.0)) * (1.0 - k) * 1.6;
    if (st > 1.5) {
      lit += 1.0;
      any = max(any, k);
      all *= mix(1.0, a.x, k);
      add += vec3(1.0, 0.66, 0.16) * ((a.x * 0.2 + a.y * 0.55 * a.x) * weight + ping * 0.6);
    } else {
      add += vec3(0.3, 0.68, 1.0) * (a.x * 0.34 + a.y * 0.5 * a.x);
    }
  }
  if (lit > 0.5) {
    float pulse = lit > 2.5 ? 0.86 + 0.14 * sin(uTime * 3.2) : 1.0;
    base = mix(base, base * mix(0.3, 3.4, all), any);
    add += vec3(1.0, 0.8, 0.36) * all * any * (0.04 + 0.3 * (lit - 1.0) + 0.12) * pulse;
  }
  return base + add * (0.55 + 0.45 * up);
}`;

/** El río: por dónde pasa (z) en cada x. */
const riverAt = (x: number, k: number) => 22 * Math.sin(x * 0.028 + k) + 7 * Math.sin(x * 0.075 + k * 2.3) + (k > 3 ? 24 : -26);

export class CityEngine {
  readonly camera = new THREE.PerspectiveCamera(30, 1, 1, 400);
  private readonly r: THREE.WebGLRenderer;
  private readonly scene = new THREE.Scene();
  private readonly uni: Record<string, THREE.IUniform>;
  private readonly from: number[] = [0, 0, 0];
  private readonly born: number[] = [0, 0, 0];
  private readonly blink: THREE.SpriteMaterial[] = [];
  private readonly box: { x0: number; x1: number; z0: number; z1: number };
  private raf = 0;
  private slow = 0;
  private until = 0;
  private dead = false;
  private readonly calm = typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;

  constructor(
    readonly canvas: HTMLCanvasElement,
    seed: number,
    towers: { x: number; y: number }[],
    places: { x: number; y: number }[],
  ) {
    this.r = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'low-power' });
    this.r.outputColorSpace = THREE.SRGBColorSpace;
    this.scene.background = new THREE.Color('#05080f');
    this.uni = {
      aPos: { value: Array.from({ length: MAX }, () => new THREE.Vector4()) },
      aRad: { value: Array.from({ length: MAX }, () => new THREE.Vector4()) },
      uTime: { value: 0 },
    };
    this.build(seed, towers, places);
    // Lo que tiene que verse: antenas y sitios, con aire alrededor (sin asomarse al borde de la ciudad).
    const xs = [...towers, ...places].map((p) => p.x - 50);
    const zs = [...towers, ...places].map((p) => p.y - 50);
    const lim = (v: number) => Math.max(-52, Math.min(52, v));
    this.box = { x0: lim(Math.min(...xs) - 5), x1: lim(Math.max(...xs) + 5), z0: lim(Math.min(...zs) - 7), z1: lim(Math.max(...zs) + 6) };
  }

  private build(seed: number, towers: { x: number; y: number }[], places: { x: number; y: number }[]) {
    const rnd = seeded(seed);
    const kr = rnd() * 6.28;
    const rot = 0.12 + rnd() * 0.22;
    const co = Math.cos(rot);
    const si = Math.sin(rot);
    const park = new V2((rnd() - 0.5) * 60, (rnd() - 0.5) * 60);
    const keep = [...towers.map((t) => ({ x: t.x - 50, z: t.y - 50, r: 2.4 })), ...places.map((p) => ({ x: p.x - 50, z: p.y - 50, r: 2.1 }))];
    const STEP = 6.4;
    const E = 66;

    // ── El suelo: calles con farolas, avenidas, río con sus puentes y parque ──
    const N = 2048;
    const c = document.createElement('canvas');
    c.width = c.height = N;
    const g = c.getContext('2d')!;
    const px = (v: number) => ((v + E) / (2 * E)) * N;
    const u = N / (2 * E);
    g.fillStyle = '#0d131d';
    g.fillRect(0, 0, N, N);
    g.save();
    g.translate(N / 2, N / 2);
    g.rotate(rot);
    const n = 16;
    // Resplandor de las calles y, encima, el asfalto con sus farolas
    for (const pass of [0, 1, 2]) {
      for (let i = -n; i <= n; i++) {
        const wide = i % 4 === 0;
        g.lineWidth = u * (pass === 0 ? (wide ? 3.2 : 1.7) : pass === 1 ? (wide ? 1.5 : 0.8) : wide ? 0.16 : 0.1);
        g.strokeStyle = pass === 0 ? (wide ? 'rgba(255,176,86,.20)' : 'rgba(255,170,90,.09)') : pass === 1 ? (wide ? '#4a3a26' : '#271f19') : wide ? '#ffd08a' : '#c98f4c';
        g.setLineDash(pass === 2 ? [u * 0.16, u * (wide ? 0.95 : 1.5)] : []);
        const at = i * STEP * u;
        g.beginPath();
        g.moveTo(at, -N);
        g.lineTo(at, N);
        g.moveTo(-N, at);
        g.lineTo(N, at);
        g.stroke();
      }
    }
    g.setLineDash([]);
    // Coches: faros que vienen y pilotos que se van
    for (let i = 0; i < 420; i++) {
      const av = Math.round((rnd() - 0.5) * 2 * 4) * 4 * STEP * u;
      const at = (rnd() - 0.5) * N * 1.3;
      const s = rnd() > 0.5 ? 1 : -1;
      g.fillStyle = s > 0 ? '#fff3d6' : '#ff4b34';
      const a = av + s * u * 0.38;
      if (rnd() > 0.5) g.fillRect(a - u * 0.1, at, u * 0.2, u * 0.42);
      else g.fillRect(at, a - u * 0.1, u * 0.42, u * 0.2);
    }
    g.restore();
    // Parque
    g.save();
    g.translate(px(park.x), px(park.y));
    g.rotate(rot);
    g.fillStyle = '#0c1f16';
    g.beginPath();
    g.roundRect(-u * 9, -u * 6, u * 18, u * 12, u * 2);
    g.fill();
    g.strokeStyle = 'rgba(214,190,130,.32)';
    g.lineWidth = u * 0.22;
    g.beginPath();
    g.ellipse(0, 0, u * 6.4, u * 3.8, 0, 0, 7);
    g.moveTo(-u * 9, 0);
    g.lineTo(u * 9, 0);
    g.stroke();
    for (let i = 0; i < 240; i++) {
      g.fillStyle = rnd() > 0.5 ? '#16382a' : '#102a1f';
      g.beginPath();
      g.arc((rnd() - 0.5) * u * 17, (rnd() - 0.5) * u * 11, u * (0.25 + rnd() * 0.4), 0, 7);
      g.fill();
    }
    g.restore();
    // Río
    const RW = 4.6;
    const river = (w: number, st: string) => {
      g.lineWidth = u * w;
      g.strokeStyle = st;
      g.beginPath();
      for (let x = -E - 4; x <= E + 4; x += 2) g.lineTo(px(x), px(riverAt(x, kr)));
      g.stroke();
    };
    river(RW * 2 + 1.5, 'rgba(255,190,110,.16)');
    river(RW * 2 + 0.5, '#2a241d');
    river(RW * 2, '#081a30');
    for (let i = 0; i < 700; i++) {
      const x = (rnd() - 0.5) * 2 * E;
      const z = riverAt(x, kr) + (rnd() - 0.5) * RW * 1.8;
      g.fillStyle = `rgba(${rnd() > 0.6 ? '255,196,120' : '96,150,220'},${0.05 + rnd() * 0.22})`;
      g.fillRect(px(x), px(z), u * (0.3 + rnd() * 1.4), u * 0.09);
    }
    // Puentes de las avenidas
    g.save();
    g.beginPath();
    for (let x = -E - 4; x <= E + 4; x += 2) g.lineTo(px(x), px(riverAt(x, kr) - RW - 0.4));
    for (let x = E + 4; x >= -E - 4; x -= 2) g.lineTo(px(x), px(riverAt(x, kr) + RW + 0.4));
    g.clip();
    g.translate(N / 2, N / 2);
    g.rotate(rot);
    for (let i = -n; i <= n; i += 4) {
      for (const [w, st, dash] of [[1.7, '#5a4a36', 0], [0.16, '#ffd694', 1]] as const) {
        g.lineWidth = u * w;
        g.strokeStyle = st;
        g.setLineDash(dash ? [u * 0.16, u * 0.7] : []);
        g.beginPath();
        g.moveTo(i * STEP * u, -N);
        g.lineTo(i * STEP * u, N);
        g.stroke();
      }
    }
    g.restore();
    const map = new THREE.CanvasTexture(c);
    map.colorSpace = THREE.SRGBColorSpace;
    map.anisotropy = 8;
    const ground = new THREE.Mesh(
      new THREE.PlaneGeometry(2 * E, 2 * E),
      new THREE.ShaderMaterial({
        uniforms: { ...this.uni, map: { value: map } },
        vertexShader: 'varying vec2 vUv; varying vec3 vW; void main(){ vUv = uv; vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
        fragmentShader: `uniform sampler2D map; varying vec2 vUv; varying vec3 vW; ${ARCS}
          void main(){
            vec3 c = texture2D(map, vUv).rgb * 1.5;
            c = light(c, vW.xz, 1.0);
            float edge = smoothstep(66., 50., max(abs(vW.x), abs(vW.z)));
            gl_FragColor = vec4(mix(vec3(.0015,.0025,.005), c, edge), 1.);
            #include <colorspace_fragment>
          }`,
      }),
    );
    ground.rotation.x = -Math.PI / 2;
    this.scene.add(ground);

    // ── Los edificios ──
    const boxes: { x: number; z: number; w: number; d: number; h: number; s: number }[] = [];
    const inv = (x: number, z: number) => ({ x: x * co - z * si, z: x * si + z * co });
    for (let i = -n; i < n; i++)
      for (let j = -n; j < n; j++) {
        const cx = (i + 0.5) * STEP;
        const cz = (j + 0.5) * STEP;
        const split = rnd();
        const parts = split < 0.12 ? [[0, 0, 1, 1]] : split < 0.45 ? [[-0.25, 0, 0.48, 1], [0.25, 0, 0.48, 1]] : [[-0.25, -0.25, 0.48, 0.48], [0.25, -0.25, 0.48, 0.48], [-0.25, 0.25, 0.48, 0.48], [0.25, 0.25, 0.48, 0.48]];
        for (const [ox, oz, w, d] of parts) {
          const B = STEP - 1.55;
          const lx = cx + ox * B;
          const lz = cz + oz * B;
          const p = inv(lx, lz);
          const [k1, k2, k3] = [rnd(), rnd(), rnd()];
          if (Math.max(Math.abs(p.x), Math.abs(p.z)) > 58) continue;
          if (Math.abs(p.z - riverAt(p.x, kr)) < RW + 2.6 * Math.max(w, d) + 0.6) continue;
          const q = { x: (p.x - park.x) * co + (p.z - park.y) * si, z: -(p.x - park.x) * si + (p.z - park.y) * co };
          if (Math.abs(q.x) < 9 + w * 2.4 && Math.abs(q.z) < 6 + d * 2.4) continue;
          if (keep.some((o) => Math.hypot(o.x - p.x, o.z - p.z) < o.r + Math.max(w, d) * B * 0.55)) continue;
          if (k3 < 0.05) continue;
          const mid = Math.exp(-(p.x * p.x + p.z * p.z) / 1100);
          const h = 0.7 + k1 * 1.3 + mid * (0.8 + k2 * k2 * 4.2);
          boxes.push({ x: p.x, z: p.z, w: w * B * (0.9 + k3 * 0.1), d: d * B * (0.9 + k2 * 0.1), h, s: k1 * 97 + k2 });
        }
      }
    const geo = new THREE.BoxGeometry(1, 1, 1);
    geo.translate(0, 0.5, 0);
    const im = new THREE.InstancedMesh(
      geo,
      new THREE.ShaderMaterial({
        uniforms: this.uni,
        vertexShader: `attribute float seed; varying vec3 vW; varying vec3 vL; varying vec3 vN; varying vec3 vS; varying float vSeed;
          void main(){
            vS = vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz));
            vL = position * vS; vN = normal; vSeed = seed;
            vec4 w = modelMatrix * instanceMatrix * vec4(position, 1.); vW = w.xyz;
            gl_Position = projectionMatrix * viewMatrix * w; }`,
        fragmentShader: `varying vec3 vW; varying vec3 vL; varying vec3 vN; varying vec3 vS; varying float vSeed; ${ARCS}
          void main(){
            vec3 c;
            float up = step(.5, vN.y);
            if (up > .5) {
              // Azotea: pretil, casetas y alguna claraboya
              vec2 q = abs(vL.xz) - vS.xz * .5;
              float rim = smoothstep(-.16, -.1, max(q.x, q.y));
              vec2 h = (vec2(hash(vec2(vSeed, 1.)), hash(vec2(vSeed, 2.))) - .5) * vS.xz * .5;
              vec2 b = abs(vL.xz - h) - vec2(.32, .24);
              float hut = 1. - smoothstep(-.02, .04, max(b.x, b.y));
              c = mix(vec3(.022, .03, .046), vec3(.05, .066, .094), hash(vec2(vSeed, 3.)));
              c = mix(c, c * 2.1, max(rim * .7, hut));
              c += vec3(.5, .3, .1) * step(.93, hash(vec2(vSeed, 7.))) * hut;
            } else {
              float side = abs(vN.x) > .5 ? vL.z : vL.x;
              vec2 cell = vec2(side * 2.6, vL.y * 2.9);
              vec2 id = floor(cell);
              vec2 f = fract(cell);
              float win = step(.22, f.x) * step(f.x, .78) * step(.25, f.y) * step(f.y, .8) * step(vL.y, vS.y - .16) * step(.18, vL.y);
              float on = step(.66, hash(id + vSeed + vN.xz * 3.));
              vec3 wc = mix(vec3(1., .66, .3), vec3(.82, .9, 1.), step(.84, hash(id * 1.7 + vSeed)));
              c = mix(vec3(.016, .021, .033), vec3(.034, .04, .056), abs(vN.x));
              c += vec3(.24, .13, .05) * exp(-vL.y * 1.9);
              c += wc * win * on * (.3 + .55 * hash(id + 9. + vSeed)) + vec3(.02, .03, .05) * win * (1. - on);
            }
            c = light(c, vW.xz, mix(.75, 1., up));
            float edge = smoothstep(62., 48., max(abs(vW.x), abs(vW.z)));
            gl_FragColor = vec4(c * edge, 1.);
            #include <colorspace_fragment>
          }`,
      }),
      boxes.length,
    );
    const m4 = new THREE.Matrix4();
    const q4 = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), -rot);
    const seeds = new Float32Array(boxes.length);
    boxes.forEach((b, i) => {
      im.setMatrixAt(i, m4.compose(new THREE.Vector3(b.x, 0, b.z), q4, new THREE.Vector3(b.w, b.h, b.d)));
      seeds[i] = b.s;
    });
    geo.setAttribute('seed', new THREE.InstancedBufferAttribute(seeds, 1));
    im.frustumCulled = false;
    this.scene.add(im);

    // ── Las torres: celosía, paneles y baliza roja ──
    const steel = new THREE.LineBasicMaterial({ color: '#dfe7f2' });
    const panel = new THREE.MeshBasicMaterial({ color: '#f1f5fa' });
    const glow = document.createElement('canvas');
    glow.width = glow.height = 64;
    const gg = glow.getContext('2d')!;
    const rg = gg.createRadialGradient(32, 32, 0, 32, 32, 32);
    rg.addColorStop(0, '#fff');
    rg.addColorStop(0.2, 'rgba(255,255,255,.55)');
    rg.addColorStop(1, 'rgba(255,255,255,0)');
    gg.fillStyle = rg;
    gg.fillRect(0, 0, 64, 64);
    const gt = new THREE.CanvasTexture(glow);
    const H = 9.5;
    for (const t of towers) {
      const pts: number[] = [];
      const wAt = (y: number) => 1.05 * (1 - (y / H) * 0.82);
      const K = 7;
      const corner = (i: number, y: number): [number, number, number] => {
        const w = wAt(y);
        return [i === 0 || i === 3 ? -w : w, y, i < 2 ? -w : w];
      };
      for (let k = 0; k < K; k++) {
        const y0 = (k / K) * H;
        const y1 = ((k + 1) / K) * H;
        for (let i = 0; i < 4; i++) {
          const j = (i + 1) % 4;
          pts.push(...corner(i, y0), ...corner(i, y1), ...corner(i, y0), ...corner(j, y1), ...corner(j, y0), ...corner(i, y1), ...corner(i, y1), ...corner(j, y1));
        }
      }
      const tg = new THREE.BufferGeometry();
      tg.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
      const tower = new THREE.Group();
      tower.add(new THREE.LineSegments(tg, steel));
      for (let i = 0; i < 3; i++) {
        const a = (i / 3) * Math.PI * 2;
        const p = new THREE.Mesh(new THREE.BoxGeometry(0.34, 1.5, 0.16), panel);
        p.position.set(Math.sin(a) * 0.62, H - 0.7, Math.cos(a) * 0.62);
        p.rotation.y = a;
        tower.add(p);
      }
      const mat = new THREE.SpriteMaterial({ map: gt, color: '#ff3b2a', transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
      this.blink.push(mat);
      const s = new THREE.Sprite(mat);
      s.scale.setScalar(4.2);
      s.position.y = H + 0.4;
      tower.add(s);
      tower.position.set(t.x - 50, 0, t.y - 50);
      this.scene.add(tower);
    }
  }

  /** Encaja el mapa entero en el lienzo, visto desde el sur y desde arriba. */
  resize(w: number, h: number) {
    if (!w || !h) return;
    this.r.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.r.setSize(w, h, false);
    const cam = this.camera;
    cam.aspect = w / h;
    const tilt = (58 * Math.PI) / 180;
    const { x0, x1, z0, z1 } = this.box;
    const c = new THREE.Vector3((x0 + x1) / 2, 0, (z0 + z1) / 2);
    const v = new THREE.Vector3();
    // Se acerca todo lo que deje ver las esquinas de lo que importa, y se centra en lo que ocupan en la pantalla.
    for (let d = 60; d < 330; d += 3) {
      let r = { l: 9, r: -9, b: 9, t: -9 };
      for (let k = 0; k < 3; k++) {
        cam.position.set(c.x, Math.sin(tilt) * d, c.z + Math.cos(tilt) * d);
        cam.lookAt(c);
        cam.updateProjectionMatrix();
        cam.updateMatrixWorld();
        r = { l: 9, r: -9, b: 9, t: -9 };
        for (const [x, z] of [[x0, z0], [x1, z0], [x0, z1], [x1, z1]]) {
          v.set(x, z === z0 ? 9 : 0, z).project(cam);
          r = { l: Math.min(r.l, v.x), r: Math.max(r.r, v.x), b: Math.min(r.b, v.y), t: Math.max(r.t, v.y) };
        }
        c.z -= ((r.t + r.b) / 2) * d * 0.3;
      }
      if (r.l > -0.98 && r.r < 0.98 && r.b > -0.96 && r.t < 0.96) break;
    }
    this.wake();
  }

  /** Dónde cae en el lienzo (0–1) un punto del mapa; `y`, su altura. */
  at(x: number, z: number, y = 0): { x: number; y: number } {
    const v = new THREE.Vector3(x - 50, y, z - 50).project(this.camera);
    return { x: v.x / 2 + 0.5, y: 0.5 - v.y / 2 };
  }

  set(arcs: Arc[], instant = false) {
    const now = performance.now();
    const P = this.uni.aPos.value as THREE.Vector4[];
    const R = this.uni.aRad.value as THREE.Vector4[];
    for (let i = 0; i < MAX; i++) {
      const a = arcs[i];
      const st = !a || a.state === 'off' ? 0 : a.state === 'ask' ? 1 : 2;
      if (st !== P[i].w) {
        this.from[i] = st === 1 || instant || this.calm ? 1 : 0;
        this.born[i] = now;
      }
      if (!a) {
        P[i].w = 0;
        continue;
      }
      const all = a.deg === undefined;
      P[i].set(a.x - 50, a.y - 50, ((a.deg ?? 0) * Math.PI) / 180, st);
      const half = (a.half ?? 2.75) + 0.35;
      R[i].set(a.dist === undefined ? 0 : Math.max(0, a.dist - half), a.dist === undefined ? 170 : a.dist + half, all ? 4 : Math.PI / 8 + 0.012, this.from[i]);
    }
    this.wake();
  }

  /** Se mueve un rato y luego se queda a paso lento (solo late la baliza). */
  private wake() {
    this.until = performance.now() + 2600;
    if (!this.raf && !this.dead) {
      clearTimeout(this.slow);
      this.raf = requestAnimationFrame(this.loop);
    }
  }

  private readonly loop = () => {
    this.raf = 0;
    if (this.dead) return;
    const now = performance.now();
    const R = this.uni.aRad.value as THREE.Vector4[];
    for (let i = 0; i < MAX; i++) R[i].w = Math.min(1, this.from[i] + (now - this.born[i]) / 1500);
    this.uni.uTime.value = this.calm ? 0 : now / 1000;
    this.blink.forEach((m, i) => (m.opacity = this.calm ? 0.8 : 0.35 + 0.65 * Math.max(0, Math.sin(now / 420 + i * 2.1))));
    this.r.render(this.scene, this.camera);
    if (now < this.until) this.raf = requestAnimationFrame(this.loop);
    else if (!this.calm)
      this.slow = window.setTimeout(() => {
        if (!this.dead && !this.raf && !document.hidden) this.raf = requestAnimationFrame(this.loop);
        else if (!this.dead) this.wake();
      }, 160);
  };

  dispose() {
    this.dead = true;
    cancelAnimationFrame(this.raf);
    clearTimeout(this.slow);
    this.scene.traverse((o) => {
      const m = o as THREE.Mesh;
      m.geometry?.dispose?.();
      const mt = m.material as THREE.Material | undefined;
      mt?.dispose?.();
    });
    this.r.dispose();
    this.r.forceContextLoss();
  }
}
