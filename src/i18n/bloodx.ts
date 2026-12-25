// Textos de las manchas de sangre de la fase 69 (el anillo, el maniquí y las líneas de la pared), en los seis idiomas.
import type { Lang } from '../game/types';

export interface BloodxText {
  /** 1. El anillo */
  ring: string;
  count: string;
  longer: string;
  shorter: string;
  letGo: string;
  fits: string;
  /** Cómo cayó la gota: de arriba, de lado, casi rasando. */
  lean: [string, string, string];
  /** 2. El maniquí */
  room: string;
  place: string;
  try: string;
  hits: string;
  notCross: string;
  poseOk: string;
  /** 3. La pared */
  trace: string;
  found: string;
  first: string;
  dirty: string;
  back: string;
}

export const BLOODX: Record<Lang, BloodxText> = {
  es: {
    ring: 'Estira el anillo hasta que abrace la mancha, sin la cola.',
    count: 'Mancha {n} de {m}',
    longer: 'Más largo',
    shorter: 'Más corto',
    letGo: 'Ahí. Suelta',
    fits: '¡Encaja!',
    lean: ['Cayó casi de arriba', 'Cayó de lado', 'Cayó casi rasando'],
    room: 'La habitación, con los hilos',
    place: 'Arrastra el maniquí hasta donde se cruzan los hilos. ¿En qué postura le llegan a la herida?',
    try: 'La herida estaba donde se cruzan los hilos. Prueba posturas hasta que le lleguen todos.',
    hits: 'Llegan a la herida: {n} de {m}',
    notCross: 'Ahí no se cruzan los hilos.',
    poseOk: 'Estaba así',
    trace: 'El arma manchada lanzó líneas de gotas a la pared. Repasa cada línea con el dedo.',
    found: 'Líneas: {n}',
    first: 'Cada línea es un golpe. El primero no deja línea: el arma aún estaba limpia.',
    dirty: 'El arma solo lanza gotas cuando ya está manchada.',
    back: 'Cambiar la postura',
  },
  en: {
    ring: 'Stretch the ring until it hugs the stain, without the tail.',
    count: 'Stain {n} of {m}',
    longer: 'Longer',
    shorter: 'Shorter',
    letGo: 'There. Let go',
    fits: 'It fits!',
    lean: ['Fell almost straight down', 'Fell at an angle', 'Skimmed in low'],
    room: 'The room, with the strings',
    place: 'Drag the dummy to where the strings cross. In which position do they reach the wound?',
    try: 'The wound was where the strings cross. Try positions until every string reaches it.',
    hits: 'Reaching the wound: {n} of {m}',
    notCross: 'The strings do not cross there.',
    poseOk: 'This was the position',
    trace: 'The bloody weapon threw lines of drops at the wall. Trace each line with your finger.',
    found: 'Lines: {n}',
    first: 'Each line is a blow. The first leaves no line: the weapon was still clean.',
    dirty: 'The weapon only throws drops once it is bloody.',
    back: 'Change the position',
  },
  fr: {
    ring: 'Étire l’anneau jusqu’à ce qu’il épouse la tache, sans la queue.',
    count: 'Tache {n} sur {m}',
    longer: 'Plus long',
    shorter: 'Plus court',
    letGo: 'Là. Lâche',
    fits: 'Ça colle !',
    lean: ['Tombée presque à la verticale', 'Tombée de biais', 'Arrivée presque à ras'],
    room: 'La pièce, avec les fils',
    place: 'Fais glisser le mannequin là où les fils se croisent. Dans quelle position atteignent-ils la plaie ?',
    try: 'La plaie était là où les fils se croisent. Essaie des positions jusqu’à ce que tous l’atteignent.',
    hits: 'Atteignent la plaie : {n} sur {m}',
    notCross: 'Les fils ne se croisent pas là.',
    poseOk: 'C’était cette position',
    trace: 'L’arme ensanglantée a projeté des lignes de gouttes sur le mur. Suis chaque ligne du doigt.',
    found: 'Lignes : {n}',
    first: 'Chaque ligne est un coup. Le premier n’en laisse pas : l’arme était encore propre.',
    dirty: 'L’arme ne projette des gouttes qu’une fois ensanglantée.',
    back: 'Changer la position',
  },
  pt: {
    ring: 'Estica o anel até abraçar a mancha, sem a cauda.',
    count: 'Mancha {n} de {m}',
    longer: 'Mais comprido',
    shorter: 'Mais curto',
    letGo: 'Aí. Larga',
    fits: 'Encaixa!',
    lean: ['Caiu quase a direito', 'Caiu de lado', 'Chegou quase rasante'],
    room: 'A sala, com os fios',
    place: 'Arrasta o manequim até onde os fios se cruzam. Em que posição lhe chegam à ferida?',
    try: 'A ferida estava onde os fios se cruzam. Experimenta posições até lhe chegarem todos.',
    hits: 'Chegam à ferida: {n} de {m}',
    notCross: 'Os fios não se cruzam aí.',
    poseOk: 'Estava assim',
    trace: 'A arma suja lançou linhas de gotas à parede. Segue cada linha com o dedo.',
    found: 'Linhas: {n}',
    first: 'Cada linha é um golpe. O primeiro não deixa linha: a arma ainda estava limpa.',
    dirty: 'A arma só lança gotas quando já está suja.',
    back: 'Mudar a posição',
  },
  it: {
    ring: 'Allunga l’anello finché abbraccia la macchia, senza la coda.',
    count: 'Macchia {n} di {m}',
    longer: 'Più lungo',
    shorter: 'Più corto',
    letGo: 'Lì. Lascia',
    fits: 'Combacia!',
    lean: ['Caduta quasi dall’alto', 'Caduta di lato', 'Arrivata quasi radente'],
    room: 'La stanza, con i fili',
    place: 'Trascina il manichino dove i fili si incrociano. In che posizione gli arrivano alla ferita?',
    try: 'La ferita era dove i fili si incrociano. Prova le posizioni finché arrivano tutti.',
    hits: 'Arrivano alla ferita: {n} su {m}',
    notCross: 'Lì i fili non si incrociano.',
    poseOk: 'Era così',
    trace: 'L’arma insanguinata ha lanciato linee di gocce sul muro. Ripassa ogni linea col dito.',
    found: 'Linee: {n}',
    first: 'Ogni linea è un colpo. Il primo non lascia linea: l’arma era ancora pulita.',
    dirty: 'L’arma lancia gocce solo quando è già sporca.',
    back: 'Cambia la posizione',
  },
  de: {
    ring: 'Zieh den Ring, bis er den Fleck umschließt, ohne den Schweif.',
    count: 'Fleck {n} von {m}',
    longer: 'Länger',
    shorter: 'Kürzer',
    letGo: 'Da. Loslassen',
    fits: 'Passt!',
    lean: ['Fiel fast senkrecht', 'Fiel schräg', 'Kam fast flach'],
    room: 'Der Raum mit den Fäden',
    place: 'Zieh die Puppe dorthin, wo sich die Fäden kreuzen. In welcher Haltung treffen sie die Wunde?',
    try: 'Die Wunde war, wo sich die Fäden kreuzen. Probiere Haltungen, bis alle sie treffen.',
    hits: 'Treffen die Wunde: {n} von {m}',
    notCross: 'Dort kreuzen sich die Fäden nicht.',
    poseOk: 'So war die Haltung',
    trace: 'Die blutige Waffe warf Tropfenlinien an die Wand. Fahre jede Linie mit dem Finger nach.',
    found: 'Linien: {n}',
    first: 'Jede Linie ist ein Schlag. Der erste hinterlässt keine: Die Waffe war noch sauber.',
    dirty: 'Die Waffe wirft erst Tropfen, wenn sie blutig ist.',
    back: 'Haltung ändern',
  },
};
