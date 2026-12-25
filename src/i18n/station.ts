// Textos de «Vuestra comisaría» (fase 88).
import type { PerkId } from '../game/station';
import type { Lang } from '../game/types';

export interface StationText {
  title: string;
  /** Con la vitrina vacía. */
  empty: string;
  enter: string;
  loading: string;
  exit: string;
  look: string;
  keys: string;
  take: string;
  leave: string;
  see: string;
  close: string;
  /** Lo que falta para el siguiente mueble: {n} y {what}. */
  next: string;
  next1: string;
  full: string;
  count: string;
  times: string;
  team: string;
  together: string;
  together1: string;
  medal: string;
  no3d: string;
  /** En el resultado: {what} es el título del caso. */
  news: string;
  newsPerk: string;
  sign: string;
  perks: Record<PerkId, string>;
}

export const STATION: Record<Lang, StationText> = {
  es: {
    title: 'Vuestra comisaría',
    empty: 'El despacho está recién estrenado: cada caso que resolváis dejará un objeto en la vitrina.',
    enter: 'Entrar',
    loading: 'Abriendo la comisaría…',
    exit: 'Salir de la comisaría',
    look: 'Desliza para mirar',
    keys: 'WASD para andar · arrastra para mirar · E para coger',
    take: 'Coger',
    leave: 'Dejar en su sitio',
    see: 'Mirar',
    close: 'Cerrar',
    next: 'Con {n} casos más: {what}',
    next1: 'Con un caso más: {what}',
    full: 'El despacho está completo',
    count: '{n} objetos en la vitrina',
    times: 'Resuelto {n} veces',
    team: 'El equipo',
    together: '{n} casos',
    together1: '1 caso',
    medal: 'Campaña completada',
    no3d: 'Este aparato no puede abrir la comisaría en 3D. Tus casos siguen aquí abajo.',
    news: 'El recuerdo de «{what}» va a la vitrina de vuestra comisaría',
    newsPerk: 'Y llega algo nuevo al despacho: {what}',
    sign: 'COMISARÍA',
    perks: { coffee: 'una cafetera', plant: 'una planta', rug: 'una alfombra y una lámpara', fish: 'una pecera', sofa: 'un sofá', darts: 'una diana', neon: 'un letrero de neón' },
  },
  en: {
    title: 'Your precinct',
    empty: 'A brand-new office: every case you solve will leave an object in the cabinet.',
    enter: 'Go in',
    loading: 'Opening the precinct…',
    exit: 'Leave the precinct',
    look: 'Swipe to look around',
    keys: 'WASD to walk · drag to look · E to pick up',
    take: 'Pick up',
    leave: 'Put it back',
    see: 'Look',
    close: 'Close',
    next: '{n} more cases: {what}',
    next1: 'One more case: {what}',
    full: 'The office is complete',
    count: '{n} objects in the cabinet',
    times: 'Solved {n} times',
    team: 'The team',
    together: '{n} cases',
    together1: '1 case',
    medal: 'Campaign completed',
    no3d: 'This device can’t open the precinct in 3D. Your cases are still down here.',
    news: 'The keepsake from “{what}” goes into your precinct’s cabinet',
    newsPerk: 'And something new arrives at the office: {what}',
    sign: 'PRECINCT',
    perks: { coffee: 'a coffee machine', plant: 'a plant', rug: 'a rug and a lamp', fish: 'a fish tank', sofa: 'a sofa', darts: 'a dartboard', neon: 'a neon sign' },
  },
  fr: {
    title: 'Votre commissariat',
    empty: 'Un bureau tout neuf : chaque affaire résolue laissera un objet dans la vitrine.',
    enter: 'Entrer',
    loading: 'Ouverture du commissariat…',
    exit: 'Quitter le commissariat',
    look: 'Glissez pour regarder',
    keys: 'WASD pour marcher · glissez pour regarder · E pour prendre',
    take: 'Prendre',
    leave: 'Remettre à sa place',
    see: 'Regarder',
    close: 'Fermer',
    next: 'Encore {n} affaires : {what}',
    next1: 'Encore une affaire : {what}',
    full: 'Le bureau est complet',
    count: '{n} objets dans la vitrine',
    times: 'Résolue {n} fois',
    team: 'L’équipe',
    together: '{n} affaires',
    together1: '1 affaire',
    medal: 'Campagne terminée',
    no3d: 'Cet appareil ne peut pas ouvrir le commissariat en 3D. Vos affaires restent ici.',
    news: 'Le souvenir de « {what} » rejoint la vitrine de votre commissariat',
    newsPerk: 'Et du nouveau arrive au bureau : {what}',
    sign: 'COMMISSARIAT',
    perks: { coffee: 'une cafetière', plant: 'une plante', rug: 'un tapis et une lampe', fish: 'un aquarium', sofa: 'un canapé', darts: 'une cible de fléchettes', neon: 'une enseigne au néon' },
  },
  pt: {
    title: 'A vossa esquadra',
    empty: 'Um gabinete a estrear: cada caso que resolverem deixará um objeto na vitrina.',
    enter: 'Entrar',
    loading: 'A abrir a esquadra…',
    exit: 'Sair da esquadra',
    look: 'Desliza para olhar',
    keys: 'WASD para andar · arrasta para olhar · E para pegar',
    take: 'Pegar',
    leave: 'Pôr no sítio',
    see: 'Ver',
    close: 'Fechar',
    next: 'Com mais {n} casos: {what}',
    next1: 'Com mais um caso: {what}',
    full: 'O gabinete está completo',
    count: '{n} objetos na vitrina',
    times: 'Resolvido {n} vezes',
    team: 'A equipa',
    together: '{n} casos',
    together1: '1 caso',
    medal: 'Campanha concluída',
    no3d: 'Este aparelho não consegue abrir a esquadra em 3D. Os teus casos continuam aqui em baixo.',
    news: 'A recordação de «{what}» vai para a vitrina da vossa esquadra',
    newsPerk: 'E chega algo novo ao gabinete: {what}',
    sign: 'ESQUADRA',
    perks: { coffee: 'uma cafeteira', plant: 'uma planta', rug: 'um tapete e um candeeiro', fish: 'um aquário', sofa: 'um sofá', darts: 'um alvo de dardos', neon: 'um letreiro de néon' },
  },
  it: {
    title: 'Il vostro commissariato',
    empty: 'Un ufficio nuovo di zecca: ogni caso risolto lascerà un oggetto in vetrina.',
    enter: 'Entra',
    loading: 'Apertura del commissariato…',
    exit: 'Esci dal commissariato',
    look: 'Scorri per guardare',
    keys: 'WASD per camminare · trascina per guardare · E per prendere',
    take: 'Prendi',
    leave: 'Rimetti a posto',
    see: 'Guarda',
    close: 'Chiudi',
    next: 'Con altri {n} casi: {what}',
    next1: 'Con un altro caso: {what}',
    full: 'L’ufficio è completo',
    count: '{n} oggetti in vetrina',
    times: 'Risolto {n} volte',
    team: 'La squadra',
    together: '{n} casi',
    together1: '1 caso',
    medal: 'Campagna completata',
    no3d: 'Questo dispositivo non può aprire il commissariato in 3D. I tuoi casi restano qui sotto.',
    news: 'Il ricordo di «{what}» va nella vetrina del vostro commissariato',
    newsPerk: 'E arriva qualcosa di nuovo in ufficio: {what}',
    sign: 'COMMISSARIATO',
    perks: { coffee: 'una macchina del caffè', plant: 'una pianta', rug: 'un tappeto e una lampada', fish: 'un acquario', sofa: 'un divano', darts: 'un bersaglio per freccette', neon: 'un’insegna al neon' },
  },
  de: {
    title: 'Euer Revier',
    empty: 'Ein nagelneues Büro: Jeder gelöste Fall hinterlässt einen Gegenstand in der Vitrine.',
    enter: 'Eintreten',
    loading: 'Revier wird geöffnet…',
    exit: 'Revier verlassen',
    look: 'Wischen zum Umsehen',
    keys: 'WASD zum Gehen · ziehen zum Umsehen · E zum Nehmen',
    take: 'Nehmen',
    leave: 'Zurückstellen',
    see: 'Ansehen',
    close: 'Schließen',
    next: 'Noch {n} Fälle: {what}',
    next1: 'Noch ein Fall: {what}',
    full: 'Das Büro ist komplett',
    count: '{n} Gegenstände in der Vitrine',
    times: '{n}-mal gelöst',
    team: 'Das Team',
    together: '{n} Fälle',
    together1: '1 Fall',
    medal: 'Kampagne abgeschlossen',
    no3d: 'Dieses Gerät kann das Revier nicht in 3D öffnen. Deine Fälle sind weiterhin hier unten.',
    news: 'Das Andenken an „{what}“ kommt in die Vitrine eures Reviers',
    newsPerk: 'Und etwas Neues kommt ins Büro: {what}',
    sign: 'REVIER',
    perks: { coffee: 'eine Kaffeemaschine', plant: 'eine Pflanze', rug: 'ein Teppich und eine Lampe', fish: 'ein Aquarium', sofa: 'ein Sofa', darts: 'eine Dartscheibe', neon: 'ein Neonschild' },
  },
};
