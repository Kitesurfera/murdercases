// Los tiempos de la escena de un giro (ms), compartidos por el dibujo, la cola de la tele y el narrador: el golpe
// musical cae con el título, la voz empieza con el texto y el sello cae al final.
import { clueMs } from './tvLayout';

export const TWIST_AT = { title: 850, first: 1250, second: 1650, link: 2200, face: 2500, text: 3300, stamp: 3900 };

/** Lo que se queda un giro en pantalla: hasta que sale el texto, más lo que se tarda en leerlo. */
export const twistMs = (text: string) => TWIST_AT.text + clueMs(text) + 1000;
