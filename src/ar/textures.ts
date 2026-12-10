// Texturas fotográficas libres (CC0, Poly Haven) para la habitación 3D: suelos, yeso, madera de los
// muebles, piel y tela. Van reducidas (256–512 px, ~340 KB en total) dentro de la app, así que también
// funcionan sin conexión. Las de suelo, pared y tela están en gris para teñirlas con los colores del caso.
import woodFloor from './tex/wood-floor.jpg';
import parquet from './tex/parquet.jpg';
import carpet from './tex/carpet.jpg';
import tiles from './tex/tiles.jpg';
import linoleum from './tex/linoleum.jpg';
import plaster from './tex/plaster.jpg';
import walnut from './tex/walnut.jpg';
import mahogany from './tex/mahogany.jpg';
import oak from './tex/oak.jpg';
import leather from './tex/leather.jpg';
import linen from './tex/linen.jpg';

const SRC = { woodFloor, parquet, carpet, tiles, linoleum, plaster, walnut, mahogany, oak, leather, linen };
export type TexKey = keyof typeof SRC;
export type TexImages = Partial<Record<TexKey, HTMLImageElement>>;

/** Lado real (m) que cubre cada textura al repetirse. */
export const TEX_TILE: Record<TexKey, number> = {
  woodFloor: 1.1,
  parquet: 1.0,
  carpet: 0.45,
  tiles: 1.2,
  linoleum: 0.8,
  plaster: 1.4,
  walnut: 0.9,
  mahogany: 0.6,
  oak: 0.5,
  leather: 0.5,
  linen: 0.22,
};

let loading: Promise<TexImages> | null = null;

/** Carga las texturas una vez. Sin navegador (pruebas en Node) devuelve ninguna: se usan colores lisos. */
export function loadTextures(): Promise<TexImages> {
  if (typeof Image === 'undefined') return Promise.resolve({});
  loading ??= Promise.all(
    (Object.keys(SRC) as TexKey[]).map(
      (k) =>
        new Promise<[TexKey, HTMLImageElement | null]>((res) => {
          const im = new Image();
          im.onload = () => res([k, im]);
          im.onerror = () => res([k, null]);
          im.src = SRC[k];
        }),
    ),
  ).then((es) => Object.fromEntries(es.filter(([, im]) => im)) as TexImages);
  return loading;
}
