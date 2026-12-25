// Textos del registro en casa (fase 87) en los seis idiomas. Lo de cada casa vale para cualquier caso: a quien lo hizo lo
// delata que ensayó lo que iba a decir; un inocente callaba por otra cosa, que nada tiene que ver.
import type { HomeSpot } from './home.js';
import type { Lang } from './types.js';

/** {x}: de quién es la casa; {v}: la víctima. `clue` va dentro de la frase de la pista. */
export interface HomeFind {
  emoji: string;
  label: string;
  text: string;
  clue: string;
}
export interface HomeText {
  title: string;
  hints: [string, string];
  rooms: Record<HomeSpot, string>;
  places: Record<HomeSpot, string>;
  /** Lo de casa, dos por sitio: [dibujo, qué es]. */
  plain: Record<HomeSpot, [[string, string], [string, string]]>;
  nothing: string;
  guilty: [HomeFind, HomeFind, HomeFind];
  innocent: [HomeFind, HomeFind, HomeFind, HomeFind, HomeFind];
  clueGuilty: string;
  clueInnocent: string;
  headGuilty: string;
  headInnocent: string;
}

type Six = [string, string, string, string, string, string];
const spots = ([coat, shelf, desk, sideboard, bed, wardrobe]: Six): Record<HomeSpot, string> => ({ coat, shelf, desk, sideboard, bed, wardrobe });
/** Los mismos objetos en todos los idiomas; aquí, sus nombres en orden (dos por sitio). */
const PLAIN: [string, string][] = [['🎫', '🗝️'], ['🖼️', '🧭'], ['📁', '🖋️'], ['🏆', '🕯️'], ['🧳', '🎻'], ['🧣', '🎩']];
const plain = (names: [string, string][]): HomeText['plain'] =>
  Object.fromEntries((['coat', 'shelf', 'desk', 'sideboard', 'bed', 'wardrobe'] as const).map((k, i) => [k, [[PLAIN[i][0], names[i][0]], [PLAIN[i][1], names[i][1]]]])) as HomeText['plain'];
const finds = <T extends HomeFind[]>(icons: string[], list: [string, string, string][]) => list.map(([label, text, clue], i) => ({ emoji: icons[i], label, text, clue })) as T;
const GUILTY = ['📝', '💌', '📓'];
const INNOCENT = ['📂', '💌', '🎁', '📒', '📜'];

export const HOME_TEXT: Record<Lang, HomeText> = {
  es: {
    title: 'Registro: casa de {x}',
    hints: ['Lo que buscas está en {room}.', 'Mira en {place}.'],
    rooms: spots(['la entrada', 'el salón', 'el salón', 'el salón', 'el dormitorio', 'el dormitorio']),
    places: spots(['el abrigo del perchero', 'la librería', 'el cajón del escritorio', 'el aparador del salón', 'debajo de la cama', 'el armario del dormitorio']),
    plain: plain([['Dos entradas de cine', 'La llave del trastero'], ['Fotos de unas vacaciones', 'Una brújula de juguete'], ['Facturas, todas pagadas', 'Una pluma sin tinta'], ['Un trofeo de petanca', 'Velas para los apagones'], ['Una maleta con ropa de invierno', 'Un violín con polvo'], ['Una bufanda a medio tejer', 'Un sombrero de otra época']]),
    nothing: 'Nada que ver con el caso.',
    guilty: finds(GUILTY, [
      ['Una coartada ensayada', 'Un papel arrugado: lo que iba a declarar, corregido tres veces hasta que las horas cuadran.', 'un papel con su coartada escrita y corregida tres veces'],
      ['Una carta sin enviar', '«Lo de {v} fue cosa mía. No puedo contárselo a nadie.» No llegó a echarla al correo.', 'una carta sin enviar: «Lo de {v} fue cosa mía»'],
      ['Un cuaderno con una hoja arrancada', 'La hoja no está, pero se marcó en la siguiente: «{v}. Que nadie sepa que estuve allí».', 'un cuaderno donde aún se lee: «{v}. Que nadie sepa que estuve allí»'],
    ]),
    innocent: finds(INNOCENT, [
      ['Cartas del banco', 'Debe mucho dinero y no se lo ha dicho a nadie.', 'cartas del banco: callaba por sus deudas'],
      ['Cartas de amor', 'Tiene una relación en secreto, y no es con nadie de este caso.', 'cartas de amor: callaba una relación secreta'],
      ['Un regalo con tarjeta', '«Para {v}. ¿Hacemos las paces?» Está sin entregar.', 'un regalo para {v} con una tarjeta: quería hacer las paces'],
      ['Un cuaderno de apuestas', 'Apunta lo que pierde cada semana. Le daba vergüenza contarlo.', 'un cuaderno de apuestas: callaba que juega'],
      ['Una oferta de trabajo', 'Se iba a marchar a otra ciudad y no sabía cómo decirlo.', 'una oferta de trabajo lejos: callaba que se marchaba'],
    ]),
    clueGuilty: 'En casa de {x} hay {find}. Señala a {x} directamente.',
    clueInnocent: 'En casa de {x} hay {find}. No tiene nada que ver con la muerte.',
    headGuilty: 'Lo escondía en casa: {x}',
    headInnocent: 'El registro libra a {x}',
  },
  en: {
    title: 'Search: {x}’s home',
    hints: ['What you’re looking for is in {room}.', 'Look in {place}.'],
    rooms: spots(['the hall', 'the living room', 'the living room', 'the living room', 'the bedroom', 'the bedroom']),
    places: spots(['the coat on the rack', 'the bookcase', 'the desk drawer', 'the living-room sideboard', 'the space under the bed', 'the bedroom wardrobe']),
    plain: plain([['Two cinema tickets', 'The key to the storeroom'], ['Holiday photos', 'A toy compass'], ['Bills, all paid', 'A pen with no ink'], ['A bowls trophy', 'Candles for power cuts'], ['A suitcase of winter clothes', 'A dusty violin'], ['A half-knitted scarf', 'A hat from another age']]),
    nothing: 'Nothing to do with the case.',
    guilty: finds(GUILTY, [
      ['A rehearsed alibi', 'A crumpled sheet: the statement to give, corrected three times until the hours add up.', 'a sheet with their alibi, written out and corrected three times'],
      ['An unsent letter', '“What happened to {v} was my doing. I can’t tell anyone.” It was never posted.', 'an unsent letter: “What happened to {v} was my doing”'],
      ['A notebook with a torn page', 'The page is gone, but it left a mark on the next one: “{v}. Nobody can know I was there.”', 'a notebook where you can still read: “{v}. Nobody can know I was there”'],
    ]),
    innocent: finds(INNOCENT, [
      ['Letters from the bank', 'A lot of money owed, and nobody has been told.', 'letters from the bank: the secret was debt'],
      ['Love letters', 'A secret relationship, and not with anyone in this case.', 'love letters: the secret was a relationship'],
      ['A gift with a card', '“For {v}. Shall we make up?” It was never delivered.', 'a gift for {v} with a card: a wish to make up'],
      ['A betting book', 'Every week’s losses, written down. It was too embarrassing to admit.', 'a betting book: the secret was gambling'],
      ['A job offer', 'A move to another city, with no idea how to break the news.', 'a job offer far away: the secret was leaving'],
    ]),
    clueGuilty: 'In {x}’s home there is {find}. It points straight at {x}.',
    clueInnocent: 'In {x}’s home there is {find}. It has nothing to do with the death.',
    headGuilty: 'Hidden at home: {x}',
    headInnocent: 'The search clears {x}',
  },
  fr: {
    title: 'Perquisition : chez {x}',
    hints: ['Ce que tu cherches est dans {room}.', 'Regarde dans {place}.'],
    rooms: spots(['l’entrée', 'le salon', 'le salon', 'le salon', 'la chambre', 'la chambre']),
    places: spots(['le manteau de la patère', 'la bibliothèque', 'le tiroir du bureau', 'le buffet du salon', 'l’espace sous le lit', 'l’armoire de la chambre']),
    plain: plain([['Deux tickets de cinéma', 'La clé de la cave'], ['Des photos de vacances', 'Une boussole d’enfant'], ['Des factures, toutes payées', 'Un stylo sans encre'], ['Un trophée de pétanque', 'Des bougies en cas de panne'], ['Une valise de vêtements d’hiver', 'Un violon poussiéreux'], ['Une écharpe à moitié tricotée', 'Un chapeau d’une autre époque']]),
    nothing: 'Rien à voir avec l’affaire.',
    guilty: finds(GUILTY, [
      ['Un alibi répété', 'Un papier froissé : la déclaration à faire, corrigée trois fois jusqu’à ce que les heures collent.', 'un papier avec son alibi, écrit et corrigé trois fois'],
      ['Une lettre jamais envoyée', '« Pour {v}, c’est ma faute. Je ne peux le dire à personne. » Elle n’est jamais partie.', 'une lettre jamais envoyée : « Pour {v}, c’est ma faute »'],
      ['Un carnet à la page arrachée', 'La page manque, mais elle a marqué la suivante : « {v}. Personne ne doit savoir que j’y étais. »', 'un carnet où on lit encore : « {v}. Personne ne doit savoir que j’y étais »'],
    ]),
    innocent: finds(INNOCENT, [
      ['Des lettres de la banque', 'Beaucoup de dettes, et personne n’est au courant.', 'des lettres de la banque : le secret, c’étaient des dettes'],
      ['Des lettres d’amour', 'Une relation secrète, avec quelqu’un d’étranger à l’affaire.', 'des lettres d’amour : le secret, c’était une relation'],
      ['Un cadeau avec une carte', '« Pour {v}. On fait la paix ? » Il n’a jamais été offert.', 'un cadeau pour {v} avec une carte : l’envie de faire la paix'],
      ['Un carnet de paris', 'Les pertes de chaque semaine, notées. Trop gênant à avouer.', 'un carnet de paris : le secret, c’était le jeu'],
      ['Une offre d’emploi', 'Un départ dans une autre ville, sans savoir comment l’annoncer.', 'une offre d’emploi au loin : le secret, c’était un départ'],
    ]),
    clueGuilty: 'Chez {x}, il y a {find}. Tout accuse {x}.',
    clueInnocent: 'Chez {x}, il y a {find}. Cela n’a rien à voir avec la mort.',
    headGuilty: 'Caché à la maison : {x}',
    headInnocent: 'La perquisition innocente {x}',
  },
  pt: {
    title: 'Busca: casa de {x}',
    hints: ['O que procuras está {room}.', 'Procura {place}.'],
    rooms: spots(['na entrada', 'na sala', 'na sala', 'na sala', 'no quarto', 'no quarto']),
    places: spots(['no casaco do bengaleiro', 'na estante', 'na gaveta da secretária', 'no aparador da sala', 'debaixo da cama', 'no armário do quarto']),
    plain: plain([['Dois bilhetes de cinema', 'A chave da arrecadação'], ['Fotografias de férias', 'Uma bússola de brincar'], ['Faturas, todas pagas', 'Uma caneta sem tinta'], ['Um troféu de petanca', 'Velas para quando falta a luz'], ['Uma mala com roupa de inverno', 'Um violino com pó'], ['Um cachecol a meio', 'Um chapéu de outra época']]),
    nothing: 'Nada a ver com o caso.',
    guilty: finds(GUILTY, [
      ['Um álibi ensaiado', 'Um papel amarrotado: o que ia declarar, corrigido três vezes até as horas baterem certo.', 'um papel com o álibi escrito e corrigido três vezes'],
      ['Uma carta por enviar', '«O que aconteceu a {v} foi obra minha. Não posso contar a ninguém.» Nunca foi para o correio.', 'uma carta por enviar: «O que aconteceu a {v} foi obra minha»'],
      ['Um caderno com uma folha arrancada', 'A folha não está, mas marcou a seguinte: «{v}. Ninguém pode saber que estive lá.»', 'um caderno onde ainda se lê: «{v}. Ninguém pode saber que estive lá»'],
    ]),
    innocent: finds(INNOCENT, [
      ['Cartas do banco', 'Deve muito dinheiro e não disse a ninguém.', 'cartas do banco: calava as dívidas'],
      ['Cartas de amor', 'Tem uma relação em segredo, e não é com ninguém deste caso.', 'cartas de amor: calava uma relação secreta'],
      ['Um presente com cartão', '«Para {v}. Fazemos as pazes?» Ficou por entregar.', 'um presente para {v} com um cartão: queria fazer as pazes'],
      ['Um caderno de apostas', 'Aponta o que perde todas as semanas. Tinha vergonha de contar.', 'um caderno de apostas: calava que joga'],
      ['Uma oferta de emprego', 'Ia mudar-se para outra cidade e não sabia como dizê-lo.', 'uma oferta de emprego longe: calava que se ia embora'],
    ]),
    clueGuilty: 'Em casa de {x} há {find}. Aponta diretamente para {x}.',
    clueInnocent: 'Em casa de {x} há {find}. Não tem nada a ver com a morte.',
    headGuilty: 'Escondido em casa: {x}',
    headInnocent: 'A busca iliba {x}',
  },
  it: {
    title: 'Perquisizione: casa di {x}',
    hints: ['Quello che cerchi è {room}.', 'Guarda {place}.'],
    rooms: spots(['all’ingresso', 'in salotto', 'in salotto', 'in salotto', 'in camera da letto', 'in camera da letto']),
    places: spots(['nel cappotto sull’attaccapanni', 'nella libreria', 'nel cassetto della scrivania', 'nella credenza del salotto', 'sotto il letto', 'nell’armadio della camera']),
    plain: plain([['Due biglietti del cinema', 'La chiave della cantina'], ['Foto di una vacanza', 'Una bussola giocattolo'], ['Bollette, tutte pagate', 'Una penna senza inchiostro'], ['Un trofeo di bocce', 'Candele per i blackout'], ['Una valigia di abiti invernali', 'Un violino impolverato'], ['Una sciarpa a metà', 'Un cappello di un’altra epoca']]),
    nothing: 'Niente a che vedere con il caso.',
    guilty: finds(GUILTY, [
      ['Un alibi provato', 'Un foglio stropicciato: la dichiarazione da fare, corretta tre volte finché gli orari tornano.', 'un foglio con il suo alibi, scritto e corretto tre volte'],
      ['Una lettera mai spedita', '«Quello che è successo a {v} è opera mia. Non posso dirlo a nessuno.» Non è mai partita.', 'una lettera mai spedita: «Quello che è successo a {v} è opera mia»'],
      ['Un quaderno con una pagina strappata', 'La pagina non c’è, ma ha segnato la successiva: «{v}. Nessuno deve sapere che ero lì.»', 'un quaderno dove si legge ancora: «{v}. Nessuno deve sapere che ero lì»'],
    ]),
    innocent: finds(INNOCENT, [
      ['Lettere della banca', 'Tanti debiti, e nessuno lo sa.', 'lettere della banca: nascondeva i debiti'],
      ['Lettere d’amore', 'Una relazione segreta, e non con qualcuno di questo caso.', 'lettere d’amore: nascondeva una relazione'],
      ['Un regalo con biglietto', '«Per {v}. Facciamo pace?» Non è mai stato consegnato.', 'un regalo per {v} con un biglietto: voleva fare pace'],
      ['Un quaderno di scommesse', 'Le perdite di ogni settimana, annotate. Troppo imbarazzante da ammettere.', 'un quaderno di scommesse: nascondeva il gioco'],
      ['Un’offerta di lavoro', 'Un trasferimento in un’altra città, senza sapere come dirlo.', 'un’offerta di lavoro lontano: nascondeva la partenza'],
    ]),
    clueGuilty: 'In casa di {x} c’è {find}. Punta dritto a {x}.',
    clueInnocent: 'In casa di {x} c’è {find}. Non c’entra niente con la morte.',
    headGuilty: 'Nascosto in casa: {x}',
    headInnocent: 'La perquisizione scagiona {x}',
  },
  de: {
    title: 'Durchsuchung: bei {x}',
    hints: ['Was du suchst, ist {room}.', 'Sieh {place} nach.'],
    rooms: spots(['im Flur', 'im Wohnzimmer', 'im Wohnzimmer', 'im Wohnzimmer', 'im Schlafzimmer', 'im Schlafzimmer']),
    places: spots(['im Mantel an der Garderobe', 'im Bücherregal', 'in der Schreibtischschublade', 'in der Anrichte im Wohnzimmer', 'unter dem Bett', 'im Kleiderschrank']),
    plain: plain([['Zwei Kinokarten', 'Der Schlüssel zum Keller'], ['Urlaubsfotos', 'Ein Spielzeugkompass'], ['Rechnungen, alle bezahlt', 'Ein Füller ohne Tinte'], ['Ein Boule-Pokal', 'Kerzen für den Stromausfall'], ['Ein Koffer mit Winterkleidung', 'Eine verstaubte Geige'], ['Ein halb gestrickter Schal', 'Ein Hut aus einer anderen Zeit']]),
    nothing: 'Hat mit dem Fall nichts zu tun.',
    guilty: finds(GUILTY, [
      ['Ein einstudiertes Alibi', 'Ein zerknülltes Blatt: die geplante Aussage, dreimal verbessert, bis die Zeiten passen.', 'ein Blatt mit dem Alibi, aufgeschrieben und dreimal verbessert'],
      ['Ein nie abgeschickter Brief', '„Das mit {v} war ich. Ich kann es niemandem sagen.“ Er kam nie zur Post.', 'ein nie abgeschickter Brief: „Das mit {v} war ich“'],
      ['Ein Notizbuch mit herausgerissener Seite', 'Die Seite fehlt, hat sich aber durchgedrückt: „{v}. Niemand darf wissen, dass ich dort war.“', 'ein Notizbuch, in dem man noch liest: „{v}. Niemand darf wissen, dass ich dort war“'],
    ]),
    innocent: finds(INNOCENT, [
      ['Briefe von der Bank', 'Hohe Schulden, von denen niemand weiß.', 'Post von der Bank: Verschwiegen wurden Schulden'],
      ['Liebesbriefe', 'Eine heimliche Beziehung, mit niemandem aus diesem Fall.', 'ein Bündel Liebesbriefe: Verschwiegen wurde eine Beziehung'],
      ['Ein Geschenk mit Karte', '„Für {v}. Vertragen wir uns?“ Es wurde nie übergeben.', 'ein Geschenk für {v} mit einer Karte: ein Versuch, sich zu vertragen'],
      ['Ein Wettbuch', 'Die Verluste jeder Woche, sauber notiert. Es war zu peinlich, das zuzugeben.', 'ein Wettbuch: Verschwiegen wurde das Spielen'],
      ['Ein Stellenangebot', 'Ein Umzug in eine andere Stadt, und keine Ahnung, wie man es sagt.', 'ein Stellenangebot weit weg: Verschwiegen wurde der Umzug'],
    ]),
    clueGuilty: 'Bei {x} liegt {find}. Das belastet {x} direkt.',
    clueInnocent: 'Bei {x} liegt {find}. Mit dem Tod hat das nichts zu tun.',
    headGuilty: 'Zu Hause versteckt: {x}',
    headInnocent: 'Die Durchsuchung entlastet {x}',
  },
};
