// Campañas: casos escritos a mano que se juegan en orden, con un villano que se repite.
// Las especiales tienen temporada (Navidad, San Valentín, Difuntos…): solo se juegan en sus fechas y vuelven cada año.
// Nada de este archivo depende del DOM: lo usan el cliente, el servidor y las pruebas.

/** Fecha del año: [mes (1–12), día]. */
export type MonthDay = readonly [number, number];

/** Temporada de una campaña especial, ambos días incluidos. Puede cruzar el año (del 1/12 al 7/1). */
export interface Season {
  from: MonthDay;
  to: MonthDay;
}

export interface CampaignDef {
  id: string;
  emoji: string;
  /** Ids de los casos, en orden: cada uno abre el siguiente. */
  chapters: readonly string[];
  season?: Season;
}

export const CAMPAIGNS: readonly CampaignDef[] = [
  { id: 'belenista', emoji: '⭐', chapters: ['belenista-1', 'belenista-2', 'belenista-3', 'belenista-4'], season: { from: [12, 1], to: [1, 7] } },
  { id: 'cupido', emoji: '💘', chapters: ['cupido-1', 'cupido-2', 'cupido-3'], season: { from: [2, 1], to: [2, 15] } },
  { id: 'compana', emoji: '🕯️', chapters: ['compana-1', 'compana-2', 'compana-3', 'compana-4'], season: { from: [10, 24], to: [11, 2] } },
  { id: 'relojero', emoji: '🕰️', chapters: ['relojero-1', 'relojero-2', 'relojero-3', 'relojero-4', 'relojero-5'] },
  { id: 'europa', emoji: '🚆', chapters: ['europa-1', 'europa-2', 'europa-3', 'europa-4', 'europa-5'] },
  { id: 'barcelona', emoji: '♠️', chapters: ['barcelona-1', 'barcelona-2', 'barcelona-3', 'barcelona-4', 'barcelona-5'] },
];

export const CHAPTER_IDS: ReadonlySet<string> = new Set(CAMPAIGNS.flatMap((c) => c.chapters));

export function campaignById(id: string): CampaignDef | undefined {
  return CAMPAIGNS.find((c) => c.id === id);
}

/** Campaña a la que pertenece un caso (o undefined si es un caso suelto). */
export function campaignOf(caseId: string): CampaignDef | undefined {
  return CAMPAIGNS.find((c) => c.chapters.includes(caseId));
}

export type ChapterStatus = 'locked' | 'open' | 'solved';

/** Estado de cada capítulo según los casos resueltos: el primero está abierto; cada uno abre el siguiente. */
export function chapterStatuses(def: CampaignDef, solvedIds: ReadonlySet<string>): ChapterStatus[] {
  return def.chapters.map((id, i) => {
    if (solvedIds.has(id)) return 'solved';
    return i === 0 || solvedIds.has(def.chapters[i - 1]) ? 'open' : 'locked';
  });
}

export function chapterIndex(id: string): number {
  return campaignOf(id)?.chapters.indexOf(id) ?? -1;
}

/** Siguiente capítulo de su campaña, o null si es el último (o no es un capítulo). */
export function nextChapter(id: string): string | null {
  const def = campaignOf(id);
  if (!def) return null;
  const i = def.chapters.indexOf(id);
  return i < def.chapters.length - 1 ? def.chapters[i + 1] : null;
}

export function campaignDone(def: CampaignDef, solvedIds: ReadonlySet<string>): boolean {
  return def.chapters.every((id) => solvedIds.has(id));
}

// ---------------------------------------------------------------- Temporadas

const key = (m: number, d: number) => m * 100 + d;

/** ¿Cae la fecha (local) dentro de la temporada? */
export function inSeason(season: Season, date: Date): boolean {
  const k = key(date.getMonth() + 1, date.getDate());
  const a = key(...season.from);
  const b = key(...season.to);
  return a <= b ? k >= a && k <= b : k >= a || k <= b;
}

export interface SeasonInfo {
  open: boolean;
  /** Abierta: último día de la temporada. Cerrada: día en que vuelve. */
  date: Date;
  /** Días que faltan hasta `date` (0 si es hoy). */
  days: number;
}

function midnight(d: Date): Date {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
}

function daysBetween(a: Date, b: Date): number {
  return Math.round((midnight(b).getTime() - midnight(a).getTime()) / 86_400_000);
}

/** Si está abierta, hasta cuándo; si no, cuándo vuelve y cuántos días faltan. */
export function seasonInfo(season: Season, date: Date): SeasonInfo {
  const today = midnight(date);
  const y = today.getFullYear();
  const at = ([m, d]: MonthDay, year: number) => new Date(year, m - 1, d);
  if (inSeason(season, today)) {
    // El final es este año o, si la temporada cruza el año y aún no ha llegado enero, el siguiente.
    let end = at(season.to, y);
    if (end < today) end = at(season.to, y + 1);
    return { open: true, date: end, days: daysBetween(today, end) };
  }
  let start = at(season.from, y);
  if (start < today) start = at(season.from, y + 1);
  return { open: false, date: start, days: daysBetween(today, start) };
}

/** ¿Se puede jugar hoy esta campaña? Las normales, siempre. */
export function campaignOpen(def: CampaignDef, date: Date): boolean {
  return !def.season || inSeason(def.season, date);
}
