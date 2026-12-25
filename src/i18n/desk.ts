// Textos de la mesa de trabajo (fase 60): rotulador, orden, hilos, sellos y «¿A quién afecta?», en los seis idiomas.
import type { Lang } from '../game/types';

export interface DeskText {
  /** Rotulador */
  mark1: string;
  mark2: string;
  oneMore: string;
  nope: string[];
  narrowed: string;
  underline: string;
  /** Ordenar y emparejar */
  swap: string;
  link: string;
  thenWho: string;
  off1: string;
  offN: string;
  offMany: string;
  fixed: string;
  /** Sellos de una deducción */
  yes: string;
  no: string;
  /** ¿A quién afecta? */
  who: string;
  linked: string;
  /** Interrogatorio y careo: el tono de cada pregunta, la réplica a una prueba que no viene a cuento y el sello. */
  soft: string;
  firm: string;
  hard: string;
  soWhat: string;
  caught: string;
}

export const DESK: Record<Lang, DeskText> = {
  es: {
    mark1: 'Subraya el dato que importa para el caso.',
    mark2: 'Subraya los dos datos que más importan para el caso.',
    oneMore: 'Eso es. Falta otro.',
    nope: ['Eso no cambia el caso. Sigue buscando.', 'Cierto, pero no lleva a ninguna parte.', 'No es eso. ¿Qué no sabíamos todavía?'],
    narrowed: 'He tachado lo que seguro que no es.',
    underline: 'Subrayar',
    swap: 'Toca dos para cambiarlos de sitio.',
    link: 'Toca uno de la izquierda…',
    thenWho: '…y ahora, con quién va.',
    off1: 'Casi: hay uno que no encaja.',
    offN: 'Hay {n} que no encajan.',
    offMany: 'Hay más de dos que no encajan.',
    fixed: 'He clavado los que están bien.',
    yes: 'Confirmado',
    no: 'Descartado',
    who: '¿A quién afecta?',
    linked: 'Unida a {name}',
    soft: 'Suave',
    firm: 'Directa',
    hard: 'Dura',
    soWhat: '¿Y eso qué tiene que ver conmigo?',
    caught: '¡Contradicción!',
  },
  en: {
    mark1: 'Highlight the one thing that matters to the case.',
    mark2: 'Highlight the two things that matter most to the case.',
    oneMore: 'That’s it. One more.',
    nope: ['That doesn’t change the case. Keep looking.', 'True, but it leads nowhere.', 'Not that. What didn’t we know yet?'],
    narrowed: 'I’ve crossed out what it can’t be.',
    underline: 'Highlight',
    swap: 'Tap two to swap them.',
    link: 'Tap one on the left…',
    thenWho: '…and now, who it goes with.',
    off1: 'So close: one doesn’t fit.',
    offN: '{n} don’t fit.',
    offMany: 'More than two don’t fit.',
    fixed: 'I’ve pinned down the right ones.',
    yes: 'Confirmed',
    no: 'Ruled out',
    who: 'Who does this point to?',
    linked: 'Linked to {name}',
    soft: 'Gentle',
    firm: 'Direct',
    hard: 'Harsh',
    soWhat: 'And what does that have to do with me?',
    caught: 'Contradiction!',
  },
  fr: {
    mark1: 'Surligne la seule donnée qui compte pour l’affaire.',
    mark2: 'Surligne les deux données qui comptent le plus pour l’affaire.',
    oneMore: 'C’est ça. Encore une.',
    nope: ['Ça ne change rien à l’affaire. Cherche encore.', 'Exact, mais ça ne mène nulle part.', 'Ce n’est pas ça. Que ne savait-on pas encore ?'],
    narrowed: 'J’ai barré ce que ça ne peut pas être.',
    underline: 'Surligner',
    swap: 'Touches-en deux pour les échanger.',
    link: 'Touche un élément à gauche…',
    thenWho: '…puis avec qui il va.',
    off1: 'Presque : il y en a un qui ne colle pas.',
    offN: 'Il y en a {n} qui ne collent pas.',
    offMany: 'Il y en a plus de deux qui ne collent pas.',
    fixed: 'J’ai épinglé ceux qui sont justes.',
    yes: 'Confirmé',
    no: 'Écarté',
    who: 'Qui est concerné ?',
    linked: 'Reliée à {name}',
    soft: 'Douce',
    firm: 'Directe',
    hard: 'Dure',
    soWhat: 'Et en quoi ça me concerne ?',
    caught: 'Contradiction !',
  },
  pt: {
    mark1: 'Sublinha o dado que importa para o caso.',
    mark2: 'Sublinha os dois dados que mais importam para o caso.',
    oneMore: 'É isso. Falta outro.',
    nope: ['Isso não muda o caso. Continua a procurar.', 'É verdade, mas não leva a lado nenhum.', 'Não é isso. O que é que ainda não sabíamos?'],
    narrowed: 'Risquei o que não pode ser.',
    underline: 'Sublinhar',
    swap: 'Toca em dois para os trocar de lugar.',
    link: 'Toca num da esquerda…',
    thenWho: '…e agora, com quem vai.',
    off1: 'Quase: há um que não encaixa.',
    offN: 'Há {n} que não encaixam.',
    offMany: 'Há mais de dois que não encaixam.',
    fixed: 'Fixei os que estão certos.',
    yes: 'Confirmado',
    no: 'Descartado',
    who: 'A quem diz respeito?',
    linked: 'Ligada a {name}',
    soft: 'Suave',
    firm: 'Direta',
    hard: 'Dura',
    soWhat: 'E o que é que isso tem a ver comigo?',
    caught: 'Contradição!',
  },
  it: {
    mark1: 'Evidenzia il dato che conta per il caso.',
    mark2: 'Evidenzia i due dati che contano di più per il caso.',
    oneMore: 'Esatto. Ne manca un altro.',
    nope: ['Questo non cambia il caso. Continua a cercare.', 'Vero, ma non porta da nessuna parte.', 'Non è questo. Che cosa non sapevamo ancora?'],
    narrowed: 'Ho cancellato quello che di sicuro non è.',
    underline: 'Evidenzia',
    swap: 'Toccane due per scambiarli.',
    link: 'Tocca una voce a sinistra…',
    thenWho: '…e ora, con chi va.',
    off1: 'Quasi: ce n’è uno che non torna.',
    offN: 'Ce ne sono {n} che non tornano.',
    offMany: 'Ce ne sono più di due che non tornano.',
    fixed: 'Ho fissato quelli giusti.',
    yes: 'Confermato',
    no: 'Escluso',
    who: 'Chi riguarda?',
    linked: 'Collegata a {name}',
    soft: 'Gentile',
    firm: 'Diretta',
    hard: 'Dura',
    soWhat: 'E questo cosa c’entra con me?',
    caught: 'Contraddizione!',
  },
  de: {
    mark1: 'Markiere die Angabe, die für den Fall zählt.',
    mark2: 'Markiere die zwei Angaben, die für den Fall am meisten zählen.',
    oneMore: 'Genau. Noch eine.',
    nope: ['Das ändert nichts am Fall. Such weiter.', 'Stimmt, führt aber nirgendwohin.', 'Das ist es nicht. Was wussten wir noch nicht?'],
    narrowed: 'Ich habe durchgestrichen, was es nicht sein kann.',
    underline: 'Markieren',
    swap: 'Tippe zwei an, um sie zu tauschen.',
    link: 'Tippe links etwas an …',
    thenWho: '… und jetzt, zu wem es gehört.',
    off1: 'Fast: Eins passt nicht.',
    offN: '{n} passen nicht.',
    offMany: 'Mehr als zwei passen nicht.',
    fixed: 'Die richtigen habe ich festgepinnt.',
    yes: 'Bestätigt',
    no: 'Ausgeschlossen',
    who: 'Wen betrifft das?',
    linked: 'Verbunden mit {name}',
    soft: 'Sanft',
    firm: 'Direkt',
    hard: 'Hart',
    soWhat: 'Und was hat das mit mir zu tun?',
    caught: 'Widerspruch!',
  },
};
