// Fase 84: «Algo va mal».
import type { FaultKind } from '../game/fault';
import type { Lang } from '../game/types';

export interface FaultText {
  button: string;
  title: string;
  what: string;
  kinds: Record<Exclude<FaultKind, 'crash'>, string>;
  where: string;
  phone: string;
  tv: string;
  more: string;
  sent: string;
  send: string;
  thanks: string;
  code: string;
  later: string;
  setHint: string;
  mine: string;
  copy: string;
  copied: string;
  crash: string;
  crashText: string;
  crashTask: string;
  retry: string;
}

export const FAULT: Record<Lang, FaultText> = {
  es: {
    button: 'Algo va mal',
    title: 'Algo va mal',
    what: '¿Qué pasa?',
    kinds: { stuck: 'No responde', read: 'No se lee', text: 'Texto mal escrito', sound: 'No se oye', lost: 'No se entiende', other: 'Otra cosa' },
    where: '¿Dónde?',
    phone: 'En este móvil',
    tv: 'En la tele',
    more: 'Cuéntalo en una frase, si quieres',
    sent: 'Se manda la pantalla en la que estabas, el caso y el tipo de aparato. Ni nombres ni la clave de la sala.',
    send: 'Mandar aviso',
    thanks: 'Aviso mandado. La partida sigue donde estaba.',
    code: 'Aviso',
    later: 'Sin conexión: el aviso saldrá solo cuando vuelva.',
    setHint: 'Si algo no responde, no se lee o está mal escrito, mándalo desde aquí o desde el pie de cualquier tarea.',
    mine: 'Avisos mandados desde este móvil',
    copy: 'Copiar los códigos',
    copied: 'Códigos copiados',
    crash: 'Se ha roto algo',
    crashText: 'El aviso ya está mandado. La partida no se pierde: vuelve a entrar y sigue donde estaba.',
    crashTask: 'Esta tarea se ha roto. El aviso ya está mandado; ábrela otra vez y sigue.',
    retry: 'Volver a entrar',
  },
  en: {
    button: 'Something’s wrong',
    title: 'Something’s wrong',
    what: 'What’s happening?',
    kinds: { stuck: 'It doesn’t respond', read: 'I can’t read it', text: 'Text is wrong', sound: 'No sound', lost: 'It’s confusing', other: 'Something else' },
    where: 'Where?',
    phone: 'On this phone',
    tv: 'On the TV',
    more: 'Tell us in one line, if you like',
    sent: 'It sends the screen you were on, the case and the kind of device. No names, no room code.',
    send: 'Send report',
    thanks: 'Report sent. The game is right where you left it.',
    code: 'Report',
    later: 'No connection: the report will go out when it’s back.',
    setHint: 'If something doesn’t respond, can’t be read or is misspelt, send it from here or from the foot of any task.',
    mine: 'Reports sent from this phone',
    copy: 'Copy the codes',
    copied: 'Codes copied',
    crash: 'Something broke',
    crashText: 'The report has been sent. Your game is safe: go back in and carry on.',
    crashTask: 'This task broke. The report has been sent; open it again and carry on.',
    retry: 'Go back in',
  },
  fr: {
    button: 'Quelque chose cloche',
    title: 'Quelque chose cloche',
    what: 'Que se passe-t-il ?',
    kinds: { stuck: 'Ça ne répond pas', read: 'C’est illisible', text: 'Texte mal écrit', sound: 'Pas de son', lost: 'On ne comprend pas', other: 'Autre chose' },
    where: 'Où ?',
    phone: 'Sur ce téléphone',
    tv: 'Sur la télé',
    more: 'Dites-le en une phrase, si vous voulez',
    sent: 'On envoie l’écran où vous étiez, l’affaire et le type d’appareil. Ni noms, ni code de la salle.',
    send: 'Envoyer',
    thanks: 'C’est envoyé. La partie est restée où elle était.',
    code: 'Signalement',
    later: 'Hors connexion : l’envoi se fera dès son retour.',
    setHint: 'Si quelque chose ne répond pas, est illisible ou mal écrit, signalez-le ici ou au bas de n’importe quelle tâche.',
    mine: 'Signalements envoyés depuis ce téléphone',
    copy: 'Copier les codes',
    copied: 'Codes copiés',
    crash: 'Quelque chose s’est cassé',
    crashText: 'C’est déjà signalé. La partie n’est pas perdue : revenez et continuez.',
    crashTask: 'Cette tâche s’est cassée. C’est déjà signalé ; rouvrez-la et continuez.',
    retry: 'Revenir',
  },
  pt: {
    button: 'Algo está mal',
    title: 'Algo está mal',
    what: 'O que se passa?',
    kinds: { stuck: 'Não responde', read: 'Não se lê', text: 'Texto mal escrito', sound: 'Não se ouve', lost: 'Não se percebe', other: 'Outra coisa' },
    where: 'Onde?',
    phone: 'Neste telemóvel',
    tv: 'Na televisão',
    more: 'Conte numa frase, se quiser',
    sent: 'Envia-se o ecrã em que estava, o caso e o tipo de aparelho. Nem nomes nem o código da sala.',
    send: 'Enviar aviso',
    thanks: 'Aviso enviado. A partida continua onde estava.',
    code: 'Aviso',
    later: 'Sem ligação: o aviso segue assim que voltar.',
    setHint: 'Se algo não responde, não se lê ou está mal escrito, envie-o daqui ou do fundo de qualquer tarefa.',
    mine: 'Avisos enviados deste telemóvel',
    copy: 'Copiar os códigos',
    copied: 'Códigos copiados',
    crash: 'Algo se partiu',
    crashText: 'O aviso já foi enviado. A partida não se perde: volte a entrar e continue.',
    crashTask: 'Esta tarefa falhou. O aviso já foi enviado; abra-a outra vez e continue.',
    retry: 'Voltar a entrar',
  },
  it: {
    button: 'Qualcosa non va',
    title: 'Qualcosa non va',
    what: 'Che succede?',
    kinds: { stuck: 'Non risponde', read: 'Non si legge', text: 'Testo sbagliato', sound: 'Non si sente', lost: 'Non si capisce', other: 'Altro' },
    where: 'Dove?',
    phone: 'Su questo telefono',
    tv: 'Sulla TV',
    more: 'Raccontalo in una frase, se vuoi',
    sent: 'Si inviano la schermata in cui eri, il caso e il tipo di dispositivo. Né nomi né codice della stanza.',
    send: 'Invia',
    thanks: 'Segnalazione inviata. La partita è rimasta dov’era.',
    code: 'Segnalazione',
    later: 'Senza connessione: partirà appena torna.',
    setHint: 'Se qualcosa non risponde, non si legge o è scritto male, segnalalo da qui o in fondo a qualsiasi compito.',
    mine: 'Segnalazioni inviate da questo telefono',
    copy: 'Copia i codici',
    copied: 'Codici copiati',
    crash: 'Si è rotto qualcosa',
    crashText: 'La segnalazione è già partita. La partita non si perde: rientra e continua.',
    crashTask: 'Questo compito si è rotto. La segnalazione è già partita; riaprilo e continua.',
    retry: 'Rientra',
  },
  de: {
    button: 'Etwas stimmt nicht',
    title: 'Etwas stimmt nicht',
    what: 'Was ist los?',
    kinds: { stuck: 'Reagiert nicht', read: 'Nicht lesbar', text: 'Text ist falsch', sound: 'Kein Ton', lost: 'Unverständlich', other: 'Etwas anderes' },
    where: 'Wo?',
    phone: 'Auf diesem Handy',
    tv: 'Auf dem Fernseher',
    more: 'Wenn du magst, in einem Satz',
    sent: 'Gesendet werden der Bildschirm, auf dem du warst, der Fall und die Art des Geräts. Keine Namen, kein Raumcode.',
    send: 'Melden',
    thanks: 'Gemeldet. Das Spiel ist genau dort, wo du warst.',
    code: 'Meldung',
    later: 'Keine Verbindung: Die Meldung geht raus, sobald sie wieder da ist.',
    setHint: 'Wenn etwas nicht reagiert, nicht lesbar oder falsch geschrieben ist, melde es hier oder am Ende jeder Aufgabe.',
    mine: 'Von diesem Handy gemeldet',
    copy: 'Codes kopieren',
    copied: 'Codes kopiert',
    crash: 'Etwas ist kaputtgegangen',
    crashText: 'Die Meldung ist schon raus. Das Spiel ist nicht verloren: Geh wieder hinein und mach weiter.',
    crashTask: 'Diese Aufgabe ist abgestürzt. Die Meldung ist schon raus; öffne sie noch einmal.',
    retry: 'Zurück ins Spiel',
  },
};
