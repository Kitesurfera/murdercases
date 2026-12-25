// Fase 87: la orden de registro y la casa, en los móviles y en la tele (lo que hay dentro, en game/homeText.ts).
import type { HomeSpot, Weak } from '../game/home';
import type { Lang } from '../game/types';

export interface HomeUi {
  /** La tarjeta para pedirla. */
  offer: string;
  offerText: string;
  ask: string;
  who: string;
  /** {n} de 2. */
  which: string;
  rule: string;
  send: string;
  sending: string;
  court: string;
  order: string;
  /** Delante del nombre, en el papel. */
  homeOf: string;
  grounds: string;
  signed: string;
  denied: string;
  /** Lo que contesta el juez; {c}: la pista, {x}: la persona. */
  why: Record<Weak, string>;
  tryAgain: string;
  granted: string;
  tvGranted: string;
  radioYes: string;
  radioNo: string;
  go: string;
  goHint: string;
  again: string;
  flat: string;
  back3d: string;
  flatHint: string;
  loading: string;
  failed: string;
  close: string;
  /** El botón según lo que se tiene delante. */
  open: Record<HomeSpot, string>;
  places: Record<HomeSpot, string>;
  leave: string;
  keep: string;
  done: string;
  looked: string;
  look: string;
  keys: string;
  cam: string;
  banner: string;
}

const o = ([coat, shelf, desk, sideboard, bed, wardrobe]: [string, string, string, string, string, string]): Record<HomeSpot, string> => ({ coat, shelf, desk, sideboard, bed, wardrobe });

export const HOME_UI: Record<Lang, HomeUi> = {
  es: {
    offer: 'Orden de registro',
    offerText: 'Con dos pistas contra la misma persona, el juez os deja entrar en su casa. Solo hay una orden por caso.',
    ask: 'Pedir la orden',
    who: '¿En casa de quién?',
    which: 'Las dos pistas ({n}/2)',
    rule: 'Las dos tienen que señalar a esa persona o hablar de ella. Si el juez no firma, cuenta como un error.',
    send: 'Enviar al juez',
    sending: 'El juez la está leyendo…',
    court: 'Juzgado de guardia',
    order: 'Orden de entrada y registro',
    homeOf: 'Domicilio de',
    grounds: 'Indicios',
    signed: 'Autorizado',
    denied: 'Denegado',
    why: { off: '«{c}» no señala a {x}.', clears: '«{c}» deja libre a {x}. No voy a firmar esto.' },
    tryAgain: 'Buscar otras pistas',
    granted: 'El juez ha firmado: ya se puede registrar la casa de {x}.',
    tvGranted: '{name} lleva la linterna',
    radioYes: 'El juez firma el registro en casa de {x}',
    radioNo: 'El juez no firma el registro en casa de {x}',
    go: 'Entrar en la casa',
    goHint: 'No hay nadie. Recorre las habitaciones con la linterna y abre lo que encuentres.',
    again: 'Volver a la casa',
    flat: 'Buscar sin 3D',
    back3d: 'Entrar en la casa en 3D',
    flatHint: '¿Dónde miras?',
    loading: 'Abriendo la puerta…',
    failed: 'Este móvil no puede con el 3D: busca en la lista.',
    close: 'Salir de la casa',
    open: o(['Mirar en el abrigo', 'Mirar la librería', 'Abrir el cajón', 'Abrir el aparador', 'Mirar debajo', 'Abrir el armario']),
    places: o(['Abrigo de la entrada', 'Librería', 'Escritorio', 'Aparador', 'Debajo de la cama', 'Armario']),
    leave: 'Dejarlo y seguir',
    keep: 'Llevarlo como prueba',
    done: 'Aquí está',
    looked: 'Sitios mirados: {n}/{m}',
    look: 'Desliza para mirar',
    keys: 'WASD para andar · arrastra para mirar · E para abrir',
    cam: 'REGISTRO · CASA DE {x}',
    banner: '{name} está registrando la casa',
  },
  en: {
    offer: 'Search warrant',
    offerText: 'With two clues against the same person, the judge lets you into their home. There is only one warrant per case.',
    ask: 'Ask for the warrant',
    who: 'Whose home?',
    which: 'The two clues ({n}/2)',
    rule: 'Both must point to that person or be about them. If the judge won’t sign, it counts as a mistake.',
    send: 'Send to the judge',
    sending: 'The judge is reading it…',
    court: 'Duty court',
    order: 'Search warrant',
    homeOf: 'Home of',
    grounds: 'Grounds',
    signed: 'Granted',
    denied: 'Denied',
    why: { off: '“{c}” doesn’t point to {x}.', clears: '“{c}” clears {x}. I’m not signing this.' },
    tryAgain: 'Choose other clues',
    granted: 'The judge has signed: {x}’s home can be searched now.',
    tvGranted: '{name} has the torch',
    radioYes: 'The judge signs the search of {x}’s home',
    radioNo: 'The judge won’t sign the search of {x}’s home',
    go: 'Go into the house',
    goHint: 'Nobody’s home. Go through the rooms with your torch and open whatever you find.',
    again: 'Back to the house',
    flat: 'Search without 3D',
    back3d: 'Go into the house in 3D',
    flatHint: 'Where do you look?',
    loading: 'Opening the door…',
    failed: 'This phone can’t handle 3D: search the list instead.',
    close: 'Leave the house',
    open: o(['Search the coat', 'Search the bookcase', 'Open the drawer', 'Open the sideboard', 'Look underneath', 'Open the wardrobe']),
    places: o(['Coat in the hall', 'Bookcase', 'Desk', 'Sideboard', 'Under the bed', 'Wardrobe']),
    leave: 'Leave it and go on',
    keep: 'Take it as evidence',
    done: 'Here it is',
    looked: 'Places searched: {n}/{m}',
    look: 'Swipe to look around',
    keys: 'WASD to walk · drag to look · E to open',
    cam: 'SEARCH · {x}’S HOME',
    banner: '{name} is searching the house',
  },
  fr: {
    offer: 'Mandat de perquisition',
    offerText: 'Avec deux indices contre la même personne, le juge vous laisse entrer chez elle. Il n’y a qu’un mandat par affaire.',
    ask: 'Demander le mandat',
    who: 'Chez qui ?',
    which: 'Les deux indices ({n}/2)',
    rule: 'Les deux doivent désigner cette personne ou parler d’elle. Si le juge ne signe pas, cela compte comme une erreur.',
    send: 'Envoyer au juge',
    sending: 'Le juge est en train de lire…',
    court: 'Tribunal de permanence',
    order: 'Mandat de perquisition',
    homeOf: 'Domicile de',
    grounds: 'Indices',
    signed: 'Accordé',
    denied: 'Refusé',
    why: { off: '« {c} » ne désigne pas {x}.', clears: '« {c} » innocente {x}. Je ne signe pas ça.' },
    tryAgain: 'Choisir d’autres indices',
    granted: 'Le juge a signé : on peut fouiller chez {x}.',
    tvGranted: '{name} tient la lampe',
    radioYes: 'Le juge signe la perquisition chez {x}',
    radioNo: 'Le juge refuse la perquisition chez {x}',
    go: 'Entrer dans la maison',
    goHint: 'Il n’y a personne. Parcours les pièces avec la lampe et ouvre ce que tu trouves.',
    again: 'Retourner dans la maison',
    flat: 'Chercher sans 3D',
    back3d: 'Entrer dans la maison en 3D',
    flatHint: 'Où regardes-tu ?',
    loading: 'On ouvre la porte…',
    failed: 'Ce téléphone ne supporte pas la 3D : cherche dans la liste.',
    close: 'Sortir de la maison',
    open: o(['Fouiller le manteau', 'Fouiller la bibliothèque', 'Ouvrir le tiroir', 'Ouvrir le buffet', 'Regarder dessous', 'Ouvrir l’armoire']),
    places: o(['Manteau de l’entrée', 'Bibliothèque', 'Bureau', 'Buffet', 'Sous le lit', 'Armoire']),
    leave: 'Laisser et continuer',
    keep: 'L’emporter comme preuve',
    done: 'Le voilà',
    looked: 'Endroits fouillés : {n}/{m}',
    look: 'Glisse pour regarder',
    keys: 'WASD pour marcher · glisse pour regarder · E pour ouvrir',
    cam: 'PERQUISITION · CHEZ {x}',
    banner: '{name} fouille la maison',
  },
  pt: {
    offer: 'Mandado de busca',
    offerText: 'Com duas pistas contra a mesma pessoa, o juiz deixa-vos entrar em casa dela. Só há um mandado por caso.',
    ask: 'Pedir o mandado',
    who: 'Em casa de quem?',
    which: 'As duas pistas ({n}/2)',
    rule: 'As duas têm de apontar para essa pessoa ou falar dela. Se o juiz não assinar, conta como um erro.',
    send: 'Enviar ao juiz',
    sending: 'O juiz está a ler…',
    court: 'Tribunal de turno',
    order: 'Mandado de busca',
    homeOf: 'Domicílio de',
    grounds: 'Indícios',
    signed: 'Autorizado',
    denied: 'Recusado',
    why: { off: '«{c}» não aponta para {x}.', clears: '«{c}» iliba {x}. Não vou assinar isto.' },
    tryAgain: 'Escolher outras pistas',
    granted: 'O juiz assinou: já se pode revistar a casa de {x}.',
    tvGranted: '{name} leva a lanterna',
    radioYes: 'O juiz assina a busca em casa de {x}',
    radioNo: 'O juiz não assina a busca em casa de {x}',
    go: 'Entrar na casa',
    goHint: 'Não está ninguém. Percorre as divisões com a lanterna e abre o que encontrares.',
    again: 'Voltar à casa',
    flat: 'Procurar sem 3D',
    back3d: 'Entrar na casa em 3D',
    flatHint: 'Onde procuras?',
    loading: 'A abrir a porta…',
    failed: 'Este telemóvel não aguenta o 3D: procura na lista.',
    close: 'Sair da casa',
    open: o(['Ver o casaco', 'Ver a estante', 'Abrir a gaveta', 'Abrir o aparador', 'Ver debaixo', 'Abrir o armário']),
    places: o(['Casaco da entrada', 'Estante', 'Secretária', 'Aparador', 'Debaixo da cama', 'Armário']),
    leave: 'Deixar e continuar',
    keep: 'Levar como prova',
    done: 'Aqui está',
    looked: 'Sítios vistos: {n}/{m}',
    look: 'Desliza para olhar',
    keys: 'WASD para andar · arrasta para olhar · E para abrir',
    cam: 'BUSCA · CASA DE {x}',
    banner: '{name} está a revistar a casa',
  },
  it: {
    offer: 'Mandato di perquisizione',
    offerText: 'Con due indizi contro la stessa persona, il giudice vi fa entrare in casa sua. C’è un solo mandato per caso.',
    ask: 'Chiedere il mandato',
    who: 'In casa di chi?',
    which: 'I due indizi ({n}/2)',
    rule: 'Tutti e due devono puntare a quella persona o parlarne. Se il giudice non firma, conta come un errore.',
    send: 'Inviare al giudice',
    sending: 'Il giudice sta leggendo…',
    court: 'Tribunale di turno',
    order: 'Mandato di perquisizione',
    homeOf: 'Domicilio di',
    grounds: 'Indizi',
    signed: 'Concesso',
    denied: 'Negato',
    why: { off: '«{c}» non punta a {x}.', clears: '«{c}» scagiona {x}. Questo non lo firmo.' },
    tryAgain: 'Scegliere altri indizi',
    granted: 'Il giudice ha firmato: si può perquisire la casa di {x}.',
    tvGranted: '{name} ha la torcia',
    radioYes: 'Il giudice firma la perquisizione in casa di {x}',
    radioNo: 'Il giudice non firma la perquisizione in casa di {x}',
    go: 'Entrare in casa',
    goHint: 'Non c’è nessuno. Gira per le stanze con la torcia e apri quello che trovi.',
    again: 'Tornare nella casa',
    flat: 'Cercare senza 3D',
    back3d: 'Entrare in casa in 3D',
    flatHint: 'Dove guardi?',
    loading: 'Stiamo aprendo la porta…',
    failed: 'Questo telefono non regge il 3D: cerca nell’elenco.',
    close: 'Uscire dalla casa',
    open: o(['Guardare nel cappotto', 'Guardare la libreria', 'Aprire il cassetto', 'Aprire la credenza', 'Guardare sotto', 'Aprire l’armadio']),
    places: o(['Cappotto all’ingresso', 'Libreria', 'Scrivania', 'Credenza', 'Sotto il letto', 'Armadio']),
    leave: 'Lasciarlo e continuare',
    keep: 'Prenderlo come prova',
    done: 'Eccolo',
    looked: 'Posti controllati: {n}/{m}',
    look: 'Scorri per guardare',
    keys: 'WASD per camminare · trascina per guardare · E per aprire',
    cam: 'PERQUISIZIONE · CASA DI {x}',
    banner: '{name} sta perquisendo la casa',
  },
  de: {
    offer: 'Durchsuchungsbeschluss',
    offerText: 'Mit zwei Hinweisen gegen dieselbe Person lässt euch das Gericht in ihre Wohnung. Pro Fall gibt es nur einen Beschluss.',
    ask: 'Beschluss beantragen',
    who: 'Bei wem?',
    which: 'Die zwei Hinweise ({n}/2)',
    rule: 'Beide müssen auf diese Person zeigen oder von ihr handeln. Lehnt das Gericht ab, zählt das als Fehler.',
    send: 'Ans Gericht schicken',
    sending: 'Das Gericht prüft den Antrag…',
    court: 'Bereitschaftsgericht',
    order: 'Durchsuchungsbeschluss',
    homeOf: 'Wohnung von',
    grounds: 'Hinweise',
    signed: 'Genehmigt',
    denied: 'Abgelehnt',
    why: { off: '„{c}“ zeigt nicht auf {x}.', clears: '„{c}“ entlastet {x}. Das unterschreibe ich nicht.' },
    tryAgain: 'Andere Hinweise wählen',
    granted: 'Der Beschluss ist da: Die Wohnung von {x} darf durchsucht werden.',
    tvGranted: '{name} hat die Taschenlampe',
    radioYes: 'Das Gericht genehmigt die Durchsuchung bei {x}',
    radioNo: 'Das Gericht lehnt die Durchsuchung bei {x} ab',
    go: 'Die Wohnung betreten',
    goHint: 'Es ist niemand da. Geh mit der Taschenlampe durch die Zimmer und öffne, was du findest.',
    again: 'Zurück in die Wohnung',
    flat: 'Ohne 3D suchen',
    back3d: 'Die Wohnung in 3D betreten',
    flatHint: 'Wo siehst du nach?',
    loading: 'Die Tür wird geöffnet…',
    failed: 'Dieses Handy schafft kein 3D: Such in der Liste.',
    close: 'Die Wohnung verlassen',
    open: o(['Mantel durchsuchen', 'Bücherregal ansehen', 'Schublade öffnen', 'Anrichte öffnen', 'Darunter nachsehen', 'Schrank öffnen']),
    places: o(['Mantel im Flur', 'Bücherregal', 'Schreibtisch', 'Anrichte', 'Unter dem Bett', 'Kleiderschrank']),
    leave: 'Liegen lassen und weiter',
    keep: 'Als Beweis mitnehmen',
    done: 'Da ist es',
    looked: 'Durchsucht: {n}/{m}',
    look: 'Wischen, um dich umzusehen',
    keys: 'WASD zum Gehen · ziehen zum Umsehen · E zum Öffnen',
    cam: 'DURCHSUCHUNG · BEI {x}',
    banner: '{name} durchsucht die Wohnung',
  },
};
