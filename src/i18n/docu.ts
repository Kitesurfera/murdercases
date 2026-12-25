// Textos de las cuatro herramientas de documentos de la fase 67 (firmas, libro retocado, puntos de impresora y máquina
// de escribir), en los seis idiomas.
import type { SigSign, TypeDefectKind } from '../game/documents';
import type { Lang } from '../game/types';

interface DocuText {
  /** Firmas */
  table: string;
  drop: string;
  drag: string;
  twice: string;
  match: string;
  loupe: string;
  signs: Record<SigSign, string>;
  signsLeft: string;
  /** Libro de registro */
  uvLamp: string;
  uvHelp: string;
  sameGlow: string;
  otherInk: string;
  under: string;
  toner: string;
  rub: string;
  /** Puntos de impresora */
  blueHelp: string;
  zoom: string;
  template: string;
  hour: string;
  minute: string;
  serial: string;
  printed: string;
  tapDots: string;
  printers: string;
  notPrinter: string;
  /** Máquina de escribir */
  letters: string;
  lettersLeft: string;
  fine: string;
  defects: Record<TypeDefectKind, string>;
  keys: string;
  letter: string;
  same: string;
  different: string;
  tryFirst: string;
  thisOne: string;
  sign: string;
}

export const DOCU: Record<Lang, DocuText> = {
  es: {
    table: 'Mesa de luz',
    drop: 'Toca una firma auténtica para ponerla encima de la dudosa.',
    drag: 'Arrástrala hasta que las dos queden una encima de otra.',
    twice: 'Nadie firma dos veces igual. Si una coincide del todo, la dudosa es un calco.',
    match: 'Coincide el {n} %',
    loupe: 'Ahora pasa la lupa por la firma dudosa y busca cómo se hizo.',
    signs: { tremor: 'La línea tiembla: se hizo despacio', blunt: 'Empieza y acaba en seco', lifts: 'Aquí levantó el bolígrafo', fast: 'Trazo rápido, sin temblores', tapered: 'Acaba en punta: mano suelta' },
    signsLeft: 'Señales: {n} de {m}',
    uvLamp: 'Lámpara ultravioleta',
    uvHelp: 'Arrastra la lámpara por el libro y toca la hora que brilla distinto.',
    sameGlow: 'Esa brilla como las demás.',
    otherInk: 'Aquí hay otra tinta encima de un raspado.',
    under: 'La hoja de debajo',
    toner: 'Al escribir, el bolígrafo dejó marca en la hoja de debajo. Frota con polvo de tóner y saldrá la hora original.',
    rub: 'Frotar la hoja',
    blueHelp: 'Muchas impresoras dejan puntos amarillos que casi no se ven. Arrastra la luz azul por la hoja.',
    zoom: 'Ampliar los puntos',
    template: 'Arrastra la plantilla hasta que su columna roja caiga sobre la única columna llena de puntos.',
    hour: 'Hora',
    minute: 'Minutos',
    serial: 'N.º de serie',
    printed: 'Impresa el {d}',
    tapDots: 'Toca los puntos encendidos: cada uno suma lo que pone.',
    printers: '¿Qué impresora lleva ese número?',
    notPrinter: 'Esa lleva otro número.',
    letters: 'Toca en la carta las letras que salen raras.',
    lettersLeft: 'Letras raras: {n} de {m}',
    fine: 'Esa letra sale bien.',
    defects: { raised: 'sube', dropped: 'baja', tilt: 'torcida', broken: 'rota', faint: 'floja', heavy: 'empastada' },
    keys: 'Escribe esas letras en cada máquina. ¿Cuál las hace igual?',
    letter: 'En la carta',
    same: 'Igual',
    different: 'Distinta',
    tryFirst: 'Antes, prueba las teclas marcadas.',
    thisOne: 'Es esta',
    sign: 'Firmar',
  },
  en: {
    table: 'Light table',
    drop: 'Tap a genuine signature to lay it over the questioned one.',
    drag: 'Drag it until one sits on top of the other.',
    twice: 'Nobody signs the same way twice. If one matches completely, the questioned one is a tracing.',
    match: '{n}% match',
    loupe: 'Now move the loupe over the questioned signature and see how it was made.',
    signs: { tremor: 'The line shakes: it was made slowly', blunt: 'Starts and ends abruptly', lifts: 'The pen was lifted here', fast: 'Quick stroke, no shaking', tapered: 'Ends in a point: a free hand' },
    signsLeft: 'Signs: {n} of {m}',
    uvLamp: 'Ultraviolet lamp',
    uvHelp: 'Drag the lamp over the book and tap the time that glows differently.',
    sameGlow: 'That one glows like the rest.',
    otherInk: 'There is another ink here, over a scraped spot.',
    under: 'The page underneath',
    toner: 'The pen left a mark on the page underneath. Rub it with toner powder and the original time will show.',
    rub: 'Rub the page',
    blueHelp: 'Many printers leave yellow dots you can hardly see. Drag the blue light over the page.',
    zoom: 'Enlarge the dots',
    template: 'Drag the template until its red column sits on the only column full of dots.',
    hour: 'Hour',
    minute: 'Minutes',
    serial: 'Serial no.',
    printed: 'Printed on {d}',
    tapDots: 'Tap the lit dots: each one adds the number it shows.',
    printers: 'Which printer has that number?',
    notPrinter: 'That one has another number.',
    letters: 'Tap the letters that look odd.',
    lettersLeft: 'Odd letters: {n} of {m}',
    fine: 'That letter is fine.',
    defects: { raised: 'too high', dropped: 'too low', tilt: 'crooked', broken: 'broken', faint: 'faint', heavy: 'clogged' },
    keys: 'Type those letters on each machine. Which one prints them the same?',
    letter: 'In the letter',
    same: 'Same',
    different: 'Different',
    tryFirst: 'Try the marked keys first.',
    thisOne: 'It’s this one',
    sign: 'Sign',
  },
  fr: {
    table: 'Table lumineuse',
    drop: 'Touchez une signature authentique pour la poser sur la douteuse.',
    drag: 'Faites-la glisser jusqu’à ce que les deux se superposent.',
    twice: 'Personne ne signe deux fois pareil. Si l’une coïncide en tout point, la douteuse est un calque.',
    match: 'Coïncide à {n} %',
    loupe: 'Passez maintenant la loupe sur la signature douteuse et cherchez comment elle a été faite.',
    signs: { tremor: 'Le trait tremble : il a été fait lentement', blunt: 'Commence et finit net', lifts: 'Ici, le stylo a été levé', fast: 'Trait rapide, sans tremblement', tapered: 'Finit en pointe : main libre' },
    signsLeft: 'Indices : {n} sur {m}',
    uvLamp: 'Lampe ultraviolette',
    uvHelp: 'Promenez la lampe sur le registre et touchez l’heure qui brille autrement.',
    sameGlow: 'Celle-ci brille comme les autres.',
    otherInk: 'Ici, une autre encre recouvre un grattage.',
    under: 'La feuille du dessous',
    toner: 'En écrivant, le stylo a marqué la feuille du dessous. Frottez-la avec de la poudre de toner et l’heure d’origine apparaîtra.',
    rub: 'Frotter la feuille',
    blueHelp: 'Beaucoup d’imprimantes laissent des points jaunes presque invisibles. Promenez la lumière bleue sur la feuille.',
    zoom: 'Agrandir les points',
    template: 'Faites glisser le cache jusqu’à ce que sa colonne rouge tombe sur la seule colonne pleine de points.',
    hour: 'Heure',
    minute: 'Minutes',
    serial: 'N° de série',
    printed: 'Imprimé le {d}',
    tapDots: 'Touchez les points allumés : chacun ajoute le nombre affiché.',
    printers: 'Quelle imprimante porte ce numéro ?',
    notPrinter: 'Celle-ci porte un autre numéro.',
    letters: 'Touchez les lettres qui sortent mal.',
    lettersLeft: 'Lettres étranges : {n} sur {m}',
    fine: 'Cette lettre est normale.',
    defects: { raised: 'trop haute', dropped: 'trop basse', tilt: 'penchée', broken: 'cassée', faint: 'pâle', heavy: 'empâtée' },
    keys: 'Tapez ces lettres sur chaque machine. Laquelle les fait pareil ?',
    letter: 'Dans la lettre',
    same: 'Pareille',
    different: 'Différente',
    tryFirst: 'Essayez d’abord les touches marquées.',
    thisOne: 'C’est celle-ci',
    sign: 'Signer',
  },
  pt: {
    table: 'Mesa de luz',
    drop: 'Toque numa assinatura autêntica para a pôr por cima da duvidosa.',
    drag: 'Arraste-a até ficarem uma em cima da outra.',
    twice: 'Ninguém assina duas vezes igual. Se uma coincidir por completo, a duvidosa é um decalque.',
    match: 'Coincide {n} %',
    loupe: 'Agora passe a lupa pela assinatura duvidosa e veja como foi feita.',
    signs: { tremor: 'A linha treme: foi feita devagar', blunt: 'Começa e acaba de repente', lifts: 'Aqui levantou a caneta', fast: 'Traço rápido, sem tremores', tapered: 'Acaba em ponta: mão solta' },
    signsLeft: 'Sinais: {n} de {m}',
    uvLamp: 'Lâmpada ultravioleta',
    uvHelp: 'Arraste a lâmpada pelo livro e toque na hora que brilha de forma diferente.',
    sameGlow: 'Essa brilha como as outras.',
    otherInk: 'Aqui há outra tinta por cima de uma raspagem.',
    under: 'A folha de baixo',
    toner: 'Ao escrever, a caneta marcou a folha de baixo. Esfregue-a com pó de toner e aparece a hora original.',
    rub: 'Esfregar a folha',
    blueHelp: 'Muitas impressoras deixam pontos amarelos que quase não se veem. Arraste a luz azul pela folha.',
    zoom: 'Ampliar os pontos',
    template: 'Arraste o molde até a coluna vermelha ficar sobre a única coluna cheia de pontos.',
    hour: 'Hora',
    minute: 'Minutos',
    serial: 'N.º de série',
    printed: 'Impressa em {d}',
    tapDots: 'Toque nos pontos acesos: cada um soma o que mostra.',
    printers: 'Que impressora tem esse número?',
    notPrinter: 'Essa tem outro número.',
    letters: 'Toque nas letras que saem estranhas.',
    lettersLeft: 'Letras estranhas: {n} de {m}',
    fine: 'Essa letra está bem.',
    defects: { raised: 'sobe', dropped: 'desce', tilt: 'torta', broken: 'partida', faint: 'fraca', heavy: 'borrada' },
    keys: 'Escreva essas letras em cada máquina. Qual as faz iguais?',
    letter: 'Na carta',
    same: 'Igual',
    different: 'Diferente',
    tryFirst: 'Primeiro, experimente as teclas marcadas.',
    thisOne: 'É esta',
    sign: 'Assinar',
  },
  it: {
    table: 'Tavolo luminoso',
    drop: 'Tocca una firma autentica per metterla sopra quella dubbia.',
    drag: 'Trascinala finché le due non sono una sull’altra.',
    twice: 'Nessuno firma due volte allo stesso modo. Se una coincide del tutto, quella dubbia è un ricalco.',
    match: 'Coincide al {n}%',
    loupe: 'Ora passa la lente sulla firma dubbia e cerca come è stata fatta.',
    signs: { tremor: 'La linea trema: è stata fatta piano', blunt: 'Inizia e finisce di netto', lifts: 'Qui ha alzato la penna', fast: 'Tratto veloce, senza tremori', tapered: 'Finisce a punta: mano sciolta' },
    signsLeft: 'Segni: {n} di {m}',
    uvLamp: 'Lampada ultravioletta',
    uvHelp: 'Trascina la lampada sul registro e tocca l’ora che brilla in modo diverso.',
    sameGlow: 'Quella brilla come le altre.',
    otherInk: 'Qui c’è un altro inchiostro sopra una raschiatura.',
    under: 'Il foglio sotto',
    toner: 'Scrivendo, la penna ha lasciato il segno sul foglio sotto. Strofinalo con polvere di toner e uscirà l’ora originale.',
    rub: 'Strofina il foglio',
    blueHelp: 'Molte stampanti lasciano puntini gialli che quasi non si vedono. Trascina la luce blu sul foglio.',
    zoom: 'Ingrandisci i puntini',
    template: 'Trascina la mascherina finché la colonna rossa non cade sull’unica colonna piena di puntini.',
    hour: 'Ora',
    minute: 'Minuti',
    serial: 'N. di serie',
    printed: 'Stampata il {d}',
    tapDots: 'Tocca i puntini accesi: ognuno aggiunge il numero che mostra.',
    printers: 'Quale stampante ha quel numero?',
    notPrinter: 'Quella ha un altro numero.',
    letters: 'Tocca le lettere che escono strane.',
    lettersLeft: 'Lettere strane: {n} di {m}',
    fine: 'Quella lettera va bene.',
    defects: { raised: 'troppo alta', dropped: 'troppo bassa', tilt: 'storta', broken: 'rotta', faint: 'sbiadita', heavy: 'impastata' },
    keys: 'Scrivi quelle lettere su ogni macchina. Quale le fa uguali?',
    letter: 'Nella lettera',
    same: 'Uguale',
    different: 'Diversa',
    tryFirst: 'Prima prova i tasti segnati.',
    thisOne: 'È questa',
    sign: 'Firma',
  },
  de: {
    table: 'Leuchttisch',
    drop: 'Tippe auf eine echte Unterschrift, um sie über die fragliche zu legen.',
    drag: 'Zieh sie, bis beide genau übereinanderliegen.',
    twice: 'Niemand unterschreibt zweimal gleich. Deckt sich eine völlig, ist die fragliche abgepaust.',
    match: 'Deckt sich zu {n} %',
    loupe: 'Fahr jetzt mit der Lupe über die fragliche Unterschrift: Wie wurde sie gemacht?',
    signs: { tremor: 'Die Linie zittert: langsam gemacht', blunt: 'Beginnt und endet abrupt', lifts: 'Hier wurde der Stift abgesetzt', fast: 'Schneller Strich, kein Zittern', tapered: 'Läuft spitz aus: lockere Hand' },
    signsLeft: 'Anzeichen: {n} von {m}',
    uvLamp: 'UV-Lampe',
    uvHelp: 'Zieh die Lampe über das Buch und tippe auf die Uhrzeit, die anders leuchtet.',
    sameGlow: 'Die leuchtet wie die anderen.',
    otherInk: 'Hier liegt andere Tinte über einer abgekratzten Stelle.',
    under: 'Das Blatt darunter',
    toner: 'Beim Schreiben hat sich der Stift ins Blatt darunter gedrückt. Reib es mit Tonerpulver ein, dann erscheint die ursprüngliche Uhrzeit.',
    rub: 'Blatt einreiben',
    blueHelp: 'Viele Drucker hinterlassen gelbe Punkte, die man kaum sieht. Zieh das blaue Licht über das Blatt.',
    zoom: 'Punkte vergrößern',
    template: 'Zieh die Schablone, bis ihre rote Spalte auf der einzigen vollen Punktspalte liegt.',
    hour: 'Stunde',
    minute: 'Minuten',
    serial: 'Seriennr.',
    printed: 'Gedruckt am {d}',
    tapDots: 'Tippe auf die leuchtenden Punkte: Jeder zählt seine Zahl dazu.',
    printers: 'Welcher Drucker hat diese Nummer?',
    notPrinter: 'Der hat eine andere Nummer.',
    letters: 'Tippe auf die Buchstaben, die seltsam aussehen.',
    lettersLeft: 'Seltsame Buchstaben: {n} von {m}',
    fine: 'Der Buchstabe ist in Ordnung.',
    defects: { raised: 'zu hoch', dropped: 'zu tief', tilt: 'schief', broken: 'gebrochen', faint: 'blass', heavy: 'verschmiert' },
    keys: 'Tippe diese Buchstaben auf jeder Maschine. Welche druckt sie genauso?',
    letter: 'Im Brief',
    same: 'Gleich',
    different: 'Anders',
    tryFirst: 'Probier zuerst die markierten Tasten.',
    thisOne: 'Diese ist es',
    sign: 'Unterschreiben',
  },
};
