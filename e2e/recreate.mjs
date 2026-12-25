// Fase 65: «Recrear el crimen». Dos jugadores (roles repartidos) y una tele: cada uno pone en 3D las piezas de sus
// pruebas, una mal a propósito; al reproducirla, la tele la enseña a pantalla completa y dice qué prueba la contradice;
// al corregirla encaja, y el «cómo» queda demostrado en la acusación y en el informe.
// Uso: arranca `npm run dev` y luego `npm run e2e:recreate` (CASE para otro caso; SHOTS=carpeta/ guarda capturas).
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
import { createServer } from 'vite';

const { chromium } = createRequire(import.meta.url)('playwright');
const BASE = process.env.BASE_URL ?? 'http://127.0.0.1:5173';
const CASE = process.env.CASE ?? 'relojero-5';
const L = process.env.L ?? 'es';
const SHOTS = process.env.SHOTS;
if (SHOTS) mkdirSync(SHOTS.replace(/[^/]*$/, ""), { recursive: true });
const ref = /^\d+$/.test(CASE) ? { id: `gen-${CASE}`, gen: { seed: +CASE, difficulty: +(process.env.D ?? 4), minutes: 60, v: 13 } } : { id: CASE };
const post = async (body) => {
  const r = await (await fetch(`${BASE}/api/game`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })).json();
  if (r.error) throw new Error(`${body.action.type}: ${r.error}`);
  return r;
};
function assert(c, m) {
  if (!c) throw new Error(`ASSERT: ${m}`);
  console.log(`  ✓ ${m}`);
}
const vite = await createServer({ server: { middlewareMode: true, hmr: false }, appType: 'custom', logLevel: 'silent' });
const { buildCase } = await vite.ssrLoadModule('/src/game/catalog.ts');
const { taskStatus } = await vite.ssrLoadModule('/src/game/engine.ts');
const { piecesOf } = await vite.ssrLoadModule('/src/game/theory.ts');
await vite.close();
const c = buildCase(ref, L);
const ps = piecesOf(c);
const answerOf = (t) => (t.kind === 'search' ? t.scene.items.map((i) => i.id) : t.kind === 'read' ? undefined : t.answer);

const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const errors = [];
async function page(id, name, tv) {
  const ctx = await browser.newContext({ viewport: tv ? { width: 1280, height: 720 } : { width: +(process.env.VW ?? 390), height: +(process.env.VH ?? 844) }, isMobile: !tv, hasTouch: !tv, deviceScaleFactor: SHOTS && !tv ? 2 : 1, locale: L, serviceWorkers: 'block' });
  await ctx.addInitScript(
    ([id, name, L]) => {
      localStorage.setItem('mc:gpu', '1');
      localStorage.setItem('mc:tvlite', '0');
      localStorage.setItem('murdercase:session', '{"guest":true}');
      if (!localStorage.getItem('murdercase:v1')) localStorage.setItem('murdercase:v1', JSON.stringify({ profile: { guide: 'off', playerId: id, name, lang: L, vibrate: false, sound: false }, badges: [], assigned: [] }));
    },
    [id, name, L],
  );
  ctx.setDefaultTimeout(60_000);
  const p = await ctx.newPage();
  p.on('pageerror', (e) => errors.push(`${name}: ${e.message}`));
  p.on('console', (m) => m.type() === 'error' && /React|validateDOM|hydrat/i.test(m.text()) && errors.push(`${name}: ${m.text().slice(0, 200)}`));
  return p;
}
const shot = async (p, n) => SHOTS && (await p.waitForTimeout(1500), await p.screenshot({ path: `${SHOTS}${n}.png` }));

const A = `rc-${Date.now().toString(36)}`;
const B = `${A}-b`;
// El forense, para Bea; lo demás, para Ana.
const who = (role) => (role === 'forensic' ? B : A);
let s = (await post({ playerId: A, action: { type: 'create', caseRef: ref, name: 'Ana' } })).state;
const code = s.code;
await post({ code, playerId: B, action: { type: 'join', name: 'Bea' } });
for (const role of ['inspector', 'forensic', 'csi', 'interrogator', 'analyst', 'archivist']) await post({ code, playerId: who(role), action: { type: 'role', role, take: true } });
s = (await post({ code, playerId: A, action: { type: 'start' } })).state;

const [a, b, tv] = await Promise.all([page(A, 'Ana'), page(B, 'Bea'), page('tele', 'Tele', true)]);
const openBench = async (p) => {
  await p.goto(`${BASE}/room/${code}`);
  await p.locator('.play-head').waitFor();
  await p.locator('[data-act="briefing-ok"]').click({ timeout: 4000 }).catch(() => {});
  await p.locator('[data-tab="accuse"], .tabbar button').last().click();
  await p.locator('[data-act="theory-open"]').click();
  await p.locator('.theory-list').waitFor();
};
await Promise.all([openBench(b), tv.goto(`${BASE}/tv/${code}`)]);
assert((await b.locator('[data-piece].locked').count()) === ps.length, `al empezar, las ${ps.length} piezas están cerradas`);
await shot(b, '1-cerradas');

for (let g = 0; g < 90; g++) {
  const t = c.tasks.find((x) => taskStatus(c, s, x) === 'open');
  if (!t) break;
  s = (await post({ code, playerId: who(t.role), action: { type: 'solve', taskId: t.id, answer: answerOf(t) } })).state;
}
assert(ps.every((p) => s.solved[p.task]), 'con las tareas resueltas se abren todas');
// La tele acaba con las pistas nuevas y los giros antes de la recreación.
await openBench(b);
await b.locator('.theory-stage canvas').first().waitFor();
const strike = (p) => p.evaluate(() => window.__recon?.script?.attack?.kind + (window.__recon?.script?.attack?.back ? '/b' : ''));
await b.waitForFunction(() => window.__recon, null, { timeout: 40_000 });
await shot(b, '2-vacia');
const mine = (id) => ps.filter((p) => who(p.role) === id);
const wrongOf = (p) => p.options.find((o) => o.id !== p.answer).id;
const tap = async (p, piece, v) => {
  await p.locator(`[data-piece="${piece.id}"] [data-opt="${v}"]`).click();
  await p.locator(`[data-piece="${piece.id}"] [data-opt="${v}"].on`).waitFor();
};
const first = mine(B)[0];
await tap(b, first, wrongOf(first));
await b.waitForTimeout(1200);
const k0 = await strike(b);
await shot(b, '3-mal');
for (const p of mine(B).slice(1)) await tap(b, p, p.answer);
assert(await b.locator('[data-act="theory-run"]').isDisabled(), 'sin todas las piezas no se puede reproducir') || true;
for (const p of mine(A)) assert((await b.locator(`[data-piece="${p.id}"] [data-opt]`).count()) === 0, `Bea no puede poner «${p.id}»: es de otro rol`);
if (mine(A).length) {
  await openBench(a);
  for (const p of mine(A)) await tap(a, p, p.answer);
  await a.close();
}
await tv.evaluate(() => (window.__saw = 0));
// El sello no asoma antes de la película: se apunta el estado de la escena en cuanto aparece.
await b.evaluate(() => {
  new MutationObserver(() => {
    if (window.__early === undefined && document.querySelector('[data-verdict]')) window.__early = document.querySelector('.theory-stage').dataset.play;
  }).observe(document.querySelector('.theory'), { childList: true, subtree: true });
});
await b.locator('[data-act="theory-run"]:not([disabled])').click();
await tv.locator('[data-tv-theory]').waitFor({ timeout: 60_000 });
for (const k of 'abc') SHOTS && (await tv.waitForTimeout(4500), await shot(tv, `4-tele-${k}`));
await b.locator('[data-verdict="wrong"]').waitFor({ timeout: 90_000 });
assert((await b.locator('[data-piece].bad').count()) === 1 && (await b.locator(`[data-piece="${first.id}"].bad`).count()) === 1, 'el móvil dice qué prueba contradice la escena');
assert((await b.evaluate(() => window.__early)) === 'end', 'el resultado sale al acabar la película, no antes');
await shot(b, '5-no-encaja');
await tv.locator('[data-tv-theory="wrong"]').waitFor({ timeout: 90_000 });
await shot(tv, '6-tele-no-encaja');
await tap(b, first, first.answer);
await b.waitForTimeout(1200);
assert(CASE === '*' || (await strike(b)) !== k0 || first.id !== 'how', 'al cambiar la pieza cambia la escena');
await shot(b, '7-bien');
await b.locator('[data-act="theory-run"]:not([disabled])').click();
await b.locator('[data-verdict="ok"]').waitFor({ timeout: 90_000 });
await shot(b, '8-encaja');
await tv.locator('[data-tv-theory="ok"]').waitFor({ timeout: 90_000 });
await shot(tv, '9-tele-encaja');
await b.keyboard.press('Escape');
await b.locator('[data-proven]').waitFor();
assert((await b.locator(`[data-theory="ok"]`).count()) === 1, 'el «cómo» queda demostrado en la acusación');
await tv.locator('[data-tv-theory]').waitFor({ state: 'detached', timeout: 20_000 });
await post({ code, playerId: A, action: { type: 'accuse', ...c.solution } });
await b.locator('.report').waitFor({ timeout: 60_000 }).catch(() => {});
if (errors.length) throw new Error(errors.join('\n'));
console.log('OK recreate');
await browser.close();
