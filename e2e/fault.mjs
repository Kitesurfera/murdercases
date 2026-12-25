// «Algo va mal» (fase 84): avisar desde una tarea, sin conexión, y que una tarea rota no se lleve la partida.
// Uso: BASE_URL=http://localhost:5173 npm run e2e:fault
import { chromium } from './browser.mjs';

const BASE = process.env.BASE_URL ?? 'http://localhost:5173';
const shots = new URL('./shots/', import.meta.url).pathname;
const assert = (c, m) => {
  if (!c) throw new Error(`ASSERT: ${m}`);
};
const post = async (b) => (await fetch(`${BASE}/api/game`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(b) })).json();
const faults = async () => (await fetch(`${BASE}/api/fault?list`)).json();
const A = `fault-${Date.now()}`;
const { state } = await post({ playerId: A, action: { type: 'create', caseRef: { id: 'jaque-mate' }, name: 'Anselma' } });
const { code } = state;
await post({ code, playerId: 'fault-other', action: { type: 'join', name: 'Bea' } });
await post({ code, playerId: A, action: { type: 'start' } });

const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 375, height: 700 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
await ctx.addInitScript((id) => {
  localStorage.setItem('murdercase:session', '{"guest":true}');
  if (!localStorage.getItem('murdercase:v1')) localStorage.setItem('murdercase:v1', JSON.stringify({ profile: { guide: 'off', playerId: id, name: 'Anselma', lang: 'es', vibrate: false, sound: false }, badges: [], assigned: [] }));
}, A);
const p = await ctx.newPage();
const enter = async () => {
  await p.goto(`${BASE}/room/${code}`);
  await p.locator('.play-head').waitFor();
  await p.locator('[data-act="briefing-ok"]').click({ timeout: 4000 }).catch(() => {});
};
await enter();
const start = (await faults()).total;

// 1. Desde una tarea
await p.locator('.task-card:not([disabled])').first().click();
await p.locator('.task .fault-btn').click();
await p.locator('.fault-layer .sheet').waitFor();
assert(await p.locator('[data-act="fault-send"]').isDisabled(), 'sin elegir qué pasa no se manda');
await p.locator('[data-fault="read"]').click();
await p.locator('.fault-text').fill(`Anselma no lee la letra pequeña en ${code}`);
await p.screenshot({ path: `${shots}fault-hoja.png` });
await p.locator('[data-act="fault-send"]').click();
await p.locator('.fault-layer').waitFor({ state: 'detached' });
assert(await p.locator('.task').isVisible(), 'la tarea sigue abierta');
let l = await faults();
assert(l.total === start + 1 && l.faults[0].info.task && l.faults[0].info.caseId === 'jaque-mate', 'el aviso lleva el caso y la tarea');
const [mine] = await p.evaluate(() => JSON.parse(localStorage.getItem('murdercase:faults')));
const full = (await (await fetch(`${BASE}/api/fault?code=${mine}`)).json()).fault;
assert(full.text === '▮ no lee la letra pequeña en ▮' && full.seen.length > 40 && !JSON.stringify(full).includes('Anselma') && !JSON.stringify(full).includes(code), 'sin nombre ni código de sala');

// 2. Sin conexión: espera y sale al volver
await p.locator('.task .fault-btn').click();
await p.locator('[data-fault="stuck"]').click();
await ctx.setOffline(true);
await p.locator('[data-act="fault-send"]').click();
await p.locator('.fault-layer').waitFor({ state: 'detached' });
assert((await faults()).total === start + 1, 'sin red no sale');
await ctx.setOffline(false);
for (let i = 0; i < 20 && (await faults()).total === start + 1; i++) await p.waitForTimeout(250);
assert((await faults()).total === start + 2, 'al volver la red, sale solo');

// 3. Una tarea rota: aviso solo, la partida sigue y al segundo fallo se empieza la tarea de cero
const task = await p.locator('.task[data-task]').getAttribute('data-task');
await p.evaluate(([c, t]) => {
  localStorage.setItem(`mc:draft:${c}:open`, JSON.stringify({ v: t, at: Date.now() }));
  for (const k of ['mk-found', 'mk-tries', 'order', 'examined', 'found', 'match']) localStorage.setItem(`mc:draft:${c}:${t}:${k}`, JSON.stringify({ v: { roto: { roto: 1 } }, at: Date.now() }));
}, [code, task]);
await enter();
const broken = p.locator('[data-broken]');
if (await broken.waitFor({ timeout: 6000 }).then(() => true, () => false)) {
  await p.screenshot({ path: `${shots}fault-rota.png` });
  for (let i = 0; i < 3 && (await broken.count()); i++) {
    await p.locator('[data-act="fault-retry"]').click();
    await p.waitForTimeout(400);
  }
  assert((await broken.count()) === 0, 'la tarea se recupera');
  assert(await p.locator('.play-head').isVisible(), 'y la partida no se cae');
  l = await faults();
  assert(l.faults.some((x) => x.kind === 'crash' && x.info.errors?.length), 'el fallo se avisa solo, con el error');
} else throw new Error('la tarea de prueba no llegó a romperse');

// 4. En Ajustes, los avisos mandados
await p.goto(`${BASE}/`);
await p.locator('.tabbar button').last().click();
await p.locator('[data-setting="faults"] summary').click();
assert((await p.locator('.fault-codes').textContent()).includes(mine), 'los códigos están en Ajustes');
await p.locator('[data-setting="faults"]').scrollIntoViewIfNeeded();
await p.screenshot({ path: `${shots}fault-ajustes.png` });
await browser.close();
console.log('OK: algo va mal — aviso desde una tarea, sin conexión, tarea rota que se recupera y códigos en Ajustes');
