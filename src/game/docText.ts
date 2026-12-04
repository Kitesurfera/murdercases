// Textos de las tareas de documentos (fase 21) en los seis idiomas, y las funciones que montan las tareas
// (las usan el generador y los casos escritos).
import { decodeMic, encodeMic, micAnswer, signatureSet, tracedFrom, type MicData, type TypeDefect } from './documents.js';
import { clockText } from './forensicText.js';
import { registerShared, textHash, type Dict } from './i18n.js';
import type { CaseDate, Lang, Option, PrintTask, SignatureTask, TypewriterTask, UvRow, UvTask } from './types.js';

export interface DocText {
  lang: Lang;
  sigTitle: string;
  sigPrompt: string;
  sigHints: [string, string];
  sigQuestion: string;
  sigGenuine: string;
  sigTraced: (label: string) => string;
  uvTitle: string;
  uvPrompt: string;
  uvHints: [string, string];
  uvQuestion: (name: string) => string;
  printTitle: string;
  printPrompt: string;
  printHints: [string, string];
  printQuestion: string;
  typeTitle: string;
  typePrompt: string;
  typeHints: [string, string];
  typeQuestion: string;
  /** Texto de muestra que se escribe en cada máquina (lleva todas las letras que pueden fallar). */
  sample: string;
  // Contenido para el generador
  exemplars: [string, string, string, string];
  forgedTitle: string;
  forgedLines: (victim: string, forger: string) => string[];
  clueForged: (forger: string, exemplar: string) => string;
  regTitle: (cam: string) => string;
  regHead: [string, string, string, string];
  clueUv: (name: string, from: string, to: string, place: string) => string;
  reception: string;
  printerOf: (name: string) => string;
  clueDots: (printer: string, date: string, time: string) => string;
  machineOf: (name: string) => string;
  oldMachine: string;
  clueType: (machine: string) => string;
}

/** Dativ für «in …» (wie im Generator). */
const dat = (p: string) =>
  p.replace(/^(der|die|das) (?:(\S+e) (?=\S))?/, (_m, a: string, adj?: string) => `${({ der: 'dem', die: 'der', das: 'dem' } as Record<string, string>)[a]} ${adj ? `${adj}n ` : ''}`);

export const DOC_TEXT: Record<Lang, DocText> = {
  es: {
    lang: 'es',
    sigTitle: 'Firma dudosa',
    sigPrompt: 'Compara la firma del documento dudoso con las auténticas del archivo. Una firma calcada coincide punto por punto con la que sirvió de plantilla, y con la lupa se le notan el temblor y los trazos romos.',
    sigHints: [
      'Pon cada firma auténtica en transparencia encima de la dudosa: las auténticas nunca coinciden del todo entre sí.',
      'La que encaja punto por punto es la plantilla del calco. Con la lupa: temblor, comienzos y finales romos y levantamientos de pluma.',
    ],
    sigQuestion: '¿Qué es la firma del documento dudoso?',
    sigGenuine: 'Es auténtica',
    sigTraced: (l) => `Calcada de: ${l}`,
    uvTitle: 'Libro de registro',
    uvPrompt: 'Una hora del libro de registro está retocada. Búscala con luz ultravioleta y lee con luz rasante lo que ponía antes.',
    uvHints: [
      'Con la luz ultravioleta la tinta añadida brilla de otro color y el papel raspado se ve apagado.',
      'Con la luz casi tumbada, los surcos de la escritura original hacen sombra: léelos cifra a cifra.',
    ],
    uvQuestion: (n) => `¿Qué hora de salida había escrito ${n} antes del retoque?`,
    printTitle: 'Puntos de impresora',
    printPrompt: 'El documento salió de una impresora láser en color. Con luz azul y lupa, lee la rejilla de puntos amarillos: dice el número de serie de la impresora y cuándo se imprimió.',
    printHints: [
      'Enciende la luz azul. Cada columna vale la suma de sus puntos (64, 32, 16, 8, 4, 2 y 1, de arriba abajo, sin contar la fila de paridad).',
      'Las columnas 11 a 14 dan el número de serie de dos en dos cifras. Búscalo en la lista de impresoras.',
    ],
    printQuestion: '¿En qué impresora y a qué hora se imprimió?',
    typeTitle: 'Carta a máquina',
    typePrompt: 'El documento está escrito a máquina. Cada máquina tiene tipos gastados o torcidos: búscalos en la carta y compáralos con las muestras.',
    typeHints: [
      'Mira con calma las letras que más se repiten (e, a, o, s): alguna sube, baja, sale torcida, rota, floja o empastada.',
      'La máquina buena tiene todos los defectos que ves en la carta, y ninguno distinto en esas letras.',
    ],
    typeQuestion: '¿En qué máquina se escribió?',
    sample: 'El veloz murciélago hindú comía feliz cardillo y kiwi. La cigüeña tocaba el saxofón detrás del palenque de paja.',
    exemplars: ['DNI (2019)', 'Contrato de alquiler (2020)', 'Carta a la familia (2022)', 'Cheque (2024)'],
    forgedTitle: 'AUTORIZACIÓN',
    forgedLines: (v, f) => [`Yo, ${v}, autorizo a ${f} a disponer de mis cuentas y de mis acciones si yo no pudiera hacerlo.`, 'Firmado el 3 de marzo de 2021.'],
    clueForged: (f, e) => `La autorización a favor de ${f} es falsa: la firma de la víctima está calcada de la de su ${e.replace(/ \(.*\)$/, '').toLowerCase()}.`,
    regTitle: (c) => `Libro de registro · ${c}`,
    regHead: ['Nombre', 'Entrada', 'Salida', 'Firma'],
    clueUv: (n, a, b, p) => `${n} retocó su hora de salida en el libro de registro: ponía ${a}, no ${b}. No estaba en ${p} cuando dijo.`,
    reception: 'Recepción',
    printerOf: (n) => `Impresora de ${n}`,
    clueDots: (p, d, t) => `La autorización se imprimió en «${p}» el ${d} a las ${t}, aunque dice ser de 2021.`,
    machineOf: (n) => `Máquina de ${n}`,
    oldMachine: 'Máquina vieja de la biblioteca',
    clueType: (m) => `La autorización se escribió en «${m}»: tiene sus mismos defectos.`,
  },
  en: {
    lang: 'en',
    sigTitle: 'Questioned signature',
    sigPrompt: 'Compare the signature on the questioned document with the genuine ones on file. A traced signature matches its template point for point, and under the loupe it shows tremor and blunt strokes.',
    sigHints: [
      'Lay each genuine signature as a transparency over the questioned one: genuine signatures never match each other exactly.',
      'The one that fits point for point is the template. Under the loupe: tremor, blunt starts and ends, and pen lifts.',
    ],
    sigQuestion: 'What is the signature on the questioned document?',
    sigGenuine: 'It is genuine',
    sigTraced: (l) => `Traced from: ${l}`,
    uvTitle: 'Register book',
    uvPrompt: 'One time in the register book has been altered. Find it under ultraviolet light and read with raking light what it said before.',
    uvHints: [
      'Under ultraviolet light the added ink glows a different colour and the scraped paper looks dull.',
      'With the light almost flat, the grooves of the original writing cast shadows: read them digit by digit.',
    ],
    uvQuestion: (n) => `What leaving time had ${n} written before the alteration?`,
    printTitle: 'Printer dots',
    printPrompt: 'The document came out of a colour laser printer. With blue light and a loupe, read the grid of yellow dots: it gives the printer’s serial number and when it was printed.',
    printHints: [
      'Switch on the blue light. Each column is worth the sum of its dots (64, 32, 16, 8, 4, 2 and 1, top to bottom, not counting the parity row).',
      'Columns 11 to 14 give the serial number two digits at a time. Look it up in the printer list.',
    ],
    printQuestion: 'On which printer and at what time was it printed?',
    typeTitle: 'Typewritten letter',
    typePrompt: 'The document was typed. Every typewriter has worn or crooked typefaces: find them in the letter and compare them with the samples.',
    typeHints: [
      'Look closely at the most common letters (e, a, o, s): one may sit high or low, be crooked, broken, faint or clogged.',
      'The right machine has every fault you see in the letter, and no different fault on those letters.',
    ],
    typeQuestion: 'Which machine was it typed on?',
    sample: 'The quick brown fox jumps over the lazy dog. Pack my box with five dozen liquor jugs.',
    exemplars: ['Passport (2019)', 'Tenancy agreement (2020)', 'Family letter (2022)', 'Cheque (2024)'],
    forgedTitle: 'AUTHORISATION',
    forgedLines: (v, f) => [`I, ${v}, authorise ${f} to manage my accounts and my shares should I be unable to do so.`, 'Signed on 3 March 2021.'],
    clueForged: (f, e) => `The authorisation in favour of ${f} is forged: the victim's signature was traced from the one on the ${e.replace(/ \(.*\)$/, '').toLowerCase()}.`,
    regTitle: (c) => `Register book · ${c}`,
    regHead: ['Name', 'In', 'Out', 'Signature'],
    clueUv: (n, a, b, p) => `${n} altered their leaving time in the register book: it said ${a}, not ${b}. They were not at ${p} when they claimed.`,
    reception: 'Reception',
    printerOf: (n) => `${n}'s printer`,
    clueDots: (p, d, t) => `The authorisation was printed on “${p}” on ${d} at ${t}, although it claims to be from 2021.`,
    machineOf: (n) => `${n}'s typewriter`,
    oldMachine: 'Old library typewriter',
    clueType: (m) => `The authorisation was typed on “${m}”: it has the same faults.`,
  },
  fr: {
    lang: 'fr',
    sigTitle: 'Signature douteuse',
    sigPrompt: 'Comparez la signature du document douteux avec les signatures authentiques des archives. Une signature calquée coïncide point par point avec son modèle, et à la loupe on voit le tremblement et les traits arrondis.',
    sigHints: [
      'Posez chaque signature authentique en transparence sur la douteuse : les authentiques ne coïncident jamais tout à fait entre elles.',
      'Celle qui colle point par point est le modèle du calque. À la loupe : tremblement, attaques et fins arrondies, levers de plume.',
    ],
    sigQuestion: 'Qu’est-ce que la signature du document douteux ?',
    sigGenuine: 'Elle est authentique',
    sigTraced: (l) => `Calquée sur : ${l}`,
    uvTitle: 'Registre',
    uvPrompt: 'Une heure du registre a été retouchée. Trouvez-la sous ultraviolet et lisez en lumière rasante ce qui était écrit avant.',
    uvHints: [
      'Sous ultraviolet, l’encre ajoutée brille d’une autre couleur et le papier gratté paraît terne.',
      'Avec la lumière presque couchée, les sillons de l’écriture d’origine font de l’ombre : lisez-les chiffre par chiffre.',
    ],
    uvQuestion: (n) => `Quelle heure de sortie ${n} avait-il ou elle écrite avant la retouche ?`,
    printTitle: 'Points d’imprimante',
    printPrompt: 'Le document est sorti d’une imprimante laser couleur. Avec la lumière bleue et la loupe, lisez la grille de points jaunes : elle donne le numéro de série de l’imprimante et l’heure d’impression.',
    printHints: [
      'Allumez la lumière bleue. Chaque colonne vaut la somme de ses points (64, 32, 16, 8, 4, 2 et 1, de haut en bas, sans la ligne de parité).',
      'Les colonnes 11 à 14 donnent le numéro de série deux chiffres par deux chiffres. Cherchez-le dans la liste des imprimantes.',
    ],
    printQuestion: 'Sur quelle imprimante et à quelle heure a-t-il été imprimé ?',
    typeTitle: 'Lettre dactylographiée',
    typePrompt: 'Le document est tapé à la machine. Chaque machine a des caractères usés ou tordus : trouvez-les dans la lettre et comparez-les aux échantillons.',
    typeHints: [
      'Regardez bien les lettres les plus fréquentes (e, a, o, s) : l’une monte, descend, penche, est cassée, pâle ou empâtée.',
      'La bonne machine a tous les défauts vus dans la lettre, et aucun défaut différent sur ces lettres.',
    ],
    typeQuestion: 'Sur quelle machine a-t-elle été tapée ?',
    sample: 'Portez ce vieux whisky au juge blond qui fume. Le cœur déçu mais l’âme plutôt naïve, Louÿs rêva de crapaüter.',
    exemplars: ['Carte d’identité (2019)', 'Bail (2020)', 'Lettre à la famille (2022)', 'Chèque (2024)'],
    forgedTitle: 'AUTORISATION',
    forgedLines: (v, f) => [`Je soussigné(e), ${v}, autorise ${f} à disposer de mes comptes et de mes actions si je ne pouvais pas le faire.`, 'Fait le 3 mars 2021.'],
    clueForged: (f, e) => `L’autorisation en faveur de ${f} est fausse : la signature de la victime est calquée sur celle de son document « ${e.replace(/ \(.*\)$/, '')} ».`,
    regTitle: (c) => `Registre · ${c}`,
    regHead: ['Nom', 'Arrivée', 'Sortie', 'Signature'],
    clueUv: (n, a, b, p) => `${n} a retouché son heure de sortie dans le registre : il y avait ${a}, pas ${b}. Cette personne n’était pas dans ${p} quand elle le prétend.`,
    reception: 'Réception',
    printerOf: (n) => `Imprimante de ${n}`,
    clueDots: (p, d, t) => `L’autorisation a été imprimée sur « ${p} » le ${d} à ${t}, bien qu’elle soit datée de 2021.`,
    machineOf: (n) => `Machine de ${n}`,
    oldMachine: 'Vieille machine de la bibliothèque',
    clueType: (m) => `L’autorisation a été tapée sur « ${m} » : elle en a les mêmes défauts.`,
  },
  pt: {
    lang: 'pt',
    sigTitle: 'Assinatura duvidosa',
    sigPrompt: 'Compare a assinatura do documento duvidoso com as autênticas do arquivo. Uma assinatura decalcada coincide ponto por ponto com a que serviu de modelo, e à lupa notam-se o tremor e os traços rombos.',
    sigHints: [
      'Ponha cada assinatura autêntica em transparência por cima da duvidosa: as autênticas nunca coincidem por completo entre si.',
      'A que encaixa ponto por ponto é o modelo do decalque. À lupa: tremor, inícios e finais rombos e levantamentos da caneta.',
    ],
    sigQuestion: 'O que é a assinatura do documento duvidoso?',
    sigGenuine: 'É autêntica',
    sigTraced: (l) => `Decalcada de: ${l}`,
    uvTitle: 'Livro de registo',
    uvPrompt: 'Uma hora do livro de registo foi retocada. Encontre-a com luz ultravioleta e leia com luz rasante o que estava escrito antes.',
    uvHints: [
      'Com luz ultravioleta a tinta acrescentada brilha de outra cor e o papel raspado fica baço.',
      'Com a luz quase deitada, os sulcos da escrita original fazem sombra: leia-os algarismo a algarismo.',
    ],
    uvQuestion: (n) => `Que hora de saída tinha ${n} escrito antes do retoque?`,
    printTitle: 'Pontos de impressora',
    printPrompt: 'O documento saiu de uma impressora laser a cores. Com luz azul e lupa, leia a grelha de pontos amarelos: diz o número de série da impressora e quando foi impresso.',
    printHints: [
      'Acenda a luz azul. Cada coluna vale a soma dos seus pontos (64, 32, 16, 8, 4, 2 e 1, de cima para baixo, sem contar a linha de paridade).',
      'As colunas 11 a 14 dão o número de série dois algarismos de cada vez. Procure-o na lista de impressoras.',
    ],
    printQuestion: 'Em que impressora e a que horas foi impresso?',
    typeTitle: 'Carta à máquina',
    typePrompt: 'O documento foi escrito à máquina. Cada máquina tem tipos gastos ou tortos: procure-os na carta e compare-os com as amostras.',
    typeHints: [
      'Olhe com calma para as letras mais frequentes (e, a, o, s): alguma sobe, desce, sai torta, partida, fraca ou empastada.',
      'A máquina certa tem todos os defeitos que vê na carta, e nenhum diferente nessas letras.',
    ],
    typeQuestion: 'Em que máquina foi escrita?',
    sample: 'Um pequeno jabuti xereta viu dez cegonhas felizes. À noite, vovô Kowalsky vê o ímã cair no pé do pinguim queixoso.',
    exemplars: ['Cartão de cidadão (2019)', 'Contrato de arrendamento (2020)', 'Carta à família (2022)', 'Cheque (2024)'],
    forgedTitle: 'AUTORIZAÇÃO',
    forgedLines: (v, f) => [`Eu, ${v}, autorizo ${f} a dispor das minhas contas e das minhas ações caso eu não o possa fazer.`, 'Assinado a 3 de março de 2021.'],
    clueForged: (f, e) => `A autorização a favor de ${f} é falsa: a assinatura da vítima foi decalcada da do documento «${e.replace(/ \(.*\)$/, '')}».`,
    regTitle: (c) => `Livro de registo · ${c}`,
    regHead: ['Nome', 'Entrada', 'Saída', 'Assinatura'],
    clueUv: (n, a, b, p) => `${n} retocou a hora de saída no livro de registo: dizia ${a}, não ${b}. Não estava em ${p} quando disse.`,
    reception: 'Receção',
    printerOf: (n) => `Impressora de ${n}`,
    clueDots: (p, d, t) => `A autorização foi impressa em «${p}» a ${d} às ${t}, embora diga ser de 2021.`,
    machineOf: (n) => `Máquina de ${n}`,
    oldMachine: 'Máquina velha da biblioteca',
    clueType: (m) => `A autorização foi escrita na «${m}»: tem os mesmos defeitos.`,
  },
  it: {
    lang: 'it',
    sigTitle: 'Firma dubbia',
    sigPrompt: 'Confronta la firma del documento dubbio con quelle autentiche dell’archivio. Una firma ricalcata coincide punto per punto con quella usata come modello, e con la lente si notano il tremolio e i tratti smussati.',
    sigHints: [
      'Metti ogni firma autentica in trasparenza sopra quella dubbia: le autentiche non coincidono mai del tutto tra loro.',
      'Quella che combacia punto per punto è il modello del ricalco. Con la lente: tremolio, inizi e fine smussati e stacchi della penna.',
    ],
    sigQuestion: 'Che cos’è la firma del documento dubbio?',
    sigGenuine: 'È autentica',
    sigTraced: (l) => `Ricalcata da: ${l}`,
    uvTitle: 'Registro',
    uvPrompt: 'Un orario del registro è stato ritoccato. Trovalo con la luce ultravioletta e leggi con la luce radente che cosa c’era scritto prima.',
    uvHints: [
      'Con l’ultravioletto l’inchiostro aggiunto brilla di un altro colore e la carta raschiata appare spenta.',
      'Con la luce quasi sdraiata, i solchi della scrittura originale fanno ombra: leggili cifra per cifra.',
    ],
    uvQuestion: (n) => `Che ora di uscita aveva scritto ${n} prima del ritocco?`,
    printTitle: 'Puntini della stampante',
    printPrompt: 'Il documento è uscito da una stampante laser a colori. Con la luce blu e la lente, leggi la griglia di puntini gialli: dice il numero di serie della stampante e quando è stato stampato.',
    printHints: [
      'Accendi la luce blu. Ogni colonna vale la somma dei suoi punti (64, 32, 16, 8, 4, 2 e 1, dall’alto in basso, senza la riga di parità).',
      'Le colonne da 11 a 14 danno il numero di serie due cifre alla volta. Cercalo nell’elenco delle stampanti.',
    ],
    printQuestion: 'Su quale stampante e a che ora è stato stampato?',
    typeTitle: 'Lettera a macchina',
    typePrompt: 'Il documento è scritto a macchina. Ogni macchina ha caratteri consumati o storti: trovali nella lettera e confrontali con i campioni.',
    typeHints: [
      'Guarda con calma le lettere più frequenti (e, a, o, s): qualcuna sale, scende, esce storta, rotta, sbiadita o impastata.',
      'La macchina giusta ha tutti i difetti che vedi nella lettera, e nessun difetto diverso su quelle lettere.',
    ],
    typeQuestion: 'Su quale macchina è stata scritta?',
    sample: 'Quel vituperabile xenofobo zelante assaggia il whisky ed esclama: alleluja! Pochi dadi di cuoio duro.',
    exemplars: ['Carta d’identità (2019)', 'Contratto d’affitto (2020)', 'Lettera alla famiglia (2022)', 'Assegno (2024)'],
    forgedTitle: 'AUTORIZZAZIONE',
    forgedLines: (v, f) => [`Io, ${v}, autorizzo ${f} a disporre dei miei conti e delle mie azioni qualora io non potessi farlo.`, 'Firmato il 3 marzo 2021.'],
    clueForged: (f, e) => `L’autorizzazione a favore di ${f} è falsa: la firma della vittima è ricalcata da quella del documento «${e.replace(/ \(.*\)$/, '')}».`,
    regTitle: (c) => `Registro · ${c}`,
    regHead: ['Nome', 'Entrata', 'Uscita', 'Firma'],
    clueUv: (n, a, b, p) => `${n} ha ritoccato l’ora di uscita nel registro: c’era scritto ${a}, non ${b}. Non era in ${p} quando ha detto.`,
    reception: 'Reception',
    printerOf: (n) => `Stampante di ${n}`,
    clueDots: (p, d, t) => `L’autorizzazione è stata stampata su «${p}» il ${d} alle ${t}, anche se dice di essere del 2021.`,
    machineOf: (n) => `Macchina di ${n}`,
    oldMachine: 'Vecchia macchina della biblioteca',
    clueType: (m) => `L’autorizzazione è stata scritta sulla «${m}»: ha gli stessi difetti.`,
  },
  de: {
    lang: 'de',
    sigTitle: 'Fragliche Unterschrift',
    sigPrompt: 'Vergleiche die Unterschrift auf dem fraglichen Dokument mit den echten aus dem Archiv. Eine durchgepauste Unterschrift passt Punkt für Punkt auf ihre Vorlage, und unter der Lupe sieht man Zittern und stumpfe Striche.',
    sigHints: [
      'Lege jede echte Unterschrift als Folie über die fragliche: Echte Unterschriften stimmen nie ganz überein.',
      'Die, die Punkt für Punkt passt, ist die Vorlage. Unter der Lupe: Zittern, stumpfe Anfänge und Enden, Absetzer.',
    ],
    sigQuestion: 'Was ist die Unterschrift auf dem fraglichen Dokument?',
    sigGenuine: 'Sie ist echt',
    sigTraced: (l) => `Durchgepaust von: ${l}`,
    uvTitle: 'Gästebuch',
    uvPrompt: 'Eine Uhrzeit im Gästebuch wurde verändert. Finde sie unter UV-Licht und lies im Streiflicht, was vorher dastand.',
    uvHints: [
      'Unter UV-Licht leuchtet die nachgetragene Tinte anders und das radierte Papier wirkt matt.',
      'Mit fast flachem Licht werfen die Rillen der ursprünglichen Schrift Schatten: Lies sie Ziffer für Ziffer.',
    ],
    uvQuestion: (n) => `Welche Uhrzeit hatte ${n} vor der Änderung als Abgang eingetragen?`,
    printTitle: 'Druckerpunkte',
    printPrompt: 'Das Dokument kam aus einem Farblaserdrucker. Lies mit Blaulicht und Lupe das Raster gelber Punkte: Es verrät die Seriennummer des Druckers und den Druckzeitpunkt.',
    printHints: [
      'Schalte das Blaulicht ein. Jede Spalte ist die Summe ihrer Punkte (64, 32, 16, 8, 4, 2 und 1, von oben nach unten, ohne die Paritätszeile).',
      'Die Spalten 11 bis 14 ergeben die Seriennummer, je zwei Ziffern. Suche sie in der Druckerliste.',
    ],
    printQuestion: 'Auf welchem Drucker und um wie viel Uhr wurde es gedruckt?',
    typeTitle: 'Getippter Brief',
    typePrompt: 'Das Dokument wurde mit der Schreibmaschine getippt. Jede Maschine hat abgenutzte oder schiefe Typen: Such sie im Brief und vergleiche sie mit den Proben.',
    typeHints: [
      'Sieh dir die häufigsten Buchstaben an (e, a, o, s): Einer sitzt zu hoch oder zu tief, ist schief, beschädigt, blass oder verschmiert.',
      'Die richtige Maschine hat alle Fehler, die du im Brief siehst, und keinen anderen Fehler bei diesen Buchstaben.',
    ],
    typeQuestion: 'Auf welcher Maschine wurde er getippt?',
    sample: 'Victor jagt zwölf Boxkämpfer quer über den großen Sylter Deich. Franz liebt seine Uhr.',
    exemplars: ['Personalausweis (2019)', 'Mietvertrag (2020)', 'Brief an die Familie (2022)', 'Scheck (2024)'],
    forgedTitle: 'VOLLMACHT',
    forgedLines: (v, f) => [`Ich, ${v}, bevollmächtige ${f}, über meine Konten und Aktien zu verfügen, falls ich selbst dazu nicht in der Lage bin.`, 'Unterzeichnet am 3. März 2021.'],
    clueForged: (f, e) => `Die Vollmacht zugunsten von ${f} ist gefälscht: Die Unterschrift des Opfers ist von der auf dem Dokument „${e.replace(/ \(.*\)$/, '')}“ durchgepaust.`,
    regTitle: (c) => `Gästebuch · ${c}`,
    regHead: ['Name', 'Kommen', 'Gehen', 'Unterschrift'],
    clueUv: (n, a, b, p) => `${n} hat die Abgangszeit im Gästebuch geändert: Dort stand ${a}, nicht ${b}. ${n} war nicht in ${dat(p)}, als behauptet.`,
    reception: 'Rezeption',
    printerOf: (n) => `Drucker von ${n}`,
    clueDots: (p, d, t) => `Die Vollmacht wurde am ${d} um ${t} Uhr auf „${p}“ gedruckt, obwohl sie angeblich von 2021 ist.`,
    machineOf: (n) => `Maschine von ${n}`,
    oldMachine: 'Alte Maschine der Bibliothek',
    clueType: (m) => `Die Vollmacht wurde auf „${m}“ getippt: Sie hat dieselben Fehler.`,
  },
};

const T_OF = (lang: Lang | DocText) => (typeof lang === 'string' ? DOC_TEXT[lang] : lang);


// Diccionario compartido para los casos escritos en español (los textos fijos de las tareas; las etiquetas propias
// de cada caso van en su diccionario).
const DOC_KEYS = ['sigTitle', 'sigPrompt', 'sigQuestion', 'sigGenuine', 'uvTitle', 'uvPrompt', 'printTitle', 'printPrompt', 'printQuestion', 'typeTitle', 'typePrompt', 'typeQuestion', 'sample'] as const;
const DOC_LISTS = ['sigHints', 'uvHints', 'printHints', 'typeHints'] as const;
for (const lang of Object.keys(DOC_TEXT) as Lang[]) {
  if (lang === 'es') continue;
  const d: Dict = {};
  for (const k of DOC_KEYS) d[textHash(DOC_TEXT.es[k])] = DOC_TEXT[lang][k];
  for (const k of DOC_LISTS) DOC_TEXT.es[k].forEach((v, i) => (d[textHash(v)] = DOC_TEXT[lang][k][i]));
  registerShared(lang, d);
}

/** «14 de julio» en cada idioma. */
export function dayMonth(lang: Lang, d: CaseDate): string {
  return new Intl.DateTimeFormat(lang, { day: 'numeric', month: 'long', timeZone: 'UTC' }).format(new Date(Date.UTC(d.y, d.m - 1, d.d, 12)));
}

/** Hora escrita a mano en un registro: siempre 21:50 (mismo largo antes y después del retoque). */
export const handTime = (min: number) => `${String(Math.floor((((min % 1440) + 1440) % 1440) / 60)).padStart(2, '0')}:${String((((min % 1440) + 1440) % 1440) % 60).padStart(2, '0')}`;

export function signatureTask(
  lang: Lang | DocText,
  p: {
    id: string;
    seed: number;
    name: string;
    exemplars: { id: string; label: string }[];
    questioned: { title: string; lines: string[]; traced: string | null };
    align: 'auto' | 'manual';
    loupe: boolean;
    title?: string;
    prompt?: string;
    question?: string;
    icon?: string;
    requires?: string[];
    reveals: string[];
  },
): SignatureTask {
  const T = T_OF(lang);
  const options: Option[] = [{ id: 'genuine', label: T.sigGenuine }, ...p.exemplars.map((e) => ({ id: `tr-${e.id}`, label: T.sigTraced(e.label) }))];
  const set = signatureSet(p.seed, p.name, p.exemplars.map((e) => e.id), p.questioned.traced);
  const traced = tracedFrom(set);
  return {
    id: p.id,
    role: 'archivist',
    kind: 'signature',
    icon: p.icon ?? '✒️',
    title: p.title ?? T.sigTitle,
    prompt: p.prompt ?? T.sigPrompt,
    sig: { seed: p.seed, name: p.name },
    exemplars: p.exemplars,
    questioned: p.questioned,
    align: p.align,
    loupe: p.loupe,
    question: p.question ?? T.sigQuestion,
    options,
    answer: traced ? `tr-${traced}` : 'genuine',
    hints: T.sigHints,
    ...(p.requires ? { requires: p.requires } : {}),
    reveals: p.reveals,
  };
}

export function uvTask(
  lang: Lang | DocText,
  p: {
    id: string;
    doc: string;
    head: string[];
    rows: UvRow[];
    faint: boolean;
    /** Quién retocó (para la pregunta). */
    who: string;
    traps: string[];
    title?: string;
    prompt?: string;
    question?: string;
    icon?: string;
    requires?: string[];
    reveals: string[];
  },
): UvTask {
  const T = T_OF(lang);
  const row = p.rows.find((r) => r.altered)!;
  const from = row.altered!.from;
  const now = row.cells[row.altered!.cell];
  const vals = [from];
  for (const v of [now, ...p.traps]) if (vals.length < 4 && !vals.includes(v)) vals.push(v);
  return {
    id: p.id,
    role: 'archivist',
    kind: 'uvdoc',
    icon: p.icon ?? '🔦',
    title: p.title ?? T.uvTitle,
    prompt: p.prompt ?? T.uvPrompt,
    doc: p.doc,
    head: p.head,
    rows: p.rows,
    faint: p.faint,
    question: p.question ?? T.uvQuestion(p.who),
    options: vals.sort().map((v) => ({ id: `o-${v}`, label: v })),
    answer: `o-${from}`,
    hints: T.uvHints,
    ...(p.requires ? { requires: p.requires } : {}),
    reveals: p.reveals,
  };
}

export function printTask(
  lang: Lang | DocText,
  p: {
    id: string;
    doc: { title: string; lines: string[] };
    mic: MicData;
    printers: { serial: string; label: string }[];
    calc: 'auto' | 'manual';
    title?: string;
    prompt?: string;
    question?: string;
    icon?: string;
    requires?: string[];
    reveals: string[];
  },
): PrintTask {
  const T = T_OF(lang);
  const d = decodeMic(encodeMic(p.mic));
  const right = d.hour * 60 + d.minute;
  const own = p.printers.find((x) => x.serial === d.serial)!;
  const other = p.printers.filter((x) => x !== own);
  // Trampas: otra impresora a la misma hora, y la buena con la hora mal leída (un punto de más o de menos).
  const cand: { serial: string; label: string; min: number }[] = [
    { ...own, min: right },
    { ...other[0], min: right },
    { ...own, min: ((d.hour ^ 2) % 24) * 60 + d.minute },
    { ...own, min: d.hour * 60 + (d.minute ^ 8) % 60 },
    { ...(other[1] ?? other[0]), min: right - 60 },
  ];
  const seen = new Set<string>();
  const options: Option[] = [];
  for (const c of cand) {
    const id = micAnswer(c.serial, { hour: Math.floor(c.min / 60), minute: c.min % 60 });
    if (seen.has(id) || options.length >= 4) continue;
    seen.add(id);
    options.push({ id, label: `${c.label} · ${clockText(T.lang, c.min)}` });
  }
  return {
    id: p.id,
    role: 'archivist',
    kind: 'printdots',
    icon: p.icon ?? '🖨️',
    title: p.title ?? T.printTitle,
    prompt: p.prompt ?? T.printPrompt,
    doc: p.doc,
    mic: p.mic,
    printers: p.printers,
    calc: p.calc,
    question: p.question ?? T.printQuestion,
    options: options.sort((a, b) => a.label.localeCompare(b.label)),
    answer: micAnswer(d.serial, d),
    hints: T.printHints,
    ...(p.requires ? { requires: p.requires } : {}),
    reveals: p.reveals,
  };
}

export function typewriterTask(
  lang: Lang | DocText,
  p: {
    id: string;
    doc: { title: string; lines: string[] };
    machines: { id: string; label: string; defects: TypeDefect[] }[];
    used: string;
    sample?: string;
    title?: string;
    prompt?: string;
    question?: string;
    icon?: string;
    requires?: string[];
    reveals: string[];
  },
): TypewriterTask {
  const T = T_OF(lang);
  return {
    id: p.id,
    role: 'archivist',
    kind: 'typewriter',
    icon: p.icon ?? '⌨️',
    title: p.title ?? T.typeTitle,
    prompt: p.prompt ?? T.typePrompt,
    doc: p.doc,
    sample: p.sample ?? T.sample,
    machines: p.machines,
    used: p.used,
    question: p.question ?? T.typeQuestion,
    options: p.machines.map((m) => ({ id: m.id, label: m.label })),
    answer: p.used,
    hints: T.typeHints,
    ...(p.requires ? { requires: p.requires } : {}),
    reveals: p.reveals,
  };
}
