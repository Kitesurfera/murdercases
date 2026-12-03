// Textos comunes de las tareas periciales (manchas de sangre) en los seis idiomas. Los usan los casos
// generados y los escritos a mano. Los casos escritos en español se traducen con diccionario: estos textos
// se registran como diccionario compartido (registerShared) para no repetirlos en cada caso.
import { POSTURES, type BloodSpec, type BloodTask, type DioramaSpec, type Lang } from './types.js';
import { bloodAnswer } from './blood.js';
import { registerShared, textHash, type Dict } from './i18n.js';

export interface BloodText {
  title: string;
  prompt: string;
  promptCast: string;
  postures: [string, string, string];
  blowsHit: string;
  blowsStab: string;
  hintMeasure: string;
  hintHead: string;
  hintChest: string;
  hintCast: string;
  /** Pista que deja la tarea en los casos generados. */
  clue: (posture: string, h: string, blows?: string) => string;
}

export const BLOOD_TEXT: Record<Lang, BloodText> = {
  es: {
    title: 'Manchas de sangre',
    prompt:
      'Hay una salpicadura de impacto junto al cuerpo. Mide las manchas, calcula sus ángulos, tiende los hilos hasta la zona de convergencia y averigua a qué altura sangró la víctima.',
    promptCast:
      'Hay una salpicadura de impacto junto al cuerpo y rastros proyectados por el arma en la pared. Mide las manchas, calcula sus ángulos, tiende los hilos y averigua a qué altura sangró la víctima y cuántos golpes recibió.',
    postures: ['De pie', 'Sentada o de rodillas', 'Tendida en el suelo'],
    blowsHit: 'al menos {n} golpes',
    blowsStab: 'al menos {n} puñaladas',
    hintMeasure: 'Mide solo la elipse: la cola no cuenta. Después, ángulo = arcsen(ancho ÷ largo).',
    hintHead: 'La altura de cada hilo es distancia × tan(ángulo). De pie, la cabeza queda a 1,4–1,8 m; sentada o de rodillas, a 0,8–1,2 m; en el suelo, a menos de 0,4 m.',
    hintChest: 'La altura de cada hilo es distancia × tan(ángulo). De pie, el pecho queda a 1,1–1,4 m; sentada o de rodillas, a 0,6–0,9 m; en el suelo, a menos de 0,4 m.',
    hintCast: 'El primer golpe no deja rastro: el arma aún no tenía sangre. Golpes = rastros + 1.',
    clue: (p, h, b) => `Manchas de sangre: la zona de origen está a ${h} m del suelo. Postura de la víctima al sangrar: ${p.toLowerCase()}${b ? `; recibió ${b}` : ''}.`,
  },
  en: {
    title: 'Bloodstain analysis',
    prompt:
      'There is impact spatter next to the body. Measure the stains, work out their angles, run the strings back to the area of convergence and find how high the victim was when bleeding.',
    promptCast:
      'There is impact spatter next to the body and cast-off from the weapon on the wall. Measure the stains, work out their angles, run the strings back and find how high the victim was when bleeding and how many blows they took.',
    postures: ['Standing', 'Sitting or kneeling', 'Lying on the floor'],
    blowsHit: 'at least {n} blows',
    blowsStab: 'at least {n} stab wounds',
    hintMeasure: 'Measure only the ellipse: the tail does not count. Then angle = arcsin(width ÷ length).',
    hintHead: 'Each string’s height is distance × tan(angle). Standing, a head is at 1.4–1.8 m; sitting or kneeling, at 0.8–1.2 m; on the floor, below 0.4 m.',
    hintChest: 'Each string’s height is distance × tan(angle). Standing, the chest is at 1.1–1.4 m; sitting or kneeling, at 0.6–0.9 m; on the floor, below 0.4 m.',
    hintCast: 'The first blow leaves no cast-off: the weapon had no blood on it yet. Blows = trails + 1.',
    clue: (p, h, b) => `Bloodstains: the area of origin is ${h} m above the floor. Victim’s position while bleeding: ${p.toLowerCase()}${b ? `; ${b}` : ''}.`,
  },
  fr: {
    title: 'Traces de sang',
    prompt:
      'Des projections d’impact entourent le corps. Mesurez les taches, calculez leurs angles, tendez les fils jusqu’à la zone de convergence et trouvez à quelle hauteur saignait la victime.',
    promptCast:
      'Des projections d’impact entourent le corps et l’arme a laissé des traînées sur le mur. Mesurez les taches, calculez leurs angles, tendez les fils et trouvez à quelle hauteur saignait la victime et combien de coups elle a reçus.',
    postures: ['Debout', 'Assise ou à genoux', 'Allongée au sol'],
    blowsHit: 'au moins {n} coups',
    blowsStab: 'au moins {n} coups de couteau',
    hintMeasure: 'Ne mesurez que l’ellipse : la queue ne compte pas. Puis angle = arcsin(largeur ÷ longueur).',
    hintHead: 'La hauteur de chaque fil est distance × tan(angle). Debout, la tête est à 1,4–1,8 m ; assise ou à genoux, à 0,8–1,2 m ; au sol, à moins de 0,4 m.',
    hintChest: 'La hauteur de chaque fil est distance × tan(angle). Debout, la poitrine est à 1,1–1,4 m ; assise ou à genoux, à 0,6–0,9 m ; au sol, à moins de 0,4 m.',
    hintCast: 'Le premier coup ne laisse pas de traînée : l’arme n’avait pas encore de sang. Coups = traînées + 1.',
    clue: (p, h, b) => `Traces de sang : la zone d’origine est à ${h} m du sol. Position de la victime quand elle saignait : ${p.toLowerCase()}${b ? ` ; ${b}` : ''}.`,
  },
  pt: {
    title: 'Manchas de sangue',
    prompt:
      'Há uma projeção de impacto junto ao corpo. Meça as manchas, calcule os ângulos, estenda os fios até à zona de convergência e descubra a que altura a vítima sangrava.',
    promptCast:
      'Há uma projeção de impacto junto ao corpo e rastos lançados pela arma na parede. Meça as manchas, calcule os ângulos, estenda os fios e descubra a que altura a vítima sangrava e quantos golpes recebeu.',
    postures: ['De pé', 'Sentada ou de joelhos', 'Deitada no chão'],
    blowsHit: 'pelo menos {n} golpes',
    blowsStab: 'pelo menos {n} facadas',
    hintMeasure: 'Meça só a elipse: a cauda não conta. Depois, ângulo = arcsen(largura ÷ comprimento).',
    hintHead: 'A altura de cada fio é distância × tan(ângulo). De pé, a cabeça fica a 1,4–1,8 m; sentada ou de joelhos, a 0,8–1,2 m; no chão, a menos de 0,4 m.',
    hintChest: 'A altura de cada fio é distância × tan(ângulo). De pé, o peito fica a 1,1–1,4 m; sentada ou de joelhos, a 0,6–0,9 m; no chão, a menos de 0,4 m.',
    hintCast: 'O primeiro golpe não deixa rasto: a arma ainda não tinha sangue. Golpes = rastos + 1.',
    clue: (p, h, b) => `Manchas de sangue: a zona de origem está a ${h} m do chão. Posição da vítima ao sangrar: ${p.toLowerCase()}${b ? `; recebeu ${b}` : ''}.`,
  },
  it: {
    title: 'Macchie di sangue',
    prompt:
      'Accanto al corpo c’è una proiezione da impatto. Misura le macchie, calcola gli angoli, tendi i fili fino alla zona di convergenza e scopri a che altezza sanguinava la vittima.',
    promptCast:
      'Accanto al corpo c’è una proiezione da impatto e l’arma ha lasciato scie di proiezione sul muro. Misura le macchie, calcola gli angoli, tendi i fili e scopri a che altezza sanguinava la vittima e quanti colpi ha ricevuto.',
    postures: ['In piedi', 'Seduta o in ginocchio', 'Distesa a terra'],
    blowsHit: 'almeno {n} colpi',
    blowsStab: 'almeno {n} coltellate',
    hintMeasure: 'Misura solo l’ellisse: la coda non conta. Poi angolo = arcsen(larghezza ÷ lunghezza).',
    hintHead: 'L’altezza di ogni filo è distanza × tan(angolo). In piedi, la testa è a 1,4–1,8 m; seduta o in ginocchio, a 0,8–1,2 m; a terra, sotto 0,4 m.',
    hintChest: 'L’altezza di ogni filo è distanza × tan(angolo). In piedi, il petto è a 1,1–1,4 m; seduta o in ginocchio, a 0,6–0,9 m; a terra, sotto 0,4 m.',
    hintCast: 'Il primo colpo non lascia scia: l’arma non aveva ancora sangue. Colpi = scie + 1.',
    clue: (p, h, b) => `Macchie di sangue: la zona d’origine è a ${h} m da terra. Posizione della vittima mentre sanguinava: ${p.toLowerCase()}${b ? `; ha ricevuto ${b}` : ''}.`,
  },
  de: {
    title: 'Blutspurenanalyse',
    prompt:
      'Neben der Leiche gibt es Aufprallspritzer. Miss die Flecken, berechne ihre Winkel, spanne die Fäden bis zum Konvergenzbereich und finde heraus, in welcher Höhe das Opfer blutete.',
    promptCast:
      'Neben der Leiche gibt es Aufprallspritzer, und die Waffe hat Schleuderspuren an der Wand hinterlassen. Miss die Flecken, berechne ihre Winkel, spanne die Fäden und finde heraus, in welcher Höhe das Opfer blutete und wie viele Schläge es abbekam.',
    postures: ['Stehend', 'Sitzend oder kniend', 'Am Boden liegend'],
    blowsHit: 'mindestens {n} Schläge',
    blowsStab: 'mindestens {n} Messerstiche',
    hintMeasure: 'Miss nur die Ellipse, ohne den Schweif. Dann Winkel = arcsin(Breite ÷ Länge).',
    hintHead: 'Die Höhe jedes Fadens ist Abstand × tan(Winkel). Stehend ist der Kopf auf 1,4–1,8 m, sitzend oder kniend auf 0,8–1,2 m, am Boden unter 0,4 m.',
    hintChest: 'Die Höhe jedes Fadens ist Abstand × tan(Winkel). Stehend ist die Brust auf 1,1–1,4 m, sitzend oder kniend auf 0,6–0,9 m, am Boden unter 0,4 m.',
    hintCast: 'Der erste Schlag hinterlässt keine Schleuderspur: Die Waffe war noch nicht blutig. Schläge = Spuren + 1.',
    clue: (p, h, b) => `Blutspuren: Der Ursprungsbereich liegt ${h} m über dem Boden. Haltung des Opfers beim Bluten: ${p.toLowerCase()}${b ? `; ${b}` : ''}.`,
  },
};

// Diccionario compartido para los casos escritos en español.
const KEYS: (keyof Omit<BloodText, 'clue' | 'postures'>)[] = ['title', 'prompt', 'promptCast', 'blowsHit', 'blowsStab', 'hintMeasure', 'hintHead', 'hintChest', 'hintCast'];
for (const lang of Object.keys(BLOOD_TEXT) as Lang[]) {
  if (lang === 'es') continue;
  const d: Dict = {};
  for (const k of KEYS) d[textHash(BLOOD_TEXT.es[k])] = BLOOD_TEXT[lang][k];
  BLOOD_TEXT.es.postures.forEach((p, i) => (d[textHash(p)] = BLOOD_TEXT[lang].postures[i]));
  registerShared(lang, d);
}

/** Tarea de manchas de sangre con los textos comunes. `stab`: puñaladas en vez de golpes. */
export function bloodTask(
  lang: Lang,
  p: { id: string; room: DioramaSpec; blood: BloodSpec; stab?: boolean; title?: string; requires?: string[]; reveals: string[]; icon?: string },
): BloodTask {
  const T = BLOOD_TEXT[lang];
  return {
    id: p.id,
    role: 'forensic',
    kind: 'blood',
    icon: p.icon ?? '🩸',
    title: p.title ?? T.title,
    prompt: p.blood.castoff > 0 ? T.promptCast : T.prompt,
    room: p.room,
    blood: p.blood,
    options: POSTURES.map((id, i) => ({ id, label: T.postures[i] })),
    blows: p.stab ? T.blowsStab : T.blowsHit,
    answer: bloodAnswer(p.blood),
    hints: [T.hintMeasure, p.blood.wound === 'head' ? T.hintHead : T.hintChest, ...(p.blood.castoff > 0 ? [T.hintCast] : [])],
    ...(p.requires ? { requires: p.requires } : {}),
    reveals: p.reveals,
  };
}
