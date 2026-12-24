import {
  POSTURES,
  type BloodSpec,
  type Block,
  type BodyMark,
  type BodyZone,
  type Carved,
  type Case,
  type CaseReportData,
  type Clue,
  type DioramaSpec,
  type ExifPhoto,
  type Frame,
  type MsgRow,
  type Option,
  type Person,
  type PrintPattern,
  type RangeSpec,
  type Task,
  type TrajectorySpec,
  type UvRow,
} from '../types.js';
import { bloodAnswer, bloodLayout } from '../blood.js';
import { RANGE_LIMITS, rangeAnswer, trajectoryLayout } from '../ballistics.js';
import { deathTask, gunshotTask, rangeLabel, trajectoryTask } from '../forensicText.js';
import { isSummer, unixOf } from '../digital.js';
import { exifTask, patternTask, recoverTask } from '../digitalText.js';
import { machineDefects } from '../documents.js';
import { DOC_TEXT, dayMonth, handTime, printTask, signatureTask, typewriterTask, uvTask } from '../docText.js';
import { insectWhen, insectsTask, weekday } from '../insectText.js';
import { toxDelta } from '../tox.js';
import { toxClue, toxTask } from '../toxText.js';
import { shoeClue, shoeTask } from '../shoeText.js';
import { dnaTask } from '../dnaText.js';
import { fibreClue, fibreTask } from '../fibresText.js';
import { microTask } from '../microscopeText.js';
import { markTool } from '../toolmark.js';
import { toolmarkClue, toolmarkTask } from '../toolmarkText.js';
import { photoMarks, photoTask } from '../photoText.js';
import { antennaTask } from '../antennaText.js';
import { enfTask } from '../enfText.js';
import { compositePlan } from '../composite.js';
import { compositeClue, compositeKeys, compositeTask } from '../compositeText.js';
import { caesar, plainLetters } from '../engine.js';
import { rng } from '../rng.js';
import { FEMALE, MALE, SURNAMES, lengthBucket, methodsFor, SETTING_AMBIENCE, SETTING_DIORAMA, SETTING_META, SETTING_OUTFITS, WEAPON_EMOJI, type Dim, type MethodId } from './data.js';
import { matches, usesComposite, usesDocuments, type Skeleton, type SSuspect } from './skeleton.js';
import type { GenText } from './text/types.js';

const pad2 = (n: number) => String(n).padStart(2, '0');
const round5 = (n: number) => Math.round(n / 5) * 5;

function deepMap<T>(v: T, fn: (s: string) => string): T {
  if (typeof v === 'string') return fn(v) as T;
  if (Array.isArray(v)) return v.map((x) => deepMap(x, fn)) as T;
  if (v && typeof v === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, x] of Object.entries(v)) out[k] = deepMap(x, fn);
    return out as T;
  }
  return v;
}

export function renderCase(s: Skeleton, T: GenText): Case {
  const c = renderRaw(s, T);
  return T.post ? deepMap(c, T.post) : c;
}

function renderRaw(s: Skeleton, T: GenText): Case {
  const st = T.settings[s.setting];
  const meta = SETTING_META[s.setting];
  const id = `gen-${s.p.seed.toString(36)}`;
  const time = T.time;
  const v = s.victim;
  const victimOcc = st.occ[v.occ][v.g === 'f' ? 1 : 0];
  const sus = s.suspects;
  const culprit = sus[s.culprit];
  const rel = (x: SSuspect) => st.rels[x.rel][x.g === 'f' ? 1 : 0];
  const placeOf = (i: number) => st.places[i];
  const camOf = (i: number) => st.placeCams[i];
  const weaponName = T.methods[s.method].weapons[s.weapon];

  const clues: Record<string, Clue> = {};
  // Titulares del corcho de la tele (fase 47): solo texto, no tiran dados.
  const HL = T.heads;
  // En los titulares basta el nombre de pila si nadie más del caso se llama igual: caben más grandes en la tele.
  const firstCount = new Map<string, number>();
  for (const x of [v, ...sus]) firstCount.set(x.name.split(' ')[0], (firstCount.get(x.name.split(' ')[0]) ?? 0) + 1);
  const nm = (name: string) => (firstCount.get(name.split(' ')[0]) === 1 ? name.split(' ')[0] : name);
  const hl = (headline: string, extra: Partial<Clue> = {}): Partial<Clue> => ({ ...extra, headline });
  const add = (cid: string, text: string, priv = false, extra: Partial<Clue> = {}) => {
    clues[cid] = { id: cid, text, ...(priv ? { private: true } : {}), ...extra };
    return cid;
  };
  // Informe final (fase 42): señuelos y testigos que dejan libre a alguien. Solo se anota: no tira dados.
  const decoys: Record<string, string> = {};
  const vouch = new Map<string, string[]>();
  const vouchFor = (sid: string, cid: string) => vouch.set(sid, [...(vouch.get(sid) ?? []), cid]);
  // Variedad de redacción (versión 8): elige una de varias redacciones por semilla, con un hash propio por tipo de pista
  // para que no vayan siempre a la par. En las versiones 1 a 7 devuelve siempre 0: esos casos salen byte a byte como antes.
  const phrasing = (salt: number, n = 3) => ((s.p.v ?? 1) >= 8 ? rng(s.p.seed ^ salt).int(n) : 0);
  // Segunda secuencia aleatoria: lo añadido en la fase 2 no altera el esqueleto de casos ya asignados.
  const r2 = rng(s.p.seed ^ 0x2f2f2f);
  /** Hechos con hora para la tarea de cronología del inspector. */
  const events: { at: number; label: string; req: string }[] = [];

  // Minijuegos opcionales: uno por nivel de dificultad (desde v6, uno menos si el caso es corto y uno más si es
  // largo). La cámara es obligatoria si la estatura es prueba.
  type Module = 'calls' | 'cipher' | 'prints' | 'frames';
  const forced: Module[] = s.dims.includes('height') ? ['frames'] : [];
  const nMods = Math.max(0, Math.min(4, s.p.difficulty + ((s.p.v ?? 1) >= 6 ? lengthBucket(s.p.difficulty, s.p.minutes) : 0)));
  const mods = new Set<Module>([
    ...forced,
    ...r2.shuffle((['calls', 'cipher', 'prints', 'frames'] as Module[]).filter((m) => !forced.includes(m))).slice(0, Math.max(0, nMods - forced.length)),
  ]);
  const shift = r2.range(3, 23);
  const patternSet: PrintPattern[] = s.p.difficulty <= 2 ? ['arch', 'loop', 'whorl'] : ['arch', 'tented', 'loop', 'whorl', 'double'];
  const prints = new Map(sus.map((x) => [x.id, r2.pick(patternSet)]));
  const tasks: Task[] = [];

  const suspectList = T.list(sus.map((x) => `${x.name} (${rel(x)})`));
  // Versión 8: el cuerpo escondido, hallado días después.
  const hid = s.hidden;
  const H = T.hidden;

  // ---------- Inspector: parte inicial ----------
  tasks.push({
    id: 'g-brief',
    role: 'inspector',
    kind: 'read',
    icon: '📋',
    title: T.brief.title,
    reveals: [add('c-suspects', T.brief.clueSuspects(suspectList), false, hl(HL.suspects(sus.map((x) => nm(x.name).split(' ')[0]))))],
    doc: {
      style: 'report',
      title: T.brief.docTitle(s.codes.caseNo),
      blocks: [
        {
          t: 'kv',
          rows: [
            [T.brief.kFile, s.codes.caseNo],
            [T.brief.kPlace, `${st.name} · ${hid ? H.hideouts[s.setting] : st.spot}`],
            [T.brief.kReported, hid ? H.reported(hid.days, time(hid.found), st.foundBy) : T.brief.reported(time(s.found), st.foundBy)],
            [T.brief.kVictim, T.brief.victim(v.name, v.age, victimOcc)],
          ],
        },
        { t: 'p', text: T.brief.suspects(suspectList) },
        { t: 'tip', text: T.brief.tip },
      ],
    },
  });

  if (hid) events.push({ at: hid.days * 1440 + hid.found, label: H.evFound(st.foundBy, hid.days), req: 'g-brief' });
  else events.push({ at: s.found, label: T.timeline.ev.found(st.foundBy), req: 'g-brief' });
  // Con la ventana de la muerte (versión 4) la hora exacta no se sabe: la muerte no entra en la cronología.
  if (!s.window) events.push({ at: s.tod, label: T.timeline.ev.tod(v.name), req: 'g-tod' });

  // ---------- Inspector: maqueta 3D (RA) con el precinto que abre el maletín del criminalista ----------
  let seal = String(r2.range(1000, 9899));
  while ([s.codes.caseNo, s.codes.sample].includes(seal)) seal = String(r2.range(1000, 9899));
  const plate = String(r2.range(10, 99) * (r2.bool() ? 10 : 1) + r2.int(10));
  const room: DioramaSpec = {
    kind: 'room',
    seed: s.p.seed ^ 0xd10,
    palette: SETTING_DIORAMA[s.setting].palette,
    props: SETTING_DIORAMA[s.setting].props,
    tents: 3 + s.p.difficulty,
    seal,
    plate: plate === seal ? '13' : plate,
  };
  tasks.push({
    id: 'g-diorama',
    role: 'inspector',
    kind: 'diorama',
    icon: '🧊',
    title: T.diorama.title,
    prompt: T.diorama.prompt,
    lock: T.diorama.lock,
    scene: room,
    answer: seal,
    hints: [T.diorama.hint1, T.diorama.hint2],
    reveals: [add('c-seal', T.diorama.clue(seal), true)],
  });

  // Versión 11: marcas de herramienta del inspector. En la escena (la maqueta) está lo que se forzó: el molde de la marca
  // frente a las herramientas requisadas a los sospechosos.
  if (s.toolmark) {
    const TM = T.toolmark;
    tasks.push(
      toolmarkTask(TM, {
        id: 'g-tool',
        toolmark: s.toolmark,
        names: Object.fromEntries(sus.map((x) => [x.id, x.name])),
        requires: ['g-diorama'],
        reveals: [add('c-tool', toolmarkClue(TM, s.toolmark, culprit.name, phrasing(0x70a2, 2)), false, hl(HL.tool(nm(culprit.name))))],
      }),
    );
  }

  // ---------- Forense ----------
  const ambient = 18 + (s.p.seed % 5);
  // Versión 4: las temperaturas y la hora de la muerte van en su propia tarea (método compuesto).
  const autopsyBlocks: Block[] = hid
    ? [
        {
          t: 'kv',
          rows: [
            [H.kFound, H.foundDays(hid.days)],
            [T.autopsy.kExam, time(hid.exam)],
            [T.autopsy.kBody, H.bodyAmbient],
            [H.kStomach, H.stomach(hid.pct)],
            [H.kMeal, time(hid.meal)],
          ],
        },
        { t: 'note', text: H.rule },
      ]
    : s.death
    ? [{ t: 'kv', rows: [[T.autopsy.kExam, time(s.exam)]] }]
    : [
        {
          t: 'kv',
          rows: [
            [T.autopsy.kExam, time(s.exam)],
            [T.autopsy.kBody, `${T.num(37 - s.hours)} °C`],
            [T.autopsy.kAmbient, `${ambient} °C`],
          ],
        },
        { t: 'note', text: T.autopsy.rule },
      ];
  autopsyBlocks.push({ t: 'h', text: T.autopsy.manualTitle });
  const methods = methodsFor(s.p.v);
  autopsyBlocks.push({ t: 'list', items: methods.map((m) => `${T.methods[m].label}: ${T.methods[m].manual}`) });

  tasks.push({
    id: 'g-autopsy',
    role: 'forensic',
    kind: 'read',
    icon: '🩻',
    title: T.autopsy.title,
    reveals: [],
    doc: { style: 'report', title: T.autopsy.docTitle, blocks: autopsyBlocks },
  });

  // Disparo: en la cabeza o en el pecho, según el caso.
  const shotZone = (s.p.seed >> 5) & 1 ? 'chest' : 'head';
  const mainZone: BodyZone = ({ blunt: 'head', stab: 'chest', poison: 'abdomen', strangle: 'neck', fall: 'legs', shot: shotZone } as const)[s.method];
  // Las uñas cuentan si hay muestra de sangre ajena o, en la versión 10, piel para el ADN (se defendió arañando).
  const relevant: BodyZone[] = [mainZone, 'pocket', ...(s.dims.includes('blood') || s.dna ? (['hands'] as BodyZone[]) : [])];
  const zones: BodyZone[] = ['head', 'neck', 'chest', 'abdomen', 'arms', 'hands', 'legs', 'pocket'];
  const decoyZone = r2.pick(['abdomen', 'arms'] as const);
  tasks.push({
    id: 'g-body',
    role: 'forensic',
    kind: 'body',
    icon: '🫀',
    title: T.body.title,
    prompt: T.body.prompt,
    regions: zones.map((z) => ({
      id: z,
      label: T.body.zones[z],
      finding:
        z === mainZone
          ? `${T.body.main[s.method]}${s.wound ? ` ${T.autopsy.wound(s.wound.side, s.wound.front)}` : ''}`
          : z === 'pocket'
            ? T.autopsy.pocket(s.codes.keyTag)
            : z === 'hands' && relevant.includes('hands')
              ? T.body.nails
              : z === decoyZone
                ? T.body.decoys[decoyZone]
                : T.body.normal[z],
    })),
    answer: relevant,
    marks: bodyMarks(s.method, s.wound, mainZone, decoyZone, relevant.includes('hands'), s.victim.avatar, s.codes.keyTag),
    hints: [T.body.hint1, T.body.hint2(relevant.length)],
    reveals: [add('c-keytag', T.autopsy.clueKeyTag(s.codes.keyTag), true)],
  });

  const methodOptions: Option[] = methods.map((m) => ({ id: `m-${m}`, label: T.methods[m].label }));
  tasks.push({
    id: 'g-cause',
    role: 'forensic',
    kind: 'choice',
    icon: '💀',
    requires: ['g-body'],
    title: T.cause.title,
    question: T.cause.question,
    options: methodOptions,
    answer: `m-${s.method}`,
    hints: [T.cause.hint, T.hint2.cause(T.methods[s.method].findings(weaponName))],
    reveals: [add('c-cause', T.cause.clue(T.methods[s.method].label), false, hl(HL.cause(T.methods[s.method].label)))],
  });

  // Versión 10: ADN del forense. La piel de debajo de las uñas (las uñas salen en el examen del cuerpo) frente a las
  // referencias de los sospechosos; la que cabe entera es la del culpable.
  if (s.dna) {
    const D = T.dna;
    tasks.push(
      dnaTask(D, {
        id: 'g-dna',
        dna: s.dna,
        names: Object.fromEntries(sus.map((x) => [x.id, x.name])),
        requires: ['g-body'],
        reveals: [add('c-dna', D.clue(culprit.name, phrasing(0xd7a2, 2)), false, hl(HL.dna(nm(culprit.name))))],
      }),
    );
  }

  if (hid) {
    // El estómago da la hora (en Inspector y Leyenda, con media hora de margen) y los insectos, el día.
    const hours = T.num((100 - hid.pct) / 20);
    tasks.push({
      id: 'g-tod',
      role: 'forensic',
      kind: 'choice',
      icon: '🍽️',
      requires: ['g-autopsy'],
      title: H.title,
      question: H.question,
      options: s.todOptions.map((m) => ({ id: `t${m}`, label: time(m) })),
      answer: `t${s.tod}`,
      hints: [H.hint1, H.hint(hid.pct, hours, time(hid.meal))],
      reveals: [
        s.window
          ? add('c-tod', T.death.clue(time(s.window.from), time(s.window.to)), false, hl(HL.tod, { time: s.window.from, until: s.window.to, tod: true }))
          : add('c-tod', T.tod.clue(time(s.tod)), false, hl(HL.tod, { time: s.tod, tod: true })),
      ],
    });
    const I = T.insects;
    tasks.push(insectsTask(I, { id: 'g-insects', insects: hid.insects, requires: ['g-autopsy'], reveals: [add('c-insects', I.clue(insectWhen(I, hid.insects)), false, hl(HL.insects))] }));
  } else if (s.death && s.window)
    tasks.push(
      deathTask(T.death, {
        id: 'g-tod',
        death: s.death,
        requires: ['g-autopsy'],
        reveals: [add('c-tod', T.death.clue(time(s.window.from), time(s.window.to)), false, hl(HL.tod, { time: s.window.from, until: s.window.to, tod: true }))],
      }),
    );
  else tasks.push({
    id: 'g-tod',
    role: 'forensic',
    kind: 'choice',
    icon: '🌡️',
    requires: ['g-autopsy'],
    title: T.tod.title,
    question: T.tod.question,
    options: s.todOptions.map((m) => ({ id: `t${m}`, label: time(m) })),
    answer: `t${s.tod}`,
    hints: [T.tod.hint1, T.tod.hint(T.num(s.hours), T.num(s.hours), time(s.exam))],
    reveals: [add('c-tod', T.tod.clue(time(s.tod)), false, hl(HL.tod, { time: s.tod, tod: true }))],
  });

  // Versión 8: la víctima estaba sedada. La toxicología dice cuánto antes de morir se lo dieron (y, con la hora de la
  // muerte, a qué hora).
  if (s.tox) {
    const X = T.tox;
    const dt = toxDelta(s.tox);
    const w = s.window;
    tasks.push(
      toxTask(X, {
        id: 'g-tox',
        tox: s.tox,
        requires: ['g-autopsy'],
        reveals: [add('c-tox', toxClue(X, s.tox, w ?? { at: s.tod }), false, hl(HL.tox(X.names[s.tox.target]), w ? { time: w.from - dt, until: w.to - dt } : { time: s.tod - dt }))],
      }),
    );
    if (!w) events.push({ at: s.tod - dt, label: X.event(v.name, X.names[s.tox.target]), req: 'g-tox' });
  }

  // Versión 2 del generador: análisis de manchas de sangre en los casos de golpes (el primer golpe casi no
  // salpica; las puñaladas no suelen dejar salpicadura de impacto, así que no la llevan).
  // Secuencia aleatoria propia: no cambia nada de lo que ya generaba la versión 1.
  // La sangre y los disparos de la sala también salen en las fotos de la escena (versión 12).
  let roomBlood: BloodSpec | undefined;
  let roomGun: TrajectorySpec | undefined;
  if ((s.p.v ?? 1) >= 2 && s.method === 'blunt') {
    const r3 = rng(s.p.seed ^ 0xb100d5);
    const blood: BloodSpec = {
      seed: s.p.seed ^ 0xb1,
      posture: r3.pick(POSTURES),
      wound: 'head',
      stains: Math.min(5, 2 + s.p.difficulty),
      castoff: 1 + r3.int(3),
      calc: s.p.difficulty >= 3 ? 'manual' : 'auto',
    };
    roomBlood = blood;
    const lay = bloodLayout(room, blood);
    const B = T.blood;
    const label = B.postures[POSTURES.indexOf(blood.posture)];
    const blows = B.blowsHit.replace('{n}', String(blood.castoff + 1));
    tasks.push({
      id: 'g-blood',
      role: 'forensic',
      kind: 'blood',
      icon: '🩸',
      requires: ['g-body'],
      title: B.title,
      prompt: blood.castoff > 0 ? B.promptCast : B.prompt,
      room,
      blood,
      options: POSTURES.map((id, i) => ({ id, label: B.postures[i] })),
      blows: B.blowsHit,
      answer: bloodAnswer(blood),
      hints: [B.hintMeasure, blood.wound === 'head' ? B.hintHead : B.hintChest, ...(blood.castoff > 0 ? [B.hintCast] : [])],
      reveals: [add('c-bpa', B.clue(label, T.num(Math.round(lay.origin.h * 10) / 10), blows), false, hl(HL.bpa(label, blood.castoff + 1)))],
    });
  }

  // Versión 3 del generador: balística en los casos de disparo. El forense saca la distancia de disparo de
  // la herida y el criminalista, la postura del tirador por las trayectorias (y, con ventana, el lado y el orden
  // de los disparos). Secuencia aleatoria propia: no cambia nada de lo que ya generaban las versiones anteriores.
  if ((s.p.v ?? 1) >= 3 && s.method === 'shot') {
    const r4 = rng(s.p.seed ^ 0xba11);
    const G = T.gun;
    const weapon: RangeSpec['weapon'] = s.weapon === 1 ? 'pistol' : 'revolver';
    const lim = RANGE_LIMITS[weapon];
    const kind = r4.pick(['contact', 'close', 'intermediate', 'intermediate', 'distant'] as const);
    const cm = kind === 'contact' ? 0 : kind === 'close' ? r4.range(8, lim.soot - 4) : kind === 'intermediate' ? r4.range(lim.soot + 6, lim.stipple - 6) : r4.range(150, 400);
    const range: RangeSpec = { seed: s.p.seed ^ 0x6a5, cm, weapon, zone: shotZone, calc: s.p.difficulty >= 3 ? 'manual' : 'auto' };
    tasks.push(gunshotTask(G, { id: 'g-range', range, requires: ['g-body'], reveals: [add('c-range', G.rangeClue(rangeLabel(G, rangeAnswer(range))), false, hl(HL.range(rangeLabel(G, rangeAnswer(range)))))] }));
    const gun: TrajectorySpec = {
      seed: s.p.seed ^ 0x7a3,
      posture: r4.pick(POSTURES),
      holes: s.p.difficulty >= 3 ? 3 : 2,
      calc: s.p.difficulty >= 3 ? 'manual' : 'auto',
      ...(s.p.difficulty >= 2 ? { glass: { from: r4.bool() ? ('in' as const) : ('out' as const), first: r4.bool() ? ('A' as const) : ('B' as const) } } : {}),
    };
    roomGun = gun;
    const shooter = trajectoryLayout(room, gun).shooter;
    const posture = G.postures[POSTURES.indexOf(gun.posture)];
    const glass = gun.glass ? `${gun.glass.from === 'in' ? G.glassIn : G.glassOut}, ${G.glassFirst.replace('{x}', gun.glass.first)}` : undefined;
    tasks.push(trajectoryTask(G, { id: 'g-traj', room, gun, requires: ['g-locker'], reveals: [add('c-traj', G.trajClue(posture, T.num(Math.round(shooter.h * 10) / 10), glass), false, hl(HL.traj(posture)))] }));
  }

  if (s.dims.includes('hand') && s.wound) {
    tasks.push({
      id: 'g-hand',
      role: 'forensic',
      kind: 'choice',
      icon: '✋',
      requires: ['g-body'],
      title: T.handTask.title,
      question: T.handTask.question(s.wound.side, s.wound.front),
      options: [
        { id: 'R', label: T.handTask.options.R },
        { id: 'L', label: T.handTask.options.L },
        { id: 'X', label: T.handTask.options.X },
      ],
      answer: s.killer.hand,
      hints: [T.handTask.hint1, T.handTask.hint],
      reveals: [add('c-hand', T.handTask.clue(s.killer.hand), false, hl(HL.hand(s.killer.hand)))],
    });
  }

  if (s.dims.includes('blood')) {
    tasks.push({
      id: 'g-lab',
      role: 'forensic',
      kind: 'code',
      icon: '🧪',
      title: T.lab.title,
      lock: T.lab.lock,
      prompt: T.lab.prompt,
      answer: s.codes.sample,
      hints: [T.lab.hint, T.hint2.lab],
      reveals: [add('c-blood', T.lab.clue(s.killer.blood), false, hl(HL.blood(s.killer.blood)))],
    });
  }

  // ---------- Criminalista ----------
  tasks.push({
    id: 'g-locker',
    role: 'csi',
    kind: 'code',
    icon: '🧰',
    title: T.locker.title,
    lock: T.locker.lock,
    prompt: T.locker.prompt,
    answer: seal,
    hints: [T.locker.hint, T.hint2.locker],
    reveals: [],
  });

  const sceneRng = rng(s.p.seed ^ 0x5eed);
  // Versión 11: con el microscopio, el arma no está (se la llevó quien disparó); en su sitio queda el casquillo.
  const items: { id: string; emoji: string; label: string; clue?: string }[] = [
    s.micro
      ? { id: 'weapon', emoji: '🔩', label: T.micro.casingItem, clue: 'c-weapon' }
      : { id: 'weapon', emoji: WEAPON_EMOJI[s.method][s.weapon], label: T.methods[s.method].item(weaponName), clue: 'c-weapon' },
  ];
  add('c-weapon', s.micro ? T.micro.casingClue : T.methods[s.method].clue(weaponName), false, hl(s.micro ? T.micro.casingItem : T.methods[s.method].item(weaponName)));
  // La talla suele salir de un dato suelto en la escena; en la versión 8, de la tarea de huella de calzado (abajo).
  if (s.dims.includes('shoe') && !s.shoe) items.push({ id: 'shoe', emoji: '👞', label: T.items.shoe(s.killer.shoe), clue: add('c-shoe', T.clues.shoe(s.killer.shoe, phrasing(0x5401)), false, hl(T.items.shoe(s.killer.shoe))) });
  // En la versión 10, si hay pelos y fibras, el color del pelo sale de esa tarea (abajo), no de un dato suelto.
  if (s.dims.includes('hair') && !s.fibres) items.push({ id: 'hair', emoji: '🧵', label: T.items.hair(s.killer.hair), clue: add('c-hair', T.clues.hair(s.killer.hair, phrasing(0x8a12)), false, hl(T.items.hair(s.killer.hair))) });
  if (s.dims.includes('smoker')) items.push({ id: 'butt', emoji: '🚬', label: T.items.smoker, clue: add('c-smoker', T.clues.smoker(phrasing(0x5309)), false, hl(HL.smoker)) });
  if (s.dims.includes('blood')) items.push({ id: 'sample', emoji: '🩸', label: T.items.sample, clue: add('c-sample', T.clues.sample(s.codes.sample, phrasing(0x5a3b)), true) });
  if (mods.has('cipher')) items.push({ id: 'note', emoji: '📝', label: T.cipher.item, clue: add('c-cipherkey', T.cipher.keyClue(shift), true) });
  const decoyEmoji = sceneRng.shuffle(meta.decoys).slice(0, s.decoys);
  decoyEmoji.forEach((e, i) => items.push({ id: `decoy${i}`, emoji: e, label: T.items.decoy }));
  // Pista-señuelo (versión 8): una nota en la escena que apunta a un inocente con un motivo que no prueba nada. No toca
  // la unicidad de la solución (que solo mira coartada y pruebas físicas), solo despista. En v<8 no se añade.
  if ((s.p.v ?? 1) >= 8) {
    const innocents = sus.filter((x) => x.id !== culprit.id);
    const who = rng(s.p.seed ^ 0x5be1).pick(innocents);
    items.push({ id: 'herring-note', emoji: '📄', label: T.items.herring, clue: add('c-herring', T.herringClue(who.name, phrasing(0x5be2, 3)), false, hl(HL.herring(nm(who.name), phrasing(0x5be2, 3)))) });
    decoys['c-herring'] = who.id;
    // Versión 9, solo Leyenda: una segunda nota-señuelo sobre otro inocente, para espesar el ruido arriba. Solo si queda
    // hueco en la rejilla de la escena (12 casillas); como las anteriores, no toca la unicidad de la solución.
    if ((s.p.v ?? 1) >= 9 && s.p.difficulty >= 4 && items.length < 12) {
      const rest = innocents.filter((x) => x.id !== who.id);
      if (rest.length > 0) {
        const who2 = rng(s.p.seed ^ 0x5be3).pick(rest);
        items.push({ id: 'herring-note-2', emoji: '📄', label: T.items.herring, clue: add('c-herring-2', T.herringClue(who2.name, phrasing(0x5be4, 3)), false, hl(HL.herring(nm(who2.name), phrasing(0x5be4, 3)))) });
        decoys['c-herring-2'] = who2.id;
      }
    }
  }

  // Posiciones repartidas en una rejilla para que no se solapen.
  const cells = sceneRng.shuffle(Array.from({ length: 12 }, (_, i) => i));
  const placed = items.map((it, i) => {
    const cell = cells[i];
    const cx = cell % 4;
    const cy = Math.floor(cell / 4);
    return {
      id: it.id,
      emoji: it.emoji,
      label: it.label,
      x: 12 + cx * 25 + sceneRng.range(-6, 6),
      y: 22 + cy * 27 + sceneRng.range(-6, 6),
    };
  });
  tasks.push({
    id: 'g-scene',
    role: 'csi',
    kind: 'search',
    icon: '🔦',
    requires: ['g-locker'],
    title: T.scene.title,
    prompt: T.scene.prompt(placed.length),
    hints: [T.scene.hint, T.hint2.scene(placed.length)],
    scene: { bg: meta.bg, props: meta.props, items: placed },
    reveals: items.filter((i) => i.clue).map((i) => i.clue!),
  });

  // Versión 12: reportaje fotográfico de la escena (criminalista). Con los marcadores ya puestos tras la búsqueda, de
  // cada uno un plano general, uno medio y un detalle con escala, en la sala de la maqueta con su sangre y sus disparos.
  // Desde Detective y salvo en los casos cortos (es largo de hacer): dos marcadores en Detective y tres más arriba. No
  // da pista (documenta la escena) y no tira de ninguna secuencia aleatoria: lo anterior sale igual.
  if ((s.p.v ?? 1) >= 12 && s.p.difficulty >= 2 && lengthBucket(s.p.difficulty, s.p.minutes) >= 0) {
    tasks.push(
      photoTask(T.digital.lang, {
        id: 'g-shots',
        room,
        blood: roomBlood,
        gun: roomGun,
        marks: photoMarks(room, s.p.difficulty >= 3 ? 3 : 2),
        requires: ['g-scene'],
        reveals: [],
      }),
    );
  }

  // Versión 8: huella de calzado del criminalista. El modelo (catálogo), el desgaste y la estatura por el paso, y la
  // talla por la longitud (la misma que el dato suelto que sustituye). Requiere el maletín abierto, como la escena.
  if (s.shoe) {
    const SH = T.shoe;
    tasks.push(shoeTask(SH, { id: 'g-shoe', shoe: s.shoe, requires: ['g-locker'], reveals: [add('c-shoe', shoeClue(SH, s.shoe), false, hl(T.items.shoe(s.shoe.size)))] }));
  }

  // Versión 10: pelos y fibras del criminalista. La cinta por la manga de la víctima levanta el pelo arrancado en el
  // forcejeo (el color, el mismo dato que el cabello suelto que sustituye). Requiere el maletín abierto.
  if (s.fibres) {
    const FB = T.fibres;
    tasks.push(fibreTask(FB, { id: 'g-fibres', fibres: s.fibres, requires: ['g-locker'], reveals: [add('c-hair', fibreClue(FB, s.fibres, phrasing(0xf1b2, 2)), false, hl(T.items.hair(s.fibres.hair)))] }));
  }

  // Versión 11: microscopio de comparación del criminalista. La bala sale del cuerpo (examen del forense) y se compara
  // con las de prueba de las armas requisadas; la que alinea las estrías es la del culpable.
  if (s.micro) {
    const MI = T.micro;
    tasks.push(
      microTask(MI, {
        id: 'g-micro',
        micro: s.micro,
        names: Object.fromEntries(sus.map((x) => [x.id, x.name])),
        requires: ['g-body'],
        reveals: [add('c-micro', MI.clue(culprit.name, phrasing(0x31c2, 2)), false, hl(HL.micro(nm(culprit.name))))],
      }),
    );
  }

  if (mods.has('prints')) {
    const killerPattern = prints.get(culprit.id)!;
    tasks.push({
      id: 'g-prints',
      role: 'forensic',
      kind: 'prints',
      icon: '🖐️',
      requires: ['g-scene'],
      title: T.prints.title,
      prompt: T.prints.prompt,
      latent: { pattern: killerPattern, seed: r2.int(1e6), latent: true },
      options: patternSet.map((pt) => ({ id: pt, label: T.prints.names[pt], spec: { pattern: pt, seed: r2.int(1e6) } })),
      answer: killerPattern,
      hints: [T.prints.hint1, T.prints.describe[killerPattern]],
      reveals: [add('c-print', T.prints.clue(T.prints.names[killerPattern]), false, hl(HL.print(T.prints.names[killerPattern])))],
    });
  }

  // ---------- Analista ----------
  const phoneSus = sus.filter((x) => x.motiveIn === 'phone');
  const safeSus = sus.filter((x) => x.motiveIn === 'safe');
  const chatTimes = phoneSus.map((_, i) => s.tod - 300 + i * 70);
  const chatReveals = () =>
    phoneSus.map((x, i) => {
      const out = T.motives[x.motive].chat(x.name, v.name, x.g).out;
      events.push({ at: chatTimes[i], label: out ? T.timeline.ev.chatOut(v.name, x.name) : T.timeline.ev.chatIn(x.name, v.name), req: 'g-chat' });
      return add(`c-mot-${x.id}`, T.motives[x.motive].clue(x.name, v.name, x.g), false, hl(HL.motive(nm(x.name), T.motives[x.motive].label), { time: chatTimes[i] }));
    });
  const dig = s.digital;
  if (dig && s.window) {
    // Versión 5: patrón por las manchas, mensajes borrados recuperados del diario y fotos con metadatos.
    const D = T.digital;
    const rd = rng(s.p.seed ^ 0xd161a2);
    const hard = s.p.difficulty >= 4;
    tasks.push(patternTask(D, { id: 'g-phone', path: dig.path, decoys: dig.decoys, faint: dig.faint, owner: v.name, date: hid?.insects.date ?? dig.date, at: hid?.exam ?? s.exam, reveals: [] }));

    type Entry = { min: number; chat: string; fromMe: boolean; text: string; del?: number; old?: string };
    const contacts = Object.values(D.contacts);
    const fillers = rd.shuffle(D.filler);
    const edits = rd.shuffle(D.edited).slice(0, hard ? 2 : 1);
    const entries: Entry[] = [];
    const fillAt: number[] = [];
    let t = chatTimes[0] - rd.range(95, 140);
    for (let k = rd.range(2, 3); k > 0; k--) {
      fillAt.push(t);
      t += rd.range(20, 35);
    }
    // Entre dos mensajes borrados casi siempre queda otro: cada borrado deja su propio hueco (en Leyenda, a veces dos juntos).
    for (let i = 0; i + 1 < chatTimes.length; i++) if (!hard || rd.bool(0.6)) fillAt.push(chatTimes[i] + rd.range(15, 50));
    const editAt = new Set(rd.shuffle(fillAt.map((_, k) => k)).slice(0, edits.length));
    fillAt.forEach((min, k) => {
      const e = editAt.has(k) ? edits[[...editAt].indexOf(k)] : null;
      entries.push({ min, chat: rd.pick(contacts), fromMe: rd.bool(), text: e ? e[1] : fillers[k % fillers.length], ...(e ? { old: e[0] } : {}) });
    });
    phoneSus.forEach((x, i) => {
      const m = T.motives[x.motive].chat(x.name, v.name, x.g);
      entries.push({ min: chatTimes[i], chat: x.name, fromMe: m.out, text: m.text, del: i });
    });
    entries.push({ min: s.tod + rd.range(20, 60), chat: D.contacts.mum, fromMe: false, text: D.late });
    entries.sort((a, b) => a.min - b.min);
    const idBase = rd.range(1200, 4800);
    const ts = entries.map((e) => unixOf(D.base, dig.date, e.min) + rd.range(0, 29));
    const msgRows: MsgRow[] = [];
    const carved: Omit<Carved, 'off'>[] = [];
    entries.forEach((e, k) => {
      const row = { id: idBase + k, chat: e.chat, fromMe: e.fromMe, ts: ts[k], text: e.text };
      if (e.del !== undefined) carved.push({ kind: 'deleted', ...row });
      else msgRows.push(row);
      if (e.old) carved.push({ kind: 'old', ...row, text: e.old });
    });
    const cc = { es: '34 6', en: '44 7', fr: '33 6', pt: '351 9', it: '39 3', de: '49 15' }[D.lang];
    for (const name of rd.shuffle(contacts).slice(0, hard ? 2 : 1))
      carved.push({ kind: 'other', id: rd.range(3, 90), text: `${name}|+${cc}${rd.range(10, 99)} ${rd.range(100, 999)} ${rd.range(100, 999)}` });
    let off = 0x1f000 + rd.range(0, 0x3ff);
    const wal: Carved[] = rd.shuffle(carved).map((c) => {
      const out = { ...c, off } as Carved;
      off += rd.range(0x60, 0x1c0);
      return out;
    });
    tasks.push(
      recoverTask(D, {
        id: 'g-chat',
        date: dig.date,
        rows: msgRows,
        carved: wal,
        key: idBase + entries.findIndex((e) => e.del === 0),
        calc: hard ? 'manual' : 'auto',
        requires: ['g-phone'],
        reveals: chatReveals(),
      }),
    );

    // Fotos al grupo: la del culpable, hecha horas antes en otro sitio; las de los demás, hechas al mandarlas.
    const summer = isSummer(Date.UTC(dig.date.y, dig.date.m - 1, dig.date.d, 12) / 1000);
    const offMin = D.base + (summer ? 60 : 0);
    const devices = rd.shuffle([
      ['Apple', 'iPhone 13'],
      ['samsung', 'SM-S911B'],
      ['Google', 'Pixel 7'],
      ['Xiaomi', '2201123G'],
      ['OnePlus', 'CPH2449'],
    ]);
    const photos: ExifPhoto[] = [
      {
        owner: culprit.id,
        ownerName: culprit.name,
        sentAt: dig.photoSent,
        claim: D.claimFake(placeOf(s.fakePlace)),
        place: s.fakePlace,
        sign: camOf(s.fakePlace),
        make: devices[0][0],
        model: devices[0][1],
        genuine: false,
        // Leyenda: le cambiaron la fecha con una app (sin desfase); la hora buena está en el GPS y en la miniatura.
        ...(hard
          ? { taken: dig.photoSent - 2, software: 'DateShift Photo 2.4', modified: dig.photoSent - 1, gpsUtc: dig.photoTaken - offMin, thumbClock: true }
          : { taken: dig.photoTaken, offset: offMin, gpsUtc: dig.photoTaken - offMin }),
      },
    ];
    const witnesses = [...rd.shuffle(sus.filter((x) => x.seen?.kind === 'alibi')), ...rd.shuffle(sus.filter((x) => x.seen?.kind === 'away'))].slice(0, hard ? 2 : rd.range(1, 2));
    const photoReveals = [add(`c-photo-${culprit.id}`, D.cluePhotoFake(culprit.name, time(dig.photoSent), time(dig.photoTaken)), false, hl(HL.photoFake(nm(culprit.name))))];
    witnesses.forEach((x, k) => {
      const seen = x.seen!;
      const [lo, hi] = seen.kind === 'alibi' ? [s.window!.from, s.window!.to] : [seen.from, seen.to];
      const sentAt = rd.range(lo + 4, hi - 4);
      // En Leyenda una foto buena va retocada con un filtro: ModifyDate posterior, pero se hizo al mandarla.
      const lure = hard && k === witnesses.length - 1;
      const taken = sentAt - (lure ? rd.range(3, 6) : rd.range(0, 3));
      photos.push({
        owner: x.id,
        ownerName: x.name,
        sentAt,
        claim: D.claimTrue(placeOf(seen.place)),
        place: seen.place,
        sign: camOf(seen.place),
        taken,
        offset: offMin,
        gpsUtc: taken - offMin,
        make: devices[k + 1][0],
        model: devices[k + 1][1],
        genuine: true,
        ...(lure ? { software: 'Lumafilter 3.1', modified: sentAt - 1 } : {}),
      });
      photoReveals.push(add(`c-photo-${x.id}`, D.cluePhotoTrue(x.name, placeOf(seen.place), time(taken)), false, hl(HL.photoTrue(nm(x.name), placeOf(seen.place)))));
      if (seen.kind === 'alibi') vouchFor(x.id, `c-photo-${x.id}`);
    });
    photos.sort((a, b) => a.sentAt - b.sentAt);
    tasks.push(exifTask(D, { id: 'g-photo', date: dig.date, photos, requires: ['g-phone'], reveals: photoReveals }));
  } else {
    const ddmm = `${pad2(v.birth.d)}${pad2(v.birth.m)}`;
    tasks.push({
      id: 'g-phone',
      role: 'analyst',
      kind: 'code',
      icon: '📱',
      title: T.phone.title,
      lock: T.phone.lock,
      prompt: T.phone.prompt,
      answer: ddmm,
      hints: [T.phone.hint, T.hint2.phone],
      reveals: [],
    });
    tasks.push({
      id: 'g-chat',
      role: 'analyst',
      kind: 'read',
      icon: '💬',
      requires: ['g-phone'],
      title: T.phone.readTitle,
      reveals: chatReveals(),
      doc: {
        style: 'phone',
        title: T.phone.chatTitle,
        blocks: [
          {
            t: 'chat',
            msgs: phoneSus.map((x, i) => {
              const m = T.motives[x.motive].chat(x.name, v.name, x.g);
              return { from: m.out ? T.phone.outFrom(x.name) : x.name, time: time(chatTimes[i]), text: m.text, out: m.out };
            }),
          },
        ],
      },
    });
  }

  // Versión 8: antenas de telefonía. El móvil del culpable, situado en la escena por el cruce de tres antenas (requiere
  // el móvil desbloqueado, como el resto del analista).
  if (s.antenna) {
    const A = T.antenna;
    const antLabels: Record<string, string> = { scene: st.spot };
    let pi = 0;
    for (const pl of s.antenna.places) if (pl.id !== 'scene') antLabels[pl.id] = placeOf(pi++ % 4);
    tasks.push(
      antennaTask(A, {
        id: 'g-antenna',
        antenna: s.antenna,
        labels: antLabels,
        requires: ['g-phone'],
        reveals: [add('c-antenna', A.clue(culprit.name, st.spot, time(s.tod), phrasing(0xa71e, 2)), false, hl(HL.antenna(nm(culprit.name)), { time: s.tod }))],
      }),
    );
  }

  // Versión 8: zumbido de la red. La grabación del culpable, datada por la frecuencia de la red en la hora de la muerte
  // (requiere el móvil desbloqueado, como el resto del analista). Las etiquetas de los momentos marcados son horas.
  if (s.enf) {
    const E = T.enf;
    const startMin = s.tod - s.enf.truth;
    const enfLabels: Record<string, string> = {};
    for (const m of s.enf.marks) enfLabels[m.id] = time(startMin + m.off);
    tasks.push(
      enfTask(E, {
        id: 'g-enf',
        enf: s.enf,
        labels: enfLabels,
        requires: ['g-phone'],
        reveals: [add('c-enf', E.clue(culprit.name, time(s.tod), phrasing(0xe7f0, 2)), false, hl(HL.enf(nm(culprit.name)), { time: s.tod }))],
      }),
    );
  }

  const rows: { at: number; text: string }[] = [];
  const cctvReveals: string[] = [];
  for (const x of sus) {
    const seen = x.seen!;
    switch (seen.kind) {
      case 'alibi':
        rows.push({ at: seen.from, text: T.cctv.rowAlibi(x.name, camOf(seen.place), time(seen.to)) });
        cctvReveals.push(add(`c-cam-${x.id}`, T.cctv.clueAlibi(x.name, placeOf(seen.place), time(seen.from), time(seen.to)), false, hl(HL.camAt(nm(x.name), placeOf(seen.place)), { time: seen.from, until: seen.to })));
        events.push({ at: seen.from, label: T.timeline.ev.seen(x.name, placeOf(seen.place)), req: 'g-cctv' });
        break;
      case 'away':
        rows.push({ at: seen.from, text: T.cctv.rowAway(x.name, camOf(seen.place), time(seen.to)) });
        cctvReveals.push(add(`c-cam-${x.id}`, T.cctv.clueAway(x.name, placeOf(seen.place), time(seen.from), time(seen.to)), false, hl(HL.camAt(nm(x.name), placeOf(seen.place)), { time: seen.from, until: seen.to })));
        events.push({ at: seen.from, label: T.timeline.ev.seen(x.name, placeOf(seen.place)), req: 'g-cctv' });
        break;
      case 'near':
        rows.push({ at: seen.from, text: T.cctv.rowNear(x.name, st.spotCam) });
        cctvReveals.push(add(`c-cam-${x.id}`, T.cctv.clueNear(x.name, st.spot, time(seen.from)), false, hl(HL.camNear(nm(x.name), st.spot), { time: seen.from })));
        events.push({ at: seen.from, label: T.timeline.ev.near(x.name, st.spot), req: 'g-cctv' });
        break;
      case 'exit':
        rows.push({ at: seen.from, text: T.cctv.rowExit(x.name) });
        cctvReveals.push(add(`c-cam-${x.id}`, T.cctv.clueExit(x.name, time(seen.from)), false, hl(HL.camExit(nm(x.name)), { time: seen.from })));
        events.push({ at: seen.from, label: T.timeline.ev.exit(x.name), req: 'g-cctv' });
        break;
      case 'herring': {
        // Comportamiento del señuelo (se detiene / discute / merodea), elegido por semilla; en v<8 siempre el primero.
        const hk = phrasing(0x4e11, 3);
        rows.push({ at: seen.from, text: T.cctv.rowHerring(x.name, st.spotCam, hk) });
        cctvReveals.push(add(`c-cam-${x.id}`, T.cctv.clueHerring(x.name, st.spot, time(seen.from), hk), false, hl(HL.camHerring(nm(x.name), st.spot, hk), { time: seen.from })));
        decoys[`c-cam-${x.id}`] = x.id;
        events.push({ at: seen.from, label: T.timeline.ev.herring(x.name, st.spot, hk), req: 'g-cctv' });
        break;
      }
    }
  }
  rows.sort((a, b) => a.at - b.at);
  tasks.push({
    id: 'g-cctv',
    role: 'analyst',
    kind: 'read',
    icon: '📹',
    title: T.cctv.title,
    reveals: cctvReveals,
    doc: { style: 'terminal', title: T.cctv.docTitle, blocks: [{ t: 'log', rows: rows.map((r) => ({ time: time(r.at), text: r.text })) }] },
  });

  if (mods.has('frames')) {
    const withHeight = s.dims.includes('height');
    const enterAt = s.tod - 5;
    const h = withHeight ? s.killer.height : r2.range(160, 190);
    const xs: (number | null)[] = [null, null, 8, 26, 44, 62, 80, 96, null, null];
    const stamp = (i: number) => {
      const total = enterAt * 60 - 120 + i * 20;
      const hh = Math.floor(total / 3600) % 24;
      const mm = Math.floor(total / 60) % 60;
      const ss = total % 60;
      return [hh, mm, ss].map((n) => String(n).padStart(2, '0')).join(':');
    };
    const frames: Frame[] = xs.map((x, i) => ({
      t: stamp(i),
      ...(x !== null ? { fig: { x, h } } : {}),
      ...(i === 7 || i === 8 ? { door: true } : {}),
    }));
    let options: Option[];
    let answer: string;
    let reveal: string;
    if (withHeight) {
      const lo = s.heightRange[0];
      options = [lo - 10, lo, lo + 10, lo + 20].map((a, i) => ({ id: `h${i}`, label: `${T.height(a)} – ${T.height(a + 10)}` }));
      answer = 'h1';
      reveal = add('c-figure', T.cctv.clueFigure(T.height(lo), T.height(lo + 10), time(enterAt)), false, hl(HL.figure(T.height(lo), T.height(lo + 10)), { time: enterAt }));
      events.push({ at: enterAt, label: T.timeline.ev.figure(), req: 'g-frames' });
    } else {
      options = [5, 6, 7, 8].map((i) => ({ id: `f${i}`, label: frames[i].t }));
      answer = 'f7';
      reveal = add('c-enter', T.frames.clueEnter(time(enterAt), st.spot), false, hl(HL.enter(st.spot), { time: enterAt }));
      events.push({ at: enterAt, label: T.timeline.ev.figure(), req: 'g-frames' });
    }
    tasks.push({
      id: 'g-frames',
      role: 'analyst',
      kind: 'frames',
      icon: '🎞️',
      title: T.frames.title,
      prompt: T.frames.prompt,
      cam: T.frames.cam(st.spotCam),
      marks: withHeight,
      frames,
      question: withHeight ? T.frames.qHeight : T.frames.qTime(st.spot),
      options,
      answer,
      hints: [T.frames.hint1, withHeight ? T.frames.hint2Height : T.frames.hint2Time],
      reveals: [reveal],
    });
  }

  if (mods.has('cipher')) {
    const meetAt = round5(s.tod - r2.range(10, 20));
    const plain = plainLetters(T.post ? T.post(T.cipher.plain(time(meetAt), st.spot)) : T.cipher.plain(time(meetAt), st.spot));
    events.push({ at: meetAt, label: T.cipher.event(v.name, st.spot), req: 'g-cipher' });
    tasks.push({
      id: 'g-cipher',
      role: 'analyst',
      kind: 'cipher',
      icon: '🔏',
      requires: ['g-phone'],
      title: T.cipher.title,
      prompt: T.cipher.prompt,
      cipher: caesar(plain, shift),
      answer: String(shift),
      hints: [T.cipher.hint1, T.cipher.hint2],
      reveals: [add('c-meeting', T.cipher.clue(time(meetAt), st.spot), false, hl(HL.meeting(st.spot), { time: meetAt }))],
    });
  }

  // Teléfonos de los sospechosos (están en las fichas del archivista).
  const phones = new Map<string, string>();
  for (const x of sus) {
    let ph = '';
    do ph = `6${r2.range(10, 99)} ${r2.range(100, 999)} ${r2.range(100, 999)}`;
    while ([...phones.values()].includes(ph));
    phones.set(x.id, ph);
  }
  if (mods.has('calls')) {
    const callers = r2.shuffle(sus).slice(0, Math.min(3, sus.length));
    const slots = r2.shuffle([40, 65, 95, 130, 170, 210]).slice(0, callers.length).sort((a, b) => b - a);
    const calls = callers.map((x, i) => ({ x, at: round5(s.tod - slots[i]), dur: r2.range(1, 9) }));
    const callRows = calls.map((c, i) => ({ id: `n${i + 1}`, label: `${time(c.at)} · ☎ ${phones.get(c.x.id)}` }));
    tasks.push({
      id: 'g-calls',
      role: 'analyst',
      kind: 'match',
      icon: '☎️',
      requires: ['g-phone'],
      title: T.calls.title,
      prompt: T.calls.prompt,
      doc: {
        style: 'terminal',
        title: T.calls.docTitle,
        blocks: [{ t: 'log', rows: calls.map((c) => ({ time: time(c.at), text: T.calls.row(phones.get(c.x.id)!, c.dur) })) }],
      },
      rows: callRows,
      options: sus.map((x) => ({ id: x.id, label: x.name })),
      answer: Object.fromEntries(calls.map((c, i) => [`n${i + 1}`, c.x.id])),
      hints: [T.calls.hint1, T.calls.hint2],
      reveals: calls.map((c) => {
        events.push({ at: c.at, label: T.timeline.ev.call(c.x.name, v.name), req: 'g-calls' });
        return add(`c-call-${c.x.id}`, T.calls.clue(c.x.name, v.name, time(c.at)), false, hl(HL.call(nm(c.x.name)), { time: c.at }));
      }),
    });
  }

  // ---------- Archivista ----------
  tasks.push({
    id: 'g-vfile',
    role: 'archivist',
    kind: 'read',
    icon: '🗃️',
    title: T.victimFile.title,
    // Con patrón (versión 5) la fecha de nacimiento ya no abre el móvil: es un dato más, no una pista 🔒.
    reveals: [add('c-birth', T.victimFile.clueBirth(v.name, v.birth.d, v.birth.m, v.birth.y), !s.digital, hl(HL.birth(v.birth.d, v.birth.m, v.birth.y)))],
    doc: {
      style: 'file',
      title: T.victimFile.docTitle(v.name),
      blocks: [
        {
          t: 'kv',
          rows: [
            [T.victimFile.kBorn, `${pad2(v.birth.d)}/${pad2(v.birth.m)}/${v.birth.y}`],
            [T.victimFile.kAge, String(v.age)],
            [T.victimFile.kJob, victimOcc],
          ],
        },
        { t: 'p', text: T.victimFile.note(`${st.name}`) },
        ...(s.digital ? [] : [{ t: 'tip' as const, text: T.victimFile.tip }]),
      ],
    },
  });

  const recRows = sus.map((x) => [
    x.name,
    T.hand[x.attrs.hand][x.g === 'f' ? 1 : 0],
    String(x.attrs.shoe),
    x.attrs.blood,
    T.height(x.attrs.height),
    phones.get(x.id)!,
  ]);
  tasks.push({
    id: 'g-records',
    role: 'archivist',
    kind: 'read',
    icon: '🗂️',
    title: T.records.title,
    reveals: [
      add(
        'c-records',
        T.records.clue(sus.map((x) => T.records.row(x.name, x.g, x.attrs.hand, x.attrs.shoe, x.attrs.blood, T.height(x.attrs.height), phones.get(x.id)!))),
        true,
      ),
    ],
    doc: {
      style: 'file',
      title: T.records.docTitle,
      blocks: [{ t: 'table', head: [...T.records.head], rows: recRows }, { t: 'note', text: T.records.note }],
    },
  });

  tasks.push({
    id: 'g-safe',
    role: 'archivist',
    kind: 'code',
    icon: '🔐',
    title: T.safe.title,
    lock: T.safe.lock,
    prompt: T.safe.prompt,
    answer: s.codes.keyTag,
    hints: [T.safe.hint, T.hint2.safe],
    reveals: [],
  });
  tasks.push({
    id: 'g-safedocs',
    role: 'archivist',
    kind: 'read',
    icon: '📁',
    requires: ['g-safe'],
    title: T.safe.readTitle,
    reveals: safeSus.map((x) => add(`c-mot-${x.id}`, T.motives[x.motive].clue(x.name, v.name, x.g), false, hl(HL.motive(nm(x.name), T.motives[x.motive].label)))),
    doc: {
      style: 'letter',
      title: T.safe.docTitle,
      blocks: safeSus.map((x) => ({ t: 'p' as const, text: T.motives[x.motive].doc(x.name, v.name, x.g) })),
    },
  });

  if (s.pressExtra) {
    tasks.push({
      id: 'g-press',
      role: 'archivist',
      kind: 'read',
      icon: '📰',
      title: T.press.title,
      reveals: [add('c-press', T.press.clue(v.name), false, hl(HL.press(nm(v.name))))],
      doc: { style: 'letter', title: T.press.docTitle, blocks: T.press.body(v.name, v.g, victimOcc, st.name).map((text) => ({ t: 'p' as const, text })) },
    });
  }

  // ---------- Documentos (versión 7, Inspector y Leyenda) ----------
  // La autorización falsa a favor del culpable, con la firma de la víctima calcada de un documento del archivo, y de
  // dónde salió: la impresora (por sus puntos amarillos) o la máquina de escribir (por sus tipos). En Leyenda, además,
  // el libro de registro donde el culpable retocó su hora de salida del sitio de su coartada.
  if (usesDocuments(s.p) && s.digital && s.window) {
    const X = DOC_TEXT[T.digital.lang];
    const rd = rng(s.p.seed ^ 0xd0c5);
    const hard = s.p.difficulty >= 4;
    const exIds = hard ? ['ex-a', 'ex-b', 'ex-c', 'ex-d'] : ['ex-a', 'ex-b', 'ex-c'];
    const traced = rd.pick(exIds);
    const auth = { title: X.forgedTitle, lines: X.forgedLines(v.name, culprit.name) };
    tasks.push(
      signatureTask(X, {
        id: 'g-sig',
        seed: s.p.seed ^ 0x51e,
        name: v.name,
        exemplars: exIds.map((id, i) => ({ id, label: X.exemplars[i] })),
        questioned: { ...auth, traced },
        align: hard ? 'manual' : 'auto',
        loupe: true,
        requires: ['g-vfile'],
        reveals: [add('c-sig', X.clueForged(culprit.name, X.exemplars[exIds.indexOf(traced)]), false, hl(HL.sig(nm(culprit.name))))],
      }),
    );
    const others = rd.shuffle(sus.filter((x) => x.id !== culprit.id)).slice(0, 2);
    if (rd.bool()) {
      const serials = new Set<string>();
      const serial = () => {
        let x = '';
        while (!x || serials.has(x)) x = Array.from({ length: 4 }, () => String(rd.range(10, 99))).join('');
        serials.add(x);
        return x;
      };
      const mine = { serial: serial(), label: X.printerOf(culprit.name) };
      const printers = rd.shuffle([mine, ...others.map((x) => ({ serial: serial(), label: X.printerOf(x.name) })), { serial: serial(), label: X.reception }]);
      const at = (((s.tod - rd.range(80, 200)) % 1440) + 1440) % 1440;
      const d = s.digital.date;
      tasks.push(
        printTask(X, {
          id: 'g-dots',
          doc: auth,
          mic: { minute: at % 60, hour: Math.floor(at / 60), day: d.d, month: d.m, year: d.y % 100, serial: mine.serial },
          printers,
          calc: hard ? 'manual' : 'auto',
          requires: ['g-sig'],
          reveals: [add('c-dots', X.clueDots(mine.label, dayMonth(X.lang, d), time(at)), false, hl(HL.dots(mine.label), { time: at }))],
        }),
      );
    } else {
      const defects = machineDefects(rd, 4, hard ? 3 : 2, auth.lines.join(' '));
      const machines = [...[culprit, ...others].map((x, i) => ({ id: `m-${x.id}`, label: X.machineOf(x.name), defects: defects[i] })), { id: 'm-old', label: X.oldMachine, defects: defects[3] }];
      tasks.push(
        typewriterTask(X, {
          id: 'g-type',
          doc: auth,
          machines: rd.shuffle(machines),
          used: `m-${culprit.id}`,
          requires: ['g-sig'],
          reveals: [add('c-type', X.clueType(X.machineOf(culprit.name)), false, hl(HL.type(X.machineOf(nm(culprit.name)))))],
        }),
      );
    }
    if (hard) {
      const out = s.window.from - rd.range(10, 40);
      const fake = s.window.to + rd.range(5, 30);
      const taken = new Set([v.name, ...sus.map((x) => x.name)]);
      const people: string[] = [];
      while (people.length < 4) {
        const n = `${rd.pick(rd.bool() ? FEMALE : MALE)} ${rd.pick(SURNAMES)}`;
        if (!taken.has(n)) {
          taken.add(n);
          people.push(n);
        }
      }
      const initials = (n: string) => n.split(' ').map((w) => `${w[0]}.`).join(' ');
      const rows: UvRow[] = people.map((n) => {
        const a = out - rd.range(40, 200);
        return { cells: [n, handTime(a), handTime(a + rd.range(30, 140)), initials(n)] };
      });
      rows.push({ cells: [culprit.name, handTime(out - rd.range(60, 150)), handTime(fake), initials(culprit.name)], altered: { cell: 2, from: handTime(out) } });
      rows.sort((a, b) => a.cells[1].localeCompare(b.cells[1]));
      tasks.push(
        uvTask(X, {
          id: 'g-uv',
          doc: X.regTitle(placeOf(s.fakePlace)),
          head: [...X.regHead],
          rows,
          faint: true,
          who: culprit.name,
          traps: [handTime(out + 10), handTime(out - 10), handTime(fake - 60)],
          reveals: [add('c-uv', X.clueUv(culprit.name, handTime(out), handTime(fake), placeOf(s.fakePlace)), false, hl(HL.uv(nm(culprit.name)), { time: out }))],
        }),
      );
    }
  }

  // ---------- Interrogador ----------
  const noteLines = sus.map(
    (x) => `${T.notes.line(x.name, x.g, x.attrs.hair, x.attrs.smoker, T.tics[x.tic])}${mods.has('prints') ? ` ${T.prints.note(T.prints.names[prints.get(x.id)!])}` : ''}`,
  );
  tasks.push({
    id: 'g-notes',
    role: 'interrogator',
    kind: 'read',
    icon: '📓',
    title: T.notes.title,
    reveals: [add('c-notes', T.notes.clue(noteLines), true)],
    doc: { style: 'notebook', title: T.notes.docTitle, blocks: [{ t: 'list', items: noteLines }] },
  });

  // Versión 8: retrato robot. Un testigo describe cuatro rasgos de la cara del culpable; el montaje se arma con el mismo
  // motor que las fichas. Solo se pone si los rasgos distinguen al culpable de todos los demás (lo decide compositePlan).
  if (s.techs ? s.techs.includes('composite') : usesComposite(s.p)) {
    const C = T.composite;
    const faces = sus.map((x) => ({ id: x.id, gender: x.g, avatar: x.avatar, age: x.age, outfit: SETTING_OUTFITS[s.setting].rels[x.rel] }));
    const plan = compositePlan(rng(s.p.seed ^ 0xc0e5a), faces, culprit.id);
    if (plan) {
      tasks.push(
        compositeTask(C, {
          id: 'g-composite',
          plan,
          calc: s.p.difficulty >= 3 ? 'manual' : 'auto',
          requires: ['g-notes'],
          reveals: [add('c-composite', compositeClue(C, compositeKeys(plan), phrasing(0xc0b2, 2)), false, hl(HL.composite))],
        }),
      );
    }
  }

  const confronted = sus.filter((x) => x.culprit || x.liar);
  const talkers = sus.filter((x) => !x.culprit && !x.liar);
  // Testigos que no mienten: entrevistas con preguntas (y nervios).
  const seenOthers = sus.filter((x) => x.seen && (x.seen.kind === 'alibi' || x.seen.kind === 'away'));
  talkers.forEach((x, n) => {
    const others = seenOthers.filter((o) => o.id !== x.id);
    const witness = n > 0 && others.length ? others[(n - 1) % others.length] : undefined;
    const heardAt = round5(s.tod + r2.range(-4, 4));
    const keyQ = witness
      ? {
          id: 'saw',
          text: T.interview.qSaw,
          reply: T.interview.saw(witness.name, placeOf(witness.seen!.place), time(witness.seen!.from)),
          clue: add(
            `c-saw-${x.id}`,
            T.interview.clueSaw(x.name, witness.name, placeOf(witness.seen!.place), time(witness.seen!.from)),
            false,
            hl(HL.saw(nm(x.name), nm(witness.name), placeOf(witness.seen!.place)), { time: witness.seen!.from }),
          ),
        }
      : {
          id: 'heard',
          text: T.interview.qHeard,
          reply: T.interview.heard(st.spot, time(heardAt)),
          clue: add(`c-heard-${x.id}`, T.interview.clueHeard(x.name, st.spot, time(heardAt)), false, hl(HL.heard(nm(x.name)), { time: heardAt })),
        };
    if (witness?.seen?.kind === 'alibi') vouchFor(witness.id, keyQ.clue);
    tasks.push({
      id: `g-int-${x.id}`,
      role: 'interrogator',
      kind: 'interview',
      icon: '🗣️',
      suspectId: x.id,
      title: T.interview.title(x.name),
      intro: T.tics[x.tic],
      start: 15 + r2.int(4) * 5 + (s.p.difficulty - 1) * 5,
      questions: r2.shuffle([
        {
          id: 'where',
          key: true,
          delta: 10,
          text: T.interview.qWhere,
          reply: x.alibi ? T.statements.alibi(placeOf(x.place), time(x.seen!.from), x.g) : T.statements.alone(placeOf(x.place), x.g),
        },
        { id: keyQ.id, key: true, after: 'where', delta: 15, text: keyQ.text, reply: keyQ.reply },
        { id: 'victim', delta: 25 + r2.int(3) * 5, text: T.interview.qVictim, reply: T.interview.victimReply[x.motive](v.first, x.g) },
        { id: 'press', delta: 50, text: T.interview.qPress, reply: T.interview.pressReply },
        { id: 'confirm', after: 'where', delta: 10, text: T.interview.qConfirm, reply: x.alibi ? T.interview.confirmYes(placeOf(x.place)) : T.interview.confirmNo(x.g) },
      ]),
      lawyer: T.interview.lawyer,
      answer: ['where', keyQ.id],
      hints: [T.interview.hint1, T.interview.hint2],
      reveals: [
        add(
          `c-said-${x.id}`,
          x.alibi ? T.statements.clueAlibi(x.name, placeOf(x.place)) : T.statements.clueAlone(x.name, placeOf(x.place), x.g),
          false,
          hl(x.alibi ? HL.saidAlibi(nm(x.name), placeOf(x.place)) : HL.saidAlone(nm(x.name), placeOf(x.place), x.g)),
        ),
        keyQ.clue,
      ],
    });
  });
  for (const x of confronted) {
    const isCulprit = x.culprit;
    tasks.push({
      id: `g-conf-${x.id}`,
      role: 'interrogator',
      kind: 'confront',
      icon: '🎙️',
      requires: ['g-cctv'],
      suspectId: x.id,
      title: T.confront.title(x.name),
      statement: isCulprit ? T.confront.culpritStatement(placeOf(s.fakePlace), st.spot) : T.confront.liarStatement(placeOf((x.place + 2) % 4)),
      answer: `c-cam-${x.id}`,
      reply: isCulprit ? T.confront.culpritReply(v.first, v.g) : T.confront.liarReply(placeOf(x.place), T.excuses[x.excuse]),
      hints: [T.confront.hint(x.name), T.hint2.confront(x.name)],
      reveals: [
        add(
          `c-conf-${x.id}`,
          isCulprit ? T.confront.culpritClue(x.name, placeOf(s.fakePlace), v.name) : T.confront.liarClue(x.name, placeOf(x.place)),
          false,
          hl(isCulprit ? HL.confCulprit(nm(x.name), nm(v.name)) : HL.confLiar(nm(x.name), placeOf(x.place))),
        ),
      ],
    });
  }

  // ---------- Inspector: reconstruir la noche ----------
  const want = { 1: 4, 2: 5, 3: 6, 4: 6 }[s.p.difficulty];
  const tod = events.find((e) => e.req === 'g-tod');
  const chosen = tod ? [tod] : [];
  for (const e of r2.shuffle(events.filter((x) => x !== tod))) {
    if (chosen.length >= want) break;
    if (chosen.every((c) => Math.abs(c.at - e.at) >= 5)) chosen.push(e);
  }
  const ordered = [...chosen].sort((a, b) => a.at - b.at);
  const ids = new Map(ordered.map((e, i) => [e, `e${i + 1}`]));
  let shown = r2.shuffle(ordered);
  while (shown.every((e, i) => e === ordered[i])) shown = r2.shuffle(ordered);
  const noAlibi = sus.filter((x) => !x.alibi).length;
  tasks.splice(1, 0, {
    id: 'g-timeline',
    role: 'inspector',
    kind: 'order',
    icon: '🕰️',
    requires: [...new Set(['g-tod', ...(hid ? ['g-insects'] : []), ...chosen.map((e) => e.req)])],
    title: T.timeline.title,
    prompt: T.timeline.prompt,
    items: shown.map((e) => ({ id: ids.get(e)!, label: e.label })),
    answer: ordered.map((e) => ids.get(e)!),
    hints: [T.timeline.hint1, T.timeline.hint2(ordered[0].label, ordered[ordered.length - 1].label)],
    reveals: [add('c-chrono', s.window ? T.timeline.clueWindow(noAlibi, time(s.window.from), time(s.window.to)) : T.timeline.clue(noAlibi, time(s.tod)), false, hl(HL.chrono(noAlibi)))],
  });

  // ---------- Acusación ----------
  const motiveOptions: Option[] = rng(s.p.seed ^ 0xabc)
    .shuffle([...sus.map((x) => x.motive), ...s.decoyMotives])
    .map((m) => ({ id: `mo-${m}`, label: T.motives[m].label }));

  const evidence = s.dims.map((d: Dim) => {
    const k = s.killer;
    const raw = d === 'hand' ? k.hand : d === 'shoe' ? String(k.shoe) : d === 'blood' ? k.blood : d === 'hair' ? k.hair : d === 'height' ? T.height(k.height) : '';
    return T.story.dim[d](raw);
  });

  const hairClue = s.dims.includes('hair');
  const persons: Person[] = sus.map((x) => ({
    id: x.id,
    name: x.name,
    gender: x.g,
    avatar: x.avatar,
    age: x.age,
    outfit: SETTING_OUTFITS[s.setting].rels[x.rel],
    role: rel(x),
    bio: '',
    // El dibujo lleva el pelo de su ficha, salvo que el pelo sea una pista (entonces, fotos en blanco y negro).
    hair: hairClue ? ('clue' as const) : x.attrs.hair,
  }));

  // ---------- Informe final (fase 42): qué señala al culpable, qué deja libre a cada inocente, qué despista ----------
  // Solo lee lo ya generado (no tira dados): los casos salen igual que antes, con el informe además.
  const have = (...ids: string[]) => ids.filter((x) => x in clues);
  const DIM_CLUE: Record<Dim, string[]> = { hand: ['c-hand'], shoe: ['c-shoe'], blood: ['c-blood'], hair: ['c-hair'], height: ['c-figure', 'c-composite'], smoker: ['c-smoker'] };
  const DIM_SOURCE: Record<Dim, string> = { hand: 'c-records', shoe: 'c-records', blood: 'c-records', height: 'c-records', hair: 'c-notes', smoker: 'c-notes' };
  const clears: Record<string, string[]> = {};
  for (const x of sus) {
    if (x.culprit) continue;
    const ids = x.alibi ? have(`c-cam-${x.id}`, `c-conf-${x.id}`, ...(vouch.get(x.id) ?? [])) : [];
    for (const d of s.dims) {
      if (matches(d, x.attrs, s.killer, s.heightRange)) continue;
      const dc = have(...DIM_CLUE[d])[0];
      if (dc) ids.push(dc, ...have(DIM_SOURCE[d]));
    }
    if ('c-print' in clues && prints.get(x.id) !== prints.get(culprit.id)) ids.push(...have('c-print', 'c-notes'));
    clears[x.id] = [...new Set(ids)];
    if (`c-mot-${x.id}` in clues && !decoys[`c-mot-${x.id}`]) decoys[`c-mot-${x.id}`] = x.id;
  }
  const report: CaseReportData = {
    key: have(
      `c-conf-${culprit.id}`,
      'c-dna',
      'c-micro',
      'c-tool',
      'c-antenna',
      'c-enf',
      'c-sig',
      'c-type',
      'c-uv',
      `c-photo-${culprit.id}`,
      `c-cam-${culprit.id}`,
      'c-composite',
      'c-print',
      ...s.dims.flatMap((d) => DIM_CLUE[d]),
    ),
    clears,
    decoys,
  };

  return {
    id,
    generated: true,
    setting: s.setting,
    title: st.titles[s.titleIdx],
    tagline: st.tagline,
    emoji: meta.emoji,
    place: st.name,
    difficulty: s.p.difficulty,
    minutes: s.p.minutes,
    ambience: SETTING_AMBIENCE[s.setting],
    intro: [
      ...(hid
        ? H.intro({ victim: v.name, vg: v.g, occ: victimOcc, name: st.name, days: hid.days, hideout: H.hideouts[s.setting], foundBy: st.foundBy, time: time(hid.found), weekday: weekday(T.insects.lang, hid.insects.date) })
        : st.intro({ victim: v.name, vg: v.g, occ: victimOcc, time: time(s.found), spot: st.spot, foundBy: st.foundBy })),
      T.introEnd(sus.length),
    ],
    roleBriefs: T.roleBriefs,
    victim: { id: 'victim', name: v.name, gender: v.g, avatar: v.avatar, age: v.age, outfit: SETTING_OUTFITS[s.setting].occ[s.victim.occ], role: victimOcc, bio: '', ...(hairClue ? { hair: 'clue' as const } : {}) },
    suspects: persons,
    methods: methodOptions,
    motives: motiveOptions,
    timelineTask: 'g-timeline',
    solution: {
      suspectId: culprit.id,
      methodId: `m-${s.method}`,
      motiveId: `mo-${culprit.motive}`,
      story: [
        T.motives[culprit.motive].story(culprit.name, v.name, culprit.g),
        ...(s.tox ? [T.tox.story(culprit.first, v.first, T.tox.names[s.tox.target], time(s.tod - toxDelta(s.tox)))] : []),
        ...(s.toolmark ? [T.toolmark.story(culprit.first, markTool(s.toolmark).tool, s.toolmark.place)] : []),
        T.methods[s.method].story({ culprit: culprit.first, victim: v.first, weapon: weaponName, spot: st.spot, time: time(s.tod) }),
        ...(s.dna ? [T.dna.story(culprit.first, v.first)] : []),
        ...(s.micro ? [T.micro.story(culprit.first)] : []),
        T.story.evidence(evidence),
      ],
      // El golpe se cuenta en la frase del método: hacia el final (el veneno, cuando ya ha hecho efecto).
      strike: [1 + (s.tox ? 1 : 0) + (s.toolmark ? 1 : 0), s.method === 'poison' ? 0.97 : 0.68],
    },
    tasks,
    clues,
    report,
  };
}

/** Lo que se dibuja sobre el cadáver: solo lo que dicen los hallazgos (sin tirar más dados: no altera casos ya asignados). */
function bodyMarks(
  method: MethodId,
  wound: { side: 'L' | 'R'; front: boolean } | undefined,
  mainZone: BodyZone,
  decoyZone: 'abdomen' | 'arms',
  nails: boolean,
  avatar: number,
  keyTag: string,
): BodyMark[] {
  const side = wound?.side ?? (avatar % 2 ? 'L' : 'R');
  const main: Record<MethodId, BodyMark> = {
    blunt: { zone: 'head', kind: 'contusion', side, back: wound ? !wound.front : false },
    stab: { zone: 'chest', kind: 'stab', side, back: wound ? !wound.front : false },
    poison: { zone: 'abdomen', kind: 'chemical' },
    strangle: { zone: 'neck', kind: 'ligature' },
    fall: { zone: 'legs', kind: 'fracture', art: 'push' },
    shot: { zone: mainZone, kind: 'gunshot', side },
  };
  const marks: BodyMark[] = [main[method], { zone: 'pocket', kind: 'keys', art: `tag:${keyTag}` }];
  if (nails) marks.push({ zone: 'hands', kind: 'nails' });
  if (decoyZone !== mainZone) marks.push(decoyZone === 'abdomen' ? { zone: 'abdomen', kind: 'scar', side: 'R' } : { zone: 'arms', kind: 'tattoo', side: (avatar >> 1) % 2 ? 'L' : 'R' });
  return marks;
}
