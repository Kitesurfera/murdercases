import { CAMPAIGN } from './catalog.js';

export type ChapterStatus = 'locked' | 'open' | 'solved';

/** Estado de cada capítulo según los casos resueltos: el primero está abierto; cada uno abre el siguiente. */
export function chapterStatuses(solvedIds: ReadonlySet<string>): ChapterStatus[] {
  return CAMPAIGN.chapters.map((id, i) => {
    if (solvedIds.has(id)) return 'solved';
    return i === 0 || solvedIds.has(CAMPAIGN.chapters[i - 1]) ? 'open' : 'locked';
  });
}

export function chapterIndex(id: string): number {
  return (CAMPAIGN.chapters as readonly string[]).indexOf(id);
}

/** Siguiente capítulo de la campaña, o null si es el último (o no es un capítulo). */
export function nextChapter(id: string): string | null {
  const i = chapterIndex(id);
  return i >= 0 && i < CAMPAIGN.chapters.length - 1 ? CAMPAIGN.chapters[i + 1] : null;
}

export function campaignDone(solvedIds: ReadonlySet<string>): boolean {
  return CAMPAIGN.chapters.every((id) => solvedIds.has(id));
}
