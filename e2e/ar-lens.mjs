// Prueba de la lente RA con cámara falsa de Chromium y giroscopio simulado.
// Uso: arranca `npm run dev` y luego `npm run e2e:ar`.
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';

const { chromium } = createRequire(import.meta.url)('playwright');
const BASE = process.env.BASE_URL ?? 'http://127.0.0.1:5173';
const SHOTS = new URL('./shots/', import.meta.url).pathname;
mkdirSync(SHOTS, { recursive: true });

const post = async (body) =>
  (await fetch(`${BASE}/api/game`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })).json();
function assert(c, m) {
  if (!c) throw new Error(`ASSERT: ${m}`);
}

// Sala con dos jugadores; A se queda todos los roles y abre el maletín por la API.
const A = 'ar-test-aaaa';
const created = await post({ playerId: A, action: { type: 'create', caseRef: { id: 'ascensor-7' }, name: 'Ana' } });
const code = created.state.code;
await post({ code, playerId: 'ar-test-bbbb', action: { type: 'join', name: 'Bea' } });
for (const r of ['inspector', 'forensic', 'csi', 'interrogator', 'analyst', 'archivist']) await post({ code, playerId: A, action: { type: 'role', role: r, take: true } });
await post({ code, playerId: A, action: { type: 'start' } });

const browser = await chromium.launch({ args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'] });
try {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 1, locale: 'es-ES', permissions: ['camera', 'accelerometer', 'gyroscope', 'magnetometer'] });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.addInitScript((id) => {
    localStorage.setItem('murdercase:session', '{"guest":true}');
    localStorage.setItem('murdercase:v1', JSON.stringify({ profile: { guide: 'off', playerId: id, name: 'Ana', lang: 'es', vibrate: false }, badges: [], assigned: [] }));
  }, A);
  await page.goto(`${BASE}/room/${code}`);
  await page.locator('.play-head').waitFor();
  await page.locator('[data-act="briefing-ok"]').click({ timeout: 4000 }).catch(() => {});
  await page.locator('.role-chips .chip', { hasText: 'Criminalista' }).click();

  // Abrir el maletín con el código que indique la propia tarea (el e2e lo lee del caso con Vite).
  const { createServer } = await import('vite');
  const vite = await createServer({ server: { middlewareMode: true, hmr: false }, appType: 'custom', logLevel: 'silent' });
  const { buildCase } = await vite.ssrLoadModule('/src/game/catalog.ts');
  const c = buildCase({ id: 'ascensor-7' }, 'es');
  await vite.close();
  const locker = c.tasks.find((t) => t.role === 'csi' && t.kind === 'code');
  for (const req of locker.requires ?? []) {
    const t = c.tasks.find((x) => x.id === req);
    await post({ code, playerId: A, action: { type: 'solve', taskId: t.id, answer: t.answer } });
  }
  await post({ code, playerId: A, action: { type: 'solve', taskId: locker.id, answer: locker.answer } });
  const scene = c.tasks.find((t) => t.kind === 'search');
  await page.locator(`.task-card.open[data-task="${scene.id}"]`).click();
  await page.locator('[data-act="ar"]').click();
  await page.locator('.ar-lens').waitFor();

  // Girar sobre uno mismo: alpha 0→360 a tres alturas, tocando lo que brille.
  const orient = (alpha, beta) =>
    page.evaluate(([a, b]) => window.dispatchEvent(new DeviceOrientationEvent('deviceorientation', { alpha: a, beta: b, gamma: 0 })), [alpha, beta]);
  for (let i = 0; i < 6; i++) await orient(0, 80);
  await page.waitForTimeout(300);
  // Rastros de luminol: con la luz normal no se ven; con la ultravioleta, sí.
  const uvIds = scene.scene.items.filter((it) => it.uv).map((it) => it.id);
  if (uvIds.length) {
    assert((await page.locator(`.ar-anchor[data-item="${uvIds[0]}"]`).evaluate((e) => e.style.opacity)) === '0', 'el rastro de luminol no se ve sin luz UV');
    await page.locator('.ar-lens [data-act="uv"]').click();
    await page.locator('.ar-lens.uv-on').waitFor();
  }
  let shot = false;
  // Las pruebas del suelo quedan a 0,9–2,1 m (hay que mirar hacia abajo); las de muebles y paredes, más arriba.
  for (const beta of [84, 74, 64, 54, 44, 34, 92]) {
    for (let alpha = 0; alpha < 360; alpha += 5) {
      for (let k = 0; k < 4; k++) await orient(alpha, beta);
      await page.waitForTimeout(30);
      const lit = page.locator('.ar-anchor[data-lit="1"]:not(.found)');
      if (await lit.count()) {
        if (!shot) {
          await page.screenshot({ path: `${SHOTS}ar-lente.png` });
          shot = true;
        }
        await lit.first().click({ force: true });
      }
    }
  }
  const total = scene.scene.items.length;
  await page.locator('.scene.lit').waitFor({ timeout: 6000 });
  await page.screenshot({ path: `${SHOTS}ar-lente-fin.png` });
  const state = await (await fetch(`${BASE}/api/game?code=${code}`)).json();
  assert(state.state.solved[scene.id], 'la escena queda resuelta desde la RA');
  assert(errors.length === 0, `errores: ${errors.join(' | ')}`);
  console.log(`OK: lente RA, ${total} pruebas encontradas girando sobre uno mismo.`);
} finally {
  await browser.close();
}
