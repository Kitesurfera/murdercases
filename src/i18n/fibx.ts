// Textos de pelos y fibras de la fase 71 (la cinta, el microscopio, las bandejas y los mechones), en los seis idiomas.
import type { Lang } from '../game/types';

export type FibreTray = 'victim' | 'animal' | 'cloth' | 'other';

export interface FibxText {
  tape: string;
  got: string;
  scopeAuto: string;
  scopeManual: string;
  root: string;
  end: string;
  trace: string;
  /** Lo que se ve al llegar a la raíz (en automático). */
  saw: { pulled: string; shed: string; fibre: string; animal: string };
  trays: Record<FibreTray, string>;
  /** Por qué no va en esa bandeja. */
  why: { fibre: string; animal: string; human: string; victim: string; pulled: string; other: string };
  pulledQ: string;
  shed: string;
  lock: string;
  same: string;
  diff: string;
  hair: string;
  sample: string;
  submit: string;
}

export const FIBX: Record<Lang, FibxText> = {
  es: {
    tape: 'Pasa la cinta por la manga: se lleva todo lo que haya pegado.',
    got: '{n} de {t}',
    scopeAuto: 'Toca un resto y arrástralo hasta el final para verle la raíz.',
    scopeManual: 'Toca un resto, arrástralo hasta verle la raíz y ponlo en su bandeja.',
    root: 'raíz',
    end: 'punta',
    trace: 'Resto {n}',
    saw: { pulled: 'Arrancado: trae piel pegada', shed: 'Se cayó solo: raíz redonda', fibre: 'Sin raíz: es un hilo', animal: 'Por dentro, una escalera: es de animal' },
    trays: { victim: 'De la víctima', animal: 'De un animal', cloth: 'De su ropa', other: 'De otra persona' },
    why: {
      fibre: 'No tiene raíz: es un hilo.',
      animal: 'Por dentro parece una escalera: es de animal.',
      human: 'Tiene raíz y por dentro es liso: es de persona.',
      victim: 'Es del color de la víctima y se cayó solo.',
      pulled: 'Mira la raíz: lo arrancaron. No es de la víctima.',
      other: 'No es del color de la víctima.',
    },
    pulledQ: '¿Cuál de estos arrancaron de un tirón?',
    shed: 'Ese se cayó solo: su raíz es redonda.',
    lock: 'Prueba los mechones junto al pelo.',
    same: '¡Iguales!',
    diff: 'No es ese',
    hair: 'El pelo',
    sample: 'El mechón',
    submit: 'Es de este color',
  },
  en: {
    tape: 'Run the tape along the sleeve: it picks up everything stuck to it.',
    got: '{n} of {t}',
    scopeAuto: 'Tap a trace and drag it to the end to see its root.',
    scopeManual: 'Tap a trace, drag it until you see the root and put it in its tray.',
    root: 'root',
    end: 'tip',
    trace: 'Trace {n}',
    saw: { pulled: 'Pulled out: skin still on it', shed: 'Fell out by itself: round root', fibre: 'No root: it’s a thread', animal: 'A ladder inside: it’s from an animal' },
    trays: { victim: 'The victim’s', animal: 'An animal’s', cloth: 'From their clothes', other: 'Someone else’s' },
    why: {
      fibre: 'It has no root: it’s a thread.',
      animal: 'It looks like a ladder inside: it’s from an animal.',
      human: 'It has a root and is smooth inside: it’s human.',
      victim: 'It’s the victim’s colour and fell out by itself.',
      pulled: 'Look at the root: it was pulled out. It isn’t the victim’s.',
      other: 'It isn’t the victim’s colour.',
    },
    pulledQ: 'Which of these was yanked out?',
    shed: 'That one fell out by itself: its root is round.',
    lock: 'Try the locks next to the hair.',
    same: 'They match!',
    diff: 'Not that one',
    hair: 'The hair',
    sample: 'The lock',
    submit: 'It’s this colour',
  },
  fr: {
    tape: 'Passez le ruban sur la manche : il emporte tout ce qui y est collé.',
    got: '{n} sur {t}',
    scopeAuto: 'Touchez une trace et faites-la glisser jusqu’au bout pour voir sa racine.',
    scopeManual: 'Touchez une trace, faites-la glisser jusqu’à la racine et mettez-la dans son bac.',
    root: 'racine',
    end: 'pointe',
    trace: 'Trace {n}',
    saw: { pulled: 'Arraché : de la peau y est collée', shed: 'Tombé tout seul : racine ronde', fibre: 'Pas de racine : c’est un fil', animal: 'Une échelle à l’intérieur : c’est un poil d’animal' },
    trays: { victim: 'De la victime', animal: 'D’un animal', cloth: 'De ses vêtements', other: 'De quelqu’un d’autre' },
    why: {
      fibre: 'Pas de racine : c’est un fil.',
      animal: 'L’intérieur ressemble à une échelle : c’est un poil d’animal.',
      human: 'Il a une racine et l’intérieur est lisse : c’est humain.',
      victim: 'Il a la couleur de la victime et est tombé tout seul.',
      pulled: 'Regardez la racine : on l’a arraché. Il n’est pas à la victime.',
      other: 'Ce n’est pas la couleur de la victime.',
    },
    pulledQ: 'Lequel a été arraché d’un coup ?',
    shed: 'Celui-là est tombé tout seul : sa racine est ronde.',
    lock: 'Essayez les mèches à côté du cheveu.',
    same: 'Identiques !',
    diff: 'Pas celle-là',
    hair: 'Le cheveu',
    sample: 'La mèche',
    submit: 'C’est cette couleur',
  },
  pt: {
    tape: 'Passa a fita pela manga: leva tudo o que lá estiver colado.',
    got: '{n} de {t}',
    scopeAuto: 'Toca num vestígio e arrasta-o até ao fim para lhe veres a raiz.',
    scopeManual: 'Toca num vestígio, arrasta-o até veres a raiz e põe-no no seu tabuleiro.',
    root: 'raiz',
    end: 'ponta',
    trace: 'Vestígio {n}',
    saw: { pulled: 'Arrancado: traz pele agarrada', shed: 'Caiu sozinho: raiz redonda', fibre: 'Sem raiz: é um fio', animal: 'Por dentro, uma escada: é de animal' },
    trays: { victim: 'Da vítima', animal: 'De um animal', cloth: 'Da roupa dela', other: 'De outra pessoa' },
    why: {
      fibre: 'Não tem raiz: é um fio.',
      animal: 'Por dentro parece uma escada: é de animal.',
      human: 'Tem raiz e por dentro é liso: é de pessoa.',
      victim: 'É da cor da vítima e caiu sozinho.',
      pulled: 'Vê a raiz: foi arrancado. Não é da vítima.',
      other: 'Não é da cor da vítima.',
    },
    pulledQ: 'Qual destes foi arrancado de um puxão?',
    shed: 'Esse caiu sozinho: a raiz é redonda.',
    lock: 'Experimenta as madeixas junto ao cabelo.',
    same: 'Iguais!',
    diff: 'Não é essa',
    hair: 'O cabelo',
    sample: 'A madeixa',
    submit: 'É desta cor',
  },
  it: {
    tape: 'Passa il nastro sulla manica: porta via tutto quello che c’è attaccato.',
    got: '{n} di {t}',
    scopeAuto: 'Tocca una traccia e trascinala fino in fondo per vederne la radice.',
    scopeManual: 'Tocca una traccia, trascinala finché non vedi la radice e mettila nella sua vaschetta.',
    root: 'radice',
    end: 'punta',
    trace: 'Traccia {n}',
    saw: { pulled: 'Strappato: ha ancora la pelle attaccata', shed: 'Caduto da solo: radice tonda', fibre: 'Senza radice: è un filo', animal: 'Dentro c’è una scala: è di un animale' },
    trays: { victim: 'Della vittima', animal: 'Di un animale', cloth: 'Dei suoi vestiti', other: 'Di un’altra persona' },
    why: {
      fibre: 'Non ha radice: è un filo.',
      animal: 'Dentro sembra una scala: è di un animale.',
      human: 'Ha la radice e dentro è liscio: è umano.',
      victim: 'È del colore della vittima ed è caduto da solo.',
      pulled: 'Guarda la radice: l’hanno strappato. Non è della vittima.',
      other: 'Non è del colore della vittima.',
    },
    pulledQ: 'Quale di questi è stato strappato?',
    shed: 'Quello è caduto da solo: ha la radice tonda.',
    lock: 'Prova le ciocche accanto al capello.',
    same: 'Uguali!',
    diff: 'Non è questa',
    hair: 'Il capello',
    sample: 'La ciocca',
    submit: 'È di questo colore',
  },
  de: {
    tape: 'Zieh das Klebeband über den Ärmel: Es nimmt alles mit, was dort hängt.',
    got: '{n} von {t}',
    scopeAuto: 'Tippe eine Spur an und zieh sie bis ans Ende, um die Wurzel zu sehen.',
    scopeManual: 'Tippe eine Spur an, zieh sie bis zur Wurzel und leg sie in ihre Schale.',
    root: 'Wurzel',
    end: 'Spitze',
    trace: 'Spur {n}',
    saw: { pulled: 'Ausgerissen: Haut hängt noch daran', shed: 'Von selbst ausgefallen: runde Wurzel', fibre: 'Keine Wurzel: ein Faden', animal: 'Innen eine Leiter: vom Tier' },
    trays: { victim: 'Vom Opfer', animal: 'Von einem Tier', cloth: 'Von der Kleidung', other: 'Von jemand anderem' },
    why: {
      fibre: 'Keine Wurzel: Das ist ein Faden.',
      animal: 'Innen sieht es aus wie eine Leiter: Es ist vom Tier.',
      human: 'Es hat eine Wurzel und ist innen glatt: Es ist vom Menschen.',
      victim: 'Es hat die Farbe des Opfers und ist von selbst ausgefallen.',
      pulled: 'Sieh dir die Wurzel an: Es wurde ausgerissen. Es ist nicht vom Opfer.',
      other: 'Das ist nicht die Haarfarbe des Opfers.',
    },
    pulledQ: 'Welches davon wurde ausgerissen?',
    shed: 'Das ist von selbst ausgefallen: Die Wurzel ist rund.',
    lock: 'Halte die Strähnen neben das Haar.',
    same: 'Gleich!',
    diff: 'Die nicht',
    hair: 'Das Haar',
    sample: 'Die Strähne',
    submit: 'Es ist diese Farbe',
  },
};
