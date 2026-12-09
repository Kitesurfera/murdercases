// Textos de la tarea de pelos y fibras (fase 33) en los seis idiomas y la función que la monta (la usan el generador y
// los casos escritos).
import { HAIR_COLOURS, fibreAnswer } from './fibres.js';
import { registerShared, textHash, type Dict } from './i18n.js';
import type { FabricId, FibreSpec, FibreTask, HairColour, Lang } from './types.js';

export interface FibreText {
  lang: Lang;
  title: string;
  prompt: string;
  question: string;
  hints: [string, string];
  /** Color del pelo, en minúscula («castaño»). */
  colours: Record<HairColour, string>;
  /** Etiqueta de opción («Castaño»). */
  option: (c: HairColour) => string;
  fabrics: Record<FabricId, string>;
  animals: Record<'cat' | 'dog', string>;
  /** Pista: el color del pelo arrancado (dos redacciones). */
  clue: (colour: string, k?: number) => string;
}

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

export const FIBRE_TEXT: Record<Lang, FibreText> = {
  es: {
    lang: 'es',
    title: 'Pelos y fibras',
    prompt:
      'En el forcejeo, quien atacó dejó restos en la ropa de la víctima. Pasa la cinta adhesiva por la manga y mira al microscopio lo que se ha quedado pegado: busca el pelo arrancado de raíz.',
    question: '¿De qué color es el pelo arrancado en el forcejeo?',
    hints: [
      'Humano: médula fina, partida o ninguna. Animal: médula ancha, como una escalera. Fibra: grosor uniforme y sin raíz. Los pelos de la víctima no cuentan: compáralos con su muestra.',
      'Un pelo arrancado trae la raíz estirada, con un manguito de tejido; uno caído solo tiene el bulbo seco y redondo.',
    ],
    colours: { brown: 'castaño', blond: 'rubio', red: 'pelirrojo', black: 'negro', grey: 'canoso' },
    option: (c) => cap(FIBRE_TEXT.es.colours[c]),
    fabrics: { wool: 'lana', cotton: 'algodón', silk: 'seda', poly: 'poliéster' },
    animals: { cat: 'gato', dog: 'perro' },
    clue: (c, k = 0) =>
      [
        `Pelos y fibras: en la ropa de la víctima quedó un pelo ${c} arrancado de raíz en el forcejeo. No es suyo.`,
        `Pelos y fibras: la cinta levantó de la manga de la víctima un pelo ${c} arrancado a tirones: es de quien la atacó.`,
      ][k],
  },
  en: {
    lang: 'en',
    title: 'Hair and fibres',
    prompt:
      "In the struggle, the attacker left traces on the victim's clothes. Run the sticky tape along the sleeve and look at what it picked up under the microscope: find the hair pulled out by the root.",
    question: 'What colour is the hair pulled out in the struggle?',
    hints: [
      "Human: thin, broken or no medulla. Animal: wide medulla, like a ladder. Fibre: even thickness and no root. The victim's own hairs don't count: compare them with the reference sample.",
      'A pulled-out hair has a stretched root with a sleeve of tissue; a shed one only has a dry, round bulb.',
    ],
    colours: { brown: 'brown', blond: 'blond', red: 'red', black: 'black', grey: 'grey' },
    option: (c) => cap(FIBRE_TEXT.en.colours[c]),
    fabrics: { wool: 'wool', cotton: 'cotton', silk: 'silk', poly: 'polyester' },
    animals: { cat: 'cat', dog: 'dog' },
    clue: (c, k = 0) =>
      [
        `Hair and fibres: a ${c} hair, pulled out by the root in the struggle, was left on the victim's clothes. It isn't the victim's.`,
        `Hair and fibres: the tape lifted a ${c} hair, torn out by the root, from the victim's sleeve: it belongs to the attacker.`,
      ][k],
  },
  fr: {
    lang: 'fr',
    title: 'Cheveux et fibres',
    prompt:
      'Pendant la lutte, l’agresseur a laissé des traces sur les vêtements de la victime. Passez le ruban adhésif sur la manche et regardez au microscope ce qui y est resté collé : trouvez le cheveu arraché avec sa racine.',
    question: 'De quelle couleur est le cheveu arraché pendant la lutte ?',
    hints: [
      'Humain : moelle fine, fragmentée ou absente. Animal : moelle large, en échelle. Fibre : épaisseur régulière et pas de racine. Les cheveux de la victime ne comptent pas : comparez-les avec son échantillon.',
      'Un cheveu arraché a la racine étirée, avec un manchon de tissu ; un cheveu tombé n’a qu’un bulbe sec et rond.',
    ],
    colours: { brown: 'châtain', blond: 'blond', red: 'roux', black: 'noir', grey: 'gris' },
    option: (c) => cap(FIBRE_TEXT.fr.colours[c]),
    fabrics: { wool: 'laine', cotton: 'coton', silk: 'soie', poly: 'polyester' },
    animals: { cat: 'chat', dog: 'chien' },
    clue: (c, k = 0) =>
      [
        `Cheveux et fibres : un cheveu ${c}, arraché avec sa racine pendant la lutte, est resté sur les vêtements de la victime. Ce n’est pas le sien.`,
        `Cheveux et fibres : le ruban a prélevé sur la manche de la victime un cheveu ${c} arraché avec sa racine : il appartient à l’agresseur.`,
      ][k],
  },
  pt: {
    lang: 'pt',
    title: 'Cabelos e fibras',
    prompt:
      'Na luta, quem atacou deixou vestígios na roupa da vítima. Passa a fita adesiva pela manga e vê ao microscópio o que ficou colado: procura o cabelo arrancado pela raiz.',
    question: 'De que cor é o cabelo arrancado na luta?',
    hints: [
      'Humano: medula fina, partida ou nenhuma. Animal: medula larga, como uma escada. Fibra: espessura uniforme e sem raiz. Os cabelos da vítima não contam: compara-os com a amostra dela.',
      'Um cabelo arrancado traz a raiz esticada, com uma manga de tecido; um caído só tem o bolbo seco e redondo.',
    ],
    colours: { brown: 'castanho', blond: 'loiro', red: 'ruivo', black: 'preto', grey: 'grisalho' },
    option: (c) => cap(FIBRE_TEXT.pt.colours[c]),
    fabrics: { wool: 'lã', cotton: 'algodão', silk: 'seda', poly: 'poliéster' },
    animals: { cat: 'gato', dog: 'cão' },
    clue: (c, k = 0) =>
      [
        `Cabelos e fibras: na roupa da vítima ficou um cabelo ${c} arrancado pela raiz na luta. Não é dela.`,
        `Cabelos e fibras: a fita levantou da manga da vítima um cabelo ${c} arrancado à força: é de quem a atacou.`,
      ][k],
  },
  it: {
    lang: 'it',
    title: 'Capelli e fibre',
    prompt:
      'Nella colluttazione, chi ha aggredito ha lasciato tracce sui vestiti della vittima. Passa il nastro adesivo sulla manica e guarda al microscopio cosa ci è rimasto attaccato: trova il capello strappato con la radice.',
    question: 'Di che colore è il capello strappato nella colluttazione?',
    hints: [
      'Umano: midollo sottile, interrotto o assente. Animale: midollo largo, a scala. Fibra: spessore uniforme e niente radice. I capelli della vittima non contano: confrontali con il suo campione.',
      'Un capello strappato ha la radice stirata, con un manicotto di tessuto; uno caduto ha solo il bulbo secco e tondo.',
    ],
    colours: { brown: 'castano', blond: 'biondo', red: 'rosso', black: 'nero', grey: 'grigio' },
    option: (c) => cap(FIBRE_TEXT.it.colours[c]),
    fabrics: { wool: 'lana', cotton: 'cotone', silk: 'seta', poly: 'poliestere' },
    animals: { cat: 'gatto', dog: 'cane' },
    clue: (c, k = 0) =>
      [
        `Capelli e fibre: sui vestiti della vittima è rimasto un capello ${c} strappato con la radice nella colluttazione. Non è suo.`,
        `Capelli e fibre: il nastro ha raccolto dalla manica della vittima un capello ${c} strappato con la radice: è di chi l’ha aggredita.`,
      ][k],
  },
  de: {
    lang: 'de',
    title: 'Haare und Fasern',
    prompt:
      'Beim Kampf hat der Angreifer Spuren an der Kleidung des Opfers hinterlassen. Zieh das Klebeband über den Ärmel und sieh dir unter dem Mikroskop an, was hängen geblieben ist: Finde das mit der Wurzel ausgerissene Haar.',
    question: 'Welche Farbe hat das beim Kampf ausgerissene Haar?',
    hints: [
      'Mensch: dünnes, unterbrochenes oder kein Mark. Tier: breites Mark, wie eine Leiter. Faser: gleichmäßig dick und ohne Wurzel. Die Haare des Opfers zählen nicht: Vergleiche sie mit seiner Probe.',
      'Ein ausgerissenes Haar hat eine gestreckte Wurzel mit einer Gewebehülle; ein ausgefallenes nur eine trockene, runde Kolbenwurzel.',
    ],
    colours: { brown: 'braunes', blond: 'blondes', red: 'rotes', black: 'schwarzes', grey: 'graues' },
    option: (c) => ({ brown: 'Braun', blond: 'Blond', red: 'Rot', black: 'Schwarz', grey: 'Grau' })[c],
    fabrics: { wool: 'Wolle', cotton: 'Baumwolle', silk: 'Seide', poly: 'Polyester' },
    animals: { cat: 'Katze', dog: 'Hund' },
    clue: (c, k = 0) =>
      [
        `Haare und Fasern: An der Kleidung des Opfers blieb ein ${c} Haar, beim Kampf mit der Wurzel ausgerissen. Es ist nicht vom Opfer.`,
        `Haare und Fasern: Das Klebeband hob vom Ärmel des Opfers ein ${c} Haar ab, mit der Wurzel ausgerissen: Es stammt vom Angreifer.`,
      ][k],
  },
};

const T_OF = (lang: Lang | FibreText) => (typeof lang === 'string' ? FIBRE_TEXT[lang] : lang);

/** Pista con el color del pelo arrancado. */
export function fibreClue(lang: Lang | FibreText, d: FibreSpec, k = 0): string {
  const T = T_OF(lang);
  return T.clue(T.colours[d.hair], k);
}

export function fibreTask(
  lang: Lang | FibreText,
  p: { id: string; fibres: FibreSpec; title?: string; prompt?: string; question?: string; icon?: string; requires?: string[]; reveals: string[] },
): FibreTask {
  const T = T_OF(lang);
  const d = p.fibres;
  return {
    id: p.id,
    role: 'csi',
    kind: 'fibres',
    icon: p.icon ?? '🧶',
    title: p.title ?? T.title,
    prompt: p.prompt ?? T.prompt,
    fibres: d,
    question: p.question ?? T.question,
    options: HAIR_COLOURS.map((c) => ({ id: `h-${c}`, label: T.option(c) })),
    answer: fibreAnswer(d),
    hints: T.hints,
    ...(p.requires ? { requires: p.requires } : {}),
    reveals: p.reveals,
  };
}

// Diccionario compartido para los casos escritos en español (los textos fijos de la tarea y las etiquetas de color).
for (const lang of Object.keys(FIBRE_TEXT) as Lang[]) {
  if (lang === 'es') continue;
  const es = FIBRE_TEXT.es;
  const t = FIBRE_TEXT[lang];
  const d: Dict = {};
  for (const k of ['title', 'prompt', 'question'] as const) d[textHash(es[k])] = t[k];
  es.hints.forEach((v, i) => (d[textHash(v)] = t.hints[i]));
  for (const c of HAIR_COLOURS) d[textHash(es.option(c))] = t.option(c);
  registerShared(lang, d);
}
