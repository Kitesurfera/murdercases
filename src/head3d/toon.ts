// Fase 50: el estilo de las caras. La cabeza realista se lleva a proporciones de videojuego: ojos grandes, nariz pequeña,
// mandíbula suave, cabeza algo mayor y cuello fino. Es una deformación del espacio, así que todo lo que cuelga de la
// cabeza (pestañas, gafas, pelo, ropa) y los gestos van detrás. Puro.

const step = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

export interface Warp {
  (V: Float32Array): Float32Array;
}

/** `k`: 0, realista; 1, el estilo del juego. */
export function toonWarp(eyeL: ArrayLike<number>, eyeR: ArrayLike<number>, female: boolean, k: number): Warp {
  const E = [0, (eyeL[1] + eyeR[1]) / 2, (eyeL[2] + eyeR[2]) / 2];
  const eyes = [eyeL, eyeR];
  const big = 0.46 * k * (female ? 1.08 : 0.9);
  const out = 0.05 * k;
  return (V) => {
    if (!k) return V;
    const P = new Float32Array(V.length);
    for (let i = 0; i < V.length; i += 3) {
      let x = V[i], y = V[i + 1], z = V[i + 2];
      const dy0 = y - E[1];
      // ojos más grandes, alrededor de cada globo (así los párpados siguen encajando)
      if (Math.abs(dy0) < 1) {
        let ax = 0, ay = 0, az = 0;
        for (const c of eyes) {
          const dx = x - c[0], dy = y - c[1], dz = z - c[2];
          const w = 1 - step(0.18, 0.74, Math.hypot(dx, dy * (dy < 0 ? 1.15 : 1), dz));
          if (!w) continue;
          ax += dx * big * w + Math.sign(c[0]) * out * w;
          ay += dy * big * w;
          az += dz * big * w * 0.9;
        }
        x += ax;
        y += ay;
        z += az;
      }
      x -= E[0];
      y -= E[1];
      z -= E[2];
      // la ceja sube y se abre, para que la mirada respire
      const bw = step(0.16, 0.34, y) * (1 - step(0.5, 0.95, y)) * step(-0.75, -0.2, z) * k;
      y += (0.05 + 0.05 * (1 - step(0.05, 0.4, Math.abs(x)))) * bw;
      // mandíbula que se afila hacia la barbilla
      const jaw = step(-0.45, -1.25, y) * (1 - step(-1.45, -1.9, y));
      x *= 1 - (female ? 0.15 : 0.05) * jaw * k;
      // cuello más fino
      const neck = step(-1.15, -1.55, y) * (1 - step(-1.95, -2.5, y)) * (1 - step(0.9, 1.5, Math.abs(x)));
      x *= 1 - (female ? 0.16 : 0.1) * neck * k;
      z = -1.15 + (z + 1.15) * (1 - 0.08 * neck * k);
      // cabeza mayor que el cuerpo
      const head = step(-1.95, -1.1, y);
      const s = 1 + 0.13 * k * head - 0.07 * k * (1 - head);
      x *= s;
      y = -1.6 + (y + 1.6) * (1 + 0.13 * k * head);
      z = -1 + (z + 1) * s;
      P[i] = x + E[0];
      P[i + 1] = y + E[1];
      P[i + 2] = z + E[2];
    }
    return P;
  };
}
