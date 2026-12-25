// La puerta precintada (fase 59), vista de frente y a oscuras: la del compartimento del tren, la estanca del barco, la
// doble del museo, el ascensor… o, si el crimen fue al aire libre, la carpa de la científica. Cruzada por la cinta
// policial y con el precinto numerado: el número solo se lee a la luz de la linterna. Al cortarlo, se abre.
import * as THREE from 'three';
import type { PlaceId, PlaceRef } from '../../game/places';
import { rng } from '../../game/rng';
import type { DioramaSpec, Lang } from '../../game/types';
import type { Era } from '../era';
import { Kit, Parts, brushedSteel, bx, canvasTex, cyl, mix, rb } from '../furniture';
import type { TexImages } from '../textures';

export type DoorStyle = 'wood' | 'double' | 'train' | 'hatch' | 'steel' | 'plank' | 'lift' | 'tent';

const BY_PLACE: Record<PlaceId, DoorStyle> = {
  train: 'train',
  cellar: 'plank',
  theatre: 'double',
  study: 'double',
  lodge: 'plank',
  museum: 'double',
  works: 'steel',
  plant: 'steel',
  salon: 'double',
  set: 'steel',
  deck: 'hatch',
  terrace: 'double',
  plaza: 'tent',
  shore: 'tent',
};
/** Los que no van con los de su lugar. */
const BY_V: Record<string, DoorStyle> = { lantern: 'hatch', boathouse: 'plank', tent: 'tent', cave: 'plank', nativity: 'plank', cold: 'steel', sluice: 'steel', florist: 'wood', lamps: 'plank', refuge: 'plank', hotel: 'wood' };

export function doorStyle(spec: Pick<DioramaSpec, 'kind'>, place: PlaceRef | undefined, era: Era): DoorStyle {
  if (spec.kind === 'elevator') return 'lift';
  if (place) return BY_V[place.v] ?? BY_PLACE[place.id];
  return era === 'rustic' ? 'plank' : 'wood';
}

const mat = (color: string, o: THREE.MeshStandardMaterialParameters) => new THREE.MeshStandardMaterial({ ...o, color: o.map ? '#ffffff' : color });

const WORDS: Record<Lang, [string, string, string]> = {
  es: ['POLICÍA · NO PASAR', 'PRECINTO JUDICIAL', 'Nº'],
  en: ['POLICE · DO NOT CROSS', 'EVIDENCE SEAL', 'No.'],
  fr: ['POLICE · ZONE INTERDITE', 'SCELLÉ JUDICIAIRE', 'Nº'],
  pt: ['POLÍCIA · NÃO PASSAR', 'SELO JUDICIAL', 'Nº'],
  it: ['POLIZIA · NON OLTREPASSARE', 'SIGILLO GIUDIZIARIO', 'Nº'],
  de: ['POLIZEI · ZUTRITT VERBOTEN', 'POLIZEISIEGEL', 'Nr.'],
};

function tapeTex(text: string) {
  return canvasTex(2048, 128, (g) => {
    g.fillStyle = '#e8bf1f';
    g.fillRect(0, 0, 2048, 128);
    g.fillStyle = '#15140f';
    for (let x = -128; x < 2176; x += 1024 / 14) {
      g.beginPath();
      g.moveTo(x, 128);
      g.lineTo(x + 18, 104);
      g.lineTo(x + 54, 104);
      g.lineTo(x + 36, 128);
      g.fill();
      g.beginPath();
      g.moveTo(x + 18, 24);
      g.lineTo(x + 36, 0);
      g.lineTo(x + 72, 0);
      g.lineTo(x + 54, 24);
      g.fill();
    }
    g.font = 'bold 62px "Bebas Neue", Impact, sans-serif';
    g.textBaseline = 'middle';
    g.textAlign = 'center';
    g.fillText(text, 512, 66);
    g.fillText(text, 1536, 66);
  });
}

/** La etiqueta del precinto: papel blanco con borde rojo, sello y el número a máquina. */
function sealTex(seal: string, w: [string, string, string]) {
  return canvasTex(1024, 420, (g) => {
    g.fillStyle = '#e9e4d6';
    g.fillRect(0, 0, 1024, 420);
    // Papel usado
    for (let i = 0; i < 900; i++) {
      const v = 150 + ((i * 37) % 90);
      g.fillStyle = `rgba(${v},${v - 14},${v - 40},.05)`;
      g.fillRect((i * 611) % 1024, (i * 353) % 420, 40 + ((i * 13) % 90), 1 + (i % 3));
    }
    g.strokeStyle = '#a3201c';
    g.lineWidth = 16;
    g.strokeRect(20, 20, 984, 380);
    g.lineWidth = 4;
    g.strokeRect(40, 40, 944, 340);
    g.fillStyle = '#a3201c';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.font = 'bold 84px "Bebas Neue", Impact, sans-serif';
    g.fillText(w[1], 512, 98);
    g.fillRect(90, 146, 844, 4);
    // El sello de tinta, por debajo del número
    g.save();
    g.translate(800, 268);
    g.rotate(-0.32);
    g.strokeStyle = 'rgba(40,58,140,.34)';
    g.lineWidth = 7;
    for (const r of [92, 74]) {
      g.beginPath();
      g.arc(0, 0, r, 0, Math.PI * 2);
      g.stroke();
    }
    g.fillStyle = 'rgba(40,58,140,.3)';
    g.font = 'bold 44px serif';
    g.fillText('★', 0, 2);
    g.restore();
    g.fillStyle = '#16140f';
    g.font = 'bold 168px "Courier Prime", "Courier New", monospace';
    g.fillText(`${w[2]} ${seal}`, 512, 262);
    // Código de barras (sin sentido: no dice el número)
    let x = 330;
    for (let i = 0; x < 690; i++) {
      const b = 2 + ((i * 7) % 4) * 2;
      g.fillRect(x, 340, b, 26);
      x += b + 4;
    }
  });
}

const plateTex = (n: string) =>
  canvasTex(256, 160, (g) => {
    const l = g.createLinearGradient(0, 0, 256, 160);
    l.addColorStop(0, '#d9c07a');
    l.addColorStop(0.5, '#a88a42');
    l.addColorStop(1, '#cdb067');
    g.fillStyle = l;
    g.fillRect(0, 0, 256, 160);
    g.strokeStyle = '#4a3a14';
    g.lineWidth = 6;
    g.strokeRect(12, 12, 232, 136);
    g.fillStyle = '#2a210c';
    g.font = 'bold 82px serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(n, 128, 84);
  });

/** Pintura vieja: desconchones y chorretones de óxido. */
function paintTex(kit: Kit, base: string, rust: number) {
  return canvasTex(1024, 1024, (g) => {
    g.fillStyle = base;
    g.fillRect(0, 0, 1024, 1024);
    for (let i = 0; i < 1400; i++) {
      const v = kit.rnd() < 0.5 ? '0,0,0' : '255,255,255';
      g.fillStyle = `rgba(${v},${kit.rnd() * 0.05})`;
      g.fillRect(kit.rnd() * 1024, kit.rnd() * 1024, 4 + kit.rnd() * 60, 1 + kit.rnd() * 5);
    }
    for (let i = 0; i < rust; i++) {
      const x = kit.rnd() * 1024;
      const y = kit.rnd() * 1024;
      const h = 30 + kit.rnd() * 190;
      const w = 3 + kit.rnd() * 9;
      const l = g.createLinearGradient(0, y, 0, y + h);
      l.addColorStop(0, 'rgba(110,52,18,.55)');
      l.addColorStop(1, 'rgba(110,52,18,0)');
      g.fillStyle = l;
      g.fillRect(x, y, w, h);
      g.fillStyle = 'rgba(70,34,14,.8)';
      g.beginPath();
      g.ellipse(x + w / 2, y, w, w * 0.7, 0, 0, 7);
      g.fill();
    }
  });
}

export interface SealedDoor {
  root: THREE.Group;
  /** Abre la puerta: 0 (precintada) a 1 (de par en par). */
  open: (t: number) => void;
  /** La foto de la escena que se ve al abrir. */
  show: (map: THREE.Texture) => void;
  /** Centro del precinto (m). */
  seal: [number, number, number];
  style: DoorStyle;
  /** Fuerza de la linterna: lo metálico y lo claro se queman antes que la madera. */
  gain: number;
}

/** Banda de cinta entre dos puntos de la puerta, algo floja y retorcida. */
function band(a: THREE.Vector3, b: THREE.Vector3, h: number, map: THREE.Texture, sag: number): THREE.Mesh {
  const n = 40;
  const geo = new THREE.PlaneGeometry(1, 1, n, 1);
  const p = geo.attributes.position;
  const uv = geo.attributes.uv;
  const len = a.distanceTo(b);
  const up = new THREE.Vector3(-(b.y - a.y), b.x - a.x, 0).normalize();
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const c = a.clone().lerp(b, t);
    c.y -= Math.sin(t * Math.PI) * sag;
    const tw = Math.sin(t * 11 + len) * 0.012;
    for (const s of [0, 1]) {
      const k = i + s * (n + 1);
      const q = c.clone().addScaledVector(up, (0.5 - s) * h);
      p.setXYZ(k, q.x, q.y, q.z + tw * (s ? 1 : -1));
      uv.setXY(k, (t * len) / (h * 16), 1 - s);
    }
  }
  geo.computeVertexNormals();
  map.wrapS = THREE.RepeatWrapping;
  const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map, roughness: 0.42, side: THREE.DoubleSide }));
  m.userData.tapeBand = true;
  return m;
}

export function buildSealedDoor(spec: DioramaSpec, o: { era: Era; place?: PlaceRef; tex: TexImages; lang: Lang }): SealedDoor {
  const kit = new Kit(o.era, spec.palette[2], o.tex, rng(spec.seed).next);
  const style = doorStyle(spec, o.place, o.era);
  const words = WORDS[o.lang];
  const root = new THREE.Group();
  root.name = 'escena';
  const shell = new Parts();
  const wide = style === 'double' ? 1.7 : style === 'lift' ? 1.2 : style === 'tent' ? 1.9 : style === 'train' ? 0.86 : 0.94;
  const H = style === 'double' ? 2.35 : style === 'lift' ? 2.12 : 2.08;
  const W = wide;
  const wallC = style === 'train' ? '#5a3626' : style === 'hatch' ? '#d9dcd8' : style === 'steel' ? '#7d8386' : style === 'plank' ? '#b8ab94' : mix(spec.palette[1], '#8b857a', 0.45);
  const wallM =
    style === 'train'
      ? kit.wood()
      : style === 'steel' || style === 'hatch'
        ? mat(wallC, { map: paintTex(kit, wallC, style === 'hatch' ? 26 : 14), roughness: 0.55, metalness: 0.15 })
        : kit.textured('door:wall', 'plaster', wallC, { roughness: 0.92 });
  const leaves: { g: THREE.Object3D; to: (t: number) => void }[] = [];
  const swing = (hinge: number, sign: 1 | -1, make: (P: Parts, w: number) => void, w: number, amount = 1.75) => {
    // La hoja, colgada de su bisagra: x va del canto de la bisagra (0) al de la cerradura (w·sign)
    const P = new Parts();
    make(P, w);
    const g = P.build('hoja');
    if (sign < 0) g.scale.x = -1;
    const h = new THREE.Group();
    h.position.x = hinge;
    h.add(g);
    root.add(h);
    leaves.push({ g: h, to: (t) => (h.rotation.y = sign * amount * t) });
  };
  const metal = kit.metal();
  const frame = (m: THREE.Material, w = 0.09, d = 0.05) => {
    shell.add(rb(w, H + w, d, 0.008), m, -W / 2 - w / 2, (H + w) / 2, d / 2);
    shell.add(rb(w, H + w, d, 0.008), m, W / 2 + w / 2, (H + w) / 2, d / 2);
    shell.add(rb(W + w * 2, w, d, 0.008), m, 0, H + w / 2, d / 2);
  };
  const lever = (P: Parts, x: number, y: number, m: THREE.Material = metal) => {
    P.add(rb(0.045, 0.2, 0.012, 0.005), m, x, y, 0.028);
    P.add(cyl(0.011, 0.011, 0.045, 12), m, x, y + 0.03, 0.05, [Math.PI / 2, 0, 0]);
    P.add(cyl(0.01, 0.012, 0.13, 12), m, x - 0.06, y + 0.03, 0.07, [0, 0, Math.PI / 2]);
    P.add(cyl(0.008, 0.008, 0.004, 12), kit.plain('#1a1712', 0.6), x, y - 0.055, 0.036, [Math.PI / 2, 0, 0]);
  };

  // La pared con su hueco, el suelo y el techo del pasillo
  const wallH = 2.9;
  const outdoors = style === 'tent';
  if (!outdoors) {
    const side = 2.6;
    for (const s of [-1, 1]) shell.add(bx(side, wallH, 0.12), wallM, s * (W / 2 + side / 2), wallH / 2, -0.06);
    shell.add(bx(W, wallH - H, 0.12), wallM, 0, H + (wallH - H) / 2, -0.06);
    for (const s of [-1, 1]) shell.add(bx(0.01, H, 0.12), style === 'steel' || style === 'hatch' ? wallM : kit.darkWood(), s * (W / 2 - 0.005), H / 2, -0.06);
    const floorM = style === 'steel' || style === 'plank' ? kit.textured('door:floor', 'tiles', '#8a857c', { roughness: 0.6 }) : style === 'hatch' ? kit.textured('door:floor', 'oak', '#8d7352', { roughness: 0.7 }) : kit.textured('door:floor', style === 'train' ? 'carpet' : 'parquet', style === 'train' ? '#6b2622' : '#9b7a56', { roughness: 0.6 });
    shell.add(bx(6.2, 0.02, 4), floorM, 0, -0.01, 1.9);
    shell.add(bx(6.2, 0.02, 4), kit.plain(mix(wallC, '#1c1a18', 0.4), 0.95), 0, wallH + 0.01, 1.9);
    if (style === 'wood' || style === 'double' || style === 'lift') {
      const skirt = style === 'lift' ? kit.plain('#3a3f45', 0.4, 0.5) : kit.darkWood();
      for (const s of [-1, 1]) {
        shell.add(rb(side, 0.13, 0.022, 0.006), skirt, s * (W / 2 + 0.1 + side / 2), 0.065, 0.011);
        if (style === 'double') {
          // Zócalo de madera con molduras
          shell.add(bx(side, 0.9, 0.016), kit.wood(), s * (W / 2 + 0.1 + side / 2), 0.55, 0.008);
          shell.add(rb(side, 0.05, 0.04, 0.012), kit.darkWood(), s * (W / 2 + 0.1 + side / 2), 1.0, 0.02);
          for (let i = 0; i < 3; i++) shell.add(rb(0.52, 0.62, 0.014, 0.01), kit.darkWood(), s * (W / 2 + 0.46 + i * 0.62), 0.56, 0.02);
        }
      }
    }
    if (style === 'plank') for (let i = 0; i < 26; i++) {
      // Sillares de piedra vista alrededor de la puerta
      const y = 0.13 + Math.floor(i / 2) * 0.24;
      const s = i % 2 ? 1 : -1;
      if (y > H + 0.2) break;
      shell.add(rb(0.24 + kit.rnd() * 0.12, 0.225, 0.07, 0.022), kit.textured('door:stone', 'plaster', '#9c9284', { roughness: 1 }), s * (W / 2 + 0.17 + kit.rnd() * 0.04), y, 0.012, [0, 0, (kit.rnd() - 0.5) * 0.02]);
    }
  }

  let sealAt: [number, number, number] = [0.02, 1.32, 0.075];
  switch (style) {
    case 'wood': {
      const modern = o.era === 'modern';
      const lm = modern ? kit.plain('#d9d4c8', 0.5) : kit.wood();
      frame(modern ? kit.plain('#efeae0', 0.5) : kit.darkWood());
      swing(-W / 2, 1, (P, w) => {
        P.add(rb(w, H, 0.045, 0.004), lm, w / 2, H / 2, 0);
        for (const [y, h] of [[0.42, 0.52], [1.02, 0.5], [1.65, 0.62]] as const) {
          P.add(rb(w - 0.24, h, 0.012, 0.005), modern ? kit.plain('#cfc9bc', 0.55) : kit.darkWood(), w / 2, y, 0.021);
          P.add(rb(w - 0.31, h - 0.07, 0.016, 0.006), lm, w / 2, y, 0.024);
        }
        lever(P, w - 0.08, 1.02);
      }, W);
      break;
    }
    case 'double': {
      frame(kit.darkWood(), 0.14, 0.08);
      shell.add(rb(W + 0.46, 0.1, 0.13, 0.02), kit.darkWood(), 0, H + 0.19, 0.06);
      for (const s of [1, -1] as const)
        swing((-s * W) / 2, s, (P, w) => {
          P.add(rb(w - 0.004, H, 0.055, 0.004), kit.wood(), w / 2, H / 2, 0);
          for (const [y, h] of [[0.46, 0.6], [1.62, 1.2]] as const) {
            P.add(rb(w - 0.2, h, 0.02, 0.008), kit.darkWood(), w / 2, y, 0.024);
            P.add(rb(w - 0.28, h - 0.08, 0.026, 0.01), kit.wood(), w / 2, y, 0.026);
          }
          P.add(cyl(0.014, 0.014, 0.34, 14), metal, w - 0.07, 1.12, 0.075);
          for (const y of [0.97, 1.27]) P.add(cyl(0.012, 0.012, 0.05, 10), metal, w - 0.07, y, 0.05, [Math.PI / 2, 0, 0]);
          P.add(rb(0.075, 0.52, 0.008, 0.003), metal, w - 0.07, 1.12, 0.03);
          P.add(rb(w - 0.06, 0.2, 0.006, 0.002), metal, w / 2, 0.12, 0.03);
        }, W / 2, 1.6);
      sealAt = [0, 1.36, 0.1];
      break;
    }
    case 'plank': {
      frame(kit.darkWood(), 0.12, 0.06);
      swing(-W / 2, 1, (P, w) => {
        const n = 6;
        for (let i = 0; i < n; i++) P.add(rb(w / n - 0.006, H, 0.045, 0.006), kit.textured('door:plank', 'walnut', ['#9a8064', '#8a7258', '#a78a6a'][i % 3], { roughness: 0.85 }), ((i + 0.5) * w) / n, H / 2, (kit.rnd() - 0.5) * 0.006, [0, 0, 0], true);
        const iron = kit.plain('#2b2a29', 0.55, 0.85);
        for (const y of [0.38, 1.72]) {
          P.add(rb(w * 0.82, 0.055, 0.012, 0.004), iron, w * 0.41, y, 0.03);
          for (let i = 0; i < 5; i++) P.add(new THREE.SphereGeometry(0.013, 10, 6), iron, 0.08 + i * w * 0.18, y, 0.038);
        }
        P.add(new THREE.TorusGeometry(0.055, 0.009, 10, 28), iron, w - 0.13, 1.0, 0.045);
        P.add(rb(0.09, 0.15, 0.012, 0.004), iron, w - 0.13, 1.06, 0.03);
      }, W);
      break;
    }
    case 'steel': {
      const c = o.place?.v === 'cold' ? '#c9ced0' : mix(spec.palette[2], '#4d5a5e', 0.7);
      const pm = mat(c, { map: paintTex(kit, c, 30), roughness: 0.48, metalness: 0.35 });
      frame(kit.plain('#3c4144', 0.5, 0.6), 0.1, 0.07);
      swing(-W / 2, 1, (P, w) => {
        P.add(rb(w, H, 0.06, 0.006), pm, w / 2, H / 2, 0);
        for (const y of [0.5, 1.6]) P.add(rb(w - 0.14, 0.7, 0.012, 0.006), pm, w / 2, y, 0.032);
        // Barra de cierre
        const bar = kit.plain('#b9bec1', 0.3, 1);
        P.add(cyl(0.017, 0.017, w - 0.16, 14), bar, w / 2, 1.02, 0.1, [0, 0, Math.PI / 2]);
        for (const x of [0.1, w - 0.1]) P.add(rb(0.06, 0.13, 0.09, 0.012), kit.plain('#2c3033', 0.5, 0.4), x, 1.02, 0.06);
        for (let i = 0; i < 12; i++) for (const x of [0.03, w - 0.03]) P.add(new THREE.SphereGeometry(0.009, 8, 5), pm, x, 0.1 + i * 0.17, 0.032);
      }, W);
      break;
    }
    case 'hatch': {
      const c = '#c7cbc6';
      const pm = mat(c, { map: paintTex(kit, c, 60), roughness: 0.5, metalness: 0.25 });
      const rim = kit.plain('#565c5e', 0.5, 0.6);
      frame(rim, 0.1, 0.09);
      swing(-W / 2, 1, (P, w) => {
        P.add(rb(w - 0.02, H - 0.02, 0.05, 0.02), pm, w / 2, H / 2, 0);
        P.add(rb(w - 0.14, H - 0.16, 0.02, 0.01), pm, w / 2, H / 2, 0.03);
        // Ojo de buey, volante y pestillos
        const brass = kit.plain('#a8893f', 0.35, 1);
        P.add(new THREE.TorusGeometry(0.15, 0.028, 14, 40), brass, w / 2, 1.74, 0.04);
        P.add(cyl(0.14, 0.14, 0.012, 32), kit.plain('#0b1116', 0.08, 0.2), w / 2, 1.74, 0.042, [Math.PI / 2, 0, 0]);
        for (let i = 0; i < 8; i++) P.add(new THREE.SphereGeometry(0.011, 8, 6), brass, w / 2 + Math.cos((i * Math.PI) / 4) * 0.15, 1.74 + Math.sin((i * Math.PI) / 4) * 0.15, 0.066);
        const red = kit.plain('#8e2a20', 0.45, 0.4);
        P.add(new THREE.TorusGeometry(0.15, 0.014, 12, 40), red, w / 2, 0.86, 0.12);
        for (let i = 0; i < 3; i++) P.add(cyl(0.009, 0.009, 0.3, 8), red, w / 2, 0.86, 0.12, [0, 0, (i * Math.PI) / 3]);
        P.add(cyl(0.022, 0.022, 0.1, 14), rim, w / 2, 0.86, 0.08, [Math.PI / 2, 0, 0]);
        for (const y of [0.35, 1.05, 1.8]) P.add(rb(0.13, 0.04, 0.05, 0.01), rim, w - 0.05, y, 0.05);
      }, W);
      sealAt = [0.02, 1.32, 0.11];
      break;
    }
    case 'train': {
      frame(kit.darkWood(), 0.07, 0.045);
      const P = new Parts();
      P.add(rb(W, H, 0.035, 0.004), kit.wood(), 0, H / 2, 0);
      P.add(rb(W - 0.2, 0.82, 0.02, 0.012), kit.darkWood(), 0, 1.5, 0.012);
      P.add(rb(W - 0.26, 0.76, 0.012, 0.01), kit.plain('#0c1015', 0.08, 0.25), 0, 1.5, 0.02);
      P.add(rb(W - 0.2, 0.66, 0.016, 0.008), kit.darkWood(), 0, 0.55, 0.012);
      P.add(rb(W - 0.27, 0.59, 0.02, 0.008), kit.wood(), 0, 0.55, 0.014);
      P.add(rb(0.035, 0.22, 0.03, 0.01), metal, W / 2 - 0.06, 1.02, 0.03);
      const g = P.build('hoja');
      root.add(g);
      leaves.push({ g, to: (t) => ((g.position.x = -W * 0.94 * t), (g.position.z = -0.02 * Math.min(1, t * 5))) });
      // Pasamanos del pasillo
      for (const s of [-1, 1]) shell.add(cyl(0.017, 0.017, 1.9, 14), metal, s * (W / 2 + 1.15), 1.0, 0.09, [0, 0, Math.PI / 2]);
      sealAt = [0.02, 1.2, 0.08];
      break;
    }
    case 'lift': {
      const steel = mat('#c4c9ce', { map: brushedSteel(kit), roughness: 0.52, metalness: 0.7 });
      frame(kit.plain('#8f959b', 0.3, 1), 0.12, 0.05);
      for (const s of [-1, 1]) {
        const g = new THREE.Mesh(rb(W / 2 - 0.004, H, 0.03, 0.003), steel);
        g.position.set((s * W) / 4, H / 2, 0);
        root.add(g);
        leaves.push({ g, to: (t) => (g.position.x = (s * W) / 4 + s * (W / 2 - 0.03) * t) });
      }
      // Botonera y el indicador del piso
      shell.add(rb(0.11, 0.24, 0.014, 0.006), kit.plain('#a9afb5', 0.3, 1), W / 2 + 0.32, 1.12, 0.007);
      for (const y of [1.16, 1.08]) shell.add(cyl(0.018, 0.018, 0.012, 20), kit.plain('#e8e3d2', 0.4), W / 2 + 0.32, y, 0.018, [Math.PI / 2, 0, 0]);
      break;
    }
    case 'tent': {
      // La carpa blanca de la científica, en plena calle: postes, lona y suelo
      const pole = kit.plain('#c2c7cb', 0.35, 1);
      const cloth = new THREE.MeshStandardMaterial({ color: '#dfe3e4', roughness: 0.82, side: THREE.DoubleSide });
      cloth.name = 'lona';
      for (const s of [-1, 1]) shell.add(cyl(0.022, 0.022, 2.35, 14), pole, s * (W / 2 + 0.03), 1.175, 0.02);
      shell.add(cyl(0.022, 0.022, W + 0.1, 14), pole, 0, 2.33, 0.02, [0, 0, Math.PI / 2]);
      const wave = (w: number, h: number, amp: number, k: number, ph: number) => {
        const geo = new THREE.PlaneGeometry(w, h, 48, 12);
        const p = geo.attributes.position;
        for (let i = 0; i < p.count; i++) {
          const y = p.getY(i) / h + 0.5;
          p.setZ(i, Math.sin(p.getX(i) * k + ph) * amp * (1.2 - y * 0.6) + Math.sin(p.getY(i) * 5 + p.getX(i) * 3 + ph) * amp * 0.35);
        }
        geo.computeVertexNormals();
        return geo;
      };
      for (const s of [-1, 1]) {
        shell.add(wave(2.2, 2.34, 0.022, 7, s), cloth, s * (W / 2 + 1.12), 1.17, 0);
        // Las dos hojas de lona de la entrada, que se recogen a los lados
        const m = new THREE.Mesh(wave(W / 2 + 0.05, 2.3, 0.02, 9, s * 2), cloth);
        m.position.set((s * W) / 4, 1.15, 0.01);
        root.add(m);
        const x0 = m.position.x;
        leaves.push({ g: m, to: (t) => ((m.scale.x = 1 - 0.8 * t), (m.scale.z = 1 + 4 * t), (m.position.x = x0 + s * (W / 4) * 0.8 * t)) });
      }
      shell.add(bx(9, 0.02, 5.6), kit.textured('door:ground', 'tiles', '#5b5a55', { roughness: 0.95 }), 0, -0.012, 2.7);
      sealAt = [0, 1.32, 0.08];
      break;
    }
  }
  root.add(shell.build('pasillo'));

  // Detrás: la oscuridad de la escena, y la rendija de luz al abrir
  const dark = new THREE.Mesh(new THREE.PlaneGeometry(W + 3, wallH + 1), new THREE.MeshBasicMaterial({ color: '#030405' }));
  dark.position.set(0, 1.3, -1.7);
  dark.userData.noShadow = true;
  root.add(dark);
  // …y la escena a la luz de la linterna, que aparece al abrirse (peek.ts)
  const inside = new THREE.Mesh(new THREE.PlaneGeometry(3.05, 3.7), new THREE.MeshBasicMaterial({ color: '#000000', transparent: true, toneMapped: false }));
  inside.position.set(0, 0.68, -1.06);
  inside.userData.noShadow = true;
  inside.visible = false;
  root.add(inside);

  // El número señuelo: la placa de la habitación, junto a la puerta
  const plate = new THREE.Mesh(new THREE.PlaneGeometry(0.21, 0.13), new THREE.MeshStandardMaterial({ map: plateTex(spec.plate), roughness: 0.35, metalness: 0.55 }));
  plate.position.set(W / 2 + (style === 'tent' ? 0.42 : style === 'double' ? 0.5 : 0.34), 1.6, style === 'tent' ? 0.07 : 0.018);
  root.add(plate);

  // La cinta, en aspa, y el precinto encima
  const bands = new THREE.Group();
  const T = tapeTex(words[0]);
  const z = sealAt[2] - 0.025;
  const x = W / 2 + 0.12;
  bands.add(band(new THREE.Vector3(-x, 1.86, z), new THREE.Vector3(x, 0.84, z + 0.006), 0.1, T, 0.03));
  bands.add(band(new THREE.Vector3(-x, 0.8, z + 0.01), new THREE.Vector3(x, 1.82, z + 0.014), 0.1, T.clone(), 0.035));
  root.add(bands);
  const sw = 0.5;
  const sealM = new THREE.MeshStandardMaterial({ map: sealTex(spec.seal, words), roughness: 0.7, side: THREE.DoubleSide });
  // En dos mitades, para que se rasgue al abrir
  const halves = [-1, 1].map((s) => {
    const g = new THREE.PlaneGeometry(sw / 2, sw * 0.41, 8, 1);
    const uv = g.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) / 2 + (s > 0 ? 0.5 : 0));
    const m = new THREE.Mesh(g, sealM);
    m.position.set((s * sw) / 4, 0, 0);
    const h = new THREE.Group();
    h.name = 'precinto';
    h.position.set(sealAt[0], sealAt[1], sealAt[2]);
    h.rotation.z = -0.035 + ((spec.seed % 7) - 3) * 0.008;
    h.add(m);
    root.add(h);
    return { h, m, s };
  });

  root.traverse((q) => {
    const m = q as THREE.Mesh;
    if (m.isMesh) m.receiveShadow = true;
  });

  const ease = (t: number) => (t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2);
  const open = (t: number) => {
    // Primero se corta el precinto y cae la cinta; después, la puerta
    const cut = Math.min(1, t / 0.32);
    const go = ease(Math.max(0, Math.min(1, (t - 0.26) / 0.74)));
    for (const { h, m, s } of halves) {
      h.position.y = sealAt[1] - cut * cut * 1.25;
      m.rotation.z = s * cut * 1.1;
      m.rotation.y = s * cut * 0.9;
      m.position.x = ((s * sw) / 4) * (1 + cut * 0.5);
      h.visible = cut < 1;
    }
    bands.position.y = -cut * cut * 1.7;
    bands.position.z = cut * 0.12;
    bands.rotation.x = cut * 0.5;
    bands.visible = cut < 1;
    for (const l of leaves) l.to(go);
    inside.material.color.setScalar(1.5 * Math.min(1, go * 1.6));
    inside.visible = !!inside.material.map && go > 0;
  };
  open(0);
  const show = (map: THREE.Texture) => {
    inside.material.map = map;
    inside.material.needsUpdate = true;
  };
  return { root, open, show, seal: sealAt, style, gain: style === 'lift' ? 0.36 : style === 'steel' || style === 'hatch' || style === 'tent' ? 0.42 : style === 'train' ? 0.58 : 0.66 };
}
