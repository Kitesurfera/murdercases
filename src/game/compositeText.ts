// Textos del retrato robot (fase 28) en los seis idiomas y la función que monta la tarea (la usan el generador y, más
// adelante, los casos escritos). Las etiquetas de la interfaz (ayuda, botón, «el testigo dijo») están en strings.ts;
// aquí van el enunciado, la declaración del testigo, la pista y el vocabulario de rasgos (que también arma la tarea).
import { compositeAnswer, SLOTS, type CompositePlan } from './composite.js';
import { registerShared, textHash, type Dict } from './i18n.js';
import type { CompositeSlot, CompositeTask, Lang } from './types.js';

export interface CompositeText {
  lang: Lang;
  title: string;
  prompt: string;
  hints: [string, string];
  /** Título de cada ranura (Pelo, Ojos, Nariz, Detalle). */
  slots: Record<CompositeSlot, string>;
  /** Etiqueta de cada opción (minúscula; la pantalla las pone en mayúscula inicial). */
  values: Record<CompositeSlot, Record<string, string>>;
  /** Frase del detalle en la declaración («con gafas», «sin más señas»). */
  extraPhrase: Record<string, string>;
  /** Monta la lista de rasgos: «pelo rizado, ojos rasgados, nariz aguileña, con gafas». */
  join: (h: string, e: string, n: string, x: string) => string;
  /** Declaración del testigo (prosa), a partir de la lista de rasgos. */
  statement: (desc: string) => string;
  /** Pista revelada, a partir de la lista de rasgos. */
  clue: (desc: string, k?: number) => string;
}

export const COMPOSITE_TEXT: Record<Lang, CompositeText> = {
  es: {
    lang: 'es',
    title: 'Retrato robot',
    prompt: 'Un testigo vio huir a alguien. Arma el retrato robot con sus rasgos: elige el pelo, los ojos, la nariz y el detalle que describe.',
    hints: [
      'El testigo describe cuatro rasgos. Cámbialos en el montaje hasta que la cara encaje con lo que cuenta.',
      'Compara el montaje con las fichas policiales: solo un sospechoso tiene a la vez ese pelo, esos ojos, esa nariz y ese detalle.',
    ],
    slots: { hair: 'Pelo', eyes: 'Ojos', nose: 'Nariz', extra: 'Detalle' },
    values: {
      hair: { curly: 'rizado', short: 'corto', long: 'largo', bald: 'calvo' },
      eyes: { almond: 'rasgados', round: 'redondos', hooded: 'caídos', narrow: 'estrechos' },
      nose: { straight: 'recta', wide: 'ancha', hooked: 'aguileña', button: 'respingona' },
      extra: { glasses: 'gafas', beard: 'barba', mustache: 'bigote', none: 'nada' },
    },
    extraPhrase: { glasses: 'con gafas', beard: 'con barba', mustache: 'con bigote', none: 'sin más señas' },
    join: (h, e, n, x) => `pelo ${h}, ojos ${e}, nariz ${n}, ${x}`,
    statement: (desc) => `Un testigo lo vio salir a toda prisa. Lo describe así: ${desc}.`,
    clue: (desc, k = 0) => [`Retrato robot: quien huía tenía esta cara: ${desc}.`, `Retrato robot: la cara de quien escapaba: ${desc}.`][k],
  },
  en: {
    lang: 'en',
    title: 'Composite sketch',
    prompt: 'A witness saw someone flee. Build the composite from their description: pick the hair, eyes, nose and the detail.',
    hints: [
      'The witness gives four features. Change them in the sketch until the face matches the account.',
      'Compare the sketch with the files: only one suspect has that hair, those eyes, that nose and that detail at once.',
    ],
    slots: { hair: 'Hair', eyes: 'Eyes', nose: 'Nose', extra: 'Detail' },
    values: {
      hair: { curly: 'curly', short: 'short', long: 'long', bald: 'bald' },
      eyes: { almond: 'almond', round: 'round', hooded: 'hooded', narrow: 'narrow' },
      nose: { straight: 'straight', wide: 'wide', hooked: 'hooked', button: 'button' },
      extra: { glasses: 'glasses', beard: 'beard', mustache: 'moustache', none: 'none' },
    },
    extraPhrase: { glasses: 'wearing glasses', beard: 'with a beard', mustache: 'with a moustache', none: 'no other marks' },
    join: (h, e, n, x) => `${h} hair, ${e} eyes, a ${n} nose, ${x}`,
    statement: (desc) => `A witness saw them rush out. The description: ${desc}.`,
    clue: (desc, k = 0) => [`Composite sketch: the person who fled had this face: ${desc}.`, `Composite sketch: the face of whoever escaped: ${desc}.`][k],
  },
  fr: {
    lang: 'fr',
    title: 'Portrait-robot',
    prompt: 'Un témoin a vu quelqu’un s’enfuir. Monte le portrait-robot d’après son signalement : choisis les cheveux, les yeux, le nez et le détail.',
    hints: [
      'Le témoin donne quatre traits. Change-les dans le montage jusqu’à ce que le visage corresponde au récit.',
      'Compare le montage aux fiches : un seul suspect a à la fois ces cheveux, ces yeux, ce nez et ce détail.',
    ],
    slots: { hair: 'Cheveux', eyes: 'Yeux', nose: 'Nez', extra: 'Détail' },
    values: {
      hair: { curly: 'bouclés', short: 'courts', long: 'longs', bald: 'chauve' },
      eyes: { almond: 'en amande', round: 'ronds', hooded: 'tombants', narrow: 'étroits' },
      nose: { straight: 'droit', wide: 'large', hooked: 'busqué', button: 'retroussé' },
      extra: { glasses: 'lunettes', beard: 'barbe', mustache: 'moustache', none: 'rien' },
    },
    extraPhrase: { glasses: 'avec des lunettes', beard: 'avec une barbe', mustache: 'avec une moustache', none: 'sans autre signe' },
    join: (h, e, n, x) => `cheveux ${h}, yeux ${e}, nez ${n}, ${x}`,
    statement: (desc) => `Un témoin l’a vu sortir en trombe. Le signalement : ${desc}.`,
    clue: (desc, k = 0) => [`Portrait-robot : la personne en fuite avait ce visage : ${desc}.`, `Portrait-robot : le visage de la personne qui s’est enfuie : ${desc}.`][k],
  },
  pt: {
    lang: 'pt',
    title: 'Retrato falado',
    prompt: 'Uma testemunha viu alguém fugir. Monta o retrato falado com a descrição: escolhe o cabelo, os olhos, o nariz e o detalhe.',
    hints: [
      'A testemunha dá quatro traços. Muda-os na montagem até a cara bater com o relato.',
      'Compara o retrato com as fichas: só um suspeito tem ao mesmo tempo esse cabelo, esses olhos, esse nariz e esse detalhe.',
    ],
    slots: { hair: 'Cabelo', eyes: 'Olhos', nose: 'Nariz', extra: 'Detalhe' },
    values: {
      hair: { curly: 'encaracolado', short: 'curto', long: 'comprido', bald: 'careca' },
      eyes: { almond: 'amendoados', round: 'redondos', hooded: 'caídos', narrow: 'estreitos' },
      nose: { straight: 'reto', wide: 'largo', hooked: 'adunco', button: 'arrebitado' },
      extra: { glasses: 'óculos', beard: 'barba', mustache: 'bigode', none: 'nada' },
    },
    extraPhrase: { glasses: 'de óculos', beard: 'com barba', mustache: 'com bigode', none: 'sem outros sinais' },
    join: (h, e, n, x) => `cabelo ${h}, olhos ${e}, nariz ${n}, ${x}`,
    statement: (desc) => `Uma testemunha viu-o sair a correr. A descrição: ${desc}.`,
    clue: (desc, k = 0) => [`Retrato falado: quem fugia tinha este rosto: ${desc}.`, `Retrato falado: o rosto de quem escapou: ${desc}.`][k],
  },
  it: {
    lang: 'it',
    title: 'Identikit',
    prompt: 'Un testimone ha visto qualcuno fuggire. Monta l’identikit dalla descrizione: scegli i capelli, gli occhi, il naso e il dettaglio.',
    hints: [
      'Il testimone dà quattro tratti. Cambiali nel montaggio finché il volto combacia con il racconto.',
      'Confronta l’identikit con le schede: un solo sospettato ha insieme quei capelli, quegli occhi, quel naso e quel dettaglio.',
    ],
    slots: { hair: 'Capelli', eyes: 'Occhi', nose: 'Naso', extra: 'Dettaglio' },
    values: {
      hair: { curly: 'ricci', short: 'corti', long: 'lunghi', bald: 'calvo' },
      eyes: { almond: 'a mandorla', round: 'rotondi', hooded: 'cadenti', narrow: 'stretti' },
      nose: { straight: 'dritto', wide: 'largo', hooked: 'aquilino', button: 'all’insù' },
      extra: { glasses: 'occhiali', beard: 'barba', mustache: 'baffi', none: 'niente' },
    },
    extraPhrase: { glasses: 'con gli occhiali', beard: 'con la barba', mustache: 'con i baffi', none: 'senza altri segni' },
    join: (h, e, n, x) => `capelli ${h}, occhi ${e}, naso ${n}, ${x}`,
    statement: (desc) => `Un testimone lo ha visto uscire di corsa. La descrizione: ${desc}.`,
    clue: (desc, k = 0) => [`Identikit: chi fuggiva aveva questo volto: ${desc}.`, `Identikit: il volto di chi è scappato: ${desc}.`][k],
  },
  de: {
    lang: 'de',
    title: 'Phantombild',
    prompt: 'Ein Zeuge sah jemanden fliehen. Bau das Phantombild nach seiner Beschreibung: wähle Haare, Augen, Nase und das Merkmal.',
    hints: [
      'Der Zeuge nennt vier Merkmale. Ändere sie im Montagebild, bis das Gesicht zur Schilderung passt.',
      'Vergleich das Bild mit den Akten: nur ein Verdächtiger hat zugleich dieses Haar, diese Augen, diese Nase und dieses Merkmal.',
    ],
    slots: { hair: 'Haare', eyes: 'Augen', nose: 'Nase', extra: 'Merkmal' },
    values: {
      hair: { curly: 'lockig', short: 'kurz', long: 'lang', bald: 'kahl' },
      eyes: { almond: 'mandelförmig', round: 'rund', hooded: 'hängend', narrow: 'schmal' },
      nose: { straight: 'gerade', wide: 'breit', hooked: 'gebogen', button: 'stups' },
      extra: { glasses: 'Brille', beard: 'Bart', mustache: 'Schnurrbart', none: 'nichts' },
    },
    extraPhrase: { glasses: 'mit Brille', beard: 'mit Bart', mustache: 'mit Schnurrbart', none: 'ohne weitere Merkmale' },
    join: (h, e, n, x) => `Haare ${h}, Augen ${e}, Nase ${n}, ${x}`,
    statement: (desc) => `Ein Zeuge sah ihn hinausstürmen. Die Beschreibung: ${desc}.`,
    clue: (desc, k = 0) => [`Phantombild: die fliehende Person hatte dieses Gesicht: ${desc}.`, `Phantombild: das Gesicht der geflohenen Person: ${desc}.`][k],
  },
};

const T_OF = (lang: Lang | CompositeText) => (typeof lang === 'string' ? COMPOSITE_TEXT[lang] : lang);

/** La lista de rasgos del retrato, a partir de las claves de cada ranura. */
export function compositeDesc(lang: Lang | CompositeText, keys: Record<CompositeSlot, string>): string {
  const T = T_OF(lang);
  return T.join(T.values.hair[keys.hair], T.values.eyes[keys.eyes], T.values.nose[keys.nose], T.extraPhrase[keys.extra]);
}

/** Pista revelada: el que huía tenía tales rasgos. */
export function compositeClue(lang: Lang | CompositeText, keys: Record<CompositeSlot, string>, k = 0): string {
  const T = T_OF(lang);
  return T.clue(compositeDesc(T, keys), k);
}

/** Claves de respuesta de cada ranura, por SLOTS, a partir del plan. */
export function compositeKeys(plan: CompositePlan): Record<CompositeSlot, string> {
  const keys = {} as Record<CompositeSlot, string>;
  plan.slots.forEach((s) => (keys[s.key] = s.answer));
  return keys;
}

export function compositeTask(
  lang: Lang | CompositeText,
  p: {
    id: string;
    plan: CompositePlan;
    calc: 'auto' | 'manual';
    title?: string;
    prompt?: string;
    statement?: string;
    icon?: string;
    requires?: string[];
    reveals: string[];
  },
): CompositeTask {
  const T = T_OF(lang);
  const keys = compositeKeys(p.plan);
  const slots = p.plan.slots.map((s) => ({
    key: s.key,
    title: T.slots[s.key],
    options: s.options.map((id) => ({ id, label: T.values[s.key][id] })),
    answer: s.answer,
  }));
  return {
    id: p.id,
    role: 'interrogator',
    kind: 'composite',
    icon: p.icon ?? '👤',
    title: p.title ?? T.title,
    prompt: p.prompt ?? T.prompt,
    statement: p.statement ?? T.statement(compositeDesc(T, keys)),
    base: p.plan.base,
    calc: p.calc,
    slots,
    answer: compositeAnswer(slots),
    hints: T.hints,
    ...(p.requires ? { requires: p.requires } : {}),
    reveals: p.reveals,
  };
}

// Diccionario compartido para los casos escritos en español (textos y vocabulario fijos de la tarea).
for (const lang of Object.keys(COMPOSITE_TEXT) as Lang[]) {
  if (lang === 'es') continue;
  const es = COMPOSITE_TEXT.es;
  const t = COMPOSITE_TEXT[lang];
  const d: Dict = {};
  for (const k of ['title', 'prompt'] as const) d[textHash(es[k])] = t[k];
  es.hints.forEach((v, i) => (d[textHash(v)] = t.hints[i]));
  for (const key of SLOTS) {
    d[textHash(es.slots[key])] = t.slots[key];
    for (const v of Object.keys(es.values[key])) d[textHash(es.values[key][v])] = t.values[key][v];
  }
  for (const v of Object.keys(es.extraPhrase)) d[textHash(es.extraPhrase[v])] = t.extraPhrase[v];
  registerShared(lang, d);
}
