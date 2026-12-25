// Textos comunes de las tareas periciales (manchas de sangre, balística y hora de la muerte) en los seis idiomas. Los usan los casos
// generados y los escritos a mano. Los casos escritos en español se traducen con diccionario: estos textos
// se registran como diccionario compartido (registerShared) para no repetirlos en cada caso.
import { POSTURES, type BloodSpec, type BloodTask, type CoverId, type DeathTimeSpec, type DeathTimeTask, type DioramaSpec, type GunshotTask, type Lang, type RangeSpec, type TrajectorySpec, type TrajectoryTask } from './types.js';
import { deathAnswer, deathOptionWindows, windowId, type Window } from './deathtime.js';
import { bloodAnswer } from './blood.js';
import { rangeAnswer, rangeOptionIds, trajectoryAnswer } from './ballistics.js';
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
    prompt: 'La sangre salió disparada de la herida. Sigue cada gota hacia atrás y averigua cómo estaba la víctima cuando la golpearon.',
    promptCast: 'La sangre salió disparada de la herida y el arma manchó la pared. Averigua cómo estaba la víctima y cuántas veces la golpearon.',
    postures: ['De pie', 'Sentada o de rodillas', 'Tendida en el suelo'],
    blowsHit: 'al menos {n} golpes',
    blowsStab: 'al menos {n} puñaladas',
    hintMeasure: 'El anillo abraza solo el óvalo; la cola queda fuera. Cuanto más alargada la mancha, más de lado llegó la gota.',
    hintHead: 'La herida estaba en la cabeza. Mira a qué altura se cruzan los hilos: arriba, de pie; a media altura, sentada o de rodillas; casi en el suelo, tendida.',
    hintChest: 'La herida estaba en el pecho. Mira a qué altura se cruzan los hilos: arriba, de pie; a media altura, sentada o de rodillas; casi en el suelo, tendida.',
    hintCast: 'El primer golpe no deja línea en la pared: el arma aún estaba limpia. Suma uno a las líneas.',
    clue: (p, h, b) => `Manchas de sangre: la zona de origen está a ${h} m del suelo. Postura de la víctima al sangrar: ${p.toLowerCase()}${b ? `; recibió ${b}` : ''}.`,
  },
  en: {
    title: 'Bloodstain analysis',
    prompt: 'Blood flew out of the wound. Follow each drop back and find out how the victim was positioned when they were hit.',
    promptCast: 'Blood flew out of the wound and the weapon marked the wall. Find out how the victim was positioned and how many times they were hit.',
    postures: ['Standing', 'Sitting or kneeling', 'Lying on the floor'],
    blowsHit: 'at least {n} blows',
    blowsStab: 'at least {n} stab wounds',
    hintMeasure: 'The ring hugs only the oval; the tail stays outside. The longer the stain, the more slanted the drop came in.',
    hintHead: 'The wound was in the head. See how high the strings cross: high up, standing; halfway, sitting or kneeling; near the floor, lying down.',
    hintChest: 'The wound was in the chest. See how high the strings cross: high up, standing; halfway, sitting or kneeling; near the floor, lying down.',
    hintCast: 'The first blow leaves no line on the wall: the weapon was still clean. Add one to the lines.',
    clue: (p, h, b) => `Bloodstains: the area of origin is ${h} m above the floor. Victim’s position while bleeding: ${p.toLowerCase()}${b ? `; ${b}` : ''}.`,
  },
  fr: {
    title: 'Traces de sang',
    prompt: 'Le sang a jailli de la plaie. Remontez chaque goutte et trouvez dans quelle position était la victime quand on l’a frappée.',
    promptCast: 'Le sang a jailli de la plaie et l’arme a taché le mur. Trouvez la position de la victime et le nombre de coups.',
    postures: ['Debout', 'Assise ou à genoux', 'Allongée au sol'],
    blowsHit: 'au moins {n} coups',
    blowsStab: 'au moins {n} coups de couteau',
    hintMeasure: 'L’anneau n’épouse que l’ovale ; la queue reste dehors. Plus la tache est allongée, plus la goutte est arrivée de biais.',
    hintHead: 'La plaie était à la tête. Regardez à quelle hauteur se croisent les fils : en haut, debout ; à mi-hauteur, assise ou à genoux ; presque au sol, allongée.',
    hintChest: 'La plaie était à la poitrine. Regardez à quelle hauteur se croisent les fils : en haut, debout ; à mi-hauteur, assise ou à genoux ; presque au sol, allongée.',
    hintCast: 'Le premier coup ne laisse pas de ligne au mur : l’arme était encore propre. Ajoutez un aux lignes.',
    clue: (p, h, b) => `Traces de sang : la zone d’origine est à ${h} m du sol. Position de la victime quand elle saignait : ${p.toLowerCase()}${b ? ` ; ${b}` : ''}.`,
  },
  pt: {
    title: 'Manchas de sangue',
    prompt: 'O sangue saltou da ferida. Siga cada gota para trás e descubra como estava a vítima quando lhe bateram.',
    promptCast: 'O sangue saltou da ferida e a arma sujou a parede. Descubra como estava a vítima e quantas vezes lhe bateram.',
    postures: ['De pé', 'Sentada ou de joelhos', 'Deitada no chão'],
    blowsHit: 'pelo menos {n} golpes',
    blowsStab: 'pelo menos {n} facadas',
    hintMeasure: 'O anel abraça só a oval; a cauda fica de fora. Quanto mais comprida a mancha, mais de lado chegou a gota.',
    hintHead: 'A ferida estava na cabeça. Veja a que altura se cruzam os fios: em cima, de pé; a meia altura, sentada ou de joelhos; quase no chão, deitada.',
    hintChest: 'A ferida estava no peito. Veja a que altura se cruzam os fios: em cima, de pé; a meia altura, sentada ou de joelhos; quase no chão, deitada.',
    hintCast: 'O primeiro golpe não deixa linha na parede: a arma ainda estava limpa. Some um às linhas.',
    clue: (p, h, b) => `Manchas de sangue: a zona de origem está a ${h} m do chão. Posição da vítima ao sangrar: ${p.toLowerCase()}${b ? `; recebeu ${b}` : ''}.`,
  },
  it: {
    title: 'Macchie di sangue',
    prompt: 'Il sangue è schizzato dalla ferita. Segui ogni goccia all’indietro e scopri com’era la vittima quando l’hanno colpita.',
    promptCast: 'Il sangue è schizzato dalla ferita e l’arma ha macchiato il muro. Scopri com’era la vittima e quante volte l’hanno colpita.',
    postures: ['In piedi', 'Seduta o in ginocchio', 'Distesa a terra'],
    blowsHit: 'almeno {n} colpi',
    blowsStab: 'almeno {n} coltellate',
    hintMeasure: 'L’anello abbraccia solo l’ovale; la coda resta fuori. Più la macchia è allungata, più la goccia è arrivata di lato.',
    hintHead: 'La ferita era alla testa. Guarda a che altezza si incrociano i fili: in alto, in piedi; a metà, seduta o in ginocchio; quasi a terra, distesa.',
    hintChest: 'La ferita era al petto. Guarda a che altezza si incrociano i fili: in alto, in piedi; a metà, seduta o in ginocchio; quasi a terra, distesa.',
    hintCast: 'Il primo colpo non lascia linea sul muro: l’arma era ancora pulita. Aggiungi uno alle linee.',
    clue: (p, h, b) => `Macchie di sangue: la zona d’origine è a ${h} m da terra. Posizione della vittima mentre sanguinava: ${p.toLowerCase()}${b ? `; ha ricevuto ${b}` : ''}.`,
  },
  de: {
    title: 'Blutspurenanalyse',
    prompt: 'Blut spritzte aus der Wunde. Verfolge jeden Tropfen zurück und finde heraus, in welcher Haltung das Opfer getroffen wurde.',
    promptCast: 'Blut spritzte aus der Wunde, und die Waffe befleckte die Wand. Finde heraus, in welcher Haltung das Opfer war und wie oft es getroffen wurde.',
    postures: ['Stehend', 'Sitzend oder kniend', 'Am Boden liegend'],
    blowsHit: 'mindestens {n} Schläge',
    blowsStab: 'mindestens {n} Messerstiche',
    hintMeasure: 'Der Ring umschließt nur das Oval, der Schweif bleibt draußen. Je länger der Fleck, desto schräger kam der Tropfen.',
    hintHead: 'Die Wunde war am Kopf. Schau, in welcher Höhe sich die Fäden kreuzen: oben stehend, auf halber Höhe sitzend oder kniend, fast am Boden liegend.',
    hintChest: 'Die Wunde war an der Brust. Schau, in welcher Höhe sich die Fäden kreuzen: oben stehend, auf halber Höhe sitzend oder kniend, fast am Boden liegend.',
    hintCast: 'Der erste Schlag hinterlässt keine Linie an der Wand: Die Waffe war noch sauber. Zähle eins zu den Linien dazu.',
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

// ---------------------------------------------------------------- Balística (fase 16)

export interface BallisticsText {
  trajTitle: string;
  trajPrompt: string;
  trajPromptGlass: string;
  /** Posturas del tirador, en el orden de POSTURES. */
  postures: [string, string, string];
  glassIn: string;
  glassOut: string;
  /** «{x}»: el orificio (A o B). */
  glassFirst: string;
  hintRods: string;
  hintPosture: string;
  hintGlass: string;
  rangeTitle: string;
  rangePrompt: string;
  contact: string;
  /** «{n}»: centímetros. */
  near: string;
  distant: string;
  hintSoot: string;
  hintChart: string;
  /** Pistas que dejan las tareas en los casos generados. */
  trajClue: (posture: string, h: string, glass?: string) => string;
  rangeClue: (label: string) => string;
}

export const BALLISTICS_TEXT: Record<Lang, BallisticsText> = {
  es: {
    trajTitle: 'Trayectorias de bala',
    trajPrompt: 'Hay agujeros de bala en las paredes. Averigua dónde estaba quien disparó y en qué postura.',
    trajPromptGlass: 'Hay agujeros de bala en las paredes y dos en la ventana. Averigua dónde estaba quien disparó y en qué postura, y qué cuenta el cristal.',
    postures: ['De pie', 'Agachado o de rodillas', 'Tumbado en el suelo'],
    glassIn: 'a la ventana se disparó desde dentro',
    glassOut: 'a la ventana se disparó desde fuera',
    glassFirst: 'primero el orificio {x}',
    hintRods: 'El arañazo sale del agujero hacia el lado del que venía la bala: la varilla va encima, con el pomo en la punta.',
    hintPosture: 'Si los láseres pasan altos, disparó de pie; a media altura, agachado; casi a ras del suelo, tumbado.',
    hintGlass: 'Mira el cristal por las dos caras: el lado con el agujero desconchado es por donde salió la bala. Y el disparo cuyas grietas se paran llegó después.',
    rangeTitle: 'Distancia de disparo',
    rangePrompt: 'La víctima tiene un orificio de bala. Limpia la herida y averigua a qué distancia estaba el arma.',
    contact: 'Apoyado (a cañón tocante)',
    near: '≈ {n} cm',
    distant: 'A más de un metro',
    hintSoot: 'Cuanto más cerca, más juntos los puntitos. Sin puntitos ni hollín, se disparó de lejos.',
    hintChart: 'Fíjate en el círculo que forman los puntitos: si el de tu disparo es más ancho que el de la herida, acerca el arma; si es más estrecho, aléjala.',
    trajClue: (p, h, g) => `Trayectorias: la boca del cañón estaba a ${h} m del suelo; el tirador disparó ${p.toLowerCase()}${g ? `; ${g}` : ''}.`,
    rangeClue: (l) => `Distancia de disparo: ${l.toLowerCase()}.`,
  },
  en: {
    trajTitle: 'Bullet trajectories',
    trajPrompt: 'There are bullet holes in the walls. Find out where the shooter was and in what position.',
    trajPromptGlass: 'There are bullet holes in the walls and two in the window. Find out where the shooter was and in what position, and what the glass tells you.',
    postures: ['Standing', 'Crouching or kneeling', 'Lying on the floor'],
    glassIn: 'the window was shot from inside',
    glassOut: 'the window was shot from outside',
    glassFirst: 'hole {x} first',
    hintRods: 'The scrape runs from the hole towards the side the bullet came from: the rod goes on top, with the knob at the tip.',
    hintPosture: 'If the lasers pass high, they fired standing; at mid height, crouching; almost at floor level, lying down.',
    hintGlass: 'Look at both faces of the glass: the side with the chipped hole is where the bullet came out. And the shot whose cracks stop came later.',
    rangeTitle: 'Firing distance',
    rangePrompt: 'The victim has a bullet hole. Clean the wound and find out how far away the gun was.',
    contact: 'Contact (muzzle against the skin)',
    near: '≈ {n} cm',
    distant: 'More than a metre away',
    hintSoot: 'The closer the gun, the tighter the specks. With no specks and no soot, it was fired from afar.',
    hintChart: 'Look at the circle the specks make: if your shot’s is wider than the wound’s, move the gun closer; if it is narrower, move it away.',
    trajClue: (p, h, g) => `Trajectories: the muzzle was ${h} m above the floor; the shooter fired ${p.toLowerCase()}${g ? `; ${g}` : ''}.`,
    rangeClue: (l) => `Firing distance: ${l.toLowerCase()}.`,
  },
  fr: {
    trajTitle: 'Trajectoires de balle',
    trajPrompt: 'Il y a des impacts de balle dans les murs. Trouvez où était le tireur et dans quelle position.',
    trajPromptGlass: 'Il y a des impacts de balle dans les murs et deux dans la fenêtre. Trouvez où était le tireur et dans quelle position, et ce que raconte la vitre.',
    postures: ['Debout', 'Accroupi ou à genoux', 'Allongé au sol'],
    glassIn: 'on a tiré sur la fenêtre de l’intérieur',
    glassOut: 'on a tiré sur la fenêtre de l’extérieur',
    glassFirst: 'd’abord l’impact {x}',
    hintRods: 'L’éraflure part du trou vers le côté d’où venait la balle : la tige se pose dessus, le bouton à la pointe.',
    hintPosture: 'Si les lasers passent haut, il a tiré debout ; à mi-hauteur, accroupi ; presque au ras du sol, allongé.',
    hintGlass: 'Regardez les deux faces de la vitre : le côté au trou ébréché est celui par où la balle est sortie. Et le tir dont les fissures s’arrêtent est venu après.',
    rangeTitle: 'Distance de tir',
    rangePrompt: 'La victime a un impact de balle. Nettoyez la plaie et trouvez à quelle distance était l’arme.',
    contact: 'À bout touchant',
    near: '≈ {n} cm',
    distant: 'À plus d’un mètre',
    hintSoot: 'Plus l’arme est près, plus les grains sont serrés. Sans grains ni suie, on a tiré de loin.',
    hintChart: 'Regardez le cercle que forment les grains : si celui de votre tir est plus large que celui de la plaie, rapprochez l’arme ; s’il est plus étroit, éloignez-la.',
    trajClue: (p, h, g) => `Trajectoires : la bouche du canon était à ${h} m du sol ; le tireur a tiré ${p.toLowerCase()}${g ? ` ; ${g}` : ''}.`,
    rangeClue: (l) => `Distance de tir : ${l.toLowerCase()}.`,
  },
  pt: {
    trajTitle: 'Trajetórias de bala',
    trajPrompt: 'Há buracos de bala nas paredes. Descobre onde estava quem disparou e em que posição.',
    trajPromptGlass: 'Há buracos de bala nas paredes e dois na janela. Descobre onde estava quem disparou e em que posição, e o que conta o vidro.',
    postures: ['De pé', 'Agachado ou de joelhos', 'Deitado no chão'],
    glassIn: 'disparou-se contra a janela de dentro',
    glassOut: 'disparou-se contra a janela de fora',
    glassFirst: 'primeiro o orifício {x}',
    hintRods: 'O risco sai do buraco para o lado de onde vinha a bala: a vareta vai por cima, com o botão na ponta.',
    hintPosture: 'Se os lasers passam altos, disparou de pé; a meia altura, agachado; quase rente ao chão, deitado.',
    hintGlass: 'Vê as duas faces do vidro: o lado com o buraco lascado é por onde a bala saiu. E o disparo cujas fissuras param veio depois.',
    rangeTitle: 'Distância de disparo',
    rangePrompt: 'A vítima tem um buraco de bala. Limpa a ferida e descobre a que distância estava a arma.',
    contact: 'Encostado (cano contra a pele)',
    near: '≈ {n} cm',
    distant: 'A mais de um metro',
    hintSoot: 'Quanto mais perto, mais juntos os pontinhos. Sem pontinhos nem fuligem, disparou-se de longe.',
    hintChart: 'Repara no círculo que os pontinhos formam: se o do teu disparo é mais largo do que o da ferida, aproxima a arma; se é mais estreito, afasta-a.',
    trajClue: (p, h, g) => `Trajetórias: a boca do cano estava a ${h} m do chão; o atirador disparou ${p.toLowerCase()}${g ? `; ${g}` : ''}.`,
    rangeClue: (l) => `Distância de disparo: ${l.toLowerCase()}.`,
  },
  it: {
    trajTitle: 'Traiettorie dei proiettili',
    trajPrompt: 'Ci sono fori di proiettile nelle pareti. Scopri dov’era chi ha sparato e in che posizione.',
    trajPromptGlass: 'Ci sono fori di proiettile nelle pareti e due nella finestra. Scopri dov’era chi ha sparato e in che posizione, e che cosa racconta il vetro.',
    postures: ['In piedi', 'Accovacciato o in ginocchio', 'Sdraiato a terra'],
    glassIn: 'alla finestra si è sparato da dentro',
    glassOut: 'alla finestra si è sparato da fuori',
    glassFirst: 'prima il foro {x}',
    hintRods: 'Il graffio parte dal foro verso il lato da cui veniva il proiettile: l’asta va sopra, con il pomello in punta.',
    hintPosture: 'Se i laser passano alti, ha sparato in piedi; a mezza altezza, accovacciato; quasi rasoterra, sdraiato.',
    hintGlass: 'Guarda le due facce del vetro: il lato con il foro scheggiato è quello da cui il proiettile è uscito. E lo sparo le cui crepe si fermano è venuto dopo.',
    rangeTitle: 'Distanza di sparo',
    rangePrompt: 'La vittima ha un foro di proiettile. Pulisci la ferita e scopri a che distanza era l’arma.',
    contact: 'A contatto (volata sulla pelle)',
    near: '≈ {n} cm',
    distant: 'A più di un metro',
    hintSoot: 'Più l’arma è vicina, più i puntini sono fitti. Senza puntini né fuliggine, si è sparato da lontano.',
    hintChart: 'Guarda il cerchio formato dai puntini: se quello del tuo sparo è più largo di quello della ferita, avvicina l’arma; se è più stretto, allontanala.',
    trajClue: (p, h, g) => `Traiettorie: la volata era a ${h} m da terra; ha sparato ${p.toLowerCase()}${g ? `; ${g}` : ''}.`,
    rangeClue: (l) => `Distanza di sparo: ${l.toLowerCase()}.`,
  },
  de: {
    trajTitle: 'Schussbahnen',
    trajPrompt: 'In den Wänden sind Einschusslöcher. Finde heraus, wo geschossen wurde und in welcher Haltung.',
    trajPromptGlass: 'In den Wänden sind Einschusslöcher und zwei im Fenster. Finde heraus, wo geschossen wurde und in welcher Haltung, und was das Glas verrät.',
    postures: ['Stehend', 'Gehockt oder kniend', 'Am Boden liegend'],
    glassIn: 'auf das Fenster wurde von innen geschossen',
    glassOut: 'auf das Fenster wurde von außen geschossen',
    glassFirst: 'zuerst Loch {x}',
    hintRods: 'Der Kratzer läuft vom Loch zu der Seite, von der die Kugel kam: Der Stab liegt darauf, mit dem Knopf an der Spitze.',
    hintPosture: 'Verlaufen die Laser hoch, wurde im Stehen geschossen; auf halber Höhe gehockt; fast am Boden liegend.',
    hintGlass: 'Sieh dir beide Seiten der Scheibe an: Wo das Loch zersplittert ist, trat die Kugel aus. Und der Schuss, dessen Risse enden, kam später.',
    rangeTitle: 'Schussentfernung',
    rangePrompt: 'Das Opfer hat ein Einschussloch. Reinige die Wunde und finde heraus, wie weit die Waffe entfernt war.',
    contact: 'Aufgesetzt (Mündung auf der Haut)',
    near: '≈ {n} cm',
    distant: 'Mehr als einen Meter',
    hintSoot: 'Je näher die Waffe, desto dichter die Körnchen. Ohne Körnchen und ohne Schmauch wurde von weit weg geschossen.',
    hintChart: 'Achte auf den Kreis aus Körnchen: Ist er bei deinem Schuss breiter als bei der Wunde, geh näher heran; ist er schmaler, geh weiter weg.',
    trajClue: (p, h, g) => `Schussbahnen: Die Mündung war ${h} m über dem Boden; der Schütze schoss ${p.toLowerCase()}${g ? `; ${g}` : ''}.`,
    rangeClue: (l) => `Schussentfernung: ${l.toLowerCase()}.`,
  },
};

const GUN_KEYS: (keyof Omit<BallisticsText, 'trajClue' | 'rangeClue' | 'postures'>)[] = [
  'trajTitle',
  'trajPrompt',
  'trajPromptGlass',
  'glassIn',
  'glassOut',
  'glassFirst',
  'hintRods',
  'hintPosture',
  'hintGlass',
  'rangeTitle',
  'rangePrompt',
  'contact',
  'distant',
  'hintSoot',
  'hintChart',
];
for (const lang of Object.keys(BALLISTICS_TEXT) as Lang[]) {
  if (lang === 'es') continue;
  const d: Dict = {};
  for (const k of GUN_KEYS) d[textHash(BALLISTICS_TEXT.es[k])] = BALLISTICS_TEXT[lang][k];
  BALLISTICS_TEXT.es.postures.forEach((p, i) => (d[textHash(p)] = BALLISTICS_TEXT[lang].postures[i]));
  registerShared(lang, d);
}

/** Tarea de trayectorias (criminalista) con los textos comunes. */
export function trajectoryTask(
  lang: Lang | BallisticsText,
  p: { id: string; room: DioramaSpec; gun: TrajectorySpec; title?: string; prompt?: string; requires?: string[]; reveals: string[]; icon?: string },
): TrajectoryTask {
  const T = typeof lang === 'string' ? BALLISTICS_TEXT[lang] : lang;
  const glass = !!p.gun.glass && p.room.kind === 'room';
  return {
    id: p.id,
    role: 'csi',
    kind: 'trajectory',
    icon: p.icon ?? '🔦',
    title: p.title ?? T.trajTitle,
    prompt: p.prompt ?? (glass ? T.trajPromptGlass : T.trajPrompt),
    room: p.room,
    gun: glass ? p.gun : { ...p.gun, glass: undefined },
    options: POSTURES.map((id, i) => ({ id, label: T.postures[i] })),
    ...(glass ? { glassText: { in: T.glassIn, out: T.glassOut, first: T.glassFirst } } : {}),
    answer: trajectoryAnswer(glass ? p.gun : { ...p.gun, glass: undefined }),
    hints: [T.hintRods, T.hintPosture, ...(glass ? [T.hintGlass] : [])],
    ...(p.requires ? { requires: p.requires } : {}),
    reveals: p.reveals,
  };
}

/** Etiqueta de una opción de distancia de disparo («contact», «d35», «distant»). */
export function rangeLabel(lang: Lang | BallisticsText, id: string) {
  const T = typeof lang === 'string' ? BALLISTICS_TEXT[lang] : lang;
  return id === 'contact' ? T.contact : id === 'distant' ? T.distant : T.near.replace('{n}', id.slice(1));
}

/** Tarea de distancia de disparo (forense) con los textos comunes. */
export function gunshotTask(
  lang: Lang | BallisticsText,
  p: { id: string; range: RangeSpec; title?: string; prompt?: string; caveat?: string; requires?: string[]; reveals: string[]; icon?: string },
): GunshotTask {
  const T = typeof lang === 'string' ? BALLISTICS_TEXT[lang] : lang;
  return {
    id: p.id,
    role: 'forensic',
    kind: 'gunshot',
    icon: p.icon ?? '🎯',
    title: p.title ?? T.rangeTitle,
    prompt: p.prompt ?? T.rangePrompt,
    range: p.range,
    options: rangeOptionIds(p.range).map((id) => ({ id, label: rangeLabel(lang, id) })),
    answer: rangeAnswer(p.range),
    hints: [T.hintSoot, T.hintChart],
    ...(p.caveat ? { caveat: p.caveat } : {}),
    ...(p.requires ? { requires: p.requires } : {}),
    reveals: p.reveals,
  };
}

// ---------------------------------------------------------------- Hora de la muerte (fase 19)

export interface DeathText {
  lang: Lang;
  title: string;
  prompt: string;
  /** Cómo estaba el cuerpo según la ropa y el aire (una frase por fila de la tabla de factores). */
  scenes: Record<CoverId, string>;
  hintFactor: string;
  hintCross: string;
  /** Pista que deja la tarea: la ventana de la muerte. */
  clue: (from: string, to: string) => string;
}

export const DEATH_TEXT: Record<Lang, DeathText> = {
  es: {
    lang: 'es',
    title: 'Hora de la muerte',
    prompt:
      'Calcula la hora de la muerte por dos caminos: lo que se ha enfriado el cuerpo y los signos del cadáver. Cruza los intervalos: donde se solapan todos está la hora de la muerte.',
    scenes: {
      'naked-draught': 'Está casi sin ropa, solo con ropa interior, junto a una ventana abierta: corre el aire.',
      'thin-draught': 'Lleva una camisa fina y un pantalón de verano (una o dos capas finas); la ventana estaba abierta y entraba corriente.',
      naked: 'Está sin ropa (iba a darse una ducha), sobre el suelo seco, con la puerta y la ventana cerradas: aire quieto.',
      thin: 'Lleva una camisa fina y un pantalón ligero (una o dos capas finas); puertas y ventanas cerradas: aire quieto.',
      street: 'Lleva ropa de calle: camisa, jersey fino y pantalón (dos o tres capas); aire quieto.',
      layers: 'Va bien abrigado: camiseta, camisa, chaleco y chaqueta (tres o cuatro capas); aire quieto.',
      coat: 'Lleva puesto el abrigo sobre la ropa de calle; aire quieto.',
    },
    hintFactor: 'La ropa guarda el calor y la corriente se lo lleva: lee cómo estaba el cuerpo, cuenta las capas y elige el dibujo. Después mueve las horas hasta que el termómetro marque lo medido.',
    hintCross: 'Cada signo da un intervalo en horas. La hora de la muerte está donde se solapan todos con el del enfriamiento; réstalos de la hora de las medidas.',
    clue: (from, to) => `Hora de la muerte (método compuesto): entre las ${from} y las ${to}.`,
  },
  en: {
    lang: 'en',
    title: 'Time of death',
    prompt:
      'Work out the time of death in two ways: how much the body has cooled, and the signs on it. Cross the intervals: the time of death is where they all overlap.',
    scenes: {
      'naked-draught': 'The body is almost unclothed, in underwear only, next to an open window: there is a draught.',
      'thin-draught': 'Wearing a thin shirt and summer trousers (one or two thin layers); the window was open and there was a draught.',
      naked: 'Unclothed (about to take a shower), on a dry floor, door and window shut: still air.',
      thin: 'Wearing a thin shirt and light trousers (one or two thin layers); doors and windows shut: still air.',
      street: 'Wearing everyday clothes: shirt, thin jumper and trousers (two or three layers); still air.',
      layers: 'Warmly dressed: vest, shirt, waistcoat and jacket (three or four layers); still air.',
      coat: 'Wearing an overcoat over everyday clothes; still air.',
    },
    hintFactor: 'Clothing keeps heat in and a draught takes it away: read how the body was found, count the layers and pick the drawing. Then move the hours until the thermometer reads what was measured.',
    hintCross: 'Each sign gives an interval in hours. The time of death is where they all overlap with the cooling’s; subtract them from the time of the measurements.',
    clue: (from, to) => `Time of death (compound method): between ${from} and ${to}.`,
  },
  fr: {
    lang: 'fr',
    title: 'Heure du décès',
    prompt:
      'Calculez l’heure du décès par deux chemins : le refroidissement du corps et les signes du cadavre. Croisez les intervalles : l’heure du décès est là où ils se recoupent tous.',
    scenes: {
      'naked-draught': 'Le corps est presque dévêtu, en sous-vêtements, près d’une fenêtre ouverte : il y a un courant d’air.',
      'thin-draught': 'Chemise fine et pantalon d’été (une ou deux couches fines) ; la fenêtre était ouverte, il y avait du courant.',
      naked: 'Dévêtu (il allait se doucher), sur un sol sec, porte et fenêtre fermées : air immobile.',
      thin: 'Chemise fine et pantalon léger (une ou deux couches fines) ; portes et fenêtres fermées : air immobile.',
      street: 'Tenue de ville : chemise, pull fin et pantalon (deux ou trois couches) ; air immobile.',
      layers: 'Chaudement vêtu : maillot, chemise, gilet et veste (trois ou quatre couches) ; air immobile.',
      coat: 'Il porte son manteau par-dessus sa tenue de ville ; air immobile.',
    },
    hintFactor: 'Les vêtements gardent la chaleur et le courant d’air l’emporte : lisez comment était le corps, comptez les couches et choisissez le dessin. Puis déplacez les heures jusqu’à ce que le thermomètre affiche la mesure.',
    hintCross: 'Chaque signe donne un intervalle en heures. L’heure du décès est là où tous se recoupent avec celui du refroidissement ; soustrayez-les de l’heure des mesures.',
    clue: (from, to) => `Heure du décès (méthode combinée) : entre ${from} et ${to}.`,
  },
  pt: {
    lang: 'pt',
    title: 'Hora da morte',
    prompt:
      'Calcula a hora da morte por dois caminhos: o que o corpo arrefeceu e os sinais do cadáver. Cruza os intervalos: a hora da morte está onde todos se sobrepõem.',
    scenes: {
      'naked-draught': 'O corpo está quase sem roupa, só em roupa interior, junto a uma janela aberta: há corrente de ar.',
      'thin-draught': 'Veste uma camisa fina e calças de verão (uma ou duas camadas finas); a janela estava aberta e entrava corrente.',
      naked: 'Está sem roupa (ia tomar duche), sobre o chão seco, com a porta e a janela fechadas: ar parado.',
      thin: 'Veste uma camisa fina e calças leves (uma ou duas camadas finas); portas e janelas fechadas: ar parado.',
      street: 'Veste roupa de rua: camisa, camisola fina e calças (duas ou três camadas); ar parado.',
      layers: 'Bem agasalhado: camisola interior, camisa, colete e casaco (três ou quatro camadas); ar parado.',
      coat: 'Tem vestido o sobretudo por cima da roupa de rua; ar parado.',
    },
    hintFactor: 'A roupa guarda o calor e a corrente leva-o: lê como estava o corpo, conta as camadas e escolhe o desenho. Depois move as horas até o termómetro marcar o valor medido.',
    hintCross: 'Cada sinal dá um intervalo em horas. A hora da morte está onde todos se sobrepõem com o do arrefecimento; subtrai-os da hora das medições.',
    clue: (from, to) => `Hora da morte (método composto): entre as ${from} e as ${to}.`,
  },
  it: {
    lang: 'it',
    title: 'Ora della morte',
    prompt:
      'Calcola l’ora della morte per due vie: quanto si è raffreddato il corpo e i segni del cadavere. Incrocia gli intervalli: l’ora della morte è dove si sovrappongono tutti.',
    scenes: {
      'naked-draught': 'Il corpo è quasi svestito, solo in biancheria, vicino a una finestra aperta: c’è corrente.',
      'thin-draught': 'Indossa una camicia leggera e pantaloni estivi (uno o due strati sottili); la finestra era aperta e c’era corrente.',
      naked: 'È svestito (stava per farsi una doccia), sul pavimento asciutto, porta e finestra chiuse: aria ferma.',
      thin: 'Indossa una camicia leggera e pantaloni leggeri (uno o due strati sottili); porte e finestre chiuse: aria ferma.',
      street: 'Abiti da tutti i giorni: camicia, maglione sottile e pantaloni (due o tre strati); aria ferma.',
      layers: 'Ben coperto: canottiera, camicia, gilet e giacca (tre o quattro strati); aria ferma.',
      coat: 'Indossa il cappotto sopra gli abiti da tutti i giorni; aria ferma.',
    },
    hintFactor: 'I vestiti trattengono il calore e la corrente lo porta via: leggi com’era il corpo, conta gli strati e scegli il disegno. Poi sposta le ore finché il termometro segna il valore misurato.',
    hintCross: 'Ogni segno dà un intervallo in ore. L’ora della morte è dove tutti si sovrappongono con quello del raffreddamento; sottraili dall’ora delle misure.',
    clue: (from, to) => `Ora del decesso (metodo composto): tra le ${from} e le ${to}.`,
  },
  de: {
    lang: 'de',
    title: 'Todeszeit',
    prompt:
      'Bestimme die Todeszeit auf zwei Wegen: wie weit der Körper abgekühlt ist und die Zeichen an der Leiche. Kreuze die Intervalle: Die Todeszeit liegt dort, wo sich alle überschneiden.',
    scenes: {
      'naked-draught': 'Die Leiche ist fast unbekleidet, nur in Unterwäsche, neben einem offenen Fenster: Es zieht.',
      'thin-draught': 'Trägt ein dünnes Hemd und eine Sommerhose (eine oder zwei dünne Lagen); das Fenster war offen, es zog.',
      naked: 'Unbekleidet (wollte duschen), auf trockenem Boden, Tür und Fenster zu: ruhende Luft.',
      thin: 'Trägt ein dünnes Hemd und eine leichte Hose (eine oder zwei dünne Lagen); Türen und Fenster zu: ruhende Luft.',
      street: 'Straßenkleidung: Hemd, dünner Pullover und Hose (zwei oder drei Lagen); ruhende Luft.',
      layers: 'Warm angezogen: Unterhemd, Hemd, Weste und Jackett (drei oder vier Lagen); ruhende Luft.',
      coat: 'Trägt den Mantel über der Straßenkleidung; ruhende Luft.',
    },
    hintFactor: 'Kleidung hält die Wärme, Zugluft nimmt sie mit: Lies, wie die Leiche lag, zähl die Schichten und wähl das Bild. Dann verschieb die Stunden, bis das Thermometer den Messwert anzeigt.',
    hintCross: 'Jedes Zeichen ergibt ein Intervall in Stunden. Die Todeszeit liegt dort, wo sich alle mit dem der Abkühlung überschneiden; zieh sie von der Uhrzeit der Messung ab.',
    clue: (from, to) => `Todeszeit (Kombinationsmethode): zwischen ${from} und ${to} Uhr.`,
  },
};

const DEATH_KEYS: (keyof Omit<DeathText, 'clue' | 'scenes'>)[] = ['title', 'prompt', 'hintFactor', 'hintCross'];
for (const lang of Object.keys(DEATH_TEXT) as Lang[]) {
  if (lang === 'es') continue;
  const d: Dict = {};
  for (const k of DEATH_KEYS) d[textHash(DEATH_TEXT.es[k])] = DEATH_TEXT[lang][k];
  for (const c of Object.keys(DEATH_TEXT.es.scenes) as CoverId[]) d[textHash(DEATH_TEXT.es.scenes[c])] = DEATH_TEXT[lang].scenes[c];
  registerShared(lang, d);
}

/** Hora del reloj en el formato de cada idioma (el mismo que los casos generados). */
export function clockText(lang: Lang, min: number): string {
  const m = ((Math.round(min) % 1440) + 1440) % 1440;
  const h = Math.floor(m / 60);
  const mm = String(m % 60).padStart(2, '0');
  return lang === 'fr' ? `${h} h ${mm}` : lang === 'pt' ? `${String(h).padStart(2, '0')}h${mm}` : `${String(h).padStart(2, '0')}:${mm}`;
}

/** Etiqueta de una ventana («17:15 – 19:15»). */
export const windowLabel = (lang: Lang, w: Pick<Window, 'from' | 'to'>) => `${clockText(lang, w.from)} – ${clockText(lang, w.to)}`;

/** Tarea de hora de la muerte (forense) con los textos comunes. `scene`: cómo estaba el cuerpo (si no, la frase de su fila). */
export function deathTask(
  lang: Lang | DeathText,
  p: { id: string; death: DeathTimeSpec; scene?: string; title?: string; prompt?: string; requires?: string[]; reveals: string[]; icon?: string },
): DeathTimeTask {
  const T = typeof lang === 'string' ? DEATH_TEXT[lang] : lang;
  return {
    id: p.id,
    role: 'forensic',
    kind: 'deathtime',
    icon: p.icon ?? '🌡️',
    title: p.title ?? T.title,
    prompt: p.prompt ?? T.prompt,
    death: p.death,
    scene: p.scene ?? T.scenes[p.death.cover],
    options: deathOptionWindows(p.death).map((w) => ({ id: windowId(w), label: windowLabel(T.lang, w) })),
    answer: deathAnswer(p.death),
    hints: [T.hintFactor, T.hintCross],
    ...(p.requires ? { requires: p.requires } : {}),
    reveals: p.reveals,
  };
}
