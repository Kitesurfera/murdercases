import type { Block, Case, Clue, Option, Person, Task } from '../types.js';
import { rng } from '../rng.js';
import { METHODS, SETTING_META, WEAPON_EMOJI, type Dim } from './data.js';
import type { Skeleton, SSuspect } from './skeleton.js';
import type { GenText } from './text/types.js';

const pad2 = (n: number) => String(n).padStart(2, '0');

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
  const add = (cid: string, text: string, priv = false) => {
    clues[cid] = { id: cid, text, ...(priv ? { private: true } : {}) };
    return cid;
  };
  const tasks: Task[] = [];

  const suspectList = T.list(sus.map((x) => `${x.name} (${rel(x)})`));

  // ---------- Inspector: parte inicial ----------
  tasks.push({
    id: 'g-brief',
    role: 'inspector',
    kind: 'read',
    icon: '📋',
    title: T.brief.title,
    reveals: [add('c-suspects', T.brief.clueSuspects(suspectList)), add('c-caseno', T.brief.clueCaseNo(s.codes.caseNo), true)],
    doc: {
      style: 'report',
      title: T.brief.docTitle(s.codes.caseNo),
      blocks: [
        {
          t: 'kv',
          rows: [
            [T.brief.kFile, s.codes.caseNo],
            [T.brief.kPlace, `${st.name} · ${st.spot}`],
            [T.brief.kReported, T.brief.reported(time(s.found), st.foundBy)],
            [T.brief.kVictim, T.brief.victim(v.name, v.age, victimOcc)],
          ],
        },
        { t: 'p', text: T.brief.suspects(suspectList) },
        { t: 'tip', text: T.brief.tip },
      ],
    },
  });

  // ---------- Forense ----------
  const ambient = 18 + (s.p.seed % 5);
  const autopsyBlocks: Block[] = [
    {
      t: 'kv',
      rows: [
        [T.autopsy.kExam, time(s.exam)],
        [T.autopsy.kBody, `${T.num(37 - s.hours)} °C`],
        [T.autopsy.kAmbient, `${ambient} °C`],
      ],
    },
    { t: 'p', text: T.methods[s.method].findings(weaponName) },
  ];
  if (s.wound) autopsyBlocks.push({ t: 'p', text: T.autopsy.wound(s.wound.side, s.wound.front) });
  autopsyBlocks.push({ t: 'p', text: T.autopsy.pocket(s.codes.keyTag) });
  autopsyBlocks.push({ t: 'note', text: T.autopsy.rule });
  autopsyBlocks.push({ t: 'h', text: T.autopsy.manualTitle });
  autopsyBlocks.push({ t: 'list', items: METHODS.map((m) => `${T.methods[m].label}: ${T.methods[m].manual}`) });

  tasks.push({
    id: 'g-autopsy',
    role: 'forensic',
    kind: 'read',
    icon: '🩻',
    title: T.autopsy.title,
    reveals: [add('c-keytag', T.autopsy.clueKeyTag(s.codes.keyTag), true)],
    doc: { style: 'report', title: T.autopsy.docTitle, blocks: autopsyBlocks },
  });

  const methodOptions: Option[] = METHODS.map((m) => ({ id: `m-${m}`, label: T.methods[m].label }));
  tasks.push({
    id: 'g-cause',
    role: 'forensic',
    kind: 'choice',
    icon: '💀',
    requires: ['g-autopsy'],
    title: T.cause.title,
    question: T.cause.question,
    options: methodOptions,
    answer: `m-${s.method}`,
    hint: T.cause.hint,
    reveals: [add('c-cause', T.cause.clue(T.methods[s.method].label))],
  });

  tasks.push({
    id: 'g-tod',
    role: 'forensic',
    kind: 'choice',
    icon: '🌡️',
    requires: ['g-autopsy'],
    title: T.tod.title,
    question: T.tod.question,
    options: s.todOptions.map((m) => ({ id: `t${m}`, label: time(m) })),
    answer: `t${s.tod}`,
    hint: T.tod.hint(T.num(s.hours), T.num(s.hours), time(s.exam)),
    reveals: [add('c-tod', T.tod.clue(time(s.tod)))],
  });

  if (s.dims.includes('hand') && s.wound) {
    tasks.push({
      id: 'g-hand',
      role: 'forensic',
      kind: 'choice',
      icon: '✋',
      requires: ['g-autopsy'],
      title: T.handTask.title,
      question: T.handTask.question(s.wound.side, s.wound.front),
      options: [
        { id: 'R', label: T.handTask.options.R },
        { id: 'L', label: T.handTask.options.L },
        { id: 'X', label: T.handTask.options.X },
      ],
      answer: s.killer.hand,
      hint: T.handTask.hint,
      reveals: [add('c-hand', T.handTask.clue(s.killer.hand))],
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
      hint: T.lab.hint,
      reveals: [add('c-blood', T.lab.clue(s.killer.blood))],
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
    answer: s.codes.caseNo,
    hint: T.locker.hint,
    reveals: [],
  });

  const sceneRng = rng(s.p.seed ^ 0x5eed);
  const items: { id: string; emoji: string; label: string; clue?: string }[] = [
    { id: 'weapon', emoji: WEAPON_EMOJI[s.method][s.weapon], label: T.methods[s.method].item(weaponName), clue: 'c-weapon' },
  ];
  add('c-weapon', T.methods[s.method].clue(weaponName));
  if (s.dims.includes('shoe')) items.push({ id: 'shoe', emoji: '👞', label: T.items.shoe(s.killer.shoe), clue: add('c-shoe', T.clues.shoe(s.killer.shoe)) });
  if (s.dims.includes('hair')) items.push({ id: 'hair', emoji: '🧵', label: T.items.hair(s.killer.hair), clue: add('c-hair', T.clues.hair(s.killer.hair)) });
  if (s.dims.includes('smoker')) items.push({ id: 'butt', emoji: '🚬', label: T.items.smoker, clue: add('c-smoker', T.clues.smoker) });
  if (s.dims.includes('blood')) items.push({ id: 'sample', emoji: '🩸', label: T.items.sample, clue: add('c-sample', T.clues.sample(s.codes.sample), true) });
  const decoyEmoji = sceneRng.shuffle(meta.decoys).slice(0, s.decoys);
  decoyEmoji.forEach((e, i) => items.push({ id: `decoy${i}`, emoji: e, label: T.items.decoy }));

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
    hint: T.scene.hint,
    scene: { bg: meta.bg, props: meta.props, items: placed },
    reveals: items.filter((i) => i.clue).map((i) => i.clue!),
  });

  // ---------- Analista ----------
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
    hint: T.phone.hint,
    reveals: [],
  });
  const phoneSus = sus.filter((x) => x.motiveIn === 'phone');
  const safeSus = sus.filter((x) => x.motiveIn === 'safe');
  const chatTimes = phoneSus.map((_, i) => s.tod - 300 + i * 70);
  tasks.push({
    id: 'g-chat',
    role: 'analyst',
    kind: 'read',
    icon: '💬',
    requires: ['g-phone'],
    title: T.phone.readTitle,
    reveals: phoneSus.map((x) => add(`c-mot-${x.id}`, T.motives[x.motive].clue(x.name, v.name, x.g))),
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

  const rows: { at: number; text: string }[] = [];
  const cctvReveals: string[] = [];
  for (const x of sus) {
    const seen = x.seen!;
    switch (seen.kind) {
      case 'alibi':
        rows.push({ at: seen.from, text: T.cctv.rowAlibi(x.name, camOf(seen.place), time(seen.to)) });
        cctvReveals.push(add(`c-cam-${x.id}`, T.cctv.clueAlibi(x.name, placeOf(seen.place), time(seen.from), time(seen.to))));
        break;
      case 'away':
        rows.push({ at: seen.from, text: T.cctv.rowAway(x.name, camOf(seen.place), time(seen.to)) });
        cctvReveals.push(add(`c-cam-${x.id}`, T.cctv.clueAway(x.name, placeOf(seen.place), time(seen.from), time(seen.to))));
        break;
      case 'near':
        rows.push({ at: seen.from, text: T.cctv.rowNear(x.name, st.spotCam) });
        cctvReveals.push(add(`c-cam-${x.id}`, T.cctv.clueNear(x.name, st.spot, time(seen.from))));
        break;
      case 'exit':
        rows.push({ at: seen.from, text: T.cctv.rowExit(x.name) });
        cctvReveals.push(add(`c-cam-${x.id}`, T.cctv.clueExit(x.name, time(seen.from))));
        break;
      case 'herring':
        rows.push({ at: seen.from, text: T.cctv.rowHerring(x.name, st.spotCam) });
        cctvReveals.push(add(`c-cam-${x.id}`, T.cctv.clueHerring(x.name, st.spot, time(seen.from))));
        break;
    }
  }
  if (s.dims.includes('height')) {
    const at = s.tod - 5;
    const lo = T.height(s.heightRange[0]);
    const hi = T.height(s.heightRange[1]);
    rows.push({ at, text: T.cctv.rowFigure(st.spotCam, lo, hi) });
    cctvReveals.push(add('c-figure', T.cctv.clueFigure(lo, hi, time(at))));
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

  // ---------- Archivista ----------
  tasks.push({
    id: 'g-vfile',
    role: 'archivist',
    kind: 'read',
    icon: '🗃️',
    title: T.victimFile.title,
    reveals: [add('c-birth', T.victimFile.clueBirth(v.name, v.birth.d, v.birth.m, v.birth.y), true)],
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
        { t: 'tip', text: T.victimFile.tip },
      ],
    },
  });

  const recRows = sus.map((x) => [
    x.name,
    T.hand[x.attrs.hand][x.g === 'f' ? 1 : 0],
    String(x.attrs.shoe),
    x.attrs.blood,
    T.height(x.attrs.height),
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
        T.records.clue(sus.map((x) => T.records.row(x.name, x.g, x.attrs.hand, x.attrs.shoe, x.attrs.blood, T.height(x.attrs.height)))),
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
    hint: T.safe.hint,
    reveals: [],
  });
  tasks.push({
    id: 'g-safedocs',
    role: 'archivist',
    kind: 'read',
    icon: '📁',
    requires: ['g-safe'],
    title: T.safe.readTitle,
    reveals: safeSus.map((x) => add(`c-mot-${x.id}`, T.motives[x.motive].clue(x.name, v.name, x.g))),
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
      reveals: [add('c-press', T.press.clue(v.name))],
      doc: { style: 'letter', title: T.press.docTitle, blocks: T.press.body(v.name, v.g, victimOcc, st.name).map((text) => ({ t: 'p' as const, text })) },
    });
  }

  // ---------- Interrogador ----------
  const noteLines = sus.map((x) => T.notes.line(x.name, x.g, x.attrs.hair, x.attrs.smoker, T.tics[x.tic]));
  tasks.push({
    id: 'g-notes',
    role: 'interrogator',
    kind: 'read',
    icon: '📓',
    title: T.notes.title,
    reveals: [add('c-notes', T.notes.clue(noteLines), true)],
    doc: { style: 'notebook', title: T.notes.docTitle, blocks: [{ t: 'list', items: noteLines }] },
  });

  const confronted = sus.filter((x) => x.culprit || x.liar);
  const talkers = sus.filter((x) => !x.culprit && !x.liar);
  if (talkers.length) {
    tasks.push({
      id: 'g-statements',
      role: 'interrogator',
      kind: 'read',
      icon: '🗣️',
      title: T.statements.title,
      reveals: talkers.map((x) =>
        add(
          `c-said-${x.id}`,
          x.alibi ? T.statements.clueAlibi(x.name, placeOf(x.place)) : T.statements.clueAlone(x.name, placeOf(x.place), x.g),
        ),
      ),
      doc: {
        style: 'notebook',
        title: T.statements.docTitle,
        blocks: talkers.flatMap((x) => [
          { t: 'h' as const, text: x.name },
          {
            t: 'p' as const,
            text: x.alibi ? T.statements.alibi(placeOf(x.place), time(x.seen!.from), x.g) : T.statements.alone(placeOf(x.place), x.g),
          },
        ]),
      },
    });
  }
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
      hint: T.confront.hint(x.name),
      reveals: [
        add(
          `c-conf-${x.id}`,
          isCulprit ? T.confront.culpritClue(x.name, placeOf(s.fakePlace), v.name) : T.confront.liarClue(x.name, placeOf(x.place)),
        ),
      ],
    });
  }

  // ---------- Acusación ----------
  const motiveOptions: Option[] = rng(s.p.seed ^ 0xabc)
    .shuffle([...sus.map((x) => x.motive), ...s.decoyMotives])
    .map((m) => ({ id: `mo-${m}`, label: T.motives[m].label }));

  const evidence = s.dims.map((d: Dim) => {
    const k = s.killer;
    const raw = d === 'hand' ? k.hand : d === 'shoe' ? String(k.shoe) : d === 'blood' ? k.blood : d === 'hair' ? k.hair : d === 'height' ? T.height(k.height) : '';
    return T.story.dim[d](raw);
  });

  const persons: Person[] = sus.map((x) => ({
    id: x.id,
    name: x.name,
    gender: x.g,
    avatar: x.avatar,
    role: rel(x),
    bio: '',
  }));

  return {
    id,
    generated: true,
    title: st.titles[s.titleIdx],
    tagline: st.tagline,
    emoji: meta.emoji,
    place: st.name,
    difficulty: s.p.difficulty,
    minutes: s.p.minutes,
    intro: [...st.intro({ victim: v.name, vg: v.g, occ: victimOcc, time: time(s.found), spot: st.spot, foundBy: st.foundBy }), T.introEnd(sus.length)],
    roleBriefs: T.roleBriefs,
    victim: { id: 'victim', name: v.name, gender: v.g, avatar: v.avatar, role: victimOcc, bio: '' },
    suspects: persons,
    methods: methodOptions,
    motives: motiveOptions,
    solution: {
      suspectId: culprit.id,
      methodId: `m-${s.method}`,
      motiveId: `mo-${culprit.motive}`,
      story: [
        T.motives[culprit.motive].story(culprit.name, v.name, culprit.g),
        T.methods[s.method].story({ culprit: culprit.first, victim: v.first, weapon: weaponName, spot: st.spot, time: time(s.tod) }),
        T.story.evidence(evidence),
      ],
    },
    tasks,
    clues,
  };
}
