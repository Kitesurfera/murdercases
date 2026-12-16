// Fase 40: pruebas con el Azure de verdad (necesita AZURE_SPEECH_KEY y AZURE_SPEECH_REGION).
//
//   node tools/voices/azure.mjs voices              → las voces de España que ofrece Azure (y si falta alguna de las nuestras)
//   node tools/voices/azure.mjs samples [carpeta]   → el mismo parte leído por cada voz, para elegir narrador
//   node tools/voices/azure.mjs case [nivel] [carpeta] → graba un caso generado entero como en producción (tandas,
//        cortes, MP3), mide cuánto tarda y lo deja listo para Whisper:
//        python tools/voices/check.py es --root=<carpeta>
//   node tools/voices/azure.mjs prod [nivel] [carpeta] [web] → lo mismo, pero lo graba la web desplegada
//        (por defecto https://murdercases.vercel.app) por /api/voice, como un móvil en partida: no necesita la clave
//   node tools/voices/azure.mjs prod-samples [carpeta] [web] → el parte de muestra con cada voz de España, grabado por la
//        web desplegada (unos 300 caracteres por voz, una sola vez); Álvaro y Tristán también a 64 kbps
//
// Respeta las 20 peticiones por minuto del plan gratuito y cuenta los caracteres que gasta.
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = join(HERE, '..', '..');
const [cmd = 'voices', ...rest] = process.argv.slice(2);
const KEY = process.env.AZURE_SPEECH_KEY;
const REGION = process.env.AZURE_SPEECH_REGION ?? 'swedencentral';
if (!KEY && !cmd.startsWith('prod')) {
  console.error('Falta AZURE_SPEECH_KEY (y AZURE_SPEECH_REGION, por defecto swedencentral).');
  process.exit(1);
}
const HOST = `https://${REGION}.tts.speech.microsoft.com`;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

process.chdir(ROOT);
const vite = await createServer({ root: ROOT, server: { middlewareMode: true, hmr: false }, logLevel: 'silent', appType: 'custom' });
try {
  const load = (p) => vite.ssrLoadModule(p);
  const tts = await load('/server/tts.ts');
  const { buildCase } = await load('/src/game/catalog.ts');
  const { pickParams } = await load('/src/game/gen/index.ts');
  const { STRINGS } = await load('/src/i18n/strings.ts');
  const { caseVoiceLines } = await load('/src/lib/voiceLines.ts');
  const genRef = (difficulty) => {
    const gen = pickParams(difficulty, 45, new Set(), Math.random);
    return { id: `gen-${gen.seed}`, gen };
  };

  if (cmd === 'voices') {
    const res = await fetch(`${HOST}/cognitiveservices/voices/list`, { headers: { 'Ocp-Apim-Subscription-Key': KEY } });
    if (!res.ok) throw new Error(`Azure: ${res.status} ${await res.text()}`);
    const es = (await res.json()).filter((v) => v.Locale === 'es-ES');
    for (const v of es) console.log(`${v.ShortName.padEnd(40)} ${v.Gender.padEnd(7)} ${v.VoiceType ?? ''} ${(v.StyleList ?? []).join(',')}`);
    const have = new Set(es.map((v) => v.ShortName));
    const missing = [...tts.ES_VOICES.f, ...tts.ES_VOICES.m].filter((v) => !have.has(v));
    console.log(missing.length ? `\nFaltan en Azure: ${missing.join(', ')}` : `\nEstán todas las nuestras (${tts.ES_VOICES.f.length + tts.ES_VOICES.m.length}).`);
  } else if (cmd === 'samples') {
    const out = rest[0] ?? join(HERE, '.work', 'azure-samples');
    mkdirSync(out, { recursive: true });
    const c = buildCase(genRef(3), 'es');
    const text = [`${c.title}.`, `${c.place}.`, ...c.intro.slice(0, 2)];
    let chars = 0;
    for (const voice of [...tts.ES_VOICES.m, ...tts.ES_VOICES.f]) {
      const ssml = tts.buildSsml(voice, text);
      chars += tts.billableChars(ssml);
      const res = await fetch(`${HOST}/cognitiveservices/v1`, {
        method: 'POST',
        headers: { 'Ocp-Apim-Subscription-Key': KEY, 'Content-Type': 'application/ssml+xml', 'X-Microsoft-OutputFormat': 'audio-24khz-48kbitrate-mono-mp3', 'User-Agent': 'murdercase' },
        body: ssml,
      });
      if (!res.ok) {
        console.log(`${voice}: ${res.status}`);
      } else {
        const f = join(out, `narrador-${voice.replace(/^es-ES-|Neural$/g, '')}.mp3`);
        writeFileSync(f, Buffer.from(await res.arrayBuffer()));
        console.log(`${voice} → ${f}`);
      }
      await sleep(3500);
    }
    writeFileSync(join(out, 'texto.txt'), text.join('\n') + '\n');
    console.log(`${chars} caracteres gastados`);
  } else if (cmd === 'case') {
    const difficulty = Number(rest[0] ?? 3);
    const out = rest[1] ?? join(HERE, '.work', 'azure-case');
    mkdirSync(out, { recursive: true });
    const { getStore } = await load('/server/store.ts');
    const store = getStore();
    const cfg = { ...tts.ttsConfig({ AZURE_SPEECH_KEY: KEY, AZURE_SPEECH_REGION: REGION, AZURE_TTS_URL: process.env.AZURE_TTS_URL }), perMin: 18 };
    const ref = genRef(difficulty);
    const plan = tts.planCase(ref, 'es', cfg.narrator);
    const chars = plan.groups.reduce((t, g) => t + g.billable, 0);
    console.log(`${ref.id}: ${plan.groups.length} tandas, ${plan.groups.reduce((t, g) => t + g.lines.length, 0)} frases, ${chars} caracteres`);
    const t0 = Date.now();
    let st;
    for (let i = 0; i < 60; i++) {
      st = await tts.caseVoices(store, cfg, ref, 'es');
      console.log(`  ${((Date.now() - t0) / 1000).toFixed(1)} s: ${st.packs.length}/${plan.groups.length} tandas (${st.state})`);
      if (st.state !== 'working') break;
      if (st.packs.length < plan.groups.length) await sleep(500);
    }
    const failed = plan.groups.filter((g) => !st.packs.some((p) => p.id === g.id));
    if (failed.length) console.log(`  sin cortar o sin grabar: ${failed.map((g) => `${g.voice}/${g.part} (${g.lines.length} frases)`).join(', ')}`);
    // Un solo paquete con todo, como los de los casos escritos, para check.py.
    const blobs = [];
    const l = {};
    let off = 0;
    for (const p of st.packs) {
      const data = await tts.packAudio(store, p.id);
      blobs.push(data);
      for (const [k, [o, n]] of Object.entries(p.l)) l[k] = [off + o, n];
      off += data.length;
    }
    writeFileSync(join(out, `${ref.id}.mp3`), Buffer.concat(blobs));
    writeFileSync(join(out, `${ref.id}.json`), JSON.stringify({ v: 1, pack: `${ref.id}.mp3`, bytes: off, voices: plan.voices, l }));
    const c = buildCase(ref, 'es');
    const lines = plan.groups.flatMap((g) => g.lines);
    writeFileSync(join(out, 'lines.json'), JSON.stringify({ lang: 'es', common: [], cases: [{ id: ref.id, title: c.title, lines, cast: caseVoiceLines(c, STRINGS.es).cast }] }, null, 1));
    console.log(`Listo en ${((Date.now() - t0) / 1000).toFixed(1)} s → ${out}\nWhisper: python tools/voices/check.py es --root=${out}`);
  } else if (cmd === 'prod') {
    const difficulty = Number(rest[0] ?? 3);
    const out = rest[1] ?? join(HERE, '.work', 'azure-prod');
    const web = (rest[2] ?? 'https://murdercases.vercel.app').replace(/\/$/, '');
    mkdirSync(out, { recursive: true });
    const ref = genRef(difficulty);
    const plan = tts.planCase(ref, 'es', tts.ES_NARRATOR);
    console.log(`${ref.id}: ${plan.groups.length} tandas, ${plan.groups.reduce((t, g) => t + g.lines.length, 0)} frases, ${plan.groups.reduce((t, g) => t + g.billable, 0)} caracteres → ${web}`);
    const t0 = Date.now();
    let st;
    for (let i = 0; i < 120; i++) {
      const res = await fetch(`${web}/api/voice`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ref, lang: 'es' }) });
      st = await res.json();
      console.log(`  ${((Date.now() - t0) / 1000).toFixed(1)} s: ${st.packs?.length ?? 0} tandas listas, faltan ${st.left ?? '?'} (${st.state ?? res.status})`);
      if (!res.ok || st.state !== 'working') break;
      await sleep(1200);
    }
    if (st.state !== 'ready') console.log(`  ¡Ojo! termina en «${st.state}»`);
    const blobs = [];
    const l = {};
    let off = 0;
    for (const p of st.packs ?? []) {
      const data = Buffer.from(await (await fetch(new URL(p.pack, web))).arrayBuffer());
      if (data.length !== p.bytes) console.log(`  ${p.id}: ${data.length} bytes, esperaba ${p.bytes}`);
      blobs.push(data);
      for (const [k, [o, n]] of Object.entries(p.l)) l[k] = [off + o, n];
      off += data.length;
    }
    writeFileSync(join(out, `${ref.id}.mp3`), Buffer.concat(blobs));
    writeFileSync(join(out, `${ref.id}.json`), JSON.stringify({ v: 1, pack: `${ref.id}.mp3`, bytes: off, voices: st.voices ?? plan.voices, l }));
    const c = buildCase(ref, 'es');
    const lines = plan.groups.flatMap((g) => g.lines);
    writeFileSync(join(out, 'lines.json'), JSON.stringify({ lang: 'es', common: [], cases: [{ id: ref.id, title: c.title, lines, cast: caseVoiceLines(c, STRINGS.es).cast }] }, null, 1));
    writeFileSync(join(out, 'ref.json'), JSON.stringify(ref));
    console.log(`Listo en ${((Date.now() - t0) / 1000).toFixed(1)} s, ${(off / 1e6).toFixed(2)} MB → ${out}\nWhisper: python tools/voices/check.py es --root=${out}`);
  } else if (cmd === 'prod-samples') {
    const out = rest[0] ?? join(HERE, '.work', 'azure-prod-samples');
    const web = (rest[1] ?? 'https://murdercases.vercel.app').replace(/\/$/, '');
    mkdirSync(out, { recursive: true });
    const jobs = [...tts.SAMPLE_VOICES.map((v) => [v, 40]), ['es-ES-AlvaroNeural', 64], ['es-ES-TristanMultilingualNeural', 64]];
    for (const [voice, kbps] of jobs) {
      let st;
      for (let i = 0; i < 40; i++) {
        const res = await fetch(`${web}/api/voice`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ sample: voice, kbps }) });
        st = await res.json();
        if (!res.ok || st.state !== 'working') break;
        await sleep(3500);
      }
      const name = voice.replace(/^es-ES-|Neural$/g, '');
      if (st.state !== 'ready') {
        console.log(`${name} (${kbps} kbps): ${st.state ?? st.error}`);
        continue;
      }
      const f = join(out, `${name}-${kbps}.mp3`);
      writeFileSync(f, Buffer.from(await (await fetch(new URL(st.pack, web))).arrayBuffer()));
      console.log(`${name} (${kbps} kbps) → ${f}`);
    }
    writeFileSync(join(out, 'texto.txt'), tts.SAMPLE_TEXT + '\n');
  } else {
    console.error(`No sé hacer «${cmd}».`);
    process.exitCode = 1;
  }
} finally {
  await vite.close();
}
