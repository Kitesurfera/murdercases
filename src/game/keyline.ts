// El dato que importa en un documento (fase 60). Leer ya no es pulsar «Leído»: hay que subrayar con el rotulador la
// frase, la fila o el mensaje del que sale la pista. Cuál es se deduce comparando la pista con el documento, así que
// vale para cualquier caso, escrito o generado, y en los seis idiomas, sin datos nuevos. Puro.
import type { Block, Case, Doc, ReadTask } from './types';

/** Un trozo que se puede subrayar: una frase, una fila, un mensaje. `at`: bloque y posición dentro de él. */
export interface Unit {
  id: string;
  text: string;
}

/** Corta un párrafo en frases, sin partir «D. Luis», «12.30» ni abreviaturas cortas. */
export function sentences(text: string): string[] {
  const out: string[] = [];
  let from = 0;
  const re = /[.!?…]+[»”")]*\s+(?=[«“"(¿¡—–-]*[\p{Lu}\d])/gu;
  for (let m = re.exec(text); m; m = re.exec(text)) {
    const word = /(\S+)$/.exec(text.slice(from, m.index))?.[1] ?? '';
    // Iniciales y tratamientos («D.», «Sr.», «Dr.», «St.»): no acaban la frase
    if (m[0][0] === '.' && /^[«“"(]*\p{Lu}\p{Ll}{0,2}$/u.test(word)) continue;
    out.push(text.slice(from, m.index + m[0].length).trimEnd());
    from = m.index + m[0].length;
  }
  if (from < text.length) out.push(text.slice(from));
  return out.filter((x) => x.trim());
}

/** Los trozos de un bloque, en el orden en que se pintan. Los títulos y los consejos no se subrayan. */
export function blockUnits(b: Block, i: number): Unit[] {
  const mk = (xs: string[]) => xs.map((text, j) => ({ id: `${i}.${j}`, text }));
  switch (b.t) {
    case 'p':
    case 'note':
      return mk(sentences(b.text));
    case 'kv':
      return mk(b.rows.map((r) => r.join(': ')));
    case 'table':
      return mk(b.rows.map((r) => r.join(' · ')));
    case 'chat':
      return mk(b.msgs.map((m) => `${m.from} ${m.time} ${m.text}`));
    case 'log':
      return mk(b.rows.map((r) => `${r.time} ${r.text}`));
    case 'list':
      return mk(b.items);
    default:
      return [];
  }
}
export const docUnits = (doc: Doc): Unit[] => doc.blocks.flatMap(blockUnits);

/** Palabras que pesan: sin tildes, recortadas a la raíz; los números y las horas, enteros. */
function words(text: string): string[] {
  const t = text
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase();
  return (t.match(/\d+(?:[:.,h]\d+)*|\p{L}+/gu) ?? []).flatMap((w) => (/\d/.test(w) ? [`#${w.replace(/[.,h]/g, ':')}`] : w.length >= 4 ? [w.slice(0, 5)] : []));
}

/** Lo que coinciden una pista y cada trozo del documento; las palabras que salen en todas partes pesan poco. */
function scores(clue: string, units: Unit[]): number[] {
  const sets = units.map((u) => new Set(words(u.text)));
  const want = new Set(words(clue));
  const df = (w: string) => sets.reduce((n, s) => n + Number(s.has(w)), 0);
  const idf = new Map([...want].map((w) => [w, Math.log((units.length + 1) / (df(w) + 0.5)) * (w[0] === '#' ? 1.6 : 1)]));
  return sets.map((s) => {
    let x = 0;
    for (const w of s) x += Math.max(0, idf.get(w) ?? 0);
    // A igual coincidencia, el trozo más corto dice más
    return x / Math.pow(s.size + 4, 0.35);
  });
}

export interface KeyMark {
  clue: string;
  /** Los trozos que valen: el mejor y los que casi empatan con él. */
  units: string[];
}

/** Qué hay que subrayar para sacar cada pista. Las que no se reconocen en el documento no se piden. */
export function keyMarks(c: Pick<Case, 'clues'>, task: Pick<ReadTask, 'doc' | 'reveals'>): KeyMark[] {
  const units = docUnits(task.doc);
  if (units.length < 3) return [];
  // Un año, una hora o una cifra que está en la pista también vale, aunque lo demás no se parezca («Fundó la bodega: 1984»)
  const nums = units.map((u) => new Set(words(u.text).filter((w) => w[0] === '#' && w.length > 3)));
  const out: KeyMark[] = [];
  for (const id of task.reveals) {
    const sc = scores(c.clues[id]?.text ?? '', units);
    const top = Math.max(...sc);
    if (top < 1) continue;
    const own = new Set(words(c.clues[id].text).filter((w) => nums.reduce((n, x) => n + Number(x.has(w)), 0) === 1));
    const near = units.filter((_, i) => sc[i] >= top * 0.72 || [...own].some((w) => nums[i].has(w))).map((u) => u.id);
    // Si vale medio documento, no hay nada que buscar
    if (near.length > Math.max(1, units.length / 2)) continue;
    out.push({ clue: id, units: near });
  }
  return out;
}

export interface KeyHunt {
  /** Cuántos datos hay que subrayar: uno o dos, que buscar más ya es un trámite. */
  need: number;
  /** Cada grupo es un dato; vale cualquiera de sus trozos. */
  groups: string[][];
}

/** La búsqueda en un documento, o nada si no hay nada que buscar (es una ficha entera, o casi todo importa). */
export function keyHunt(c: Pick<Case, 'clues'>, task: Pick<ReadTask, 'doc' | 'reveals'>): KeyHunt | null {
  const total = docUnits(task.doc).length;
  const groups: string[][] = [];
  for (const m of keyMarks(c, task)) {
    const same = groups.find((g) => g.some((u) => m.units.includes(u)));
    if (same) for (const u of m.units) same.includes(u) || same.push(u);
    else groups.push([...m.units]);
  }
  const good = groups.reduce((n, g) => n + g.length, 0);
  if (!groups.length || total < 4 || total - good < 2) return null;
  return { need: Math.min(2, groups.length), groups };
}

/** Cuántas piezas están fuera de su sitio (ordenar) o mal unidas (emparejar). */
export const misplaced = (seq: readonly string[], answer: readonly string[]) => answer.reduce((n, id, i) => n + Number(seq[i] !== id), 0);
export const mislinked = (sel: Record<string, string>, answer: Record<string, string>) => Object.keys(answer).reduce((n, k) => n + Number(sel[k] !== answer[k]), 0);
