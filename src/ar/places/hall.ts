// Fase 52: la caja común de los lugares de interior. El cuadrado de la escena (3,6 m) con sus dos paredes enteras y,
// a continuación, el resto de la estancia; las paredes de delante y de la derecha, cortadas a ras de rodilla.
import * as THREE from 'three';
import { bx, canvasTex, type Kit, Parts, rb } from '../furniture';
import { asFloor, backBusy, backWindow, casement, face, type Hole, JOIN, type LightSpec, marked, type PlaceCtx, type PlaceOut, seamless, slot, spot, wallRun } from './common';

export const ZI = -1.7;
const PLATE_Y = 1.5;

/** Azulejo vidriado liso, a matajunta (o en cuadrícula). `w`×`h` en metros. */
export function tileM(kit: Kit, color: string, w = 0.2, h = 0.1, offset = true) {
  return kit.mat(`ha:azulejo:${color}:${w}:${h}`, () => {
    const map = canvasTex(256, 256, (c) => {
      c.fillStyle = '#b9b6ac';
      c.fillRect(0, 0, 256, 256);
      for (let r = 0; r < 4; r++)
        for (let k = -1; k < 3; k++) {
          const v = 236 + ((r * 7 + ((k + 2) % 2) * 5) % 5) * 4;
          c.fillStyle = `rgb(${v},${v},${v})`;
          const x = k * 128 + (offset && r % 2 ? 64 : 0) + 2;
          c.fillRect(x, r * 64 + 2, 124, 60);
          c.fillStyle = 'rgba(255,255,255,0.7)';
          c.fillRect(x, r * 64 + 2, 124, 4);
          c.fillStyle = 'rgba(0,0,0,0.1)';
          c.fillRect(x, r * 64 + 58, 124, 4);
        }
    });
    map.wrapS = map.wrapT = THREE.RepeatWrapping;
    map.repeat.set(1, w / 2 / h);
    const m = new THREE.MeshStandardMaterial({ map, color, roughness: 0.18, metalness: 0.02 });
    m.userData.tile = w * 2;
    return m;
  });
}

export interface HallSpec {
  h?: number;
  x1?: number;
  z1?: number;
  wall: THREE.Material;
  /** Zócalo: material y alto (a ras si hay algo que medir en la pared). */
  base?: { m: THREE.Material; h: number; cap?: THREE.Material };
  /** Remate de arriba. */
  top?: THREE.Material;
  floor: THREE.Material;
  under?: string;
  cut?: THREE.Material;
  ceil?: THREE.Material;
  /** Ventana de la escena: hueco deseado, marco y cortinas. */
  win?: Hole;
  frame?: THREE.Material;
  panes?: [number, number];
  drapes?: THREE.Material;
  rod?: THREE.Material;
  /** Huecos en la pared del fondo del resto de la estancia, y el tramo que se deja sin pared. */
  holes?: Hole[];
  gap?: [number, number];
  /** Muebles del caso que aquí son altos (un espejo encima): la placa no se pone detrás. */
  tall?: readonly string[];
  view?: Partial<PlaceOut['view']>;
  env?: number;
  lamp?: LightSpec;
}

export interface Hall {
  kit: Kit;
  H: number;
  X1: number;
  Z1: number;
  /** Lo de alrededor: grupo y piezas. */
  g: THREE.Group;
  P: Parts;
  /** Las piezas de la escena (van también a la RA). */
  S: Parts;
  shell: THREE.Group;
  extra: THREE.Object3D[];
  lights: LightSpec[];
  win: Hole | null;
  px: number;
  flatL: boolean;
  flatB: boolean;
  /** Sitio libre en la pared de la izquierda para algo de ese ancho. */
  left(w: number, want?: number): number | null;
  done(o?: Partial<PlaceOut>): PlaceOut;
}

export function hall(ctx: PlaceCtx, o: HallSpec): Hall {
  const { kit, L } = ctx;
  const H = o.h ?? 2.8;
  const X1 = o.x1 ?? 5.6;
  const Z1 = o.z1 ?? 3.0;
  const win = o.win || ctx.glass ? backWindow(ctx, o.win ?? { u: 0, w: 0.9, y0: 1, h: 1 }) : null;
  const busyB = backBusy(ctx, win, PLATE_Y);
  for (const p of L.props) if (o.tall?.includes(p.p) && p.rect[2] < -1.3) busyB.push([p.x - 0.52, p.x + 0.52]);
  const px = slot(busyB, -1.68, 1.78, 0.46, L.plateX ?? 0) ?? 1.5;
  const flatB = marked(ctx, 'back');
  const flatL = marked(ctx, 'left');
  const g = new THREE.Group();
  const P = new Parts();
  const S = new Parts();
  const shell = new THREE.Group();
  shell.name = 'paredes';
  const extra: THREE.Object3D[] = [];
  const cut = o.cut ?? kit.plain('#b9a58a', 0.8);
  const run = (A: Parts, a: number, b: number, own: boolean) => {
    const holes = own ? (win ? [win] : []) : (o.holes ?? []);
    const flat = own && flatB;
    wallRun(A, holes, own ? a : a === 1.8 ? 1.796 : a, b, 0, H, o.wall, own ? -1.75 : -1.75 + JOIN, 0.1);
    if (o.base) {
      wallRun(A, holes, a, b, 0, o.base.h, o.base.m, ZI + (flat ? -0.003 : 0.008), flat ? 0.012 : 0.022);
      if (!flat && o.base.cap) wallRun(A, holes, a, b, o.base.h, o.base.h + 0.04, o.base.cap, ZI + 0.012, 0.04);
    }
    if (o.top) A.add(rb(b - a, 0.09, 0.12, 0.015), o.top, (a + b) / 2, H - 0.05, ZI + 0.04);
    A.add(bx(b - a, 0.02, 0.102), cut, (a + b) / 2, H + 0.01, -1.75);
  };
  run(S, -1.8, 1.8, true);
  if (o.gap) {
    run(P, 1.8, o.gap[0], false);
    run(P, o.gap[1], X1, false);
  } else run(P, 1.8, X1, false);
  S.add(bx(0.1, H, 3.6), o.wall, -1.75, H / 2, 0);
  if (o.base) {
    S.add(bx(flatL ? 0.012 : 0.022, o.base.h, 3.6), o.base.m, ZI + (flatL ? -0.003 : 0.008), o.base.h / 2, 0);
    if (!flatL && o.base.cap) S.add(bx(0.04, 0.04, 3.6), o.base.cap, ZI + 0.012, o.base.h + 0.02, 0);
  }
  if (o.top) S.add(rb(0.12, 0.09, 3.6, 0.015), o.top, ZI + 0.04, H - 0.05, 0);
  S.add(bx(0.102, 0.02, 3.6), cut, -1.75, H + 0.01, 0);
  if (win && !ctx.glass) extra.push(casement(ctx, win, o.frame ?? kit.wood(), { cols: o.panes?.[0], rows: o.panes?.[1], drapes: o.drapes, rod: o.rod }));

  // Suelo de alrededor, su peana y los muros cortados
  const flo = asFloor(o.floor);
  P.add(bx(X1 - 1.8, 0.012, 3.6), flo, (X1 + 1.8) / 2, 0.004, 0);
  P.add(bx(X1 + 1.8, 0.012, Z1 - 1.8), flo, (X1 - 1.8) / 2, 0.004, (Z1 + 1.8) / 2);
  P.add(bx(X1 + 1.8, 0.2, Z1 + 1.8), kit.plain(o.under ?? '#2a2622', 0.9), (X1 - 1.8) / 2, -0.102, (Z1 - 1.8) / 2);
  P.add(bx(0.1, 0.3, Z1 + 1.8), o.wall, X1 + 0.05, 0.15, (Z1 - 1.8) / 2);
  P.add(bx(0.102, 0.012, Z1 + 1.8), cut, X1 + 0.05, 0.306, (Z1 - 1.8) / 2);
  // La de la izquierda sigue entera: desde este ángulo no tapa nada
  const LZ = Z1 - 1.796;
  const LC = (Z1 + 1.796) / 2;
  P.add(bx(0.1, H, LZ), o.wall, -1.75 + JOIN, H / 2, LC);
  P.add(bx(0.102, 0.02, Z1 - 1.8), cut, -1.75, H + 0.01, (Z1 + 1.8) / 2);
  if (o.base) {
    P.add(bx(0.022, o.base.h, Z1 - 1.8), o.base.m, ZI + 0.008, o.base.h / 2, (Z1 + 1.8) / 2);
    if (o.base.cap) P.add(bx(0.04, 0.04, Z1 - 1.8), o.base.cap, ZI + 0.012, o.base.h + 0.02, (Z1 + 1.8) / 2);
  }
  if (o.top) P.add(rb(0.12, 0.09, Z1 - 1.8, 0.015), o.top, ZI + 0.04, H - 0.05, (Z1 + 1.8) / 2);

  // Las paredes que faltan y el techo: solo se ven desde dentro
  const I = new Parts();
  I.add(face(X1 + 1.8, Z1 + 1.8), o.ceil ?? kit.textured('ha:techo', 'plaster', '#cfc7b8', { roughness: 0.95 }), (X1 - 1.8) / 2, H + 0.015, (Z1 - 1.8) / 2, [Math.PI / 2, 0, 0]);
  const skins: [THREE.Material, number, number][] = [[o.wall, H, 0]];
  if (o.base) skins.push([o.base.m, o.base.h, 0.01]);
  for (const [m, h, d] of skins) {
    I.add(face(X1 + 1.8, h), m, (X1 - 1.8) / 2, h / 2, Z1 - d, [0, Math.PI, 0]);
    I.add(face(Z1 + 1.8, h), m, X1 - d, h / 2, (Z1 - 1.8) / 2, [0, -Math.PI / 2, 0]);
  }

  const lights: LightSpec[] = [];
  return {
    kit, H, X1, Z1, g, P, S, shell, extra, lights, win, px, flatL, flatB,
    left(w, want = 0.3) {
      if (flatL) return null;
      const busy = L.props.filter((p) => p.p !== 'table' && p.p !== 'desk' && p.rect[0] < -1.3).map((p) => [p.rect[2], p.rect[3]] as [number, number]);
      return slot(busy, -1.6, 1.7, w, want);
    },
    done(more = {}) {
      shell.add(S.build('estancia'));
      g.add(P.build('alrededores'));
      seamless(g, o.wall);
      return {
        shell,
        extra,
        around: g,
        inside: I.build('paredes-dentro'),
        door: { x: 0, z: 1.8, nx: 0, nz: -1, leaf: false },
        sounds: { door: [0, 1.2, Z1 - 0.2], window: win ? [win.u, win.y0 + win.h / 2, ZI] : [3.7, 1.6, ZI] },
        win: win ? { c: [win.u, win.y0 + win.h / 2, ZI], n: [0, 0, 1], w: win.w, h: win.h } : undefined,
        plate: [px, PLATE_Y],
        tape: -1.81,
        lamp: o.lamp ?? spot('#ffe6c8', 115, [1.6, 6.2, 4.6], [1.2, 0, -0.2], 46, 0.85, { shadow: true }),
        lights,
        env: o.env ?? 0.36,
        view: { theta: 33, phi: 62, r: 9.7, target: [1.3, 0.7, 0.2], fit: 3.9, ...o.view },
        bounds: [-1.85, X1 + 0.1, -0.21, -1.85, Z1],
        ...more,
      };
    },
  };
}
