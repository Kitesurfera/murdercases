// La puerta precintada (fase 59): la inspección lee el número del precinto a la luz de la linterna, lo teclea, la
// puerta se abre y la científica entra a buscar las pruebas. Antes eran tres pasos sueltos (rodear la maqueta para
// leer el número, decírselo a la científica y que lo tecleara en su maletín); los casos se siguen escribiendo y
// generando así, y aquí se funden en uno al montarlos, de modo que vale para los escritos, los generados de
// cualquier versión y los que vengan.
import type { Case, CodeTask, DioramaTask, Lang, Task } from './types.js';

interface SealText {
  title: string;
  prompt: string;
  lock: string;
  hints: [string, string];
}

export const SEAL_TEXT: Record<Lang, SealText> = {
  es: {
    title: 'La puerta precintada',
    prompt: 'La escena está sellada. Mueve la linterna por la puerta, lee el número del precinto y tecléalo para cortarlo y entrar.',
    lock: 'Número del precinto',
    hints: ['El precinto es la tira que cruza la puerta. Pasa la luz despacio por ella.', 'Son cuatro cifras, detrás de «Nº». El número de la placa de la pared no es.'],
  },
  en: {
    title: 'The sealed door',
    prompt: 'The scene is sealed. Move the torch over the door, read the number on the seal and key it in to cut it and go inside.',
    lock: 'Seal number',
    hints: ['The seal is the strip across the door. Move the light slowly along it.', 'Four digits, after «No.». The number on the wall plate is not the one.'],
  },
  fr: {
    title: 'La porte sous scellés',
    prompt: 'La scène est sous scellés. Promenez la lampe sur la porte, lisez le numéro du scellé et tapez-le pour le couper et entrer.',
    lock: 'Numéro du scellé',
    hints: ['Le scellé est la bande qui barre la porte. Passez la lumière lentement dessus.', 'Quatre chiffres, après « Nº ». Le numéro de la plaque au mur n’est pas le bon.'],
  },
  pt: {
    title: 'A porta selada',
    prompt: 'A cena está selada. Passe a lanterna pela porta, leia o número do selo e digite-o para o cortar e entrar.',
    lock: 'Número do selo',
    hints: ['O selo é a tira que atravessa a porta. Passe a luz devagar por ela.', 'São quatro algarismos, depois de «Nº». O número da placa da parede não é.'],
  },
  it: {
    title: 'La porta sigillata',
    prompt: 'La scena è sotto sigillo. Muovi la torcia sulla porta, leggi il numero del sigillo e digitalo per tagliarlo ed entrare.',
    lock: 'Numero del sigillo',
    hints: ['Il sigillo è la striscia che attraversa la porta. Passaci sopra la luce lentamente.', 'Sono quattro cifre, dopo «Nº». Il numero della targa sul muro non è quello.'],
  },
  de: {
    title: 'Die versiegelte Tür',
    prompt: 'Der Tatort ist versiegelt. Leuchte die Tür mit der Taschenlampe ab, lies die Siegelnummer und tippe sie ein, um das Siegel zu öffnen.',
    lock: 'Siegelnummer',
    hints: ['Das Siegel ist der Streifen quer über der Tür. Leuchte ihn langsam ab.', 'Vier Ziffern, nach „Nr.“. Die Nummer auf dem Wandschild ist es nicht.'],
  },
};

/**
 * Lo que los casos cuentan del maletín y de la maqueta (misiones de los roles y consejos del primer documento) pasa a
 * hablar de la puerta. `csi` y `tip` sustituyen la frase; `find` es la orden «busca el precinto en la maqueta 3D de…»,
 * que se cambia por `open`; `ask`, el recado de pedir el número, que sobra.
 */
interface Brief {
  csi: string;
  tip: string;
  find: RegExp;
  open: string;
  /** En francés, los casos que tutean. */
  openTu?: string;
  ask: RegExp;
}
export const SEAL_BRIEF: Record<Lang, Brief> = {
  es: {
    csi: 'La escena está precintada: entra en cuanto el inspector abra la puerta.',
    tip: 'La escena está precintada: abre la puerta con el número del precinto y entrará el criminalista.',
    find: /(busca|encuentra) el precinto[^,]*? maqueta 3D( de[^,]*?)?(?=,| y[ ,])/i,
    open: 'abre la puerta precintada',
    ask: /^(Pídeselo al inspector y luego |Pide el número al inspector y |Ábrela, )/,
  },
  en: {
    csi: 'The scene is sealed: go in as soon as the inspector opens the door.',
    tip: 'The scene is sealed: open the door with the number on the seal and the CSI can go in.',
    find: /find the [^,]*?seal[^,]*? 3D model( of[^,]*?)?(?=,| and[ ,])/i,
    open: 'open the sealed door',
    ask: /^(Ask the inspector for it, then |Ask the inspector for the number and |Open it, )/,
  },
  fr: {
    csi: 'La scène est sous scellés : on entre dès que l’inspecteur ouvre la porte.',
    tip: 'La scène est sous scellés : le numéro du scellé ouvre la porte et la police scientifique peut entrer.',
    find: /(trouvez|cherche) le scellé[^,]*? maquette 3D( d[^,]*?)?(?=,| et[ ,])/i,
    open: 'ouvrez la porte sous scellés',
    openTu: 'ouvre la porte sous scellés',
    ask: /^(Demandez-le à l.inspecteur, puis |Demandez le numéro à l.inspecteur et |Ouvrez-la, )/,
  },
  pt: {
    csi: 'A cena está selada: entra assim que o inspetor abrir a porta.',
    tip: 'A cena está selada: abre a porta com o número do selo e o perito criminal poderá entrar.',
    find: /(encontra|procura) o selo[^,]*? maqueta 3D( d[^,]*?)?(?=,| e[ ,])/i,
    open: 'abre a porta selada',
    ask: /^(Pede-o ao inspetor e depois |Pede o número ao inspetor e |Abre-a, )/,
  },
  it: {
    csi: 'La scena è sotto sigillo: entra appena l’ispettore apre la porta.',
    tip: 'La scena è sotto sigillo: apri la porta con il numero del sigillo e la scientifica potrà entrare.',
    find: /(cerca|trova) il sigillo[^,]*? (plastico|modellino) 3D( d[^,]*?)?(?=,| e[ ,])/i,
    open: 'apri la porta sigillata',
    ask: /^(Chiedilo all.ispettore e poi |Chiedi il numero all.ispettore e |Aprila, )/,
  },
  de: {
    csi: 'Der Tatort ist versiegelt: Geh hinein, sobald der Inspektor die Tür öffnet.',
    tip: 'Der Tatort ist versiegelt: Öffne die Tür mit der Siegelnummer, dann kann die Spurensicherung hinein.',
    find: /(such|finde) das Siegel[^,]*? 3D-Modell( [^,]*?)?(?=,| und )/i,
    open: 'öffne die versiegelte Tür',
    ask: /^(Frag den Inspektor danach und |Frag den Inspektor nach der Nummer und |Öffne sie, )/,
  },
};

const upper = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);
const sentences = (t: string) => t.split(/(?<=[.!?…])\s+/);

/** La misión de la científica: la primera frase hablaba del maletín cerrado y el recado siguiente, de pedir el número. */
function csiBrief(t: string, B: Brief): string {
  const [first, ...rest] = sentences(t);
  if (!rest.length) return `${B.csi} ${first}`;
  return [B.csi, upper(rest.join(' ').replace(B.ask, ''))].join(' ');
}

function inspectorBrief(t: string, B: Brief): string {
  return t.replace(B.find, (m) => {
    const o = B.openTu && /^cherche/i.test(m) ? B.openTu : B.open;
    return /^\p{Lu}/u.test(m) ? upper(o) : o;
  });
}

/** El consejo del primer documento: se queda lo que va antes de la maqueta; lo demás es la puerta. */
function tip(t: string, B: Brief): string {
  const all = sentences(t);
  const i = all.findIndex((x) => /3D/.test(x));
  return i < 0 ? t : [...all.slice(0, i).filter((x) => /🔒/.test(x)), B.tip].join(' ');
}

/** El candado de la científica que se abría con el número del precinto. */
export function sealLock(c: Pick<Case, 'tasks'>): { door: DioramaTask; lock: CodeTask } | null {
  const door = c.tasks.find((t): t is DioramaTask => t.kind === 'diorama');
  if (!door) return null;
  const lock = c.tasks.find((t): t is CodeTask => t.kind === 'code' && t.answer === door.answer);
  return lock ? { door, lock } : null;
}

/** Funde el número, el candado y la búsqueda: la puerta la abre la inspección y lo que pedía el candado pide la puerta. */
export function sealDoor(c: Case, lang0: Lang): Case {
  const k = sealLock(c);
  if (!k) return c;
  const { door, lock } = k;
  // Un caso que aún no está traducido se juega en español: la puerta, también.
  const lang = c.onlyLang ?? lang0;
  const T = SEAL_TEXT[lang];
  const B = SEAL_BRIEF[lang];
  // La pista 🔒 del número ya no hay que decírsela a nadie.
  const spare = door.reveals.filter((id) => c.clues[id]?.private && c.clues[id].text.includes(door.answer));
  const clues = { ...c.clues };
  for (const id of spare) delete clues[id];
  const requires = (t: Task) => {
    const r = [...new Set((t.requires ?? []).map((id) => (id === lock.id ? door.id : id)))];
    return r.length ? { requires: r } : {};
  };
  const tasks = c.tasks
    .filter((t) => t.id !== lock.id)
    .map((t): Task => {
      if (t.kind === 'read' && t.doc.blocks.some((b) => b.t === 'tip' && /3D/.test(b.text)))
        return { ...t, ...requires(t), doc: { ...t.doc, blocks: t.doc.blocks.map((b) => (b.t === 'tip' ? { ...b, text: tip(b.text, B) } : b)) } };
      if (t.id !== door.id) return t.requires ? { ...t, ...requires(t) } : t;
      return {
        ...door,
        icon: '🚪',
        title: T.title,
        prompt: T.prompt,
        lock: T.lock,
        hints: [...T.hints],
        ...(door.requires || lock.requires ? { requires: [...new Set([...(door.requires ?? []), ...(lock.requires ?? [])])] } : {}),
        reveals: [...door.reveals.filter((id) => !spare.includes(id)), ...lock.reveals],
      };
    });
  const roleBriefs = { ...c.roleBriefs, csi: csiBrief(c.roleBriefs.csi, B), inspector: inspectorBrief(c.roleBriefs.inspector, B) };
  return { ...c, tasks, clues, roleBriefs };
}
