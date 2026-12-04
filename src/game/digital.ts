// Informática forense (fase 20): modelo puro y determinista.
//  · Patrón de desbloqueo: la cuadrícula de 3 × 3 del móvil, las reglas de Android y las manchas de grasa que deja
//    el dedo en la pantalla (se ven con luz rasante). El borrón gordo marca dónde se apoyó el dedo al empezar.
//  · Mensajes borrados: la base de datos del móvil guarda cada mensaje con un número (_id) que solo crece; al borrar
//    uno queda un hueco. Los registros borrados siguen en el diario (WAL) hasta que se reescribe, y se recuperan.
//    Las horas están en tiempo Unix (UTC): para la hora local hay que sumar el huso y, en verano, una hora más.
//  · Metadatos de foto (EXIF): la hora a la que se hizo la foto (DateTimeOriginal) no es la hora a la que se mandó.
import type { Rng } from './rng.js';
import type { CaseDate, Carved, ExifPhoto, MsgRow } from './types.js';

export type { CaseDate, Carved, ExifPhoto, MsgRow };

// ================================================================ Patrón de desbloqueo

/** Puntos 0–8 de la cuadrícula, por filas: 0 1 2 / 3 4 5 / 6 7 8. */
export const dotXY = (d: number) => ({ x: d % 3, y: Math.floor(d / 3) });

/** El punto que queda justo en medio de dos (en línea recta), o null si no hay ninguno. */
export function midDot(a: number, b: number): number | null {
  if (a === b) return null;
  const p = dotXY(a);
  const q = dotXY(b);
  if ((p.x + q.x) % 2 || (p.y + q.y) % 2) return null;
  return ((p.y + q.y) / 2) * 3 + (p.x + q.x) / 2;
}

/** Un patrón válido: de 4 a 9 puntos, sin repetir, y sin saltar por encima de un punto que aún no se ha tocado. */
export function isValidPattern(p: readonly number[]): boolean {
  if (p.length < 4 || p.length > 9 || new Set(p).size !== p.length || p.some((d) => !Number.isInteger(d) || d < 0 || d > 8)) return false;
  for (let i = 1; i < p.length; i++) {
    const m = midDot(p[i - 1], p[i]);
    if (m !== null && !p.slice(0, i).includes(m)) return false;
  }
  return true;
}

/** Lo que hace el móvil al dibujar: si el dedo pasa por encima de un punto sin tocar, lo añade (como Android). */
export function addDot(drawn: readonly number[], d: number): number[] {
  if (drawn.includes(d)) return [...drawn];
  const last = drawn[drawn.length - 1];
  const m = last === undefined ? null : midDot(last, d);
  return m !== null && !drawn.includes(m) ? [...drawn, m, d] : [...drawn, d];
}

/** Tramos del patrón (sin dirección). */
export const patternSegments = (p: readonly number[]) => p.slice(1).map((d, i) => [Math.min(p[i], d), Math.max(p[i], d)] as [number, number]);

/** ¿Algún tramo pasa por encima de un punto ya tocado? Entonces su mancha se confunde con otros dos tramos. */
export function overlaps(p: readonly number[]): boolean {
  return p.slice(1).some((d, i) => midDot(p[i], d) !== null);
}

export const patternId = (p: readonly number[]) => p.join('');

/** Un patrón al azar de `len` puntos que se pueda leer sin dudas en las manchas (ningún tramo encima de otro). */
export function patternFor(r: Rng, len: number): number[] {
  for (;;) {
    const p = [r.int(9)];
    while (p.length < len) {
      const last = p[p.length - 1];
      const next = r.shuffle([0, 1, 2, 3, 4, 5, 6, 7, 8]).find((d) => !p.includes(d) && midDot(last, d) === null);
      if (next === undefined) break;
      p.push(next);
    }
    if (p.length === len && isValidPattern(p) && !overlaps(p)) return p;
  }
}

/** Manchas que no son del patrón: deslizar hacia arriba para despertar el móvil, bajar la persiana de avisos y
 *  tocar el botón de emergencia. */
export type SmudgeDecoy = 'swipe-up' | 'shade' | 'tap-sos';

/** Patrones compatibles con las manchas: siguen los mismos tramos desde el punto de inicio (el borrón gordo).
 *  En un caso bien hecho sale uno solo. */
export function patternsMatching(segs: readonly (readonly [number, number])[], start: number): number[][] {
  const next = (d: number) => segs.filter(([a, b]) => a === d || b === d).map(([a, b]) => (a === d ? b : a));
  const out: number[][] = [];
  const walk = (p: number[]) => {
    if (p.length === segs.length + 1) {
      if (isValidPattern(p)) out.push(p);
      return;
    }
    for (const n of next(p[p.length - 1])) if (!p.includes(n)) walk([...p, n]);
  };
  walk([start]);
  return out;
}

/** Pantalla del móvil en la foto (unidades del dibujo): la cuadrícula de puntos va abajo, como en Android. */
export const SCREEN = { w: 300, h: 560, dotX: [80, 150, 220], dotY: [300, 370, 440], hit: 30 };
export const dotAt = (d: number) => ({ x: SCREEN.dotX[d % 3], y: SCREEN.dotY[Math.floor(d / 3)] });

/** Cuánto se ven las manchas con la luz a `angle` grados de la pantalla (0: de frente; 90: rasante).
 *  Con las manchas tenues (Leyenda) solo se ven en una franja estrecha, casi de lado. */
export function smudgeVisibility(angle: number, faint: boolean): number {
  if (faint) return Math.max(0, 1 - Math.abs(angle - BEST_LIGHT.faint) / 9) * 0.75;
  return Math.min(1, Math.max(0, (angle - 30) / 30)) * 0.9;
}
export const BEST_LIGHT = { plain: 70, faint: 78 };

// ================================================================ Hora local y horario de verano

/** Huso de cada país de los casos: España, Francia, Italia y Alemania, hora de Europa central (UTC+1);
 *  Portugal y el Reino Unido, UTC+0. Todos cambian al horario de verano el último domingo de marzo y vuelven el
 *  último domingo de octubre (a la 01:00 UTC). */
export const ZONE_BASE: Record<string, number> = { es: 60, fr: 60, it: 60, de: 60, pt: 0, en: 0 };

/** Último domingo de un mes (día del mes). */
export function lastSunday(year: number, month: number): number {
  const last = new Date(Date.UTC(year, month, 0));
  return last.getUTCDate() - last.getUTCDay();
}

/** ¿Horario de verano en ese instante (segundos Unix)? */
export function isSummer(unix: number): boolean {
  const d = new Date(unix * 1000);
  const y = d.getUTCFullYear();
  const start = Date.UTC(y, 2, lastSunday(y, 3), 1) / 1000;
  const end = Date.UTC(y, 9, lastSunday(y, 10), 1) / 1000;
  return unix >= start && unix < end;
}

/** Desfase con UTC (minutos) en ese instante, para un huso base. */
export const offsetAt = (base: number, unix: number) => base + (isSummer(unix) ? 60 : 0);

/** Instante Unix de un día (año, mes 1–12, día) a una hora local (minutos desde medianoche) en un huso base. */
export function unixOf(base: number, date: CaseDate, localMin: number): number {
  const guess = Date.UTC(date.y, date.m - 1, date.d) / 1000 + localMin * 60 - base * 60;
  return guess - (isSummer(guess - 3600) ? 3600 : 0);
}

/** Hora local (minutos desde medianoche del día del caso; puede pasar de 1440) de un instante Unix. */
export function localMinutes(base: number, date: CaseDate, unix: number): number {
  const midnight = Date.UTC(date.y, date.m - 1, date.d) / 1000;
  return Math.round((unix + offsetAt(base, unix) * 60 - midnight) / 60);
}

/** Fecha y hora UTC de un instante, como la escribe un conversor: 2025-03-14 20:41:07. */
export function utcText(unix: number): string {
  return new Date(unix * 1000).toISOString().slice(0, 19).replace('T', ' ');
}


/** Una fecha al azar de 2026; con `summer` decide si cae en horario de verano. */
export function caseDateFor(r: Rng, summer: boolean): CaseDate {
  // Invierno: noviembre a febrero (sin los días del cambio); verano: mayo a septiembre.
  const months = summer ? [5, 6, 7, 8, 9] : [11, 12, 1, 2];
  const m = r.pick(months);
  const d = r.range(2, 27);
  return { y: 2026, m, d };
}

// ================================================================ Base de datos de mensajes



/** Huecos en la numeración de los mensajes: [primer id que falta, último]. */
export function idGaps(rows: readonly { id: number }[]): [number, number][] {
  const ids = rows.map((r) => r.id).sort((a, b) => a - b);
  const out: [number, number][] = [];
  for (let i = 1; i < ids.length; i++) if (ids[i] > ids[i - 1] + 1) out.push([ids[i - 1] + 1, ids[i] - 1]);
  return out;
}

/** Los registros del diario que llenan los huecos. */
export const fillsGap = (gaps: readonly [number, number][], c: Pick<Carved, 'id' | 'kind'>) => c.kind !== 'other' && gaps.some(([a, b]) => c.id >= a && c.id <= b);

/** Volcado de un registro como lo enseña el visor hexadecimal: offset, bytes y texto. */
export function hexLine(c: Carved): { off: string; hex: string; ascii: string } {
  const head = `${c.id}|${c.ts ?? '-'}|${c.fromMe ? 1 : 0}|`;
  const body = head + c.text;
  const bytes = [...new TextEncoder().encode(body)].slice(0, 24);
  return {
    off: c.off.toString(16).padStart(6, '0'),
    hex: bytes.map((b) => b.toString(16).padStart(2, '0')).join(' '),
    ascii: body,
  };
}

// ================================================================ Metadatos de foto (EXIF)


/** Tolerancia para dar una foto por «hecha al mandarla»: 10 minutos. */
export const PHOTO_SLACK = 10;

/** Hora a la que se hizo de verdad, con lo que dice el EXIF (DateTimeOriginal, o el GPS más el huso). */
export function takenAt(p: ExifPhoto, base: number, summer: boolean): number {
  if (p.offset !== undefined || p.gpsUtc === undefined) return p.taken;
  return p.gpsUtc + base + (summer ? 60 : 0);
}

/** ¿La foto sirve de coartada? Solo si se hizo cuando se mandó (no es una foto vieja reenviada). */
export const provesAlibi = (p: ExifPhoto, base: number, summer: boolean) => Math.abs(p.sentAt - takenAt(p, base, summer)) <= PHOTO_SLACK;

/** Formato EXIF de fecha: 2025:03:14 20:41:07. */
export function exifDate(date: CaseDate, min: number, sec = 0): string {
  const day = new Date(Date.UTC(date.y, date.m - 1, date.d) + min * 60000 + sec * 1000);
  const p = (n: number) => String(n).padStart(2, '0');
  return `${day.getUTCFullYear()}:${p(day.getUTCMonth() + 1)}:${p(day.getUTCDate())} ${p(day.getUTCHours())}:${p(day.getUTCMinutes())}:${p(day.getUTCSeconds())}`;
}

export const offsetText = (min: number) => `${min < 0 ? '-' : '+'}${String(Math.floor(Math.abs(min) / 60)).padStart(2, '0')}:${String(Math.abs(min) % 60).padStart(2, '0')}`;

// ================================================================ Respuestas y comprobaciones

/** Minutos del día (0–1439). */
export const dayMin = (m: number) => ((m % 1440) + 1440) % 1440;
export const timeId = (m: number) => `t${dayMin(m)}`;

/** Respuesta de «mensajes borrados»: la hora del móvil del mensaje `key`. */
export function recoverAnswer(db: { base: number; date: CaseDate; carved: Carved[] }, key: number): string {
  const c = db.carved.find((x) => x.id === key && x.kind === 'deleted');
  return c?.ts === undefined ? '' : timeId(localMinutes(db.base, db.date, c.ts));
}

/** Hora real de una foto: DateTimeOriginal, salvo que lo hayan tocado (sin desfase y con GPS): entonces el GPS. */
export const photoTime = (p: ExifPhoto, base: number, summer: boolean) => takenAt(p, base, summer);

/** Respuesta de «metadatos de foto»: la hora real de la foto que no sirve de coartada. */
export function exifAnswer(t: { photos: ExifPhoto[]; base: number; summer: boolean }): string {
  const fake = t.photos.filter((p) => !provesAlibi(p, t.base, t.summer));
  return fake.length === 1 ? timeId(photoTime(fake[0], t.base, t.summer)) : '';
}

/** Errores de una tarea de informática forense (para validar los casos). */
export function digitalErrors(
  t:
    | { kind: 'pattern'; smudge: { path: number[] }; answer: string }
    | { kind: 'recover'; db: { base: number; date: CaseDate; rows: MsgRow[]; carved: Carved[] }; key: number; options: { id: string }[]; answer: string }
    | { kind: 'exif'; photos: ExifPhoto[]; base: number; summer: boolean; date: CaseDate; options: { id: string }[]; answer: string },
): string[] {
  const out: string[] = [];
  const opts = (o: { id: string }[], a: string) => {
    if (new Set(o.map((x) => x.id)).size !== o.length) out.push('opciones repetidas');
    if (!o.some((x) => x.id === a)) out.push('la respuesta no está entre las opciones');
  };
  if (t.kind === 'pattern') {
    const p = t.smudge.path;
    if (!isValidPattern(p)) out.push('patrón no válido');
    if (overlaps(p)) out.push('un tramo pasa por encima de otro');
    if (patternId(p) !== t.answer) out.push('la respuesta no es el patrón');
    if (patternsMatching(patternSegments(p), p[0]).length !== 1) out.push('las manchas admiten más de un patrón');
  } else if (t.kind === 'recover') {
    const gaps = idGaps(t.db.rows);
    if (!gaps.length) out.push('no hay huecos');
    for (const [a, b] of gaps)
      for (let id = a; id <= b; id++) if (!t.db.carved.some((c) => c.kind === 'deleted' && c.id === id)) out.push(`falta el registro ${id} en el diario`);
    for (const c of t.db.carved) {
      if (c.kind === 'deleted' && !fillsGap(gaps, c)) out.push(`el registro borrado ${c.id} no llena un hueco`);
      if (c.kind === 'old' && !t.db.rows.some((r) => r.id === c.id)) out.push(`la versión vieja ${c.id} no está en la tabla`);
    }
    if (new Set(t.db.carved.map((c) => c.off)).size !== t.db.carved.length) out.push('offsets repetidos');
    if (recoverAnswer(t.db, t.key) !== t.answer) out.push('la respuesta no es la hora del mensaje');
    opts(t.options, t.answer);
  } else {
    if (t.photos.filter((p) => !provesAlibi(p, t.base, t.summer)).length !== 1) out.push('tiene que haber una sola foto que no sirva');
    for (const p of t.photos) if (provesAlibi(p, t.base, t.summer) !== p.genuine) out.push(`la foto de ${p.owner} no cuadra con «genuine»`);
    if (exifAnswer(t) !== t.answer) out.push('la respuesta no es la hora real de la foto');
    if (isSummer(Date.UTC(t.date.y, t.date.m - 1, t.date.d, 12) / 1000) !== t.summer) out.push('«summer» no cuadra con la fecha');
    opts(t.options, t.answer);
  }
  return out;
}
