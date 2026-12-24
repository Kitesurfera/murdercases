// Campañas adaptativas en directo (fase C), en el navegador:
//  1. «Que la app haga las cuentas»: en la hora de la muerte de «La firma del relojero» 5 (cálculo a mano), tras dos
//     errores aparece el botón; al pedirlo, la prueba pasa a automático sin cerrar la ficha y se resuelve así.
//  2. El equipo se atasca en el capítulo 4: aviso en el móvil y en la tele, y la balística que aún estaba bloqueada
//     pasa a cuentas automáticas.
// Uso: arranca `npm run dev` y luego `npm run e2e:live` (SHOTS=carpeta guarda capturas).
import { mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { createServer } from 'vite';
import { solveDeathTime } from './deathSolver.mjs';

const { chromium } = createRequire(import.meta.url)('playwright');
const BASE = process.env.BASE_URL ?? 'http://127.0.0.1:5173';
const SHOTS = process.env.SHOTS;
if (SHOTS) mkdirSync(SHOTS, { recursive: true });
const post = async (body) =>
  (await fetch(`${BASE}/api/game`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })).json();
const stateOf = async (code) => (await (await fetch(`${BASE}/api/game?code=${code}&rev=-1`)).json()).state;
function assert(c, m) {
  if (!c) throw new Error(`ASSERT: ${m}`);
}

const vite = await createServer({ server: { middlewareMode: true, hmr: false }, appType: 'custom', logLevel: 'silent' });
const { buildCase } = await vite.ssrLoadModule('/src/game/catalog.ts');
const { taskStatus } = await vite.ssrLoadModule('/src/game/engine.ts');
const { liveCase, calcOf } = await vite.ssrLoadModule('/src/game/adapt.ts');
const DT = await vite.ssrLoadModule('/src/game/deathtime.ts');
const answerOf = (t) => (t.kind === 'search' ? t.scene.items.map((i) => i.id) : t.kind === 'read' ? undefined : t.answer);

/** Sala empezada con dos jugadores sin cuenta (el capítulo va como está escrito); A lleva los seis roles. */
async function room(id, A) {
  const code = (await post({ playerId: A, action: { type: 'create', caseRef: { id }, name: 'Ana' } })).state.code;
  await post({ code, playerId: `${A}-b`, action: { type: 'join', name: 'Bea' } });
  for (const r of ['inspector', 'forensic', 'csi', 'interrogator', 'analyst', 'archivist']) await post({ code, playerId: A, action: { type: 'role', role: r, take: true } });
  await post({ code, playerId: A, action: { type: 'start' } });
  return code;
}

async function phone(browser, A, viewport = { width: 390, height: 844 }) {
  const ctx = await browser.newContext({ viewport, isMobile: true, hasTouch: true, deviceScaleFactor: 2, locale: 'es-ES' });
  await ctx.addInitScript((id) => {
    localStorage.setItem('murdercase:session', '{"guest":true}');
    localStorage.setItem('murdercase:v1', JSON.stringify({ profile: { guide: 'off', playerId: id, name: 'Ana', lang: 'es', vibrate: false, sound: false, music: false }, badges: [], assigned: [] }));
  }, A);
  const page = await ctx.newPage();
  // Un giro (fase 49) sale a pantalla completa: se cierra con un toque, como haría cualquiera.
  await page.addLocatorHandler(page.locator('.gx-phone'), (el) => el.click());
  page.errors = [];
  page.on('pageerror', (e) => page.errors.push(e.message));
  return page;
}
const shot = (page, name) => SHOTS && page.screenshot({ path: `${SHOTS}/${name}.png` });

const browser = await chromium.launch();
try {
  // ---------------------------------------------------------------- 1. Que la app haga las cuentas
  {
    const A = `live-a-${Date.now().toString(36)}`;
    const code = await room('relojero-5', A);
    const c = buildCase({ id: 'relojero-5' }, 'es');
    const task = c.tasks.find((t) => t.id === 'r5-f2');
    assert(task.kind === 'deathtime' && calcOf(task) === 'manual', 'r5-f2: hora de la muerte con cálculo a mano');
    // Un error al principio (así el equipo no va «sobrado») y después lo necesario para abrirla, a ritmo normal.
    const first = c.tasks.find((t) => t.kind === 'code' && !(t.requires ?? []).length) ?? c.tasks.find((t) => t.kind === 'choice' && !(t.requires ?? []).length);
    await post({ code, playerId: A, action: { type: 'solve', taskId: first.id, answer: 'zzz-wrong' } });
    let s = await stateOf(code);
    for (let guard = 0; guard < 30 && (taskStatus(c, s, task) === 'locked' || Object.keys(s.solved).length < 4); guard++) {
      const next = c.tasks.find((t) => t.id !== task.id && taskStatus(c, s, t) === 'open');
      s = (await post({ code, playerId: A, action: { type: 'solve', taskId: next.id, answer: answerOf(next) } })).state;
    }
    assert(taskStatus(c, s, task) === 'open' && !s.live?.shift, 'r5-f2 abierta, sin ajuste del equipo');

    const page = await phone(browser, A);
    await page.goto(`${BASE}/room/${code}`);
    await page.locator('.play-head').waitFor();
    await page.locator('[data-act="briefing-ok"]').click({ timeout: 4000 }).catch(() => {});
    await page.locator('.role-chips .chip', { hasText: 'Forense' }).click();
    await page.locator(`.task-card.open[data-task="${task.id}"]`).click();
    await page.locator('.sheet [data-measures]').waitFor();
    assert(!(await page.locator('[data-act="assist"]').count()), 'sin errores no se ofrece');
    await shot(page, '1-manual');

    for (let i = 0; i < 2; i++) await post({ code, playerId: A, action: { type: 'solve', taskId: task.id, answer: 'zzz-wrong' } });
    const btn = page.locator('[data-act="assist"]');
    await btn.waitFor({ timeout: 8000 });
    await btn.scrollIntoViewIfNeeded();
    await shot(page, '2-assist-offer');
    await btn.click();
    await page.locator('[data-act="confirm-ok"]').click();
    await page.waitForFunction(() => !document.querySelector('[data-act="assist"]'), null, { timeout: 8000 });
    s = await stateOf(code);
    assert(s.live?.assist?.includes(task.id) && s.live.calc[task.id] === 'auto', 'la sala guarda la ayuda y el modo automático');
    const live = liveCase(c, s).tasks.find((t) => t.id === task.id);
    assert(calcOf(live) === 'auto', 'la tarea en directo pasa a automático');
    await page.locator('.sheet').evaluate((el) => el.scrollTo(0, 0));
    await shot(page, '3-auto');
    // Y se resuelve en automático en la misma ficha.
    await solveDeathTime(page, live, DT, { label: 'live-assist', shot: async () => {}, assert });
    s = await stateOf(code);
    assert(s.solved[task.id], 'r5-f2 resuelta tras la ayuda');
    assert(s.log.some((e) => e.kind === 'assist' && e.task === task.id), 'la radio lo cuenta');
    assert(!page.errors.length, `sin errores en la página: ${page.errors.join(' | ')}`);
    console.log('OK · «Que la app haga las cuentas» en la hora de la muerte (manual → automático, resuelta)');
    await page.context().close();
  }

  // ---------------------------------------------------------------- 2. Se atascan: aviso en el móvil y en la tele
  {
    const A = `live-b-${Date.now().toString(36)}`;
    const code = await room('relojero-4', A);
    const c = buildCase({ id: 'relojero-4' }, 'es');
    const gun = c.tasks.find((t) => t.id === 'r4-f4');
    assert(calcOf(gun) === 'manual', 'r4-f4: distancia de disparo con cálculo a mano');

    const tvCtx = await browser.newContext({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1, locale: 'es-ES' });
    const tv = await tvCtx.newPage();
    tv.errors = [];
    tv.on('pageerror', (e) => tv.errors.push(e.message));
    await tv.goto(`${BASE}/tv/${code}`);
    await tv.locator('.tv').first().waitFor();
    const page = await phone(browser, A);
    await page.goto(`${BASE}/room/${code}`);
    await page.locator('.play-head').waitFor();
    await page.locator('[data-act="briefing-ok"]').click({ timeout: 4000 }).catch(() => {});
    await page.waitForTimeout(1500);

    const first = c.tasks.find((t) => (t.kind === 'code' || t.kind === 'choice') && !(t.requires ?? []).length);
    for (let i = 0; i < 3; i++) await post({ code, playerId: A, action: { type: 'solve', taskId: first.id, answer: 'zzz-wrong' } });
    const s = await stateOf(code);
    assert(s.live?.shift?.dir === -1, 'tres errores: el capítulo se suaviza');
    assert(s.live.calc?.['r4-f4'] === 'auto', 'la balística bloqueada pasa a cuentas automáticas');
    assert(s.log.filter((e) => e.kind === 'level').length === 1, 'un único aviso en la radio');
    await page.locator('.toast', { hasText: 'Os echamos una mano' }).waitFor({ timeout: 8000 });
    await shot(page, '4-ease-toast');
    await tv.locator('[data-banner="level"]').waitFor({ timeout: 10000 });
    await shot(tv, '5-ease-tv');
    assert(!page.errors.length && !tv.errors.length, `sin errores: ${[...page.errors, ...tv.errors].join(' | ')}`);
    console.log('OK · el equipo se atasca: aviso en el móvil y en la tele; la balística bloqueada pasa a automático');
    await page.context().close();
    await tvCtx.close();
  }
} finally {
  await browser.close();
  await vite.close();
}
