// Textos de las herramientas de la fase 63 (cámara, huellas, cifrado y cerraduras), en los seis idiomas.
import type { Lang } from '../game/types';

interface LabText {
  play: string;
  pause: string;
  rodHint: string;
  rodNone: string;
  /** Huellas */
  dust: string;
  chooseCard: string;
  overlay: string;
  turn: string;
  same: string;
  twelve: string;
  /** Cifrado y cerraduras */
  wheel: string;
  pin: string;
}

export const LAB: Record<Lang, LabText> = {
  es: {
    play: 'Reproducir',
    pause: 'Pausa',
    rodHint: 'Arrastra sobre la imagen hasta poner el travesaño amarillo en lo alto de la capucha.',
    rodNone: 'Rebobina hasta que se vea a alguien para medirlo.',
    dust: 'Pasa la brocha con polvo por encima hasta que salga la huella.',
    chooseCard: 'Elige una ficha para poner el calco encima.',
    overlay: 'Arrastra el calco rojo y gíralo hasta ver si las crestas casan.',
    turn: 'Girar el calco',
    same: 'Es la misma huella',
    twelve: '12 puntos coinciden: es la misma huella.',
    wheel: 'Gira el disco de dentro con el dedo hasta que el papel diga algo.',
    pin: 'Introduce el PIN',
  },
  en: {
    play: 'Play',
    pause: 'Pause',
    rodHint: 'Drag on the picture until the yellow bar sits on top of the hood.',
    rodNone: 'Rewind until someone is in shot to measure them.',
    dust: 'Brush powder over it until the print shows up.',
    chooseCard: 'Pick a card to lay the tracing over it.',
    overlay: 'Drag the red tracing and turn it to see whether the ridges line up.',
    turn: 'Turn the tracing',
    same: 'It’s the same print',
    twelve: '12 points match: it’s the same print.',
    wheel: 'Turn the inner disc with your finger until the note makes sense.',
    pin: 'Enter PIN',
  },
  fr: {
    play: 'Lecture',
    pause: 'Pause',
    rodHint: 'Faites glisser sur l’image jusqu’à poser la barre jaune en haut de la capuche.',
    rodNone: 'Rembobinez jusqu’à voir quelqu’un pour le mesurer.',
    dust: 'Passez le pinceau de poudre jusqu’à faire apparaître l’empreinte.',
    chooseCard: 'Choisissez une fiche pour y poser le calque.',
    overlay: 'Faites glisser le calque rouge et tournez-le pour voir si les crêtes coïncident.',
    turn: 'Tourner le calque',
    same: 'C’est la même empreinte',
    twelve: '12 points concordent : c’est la même empreinte.',
    wheel: 'Tournez le disque intérieur du doigt jusqu’à ce que le papier ait un sens.',
    pin: 'Saisissez le code PIN',
  },
  pt: {
    play: 'Reproduzir',
    pause: 'Pausa',
    rodHint: 'Arrasta sobre a imagem até pôr a barra amarela no alto do capuz.',
    rodNone: 'Rebobina até se ver alguém para medir.',
    dust: 'Passa o pincel com pó por cima até aparecer a impressão.',
    chooseCard: 'Escolhe uma ficha para pôr o decalque por cima.',
    overlay: 'Arrasta o decalque vermelho e roda-o para ver se as cristas coincidem.',
    turn: 'Rodar o decalque',
    same: 'É a mesma impressão',
    twelve: '12 pontos coincidem: é a mesma impressão.',
    wheel: 'Roda o disco de dentro com o dedo até o papel fazer sentido.',
    pin: 'Introduz o PIN',
  },
  it: {
    play: 'Riproduci',
    pause: 'Pausa',
    rodHint: 'Trascina sull’immagine fino a mettere la barra gialla in cima al cappuccio.',
    rodNone: 'Riavvolgi finché non si vede qualcuno da misurare.',
    dust: 'Passa il pennello con la polvere finché non appare l’impronta.',
    chooseCard: 'Scegli una scheda per metterci sopra il ricalco.',
    overlay: 'Trascina il ricalco rosso e giralo per vedere se le creste combaciano.',
    turn: 'Girare il ricalco',
    same: 'È la stessa impronta',
    twelve: '12 punti coincidono: è la stessa impronta.',
    wheel: 'Gira il disco interno con il dito finché il foglio non ha senso.',
    pin: 'Inserisci il PIN',
  },
  de: {
    play: 'Abspielen',
    pause: 'Pause',
    rodHint: 'Zieh auf dem Bild, bis die gelbe Latte oben auf der Kapuze liegt.',
    rodNone: 'Spul zurück, bis jemand zu sehen ist, um zu messen.',
    dust: 'Streich mit dem Pulverpinsel darüber, bis der Abdruck erscheint.',
    chooseCard: 'Wähl eine Karte, um die Pause darüberzulegen.',
    overlay: 'Zieh die rote Pause und dreh sie, um zu sehen, ob die Leisten passen.',
    turn: 'Pause drehen',
    same: 'Es ist derselbe Abdruck',
    twelve: '12 Punkte stimmen überein: Es ist derselbe Abdruck.',
    wheel: 'Dreh die innere Scheibe mit dem Finger, bis der Zettel Sinn ergibt.',
    pin: 'PIN eingeben',
  },
};
