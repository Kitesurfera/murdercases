// Textos de la puerta precintada y del paseo por la escena (fase 59) en los seis idiomas.
import type { Lang } from '../game/types';
import type { Shout } from '../game/walk';

export interface WalkText {
  door: { torch: string; enter: string; wait: string; opened: string; loading: string };
  go: string;
  goHint: string;
  flat: string;
  back3d: string;
  examine: string;
  uvThis: string;
  leave: string;
  turnIt: string;
  lookAt: string;
  move: string;
  look: string;
  keys: string;
  torch: string;
  uv: string;
  light: string;
  close: string;
  loading: string;
  failed: string;
  done: string;
  live: string;
  tv: { cam: string; seen: string; found: string };
  banner: string;
  shout: string;
  shouts: Record<Shout, string>;
  says: string;
  arrow: { left: string; right: string; here: string };
}

export const WALK: Record<Lang, WalkText> = {
  es: {
    door: { torch: 'Mueve el dedo por la puerta: la linterna lo sigue', enter: 'Entrar en la escena', wait: 'La puerta está abierta: ya se puede entrar a buscar las pruebas.', opened: 'Precinto cortado', loading: 'Llegando a la puerta…' },
    go: 'Entrar en la escena',
    goHint: 'Camina a oscuras con la linterna, coge lo que encuentres y míralo de cerca.',
    flat: 'Buscar en el dibujo',
    back3d: 'Entrar en la escena en 3D',
    examine: 'Examinar',
    uvThis: 'Algo brilla con la luz ultravioleta',
    leave: 'Marcar y seguir',
    turnIt: 'Desliza para girarla',
    lookAt: 'De cerca',
    move: 'Andar',
    look: 'Desliza para mirar',
    keys: 'WASD para andar · arrastra para mirar · E para examinar',
    torch: 'Linterna',
    uv: 'Luz ultravioleta',
    light: 'Luz de la sala',
    close: 'Salir de la escena',
    loading: 'Entrando en la escena…',
    failed: 'Este móvil no puede con el 3D: busca en el dibujo.',
    done: 'Escena registrada: ya están todas las pruebas.',
    live: 'En directo en la tele',
    tv: { cam: 'CÁMARA DE PECHO', seen: 'PRUEBAS {n}/{m}', found: 'Prueba {n}' },
    banner: '{name} está dentro de la escena',
    shout: 'Avisar',
    shouts: { left: '¡A la izquierda!', right: '¡A la derecha!', down: '¡Mira al suelo!', stop: '¡Ahí, para!' },
    says: '{name}: {text}',
    arrow: { left: 'Queda algo a la izquierda', right: 'Queda algo a la derecha', here: 'Está justo delante' },
  },
  en: {
    door: { torch: 'Move your finger over the door: the torch follows it', enter: 'Enter the scene', wait: 'The door is open: the CSI can go in and look for evidence.', opened: 'Seal cut', loading: 'Getting to the door…' },
    go: 'Enter the scene',
    goHint: 'Walk in the dark with your torch, pick up what you find and look at it closely.',
    flat: 'Search the drawing',
    back3d: 'Enter the scene in 3D',
    examine: 'Examine',
    uvThis: 'Something glows under ultraviolet light',
    leave: 'Mark it and go on',
    turnIt: 'Swipe to turn it',
    lookAt: 'Up close',
    move: 'Walk',
    look: 'Swipe to look around',
    keys: 'WASD to walk · drag to look · E to examine',
    torch: 'Torch',
    uv: 'Ultraviolet light',
    light: 'Room light',
    close: 'Leave the scene',
    loading: 'Entering the scene…',
    failed: 'This phone can’t handle 3D: search the drawing instead.',
    done: 'Scene searched: you have all the evidence.',
    live: 'Live on the TV',
    tv: { cam: 'BODY CAMERA', seen: 'EVIDENCE {n}/{m}', found: 'Exhibit {n}' },
    banner: '{name} is inside the scene',
    shout: 'Call out',
    shouts: { left: 'To the left!', right: 'To the right!', down: 'Look at the floor!', stop: 'There, stop!' },
    says: '{name}: {text}',
    arrow: { left: 'There’s something to the left', right: 'There’s something to the right', here: 'It’s right in front of you' },
  },
  fr: {
    door: { torch: 'Passe le doigt sur la porte : la lampe le suit', enter: 'Entrer sur la scène', wait: 'La porte est ouverte : la police scientifique peut entrer chercher les indices.', opened: 'Scellé coupé', loading: 'On arrive à la porte…' },
    go: 'Entrer sur la scène',
    goHint: 'Avance dans le noir avec ta lampe, ramasse ce que tu trouves et regarde-le de près.',
    flat: 'Chercher sur le dessin',
    back3d: 'Entrer sur la scène en 3D',
    examine: 'Examiner',
    uvThis: 'Quelque chose brille sous la lumière ultraviolette',
    leave: 'Marquer et continuer',
    turnIt: 'Fais glisser pour la tourner',
    lookAt: 'De près',
    move: 'Marcher',
    look: 'Fais glisser pour regarder',
    keys: 'WASD pour marcher · fais glisser pour regarder · E pour examiner',
    torch: 'Lampe torche',
    uv: 'Lumière ultraviolette',
    light: 'Lumière de la pièce',
    close: 'Quitter la scène',
    loading: 'Entrée sur la scène…',
    failed: 'Ce téléphone ne gère pas la 3D : cherche sur le dessin.',
    done: 'Scène fouillée : vous avez tous les indices.',
    live: 'En direct à la télé',
    tv: { cam: 'CAMÉRA-PIÉTON', seen: 'INDICES {n}/{m}', found: 'Indice {n}' },
    banner: '{name} est sur la scène',
    shout: 'Prévenir',
    shouts: { left: 'À gauche !', right: 'À droite !', down: 'Regarde par terre !', stop: 'Là, stop !' },
    says: '{name} : {text}',
    arrow: { left: 'Il reste quelque chose à gauche', right: 'Il reste quelque chose à droite', here: 'C’est juste devant' },
  },
  pt: {
    door: { torch: 'Passa o dedo pela porta: a lanterna segue-o', enter: 'Entrar na cena', wait: 'A porta está aberta: a perícia já pode entrar à procura das provas.', opened: 'Selo cortado', loading: 'A chegar à porta…' },
    go: 'Entrar na cena',
    goHint: 'Anda às escuras com a lanterna, apanha o que encontrares e vê de perto.',
    flat: 'Procurar no desenho',
    back3d: 'Entrar na cena em 3D',
    examine: 'Examinar',
    uvThis: 'Algo brilha com a luz ultravioleta',
    leave: 'Marcar e seguir',
    turnIt: 'Desliza para a rodar',
    lookAt: 'De perto',
    move: 'Andar',
    look: 'Desliza para olhar',
    keys: 'WASD para andar · arrasta para olhar · E para examinar',
    torch: 'Lanterna',
    uv: 'Luz ultravioleta',
    light: 'Luz da sala',
    close: 'Sair da cena',
    loading: 'A entrar na cena…',
    failed: 'Este telemóvel não consegue com o 3D: procura no desenho.',
    done: 'Cena revistada: já têm todas as provas.',
    live: 'Em direto na TV',
    tv: { cam: 'CÂMARA CORPORAL', seen: 'PROVAS {n}/{m}', found: 'Prova {n}' },
    banner: '{name} está dentro da cena',
    shout: 'Avisar',
    shouts: { left: 'À esquerda!', right: 'À direita!', down: 'Olha para o chão!', stop: 'Aí, para!' },
    says: '{name}: {text}',
    arrow: { left: 'Falta algo à esquerda', right: 'Falta algo à direita', here: 'Está mesmo à frente' },
  },
  it: {
    door: { torch: 'Passa il dito sulla porta: la torcia lo segue', enter: 'Entra nella scena', wait: 'La porta è aperta: la scientifica può entrare a cercare le prove.', opened: 'Sigillo tagliato', loading: 'Arrivo alla porta…' },
    go: 'Entra nella scena',
    goHint: 'Cammina al buio con la torcia, raccogli quello che trovi e guardalo da vicino.',
    flat: 'Cerca nel disegno',
    back3d: 'Entra nella scena in 3D',
    examine: 'Esamina',
    uvThis: 'Qualcosa brilla con la luce ultravioletta',
    leave: 'Segna e continua',
    turnIt: 'Scorri per girarla',
    lookAt: 'Da vicino',
    move: 'Cammina',
    look: 'Scorri per guardare',
    keys: 'WASD per camminare · trascina per guardare · E per esaminare',
    torch: 'Torcia',
    uv: 'Luce ultravioletta',
    light: 'Luce della stanza',
    close: 'Esci dalla scena',
    loading: 'Ingresso nella scena…',
    failed: 'Questo telefono non regge il 3D: cerca nel disegno.',
    done: 'Scena perquisita: avete tutte le prove.',
    live: 'In diretta sulla TV',
    tv: { cam: 'BODYCAM', seen: 'PROVE {n}/{m}', found: 'Prova {n}' },
    banner: '{name} è dentro la scena',
    shout: 'Avvisa',
    shouts: { left: 'A sinistra!', right: 'A destra!', down: 'Guarda a terra!', stop: 'Ecco, lì!' },
    says: '{name}: {text}',
    arrow: { left: 'C’è ancora qualcosa a sinistra', right: 'C’è ancora qualcosa a destra', here: 'È proprio davanti' },
  },
  de: {
    door: { torch: 'Fahr mit dem Finger über die Tür: Die Lampe folgt dir', enter: 'Tatort betreten', wait: 'Die Tür ist offen: Die Spurensicherung kann jetzt hinein und Beweise suchen.', opened: 'Siegel geöffnet', loading: 'Auf dem Weg zur Tür…' },
    go: 'Tatort betreten',
    goHint: 'Geh im Dunkeln mit der Taschenlampe umher, heb auf, was du findest, und sieh es dir genau an.',
    flat: 'In der Zeichnung suchen',
    back3d: 'Tatort in 3D betreten',
    examine: 'Untersuchen',
    uvThis: 'Im UV-Licht leuchtet etwas',
    leave: 'Markieren und weiter',
    turnIt: 'Wischen zum Drehen',
    lookAt: 'Aus der Nähe',
    move: 'Gehen',
    look: 'Wischen zum Umsehen',
    keys: 'WASD zum Gehen · Ziehen zum Umsehen · E zum Untersuchen',
    torch: 'Taschenlampe',
    uv: 'UV-Licht',
    light: 'Raumlicht',
    close: 'Tatort verlassen',
    loading: 'Tatort wird betreten…',
    failed: 'Dieses Handy schafft kein 3D: Such in der Zeichnung.',
    done: 'Tatort durchsucht: Ihr habt alle Beweise.',
    live: 'Live auf dem Fernseher',
    tv: { cam: 'BODYCAM', seen: 'BEWEISE {n}/{m}', found: 'Beweis {n}' },
    banner: '{name} ist am Tatort',
    shout: 'Zurufen',
    shouts: { left: 'Nach links!', right: 'Nach rechts!', down: 'Schau auf den Boden!', stop: 'Da, stopp!' },
    says: '{name}: {text}',
    arrow: { left: 'Links ist noch etwas', right: 'Rechts ist noch etwas', here: 'Direkt vor dir' },
  },
};
