// Muestra de la fase 52: el escenario del teatro («Función continuar»).
import * as THREE from 'three';
import { bx, canvasTex, cyl, furniture, lathe, Parts, rb } from '../../ar/furniture';
import { type Ctx, drape, glow, photo, type Place, put, shade, spot } from './common';

/** Bastidor pintado: un salón de época en trampantojo (papel, molduras, ventana con luna y cuadros). */
function paintedFlat(w: number, h: number, kind: 'window' | 'door') {
  const K = 300;
  return canvasTex(Math.round(w * K), Math.round(h * K), (g) => {
    const W = w * K;
    const H = h * K;
    g.fillStyle = '#2f4a45';
    g.fillRect(0, 0, W, H);
    // Papel con motivos dorados
    for (let y = 0; y < H * 0.68; y += 54)
      for (let x = (y / 54) % 2 ? 27 : 0; x < W; x += 54) {
        g.strokeStyle = 'rgba(214,176,96,0.42)';
        g.lineWidth = 2;
        g.beginPath();
        g.ellipse(x, y, 9, 17, 0, 0, 7);
        g.moveTo(x - 14, y + 20);
        g.quadraticCurveTo(x, y + 4, x + 14, y + 20);
        g.stroke();
      }
    // Friso y molduras pintadas, con su luz y su sombra
    const yF = H * 0.68;
    g.fillStyle = '#5b3a26';
    g.fillRect(0, yF, W, H - yF);
    const moul = (x: number, y: number, a: number, b: number, c = '#7a5236') => {
      g.fillStyle = c;
      g.fillRect(x, y, a, b);
      g.fillStyle = 'rgba(255,224,170,0.5)';
      g.fillRect(x, y, a, 3);
      g.fillRect(x, y, 3, b);
      g.fillStyle = 'rgba(0,0,0,0.5)';
      g.fillRect(x, y + b - 3, a, 3);
      g.fillRect(x + a - 3, y, 3, b);
    };
    moul(0, yF - 8, W, 20, '#8a5f3e');
    for (let x = 24; x + 130 < W; x += 160) moul(x, yF + 40, 130, H - yF - 90, '#66432c');
    moul(0, H - 30, W, 30, '#43291a');
    moul(0, 0, W, 34, '#a87c4a');
    for (let x = 6; x < W; x += 26) moul(x, 38, 14, 14, '#a87c4a');
    if (kind === 'window') {
      const [x, y, a, b] = [W * 0.36, H * 0.17, W * 0.3, H * 0.48];
      const sky = g.createLinearGradient(0, y, 0, y + b);
      sky.addColorStop(0, '#16264f');
      sky.addColorStop(1, '#5a77a8');
      moul(x - 18, y - 18, a + 36, b + 36, '#b98d57');
      g.fillStyle = sky;
      g.fillRect(x, y, a, b);
      g.fillStyle = '#f6efcf';
      g.beginPath();
      g.arc(x + a * 0.7, y + b * 0.28, 22, 0, 7);
      g.fill();
      g.fillStyle = '#0e1830';
      for (let i = 0; i < 9; i++) {
        const t = 40 + ((i * 47) % 70);
        g.fillRect(x + (i * a) / 9, y + b - t, a / 9 + 1, t);
        g.beginPath();
        g.moveTo(x + (i * a) / 9, y + b - t);
        g.lineTo(x + (i + 0.5) * (a / 9), y + b - t - 24);
        g.lineTo(x + ((i + 1) * a) / 9, y + b - t);
        g.fill();
      }
      g.fillStyle = '#b98d57';
      g.fillRect(x + a / 2 - 5, y, 10, b);
      g.fillRect(x, y + b * 0.36, a, 8);
      // Cortinas pintadas
      for (const s of [0, 1]) {
        const cx = s ? x + a - 8 : x - 46;
        for (let i = 0; i < 5; i++) {
          g.fillStyle = i % 2 ? '#7d1c2a' : '#a22b3a';
          g.fillRect(cx + i * 11, y - 26, 11, b + 60);
        }
      }
    }
    const pic = (x: number, y: number, a: number, b: number, c: string) => {
      g.fillStyle = 'rgba(0,0,0,0.35)';
      g.fillRect(x + 8, y + 10, a, b);
      moul(x, y, a, b, '#c49a4a');
      g.fillStyle = c;
      g.fillRect(x + 14, y + 14, a - 28, b - 28);
      g.fillStyle = '#d9b48f';
      g.beginPath();
      g.ellipse(x + a / 2, y + b * 0.42, a * 0.14, b * 0.15, 0, 0, 7);
      g.fill();
      g.fillStyle = '#20180f';
      g.beginPath();
      g.ellipse(x + a / 2, y + b * 0.8, a * 0.3, b * 0.2, 0, Math.PI, 0);
      g.fill();
    };
    pic(W * 0.1, H * 0.22, W * 0.16, H * 0.26, '#3a2c20');
    if (kind === 'window') pic(W * 0.79, H * 0.22, W * 0.14, H * 0.24, '#28343a');
    // Pinceladas: que se note que es tela pintada
    for (let i = 0; i < 260; i++) {
      g.fillStyle = `rgba(${i % 2 ? '255,240,210' : '0,0,0'},0.035)`;
      g.fillRect((i * 97) % W, (i * 61) % H, 60 + ((i * 13) % 120), 4);
    }
  });
}

function seat(ctx: Ctx) {
  const { kit } = ctx;
  const P = new Parts();
  const red = photo(kit, 'velvet', '#c24a55', { roughness: 0.95 });
  const gold = kit.plain('#b88c3a', 0.35, 0.9);
  const wood = kit.darkWood();
  P.add(rb(0.5, 0.13, 0.46, 0.05, 3), red, 0, 0.43, 0);
  P.add(rb(0.5, 0.56, 0.11, 0.05, 3), red, 0, 0.76, 0.24, [0.12, 0, 0]);
  P.add(rb(0.52, 0.06, 0.05, 0.02), wood, 0, 1.05, 0.275);
  P.add(bx(0.48, 0.5, 0.02), wood, 0, 0.75, 0.305, [0.12, 0, 0]);
  for (const s of [-1, 1]) {
    P.add(rb(0.05, 0.62, 0.42, 0.015), wood, s * 0.275, 0.31, 0.04);
    P.add(rb(0.07, 0.05, 0.36, 0.022, 2), red, s * 0.275, 0.64, 0.02);
    P.add(cyl(0.03, 0.03, 0.055, 14), gold, s * 0.275, 0.5, -0.16, [0, 0, Math.PI / 2]);
  }
  return P.build('butaca');
}

function fresnel(ctx: Ctx, color: string) {
  const { kit } = ctx;
  const P = new Parts();
  const black = kit.plain('#17181b', 0.5, 0.5);
  P.add(rb(0.24, 0.24, 0.26, 0.03), black, 0, 0, 0);
  P.add(cyl(0.12, 0.12, 0.08, 24), black, 0, 0, -0.16, [Math.PI / 2, 0, 0]);
  P.add(cyl(0.105, 0.105, 0.01, 24), glow(kit, color, 4), 0, 0, -0.2, [Math.PI / 2, 0, 0]);
  for (const [w, h, x, y, rx, ry] of [
    [0.22, 0.14, 0, 0.16, -0.5, 0],
    [0.22, 0.14, 0, -0.16, 0.5, 0],
    [0.14, 0.22, 0.16, 0, 0, 0.5],
    [0.14, 0.22, -0.16, 0, 0, -0.5],
  ])
    P.add(bx(w, h, 0.005), black, x, y, -0.24, [rx, ry, 0]);
  return P.build('foco');
}

export function theatre(ctx: Ctx): Place {
  const { kit, L, whole } = ctx;
  const g = new THREE.Group();
  const P = new Parts();
  const velvet = kit.mat('telon', () => {
    const m = photo(kit, 'velvet', '#ffffff').clone();
    m.color.set('#b53140');
    m.side = THREE.DoubleSide;
    m.roughness = 0.82;
    return m;
  });
  const gold = kit.plain('#c0943c', 0.34, 0.85);
  const pine = kit.textured('pl:pino', 'oak', '#d8b483', { roughness: 0.85 });
  const canvasBack = kit.fabric('#cbbd9f', 0.98);
  const FH = 2.6;

  // El decorado del tercer acto: bastidores pintados, con su grosor de madera y sus tornapuntas por detrás
  const flat = (w: number, kind: 'window' | 'door') => {
    const o = new THREE.Group();
    const t = paintedFlat(w, FH, kind);
    const face = new THREE.Mesh(new THREE.PlaneGeometry(w, FH), new THREE.MeshStandardMaterial({ map: t, roughness: 0.95 }));
    face.position.set(0, FH / 2, 0.021);
    o.add(face);
    const B = new Parts();
    B.add(bx(w, FH, 0.008), canvasBack, 0, FH / 2, 0.012);
    for (const x of [-w / 2 + 0.035, 0, w / 2 - 0.035]) B.add(bx(0.07, FH, 0.03), pine, x, FH / 2, -0.008, undefined, true);
    for (const y of [0.035, FH / 2, FH - 0.035]) B.add(bx(w, 0.07, 0.03), pine, 0, y, -0.008);
    for (const x of [-w / 4, w / 4]) {
      B.add(bx(0.05, 2.1, 0.04), pine, x, 0.98, -0.42, [0.42, 0, 0], true);
      B.add(bx(0.05, 0.04, 0.9), pine, x, 0.02, -0.45);
      B.add(rb(0.3, 0.14, 0.2, 0.06, 2), kit.fabric('#7a6a4a'), x, 0.1, -0.8);
    }
    o.add(B.build('bastidor'));
    return o;
  };
  const back = flat(3.55, 'window');
  back.position.set(0.0, 0.01, -1.76);
  g.add(back);
  const left = flat(2.3, 'door');
  left.position.set(-1.76, 0.01, -0.6);
  left.rotation.y = Math.PI / 2;
  g.add(left);

  // Muebles de atrezo
  for (const pl of L.props) {
    put(g, pl, furniture(kit, pl.p, pl.w, pl.d));
    const side = Math.abs(Math.sin(pl.rot)) > 0.5;
    shade(g, pl.x, pl.z, side ? pl.d : pl.w, side ? pl.w : pl.d, 0, 0.6);
  }
  const lights: THREE.Object3D[] = [];
  // Pata de telón a la izquierda
  const leg = new THREE.Mesh(drape(1.0, whole ? 3.9 : 2.7, 7, 0.045), velvet);
  leg.position.set(-1.72, (whole ? 3.9 : 2.7) / 2, 1.1);
  leg.rotation.y = 0.65;
  if (!whole) g.add(leg);

  if (whole) {
    const planks = photo(kit, 'oldplanks', '#d2b194', { roughness: 0.55 });
    const X = 4.4;
    const zF = 2.7;
    // Tablas alrededor de la escena (la zona del crimen ya tiene las suyas)
    P.add(bx(X - 1.8, 0.02, 1.8 + zF), planks, -(X + 1.8) / 2, 0, (zF - 1.8) / 2);
    P.add(bx(X - 1.8, 0.02, 1.8 + zF), planks, (X + 1.8) / 2, 0, (zF - 1.8) / 2);
    P.add(bx(3.6, 0.02, zF - 1.8), planks, 0, 0, (zF + 1.8) / 2);
    P.add(bx(2 * X, 0.02, 1.3), planks, 0, 0, -2.45);
    // Frente del escenario: panelado con molduras doradas y candilejas
    const wood = kit.textured('pl:frente', 'mahogany', '#c9a08a', { roughness: 0.45 });
    P.add(bx(2 * X, 1.0, 0.12), wood, 0, -0.5, zF);
    P.add(rb(2 * X, 0.07, 0.2, 0.025), gold, 0, -0.02, zF + 0.04);
    P.add(bx(2 * X, 0.05, 0.03), gold, 0, -0.9, zF + 0.07);
    for (let x = -X + 0.55; x < X - 0.3; x += 1.1) {
      P.add(rb(0.9, 0.62, 0.03, 0.01), wood, x, -0.47, zF + 0.07);
      for (const s of [-1, 1]) {
        P.add(bx(0.82, 0.016, 0.012), gold, x, -0.47 + s * 0.26, zF + 0.09);
        P.add(bx(0.016, 0.52, 0.012), gold, x + s * 0.4, -0.47, zF + 0.09);
      }
      P.add(new THREE.TorusGeometry(0.1, 0.014, 8, 24), gold, x, -0.47, zF + 0.09);
    }
    const shell = kit.plain('#b98d3a', 0.3, 0.95);
    for (let x = -2.9; x <= 2.95; x += 0.58) {
      const sc = new THREE.SphereGeometry(0.12, 18, 10, 0, Math.PI, 0, Math.PI / 2);
      P.add(sc, shell, x, 0.01, zF - 0.14, [0, 0, 0]);
      P.add(new THREE.SphereGeometry(0.035, 12, 10), glow(kit, '#ffd18a', 3.2), x, 0.05, zF - 0.2);
    }
    // Boca del escenario: pilastra izquierda entera con su arranque de arco; la derecha, cortada
    const cream = kit.plain('#d8c7a4', 0.6);
    const col = (x: number, h: number) => {
      P.add(bx(0.5, h, 0.4), cream, x, h / 2, zF - 0.35);
      for (const s of [-1, 0, 1]) P.add(cyl(0.035, 0.035, h - 0.5, 12), gold, x + s * 0.14, h / 2 + 0.1, zF - 0.14);
      P.add(rb(0.64, 0.2, 0.54, 0.02), cream, x, 0.1, zF - 0.35);
      P.add(rb(0.66, 0.035, 0.56, 0.012), gold, x, 0.215, zF - 0.35);
      if (h > 2) {
        P.add(rb(0.6, 0.1, 0.5, 0.03), gold, x, h - 0.35, zF - 0.35);
        P.add(rb(0.72, 0.16, 0.6, 0.03), cream, x, h - 0.08, zF - 0.35);
        P.add(rb(0.78, 0.04, 0.66, 0.015), gold, x, h + 0.02, zF - 0.35);
        // Mascarón
        P.add(new THREE.SphereGeometry(0.17, 20, 14).scale(1, 1.25, 0.5), gold, x, h - 0.75, zF - 0.12);
      } else P.add(bx(0.51, 0.012, 0.41), kit.plain('#a8926c', 0.9), x, h + 0.005, zF - 0.35);
    };
    col(-X + 0.35, 4.1);
    col(X - 0.35, 0.8);
    // Telón recogido a la izquierda (entero) y su guardamalleta
    const t1 = new THREE.Mesh(drape(1.7, 4.0, 11, 0.07, 0.42), velvet);
    t1.position.set(-X + 1.45, 2.02, zF - 0.45);
    g.add(t1);
    const cord = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.035, 10, 30, Math.PI * 1.1), gold);
    cord.position.set(-X + 1.1, 1.75, zF - 0.42);
    cord.rotation.set(1.35, 0, 0.1);
    g.add(cord);
    const tas = new THREE.Mesh(lathe([[0, 0], [0.07, 0], [0.05, 0.2], [0.065, 0.24], [0.03, 0.3], [0, 0.32]], 18), gold);
    tas.position.set(-X + 1.45, 1.35, zF - 0.32);
    g.add(tas);
    for (let i = 0; i < 3; i++) {
      const sw = 1.35;
      const v = new THREE.PlaneGeometry(sw, 0.85, 40, 16);
      const p = v.attributes.position;
      for (let k = 0; k < p.count; k++) {
        const u = p.getX(k) / sw + 0.5;
        const w = p.getY(k) / 0.85 + 0.5;
        const sag = 4 * u * (1 - u);
        p.setY(k, 0.42 - (1 - w) * (0.28 + 0.62 * sag));
        p.setZ(k, Math.sin((1 - w) * 22) * 0.028 * sag + 0.1 * sag * (1 - w));
      }
      v.computeVertexNormals();
      const m = new THREE.Mesh(v, velvet);
      m.position.set(-X + 1.25 + i * 1.3, 3.72, zF - 0.38);
      g.add(m);
      P.add(rb(1.32, 0.06, 0.06, 0.02), gold, -X + 1.25 + i * 1.3, 4.13, zF - 0.38);
    }
    // Patas negras y telón de fondo
    const black = kit.mat('negro', () => {
      return new THREE.MeshStandardMaterial({ color: '#20222c', roughness: 0.95, side: THREE.DoubleSide });
    });
    const bk = new THREE.Mesh(drape(2 * X, 4.2, 30, 0.05), black);
    bk.position.set(0, 2.1, -3.05);
    g.add(bk);
    for (const z of [-1.9, 0.2]) {
      const m = new THREE.Mesh(drape(1.15, 4.1, 8, 0.05), black);
      m.position.set(-X + 0.65, 2.05, z);
      m.rotation.y = 0.12;
      g.add(m);
    }
    // Varas con focos, colgadas de cables
    const steel = kit.plain('#5a5e65', 0.4, 0.9);
    for (const [z, col2] of [[0.3, '#ffdca8'], [-1.6, '#9fc0ff']] as const) {
      P.add(cyl(0.024, 0.024, 6.6, 12), steel, -0.8, 3.75, z, [0, 0, Math.PI / 2]);
      for (const x of [-3.8, -1.6, 0.4, 2.2]) P.add(cyl(0.004, 0.004, 1.0, 5), steel, x, 4.25, z);
      for (const x of [-2.9, -1.5, -0.1, 1.3]) {
        const f = fresnel(ctx, col2);
        f.position.set(x, 3.5, z);
        f.lookAt(new THREE.Vector3(x * 1.9 - 0, 7.2, z * 2 + (z > 0 ? 3.2 : -1)));
        g.add(f);
        P.add(cyl(0.012, 0.012, 0.22, 8), steel, x, 3.65, z);
      }
    }
    // Hombros: cuerdas y contrapesos a la izquierda
    for (let i = 0; i < 7; i++) {
      P.add(cyl(0.011, 0.011, 4.0, 6), kit.fabric('#c9b183'), -X + 0.12, 2.0, -1.5 + i * 0.16);
      P.add(rb(0.12, 0.05, 0.1, 0.02), kit.plain('#8a1f28', 0.5), -X + 0.13, 1.05, -1.5 + i * 0.16);
    }
    P.add(rb(0.1, 0.12, 1.3, 0.02), pine, -X + 0.1, 0.95, -1.02);
    // Cajones de gira a la derecha
    const fl = kit.plain('#1d1f24', 0.6);
    for (const [x, y, z, w, h, d] of [[3.5, 0.34, -1.7, 1.1, 0.66, 0.6], [3.35, 0.93, -1.7, 0.7, 0.48, 0.55], [3.7, 0.3, -0.7, 0.6, 0.58, 0.6]]) {
      P.add(rb(w, h, d, 0.01), fl, x, y, z);
      for (const s of [-1, 1]) for (const t of [-1, 1]) {
        P.add(bx(0.03, h + 0.006, 0.03), steel, x + (s * w) / 2, y, z + (t * d) / 2);
        P.add(bx(w, 0.03, 0.03), steel, x, y + (s * h) / 2, z + (t * d) / 2);
      }
    }
    // Patio de butacas
    const y0 = -1.0;
    P.add(bx(2 * X, 0.02, 4.0), kit.textured('pl:patio', 'carpet', '#7a2a34', { roughness: 0.98 }), 0, y0 - 0.01, zF + 2.05);
    P.add(bx(2 * X, 0.2, 7.2), kit.plain('#1a1210', 0.9), 0, y0 - 0.12, 0.6);
    const s = seat(ctx);
    for (let r = 0; r < 4; r++)
      for (let i = 0; i < 12; i++) {
        if (i === 5 || i === 6) continue;
        const x = -3.55 + i * 0.6 + (i > 5 ? 0.5 : 0);
        const o = s.clone();
        o.position.set(x, y0, zF + 0.95 + r * 0.9 + Math.abs(x) * 0.04);
        o.rotation.y = x * 0.03;
        g.add(o);
      }
    // Haces de luz
    for (const [x, z, tx, tz, c] of [[-1.5, 0.3, -0.7, -0.2, '#ffdca8'], [1.3, 0.3, 0.5, -0.2, '#ffdca8']] as const) {
      const a = new THREE.Vector3(x, 3.45, z);
      const b = new THREE.Vector3(tx, 0, tz);
      const len = a.distanceTo(b);
      const cone = new THREE.ConeGeometry(1.0, len, 40, 1, true);
      cone.translate(0, -len / 2, 0);
      const m = new THREE.Mesh(
        cone,
        new THREE.ShaderMaterial({
          transparent: true,
          depthWrite: false,
          side: THREE.DoubleSide,
          blending: THREE.AdditiveBlending,
          uniforms: { c: { value: new THREE.Color(c) }, h: { value: len } },
          vertexShader: 'varying float y; varying vec3 n; varying vec3 v; void main(){ y=-position.y; n=normalize(normalMatrix*normal); vec4 p=modelViewMatrix*vec4(position,1.); v=normalize(-p.xyz); gl_Position=projectionMatrix*p; }',
          fragmentShader: 'varying float y; varying vec3 n; varying vec3 v; uniform vec3 c; uniform float h; void main(){ float f=pow(abs(dot(n,v)),2.2); float k=1.-y/h; gl_FragColor=vec4(c, f*0.3*k); }',
        }),
      );
      m.position.copy(a);
      m.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), b.clone().sub(a).normalize());
      m.userData.noShadow = true;
      g.add(m);
    }
    lights.push(...spot('#ffcf9a', 150, [2.5, 5.5, 9], [-0.2, -0.8, 3.6], 42, 0.9, false));
    lights.push(...spot('#86a4ff', 40, [2.5, 4.4, -2.7], [-0.5, 0, 0.4], 40, 0.8));
  }
  lights.push(...spot('#ffe2b8', 70, [-1.2, 4.4, 1.7], [-0.1, 0.2, -0.5], 38, 0.6));
  lights.push(...spot('#ffd9a4', 44, [2.6, 4.4, 1.8], [0.1, 0.2, -0.5], 36, 0.7));
  g.add(P.build('escenario'));
  return { g, lights, env: whole ? 0.26 : 0.3, bg: '#08070b' };
}
