// Textos de la tarea de toxicología (fase 24) en los seis idiomas y la función que la monta (la usan el generador y
// los casos escritos).
import { SUBSTANCES, toxAnswer, toxDelta, toxOptionMinutes } from './tox.js';
import { clockText } from './forensicText.js';
import { registerShared, textHash, type Dict } from './i18n.js';
import type { Lang, ToxLevel, ToxSpec, ToxSubstance, ToxTask } from './types.js';

type Usual = 'nicotine' | 'caffeine' | 'paracetamol' | 'ibuprofen' | 'omeprazole';

export interface ToxText {
  lang: Lang;
  title: string;
  prompt: string;
  question: string;
  hints: [string, string];
  /** De dónde sale la dosis inicial, si el caso no lo dice. */
  dose: string;
  names: Record<ToxSubstance, string>;
  /** Línea de la ficha médica que explica cada sustancia de la vida diaria. */
  record: Record<Usual, string>;
  /** Nivel en minúscula («tóxica»), para frases. */
  levels: Record<ToxLevel, string>;
  /** «2 h 30 min antes de morir». */
  before: (dur: string) => string;
  at: (t: string) => string;
  between: (a: string, b: string) => string;
  /** Pista: la sustancia, la dosis, cuánto antes de morir y, si se sabe, a qué hora. */
  clue: (name: string, level: ToxLevel, dur: string, when?: string) => string;
  /** Hecho para la cronología. */
  event: (victim: string, name: string) => string;
  /** Frase de la solución: cuándo y cómo se la dio. */
  story: (culprit: string, victim: string, name: string, time: string) => string;
}

const paren = (w?: string) => (w ? ` (${w})` : '');

export const TOX_TEXT: Record<Lang, ToxText> = {
  es: {
    lang: 'es',
    title: 'Análisis toxicológico',
    prompt:
      'Ha llegado el análisis de sangre de la víctima. Busca en el cromatograma la sustancia que no cuadra con su vida diaria, calcula cuánta había con la recta de calibrado y cuenta las semividas desde la dosis inicial: así sabrás cuánto antes de morir se la dieron.',
    question: '¿Cuánto antes de morir le dieron la sustancia?',
    hints: [
      'Cada pico sale a su tiempo de retención: búscalo con cuidado en la tabla, que hay sustancias que salen casi a la vez. Lo que explica su ficha médica no es lo que buscas.',
      'Divide el área del pico entre la del patrón interno y pasa ese cociente a mg/L con la recta. Tras la muerte ya no se elimina: cuenta cuántas veces hay que partir por la mitad la dosis inicial para llegar a lo medido y multiplica por la semivida.',
    ],
    dose: 'En la copa que había junto a la víctima quedaban restos: por la dosis y su peso, el laboratorio estima la concentración inicial en sangre.',
    names: {
      nicotine: 'nicotina',
      caffeine: 'cafeína',
      paracetamol: 'paracetamol',
      ibuprofen: 'ibuprofeno',
      omeprazole: 'omeprazol',
      ghb: 'GHB',
      zolpidem: 'zolpidem',
      midazolam: 'midazolam',
      zopiclone: 'zopiclona',
      gbl: 'GBL',
      zaleplon: 'zaleplón',
      alprazolam: 'alprazolam',
      clonazepam: 'clonazepam',
    },
    record: {
      nicotine: 'Fuma a diario (nicotina).',
      caffeine: 'Toma café todos los días (cafeína).',
      paracetamol: 'Paracetamol para las jaquecas.',
      ibuprofen: 'Ibuprofeno para la espalda.',
      omeprazole: 'Omeprazol para el estómago.',
    },
    levels: { therapeutic: 'terapéutica', toxic: 'tóxica', lethal: 'letal' },
    before: (dur) => `${dur} antes de morir`,
    at: (t) => `hacia las ${t}`,
    between: (a, b) => `entre las ${a} y las ${b}`,
    clue: (name, level, dur, when) =>
      `Toxicología: dosis ${TOX_TEXT.es.levels[level]} de ${name}, tomada unas ${dur} antes de morir${paren(when)}. Quien se la dio estaba con la víctima a esa hora.`,
    event: (victim, name) => `${victim} toma ${name} sin saberlo`,
    story: (c, v, name, t) => `Antes, hacia las ${t}, ${c} le había echado ${name} en la bebida a ${v} para que no pudiera defenderse.`,
  },
  en: {
    lang: 'en',
    title: 'Toxicology report',
    prompt:
      'The victim’s blood analysis is in. Find the substance in the chromatogram that doesn’t fit their daily life, work out how much there was with the calibration line and count the half-lives from the initial dose: that tells you how long before death it was given.',
    question: 'How long before death was the substance given?',
    hints: [
      'Each peak comes out at its retention time: look it up carefully in the table, as some substances come out almost together. Whatever the medical record explains is not what you are after.',
      'Divide the peak area by the internal standard’s and turn that ratio into mg/L with the line. After death nothing is eliminated: count how many times the initial dose has to be halved to reach the measured value and multiply by the half-life.',
    ],
    dose: 'There was residue in the glass next to the victim: from the dose and body weight, the lab estimates the initial blood concentration.',
    names: {
      nicotine: 'nicotine',
      caffeine: 'caffeine',
      paracetamol: 'paracetamol',
      ibuprofen: 'ibuprofen',
      omeprazole: 'omeprazole',
      ghb: 'GHB',
      zolpidem: 'zolpidem',
      midazolam: 'midazolam',
      zopiclone: 'zopiclone',
      gbl: 'GBL',
      zaleplon: 'zaleplon',
      alprazolam: 'alprazolam',
      clonazepam: 'clonazepam',
    },
    record: {
      nicotine: 'Daily smoker (nicotine).',
      caffeine: 'Drinks coffee every day (caffeine).',
      paracetamol: 'Paracetamol for migraines.',
      ibuprofen: 'Ibuprofen for back pain.',
      omeprazole: 'Omeprazole for the stomach.',
    },
    levels: { therapeutic: 'therapeutic', toxic: 'toxic', lethal: 'lethal' },
    before: (dur) => `${dur} before death`,
    at: (t) => `around ${t}`,
    between: (a, b) => `between ${a} and ${b}`,
    clue: (name, level, dur, when) =>
      `Toxicology: a ${TOX_TEXT.en.levels[level]} dose of ${name}, taken about ${dur} before death${paren(when)}. Whoever gave it was with the victim at that time.`,
    event: (victim, name) => `${victim} unknowingly takes ${name}`,
    story: (c, v, name, t) => `Earlier, around ${t}, ${c} had slipped ${name} into ${v}’s drink so there would be no fight.`,
  },
  fr: {
    lang: 'fr',
    title: 'Analyse toxicologique',
    prompt:
      'L’analyse de sang de la victime est arrivée. Trouvez sur le chromatogramme la substance qui ne colle pas avec sa vie quotidienne, calculez sa quantité avec la droite d’étalonnage et comptez les demi-vies depuis la dose initiale : vous saurez combien de temps avant la mort on la lui a donnée.',
    question: 'Combien de temps avant la mort lui a-t-on donné la substance ?',
    hints: [
      'Chaque pic sort à son temps de rétention : cherchez-le bien dans le tableau, certaines substances sortent presque en même temps. Ce qu’explique son dossier médical n’est pas ce que vous cherchez.',
      'Divisez l’aire du pic par celle de l’étalon interne et convertissez ce rapport en mg/L avec la droite. Après la mort, rien n’est éliminé : comptez combien de fois il faut diviser la dose initiale par deux pour arriver à la mesure, puis multipliez par la demi-vie.',
    ],
    dose: 'Il restait des traces dans le verre près de la victime : d’après la dose et le poids, le labo estime la concentration initiale dans le sang.',
    names: {
      nicotine: 'nicotine',
      caffeine: 'caféine',
      paracetamol: 'paracétamol',
      ibuprofen: 'ibuprofène',
      omeprazole: 'oméprazole',
      ghb: 'GHB',
      zolpidem: 'zolpidem',
      midazolam: 'midazolam',
      zopiclone: 'zopiclone',
      gbl: 'GBL',
      zaleplon: 'zaléplon',
      alprazolam: 'alprazolam',
      clonazepam: 'clonazépam',
    },
    record: {
      nicotine: 'Fume tous les jours (nicotine).',
      caffeine: 'Boit du café tous les jours (caféine).',
      paracetamol: 'Paracétamol pour les migraines.',
      ibuprofen: 'Ibuprofène pour le dos.',
      omeprazole: 'Oméprazole pour l’estomac.',
    },
    levels: { therapeutic: 'thérapeutique', toxic: 'toxique', lethal: 'létale' },
    before: (dur) => `${dur} avant la mort`,
    at: (t) => `vers ${t}`,
    between: (a, b) => `entre ${a} et ${b}`,
    clue: (name, level, dur, when) =>
      `Toxicologie : dose ${TOX_TEXT.fr.levels[level]} de ${name}, prise environ ${dur} avant la mort${paren(when)}. La personne qui l’a donnée était avec la victime à cette heure-là.`,
    event: (victim, name) => `Prise de ${name} par ${victim}, à son insu`,
    story: (c, v, name, t) => `Plus tôt, vers ${t}, ${c} avait glissé une dose de ${name} dans le verre de ${v} pour l’empêcher de se défendre.`,
  },
  pt: {
    lang: 'pt',
    title: 'Análise toxicológica',
    prompt:
      'Chegou a análise ao sangue da vítima. Procura no cromatograma a substância que não bate com o dia a dia dela, calcula quanto havia com a reta de calibração e conta as semividas desde a dose inicial: assim sabes quanto tempo antes de morrer lha deram.',
    question: 'Quanto tempo antes de morrer lhe deram a substância?',
    hints: [
      'Cada pico sai no seu tempo de retenção: procura-o com cuidado na tabela, que há substâncias que saem quase ao mesmo tempo. O que a ficha médica explica não é o que procuras.',
      'Divide a área do pico pela do padrão interno e passa esse quociente a mg/L com a reta. Depois da morte já nada se elimina: conta quantas vezes é preciso dividir a dose inicial ao meio até chegar ao valor medido e multiplica pela semivida.',
    ],
    dose: 'No copo junto à vítima havia restos: pela dose e pelo peso, o laboratório estima a concentração inicial no sangue.',
    names: {
      nicotine: 'nicotina',
      caffeine: 'cafeína',
      paracetamol: 'paracetamol',
      ibuprofen: 'ibuprofeno',
      omeprazole: 'omeprazol',
      ghb: 'GHB',
      zolpidem: 'zolpidem',
      midazolam: 'midazolam',
      zopiclone: 'zopiclona',
      gbl: 'GBL',
      zaleplon: 'zaleplom',
      alprazolam: 'alprazolam',
      clonazepam: 'clonazepam',
    },
    record: {
      nicotine: 'Fuma todos os dias (nicotina).',
      caffeine: 'Bebe café todos os dias (cafeína).',
      paracetamol: 'Paracetamol para as enxaquecas.',
      ibuprofen: 'Ibuprofeno para as costas.',
      omeprazole: 'Omeprazol para o estômago.',
    },
    levels: { therapeutic: 'terapêutica', toxic: 'tóxica', lethal: 'letal' },
    before: (dur) => `${dur} antes de morrer`,
    at: (t) => `por volta das ${t}`,
    between: (a, b) => `entre as ${a} e as ${b}`,
    clue: (name, level, dur, when) =>
      `Toxicologia: dose ${TOX_TEXT.pt.levels[level]} de ${name}, tomada cerca de ${dur} antes de morrer${paren(when)}. Quem lha deu estava com a vítima a essa hora.`,
    event: (victim, name) => `${victim} toma ${name} sem saber`,
    story: (c, v, name, t) => `Antes, por volta das ${t}, ${c} tinha deitado ${name} na bebida de ${v} para que não se pudesse defender.`,
  },
  it: {
    lang: 'it',
    title: 'Analisi tossicologica',
    prompt:
      'È arrivata l’analisi del sangue della vittima. Trova nel cromatogramma la sostanza che non torna con la sua vita quotidiana, calcola quanta ce n’era con la retta di taratura e conta le emivite dalla dose iniziale: così saprai quanto prima della morte gliel’hanno data.',
    question: 'Quanto prima della morte le è stata data la sostanza?',
    hints: [
      'Ogni picco esce al suo tempo di ritenzione: cercalo con attenzione nella tabella, perché alcune sostanze escono quasi insieme. Quello che spiega la sua cartella clinica non è ciò che cerchi.',
      'Dividi l’area del picco per quella dello standard interno e trasforma il rapporto in mg/L con la retta. Dopo la morte non si elimina più nulla: conta quante volte bisogna dimezzare la dose iniziale per arrivare al valore misurato e moltiplica per l’emivita.',
    ],
    dose: 'Nel bicchiere accanto alla vittima c’erano dei residui: dalla dose e dal peso, il laboratorio stima la concentrazione iniziale nel sangue.',
    names: {
      nicotine: 'nicotina',
      caffeine: 'caffeina',
      paracetamol: 'paracetamolo',
      ibuprofen: 'ibuprofene',
      omeprazole: 'omeprazolo',
      ghb: 'GHB',
      zolpidem: 'zolpidem',
      midazolam: 'midazolam',
      zopiclone: 'zopiclone',
      gbl: 'GBL',
      zaleplon: 'zaleplon',
      alprazolam: 'alprazolam',
      clonazepam: 'clonazepam',
    },
    record: {
      nicotine: 'Fuma ogni giorno (nicotina).',
      caffeine: 'Beve caffè ogni giorno (caffeina).',
      paracetamol: 'Paracetamolo per l’emicrania.',
      ibuprofen: 'Ibuprofene per la schiena.',
      omeprazole: 'Omeprazolo per lo stomaco.',
    },
    levels: { therapeutic: 'terapeutica', toxic: 'tossica', lethal: 'letale' },
    before: (dur) => `${dur} prima della morte`,
    at: (t) => `verso le ${t}`,
    between: (a, b) => `tra le ${a} e le ${b}`,
    clue: (name, level, dur, when) =>
      `Tossicologia: dose ${TOX_TEXT.it.levels[level]} di ${name}, assunta circa ${dur} prima della morte${paren(when)}. Chi gliel’ha data era con la vittima a quell’ora.`,
    event: (victim, name) => `${victim} assume ${name} senza saperlo`,
    story: (c, v, name, t) => `Prima, verso le ${t}, ${c} aveva messo una dose di ${name} nella bevanda di ${v} perché non potesse difendersi.`,
  },
  de: {
    lang: 'de',
    title: 'Toxikologisches Gutachten',
    prompt:
      'Die Blutanalyse des Opfers ist da. Finde im Chromatogramm die Substanz, die nicht zu seinem Alltag passt, berechne mit der Kalibriergeraden, wie viel davon da war, und zähle die Halbwertszeiten ab der Anfangsdosis: So weißt du, wie lange vor dem Tod sie verabreicht wurde.',
    question: 'Wie lange vor dem Tod wurde die Substanz verabreicht?',
    hints: [
      'Jeder Peak erscheint bei seiner Retentionszeit: Such sie sorgfältig in der Tabelle, manche Substanzen kommen fast gleichzeitig. Was die Krankenakte erklärt, ist nicht das Gesuchte.',
      'Teile die Peakfläche durch die des internen Standards und rechne das Verhältnis mit der Geraden in mg/L um. Nach dem Tod wird nichts mehr abgebaut: Zähle, wie oft man die Anfangsdosis halbieren muss, bis man beim Messwert ist, und multipliziere mit der Halbwertszeit.',
    ],
    dose: 'Im Glas neben dem Opfer waren Rückstände: Aus Dosis und Körpergewicht schätzt das Labor die Anfangskonzentration im Blut.',
    names: {
      nicotine: 'Nikotin',
      caffeine: 'Koffein',
      paracetamol: 'Paracetamol',
      ibuprofen: 'Ibuprofen',
      omeprazole: 'Omeprazol',
      ghb: 'GHB',
      zolpidem: 'Zolpidem',
      midazolam: 'Midazolam',
      zopiclone: 'Zopiclon',
      gbl: 'GBL',
      zaleplon: 'Zaleplon',
      alprazolam: 'Alprazolam',
      clonazepam: 'Clonazepam',
    },
    record: {
      nicotine: 'Raucht täglich (Nikotin).',
      caffeine: 'Trinkt jeden Tag Kaffee (Koffein).',
      paracetamol: 'Paracetamol gegen Migräne.',
      ibuprofen: 'Ibuprofen gegen Rückenschmerzen.',
      omeprazole: 'Omeprazol für den Magen.',
    },
    levels: { therapeutic: 'therapeutisch', toxic: 'toxisch', lethal: 'tödlich' },
    before: (dur) => `${dur} vor dem Tod`,
    at: (t) => `gegen ${t}`,
    between: (a, b) => `zwischen ${a} und ${b}`,
    clue: (name, level, dur, when) =>
      `Toxikologie: ${{ therapeutic: 'therapeutische', toxic: 'toxische', lethal: 'tödliche' }[level]} Dosis ${name}, etwa ${dur} vor dem Tod eingenommen${paren(when)}. Wer sie verabreicht hat, war zu dieser Zeit beim Opfer.`,
    event: (victim, name) => `${victim} nimmt unwissentlich ${name} ein`,
    story: (c, v, name, t) => `Vorher, gegen ${t}, hatte ${c} ${v} ${name} ins Getränk gemischt, damit keine Gegenwehr möglich war.`,
  },
};

const T_OF = (lang: Lang | ToxText) => (typeof lang === 'string' ? TOX_TEXT[lang] : lang);

/** «2 h 30 min», «1 h», «45 min». */
export function durText(min: number): string {
  const h = Math.floor(min / 60);
  const m = Math.round(min % 60);
  return h && m ? `${h} h ${m} min` : h ? `${h} h` : `${m} min`;
}

/** Cuánto antes de morir y, si se sabe la hora de la muerte (o su ventana), a qué hora fue (para la pista). */
export function toxClue(lang: Lang | ToxText, d: ToxSpec, death?: { at: number } | { from: number; to: number }): string {
  const T = T_OF(lang);
  const dt = toxDelta(d);
  const when = !death ? undefined : 'at' in death ? T.at(clockText(T.lang, death.at - dt)) : T.between(clockText(T.lang, death.from - dt), clockText(T.lang, death.to - dt));
  return T.clue(T.names[d.target], d.level, durText(dt), when);
}

export function toxTask(
  lang: Lang | ToxText,
  p: { id: string; tox: ToxSpec; dose?: string; title?: string; prompt?: string; question?: string; icon?: string; requires?: string[]; reveals: string[] },
): ToxTask {
  const T = T_OF(lang);
  const d = p.tox;
  return {
    id: p.id,
    role: 'forensic',
    kind: 'tox',
    icon: p.icon ?? '🧪',
    title: p.title ?? T.title,
    prompt: p.prompt ?? T.prompt,
    tox: d,
    dose: p.dose ?? T.dose,
    question: p.question ?? T.question,
    options: toxOptionMinutes(d).map((m) => ({ id: `h${m}`, label: T.before(durText(m)) })),
    answer: toxAnswer(d),
    hints: T.hints,
    ...(p.requires ? { requires: p.requires } : {}),
    reveals: p.reveals,
  };
}

/** Semividas posibles en minutos (para traducir las opciones de los casos escritos). */
const HALF_MINUTES = [...new Set(Object.values(SUBSTANCES).flatMap((s) => (s.half ? [1, 2, 3, 4, 5, 6, 7, 8].map((k) => Math.round(k * s.half! * 60)) : [])))];

// Diccionario compartido para los casos escritos en español (los textos fijos de la tarea y las opciones).
for (const lang of Object.keys(TOX_TEXT) as Lang[]) {
  if (lang === 'es') continue;
  const es = TOX_TEXT.es;
  const t = TOX_TEXT[lang];
  const d: Dict = {};
  for (const k of ['title', 'prompt', 'question', 'dose'] as const) d[textHash(es[k])] = t[k];
  es.hints.forEach((v, i) => (d[textHash(v)] = t.hints[i]));
  for (const m of HALF_MINUTES) d[textHash(es.before(durText(m)))] = t.before(durText(m));
  registerShared(lang, d);
}
