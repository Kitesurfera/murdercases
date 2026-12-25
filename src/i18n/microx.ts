// Textos del microscopio de comparación de la fase 73 (el tanque de agua y las dos medias balas), en los seis idiomas.
import type { Lang } from '../game/types';

export interface MicroxText {
  choose: string;
  roll: string;
  body: string;
  test: string;
  other: string;
  turned: string;
  all: string;
  fire: string;
  submit: string;
}

export const MICROX: Record<Lang, MicroxText> = {
  es: {
    choose: 'Elige un arma: el laboratorio la dispara en un tanque de agua y recupera su bala.',
    roll: 'Gira la bala con el dedo, arriba o abajo, hasta que las rayas sigan al otro lado.',
    body: 'Del cuerpo',
    test: 'De esta arma',
    other: 'Los surcos son distintos: no es esta',
    turned: 'Ha dado la vuelta entera y no casa: no es esta',
    all: '¡Todas las rayas siguen!',
    fire: 'Disparo de prueba',
    submit: 'Salió de esta arma',
  },
  en: {
    choose: 'Pick a gun: the lab fires it into a water tank and recovers its bullet.',
    roll: 'Roll the bullet up or down with your finger until the lines carry on to the other side.',
    body: 'From the body',
    test: 'From this gun',
    other: 'The grooves are different: not this one',
    turned: 'It’s gone all the way round without matching: not this one',
    all: 'Every line carries on!',
    fire: 'Test shot',
    submit: 'It came from this gun',
  },
  fr: {
    choose: 'Choisissez une arme : le labo la tire dans une cuve d’eau et récupère sa balle.',
    roll: 'Faites tourner la balle du doigt, vers le haut ou le bas, jusqu’à ce que les stries se prolongent de l’autre côté.',
    body: 'Du corps',
    test: 'De cette arme',
    other: 'Les rayures sont différentes : ce n’est pas elle',
    turned: 'Un tour complet sans rien trouver : ce n’est pas elle',
    all: 'Toutes les stries se prolongent !',
    fire: 'Tir d’essai',
    submit: 'Elle vient de cette arme',
  },
  pt: {
    choose: 'Escolhe uma arma: o laboratório dispara-a num tanque de água e recupera a bala.',
    roll: 'Roda a bala com o dedo, para cima ou para baixo, até as riscas continuarem do outro lado.',
    body: 'Do corpo',
    test: 'Desta arma',
    other: 'As estrias são diferentes: não é esta',
    turned: 'Deu a volta inteira e não casa: não é esta',
    all: 'Todas as riscas continuam!',
    fire: 'Tiro de teste',
    submit: 'Saiu desta arma',
  },
  it: {
    choose: 'Scegli un’arma: il laboratorio la spara in una vasca d’acqua e recupera il proiettile.',
    roll: 'Gira il proiettile con il dito, in su o in giù, finché le righe proseguono dall’altra parte.',
    body: 'Dal corpo',
    test: 'Da quest’arma',
    other: 'Le rigature sono diverse: non è questa',
    turned: 'Ha fatto un giro intero e non combacia: non è questa',
    all: 'Tutte le righe proseguono!',
    fire: 'Sparo di prova',
    submit: 'Viene da quest’arma',
  },
  de: {
    choose: 'Wähle eine Waffe: Das Labor schießt sie in einen Wassertank ab und birgt das Geschoss.',
    roll: 'Dreh das Geschoss mit dem Finger nach oben oder unten, bis die Riefen auf der anderen Seite weiterlaufen.',
    body: 'Aus dem Körper',
    test: 'Aus dieser Waffe',
    other: 'Die Züge sind anders: Die ist es nicht',
    turned: 'Einmal ganz herum und nichts passt: Die ist es nicht',
    all: 'Alle Riefen laufen weiter!',
    fire: 'Probeschuss',
    submit: 'Es kam aus dieser Waffe',
  },
};
