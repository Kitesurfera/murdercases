// Campañas adaptativas: un capítulo escrito a mano se juega al nivel del equipo.
//
// El nivel sale del rango medio del Expediente de los jugadores con cuenta (los invitados no cuentan) y se fija al
// empezar la partida en la referencia del caso (`CaseRef.lvl`). Así todos los móviles, la tele, el servidor y la
// puntuación construyen exactamente el mismo caso. Sin `lvl` (o con el nivel escrito) el caso queda como está.
//
// Lo que cambia con el nivel (`adaptCase`):
//  · Cálculos: las técnicas forenses pasan a cálculo a mano al subir a Inspector o Leyenda, y la app hace las
//    cuentas al bajar a Novato o Detective.
//  · Opciones señuelo: por debajo del nivel escrito se quitan respuestas falsas (como mucho nivel + 1 por pregunta)
//    en las preguntas, las cámaras y las huellas. Por encima quedan todas las que se escribieron.
//  · Ayudas: por debajo, la primera ayuda escrita de cada tarea es gratis; por encima cuestan la mitad más y no hay
//    último nivel que dé la solución (ver `hintPrice` y `hintSteps`).
//  · Tiempo y experiencia: el tiempo objetivo se escala y `difficulty` pasa a ser el nivel jugado, que es lo que
//    dan la experiencia del Expediente, el multiplicador de puntos y la chapa.
// Nada de este archivo depende del DOM: lo usan el cliente, el servidor y las pruebas.
import { hashString, rng } from './rng.js';
import type { Case, Difficulty, Option, Task } from './types.js';

/** Lo que guarda un caso adaptado: su nivel escrito y el nivel al que se juega. */
export interface Adapt {
  written: Difficulty;
  level: Difficulty;
}

export const clampLevel = (n: number): Difficulty => Math.min(4, Math.max(1, Math.round(n))) as Difficulty;

/**
 * Cuánto sube o baja un capítulo según el rango medio del equipo (índice del Expediente: 0 Cadete … 8 Leyenda;
 * ver RANK_XP en dossier.ts). Sin rangos (solo invitados), nada.
 */
export function rankOffset(ranks: readonly number[]): number {
  const r = ranks.filter((x) => Number.isFinite(x) && x >= 0);
  if (!r.length) return 0;
  const avg = r.reduce((a, b) => a + b, 0) / r.length;
  if (avg < 2) return -1;
  if (avg < 5) return 0;
  if (avg < 7) return 1;
  return 2;
}

/** Nivel al que se juega un capítulo escrito con `written` por un equipo con esos rangos. */
export function teamLevel(written: Difficulty, ranks: readonly number[]): Difficulty {
  return clampLevel(written + rankOffset(ranks));
}

/** Rango medio del equipo (redondeado), o undefined si nadie tiene cuenta. */
export function averageRank(ranks: readonly number[]): number | undefined {
  const r = ranks.filter((x) => Number.isFinite(x) && x >= 0);
  return r.length ? Math.round(r.reduce((a, b) => a + b, 0) / r.length) : undefined;
}

// ---------------------------------------------------------------- Cálculo (auto / manual)

type CalcMode = 'auto' | 'manual';
const isMode = (x: unknown): x is CalcMode => x === 'auto' || x === 'manual';
const isObj = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null && !Array.isArray(x);

/** Modo de cálculo de una tarea (en la propia tarea o en su ficha técnica), o undefined si no tiene. */
export function calcOf(t: Task): CalcMode | undefined {
  const o = t as unknown as Record<string, unknown>;
  if (isMode(o.calc)) return o.calc;
  for (const v of Object.values(o)) if (isObj(v) && isMode(v.calc)) return v.calc;
  return undefined;
}

/** La tarea con otro modo de cálculo (copia superficial; la tarea original no cambia). */
export function withCalc<T extends Task>(t: T, mode: CalcMode): T {
  const o = t as unknown as Record<string, unknown>;
  if (isMode(o.calc)) return (o.calc === mode ? t : { ...t, calc: mode }) as T;
  for (const [k, v] of Object.entries(o)) {
    if (isObj(v) && isMode(v.calc)) return (v.calc === mode ? t : { ...t, [k]: { ...v, calc: mode } }) as T;
  }
  return t;
}

/** Modo de cálculo que pide un nivel, o undefined si se respeta el escrito. */
function calcFor(level: Difficulty, delta: number): CalcMode | undefined {
  if (delta > 0 && level >= 3) return 'manual';
  if (delta < 0 && level <= 2) return 'auto';
  return undefined;
}

// ---------------------------------------------------------------- Opciones señuelo

/**
 * Tareas con «una buena y varias falsas» escritas a mano. Las técnicas forenses quedan fuera: sus opciones salen de
 * su ficha (validateCase lo exige) y se adaptan con el modo de cálculo.
 */
const TRIM = new Set<Task['kind']>(['choice', 'frames', 'prints']);

/** Respuestas falsas que quedan por pregunta en un nivel por debajo del escrito. */
export const maxDecoys = (level: Difficulty) => level + 1;

/** Quita respuestas falsas (siempre las mismas para la misma tarea) y conserva el orden escrito. */
export function trimDecoys<T extends Task>(t: T, level: Difficulty): T {
  const o = t as unknown as { kind: Task['kind']; id: string; options?: unknown; answer?: unknown };
  if (!TRIM.has(o.kind) || !Array.isArray(o.options) || typeof o.answer !== 'string') return t;
  const options = o.options as Option[];
  if (!options.every((x) => isObj(x) && typeof x.id === 'string') || !options.some((x) => x.id === o.answer)) return t;
  const wrong = options.filter((x) => x.id !== o.answer);
  const keep = maxDecoys(level);
  if (wrong.length <= keep) return t;
  const kept = new Set(rng(hashString(`decoys:${o.id}`)).shuffle(wrong.map((x) => x.id)).slice(0, keep));
  return { ...t, options: options.filter((x) => x.id === o.answer || kept.has(x.id)) } as T;
}

// ---------------------------------------------------------------- Tiempo

const round5 = (n: number) => Math.max(10, Math.round(n / 5) * 5);

/** Tiempo objetivo al nivel jugado: un 15 % menos por cada nivel por encima del escrito, un 15 % más por debajo. */
export function scaleMinutes(minutes: number, delta: number): number {
  return delta === 0 ? minutes : round5(minutes * (1 - 0.15 * delta));
}

// ---------------------------------------------------------------- El caso entero

/** El capítulo al nivel `level`. Con el nivel escrito, el mismo objeto (byte a byte igual que sin adaptar). */
export function adaptCase(c: Case, level: Difficulty): Case {
  const written = c.difficulty;
  const delta = level - written;
  if (delta === 0) return c;
  const mode = calcFor(level, delta);
  const tasks = c.tasks.map((t) => {
    let out = mode ? withCalc(t, mode) : t;
    if (delta < 0) out = trimDecoys(out, level);
    return out;
  });
  return { ...c, difficulty: level, minutes: scaleMinutes(c.minutes, delta), adapt: { written, level }, tasks };
}

/** Diferencia entre el nivel jugado y el escrito (0 si el caso no está adaptado). */
export const adaptDelta = (a: Adapt | undefined) => (a ? a.level - a.written : 0);
