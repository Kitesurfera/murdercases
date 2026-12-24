// Sonido en «iPhone» (Chromium emulando lo que importa de iOS): sesión de audio «playback» para saltarse el
// interruptor de silencio, vibración con el interruptor HTML, ambiente del caso y recuperación cuando iOS
// deja el audio «interrupted» al volver de segundo plano.
// Uso: arranca `npm run dev` y luego `npm run e2e:audio`.
import { createRequire } from 'node:module';

const { chromium, devices } = createRequire(import.meta.url)('playwright');
const BASE = process.env.BASE_URL ?? 'http://127.0.0.1:5173';
const post = async (body) =>
  (await fetch(`${BASE}/api/game`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })).json();
function assert(c, m) {
  if (!c) throw new Error(`ASSERT: ${m}`);
}

const A = `audio-${Date.now().toString(36)}`;
const browser = await chromium.launch({ args: ['--autoplay-policy=user-gesture-required'] });
try {
  const ctx = await browser.newContext({ ...devices['iPhone 13'], locale: 'es-ES' });
  await ctx.addInitScript((id) => {
    localStorage.setItem('murdercase:session', '{"guest":true}');
    if (!localStorage.getItem('murdercase:v1'))
      localStorage.setItem('murdercase:v1', JSON.stringify({ profile: { guide: 'off', playerId: id, name: 'Ana', lang: 'es', vibrate: true, sound: true }, badges: [], assigned: [] }));
    // Lo que tiene Safari en iPhone: audioSession y nada de navigator.vibrate
    Object.defineProperty(navigator, 'audioSession', { value: { type: 'auto' }, configurable: true });
    Object.defineProperty(Navigator.prototype, 'vibrate', { value: undefined, configurable: true });
    // Contar toques hápticos (clic en un interruptor HTML) y contextos de audio creados
    window.__haptics = 0;
    const click = HTMLLabelElement.prototype.click;
    HTMLLabelElement.prototype.click = function () {
      if (this.querySelector('input[switch]')) window.__haptics++;
      return click.call(this);
    };
    window.__ctxs = [];
    const Orig = window.AudioContext;
    window.AudioContext = class extends Orig {
      constructor(...a) {
        super(...a);
        window.__ctxs.push(this);
        // iOS: a veces el contexto se queda «interrupted» y ya no vuelve
        const real = Object.getOwnPropertyDescriptor(BaseAudioContext.prototype, 'state').get;
        Object.defineProperty(this, 'state', { get: () => (this.__stuck ? 'interrupted' : real.call(this)) });
      }
    };
  }, A);
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => (errors.push(e.message), process.env.DEBUG && console.log('pageerror', e.message)));
  page.on('console', (m) => process.env.DEBUG && m.type() === 'error' && console.log('console', m.text()));

  // 1. Ajustes: en iPhone aparece la opción del interruptor de silencio; la prueba de sonido funciona
  await page.goto(BASE);
  await page.getByRole('button', { name: /Ajustes/ }).click();
  await page.getByRole('heading', { name: 'Con el iPhone en silencio' }).waitFor();
  await page.locator('[data-act="test-sound"]').click();
  await page.getByRole('status').waitFor();
  assert((await page.getByRole('status').textContent()).includes('funciona'), 'la prueba de sonido dice que funciona');
  assert((await page.evaluate(() => navigator.audioSession.type)) === 'playback', 'la sesión de audio pasa a «playback» (suena con el interruptor en silencio)');
  assert((await page.evaluate(() => window.__haptics)) >= 1, 'en iPhone vibra con el interruptor HTML');
  await page.getByRole('button', { name: /Callar/ }).click();
  assert((await page.evaluate(() => navigator.audioSession.type)) === 'auto', 'con «Callar», respeta el interruptor de silencio');
  await page.getByRole('button', { name: /Sonar igual/ }).click();

  // 2. En la sala suena el ambiente del caso (el tren nocturno: traqueteo)
  const created = await post({ playerId: A, action: { type: 'create', caseRef: { id: 'ultimo-tren' }, name: 'Ana' } });
  const code = created.state.code;
  await post({ code, playerId: `${A}-b`, action: { type: 'join', name: 'Bea' } });
  await post({ code, playerId: A, action: { type: 'start' } });
  await page.goto(`${BASE}/room/${code}`);
  await page.locator('.play-head').waitFor();
  await page.locator('[data-act="briefing-ok"]').click({ timeout: 4000 }).catch(() => {});
  await page.waitForFunction(() => window.__mcAmbient?.().playing && window.__mcAmbient().kind === 'train');
  const amb = await page.evaluate(() => window.__mcAmbient());
  assert(amb.layers > 4, `el ambiente del tren tiene varias capas (${amb.layers})`);
  assert(await page.evaluate(() => window.__ctxs.at(-1).state === 'running'), 'el audio está en marcha tras tocar la pantalla');

  // 3. iOS deja el contexto «interrupted»: el siguiente toque lo rehace y el ambiente vuelve
  const before = await page.evaluate(() => window.__ctxs.length);
  await page.evaluate(() => (window.__ctxs.at(-1).__stuck = true));
  await page.locator('.play-head').click();
  await page.waitForFunction((n) => window.__ctxs.length > n, before);
  await page.waitForFunction(() => window.__ctxs.at(-1).state === 'running' && window.__mcAmbient().playing);

  // 4. Sin ambiente en Ajustes, se calla
  await page.goto(BASE);
  await page.getByRole('button', { name: /Ajustes/ }).click();
  await page.locator('section', { hasText: 'Ambiente sonoro' }).getByRole('button', { name: /Desactivada/ }).click();
  await page.goto(`${BASE}/room/${code}`);
  await page.locator('.play-head').waitFor();
  await page.waitForTimeout(500);
  assert(!(await page.evaluate(() => window.__mcAmbient().playing)), 'sin ambiente en Ajustes no suena');

  assert(errors.length === 0, `errores de página: ${errors.join(' | ')}`);
  console.log('OK: iPhone suena con el interruptor de silencio, vibra, pone el ambiente del caso y se recupera si iOS cuelga el audio.');
} finally {
  await browser.close();
}
