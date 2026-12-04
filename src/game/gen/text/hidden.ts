// Generador, versión 8: el cuerpo escondido que aparece días después (insectos y contenido gástrico) en los seis
// idiomas. Lo de la tarea de insectos en sí está en insectText.ts.
import type { Lang } from '../../types.js';
import type { SettingId } from '../data.js';
import type { G } from './types.js';

export interface HiddenText {
  /** Dónde escondió el asesino el cuerpo, por escenario. */
  hideouts: Record<SettingId, string>;
  intro: (a: { victim: string; vg: G; occ: string; name: string; days: number; hideout: string; foundBy: string; time: string; weekday: string }) => string[];
  /** Parte inicial: cuándo y quién encontró el cuerpo. */
  reported: (days: number, time: string, by: string) => string;
  /** Cronología: el hallazgo, días después. */
  evFound: (by: string, days: number) => string;
  kFound: string;
  foundDays: (days: number) => string;
  bodyAmbient: string;
  kStomach: string;
  stomach: (pct: number) => string;
  kMeal: string;
  rule: string;
  title: string;
  question: string;
  hint1: string;
  hint: (pct: number, hours: string, meal: string) => string;
}

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

export const HIDDEN_TEXT: Record<Lang, HiddenText> = {
  es: {
    hideouts: {
      hotel: 'un trastero del sótano',
      yacht: 'el pañol de velas',
      mansion: 'la vieja leñera',
      theater: 'el foso del escenario',
      museum: 'un almacén de cajas de embalaje',
      train: 'el furgón de equipajes',
      lodge: 'el cobertizo de las raquetas',
      studio: 'el almacén de decorados',
    },
    intro: (a) => [
      `${a.time} del ${a.weekday}. Hace ${a.days} días que nadie ve a ${a.victim}, ${a.occ}, en ${a.name}: todos creían que se había ido sin despedirse.`,
      `Hasta que ${a.foundBy} sigue un olor dulzón hasta ${a.hideout}. ${a.victim} lleva días ${a.vg === 'f' ? 'muerta' : 'muerto'} allí, y las moscas han llegado antes que la policía.`,
    ],
    reported: (days, time, by) => `${days} días después, a las ${time}, ${by}`,
    evFound: (by, days) => `${cap(by)} encuentra el cuerpo, ${days} días después`,
    kFound: 'Hallazgo',
    foundDays: (days) => `${days} días después de la muerte`,
    bodyAmbient: 'La del lugar: lleva días muerto',
    kStomach: 'Contenido gástrico',
    stomach: (pct) => `Queda el ${pct} % de la última comida`,
    kMeal: 'Última comida (testigos)',
    rule: 'Regla del estómago: una comida tarda unas 5 horas en vaciarse. Cada 20 % que falta es 1 hora más desde que terminó de comer (con media hora de margen).',
    title: 'Contenido gástrico',
    question: 'Con lo que queda en el estómago, ¿hacia qué hora murió la víctima?',
    hint1: 'Mira cuánto queda de la última comida y a qué hora terminó.',
    hint: (pct, hours, meal) => `Queda el ${pct} %: falta el ${100 - pct} %, que son ${hours} horas después de las ${meal}.`,
  },
  en: {
    hideouts: {
      hotel: 'a basement storeroom',
      yacht: 'the sail locker',
      mansion: 'the old woodshed',
      theater: 'the pit under the stage',
      museum: 'a store full of packing crates',
      train: 'the luggage van',
      lodge: 'the snowshoe shed',
      studio: 'the scenery store',
    },
    intro: (a) => [
      `${a.time}, ${a.weekday}. Nobody at ${a.name} has seen ${a.victim}, ${a.occ}, for ${a.days} days: everyone thought ${a.vg === 'f' ? 'she' : 'he'} had left without a word.`,
      `Until ${a.foundBy} follows a sweetish smell to ${a.hideout}. ${a.victim} has been dead there for days, and the flies got there before the police.`,
    ],
    reported: (days, time, by) => `${days} days later, at ${time}, ${by}`,
    evFound: (by, days) => `${cap(by)} finds the body, ${days} days later`,
    kFound: 'Found',
    foundDays: (days) => `${days} days after death`,
    bodyAmbient: 'Same as the surroundings: dead for days',
    kStomach: 'Stomach contents',
    stomach: (pct) => `${pct}% of the last meal remains`,
    kMeal: 'Last meal (witnesses)',
    rule: 'Stomach rule: a meal takes about 5 hours to leave the stomach. Every 20% that is gone is 1 more hour since the meal ended (give or take half an hour).',
    title: 'Stomach contents',
    question: 'From what is left in the stomach, around what time did the victim die?',
    hint1: 'Check how much of the last meal is left and when it ended.',
    hint: (pct, hours, meal) => `${pct}% is left: ${100 - pct}% is gone, which is ${hours} hours after ${meal}.`,
  },
  fr: {
    hideouts: {
      hotel: 'un débarras du sous-sol',
      yacht: 'la soute à voiles',
      mansion: 'le vieux bûcher',
      theater: 'les dessous de la scène',
      museum: 'une réserve pleine de caisses',
      train: 'le fourgon à bagages',
      lodge: 'l’abri des raquettes',
      studio: 'le stock de décors',
    },
    intro: (a) => [
      `${a.time}, ${a.weekday}. Depuis ${a.days} jours, personne n’a vu ${a.victim}, ${a.occ} : on croyait qu’${a.vg === 'f' ? 'elle' : 'il'} était parti${a.vg === 'f' ? 'e' : ''} sans prévenir.`,
      `Jusqu’à ce que ${a.foundBy} suive une odeur douceâtre jusqu’à ${a.hideout}. ${a.victim} y est mort${a.vg === 'f' ? 'e' : ''} depuis des jours, et les mouches sont arrivées avant la police.`,
    ],
    reported: (days, time, by) => `${days} jours plus tard, à ${time}, ${by}`,
    evFound: (by, days) => `${cap(by)} découvre le corps, ${days} jours plus tard`,
    kFound: 'Découverte',
    foundDays: (days) => `${days} jours après la mort`,
    bodyAmbient: 'Celle du lieu : mort depuis des jours',
    kStomach: 'Contenu gastrique',
    stomach: (pct) => `Il reste ${pct} % du dernier repas`,
    kMeal: 'Dernier repas (témoins)',
    rule: 'Règle de l’estomac : un repas met environ 5 heures à quitter l’estomac. Chaque tranche de 20 % disparue fait 1 heure de plus depuis la fin du repas (à une demi-heure près).',
    title: 'Contenu gastrique',
    question: 'D’après ce qui reste dans l’estomac, vers quelle heure la victime est-elle morte ?',
    hint1: 'Regardez ce qui reste du dernier repas et quand il s’est terminé.',
    hint: (pct, hours, meal) => `Il reste ${pct} % : ${100 - pct} % ont disparu, soit ${hours} heures après ${meal}.`,
  },
  pt: {
    hideouts: {
      hotel: 'uma arrecadação da cave',
      yacht: 'o paiol das velas',
      mansion: 'o velho telheiro da lenha',
      theater: 'o fosso do palco',
      museum: 'um armazém cheio de caixotes',
      train: 'o furgão das bagagens',
      lodge: 'o barracão das raquetes',
      studio: 'o armazém de cenários',
    },
    intro: (a) => [
      `${a.time} de ${a.weekday}. Há ${a.days} dias que ninguém vê ${a.victim}, ${a.occ}: todos julgavam que se tinha ido embora sem se despedir.`,
      `Até que ${a.foundBy} segue um cheiro adocicado até ${a.hideout}. ${a.victim} está ali ${a.vg === 'f' ? 'morta' : 'morto'} há dias, e as moscas chegaram antes da polícia.`,
    ],
    reported: (days, time, by) => `${days} dias depois, às ${time}, ${by}`,
    evFound: (by, days) => `${cap(by)} encontra o corpo, ${days} dias depois`,
    kFound: 'Descoberta',
    foundDays: (days) => `${days} dias depois da morte`,
    bodyAmbient: 'A do local: está morto há dias',
    kStomach: 'Conteúdo gástrico',
    stomach: (pct) => `Resta ${pct} % da última refeição`,
    kMeal: 'Última refeição (testemunhas)',
    rule: 'Regra do estômago: uma refeição demora cerca de 5 horas a sair do estômago. Cada 20 % que falta é mais 1 hora desde que acabou de comer (com meia hora de margem).',
    title: 'Conteúdo gástrico',
    question: 'Pelo que resta no estômago, por volta de que horas morreu a vítima?',
    hint1: 'Vê quanto resta da última refeição e a que horas acabou.',
    hint: (pct, hours, meal) => `Resta ${pct} %: falta ${100 - pct} %, ou seja, ${hours} horas depois das ${meal}.`,
  },
  it: {
    hideouts: {
      hotel: 'un ripostiglio nel seminterrato',
      yacht: 'il gavone delle vele',
      mansion: 'la vecchia legnaia',
      theater: 'il sottopalco',
      museum: 'un magazzino pieno di casse',
      train: 'il bagagliaio',
      lodge: 'il capanno delle ciaspole',
      studio: 'il magazzino delle scenografie',
    },
    intro: (a) => [
      `${a.time} di ${a.weekday}. Da ${a.days} giorni nessuno vede ${a.victim}, ${a.occ}: tutti pensavano che se ne fosse ${a.vg === 'f' ? 'andata' : 'andato'} senza salutare.`,
      `Finché ${a.foundBy} segue un odore dolciastro fino a ${a.hideout}. ${a.victim} è ${a.vg === 'f' ? 'morta' : 'morto'} lì da giorni, e le mosche sono arrivate prima della polizia.`,
    ],
    reported: (days, time, by) => `${days} giorni dopo, alle ${time}, ${by}`,
    evFound: (by, days) => `${cap(by)} trova il corpo, ${days} giorni dopo`,
    kFound: 'Ritrovamento',
    foundDays: (days) => `${days} giorni dopo la morte`,
    bodyAmbient: 'Quella del luogo: morto da giorni',
    kStomach: 'Contenuto gastrico',
    stomach: (pct) => `Resta il ${pct}% dell’ultimo pasto`,
    kMeal: 'Ultimo pasto (testimoni)',
    rule: 'Regola dello stomaco: un pasto impiega circa 5 ore a lasciare lo stomaco. Ogni 20% che manca è 1 ora in più dalla fine del pasto (con mezz’ora di margine).',
    title: 'Contenuto gastrico',
    question: 'Da quello che resta nello stomaco, verso che ora è morta la vittima?',
    hint1: 'Guarda quanto resta dell’ultimo pasto e a che ora è finito.',
    hint: (pct, hours, meal) => `Resta il ${pct}%: manca il ${100 - pct}%, cioè ${hours} ore dopo le ${meal}.`,
  },
  de: {
    hideouts: {
      hotel: 'einen Abstellraum im Keller',
      yacht: 'die Segelkammer',
      mansion: 'den alten Holzschuppen',
      theater: 'die Unterbühne',
      museum: 'ein Lager voller Transportkisten',
      train: 'den Gepäckwagen',
      lodge: 'den Schneeschuhschuppen',
      studio: 'das Kulissenlager',
    },
    intro: (a) => [
      `${a.weekday}, ${a.time} Uhr. Seit ${a.days} Tagen hat niemand ${a.victim} gesehen, ${a.occ}: Alle dachten, ${a.vg === 'f' ? 'sie' : 'er'} sei ohne Abschied abgereist.`,
      `Bis ${a.foundBy} einem süßlichen Geruch in ${a.hideout} folgt. ${a.victim} liegt dort seit Tagen tot, und die Fliegen waren vor der Polizei da.`,
    ],
    reported: (days, time, by) => `${days} Tage später, ${time} Uhr, ${by}`,
    evFound: (by, days) => `${cap(by)} findet die Leiche, ${days} Tage später`,
    kFound: 'Fund',
    foundDays: (days) => `${days} Tage nach dem Tod`,
    bodyAmbient: 'Wie die Umgebung: seit Tagen tot',
    kStomach: 'Mageninhalt',
    stomach: (pct) => `${pct} % der letzten Mahlzeit sind noch da`,
    kMeal: 'Letzte Mahlzeit (Zeugen)',
    rule: 'Magenregel: Eine Mahlzeit braucht etwa 5 Stunden, um den Magen zu verlassen. Je 20 %, die fehlen, ist es 1 Stunde später als das Ende der Mahlzeit (auf eine halbe Stunde genau).',
    title: 'Mageninhalt',
    question: 'Nach dem, was im Magen übrig ist: Gegen wie viel Uhr starb das Opfer?',
    hint1: 'Sieh nach, wie viel von der letzten Mahlzeit übrig ist und wann sie endete.',
    hint: (pct, hours, meal) => `${pct} % sind übrig: ${100 - pct} % fehlen, also ${hours} Stunden nach ${meal} Uhr.`,
  },
};
