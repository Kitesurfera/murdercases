// Textos de la tarea de marcas de herramienta (fase 34) en los seis idiomas y la función que la monta (la usan el
// generador y los casos escritos).
import { toolmarkAnswer } from './toolmark.js';
import { registerShared, textHash, type Dict } from './i18n.js';
import type { Lang, ToolKind, ToolmarkSpec, ToolmarkTask } from './types.js';

type Place = ToolmarkSpec['place'];

export interface ToolmarkText {
  lang: Lang;
  title: string;
  prompt: string;
  question: string;
  hints: [string, string];
  /** Nombre de cada herramienta, para las fichas («Destornillador»). */
  tools: Record<ToolKind, string>;
  /** Rótulo del molde según lo que se forzó («Molde del marco de la puerta»). */
  cast: Record<Place, string>;
  /** Pista: con qué herramienta y de quién se forzó (dos redacciones). */
  clue: (culprit: string, tool: ToolKind, place: Place, k?: number) => string;
  /** Frase de la solución. */
  story: (culprit: string, tool: ToolKind, place: Place) => string;
}

const pick = <K extends string>(m: Record<K, string>, k: K) => m[k];

export const TOOLMARK_TEXT: Record<Lang, ToolmarkText> = {
  es: (() => {
    const art: Record<ToolKind, string> = { screwdriver: 'el destornillador', chisel: 'el formón', crowbar: 'la palanqueta' };
    const thing: Record<Place, string> = { door: 'la puerta', window: 'la ventana', drawer: 'el cajón del escritorio' };
    const mark: Record<Place, string> = { door: 'el marco de la puerta', window: 'el marco de la ventana', drawer: 'el cajón del escritorio' };
    return {
      lang: 'es',
      title: 'Marcas de herramienta',
      prompt:
        'Quien entró forzó la cerradura con una herramienta de punta plana, y la punta dejó su huella. Mide la marca del molde con la pinza y haz marcas de prueba con las herramientas requisadas: solo una deja las rayas en su sitio.',
      question: '¿Con qué herramienta se forzó?',
      hints: [
        'Mide la marca de borde a borde: las herramientas de otra anchura quedan fuera.',
        'Las mellas del filo dejan rayas. Pon la marca de prueba debajo del molde: con la buena, todas las rayas caen en su sitio; basta una fuera para descartarla.',
      ],
      tools: { screwdriver: 'Destornillador', chisel: 'Formón', crowbar: 'Palanqueta' },
      cast: { door: 'Molde del marco de la puerta', window: 'Molde del marco de la ventana', drawer: 'Molde del cajón del escritorio' },
      clue: (c, t, pl, k = 0) =>
        [
          `Marcas de herramienta: ${pick(thing, pl)} se forzó con ${pick(art, t)} de ${c}. Las mellas del filo casan con la marca.`,
          `Marcas de herramienta: la marca de ${pick(mark, pl)} es de ${pick(art, t)} de ${c}, mella por mella.`,
        ][k],
      story: (c, t, pl) => `${c} forzó ${pick(thing, pl)} con su ${pick({ screwdriver: 'destornillador', chisel: 'formón', crowbar: 'palanqueta' }, t)}.`,
    };
  })(),
  en: (() => {
    const tool: Record<ToolKind, string> = { screwdriver: 'screwdriver', chisel: 'chisel', crowbar: 'crowbar' };
    const thing: Record<Place, string> = { door: 'The door', window: 'The window', drawer: 'The desk drawer' };
    const mark: Record<Place, string> = { door: 'the door frame', window: 'the window frame', drawer: 'the desk drawer' };
    return {
      lang: 'en',
      title: 'Tool marks',
      prompt:
        'Whoever got in forced the lock with a flat-tipped tool, and the tip left its print. Measure the mark on the cast with the calliper and make test marks with the seized tools: only one puts the lines in the right place.',
      question: 'Which tool was it forced with?',
      hints: [
        'Measure the mark from edge to edge: tools of another width are out.',
        'The nicks on the blade leave lines. Put the test mark under the cast: with the right tool, every line falls in place; a single one out is enough to rule it out.',
      ],
      tools: { screwdriver: 'Screwdriver', chisel: 'Chisel', crowbar: 'Crowbar' },
      cast: { door: 'Cast of the door frame', window: 'Cast of the window frame', drawer: 'Cast of the desk drawer' },
      clue: (c, t, pl, k = 0) =>
        [
          `Tool marks: ${pick(thing, pl)} was forced with ${c}'s ${pick(tool, t)}. The nicks on the blade match the mark.`,
          `Tool marks: the mark on ${pick(mark, pl)} was made by ${c}'s ${pick(tool, t)}, nick for nick.`,
        ][k],
      story: (c, t, pl) => `${c} forced ${pick(thing, pl).toLowerCase()} with their own ${pick(tool, t)}.`,
    };
  })(),
  fr: (() => {
    const tool: Record<ToolKind, string> = { screwdriver: 'tournevis', chisel: 'ciseau à bois', crowbar: 'pied-de-biche' };
    const forced: Record<Place, string> = { door: 'la porte a été forcée', window: 'la fenêtre a été forcée', drawer: 'le tiroir du bureau a été forcé' };
    const thing: Record<Place, string> = { door: 'la porte', window: 'la fenêtre', drawer: 'le tiroir du bureau' };
    const mark: Record<Place, string> = { door: 'le chambranle de la porte', window: 'le cadre de la fenêtre', drawer: 'le tiroir du bureau' };
    return {
      lang: 'fr',
      title: 'Traces d’outils',
      prompt:
        'La personne entrée a forcé la serrure avec un outil à bout plat, et le bout a laissé son empreinte. Mesurez la trace du moulage au pied à coulisse et faites des traces de test avec les outils saisis : un seul place les stries au bon endroit.',
      question: 'Avec quel outil a-t-on forcé ?',
      hints: [
        'Mesurez la trace d’un bord à l’autre : les outils d’une autre largeur sont écartés.',
        'Les ébréchures de la lame laissent des stries. Placez la trace de test sous le moulage : avec le bon outil, chaque strie tombe à sa place ; une seule décalée suffit à l’écarter.',
      ],
      tools: { screwdriver: 'Tournevis', chisel: 'Ciseau à bois', crowbar: 'Pied-de-biche' },
      cast: { door: 'Moulage du chambranle de la porte', window: 'Moulage du cadre de la fenêtre', drawer: 'Moulage du tiroir du bureau' },
      clue: (c, t, pl, k = 0) =>
        [
          `Traces d’outils : ${pick(forced, pl)} avec le ${pick(tool, t)} de ${c}. Les ébréchures de la lame correspondent à la trace.`,
          `Traces d’outils : la trace laissée sur ${pick(mark, pl)} vient du ${pick(tool, t)} de ${c}, ébréchure par ébréchure.`,
        ][k],
      story: (c, t, pl) => `${c} a forcé ${pick(thing, pl)} avec son propre ${pick(tool, t)}.`,
    };
  })(),
  pt: (() => {
    const withT: Record<ToolKind, string> = { screwdriver: 'com a chave de fendas', chisel: 'com o formão', crowbar: 'com o pé de cabra' };
    const ofT: Record<ToolKind, string> = { screwdriver: 'da chave de fendas', chisel: 'do formão', crowbar: 'do pé de cabra' };
    const own: Record<ToolKind, string> = { screwdriver: 'com a sua chave de fendas', chisel: 'com o seu formão', crowbar: 'com o seu pé de cabra' };
    const forced: Record<Place, string> = { door: 'a porta foi forçada', window: 'a janela foi forçada', drawer: 'a gaveta da secretária foi forçada' };
    const thing: Record<Place, string> = { door: 'a porta', window: 'a janela', drawer: 'a gaveta da secretária' };
    const mark: Record<Place, string> = { door: 'no aro da porta', window: 'no caixilho da janela', drawer: 'na gaveta da secretária' };
    return {
      lang: 'pt',
      title: 'Marcas de ferramenta',
      prompt:
        'Quem entrou forçou a fechadura com uma ferramenta de ponta plana, e a ponta deixou a sua marca. Mede a marca do molde com o paquímetro e faz marcas de teste com as ferramentas apreendidas: só uma deixa as riscas no sítio.',
      question: 'Com que ferramenta se forçou?',
      hints: [
        'Mede a marca de ponta a ponta: as ferramentas de outra largura ficam de fora.',
        'As mossas do gume deixam riscas. Põe a marca de teste por baixo do molde: com a certa, todas as riscas caem no sítio; basta uma fora para a excluir.',
      ],
      tools: { screwdriver: 'Chave de fendas', chisel: 'Formão', crowbar: 'Pé de cabra' },
      cast: { door: 'Molde do aro da porta', window: 'Molde do caixilho da janela', drawer: 'Molde da gaveta da secretária' },
      clue: (c, t, pl, k = 0) =>
        [
          `Marcas de ferramenta: ${pick(forced, pl)} ${pick(withT, t)} de ${c}. As mossas do gume coincidem com a marca.`,
          `Marcas de ferramenta: a marca deixada ${pick(mark, pl)} é ${pick(ofT, t)} de ${c}, mossa a mossa.`,
        ][k],
      story: (c, t, pl) => `${c} forçou ${pick(thing, pl)} ${pick(own, t)}.`,
    };
  })(),
  it: (() => {
    const withT: Record<ToolKind, string> = { screwdriver: 'con il cacciavite', chisel: 'con lo scalpello', crowbar: 'con il piede di porco' };
    const ofT: Record<ToolKind, string> = { screwdriver: 'del cacciavite', chisel: 'dello scalpello', crowbar: 'del piede di porco' };
    const own: Record<ToolKind, string> = { screwdriver: 'con il proprio cacciavite', chisel: 'con il proprio scalpello', crowbar: 'con il proprio piede di porco' };
    const forced: Record<Place, string> = { door: 'la porta è stata forzata', window: 'la finestra è stata forzata', drawer: 'il cassetto della scrivania è stato forzato' };
    const thing: Record<Place, string> = { door: 'la porta', window: 'la finestra', drawer: 'il cassetto della scrivania' };
    const mark: Record<Place, string> = { door: 'sullo stipite della porta', window: 'sul telaio della finestra', drawer: 'sul cassetto della scrivania' };
    return {
      lang: 'it',
      title: 'Segni di attrezzi',
      prompt:
        'Chi è entrato ha forzato la serratura con un attrezzo a punta piatta, e la punta ha lasciato la sua impronta. Misura il segno del calco con il calibro e fai segni di prova con gli attrezzi sequestrati: solo uno mette le righe al loro posto.',
      question: 'Con quale attrezzo si è forzato?',
      hints: [
        'Misura il segno da un bordo all’altro: gli attrezzi di un’altra larghezza sono esclusi.',
        'Le intaccature della lama lasciano righe. Metti il segno di prova sotto il calco: con quello giusto, ogni riga cade al suo posto; ne basta una fuori per escluderlo.',
      ],
      tools: { screwdriver: 'Cacciavite', chisel: 'Scalpello', crowbar: 'Piede di porco' },
      cast: { door: 'Calco dello stipite della porta', window: 'Calco del telaio della finestra', drawer: 'Calco del cassetto della scrivania' },
      clue: (c, t, pl, k = 0) =>
        [
          `Segni di attrezzi: ${pick(forced, pl)} ${pick(withT, t)} di ${c}. Le intaccature della lama combaciano con il segno.`,
          `Segni di attrezzi: il segno lasciato ${pick(mark, pl)} è ${pick(ofT, t)} di ${c}, intaccatura per intaccatura.`,
        ][k],
      story: (c, t, pl) => `${c} ha forzato ${pick(thing, pl)} ${pick(own, t)}.`,
    };
  })(),
  de: (() => {
    const tool: Record<ToolKind, string> = { screwdriver: 'Schraubenzieher', chisel: 'Stemmeisen', crowbar: 'Brecheisen' };
    const subj: Record<Place, string> = { door: 'die Tür', window: 'das Fenster', drawer: 'die Schreibtischschublade' };
    const mark: Record<Place, string> = { door: 'am Türrahmen', window: 'am Fensterrahmen', drawer: 'an der Schreibtischschublade' };
    const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
    return {
      lang: 'de',
      title: 'Werkzeugspuren',
      prompt:
        'Wer eingedrungen ist, hat das Schloss mit einem flachen Werkzeug aufgebrochen, und die Spitze hat ihren Abdruck hinterlassen. Miss die Spur am Abguss mit dem Messschieber und mach Vergleichsspuren mit den beschlagnahmten Werkzeugen: Nur eines setzt die Linien an die richtige Stelle.',
      question: 'Mit welchem Werkzeug wurde aufgebrochen?',
      hints: [
        'Miss die Spur von Kante zu Kante: Werkzeuge anderer Breite fallen raus.',
        'Die Scharten der Klinge hinterlassen Linien. Leg die Vergleichsspur unter den Abguss: Beim richtigen Werkzeug sitzt jede Linie an ihrer Stelle; schon eine daneben schließt es aus.',
      ],
      tools: { screwdriver: 'Schraubenzieher', chisel: 'Stemmeisen', crowbar: 'Brecheisen' },
      cast: { door: 'Abguss vom Türrahmen', window: 'Abguss vom Fensterrahmen', drawer: 'Abguss von der Schreibtischschublade' },
      clue: (c, t, pl, k = 0) =>
        [
          `Werkzeugspuren: ${cap(pick(subj, pl))} wurde mit dem ${pick(tool, t)} von ${c} aufgebrochen. Die Scharten der Klinge passen zur Spur.`,
          `Werkzeugspuren: Die Spur ${pick(mark, pl)} stammt vom ${pick(tool, t)} von ${c}, Scharte für Scharte.`,
        ][k],
      story: (c, t, pl) => `${c} brach ${pick(subj, pl)} mit dem eigenen ${pick(tool, t)} auf.`,
    };
  })(),
};

const T_OF = (lang: Lang | ToolmarkText) => (typeof lang === 'string' ? TOOLMARK_TEXT[lang] : lang);

/** Pista con la herramienta buena y su dueño. */
export function toolmarkClue(lang: Lang | ToolmarkText, d: ToolmarkSpec, culprit: string, k = 0): string {
  const T = T_OF(lang);
  const t = d.tools.find((x) => x.id === d.match)!;
  return T.clue(culprit, t.tool, d.place, k);
}

export function toolmarkTask(
  lang: Lang | ToolmarkText,
  p: { id: string; toolmark: ToolmarkSpec; names: Record<string, string>; title?: string; prompt?: string; question?: string; icon?: string; requires?: string[]; reveals: string[] },
): ToolmarkTask {
  const T = T_OF(lang);
  const d = p.toolmark;
  return {
    id: p.id,
    role: 'inspector',
    kind: 'toolmark',
    icon: p.icon ?? '🪛',
    title: p.title ?? T.title,
    prompt: p.prompt ?? T.prompt,
    toolmark: d,
    question: p.question ?? T.question,
    options: d.tools.map((t) => ({ id: t.id, label: p.names[t.id] ?? t.id })),
    answer: toolmarkAnswer(d),
    hints: T.hints,
    ...(p.requires ? { requires: p.requires } : {}),
    reveals: p.reveals,
  };
}

// Diccionario compartido para los casos escritos en español (los textos fijos de la tarea).
for (const lang of Object.keys(TOOLMARK_TEXT) as Lang[]) {
  if (lang === 'es') continue;
  const es = TOOLMARK_TEXT.es;
  const t = TOOLMARK_TEXT[lang];
  const d: Dict = {};
  for (const k of ['title', 'prompt', 'question'] as const) d[textHash(es[k])] = t[k];
  es.hints.forEach((v, i) => (d[textHash(v)] = t.hints[i]));
  registerShared(lang, d);
}
