// Textos de la tarea del zumbido de la red (fase 27) en los seis idiomas y la función que la monta (la usan el generador
// y los casos escritos). Las etiquetas del gráfico (pasos, ejes, ayudas) están en la interfaz (`strings.ts`), porque las
// pinta la pantalla en el idioma de quien juega; aquí solo van el enunciado y la pista.
import { enfAnswer } from './enf.js';
import { registerShared, textHash, type Dict } from './i18n.js';
import type { EnfSpec, EnfTask, Lang } from './types.js';

export interface EnfText {
  lang: Lang;
  title: string;
  prompt: string;
  question: string;
  hints: [string, string];
  /** Pista: la grabación del culpable se hizo a tal hora. */
  clue: (culprit: string, time: string, k?: number) => string;
}

export const ENF_TEXT: Record<Lang, EnfText> = {
  es: {
    lang: 'es',
    title: 'Zumbido de la red',
    prompt:
      'La grabación coló el zumbido de la red eléctrica. Esa curva de frecuencia encaja en un solo minuto del registro de la operadora: deslízala hasta que case y lee la hora de verdad.',
    question: '¿A qué hora se grabó de verdad?',
    hints: [
      'La frecuencia de la red baila unos miliherzios y la operadora lo apunta minuto a minuto. La curva de la grabación es ese mismo baile: solo encaja en un sitio.',
      'Primero mira el zumbido: 50 Hz es red europea, 60 Hz americana. Luego desliza la curva por el registro hasta que el desajuste sea cero; ahí está la hora.',
    ],
    clue: (culprit, time, k = 0) =>
      [
        `Zumbido de la red: la grabación de ${culprit} se hizo a las ${time}, la hora de la muerte, y no a la hora que dice.`,
        `Zumbido de la red: la frecuencia de la red data la grabación de ${culprit} a las ${time}; su coartada no se sostiene.`,
      ][k],
  },
  en: {
    lang: 'en',
    title: 'Mains hum',
    prompt:
      "The recording picked up the mains hum. That frequency curve fits one single minute of the grid operator's log: slide it until it matches and read the real time.",
    question: 'When was it really recorded?',
    hints: [
      'The grid frequency drifts a few millihertz and the operator logs it minute by minute. The curve from the recording is that same drift: it only fits in one place.',
      'First check the hum: 50 Hz is the European grid, 60 Hz the American one. Then slide the curve along the log until the mismatch is zero; that is the time.',
    ],
    clue: (culprit, time, k = 0) =>
      [
        `Mains hum: ${culprit}'s recording was made at ${time}, the time of death — not when they claim.`,
        `Mains hum: the grid frequency dates ${culprit}'s recording to ${time}; the alibi doesn’t hold.`,
      ][k],
  },
  fr: {
    lang: 'fr',
    title: 'Ronflement du secteur',
    prompt:
      "L’enregistrement a capté le ronflement du secteur. Cette courbe de fréquence ne colle qu’à une seule minute du journal de l’opérateur : fais-la glisser jusqu’à ce qu’elle corresponde et lis l’heure réelle.",
    question: 'À quelle heure a-t-il vraiment été enregistré ?',
    hints: [
      'La fréquence du réseau fluctue de quelques millihertz et l’opérateur la note minute par minute. La courbe de l’enregistrement est cette même fluctuation : elle ne colle qu’à un seul endroit.',
      'Regarde d’abord le ronflement : 50 Hz, c’est le réseau européen ; 60 Hz, l’américain. Fais ensuite glisser la courbe sur le journal jusqu’à un écart nul ; c’est l’heure.',
    ],
    clue: (culprit, time, k = 0) =>
      [
        `Ronflement du secteur : l’enregistrement de ${culprit} a été fait à ${time}, l’heure de la mort, et non à l’heure annoncée.`,
        `Ronflement du secteur : la fréquence du réseau date l’enregistrement de ${culprit} à ${time} ; l’alibi ne tient pas.`,
      ][k],
  },
  pt: {
    lang: 'pt',
    title: 'Zumbido da rede',
    prompt:
      'A gravação apanhou o zumbido da rede elétrica. Essa curva de frequência encaixa num só minuto do registo da operadora: desliza-a até coincidir e lê a hora verdadeira.',
    question: 'A que horas foi mesmo gravada?',
    hints: [
      'A frequência da rede oscila uns milihertz e a operadora anota-a minuto a minuto. A curva da gravação é essa mesma oscilação: só encaixa num sítio.',
      'Primeiro vê o zumbido: 50 Hz é rede europeia, 60 Hz americana. Depois desliza a curva pelo registo até o desajuste ser zero; é essa a hora.',
    ],
    clue: (culprit, time, k = 0) =>
      [
        `Zumbido da rede: a gravação de ${culprit} foi feita às ${time}, a hora da morte, e não à hora que diz.`,
        `Zumbido da rede: a frequência da rede data a gravação de ${culprit} às ${time}; o álibi não se sustenta.`,
      ][k],
  },
  it: {
    lang: 'it',
    title: 'Ronzio di rete',
    prompt:
      'La registrazione ha captato il ronzio della rete elettrica. Quella curva di frequenza combacia con un solo minuto del registro del gestore: falla scorrere finché coincide e leggi l’ora vera.',
    question: 'A che ora è stata registrata davvero?',
    hints: [
      'La frequenza della rete oscilla di qualche millihertz e il gestore la annota minuto per minuto. La curva della registrazione è quella stessa oscillazione: combacia in un solo punto.',
      'Prima guarda il ronzio: 50 Hz è la rete europea, 60 Hz quella americana. Poi fai scorrere la curva sul registro finché lo scarto è zero; quella è l’ora.',
    ],
    clue: (culprit, time, k = 0) =>
      [
        `Ronzio di rete: la registrazione di ${culprit} è stata fatta alle ${time}, l’ora della morte, e non quando sostiene.`,
        `Ronzio di rete: la frequenza di rete data la registrazione di ${culprit} alle ${time}; l’alibi non regge.`,
      ][k],
  },
  de: {
    lang: 'de',
    title: 'Netzbrummen',
    prompt:
      'Die Aufnahme fing das Netzbrummen ein. Diese Frequenzkurve passt auf nur eine Minute im Protokoll des Netzbetreibers: schieb sie, bis sie passt, und lies die echte Uhrzeit ab.',
    question: 'Wann wurde sie wirklich aufgenommen?',
    hints: [
      'Die Netzfrequenz schwankt um ein paar Millihertz, und der Betreiber notiert das Minute für Minute. Die Kurve der Aufnahme ist dieselbe Schwankung: sie passt nur an einer Stelle.',
      'Schau zuerst aufs Brummen: 50 Hz ist das europäische Netz, 60 Hz das amerikanische. Schieb dann die Kurve übers Protokoll, bis die Abweichung null ist; das ist die Uhrzeit.',
    ],
    clue: (culprit, time, k = 0) =>
      [
        `Netzbrummen: ${culprit}s Aufnahme entstand um ${time}, zur Todeszeit — nicht zur angegebenen Zeit.`,
        `Netzbrummen: die Netzfrequenz datiert ${culprit}s Aufnahme auf ${time}; das Alibi hält nicht.`,
      ][k],
  },
};

const T_OF = (lang: Lang | EnfText) => (typeof lang === 'string' ? ENF_TEXT[lang] : lang);

/** Pista: la grabación del culpable se hizo a tal hora. */
export function enfClue(lang: Lang | EnfText, culprit: string, time: string, k = 0): string {
  return T_OF(lang).clue(culprit, time, k);
}

export function enfTask(
  lang: Lang | EnfText,
  p: {
    id: string;
    enf: EnfSpec;
    /** Etiqueta (hora) de cada momento marcado, por id. */
    labels: Record<string, string>;
    title?: string;
    prompt?: string;
    question?: string;
    icon?: string;
    requires?: string[];
    reveals: string[];
  },
): EnfTask {
  const T = T_OF(lang);
  const d = p.enf;
  return {
    id: p.id,
    role: 'analyst',
    kind: 'enf',
    icon: p.icon ?? '〰️',
    title: p.title ?? T.title,
    prompt: p.prompt ?? T.prompt,
    enf: d,
    question: p.question ?? T.question,
    options: d.marks.map((m) => ({ id: m.id, label: p.labels[m.id] ?? m.id })),
    answer: enfAnswer(d),
    hints: T.hints,
    ...(p.requires ? { requires: p.requires } : {}),
    reveals: p.reveals,
  };
}

// Diccionario compartido para los casos escritos en español (los textos fijos de la tarea).
for (const lang of Object.keys(ENF_TEXT) as Lang[]) {
  if (lang === 'es') continue;
  const es = ENF_TEXT.es;
  const t = ENF_TEXT[lang];
  const d: Dict = {};
  for (const k of ['title', 'prompt', 'question'] as const) d[textHash(es[k])] = t[k];
  es.hints.forEach((v, i) => (d[textHash(v)] = t.hints[i]));
  registerShared(lang, d);
}
