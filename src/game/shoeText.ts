// Textos de la tarea de huellas de calzado (fase 25) en los seis idiomas y la función que la monta (la usan el
// generador y los casos escritos).
import { heightBand, heightFromStep, modelName, shoeAnswer, shoeOptionSizes } from './shoe.js';
import { registerShared, textHash, type Dict } from './i18n.js';
import type { Lang, ShoeSpec, ShoeTask, ShoeWear, SoleTread } from './types.js';

export interface ShoeText {
  lang: Lang;
  title: string;
  prompt: string;
  question: string;
  hints: [string, string];
  /** Nombre de cada dibujo de suela. */
  tread: Record<SoleTread, string>;
  /** Dónde está más gastada la suela. */
  wear: Record<ShoeWear, string>;
  /** «talla 42». */
  size: (n: number) => string;
  /** «172–182 cm». */
  band: (lo: number, hi: number) => string;
  /** Pista: el modelo, la talla y la estatura aproximada por el paso. */
  clue: (model: string, size: string, band: string) => string;
  /** Frase de la solución. */
  story: (culprit: string, model: string, size: string) => string;
}

export const SHOE_TEXT: Record<Lang, ShoeText> = {
  es: {
    lang: 'es',
    title: 'Huella de calzado',
    prompt:
      'Hay una huella de suela marcada en la escena y un rastro que se aleja. Busca el modelo en el catálogo, lee el desgaste, estima la estatura por el paso y mide la longitud para sacar la talla.',
    question: '¿Qué talla de calzado dejó la huella?',
    hints: [
      'El dibujo de la suela da la marca y el modelo, pero hay modelos de la misma familia casi iguales: fíjate en los detalles. El desgaste y el rastro son de un solo zapato.',
      'Talla EU ≈ 1,5 × longitud de la huella − 2. Para la estatura, divide la longitud del paso entre 0,43.',
    ],
    tread: { chevron: 'espiga', waffle: 'gofre', bars: 'barras', lugs: 'tacos', hex: 'panal' },
    wear: { 'heel-out': 'talón, por fuera', 'heel-in': 'talón, por dentro', forefoot: 'puntera', even: 'pareja' },
    size: (n) => `talla ${n}`,
    band: (lo, hi) => `${lo}–${hi} cm`,
    clue: (model, size, band) => `Huella de calzado: ${model}, ${size}. Por el paso, quien la dejó medía unos ${band}.`,
    story: (c, model, size) => `${c} entró con unas ${model} (${size}), y la suela quedó marcada junto al cuerpo.`,
  },
  en: {
    lang: 'en',
    title: 'Shoe print',
    prompt:
      'There is a clear sole print at the scene and a trail leading away. Find the model in the catalogue, read the wear, estimate the height from the step and measure the length to get the size.',
    question: 'What shoe size left the print?',
    hints: [
      'The sole pattern gives the brand and model, but some models in the same family look almost identical: check the details. The wear and the trail are from a single shoe.',
      'EU size ≈ 1.5 × print length − 2. For the height, divide the step length by 0.43.',
    ],
    tread: { chevron: 'chevron', waffle: 'waffle', bars: 'bars', lugs: 'lugs', hex: 'honeycomb' },
    wear: { 'heel-out': 'heel, outer edge', 'heel-in': 'heel, inner edge', forefoot: 'forefoot', even: 'even' },
    size: (n) => `size ${n}`,
    band: (lo, hi) => `${lo}–${hi} cm`,
    clue: (model, size, band) => `Shoe print: ${model}, ${size}. From the step, whoever left it was about ${band} tall.`,
    story: (c, model, size) => `${c} came in wearing ${model} (${size}), and the sole was left marked next to the body.`,
  },
  fr: {
    lang: 'fr',
    title: 'Empreinte de chaussure',
    prompt:
      'Une empreinte de semelle est marquée sur la scène et des traces s’éloignent. Trouvez le modèle dans le catalogue, lisez l’usure, estimez la taille de la personne d’après le pas et mesurez la longueur pour obtenir la pointure.',
    question: 'Quelle pointure a laissé l’empreinte ?',
    hints: [
      'Le dessin de la semelle donne la marque et le modèle, mais certains modèles de la même famille se ressemblent beaucoup : regardez les détails. L’usure et les traces viennent d’une seule chaussure.',
      'Pointure EU ≈ 1,5 × longueur de l’empreinte − 2. Pour la taille, divisez la longueur du pas par 0,43.',
    ],
    tread: { chevron: 'chevrons', waffle: 'gaufre', bars: 'barres', lugs: 'crampons', hex: 'nid d’abeille' },
    wear: { 'heel-out': 'talon, côté extérieur', 'heel-in': 'talon, côté intérieur', forefoot: 'avant-pied', even: 'régulière' },
    size: (n) => `pointure ${n}`,
    band: (lo, hi) => `${lo}–${hi} cm`,
    clue: (model, size, band) => `Empreinte de chaussure : ${model}, ${size}. D’après le pas, la personne mesurait environ ${band}.`,
    story: (c, model, size) => `${c} est entré avec des ${model} (${size}), et la semelle est restée marquée près du corps.`,
  },
  pt: {
    lang: 'pt',
    title: 'Pegada de calçado',
    prompt:
      'Há uma pegada de sola marcada na cena e um rasto que se afasta. Procura o modelo no catálogo, lê o desgaste, estima a altura pelo passo e mede o comprimento para obter o número.',
    question: 'Que número de calçado deixou a pegada?',
    hints: [
      'O desenho da sola dá a marca e o modelo, mas há modelos da mesma família quase iguais: repara nos detalhes. O desgaste e o rasto são de um só sapato.',
      'Número EU ≈ 1,5 × comprimento da pegada − 2. Para a altura, divide o comprimento do passo por 0,43.',
    ],
    tread: { chevron: 'espinha', waffle: 'gofre', bars: 'barras', lugs: 'pitões', hex: 'favo' },
    wear: { 'heel-out': 'calcanhar, por fora', 'heel-in': 'calcanhar, por dentro', forefoot: 'parte da frente', even: 'uniforme' },
    size: (n) => `número ${n}`,
    band: (lo, hi) => `${lo}–${hi} cm`,
    clue: (model, size, band) => `Pegada de calçado: ${model}, ${size}. Pelo passo, quem a deixou media cerca de ${band}.`,
    story: (c, model, size) => `${c} entrou com uns ${model} (${size}), e a sola ficou marcada junto ao corpo.`,
  },
  it: {
    lang: 'it',
    title: 'Impronta di scarpa',
    prompt:
      'Sulla scena c’è un’impronta di suola ben marcata e una scia che si allontana. Cerca il modello nel catalogo, leggi l’usura, stima la statura dal passo e misura la lunghezza per ricavare il numero.',
    question: 'Che numero di scarpa ha lasciato l’impronta?',
    hints: [
      'Il disegno della suola dà la marca e il modello, ma alcuni modelli della stessa famiglia si somigliano molto: guarda i dettagli. L’usura e la scia sono di una sola scarpa.',
      'Numero EU ≈ 1,5 × lunghezza dell’impronta − 2. Per la statura, dividi la lunghezza del passo per 0,43.',
    ],
    tread: { chevron: 'spina', waffle: 'cialda', bars: 'barre', lugs: 'tasselli', hex: 'nido d’ape' },
    wear: { 'heel-out': 'tallone, lato esterno', 'heel-in': 'tallone, lato interno', forefoot: 'avampiede', even: 'uniforme' },
    size: (n) => `numero ${n}`,
    band: (lo, hi) => `${lo}–${hi} cm`,
    clue: (model, size, band) => `Impronta di scarpa: ${model}, ${size}. Dal passo, chi l’ha lasciata era alto circa ${band}.`,
    story: (c, model, size) => `${c} è entrato con delle ${model} (${size}), e la suola è rimasta impressa accanto al corpo.`,
  },
  de: {
    lang: 'de',
    title: 'Schuhabdruck',
    prompt:
      'Am Tatort ist ein deutlicher Sohlenabdruck, und eine Spur führt weg. Suche das Modell im Katalog, lies die Abnutzung, schätze die Größe der Person am Schritt und miss die Länge für die Schuhgröße.',
    question: 'Welche Schuhgröße hinterließ den Abdruck?',
    hints: [
      'Das Sohlenprofil gibt Marke und Modell, aber manche Modelle derselben Familie sehen fast gleich aus: Achte auf die Details. Abnutzung und Spur stammen von einem einzigen Schuh.',
      'EU-Größe ≈ 1,5 × Abdrucklänge − 2. Für die Körpergröße teile die Schrittlänge durch 0,43.',
    ],
    tread: { chevron: 'Fischgrät', waffle: 'Waffel', bars: 'Rillen', lugs: 'Stollen', hex: 'Wabe' },
    wear: { 'heel-out': 'Ferse, außen', 'heel-in': 'Ferse, innen', forefoot: 'Vorfuß', even: 'gleichmäßig' },
    size: (n) => `Größe ${n}`,
    band: (lo, hi) => `${lo}–${hi} cm`,
    clue: (model, size, band) => `Schuhabdruck: ${model}, ${size}. Am Schritt war die Person etwa ${band} groß.`,
    story: (c, model, size) => `${c} kam in ${model} (${size}) herein, und die Sohle blieb neben der Leiche abgedrückt.`,
  },
};

const T_OF = (lang: Lang | ShoeText) => (typeof lang === 'string' ? SHOE_TEXT[lang] : lang);

/** Pista con el modelo, la talla y la estatura aproximada por el paso. */
export function shoeClue(lang: Lang | ShoeText, d: ShoeSpec): string {
  const T = T_OF(lang);
  const [lo, hi] = heightBand(heightFromStep(d.step));
  return T.clue(modelName(d.model), T.size(d.size), T.band(lo, hi));
}

export function shoeTask(
  lang: Lang | ShoeText,
  p: { id: string; shoe: ShoeSpec; title?: string; prompt?: string; question?: string; icon?: string; requires?: string[]; reveals: string[] },
): ShoeTask {
  const T = T_OF(lang);
  const d = p.shoe;
  return {
    id: p.id,
    role: 'csi',
    kind: 'shoe',
    icon: p.icon ?? '👟',
    title: p.title ?? T.title,
    prompt: p.prompt ?? T.prompt,
    shoe: d,
    question: p.question ?? T.question,
    options: shoeOptionSizes(d).map((s) => ({ id: `t${s}`, label: T.size(s) })),
    answer: shoeAnswer(d),
    hints: T.hints,
    ...(p.requires ? { requires: p.requires } : {}),
    reveals: p.reveals,
  };
}

// Diccionario compartido para los casos escritos en español (los textos fijos de la tarea y las etiquetas de talla).
for (const lang of Object.keys(SHOE_TEXT) as Lang[]) {
  if (lang === 'es') continue;
  const es = SHOE_TEXT.es;
  const t = SHOE_TEXT[lang];
  const d: Dict = {};
  for (const k of ['title', 'prompt', 'question'] as const) d[textHash(es[k])] = t[k];
  es.hints.forEach((v, i) => (d[textHash(v)] = t.hints[i]));
  for (let s = 35; s <= 48; s++) d[textHash(es.size(s))] = t.size(s);
  registerShared(lang, d);
}
