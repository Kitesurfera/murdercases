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
      'La víctima se defendió arañando y le quedó piel de su atacante bajo las uñas. Recógela y averigua de quién es.',
    question: '¿De quién es la piel de debajo de las uñas?',
    hints: [
      'Cada persona tiene su propio dibujo de bandas. Si la piel es suya, al poner su lámina encima hay luz dentro de todos los marcos. Un solo marco a oscuras la descarta.',
      'Mira fila por fila. Si también sale el ADN de la víctima, son las bandas más brillantes. Lo que importa es que ningún marco se quede sin luz.',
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
      'The victim fought back, and skin from the attacker was left under the nails. Collect it and find out whose it is.',
    question: 'Whose skin is under the nails?',
    hints: [
      'Everyone has their own pattern of bands. If it’s their skin, laying their film on top puts light in every frame. A single dark frame rules them out.',
      'Go row by row. If the victim’s DNA shows up too, it’s the brightest bands. What matters is that no frame is left dark.',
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
      'La victime s’est défendue en griffant, et de la peau de l’agresseur est restée sous ses ongles. Recueillez-la et trouvez à qui elle est.',
    question: 'À qui appartient la peau sous les ongles ?',
    hints: [
      'Chacun a son propre motif de bandes. Si c’est sa peau, son film posé dessus a de la lumière dans tous les cadres. Un seul cadre sombre suffit à l’écarter.',
      'Regardez ligne par ligne. Si l’ADN de la victime apparaît aussi, ce sont les bandes les plus vives. L’important est qu’aucun cadre ne reste sombre.',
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
      'A vítima defendeu-se a arranhar e ficou-lhe pele de quem a atacou debaixo das unhas. Recolhe-a e descobre de quem é.',
    question: 'De quem é a pele debaixo das unhas?',
    hints: [
      'Cada pessoa tem o seu desenho de bandas. Se a pele for sua, ao pôr a lâmina por cima há luz em todas as molduras. Uma só moldura às escuras exclui-a.',
      'Vê linha a linha. Se também aparecer o ADN da vítima, são as bandas mais brilhantes. O que importa é que nenhuma moldura fique sem luz.',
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
      'La vittima si è difesa graffiando e sotto le unghie le è rimasta la pelle di chi l’ha aggredita. Raccoglila e scopri di chi è.',
    question: 'Di chi è la pelle sotto le unghie?',
    hints: [
      'Ognuno ha il suo disegno di bande. Se la pelle è sua, mettendo sopra la sua pellicola c’è luce in tutti i riquadri. Un solo riquadro al buio lo esclude.',
      'Guarda riga per riga. Se compare anche il DNA della vittima, sono le bande più luminose. Conta che nessun riquadro resti al buio.',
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
      'Das Opfer hat sich gewehrt und gekratzt: Unter den Nägeln blieb Haut der angreifenden Person. Nimm sie auf und finde heraus, von wem sie ist.',
    question: 'Von wem stammt die Haut unter den Nägeln?',
    hints: [
      'Jeder Mensch hat sein eigenes Bandenmuster. Ist es seine Haut, leuchtet unter seiner Folie jeder Rahmen. Ein einziger dunkler Rahmen schließt ihn aus.',
      'Geh Zeile für Zeile durch. Ist auch die DNA des Opfers dabei, sind das die hellsten Banden. Wichtig ist nur, dass kein Rahmen dunkel bleibt.',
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
