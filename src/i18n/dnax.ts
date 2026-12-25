// Textos de la tarea de ADN de la fase 74 (las uñas y las láminas sobre la placa de luz), en los seis idiomas.
import type { Lang } from '../game/types';

export interface DnaxText {
  nails: string;
  choose: string;
  lay: string;
  sample: string;
  victim: string;
  isVictim: string;
  miss: string;
  all: string;
  submit: string;
}

export const DNAX: Record<Lang, DnaxText> = {
  es: {
    nails: 'Pasa el bastoncillo por debajo de cada uña para recoger la piel.',
    choose: 'Elige a alguien para comparar su ADN con el de las uñas.',
    lay: 'Arrastra su lámina hasta que encaje. Si es su piel, hay luz en todos los marcos.',
    sample: 'Piel de las uñas',
    victim: 'Víctima',
    isVictim: 'Es la víctima: su ADN también sale en la muestra, pero no cuenta',
    miss: 'Hay marcos sin luz: no es su piel',
    all: '¡Todos los marcos tienen luz!',
    submit: 'Es la piel de {name}',
  },
  en: {
    nails: 'Run the swab under each nail to collect the skin.',
    choose: 'Pick someone to compare their DNA with what was under the nails.',
    lay: 'Drag their film until it lines up. If it’s their skin, every frame has light in it.',
    sample: 'Skin from the nails',
    victim: 'Victim',
    isVictim: 'This is the victim: their DNA shows up in the sample too, but doesn’t count',
    miss: 'Some frames are dark: it’s not their skin',
    all: 'Every frame is lit!',
    submit: 'It’s {name}’s skin',
  },
  fr: {
    nails: 'Passez l’écouvillon sous chaque ongle pour recueillir la peau.',
    choose: 'Choisissez quelqu’un pour comparer son ADN avec celui des ongles.',
    lay: 'Faites glisser son film jusqu’à ce qu’il s’ajuste. Si c’est sa peau, chaque cadre est éclairé.',
    sample: 'Peau des ongles',
    victim: 'Victime',
    isVictim: 'C’est la victime : son ADN apparaît aussi dans l’échantillon, mais ne compte pas',
    miss: 'Des cadres sont vides : ce n’est pas sa peau',
    all: 'Tous les cadres sont éclairés !',
    submit: 'C’est la peau de {name}',
  },
  pt: {
    nails: 'Passa a zaragatoa por baixo de cada unha para recolher a pele.',
    choose: 'Escolhe alguém para comparar o seu ADN com o das unhas.',
    lay: 'Arrasta a lâmina até encaixar. Se for a sua pele, há luz em todas as molduras.',
    sample: 'Pele das unhas',
    victim: 'Vítima',
    isVictim: 'É a vítima: o seu ADN também aparece na amostra, mas não conta',
    miss: 'Há molduras sem luz: não é a sua pele',
    all: 'Todas as molduras têm luz!',
    submit: 'É a pele de {name}',
  },
  it: {
    nails: 'Passa il tampone sotto ogni unghia per raccogliere la pelle.',
    choose: 'Scegli qualcuno per confrontare il suo DNA con quello delle unghie.',
    lay: 'Trascina la sua pellicola finché combacia. Se la pelle è sua, c’è luce in tutti i riquadri.',
    sample: 'Pelle delle unghie',
    victim: 'Vittima',
    isVictim: 'È la vittima: il suo DNA compare nel campione, ma non conta',
    miss: 'Ci sono riquadri senza luce: non è la sua pelle',
    all: 'Tutti i riquadri hanno luce!',
    submit: 'È la pelle di {name}',
  },
  de: {
    nails: 'Fahr mit dem Tupfer unter jeden Nagel, um die Haut aufzunehmen.',
    choose: 'Wähle jemanden aus, um die DNA mit der unter den Nägeln zu vergleichen.',
    lay: 'Zieh die Folie, bis sie passt. Ist es die richtige Haut, leuchtet jeder Rahmen.',
    sample: 'Haut unter den Nägeln',
    victim: 'Opfer',
    isVictim: 'Das ist das Opfer: Die DNA ist auch in der Spur, zählt aber nicht',
    miss: 'Manche Rahmen bleiben dunkel: Es ist nicht diese Haut',
    all: 'Alle Rahmen leuchten!',
    submit: 'Es ist die Haut von {name}',
  },
};
