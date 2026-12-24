// Traducción de los casos escritos a mano a idiomas que no están en su código.
//
// Cada caso se escribe en español (y algunos, además, en en/fr/pt dentro de su propio archivo). Para los
// demás idiomas hay un diccionario por caso y por idioma: la clave es una huella corta del texto en
// español y el valor, su traducción. `localizeCase` recorre el caso en español y cambia cada texto por
// el suyo, sin tocar ids, respuestas, horas ni números, así que la estructura (y la lógica) es idéntica.
// Las notas cifradas se vuelven a cifrar con el texto traducido.
// Compartido por cliente, servidor y tests: no puede depender del DOM ni de Vite.
import { caesar, plainLetters } from './engine.js';
import { ROLE_IDS, type Case, type Lang } from './types.js';

export type Dict = Record<string, string>;

/** Huella FNV-1a de 32 bits en base 36: estable y corta (hasta 7 caracteres). */
export function textHash(s: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(36);
}

// Diccionarios cargados (el cliente los carga por idioma bajo demanda; los tests, todos).
const registry: Partial<Record<Lang, Record<string, Dict>>> = {};
const listeners = new Set<() => void>();

export function registerDicts(lang: Lang, byCase: Record<string, Dict>) {
  registry[lang] = { ...(registry[lang] ?? {}), ...byCase };
  listeners.forEach((l) => l());
}

// Textos comunes a varios casos (p. ej. las posturas de la tarea de manchas de sangre): se añaden al
// diccionario de cada caso traducido. Los registra game/cases/shared.ts.
const shared: Partial<Record<Lang, Dict>> = {};
let sharedRev = 0;
const merged = new WeakMap<Dict, { rev: number; dict: Dict }>();

export function registerShared(lang: Lang, dict: Dict) {
  shared[lang] = { ...(shared[lang] ?? {}), ...dict };
  sharedRev++;
  listeners.forEach((l) => l());
}

/** Solo el diccionario propio del caso, sin los textos comunes. */
export function ownDictFor(lang: Lang, caseId: string): Dict | undefined {
  return registry[lang]?.[caseId];
}

export function dictFor(lang: Lang, caseId: string): Dict | undefined {
  const own = registry[lang]?.[caseId];
  const common = shared[lang];
  if (!own || !common) return own;
  let m = merged.get(own);
  if (!m || m.rev !== sharedRev) {
    m = { rev: sharedRev, dict: { ...common, ...own } };
    merged.set(own, m);
  }
  return m.dict;
}

/** Avisa cuando llegan diccionarios nuevos (para volver a pintar y vaciar cachés). */
export function onDicts(l: () => void) {
  listeners.add(l);
  return () => void listeners.delete(l);
}

/** Claves cuyo valor nunca se traduce: ids, respuestas, tipos, horas, colores, semillas… */
const SKIP = new Set([
  'id',
  'answer',
  'requires',
  'reveals',
  'suspectId',
  'timelineTask',
  'emoji',
  'icon',
  'kind',
  'style',
  't',
  'zone',
  'art',
  'side',
  'pattern',
  'seal',
  'plate',
  'palette',
  'props',
  'bg',
  'outfit',
  'gender',
  'hair',
  'onlyLang',
  'ambience',
  'methodId',
  'motiveId',
  'name',
  'time',
  'cipher',
  'after',
  'wound',
  'calc',
  'posture',
  'weapon',
  'glass',
  // Documentos e informática forense: ids, letras de los tipos y modos
  'traced',
  'align',
  'ch',
  'used',
  'decoys',
  'owner',
  'make',
  'model',
  'software',
  'gps',
  // Hora de la muerte: fila de la tabla de ropa y estado de cada signo
  'cover',
  'state',
  // Huella de calzado: catálogo de modelos (ids) y tipo de desgaste (enum)
  'catalog',
  'wear',
  // Toxicología: la sustancia buscada, los picos del cromatograma, la tabla de referencia, la ficha médica y el nivel
  // son ids/enums (la pantalla los nombra en el idioma de quien juega), no texto que se traduzca por caso.
  'target',
  'sub',
  'library',
  'usual',
  'level',
  // Retrato robot: la cara base del montaje (colores, rasgos, geometría) son datos de dibujo, no texto; `key` es el id
  // de cada ranura (pelo/ojos/nariz/detalle), que la pantalla nombra por idioma.
  'base',
  'key',
  // ADN, pelos y fibras, microscopio y marcas de herramienta (fases 33–34): la prueba entera son datos (marcadores,
  // alelos, colores, raíces, estrías, muescas…) que la pantalla nombra por idioma, no texto del caso.
  'dna',
  'fibres',
  'micro',
  'toolmark',
]);

/** Textos que no hace falta traducir: horas, cifras, estaturas, perfiles genéticos. */
const NEUTRAL = /^[\d\s:.,/–\-+·×%€m≈c]*$/;

export interface CaseText {
  hash: string;
  text: string;
  /** 'cipher' = texto en claro de una nota cifrada (en mayúsculas y sin tildes). */
  kind: 'text' | 'cipher';
}

function names(c: Case) {
  return new Set([c.victim.name, ...c.suspects.map((s) => s.name)]);
}

function translatable(key: string | undefined, v: string, skipNames: Set<string>) {
  if (key && SKIP.has(key)) return false;
  if (key === 'role' && (ROLE_IDS as readonly string[]).includes(v)) return false;
  if (NEUTRAL.test(v) || skipNames.has(v)) return false;
  return true;
}

function walk(node: unknown, key: string | undefined, fn: (v: string, key: string | undefined) => string | undefined): unknown {
  if (typeof node === 'string') return fn(node, key) ?? node;
  if (Array.isArray(node)) return node.map((x) => walk(x, key, fn));
  if (node && typeof node === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(node)) out[k] = SKIP.has(k) ? v : walk(v, k, fn);
    return out;
  }
  return node;
}

/** Todos los textos traducibles de un caso (en el idioma en que esté), sin repetir. */
export function caseTexts(c: Case): CaseText[] {
  const seen = new Map<string, CaseText>();
  const skip = names(c);
  walk(c, undefined, (v, key) => {
    if (translatable(key, v, skip)) seen.set(textHash(v), { hash: textHash(v), text: v, kind: 'text' });
    return undefined;
  });
  for (const t of c.tasks) {
    if (t.kind !== 'cipher') continue;
    const plain = caesar(t.cipher, -Number(t.answer));
    seen.set(textHash(plain), { hash: textHash(plain), text: plain, kind: 'cipher' });
  }
  return [...seen.values()];
}

/** El caso traducido con un diccionario. `misses` recoge los textos que faltan (se quedan en español). */
export function localizeCase(c: Case, dict: Dict, misses?: CaseText[]): Case {
  const skip = names(c);
  const out = walk(c, undefined, (v, key) => {
    if (!translatable(key, v, skip)) return undefined;
    const tr = dict[textHash(v)];
    // Un titular sin traducir (fase 47) no cuenta como hueco: se quita y la tele recorta el texto traducido.
    if (tr === undefined && key !== 'headline') misses?.push({ hash: textHash(v), text: v, kind: 'text' });
    return tr;
  }) as Case;
  for (const [id, k] of Object.entries(c.clues)) {
    if (k.headline !== undefined && dict[textHash(k.headline)] === undefined && out.clues[id]) delete out.clues[id].headline;
  }
  for (const t of out.tasks) {
    if (t.kind !== 'cipher') continue;
    const shift = Number(t.answer);
    const plain = caesar(t.cipher, -shift);
    const tr = dict[textHash(plain)];
    if (tr === undefined) misses?.push({ hash: textHash(plain), text: plain, kind: 'cipher' });
    else t.cipher = caesar(plainLetters(tr), shift);
  }
  delete out.onlyLang;
  return out;
}
