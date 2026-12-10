// Rastro de luminol: un barrido (alguien limpió) y gotas alrededor que brillan en azul. Lo usan la lente RA y el
// visor de la maqueta (fase 37D) cuando se enciende la luz UV. Plano en xy (la normal es +z).
import * as THREE from 'three';
import { rng } from '../game/rng';
import { canvasTex } from './furniture';

/** `size`: lado del plano, en metros. Empieza apagado (opacidad 0): quien lo usa lo enciende con el haz. */
export function luminol(seed: number, size = 0.6): THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial> {
  const r = rng(seed ^ 0x1a11);
  const tex = canvasTex(
    256,
    256,
    (g) => {
      g.filter = 'blur(3px)';
      g.fillStyle = '#fff';
      g.globalAlpha = 0.75;
      g.beginPath();
      g.ellipse(128, 128, 70 + r.next() * 30, 26 + r.next() * 12, r.next() * 3, 0, Math.PI * 2);
      g.fill();
      for (let i = 0; i < 14; i++) {
        g.globalAlpha = 0.5 + r.next() * 0.5;
        const a = r.next() * Math.PI * 2;
        const d = 40 + r.next() * 70;
        g.beginPath();
        g.arc(128 + Math.cos(a) * d, 128 + Math.sin(a) * d, 3 + r.next() * 9, 0, Math.PI * 2);
        g.fill();
      }
    },
    false,
  );
  const mat = new THREE.MeshBasicMaterial({ map: tex, color: '#4fb8ff', transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(size, size), mat);
  m.position.z = 0.004;
  return m;
}
