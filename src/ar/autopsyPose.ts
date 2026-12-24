// Fase 53: la postura del cuerpo en la mesa de autopsias. Hay un solo cuerpo de referencia (con su esqueleto y sus
// órganos dentro, todo encajado) y aquí se convierte en el de la víctima: hombre o mujer, más o menos corpulento,
// boca arriba con las manos relajadas o boca abajo para verle la espalda. Como es una función del espacio, mueve
// igual la piel, los huesos y los órganos, y nada se sale de su sitio. Lo mismo está en tools/autopsy/pose.py, que
// deja caer los paños sobre estas posturas; tests/autopsy.test.ts compara los dos.
//
// Coordenadas: x, a lo largo del cuerpo (la cabeza, hacia +x); y, a lo ancho (la derecha de la víctima, +y); z, arriba.
export type V3 = [x: number, y: number, z: number];

export interface Joints {
  elbowL: V3;
  elbowR: V3;
  wristL: V3;
  wristR: V3;
  tibiaL: V3;
  tibiaR: V3;
  ankleL: V3;
  ankleR: V3;
}
export interface PoseSpec {
  female: boolean;
  /** Complexión, como en el retrato: de 0,92 a 1,12. */
  build: number;
  /** Boca abajo. */
  prone: boolean;
  /** Cuánto gira cada antebrazo sobre sí mismo (grados): 0, la palma arriba; unos 105, el dorso a la vista. */
  twist: [left: number, right: number];
}

/** La altura de la mesa, y la de los tacos de espuma que levantan el pecho cuando está boca abajo. */
export const TABLE = -0.045;
const FOAM = 0.045;

const FX = [-0.88, -0.45, -0.05, 0.05, 0.17, 0.3, 0.45, 0.55, 0.6, 0.645, 0.7, 0.78, 0.85];
const FW = [0.93, 0.97, 1.03, 1.03, 0.87, 0.87, 0.9, 0.9, 0.86, 0.86, 0.93, 0.95, 0.95];
const EX = [-0.2, 0.05, 0.25, 0.4, 0.5];
const EW = [0.2, 0.2, 0.185, 0.18, 0.18];
const DX = [-0.9, -0.3, 0, 0.17, 0.35, 0.5, 0.62];
const DW = [0.93, 0.96, 0.98, 0.93, 0.9, 0.9, 0.92];

export function smooth(a: number, b: number, x: number): number {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
}
function table(xs: number[], ys: number[], x: number): number {
  if (x <= xs[0]) return ys[0];
  for (let i = 1; i < xs.length; i++) if (x <= xs[i]) return ys[i - 1] + ((ys[i] - ys[i - 1]) * (x - xs[i - 1])) / (xs[i] - xs[i - 1]);
  return ys[ys.length - 1];
}

/** Cuánto de brazo es un punto (0, el tronco; 1, el brazo). */
export function armWeight(x: number, y: number): number {
  if (x <= -0.25) return 0;
  return smooth(-0.008, 0.008, Math.abs(y) - table(EX, EW, x)) * (1 - smooth(0.47, 0.53, x));
}
const reach = (x: number) => {
  const d = Math.min(1, Math.max(0, 0.5 - x));
  return (d * d) / (d + 0.12);
};

/** Del cuerpo de referencia al de la víctima, sin moverlo todavía. */
function shape(p: V3, female: boolean, build: number, out: V3): V3 {
  let [x, y, z] = p;
  if (female) {
    const a = Math.abs(y);
    const s = Math.sign(y);
    const w = table(FX, FW, x);
    const e = x > -0.22 && x < 0.52 ? table(EX, EW, x) : 9;
    const d = x > 0.62 ? 0.965 : a > e ? 0.9 : table(DX, DW, x);
    y = s * (Math.min(a, e) * w + Math.max(a - e, 0) * 0.9) * 0.965;
    z = (0.09 + (z - 0.09) * d) * 0.965 + 0.0015;
    x = x * 0.945 + 0.02;
  }
  out[0] = x;
  out[1] = y;
  out[2] = z;
  return widen(out, build);
}

/** La complexión. `out` se cambia y se devuelve. */
function widen(out: V3, build: number): V3 {
  let [x, y, z] = out;
  let k = build - 1;
  if (k < 0) k *= 0.5;
  if (k) {
    const t = smooth(-0.25, 0.05, x) * (1 - smooth(0.42, 0.56, x));
    const arm = smooth(0.17, 0.21, Math.abs(y)) * smooth(-0.25, -0.15, x) * (1 - smooth(0.4, 0.5, x));
    const belly = Math.exp(-(((x - 0.17) / 0.13) ** 2));
    const wide = Math.abs(y) < 0.25 ? 1 : 0;
    y *= 1 + k * (0.9 * t * (1 - arm) + 0.9 * belly * (1 - arm) + 0.35 * arm + 0.5 * (1 - t) * (x < 0 ? 1 : 0) + 0.45 * (x > 0.55 ? 1 : 0));
    z += Math.max(z - 0.05, 0) * k * (2.2 * belly + 0.8 * t) * (1 - arm) * wide;
  }
  out[0] = x;
  out[1] = y;
  out[2] = z;
  return out;
}

export class Pose {
  /** Lo que baja cada brazo hasta apoyarse en la mesa. */
  readonly drop: [left: number, right: number] = [0, 0];
  lift = 0;
  private readonly el: [V3, V3];
  private readonly wr: [V3, V3];

  /** `skin`: los puntos de la piel de referencia, para apoyarla en la mesa. */
  constructor(
    skin: ArrayLike<number>,
    private readonly rest: Joints,
    readonly spec: PoseSpec,
  ) {
    const f = (p: V3) => shape(p, spec.female, spec.build, [0, 0, 0]);
    this.el = [f(rest.elbowL), f(rest.elbowR)];
    this.wr = [f(rest.wristL), f(rest.wristR)];
    const p: V3 = [0, 0, 0];
    const q: V3 = [0, 0, 0];
    if (spec.prone) {
      let lo = 9;
      for (let i = 0; i < skin.length; i += 3) {
        if (Math.abs(skin[i + 1]) >= 0.16 || skin[i] <= 0.1 || skin[i] >= 0.48) continue;
        p[0] = skin[i];
        p[1] = skin[i + 1];
        p[2] = skin[i + 2];
        lo = Math.min(lo, this.at(p, q)[2]);
      }
      this.lift = TABLE + FOAM - lo;
    }
    const k: [number, number] = [9, 9];
    for (let i = 0; i < skin.length; i += 3) {
      const [x, y] = [skin[i], skin[i + 1]];
      if (x >= 0.02 || Math.abs(y) <= 0.1 || armWeight(x, y) <= 0.99) continue;
      p[0] = x;
      p[1] = y;
      p[2] = skin[i + 2];
      const s = y < 0 ? 0 : 1;
      k[s] = Math.min(k[s], (this.at(p, q)[2] - TABLE) / reach(x));
    }
    if (k[0] < 9) this.drop[0] = k[0];
    if (k[1] < 9) this.drop[1] = k[1];
  }

  /** Dónde queda un punto del cuerpo de referencia. `flesh`: la piel engorda; los huesos, no. */
  at(p: V3, out: V3 = [0, 0, 0], flesh = true): V3 {
    const [x, y] = p;
    const { female, build, prone, twist } = this.spec;
    shape(p, female, flesh ? build : 1, out);
    const aw = armWeight(x, y);
    const i = y < 0 ? 0 : 1;
    if (aw > 0 && Math.abs(y) > 0.1 && twist[i]) {
      const s = y < 0 ? -1 : 1;
      const el = this.el[i];
      const wr = this.wr[i];
      const e0 = i ? this.rest.elbowR : this.rest.elbowL;
      const w0 = i ? this.rest.wristR : this.rest.wristL;
      const a = -s * ((twist[i] * Math.PI) / 180) * smooth(-0.3, 1.05, (e0[0] - x) / (e0[0] - w0[0])) * aw;
      const f = (out[0] - el[0]) / (wr[0] - el[0]);
      const cy = el[1] + (wr[1] - el[1]) * f;
      const cz = el[2] + (wr[2] - el[2]) * f;
      const dy = out[1] - cy;
      const dz = out[2] - cz;
      out[1] = cy + dy * Math.cos(a) - dz * Math.sin(a);
      out[2] = cz + dy * Math.sin(a) + dz * Math.cos(a);
    }
    if (prone) {
      out[1] = -out[1];
      out[2] = this.lift - out[2];
    }
    out[2] -= this.drop[i] * reach(x) * aw;
    return out;
  }

  /**
   * Un paño, que cayó sobre el cuerpo de complexión media: se ensancha con el de la víctima, un poco por encima.
   * Devuelve los puntos en los ejes de three.js.
   */
  cloth(q: Float32Array, lift: number): Float32Array {
    const out = new Float32Array(q.length);
    const p: V3 = [0, 0, 0];
    const { build, prone } = this.spec;
    for (let i = 0; i < q.length; i += 3) {
      p[0] = q[i];
      p[1] = prone ? -q[i + 1] : q[i + 1];
      p[2] = prone ? lift - q[i + 2] : q[i + 2];
      widen(p, build);
      const z = prone ? this.lift - p[2] : p[2];
      out[i] = p[0];
      out[i + 1] = Math.max(z, q[i + 2]);
      out[i + 2] = prone ? p[1] : -p[1];
    }
    return out;
  }

  /** Todos los puntos y sus normales, ya en los ejes de three.js (x, arriba, hacia quien mira). */
  apply(rest: Float32Array, nor: Float32Array, flesh = true): { pos: Float32Array; nor: Float32Array } {
    const E = 2e-4;
    const pos = new Float32Array(rest.length);
    const no = new Float32Array(rest.length);
    const p: V3 = [0, 0, 0];
    const a: V3 = [0, 0, 0];
    const b: V3 = [0, 0, 0];
    const c: V3 = [0, 0, 0];
    const q: V3 = [0, 0, 0];
    for (let i = 0; i < rest.length; i += 3) {
      const [nx, ny, nz] = [nor[i], nor[i + 1], nor[i + 2]];
      // Dos tangentes cualesquiera: se mueven con el cuerpo y su producto da la normal nueva.
      let ux = 0;
      let uy = nz;
      let uz = -ny;
      if (uy * uy + uz * uz < 0.05) {
        ux = -nz;
        uy = 0;
        uz = nx;
      }
      const l = Math.hypot(ux, uy, uz) || 1;
      ux /= l;
      uy /= l;
      uz /= l;
      const [vx, vy, vz] = [ny * uz - nz * uy, nz * ux - nx * uz, nx * uy - ny * ux];
      p[0] = rest[i];
      p[1] = rest[i + 1];
      p[2] = rest[i + 2];
      this.at(p, a, flesh);
      q[0] = p[0] + ux * E;
      q[1] = p[1] + uy * E;
      q[2] = p[2] + uz * E;
      this.at(q, b, flesh);
      q[0] = p[0] + vx * E;
      q[1] = p[1] + vy * E;
      q[2] = p[2] + vz * E;
      this.at(q, c, flesh);
      const [bx, by, bz] = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
      const [cx, cy, cz] = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
      const [mx, my, mz] = [by * cz - bz * cy, bz * cx - bx * cz, bx * cy - by * cx];
      const m = Math.hypot(mx, my, mz) || 1;
      pos[i] = a[0];
      pos[i + 1] = a[2];
      pos[i + 2] = -a[1];
      no[i] = mx / m;
      no[i + 1] = mz / m;
      no[i + 2] = -my / m;
    }
    return { pos, nor: no };
  }
}
