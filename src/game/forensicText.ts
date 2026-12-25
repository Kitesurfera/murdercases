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
    trajPrompt:
      'Hay orificios de bala en las paredes. Mete una varilla en cada uno, enciende los láseres hasta donde se cruzan y calcula a qué altura estaba la boca del cañón: así sabrás cómo disparó el tirador.',
    trajPromptGlass:
      'Hay orificios de bala en las paredes y dos en el cristal de la ventana. Sigue las trayectorias con varillas y láseres para saber cómo disparó el tirador, y lee el cristal: desde qué lado se disparó y qué orificio fue primero.',
    postures: ['De pie', 'Agachado o de rodillas', 'Tumbado en el suelo'],
    glassIn: 'a la ventana se disparó desde dentro',
    glassOut: 'a la ventana se disparó desde fuera',
    glassFirst: 'primero el orificio {x}',
    hintRods: 'En la planta, los láseres se cruzan donde estaba el tirador. Altura del cañón = altura del orificio + distancia × tan(ángulo vertical).',
    hintPosture: 'De pie, la boca del cañón suele quedar a 1,2–1,8 m del suelo; agachado o de rodillas, a 0,6–1,2 m; tumbado, por debajo de medio metro.',
    hintGlass: 'El cráter se abre en la cara por donde salió la bala. Una grieta que se para al llegar a otra es del disparo que vino después.',
    rangeTitle: 'Distancia de disparo',
    rangePrompt:
      'La víctima tiene un orificio de entrada de bala. Examina la piel de alrededor, mide el tatuaje de pólvora si lo hay y compáralo con los disparos de prueba: ¿a qué distancia estaba el arma?',
    contact: 'Apoyado (a cañón tocante)',
    near: '≈ {n} cm',
    distant: 'A más de un metro',
    hintSoot: 'El hollín solo llega a unos 20–30 cm y el tatuaje de pólvora, a unos 70–90 cm. Si no hay ninguno de los dos, se disparó de lejos.',
    hintChart: 'Busca entre qué dos disparos de prueba cae tu diámetro y reparte la diferencia en línea recta.',
    trajClue: (p, h, g) => `Trayectorias: la boca del cañón estaba a ${h} m del suelo; el tirador disparó ${p.toLowerCase()}${g ? `; ${g}` : ''}.`,
    rangeClue: (l) => `Distancia de disparo: ${l.toLowerCase()}.`,
  },
  en: {
    trajTitle: 'Bullet trajectories',
    trajPrompt:
      'There are bullet holes in the walls. Put a rod in each one, switch on the lasers to where they cross and work out how high the muzzle was: that tells you how the shooter fired.',
    trajPromptGlass:
      'There are bullet holes in the walls and two in the window glass. Follow the trajectories with rods and lasers to find how the shooter fired, and read the glass: which side it was shot from and which hole came first.',
    postures: ['Standing', 'Crouching or kneeling', 'Lying on the floor'],
    glassIn: 'the window was shot from inside',
    glassOut: 'the window was shot from outside',
    glassFirst: 'hole {x} first',
    hintRods: 'On the plan, the lasers cross where the shooter stood. Muzzle height = hole height + distance × tan(vertical angle).',
    hintPosture: 'Standing, the muzzle is usually 1.2–1.8 m above the floor; crouching or kneeling, 0.6–1.2 m; lying down, below half a metre.',
    hintGlass: 'The crater opens on the face where the bullet came out. A crack that stops when it meets another belongs to the later shot.',
    rangeTitle: 'Firing distance',
    rangePrompt:
      'The victim has a bullet entrance wound. Examine the skin around it, measure the powder tattooing if there is any and compare it with the test shots: how far away was the gun?',
    contact: 'Contact (muzzle against the skin)',
    near: '≈ {n} cm',
    distant: 'More than a metre away',
    hintSoot: 'Soot only reaches about 20–30 cm and powder tattooing about 70–90 cm. With neither, it was a distant shot.',
    hintChart: 'Find which two test shots your diameter falls between and share out the difference in a straight line.',
    trajClue: (p, h, g) => `Trajectories: the muzzle was ${h} m above the floor; the shooter fired ${p.toLowerCase()}${g ? `; ${g}` : ''}.`,
    rangeClue: (l) => `Firing distance: ${l.toLowerCase()}.`,
  },
  fr: {
    trajTitle: 'Trajectoires de balle',
    trajPrompt:
      'Il y a des impacts de balle dans les murs. Glissez une tige dans chacun, allumez les lasers jusqu’à leur croisement et calculez à quelle hauteur était la bouche du canon : vous saurez comment le tireur a tiré.',
    trajPromptGlass:
      'Il y a des impacts de balle dans les murs et deux dans la vitre de la fenêtre. Suivez les trajectoires avec les tiges et les lasers pour savoir comment le tireur a tiré, et lisez la vitre : de quel côté on a tiré et quel impact est le premier.',
    postures: ['Debout', 'Accroupi ou à genoux', 'Allongé au sol'],
    glassIn: 'on a tiré sur la fenêtre de l’intérieur',
    glassOut: 'on a tiré sur la fenêtre de l’extérieur',
    glassFirst: 'd’abord l’impact {x}',
    hintRods: 'Sur le plan, les lasers se croisent là où était le tireur. Hauteur du canon = hauteur de l’impact + distance × tan(angle vertical).',
    hintPosture: 'Debout, la bouche du canon est en général à 1,2–1,8 m du sol ; accroupi ou à genoux, à 0,6–1,2 m ; allongé, à moins d’un demi-mètre.',
    hintGlass: 'Le cratère s’ouvre sur la face par où la balle est sortie. Une fissure qui s’arrête en rencontrant une autre appartient au tir suivant.',
    rangeTitle: 'Distance de tir',
    rangePrompt:
      'La victime a un orifice d’entrée de balle. Examinez la peau autour, mesurez le tatouage de poudre s’il y en a et comparez-le aux tirs d’essai : à quelle distance était l’arme ?',
    contact: 'À bout touchant',
    near: '≈ {n} cm',
    distant: 'À plus d’un mètre',
    hintSoot: 'La suie ne va qu’à 20–30 cm environ et le tatouage de poudre à 70–90 cm. Sans l’un ni l’autre, le tir était lointain.',
    hintChart: 'Cherchez entre quels tirs d’essai tombe votre diamètre et répartissez l’écart en ligne droite.',
    trajClue: (p, h, g) => `Trajectoires : la bouche du canon était à ${h} m du sol ; le tireur a tiré ${p.toLowerCase()}${g ? ` ; ${g}` : ''}.`,
    rangeClue: (l) => `Distance de tir : ${l.toLowerCase()}.`,
  },
  pt: {
    trajTitle: 'Trajetórias de bala',
    trajPrompt:
      'Há orifícios de bala nas paredes. Mete uma vareta em cada um, acende os lasers até onde se cruzam e calcula a que altura estava a boca do cano: assim saberás como disparou o atirador.',
    trajPromptGlass:
      'Há orifícios de bala nas paredes e dois no vidro da janela. Segue as trajetórias com varetas e lasers para saber como disparou o atirador, e lê o vidro: de que lado se disparou e que orifício foi o primeiro.',
    postures: ['De pé', 'Agachado ou de joelhos', 'Deitado no chão'],
    glassIn: 'disparou-se contra a janela de dentro',
    glassOut: 'disparou-se contra a janela de fora',
    glassFirst: 'primeiro o orifício {x}',
    hintRods: 'Na planta, os lasers cruzam-se onde estava o atirador. Altura do cano = altura do orifício + distância × tan(ângulo vertical).',
    hintPosture: 'De pé, a boca do cano costuma ficar a 1,2–1,8 m do chão; agachado ou de joelhos, a 0,6–1,2 m; deitado, abaixo de meio metro.',
    hintGlass: 'A cratera abre-se na face por onde a bala saiu. Uma fissura que para ao chegar a outra é do disparo que veio depois.',
    rangeTitle: 'Distância de disparo',
    rangePrompt:
      'A vítima tem um orifício de entrada de bala. Examina a pele à volta, mede a tatuagem de pólvora se houver e compara-a com os disparos de teste: a que distância estava a arma?',
    contact: 'Encostado (cano contra a pele)',
    near: '≈ {n} cm',
    distant: 'A mais de um metro',
    hintSoot: 'A fuligem só chega a uns 20–30 cm e a tatuagem de pólvora a uns 70–90 cm. Sem nenhuma das duas, disparou-se de longe.',
    hintChart: 'Procura entre que dois disparos de teste cai o teu diâmetro e reparte a diferença em linha reta.',
    trajClue: (p, h, g) => `Trajetórias: a boca do cano estava a ${h} m do chão; o atirador disparou ${p.toLowerCase()}${g ? `; ${g}` : ''}.`,
    rangeClue: (l) => `Distância de disparo: ${l.toLowerCase()}.`,
  },
  it: {
    trajTitle: 'Traiettorie dei proiettili',
    trajPrompt:
      'Ci sono fori di proiettile nelle pareti. Infila un’asta in ognuno, accendi i laser fino a dove si incrociano e calcola a che altezza era la volata: così saprai come ha sparato.',
    trajPromptGlass:
      'Ci sono fori di proiettile nelle pareti e due nel vetro della finestra. Segui le traiettorie con aste e laser per sapere come ha sparato, e leggi il vetro: da che parte si è sparato e quale foro è venuto prima.',
    postures: ['In piedi', 'Accovacciato o in ginocchio', 'Sdraiato a terra'],
    glassIn: 'alla finestra si è sparato da dentro',
    glassOut: 'alla finestra si è sparato da fuori',
    glassFirst: 'prima il foro {x}',
    hintRods: 'Nella pianta, i laser si incrociano dove si trovava chi ha sparato. Altezza della volata = altezza del foro + distanza × tan(angolo verticale).',
    hintPosture: 'In piedi, la volata di solito è a 1,2–1,8 m da terra; accovacciati o in ginocchio, a 0,6–1,2 m; sdraiati, sotto il mezzo metro.',
    hintGlass: 'Il cratere si apre sulla faccia da cui il proiettile è uscito. Una crepa che si ferma quando ne incontra un’altra è del colpo venuto dopo.',
    rangeTitle: 'Distanza di sparo',
    rangePrompt:
      'La vittima ha un foro d’ingresso di proiettile. Esamina la pelle intorno, misura il tatuaggio da polvere se c’è e confrontalo con i colpi di prova: a che distanza era l’arma?',
    contact: 'A contatto (volata sulla pelle)',
    near: '≈ {n} cm',
    distant: 'A più di un metro',
    hintSoot: 'La fuliggine arriva solo a 20–30 cm circa e il tatuaggio da polvere a 70–90 cm. Senza nessuno dei due, si è sparato da lontano.',
    hintChart: 'Cerca tra quali due colpi di prova cade il tuo diametro e ripartisci la differenza in linea retta.',
    trajClue: (p, h, g) => `Traiettorie: la volata era a ${h} m da terra; ha sparato ${p.toLowerCase()}${g ? `; ${g}` : ''}.`,
    rangeClue: (l) => `Distanza di sparo: ${l.toLowerCase()}.`,
  },
  de: {
    trajTitle: 'Schussbahnen',
    trajPrompt:
      'In den Wänden sind Einschusslöcher. Steck in jedes einen Stab, schalte die Laser bis zu ihrem Kreuzungspunkt ein und berechne, wie hoch die Mündung war: So erfährst du, wie der Schütze geschossen hat.',
    trajPromptGlass:
      'In den Wänden sind Einschusslöcher und zwei in der Fensterscheibe. Verfolge die Schussbahnen mit Stäben und Lasern, um zu erfahren, wie der Schütze geschossen hat, und lies die Scheibe: von welcher Seite geschossen wurde und welches Loch zuerst entstand.',
    postures: ['Stehend', 'Gehockt oder kniend', 'Am Boden liegend'],
    glassIn: 'auf das Fenster wurde von innen geschossen',
    glassOut: 'auf das Fenster wurde von außen geschossen',
    glassFirst: 'zuerst Loch {x}',
    hintRods: 'Im Grundriss kreuzen sich die Laser dort, wo der Schütze stand. Höhe der Mündung = Höhe des Lochs + Abstand × tan(Höhenwinkel).',
    hintPosture: 'Stehend ist die Mündung meist 1,2–1,8 m über dem Boden, gehockt oder kniend 0,6–1,2 m, liegend unter einem halben Meter.',
    hintGlass: 'Der Krater öffnet sich auf der Seite, auf der die Kugel austrat. Ein Riss, der an einem anderen endet, gehört zum späteren Schuss.',
    rangeTitle: 'Schussentfernung',
    rangePrompt:
      'Das Opfer hat einen Einschuss. Untersuche die Haut darum herum, miss die Pulvereinsprengungen, falls es welche gibt, und vergleiche sie mit den Vergleichsschüssen: Wie weit war die Waffe entfernt?',
    contact: 'Aufgesetzt (Mündung auf der Haut)',
    near: '≈ {n} cm',
    distant: 'Mehr als einen Meter',
    hintSoot: 'Schmauch reicht nur etwa 20–30 cm weit, Pulvereinsprengungen etwa 70–90 cm. Ohne beides war es ein Fernschuss.',
    hintChart: 'Suche, zwischen welchen beiden Vergleichsschüssen dein Durchmesser liegt, und verteile den Unterschied geradlinig.',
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
