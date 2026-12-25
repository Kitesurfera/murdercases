// Fase 86: «Suena el teléfono». A mitad de la partida, alguien que sabe algo llama sin decir quién es, y solo suena un
// móvil: el de quien lleva el rol con menos tareas. No dice dónde está, pero detrás de la voz se oye el sitio. Quien
// atiende la llamada cuenta lo que oye; los demás tienen en su móvil la lista de cabinas. Con el número de la buena, la
// patrulla encuentra a la persona y su declaración explica lo que señalaba a un inocente.
// Va en `caseRef.call`, que se fija al empezar: las partidas ya empezadas y los casos tal como están escritos no cambian.
// Puro: vale para el servidor, las pruebas y los seis idiomas.
import { CALL_TEXT } from './callText.js';
import { reportData } from './reportData.js';
import { hashString, rng, type Rng } from './rng.js';
import { caseTwists } from './twists.js';
import { ROLE_IDS, type CallTask, type Case, type CaseRef, type Lang, type RoleId, type RoomState } from './types.js';

export const CALL_TASK = 'x-call';
export const CALL_CLUE = 'c-x-call';
/** Pistas añadidas al empezar (la llamada, el registro): no están en las voces grabadas ni en las de la nube. */
export const unread = (clueId: string) => clueId.startsWith('c-x-');
/** Suena con esta parte de las demás tareas resuelta. */
export const CALL_AT = 0.4;

export const NOISES = ['bells', 'horn', 'gulls', 'glasses', 'dog', 'drill', 'train', 'tram', 'chime', 'sea', 'crowd', 'traffic', 'crickets', 'carousel'] as const;
export type Noise = (typeof NOISES)[number];

/** Los tres ruidos de cada cabina. Los mismos que `PLACES` en tools/calls/build.py, y no hay dos sitios iguales. */
export const PLACES = {
  station: ['train', 'chime', 'crowd'],
  halt: ['train', 'crickets', 'dog'],
  dock: ['horn', 'gulls', 'drill'],
  promenade: ['sea', 'gulls', 'carousel'],
  ferry: ['horn', 'chime', 'crowd'],
  square: ['bells', 'crowd', 'glasses'],
  chapel: ['bells', 'crickets', 'dog'],
  bar: ['glasses', 'crowd', 'tram'],
  fair: ['carousel', 'bells', 'crowd'],
  works: ['drill', 'traffic', 'tram'],
  crossing: ['train', 'traffic', 'dog'],
  lighthouse: ['sea', 'horn', 'gulls'],
} as const satisfies Record<string, readonly [Noise, Noise, Noise]>;
export type CallPlace = keyof typeof PLACES;
export const CALL_PLACES = Object.keys(PLACES) as CallPlace[];

/** Donde no hay cabinas: un faro y un refugio aislados, y 1929. */
const NO_PHONE = /^(punta-negra|ventisca|barcelona-\d)$/;

export const sharedNoises = (a: CallPlace, b: CallPlace) => (PLACES[a] as readonly Noise[]).filter((x) => (PLACES[b] as readonly Noise[]).includes(x)).length;

const shuffled = <T,>(r: Rng, xs: readonly T[]): T[] => {
  const a = [...xs];
  for (let i = a.length - 1; i > 0; i--) {
    const j = r.int(i + 1);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};

/** De quién hablará la llamada: el inocente al que más señuelos apuntan y al que no libra ya el giro del caso. */
function vouched(c: Case): string | undefined {
  const decoys = Object.values(reportData(c).decoys ?? {});
  const freed = caseTwists(c).find((x) => x.kind === 'alibi')?.suspect;
  const n = (id: string) => decoys.filter((x) => x === id).length;
  const list = c.suspects.filter((x) => x.id !== c.solution.suspectId && n(x.id) > 0).sort((a, b) => n(b.id) - n(a.id));
  return (list.find((x) => x.id !== freed) ?? list[0])?.id;
}

/** ¿Puede llevar llamada este caso? */
export const canCall = (c: Case) => c.difficulty >= 2 && !c.tutorial && !c.express && !NO_PHONE.test(c.id) && !!vouched(c);

export function withCall(c: Case, lang: Lang, ref: CaseRef): Case {
  if (!canCall(c)) return c;
  const who = c.suspects.find((x) => x.id === vouched(c))!;
  const T = CALL_TEXT[c.onlyLang ?? lang];
  const r = rng((ref.gen ? ref.gen.seed : hashString(ref.id)) ^ 0xca11);
  const place = shuffled(r, CALL_PLACES)[0];
  // Más cabinas, y más parecidas, cuanto más difícil el caso.
  const n = c.difficulty + 2;
  const rest = shuffled(r, CALL_PLACES.filter((x) => x !== place));
  const near = (x: CallPlace) => (c.difficulty >= 3 ? -1 : 1) * sharedNoises(x, place);
  const like = rest.filter((x) => sharedNoises(x, place) > 0).sort((a, b) => near(a) - near(b));
  const picks = like.slice(0, n - 2);
  const others = shuffled(r, [...picks, ...rest.filter((x) => !picks.includes(x)).slice(0, n - 1 - picks.length)]);
  const used = new Set<string>();
  const number = () => {
    for (;;) {
      const x = String(102 + r.int(890));
      if (used.has(x)) continue;
      used.add(x);
      return x;
    }
  };
  const booths = shuffled(r, [place, ...others]).map((p) => ({ place: p, number: number(), name: T.places[p][0], text: T.places[p][1] }));
  const answer = booths.find((b) => b.place === place)!.number;
  const [a, b, d] = PLACES[place].map((x) => T.noises[x]);
  const load = (role: RoleId) => c.tasks.filter((t) => t.role === role).length;
  const role = [...ROLE_IDS].sort((x, y) => load(x) - load(y))[0];
  const fill = (s: string, v: Record<string, string>) => s.replace(/\{(\w+)\}/g, (_, k: string) => v[k] ?? '');
  const task: CallTask = {
    id: CALL_TASK,
    kind: 'call',
    role,
    icon: '☎️',
    title: T.title,
    after: Math.max(1, Math.ceil(c.tasks.length * CALL_AT)),
    place,
    voice: r.int(3) as 0 | 1 | 2,
    booths,
    answer,
    reveals: [CALL_CLUE],
    hints: [fill(T.hints[0], { a }), fill(T.hints[1], { a, b, c: d })],
  };
  return {
    ...c,
    call: { suspect: who.id },
    tasks: [...c.tasks, task],
    clues: {
      ...c.clues,
      [CALL_CLUE]: { id: CALL_CLUE, text: fill(T.clue, { n: answer, place: T.places[place][0], x: who.name }), headline: fill(T.headline, { x: who.name }) },
    },
  };
}

/** Las tareas que cuentan para el equipo ahora mismo: la llamada no existe hasta que suena, ni el registro hasta que hay orden. */
export const tasksInPlay = (c: Case, room: Pick<RoomState, 'solved' | 'warrant'>) =>
  c.tasks.filter((t) => (t.kind === 'home' ? room.warrant?.suspect === t.suspect : t.kind !== 'call' || !!room.solved[t.id] || Object.keys(room.solved).length >= t.after));

/** La llamada que está sonando o sin resolver, si ya ha llegado. */
export const callNow = (c: Case, room: Pick<RoomState, 'solved' | 'phase' | 'warrant'>): CallTask | undefined =>
  room.phase === 'playing' ? tasksInPlay(c, room).find((t): t is CallTask => t.kind === 'call' && !room.solved[t.id]) : undefined;
