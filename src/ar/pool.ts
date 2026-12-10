// El charco de sangre junto al cuerpo (fase 37B), en la maqueta, la escena a tamaño real y la lente RA.
import * as THREE from 'three';
import { rng } from '../game/rng';
import { bodyPoint } from '../game/roomLayout';
import type { Bleed } from './era';

/** Dónde está el cuerpo y hacia dónde mira (m, coordenadas de la habitación). */
type Placement = Parameters<typeof bodyPoint>[0];

export interface Pool {
  x: number;
  z: number;
  /** Contorno en el suelo (m, coordenadas de la habitación). */
  pts: [number, number][];
}

/** Charco donde sangró (cabeza o costado), de borde irregular. Nada si el método no sangra. */
export function poolOf(body: Placement, bleed: Bleed, seed: number): Pool | null {
  if (!bleed) return null;
  const r = rng((seed * 40503) ^ 0x5a11);
  const side = r.bool() ? 1 : -1;
  const [lx, lz, rx, rz] = bleed === 'head' ? [-0.6, 0.06 * side, 0.27, 0.21] : [-0.12, 0.21 * side, 0.36, 0.24];
  const c = bodyPoint(body, lx, lz);
  const ph = [r.next() * 6.3, r.next() * 6.3, r.next() * 6.3];
  const pts: [number, number][] = [];
  for (let i = 0; i < 48; i++) {
    const a = (i / 48) * Math.PI * 2;
    const k = 1 + 0.13 * Math.sin(3 * a + ph[0]) + 0.08 * Math.sin(5 * a + ph[1]) + 0.05 * Math.sin(9 * a + ph[2]);
    const p = bodyPoint(body, lx + Math.cos(a) * rx * k, lz + Math.sin(a) * rz * k);
    pts.push([p.x, p.z]);
  }
  return { x: c.x, z: c.z, pts };
}

/** La sangre húmeda brilla: una lámina fina sobre el suelo, con el mismo contorno. */
export function poolMesh(pool: Pool) {
  const shape = new THREE.Shape(pool.pts.map(([x, z]) => new THREE.Vector2(x, -z)));
  const geo = new THREE.ShapeGeometry(shape, 1);
  geo.rotateX(-Math.PI / 2);
  const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: '#330306', roughness: 0.5, metalness: 0 }));
  m.name = 'charco';
  m.position.y = 0.0125;
  return m;
}
