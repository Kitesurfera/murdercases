// La vitrina de la comisaría (fase 88) con los casos de este móvil: qué objeto es cada uno y cómo se llama. Sin three.
import type { BadgeEntry } from '../game/account';
import { CAMPAIGNS, chapterStatuses } from '../game/campaign';
import { type Souvenir, souvenirOf, souvenirs } from '../game/station';
import type { Case, Lang } from '../game/types';
import { cardCase } from './caseFiles';

/** El objeto de un caso: en los generados, uno de los de su escena. */
export function emojiOf(id: string, c: Case | undefined): string {
  return souvenirOf(id, id.startsWith('gen-') && c ? c.tasks.flatMap((t) => (t.kind === 'search' ? t.scene.items.map((i) => i.emoji) : [])) : []);
}

export interface StationItem extends Souvenir {
  slot: number;
  no: number;
  emoji: string;
  title: string;
  fresh: boolean;
}

/** Los objetos de la vitrina, con su número de llegada. La primera vez que se entra solo destella el último. */
export function stationItems(badges: readonly BadgeEntry[], lang: Lang, seen: number): StationItem[] {
  const list = souvenirs(badges);
  const order = [...list].sort((a, b) => a.first - b.first);
  return list.map((x, slot) => {
    const c = cardCase(x.best.caseRef, lang);
    return { ...x, slot, no: order.indexOf(x) + 1, emoji: emojiOf(x.id, c), title: c?.title ?? '?', fresh: seen ? x.first > seen : x.id === order[order.length - 1].id };
  });
}

export const medalsOf = (badges: readonly BadgeEntry[]) => {
  const ids = new Set(badges.map((b) => b.caseRef.id));
  return CAMPAIGNS.filter((d) => chapterStatuses(d, ids).every((x) => x === 'solved')).slice(0, 6);
};

const KEY = 'mc:station';
/** Cuándo se entró por última vez (0: nunca). */
export function lastVisit(): number {
  try {
    return Number(localStorage.getItem(KEY)) || 0;
  } catch {
    return 0;
  }
}
export function markVisit(at = Date.now()) {
  try {
    localStorage.setItem(KEY, String(at));
  } catch {
    // sin sitio donde guardarlo, la próxima vez destella lo mismo
  }
}
