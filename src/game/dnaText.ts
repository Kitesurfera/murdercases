// Textos de la tarea de ADN (fase 33) en los seis idiomas y la función que la monta (la usan el generador y los casos
// escritos).
import { dnaAnswer } from './dna.js';
import { registerShared, textHash, type Dict } from './i18n.js';
import type { DnaSpec, DnaTask, Lang } from './types.js';

export interface DnaText {
  lang: Lang;
  title: string;
  prompt: string;
  question: string;
  hints: [string, string];
  /** Pista: de quién es la piel de debajo de las uñas (dos redacciones). */
  clue: (culprit: string, k?: number) => string;
  /** Frase de la solución. */
  story: (culprit: string, victim: string) => string;
}

export const DNA_TEXT: Record<Lang, DnaText> = {
  es: {
    lang: 'es',
    title: 'Perfil de ADN',
    prompt:
      'Bajo las uñas de la víctima hay piel de quien la atacó: se defendió arañando. El laboratorio ha sacado el perfil genético. Desliza las referencias de los sospechosos sobre el perfil: solo una cabe entera.',
    question: '¿De quién es la piel de debajo de las uñas?',
    hints: [
      'Una referencia cabe si todos sus alelos tienen pico, en todos los marcadores. Basta un alelo sin pico para descartarla.',
      'Ve marcador por marcador. Si salen picos de la víctima (los más altos), no cuentan contra nadie: lo que importa es que cada alelo de la referencia tenga su pico.',
    ],
    clue: (c, k = 0) =>
      [
        `ADN: la piel de debajo de las uñas de la víctima es de ${c}. Le arañó al defenderse.`,
        `ADN: el perfil de la piel que la víctima arañó coincide con la referencia de ${c}.`,
      ][k],
    story: (c, v) => `${v} forcejeó y arañó a ${c}: su piel se quedó bajo las uñas.`,
  },
  en: {
    lang: 'en',
    title: 'DNA profile',
    prompt:
      "Under the victim's nails there is skin from the attacker: the victim fought back and scratched. The lab has the genetic profile. Swipe the suspects' reference profiles over it: only one fits completely.",
    question: 'Whose skin is under the nails?',
    hints: [
      'A reference fits if every one of its alleles has a peak, at every marker. A single allele with no peak rules it out.',
      "Go marker by marker. If the victim's peaks show up (the tallest ones), they count against nobody: what matters is that each allele of the reference has its peak.",
    ],
    clue: (c, k = 0) =>
      [
        `DNA: the skin under the victim's nails belongs to ${c}, scratched in self-defence.`,
        `DNA: the profile of the skin the victim scratched matches ${c}'s reference.`,
      ][k],
    story: (c, v) => `${v} fought back and scratched ${c}: the skin stayed under the nails.`,
  },
  fr: {
    lang: 'fr',
    title: 'Profil ADN',
    prompt:
      'Sous les ongles de la victime, il y a de la peau de l’agresseur : elle s’est défendue en griffant. Le labo a obtenu le profil génétique. Faites glisser les références des suspects sur le profil : une seule y entre entièrement.',
    question: 'À qui appartient la peau sous les ongles ?',
    hints: [
      'Une référence correspond si chacun de ses allèles a un pic, à chaque marqueur. Un seul allèle sans pic suffit à l’écarter.',
      'Allez marqueur par marqueur. Si des pics de la victime apparaissent (les plus hauts), ils ne comptent contre personne : l’important est que chaque allèle de la référence ait son pic.',
    ],
    clue: (c, k = 0) =>
      [
        `ADN : la peau sous les ongles de la victime appartient à ${c} : des griffures de défense.`,
        `ADN : le profil de la peau griffée par la victime correspond à la référence de ${c}.`,
      ][k],
    story: (c, v) => `${v} a lutté et griffé ${c} : sa peau est restée sous les ongles.`,
  },
  pt: {
    lang: 'pt',
    title: 'Perfil de ADN',
    prompt:
      'Debaixo das unhas da vítima há pele de quem a atacou: defendeu-se a arranhar. O laboratório obteve o perfil genético. Desliza as referências dos suspeitos sobre o perfil: só uma cabe inteira.',
    question: 'De quem é a pele debaixo das unhas?',
    hints: [
      'Uma referência cabe se todos os seus alelos têm pico, em todos os marcadores. Basta um alelo sem pico para a excluir.',
      'Vai marcador a marcador. Se aparecerem picos da vítima (os mais altos), não contam contra ninguém: o que importa é que cada alelo da referência tenha o seu pico.',
    ],
    clue: (c, k = 0) =>
      [
        `ADN: a pele debaixo das unhas da vítima é de ${c}: marcas de defesa.`,
        `ADN: o perfil da pele que a vítima arranhou coincide com a referência de ${c}.`,
      ][k],
    story: (c, v) => `${v} lutou e arranhou ${c}: a pele ficou debaixo das unhas.`,
  },
  it: {
    lang: 'it',
    title: 'Profilo del DNA',
    prompt:
      'Sotto le unghie della vittima c’è pelle di chi l’ha aggredita: si è difesa graffiando. Il laboratorio ha estratto il profilo genetico. Fai scorrere i profili di riferimento dei sospettati sul profilo: solo uno ci sta per intero.',
    question: 'Di chi è la pelle sotto le unghie?',
    hints: [
      'Un riferimento combacia se ogni suo allele ha un picco, in ogni marcatore. Basta un allele senza picco per escluderlo.',
      'Vai marcatore per marcatore. Se compaiono picchi della vittima (i più alti), non contano contro nessuno: conta che ogni allele del riferimento abbia il suo picco.',
    ],
    clue: (c, k = 0) =>
      [
        `DNA: la pelle sotto le unghie della vittima è di ${c}: segni di difesa.`,
        `DNA: il profilo della pelle graffiata dalla vittima coincide con il riferimento di ${c}.`,
      ][k],
    story: (c, v) => `${v} ha lottato e ha graffiato ${c}: la pelle è rimasta sotto le unghie.`,
  },
  de: {
    lang: 'de',
    title: 'DNA-Profil',
    prompt:
      'Unter den Fingernägeln des Opfers ist Haut des Angreifers: Das Opfer hat sich kratzend gewehrt. Das Labor hat das genetische Profil. Schiebe die Vergleichsprofile der Verdächtigen darüber: Nur eines passt vollständig.',
    question: 'Von wem stammt die Haut unter den Nägeln?',
    hints: [
      'Ein Vergleichsprofil passt, wenn jedes seiner Allele an jedem Marker einen Peak hat. Schon ein Allel ohne Peak schließt es aus.',
      'Geh Marker für Marker vor. Peaks des Opfers (die höchsten) sprechen gegen niemanden: Wichtig ist, dass jedes Allel des Vergleichsprofils seinen Peak hat.',
    ],
    clue: (c, k = 0) =>
      [
        `DNA: Die Haut unter den Nägeln des Opfers stammt von ${c}, bei der Gegenwehr zerkratzt.`,
        `DNA: Das Profil der Haut, die das Opfer abgekratzt hat, passt zum Vergleichsprofil von ${c}.`,
      ][k],
    story: (c, v) => `${v} wehrte sich und zerkratzte ${c}: Die Haut blieb unter den Nägeln.`,
  },
};

const T_OF = (lang: Lang | DnaText) => (typeof lang === 'string' ? DNA_TEXT[lang] : lang);

export function dnaTask(
  lang: Lang | DnaText,
  p: { id: string; dna: DnaSpec; names: Record<string, string>; title?: string; prompt?: string; question?: string; icon?: string; requires?: string[]; reveals: string[] },
): DnaTask {
  const T = T_OF(lang);
  const d = p.dna;
  return {
    id: p.id,
    role: 'forensic',
    kind: 'dna',
    icon: p.icon ?? '🧬',
    title: p.title ?? T.title,
    prompt: p.prompt ?? T.prompt,
    dna: d,
    question: p.question ?? T.question,
    options: d.refs.map((r) => ({ id: r.id, label: p.names[r.id] ?? r.id })),
    answer: dnaAnswer(d),
    hints: T.hints,
    ...(p.requires ? { requires: p.requires } : {}),
    reveals: p.reveals,
  };
}

// Diccionario compartido para los casos escritos en español (los textos fijos de la tarea).
for (const lang of Object.keys(DNA_TEXT) as Lang[]) {
  if (lang === 'es') continue;
  const es = DNA_TEXT.es;
  const t = DNA_TEXT[lang];
  const d: Dict = {};
  for (const k of ['title', 'prompt', 'question'] as const) d[textHash(es[k])] = t[k];
  es.hints.forEach((v, i) => (d[textHash(v)] = t.hints[i]));
  registerShared(lang, d);
}
