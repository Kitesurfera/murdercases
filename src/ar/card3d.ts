// Escena 3D que se dibuja de pie sobre una tarjeta impresa (fase 12): una peana con un aro de luz, un haz
// que sube de ella, la prueba en una insignia que flota arriba mirando siempre al móvil (se lee desde
// cualquier ángulo) y el cono amarillo numerado de la policía científica. La cámara de three.js imita la del
// móvil y el grupo se coloca con la pose de la tarjeta (ver pose.ts), así que al mover el móvil alrededor de
// la tarjeta la peana, el haz y el cono se ven desde otro lado, como si estuvieran allí.
// Desde la fase 37B la prueba es el objeto en 3D (el cuchillo, la copa, la colilla…), que gira despacio
// sobre la peana; la insignia queda para los rastros (sangre, huellas), los despistes y lo que no se ve sin UV.
import * as THREE from 'three';
import { evidenceModel, isFixture, isMark, markTile } from './evidence3d';
import { Kit } from './furniture';

export type Card3DKind = 'evidence' | 'found' | 'decoy' | 'scene' | 'other' | 'uv-hidden';

export interface Card3D {
  /** Matriz de modelo (columna a columna) o null para esconderlo. */
  setPose(matrix: number[] | null, fov: number, aspect: number): void;
  setContent(kind: Card3DKind, emoji: string, n: number, uv: boolean, label?: string): void;
  resize(w: number, h: number): void;
  dispose(): void;
}

const RING: Record<Card3DKind, number> = {
  evidence: 0xf2c230,
  found: 0x3ccf7a,
  decoy: 0x8a8f99,
  scene: 0x8a8f99,
  other: 0xe0303f,
  'uv-hidden': 0x6b4cff,
};

const SHRINK = new THREE.Matrix4().makeScale(0.75, 0.75, 0.75);

function canvasTex(size: number, draw: (g: CanvasRenderingContext2D) => void) {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  draw(c.getContext('2d')!);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Insignia: disco de papel con la prueba (emoji) en grande y un borde del color del aro. */
function badgeTexture(emoji: string, uv: boolean, rim: number) {
  return canvasTex(256, (g) => {
    g.beginPath();
    g.arc(128, 128, 120, 0, Math.PI * 2);
    const grd = g.createRadialGradient(128, 110, 20, 128, 128, 124);
    grd.addColorStop(0, uv ? '#efe9ff' : '#fbf5e4');
    grd.addColorStop(1, uv ? '#9d8cff' : '#d9caa0');
    g.fillStyle = grd;
    g.fill();
    g.lineWidth = 12;
    g.strokeStyle = `#${rim.toString(16).padStart(6, '0')}`;
    g.stroke();
    g.font = '140px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(emoji, 128, 140);
  });
}

/** Cono de la policía científica con su número. */
function tentTexture(n: number) {
  return canvasTex(128, (g) => {
    g.fillStyle = '#f2c230';
    g.fillRect(0, 0, 128, 128);
    g.fillStyle = '#111';
    g.font = 'bold 84px "Bebas Neue",Impact,sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(String(n), 64, 72);
  });
}

/** Crea la escena sobre un canvas transparente. Devuelve null si el navegador no tiene WebGL. */
export function createCard3D(canvas: HTMLCanvasElement): Card3D | null {
  let renderer: THREE.WebGLRenderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'low-power' });
  } catch {
    return null;
  }
  renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
  renderer.setClearColor(0x000000, 0);
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(60, 1, 0.01, 200);
  scene.add(new THREE.HemisphereLight(0xfff3d6, 0x2a2430, 1.6));
  const sun = new THREE.DirectionalLight(0xffffff, 1.4);
  sun.position.set(0.4, 1, 0.8);
  scene.add(sun);

  // Todo cuelga de un grupo que se mueve con la tarjeta.
  const anchor = new THREE.Group();
  anchor.matrixAutoUpdate = false;
  anchor.visible = false;
  scene.add(anchor);

  // Peana y aro de luz.
  const base = new THREE.Mesh(
    new THREE.CylinderGeometry(0.6, 0.64, 0.05, 48),
    new THREE.MeshStandardMaterial({ color: 0x15171c, roughness: 0.6, transparent: true, opacity: 0.85 }),
  );
  base.position.y = 0.025;
  anchor.add(base);
  const ringMat = new THREE.MeshBasicMaterial({ color: RING.evidence, transparent: true, opacity: 0.9 });
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.025, 12, 64), ringMat);
  ring.rotation.x = Math.PI / 2;
  ring.position.y = 0.06;
  anchor.add(ring);

  // Haz de luz que sube de la peana: da la altura y se ve en perspectiva al moverse.
  const beamMat = new THREE.MeshBasicMaterial({ color: RING.evidence, transparent: true, opacity: 0.22, side: THREE.DoubleSide, depthWrite: false });
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.5, 0.8, 40, 1, true), beamMat);
  beam.position.y = 0.45;
  anchor.add(beam);

  // La prueba, en una insignia que siempre mira a la cámara.
  const badgeMat = new THREE.SpriteMaterial({ transparent: true });
  const badge = new THREE.Sprite(badgeMat);
  badge.scale.set(0.7, 0.7, 1);
  badge.position.y = 0.9;
  anchor.add(badge);

  // Brillo morado del luminol.
  const glow = new THREE.Mesh(
    new THREE.SphereGeometry(0.48, 24, 16),
    new THREE.MeshBasicMaterial({ color: 0x7b5cff, transparent: true, opacity: 0.22, depthWrite: false }),
  );
  glow.position.y = 0.9;
  anchor.add(glow);

  // Cono numerado de la científica, delante a la izquierda.
  const tentMat = new THREE.MeshStandardMaterial({ roughness: 0.6 });
  const tent = new THREE.Mesh(new THREE.CylinderGeometry(0.0, 0.16, 0.26, 3, 1), [tentMat, tentMat, tentMat]);
  tent.position.set(-0.5, 0.18, 0.42);
  tent.rotation.y = Math.PI / 6;
  anchor.add(tent);
  const plate = new THREE.Mesh(new THREE.PlaneGeometry(0.17, 0.17), tentMat);
  plate.position.set(-0.47, 0.17, 0.5);
  plate.rotation.x = -0.35;
  anchor.add(plate);

  // El objeto de la prueba, girando sobre la peana (en lugar de la insignia).
  const kit = new Kit('modern', '#7a2630', {}, () => 0.5);
  const holder = new THREE.Group();
  holder.position.y = 0.55;
  anchor.add(holder);
  let model: THREE.Group | null = null;

  let current = '';
  let raf = 0;
  const loop = (now: number) => {
    raf = requestAnimationFrame(loop);
    if (!anchor.visible) return;
    const bob = Math.sin(now / 420) * 0.04;
    badge.position.y = glow.position.y = 0.9 + bob;
    holder.position.y = 0.55 + bob;
    holder.rotation.y = now / 1600;
    glow.scale.setScalar(1 + Math.sin(now / 300) * 0.08);
    beamMat.opacity = 0.18 + Math.sin(now / 520) * 0.05;
    renderer.render(scene, camera);
  };
  raf = requestAnimationFrame(loop);

  const api: Card3D = {
    setPose(matrix, fov, aspect) {
      if (!matrix) {
        if (anchor.visible) {
          anchor.visible = false;
          renderer.clear();
        }
        return;
      }
      if (camera.fov !== fov || camera.aspect !== aspect) {
        camera.fov = fov;
        camera.aspect = aspect;
        camera.updateProjectionMatrix();
      }
      // La peana mide algo menos que el QR, para que quepa sobre la tarjeta.
      anchor.matrix.fromArray(matrix).multiply(SHRINK);
      anchor.matrixWorldNeedsUpdate = true;
      anchor.visible = true;
    },
    setContent(kind, emoji, n, uv, label = '') {
      const key = `${kind}|${emoji}|${n}|${uv}|${label}`;
      if (key === current) return;
      current = key;
      if (model) {
        holder.remove(model);
        model.traverse((o) => (o as THREE.Mesh).geometry?.dispose());
        model = null;
      }
      const shown = (kind === 'evidence' || kind === 'found') && !uv;
      // Un rastro del suelo sale como un trozo de baldosa con la pisada o las gotas; lo que está en algo fijo
      // de la habitación (una puerta, un pestillo), con su insignia.
      const tile = shown ? markTile(kit, { emoji, label }) : null;
      const solid = !!tile || (shown && !isMark(emoji) && !isFixture(emoji));
      if (solid) {
        // A tamaño de la peana: lo largo, unas 0,8 veces el QR; un poco inclinado hacia el móvil.
        model = tile ?? evidenceModel(kit, { emoji, label }, n * 97 + 1);
        const size = model.userData.size as THREE.Vector3;
        const k = 0.8 / Math.max(size.x, size.y, size.z, 0.01);
        model.scale.setScalar(k);
        model.position.y = (-size.y * k) / 2;
        const tilt = new THREE.Group();
        tilt.rotation.x = 0.45;
        tilt.add(model);
        model = tilt as THREE.Group;
        holder.add(model);
      }
      badge.visible = !solid;
      badgeMat.map?.dispose();
      badgeMat.map = badgeTexture(emoji, uv, RING[kind]);
      badgeMat.needsUpdate = true;
      (tentMat.map as THREE.Texture | null)?.dispose();
      tentMat.map = tentTexture(n);
      tentMat.needsUpdate = true;
      ringMat.color.setHex(RING[kind]);
      beamMat.color.setHex(RING[kind]);
      glow.visible = uv && kind !== 'uv-hidden';
      // Sin nada que enseñar (despiste, otra escena, otro caso, rastro que no se ve sin UV): insignia más pequeña.
      const empty = kind === 'decoy' || kind === 'scene' || kind === 'other' || kind === 'uv-hidden';
      badge.scale.setScalar(empty ? 0.5 : 0.7);
      tent.visible = plate.visible = !empty;
    },
    resize(w, h) {
      renderer.setSize(w, h, false);
    },
    dispose() {
      cancelAnimationFrame(raf);
      renderer.dispose();
      scene.traverse((o) => {
        if (o instanceof THREE.Mesh) {
          o.geometry.dispose();
          const mats = Array.isArray(o.material) ? o.material : [o.material];
          for (const m of mats) {
            (m as THREE.MeshStandardMaterial).map?.dispose();
            m.dispose();
          }
        }
      });
      badgeMat.map?.dispose();
      badgeMat.dispose();
    },
  };
  return api;
}
