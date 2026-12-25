// Fase 76: lo que pasa cuando se acusa a quien no fue (en la tele, tres planos; en el móvil, su ficha).
import type { Lang } from '../game/types';

export interface WrongText {
  /** Rótulo del primer plano. */
  later: string;
  /** Lo que lee el narrador en la sala. */
  room: string;
  /** La prueba que le exculpa: estaba en el tablón, la guardaba alguien o falta por encontrar. */
  board: string;
  kept: string;
  keptBy: string;
  missing: string;
  missingBy: string;
  /** El periódico. */
  paper: string;
  free: string;
  headline: string;
  sub: string;
  left: string;
}

export const WRONG: Record<Lang, WrongText> = {
  es: {
    later: 'Dos horas después',
    room: '{name} lo niega todo. Y esta vez, dice la verdad.',
    board: 'La prueba estaba en vuestro tablón',
    kept: 'Alguien del equipo tenía la prueba',
    keptBy: 'La guarda {name}: que os la cuente.',
    missing: 'Os falta la prueba que lo demuestra',
    missingBy: 'La tiene pendiente: {role}.',
    paper: 'Sucesos',
    free: 'En libertad',
    headline: 'La policía se equivoca',
    sub: '{name} vuelve a casa. Quien mató a {victim} sigue en la calle.',
    left: 'Os queda una acusación',
  },
  en: {
    later: 'Two hours later',
    room: '{name} denies everything. And this time, it is the truth.',
    board: 'The proof was on your board',
    kept: 'Someone on the team had the proof',
    keptBy: '{name} is keeping it: ask to hear it.',
    missing: 'You are missing the proof',
    missingBy: 'Still to be done by: {role}.',
    paper: 'Crime Desk',
    free: 'Released',
    headline: 'Police get it wrong',
    sub: '{name} goes home. Whoever killed {victim} is still out there.',
    left: 'You have one accusation left',
  },
  fr: {
    later: 'Deux heures plus tard',
    room: '{name} nie tout. Et cette fois, c’est la vérité.',
    board: 'La preuve était sur votre tableau',
    kept: 'Quelqu’un de l’équipe avait la preuve',
    keptBy: 'C’est {name} qui la garde : demandez-la.',
    missing: 'Il vous manque la preuve',
    missingBy: 'Encore à faire : {role}.',
    paper: 'Faits divers',
    free: 'En liberté',
    headline: 'La police se trompe',
    sub: '{name} rentre à la maison. Qui a tué {victim} court toujours.',
    left: 'Il vous reste une accusation',
  },
  pt: {
    later: 'Duas horas depois',
    room: '{name} nega tudo. E desta vez, diz a verdade.',
    board: 'A prova estava no vosso quadro',
    kept: 'Alguém da equipa tinha a prova',
    keptBy: 'Está com {name}: que vos conte.',
    missing: 'Falta-vos a prova que o demonstra',
    missingBy: 'Ainda por fazer: {role}.',
    paper: 'Casos de Polícia',
    free: 'Em liberdade',
    headline: 'A polícia enganou-se',
    sub: '{name} volta para casa. Quem matou {victim} continua à solta.',
    left: 'Resta-vos uma acusação',
  },
  it: {
    later: 'Due ore dopo',
    room: '{name} nega tutto. E stavolta dice la verità.',
    board: 'La prova era sulla vostra bacheca',
    kept: 'Qualcuno della squadra aveva la prova',
    keptBy: 'La tiene {name}: fatevela raccontare.',
    missing: 'Vi manca la prova che lo dimostra',
    missingBy: 'Ancora da fare: {role}.',
    paper: 'Cronaca nera',
    free: 'In libertà',
    headline: 'La polizia si sbaglia',
    sub: '{name} torna a casa. Chi ha ucciso {victim} è ancora in giro.',
    left: 'Vi resta un’accusa',
  },
  de: {
    later: 'Zwei Stunden später',
    room: '{name} streitet alles ab. Und diesmal ist es die Wahrheit.',
    board: 'Der Beweis hing an eurer Pinnwand',
    kept: 'Jemand im Team hatte den Beweis',
    keptBy: '{name} hat ihn: Lasst ihn euch erzählen.',
    missing: 'Euch fehlt der Beweis dafür',
    missingBy: 'Noch offen: {role}.',
    paper: 'Polizeibericht',
    free: 'Wieder frei',
    headline: 'Die Polizei irrt sich',
    sub: '{name} darf nach Hause. Wer {victim} getötet hat, läuft noch frei herum.',
    left: 'Ihr habt noch eine Anklage',
  },
};
