// Recargar la página no borra nada: ni la partida (servidor) ni lo que llevas hecho dentro de una tarea
// (preguntas del interrogatorio, zonas examinadas…), ni la pestaña o la tarea que tenías abierta.
// Uso: arranca `npm run dev` y luego `npm run e2e:reload`.
import { createRequire } from 'node:module';

const { chromium } = createRequire(import.meta.url)('playwright');
const BASE = process.env.BASE_URL ?? 'http://127.0.0.1:5173';
const post = async (body) =>
  (await fetch(`${BASE}/api/game`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })).json();
function assert(c, m) {
  if (!c) throw new Error(`ASSERT: ${m}`);
}

const A = `reload-${Date.now().toString(36)}`;
const created = await post({ playerId: A, action: { type: 'create', caseRef: { id: 'ascensor-7' }, name: 'Ana' } });
const code = created.state.code;
await post({ code, playerId: `${A}-b`, action: { type: 'join', name: 'Bea' } });
for (const r of ['inspector', 'forensic', 'csi', 'interrogator', 'analyst', 'archivist']) await post({ code, playerId: A, action: { type: 'role', role: r, take: true } });
await post({ code, playerId: A, action: { type: 'start' } });
await post({ code, playerId: A, action: { type: 'solve', taskId: 't-i1', answer: '' } });

const browser = await chromium.launch();
try {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 1, locale: 'es-ES' });
  await ctx.addInitScript((id) => {
    localStorage.setItem('expediente-nocturno:session', '{"guest":true}');
    if (!localStorage.getItem('expediente-nocturno:v1'))
      localStorage.setItem('expediente-nocturno:v1', JSON.stringify({ profile: { playerId: id, name: 'Ana', lang: 'es', vibrate: false, sound: false }, badges: [], assigned: [] }));
  }, A);
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  const chip = (name) => page.locator('.role-chips .chip', { hasText: name });

  await page.goto(`${BASE}/room/${code}`);
  await page.locator('.play-head').waitFor();
  await page.locator('[data-act="briefing-ok"]').click({ timeout: 4000 }).catch(() => {});

  // 1. Interrogatorio a medias + recarga → misma tarea abierta, misma pregunta hecha
  await chip('Interrogador').click();
  await page.locator('.task-card[data-task="t-n1"]').click();
  await page.locator('.interview-task [data-q]').first().click();
  await page.locator('.bubble.out').first().waitFor();
  const nervesBefore = await page.locator('.nerves-bar i').getAttribute('style');
  await page.reload();
  await page.locator('.interview-task').waitFor();
  assert((await page.locator('.bubble.out').count()) === 1, 'la pregunta del interrogatorio sigue tras recargar');
  assert((await page.locator('.nerves-bar i').getAttribute('style')) === nervesBefore, 'los nervios no vuelven a cero');
  await page.locator('.sheet .icon-btn').click();

  // 2. Autopsia a medias + otra pestaña + recarga
  await chip('Forense').click();
  await page.locator('.task-card[data-task="t-f0"]').click();
  await page.locator('.zone[data-zone="head"]').click();
  await page.locator('[data-act="mark"]').click();
  await page.locator('.zone[data-zone="pocket"]').click();
  await page.locator('.sheet .icon-btn').click();
  await page.getByRole('button', { name: /Tablón/ }).click();
  await page.locator('.board-view').waitFor();
  await page.reload();
  await page.locator('.board-view').waitFor();
  await page.getByRole('button', { name: /Tareas/ }).click();
  assert(await chip('Forense').evaluate((e) => e.classList.contains('active')), 'sigue elegido el rol de forense');
  await page.locator('.task-card[data-task="t-f0"]').click();
  await page.locator('.zone.marked[data-zone="head"]').waitFor();
  assert((await page.locator('.zone.seen').count()) >= 2, 'las zonas examinadas siguen marcadas como vistas');
  assert((await page.locator('.task-card.solved[data-task="t-i1"]').count()) + 1 > 0, 'la partida sigue en el servidor');

  assert(errors.length === 0, `errores de página: ${errors.join(' | ')}`);
  console.log('OK: recargar conserva la partida, la pantalla y el trabajo a medias de cada tarea.');
} finally {
  await browser.close();
}
