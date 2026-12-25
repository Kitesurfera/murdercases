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
    sigPrompt: '¿Firmó la víctima de verdad? Compara la firma dudosa con las auténticas del archivo.',
    sigHints: [
      'Pon cada firma auténtica encima de la dudosa. Las de verdad nunca coinciden del todo; un calco, sí.',
      'La que se enciende entera es la que usaron para calcar. Con la lupa, mira los comienzos, los finales y los cortes de la línea.',
    ],
    sigQuestion: '¿Qué es la firma del documento dudoso?',
    sigGenuine: 'Es auténtica',
    sigTraced: (l) => `Calcada de: ${l}`,
    uvTitle: 'Libro de registro',
    uvPrompt: 'Alguien retocó una hora del libro de registro. Encuéntrala y averigua cuál era la de verdad.',
    uvHints: [
      'Con la lámpara ultravioleta, la tinta que se añadió después brilla de otro color.',
      'Frota la hoja de debajo de lado a lado, sin dejar huecos: los números saldrán en oscuro.',
    ],
    uvQuestion: (n) => `¿Qué hora de salida había escrito ${n} antes del retoque?`,
    printTitle: 'Puntos de impresora',
    printPrompt: 'El documento salió de una impresora láser en color, y esas dejan puntos casi invisibles que dicen cuál fue y cuándo.',
    printHints: [
      'En la rejilla solo hay una columna llena de arriba abajo. La columna roja de la plantilla va justo encima.',
      'Las ventanas dan la hora y el número de serie. Busca la impresora que lleva ese número en la placa.',
    ],
    printQuestion: '¿En qué impresora y a qué hora se imprimió?',
    typeTitle: 'Carta a máquina',
    typePrompt: 'El documento está escrito a máquina. Cada máquina tiene letras gastadas o torcidas: averigua con cuál se escribió.',
    typeHints: [
      'Mira con calma las letras que más se repiten (e, a, o, s): alguna sube, baja, sale torcida, rota, floja o empastada.',
      'La máquina buena hace igual todas las letras raras de la carta. Con una distinta, ya no es esa.',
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
    sigPrompt: 'Did the victim really sign it? Compare the questioned signature with the genuine ones on file.',
    sigHints: [
      'Lay each genuine signature over the questioned one. Real ones never match completely; a tracing does.',
      'The one that lights up completely is the one they traced. With the loupe, look at where lines start, end and break.',
    ],
    sigQuestion: 'What is the signature on the questioned document?',
    sigGenuine: 'It is genuine',
    sigTraced: (l) => `Traced from: ${l}`,
    uvTitle: 'Register book',
    uvPrompt: 'Someone altered a time in the register. Find it and work out the real one.',
    uvHints: [
      'Under the ultraviolet lamp, ink added later glows a different colour.',
      'Rub the page underneath from side to side without leaving gaps: the numbers will come out dark.',
    ],
    uvQuestion: (n) => `What leaving time had ${n} written before the alteration?`,
    printTitle: 'Printer dots',
    printPrompt: 'The document came from a colour laser printer, and those leave near-invisible dots that tell which printer it was and when.',
    printHints: [
      'Only one column in the grid is full from top to bottom. The template’s red column goes right on top of it.',
      'The windows give the time and the serial number. Find the printer with that number on its plate.',
    ],
    printQuestion: 'On which printer and at what time was it printed?',
    typeTitle: 'Typewritten letter',
    typePrompt: 'The document was typed. Every typewriter has worn or crooked letters: find out which one was used.',
    typeHints: [
      'Look closely at the most common letters (e, a, o, s): one sits high or low, or comes out crooked, broken, faint or clogged.',
      'The right machine prints every odd letter just like the document. If one differs, it isn’t that one.',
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
    sigPrompt: 'La victime a-t-elle vraiment signé ? Comparez la signature douteuse avec les authentiques des archives.',
    sigHints: [
      'Posez chaque signature authentique sur la douteuse. Les vraies ne coïncident jamais en tout point ; un calque, si.',
      'Celle qui s’allume en entier a servi de modèle. À la loupe, regardez les débuts, les fins et les coupures du trait.',
    ],
    sigQuestion: 'Qu’est-ce que la signature du document douteux ?',
    sigGenuine: 'Elle est authentique',
    sigTraced: (l) => `Calquée sur : ${l}`,
    uvTitle: 'Registre',
    uvPrompt: 'Quelqu’un a retouché une heure du registre. Trouvez-la et découvrez la vraie.',
    uvHints: [
      'Sous la lampe ultraviolette, l’encre ajoutée après brille d’une autre couleur.',
      'Frottez la feuille du dessous d’un bord à l’autre, sans laisser de trous : les chiffres sortiront en foncé.',
    ],
    uvQuestion: (n) => `Quelle heure de sortie ${n} avait-il ou elle écrite avant la retouche ?`,
    printTitle: 'Points d’imprimante',
    printPrompt: 'Le document sort d’une imprimante laser couleur, et celles-ci laissent des points presque invisibles qui disent laquelle et quand.',
    printHints: [
      'Une seule colonne de la grille est pleine de haut en bas. La colonne rouge du cache se pose juste dessus.',
      'Les fenêtres donnent l’heure et le numéro de série. Cherchez l’imprimante qui porte ce numéro sur sa plaque.',
    ],
    printQuestion: 'Sur quelle imprimante et à quelle heure a-t-il été imprimé ?',
    typeTitle: 'Lettre dactylographiée',
    typePrompt: 'Le document est tapé à la machine. Chaque machine a des lettres usées ou penchées : trouvez laquelle a servi.',
    typeHints: [
      'Regardez bien les lettres les plus fréquentes (e, a, o, s) : l’une est trop haute, trop basse, penchée, cassée, pâle ou empâtée.',
      'La bonne machine fait toutes les lettres étranges comme dans le document. Une seule différente, et ce n’est pas elle.',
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
    sigPrompt: 'A vítima assinou mesmo? Compare a assinatura duvidosa com as autênticas do arquivo.',
    sigHints: [
      'Ponha cada assinatura autêntica por cima da duvidosa. As verdadeiras nunca coincidem por completo; um decalque, sim.',
      'A que se acende toda foi a que usaram para decalcar. Com a lupa, veja os começos, os fins e os cortes da linha.',
    ],
    sigQuestion: 'O que é a assinatura do documento duvidoso?',
    sigGenuine: 'É autêntica',
    sigTraced: (l) => `Decalcada de: ${l}`,
    uvTitle: 'Livro de registo',
    uvPrompt: 'Alguém alterou uma hora do livro de registo. Encontre-a e descubra qual era a verdadeira.',
    uvHints: [
      'Com a lâmpada ultravioleta, a tinta acrescentada depois brilha de outra cor.',
      'Esfregue a folha de baixo de lado a lado, sem deixar falhas: os números saem escuros.',
    ],
    uvQuestion: (n) => `Que hora de saída tinha ${n} escrito antes do retoque?`,
    printTitle: 'Pontos de impressora',
    printPrompt: 'O documento saiu de uma impressora laser a cores, e essas deixam pontos quase invisíveis que dizem qual foi e quando.',
    printHints: [
      'Na grelha só há uma coluna cheia de cima a baixo. A coluna vermelha do molde fica mesmo por cima.',
      'As janelas dão a hora e o número de série. Procure a impressora com esse número na placa.',
    ],
    printQuestion: 'Em que impressora e a que horas foi impresso?',
    typeTitle: 'Carta à máquina',
    typePrompt: 'O documento foi escrito à máquina. Cada máquina tem letras gastas ou tortas: descubra com qual se escreveu.',
    typeHints: [
      'Veja com calma as letras que mais se repetem (e, a, o, s): alguma sobe, desce, sai torta, partida, fraca ou borrada.',
      'A máquina certa faz iguais todas as letras estranhas do documento. Com uma diferente, já não é essa.',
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
    sigPrompt: 'La vittima ha firmato davvero? Confronta la firma dubbia con quelle autentiche dell’archivio.',
    sigHints: [
      'Metti ogni firma autentica sopra quella dubbia. Quelle vere non coincidono mai del tutto; un ricalco sì.',
      'Quella che si accende tutta è quella usata per ricalcare. Con la lente, guarda gli inizi, le fini e le interruzioni della linea.',
    ],
    sigQuestion: 'Che cos’è la firma del documento dubbio?',
    sigGenuine: 'È autentica',
    sigTraced: (l) => `Ricalcata da: ${l}`,
    uvTitle: 'Registro',
    uvPrompt: 'Qualcuno ha ritoccato un’ora del registro. Trovala e scopri qual era quella vera.',
    uvHints: [
      'Con la lampada ultravioletta, l’inchiostro aggiunto dopo brilla di un altro colore.',
      'Strofina il foglio sotto da un lato all’altro, senza lasciare buchi: i numeri usciranno scuri.',
    ],
    uvQuestion: (n) => `Che ora di uscita aveva scritto ${n} prima del ritocco?`,
    printTitle: 'Puntini della stampante',
    printPrompt: 'Il documento è uscito da una stampante laser a colori, e queste lasciano puntini quasi invisibili che dicono quale è stata e quando.',
    printHints: [
      'Nella griglia c’è una sola colonna piena dall’alto in basso. La colonna rossa della mascherina va proprio lì sopra.',
      'Le finestre danno l’ora e il numero di serie. Cerca la stampante con quel numero sulla targhetta.',
    ],
    printQuestion: 'Su quale stampante e a che ora è stato stampato?',
    typeTitle: 'Lettera a macchina',
    typePrompt: 'Il documento è scritto a macchina. Ogni macchina ha lettere consumate o storte: scopri con quale è stato scritto.',
    typeHints: [
      'Guarda con calma le lettere più frequenti (e, a, o, s): qualcuna è troppo alta o bassa, storta, rotta, sbiadita o impastata.',
      'La macchina giusta fa uguali tutte le lettere strane del documento. Con una diversa, non è quella.',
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
    sigPrompt: 'Hat das Opfer wirklich unterschrieben? Vergleiche die fragliche Unterschrift mit den echten aus dem Archiv.',
    sigHints: [
      'Leg jede echte Unterschrift über die fragliche. Echte decken sich nie völlig; eine abgepauste schon.',
      'Die, die ganz aufleuchtet, diente als Vorlage. Sieh dir mit der Lupe an, wo die Linie beginnt, endet und unterbrochen ist.',
    ],
    sigQuestion: 'Was ist die Unterschrift auf dem fraglichen Dokument?',
    sigGenuine: 'Sie ist echt',
    sigTraced: (l) => `Durchgepaust von: ${l}`,
    uvTitle: 'Gästebuch',
    uvPrompt: 'Jemand hat eine Uhrzeit im Register geändert. Finde sie und ermittle die echte.',
    uvHints: [
      'Unter der UV-Lampe leuchtet später hinzugefügte Tinte in einer anderen Farbe.',
      'Reib das Blatt darunter von einer Seite zur anderen ein, ohne Lücken: Die Ziffern werden dunkel.',
    ],
    uvQuestion: (n) => `Welche Uhrzeit hatte ${n} vor der Änderung als Abgang eingetragen?`,
    printTitle: 'Druckerpunkte',
    printPrompt: 'Das Dokument kommt aus einem Farblaserdrucker, und die hinterlassen fast unsichtbare Punkte, die verraten, welcher es war und wann.',
    printHints: [
      'Im Raster ist nur eine Spalte von oben bis unten voll. Die rote Spalte der Schablone gehört genau darauf.',
      'Die Fenster zeigen Uhrzeit und Seriennummer. Such den Drucker mit dieser Nummer auf dem Schild.',
    ],
    printQuestion: 'Auf welchem Drucker und um wie viel Uhr wurde es gedruckt?',
    typeTitle: 'Getippter Brief',
    typePrompt: 'Das Dokument ist mit der Maschine geschrieben. Jede Schreibmaschine hat abgenutzte oder schiefe Buchstaben: Finde heraus, welche es war.',
    typeHints: [
      'Sieh dir die häufigsten Buchstaben (e, a, o, s) genau an: Einer sitzt zu hoch oder zu tief, ist schief, gebrochen, blass oder verschmiert.',
      'Die richtige Maschine druckt alle seltsamen Buchstaben genauso wie im Dokument. Ist einer anders, ist sie es nicht.',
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
