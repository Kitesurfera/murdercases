// Realidad aumentada con cámara + giroscopio (3 grados de libertad).
// Funciona en Safari de iPhone (con permiso de movimiento) y en Chrome de Android, sin WebXR.
// Marco terrestre (W3C): x = este, y = norte, z = arriba.

export type Vec3 = [number, number, number];

export interface Basis {
  /** Derecha de la pantalla, arriba de la pantalla y dirección de la cámara trasera, en el marco terrestre. */
  r: Vec3;
  u: Vec3;
  f: Vec3;
}

const DEG = Math.PI / 180;
const dot = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const norm = (a: Vec3): Vec3 => {
  const l = Math.hypot(a[0], a[1], a[2]) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
};

/** Ejes de la pantalla a partir de alpha/beta/gamma (grados) y del ángulo de la pantalla. */
export function basisFromEuler(alpha: number, beta: number, gamma: number, screenAngle = 0): Basis {
  const [a, b, g] = [alpha * DEG, beta * DEG, gamma * DEG];
  const cA = Math.cos(a), sA = Math.sin(a);
  const cB = Math.cos(b), sB = Math.sin(b);
  const cG = Math.cos(g), sG = Math.sin(g);
  // Columnas de R = Rz(α)·Rx(β)·Ry(γ): ejes del dispositivo expresados en el marco terrestre.
  const x: Vec3 = [cA * cG - sA * sB * sG, cG * sA + cA * sB * sG, -cB * sG];
  const y: Vec3 = [-cB * sA, cA * cB, sB];
  const z: Vec3 = [cA * sG + cG * sA * sB, sA * sG - cA * cG * sB, cB * cG];
  const s = screenAngle * DEG;
  const cs = Math.cos(s), ss = Math.sin(s);
  return {
    r: [cs * x[0] - ss * y[0], cs * x[1] - ss * y[1], cs * x[2] - ss * y[2]],
    u: [ss * x[0] + cs * y[0], ss * x[1] + cs * y[1], ss * x[2] + cs * y[2]],
    f: [-z[0], -z[1], -z[2]],
  };
}

/** Dirección a partir de rumbo (grados, en sentido horario desde el norte) y elevación (grados). */
export function dirFrom(yawDeg: number, pitchDeg: number): Vec3 {
  const y = yawDeg * DEG, p = pitchDeg * DEG;
  return [Math.sin(y) * Math.cos(p), Math.cos(y) * Math.cos(p), Math.sin(p)];
}

export function headingOf(b: Basis): number {
  return Math.atan2(b.f[0], b.f[1]) / DEG;
}

/** Ángulo (grados) entre la dirección de la cámara y d. */
export function angleTo(b: Basis, d: Vec3): number {
  return Math.acos(Math.max(-1, Math.min(1, dot(b.f, d)))) / DEG;
}

/** Proyección perspectiva de una dirección sobre una pantalla w×h con campo de visión vertical vfov. */
export function project(d: Vec3, b: Basis, w: number, h: number, vfovDeg = 62) {
  const xc = dot(d, b.r);
  const yc = dot(d, b.u);
  const zc = dot(d, b.f);
  const fpx = h / 2 / Math.tan((vfovDeg / 2) * DEG);
  const front = zc > 0.08;
  const x = w / 2 + (xc / Math.max(zc, 0.08)) * fpx;
  const y = h / 2 - (yc / Math.max(zc, 0.08)) * fpx;
  const onScreen = front && x > -40 && x < w + 40 && y > -40 && y < h + 40;
  /** Dirección en pantalla hacia el objeto (para flechas en el borde). */
  const edgeAngle = Math.atan2(-yc, xc);
  return { x, y, onScreen, edgeAngle };
}

/** Suavizado exponencial de la base para quitar temblores del giroscopio. */
export function smooth(prev: Basis | null, next: Basis, k = 0.35): Basis {
  if (!prev) return next;
  const mix = (a: Vec3, c: Vec3): Vec3 => norm([a[0] + (c[0] - a[0]) * k, a[1] + (c[1] - a[1]) * k, a[2] + (c[2] - a[2]) * k]);
  return { r: mix(prev.r, next.r), u: mix(prev.u, next.u), f: mix(prev.f, next.f) };
}

export function screenAngle(): number {
  const so = (globalThis as any).screen?.orientation?.angle;
  if (typeof so === 'number') return so;
  const wo = (globalThis as any).orientation;
  return typeof wo === 'number' ? wo : 0;
}

/** ¿Merece la pena ofrecer la lente RA? (cámara, giroscopio, contexto seguro y pantalla táctil). */
export function arLensCapable(): boolean {
  if (typeof window === 'undefined') return false;
  return (
    !!navigator.mediaDevices?.getUserMedia &&
    'DeviceOrientationEvent' in window &&
    window.isSecureContext &&
    window.matchMedia?.('(pointer: coarse)').matches
  );
}

/**
 * Pide permiso de movimiento (iOS 13+). Debe llamarse directamente desde un toque del usuario,
 * antes de cualquier otra espera.
 */
export async function requestMotionPermission(): Promise<'granted' | 'denied'> {
  const DOE = (globalThis as any).DeviceOrientationEvent;
  if (DOE && typeof DOE.requestPermission === 'function') {
    try {
      return (await DOE.requestPermission()) === 'granted' ? 'granted' : 'denied';
    } catch {
      return 'denied';
    }
  }
  return 'granted';
}
