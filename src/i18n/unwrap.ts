// Fase 77: conseguir el papel antes de leerlo.
import type { Lang } from '../game/types';

export interface UnwrapText {
  drawer: string;
  folder: string;
  notThis: string;
  envelope: string;
  knife: string;
  torn: string;
  piece: string;
  dust: string;
  wipe: string;
}

export const UNWRAP: Record<Lang, UnwrapText> = {
  es: {
    drawer: 'Busca la carpeta «{name}». ¿En qué cajón está?',
    folder: 'Saca la carpeta «{name}».',
    notThis: 'Ahí no está.',
    envelope: 'Abre el sobre: pasa el abrecartas por el borde de arriba.',
    knife: 'Abrecartas',
    torn: 'Alguien lo rompió. Junta los trozos.',
    piece: 'Trozo {n}',
    dust: 'Lleva años en el archivo. Quítale el polvo con el dedo.',
    wipe: 'Quitar el polvo',
  },
  en: {
    drawer: 'Find the folder “{name}”. Which drawer is it in?',
    folder: 'Pull out the folder “{name}”.',
    notThis: 'It isn’t there.',
    envelope: 'Open the envelope: run the letter opener along the top edge.',
    knife: 'Letter opener',
    torn: 'Someone tore it up. Put the pieces together.',
    piece: 'Piece {n}',
    dust: 'It has been in the archive for years. Wipe the dust off with your finger.',
    wipe: 'Wipe the dust off',
  },
  fr: {
    drawer: 'Trouve le dossier « {name} ». Dans quel tiroir est-il ?',
    folder: 'Sors le dossier « {name} ».',
    notThis: 'Il n’est pas là.',
    envelope: 'Ouvre l’enveloppe : passe le coupe-papier le long du bord supérieur.',
    knife: 'Coupe-papier',
    torn: 'Quelqu’un l’a déchiré. Rassemble les morceaux.',
    piece: 'Morceau {n}',
    dust: 'Il est aux archives depuis des années. Enlève la poussière avec le doigt.',
    wipe: 'Enlever la poussière',
  },
  pt: {
    drawer: 'Procura a pasta «{name}». Em que gaveta está?',
    folder: 'Tira a pasta «{name}».',
    notThis: 'Não está aí.',
    envelope: 'Abre o envelope: passa o abre-cartas pela borda de cima.',
    knife: 'Abre-cartas',
    torn: 'Alguém o rasgou. Junta os pedaços.',
    piece: 'Pedaço {n}',
    dust: 'Está no arquivo há anos. Limpa-lhe o pó com o dedo.',
    wipe: 'Limpar o pó',
  },
  it: {
    drawer: 'Cerca la cartella «{name}». In che cassetto è?',
    folder: 'Tira fuori la cartella «{name}».',
    notThis: 'Non è lì.',
    envelope: 'Apri la busta: passa il tagliacarte lungo il bordo superiore.',
    knife: 'Tagliacarte',
    torn: 'Qualcuno l’ha strappato. Rimetti insieme i pezzi.',
    piece: 'Pezzo {n}',
    dust: 'È in archivio da anni. Togli la polvere con il dito.',
    wipe: 'Togliere la polvere',
  },
  de: {
    drawer: 'Such die Akte „{name}“. In welcher Schublade liegt sie?',
    folder: 'Zieh die Akte „{name}“ heraus.',
    notThis: 'Da ist sie nicht.',
    envelope: 'Öffne den Umschlag: Zieh den Brieföffner an der oberen Kante entlang.',
    knife: 'Brieföffner',
    torn: 'Jemand hat es zerrissen. Füg die Stücke zusammen.',
    piece: 'Stück {n}',
    dust: 'Es liegt seit Jahren im Archiv. Wisch den Staub mit dem Finger ab.',
    wipe: 'Staub abwischen',
  },
};
