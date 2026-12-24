// Fase 52: los lugares propios, cargados cuando hacen falta (cada uno es un archivo aparte, con sus texturas).
// Quien monta una escena llama antes a loadScene(info.place); si algo no llega, buildRoom pone la habitación de
// siempre y la partida sigue.
import type { PlaceId, PlaceRef } from '../../game/places';
import { type TexImages, loadTextures } from '../textures';
import type { PlaceMaker } from './common';

const LOAD: Record<PlaceId, () => Promise<{ maker: PlaceMaker }>> = {
  train: () => import('./train'),
  cellar: () => import('./cellar'),
  theatre: () => import('./theatre'),
  study: () => import('./study'),
  lodge: () => import('./lodge'),
  museum: () => import('./museum'),
  works: () => import('./works'),
  plant: () => import('./plant'),
  salon: () => import('./salon'),
  set: () => import('./set'),
  deck: () => import('./deck'),
  terrace: () => import('./terrace'),
  plaza: () => import('./plaza'),
  shore: () => import('./shore'),
};

const ready = new Map<PlaceId, PlaceMaker>();
const images: TexImages = {};

/** Las texturas de la escena (las comunes y las del lugar) y el constructor del lugar, listo para buildRoom. */
export async function loadScene(place?: PlaceRef): Promise<TexImages> {
  const base = loadTextures();
  if (place) {
    try {
      const [{ loadPlaceTex }, { maker }] = await Promise.all([import('./textures'), LOAD[place.id]()]);
      Object.assign(images, await loadPlaceTex(maker.tex));
      ready.set(place.id, maker);
    } catch {
      // Sin red y sin guardar: la habitación de siempre.
    }
  }
  return { ...(await base), ...images };
}

export const placeMaker = (p?: PlaceRef): PlaceMaker | undefined => (p ? ready.get(p.id) : undefined);
