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
      'La bala del cuerpo guarda las rayas del cañón que la disparó, y cada cañón deja las suyas. Averigua de qué arma salió.',
    question: '¿Con qué arma se disparó?',
    hints: [
      'Mira primero los surcos anchos: cuántos hay y hacia dónde se inclinan. Si no son como los de la bala del cuerpo, esa arma no fue.',
      'Gira despacio la bala de prueba. Con el arma buena llega un punto en que cada raya sigue al otro lado con el mismo grosor y parecen una sola bala.',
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
      'The bullet from the body carries the lines of the barrel that fired it, and every barrel leaves its own. Find out which gun it came from.',
    question: 'Which gun fired the shot?',
    hints: [
      'Look at the wide grooves first: how many there are and which way they lean. If they aren’t like those on the bullet from the body, it wasn’t that gun.',
      'Roll the test bullet slowly. With the right gun there’s a point where every line carries on across with the same thickness and the two halves look like one bullet.',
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
      'La balle du corps garde les stries du canon qui l’a tirée, et chaque canon laisse les siennes. Trouvez de quelle arme elle vient.',
    question: 'Avec quelle arme a-t-on tiré ?',
    hints: [
      'Regardez d’abord les rayures larges : combien il y en a et de quel côté elles penchent. Si elles diffèrent de celles de la balle du corps, ce n’est pas cette arme.',
      'Faites tourner doucement la balle d’essai. Avec la bonne arme, il y a un point où chaque strie se prolonge de l’autre côté avec la même épaisseur : on dirait une seule balle.',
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
      'A bala do corpo guarda as riscas do cano que a disparou, e cada cano deixa as suas. Descobre de que arma saiu.',
    question: 'Com que arma se disparou?',
    hints: [
      'Olha primeiro para as estrias largas: quantas são e para onde se inclinam. Se não forem como as da bala do corpo, não foi essa arma.',
      'Roda devagar a bala de teste. Com a arma certa há um ponto em que cada risca continua do outro lado com a mesma espessura e parecem uma só bala.',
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
      'Il proiettile del corpo conserva le righe della canna che l’ha sparato, e ogni canna lascia le sue. Scopri da quale arma viene.',
    question: 'Con quale arma si è sparato?',
    hints: [
      'Guarda prima le rigature larghe: quante sono e da che parte pendono. Se non sono come quelle del proiettile del corpo, non è stata quell’arma.',
      'Gira piano il proiettile di prova. Con l’arma giusta arriva un punto in cui ogni riga prosegue dall’altra parte con lo stesso spessore e sembrano un solo proiettile.',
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
      'Das Geschoss aus dem Körper trägt die Riefen des Laufs, und jeder Lauf hinterlässt seine eigenen. Finde heraus, aus welcher Waffe es kam.',
    question: 'Aus welcher Waffe wurde geschossen?',
    hints: [
      'Schau zuerst auf die breiten Züge: wie viele es sind und wohin sie geneigt sind. Sehen sie anders aus als am Geschoss aus dem Körper, war es diese Waffe nicht.',
      'Dreh das Vergleichsgeschoss langsam. Bei der richtigen Waffe läuft an einer Stelle jede Riefe drüben gleich stark weiter, und beide Hälften sehen aus wie ein Geschoss.',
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
