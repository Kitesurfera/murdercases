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
      'El cuerpo lleva días muerto y las moscas llegaron antes que nosotros. Sus larvas son un reloj: si sabes cuánto han crecido, sabes cuándo murió. Averigua cuándo llegaron las primeras.',
    question: '¿Cuándo llegaron las primeras moscas al cuerpo?',
    hints: [
      'Cuenta la larva más vieja, la que queda más a la derecha en la línea. Las cápsulas van después de todas las larvas, aunque sean más pequeñas.',
      'Rebobina hasta que el tubo del calor se llene justo. Si en el plato aún hay una larva, falta tiempo; si no hay nada, te has pasado.',
    ],
    scene: 'El cuerpo estaba a cubierto y allí hacía la misma temperatura que en la calle.',
    sceneWarm: (deg) => `El cuerpo estaba en un sitio cerrado. Dejamos allí un termómetro tres días: hacía ${deg} °C más que en la calle.`,
    sceneCold: (deg) => `El cuerpo estaba en un sitio fresco y en sombra. Dejamos allí un termómetro tres días: hacía ${deg} °C menos que en la calle.`,
    clue: (when) => `Insectos: las primeras moscas llegaron al cuerpo ${when}. Como tarde entonces, la víctima ya había muerto.`,
    when: (wd, day, from, to) => `el ${wd} ${day}, entre las ${from} y las ${to}`,
  },
  en: {
    lang: 'en',
    title: 'Insects on the body',
    prompt:
      'The body has been dead for days and the flies got here before us. Their larvae are a clock: if you know how much they’ve grown, you know when the victim died. Find out when the first ones arrived.',
    question: 'When did the first flies reach the body?',
    hints: [
      'What counts is the oldest one, the one furthest right on the line. Capsules come after every larva, even if they’re smaller.',
      'Rewind until the heat tube is just full. If there’s still a larva in the dish, keep going; if there’s nothing, you’ve gone too far.',
    ],
    scene: 'The body was under cover, and it was the same temperature there as outside.',
    sceneWarm: (deg) => `The body was somewhere enclosed. We left a thermometer there for three days: it was ${deg} °C warmer than outside.`,
    sceneCold: (deg) => `The body was somewhere cool and shaded. We left a thermometer there for three days: it was ${deg} °C colder than outside.`,
    clue: (when) => `Insects: the first flies reached the body ${when}. By then at the latest, the victim was already dead.`,
    when: (wd, day, from, to) => `on ${wd} ${day}, between ${from} and ${to}`,
  },
  fr: {
    lang: 'fr',
    title: 'Insectes du cadavre',
    prompt:
      'Le corps est mort depuis des jours et les mouches sont arrivées avant nous. Leurs larves sont une horloge : si l’on sait combien elles ont grandi, on sait quand la victime est morte. Trouvez quand les premières sont arrivées.',
    question: 'Quand les premières mouches sont-elles arrivées sur le corps ?',
    hints: [
      'C’est la plus vieille qui compte, la plus à droite sur la ligne. Les capsules viennent après toutes les larves, même si elles sont plus petites.',
      'Remontez le temps jusqu’à ce que le tube de chaleur soit juste plein. S’il reste une larve dans la boîte, continuez ; s’il n’y a plus rien, c’est trop loin.',
    ],
    scene: 'Le corps était à l’abri, et il y faisait la même température que dehors.',
    sceneWarm: (deg) => `Le corps était dans un lieu clos. On y a laissé un thermomètre trois jours : il y faisait ${deg} °C de plus que dehors.`,
    sceneCold: (deg) => `Le corps était dans un lieu frais et ombragé. On y a laissé un thermomètre trois jours : il y faisait ${deg} °C de moins que dehors.`,
    clue: (when) => `Insectes : les premières mouches sont arrivées sur le corps ${when}. Au plus tard à ce moment-là, la victime était déjà morte.`,
    when: (wd, day, from, to) => `le ${wd} ${day}, entre ${from} et ${to}`,
  },
  pt: {
    lang: 'pt',
    title: 'Insetos do cadáver',
    prompt:
      'O corpo está morto há dias e as moscas chegaram antes de nós. As larvas são um relógio: se souberes quanto cresceram, sabes quando a vítima morreu. Descobre quando chegaram as primeiras.',
    question: 'Quando chegaram as primeiras moscas ao corpo?',
    hints: [
      'Conta a mais velha, a que fica mais à direita na linha. As cápsulas vêm depois de todas as larvas, mesmo que sejam mais pequenas.',
      'Rebobina até o tubo do calor ficar mesmo cheio. Se no prato ainda há uma larva, falta tempo; se não há nada, foste longe demais.',
    ],
    scene: 'O corpo estava abrigado e lá fazia a mesma temperatura que na rua.',
    sceneWarm: (deg) => `O corpo estava num sítio fechado. Deixámos lá um termómetro três dias: fazia mais ${deg} °C do que na rua.`,
    sceneCold: (deg) => `O corpo estava num sítio fresco e à sombra. Deixámos lá um termómetro três dias: fazia menos ${deg} °C do que na rua.`,
    clue: (when) => `Insetos: as primeiras moscas chegaram ao corpo ${when}. O mais tardar nessa altura, a vítima já estava morta.`,
    when: (wd, day, from, to) => `${wd}, dia ${day}, entre as ${from} e as ${to}`,
  },
  it: {
    lang: 'it',
    title: 'Insetti sul cadavere',
    prompt:
      'Il corpo è morto da giorni e le mosche sono arrivate prima di noi. Le loro larve sono un orologio: se sai quanto sono cresciute, sai quando è morta la vittima. Scopri quando sono arrivate le prime.',
    question: 'Quando sono arrivate le prime mosche sul corpo?',
    hints: [
      'Conta la più vecchia, quella più a destra sulla linea. Le capsule vengono dopo tutte le larve, anche se sono più piccole.',
      'Riavvolgi finché il tubo del calore è pieno giusto. Se nel piatto c’è ancora una larva, manca tempo; se non c’è niente, è troppo indietro.',
    ],
    scene: 'Il corpo era al riparo e lì c’era la stessa temperatura che fuori.',
    sceneWarm: (deg) => `Il corpo era in un luogo chiuso. Ci abbiamo lasciato un termometro per tre giorni: c’erano ${deg} °C in più che fuori.`,
    sceneCold: (deg) => `Il corpo era in un luogo fresco e all’ombra. Ci abbiamo lasciato un termometro per tre giorni: c’erano ${deg} °C in meno che fuori.`,
    clue: (when) => `Insetti: le prime mosche sono arrivate sul corpo ${when}. Al più tardi a quell’ora, la vittima era già morta.`,
    when: (wd, day, from, to) => `${wd} ${day}, tra le ${from} e le ${to}`,
  },
  de: {
    lang: 'de',
    title: 'Insekten an der Leiche',
    prompt:
      'Die Leiche liegt seit Tagen, und die Fliegen waren vor uns da. Ihre Larven sind eine Uhr: Wer weiß, wie weit sie gewachsen sind, weiß, wann das Opfer starb. Finde heraus, wann die ersten kamen.',
    question: 'Wann kamen die ersten Fliegen an die Leiche?',
    hints: [
      'Es zählt die älteste, also die ganz rechts auf der Linie. Kapseln kommen nach allen Larven, auch wenn sie kleiner sind.',
      'Dreh zurück, bis die Wärmeröhre gerade voll ist. Liegt noch eine Larve in der Schale, geh weiter zurück; ist nichts mehr da, war es zu weit.',
    ],
    scene: 'Die Leiche lag geschützt, und dort war es so warm wie draußen.',
    sceneWarm: (deg) => `Die Leiche lag in einem geschlossenen Raum. Drei Tage lang hing dort ein Thermometer: Es war ${deg} °C wärmer als draußen.`,
    sceneCold: (deg) => `Die Leiche lag kühl und im Schatten. Drei Tage lang hing dort ein Thermometer: Es war ${deg} °C kälter als draußen.`,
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
