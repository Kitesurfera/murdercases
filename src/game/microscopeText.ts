// Textos de la tarea del microscopio de comparación (fase 34) en los seis idiomas y la función que la monta (la usan el
// generador y los casos escritos).
import { microAnswer } from './microscope.js';
import { registerShared, textHash, type Dict } from './i18n.js';
import type { Lang, MicroSpec, MicroTask } from './types.js';

export interface MicroText {
  lang: Lang;
  title: string;
  prompt: string;
  question: string;
  hints: [string, string];
  /** Pista: de quién es el arma que disparó (dos redacciones). */
  clue: (culprit: string, k?: number) => string;
  /** Frase de la solución. */
  story: (culprit: string) => string;
  /** En los casos generados con microscopio, lo que queda en la escena en lugar del arma (se la llevó quien disparó). */
  casingItem: string;
  casingClue: string;
}

export const MICRO_TEXT: Record<Lang, MicroText> = {
  es: {
    lang: 'es',
    title: 'Microscopio de comparación',
    prompt:
      'A la izquierda, la bala sacada del cuerpo; a la derecha, las balas de prueba disparadas en el laboratorio con las armas requisadas. Rueda la de prueba hasta que sus marcas sigan las de la otra al cruzar la raya: solo un arma las alinea.',
    question: '¿Con qué arma se disparó?',
    hints: [
      'Primero la clase: cuántos campos tiene la base de la bala y hacia dónde se inclinan las marcas. Un arma de otra clase queda fuera sin rodar nada.',
      'Rueda despacio, grado a grado. Con el arma buena, cada raya sigue al otro lado con el mismo grosor; con las demás, nunca casan más que unas pocas.',
    ],
    clue: (c, k = 0) =>
      [
        `Balística: la bala del cuerpo salió del arma de ${c}. Las estrías casan en el microscopio de comparación.`,
        `Balística: las marcas del cañón de la pistola de ${c} son las de la bala del cuerpo, raya por raya.`,
      ][k],
    story: (c) => `${c} disparó con su propia pistola, y el cañón dejó su firma en la bala.`,
    casingItem: 'Casquillo del 9 mm',
    casingClue: 'Un casquillo del 9 mm junto al cuerpo. El arma no está: se la llevó quien disparó.',
  },
  en: {
    lang: 'en',
    title: 'Comparison microscope',
    prompt:
      'On the left, the bullet taken from the body; on the right, test bullets fired in the lab with the seized guns. Roll the test bullet until its marks carry on from the other one across the line: only one gun lines them up.',
    question: 'Which gun fired the shot?',
    hints: [
      'Class first: how many lands the base of the bullet shows and which way the marks lean. A gun of another class is out without rolling anything.',
      'Roll slowly, one degree at a time. With the right gun, every line carries on across with the same thickness; with the others, only a few ever match.',
    ],
    clue: (c, k = 0) =>
      [
        `Ballistics: the bullet from the body was fired by ${c}'s gun. The striations match under the comparison microscope.`,
        `Ballistics: the barrel marks of ${c}'s pistol are the ones on the bullet from the body, line for line.`,
      ][k],
    story: (c) => `${c} fired with their own pistol, and the barrel left its signature on the bullet.`,
    casingItem: '9 mm cartridge case',
    casingClue: 'A 9 mm cartridge case next to the body. The gun is gone: whoever fired took it.',
  },
  fr: {
    lang: 'fr',
    title: 'Microscope de comparaison',
    prompt:
      'À gauche, la balle extraite du corps ; à droite, les balles de test tirées au labo avec les armes saisies. Faites tourner la balle de test jusqu’à ce que ses marques prolongent celles de l’autre de part et d’autre du trait : une seule arme les aligne.',
    question: 'Avec quelle arme a-t-on tiré ?',
    hints: [
      'D’abord la classe : combien de champs montre le culot de la balle et de quel côté penchent les marques. Une arme d’une autre classe est écartée sans rien faire tourner.',
      'Tournez doucement, degré par degré. Avec la bonne arme, chaque strie se prolonge de l’autre côté avec la même épaisseur ; avec les autres, seules quelques-unes coïncident.',
    ],
    clue: (c, k = 0) =>
      [
        `Balistique : la balle du corps a été tirée avec l’arme de ${c}. Les stries coïncident au microscope de comparaison.`,
        `Balistique : les marques du canon du pistolet de ${c} sont celles de la balle du corps, strie par strie.`,
      ][k],
    story: (c) => `${c} a tiré avec son propre pistolet, et le canon a signé la balle.`,
    casingItem: 'Douille de 9 mm',
    casingClue: 'Une douille de 9 mm près du corps. L’arme a disparu : le tireur l’a emportée.',
  },
  pt: {
    lang: 'pt',
    title: 'Microscópio de comparação',
    prompt:
      'À esquerda, a bala tirada do corpo; à direita, as balas de teste disparadas no laboratório com as armas apreendidas. Roda a bala de teste até as suas marcas continuarem as da outra ao atravessar a linha: só uma arma as alinha.',
    question: 'Com que arma se disparou?',
    hints: [
      'Primeiro a classe: quantos campos tem a base da bala e para onde se inclinam as marcas. Uma arma de outra classe fica de fora sem rodar nada.',
      'Roda devagar, grau a grau. Com a arma certa, cada risca continua do outro lado com a mesma espessura; com as outras, só umas poucas coincidem.',
    ],
    clue: (c, k = 0) =>
      [
        `Balística: a bala do corpo saiu da arma de ${c}. As estrias coincidem no microscópio de comparação.`,
        `Balística: as marcas do cano da pistola de ${c} são as da bala do corpo, risca a risca.`,
      ][k],
    story: (c) => `${c} disparou com a sua própria pistola, e o cano deixou a sua assinatura na bala.`,
    casingItem: 'Invólucro de 9 mm',
    casingClue: 'Um invólucro de 9 mm junto ao corpo. A arma não está: levou-a quem disparou.',
  },
  it: {
    lang: 'it',
    title: 'Microscopio comparatore',
    prompt:
      'A sinistra, il proiettile estratto dal corpo; a destra, i proiettili di prova sparati in laboratorio con le armi sequestrate. Ruota quello di prova finché i suoi segni proseguono quelli dell’altro oltre la linea: solo un’arma li allinea.',
    question: 'Con quale arma si è sparato?',
    hints: [
      'Prima la classe: quanti pieni mostra la base del proiettile e da che parte pendono i segni. Un’arma di un’altra classe è esclusa senza ruotare nulla.',
      'Ruota piano, un grado alla volta. Con l’arma giusta, ogni riga prosegue dall’altra parte con lo stesso spessore; con le altre, ne combaciano solo poche.',
    ],
    clue: (c, k = 0) =>
      [
        `Balistica: il proiettile del corpo è stato sparato dall’arma di ${c}. Le striature combaciano al microscopio comparatore.`,
        `Balistica: i segni della canna della pistola di ${c} sono quelli del proiettile del corpo, riga per riga.`,
      ][k],
    story: (c) => `${c} ha sparato con la propria pistola, e la canna ha firmato il proiettile.`,
    casingItem: 'Bossolo da 9 mm',
    casingClue: 'Un bossolo da 9 mm accanto al corpo. L’arma non c’è: l’ha portata via chi ha sparato.',
  },
  de: {
    lang: 'de',
    title: 'Vergleichsmikroskop',
    prompt:
      'Links das Projektil aus dem Körper, rechts die Vergleichsgeschosse, im Labor aus den beschlagnahmten Waffen abgefeuert. Dreh das Vergleichsgeschoss, bis seine Spuren die des anderen über die Trennlinie hinweg fortsetzen: Nur eine Waffe bringt sie zur Deckung.',
    question: 'Aus welcher Waffe wurde geschossen?',
    hints: [
      'Zuerst die Klasse: wie viele Felder der Geschossboden zeigt und in welche Richtung die Spuren geneigt sind. Eine Waffe anderer Klasse fällt raus, ohne zu drehen.',
      'Dreh langsam, Grad für Grad. Bei der richtigen Waffe setzt sich jede Linie mit derselben Stärke drüben fort; bei den anderen passen nur wenige.',
    ],
    clue: (c, k = 0) =>
      [
        `Ballistik: Das Projektil aus dem Körper stammt aus der Waffe von ${c}. Die Riefen stimmen unter dem Vergleichsmikroskop überein.`,
        `Ballistik: Die Laufspuren der Pistole von ${c} sind die des Projektils aus dem Körper, Linie für Linie.`,
      ][k],
    story: (c) => `${c} schoss mit der eigenen Pistole, und der Lauf hinterließ seine Handschrift auf dem Projektil.`,
    casingItem: '9-mm-Patronenhülse',
    casingClue: 'Eine 9-mm-Patronenhülse neben der Leiche. Die Waffe fehlt: Der Schütze hat sie mitgenommen.',
  },
};

const T_OF = (lang: Lang | MicroText) => (typeof lang === 'string' ? MICRO_TEXT[lang] : lang);

export function microTask(
  lang: Lang | MicroText,
  p: { id: string; micro: MicroSpec; names: Record<string, string>; title?: string; prompt?: string; question?: string; icon?: string; requires?: string[]; reveals: string[] },
): MicroTask {
  const T = T_OF(lang);
  const d = p.micro;
  return {
    id: p.id,
    role: 'csi',
    kind: 'microscope',
    icon: p.icon ?? '🔬',
    title: p.title ?? T.title,
    prompt: p.prompt ?? T.prompt,
    micro: d,
    question: p.question ?? T.question,
    options: d.guns.map((g) => ({ id: g.id, label: p.names[g.id] ?? g.id })),
    answer: microAnswer(d),
    hints: T.hints,
    ...(p.requires ? { requires: p.requires } : {}),
    reveals: p.reveals,
  };
}

// Diccionario compartido para los casos escritos en español (los textos fijos de la tarea).
for (const lang of Object.keys(MICRO_TEXT) as Lang[]) {
  if (lang === 'es') continue;
  const es = MICRO_TEXT.es;
  const t = MICRO_TEXT[lang];
  const d: Dict = {};
  for (const k of ['title', 'prompt', 'question'] as const) d[textHash(es[k])] = t[k];
  es.hints.forEach((v, i) => (d[textHash(v)] = t.hints[i]));
  registerShared(lang, d);
}
