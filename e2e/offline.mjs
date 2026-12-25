// Modo sin conexión: con la app compilada (service worker), la primera visita la guarda en el móvil;
// después abre sin red y se puede jugar un caso entero en ese móvil, que sobrevive a recargar.
// Uso: `npm run build`, `npx vite preview --host 127.0.0.1 --port 4173` y luego `npm run e2e:offline`.
import { createRequire } from 'node:module';
import { readDoc } from './deskSolver.mjs';

const { chromium } = createRequire(import.meta.url)('playwright');
const BASE = process.env.BASE_URL ?? 'http://127.0.0.1:4173';
function assert(c, m) {
  if (!c) throw new Error(`ASSERT: ${m}`);
}

const browser = await chromium.launch();
try {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 1, locale: 'es-ES' });
  await ctx.addInitScript(() => {
    localStorage.setItem('murdercase:session', '{"guest":true}');
    if (!localStorage.getItem('murdercase:v1'))
      localStorage.setItem('murdercase:v1', JSON.stringify({ profile: { guide: 'off', playerId: 'offline-player-1', name: 'Ana', lang: 'es', vibrate: false, sound: false }, badges: [], assigned: [] }));
  });
  const page = await ctx.newPage();
  const step = (m) => process.env.DEBUG && console.log('·', m);
  const errors = [];
  page.on('pageerror', (e) => (errors.push(e.message), step(`pageerror: ${e.message}`)));

  // 1. Primera visita con red: el service worker guarda la app
  await page.goto(BASE);
  await page.locator('.folder').first().waitFor();
  await page.evaluate(async () => {
    const reg = await navigator.serviceWorker.ready;
    if (!navigator.serviceWorker.controller) await new Promise((r) => navigator.serviceWorker.addEventListener('controllerchange', r, { once: true }));
    return reg.active?.state;
  });
  const cached = await page.evaluate(async () => (await caches.keys()).length);
  assert(cached > 0, 'la app queda guardada en la caché del service worker');

  step('guardada');
  // 2. Sin red: la app abre igual, avisa y no deja abrir salas de varios móviles
  await ctx.setOffline(true);
  await page.reload();
  step('recargada sin red');
  await page.locator('.folder').first().waitFor();
  step('inicio sin red');
  await page.locator('.offline-notice').waitFor();
  await page.locator('.folder', { hasText: 'Ascensor 7' }).click();
  assert(await page.getByRole('button', { name: /Abrir sala/ }).isDisabled(), 'sin red no se abre sala de varios móviles');

  // 3. Partida en este móvil: todos los papeles, sin servidor
  await page.locator('[data-act="solo"]').click();
  await page.waitForURL(/\/room\/\d{4}$/);
  await page.locator('.play-head').waitFor();
  await page.locator('[data-act="briefing-ok"]').click({ timeout: 4000 }).catch(() => {});
  const chips = await page.locator('.role-chips .chip').count();
  assert(chips === 6, `el jugador lleva los seis papeles (${chips})`);
  await page.locator('.task-card[data-task="t-i1"]').click();
  await readDoc(page);
  await page.locator('.sheet .icon-btn').click();
  await page.locator('.task-card.solved[data-task="t-i1"], .done-tasks [data-task="t-i1"]').first().waitFor({ state: 'attached' });

  // 4. Recargar sin red: la partida sigue en el móvil
  await page.reload();
  await page.locator('.play-head').waitFor();
  const solved = await page.evaluate(() => {
    const k = Object.keys(localStorage).find((x) => x.startsWith('mc:local:'));
    return k ? Object.keys(JSON.parse(localStorage.getItem(k)).solved) : [];
  });
  assert(solved.includes('t-i1'), 'la tarea resuelta sigue tras recargar sin red');

  // 5. Al volver al inicio, el atajo para seguir la partida de este móvil
  await page.goto(`${BASE}/`);
  await page.locator('[data-act="resume"]').waitFor();

  assert(errors.length === 0, `errores de página: ${errors.join(' | ')}`);
  console.log('OK: sin conexión la app abre desde la caché y se juega un caso en el móvil, que sobrevive a recargar.');
} catch (e) {
  console.error(e.message);
  if (process.env.SHOT) await browser.contexts()[0]?.pages()[0]?.screenshot({ path: process.env.SHOT });
  throw e;
} finally {
  await browser.close();
}
