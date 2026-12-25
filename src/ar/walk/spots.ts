// De la escena 3D al paseo (fase 59): por dónde se puede andar en ella y dónde está cada prueba de la búsqueda.
import * as THREE from 'three';
import { roomLayout } from '../../game/roomLayout';
import type { DioramaSpec, SearchItem } from '../../game/types';
import { type Ground, type Pose, type Rect, type Spot, WALKER, ground, walkable } from '../../game/walk';

export interface WalkSpot extends Spot {
  /** El número de su marcador en la escena. */
  tent: number;
  uv: boolean;
  /** El objeto (los rastros y lo fijo de la habitación no tienen). */
  object: THREE.Object3D | null;
  /** El marcador numerado, escondido hasta que se encuentra. */
  marker: THREE.Object3D | null;
  /** Lo que mide el objeto (m), para saber cuánto acercarse. */
  size: number;
  /** Algo que se abre para verlo (un cajón, un armario; fase 87): de 0, cerrado, a 1. */
  open?: (t: number) => void;
  /** Hacia dónde mira el mueble y cuánto hay que agacharse (m) para verlo. */
  front?: { x: number; z: number };
  crouch?: number;
  /** Se puede volver a coger las veces que se quiera (la vitrina de la comisaría; fase 88). */
  again?: boolean;
  /** Sin destello: ya se ha visto. */
  quiet?: boolean;
  /** Colgado en la pared: se mira de frente, a esta distancia (m). */
  hung?: number;
  /** Cómo se sostiene en la mano, si no es lo de siempre: la mirada, cuánto se vuelca hacia quien mira (rad) y cuánto baja (m). */
  hold?: { pitch: number; tilt: number; drop: number };
  /** Si se está en su habitación: a través de un tabique no se alcanza. */
  within?: (p: Pose) => boolean;
}

/** Por dónde se anda, lo que hay que encontrar y, si no se deduce, por dónde se entra. */
export interface WalkSet {
  g: Ground;
  spots: WalkSpot[];
  start?: Pose;
}

export function walkSetup(room: THREE.Object3D, spec: DioramaSpec, items: readonly SearchItem[]): WalkSet {
  const rects: Rect[] = [];
  const objects = new Map<number, THREE.Object3D>();
  const markers = new Map<number, THREE.Object3D>();
  room.updateMatrixWorld(true);
  room.traverse((o) => {
    // Lo colgado del techo no estorba el paso
    if (o.userData.block && o.userData.block.h > 0.12) rects.push(o.userData.block.rect);
    if (o.userData.tent === undefined) return;
    (o.name === 'marcador' ? markers : objects).set(o.userData.tent, o);
  });
  const traces = (room.userData.traces ?? []) as { x: number; z: number; n: number }[];
  const inv = room.matrixWorld.clone().invert();
  const spots = items.map((it, i): WalkSpot => {
    const n = i + 1;
    const object = objects.get(n) ?? null;
    const marker = markers.get(n) ?? null;
    const box = object ? new THREE.Box3().setFromObject(object).applyMatrix4(inv) : null;
    const c = box?.getCenter(new THREE.Vector3());
    const tr = traces.find((t) => t.n === n);
    const at = c ?? (tr ? { x: tr.x, y: 0.02, z: tr.z } : { x: marker?.position.x ?? 0, y: 0.05, z: marker?.position.z ?? 0 });
    const s = box?.getSize(new THREE.Vector3());
    return { id: it.id, x: at.x, y: Math.max(0.02, at.y), z: at.z, tent: n, uv: !!it.uv, object, marker, size: s ? Math.max(s.x, s.z, s.y) : 0.4 };
  });
  const g = ground(roomLayout(spec), rects);
  // Alguna puede quedar rodeada por la víctima y los muebles: se examina asomándose desde algo más lejos.
  const { cells } = walkable(g);
  for (const s of spots) {
    const near = Math.min(...cells.map((c) => Math.hypot(c.x - s.x, c.z - s.z)));
    if (near > WALKER.reach - 0.4) s.reach = near + 0.45;
  }
  return { g, spots };
}
