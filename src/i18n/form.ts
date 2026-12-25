// Fase 80: «Informe con huecos».
import type { Lang } from '../game/types';

export interface FormText {
  title: string;
  hint: string;
  /** Cerrado: las tareas que faltan. */
  closed: string;
  open: string;
  filled: string;
  head: string;
  accuse: string;
  of: string;
  how: string;
  why: string;
  proof: string;
  others: string;
  nothing: string;
  pick: string;
  proven: string;
  signed: string;
  submit: string;
  left: string;
  leftOne: string;
  leftNone: string;
  few: string;
  many: string;
  fewHint: string;
  manyHint: string;
  /** Rótulo de la tele. */
  reading: string;
  noReport: string;
  used: string;
  review: string;
  points: string;
  radioFew: string;
  radioMany: string;
}

export const FORM: Record<Lang, FormText> = {
  es: {
    title: 'Informe del caso',
    hint: 'Rellenadlo entre todo el equipo antes de acusar. Comisaría lo lee y solo dice si tiene dos fallos o menos.',
    closed: 'Se abre al resolver:',
    open: 'Rellenar el informe',
    filled: '{n} de {m} huecos',
    head: 'Informe n.º {code}',
    accuse: 'Se acusa a',
    of: 'de matar a {victim}',
    how: 'Cómo murió',
    why: 'Motivo',
    proof: 'La prueba que señala a esa persona',
    others: 'Qué deja fuera a cada sospechoso',
    nothing: 'Nada: sigue bajo sospecha',
    pick: 'Rellenar',
    proven: 'demostrado al recrear el crimen',
    signed: 'Firman',
    submit: 'Presentar el informe',
    left: 'Lo leerán {n} veces más',
    leftOne: 'Lo leerán una vez más',
    leftNone: 'Ya no lo leerán más',
    few: 'Dos fallos o menos',
    many: 'Más de dos fallos',
    fewHint: 'No dicen cuántos ni cuáles. Podéis acusar o seguir repasando.',
    manyHint: 'No dicen cuáles. Repasad juntos quién tiene cada prueba.',
    reading: 'Comisaría lee vuestro informe',
    noReport: 'Aún no habéis presentado el informe del caso.',
    used: 'Puesto con lo que dice vuestro informe.',
    review: 'Vuestro informe: {n} de {m} bien',
    points: 'Informe',
    radioFew: '{name} presenta el informe: dos fallos o menos',
    radioMany: '{name} presenta el informe: más de dos fallos',
  },
  en: {
    title: 'Case report',
    hint: 'Fill it in together before you accuse. Headquarters reads it and only says whether it has two mistakes or fewer.',
    closed: 'Opens when you solve:',
    open: 'Fill in the report',
    filled: '{n} of {m} blanks',
    head: 'Report no. {code}',
    accuse: 'The accused is',
    of: 'for killing {victim}',
    how: 'How they died',
    why: 'Motive',
    proof: 'The evidence that points to that person',
    others: 'What rules out each suspect',
    nothing: 'Nothing: still a suspect',
    pick: 'Fill in',
    proven: 'proven by recreating the crime',
    signed: 'Signed by',
    submit: 'Hand in the report',
    left: 'They will read it {n} more times',
    leftOne: 'They will read it one more time',
    leftNone: 'They won’t read it again',
    few: 'Two mistakes or fewer',
    many: 'More than two mistakes',
    fewHint: 'They don’t say how many or which. You can accuse or keep checking.',
    manyHint: 'They don’t say which. Go over who has each piece of evidence.',
    reading: 'Headquarters is reading your report',
    noReport: 'You haven’t handed in the case report yet.',
    used: 'Filled in from your report.',
    review: 'Your report: {n} of {m} right',
    points: 'Report',
    radioFew: '{name} hands in the report: two mistakes or fewer',
    radioMany: '{name} hands in the report: more than two mistakes',
  },
  fr: {
    title: 'Rapport de l’affaire',
    hint: 'Remplissez-le ensemble avant d’accuser. Le commissariat le lit et dit seulement s’il contient deux erreurs ou moins.',
    closed: 'S’ouvre quand vous résolvez :',
    open: 'Remplir le rapport',
    filled: '{n} blancs sur {m}',
    head: 'Rapport n° {code}',
    accuse: 'Est accusé(e)',
    of: 'du meurtre de {victim}',
    how: 'Cause de la mort',
    why: 'Mobile',
    proof: 'La preuve qui désigne cette personne',
    others: 'Ce qui écarte chaque suspect',
    nothing: 'Rien : toujours suspect',
    pick: 'Remplir',
    proven: 'prouvé en reconstituant le crime',
    signed: 'Signé par',
    submit: 'Remettre le rapport',
    left: 'Il sera encore lu {n} fois',
    leftOne: 'Il sera lu encore une fois',
    leftNone: 'Il ne sera plus lu',
    few: 'Deux erreurs ou moins',
    many: 'Plus de deux erreurs',
    fewHint: 'On ne dit ni combien ni lesquelles. Vous pouvez accuser ou continuer à vérifier.',
    manyHint: 'On ne dit pas lesquelles. Revoyez ensemble qui a chaque preuve.',
    reading: 'Le commissariat lit votre rapport',
    noReport: 'Vous n’avez pas encore remis le rapport de l’affaire.',
    used: 'Repris de votre rapport.',
    review: 'Votre rapport : {n} sur {m} justes',
    points: 'Rapport',
    radioFew: '{name} remet le rapport : deux erreurs ou moins',
    radioMany: '{name} remet le rapport : plus de deux erreurs',
  },
  pt: {
    title: 'Relatório do caso',
    hint: 'Preencham-no em equipa antes de acusar. A esquadra lê-o e só diz se tem dois erros ou menos.',
    closed: 'Abre-se ao resolver:',
    open: 'Preencher o relatório',
    filled: '{n} de {m} espaços',
    head: 'Relatório n.º {code}',
    accuse: 'Acusa-se',
    of: 'de matar {victim}',
    how: 'Como morreu',
    why: 'Motivo',
    proof: 'A prova que aponta para essa pessoa',
    others: 'O que exclui cada suspeito',
    nothing: 'Nada: continua sob suspeita',
    pick: 'Preencher',
    proven: 'demonstrado ao recriar o crime',
    signed: 'Assinam',
    submit: 'Entregar o relatório',
    left: 'Será lido mais {n} vezes',
    leftOne: 'Será lido mais uma vez',
    leftNone: 'Já não será lido outra vez',
    few: 'Dois erros ou menos',
    many: 'Mais de dois erros',
    fewHint: 'Não dizem quantos nem quais. Podem acusar ou continuar a rever.',
    manyHint: 'Não dizem quais. Revejam juntos quem tem cada prova.',
    reading: 'A esquadra lê o vosso relatório',
    noReport: 'Ainda não entregaram o relatório do caso.',
    used: 'Preenchido com o que diz o vosso relatório.',
    review: 'O vosso relatório: {n} de {m} certos',
    points: 'Relatório',
    radioFew: '{name} entrega o relatório: dois erros ou menos',
    radioMany: '{name} entrega o relatório: mais de dois erros',
  },
  it: {
    title: 'Rapporto del caso',
    hint: 'Compilatelo insieme prima di accusare. La centrale lo legge e dice solo se ha due errori o meno.',
    closed: 'Si apre quando risolvete:',
    open: 'Compila il rapporto',
    filled: '{n} spazi su {m}',
    head: 'Rapporto n. {code}',
    accuse: 'Si accusa',
    of: 'di aver ucciso {victim}',
    how: 'Causa della morte',
    why: 'Movente',
    proof: 'La prova che indica quella persona',
    others: 'Che cosa esclude ogni sospettato',
    nothing: 'Niente: resta tra i sospettati',
    pick: 'Compila',
    proven: 'dimostrato ricreando il delitto',
    signed: 'Firmano',
    submit: 'Consegna il rapporto',
    left: 'Lo leggeranno altre {n} volte',
    leftOne: 'Lo leggeranno ancora una volta',
    leftNone: 'Non lo leggeranno più',
    few: 'Due errori o meno',
    many: 'Più di due errori',
    fewHint: 'Non dicono quanti né quali. Potete accusare o continuare a controllare.',
    manyHint: 'Non dicono quali. Ripassate insieme chi ha ogni prova.',
    reading: 'La centrale legge il vostro rapporto',
    noReport: 'Non avete ancora consegnato il rapporto del caso.',
    used: 'Compilato con quello che dice il vostro rapporto.',
    review: 'Il vostro rapporto: {n} giusti su {m}',
    points: 'Rapporto',
    radioFew: '{name} consegna il rapporto: due errori o meno',
    radioMany: '{name} consegna il rapporto: più di due errori',
  },
  de: {
    title: 'Fallbericht',
    hint: 'Füllt ihn gemeinsam aus, bevor ihr anklagt. Das Präsidium liest ihn und sagt nur, ob er höchstens zwei Fehler hat.',
    closed: 'Öffnet sich, wenn ihr löst:',
    open: 'Bericht ausfüllen',
    filled: '{n} von {m} Lücken',
    head: 'Bericht Nr. {code}',
    accuse: 'Angeklagt wird',
    of: 'wegen Mordes an {victim}',
    how: 'Todesursache',
    why: 'Motiv',
    proof: 'Das Beweisstück gegen diese Person',
    others: 'Was die einzelnen Verdächtigen entlastet',
    nothing: 'Nichts: weiter unter Verdacht',
    pick: 'Ausfüllen',
    proven: 'beim Nachstellen der Tat bewiesen',
    signed: 'Gezeichnet',
    submit: 'Bericht abgeben',
    left: 'Er wird noch {n}-mal gelesen',
    leftOne: 'Er wird noch einmal gelesen',
    leftNone: 'Er wird nicht mehr gelesen',
    few: 'Höchstens zwei Fehler',
    many: 'Mehr als zwei Fehler',
    fewHint: 'Wie viele und welche, sagt niemand. Ihr könnt anklagen oder weiter prüfen.',
    manyHint: 'Welche, sagt niemand. Geht gemeinsam durch, wer welchen Beweis hat.',
    reading: 'Das Präsidium liest euren Bericht',
    noReport: 'Ihr habt den Fallbericht noch nicht abgegeben.',
    used: 'Aus eurem Bericht übernommen.',
    review: 'Euer Bericht: {n} von {m} richtig',
    points: 'Bericht',
    radioFew: '{name} gibt den Bericht ab: höchstens zwei Fehler',
    radioMany: '{name} gibt den Bericht ab: mehr als zwei Fehler',
  },
};
