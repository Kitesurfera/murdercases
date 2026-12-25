// Textos de la balística de la fase 70 (el raspón, los láseres con el tirador, el cristal y los disparos de prueba), en
// los seis idiomas.
import type { Lang } from '../game/types';

export interface GunxText {
  /** 1. El raspón */
  rod: string;
  count: string;
  turn: string;
  letGo: string;
  fits: string;
  /** 2. El tirador */
  room: string;
  place: string;
  far: string;
  cross: string;
  all: string;
  notCross: string;
  poseOk: string;
  /** 3. El cristal */
  flip: string;
  flipBtn: string;
  crater: string;
  cracks: string;
  stops: string;
  runs: string;
  firstQ: string;
  back: string;
  /** Distancia de disparo */
  gauze: string;
  sootYes: string;
  sootNo: string;
  dotsYes: string;
  dotsNo: string;
  markYes: string;
  test: string;
  wound: string;
  mine: string;
  fire: string;
  like: [string, string, string];
  submit: string;
}

export const GUNX: Record<Lang, GunxText> = {
  es: {
    rod: 'La bala arañó la pared antes de entrar. Gira la varilla hasta ponerla sobre el arañazo.',
    count: 'Agujero {n} de {m}',
    turn: 'Sigue girando',
    letGo: 'Ahí. Suelta',
    fits: '¡Encendido!',
    room: 'La habitación, con los láseres',
    place: 'Quien disparó estaba donde se cruzan los láseres. Arrástralo hasta allí y elige la postura en que le lleguen a la pistola.',
    far: 'Arrástralo hasta el cruce',
    cross: 'Aquí se cruzan. Prueba posturas',
    all: '¡Todos dan en la pistola!',
    notCross: 'Ahí no se cruzan los láseres.',
    poseOk: 'Disparó así',
    flip: 'El cristal salta por el lado por donde sale la bala. Dale la vuelta y busca el agujero roto a trozos.',
    flipBtn: 'Dar la vuelta',
    crater: 'Aquí el cristal saltó: por aquí salió la bala.',
    cracks: 'Una grieta no puede cruzar otra que ya estaba. Pasa el dedo por las grietas y mira cuáles se paran.',
    stops: 'Esta se para: la otra grieta ya estaba.',
    runs: 'Esta corre libre.',
    firstQ: '¿Qué disparo fue el primero?',
    back: 'Cambiar la postura',
    gauze: 'Frota la herida con la gasa.',
    sootYes: 'La gasa sale negra: era hollín',
    sootNo: 'La gasa sale limpia: no hay hollín',
    dotsYes: 'Quedan puntitos de pólvora clavados',
    dotsNo: 'No quedan puntitos de pólvora',
    markYes: 'Se ve la marca del cañón',
    test: 'Mueve el arma y dispara a la piel de prueba hasta que las dos mitades sean iguales.',
    wound: 'La herida',
    mine: 'Tu disparo',
    fire: 'Disparar',
    like: ['Nada que ver', 'Se va pareciendo', '¡Iguales!'],
    submit: 'Se disparó desde aquí',
  },
  en: {
    rod: 'The bullet scraped the wall before going in. Turn the rod until it lies on the scrape.',
    count: 'Hole {n} of {m}',
    turn: 'Keep turning',
    letGo: 'There. Let go',
    fits: 'Laser on!',
    room: 'The room, with the lasers',
    place: 'The shooter was where the lasers cross. Drag them there and choose the position where the lasers reach the gun.',
    far: 'Drag them to the crossing',
    cross: 'They cross here. Try positions',
    all: 'They all hit the gun!',
    notCross: 'The lasers do not cross there.',
    poseOk: 'This is how they fired',
    flip: 'Glass breaks away on the side where the bullet comes out. Turn it over and look for the chipped hole.',
    flipBtn: 'Turn it over',
    crater: 'The glass broke away here: the bullet came out this side.',
    cracks: 'A crack cannot cross one that was already there. Run your finger along the cracks and see which ones stop.',
    stops: 'This one stops: the other crack was already there.',
    runs: 'This one runs free.',
    firstQ: 'Which shot came first?',
    back: 'Change the position',
    gauze: 'Rub the wound with the gauze.',
    sootYes: 'The gauze comes out black: it was soot',
    sootNo: 'The gauze comes out clean: no soot',
    dotsYes: 'Specks of powder stay stuck in',
    dotsNo: 'No specks of powder left',
    markYes: 'You can see the muzzle mark',
    test: 'Move the gun and fire at the test skin until both halves look the same.',
    wound: 'The wound',
    mine: 'Your shot',
    fire: 'Fire',
    like: ['Nothing like it', 'Getting closer', 'The same!'],
    submit: 'It was fired from here',
  },
  fr: {
    rod: 'La balle a éraflé le mur avant d’entrer. Tourne la tige jusqu’à la poser sur l’éraflure.',
    count: 'Trou {n} sur {m}',
    turn: 'Continue de tourner',
    letGo: 'Là. Lâche',
    fits: 'Laser allumé !',
    room: 'La pièce, avec les lasers',
    place: 'Le tireur était là où les lasers se croisent. Fais-le glisser jusque-là et choisis la position où ils atteignent l’arme.',
    far: 'Fais-le glisser au croisement',
    cross: 'Ils se croisent ici. Essaie des positions',
    all: 'Tous touchent l’arme !',
    notCross: 'Les lasers ne se croisent pas là.',
    poseOk: 'Il a tiré comme ça',
    flip: 'Le verre éclate du côté où sort la balle. Retourne-le et cherche le trou ébréché.',
    flipBtn: 'Retourner',
    crater: 'Ici le verre a éclaté : la balle est sortie de ce côté.',
    cracks: 'Une fissure ne peut pas en traverser une autre déjà là. Suis les fissures du doigt et vois lesquelles s’arrêtent.',
    stops: 'Celle-ci s’arrête : l’autre était déjà là.',
    runs: 'Celle-ci file librement.',
    firstQ: 'Quel tir est le premier ?',
    back: 'Changer la position',
    gauze: 'Frotte la plaie avec la gaze.',
    sootYes: 'La gaze ressort noire : c’était de la suie',
    sootNo: 'La gaze ressort propre : pas de suie',
    dotsYes: 'Des grains de poudre restent incrustés',
    dotsNo: 'Aucun grain de poudre ne reste',
    markYes: 'On voit la marque du canon',
    test: 'Déplace l’arme et tire sur la peau d’essai jusqu’à ce que les deux moitiés soient pareilles.',
    wound: 'La plaie',
    mine: 'Ton tir',
    fire: 'Tirer',
    like: ['Rien à voir', 'Ça se rapproche', 'Identiques !'],
    submit: 'On a tiré d’ici',
  },
  pt: {
    rod: 'A bala raspou a parede antes de entrar. Roda a vareta até a pôr sobre o risco.',
    count: 'Buraco {n} de {m}',
    turn: 'Continua a rodar',
    letGo: 'Aí. Larga',
    fits: 'Laser aceso!',
    room: 'A sala, com os lasers',
    place: 'Quem disparou estava onde os lasers se cruzam. Arrasta-o até lá e escolhe a posição em que lhe chegam à pistola.',
    far: 'Arrasta-o até ao cruzamento',
    cross: 'Cruzam-se aqui. Experimenta posições',
    all: 'Todos acertam na pistola!',
    notCross: 'Os lasers não se cruzam aí.',
    poseOk: 'Disparou assim',
    flip: 'O vidro salta do lado por onde a bala sai. Vira-o e procura o buraco lascado.',
    flipBtn: 'Virar',
    crater: 'Aqui o vidro saltou: a bala saiu por este lado.',
    cracks: 'Uma fissura não pode cruzar outra que já lá estava. Passa o dedo pelas fissuras e vê quais param.',
    stops: 'Esta para: a outra já lá estava.',
    runs: 'Esta corre livre.',
    firstQ: 'Que disparo foi o primeiro?',
    back: 'Mudar a posição',
    gauze: 'Esfrega a ferida com a gaze.',
    sootYes: 'A gaze sai preta: era fuligem',
    sootNo: 'A gaze sai limpa: não há fuligem',
    dotsYes: 'Ficam pontinhos de pólvora cravados',
    dotsNo: 'Não ficam pontinhos de pólvora',
    markYes: 'Vê-se a marca do cano',
    test: 'Move a arma e dispara contra a pele de teste até as duas metades ficarem iguais.',
    wound: 'A ferida',
    mine: 'O teu disparo',
    fire: 'Disparar',
    like: ['Nada a ver', 'Já se parece', 'Iguais!'],
    submit: 'Disparou-se daqui',
  },
  it: {
    rod: 'Il proiettile ha graffiato il muro prima di entrare. Gira l’asta finché sta sopra il graffio.',
    count: 'Foro {n} di {m}',
    turn: 'Continua a girare',
    letGo: 'Lì. Lascia',
    fits: 'Laser acceso!',
    room: 'La stanza, con i laser',
    place: 'Chi ha sparato era dove si incrociano i laser. Trascinalo lì e scegli la posizione in cui arrivano alla pistola.',
    far: 'Trascinalo fino all’incrocio',
    cross: 'Si incrociano qui. Prova le posizioni',
    all: 'Tutti sulla pistola!',
    notCross: 'Lì i laser non si incrociano.',
    poseOk: 'Ha sparato così',
    flip: 'Il vetro salta dal lato da cui esce il proiettile. Giralo e cerca il foro scheggiato.',
    flipBtn: 'Girare',
    crater: 'Qui il vetro è saltato: il proiettile è uscito da questo lato.',
    cracks: 'Una crepa non può attraversarne un’altra che c’era già. Passa il dito sulle crepe e guarda quali si fermano.',
    stops: 'Questa si ferma: l’altra c’era già.',
    runs: 'Questa corre libera.',
    firstQ: 'Quale sparo è stato il primo?',
    back: 'Cambia la posizione',
    gauze: 'Strofina la ferita con la garza.',
    sootYes: 'La garza esce nera: era fuliggine',
    sootNo: 'La garza esce pulita: niente fuliggine',
    dotsYes: 'Restano puntini di polvere conficcati',
    dotsNo: 'Non restano puntini di polvere',
    markYes: 'Si vede il segno della canna',
    test: 'Sposta l’arma e spara sulla pelle di prova finché le due metà sono uguali.',
    wound: 'La ferita',
    mine: 'Il tuo sparo',
    fire: 'Spara',
    like: ['Per niente', 'Ci somiglia', 'Uguali!'],
    submit: 'Si è sparato da qui',
  },
  de: {
    rod: 'Die Kugel hat die Wand vor dem Eindringen gestreift. Dreh den Stab, bis er auf dem Kratzer liegt.',
    count: 'Loch {n} von {m}',
    turn: 'Weiter drehen',
    letGo: 'Da. Loslassen',
    fits: 'Laser an!',
    room: 'Der Raum mit den Lasern',
    place: 'Geschossen wurde dort, wo sich die Laser kreuzen. Zieh die Figur dorthin und wähle die Haltung, in der sie die Waffe treffen.',
    far: 'Zieh sie zum Kreuzungspunkt',
    cross: 'Hier kreuzen sie sich. Probiere Haltungen',
    all: 'Alle treffen die Waffe!',
    notCross: 'Dort kreuzen sich die Laser nicht.',
    poseOk: 'So wurde geschossen',
    flip: 'Glas splittert auf der Seite, wo die Kugel austritt. Dreh die Scheibe um und such das zersplitterte Loch.',
    flipBtn: 'Umdrehen',
    crater: 'Hier ist das Glas gesplittert: Auf dieser Seite trat die Kugel aus.',
    cracks: 'Ein Riss kann keinen älteren kreuzen. Fahre die Risse mit dem Finger nach und schau, welche enden.',
    stops: 'Dieser endet: Der andere war schon da.',
    runs: 'Dieser läuft frei.',
    firstQ: 'Welcher Schuss war der erste?',
    back: 'Haltung ändern',
    gauze: 'Reib die Wunde mit der Gaze ab.',
    sootYes: 'Die Gaze wird schwarz: Es war Schmauch',
    sootNo: 'Die Gaze bleibt sauber: kein Schmauch',
    dotsYes: 'Pulverkörnchen bleiben stecken',
    dotsNo: 'Keine Pulverkörnchen übrig',
    markYes: 'Man sieht den Mündungsabdruck',
    test: 'Beweg die Waffe und schieß auf die Testhaut, bis beide Hälften gleich aussehen.',
    wound: 'Die Wunde',
    mine: 'Dein Schuss',
    fire: 'Schießen',
    like: ['Ganz anders', 'Schon ähnlicher', 'Gleich!'],
    submit: 'Von hier wurde geschossen',
  },
};
