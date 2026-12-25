// Textos de la llamada anónima (fase 86) en los seis idiomas. La declaración no cuenta nada nuevo del caso: solo que lo
// que señalaba a esa persona tiene otra explicación. Las cabinas se describen sin nombrar los ruidos: hay que pensarlos.
import type { CallPlace, Noise } from './call.js';
import type { Lang } from './types.js';

export interface CallText {
  title: string;
  /** {n} cabina, {place} sitio, {x} a quien libra. */
  clue: string;
  headline: string;
  hints: [string, string];
  noises: Record<Noise, string>;
  places: Record<CallPlace, [name: string, text: string]>;
}

export const CALL_TEXT: Record<Lang, CallText> = {
  es: {
    title: 'Llamada anónima',
    clue: 'La patrulla encuentra a quien llamó en la cabina {n} ({place}). Lo declara por escrito: lo que señalaba a {x} tiene otra explicación y no tiene que ver con la muerte.',
    headline: 'Una llamada libra a {x}',
    hints: ['Baja la voz del todo y escucha solo el fondo. Uno de los ruidos es este: {a}.', 'Se oyen tres cosas: {a}, {b} y {c}. ¿En qué cabina se oirían las tres?'],
    noises: { bells: 'campanas', horn: 'una sirena de barco', gulls: 'gaviotas', glasses: 'copas que brindan', dog: 'un perro', drill: 'un martillo neumático', train: 'un tren que pasa', tram: 'la campana del tranvía', chime: 'el aviso de megafonía', sea: 'las olas', crowd: 'mucha gente', traffic: 'coches', crickets: 'grillos', carousel: 'la música de un tiovivo' },
    places: {
      station: ['Estación Central', 'En el andén 1, debajo del altavoz. Siempre hay viajeros esperando.'],
      halt: ['Apeadero del Molino', 'Un andén sin taquilla en mitad del campo. El guarda no va a ningún lado sin su perro.'],
      dock: ['Muelle de carga', 'Donde atracan los cargueros y se limpia el pescado. Están levantando el suelo.'],
      promenade: ['Paseo marítimo', 'Pegada a la arena, al lado del tiovivo. Los pájaros se comen las sobras.'],
      ferry: ['Terminal del ferry', 'En la sala de espera, llena de pasajeros, justo antes de embarcar.'],
      square: ['Plaza de la Iglesia', 'Al pie del campanario, entre las mesas de una terraza que nunca está vacía.'],
      chapel: ['Ermita de las afueras', 'Hierba alta, un campanario pequeño y la caseta del animal que la guarda.'],
      bar: ['Bar de la esquina', 'Al fondo de la barra, siempre llena. La parada del tranvía está en la puerta.'],
      fair: ['Feria del barrio', 'Entre el tiovivo y la iglesia, con cola para los churros.'],
      works: ['Obras de la avenida', 'Delante de la zanja. Por un lado pasan los coches y por el otro, el tranvía.'],
      crossing: ['Paso a nivel', 'Donde la carretera cruza la vía. En la casa de al lado tienen perro.'],
      lighthouse: ['Faro del puerto', 'Sobre las rocas, en la bocana: por delante pasan todos los barcos.'],
    },
  },
  en: {
    title: 'Anonymous call',
    clue: 'The patrol finds the caller at phone box {n} ({place}). The signed statement says it: what pointed to {x} has another explanation and has nothing to do with the death.',
    headline: 'A caller clears {x}',
    hints: ['Turn the voice right down and listen only to the background. One of the sounds is {a}.', 'You can hear three things: {a}, {b} and {c}. Which phone box would have all three?'],
    noises: { bells: 'church bells', horn: 'a ship’s horn', gulls: 'seagulls', glasses: 'clinking glasses', dog: 'a dog', drill: 'a jackhammer', train: 'a passing train', tram: 'the tram bell', chime: 'the loudspeaker chime', sea: 'waves', crowd: 'lots of people', traffic: 'cars', crickets: 'crickets', carousel: 'merry-go-round music' },
    places: {
      station: ['Central Station', 'On platform 1, under the loudspeaker. There are always travellers waiting.'],
      halt: ['Mill Halt', 'A platform with no ticket office in the middle of the fields. The guard goes nowhere without his dog.'],
      dock: ['Cargo dock', 'Where the freighters tie up and the fish is cleaned. They are breaking up the ground.'],
      promenade: ['Seafront', 'Right by the sand, next to the merry-go-round. The birds eat the leftovers.'],
      ferry: ['Ferry terminal', 'In the waiting room, full of passengers, just before boarding.'],
      square: ['Church Square', 'At the foot of the bell tower, among the tables of a terrace that is never empty.'],
      chapel: ['Chapel outside town', 'Tall grass, a small bell tower and the kennel of the animal that guards it.'],
      bar: ['Corner bar', 'At the end of the counter, always packed. The tram stops at the door.'],
      fair: ['Local fair', 'Between the merry-go-round and the church, with a queue for the doughnuts.'],
      works: ['Avenue roadworks', 'In front of the trench. Cars go by on one side and the tram on the other.'],
      crossing: ['Level crossing', 'Where the road crosses the tracks. The house next door has a dog.'],
      lighthouse: ['Harbour lighthouse', 'On the rocks at the harbour mouth: every ship goes past it.'],
    },
  },
  fr: {
    title: 'Appel anonyme',
    clue: 'La patrouille retrouve la personne qui a appelé à la cabine {n} ({place}). Elle le déclare par écrit : ce qui désignait {x} a une autre explication et n’a rien à voir avec la mort.',
    headline: 'Un appel met {x} hors de cause',
    hints: ['Baissez complètement la voix et n’écoutez que le fond. L’un des bruits est celui-ci : {a}.', 'On entend trois choses : {a}, {b} et {c}. Dans quelle cabine entendrait-on les trois ?'],
    noises: { bells: 'des cloches', horn: 'une corne de bateau', gulls: 'des mouettes', glasses: 'des verres qui trinquent', dog: 'un chien', drill: 'un marteau-piqueur', train: 'un train qui passe', tram: 'la cloche du tramway', chime: 'le carillon des haut-parleurs', sea: 'les vagues', crowd: 'beaucoup de monde', traffic: 'des voitures', crickets: 'des grillons', carousel: 'la musique d’un manège' },
    places: {
      station: ['Gare centrale', 'Sur le quai 1, sous le haut-parleur. Il y a toujours des voyageurs qui attendent.'],
      halt: ['Halte du Moulin', 'Un quai sans guichet en pleine campagne. Le garde ne va nulle part sans son chien.'],
      dock: ['Quai de chargement', 'Là où accostent les cargos et où l’on vide le poisson. On est en train de casser le sol.'],
      promenade: ['Front de mer', 'Tout près du sable, à côté du manège. Les oiseaux mangent les restes.'],
      ferry: ['Terminal du ferry', 'Dans la salle d’attente, pleine de passagers, juste avant l’embarquement.'],
      square: ['Place de l’Église', 'Au pied du clocher, entre les tables d’une terrasse jamais vide.'],
      chapel: ['Chapelle hors du bourg', 'De hautes herbes, un petit clocher et la niche de l’animal qui la garde.'],
      bar: ['Bar du coin', 'Au bout du comptoir, toujours plein. L’arrêt du tramway est devant la porte.'],
      fair: ['Fête du quartier', 'Entre le manège et l’église, avec la queue pour les beignets.'],
      works: ['Travaux de l’avenue', 'Devant la tranchée. D’un côté passent les voitures, de l’autre le tramway.'],
      crossing: ['Passage à niveau', 'Là où la route coupe la voie. La maison d’à côté a un chien.'],
      lighthouse: ['Phare du port', 'Sur les rochers, à l’entrée du port : tous les bateaux passent devant.'],
    },
  },
  pt: {
    title: 'Chamada anónima',
    clue: 'A patrulha encontra quem ligou na cabine {n} ({place}). Declara-o por escrito: o que apontava para {x} tem outra explicação e não tem nada a ver com a morte.',
    headline: 'Uma chamada iliba {x}',
    hints: ['Baixa a voz por completo e ouve só o fundo. Um dos ruídos é este: {a}.', 'Ouvem-se três coisas: {a}, {b} e {c}. Em que cabine se ouviriam as três?'],
    noises: { bells: 'sinos', horn: 'uma buzina de navio', gulls: 'gaivotas', glasses: 'copos a brindar', dog: 'um cão', drill: 'um martelo pneumático', train: 'um comboio a passar', tram: 'a campainha do elétrico', chime: 'o aviso dos altifalantes', sea: 'as ondas', crowd: 'muita gente', traffic: 'carros', crickets: 'grilos', carousel: 'a música de um carrossel' },
    places: {
      station: ['Estação Central', 'No cais 1, debaixo do altifalante. Há sempre viajantes à espera.'],
      halt: ['Apeadeiro do Moinho', 'Um cais sem bilheteira no meio do campo. O guarda não vai a lado nenhum sem o cão.'],
      dock: ['Cais de carga', 'Onde atracam os cargueiros e se amanha o peixe. Estão a levantar o chão.'],
      promenade: ['Marginal', 'Mesmo junto à areia, ao lado do carrossel. Os pássaros comem as sobras.'],
      ferry: ['Terminal do ferry', 'Na sala de espera, cheia de passageiros, mesmo antes do embarque.'],
      square: ['Largo da Igreja', 'Ao pé do campanário, entre as mesas de uma esplanada que nunca está vazia.'],
      chapel: ['Ermida fora da vila', 'Erva alta, um campanário pequeno e a casota do animal que a guarda.'],
      bar: ['Bar da esquina', 'Ao fundo do balcão, sempre cheio. A paragem do elétrico fica à porta.'],
      fair: ['Feira do bairro', 'Entre o carrossel e a igreja, com fila para as farturas.'],
      works: ['Obras da avenida', 'Em frente da vala. De um lado passam os carros e do outro, o elétrico.'],
      crossing: ['Passagem de nível', 'Onde a estrada cruza a linha. Na casa ao lado têm cão.'],
      lighthouse: ['Farol do porto', 'Nas rochas, à entrada do porto: todos os barcos passam à frente.'],
    },
  },
  it: {
    title: 'Chiamata anonima',
    clue: 'La pattuglia trova chi ha chiamato alla cabina {n} ({place}). Lo dichiara per iscritto: ciò che indicava {x} ha un’altra spiegazione e non c’entra con la morte.',
    headline: 'Una chiamata scagiona {x}',
    hints: ['Abbassa del tutto la voce e ascolta solo lo sfondo. Uno dei rumori è questo: {a}.', 'Si sentono tre cose: {a}, {b} e {c}. In quale cabina si sentirebbero tutte e tre?'],
    noises: { bells: 'campane', horn: 'la sirena di una nave', gulls: 'gabbiani', glasses: 'bicchieri che brindano', dog: 'un cane', drill: 'un martello pneumatico', train: 'un treno che passa', tram: 'il campanello del tram', chime: 'l’avviso degli altoparlanti', sea: 'le onde', crowd: 'molta gente', traffic: 'automobili', crickets: 'grilli', carousel: 'la musica di una giostra' },
    places: {
      station: ['Stazione Centrale', 'Sul binario 1, sotto l’altoparlante. Ci sono sempre viaggiatori in attesa.'],
      halt: ['Fermata del Mulino', 'Una banchina senza biglietteria in mezzo ai campi. Il guardiano non va da nessuna parte senza il suo cane.'],
      dock: ['Molo merci', 'Dove attraccano i mercantili e si pulisce il pesce. Stanno rompendo il pavimento.'],
      promenade: ['Lungomare', 'Accanto alla sabbia, vicino alla giostra. Gli uccelli mangiano gli avanzi.'],
      ferry: ['Terminal del traghetto', 'Nella sala d’attesa, piena di passeggeri, poco prima dell’imbarco.'],
      square: ['Piazza della Chiesa', 'Ai piedi del campanile, tra i tavolini di un locale che non è mai vuoto.'],
      chapel: ['Cappella fuori paese', 'Erba alta, un piccolo campanile e la cuccia dell’animale che la sorveglia.'],
      bar: ['Bar all’angolo', 'In fondo al bancone, sempre pieno. La fermata del tram è davanti alla porta.'],
      fair: ['Fiera di quartiere', 'Tra la giostra e la chiesa, con la coda per le frittelle.'],
      works: ['Lavori sul viale', 'Davanti allo scavo. Da una parte passano le auto e dall’altra il tram.'],
      crossing: ['Passaggio a livello', 'Dove la strada attraversa i binari. Nella casa accanto hanno un cane.'],
      lighthouse: ['Faro del porto', 'Sugli scogli, all’imboccatura del porto: davanti passano tutte le navi.'],
    },
  },
  de: {
    title: 'Anonymer Anruf',
    clue: 'Die Streife findet die anrufende Person an Zelle {n} ({place}). Sie gibt es schriftlich: Was auf {x} deutete, hat eine andere Erklärung und nichts mit dem Tod zu tun.',
    headline: 'Ein Anruf entlastet {x}',
    hints: ['Dreh die Stimme ganz herunter und hör nur auf den Hintergrund. Eines der Geräusche ist: {a}.', 'Man hört drei Dinge: {a}, {b} und {c}. In welcher Zelle würde man alle drei hören?'],
    noises: { bells: 'Kirchenglocken', horn: 'ein Schiffshorn', gulls: 'Möwen', glasses: 'anstoßende Gläser', dog: 'ein Hund', drill: 'ein Presslufthammer', train: 'ein vorbeifahrender Zug', tram: 'die Glocke der Straßenbahn', chime: 'der Gong der Durchsage', sea: 'Wellen', crowd: 'viele Leute', traffic: 'Autos', crickets: 'Grillen', carousel: 'Karussellmusik' },
    places: {
      station: ['Hauptbahnhof', 'Auf Bahnsteig 1, unter dem Lautsprecher. Dort warten immer Reisende.'],
      halt: ['Haltepunkt Mühle', 'Ein Bahnsteig ohne Schalter mitten in den Feldern. Der Wärter geht nirgends ohne seinen Hund hin.'],
      dock: ['Frachtkai', 'Wo die Frachter anlegen und der Fisch ausgenommen wird. Der Boden wird gerade aufgebrochen.'],
      promenade: ['Strandpromenade', 'Direkt am Sand, neben dem Karussell. Die Vögel fressen die Reste.'],
      ferry: ['Fährterminal', 'Im Wartesaal voller Passagiere, kurz vor dem Einsteigen.'],
      square: ['Kirchplatz', 'Am Fuß des Glockenturms, zwischen den Tischen einer Terrasse, die nie leer ist.'],
      chapel: ['Kapelle vor dem Ort', 'Hohes Gras, ein kleiner Glockenturm und die Hütte des Tiers, das sie bewacht.'],
      bar: ['Eckkneipe', 'Am Ende der Theke, immer voll. Die Straßenbahn hält vor der Tür.'],
      fair: ['Stadtteilfest', 'Zwischen Karussell und Kirche, mit Schlange vor dem Schmalzgebäck.'],
      works: ['Baustelle an der Allee', 'Vor dem Graben. Auf der einen Seite fahren die Autos, auf der anderen die Straßenbahn.'],
      crossing: ['Bahnübergang', 'Wo die Straße die Gleise kreuzt. Im Haus daneben gibt es einen Hund.'],
      lighthouse: ['Leuchtturm am Hafen', 'Auf den Felsen an der Hafeneinfahrt: Alle Schiffe fahren daran vorbei.'],
    },
  },
};
