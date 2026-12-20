import type { ToxText } from '../../toxText.js';
import type { ShoeText } from '../../shoeText.js';
import type { DnaText } from '../../dnaText.js';
import type { FibreText } from '../../fibresText.js';
import type { MicroText } from '../../microscopeText.js';
import type { ToolmarkText } from '../../toolmarkText.js';
import type { AntennaText } from '../../antennaText.js';
import type { EnfText } from '../../enfText.js';
import type { CompositeText } from '../../compositeText.js';
import type { BodyZone, PrintPattern, RoleId } from '../../types.js';
import type { BallisticsText, BloodText, DeathText } from '../../forensicText.js';
import type { DigitalText } from '../../digitalText.js';
import type { Hair, Hand, MethodId, MotiveId, SettingId } from '../data.js';
import type { InsectText } from '../../insectText.js';
import type { HiddenText } from './hidden.js';

export type G = 'f' | 'm';
/** Par de formas [masculino, femenino]. */
export type MF = [string, string];

export interface SettingText {
  name: string;
  /** El lugar del crimen, con artículo: «la suite 507». */
  spot: string;
  /** Etiqueta de cámara del lugar del crimen, en mayúsculas. */
  spotCam: string;
  /** Cuatro lugares para coartadas, con artículo. */
  places: [string, string, string, string];
  placeCams: [string, string, string, string];
  titles: [string, string, string];
  tagline: string;
  foundBy: string;
  /** Profesión de la víctima: [masc, fem] ×3 */
  occ: [MF, MF, MF];
  /** Relación de los sospechosos con la víctima o el lugar: [masc, fem] ×6 */
  rels: [MF, MF, MF, MF, MF, MF];
  intro: (a: { victim: string; vg: G; occ: string; time: string; spot: string; foundBy: string }) => string[];
}

export interface MethodText {
  label: string;
  weapons: [string, string, string];
  findings: (weapon: string) => string;
  manual: string;
  clue: (weapon: string) => string;
  item: (weapon: string) => string;
  story: (a: { culprit: string; victim: string; weapon: string; spot: string; time: string }) => string;
}

export interface MotiveText {
  label: string;
  clue: (s: string, v: string, sg: G) => string;
  /** Mensaje en el móvil de la víctima. out = lo envió la víctima. */
  chat: (s: string, v: string, sg: G) => { text: string; out: boolean };
  doc: (s: string, v: string, sg: G) => string;
  story: (s: string, v: string, sg: G) => string;
}

export interface GenText {
  /** Textos de la tarea de manchas de sangre (los comunes a casos generados y escritos). */
  blood: BloodText;
  gun: BallisticsText;
  /** Hora de la muerte por el método compuesto (versión 4). */
  death: DeathText;
  insects: InsectText;
  hidden: HiddenText;
  tox: ToxText;
  shoe: ShoeText;
  /** Versión 10: ADN de la piel de debajo de las uñas. */
  dna: DnaText;
  /** Versión 10: pelos y fibras de la ropa de la víctima. */
  fibres: FibreText;
  /** Versión 11: microscopio de comparación (criminalista). */
  micro: MicroText;
  /** Versión 11: marcas de herramienta (inspector). */
  toolmark: ToolmarkText;
  antenna: AntennaText;
  enf: EnfText;
  composite: CompositeText;
  digital: DigitalText;
  time: (min: number) => string;
  list: (items: string[]) => string;
  /** Arreglos gramaticales finales (contracciones, elisiones…). */
  post?: (s: string) => string;
  /** Número con una cifra decimal en el formato del idioma. */
  num: (x: number) => string;
  height: (cm: number) => string;
  hand: Record<Hand, MF>;
  hair: Record<Hair, { clue: string; note: string }>;
  roleBriefs: Record<RoleId, string>;
  introEnd: (n: number) => string;
  settings: Record<SettingId, SettingText>;
  methods: Record<MethodId, MethodText>;
  motives: Record<MotiveId, MotiveText>;
  tics: [string, string, string, string, string, string, string, string];
  excuses: [string, string, string, string, string, string];

  brief: {
    title: string;
    docTitle: (no: string) => string;
    kFile: string;
    kPlace: string;
    kReported: string;
    kVictim: string;
    reported: (time: string, by: string) => string;
    victim: (name: string, age: number, occ: string) => string;
    suspects: (list: string) => string;
    tip: string;
    clueSuspects: (list: string) => string;
    clueCaseNo: (no: string) => string;
  };
  autopsy: {
    title: string;
    docTitle: string;
    kExam: string;
    kBody: string;
    kAmbient: string;
    wound: (side: Hand, front: boolean) => string;
    rule: string;
    manualTitle: string;
    pocket: (tag: string) => string;
    clueKeyTag: (tag: string) => string;
  };
  cause: { title: string; question: string; hint: string; clue: (label: string) => string };
  tod: { title: string; question: string; hint1: string; hint: (deg: string, hours: string, exam: string) => string; clue: (time: string) => string };
  handTask: { title: string; question: (side: Hand, front: boolean) => string; options: { R: string; L: string; X: string }; hint1: string; hint: string; clue: (h: Hand) => string };
  lab: { title: string; lock: string; prompt: string; hint: string; clue: (type: string) => string };
  locker: { title: string; lock: string; prompt: string; hint: string };
  scene: { title: string; prompt: (n: number) => string; hint: string };
  items: { shoe: (n: number) => string; hair: (h: Hair) => string; smoker: string; sample: string; decoy: string; herring: string };
  /** Pista-señuelo: una nota hallada en la escena que apunta a un inocente con un motivo que no prueba nada. */
  herringClue: (name: string, k?: number) => string;
  clues: {
    // El índice opcional `k` elige una de varias redacciones (versión 8); sin él, o con 0, sale la de siempre.
    shoe: (n: number, k?: number) => string;
    hair: (h: Hair, k?: number) => string;
    smoker: (k?: number) => string;
    sample: (code: string, k?: number) => string;
  };
  phone: { title: string; lock: string; prompt: string; hint: string; chatTitle: string; readTitle: string; outFrom: (v: string) => string };
  cctv: {
    title: string;
    docTitle: string;
    rowAlibi: (name: string, cam: string, to: string) => string;
    rowAway: (name: string, cam: string, to: string) => string;
    rowNear: (name: string, cam: string) => string;
    rowExit: (name: string) => string;
    rowHerring: (name: string, cam: string, k?: number) => string;
    rowFigure: (cam: string, lo: string, hi: string) => string;
    clueAlibi: (name: string, place: string, from: string, to: string) => string;
    clueAway: (name: string, place: string, from: string, to: string) => string;
    clueNear: (name: string, spot: string, time: string) => string;
    clueExit: (name: string, time: string) => string;
    clueHerring: (name: string, spot: string, time: string, k?: number) => string;
    clueFigure: (lo: string, hi: string, time: string) => string;
  };
  victimFile: {
    title: string;
    docTitle: (name: string) => string;
    kBorn: string;
    kJob: string;
    kAge: string;
    note: (spot: string) => string;
    tip: string;
    clueBirth: (name: string, d: number, m: number, y: number) => string;
  };
  records: {
    title: string;
    docTitle: string;
    head: [string, string, string, string, string, string];
    note: string;
    clue: (rows: string[]) => string;
    row: (name: string, g: G, hand: Hand, shoe: number, blood: string, height: string, phone: string) => string;
  };
  safe: { title: string; lock: string; prompt: string; hint: string; readTitle: string; docTitle: string };
  notes: {
    title: string;
    docTitle: string;
    line: (name: string, g: G, hair: Hair, smoker: boolean, tic: string) => string;
    clue: (lines: string[]) => string;
  };
  statements: {
    title: string;
    docTitle: string;
    alibi: (place: string, from: string, g: G) => string;
    alone: (place: string, g: G) => string;
    clueAlibi: (name: string, place: string) => string;
    clueAlone: (name: string, place: string, g: G) => string;
  };
  confront: {
    title: (name: string) => string;
    culpritStatement: (place: string, spot: string) => string;
    culpritReply: (victim: string, vg: G) => string;
    culpritClue: (name: string, place: string, victim: string) => string;
    liarStatement: (place: string) => string;
    liarReply: (place: string, excuse: string) => string;
    liarClue: (name: string, place: string) => string;
    hint: (name: string) => string;
  };
  /** Segundo nivel de ayuda (más concreto que el primero). */
  hint2: {
    cause: (findings: string) => string;
    lab: string;
    locker: string;
    scene: (n: number) => string;
    phone: string;
    safe: string;
    confront: (name: string) => string;
  };
  timeline: {
    title: string;
    prompt: string;
    hint1: string;
    hint2: (first: string, last: string) => string;
    clue: (n: number, tod: string) => string;
    /** Versión 4: con la ventana de la muerte en vez de una hora. */
    clueWindow: (n: number, from: string, to: string) => string;
    ev: {
      tod: (victim: string) => string;
      found: (by: string) => string;
      chatIn: (s: string, victim: string) => string;
      chatOut: (victim: string, s: string) => string;
      seen: (name: string, place: string) => string;
      near: (name: string, spot: string) => string;
      exit: (name: string) => string;
      herring: (name: string, spot: string, k?: number) => string;
      figure: () => string;
      call: (s: string, victim: string) => string;
    };
  };
  calls: {
    title: string;
    prompt: string;
    docTitle: string;
    row: (phone: string, minutes: number) => string;
    hint1: string;
    hint2: string;
    clue: (name: string, victim: string, time: string) => string;
  };
  diorama: {
    title: string;
    prompt: string;
    lock: string;
    hint1: string;
    hint2: string;
    clue: (seal: string) => string;
  };
  body: {
    title: string;
    prompt: string;
    zones: Record<BodyZone, string>;
    main: Record<MethodId, string>;
    normal: Record<BodyZone, string>;
    decoys: { abdomen: string; arms: string };
    nails: string;
    hint1: string;
    hint2: (n: number) => string;
  };
  interview: {
    title: (name: string) => string;
    qWhere: string;
    qHeard: string;
    qSaw: string;
    qVictim: string;
    qPress: string;
    qConfirm: string;
    heard: (spot: string, time: string) => string;
    saw: (name: string, place: string, time: string) => string;
    clueHeard: (name: string, spot: string, time: string) => string;
    clueSaw: (name: string, other: string, place: string, time: string) => string;
    victimReply: Record<MotiveId, (victim: string, g: G) => string>;
    pressReply: string;
    confirmYes: (place: string) => string;
    confirmNo: (g: G) => string;
    lawyer: string;
    hint1: string;
    hint2: string;
  };
  prints: {
    title: string;
    prompt: string;
    names: Record<PrintPattern, string>;
    describe: Record<PrintPattern, string>;
    clue: (name: string) => string;
    note: (name: string) => string;
    hint1: string;
  };
  cipher: {
    title: string;
    prompt: string;
    item: string;
    keyClue: (n: number) => string;
    plain: (time: string, spot: string) => string;
    clue: (time: string, spot: string) => string;
    event: (victim: string, spot: string) => string;
    hint1: string;
    hint2: string;
  };
  frames: {
    title: string;
    prompt: string;
    cam: (spotCam: string) => string;
    qHeight: string;
    qTime: (spot: string) => string;
    clueEnter: (time: string, spot: string) => string;
    hint1: string;
    hint2Height: string;
    hint2Time: string;
  };
  press: { title: string; docTitle: string; body: (victim: string, vg: G, occ: string, setting: string) => string[]; clue: (victim: string) => string };
  /** dim recibe el valor en bruto: 'L'/'R', talla, grupo, id de pelo, altura formateada. */
  story: { evidence: (items: string[]) => string; dim: Record<'hand' | 'shoe' | 'blood' | 'hair' | 'height' | 'smoker', (v: string) => string> };
  /** Titulares del corcho de la tele (fase 47). */
  heads: GenHeads;
}

/**
 * Titulares del corcho de la tele (fase 47): 3–8 palabras por pista pública, sin la hora (la tele la pone
 * aparte). El arma, el casquillo, la pisada y el cabello usan las etiquetas de la escena (`methods[].item`, `items`).
 */
export interface GenHeads {
  /** Nombres de pila. */
  suspects: (firsts: string[]) => string;
  cause: (label: string) => string;
  tod: string;
  insects: string;
  tox: (drug: string) => string;
  bpa: (posture: string, blows: number) => string;
  range: (label: string) => string;
  traj: (posture: string) => string;
  hand: (h: Hand) => string;
  blood: (type: string) => string;
  smoker: string;
  /** Las tres redacciones de `herringClue`. */
  herring: (name: string, k: number) => string;
  dna: (name: string) => string;
  micro: (name: string) => string;
  tool: (name: string) => string;
  print: (pattern: string) => string;
  motive: (name: string, label: string) => string;
  photoFake: (name: string) => string;
  photoTrue: (name: string, place: string) => string;
  antenna: (name: string) => string;
  enf: (name: string) => string;
  /** Coartada (o lejos) de las cámaras. */
  camAt: (name: string, place: string) => string;
  camNear: (name: string, spot: string) => string;
  camExit: (name: string) => string;
  /** Las tres redacciones de `cctv.clueHerring`. */
  camHerring: (name: string, spot: string, k: number) => string;
  figure: (lo: string, hi: string) => string;
  enter: (spot: string) => string;
  meeting: (spot: string) => string;
  call: (name: string) => string;
  birth: (d: number, m: number, y: number) => string;
  press: (victim: string) => string;
  sig: (name: string) => string;
  /** Con la etiqueta de la impresora o la máquina, entre comillas como en la pista. */
  dots: (printer: string) => string;
  type: (machine: string) => string;
  uv: (name: string) => string;
  composite: string;
  saw: (name: string, other: string, place: string) => string;
  heard: (name: string) => string;
  saidAlibi: (name: string, place: string) => string;
  saidAlone: (name: string, place: string, g: G) => string;
  confCulprit: (name: string, victim: string) => string;
  confLiar: (name: string, place: string) => string;
  /** Cuántos no tienen coartada de las cámaras a la hora del crimen. */
  chrono: (n: number) => string;
}
