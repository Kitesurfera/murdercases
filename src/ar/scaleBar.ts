// La escala forense en L (fase 45A): dos brazos de 10 cm con milímetros y centímetros, tres círculos para ver si
// la foto está torcida y un parche gris de referencia, como las que usa la policía científica. Va tumbada en el
// suelo, junto a la prueba, y con los números hacia el fotógrafo.
import * as THREE from 'three';

/** Lo que mide la pieza entera (m): el ancho de un brazo más 10 cm de regla y un margen. */
export const SCALE_SIZE = 0.128;
/** Ancho de cada brazo (m). */
const ARM = 0.024;
const PX = 1024;

let tex: THREE.CanvasTexture | null = null;

/** La imagen de la escala: el lienzo representa SCALE_SIZE × SCALE_SIZE; lo que no es la L, transparente. */
function scaleTexture(): THREE.CanvasTexture {
  if (tex) return tex;
  const c = document.createElement('canvas');
  c.width = c.height = PX;
  const g = c.getContext('2d')!;
  const u = PX / SCALE_SIZE; // px por metro
  const mm = u / 1000;
  const arm = ARM * u;
  // La L, con la esquina abajo a la izquierda (y del lienzo hacia abajo: el brazo horizontal está abajo).
  const L = new Path2D();
  L.moveTo(0, 0);
  L.lineTo(arm, 0);
  L.lineTo(arm, PX - arm);
  L.lineTo(PX, PX - arm);
  L.lineTo(PX, PX);
  L.lineTo(0, PX);
  L.closePath();
  g.fillStyle = '#ebe9e1';
  g.fill(L);
  g.lineWidth = 0.9 * (PX / SCALE_SIZE / 1000);
  g.strokeStyle = '#111';
  g.stroke(L);
  g.save();
  g.clip(L);
  g.fillStyle = '#121212';
  g.strokeStyle = '#121212';
  // Marcas: cada milímetro a lo largo del borde de dentro de los dos brazos, empezando en la esquina de dentro.
  const o = arm; // el cero, en el canto de dentro
  // Las marcas, gruesas: en la foto la regla ocupa poco y las rayas finas se pierden.
  g.font = `bold ${Math.round(5.2 * mm)}px Helvetica, Arial, sans-serif`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  for (let i = 0; i <= 100; i++) {
    const len = (i % 10 === 0 ? 8 : i % 5 === 0 ? 5.5 : 3.5) * mm;
    const w = (i % 10 === 0 ? 0.75 : i % 5 === 0 ? 0.6 : 0.42) * mm;
    g.fillRect(o + i * mm - w / 2, PX - arm, w, len); // horizontal: del canto de dentro hacia fuera
    g.fillRect(arm - len, PX - arm - i * mm - w / 2, len, w); // vertical
    if (i % 10 === 0 && i > 0) {
      g.fillText(String(i / 10), o + i * mm, PX - arm + 12.5 * mm);
      g.save();
      g.translate(arm - 12.5 * mm, PX - arm - i * mm);
      g.rotate(-Math.PI / 2);
      g.fillText(String(i / 10), 0, 0);
      g.restore();
    }
  }
  // Tres círculos con su cruz (en la esquina y en los extremos de los brazos)
  const ring = (x: number, y: number) => {
    g.lineWidth = 0.9 * mm;
    g.beginPath();
    g.arc(x, y, 3.2 * mm, 0, Math.PI * 2);
    g.stroke();
    g.lineWidth = 0.45 * mm;
    g.beginPath();
    g.moveTo(x - 4.2 * mm, y);
    g.lineTo(x + 4.2 * mm, y);
    g.moveTo(x, y - 4.2 * mm);
    g.lineTo(x, y + 4.2 * mm);
    g.stroke();
  };
  ring(arm / 2, PX - arm / 2);
  ring(PX - 8 * mm, PX - arm + 18.5 * mm);
  ring(arm - 18.5 * mm, 8 * mm);
  // El parche gris (18 %) y el rótulo
  g.fillStyle = '#7b7b78';
  g.fillRect(PX - 46 * mm, PX - arm + 16 * mm, 30 * mm, 6 * mm);
  g.fillStyle = '#121212';
  g.font = `bold ${Math.round(3.4 * mm)}px Helvetica, Arial, sans-serif`;
  g.textAlign = 'left';
  g.fillText('cm', o + 1.5 * mm, PX - arm + 19 * mm);
  g.restore();
  tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

/**
 * La escala lista para el suelo (en metros; el visor la escala con la habitación). Su origen es la esquina de
 * dentro de la L, que es donde va el cero: la regla abraza la prueba.
 */
export function scaleBar(): THREE.Mesh {
  const geo = new THREE.PlaneGeometry(SCALE_SIZE, SCALE_SIZE);
  geo.rotateX(-Math.PI / 2);
  // Que la esquina de dentro (el cero) quede en el origen: el lienzo tiene la L abajo a la izquierda.
  geo.translate(SCALE_SIZE / 2 - ARM, 0, -(SCALE_SIZE / 2 - ARM));
  const mat = new THREE.MeshStandardMaterial({ map: scaleTexture(), roughness: 0.55, alphaTest: 0.5, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2 });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = 'escala';
  mesh.receiveShadow = true;
  mesh.castShadow = false;
  mesh.renderOrder = 3;
  return mesh;
}
