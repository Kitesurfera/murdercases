// Textos de la tarea de fotografía forense (fase 45) en los seis idiomas. Los casos escritos usan photoTask('es', …)
// y el diccionario compartido traduce sus textos fijos; el generador la monta directamente en su idioma.
import { examplePhotos } from './photo.js';
import { REAL_SIZE, roomLayout } from './roomLayout.js';
import { registerShared, textHash, type Dict } from './i18n.js';
import type { BloodSpec, DioramaSpec, Lang, PhotoTask, TrajectorySpec } from './types.js';

export interface PhotoText {
  title: string;
  prompt: string;
  /** La solución: cómo se hace el reportaje. */
  how: string;
  hints: [string, string];
}

export const PHOTO_TEXT: Record<Lang, PhotoText> = {
  es: {
    title: 'Reportaje fotográfico',
    prompt:
      'Antes de levantar nada, la escena se fotografía tal cual. Entra en la sala a tamaño real con la cámara del maletín y haz el reportaje de los marcadores siguiendo el protocolo: el juez solo admite fotos bien hechas.',
    how: 'Un plano general desde una esquina, dentro de la sala, a la altura de los ojos y con 24 mm; de cada marcador, un plano medio a un metro con la prueba en el centro, y un detalle desde arriba, con la cámara recta y la escala en el suelo junto a la prueba. A oscuras, con flash.',
    hints: [
      'Cada foto que hagas te dice qué le falta. Empieza por el plano general: ponte en una esquina, de pie, con el zoom al mínimo.',
      'Para el detalle, acércate al marcador mirando hacia abajo hasta que la cruz se ponga verde, pulsa 📐 y toca el suelo junto a la prueba para dejar la escala.',
    ],
  },
  en: {
    title: 'Scene photography',
    prompt:
      'Before anything is lifted, the scene is photographed as it is. Enter the life-size room with the camera from the kit and shoot the markers following the protocol: the court only accepts photos done properly.',
    how: 'An overall shot from a corner, inside the room, at eye level and at 24 mm; for each marker, a mid-range shot from about a metre with the evidence in the centre, and a close-up from above, with the camera level and the scale on the floor next to the evidence. In the dark, use the flash.',
    hints: [
      'Every photo you take tells you what it is missing. Start with the overall shot: stand in a corner, upright, with the zoom at its widest.',
      'For the close-up, get near the marker looking down until the cross turns green, tap 📐 and tap the floor next to the evidence to lay down the scale.',
    ],
  },
  fr: {
    title: 'Reportage photographique',
    prompt:
      'Avant de prélever quoi que ce soit, la scène est photographiée telle quelle. Entrez dans la pièce grandeur nature avec l’appareil de la mallette et faites le reportage des témoins en suivant le protocole : le juge n’accepte que des photos bien faites.',
    how: 'Une vue générale depuis un coin, à l’intérieur de la pièce, à hauteur d’yeux et à 24 mm ; pour chaque témoin, une vue moyenne à un mètre avec l’indice au centre, et un gros plan par-dessus, l’appareil bien droit et l’échelle au sol à côté de l’indice. Dans le noir, au flash.',
    hints: [
      'Chaque photo vous dit ce qui lui manque. Commencez par la vue générale : placez-vous dans un coin, debout, le zoom au plus large.',
      'Pour le gros plan, approchez-vous du témoin en regardant vers le bas jusqu’à ce que la croix devienne verte, touchez 📐 puis le sol à côté de l’indice pour poser l’échelle.',
    ],
  },
  pt: {
    title: 'Reportagem fotográfica',
    prompt:
      'Antes de recolher seja o que for, a cena é fotografada tal como está. Entra na divisão em tamanho real com a câmara da mala e faz a reportagem dos marcadores segundo o protocolo: o juiz só aceita fotografias bem feitas.',
    how: 'Um plano geral a partir de um canto, dentro da divisão, à altura dos olhos e a 24 mm; de cada marcador, um plano médio a um metro com o vestígio ao centro, e um pormenor por cima, com a câmara direita e a escala no chão junto ao vestígio. Às escuras, com flash.',
    hints: [
      'Cada fotografia que tiras diz-te o que lhe falta. Começa pelo plano geral: põe-te num canto, de pé, com o zoom no mínimo.',
      'Para o pormenor, aproxima-te do marcador a olhar para baixo até a cruz ficar verde, toca em 📐 e toca no chão junto ao vestígio para pousar a escala.',
    ],
  },
  it: {
    title: 'Rilievo fotografico',
    prompt:
      'Prima di repertare qualsiasi cosa, la scena si fotografa così com’è. Entra nella stanza a grandezza naturale con la fotocamera della valigetta e fai il rilievo dei segnalini seguendo il protocollo: il giudice accetta solo foto fatte bene.',
    how: 'Una foto d’insieme da un angolo, dentro la stanza, all’altezza degli occhi e a 24 mm; per ogni segnalino, una foto a media distanza da un metro con il reperto al centro, e un dettaglio dall’alto, con la fotocamera dritta e la scala sul pavimento accanto al reperto. Al buio, con il flash.',
    hints: [
      'Ogni foto che scatti ti dice cosa le manca. Comincia dalla foto d’insieme: mettiti in un angolo, in piedi, con lo zoom al minimo.',
      'Per il dettaglio, avvicinati al segnalino guardando in basso finché la croce diventa verde, tocca 📐 e poi il pavimento accanto al reperto per posare la scala.',
    ],
  },
  de: {
    title: 'Tatortfotografie',
    prompt:
      'Bevor etwas gesichert wird, wird der Tatort so fotografiert, wie er ist. Betritt den Raum in Originalgröße mit der Kamera aus dem Koffer und dokumentiere die Markierungen nach Protokoll: Das Gericht nimmt nur sauber gemachte Fotos an.',
    how: 'Eine Übersichtsaufnahme aus einer Ecke, im Raum, in Augenhöhe und mit 24 mm; von jeder Markierung eine Teilübersicht aus etwa einem Meter mit der Spur in der Mitte und eine Detailaufnahme von oben, die Kamera gerade und der Maßstab neben der Spur auf dem Boden. Im Dunkeln mit Blitz.',
    hints: [
      'Jedes Foto sagt dir, was ihm fehlt. Fang mit der Übersicht an: stell dich aufrecht in eine Ecke, den Zoom ganz weit.',
      'Für das Detail geh nah an die Markierung und schau nach unten, bis das Kreuz grün wird, tippe auf 📐 und dann neben der Spur auf den Boden, um den Maßstab hinzulegen.',
    ],
  },
};

/** Lo que tiene que haber libre entre un marcador y cualquier mueble para poder fotografiarlo desde arriba (m). */
export const PHOTO_CLEAR = 0.15;

/**
 * Los marcadores que se piden (como mucho `max`): los primeros de la distribución de la sala que quedan apartados de
 * los muebles. Los marcadores se reparten alrededor del cuerpo sin mirar los muebles, y uno pegado al sofá o debajo
 * del borde de la mesa no se puede fotografiar en vertical. Si no hay bastantes libres, los que más sitio tienen.
 */
export function photoMarks(room: DioramaSpec, max = 3): number[] {
  const L = roomLayout(room);
  const clear = L.tents.map((t, i) => ({
    n: i + 1,
    d: Math.min(9, ...L.props.map((p) => Math.hypot(Math.max(p.rect[0] - t.x, 0, t.x - p.rect[1]), Math.max(p.rect[2] - t.z, 0, t.z - p.rect[3])))),
  }));
  const free = clear.filter((c) => c.d >= PHOTO_CLEAR);
  const rest = clear.filter((c) => c.d < PHOTO_CLEAR).sort((a, b) => b.d - a.d);
  return [...free, ...rest]
    .slice(0, max)
    .map((c) => c.n)
    .sort((a, b) => a - b);
}

export function photoTask(
  lang: Lang,
  p: { id: string; room: DioramaSpec; blood?: BloodSpec; gun?: TrajectorySpec; marks?: number[]; title?: string; prompt?: string; icon?: string; requires?: string[]; reveals: string[] },
): PhotoTask {
  const T = PHOTO_TEXT[lang];
  const marks = p.marks ?? photoMarks(p.room);
  return {
    id: p.id,
    role: 'csi',
    kind: 'photo',
    icon: p.icon ?? '📷',
    title: p.title ?? T.title,
    prompt: p.prompt ?? T.prompt,
    room: p.room,
    ...(p.blood ? { blood: p.blood } : {}),
    ...(p.gun ? { gun: p.gun } : {}),
    marks,
    how: T.how,
    answer: examplePhotos(marks, REAL_SIZE[p.room.kind] / 2),
    hints: [...T.hints],
    ...(p.requires ? { requires: p.requires } : {}),
    reveals: p.reveals,
  };
}

// Diccionario compartido para los casos escritos en español
for (const lang of Object.keys(PHOTO_TEXT) as Lang[]) {
  if (lang === 'es') continue;
  const es = PHOTO_TEXT.es;
  const t = PHOTO_TEXT[lang];
  const d: Dict = {};
  for (const k of ['title', 'prompt', 'how'] as const) d[textHash(es[k])] = t[k];
  es.hints.forEach((v, i) => (d[textHash(v)] = t.hints[i]));
  registerShared(lang, d);
}
