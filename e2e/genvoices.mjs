// Fase 40: voces de Azure en un caso generado, de principio a fin, con un Azure de mentira.
// Arranca su propio servidor de desarrollo (con la «clave» puesta) y un servidor que hace de Azure: devuelve «voz»
// sintética (tonos con pausas) para cada frase del SSML. Comprueba que:
// - al entrar en la sala del caso generado, el móvil pide las voces a /api/voice y descarga las tandas;
// - el sospechoso contesta en el interrogatorio con su voz grabada (Web Audio), no con la del aparato;
// - Azure solo recibe frases de ese caso, y un segundo móvil en la misma sala no hace que se graben otra vez;
// - Ajustes dice cuántos casos quedan este mes.
// Uso: npm run e2e:genvoices   (no necesita `npm run dev`: usa los puertos 5174 y 5199)
import { createServer as httpServer } from 'node:http';
import { createRequire } from 'node:module';
import { createServer } from 'vite';

const { chromium } = createRequire(import.meta.url)('playwright');
const PORT = 5174;
const AZURE_PORT = 5199;
const BASE = `http://127.0.0.1:${PORT}`;
function assert(c, m) {
  if (!c) throw new Error(`ASSERT: ${m}`);
}

// ── El Azure de mentira ───────────────────────────────────────────────────────────────────────────────────────
const SR = 24000;
const azureCalls = [];
function fakeSpeech(texts) {
  const out = [];
  const silence = (ms) => {
    for (let i = 0; i < (SR * ms) / 1000; i++) out.push(0);
  };
  silence(120);
  texts.forEach((t, k) => {
    if (k) silence(1650);
    const words = t.split(/(?<=[,.;:!?])\s+/);
    words.forEach((w, j) => {
      if (j) silence(/[.!?]$/.test(words[j - 1]) ? 550 : 280);
      const n = Math.round((SR * Math.max(w.length, 4)) / 14);
      for (let i = 0; i < n; i++) out.push(Math.round(6000 * Math.sin((2 * Math.PI * 180 * i) / SR)));
    });
  });
  silence(200);
  return Buffer.from(Int16Array.from(out).buffer);
}
const unxml = (t) => t.replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
const azure = httpServer((req, res) => {
  const chunks = [];
  req.on('data', (c) => chunks.push(c));
  req.on('end', () => {
    const ssml = Buffer.concat(chunks).toString('utf8');
    if (req.headers['ocp-apim-subscription-key'] !== 'clave-de-prueba') return res.writeHead(401).end();
    const voice = /<voice name="([^"]+)">/.exec(ssml)?.[1];
    const texts = ssml
      .replace(/^.*?<voice[^>]*>(?:<prosody[^>]*>)?/, '')
      .replace(/(?:<\/prosody>)?<\/voice><\/speak>$/, '')
      .split(/<break time="\d+ms"\/>/)
      .map(unxml);
    azureCalls.push({ voice, texts });
    // Como el de verdad, tarda un poco.
    setTimeout(() => res.writeHead(200, { 'Content-Type': 'audio/x-pcm' }).end(fakeSpeech(texts)), 300);
  });
});
await new Promise((r) => azure.listen(AZURE_PORT, '127.0.0.1', r));

Object.assign(process.env, {
  AZURE_SPEECH_KEY: 'clave-de-prueba',
  AZURE_SPEECH_REGION: 'westeurope',
  AZURE_TTS_URL: `http://127.0.0.1:${AZURE_PORT}/tts`,
});
const vite = await createServer({ server: { port: PORT, host: '127.0.0.1', strictPort: true, hmr: false }, logLevel: 'error' });
await vite.listen();

const post = async (body) => {
  const r = await (await fetch(`${BASE}/api/game`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })).json();
  if (r.error) throw new Error(`${body.action.type}: ${r.error}`);
  return r;
};

const fakeDeviceVoice = () => {
  window.__spoken = [];
  window.SpeechSynthesisUtterance = class {
    constructor(text) {
      Object.assign(this, { text, volume: 1, pitch: 1, rate: 1, voice: null, lang: '' });
    }
  };
  const synth = {
    paused: false,
    getVoices: () => [{ name: 'Mónica', lang: 'es-ES', localService: true, default: true, voiceURI: 'monica' }],
    speak(u) {
      if (u.volume > 0 && u.text.trim()) window.__spoken.push(u.text);
      setTimeout(() => u.onend?.(), 10);
    },
    cancel() {},
    pause() {},
    resume() {},
    addEventListener() {},
  };
  Object.defineProperty(window, 'speechSynthesis', { value: synth, configurable: true });
};

const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
try {
  const { buildCase } = await vite.ssrLoadModule('/src/game/catalog.ts');
  const { pickParams } = await vite.ssrLoadModule('/src/game/gen/index.ts');
  const { STRINGS } = await vite.ssrLoadModule('/src/i18n/strings.ts');
  const { voiceKey } = await vite.ssrLoadModule('/src/lib/voiceKey.ts');
  const { caseVoiceLines, commonVoiceLines } = await vite.ssrLoadModule('/src/lib/voiceLines.ts');
  const { planCase, sayEs } = await vite.ssrLoadModule('/server/tts.ts');
  const S = STRINGS.es;
  const gen = pickParams(1, 20, new Set(), Math.random);
  const ref = { id: `gen-${gen.seed}`, gen };
  const c = buildCase(ref, 'es');
  const iv = c.tasks.find((t) => t.kind === 'interview');
  const suspect = c.suspects.find((p) => p.id === iv.suspectId);
  const q = iv.questions.find((x) => !x.after);
  const plan = planCase(ref, 'es');
  const allowed = new Set([...caseVoiceLines(c, S).lines, ...commonVoiceLines(S)].map((l) => sayEs(l.text)));

  const A = `gv-${Date.now().toString(36)}`;
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, locale: 'es-ES' });
  await ctx.addInitScript((id) => {
    localStorage.setItem('murdercase:session', '{"guest":true}');
    if (!localStorage.getItem('murdercase:v1'))
      localStorage.setItem('murdercase:v1', JSON.stringify({ profile: { guide: 'off', playerId: id, name: 'Ana', lang: 'es', vibrate: false, sound: true }, badges: [], assigned: [] }));
  }, A);
  await ctx.addInitScript(fakeDeviceVoice);
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  const packs = [];
  page.on('response', (r) => r.url().includes('/api/voice?pack=') && packs.push(r.status()));
  const said = () => page.evaluate(() => window.__voice.log.map((x) => ({ ...x })));

  // 1. Partida de un caso generado: el móvil pide las voces y el sospechoso contesta con la suya.
  const roles = [...new Set(c.tasks.map((t) => t.role))];
  const code = (await post({ playerId: A, action: { type: 'create', caseRef: ref, name: 'Ana' } })).state.code;
  await post({ code, playerId: `${A}-b`, action: { type: 'join', name: 'Bea' } });
  for (const [i, r] of roles.entries()) await post({ code, playerId: i % 2 && r !== iv.role ? `${A}-b` : A, action: { type: 'role', role: r, take: true } });
  await post({ code, playerId: A, action: { type: 'start' } });
  const t0 = Date.now();
  const firstPack = page.waitForResponse((r) => r.url().includes('/api/voice?pack=') && r.status() === 200, { timeout: 20_000 });
  await page.goto(`${BASE}/room/${code}`);
  await page.locator('.play-head').waitFor();
  await firstPack;
  console.log(`✓ Primera tanda descargada a los ${((Date.now() - t0) / 1000).toFixed(1)} s`);
  // Todas las tandas: el móvil sigue preguntando hasta tenerlas.
  await page.waitForFunction((n) => window.__voicePacks?.().filter((x) => x.includes('/gen:')).length >= n, plan.groups.length, { timeout: 60_000 }).catch(async () => {
    throw new Error(`ASSERT: tandas cargadas ${JSON.stringify(await page.evaluate(() => window.__voicePacks?.()))} de ${plan.groups.length}`);
  });
  console.log(`✓ Las ${plan.groups.length} tandas, listas a los ${((Date.now() - t0) / 1000).toFixed(1)} s`);
  await page.locator('[data-act="briefing-ok"]').click({ timeout: 4000 }).catch(() => {});
  await page.locator('.role-chips .chip', { hasText: S.roles[iv.role] }).click();
  await page.locator(`.task-card[data-task="${iv.id}"]`).click();
  await page.locator(`[data-q="${q.id}"]`).click();
  await page
    .waitForFunction((text) => window.__voice.log.some((x) => x.via === 'clip' && x.text === text), q.reply, { timeout: 15_000 })
    .catch(async () => {
      throw new Error(`ASSERT: «${q.reply}» no sonó grabada; ha sonado ${JSON.stringify(await said())}`);
    });
  const hit = (await said()).find((x) => x.text === q.reply);
  assert(hit.key === voiceKey(suspect.name, q.reply), 'la grabación es la de ese sospechoso y esa frase');
  assert(hit.fx?.space === 'room', 'suena en la sala de interrogatorios (Fase 39B)');
  assert(!(await page.evaluate(() => window.__spoken)).includes(q.reply), 'la respuesta no la dice el aparato');
  console.log(`✓ Interrogatorio: ${suspect.name} contesta con su voz de Azure (${plan.voices[suspect.name]})`);

  // 2. Azure solo ha recibido frases de este caso, cada voz la suya, y cada tanda una vez.
  for (const call of azureCalls) for (const t of call.texts) assert(allowed.has(t), `frase ajena al caso: «${t}»`);
  assert(azureCalls.length === plan.groups.length, `una petición por tanda: ${azureCalls.length} de ${plan.groups.length}`);
  const before = azureCalls.length;
  const page2 = await ctx.newPage();
  await page2.goto(`${BASE}/room/${code}`);
  await page2.locator('.play-head').waitFor();
  await page2.waitForFunction((n) => window.__voicePacks?.().filter((x) => x.includes('/gen:')).length >= n, plan.groups.length, { timeout: 30_000 });
  assert(azureCalls.length === before, 'otro móvil en la sala no vuelve a grabar nada');
  await page2.close();
  console.log(`✓ Azure: ${azureCalls.length} peticiones, solo con frases del caso; otro móvil no graba de nuevo`);

  // 3. Ajustes: cuánto queda este mes.
  await page.goto(BASE);
  await page.getByRole('button', { name: /Ajustes/ }).click();
  const quota = await page.locator('[data-test="gen-voice-quota"]').innerText({ timeout: 8000 });
  assert(/quedan voces grabadas para unos \d+ casos/.test(quota), `cuota en Ajustes: ${quota}`);
  console.log(`✓ Ajustes: «${quota}»`);

  assert(packs.every((s) => s === 200), `tandas servidas: ${packs.join(', ')}`);
  assert(!errors.length, `sin errores en la página: ${errors.join(' | ')}`);
  console.log('Voces de los casos generados OK');
} finally {
  await browser.close();
  await vite.close();
  azure.close();
}
