// Lo que se ve al abrir la puerta precintada (fase 59): una foto de la escena a la luz de la linterna, desde donde
// empieza el paseo. Se hace una sola vez, con su propio visor, y se pega detrás de la puerta.
import * as THREE from 'three';
import type { DioramaSpec } from '../../game/types';
import type { SceneInfo } from '../era';
import { buildRoom } from '../diorama';
import type { TexImages } from '../textures';
import { Walk } from './engine';
import { walkSetup } from './spots';

export function peekScene(spec: DioramaSpec, info: SceneInfo, tex: TexImages): THREE.Texture {
  const canvas = document.createElement('canvas');
  Object.assign(canvas.style, { width: '560px', height: '680px', position: 'fixed', left: '-9999px', top: '0' });
  document.body.append(canvas);
  let w: Walk | null = null;
  try {
    const room = buildRoom(spec, undefined, undefined, { ...info, tex });
    w = new Walk(canvas, room, () => walkSetup(room, spec, []), [], true);
    // Los marcadores no se ven todavía: nadie ha encontrado nada
    const hidden: THREE.Object3D[] = [];
    room.traverse((o) => {
      if (o.name === 'marcador' && o.visible) hidden.push(o);
    });
    for (const o of hidden) o.visible = false;
    const t = performance.now();
    for (let i = 0; i < 3; i++) {
      w.viewer.invalidate();
      w.viewer.frame(t + i * 40);
    }
    for (const o of hidden) o.visible = true;
    const out = document.createElement('canvas');
    out.width = 840;
    out.height = 1020;
    out.getContext('2d')!.drawImage(canvas, 0, 0, 840, 1020);
    const map = new THREE.CanvasTexture(out);
    map.colorSpace = THREE.SRGBColorSpace;
    return map;
  } finally {
    w?.dispose();
    w?.viewer.renderer.forceContextLoss();
    canvas.remove();
  }
}
