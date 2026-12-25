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
  /** Sitios de la ciudad para los señuelos (una antena no distingue habitaciones de un mismo edificio). */
  spots: string[];
  /** Pista: el móvil del culpable junto a la escena a tal hora. */
  clue: (culprit: string, spot: string, time: string, k?: number) => string;
}

export const ANTENNA_TEXT: Record<Lang, AntennaText> = {
  es: {
    lang: 'es',
    title: 'Antenas de telefonía',
    prompt: 'El móvil del sospechoso habló con tres antenas a la hora del crimen. Averigua en qué sitio de la ciudad estaba.',
    question: '¿En qué sitio estaba el móvil?',
    hints: [
      'Cada antena ilumina las calles donde pudo estar el móvil: mira qué sitios se quedan a oscuras y descártalos.',
      'Distancia = pasos de la señal × 550 m. El móvil estaba en el único sitio que queda dentro de las tres luces.',
    ],
    spots: ['la estación de tren', 'el hospital', 'el estadio', 'el centro comercial', 'la universidad', 'el aeropuerto', 'el casco viejo', 'el polígono'],
    clue: (culprit, spot, time, k = 0) =>
      [
        `Antenas de telefonía: el móvil de ${culprit} se conectó junto a ${spot} sobre las ${time}, en la escena y a la hora de la muerte.`,
        `Antenas de telefonía: a las ${time}, la hora de la muerte, el móvil de ${culprit} enganchó la antena junto a ${spot}, a un paso del crimen.`,
      ][k],
  },
  en: {
    lang: 'en',
    title: 'Cell towers',
    prompt: 'The suspect’s phone talked to three cell towers at the time of the crime. Find out where in the city it was.',
    question: 'Where was the phone?',
    hints: [
      'Each tower lights up the streets where the phone could have been: see which places stay dark and rule them out.',
      'Distance = signal steps × 550 m. The phone was at the only place inside all three lights.',
    ],
    spots: ['the train station', 'the hospital', 'the stadium', 'the shopping centre', 'the university', 'the airport', 'the old town', 'the industrial estate'],
    clue: (culprit, spot, time, k = 0) =>
      [
        `Cell towers: ${culprit}'s phone connected next to ${spot} at around ${time}, at the scene and at the time of death.`,
        `Cell towers: at ${time}, the time of death, ${culprit}'s phone latched onto the mast next to ${spot}, steps from the crime.`,
      ][k],
  },
  fr: {
    lang: 'fr',
    title: 'Antennes-relais',
    prompt: 'Le téléphone du suspect a parlé à trois antennes à l’heure du crime. Trouve à quel endroit de la ville il était.',
    question: 'Où était le téléphone ?',
    hints: [
      'Chaque antenne éclaire les rues où le téléphone a pu être : repère les lieux restés dans le noir et écarte-les.',
      'Distance = pas du signal × 550 m. Le téléphone était au seul endroit situé dans les trois lumières.',
    ],
    spots: ['la gare', 'l’hôpital', 'le stade', 'le centre commercial', 'l’université', 'l’aéroport', 'la vieille ville', 'la zone industrielle'],
    clue: (culprit, spot, time, k = 0) =>
      [
        `Antennes-relais : le téléphone de ${culprit} s’est connecté près de ${spot} vers ${time}, sur les lieux et à l’heure de la mort.`,
        `Antennes-relais : à ${time}, l’heure de la mort, le téléphone de ${culprit} s’est accroché à l’antenne près de ${spot}, à deux pas du crime.`,
      ][k],
  },
  pt: {
    lang: 'pt',
    title: 'Antenas de telefonia',
    prompt: 'O telemóvel do suspeito falou com três antenas à hora do crime. Descobre em que sítio da cidade estava.',
    question: 'Em que sítio estava o telemóvel?',
    hints: [
      'Cada antena ilumina as ruas onde o telemóvel pôde estar: vê que sítios ficam às escuras e descarta-os.',
      'Distância = passos do sinal × 550 m. O telemóvel estava no único sítio que fica dentro das três luzes.',
    ],
    spots: ['a estação de comboios', 'o hospital', 'o estádio', 'o centro comercial', 'a universidade', 'o aeroporto', 'o centro histórico', 'a zona industrial'],
    clue: (culprit, spot, time, k = 0) =>
      [
        `Antenas de telefonia: o telemóvel de ${culprit} ligou-se junto a ${spot} por volta das ${time}, na cena e à hora da morte.`,
        `Antenas de telefonia: às ${time}, a hora da morte, o telemóvel de ${culprit} agarrou a antena junto a ${spot}, a um passo do crime.`,
      ][k],
  },
  it: {
    lang: 'it',
    title: 'Celle telefoniche',
    prompt: 'Il telefono del sospettato ha parlato con tre antenne all’ora del delitto. Scopri in che punto della città era.',
    question: 'In che punto era il telefono?',
    hints: [
      'Ogni antenna illumina le strade dove poteva essere il telefono: guarda quali luoghi restano al buio e scartali.',
      'Distanza = passi del segnale × 550 m. Il telefono era nell’unico luogo dentro tutte e tre le luci.',
    ],
    spots: ['la stazione', 'l’ospedale', 'lo stadio', 'il centro commerciale', 'l’università', 'l’aeroporto', 'il centro storico', 'la zona industriale'],
    clue: (culprit, spot, time, k = 0) =>
      [
        `Celle telefoniche: il telefono di ${culprit} si è connesso vicino a ${spot} verso le ${time}, sulla scena e all’ora della morte.`,
        `Celle telefoniche: alle ${time}, l’ora della morte, il telefono di ${culprit} si è agganciato alla cella vicino a ${spot}, a un passo dal delitto.`,
      ][k],
  },
  de: {
    lang: 'de',
    title: 'Funkzellen',
    prompt: 'Das Handy des Verdächtigen hat zur Tatzeit mit drei Funkmasten gesprochen. Finde heraus, wo in der Stadt es war.',
    question: 'Wo war das Handy?',
    hints: [
      'Jeder Mast beleuchtet die Straßen, in denen das Handy gewesen sein kann: Schau, welche Orte dunkel bleiben, und schließ sie aus.',
      'Entfernung = Signalschritte × 550 m. Das Handy war am einzigen Ort, der in allen drei Lichtern liegt.',
    ],
    spots: ['der Bahnhof', 'das Krankenhaus', 'das Stadion', 'das Einkaufszentrum', 'die Universität', 'der Flughafen', 'die Altstadt', 'das Industriegebiet'],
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

/** Los rótulos del mapa: el lugar del crimen y, de señuelos, sitios de la ciudad (sin repetir). */
export function cityLabels(lang: Lang | AntennaText, d: AntennaSpec, scene: string): Record<string, string> {
  const { spots } = T_OF(lang);
  let i = 0;
  return Object.fromEntries(d.places.map((p) => [p.id, p.id === d.answer ? scene : spots[(Math.abs(d.seed) + 3 * i++) % spots.length]]));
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
