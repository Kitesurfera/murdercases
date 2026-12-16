// Fase 40: voces grabadas al momento con Azure (plan gratuito F0) para los casos generados en español.
//
// - Solo se graban frases de casos generados de verdad: el servidor rehace el caso con su semilla y saca sus frases
//   (lib/voiceLines). Nadie puede gastar la cuota con textos inventados.
// - El plan gratuito admite 20 peticiones por minuto: las frases de cada voz van juntas en una petición, separadas
//   por un silencio largo. El audio se corta por esos silencios y cada frase queda como un MP3 aparte, igual que en
//   los paquetes de los casos escritos (lib/voicePack), así que el móvil las reproduce con el mismo código.
// - Cada tanda se guarda en Redis 7 días con una clave que sale de su contenido: si dos casos comparten frases con
//   la misma voz (las comunes, «Nueva pista:»…), se graban una sola vez.
// - Se cuentan los caracteres del mes (con todo lo que Azure cobra del SSML) y se para antes de los 500.000
//   gratuitos: nunca se paga. Si no hay clave, se acaba la cuota o algo falla, habla la voz del aparato.
import { Mp3Encoder } from '@breezystack/lamejs';
import { buildCase } from '../src/game/catalog.js';
import type { CaseRef, Lang } from '../src/game/types.js';
import { STRINGS } from '../src/i18n/strings.js';
import { caseVoiceLines, commonVoiceLines, type VoiceLine, type VoicePart, type VoiceSpeaker } from '../src/lib/voiceLines.js';
import { NARRATOR_SEED } from '../src/lib/voiceKey.js';
import { GameError, validCaseRef } from './game.js';
import { getStore, type Store } from './store.js';

/** Sube si cambia cómo se graba (voces, SSML, corte, MP3): las tandas guardadas dejan de valer. */
const TTS_V = 1;
const SAMPLE_RATE = 24000;
const KBPS = 40;
/** Silencio entre frases dentro de una petición: el corte se hace por aquí. */
const SEP_MS = 1500;
/** Un silencio de corte nunca baja de esto (el de una coma o un punto se queda muy por debajo). */
const MIN_CUT_MS = 1000;
/** Tamaño de cada tanda: unos 2 minutos de voz, que Azure graba en pocos segundos. */
const GROUP_CHARS = 1800;
const GROUP_LINES = 30;
const TTL = 7 * 24 * 60 * 60;
const LOCK_SEC = 90;
const FAIL_SEC = 60 * 60;
/** Trozos de audio en Redis (base64): por debajo de cualquier límite de tamaño de petición. */
const CHUNK_B64 = 600_000;
/** Cuántas tandas graba como mucho cada llamada (las demás, en las siguientes o desde otro móvil). */
const WORK_PER_CALL = 2;

/** Voces neuronales de España: todas dicen la «z». El narrador no se usa para los sospechosos. */
export const ES_VOICES: Record<'f' | 'm', readonly string[]> = {
  f: ['es-ES-ElviraNeural', 'es-ES-AbrilNeural', 'es-ES-EstrellaNeural', 'es-ES-IreneNeural', 'es-ES-LaiaNeural', 'es-ES-LiaNeural', 'es-ES-TrianaNeural', 'es-ES-VeraNeural', 'es-ES-XimenaNeural'],
  m: ['es-ES-AlvaroNeural', 'es-ES-ArnauNeural', 'es-ES-DarioNeural', 'es-ES-EliasNeural', 'es-ES-NilNeural', 'es-ES-SaulNeural', 'es-ES-TeoNeural'],
};
export const ES_NARRATOR = 'es-ES-AlvaroNeural';
/** Idiomas con voces de Azure (el usuario decidió dejar los demás con la voz del aparato). */
export const TTS_LANGS: readonly Lang[] = ['es'];

export interface TtsConfig {
  key: string;
  region: string;
  /** Caracteres al mes: se para al llegar (el plan gratuito da 500.000). */
  cap: number;
  /** Peticiones a Azure por minuto (el plan gratuito admite 20). */
  perMin: number;
  narrator: string;
  /** Solo para pruebas y desarrollo: otro servidor que hace de Azure. */
  url?: string;
}

export function ttsConfig(env: Record<string, string | undefined> = (globalThis as any).process?.env ?? {}): TtsConfig | null {
  const key = env.AZURE_SPEECH_KEY?.trim();
  const region = env.AZURE_SPEECH_REGION?.trim().toLowerCase();
  if (!key || !region || !/^[a-z0-9]+$/.test(region)) return null;
  const num = (v: string | undefined, d: number) => (v && Number.isFinite(Number(v)) && Number(v) > 0 ? Number(v) : d);
  return {
    key,
    region,
    cap: num(env.AZURE_TTS_MONTHLY_CHARS, 480_000),
    perMin: num(env.AZURE_TTS_PER_MINUTE, 18),
    narrator: env.AZURE_TTS_NARRATOR?.trim() || ES_NARRATOR,
    ...(env.AZURE_TTS_URL ? { url: env.AZURE_TTS_URL } : {}),
  };
}

// ── Reparto y tandas ────────────────────────────────────────────────────────────────────────────────────────────

function hash(s: string, seed = 0): number {
  let h1 = 0xdeadbeef ^ seed;
  let h2 = 0x41c6ce57 ^ seed;
  for (let i = 0; i < s.length; i++) {
    const ch = s.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return 4294967296 * (2097151 & h2) + (h1 >>> 0);
}
const hashId = (s: string) => hash(s).toString(36).padStart(11, '0') + hash(s, 7).toString(36).padStart(11, '0');

/** Una voz distinta para cada sospechoso del caso, de su sexo; la semilla es su nombre. */
export function castVoices(cast: readonly VoiceSpeaker[], narrator: string): Record<string, string> {
  const out: Record<string, string> = { [NARRATOR_SEED]: narrator };
  const used = new Set([narrator]);
  const people = [...cast].sort((a, b) => hash(a.seed) - hash(b.seed));
  for (const p of people) {
    if (out[p.seed]) continue;
    const g = p.gender ?? (hash(p.seed, 3) % 2 ? 'f' : 'm');
    const pool = ES_VOICES[g].filter((v) => v !== narrator);
    const start = hash(p.seed, 11) % pool.length;
    let pick = pool[start];
    for (let i = 0; i < pool.length; i++) {
      const v = pool[(start + i) % pool.length];
      if (!used.has(v)) {
        pick = v;
        break;
      }
    }
    used.add(pick);
    out[p.seed] = pick;
  }
  return out;
}

export interface TtsGroup {
  id: string;
  voice: string;
  part: VoicePart;
  lines: VoiceLine[];
  ssml: string;
  /** Lo que Azure cobra: todo el SSML menos las etiquetas <speak> y <voice>. */
  billable: number;
  /** Calidad del MP3 si no es la de siempre (solo las muestras para elegir voz). */
  kbps?: number;
}

const PART_ORDER: Record<VoicePart, number> = { brief: 0, talk: 1, clue: 2, end: 3 };

const esc = (t: string) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** Cómo suena cada tanda: el veredicto más lento y grave (como en los casos escritos), los mayores algo más despacio. */
function prosody(line: VoiceLine, who: VoiceSpeaker | undefined): string {
  if (line.tone === 'verdict') return 'rate="-10%" pitch="-6%"';
  if (who?.age && who.age >= 65) return 'rate="-6%" pitch="-3%"';
  return '';
}

// Lo que Azure lee mal tal cual (lo mismo que hace tools/voices/textnorm.py para Kokoro en los casos escritos).
const ES_N = ['cero', 'uno', 'dos', 'tres', 'cuatro', 'cinco', 'seis', 'siete', 'ocho', 'nueve', 'diez', 'once', 'doce', 'trece', 'catorce', 'quince', 'dieciséis', 'diecisiete', 'dieciocho', 'diecinueve', 'veinte', 'veintiuno', 'veintidós', 'veintitrés', 'veinticuatro', 'veinticinco', 'veintiséis', 'veintisiete', 'veintiocho', 'veintinueve'];
const ES_TENS = ['', '', '', 'treinta', 'cuarenta', 'cincuenta'];
const esNum = (n: number) => (n < 30 ? ES_N[n] : ES_TENS[Math.floor(n / 10)] + (n % 10 ? ` y ${ES_N[n % 10]}` : ''));

/** «15:10» → «quince diez», «21:05» → «veintiuna y cinco», «9:00» → «nueve en punto»: horas de 24, como en los casos escritos. */
function esTime(h: number, m: number): string {
  const H = h === 0 ? 'cero' : esNum(h).replace(/uno$/, 'una');
  return !m ? `${H} en punto` : m < 10 ? `${H} y ${esNum(m)}` : `${H} ${esNum(m)}`;
}

/** El texto tal como se manda a Azure: sin marcas de género («Interrogador/a»), con rangos, «≈» y horas en palabras. */
export function sayEs(text: string): string {
  return text
    .replace(/(?<=\p{L})(?:\((?:a|as)\)|\/(?:a|as))(?!\p{L})/gu, '')
    .replace(/(?<=\d)\s*[–—]\s*(?=\d)/g, ' a ')
    .replace(/[≈~]\s*(?=\d)/g, 'unos ')
    .replace(/\b([01]?\d|2[0-3]):([0-5]\d)\b/g, (_, h: string, m: string) => esTime(Number(h), Number(m)));
}

export function buildSsml(voice: string, texts: readonly string[], pros = ''): string {
  const body = texts.map((t) => esc(sayEs(t))).join(`<break time="${SEP_MS}ms"/>`);
  const inner = pros ? `<prosody ${pros}>${body}</prosody>` : body;
  return `<speak version="1.0" xmlns="http://www.w3.org/2001/10/synthesis" xml:lang="es-ES"><voice name="${voice}">${inner}</voice></speak>`;
}

export const billableChars = (ssml: string) => ssml.replace(/<\/?(speak|voice)\b[^>]*>/g, '').length;

/** Las tandas de un caso generado, en el orden en que se van a oír. null si no es un caso generado válido. */
export function planCase(ref: CaseRef, lang: Lang, narrator = ES_NARRATOR): { groups: TtsGroup[]; voices: Record<string, string> } | null {
  if (!ref.gen || !TTS_LANGS.includes(lang)) return null;
  const c = buildCase(ref, lang);
  if (!c) return null;
  const s = STRINGS[lang];
  const { lines, cast } = caseVoiceLines(c, s, true);
  const voices = castVoices(cast, narrator);
  const people = new Map(cast.map((p) => [p.seed, p]));
  const all = [...lines, ...commonVoiceLines(s).map((l): VoiceLine => ({ ...l, part: 'clue' }))];
  // Juntas: misma voz, mismo momento y misma forma de decirlo; por orden de aparición.
  const buckets = new Map<string, { voice: string; part: VoicePart; pros: string; lines: VoiceLine[]; first: number }>();
  all.forEach((l, i) => {
    const voice = voices[l.seed];
    if (!voice) return;
    const part = l.part ?? 'clue';
    const pros = prosody(l, people.get(l.seed));
    const k = `${voice}|${part}|${pros}`;
    let b = buckets.get(k);
    if (!b) buckets.set(k, (b = { voice, part, pros, lines: [], first: i }));
    b.lines.push(l);
  });
  const groups: TtsGroup[] = [];
  const ordered = [...buckets.values()].sort((a, b) => PART_ORDER[a.part] - PART_ORDER[b.part] || a.first - b.first);
  for (const b of ordered) {
    let cur: VoiceLine[] = [];
    let chars = 0;
    const flush = () => {
      if (!cur.length) return;
      const ssml = buildSsml(b.voice, cur.map((l) => l.text), b.pros);
      groups.push({ id: hashId(`${TTS_V}|${SAMPLE_RATE}|${KBPS}|${ssml}`), voice: b.voice, part: b.part, lines: cur, ssml, billable: billableChars(ssml) });
      cur = [];
      chars = 0;
    };
    for (const l of b.lines) {
      if (cur.length && (chars + l.text.length > GROUP_CHARS || cur.length >= GROUP_LINES)) flush();
      cur.push(l);
      chars += l.text.length;
    }
    flush();
  }
  return { groups, voices };
}

// ── Audio: cortar por los silencios y pasar a MP3 ───────────────────────────────────────────────────────────────

/**
 * Corta la grabación de una tanda en sus `n` frases: los n−1 silencios más largos son los separadores.
 * Devuelve [inicio, fin] en muestras de cada frase (sin el silencio de alrededor), o null si no cuadra:
 * un separador demasiado corto o una frase que dura muy distinto de lo que le toca por su texto.
 */
export function splitPcm(pcm: Int16Array, texts: readonly string[], sr = SAMPLE_RATE): Array<[number, number]> | null {
  const n = texts.length;
  const win = Math.round(sr / 100); // ventanas de 10 ms
  const frames = Math.floor(pcm.length / win);
  if (!frames) return null;
  const loud: boolean[] = new Array(frames);
  for (let f = 0; f < frames; f++) {
    let sum = 0;
    for (let i = f * win; i < (f + 1) * win; i++) sum += pcm[i] * pcm[i];
    loud[f] = Math.sqrt(sum / win) > 120; // ≈ −49 dBFS
  }
  const first = loud.indexOf(true);
  const last = loud.lastIndexOf(true);
  if (first < 0) return null;
  // Silencios interiores: [inicio, fin) en ventanas.
  const gaps: Array<[number, number]> = [];
  for (let f = first; f <= last; f++) {
    if (loud[f]) continue;
    const a = f;
    while (f <= last && !loud[f]) f++;
    gaps.push([a, f]);
  }
  if (gaps.length < n - 1) return null;
  const cuts = [...gaps].sort((x, y) => y[1] - y[0] - (x[1] - x[0])).slice(0, n - 1);
  if (cuts.some(([a, b]) => (b - a) * 10 < MIN_CUT_MS)) return null;
  cuts.sort((x, y) => x[0] - y[0]);
  const spans: Array<[number, number]> = [];
  let from = first;
  for (const [a, b] of cuts) {
    spans.push([from, a]);
    from = b;
  }
  spans.push([from, last + 1]);
  // Cada frase dura más o menos lo que le toca por su texto (unos 14 caracteres por segundo): si no, el corte falló.
  const total = spans.reduce((t, [a, b]) => t + b - a, 0);
  const chars = texts.reduce((t, x) => t + Math.max(x.length, 4), 0);
  for (let i = 0; i < n; i++) {
    const share = (spans[i][1] - spans[i][0]) / total;
    const expect = Math.max(texts[i].length, 4) / chars;
    if (share > expect * 4 + 0.02 || share < expect / 4 - 0.02) return null;
  }
  // Un poco de aire antes y después (80 ms y 150 ms).
  return spans.map(([a, b]) => [Math.max(0, a * win - Math.round(sr * 0.08)), Math.min(pcm.length, b * win + Math.round(sr * 0.15))]);
}

export function encodeMp3(pcm: Int16Array, sr = SAMPLE_RATE, kbps = KBPS): Uint8Array {
  const enc = new Mp3Encoder(1, sr, kbps);
  const parts: Uint8Array[] = [];
  for (let i = 0; i < pcm.length; i += 1152) {
    const b = enc.encodeBuffer(pcm.subarray(i, i + 1152));
    if (b.length) parts.push(new Uint8Array(b.buffer, b.byteOffset, b.length));
  }
  const end = enc.flush();
  if (end.length) parts.push(new Uint8Array(end.buffer, end.byteOffset, end.length));
  const out = new Uint8Array(parts.reduce((t, p) => t + p.length, 0));
  let o = 0;
  for (const p of parts) {
    out.set(p, o);
    o += p.length;
  }
  return out;
}

// ── Azure ───────────────────────────────────────────────────────────────────────────────────────────────────────

export type SynthResult = { ok: true; pcm: Int16Array } | { ok: false; why: 'busy' | 'auth' | 'bad' | 'net' };

export async function azureSynth(cfg: TtsConfig, ssml: string): Promise<SynthResult> {
  try {
    const res = await fetch(cfg.url ?? `https://${cfg.region}.tts.speech.microsoft.com/cognitiveservices/v1`, {
      method: 'POST',
      headers: {
        'Ocp-Apim-Subscription-Key': cfg.key,
        'Content-Type': 'application/ssml+xml',
        'X-Microsoft-OutputFormat': 'raw-24khz-16bit-mono-pcm',
        'User-Agent': 'murdercase',
      },
      body: ssml,
    });
    if (res.status === 429) return { ok: false, why: 'busy' };
    if (res.status === 401 || res.status === 403) return { ok: false, why: 'auth' };
    if (!res.ok) return { ok: false, why: res.status >= 500 ? 'net' : 'bad' };
    const buf = await res.arrayBuffer();
    return { ok: true, pcm: new Int16Array(buf, 0, Math.floor(buf.byteLength / 2)) };
  } catch {
    return { ok: false, why: 'net' };
  }
}

// ── Guardar y servir ────────────────────────────────────────────────────────────────────────────────────────────

const K = {
  man: (id: string) => `tts:m:${id}`,
  chunk: (id: string, i: number) => `tts:a:${id}:${i}`,
  lock: (id: string) => `tts:lock:${id}`,
  fail: (id: string) => `tts:x:${id}`,
  month: (d = new Date()) => `tts:chars:${d.toISOString().slice(0, 7)}`,
  rate: (min: number) => `tts:rate:${min}`,
};

/** Lo que el móvil necesita de una tanda lista: dónde está cada frase dentro de su MP3. */
interface StoredManifest {
  bytes: number;
  chunks: number;
  l: Record<string, [number, number]>;
}

export interface PackInfo {
  id: string;
  pack: string;
  bytes: number;
  l: Record<string, [number, number]>;
}

export type VoiceState = 'off' | 'quota' | 'working' | 'ready';

export interface VoiceStatus {
  ok: true;
  state: VoiceState;
  packs: PackInfo[];
  /** Tandas que faltan. */
  left: number;
  voices?: Record<string, string>;
}

async function usedThisMonth(store: Store): Promise<number> {
  return Number((await store.get(K.month())) ?? 0) || 0;
}

/** Peticiones a Azure en el último minuto (ventana deslizante aproximada con dos cubos). */
async function rateOk(store: Store, cfg: TtsConfig): Promise<boolean> {
  const now = Date.now();
  const min = Math.floor(now / 60_000);
  // Primero se apunta y luego se mira: dos llamadas a la vez no pueden colarse las dos por el mismo hueco.
  const cur = await store.incr(K.rate(min), 120);
  const prev = Number((await store.get(K.rate(min - 1))) ?? 0) || 0;
  return cur + prev * (1 - (now % 60_000) / 60_000) <= cfg.perMin;
}

type Outcome = 'done' | 'busy' | 'fail' | 'quota' | 'off' | 'skip';

/** Graba una tanda y la guarda. «skip»: otra llamada ya la está grabando. */
export async function recordGroup(store: Store, cfg: TtsConfig, g: TtsGroup): Promise<Outcome> {
  if ((await usedThisMonth(store)) + g.billable > cfg.cap) return 'quota';
  if (!(await store.create(K.lock(g.id), '1', LOCK_SEC))) return 'skip';
  try {
    if (!(await rateOk(store, cfg))) return 'busy';
    // Se cuenta antes de pedirla: si algo falla a medias, mejor pasarse de prudente con la cuota.
    await store.incr(K.month(), 40 * 24 * 60 * 60, g.billable);
    const r = await azureSynth(cfg, g.ssml);
    if (!r.ok) {
      if (r.why === 'busy' || r.why === 'net') return 'busy';
      if (r.why === 'auth') return 'off';
      await store.create(K.fail(g.id), r.why, FAIL_SEC);
      return 'fail';
    }
    const spans = splitPcm(r.pcm, g.lines.map((l) => sayEs(l.text)));
    if (!spans) {
      console.warn(`tts: no se pudo cortar la tanda ${g.id} (${g.lines.length} frases)`);
      await store.create(K.fail(g.id), 'split', FAIL_SEC);
      return 'fail';
    }
    const clips = spans.map(([a, b]) => encodeMp3(r.pcm.subarray(a, b), SAMPLE_RATE, g.kbps ?? KBPS));
    const bytes = clips.reduce((t, c) => t + c.length, 0);
    const all = new Uint8Array(bytes);
    const l: StoredManifest['l'] = {};
    let off = 0;
    clips.forEach((c, i) => {
      all.set(c, off);
      l[g.lines[i].key] = [off, c.length];
      off += c.length;
    });
    const b64 = Buffer.from(all.buffer, all.byteOffset, all.byteLength).toString('base64');
    const chunks = Math.max(1, Math.ceil(b64.length / CHUNK_B64));
    for (let i = 0; i < chunks; i++) {
      await store.del(K.chunk(g.id, i));
      await store.create(K.chunk(g.id, i), b64.slice(i * CHUNK_B64, (i + 1) * CHUNK_B64), TTL);
    }
    // El índice, lo último: mientras no está, la tanda no cuenta como lista.
    await store.create(K.man(g.id), JSON.stringify({ bytes, chunks, l } satisfies StoredManifest), TTL);
    return 'done';
  } finally {
    await store.del(K.lock(g.id));
  }
}

/** El estado de las voces de un caso generado y, con `work`, graba las siguientes tandas que falten. */
export async function caseVoices(store: Store, cfg: TtsConfig | null, ref: CaseRef, lang: Lang, work = true): Promise<VoiceStatus> {
  const plan = cfg ? planCase(ref, lang, cfg.narrator) : null;
  if (!cfg || !plan) return { ok: true, state: 'off', packs: [], left: 0 };
  const { groups, voices } = plan;
  const ids = groups.map((g) => g.id);
  const [mans, fails] = await Promise.all([store.mget(ids.map(K.man)), store.mget(ids.map(K.fail))]);
  const ready = new Map<string, StoredManifest>();
  mans.forEach((m, i) => m && ready.set(ids[i], JSON.parse(m) as StoredManifest));
  let state: VoiceState = 'working';
  const todo = groups.filter((g, i) => !ready.has(g.id) && !fails[i]);
  if (work && todo.length) {
    const results = await Promise.all(
      todo.slice(0, WORK_PER_CALL).map(async (g) => {
        const out = await recordGroup(store, cfg, g);
        if (out === 'done') {
          const m = await store.get(K.man(g.id));
          if (m) ready.set(g.id, JSON.parse(m) as StoredManifest);
        }
        return out;
      }),
    );
    if (results.includes('off')) state = 'off';
    else if (results.includes('quota')) state = 'quota';
  }
  const left = groups.filter((g, i) => !ready.has(g.id) && !fails[i]).length;
  if (state === 'working' && !left) state = 'ready';
  if (state === 'working' && !work && (await usedThisMonth(store)) >= cfg.cap) state = 'quota';
  const packs = groups
    .filter((g) => ready.has(g.id))
    .map((g) => {
      const m = ready.get(g.id)!;
      return { id: g.id, pack: `/api/voice?pack=${g.id}`, bytes: m.bytes, l: m.l };
    });
  return { ok: true, state, packs, left, voices };
}

// ── Muestras para elegir voz ────────────────────────────────────────────────────────────────────────────────────
// Un parte fijo (con «z», «ce» y «ci» para oír si sesean) leído por una voz de España de la lista. Se graba una vez y se
// guarda como una tanda más: unos 300 caracteres por voz, contados en la cuota del mes.

/** Las voces «Multilingual» de España: más nuevas y expresivas, y dentro del plan gratuito (las HD no lo están). */
export const ES_MULTI: readonly string[] = ['es-ES-TristanMultilingualNeural', 'es-ES-ArabellaMultilingualNeural', 'es-ES-IsidoraMultilingualNeural', 'es-ES-XimenaMultilingualNeural'];
export const SAMPLE_VOICES: readonly string[] = [...ES_VOICES.m, ...ES_VOICES.f, ...ES_MULTI];
export const SAMPLE_KBPS: readonly number[] = [KBPS, 64];
export const SAMPLE_TEXT =
  'Madrid, 23 de noviembre. A las 23:40, el portero del hotel Cervantes encontró al señor Zamora muerto en la cocina, junto a una taza de café todavía caliente. Nadie oyó nada. ¿Quién cierra una puerta por dentro y desaparece? Repartíos el trabajo: la verdad está en los detalles.';

export function sampleGroup(voice: string, kbps = KBPS): TtsGroup | null {
  if (!SAMPLE_VOICES.includes(voice) || !SAMPLE_KBPS.includes(kbps)) return null;
  const ssml = buildSsml(voice, [SAMPLE_TEXT]);
  return {
    id: hashId(`${TTS_V}|${SAMPLE_RATE}|${kbps}|${ssml}`),
    voice,
    part: 'brief',
    lines: [{ key: 'muestra', seed: NARRATOR_SEED, text: SAMPLE_TEXT }],
    ssml,
    billable: billableChars(ssml),
    kbps,
  };
}

export interface SampleStatus {
  ok: true;
  state: VoiceState | 'failed';
  pack?: string;
}

/** La muestra de una voz: lista, o la graba ahora si se puede. */
export async function voiceSample(store: Store, cfg: TtsConfig | null, g: TtsGroup): Promise<SampleStatus> {
  if (!cfg) return { ok: true, state: 'off' };
  const ready = (): SampleStatus => ({ ok: true, state: 'ready', pack: `/api/voice?pack=${g.id}` });
  if (await store.get(K.man(g.id))) return ready();
  if (await store.get(K.fail(g.id))) return { ok: true, state: 'failed' };
  const out = await recordGroup(store, cfg, g);
  if (out === 'done') return ready();
  if (out === 'off' || out === 'quota') return { ok: true, state: out };
  return { ok: true, state: out === 'fail' ? 'failed' : 'working' };
}

/** El MP3 de una tanda, entero. */
export async function packAudio(store: Store, id: string): Promise<Uint8Array | null> {
  const m = await store.get(K.man(id));
  if (!m) return null;
  const { chunks, bytes } = JSON.parse(m) as StoredManifest;
  const parts = await store.mget(Array.from({ length: chunks }, (_, i) => K.chunk(id, i)));
  if (parts.some((p) => p === null)) return null;
  const buf = Buffer.from(parts.join(''), 'base64');
  return buf.length === bytes ? new Uint8Array(buf.buffer, buf.byteOffset, buf.length) : null;
}

export async function quota(store: Store, cfg: TtsConfig | null) {
  return { on: !!cfg, used: cfg ? await usedThisMonth(store) : 0, cap: cfg?.cap ?? 0 };
}

// ── HTTP ────────────────────────────────────────────────────────────────────────────────────────────────────────
// POST /api/voice { ref, lang, work? }   → estado y tandas listas (y graba las siguientes)
// GET  /api/voice?pack=<id>              → el MP3 de una tanda (no cambia nunca: se puede guardar para siempre)
// GET  /api/voice?quota                  → caracteres gastados este mes
// POST /api/voice { sample, kbps? }      → la muestra de una voz de España (SAMPLE_VOICES) para elegir narrador

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });

export async function handleVoice(request: Request): Promise<Response> {
  const store = getStore();
  const cfg = ttsConfig();
  try {
    if (request.method === 'GET') {
      const url = new URL(request.url);
      const id = url.searchParams.get('pack');
      if (id !== null) {
        if (!/^[0-9a-z]{22}$/.test(id)) return json({ ok: false, error: 'bad-request' }, 400);
        const data = await packAudio(store, id);
        if (!data) return json({ ok: false, error: 'not-found' }, 404);
        return new Response(new Blob([data as Uint8Array<ArrayBuffer>]), {
          headers: { 'Content-Type': 'audio/mpeg', 'Content-Length': String(data.length), 'Cache-Control': 'public, max-age=604800, immutable' },
        });
      }
      if (url.searchParams.get('quota') !== null) return json({ ok: true, ...(await quota(store, cfg)) });
      return json({ ok: false, error: 'bad-request' }, 400);
    }
    if (request.method !== 'POST') return json({ ok: false, error: 'method' }, 405);
    const body = (await request.json().catch(() => null)) as { ref?: unknown; lang?: unknown; work?: unknown; sample?: unknown; kbps?: unknown } | null;
    if (body && body.sample !== undefined) {
      const g = typeof body.sample === 'string' ? sampleGroup(body.sample, body.kbps === undefined ? KBPS : Number(body.kbps)) : null;
      if (!g) return json({ ok: false, error: 'bad-request' }, 400);
      return json(await voiceSample(store, cfg, g));
    }
    const lang = body?.lang as Lang;
    if (!body || typeof lang !== 'string' || !(lang in STRINGS)) return json({ ok: false, error: 'bad-request' }, 400);
    const ref = validCaseRef(body.ref);
    return json(await caseVoices(store, cfg, ref, lang, body.work !== false));
  } catch (e) {
    if (e instanceof GameError) return json({ ok: false, error: e.message }, 400);
    console.error(e);
    return json({ ok: false, error: 'server' }, 500);
  }
}
