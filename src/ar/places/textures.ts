// Texturas fotográficas de los lugares (CC0, Poly Haven), reducidas a 512–640 px. Las que acaban en -n son el relieve.
import { type TexImages, type TexKey, TEX_TILE } from '../textures';
import ballast from './tex/ballast.webp';
import brick from './tex/brick.webp';
import brickN from './tex/brick-n.webp';
import cobble from './tex/cobble.webp';
import cobbleN from './tex/cobble-n.webp';
import earth from './tex/earth.webp';
import grass from './tex/grass.webp';
import herringbone from './tex/herringbone.webp';
import marble from './tex/marble.webp';
import oldplanks from './tex/oldplanks.webp';
import raised from './tex/raised.webp';
import rock from './tex/rock.webp';
import rockN from './tex/rock-n.webp';
import rooftile from './tex/rooftile.webp';
import rosewood from './tex/rosewood.webp';
import sand from './tex/sand.webp';
import setts from './tex/setts.webp';
import slabs from './tex/slabs.webp';
import slabsN from './tex/slabs-n.webp';
import stone from './tex/stone.webp';
import stoneN from './tex/stone-n.webp';
import velvet from './tex/velvet.webp';

const SRC = { brick, 'brick-n': brickN, stone, 'stone-n': stoneN, slabs, 'slabs-n': slabsN, velvet, rosewood, ballast, oldplanks, marble, herringbone, raised, cobble, 'cobble-n': cobbleN, earth, grass, rock, 'rock-n': rockN, rooftile, sand, setts };
export type PlaceTex = keyof typeof SRC;
/** Lado real (m) que cubre cada una. */
export const PLACE_TILE: Record<PlaceTex, number> = { brick: 1.3, 'brick-n': 1.3, stone: 1.8, 'stone-n': 1.8, slabs: 1.8, 'slabs-n': 1.8, velvet: 0.8, rosewood: 0.9, ballast: 1.2, oldplanks: 1.5, marble: 1.6, herringbone: 1.1, raised: 1.2, cobble: 1.9, 'cobble-n': 1.9, earth: 1.8, grass: 1.7, rock: 1.6, 'rock-n': 1.6, rooftile: 2.2, sand: 1.8, setts: 1.7 };
Object.assign(TEX_TILE, PLACE_TILE);

const cache = new Map<PlaceTex, Promise<HTMLImageElement | null>>();

export async function loadPlaceTex(keys: readonly PlaceTex[]): Promise<TexImages> {
  if (typeof Image === 'undefined') return {};
  const got = await Promise.all(
    keys.map(async (k) => {
      let p = cache.get(k);
      if (!p) {
        p = new Promise((res) => {
          const im = new Image();
          im.onload = () => res(im);
          im.onerror = () => {
            cache.delete(k);
            res(null);
          };
          im.src = SRC[k];
        });
        cache.set(k, p);
      }
      return [k as unknown as TexKey, await p] as const;
    }),
  );
  return Object.fromEntries(got.filter(([, im]) => im)) as TexImages;
}
