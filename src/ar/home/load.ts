// Lo que hace falta para levantar la casa: las texturas y el retrato de quien vive en ella (para el marco del aparador).
import type { Case, HomeTask } from '../../game/types';
import { loadImage, portraitSvg } from '../../lib/poster';
import { era } from '../era';
import { loadTextures } from '../textures';
import { buildHome } from './build';

export async function loadHome(c: Case, task: HomeTask) {
  // El retrato se dibuja con React, que no puede hacerlo mientras monta la pantalla que lo pide
  await new Promise((r) => setTimeout(r));
  const who = c.suspects.find((x) => x.id === task.suspect);
  const photo = who ? loadImage(`data:image/svg+xml;charset=utf-8,${encodeURIComponent(portraitSvg(who, 'calm', 'photo'))}`).catch(() => null) : null;
  const [tex, img] = await Promise.all([loadTextures(), photo]);
  return buildHome({ task, era: era(c.id), ambience: c.ambience, tex, photo: img });
}
