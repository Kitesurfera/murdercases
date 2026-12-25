// Fase 86: la llamada anónima en los móviles y en la tele (los textos del caso, en game/callText.ts).
import type { Lang } from '../game/types';

export interface CallUi {
  hidden: string;
  ringing: string;
  answer: string;
  later: string;
  /** La tarea en la lista, mientras suena. */
  rings: string;
  /** En la pantalla: qué hay que hacer. */
  lead: string;
  leadSolo: string;
  voice: string;
  back: string;
  play: string;
  stop: string;
  wave: string;
  read: string;
  heard: string;
  heardHint: string;
  booths: string;
  boothsLead: string;
  open: string;
  /** Aviso en los demás móviles: {name} es quien la recibe. */
  banner: string;
  lock: string;
  prompt: string;
  found: string;
  tvRing: string;
  tvTalk: string;
  noSound: string;
}

export const CALL_UI: Record<Lang, CallUi> = {
  es: {
    hidden: 'Número oculto',
    ringing: 'Llamada entrante',
    answer: 'Contestar',
    later: 'Ahora no',
    rings: 'Está sonando',
    lead: 'No dice desde dónde llama, pero detrás se oye el sitio. Cuenta a los demás lo que oyes: ellos tienen la lista de cabinas.',
    leadSolo: 'No dice desde dónde llama, pero detrás se oye el sitio. Búscalo en la lista de cabinas.',
    voice: 'Voz',
    back: 'Fondo',
    play: 'Escuchar otra vez',
    stop: 'Parar',
    wave: 'La grabación de la llamada',
    read: 'Leer lo que dice',
    heard: '¿Qué se oye de fondo?',
    heardHint: 'Márcalo para no olvidarlo. Son tres cosas.',
    booths: 'Cabinas de la zona',
    boothsLead: '{name} tiene la llamada. Preguntad qué se oye de fondo y buscad la cabina donde se oiría todo eso. Le hace falta el número.',
    open: 'Ver cabinas',
    banner: 'Una llamada anónima suena en el móvil de {name}.',
    lock: 'Enviar una patrulla',
    prompt: 'Número de la cabina',
    found: 'Cabina {n}, {place}. La patrulla llega a tiempo.',
    tvRing: 'Suena el móvil de {name}',
    tvTalk: '{name} está al teléfono. Las cabinas, en los demás móviles.',
    noSound: 'El sonido está apagado en Ajustes. Las pistas de la tarea también dicen qué se oye.',
  },
  en: {
    hidden: 'No caller ID',
    ringing: 'Incoming call',
    answer: 'Answer',
    later: 'Not now',
    rings: 'Ringing',
    lead: 'The caller won’t say where they are, but you can hear the place behind the voice. Tell the others what you hear: they have the list of phone boxes.',
    leadSolo: 'The caller won’t say where they are, but you can hear the place behind the voice. Find it in the list of phone boxes.',
    voice: 'Voice',
    back: 'Background',
    play: 'Listen again',
    stop: 'Stop',
    wave: 'The recording of the call',
    read: 'Read what they say',
    heard: 'What’s in the background?',
    heardHint: 'Mark it so you don’t forget. There are three things.',
    booths: 'Phone boxes in the area',
    boothsLead: '{name} has the call. Ask what’s in the background and find the phone box where you’d hear all of it. They need the number.',
    open: 'See the boxes',
    banner: 'An anonymous call is ringing on {name}’s phone.',
    lock: 'Send a patrol',
    prompt: 'Phone box number',
    found: 'Box {n}, {place}. The patrol gets there in time.',
    tvRing: '{name}’s phone is ringing',
    tvTalk: '{name} is on the phone. The phone boxes are on the other phones.',
    noSound: 'Sound is off in Settings. The task’s hints also say what can be heard.',
  },
  fr: {
    hidden: 'Numéro masqué',
    ringing: 'Appel entrant',
    answer: 'Répondre',
    later: 'Pas maintenant',
    rings: 'Ça sonne',
    lead: 'La personne ne dit pas d’où elle appelle, mais on entend l’endroit derrière la voix. Raconte aux autres ce que tu entends : ils ont la liste des cabines.',
    leadSolo: 'La personne ne dit pas d’où elle appelle, mais on entend l’endroit derrière la voix. Cherche-le dans la liste des cabines.',
    voice: 'Voix',
    back: 'Fond',
    play: 'Réécouter',
    stop: 'Arrêter',
    wave: 'L’enregistrement de l’appel',
    read: 'Lire ce qui est dit',
    heard: 'Qu’entend-on derrière ?',
    heardHint: 'Coche-le pour ne pas l’oublier. Il y a trois choses.',
    booths: 'Cabines du secteur',
    boothsLead: '{name} a l’appel. Demandez ce qu’on entend derrière et cherchez la cabine où l’on entendrait tout cela. Il lui faut le numéro.',
    open: 'Voir les cabines',
    banner: 'Un appel anonyme sonne sur le téléphone de {name}.',
    lock: 'Envoyer une patrouille',
    prompt: 'Numéro de la cabine',
    found: 'Cabine {n}, {place}. La patrouille arrive à temps.',
    tvRing: 'Le téléphone de {name} sonne',
    tvTalk: '{name} est au téléphone. Les cabines sont sur les autres téléphones.',
    noSound: 'Le son est coupé dans Réglages. Les indices de la tâche disent aussi ce qu’on entend.',
  },
  pt: {
    hidden: 'Número oculto',
    ringing: 'Chamada a entrar',
    answer: 'Atender',
    later: 'Agora não',
    rings: 'Está a tocar',
    lead: 'Não diz de onde liga, mas atrás da voz ouve-se o sítio. Conta aos outros o que ouves: eles têm a lista de cabines.',
    leadSolo: 'Não diz de onde liga, mas atrás da voz ouve-se o sítio. Procura-o na lista de cabines.',
    voice: 'Voz',
    back: 'Fundo',
    play: 'Ouvir outra vez',
    stop: 'Parar',
    wave: 'A gravação da chamada',
    read: 'Ler o que diz',
    heard: 'O que se ouve ao fundo?',
    heardHint: 'Marca para não te esqueceres. São três coisas.',
    booths: 'Cabines da zona',
    boothsLead: '{name} tem a chamada. Perguntem o que se ouve ao fundo e procurem a cabine onde se ouviria tudo isso. Falta-lhe o número.',
    open: 'Ver as cabines',
    banner: 'Uma chamada anónima toca no telemóvel de {name}.',
    lock: 'Enviar uma patrulha',
    prompt: 'Número da cabine',
    found: 'Cabine {n}, {place}. A patrulha chega a tempo.',
    tvRing: 'Toca o telemóvel de {name}',
    tvTalk: '{name} está ao telefone. As cabines estão nos outros telemóveis.',
    noSound: 'O som está desligado nas Definições. As ajudas da tarefa também dizem o que se ouve.',
  },
  it: {
    hidden: 'Numero nascosto',
    ringing: 'Chiamata in arrivo',
    answer: 'Rispondi',
    later: 'Non ora',
    rings: 'Sta squillando',
    lead: 'Non dice da dove chiama, ma dietro la voce si sente il posto. Racconta agli altri quello che senti: loro hanno l’elenco delle cabine.',
    leadSolo: 'Non dice da dove chiama, ma dietro la voce si sente il posto. Cercalo nell’elenco delle cabine.',
    voice: 'Voce',
    back: 'Sfondo',
    play: 'Riascolta',
    stop: 'Ferma',
    wave: 'La registrazione della chiamata',
    read: 'Leggi quello che dice',
    heard: 'Che cosa si sente dietro?',
    heardHint: 'Segnalo per non dimenticarlo. Sono tre cose.',
    booths: 'Cabine della zona',
    boothsLead: '{name} ha la chiamata. Chiedete che cosa si sente dietro e cercate la cabina dove si sentirebbe tutto. Serve il numero.',
    open: 'Vedi le cabine',
    banner: 'Una chiamata anonima squilla sul telefono di {name}.',
    lock: 'Manda una pattuglia',
    prompt: 'Numero della cabina',
    found: 'Cabina {n}, {place}. La pattuglia arriva in tempo.',
    tvRing: 'Squilla il telefono di {name}',
    tvTalk: '{name} è al telefono. Le cabine sono sugli altri telefoni.',
    noSound: 'L’audio è spento nelle Impostazioni. Anche gli aiuti del compito dicono che cosa si sente.',
  },
  de: {
    hidden: 'Unbekannte Nummer',
    ringing: 'Eingehender Anruf',
    answer: 'Annehmen',
    later: 'Jetzt nicht',
    rings: 'Es klingelt',
    lead: 'Die Person sagt nicht, von wo sie anruft, aber hinter der Stimme hört man den Ort. Erzähl den anderen, was du hörst: Sie haben die Liste der Telefonzellen.',
    leadSolo: 'Die Person sagt nicht, von wo sie anruft, aber hinter der Stimme hört man den Ort. Such ihn in der Liste der Telefonzellen.',
    voice: 'Stimme',
    back: 'Hintergrund',
    play: 'Noch einmal anhören',
    stop: 'Stopp',
    wave: 'Die Aufnahme des Anrufs',
    read: 'Lesen, was gesagt wird',
    heard: 'Was hört man im Hintergrund?',
    heardHint: 'Markiere es, damit du es nicht vergisst. Es sind drei Dinge.',
    booths: 'Telefonzellen der Gegend',
    boothsLead: '{name} hat den Anruf. Fragt, was im Hintergrund zu hören ist, und sucht die Zelle, an der man all das hören würde. Gebraucht wird die Nummer.',
    open: 'Zellen ansehen',
    banner: 'Ein anonymer Anruf klingelt auf dem Handy von {name}.',
    lock: 'Streife schicken',
    prompt: 'Nummer der Telefonzelle',
    found: 'Zelle {n}, {place}. Die Streife ist rechtzeitig da.',
    tvRing: 'Das Handy von {name} klingelt',
    tvTalk: '{name} ist am Telefon. Die Telefonzellen sind auf den anderen Handys.',
    noSound: 'Der Ton ist in den Einstellungen aus. Auch die Tipps der Aufgabe sagen, was zu hören ist.',
  },
};
