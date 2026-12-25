// Textos de la herramienta de insectos de la fase 68 (comparar la mosca, la línea de la vida y rebobinar el calor), en
// los seis idiomas. Los nombres de las especies y lo que se explica en la Academia siguen en strings.ts (`ins`).
import type { FlyStage, Lang } from '../game/types';

interface InsxText {
  /** Paso 1: la mosca */
  flyHelp: string;
  caught: string;
  box: string;
  noMatch: string;
  diff: { metallic: string; color: string; bands: string };
  isFly: string;
  /** Paso 2: las larvas */
  dishHelp: string;
  look: string;
  marks: [string, string, string, string];
  crop: string;
  empty: string;
  line: string;
  wrongSlot: string;
  measure: string;
  ruler: string;
  notEnd: string;
  oldest: string;
  stages: Record<FlyStage, string>;
  /** Paso 3: rebobinar */
  scene: string;
  adjust: string;
  same: string;
  wrongAdjust: string;
  rewind: string;
  threshold: string;
  heat: string;
  now: string;
  larva: string;
  eggs: string;
  born: string;
  before: string;
  back: string;
  forward: string;
  drag: string;
  sign: string;
  signEmpty: string;
}

export const INSX: Record<Lang, InsxText> = {
  es: {
    flyHelp: 'Media mosca es la que atrapaste. Toca una de la caja y mira si las dos mitades casan.',
    caught: 'La atrapada',
    box: 'Caja de moscas del laboratorio',
    noMatch: 'No casan.',
    diff: { metallic: 'Una brilla como el metal y la otra no.', color: 'No son del mismo color.', bands: 'Una tiene rayas oscuras en la barriga y la otra no.' },
    isFly: 'Es la misma: {sp}',
    dishHelp: 'Toca un plato para ponerlo bajo la lupa. Las rayitas de atrás dicen su edad.',
    look: 'Plato {n}',
    marks: ['Sin rayitas', '1 rayita', '2 rayitas', '3 rayitas'],
    crop: 'Aún come: tiene la mancha oscura del buche',
    empty: 'Ya no come: el buche está vacío',
    line: '¿En qué edad la pones?',
    wrongSlot: 'No cuadra con lo que se ve en la lupa.',
    measure: 'Cuanto más larga, más vieja. Lleva la marca hasta la punta de la larva.',
    ruler: 'Marca de la regla',
    notEnd: 'La marca no está en la punta.',
    oldest: 'La más vieja es la del plato {n}. Es la que cuenta: fue de las primeras en nacer.',
    stages: { egg: 'Huevo', l1: 'Recién nacida', l2: 'Pequeña', l3: 'Grande', post: 'Ya no come', pupa: 'Cápsula' },
    scene: 'Dónde estaba el cuerpo',
    adjust: '¿Qué temperatura había allí?',
    same: 'La de la calle',
    wrongAdjust: 'Vuelve a leer dónde estaba el cuerpo.',
    rewind: 'Arrastra hacia la izquierda para volver atrás en el tiempo. La larva encoge hasta que solo quedan huevos.',
    threshold: 'por debajo no crece',
    heat: 'Calor',
    now: 'La recogida',
    larva: 'Todavía es una larva: sigue atrás.',
    eggs: '¡Huevos recién puestos!',
    born: '¡Recién nacida!',
    before: 'Aquí aún no había moscas: te has pasado.',
    back: 'Atrás 6 horas',
    forward: 'Adelante 6 horas',
    drag: 'Rebobinar el tiempo',
    sign: 'Llegaron: {b}',
    signEmpty: 'Rebobina hasta los huevos',
  },
  en: {
    flyHelp: 'Half of this fly is the one you caught. Tap one from the box and see if the two halves match.',
    caught: 'The caught one',
    box: 'The lab’s box of flies',
    noMatch: 'They don’t match.',
    diff: { metallic: 'One shines like metal and the other doesn’t.', color: 'They aren’t the same colour.', bands: 'One has dark stripes on its belly and the other doesn’t.' },
    isFly: 'It’s the same: {sp}',
    dishHelp: 'Tap a dish to put it under the lens. The little slits at the back tell its age.',
    look: 'Dish {n}',
    marks: ['No slits', '1 slit', '2 slits', '3 slits'],
    crop: 'Still feeding: you can see the dark patch of its crop',
    empty: 'No longer feeding: the crop is empty',
    line: 'Which age does it go in?',
    wrongSlot: 'That doesn’t fit what the lens shows.',
    measure: 'The longer, the older. Take the marker to the tip of the larva.',
    ruler: 'Ruler marker',
    notEnd: 'The marker isn’t at the tip.',
    oldest: 'The oldest is the one in dish {n}. That’s the one that counts: it was among the first to hatch.',
    stages: { egg: 'Egg', l1: 'Newborn', l2: 'Small', l3: 'Large', post: 'Not feeding', pupa: 'Capsule' },
    scene: 'Where the body was',
    adjust: 'What was the temperature there?',
    same: 'Same as outside',
    wrongAdjust: 'Read again where the body was.',
    rewind: 'Drag left to go back in time. The larva shrinks until only eggs are left.',
    threshold: 'no growth below this',
    heat: 'Heat',
    now: 'Collection',
    larva: 'Still a larva: keep going back.',
    eggs: 'Freshly laid eggs!',
    born: 'Just born!',
    before: 'There were no flies here yet: you’ve gone too far.',
    back: 'Back 6 hours',
    forward: 'Forward 6 hours',
    drag: 'Rewind time',
    sign: 'They arrived: {b}',
    signEmpty: 'Rewind to the eggs',
  },
  fr: {
    flyHelp: 'Une moitié est la mouche que tu as attrapée. Touche-en une dans la boîte et regarde si les deux moitiés vont ensemble.',
    caught: 'L’attrapée',
    box: 'La boîte à mouches du labo',
    noMatch: 'Elles ne vont pas ensemble.',
    diff: { metallic: 'L’une brille comme du métal, l’autre non.', color: 'Elles ne sont pas de la même couleur.', bands: 'L’une a des rayures sombres sur le ventre, l’autre non.' },
    isFly: 'C’est la même : {sp}',
    dishHelp: 'Touche une boîte pour la mettre sous la loupe. Les petites fentes à l’arrière disent son âge.',
    look: 'Boîte {n}',
    marks: ['Aucune fente', '1 fente', '2 fentes', '3 fentes'],
    crop: 'Elle mange encore : on voit la tache sombre du jabot',
    empty: 'Elle ne mange plus : le jabot est vide',
    line: 'À quel âge la mets-tu ?',
    wrongSlot: 'Ça ne va pas avec ce que montre la loupe.',
    measure: 'Plus elle est longue, plus elle est vieille. Amène le repère au bout de la larve.',
    ruler: 'Repère de la règle',
    notEnd: 'Le repère n’est pas au bout.',
    oldest: 'La plus vieille est celle de la boîte {n}. C’est elle qui compte : elle est née parmi les premières.',
    stages: { egg: 'Œuf', l1: 'Née', l2: 'Petite', l3: 'Grande', post: 'Ne mange plus', pupa: 'Capsule' },
    scene: 'Où était le corps',
    adjust: 'Quelle température faisait-il là ?',
    same: 'Celle de la rue',
    wrongAdjust: 'Relis où était le corps.',
    rewind: 'Fais glisser vers la gauche pour remonter le temps. La larve rétrécit jusqu’à ce qu’il ne reste que des œufs.',
    threshold: 'en dessous, elle ne grandit pas',
    heat: 'Chaleur',
    now: 'La collecte',
    larva: 'C’est encore une larve : remonte encore.',
    eggs: 'Des œufs tout juste pondus !',
    born: 'Elle vient de naître !',
    before: 'Il n’y avait pas encore de mouches : c’est trop loin.',
    back: 'Reculer de 6 heures',
    forward: 'Avancer de 6 heures',
    drag: 'Remonter le temps',
    sign: 'Arrivées : {b}',
    signEmpty: 'Remonte jusqu’aux œufs',
  },
  pt: {
    flyHelp: 'Metade é a mosca que apanhaste. Toca numa da caixa e vê se as duas metades encaixam.',
    caught: 'A apanhada',
    box: 'Caixa de moscas do laboratório',
    noMatch: 'Não encaixam.',
    diff: { metallic: 'Uma brilha como metal e a outra não.', color: 'Não são da mesma cor.', bands: 'Uma tem riscas escuras na barriga e a outra não.' },
    isFly: 'É a mesma: {sp}',
    dishHelp: 'Toca num prato para o pôr à lupa. As fendas de trás dizem a idade.',
    look: 'Prato {n}',
    marks: ['Sem fendas', '1 fenda', '2 fendas', '3 fendas'],
    crop: 'Ainda come: vê-se a mancha escura do papo',
    empty: 'Já não come: o papo está vazio',
    line: 'Em que idade a pões?',
    wrongSlot: 'Não condiz com o que se vê na lupa.',
    measure: 'Quanto mais comprida, mais velha. Leva a marca até à ponta da larva.',
    ruler: 'Marca da régua',
    notEnd: 'A marca não está na ponta.',
    oldest: 'A mais velha é a do prato {n}. É a que conta: foi das primeiras a nascer.',
    stages: { egg: 'Ovo', l1: 'Recém nascida', l2: 'Pequena', l3: 'Grande', post: 'Já não come', pupa: 'Cápsula' },
    scene: 'Onde estava o corpo',
    adjust: 'Que temperatura havia lá?',
    same: 'A da rua',
    wrongAdjust: 'Volta a ler onde estava o corpo.',
    rewind: 'Arrasta para a esquerda para voltar atrás no tempo. A larva encolhe até só restarem ovos.',
    threshold: 'abaixo disto não cresce',
    heat: 'Calor',
    now: 'A recolha',
    larva: 'Ainda é uma larva: continua para trás.',
    eggs: 'Ovos acabados de pôr!',
    born: 'Acabada de nascer!',
    before: 'Aqui ainda não havia moscas: foste longe demais.',
    back: 'Recuar 6 horas',
    forward: 'Avançar 6 horas',
    drag: 'Rebobinar o tempo',
    sign: 'Chegaram: {b}',
    signEmpty: 'Rebobina até aos ovos',
  },
  it: {
    flyHelp: 'Metà è la mosca che hai preso. Toccane una nella scatola e guarda se le due metà combaciano.',
    caught: 'Quella presa',
    box: 'La scatola di mosche del laboratorio',
    noMatch: 'Non combaciano.',
    diff: { metallic: 'Una brilla come il metallo e l’altra no.', color: 'Non sono dello stesso colore.', bands: 'Una ha strisce scure sulla pancia e l’altra no.' },
    isFly: 'È la stessa: {sp}',
    dishHelp: 'Tocca un piatto per metterlo sotto la lente. Le fessure sul retro dicono l’età.',
    look: 'Piatto {n}',
    marks: ['Nessuna fessura', '1 fessura', '2 fessure', '3 fessure'],
    crop: 'Mangia ancora: si vede la macchia scura del gozzo',
    empty: 'Non mangia più: il gozzo è vuoto',
    line: 'A quale età la metti?',
    wrongSlot: 'Non va d’accordo con quello che si vede nella lente.',
    measure: 'Più è lunga, più è vecchia. Porta il segno fino alla punta della larva.',
    ruler: 'Segno del righello',
    notEnd: 'Il segno non è sulla punta.',
    oldest: 'La più vecchia è quella del piatto {n}. È quella che conta: è nata tra le prime.',
    stages: { egg: 'Uovo', l1: 'Appena nata', l2: 'Piccola', l3: 'Grande', post: 'Non mangia più', pupa: 'Capsula' },
    scene: 'Dov’era il corpo',
    adjust: 'Che temperatura c’era lì?',
    same: 'Quella della strada',
    wrongAdjust: 'Rileggi dov’era il corpo.',
    rewind: 'Trascina verso sinistra per tornare indietro nel tempo. La larva si accorcia finché restano solo le uova.',
    threshold: 'sotto non cresce',
    heat: 'Calore',
    now: 'La raccolta',
    larva: 'È ancora una larva: vai più indietro.',
    eggs: 'Uova appena deposte!',
    born: 'Appena nata!',
    before: 'Qui non c’erano ancora mosche: è troppo indietro.',
    back: 'Indietro di 6 ore',
    forward: 'Avanti di 6 ore',
    drag: 'Riavvolgi il tempo',
    sign: 'Arrivate: {b}',
    signEmpty: 'Riavvolgi fino alle uova',
  },
  de: {
    flyHelp: 'Eine Hälfte ist die gefangene Fliege. Tipp eine aus dem Kasten an und schau, ob die Hälften zusammenpassen.',
    caught: 'Die gefangene',
    box: 'Fliegenkasten des Labors',
    noMatch: 'Sie passen nicht zusammen.',
    diff: { metallic: 'Die eine glänzt wie Metall, die andere nicht.', color: 'Sie haben nicht dieselbe Farbe.', bands: 'Die eine hat dunkle Streifen am Bauch, die andere nicht.' },
    isFly: 'Es ist dieselbe: {sp}',
    dishHelp: 'Tipp eine Schale an, um sie unter die Lupe zu legen. Die Schlitze hinten verraten das Alter.',
    look: 'Schale {n}',
    marks: ['Keine Schlitze', '1 Schlitz', '2 Schlitze', '3 Schlitze'],
    crop: 'Frisst noch: Man sieht den dunklen Fleck im Kropf',
    empty: 'Frisst nicht mehr: Der Kropf ist leer',
    line: 'In welches Alter gehört sie?',
    wrongSlot: 'Das passt nicht zu dem, was die Lupe zeigt.',
    measure: 'Je länger, desto älter. Zieh die Marke bis zur Spitze der Larve.',
    ruler: 'Marke am Lineal',
    notEnd: 'Die Marke ist nicht an der Spitze.',
    oldest: 'Die älteste liegt in Schale {n}. Auf sie kommt es an: Sie ist als eine der ersten geschlüpft.',
    stages: { egg: 'Ei', l1: 'Neu', l2: 'Klein', l3: 'Groß', post: 'Frisst nicht', pupa: 'Kapsel' },
    scene: 'Wo die Leiche lag',
    adjust: 'Wie warm war es dort?',
    same: 'Wie draußen',
    wrongAdjust: 'Lies noch einmal, wo die Leiche lag.',
    rewind: 'Zieh nach links, um die Zeit zurückzudrehen. Die Larve schrumpft, bis nur noch Eier da sind.',
    threshold: 'darunter wächst sie nicht',
    heat: 'Wärme',
    now: 'Einsammeln',
    larva: 'Noch eine Larve: weiter zurück.',
    eggs: 'Frisch gelegte Eier!',
    born: 'Frisch geschlüpft!',
    before: 'Hier gab es noch keine Fliegen: zu weit zurück.',
    back: '6 Stunden zurück',
    forward: '6 Stunden vor',
    drag: 'Zeit zurückdrehen',
    sign: 'Ankunft: {b}',
    signEmpty: 'Dreh zurück bis zu den Eiern',
  },
};
