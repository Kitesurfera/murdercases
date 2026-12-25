// Fase 85: caso exprés.
import type { Lang } from '../game/types';

export interface ExpressText {
  tag: string;
  title: string;
  sub: string;
  /** En la ficha: qué cambia respecto a un caso normal. */
  about: string;
  again: string;
}

export const EXPRESS: Record<Lang, ExpressText> = {
  es: {
    tag: 'Exprés',
    title: 'Caso exprés',
    sub: 'Diez minutos: una escena, tres sospechosos y un giro.',
    about: 'Caso exprés: va al grano, sin informe ni recreación. Bueno para gente que juega por primera vez o para una ronda más.',
    again: 'Otro exprés',
  },
  en: {
    tag: 'Express',
    title: 'Express case',
    sub: 'Ten minutes: one scene, three suspects and a twist.',
    about: 'Express case: straight to the point, no report and no re-enactment. Good for first-timers or for one more round.',
    again: 'Another express',
  },
  fr: {
    tag: 'Express',
    title: 'Affaire express',
    sub: 'Dix minutes : une scène, trois suspects et un rebondissement.',
    about: 'Affaire express : droit au but, sans rapport ni reconstitution. Idéale pour une première partie ou une dernière manche.',
    again: 'Encore une express',
  },
  pt: {
    tag: 'Expresso',
    title: 'Caso expresso',
    sub: 'Dez minutos: uma cena, três suspeitos e uma reviravolta.',
    about: 'Caso expresso: direto ao assunto, sem relatório nem recriação. Bom para quem joga pela primeira vez ou para mais uma ronda.',
    again: 'Outro expresso',
  },
  it: {
    tag: 'Lampo',
    title: 'Caso lampo',
    sub: 'Dieci minuti: una scena, tre sospettati e un colpo di scena.',
    about: 'Caso lampo: dritto al punto, senza rapporto né ricostruzione. Perfetto per chi gioca la prima volta o per un ultimo giro.',
    again: 'Un altro lampo',
  },
  de: {
    tag: 'Blitz',
    title: 'Blitzfall',
    sub: 'Zehn Minuten: ein Tatort, drei Verdächtige und eine Wendung.',
    about: 'Blitzfall: ohne Umwege, ohne Bericht und Nachstellung. Gut für Neulinge oder für eine letzte Runde.',
    again: 'Noch ein Blitzfall',
  },
};
