// Textos de la tarea de insectos (fase 23) en los seis idiomas y la función que la monta (la usan el generador y los
// casos escritos).
import { blockDate, blockId, blockStart, insectAnswer, insectBlock, insectOptionBlocks, BLOCK } from './insects.js';
import { clockText } from './forensicText.js';
import { registerShared, textHash, type Dict } from './i18n.js';
import type { CaseDate, InsectSpec, InsectsTask, Lang } from './types.js';

export interface InsectText {
  lang: Lang;
  title: string;
  prompt: string;
  question: string;
  hints: [string, string];
  /** Dónde estaba el cuerpo, si el caso no lo dice (con y sin corrección del lugar). */
  scene: string;
  sceneWarm: (deg: number) => string;
  sceneCold: (deg: number) => string;
  /** Pista: cuándo llegaron las primeras moscas (`when`, p. ej. «el sábado 14, entre las 06:00 y las 12:00»). */
  clue: (when: string) => string;
  /** «el sábado 14, entre las 06:00 y las 12:00». */
  when: (weekday: string, day: number, from: string, to: string) => string;
}

export const INSECT_TEXT: Record<Lang, InsectText> = {
  es: {
    lang: 'es',
    title: 'Insectos del cadáver',
    prompt:
      'El cuerpo lleva días muerto y las moscas han llegado antes que nosotros. Identifica la especie, busca la muestra más vieja y suma los grados-hora hacia atrás con las temperaturas: así sabrás cuándo llegaron las primeras moscas.',
    question: '¿Cuándo llegaron las primeras moscas al cuerpo?',
    hints: [
      'Lo que manda es la muestra más vieja: la fase más avanzada (las pupas van después de las larvas) y, entre las larvas de tercer estadio, la más larga.',
      'En cada bloque de 6 h, resta el umbral de la especie a la temperatura del lugar y multiplica por 6. Suma hacia atrás desde la recogida hasta llegar a los grados-hora de la muestra.',
    ],
    scene: 'El cuerpo estaba a cubierto, a la temperatura de la calle: valen las de la estación meteorológica.',
    sceneWarm: (deg) => `El cuerpo estaba en un sitio cerrado y más caliente que la calle: durante tres días se midió allí y salió ${deg} °C por encima de la estación. Súmalos a cada bloque.`,
    sceneCold: (deg) => `El cuerpo estaba en un sitio fresco y en sombra: durante tres días se midió allí y salió ${deg} °C por debajo de la estación. Réstalos a cada bloque.`,
    clue: (when) => `Insectos: las primeras moscas llegaron al cuerpo ${when}. Como tarde entonces, la víctima ya había muerto.`,
    when: (wd, day, from, to) => `el ${wd} ${day}, entre las ${from} y las ${to}`,
  },
  en: {
    lang: 'en',
    title: 'Insects on the body',
    prompt:
      'The body has been dead for days and the flies got here before us. Identify the species, find the oldest specimen and add up the degree-hours backwards using the temperatures: that tells you when the first flies arrived.',
    question: 'When did the first flies reach the body?',
    hints: [
      'The oldest specimen is what counts: the most advanced stage (pupae come after larvae) and, among third-instar larvae, the longest one.',
      'In each 6-hour block, subtract the species’ threshold from the temperature at the scene and multiply by 6. Add backwards from the collection until you reach the specimen’s degree-hours.',
    ],
    scene: 'The body was under cover, at outdoor temperature: the weather station’s readings apply.',
    sceneWarm: (deg) => `The body was somewhere enclosed and warmer than outside: measured there for three days, it came out ${deg} °C above the station. Add them to each block.`,
    sceneCold: (deg) => `The body was somewhere cool and shaded: measured there for three days, it came out ${deg} °C below the station. Subtract them from each block.`,
    clue: (when) => `Insects: the first flies reached the body ${when}. By then at the latest, the victim was already dead.`,
    when: (wd, day, from, to) => `on ${wd} ${day}, between ${from} and ${to}`,
  },
  fr: {
    lang: 'fr',
    title: 'Insectes du cadavre',
    prompt:
      'Le corps est mort depuis des jours et les mouches sont arrivées avant nous. Identifiez l’espèce, trouvez le prélèvement le plus vieux et additionnez les degrés-heures à rebours avec les températures : vous saurez quand les premières mouches sont arrivées.',
    question: 'Quand les premières mouches sont-elles arrivées sur le corps ?',
    hints: [
      'C’est le prélèvement le plus vieux qui compte : le stade le plus avancé (les pupes viennent après les larves) et, parmi les larves de troisième stade, la plus longue.',
      'Dans chaque tranche de 6 h, retirez le seuil de l’espèce à la température du lieu et multipliez par 6. Additionnez à rebours depuis le prélèvement jusqu’à atteindre les degrés-heures de l’échantillon.',
    ],
    scene: 'Le corps était à l’abri, à la température extérieure : les relevés de la station météo s’appliquent.',
    sceneWarm: (deg) => `Le corps était dans un lieu clos, plus chaud que dehors : mesuré sur place pendant trois jours, il faisait ${deg} °C de plus qu’à la station. Ajoutez-les à chaque tranche.`,
    sceneCold: (deg) => `Le corps était dans un lieu frais et ombragé : mesuré sur place pendant trois jours, il faisait ${deg} °C de moins qu’à la station. Retirez-les de chaque tranche.`,
    clue: (when) => `Insectes : les premières mouches sont arrivées sur le corps ${when}. Au plus tard à ce moment-là, la victime était déjà morte.`,
    when: (wd, day, from, to) => `le ${wd} ${day}, entre ${from} et ${to}`,
  },
  pt: {
    lang: 'pt',
    title: 'Insetos do cadáver',
    prompt:
      'O corpo está morto há dias e as moscas chegaram antes de nós. Identifica a espécie, procura a amostra mais velha e soma os graus-hora para trás com as temperaturas: assim sabes quando chegaram as primeiras moscas.',
    question: 'Quando chegaram as primeiras moscas ao corpo?',
    hints: [
      'O que conta é a amostra mais velha: a fase mais avançada (as pupas vêm depois das larvas) e, entre as larvas de terceiro estádio, a mais comprida.',
      'Em cada bloco de 6 h, subtrai o limiar da espécie à temperatura do local e multiplica por 6. Soma para trás desde a recolha até chegares aos graus-hora da amostra.',
    ],
    scene: 'O corpo estava abrigado, à temperatura da rua: valem as da estação meteorológica.',
    sceneWarm: (deg) => `O corpo estava num sítio fechado e mais quente do que a rua: medido lá durante três dias, deu ${deg} °C acima da estação. Soma-os a cada bloco.`,
    sceneCold: (deg) => `O corpo estava num sítio fresco e à sombra: medido lá durante três dias, deu ${deg} °C abaixo da estação. Subtrai-os a cada bloco.`,
    clue: (when) => `Insetos: as primeiras moscas chegaram ao corpo ${when}. O mais tardar nessa altura, a vítima já estava morta.`,
    when: (wd, day, from, to) => `${wd}, dia ${day}, entre as ${from} e as ${to}`,
  },
  it: {
    lang: 'it',
    title: 'Insetti sul cadavere',
    prompt:
      'Il corpo è morto da giorni e le mosche sono arrivate prima di noi. Identifica la specie, trova il campione più vecchio e somma i gradi-ora all’indietro con le temperature: così saprai quando sono arrivate le prime mosche.',
    question: 'Quando sono arrivate le prime mosche sul corpo?',
    hints: [
      'Conta il campione più vecchio: lo stadio più avanzato (le pupe vengono dopo le larve) e, tra le larve di terzo stadio, la più lunga.',
      'In ogni blocco di 6 ore, togli la soglia della specie alla temperatura del luogo e moltiplica per 6. Somma all’indietro dalla raccolta finché arrivi ai gradi-ora del campione.',
    ],
    scene: 'Il corpo era al riparo, alla temperatura esterna: valgono i dati della stazione meteo.',
    sceneWarm: (deg) => `Il corpo era in un luogo chiuso e più caldo dell’esterno: misurato lì per tre giorni, risultava ${deg} °C sopra la stazione. Aggiungili a ogni blocco.`,
    sceneCold: (deg) => `Il corpo era in un luogo fresco e all’ombra: misurato lì per tre giorni, risultava ${deg} °C sotto la stazione. Toglili da ogni blocco.`,
    clue: (when) => `Insetti: le prime mosche sono arrivate sul corpo ${when}. Al più tardi a quell’ora, la vittima era già morta.`,
    when: (wd, day, from, to) => `${wd} ${day}, tra le ${from} e le ${to}`,
  },
  de: {
    lang: 'de',
    title: 'Insekten an der Leiche',
    prompt:
      'Die Leiche liegt seit Tagen, und die Fliegen waren vor uns da. Bestimme die Art, finde die älteste Probe und zähle mit den Temperaturen die Gradstunden rückwärts: So erfährst du, wann die ersten Fliegen kamen.',
    question: 'Wann kamen die ersten Fliegen an die Leiche?',
    hints: [
      'Es zählt die älteste Probe: das am weitesten entwickelte Stadium (Puppen kommen nach den Larven) und unter den Larven im dritten Stadium die längste.',
      'Ziehe in jedem 6-Stunden-Block die Schwelle der Art von der Temperatur am Fundort ab und nimm das Ergebnis mal 6. Zähle von der Probenahme rückwärts, bis die Gradstunden der Probe erreicht sind.',
    ],
    scene: 'Die Leiche lag geschützt, bei Außentemperatur: Es gelten die Werte der Wetterstation.',
    sceneWarm: (deg) => `Die Leiche lag in einem geschlossenen Raum, wärmer als draußen: Drei Tage lang dort gemessen, war es ${deg} °C wärmer als an der Station. Zähle sie zu jedem Block dazu.`,
    sceneCold: (deg) => `Die Leiche lag kühl und im Schatten: Drei Tage lang dort gemessen, war es ${deg} °C kälter als an der Station. Ziehe sie von jedem Block ab.`,
    clue: (when) => `Insekten: Die ersten Fliegen kamen ${when} an die Leiche. Spätestens da war das Opfer schon tot.`,
    when: (wd, day, from, to) => `am ${wd}, dem ${day}., zwischen ${from} und ${to}`,
  },
};

const T_OF = (lang: Lang | InsectText) => (typeof lang === 'string' ? INSECT_TEXT[lang] : lang);
const p2 = (n: number) => String(n).padStart(2, '0');

/** Día de la semana de una fecha, en el idioma. */
export function weekday(lang: Lang, d: CaseDate): string {
  return new Intl.DateTimeFormat(lang, { weekday: 'long', timeZone: 'UTC' }).format(new Date(Date.UTC(d.y, d.m - 1, d.d, 12)));
}

/** Etiqueta neutra de un bloque (igual en todos los idiomas): «14/03 · 06:00–12:00». */
export function blockLabel(date: CaseDate, min: number): string {
  const d = blockDate(date, min);
  const h = (((min % 1440) + 1440) % 1440) / 60;
  return `${p2(d.d)}/${p2(d.m)} · ${p2(h)}:00–${p2(h + BLOCK)}:00`;
}

/** «el sábado 14, entre las 06:00 y las 12:00» para la pista. */
export function blockWhen(lang: Lang | InsectText, date: CaseDate, min: number): string {
  const T = T_OF(lang);
  const d = blockDate(date, min);
  return T.when(weekday(T.lang, d), d.d, clockText(T.lang, min), clockText(T.lang, min + BLOCK * 60));
}

/** Cuándo llegaron las primeras moscas según los datos (para la pista). */
export function insectWhen(lang: Lang | InsectText, d: InsectSpec): string {
  return blockWhen(lang, d.date, blockStart(d, insectBlock(d)));
}

/** Texto del lugar por defecto según la corrección. */
export function insectScene(lang: Lang | InsectText, offset: number): string {
  const T = T_OF(lang);
  return offset > 0 ? T.sceneWarm(offset) : offset < 0 ? T.sceneCold(-offset) : T.scene;
}

export function insectsTask(
  lang: Lang | InsectText,
  p: { id: string; insects: InsectSpec; scene?: string; title?: string; prompt?: string; question?: string; icon?: string; requires?: string[]; reveals: string[] },
): InsectsTask {
  const T = T_OF(lang);
  const d = p.insects;
  return {
    id: p.id,
    role: 'forensic',
    kind: 'insects',
    icon: p.icon ?? '🪰',
    title: p.title ?? T.title,
    prompt: p.prompt ?? T.prompt,
    insects: d,
    scene: p.scene ?? insectScene(T, d.offset),
    question: p.question ?? T.question,
    options: insectOptionBlocks(d).map((k) => {
      const min = blockStart(d, k);
      return { id: blockId(min), label: blockLabel(d.date, min) };
    }),
    answer: insectAnswer(d),
    hints: T.hints,
    ...(p.requires ? { requires: p.requires } : {}),
    reveals: p.reveals,
  };
}

// Diccionario compartido para los casos escritos en español (los textos fijos de la tarea).
for (const lang of Object.keys(INSECT_TEXT) as Lang[]) {
  if (lang === 'es') continue;
  const es = INSECT_TEXT.es;
  const t = INSECT_TEXT[lang];
  const d: Dict = {};
  for (const k of ['title', 'prompt', 'question', 'scene'] as const) d[textHash(es[k])] = t[k];
  es.hints.forEach((v, i) => (d[textHash(v)] = t.hints[i]));
  registerShared(lang, d);
}
