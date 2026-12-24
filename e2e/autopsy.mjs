// Fase 53: la autopsia en 3D, en el móvil y en la tele. Ir a cada zona, dar la vuelta al cuerpo cuando la herida está
// en la espalda, marcar, el escáner con sus tres capas y, sin WebGL, el dibujo de siempre.
// Uso: arranca `npm run dev` y luego `npm run e2e:autopsy` (SHOTS=1 guarda capturas en e2e/shots).
import { mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';

const { chromium } = createRequire(import.meta.url)('playwright');
const BASE = process.env.BASE_URL ?? 'http://127.0.0.1:5173';
const SHOTS = new URL('shots/', import.meta.url).pathname;
if (process.env.SHOTS) mkdirSync(SHOTS, { recursive: true });
const shot = (l, n) => process.env.SHOTS && l.screenshot({ path: `${SHOTS}${n}.png` });
function assert(c, m) {
  if (!c) throw new Error(`ASSERT: ${m}`);
}
const post = async (body) => {
  const r = await (await fetch(`${BASE}/api/game`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })).json();
  if (r.error) throw new Error(`${body.action.type}: ${r.error}`);
  return r;
};
const ROLES = ['inspector', 'forensic', 'csi', 'interrogator', 'analyst', 'archivist'];

const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const errors = [];
async function device(id, opts, init) {
  const ctx = await browser.newContext({ locale: 'es-ES', ...opts });
  await ctx.addInitScript((pid) => {
    localStorage.setItem('murdercase:session', '{"guest":true}');
    if (!localStorage.getItem('murdercase:v1'))
      localStorage.setItem('murdercase:v1', JSON.stringify({ profile: { guide: 'off', playerId: pid, name: 'Ana', lang: 'es', vibrate: false, sound: false }, badges: [], assigned: [] }));
  }, id);
  if (init) await ctx.addInitScript(init);
  const page = await ctx.newPage();
  page.on('pageerror', (e) => errors.push(e.message));
  return page;
}
const PHONE = { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 1 };

/** Una sala con el caso empezado y la tarea de autopsia abierta en el móvil. */
async function open(caseId, init) {
  const A = `autopsia-${caseId}-${Date.now().toString(36)}`;
  const { state } = await post({ playerId: A, action: { type: 'create', caseRef: { id: caseId }, name: 'Ana' } });
  const code = state.code;
  await post({ code, playerId: `${A}-b`, action: { type: 'join', name: 'Bea' } });
  for (const r of ROLES) await post({ code, playerId: A, action: { type: 'role', role: r, take: true } });
  await post({ code, playerId: A, action: { type: 'start' } });
  const page = await device(A, PHONE, init);
  await page.goto(`${BASE}/room/${code}`);
  await page.locator('.play-head').waitFor();
  await page.locator('[data-act="briefing-ok"]').click({ timeout: 4000 }).catch(() => {});
  const { task } = await page.evaluate(async (id) => {
    const { buildCase } = await import('/src/game/catalog.ts');
    return { task: buildCase({ id }, 'es').tasks.find((t) => t.kind === 'body') };
  }, caseId);
  await page.locator('.role-chips .chip', { hasText: 'Forense' }).click();
  await page.locator(`.task-card[data-task="${task.id}"]`).click();
  return { A, code, page, task };
}
const state = (p) => p.evaluate(() => window.__autopsy.state());
const still = (p) => p.waitForFunction(() => window.__autopsy && !window.__autopsy.state().moving, null, { timeout: 20000 });

async function room() {
  // Europa 4: la puñalada está en la espalda.
  const { A, code, page, task } = await open('europa-4');
  await page.locator('[data-autopsy="ready"]').waitFor({ timeout: 40000 });
  const pins = await page.locator('.autopsy-pin .zone').evaluateAll((els) => els.map((e) => ({ z: e.dataset.zone, r: e.getBoundingClientRect() })));
  const stage = await page.locator('.autopsy-stage').boundingBox();
  assert(new Set(pins.map((p) => p.z)).size === task.regions.length, 'hay un punto en cada zona');
  for (const { z, r } of pins) assert(r.x + r.width / 2 >= stage.x && r.x + r.width / 2 <= stage.x + stage.width && r.y + r.height / 2 >= stage.y - 1 && r.y + r.height / 2 <= stage.y + stage.height + 1, `el punto de ${z} está dentro`);
  await shot(page, 'autopsia-entera');

  // Un punto del cuerpo lleva la cámara a la zona; el hallazgo sale debajo.
  await page.locator('.zone[data-zone="head"]').click();
  await page.locator('.finding').waitFor();
  await still(page);
  assert((await state(page)).zone === 'head' && !(await state(page)).prone, 'la cabeza, boca arriba');

  // La herida de la espalda: el cuerpo se da la vuelta solo.
  await page.locator('[data-chip="chest"]').click();
  await page.waitForFunction(() => window.__autopsy.state().prone, null, { timeout: 8000 });
  await still(page);
  await page.waitForTimeout(400);
  // La zona y su hallazgo se ven a la vez, sin tener que bajar.
  const seen = await page.evaluate(() => [...document.querySelectorAll('.autopsy-stage, .finding')].map((e) => e.getBoundingClientRect()).map((r) => [Math.round(r.top), Math.round(r.bottom)]));
  assert(seen[0][0] >= 0 && seen[1][1] <= 844, `la zona y el hallazgo caben en la pantalla: ${JSON.stringify(seen)}`);
  await shot(page, 'autopsia-espalda');
  await page.locator('[data-act="mark"]').click();
  await page.locator('.marked[data-chip="chest"]').waitFor();

  // El escáner: baja el esqueleto, hace el barrido y tiene tres capas.
  await page.locator('[data-act="scan"]').click();
  await page.locator('.autopsy.scan').waitFor({ timeout: 30000 });
  for (const k of [0, 1, 2]) {
    await page.locator(`[data-layer="${k}"]`).click();
    assert((await state(page)).layer === k, `capa ${k}`);
  }
  await still(page);
  await shot(page, 'autopsia-escaner');
  await page.locator('[data-act="scan"]').click();
  await page.locator('.autopsy:not(.scan)').waitFor();

  // Volver al cuerpo entero y darle la vuelta a mano.
  await page.locator('[data-act="whole"]').click();
  assert((await state(page)).zone === null, 'cuerpo entero');
  const was = (await state(page)).prone;
  await page.locator('[data-act="flip"]').click();
  await page.waitForFunction((w) => window.__autopsy.state().prone !== w, was, { timeout: 5000 });

  // Resolver y verlo en la tele: antes no enseña los hallazgos, después los visita.
  const tv = await device(`${A}-tv`, { viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 0.5 });
  await tv.goto(`${BASE}/tv/${code}`);
  await page.locator('.cast-bar [data-act="cast"]').click({ timeout: 25000 });
  await tv.locator('.tv-corpse [data-autopsy="ready"]').waitFor({ timeout: 40000 });
  const box = await tv.locator('.tv-corpse canvas').boundingBox();
  assert(box.width > 700 && box.height > 600, `la autopsia llena su lado de la tele (${Math.round(box.width)}×${Math.round(box.height)})`);
  assert((await tv.locator('.tv-corpse .zone, .tv-corpse button').count()) === 0, 'en la tele no hay botones');
  await tv.waitForTimeout(6000);
  assert((await state(tv)).zone === null, 'sin resolver, la tele no señala nada');
  await shot(tv, 'autopsia-tele');
  await post({ code, playerId: A, action: { type: 'solve', taskId: task.id, answer: task.answer } });
  await tv.locator('.tv-cast-solved').waitFor({ timeout: 8000 });
  await tv.waitForFunction((zs) => zs.includes(window.__autopsy?.state().zone), task.answer, { timeout: 40000 });
  if (process.env.SHOTS) {
    await tv.locator('.tv-corpse .autopsy.scan').waitFor({ timeout: 60000 });
    await tv.waitForTimeout(4500);
    await shot(tv, 'autopsia-tele-hallazgo');
  }
}

async function flat() {
  // Sin WebGL: el dibujo de siempre, y la tarea se puede resolver igual.
  const { page, task } = await open('ascensor-7', () => {
    const get = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (k, ...a) {
      return /webgl/.test(k) ? null : get.call(this, k, ...a);
    };
  });
  await page.locator('.morgue .corpse-svg').waitFor({ timeout: 30000 });
  for (const z of task.answer) {
    await page.locator(`.zone[data-zone="${z}"]`).first().click();
    await page.locator('[data-act="mark"]').click();
  }
  await page.locator('[data-act="check"]').click();
  await page.locator('[data-act="check"]').waitFor({ state: 'detached', timeout: 8000 });
}

try {
  await Promise.all([room(), flat()]);
  assert(errors.length === 0, `errores de página: ${errors.join(' | ')}`);
  console.log('OK: la autopsia en 3D funciona en el móvil y en la tele, y sin WebGL sale el dibujo.');
} finally {
  await browser.close();
}
