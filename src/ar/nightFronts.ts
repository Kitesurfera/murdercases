// Fase 62: las fachadas de la calle. Diez tipos que se visten con el rótulo, las luces y la época del caso. Cada una
// deja en el mismo sitio (x = 0, z = 0) el hueco de la puerta: por ahí entra la cámara y por ahí sale quien se detiene.
import * as THREE from 'three';
import { type Kit, letters, lit, litPane, paint, std, wall } from './nightKit';
import type { FrontId, StreetSpec } from './nightPlan';

export interface Front {
  /** Altura del suelo de la puerta, y fondo del rellano (m). */
  fy: number;
  land: number;
  /** El hueco de la puerta. */
  dw: number;
  dh: number;
  leaf: 'wood' | 'glass' | 'metal' | 'iron';
  /** Faroles o focos: la luz de verdad sale de ahí. */
  lamps: [x: number, y: number, z: number][];
  /** Donde no llueve (bajo un pórtico o una marquesina). */
  porch?: { x: number; z: number };
  signs: THREE.Object3D[];
  /** Fondo del interior que se ve al abrir. */
  inside: string;
}

interface Win {
  w?: number;
  h?: number;
  lit?: boolean;
  arch?: boolean;
  balcony?: boolean;
  shutters?: boolean;
}

class Builder {
  readonly trim: THREE.MeshStandardMaterial;
  readonly dark = new THREE.MeshPhysicalMaterial({ color: '#070b12', roughness: 0.08, clearcoat: 1 });
  readonly iron = std('#121417', 0.5, 0.6);
  private readonly panes: THREE.MeshBasicMaterial[];
  private someone = false;
  constructor(
    readonly k: Kit,
    readonly s: StreetSpec,
    trim: string,
  ) {
    this.trim = std(trim, 0.8);
    this.panes = [litPane(k.rnd, false), litPane(k.rnd, true)];
  }
  /** El muro con sus huecos. */
  wall(W: number, H: number, m: THREE.Material, holes: { x: number; y: number; w: number; h: number; arch?: boolean }[], top?: (s: THREE.Shape) => void) {
    const s = new THREE.Shape();
    s.moveTo(-W / 2, 0);
    s.lineTo(W / 2, 0);
    s.lineTo(W / 2, H);
    top?.(s);
    s.lineTo(-W / 2, H);
    s.closePath();
    for (const o of holes) {
      const p = new THREE.Path();
      p.moveTo(o.x - o.w / 2, o.y);
      p.lineTo(o.x + o.w / 2, o.y);
      if (o.arch) {
        p.lineTo(o.x + o.w / 2, o.y + o.h - o.w / 2);
        p.absarc(o.x, o.y + o.h - o.w / 2, o.w / 2, 0, Math.PI, false);
      } else {
        p.lineTo(o.x + o.w / 2, o.y + o.h);
        p.lineTo(o.x - o.w / 2, o.y + o.h);
      }
      p.closePath();
      s.holes.push(p);
    }
    this.k.slab(s, 0.4, m, 0);
  }
  /** Una ventana sobre el muro. La primera que se enciende lleva a alguien mirando. */
  win(x: number, y: number, o: Win = {}) {
    const { k, trim } = this;
    const { w = 1.1, h = 1.8 } = o;
    let m: THREE.Material = this.dark;
    if (o.lit) {
      m = this.panes[this.someone ? 0 : 1];
      this.someone = true;
    }
    if (o.arch) {
      const s = (r: number, hh: number) => {
        const q = new THREE.Shape();
        q.moveTo(-r, -hh / 2);
        q.lineTo(r, -hh / 2);
        q.lineTo(r, hh / 2 - r);
        q.absarc(0, hh / 2 - r, r, 0, Math.PI, false);
        q.closePath();
        return q;
      };
      const a = new THREE.ExtrudeGeometry(s(w / 2 + 0.14, h + 0.28), { depth: 0.08, bevelEnabled: false });
      k.add(a, trim, x, y, 0);
      const pane = new THREE.ShapeGeometry(s(w / 2, h), 16);
      const uv = pane.attributes.uv as THREE.BufferAttribute;
      for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / w + 0.5, uv.getY(i) / h + 0.5);
      k.add(pane, m, x, y, 0.09);
    } else {
      k.box(w + 0.26, h + 0.26, 0.1, trim, x, y, 0.03);
      k.add(new THREE.PlaneGeometry(w, h), m, x, y, 0.085);
    }
    k.box(0.05, h - (o.arch ? w * 0.1 : 0), 0.03, trim, x, y, 0.1);
    k.box(w, 0.05, 0.03, trim, x, y + h * 0.12, 0.1);
    k.box(w + 0.44, 0.1, 0.26, trim, x, y - h / 2 - 0.16, 0.1);
    if (o.shutters)
      for (const q of [-1, 1]) {
        k.box(w * 0.5, h, 0.05, this.shut, x + q * (w * 0.75 + 0.08), y, 0.08);
        for (let i = 0; i < 9; i++) k.box(w * 0.42, 0.03, 0.03, this.shut, x + q * (w * 0.75 + 0.08), y - h / 2 + ((i + 0.5) * h) / 9, 0.12, [0.5, 0, 0]);
      }
    if (o.balcony) {
      const by = y - h / 2 - 0.2;
      k.box(w + 1, 0.12, 0.72, trim, x, by, 0.36);
      k.box(w + 0.96, 0.04, 0.04, this.iron, x, by + 0.98, 0.68);
      for (let i = 0; i <= 14; i++) k.box(0.02, 0.96, 0.02, this.iron, x - (w + 0.92) / 2 + (i * (w + 0.92)) / 14, by + 0.5, 0.68);
      for (const q of [-1, 1]) k.box(0.04, 0.04, 0.66, this.iron, x + (q * (w + 0.92)) / 2, by + 0.98, 0.35);
    }
    if (this.s.snow) k.box(w + 0.42, 0.09, 0.24, this.snow, x, y - h / 2 - 0.07, 0.11);
  }
  readonly shut = std('#22382f', 0.7);
  readonly snow = std('#dfe7f2', 0.95);

  steps(n: number, W: number, land: number, m: THREE.Material) {
    for (let i = 0; i < n; i++) this.k.box(W + (n - 1 - i) * 0.7, 0.15, land + (n - 1 - i) * 0.36, m, 0, 0.075 + i * 0.15, (land + (n - 1 - i) * 0.36) / 2);
  }
  jambs(dw: number, dh: number, fy: number, m: THREE.Material = this.trim, t = 0.25) {
    this.k.box(dw + t * 2, t, 0.2, m, 0, fy + dh + t / 2, 0.06);
    for (const s of [-1, 1]) this.k.box(t, dh, 0.2, m, s * (dw / 2 + t / 2), fy + dh / 2, 0.06);
  }
  /** Farol de pared. */
  lantern(x: number, y: number, z = 0.2) {
    const { k, iron } = this;
    k.box(0.17, 0.32, 0.17, lamp(), x, y, z);
    k.add(new THREE.ConeGeometry(0.17, 0.14, 4), iron, x, y + 0.24, z, [0, Math.PI / 4, 0]);
    k.box(0.2, 0.04, 0.2, iron, x, y - 0.18, z);
    k.box(0.04, 0.04, z, iron, x, y + 0.3, z / 2);
  }
  sign(text: string | undefined, w: number, h: number, x: number, y: number, z: number, color = '#1c1812', neon = false): THREE.Object3D[] {
    if (!text) return [];
    const o = letters(text, w, h, color, neon);
    o.position.set(x, y, z);
    return [o];
  }
}
let lampM: THREE.Material | null = null;
const lamp = () => (lampM ??= lit('#ffc774', 2.4));

const yes = (k: Kit, p: number) => k.rnd() < p;

const FRONTS: Record<FrontId, (k: Kit, s: StreetSpec) => Front> = {
  /** Escalinata, columnas y frontón. */
  grand(k, s) {
    const b = new Builder(k, s, '#8d8471');
    const [fy, dw, dh] = [0.6, 1.9, 3.1];
    b.wall(28, 10.5, wall('ashlar', '#77705f', k.rnd), [{ x: 0, y: fy, w: dw, h: dh }]);
    b.steps(4, 13.6, 2.6, std('#8a8374', 0.42));
    const col = new THREE.LatheGeometry(
      [[0, 0], [0.46, 0], [0.46, 0.12], [0.41, 0.2], [0.4, 0.26], [0.345, 0.34], [0.35, 2], [0.31, 4.6], [0.31, 4.7], [0.36, 4.76], [0.44, 4.9], [0.46, 5], [0, 5]].map(([x, y]) => new THREE.Vector2(x, y)),
      30,
    );
    for (const x of [-6, -3.9, -1.8, 1.8, 3.9, 6]) {
      k.add(col, b.trim, x, fy, 2.0);
      k.box(1, 0.14, 1, b.trim, x, fy + 5.05, 2.0);
    }
    k.box(13.6, 0.9, 2.6, b.trim, 0, fy + 5.55, 1.3);
    k.box(14, 0.16, 2.9, b.trim, 0, fy + 6.05, 1.35);
    const ped = new THREE.Shape();
    ped.moveTo(-7, fy + 6.2);
    ped.lineTo(7, fy + 6.2);
    ped.lineTo(0, fy + 8.2);
    k.slab(ped, 2.4, b.trim, 2.5, 0.1);
    for (const x of [-12, -9.4, 9.4, 12]) for (const y of [2.4, 6]) b.win(x, y, { lit: yes(k, 0.14) });
    for (const x of [-4.9, -2.9, 2.9, 4.9]) b.win(x, 2.4);
    b.win(9.4, 8.9, { lit: true, h: 1.2 });
    b.jambs(dw, dh, fy);
    b.lantern(-1.45, fy + 2.35);
    b.lantern(1.45, fy + 2.35);
    return { fy, land: 2.6, dw, dh, leaf: 'wood', lamps: [[-1.45, fy + 2.35, 0.6], [1.45, fy + 2.35, 0.6]], porch: { x: 7, z: 2.7 }, signs: b.sign(s.sign, 10.5, 0.72, 0, fy + 5.55, 2.62), inside: '#ffc987' };
  },
  /** La estación: tres arcos, el reloj y la marquesina de hierro. */
  station(k, s) {
    const b = new Builder(k, s, '#a2947a');
    const [fy, dw, dh] = [0.15, 2.0, 3.0];
    b.wall(28, 8.2, wall('brick', '#74473a', k.rnd), [{ x: 0, y: fy, w: dw, h: dh }], (q) => {
      q.lineTo(4, 8.2);
      q.lineTo(4, 9.6);
      q.absarc(0, 9.6, 2.6, 0, Math.PI, false);
      q.lineTo(-4, 9.6);
      q.lineTo(-4, 8.2);
    });
    b.steps(1, 13, 3.2, std('#77736a', 0.45));
    for (const x of [-4, 4]) k.box(0.7, 9.6, 0.3, b.trim, x, 4.8, 0.08);
    k.box(28, 0.3, 0.4, b.trim, 0, 8.2, 0.1);
    for (const x of [-12.2, -9.5, -6.8, 6.8, 9.5, 12.2]) {
      b.win(x, 2.3, { arch: true, w: 1.5, h: 2.7, lit: yes(k, 0.3) });
      b.win(x, 6.3, { w: 1.1, h: 1.7, lit: yes(k, 0.16) });
    }
    for (const x of [-2.4, 0, 2.4]) b.win(x, 6.1, { arch: true, w: 1.5, h: 2.5, lit: x === 0 });
    // El reloj
    k.cyl(1.0, 1.0, 0.16, b.trim, 0, 9.5, 0.08, 40, [Math.PI / 2, 0, 0]);
    const face = paint(256, 256, (g) => {
      const r = g.createRadialGradient(128, 128, 10, 128, 128, 128);
      r.addColorStop(0, '#fff4d8');
      r.addColorStop(1, '#e9cf98');
      g.fillStyle = r;
      g.fillRect(0, 0, 256, 256);
      g.translate(128, 128);
      g.fillStyle = '#1a1510';
      for (let i = 0; i < 12; i++) {
        g.save();
        g.rotate((i * Math.PI) / 6);
        g.fillRect(-4, -112, 8, i % 3 ? 18 : 30);
        g.restore();
      }
      const m = (s.sky.min + 40) % 720;
      for (const [a, L, w] of [[(m / 720) * 2 * Math.PI, 62, 11], [((m % 60) / 60) * 2 * Math.PI, 94, 7]]) {
        g.save();
        g.rotate(a);
        g.fillRect(-w / 2, -L, w, L + 14);
        g.restore();
      }
    });
    k.add(new THREE.CircleGeometry(0.84, 40), new THREE.MeshBasicMaterial({ map: face, color: new THREE.Color(1.25, 1.2, 1.1) }), 0, 9.5, 0.18);
    // Marquesina de hierro y cristal
    const roof = new THREE.MeshPhysicalMaterial({ color: '#1b2730', roughness: 0.15, clearcoat: 1, transparent: true, opacity: 0.6 });
    k.box(12.4, 0.05, 3.2, roof, 0, 3.95, 1.6, [0.1, 0, 0]);
    k.box(12.6, 0.24, 0.07, b.iron, 0, 3.78, 3.18);
    for (let i = 0; i <= 8; i++) k.box(0.05, 0.1, 3.2, b.iron, -6.2 + i * 1.55, 3.92, 1.6, [0.1, 0, 0]);
    for (let i = 0; i < 40; i++) k.box(0.16, 0.16, 0.02, b.iron, -6.2 + i * 0.318, 3.62, 3.18, [0, 0, Math.PI / 4]);
    for (const x of [-6, -3, 3, 6]) k.cyl(0.07, 0.09, 3.7, b.iron, x, 1.98, 3.0);
    b.jambs(dw, dh, fy);
    b.lantern(-1.6, fy + 2.5);
    b.lantern(1.6, fy + 2.5);
    return { fy, land: 3.2, dw, dh, leaf: 'wood', lamps: [[-1.6, 2.6, 0.7], [1.6, 2.6, 0.7]], porch: { x: 6.3, z: 3.2 }, signs: b.sign(s.sign, 7, 0.7, 0, 4.35, 3.0, '#ffe2ad', true), inside: '#ffd59a' };
  },
  /** El teatro: marquesina con bombillas y carteles. */
  theatre(k, s) {
    const b = new Builder(k, s, '#a08a66');
    const [fy, dw, dh] = [0.3, 2.2, 2.9];
    b.wall(28, 11, wall('plaster', '#6b4038', k.rnd), [{ x: 0, y: fy, w: dw, h: dh }]);
    b.steps(2, 9, 2.0, std('#7d7466', 0.4));
    for (const x of [-7.2, -4.4, 4.4, 7.2]) k.box(0.55, 11, 0.24, b.trim, x, 5.5, 0.08);
    k.box(28, 0.5, 0.5, b.trim, 0, 10.8, 0.16);
    k.box(28, 0.24, 0.3, b.trim, 0, 5.4, 0.12);
    for (const x of [-2.6, 0, 2.6]) b.win(x, 7.8, { arch: true, w: 1.6, h: 3.4, lit: x === 0 || yes(k, 0.3) });
    for (const x of [-12.6, -10, 10, 12.6]) for (const y of [2.4, 7.4]) b.win(x, y, { lit: yes(k, 0.16) });
    // Marquesina
    const red = std('#3a0f10', 0.45);
    k.box(9.4, 0.9, 2.6, red, 0, 4.35, 1.3);
    k.box(9.5, 0.07, 2.7, b.iron, 0, 4.82, 1.32);
    k.box(9.5, 0.07, 2.7, b.iron, 0, 3.88, 1.32);
    k.box(9.2, 0.02, 2.5, lit('#ffcf8c', 0.8), 0, 3.835, 1.3);
    const bulb = new THREE.SphereGeometry(0.045, 8, 6);
    for (let i = 0; i < 44; i++) for (const y of [3.96, 4.74]) k.add(bulb, lamp(), -4.62 + i * 0.215, y, 2.64);
    // Carteles
    for (const [i, x] of [-3.3, 3.3].entries()) {
      const t = paint(256, 384, (g) => {
        g.fillStyle = ['#2d1a35', '#143040'][i];
        g.fillRect(0, 0, 256, 384);
        g.fillStyle = '#e8c36a';
        g.beginPath();
        g.arc(128, 150, 72, 0, 7);
        g.fill();
        g.fillStyle = '#0c0a10';
        g.beginPath();
        g.ellipse(128, 148, 30, 40, 0, 0, 7);
        g.fill();
        g.fillRect(84, 186, 88, 90);
        g.fillStyle = '#efe3c4';
        for (const [y, w] of [[300, 180], [326, 130], [350, 90]]) g.fillRect(128 - w / 2, y, w, 12);
      });
      k.box(1.36, 1.96, 0.08, b.trim, x, 1.9, 0.05);
      k.add(new THREE.PlaneGeometry(1.2, 1.8), std('#ffffff', 0.4, 0, { map: t, emissive: '#ffffff', emissiveMap: t, emissiveIntensity: 0.35 }), x, 1.9, 0.1);
    }
    b.jambs(dw, dh, fy);
    return { fy, land: 2.0, dw, dh, leaf: 'glass', lamps: [[-2.4, 3.5, 1.4], [2.4, 3.5, 1.4]], porch: { x: 4.8, z: 2.7 }, signs: b.sign(s.sign, 8.4, 0.6, 0, 4.35, 2.66, '#ffd98f', true), inside: '#ffb878' };
  },
  /** Piedra vieja: bodega, casa grande o iglesia, con portón de arco. */
  stone(k, s) {
    const white = s.sky.view === 'city' && !s.sign?.startsWith('BOD') && s.era === 'modern' && s.front === 'stone' && /CUEVA/.test(s.sign ?? '');
    const b = new Builder(k, s, white ? '#c9c2b2' : '#857a68');
    const [fy, dw, dh] = [0.15, 2.4, 3.3];
    b.wall(28, 6.4, wall(white ? 'plaster' : 'rubble', white ? '#a8a294' : '#5d564b', k.rnd), [{ x: 0, y: fy, w: dw, h: dh, arch: true }], (q) => {
      q.lineTo(8, 6.4);
      q.lineTo(0, 9.4);
      q.lineTo(-8, 6.4);
    });
    b.steps(1, 4.6, 1.6, std('#6d675c', 0.6));
    // Dovelas del arco y jambas
    const R = dw / 2;
    for (let i = 0; i < 11; i++) {
      const a = ((i + 0.5) * Math.PI) / 11;
      k.box(0.5, 0.36, 0.24, b.trim, Math.cos(a) * (R + 0.24), fy + dh - R + Math.sin(a) * (R + 0.24), 0.06, [0, 0, a]);
    }
    for (const q of [-1, 1]) for (let i = 0; i < 5; i++) k.box(i % 2 ? 0.44 : 0.62, 0.4, 0.24, b.trim, q * (R + 0.27), fy + 0.21 + i * 0.42, 0.06);
    // Tejado a dos aguas
    const tile = std(s.era === 'rustic' ? '#2c2f33' : '#5e3426', 0.85);
    for (const q of [-1, 1]) {
      const L = Math.hypot(8.6, 3.2);
      k.box(L, 0.22, 1.3, s.snow ? b.snow : tile, q * 4.2, 8.02, 0.2, [0, 0, -q * Math.atan2(3.2, 8.6)]);
      k.box(6, 0.22, 1.2, s.snow ? b.snow : tile, q * 11, 6.5, 0.2);
    }
    for (const x of [-11, -7.6, -4.4, 4.4, 7.6, 11]) b.win(x, 2.5, { w: 0.9, h: 1.3, shutters: !white, lit: yes(k, 0.2) });
    b.win(0, 6.3, { arch: true, w: 1.0, h: 1.7, lit: true });
    for (const x of [-4.4, 4.4]) b.win(x, 5.0, { w: 0.8, h: 1.0, lit: yes(k, 0.25) });
    // Barriles y macetas junto a la puerta
    const oak = std('#4a2e18', 0.75);
    if (s.sign?.startsWith('BOD') || s.era === 'rustic')
      for (const [x, z] of [[-3.2, 0.7], [-4.1, 0.75], [3.3, 0.7]]) {
        k.add(new THREE.LatheGeometry([[0, 0], [0.29, 0], [0.38, 0.5], [0.29, 1], [0, 1]].map(([a, c]) => new THREE.Vector2(a, c)), 20), oak, x, 0, z);
        for (const y of [0.2, 0.5, 0.8]) k.add(new THREE.TorusGeometry(y === 0.5 ? 0.385 : 0.35, 0.018, 6, 24), b.iron, x, y, z, [Math.PI / 2, 0, 0]);
      }
    b.lantern(-1.95, 2.9);
    b.lantern(1.95, 2.9);
    return { fy, land: 1.6, dw, dh, leaf: 'wood', lamps: [[-1.95, 2.9, 0.7], [1.95, 2.9, 0.7]], signs: b.sign(s.sign, 4.6, 0.5, 0, 4.35, 0.1, white ? '#2b2119' : '#e9d3a2'), inside: '#ffb765' };
  },
  /** Palacete, hotel o casino: tres plantas, balcones y toldo. */
  manor(k, s) {
    const pale = ['#8d8572', '#94765c', '#7f8482', '#8b6a5e'][s.seed % 4];
    const b = new Builder(k, s, '#b3a78f');
    const [fy, dw, dh] = [0.6, 1.8, 2.9];
    const rustic = s.era === 'rustic';
    b.wall(28, 11.2, wall(rustic ? 'rubble' : 'plaster', rustic ? '#5d564b' : pale, k.rnd), [{ x: 0, y: fy, w: dw, h: dh }]);
    b.steps(4, 4.2, 1.7, std('#8a8374', 0.42));
    for (const x of [-13, -4.2, 4.2, 13]) for (let i = 0; i < 18; i++) k.box(i % 2 ? 0.5 : 0.78, 0.6, 0.14, b.trim, x, 0.32 + i * 0.62, 0.05);
    k.box(28.4, 0.4, 0.7, b.trim, 0, 11.1, 0.2);
    for (let i = 0; i < 46; i++) k.box(0.22, 0.3, 0.34, b.trim, -13.8 + i * 0.613, 10.75, 0.16);
    k.box(28, 0.22, 0.3, b.trim, 0, 4.2, 0.1);
    for (const x of [-11, -8.6, -6.2, 6.2, 8.6, 11]) {
      b.win(x, 2.3, { h: 2.0, lit: yes(k, 0.16) });
      b.win(x, 6.2, { h: 2.1, balcony: true, lit: yes(k, 0.2), shutters: rustic });
      b.win(x, 9.2, { h: 1.4, lit: yes(k, 0.14) });
    }
    b.win(0, 6.2, { h: 2.2, w: 1.4, balcony: true, lit: true });
    for (const x of [-2.6, 2.6]) {
      b.win(x, 2.6, { h: 1.9, w: 0.9 });
      b.win(x, 6.2, { h: 2.1, lit: yes(k, 0.2) });
    }
    for (const x of [-2.6, 0, 2.6]) b.win(x, 9.2, { h: 1.4, lit: yes(k, 0.14) });
    b.jambs(dw, dh, fy, b.trim, 0.32);
    if (!rustic) {
      // Toldo de entrada
      const cloth = std(['#5a1220', '#12324a', '#1f3a2a', '#3c2a14'][(s.seed >> 3) % 4], 0.8, 0, { side: THREE.DoubleSide });
      k.box(3.4, 0.05, 2.6, cloth, 0, 4.02, 1.35, [0.16, 0, 0]);
      k.box(3.4, 0.36, 0.03, cloth, 0, 3.62, 2.62);
      for (const x of [-1.62, 1.62]) k.cyl(0.03, 0.03, 3.7, std('#c8a14a', 0.3, 0.9), x, 1.85, 2.56);
      k.box(1.7, 0.012, 3.4, std('#4d0f17', 0.95), 0, fy + 0.008, 0.9);
    }
    b.lantern(-1.6, fy + 2.3);
    b.lantern(1.6, fy + 2.3);
    return { fy, land: 1.7, dw, dh, leaf: 'wood', lamps: [[-1.6, fy + 2.3, 0.7], [1.6, fy + 2.3, 0.7]], porch: rustic ? undefined : { x: 1.7, z: 2.6 }, signs: b.sign(s.sign, 6.6, 0.56, 0, 4.72, 0.16, rustic ? '#d9c79c' : '#ffdf9e', !rustic), inside: '#ffc987' };
  },
  /** Refugio de madera con el tejado cargado de nieve. */
  chalet(k, s) {
    const b = new Builder(k, s, '#4b3320');
    const [fy, dw, dh] = [0.45, 1.3, 2.3];
    b.wall(15, 4.4, wall('timber', '#5a3b22', k.rnd), [{ x: 0, y: fy, w: dw, h: dh }], (q) => q.lineTo(0, 9.0));
    b.steps(3, 4, 1.8, std('#5d4630', 0.8));
    // Zócalo de piedra
    const base = wall('rubble', '#4f4a43', k.rnd);
    for (const q of [-1, 1]) k.box(6.6, 1.1, 0.2, base, q * 4.2, 0.55, 0.05);
    const L = Math.hypot(8.6, 5.3);
    for (const q of [-1, 1]) {
      const a = -q * Math.atan2(5.3, 8.6);
      k.box(L, 0.24, 3.4, b.trim, q * 4.25, 6.62, 0.5, [0, 0, a]);
      k.box(L + 0.1, 0.34, 3.5, s.snow || s.sky.view === 'snow' ? b.snow : std('#2c2a28', 0.9), q * 4.22, 6.9, 0.5, [0, 0, a]);
      for (let i = 0; i < 26; i++) if (s.snow) k.add(new THREE.ConeGeometry(0.03, 0.2 + k.rnd() * 0.45, 6), std('#cfe0f2', 0.15, 0, { transparent: true, opacity: 0.75 }), q * (0.5 + i * 0.31), 9.02 - (0.5 + i * 0.31) * 0.617 - 0.32, 2.15, [Math.PI, 0, 0]);
    }
    for (const x of [-4.8, -2.6, 2.6, 4.8]) b.win(x, 2.35, { w: 1.1, h: 1.2, shutters: true, lit: yes(k, 0.45) });
    b.win(0, 5.4, { w: 1.3, h: 1.3, lit: true, balcony: true });
    for (const x of [-2.2, 2.2]) b.win(x, 5.3, { w: 0.8, h: 1.0 });
    b.jambs(dw, dh, fy, b.trim, 0.18);
    // Leña apilada y esquís
    const log = std('#6b4a2c', 0.9);
    for (let r = 0; r < 5; r++) for (let i = 0; i < 9 - (r % 2); i++) k.cyl(0.1, 0.1, 0.5, log, 5.9 + (i + (r % 2) / 2) * 0.2 - 0.8, 0.12 + r * 0.175, 0.5, 9, [Math.PI / 2, 0, 0]);
    for (const [i, x] of [-1.7, -1.55].entries()) k.box(0.08, 1.8, 0.02, std(['#b3262c', '#b3262c'][i], 0.4), x, 1.2, 0.24, [-0.09, 0, 0.03]);
    b.lantern(1.05, fy + 1.9);
    return { fy, land: 1.8, dw, dh, leaf: 'wood', lamps: [[1.05, fy + 1.9, 0.7]], porch: { x: 4, z: 1.6 }, signs: b.sign(s.sign, 4.2, 0.42, 0, 3.55, 0.12, '#f0d9a4'), inside: '#ffab52' };
  },
  /** Nave: ladrillo y chapa, portón de hierro y focos. */
  works(k, s) {
    const b = new Builder(k, s, '#5c5a55');
    const [fy, dw, dh] = [0.15, 2.4, 2.9];
    b.wall(28, 5.2, wall('brick', '#5d3b31', k.rnd), [{ x: 0, y: fy, w: dw, h: dh }]);
    b.steps(1, 4, 1.6, std('#6a6862', 0.6));
    // Dientes de sierra
    const tin = wall('panel', '#59636a', k.rnd);
    for (let i = 0; i < 4; i++) {
      const x = -14 + i * 7;
      const q = new THREE.Shape();
      q.moveTo(x, 5.2);
      q.lineTo(x + 7, 5.2);
      q.lineTo(x + 7, 5.6);
      q.lineTo(x + 0.4, 8.2);
      q.lineTo(x, 8.2);
      k.slab(q, 0.4, tin, 0);
      k.box(7.1, 0.12, 0.7, b.iron, x + 3.75, 6.95, 0.1, [0, 0, -Math.atan2(2.6, 6.6)]);
    }
    k.box(28, 0.3, 0.3, b.trim, 0, 5.2, 0.1);
    for (const x of [-11.5, -8, -4.6, 4.6, 8, 11.5]) {
      // Ventanal de cuarterones
      const on = yes(k, 0.24);
      k.box(2.3, 1.9, 0.08, b.iron, x, 3.0, 0.02);
      k.add(new THREE.PlaneGeometry(2.16, 1.76), on ? lit('#e9b566', 0.75) : b.dark, x, 3.0, 0.07);
      for (let i = 1; i < 5; i++) k.box(0.03, 1.8, 0.03, b.iron, x - 1.08 + i * 0.432, 3.0, 0.09);
      for (let i = 1; i < 4; i++) k.box(2.2, 0.03, 0.03, b.iron, x, 2.12 + i * 0.44, 0.09);
    }
    k.cyl(0.6, 0.75, 9, wall('brick', '#54362d', k.rnd), 9.6, 9, -2.4, 22);
    // Bidones y palés
    const drum = std('#274a5e', 0.5, 0.3);
    for (const [x, z] of [[-3.2, 0.7], [-3.9, 0.8], [-3.5, 1.4]]) {
      k.cyl(0.29, 0.29, 0.88, drum, x, 0.44, z, 22);
      for (const y of [0.3, 0.6]) k.add(new THREE.TorusGeometry(0.295, 0.014, 6, 26), drum, x, y, z, [Math.PI / 2, 0, 0]);
    }
    const pal = std('#7b6142', 0.9);
    for (let i = 0; i < 5; i++) for (let j = 0; j < 6; j++) k.box(1.1, 0.03, 0.12, pal, 3.6, 0.1 + i * 0.15, 0.4 + j * 0.18);
    b.jambs(dw, dh, fy, b.iron, 0.16);
    for (const x of [-1.9, 1.9]) {
      k.cyl(0.05, 0.24, 0.22, b.iron, x, 3.75, 0.62, 18);
      k.cyl(0.16, 0.16, 0.03, lamp(), x, 3.64, 0.62, 16);
      k.box(0.04, 0.04, 0.6, b.iron, x, 3.86, 0.3);
    }
    return { fy, land: 1.6, dw, dh, leaf: 'metal', lamps: [[-1.9, 3.5, 0.75], [1.9, 3.5, 0.75]], signs: b.sign(s.sign, 6.4, 0.62, 0, 4.5, 0.1, '#e9e2cf'), inside: '#e8d9b8' };
  },
  /** Torre de cristal con marquesina. */
  modern(k, s) {
    const b = new Builder(k, s, '#3a4048');
    const [fy, dw, dh] = [0.15, 2.4, 2.7];
    const steel = std('#50575f', 0.35, 0.7);
    b.wall(28, 4.0, std('#3b4046', 0.35, 0.1), [{ x: 0, y: fy, w: dw, h: dh }]);
    b.steps(1, 9, 3.0, std('#6e7276', 0.35));
    // Muro cortina: cada planta con sus despachos, unos pocos encendidos
    const tw = 18;
    const on = [lit('#e9b566', 0.62), lit('#a9c3ea', 0.42)];
    for (let f = 0; f < 8; f++) {
      const y = 4.0 + f * 1.75;
      k.box(tw, 0.28, 0.5, steel, 0, y + 0.14, 0.05);
      for (let i = 0; i < 12; i++) {
        const x = -tw / 2 + ((i + 0.5) * tw) / 12;
        const m = yes(k, 0.13) ? on[k.rnd() > 0.6 ? 1 : 0] : b.dark;
        k.add(new THREE.PlaneGeometry(tw / 12 - 0.06, 1.46), m, x, y + 1.02, 0.04);
        k.box(0.05, 1.5, 0.14, steel, x - tw / 24, y + 1.02, 0.08);
      }
    }
    b.win(0, 6.77, { w: 1.4, h: 1.4, lit: true });
    k.box(tw, 0.5, 0.6, steel, 0, 18.2, 0.05);
    // Vestíbulo acristalado: el mostrador, los ascensores y las lámparas, a través del cristal
    const lobby = paint(768, 384, (g) => {
      const r = g.createLinearGradient(0, 0, 0, 384);
      r.addColorStop(0, '#c79a5c');
      r.addColorStop(0.62, '#8c6234');
      r.addColorStop(0.64, '#4a3018');
      r.addColorStop(1, '#1f140a');
      g.fillStyle = r;
      g.fillRect(0, 0, 768, 384);
      for (const x of [60, 210, 520, 670]) {
        const q = g.createRadialGradient(x + 20, 46, 2, x + 20, 60, 90);
        q.addColorStop(0, '#fff6dc');
        q.addColorStop(1, 'rgba(255,220,150,0)');
        g.fillStyle = q;
        g.fillRect(x - 80, 0, 200, 170);
      }
      g.fillStyle = 'rgba(40,26,14,.8)';
      for (const x of [300, 392]) g.fillRect(x, 92, 76, 152);
      g.fillStyle = 'rgba(214,190,150,.35)';
      for (const x of [304, 396]) for (const o of [0, 35]) g.fillRect(x + o, 98, 32, 142);
      g.fillStyle = 'rgba(28,17,9,.92)';
      g.fillRect(90, 206, 170, 84);
      g.fillStyle = 'rgba(28,44,26,.9)';
      for (const x of [560, 700]) for (let i = 0; i < 14; i++) {
        g.beginPath();
        g.ellipse(x + (k.rnd() - 0.5) * 60, 200 - k.rnd() * 90, 6, 34, (k.rnd() - 0.5) * 2, 0, 7);
        g.fill();
      }
    });
    const inside = new THREE.MeshBasicMaterial({ map: lobby, color: new THREE.Color(0.8, 0.8, 0.8) });
    for (const q of [-1, 1])
      for (let i = 0; i < 3; i++) {
        const g = new THREE.PlaneGeometry(1.9, 3.0);
        const uv = g.attributes.uv as THREE.BufferAttribute;
        const u0 = (q < 0 ? 2 - i : 3 + i) / 6;
        for (let j = 0; j < 4; j++) uv.setX(j, u0 + uv.getX(j) / 6);
        k.add(g, inside, q * (2.55 + i * 2.05), 1.75, 0.03);
        k.add(new THREE.PlaneGeometry(1.9, 3.0), new THREE.MeshPhysicalMaterial({ color: '#0a1016', roughness: 0.05, transparent: true, opacity: 0.25, clearcoat: 1 }), q * (2.55 + i * 2.05), 1.75, 0.08);
        k.box(0.07, 3.2, 0.12, steel, q * (1.55 + i * 2.05), 1.75, 0.1);
      }
    k.box(8.4, 0.22, 3.0, steel, 0, 3.6, 1.5);
    k.box(8.0, 0.02, 0.1, lit('#dfeaff', 2.2), 0, 3.48, 2.7);
    k.box(8.0, 0.02, 0.1, lit('#dfeaff', 2.2), 0, 3.48, 0.9);
    b.jambs(dw, dh, fy, steel, 0.12);
    for (const x of [-4.6, 4.6]) {
      k.box(1.5, 0.6, 0.6, std('#2a2d30', 0.5), x, 0.3, 2.4);
      for (let i = 0; i < 26; i++) k.add(new THREE.ConeGeometry(0.05, 0.5 + k.rnd() * 0.3, 5), std('#1e3a26', 0.8), x - 0.65 + k.rnd() * 1.3, 0.82, 2.15 + k.rnd() * 0.5, [k.rnd() * 0.5 - 0.25, 0, k.rnd() * 0.5 - 0.25]);
    }
    return { fy, land: 3.0, dw, dh, leaf: 'glass', lamps: [[-2, 3.3, 1.6], [2, 3.3, 1.6]], porch: { x: 4.2, z: 3.0 }, signs: b.sign(s.sign, 6.4, 0.62, 0, 4.12, 3.02, '#e6f0ff', true), inside: '#ffe6bd' };
  },
  /** Casa de vecinos con una tienda, un bar o un restaurante abajo. */
  shop(k, s) {
    const b = new Builder(k, s, '#a59a84');
    const [fy, dw, dh] = [0.15, 1.5, 2.4];
    b.wall(28, 12, wall('plaster', ['#8f6b4e', '#7d8178', '#8a5b4b', '#978a66'][s.seed % 4], k.rnd), [{ x: 0, y: fy, w: dw, h: dh }]);
    b.steps(1, 2.6, 1.0, std('#77736a', 0.5));
    // El local: madera, dos escaparates encendidos y toldo
    const wood = std(['#1d3a30', '#4a1519', '#1b2c45', '#3a2413'][(s.seed >> 2) % 4], 0.45);
    k.box(9.4, 0.8, 0.22, wood, 0, 3.35, 0.1);
    for (const q of [-1, 1]) {
      k.box(3.7, 0.6, 0.2, wood, q * 2.75, 0.3, 0.08);
      for (const x of [0.95, 4.55]) k.box(0.24, 3.2, 0.24, wood, q * x, 1.6, 0.1);
      const inside = paint(512, 384, (g) => {
        const r = g.createLinearGradient(0, 0, 0, 384);
        r.addColorStop(0, '#ffd08a');
        r.addColorStop(1, '#8a5524');
        g.fillStyle = r;
        g.fillRect(0, 0, 512, 384);
        for (let j = 0; j < 3; j++) {
          g.fillStyle = 'rgba(60,32,14,.85)';
          g.fillRect(20, 96 + j * 74, 472, 9);
          for (let i = 0; i < 22; i++) {
            const h = 20 + k.rnd() * 38;
            g.fillStyle = `hsl(${20 + k.rnd() * 90} ${30 + k.rnd() * 30}% ${16 + k.rnd() * 26}%)`;
            g.fillRect(28 + i * 21, 96 + j * 74 - h, 8 + k.rnd() * 9, h);
          }
        }
        for (const x of [130, 380]) {
          const p = g.createRadialGradient(x, 30, 2, x, 40, 70);
          p.addColorStop(0, '#fffbe8');
          p.addColorStop(1, 'rgba(255,225,160,0)');
          g.fillStyle = p;
          g.fillRect(0, 0, 512, 160);
        }
      });
      k.add(new THREE.PlaneGeometry(3.4, 2.3), new THREE.MeshBasicMaterial({ map: inside, color: new THREE.Color(0.85, 0.85, 0.85) }), q * 2.75, 1.78, 0.05);
      k.box(0.05, 2.3, 0.06, wood, q * 2.75, 1.78, 0.09);
    }
    const c = ['#7a1f26', '#1f4b3c', '#23406b', '#8a5a1c'][(s.seed >> 4) % 4];
    const stripe = paint(512, 64, (g) => {
      for (let i = 0; i < 16; i++) {
        g.fillStyle = i % 2 ? '#d8cfba' : c;
        g.fillRect(i * 32, 0, 32, 64);
      }
    });
    const cloth = std('#ffffff', 0.85, 0, { map: stripe, side: THREE.DoubleSide });
    for (const q of [-1, 1]) {
      k.add(new THREE.PlaneGeometry(3.8, 1.3), cloth, q * 2.75, 2.82, 0.72, [-1.12, 0, 0]);
      k.add(new THREE.PlaneGeometry(3.8, 0.24), cloth, q * 2.75, 2.42, 1.31);
    }
    for (const x of [-11, -8.2, -5.6, 5.6, 8.2, 11]) b.win(x, 1.9, { h: 1.7, lit: yes(k, 0.18) });
    for (const y of [5.6, 8.8]) for (const x of [-11, -8, -5, -2, 2, 5, 8, 11]) b.win(x, y, { h: 1.9, w: 1.0, balcony: y < 6 || yes(k, 0.4), lit: x === 2 && y < 6 ? true : yes(k, 0.2) });
    k.box(28.4, 0.4, 0.8, b.trim, 0, 11.9, 0.2);
    k.box(28, 0.18, 0.26, b.trim, 0, 4.0, 0.08);
    b.jambs(dw, dh, fy, wood, 0.14);
    b.lantern(-4.9, 3.0, 0.34);
    b.lantern(4.9, 3.0, 0.34);
    return { fy, land: 1.0, dw, dh, leaf: 'glass', lamps: [[-2.6, 2.1, 1.3], [2.6, 2.1, 1.3]], signs: b.sign(s.sign, 6.6, 0.56, 0, 3.37, 0.24, '#ffe2ad', true), inside: '#ffce8a' };
  },
  /** Al aire libre: la verja de entrada entre dos pilares. */
  gate(k, s) {
    const b = new Builder(k, s, '#8b8372');
    const [fy, dw, dh] = [0, 3.0, 2.9];
    const m = wall(s.era === 'rustic' || s.back === 'sea' || s.back === 'lighthouse' ? 'rubble' : 'ashlar', '#5e594e', k.rnd);
    for (const q of [-1, 1]) {
      k.box(12, 1.5, 0.5, m, q * 8.3, 0.75, -0.25);
      k.box(12.1, 0.14, 0.64, b.trim, q * 8.3, 1.56, -0.25);
      k.box(0.8, 3.5, 0.8, m, q * 1.95, 1.75, -0.25);
      k.box(1.0, 0.2, 1.0, b.trim, q * 1.95, 3.6, -0.25);
      k.add(new THREE.SphereGeometry(0.24, 20, 14), lamp(), q * 1.95, 3.98, -0.25);
      if (s.snow) k.box(12.1, 0.14, 0.62, b.snow, q * 8.3, 1.7, -0.25);
      for (let i = 0; i < 58; i++) {
        const x = q * (2.6 + i * 0.2);
        k.cyl(0.013, 0.013, 1.3, b.iron, x, 2.25, -0.25, 6);
        k.add(new THREE.ConeGeometry(0.03, 0.12, 6), b.iron, x, 2.96, -0.25);
      }
      for (const y of [1.8, 2.75]) k.box(11.8, 0.03, 0.04, b.iron, q * 8.3, y, -0.25);
    }
    // El arco del rótulo
    if (s.sign) {
      k.add(new THREE.TorusGeometry(1.98, 0.035, 8, 40, Math.PI), b.iron, 0, 3.6, -0.25);
      k.box(3.96, 0.05, 0.05, b.iron, 0, 3.7, -0.25);
      k.box(3.96, 0.05, 0.05, b.iron, 0, 4.3, -0.25);
      k.box(3.9, 0.56, 0.03, std('#14181b', 0.5, 0.3), 0, 4.0, -0.26);
    }
    return { fy, land: 0, dw, dh, leaf: 'iron', lamps: [[-1.95, 3.9, 0.4], [1.95, 3.9, 0.4]], signs: b.sign(s.sign, 3.7, 0.44, 0, 4.0, -0.22, '#f0d9a4'), inside: '#8fa6c8' };
  },
};

export const buildFront = (k: Kit, s: StreetSpec): Front => FRONTS[s.front](k, s);
