// Fase 87: «Registro en casa». Con dos pistas que señalen a la misma persona, el equipo pide una orden al juez y entra
// en su casa con la linterna. Solo hay una orden por caso: lo que se encuentra hunde a quien lo hizo o libra a un
// inocente. Cada sospechoso tiene su casa preparada como una tarea (`x-home-…`) que no existe hasta que el juez firma.
// Va en `caseRef.home`, que se fija al empezar, como la llamada (call.ts). Puro: servidor, pruebas y seis idiomas.
import { HOME_TEXT } from './homeText.js';
import { boardClues } from './engine.js';
import { reportData } from './reportData.js';
import { hashString, rng } from './rng.js';
import type { Case, CaseRef, HomeTask, Lang, RoomState, Task } from './types.js';

export const HOME_TASK = 'x-home-';
export const HOME_CLUE = 'c-x-home-';
/** Se puede pedir la orden con esta parte de las demás tareas resuelta. */
export const HOME_AT = 0.45;

/** Los sitios donde mirar, en el orden en que se encuentran al entrar. Su posición, en homePlan.ts. */
export const HOME_SPOTS = ['coat', 'shelf', 'desk', 'sideboard', 'bed', 'wardrobe'] as const;
export type HomeSpot = (typeof HOME_SPOTS)[number];

/** Sin nadie que pueda ir a ninguna casa: un faro y un refugio aislados por el temporal. */
const CUT_OFF = /^(punta-negra|ventisca)$/;

export const canSearch = (c: Case) => c.difficulty >= 2 && !c.tutorial && !c.express && !CUT_OFF.test(c.id) && reportData(c).key.length >= 2;

/** Las tareas del caso tal como está escrito: ni la llamada ni los registros. */
const written = (c: Case) => c.tasks.filter((t) => t.kind !== 'call' && t.kind !== 'home');

export function withHome(c: Case, lang: Lang, ref: CaseRef): Case {
  if (!canSearch(c)) return c;
  const T = HOME_TEXT[c.onlyLang ?? lang];
  const base = ref.gen ? ref.gen.seed : hashString(ref.id);
  const fill = (s: string, v: Record<string, string>) => s.replace(/\{(\w+)\}/g, (_, k: string) => v[k] ?? '');
  const tasks: Task[] = [];
  const clues = { ...c.clues };
  const innocent = c.suspects.filter((x) => x.id !== c.solution.suspectId);
  c.suspects.forEach((x, n) => {
    const r = rng((base ^ 0x40b5e ^ Math.imul(n + 1, 0x9e3779b1)) >>> 0);
    const guilty = x.id === c.solution.suspectId;
    const names = { x: x.name, v: c.victim.name };
    // Lo importante nunca está en el perchero de la entrada: hay que recorrer la casa.
    const at = HOME_SPOTS[1 + r.int(HOME_SPOTS.length - 1)];
    // Los inocentes no se repiten el secreto: cada uno calla por lo suyo.
    const pool = guilty ? T.guilty : T.innocent;
    const key = guilty ? pool[r.int(pool.length)] : pool[(innocent.indexOf(x) + Math.abs(base)) % pool.length];
    const spots = HOME_SPOTS.map((id) => {
      if (id === at) return { id, emoji: key.emoji, label: fill(key.label, names), text: fill(key.text, names) };
      const o = T.plain[id][r.int(2)];
      return { id, emoji: o[0], label: o[1], text: T.nothing };
    });
    const clue = HOME_CLUE + x.id;
    const task: HomeTask = {
      id: HOME_TASK + x.id,
      kind: 'home',
      role: 'csi',
      icon: '🏠',
      title: fill(T.title, names),
      suspect: x.id,
      seed: r.int(1e9),
      spots,
      answer: at,
      reveals: [clue],
      hints: [fill(T.hints[0], { room: T.rooms[at] }), fill(T.hints[1], { place: T.places[at] })],
    };
    tasks.push(task);
    clues[clue] = { id: clue, text: fill(guilty ? T.clueGuilty : T.clueInnocent, { ...names, find: fill(key.clue, names) }), headline: fill(guilty ? T.headGuilty : T.headInnocent, names) };
  });
  return { ...c, home: true, tasks: [...c.tasks, ...tasks], clues };
}

/** ¿Existe ya este registro? Solo el de la casa para la que ha firmado el juez. */
export const homeInPlay = (t: HomeTask, room: Pick<RoomState, 'warrant'>) => room.warrant?.suspect === t.suspect;

/** ¿Se puede pedir la orden? A mitad del caso y mientras el juez no haya firmado ninguna. */
export function canAsk(c: Case, room: Pick<RoomState, 'solved' | 'phase' | 'warrant'>): boolean {
  if (!c.home || room.phase !== 'playing' || room.warrant) return false;
  const list = written(c);
  return list.filter((t) => room.solved[t.id]).length >= Math.ceil(list.length * HOME_AT);
}

const first = (name: string) => name.replace(/^(d\.|dña\.|don|doña|dr\.|dra\.)\s+/i, '').split(' ')[0];
const named = (c: Case, text: string) => c.suspects.filter((x) => new RegExp(`(^|[^\\p{L}])${first(x.name).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}([^\\p{L}]|$)`, 'u').test(text)).map((x) => x.id);

export type Weak = 'off' | 'clears';
/** Por qué una pista no le vale al juez contra alguien; nada, si le vale. */
export function weakness(c: Case, clueId: string, suspect: string): Weak | null {
  const d = reportData(c);
  if ((d.clears[suspect] ?? []).includes(clueId)) return 'clears';
  if (d.decoys?.[clueId] === suspect) return null;
  if (suspect === c.solution.suspectId && d.key.includes(clueId)) return null;
  // Una pista que habla de esa persona (y no de todas a la vez) también vale: su motivo, lo que declaró…
  const who = named(c, c.clues[clueId]?.text ?? '');
  return who.includes(suspect) && who.length <= 2 ? null : 'off';
}

/** Lo que dice el juez de dos pistas del tablón. */
export function judge(c: Case, clues: readonly string[], suspect: string): { ok: true } | { ok: false; clue: string; why: Weak } {
  for (const clue of clues) {
    const why = weakness(c, clue, suspect);
    if (why) return { ok: false, clue, why };
  }
  return { ok: true };
}

/** Las pistas con las que se puede pedir: las del tablón, que están a la vista de todos. */
export const warrantClues = (c: Case, room: RoomState) => boardClues(c, room).map((b) => b.clue);
