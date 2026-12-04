// Textos de las tareas de informática forense (fase 20) en los seis idiomas, y las funciones que montan las tareas
// (las usan el generador y los casos escritos).
import {
  dayMin,
  exifAnswer,
  isSummer,
  localMinutes,
  offsetAt,
  photoTime,
  recoverAnswer,
  timeId,
} from './digital.js';
import { clockText } from './forensicText.js';
import { registerShared, textHash, type Dict } from './i18n.js';
import type { CaseDate, Carved, ExifPhoto, ExifTask, Lang, MsgRow, PatternTask, RecoverTask, SmudgeDecoy } from './types.js';

export interface DigitalText {
  lang: Lang;
  patTitle: string;
  patPrompt: string;
  patHints: [string, string];
  recTitle: string;
  recPrompt: string;
  recHints: [string, string];
  recQuestion: (text: string) => string;
  exifTitle: string;
  exifPrompt: string;
  exifHints: [string, string];
  exifQuestion: string;
  /** Zona horaria por defecto del país del idioma, y su desfase en invierno (minutos). */
  zone: string;
  base: number;
  /** Coordenadas de una ciudad del país (para el GPS de las fotos). */
  city: [number, number];
  // Contenido para el generador
  contacts: { mum: string; work: string; gym: string; sis: string };
  filler: string[];
  late: string;
  edited: [string, string][];
  claimFake: (place: string) => string;
  claimTrue: (place: string) => string;
  cluePhotoFake: (who: string, sent: string, taken: string) => string;
  cluePhotoTrue: (who: string, place: string, taken: string) => string;
}

/** Dativ für «in …» (die Zusammenziehung «in dem» → «im» macht später der Generator). */
const dat = (p: string) =>
  p.replace(/^(der|die|das) (?:(\S+e) (?=\S))?/, (_m, a: string, adj?: string) => `${({ der: 'dem', die: 'der', das: 'dem' } as Record<string, string>)[a]} ${adj ? `${adj}n ` : ''}`);

const short = (t: string) => (t.length > 46 ? `${t.slice(0, 44)}…` : t);

export const DIGITAL_TEXT: Record<Lang, DigitalText> = {
  es: {
    lang: 'es',
    patTitle: 'Móvil de la víctima',
    patPrompt: 'El móvil está bloqueado con un patrón. Ilumina la pantalla con luz rasante, lee las manchas de grasa y dibuja el patrón. Con cinco fallos se bloquea un rato.',
    patHints: [
      'Pon la lámpara casi de lado (entre 70 y 80 grados): la grasa solo brilla con luz rasante.',
      'Empieza en el borrón más grande y sigue las rayas sin repetir puntos. Las rayas que llegan al borde de la pantalla son de deslizar para despertarlo o de bajar los avisos, no del patrón.',
    ],
    recTitle: 'Mensajes borrados',
    recPrompt: 'Alguien borró mensajes del móvil, pero la base de datos deja rastro: la numeración de los mensajes y el diario (WAL). Encuentra los huecos, recupera los mensajes y pasa su hora a la hora del móvil.',
    recHints: [
      'Los _id van seguidos: busca dónde salta la numeración. En el diario solo sirven los registros cuyo _id cae en un hueco.',
      'Pasa la hora Unix a UTC con el conversor y súmale el huso del móvil, más una hora si la fecha cae en horario de verano.',
    ],
    recQuestion: (t) => `¿A qué hora del móvil se mandó el mensaje borrado «${short(t)}»?`,
    exifTitle: 'Fotos del grupo',
    exifPrompt: 'Varios sospechosos mandaron una foto al grupo para que se viera dónde estaban. Mira los metadatos (EXIF) de cada una: ¿se hizo cuando se mandó?',
    exifHints: [
      'Compara DateTimeOriginal con la hora a la que se mandó la foto. ModifyDate solo dice cuándo se editó.',
      'Si en Software aparece una app para cambiar fechas, no te fíes de DateTimeOriginal: usa la hora del GPS (UTC: súmale el huso y el horario de verano) y mira la miniatura incrustada.',
    ],
    exifQuestion: '¿A qué hora se hizo de verdad la foto que no sirve de coartada?',
    zone: 'Europa/Madrid (UTC+1)',
    base: 60,
    city: [40.4168, -3.7038],
    contacts: { mum: 'Mamá', work: 'Trabajo', gym: 'Gimnasio', sis: 'Hermana' },
    filler: [
      '¿Llegaste bien?',
      'Mañana te llamo, que hoy no paro.',
      'Te dejo las llaves en portería.',
      'Recuerda el dentista el jueves.',
      '¿Cenamos el sábado?',
      'Ya tienes el informe en el correo.',
      'Esta semana no hay clase.',
    ],
    late: '¿Dónde estás? No contestas…',
    edited: [
      ['Te llamo luego', 'Te llamo luego, estoy en una reunión'],
      ['Compra pan', 'Compra pan y leche'],
    ],
    claimFake: (p) => `Sigo en ${p}, esto no se acaba nunca 😅`,
    claimTrue: (p) => `Aquí seguimos, en ${p}.`,
    cluePhotoFake: (w, s, t) => `La foto que ${w} mandó al grupo a las ${s} se hizo a las ${t}: no demuestra dónde estaba.`,
    cluePhotoTrue: (w, p, t) => `La foto de ${w} se hizo a las ${t} en ${p}: cuadra con lo que dijo.`,
  },
  en: {
    lang: 'en',
    patTitle: "Victim's phone",
    patPrompt: 'The phone is locked with a pattern. Light the screen from the side, read the grease smudges and draw the pattern. Five wrong tries lock it for a while.',
    patHints: [
      'Put the lamp almost sideways (70 to 80 degrees): grease only shines under raking light.',
      'Start at the biggest smudge and follow the streaks without repeating dots. Streaks that reach the edge of the screen come from swiping to wake it or pulling down notifications, not from the pattern.',
    ],
    recTitle: 'Deleted messages',
    recPrompt: 'Someone deleted messages from the phone, but the database leaves traces: the message numbering and the journal (WAL). Find the gaps, recover the messages and turn their time into phone time.',
    recHints: [
      'The _id values run in order: look for where the numbering jumps. In the journal only records whose _id falls in a gap count.',
      'Turn Unix time into UTC with the converter and add the phone’s time zone, plus one hour if the date falls in summer time.',
    ],
    recQuestion: (t) => `At what phone time was the deleted message “${short(t)}” sent?`,
    exifTitle: 'Group photos',
    exifPrompt: 'Several suspects sent a photo to the group to show where they were. Check each photo’s metadata (EXIF): was it taken when it was sent?',
    exifHints: [
      'Compare DateTimeOriginal with the time the photo was sent. ModifyDate only says when it was edited.',
      'If Software names a date-changing app, don’t trust DateTimeOriginal: use the GPS time (UTC: add the time zone and summer time) and look at the embedded thumbnail.',
    ],
    exifQuestion: 'When was the photo that is no alibi really taken?',
    zone: 'Europe/London (UTC+0)',
    base: 0,
    city: [51.5074, -0.1278],
    contacts: { mum: 'Mum', work: 'Work', gym: 'Gym', sis: 'Sis' },
    filler: [
      'Got home OK?',
      'I’ll call you tomorrow, today is mad.',
      'Keys are with the porter.',
      'Dentist on Thursday, don’t forget.',
      'Dinner on Saturday?',
      'The report is in your inbox.',
      'No class this week.',
    ],
    late: 'Where are you? You’re not answering…',
    edited: [
      ['Call you later', 'Call you later, in a meeting'],
      ['Buy bread', 'Buy bread and milk'],
    ],
    claimFake: (p) => `Still at ${p}, this never ends 😅`,
    claimTrue: (p) => `Still here, at ${p}.`,
    cluePhotoFake: (w, s, t) => `The photo ${w} sent to the group at ${s} was taken at ${t}: it does not show where they were.`,
    cluePhotoTrue: (w, p, t) => `${w}'s photo was taken at ${t} at ${p}: it matches what they said.`,
  },
  fr: {
    lang: 'fr',
    patTitle: 'Téléphone de la victime',
    patPrompt: 'Le téléphone est verrouillé par un schéma. Éclairez l’écran en lumière rasante, lisez les traces de gras et dessinez le schéma. Cinq erreurs et il se bloque un moment.',
    patHints: [
      'Placez la lampe presque de côté (entre 70 et 80 degrés) : le gras ne brille qu’en lumière rasante.',
      'Partez de la plus grosse trace et suivez les traînées sans repasser par un point. Les traînées qui touchent le bord de l’écran viennent du glissement pour le réveiller ou pour baisser les notifications, pas du schéma.',
    ],
    recTitle: 'Messages effacés',
    recPrompt: 'Quelqu’un a effacé des messages du téléphone, mais la base de données laisse des traces : la numérotation des messages et le journal (WAL). Trouvez les trous, récupérez les messages et passez leur heure à l’heure du téléphone.',
    recHints: [
      'Les _id se suivent : cherchez où la numérotation saute. Dans le journal, seuls comptent les enregistrements dont l’_id tombe dans un trou.',
      'Passez l’heure Unix en UTC avec le convertisseur et ajoutez le fuseau du téléphone, plus une heure si la date tombe à l’heure d’été.',
    ],
    recQuestion: (t) => `À quelle heure du téléphone le message effacé « ${short(t)} » a-t-il été envoyé ?`,
    exifTitle: 'Photos du groupe',
    exifPrompt: 'Plusieurs suspects ont envoyé une photo au groupe pour montrer où ils étaient. Regardez les métadonnées (EXIF) de chacune : a-t-elle été prise au moment de l’envoi ?',
    exifHints: [
      'Comparez DateTimeOriginal avec l’heure d’envoi de la photo. ModifyDate dit seulement quand elle a été retouchée.',
      'Si Software indique une appli qui change les dates, ne vous fiez pas à DateTimeOriginal : prenez l’heure GPS (UTC : ajoutez le fuseau et l’heure d’été) et regardez la miniature intégrée.',
    ],
    exifQuestion: 'À quelle heure a vraiment été prise la photo qui ne sert pas d’alibi ?',
    zone: 'Europe/Paris (UTC+1)',
    base: 60,
    city: [48.8566, 2.3522],
    contacts: { mum: 'Maman', work: 'Boulot', gym: 'Salle de sport', sis: 'Sœurette' },
    filler: [
      'Bien rentré ?',
      'Je t’appelle demain, aujourd’hui c’est la folie.',
      'Je laisse les clés à la loge.',
      'Dentiste jeudi, n’oublie pas.',
      'On dîne samedi ?',
      'Le rapport est dans ta boîte mail.',
      'Pas de cours cette semaine.',
    ],
    late: 'Tu es où ? Tu ne réponds pas…',
    edited: [
      ['Je t’appelle plus tard', 'Je t’appelle plus tard, je suis en réunion'],
      ['Achète du pain', 'Achète du pain et du lait'],
    ],
    claimFake: (p) => `Toujours dans ${p}, ça n’en finit pas 😅`,
    claimTrue: (p) => `On est toujours là, dans ${p}.`,
    cluePhotoFake: (w, s, t) => `La photo que ${w} a envoyée au groupe à ${s} a été prise à ${t} : elle ne prouve pas où ${w} était.`,
    cluePhotoTrue: (w, p, t) => `La photo de ${w} a été prise à ${t} dans ${p} : cela correspond à sa déclaration.`,
  },
  pt: {
    lang: 'pt',
    patTitle: 'Telemóvel da vítima',
    patPrompt: 'O telemóvel está bloqueado com um padrão. Ilumine o ecrã com luz rasante, leia as manchas de gordura e desenhe o padrão. Com cinco erros bloqueia durante um bocado.',
    patHints: [
      'Ponha o candeeiro quase de lado (entre 70 e 80 graus): a gordura só brilha com luz rasante.',
      'Comece na mancha maior e siga os riscos sem repetir pontos. Os riscos que chegam à borda do ecrã são de deslizar para o acordar ou de puxar as notificações, não do padrão.',
    ],
    recTitle: 'Mensagens apagadas',
    recPrompt: 'Alguém apagou mensagens do telemóvel, mas a base de dados deixa rasto: a numeração das mensagens e o diário (WAL). Encontre os buracos, recupere as mensagens e passe a hora delas para a hora do telemóvel.',
    recHints: [
      'Os _id são seguidos: procure onde a numeração salta. No diário só servem os registos cujo _id cai num buraco.',
      'Passe a hora Unix para UTC com o conversor e some o fuso do telemóvel, mais uma hora se a data calhar na hora de verão.',
    ],
    recQuestion: (t) => `A que hora do telemóvel foi enviada a mensagem apagada «${short(t)}»?`,
    exifTitle: 'Fotos do grupo',
    exifPrompt: 'Vários suspeitos enviaram uma foto ao grupo para mostrar onde estavam. Veja os metadados (EXIF) de cada uma: foi tirada quando foi enviada?',
    exifHints: [
      'Compare DateTimeOriginal com a hora a que a foto foi enviada. ModifyDate só diz quando foi editada.',
      'Se em Software aparecer uma app para mudar datas, não confie em DateTimeOriginal: use a hora do GPS (UTC: some o fuso e a hora de verão) e veja a miniatura incorporada.',
    ],
    exifQuestion: 'A que horas foi mesmo tirada a foto que não serve de álibi?',
    zone: 'Europa/Lisboa (UTC+0)',
    base: 0,
    city: [38.7223, -9.1393],
    contacts: { mum: 'Mãe', work: 'Trabalho', gym: 'Ginásio', sis: 'Mana' },
    filler: [
      'Chegaste bem?',
      'Ligo-te amanhã, hoje não paro.',
      'Deixo as chaves na portaria.',
      'Dentista na quinta, não te esqueças.',
      'Jantamos no sábado?',
      'O relatório está no teu e-mail.',
      'Esta semana não há aulas.',
    ],
    late: 'Onde estás? Não respondes…',
    edited: [
      ['Ligo-te depois', 'Ligo-te depois, estou numa reunião'],
      ['Compra pão', 'Compra pão e leite'],
    ],
    claimFake: (p) => `Ainda estou em ${p}, isto nunca mais acaba 😅`,
    claimTrue: (p) => `Continuamos aqui, em ${p}.`,
    cluePhotoFake: (w, s, t) => `A foto que ${w} enviou ao grupo às ${s} foi tirada às ${t}: não prova onde estava.`,
    cluePhotoTrue: (w, p, t) => `A foto de ${w} foi tirada às ${t} em ${p}: bate com o que disse.`,
  },
  it: {
    lang: 'it',
    patTitle: 'Telefono della vittima',
    patPrompt: 'Il telefono è bloccato con una sequenza. Illumina lo schermo con luce radente, leggi le macchie di grasso e disegna la sequenza. Con cinque errori si blocca per un po’.',
    patHints: [
      'Metti la lampada quasi di lato (tra 70 e 80 gradi): il grasso brilla solo con la luce radente.',
      'Parti dalla macchia più grande e segui le strisce senza ripetere punti. Le strisce che arrivano al bordo dello schermo vengono dallo scorrere per svegliarlo o per abbassare le notifiche, non dalla sequenza.',
    ],
    recTitle: 'Messaggi cancellati',
    recPrompt: 'Qualcuno ha cancellato messaggi dal telefono, ma il database lascia tracce: la numerazione dei messaggi e il diario (WAL). Trova i buchi, recupera i messaggi e porta la loro ora all’ora del telefono.',
    recHints: [
      'Gli _id sono consecutivi: cerca dove salta la numerazione. Nel diario contano solo i record il cui _id cade in un buco.',
      'Porta l’ora Unix in UTC con il convertitore e aggiungi il fuso del telefono, più un’ora se la data cade nell’ora legale.',
    ],
    recQuestion: (t) => `A che ora del telefono è stato inviato il messaggio cancellato «${short(t)}»?`,
    exifTitle: 'Foto del gruppo',
    exifPrompt: 'Diversi sospettati hanno mandato una foto al gruppo per mostrare dov’erano. Guarda i metadati (EXIF) di ciascuna: è stata scattata quando è stata inviata?',
    exifHints: [
      'Confronta DateTimeOriginal con l’ora d’invio della foto. ModifyDate dice solo quando è stata ritoccata.',
      'Se in Software compare un’app per cambiare le date, non fidarti di DateTimeOriginal: usa l’ora del GPS (UTC: aggiungi il fuso e l’ora legale) e guarda la miniatura incorporata.',
    ],
    exifQuestion: 'A che ora è stata scattata davvero la foto che non fa da alibi?',
    zone: 'Europa/Roma (UTC+1)',
    base: 60,
    city: [41.9028, 12.4964],
    contacts: { mum: 'Mamma', work: 'Lavoro', gym: 'Palestra', sis: 'Sorella' },
    filler: [
      'Arrivato bene?',
      'Ti chiamo domani, oggi non mi fermo.',
      'Lascio le chiavi in portineria.',
      'Dentista giovedì, non dimenticarlo.',
      'Ceniamo sabato?',
      'Il rapporto è nella tua email.',
      'Questa settimana niente lezione.',
    ],
    late: 'Dove sei? Non rispondi…',
    edited: [
      ['Ti chiamo dopo', 'Ti chiamo dopo, sono in riunione'],
      ['Compra il pane', 'Compra il pane e il latte'],
    ],
    claimFake: (p) => `Sono ancora in ${p}, non finisce mai 😅`,
    claimTrue: (p) => `Siamo ancora qui, in ${p}.`,
    cluePhotoFake: (w, s, t) => `La foto che ${w} ha mandato al gruppo alle ${s} è stata scattata alle ${t}: non prova dove fosse.`,
    cluePhotoTrue: (w, p, t) => `La foto di ${w} è stata scattata alle ${t} in ${p}: torna con quello che ha detto.`,
  },
  de: {
    lang: 'de',
    patTitle: 'Handy des Opfers',
    patPrompt: 'Das Handy ist mit einem Muster gesperrt. Leuchte den Bildschirm im Streiflicht an, lies die Fettspuren und zeichne das Muster. Nach fünf Fehlversuchen sperrt es eine Weile.',
    patHints: [
      'Stelle die Lampe fast seitlich (70 bis 80 Grad): Fett glänzt nur im Streiflicht.',
      'Beginne am größten Fleck und folge den Spuren, ohne Punkte zu wiederholen. Spuren, die bis zum Bildschirmrand reichen, stammen vom Wischen zum Aufwecken oder vom Herunterziehen der Mitteilungen, nicht vom Muster.',
    ],
    recTitle: 'Gelöschte Nachrichten',
    recPrompt: 'Jemand hat Nachrichten vom Handy gelöscht, aber die Datenbank hinterlässt Spuren: die Nummerierung der Nachrichten und das Journal (WAL). Finde die Lücken, stelle die Nachrichten wieder her und rechne ihre Zeit in Handyzeit um.',
    recHints: [
      'Die _id-Werte sind fortlaufend: Suche, wo die Nummerierung springt. Im Journal zählen nur Datensätze, deren _id in eine Lücke fällt.',
      'Rechne die Unix-Zeit mit dem Umrechner in UTC um und addiere die Zeitzone des Handys, plus eine Stunde, wenn das Datum in die Sommerzeit fällt.',
    ],
    recQuestion: (t) => `Um wie viel Uhr (Handyzeit) wurde die gelöschte Nachricht „${short(t)}“ gesendet?`,
    exifTitle: 'Fotos der Gruppe',
    exifPrompt: 'Mehrere Verdächtige haben ein Foto in die Gruppe geschickt, um zu zeigen, wo sie waren. Prüfe die Metadaten (EXIF) jedes Fotos: Wurde es beim Senden aufgenommen?',
    exifHints: [
      'Vergleiche DateTimeOriginal mit der Sendezeit des Fotos. ModifyDate sagt nur, wann es bearbeitet wurde.',
      'Steht unter Software eine App zum Ändern von Datumsangaben, traue DateTimeOriginal nicht: Nimm die GPS-Zeit (UTC: Zeitzone und Sommerzeit addieren) und sieh dir das eingebettete Vorschaubild an.',
    ],
    exifQuestion: 'Wann wurde das Foto, das kein Alibi ist, wirklich aufgenommen?',
    zone: 'Europa/Berlin (UTC+1)',
    base: 60,
    city: [52.52, 13.405],
    contacts: { mum: 'Mama', work: 'Arbeit', gym: 'Fitnessstudio', sis: 'Schwester' },
    filler: [
      'Gut angekommen?',
      'Ich ruf dich morgen an, heute ist die Hölle los.',
      'Die Schlüssel liegen beim Pförtner.',
      'Zahnarzt am Donnerstag, nicht vergessen.',
      'Essen wir am Samstag zusammen?',
      'Der Bericht ist in deinem Postfach.',
      'Diese Woche fällt der Kurs aus.',
    ],
    late: 'Wo bist du? Du antwortest nicht…',
    edited: [
      ['Ruf dich später an', 'Ruf dich später an, bin im Meeting'],
      ['Kauf Brot', 'Kauf Brot und Milch'],
    ],
    claimFake: (p) => `Immer noch in ${dat(p)}, das hört nie auf 😅`,
    claimTrue: (p) => `Wir sind immer noch in ${dat(p)}.`,
    cluePhotoFake: (w, s, t) => `Das Foto, das ${w} um ${s} Uhr in die Gruppe geschickt hat, wurde um ${t} Uhr aufgenommen: Es beweist nicht, wo ${w} war.`,
    cluePhotoTrue: (w, p, t) => `Das Foto von ${w} wurde um ${t} Uhr in ${dat(p)} aufgenommen: Das passt zur Aussage.`,
  },
};


// Diccionario compartido para los casos escritos en español (los textos fijos de las tareas).
const DIG_KEYS = ['patTitle', 'patPrompt', 'recTitle', 'recPrompt', 'exifTitle', 'exifPrompt', 'exifQuestion'] as const;
const DIG_LISTS = ['patHints', 'recHints', 'exifHints'] as const;
for (const lang of Object.keys(DIGITAL_TEXT) as Lang[]) {
  if (lang === 'es') continue;
  const d: Dict = {};
  for (const k of DIG_KEYS) d[textHash(DIGITAL_TEXT.es[k])] = DIGITAL_TEXT[lang][k];
  for (const k of DIG_LISTS) DIGITAL_TEXT.es[k].forEach((v, i) => (d[textHash(v)] = DIGITAL_TEXT[lang][k][i]));
  registerShared(lang, d);
}

/** Fecha de la pantalla bloqueada («lunes, 14 de julio»). */
export function lockDate(lang: Lang, d: CaseDate): string {
  const s = new Intl.DateTimeFormat(lang, { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' }).format(new Date(Date.UTC(d.y, d.m - 1, d.d, 12)));
  return s.charAt(0).toUpperCase() + s.slice(1);
}

/** Coordenadas en grados, minutos y segundos (como las enseña un visor de EXIF). */
export function gpsText([lat, lon]: [number, number]): string {
  const dms = (v: number, pos: string, neg: string) => {
    const a = Math.abs(v);
    const d = Math.floor(a);
    const m = Math.floor((a - d) * 60);
    const s = Math.round(((a - d) * 60 - m) * 60);
    return `${d}° ${m}′ ${s}″ ${v >= 0 ? pos : neg}`;
  };
  return `${dms(lat, 'N', 'S')}, ${dms(lon, 'E', 'W')}`;
}

const T_OF = (lang: Lang | DigitalText) => (typeof lang === 'string' ? DIGITAL_TEXT[lang] : lang);

/** Cuatro horas distintas (la buena y tres trampas), ordenadas. */
function timeOptions(lang: Lang, right: number, traps: number[]): { id: string; label: string }[] {
  const out = [dayMin(right)];
  for (const t of [...traps, right + 30, right - 45, right + 120]) {
    const m = dayMin(t);
    if (out.length < 4 && out.every((x) => Math.abs(x - m) >= 5)) out.push(m);
  }
  return out.sort((a, b) => a - b).map((m) => ({ id: timeId(m), label: clockText(lang, m) }));
}

export function patternTask(
  lang: Lang | DigitalText,
  p: {
    id: string;
    path: number[];
    decoys: SmudgeDecoy[];
    faint: boolean;
    owner: string;
    date: CaseDate;
    /** Hora que enseña la pantalla bloqueada (minutos). */
    at: number;
    title?: string;
    prompt?: string;
    icon?: string;
    requires?: string[];
    reveals: string[];
  },
): PatternTask {
  const T = T_OF(lang);
  return {
    id: p.id,
    role: 'analyst',
    kind: 'pattern',
    icon: p.icon ?? '📱',
    title: p.title ?? T.patTitle,
    prompt: p.prompt ?? T.patPrompt,
    lock: { time: clockText(T.lang, dayMin(p.at)), date: lockDate(T.lang, p.date), owner: p.owner },
    smudge: { path: p.path, decoys: p.decoys, faint: p.faint },
    answer: p.path.join(''),
    hints: T.patHints,
    ...(p.requires ? { requires: p.requires } : {}),
    reveals: p.reveals,
  };
}

export function recoverTask(
  lang: Lang | DigitalText,
  p: {
    id: string;
    date: CaseDate;
    rows: MsgRow[];
    carved: Carved[];
    key: number;
    calc: 'auto' | 'manual';
    zone?: string;
    base?: number;
    title?: string;
    prompt?: string;
    question?: string;
    icon?: string;
    requires?: string[];
    reveals: string[];
  },
): RecoverTask {
  const T = T_OF(lang);
  const base = p.base ?? T.base;
  const db = { zone: p.zone ?? T.zone, base, date: p.date, rows: p.rows, carved: p.carved, calc: p.calc };
  const key = p.carved.find((c) => c.id === p.key && c.kind === 'deleted')!;
  const right = localMinutes(base, p.date, key.ts!);
  const off = offsetAt(base, key.ts!);
  const other = p.carved.find((c) => c.kind === 'deleted' && c.id !== p.key && c.ts !== undefined);
  const traps = [right - off, isSummer(key.ts!) ? right - 60 : right + 60, ...(other ? [localMinutes(base, p.date, other.ts!)] : [])];
  return {
    id: p.id,
    role: 'analyst',
    kind: 'recover',
    icon: p.icon ?? '🗑️',
    title: p.title ?? T.recTitle,
    prompt: p.prompt ?? T.recPrompt,
    db,
    key: p.key,
    question: p.question ?? T.recQuestion(key.text),
    options: timeOptions(T.lang, right, traps),
    answer: recoverAnswer(db, p.key),
    hints: T.recHints,
    ...(p.requires ? { requires: p.requires } : {}),
    reveals: p.reveals,
  };
}

export function exifTask(
  lang: Lang | DigitalText,
  p: {
    id: string;
    date: CaseDate;
    photos: ExifPhoto[];
    gps?: [number, number];
    base?: number;
    title?: string;
    prompt?: string;
    question?: string;
    icon?: string;
    requires?: string[];
    reveals: string[];
  },
): ExifTask {
  const T = T_OF(lang);
  const base = p.base ?? T.base;
  const summer = isSummer(Date.UTC(p.date.y, p.date.m - 1, p.date.d, 12) / 1000);
  const t = { photos: p.photos, base, summer };
  const fake = p.photos.find((x) => !x.genuine)!;
  const right = photoTime(fake, base, summer);
  const off = base + (summer ? 60 : 0);
  const traps = [fake.taken, fake.sentAt, right - off, summer ? right - 60 : right + 60];
  return {
    id: p.id,
    role: 'analyst',
    kind: 'exif',
    icon: p.icon ?? '🖼️',
    title: p.title ?? T.exifTitle,
    prompt: p.prompt ?? T.exifPrompt,
    date: p.date,
    base,
    summer,
    gps: gpsText(p.gps ?? T.city),
    photos: p.photos,
    question: p.question ?? T.exifQuestion,
    options: timeOptions(T.lang, right, traps),
    answer: exifAnswer(t),
    hints: T.exifHints,
    ...(p.requires ? { requires: p.requires } : {}),
    reveals: p.reveals,
  };
}
