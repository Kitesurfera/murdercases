// Textos de la tarea de antenas de telefonía (fase 26) en los seis idiomas y la función que la monta (la usan el
// generador y los casos escritos). Las etiquetas del mapa (sectores, anillos, pasos) están en la interfaz
// (`strings.ts`), porque las pinta la pantalla en el idioma de quien juega; aquí solo van el enunciado y la pista.
import { antennaAnswer } from './antenna.js';
import { registerShared, textHash, type Dict } from './i18n.js';
import type { AntennaSpec, AntennaTask, Lang } from './types.js';

export interface AntennaText {
  lang: Lang;
  title: string;
  prompt: string;
  question: string;
  hints: [string, string];
  /** Pista: el móvil del culpable junto a la escena a tal hora. */
  clue: (culprit: string, spot: string, time: string, k?: number) => string;
}

export const ANTENNA_TEXT: Record<Lang, AntennaText> = {
  es: {
    lang: 'es',
    title: 'Antenas de telefonía',
    prompt:
      'El móvil del sospechoso dejó rastro en la red. Cada antena cubre un sector y, por el avance de tiempo, dice a qué distancia estaba. Cruza las tres y di en qué sitio del mapa estaba el móvil.',
    question: '¿En qué sitio estaba el móvil?',
    hints: [
      'Cada antena da una dirección (el sector) y una distancia (el anillo). El móvil está donde se cruzan los tres: solo un sitio del mapa cae ahí.',
      'Distancia ≈ avance de tiempo × 550 m. Cerca: menos de 1 km; media: entre 1 y 3 km; lejos: más de 3 km.',
    ],
    clue: (culprit, spot, time, k = 0) =>
      [
        `Antenas de telefonía: el móvil de ${culprit} se conectó junto a ${spot} sobre las ${time}, en la escena y a la hora de la muerte.`,
        `Antenas de telefonía: a las ${time}, la hora de la muerte, el móvil de ${culprit} enganchó la antena junto a ${spot}, a un paso del crimen.`,
      ][k],
  },
  en: {
    lang: 'en',
    title: 'Cell towers',
    prompt:
      "The suspect's phone left a trail on the network. Each tower covers a sector and, from the timing advance, gives the distance. Cross all three and say where on the map the phone was.",
    question: 'Where was the phone?',
    hints: [
      'Each tower gives a direction (the sector) and a distance (the ring). The phone is where all three cross: only one place on the map falls there.',
      'Distance ≈ timing advance × 550 m. Near: under 1 km; medium: 1 to 3 km; far: over 3 km.',
    ],
    clue: (culprit, spot, time, k = 0) =>
      [
        `Cell towers: ${culprit}'s phone connected next to ${spot} at around ${time}, at the scene and at the time of death.`,
        `Cell towers: at ${time}, the time of death, ${culprit}'s phone latched onto the mast next to ${spot}, steps from the crime.`,
      ][k],
  },
  fr: {
    lang: 'fr',
    title: 'Antennes-relais',
    prompt:
      "Le téléphone du suspect a laissé une trace sur le réseau. Chaque antenne couvre un secteur et, par l’avance de temps, donne la distance. Croisez les trois et dites à quel endroit de la carte était le téléphone.",
    question: 'Où était le téléphone ?',
    hints: [
      'Chaque antenne donne une direction (le secteur) et une distance (l’anneau). Le téléphone est là où les trois se croisent : un seul endroit de la carte y tombe.',
      'Distance ≈ avance de temps × 550 m. Près : moins de 1 km ; moyenne : de 1 à 3 km ; loin : plus de 3 km.',
    ],
    clue: (culprit, spot, time, k = 0) =>
      [
        `Antennes-relais : le téléphone de ${culprit} s’est connecté près de ${spot} vers ${time}, sur les lieux et à l’heure de la mort.`,
        `Antennes-relais : à ${time}, l’heure de la mort, le téléphone de ${culprit} s’est accroché à l’antenne près de ${spot}, à deux pas du crime.`,
      ][k],
  },
  pt: {
    lang: 'pt',
    title: 'Antenas de telefonia',
    prompt:
      'O telemóvel do suspeito deixou rasto na rede. Cada antena cobre um setor e, pelo avanço de tempo, dá a distância. Cruza as três e diz em que sítio do mapa estava o telemóvel.',
    question: 'Em que sítio estava o telemóvel?',
    hints: [
      'Cada antena dá uma direção (o setor) e uma distância (o anel). O telemóvel está onde as três se cruzam: só um sítio do mapa cai aí.',
      'Distância ≈ avanço de tempo × 550 m. Perto: menos de 1 km; média: entre 1 e 3 km; longe: mais de 3 km.',
    ],
    clue: (culprit, spot, time, k = 0) =>
      [
        `Antenas de telefonia: o telemóvel de ${culprit} ligou-se junto a ${spot} por volta das ${time}, na cena e à hora da morte.`,
        `Antenas de telefonia: às ${time}, a hora da morte, o telemóvel de ${culprit} agarrou a antena junto a ${spot}, a um passo do crime.`,
      ][k],
  },
  it: {
    lang: 'it',
    title: 'Celle telefoniche',
    prompt:
      'Il telefono del sospettato ha lasciato traccia sulla rete. Ogni cella copre un settore e, dall’avanzamento di tempo, dà la distanza. Incrocia le tre e di’ in quale punto della mappa era il telefono.',
    question: 'In che punto era il telefono?',
    hints: [
      'Ogni cella dà una direzione (il settore) e una distanza (l’anello). Il telefono è dove le tre si incrociano: un solo punto della mappa ci cade.',
      'Distanza ≈ avanzamento di tempo × 550 m. Vicino: meno di 1 km; media: tra 1 e 3 km; lontano: più di 3 km.',
    ],
    clue: (culprit, spot, time, k = 0) =>
      [
        `Celle telefoniche: il telefono di ${culprit} si è connesso vicino a ${spot} verso le ${time}, sulla scena e all’ora della morte.`,
        `Celle telefoniche: alle ${time}, l’ora della morte, il telefono di ${culprit} si è agganciato alla cella vicino a ${spot}, a un passo dal delitto.`,
      ][k],
  },
  de: {
    lang: 'de',
    title: 'Funkzellen',
    prompt:
      'Das Handy des Verdächtigen hinterließ eine Spur im Netz. Jeder Funkmast deckt einen Sektor ab und gibt über den Timing-Advance die Entfernung. Kreuze die drei und sag, an welchem Ort auf der Karte das Handy war.',
    question: 'Wo war das Handy?',
    hints: [
      'Jeder Mast gibt eine Richtung (den Sektor) und eine Entfernung (den Ring). Das Handy ist dort, wo sich die drei kreuzen: nur ein Ort auf der Karte liegt da.',
      'Entfernung ≈ Timing-Advance × 550 m. Nah: unter 1 km; mittel: 1 bis 3 km; fern: über 3 km.',
    ],
    clue: (culprit, spot, time, k = 0) =>
      [
        `Funkzellen: ${culprit}s Handy verband sich nahe ${spot} gegen ${time}, am Tatort und zur Todeszeit.`,
        `Funkzellen: um ${time}, zur Todeszeit, klinkte sich ${culprit}s Handy in die Zelle nahe ${spot} ein, nur Schritte vom Verbrechen.`,
      ][k],
  },
};

const T_OF = (lang: Lang | AntennaText) => (typeof lang === 'string' ? ANTENNA_TEXT[lang] : lang);

/** Pista: el móvil del culpable junto a la escena a tal hora. */
export function antennaClue(lang: Lang | AntennaText, culprit: string, spot: string, time: string, k = 0): string {
  return T_OF(lang).clue(culprit, spot, time, k);
}

export function antennaTask(
  lang: Lang | AntennaText,
  p: {
    id: string;
    antenna: AntennaSpec;
    /** Etiqueta de cada sitio marcado (la escena y los lugares de los sospechosos), por id. */
    labels: Record<string, string>;
    title?: string;
    prompt?: string;
    question?: string;
    icon?: string;
    requires?: string[];
    reveals: string[];
  },
): AntennaTask {
  const T = T_OF(lang);
  const d = p.antenna;
  return {
    id: p.id,
    role: 'analyst',
    kind: 'antenna',
    icon: p.icon ?? '📡',
    title: p.title ?? T.title,
    prompt: p.prompt ?? T.prompt,
    antenna: d,
    question: p.question ?? T.question,
    options: d.places.map((pl) => ({ id: pl.id, label: p.labels[pl.id] ?? pl.id })),
    answer: antennaAnswer(d),
    hints: T.hints,
    ...(p.requires ? { requires: p.requires } : {}),
    reveals: p.reveals,
  };
}

// Diccionario compartido para los casos escritos en español (los textos fijos de la tarea).
for (const lang of Object.keys(ANTENNA_TEXT) as Lang[]) {
  if (lang === 'es') continue;
  const es = ANTENNA_TEXT.es;
  const t = ANTENNA_TEXT[lang];
  const d: Dict = {};
  for (const k of ['title', 'prompt', 'question'] as const) d[textHash(es[k])] = t[k];
  es.hints.forEach((v, i) => (d[textHash(v)] = t.hints[i]));
  registerShared(lang, d);
}
