// Voces grabadas (fase 39): en un caso escrito, el narrador y cada sospechoso suenan con su grabación (Web Audio)
// y no con la voz del aparato; sin «Voces realistas», vuelve la voz del aparato. Lo que no está grabado (casos
// generados) lo dice el aparato.
// Uso: arranca `npm run dev` y luego `npm run e2e:voices` (BASE_URL para probar otro servidor).
import { createRequire } from 'node:module';
import { createServer } from 'vite';

const { chromium } = createRequire(import.meta.url)('playwright');
const BASE = process.env.BASE_URL ?? 'http://127.0.0.1:5173';
const post = async (body) => {
  const r = await (await fetch(`${BASE}/api/game`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })).json();
  if (r.error) throw new Error(`${body.action.type}: ${r.error}`);
  return r;
};
function assert(c, m) {
  if (!c) throw new Error(`ASSERT: ${m}`);
}

const vite = await createServer({ server: { middlewareMode: true, hmr: false }, appType: 'custom', logLevel: 'silent' });
const { buildCase } = await vite.ssrLoadModule('/src/game/catalog.ts');
const { STRINGS } = await vite.ssrLoadModule('/src/i18n/strings.ts');
const { voiceKey } = await vite.ssrLoadModule('/src/lib/voiceKey.ts');
await vite.close();
const S = STRINGS.es;
// El tutorial y un caso escrito (Fase 39C: todos los casos y campañas en español están grabados).
const interviewOf = (id) => {
  const c = buildCase({ id }, 'es');
  const iv = c.tasks.find((t) => t.kind === 'interview');
  return { id, iv, suspect: c.suspects.find((p) => p.id === iv.suspectId), q: iv.questions.find((x) => !x.after) };
};
const { iv, suspect, q } = interviewOf('ascensor-7');
const written = interviewOf('punta-negra');

// Voz del aparato simulada: apunta lo que dice en window.__spoken.
const fakeSpeech = () => {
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

const A = `voz-${Date.now().toString(36)}`;
const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
try {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, locale: 'es-ES' });
  await ctx.addInitScript((id) => {
    localStorage.setItem('murdercase:session', '{"guest":true}');
    if (!localStorage.getItem('murdercase:v1'))
      localStorage.setItem('murdercase:v1', JSON.stringify({ profile: { guide: 'off', playerId: id, name: 'Ana', lang: 'es', vibrate: false, sound: true }, badges: [], assigned: [] }));
  }, A);
  await ctx.addInitScript(fakeSpeech);
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  const packs = [];
  page.on('response', (r) => r.url().includes('/voice/') && packs.push(`${r.status()} ${new URL(r.url()).pathname}`));
  const said = () => page.evaluate(() => window.__voice.log.map((x) => ({ ...x })));
  const waitSaid = (via, text) =>
    page
      .waitForFunction(([via, text]) => window.__voice.log.some((x) => x.via === via && x.text === text), [via, text], { timeout: 12_000 })
      .catch(async () => {
        throw new Error(`ASSERT: se esperaba «${text}» por ${via}; ha sonado ${JSON.stringify(await said())}`);
      });

  // 1. Ajustes: «Voces realistas» y la prueba de voz con la grabación del narrador.
  await page.goto(BASE);
  const common = page.waitForResponse((r) => r.url().includes('/voice/es/_common.') && r.url().endsWith('.mp3'));
  await page.getByRole('button', { name: /Ajustes/ }).click();
  await page.getByRole('heading', { name: S.settings.realVoice }).waitFor();
  assert((await page.locator('[data-act="real-voice-on"]').getAttribute('class')).includes('active'), 'vienen activadas');
  await common;
  await page.locator('[data-act="test-voice"]').click();
  await waitSaid('clip', S.settings.voiceSample);
  assert(!(await page.evaluate(() => window.__spoken)).includes(S.settings.voiceSample), 'la prueba no la dice el aparato');
  // Sin voces realistas, la voz del aparato.
  await page.locator('[data-act="real-voice-off"]').click();
  await page.locator('[data-act="test-voice"]').click();
  await waitSaid('tts', S.settings.voiceSample);
  assert((await page.evaluate(() => window.__spoken)).includes(S.settings.voiceSample), 'sin voces realistas, habla el aparato');
  await page.locator('[data-act="real-voice-on"]').click();
  console.log('✓ Ajustes: voces realistas y prueba de voz grabada');

  // 2. Partida del tutorial: al entrar se descarga el paquete del caso; el sospechoso contesta con su grabación.
  const code = (await post({ playerId: A, action: { type: 'create', caseRef: { id: 'ascensor-7' }, name: 'Ana' } })).state.code;
  await post({ code, playerId: `${A}-b`, action: { type: 'join', name: 'Bea' } });
  for (const r of ['inspector', 'forensic', 'interrogator']) await post({ code, playerId: A, action: { type: 'role', role: r, take: true } });
  for (const r of ['csi', 'analyst', 'archivist']) await post({ code, playerId: `${A}-b`, action: { type: 'role', role: r, take: true } });
  await post({ code, playerId: A, action: { type: 'start' } });
  const pack = page.waitForResponse((r) => /\/voice\/es\/ascensor-7\.[0-9a-f]+\.mp3$/.test(r.url()) && r.status() === 200);
  await page.goto(`${BASE}/room/${code}`);
  await page.locator('.play-head').waitFor();
  await pack;
  await page.locator('[data-act="briefing-ok"]').click({ timeout: 4000 }).catch(() => {});
  await page.locator('.role-chips .chip', { hasText: S.roles.interrogator }).click();
  await page.locator(`.task-card[data-task="${iv.id}"]`).click();
  await page.locator(`[data-q="${q.id}"]`).click();
  await waitSaid('clip', q.reply);
  const hit = (await said()).find((x) => x.text === q.reply);
  assert(hit.key === voiceKey(suspect.name, q.reply), 'la grabación es la de ese sospechoso y esa frase');
  // Fase 39B: suena en la sala de interrogatorios, con los nervios del medidor.
  const shown = Number(await page.locator('.nerves-bar i').first().evaluate((el) => parseFloat(el.style.width)));
  assert(hit.fx?.space === 'room' && hit.fx.nerves === shown, `sala y nervios (${shown}): ${JSON.stringify(hit.fx)}`);
  assert(!(await page.evaluate(() => window.__spoken)).includes(q.reply), 'la respuesta no la dice el aparato');
  console.log(`✓ Interrogatorio: ${suspect.name} contesta con su voz grabada`);

  // 2b. Un caso escrito: también se descarga su paquete y el sospechoso contesta con su voz.
  {
    const { id, iv, suspect, q } = written;
    const code = (await post({ playerId: A, action: { type: 'create', caseRef: { id }, name: 'Ana' } })).state.code;
    await post({ code, playerId: `${A}-b`, action: { type: 'join', name: 'Bea' } });
    for (const r of ['inspector', 'forensic', 'interrogator']) await post({ code, playerId: A, action: { type: 'role', role: r, take: true } });
    for (const r of ['csi', 'analyst', 'archivist']) await post({ code, playerId: `${A}-b`, action: { type: 'role', role: r, take: true } });
    await post({ code, playerId: A, action: { type: 'start' } });
    const pack = page.waitForResponse((r) => new RegExp(`/voice/es/${id}\\.[0-9a-f]+\\.mp3$`).test(r.url()) && r.status() === 200);
    await page.goto(`${BASE}/room/${code}`);
    await page.locator('.play-head').waitFor();
    await pack;
    await page.locator('[data-act="briefing-ok"]').click({ timeout: 4000 }).catch(() => {});
    await page.locator('.role-chips .chip', { hasText: S.roles.interrogator }).click();
    await page.locator(`.task-card[data-task="${iv.id}"]`).click();
    await page.locator(`[data-q="${q.id}"]`).click();
    await waitSaid('clip', q.reply);
    const hit = (await said()).find((x) => x.text === q.reply);
    assert(hit.key === voiceKey(suspect.name, q.reply), `${id}: la grabación es la de ${suspect.name}`);
    console.log(`✓ Caso escrito (${id}): ${suspect.name} contesta con su voz grabada`);
  }

  // 3. Lo que no está grabado lo dice el aparato (aquí, una frase cualquiera con la voz del sospechoso).
  await page.evaluate(async ([seed, gender]) => {
    const { speak } = await import('/src/lib/voice.ts');
    speak('Esta frase no está grabada.', 'es', { seed, gender }, { interrupt: true, force: true });
  }, [suspect.name, suspect.gender]).catch(() => {});
  if (BASE.includes('127.0.0.1') || BASE.includes('localhost')) {
    await waitSaid('tts', 'Esta frase no está grabada.');
    console.log('✓ Sin grabación: la voz del aparato');
    // Una réplica con acotación: el sospechoso dice lo suyo y el narrador cuenta el gesto.
    await page.evaluate(async ([seed, gender]) => {
      const { speak } = await import('/src/lib/voice.ts');
      speak('«No he salido de aquí en toda la noche.» Se mira las manos.', 'es', { seed, gender }, { interrupt: true, force: true, space: 'room', nerves: 80 });
    }, [suspect.name, suspect.gender]);
    await waitSaid('tts', 'Se mira las manos.');
    const log = await said();
    const own = log.find((x) => x.text === '«No he salido de aquí en toda la noche.»');
    const aside = log.find((x) => x.text === 'Se mira las manos.');
    assert(own?.seed === suspect.name && own.fx?.space === 'room' && own.fx.nerves === 80, `lo dice el sospechoso, en la sala: ${JSON.stringify(own)}`);
    assert(aside?.seed === 'narrador' && aside.fx?.aside && !aside.fx.space, `la acotación la dice el narrador: ${JSON.stringify(aside)}`);
    console.log('✓ Acotación: la cuenta el narrador');
  }

  assert(packs.every((p) => p.startsWith('200')), `paquetes servidos: ${packs.join(', ')}`);
  assert(!errors.length, `sin errores en la página: ${errors.join(' | ')}`);
  console.log('Voces OK');
} finally {
  await browser.close();
}
