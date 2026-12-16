// Fase 40: voces de Azure para los casos generados, con un Azure de mentira que devuelve «voz» sintética
// (tonos con pausas de coma y de punto, y el silencio largo del separador entre frases).
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { pickParams } from '../src/game/gen/index';
import type { CaseRef } from '../src/game/types';
import { buildCase } from '../src/game/catalog';
import { STRINGS } from '../src/i18n/strings';
import { caseVoiceLines } from '../src/lib/voiceLines';
import { NARRATOR_SEED } from '../src/lib/voiceKey';
import {
  ES_NARRATOR,
  ES_VOICES,
  billableChars,
  buildSsml,
  caseVoices,
  encodeMp3,
  handleVoice,
  planCase,
  sayEs,
  SAMPLE_TEXT,
  SAMPLE_VOICES,
  splitPcm,
  ttsConfig,
  type TtsConfig,
} from '../server/tts';
import { getStore } from '../server/store';

const SR = 24000;
const CFG: TtsConfig = { key: 'k', region: 'westeurope', cap: 480_000, perMin: 1000, narrator: ES_NARRATOR };

function genRef(seed: number, difficulty: 1 | 2 | 3 | 4 = 3): CaseRef {
  let s = seed;
  const p = pickParams(difficulty, 45, new Set(), () => ((s = (s * 16807) % 2147483647) / 2147483647));
  return { id: `gen-${p.seed}`, gen: p };
}

/** Lo que «diría» Azure: cada frase son tonos (14 caracteres por segundo) con pausas en comas y puntos. */
function fakeSpeech(texts: string[], sepMs = 1500): Int16Array {
  const out: number[] = [];
  const silence = (ms: number) => {
    for (let i = 0; i < (SR * ms) / 1000; i++) out.push(0);
  };
  silence(120);
  texts.forEach((t, k) => {
    if (k) silence(sepMs + 150);
    const words = t.split(/(?<=[,.;:!?])\s+/);
    words.forEach((w, j) => {
      if (j) silence(/[.!?]$/.test(words[j - 1]) ? 550 : 280);
      const n = Math.round((SR * Math.max(w.length, 4)) / 14);
      for (let i = 0; i < n; i++) out.push(Math.round(6000 * Math.sin((2 * Math.PI * 180 * i) / SR)));
    });
  });
  silence(200);
  return Int16Array.from(out);
}

const textsOf = (ssml: string) =>
  ssml
    .replace(/^.*?<voice[^>]*>(?:<prosody[^>]*>)?/, '')
    .replace(/(?:<\/prosody>)?<\/voice><\/speak>$/, '')
    .split(/<break time="\d+ms"\/>/)
    .map((t) => t.replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&'));

let calls: string[] = [];
let reply: (ssml: string) => Response;

beforeEach(() => {
  (globalThis as { __rooms?: Map<string, unknown> }).__rooms?.clear();
  calls = [];
  reply = (ssml) => {
    const pcm = fakeSpeech(textsOf(ssml));
    return new Response(new Blob([pcm.buffer as ArrayBuffer]), { status: 200 });
  };
  vi.stubGlobal('fetch', async (url: string, init?: RequestInit) => {
    expect(url).toBe('https://westeurope.tts.speech.microsoft.com/cognitiveservices/v1');
    const ssml = String(init?.body);
    calls.push(ssml);
    return reply(ssml);
  });
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe('qué se graba', () => {
  it('solo casos generados en español', () => {
    expect(planCase({ id: 'ascensor-7' }, 'es')).toBeNull();
    expect(planCase(genRef(5), 'en')).toBeNull();
    expect(planCase(genRef(5), 'es')).not.toBeNull();
  });

  it('cada frase del caso está en una tanda, con la voz de quien la dice, y lo primero es el parte', () => {
    for (const seed of [3, 17, 99]) {
      const ref = genRef(seed, ((seed % 4) + 1) as 1 | 2 | 3 | 4);
      const plan = planCase(ref, 'es')!;
      const c = buildCase(ref, 'es')!;
      const { lines } = caseVoiceLines(c, STRINGS.es);
      const planned = new Map(plan.groups.flatMap((g) => g.lines.map((l) => [l.key, g] as const)));
      for (const l of lines) {
        const g = planned.get(l.key);
        expect(g, l.text).toBeDefined();
        expect(g!.voice).toBe(plan.voices[l.seed]);
      }
      expect(plan.groups[0].part).toBe('brief');
      expect(plan.groups[0].voice).toBe(ES_NARRATOR);
      for (const g of plan.groups) {
        expect(g.lines.length).toBeLessThanOrEqual(30);
        expect(g.billable).toBe(billableChars(g.ssml));
      }
      // Unas 7–12 peticiones por caso: caben de sobra en las 20 por minuto del plan gratuito.
      expect(plan.groups.length).toBeLessThanOrEqual(14);
    }
  });

  it('cada sospechoso tiene una voz de su sexo, distinta de las demás y del narrador', () => {
    const ref = genRef(42, 4);
    const c = buildCase(ref, 'es')!;
    const { voices } = planCase(ref, 'es')!;
    const used = c.suspects.map((p) => voices[p.name]);
    expect(new Set(used).size).toBe(used.length);
    for (const p of c.suspects) {
      expect(voices[p.name]).not.toBe(ES_NARRATOR);
      if (p.gender) expect(ES_VOICES[p.gender]).toContain(voices[p.name]);
    }
    expect(voices[NARRATOR_SEED]).toBe(ES_NARRATOR);
    // Igual en todos los móviles: depende solo del caso.
    expect(planCase(ref, 'es')!.voices).toEqual(voices);
  });

  it('el SSML escapa el texto y Azure cobra todo menos <speak> y <voice>', () => {
    const ssml = buildSsml('es-ES-ElviraNeural', ['«A & B» <x>', 'Dos.'], 'rate="-10%"');
    expect(ssml).toContain('«A &amp; B» &lt;x&gt;');
    expect(billableChars(ssml)).toBe('<prosody rate="-10%">«A &amp; B» &lt;x&gt;<break time="1500ms"/>Dos.</prosody>'.length);
  });

  it('a Azure le llegan las horas en palabras (de 24, como en los escritos) y sin «/a»', () => {
    expect(sayEs('Interrogador/a. Hablas con los sospechosos.')).toBe('Interrogador. Hablas con los sospechosos.');
    expect(sayEs('Inspector(a) de guardia')).toBe('Inspector de guardia');
    expect(sayEs('entre las 15:10 y las 20:10')).toBe('entre las quince diez y las veinte diez');
    expect(sayEs('a las 21:05, a las 1:00 y a las 00:45')).toBe('a las veintiuna y cinco, a las una en punto y a las cero cuarenta y cinco');
    expect(sayEs('de 17:30–18:15, talla 40–42')).toBe('de diecisiete treinta a dieciocho quince, talla 40 a 42');
    expect(sayEs('y/o 3/4 de 1,5 cm')).toBe('y/o 3/4 de 1,5 cm');
    expect(sayEs('Distancia de disparo: ≈ 45 cm.')).toBe('Distancia de disparo: unos 45 cm.');
    expect(buildSsml('es-ES-AlvaroNeural', ['Hora: 17:25.'])).toContain('Hora: diecisiete veinticinco.');
  });
});

describe('cortar el audio', () => {
  it('encuentra cada frase aunque haya comas y puntos dentro', () => {
    const texts = ['Señor inspector, yo no estaba allí. Se lo juro.', 'Sí.', 'Aquella noche, a las nueve y cuarto, cerré la tienda y me fui a casa.'];
    const spans = splitPcm(fakeSpeech(texts), texts)!;
    expect(spans).toHaveLength(3);
    const secs = spans.map(([a, b]) => (b - a) / SR);
    expect(secs[1]).toBeLessThan(secs[0]);
    expect(secs[2]).toBeGreaterThan(secs[0]);
  });

  it('si los separadores no se oyen, no corta (mejor la voz del aparato que una frase equivocada)', () => {
    const texts = ['Una frase bastante larga, con su coma.', 'Otra frase distinta.', 'Y la tercera.'];
    expect(splitPcm(fakeSpeech(texts, 300), texts)).toBeNull();
  });

  it('el MP3 empieza por una cabecera de trama', () => {
    const mp3 = encodeMp3(fakeSpeech(['Hola.']));
    expect(mp3.length).toBeGreaterThan(200);
    expect(mp3[0]).toBe(0xff);
    expect(mp3[1] & 0xe0).toBe(0xe0);
  });
});

describe('grabar un caso', { timeout: 120_000 }, () => {
  it('graba por tandas, en orden, hasta tenerlo todo; luego no vuelve a pedir nada', async () => {
    const store = getStore();
    const ref = genRef(7, 2);
    const plan = planCase(ref, 'es')!;
    const first = await caseVoices(store, CFG, ref, 'es');
    expect(first.state).toBe('working');
    expect(first.packs[0].id).toBe(plan.groups[0].id);
    let st = first;
    for (let i = 0; i < 20 && st.state === 'working'; i++) st = await caseVoices(store, CFG, ref, 'es');
    expect(st.state).toBe('ready');
    expect(st.left).toBe(0);
    expect(calls.length).toBe(plan.groups.length);
    const keys = new Set(st.packs.flatMap((p) => Object.keys(p.l)));
    for (const g of plan.groups) for (const l of g.lines) expect(keys.has(l.key)).toBe(true);
    // Ya está todo: otra llamada no pide nada a Azure.
    await caseVoices(store, CFG, ref, 'es');
    expect(calls.length).toBe(plan.groups.length);
    // Cuenta lo que Azure cobra.
    const used = Number(await store.get(`tts:chars:${new Date().toISOString().slice(0, 7)}`));
    expect(used).toBe(plan.groups.reduce((t, g) => t + g.billable, 0));
  });

  it('las frases comunes se comparten entre casos (se graban una vez)', async () => {
    const store = getStore();
    const a = planCase(genRef(1), 'es')!;
    const b = planCase(genRef(2), 'es')!;
    const shared = a.groups.filter((g) => b.groups.some((h) => h.id === g.id));
    expect(shared.length).toBeGreaterThan(0);
    for (let i = 0; i < 20 && (await caseVoices(store, CFG, genRef(1), 'es')).state === 'working'; i++);
    const before = calls.length;
    for (let i = 0; i < 20 && (await caseVoices(store, CFG, genRef(2), 'es')).state === 'working'; i++);
    expect(calls.length - before).toBe(b.groups.length - shared.length);
  });

  it('se para antes de pasarse de la cuota del mes', async () => {
    const store = getStore();
    const st = await caseVoices(store, { ...CFG, cap: 100 }, genRef(9), 'es');
    expect(st.state).toBe('quota');
    expect(calls).toHaveLength(0);
  });

  it('respeta las peticiones por minuto: lo que no cabe se queda para luego', async () => {
    const store = getStore();
    const st = await caseVoices(store, { ...CFG, perMin: 1 }, genRef(11), 'es');
    expect(calls).toHaveLength(1);
    expect(st.state).toBe('working');
    expect(st.left).toBeGreaterThan(0);
  });

  it('una clave mala apaga las voces (y habla el aparato)', async () => {
    reply = () => new Response('no', { status: 401 });
    const st = await caseVoices(getStore(), CFG, genRef(13), 'es');
    expect(st.state).toBe('off');
  });

  it('una tanda que no se puede cortar no se repite en bucle', async () => {
    const store = getStore();
    reply = (ssml) => new Response(new Blob([fakeSpeech(textsOf(ssml), 200).buffer as ArrayBuffer]));
    const ref = genRef(15);
    let st = await caseVoices(store, CFG, ref, 'es');
    for (let i = 0; i < 20 && st.state === 'working'; i++) st = await caseVoices(store, CFG, ref, 'es');
    const n = calls.length;
    await caseVoices(store, CFG, ref, 'es');
    expect(calls.length).toBe(n);
    expect(st.state).toBe('ready');
  });
});

describe('/api/voice', { timeout: 60_000 }, () => {
  const post = (body: unknown) => handleVoice(new Request('http://x/api/voice', { method: 'POST', body: JSON.stringify(body) }));

  it('sin clave, apagado', async () => {
    const r = await (await post({ ref: genRef(3), lang: 'es' })).json();
    expect(r).toMatchObject({ ok: true, state: 'off', packs: [] });
    expect(calls).toHaveLength(0);
  });

  it('con clave: graba, sirve el MP3 de cada tanda y no acepta casos inventados', async () => {
    vi.stubEnv('AZURE_SPEECH_KEY', 'secreto');
    vi.stubEnv('AZURE_SPEECH_REGION', 'westeurope');
    expect(ttsConfig()).toMatchObject({ region: 'westeurope', cap: 480_000, perMin: 18 });
    const r = await (await post({ ref: genRef(3), lang: 'es' })).json();
    expect(r.state).toBe('working');
    const p = r.packs[0];
    const audio = await handleVoice(new Request(`http://x${p.pack}`));
    expect(audio.headers.get('content-type')).toBe('audio/mpeg');
    expect(audio.headers.get('cache-control')).toContain('immutable');
    const bytes = new Uint8Array(await audio.arrayBuffer());
    expect(bytes.length).toBe(p.bytes);
    for (const [off, len] of Object.values(p.l) as [number, number][]) {
      expect(off + len).toBeLessThanOrEqual(bytes.length);
      expect(bytes[off]).toBe(0xff);
    }
    // Un caso escrito, un idioma sin voces de Azure o una referencia inventada: nada que grabar.
    expect((await (await post({ ref: { id: 'ascensor-7' }, lang: 'es' })).json()).state).toBe('off');
    expect((await (await post({ ref: genRef(3), lang: 'de' })).json()).state).toBe('off');
    expect((await post({ ref: { id: 'x', gen: { seed: 'a' } }, lang: 'es' })).status).toBe(400);
    expect((await handleVoice(new Request('http://x/api/voice?pack=../../etc'))).status).toBe(400);
    const q = await (await handleVoice(new Request('http://x/api/voice?quota'))).json();
    expect(q.on).toBe(true);
    expect(q.used).toBeGreaterThan(0);
  });
  it('muestras para elegir voz: solo voces de España de la lista y un texto fijo, grabadas una vez', async () => {
    vi.stubEnv('AZURE_SPEECH_KEY', 'secreto');
    vi.stubEnv('AZURE_SPEECH_REGION', 'westeurope');
    const r = await (await post({ sample: 'es-ES-TristanMultilingualNeural' })).json();
    expect(r).toMatchObject({ ok: true, state: 'ready' });
    expect(calls).toHaveLength(1);
    expect(calls[0]).toContain('<voice name="es-ES-TristanMultilingualNeural">');
    expect(textsOf(calls[0])).toEqual([sayEs(SAMPLE_TEXT)]);
    const audio = new Uint8Array(await (await handleVoice(new Request(`http://x${r.pack}`))).arrayBuffer());
    expect(audio[0]).toBe(0xff);
    // Otra vez la misma: ya está guardada. A 64 kbps es otra grabación, más grande.
    expect((await (await post({ sample: 'es-ES-TristanMultilingualNeural' })).json()).pack).toBe(r.pack);
    expect(calls).toHaveLength(1);
    const hq = await (await post({ sample: 'es-ES-TristanMultilingualNeural', kbps: 64 })).json();
    const audio64 = new Uint8Array(await (await handleVoice(new Request(`http://x${hq.pack}`))).arrayBuffer());
    expect(audio64.length).toBeGreaterThan(audio.length * 1.4);
    // Voces de fuera de la lista, textos o calidades inventadas: nada.
    expect((await post({ sample: 'en-US-AvaNeural' })).status).toBe(400);
    expect((await post({ sample: 'es-ES-Ximena:DragonHDLatestNeural' })).status).toBe(400);
    expect((await post({ sample: 'es-ES-AlvaroNeural', kbps: 320 })).status).toBe(400);
    expect((await post({ sample: { text: 'hola' } })).status).toBe(400);
    expect(SAMPLE_VOICES).toHaveLength(ES_VOICES.f.length + ES_VOICES.m.length + 4);
  });
});
