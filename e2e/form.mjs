// Fase 80: el informe con huecos, con dos móviles y una tele. Cerrado hasta tener las pruebas, se rellena entre los dos
// (lo que pone uno lo ve el otro), se presenta con tres fallos y con uno, la tele lo lee y la acusación sale rellena; al
// final, la hoja corregida y sus puntos. Con las comprobaciones de la auditoría en cada pantalla.
// Uso: arranca `npm run dev` y luego `node e2e/form.mjs` (SHOTS=carpeta/; L=es; VW, VH; CASE=id o semilla-nivel; TV=0).
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
import { createServer } from 'vite';
import { chromium } from './browser.mjs';
import { makeCheck, report } from './auditCheck.mjs';

const BASE = process.env.BASE_URL ?? 'http://127.0.0.1:5173';
const L = process.env.L ?? 'es';
const viewport = { width: +(process.env.VW ?? 390), height: +(process.env.VH ?? 844) };
const SHOTS = process.env.SHOTS;
const OUT = SHOTS ?? new URL('./shots/form/', import.meta.url).pathname;
mkdirSync(OUT.replace(/[^/]*$/, ''), { recursive: true });
const CASE = process.env.CASE ?? 'jaque-mate';
const g = /^(\d+)-(\d)$/.exec(CASE);
const ref = g ? { id: `gen-${(+g[1]).toString(36)}`, gen: { seed: +g[1], difficulty: +g[2], minutes: 60, v: 13 } } : { id: CASE };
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
const { taskStatus } = await vite.ssrLoadModule('/src/game/engine.ts');
const { formOf, formNeeds, FORM_POINTS } = await vite.ssrLoadModule('/src/game/form.ts');
await vite.close();
const c = buildCase(ref, L);
const form = formOf(c);
const answerOf = (t) => (t.kind === 'search' ? t.scene.items.map((i) => i.id) : t.kind === 'read' ? undefined : t.answer);

const issues = [];
const check = makeCheck({ OUT, AXE: createRequire(import.meta.url).resolve('axe-core/axe.min.js'), note: (vp, screen, kind, detail) => issues.push({ vp, screen, kind, detail }) });
const vp = `${viewport.width}-${L}`;
const errors = [];
const browser = await chromium.launch();
const open = async (id, name, tv) => {
  const ctx = await browser.newContext(tv ? { viewport: { width: 1280, height: 720 }, locale: L, serviceWorkers: 'block' } : { viewport, isMobile: true, hasTouch: true, deviceScaleFactor: SHOTS ? 2 : 1, locale: L, serviceWorkers: 'block' });
  await ctx.addInitScript(
    ([id, name, L]) => {
      if (location.protocol === 'about:') return;
      localStorage.setItem('murdercase:session', '{"guest":true}');
      if (!localStorage.getItem('murdercase:v1')) localStorage.setItem('murdercase:v1', JSON.stringify({ profile: { guide: 'off', playerId: id, name, lang: L, vibrate: false, sound: false }, badges: [], assigned: [] }));
    },
    [id, name, L],
  );
  ctx.setDefaultTimeout(25_000);
  const page = await ctx.newPage();
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && /React|validateDOM|hydrat|nest/i.test(m.text()) && errors.push(m.text().slice(0, 200)));
  return page;
};

try {
  const A = `fo-${Date.now().toString(36)}`;
  const B = `${A}-b`;
  let s = (await post({ playerId: A, action: { type: 'create', caseRef: ref, name: 'Ana' } })).state;
  const code = s.code;
  await post({ code, playerId: B, action: { type: 'join', name: 'Bea' } });
  await post({ code, playerId: A, action: { type: 'role', role: 'inspector', take: true } });
  s = (await post({ code, playerId: A, action: { type: 'start' } })).state;
  const who = (t) => s.players.find((p) => p.roles.includes(t.role)).id;
  const [a, b, tv] = await Promise.all([open(A, 'Ana'), open(B, 'Bea'), process.env.TV === '0' ? null : open('tele', 'Tele', true)]);
  const accuse = async (p) => {
    await p.goto(`${BASE}/room/${code}`);
    await p.locator('.play-head').waitFor();
    await p.locator('[data-act="briefing-ok"]').click({ timeout: 2500 }).catch(() => {});
    for (let i = 0; i < 8 && (await p.locator('[data-twist-card]').count()); i++) await p.locator('[data-twist-card]').click({ timeout: 1500 }).catch(() => {});
    await p.locator('.tabbar button').last().click();
    await p.locator('.cf-card').waitFor();
  };
  await accuse(a);
  assert((await a.locator('[data-form="closed"] [data-need]').count()) === formNeeds(c, s).length, 'cerrado: dice qué tareas faltan');
  await a.locator('.cf-card').scrollIntoViewIfNeeded();
  await check(a, vp, 'cerrado');

  for (let i = 0; i < 90; i++) {
    const t = c.tasks.find((x) => taskStatus(c, s, x) === 'open');
    if (!t) break;
    s = (await post({ code, playerId: who(t), action: { type: 'solve', taskId: t.id, answer: answerOf(t) } })).state;
  }
  await Promise.all([accuse(a), accuse(b), tv?.goto(`${BASE}/tv/${code}`)]);
  for (const p of [a, b]) await p.locator('[data-act="form-open"]').click();
  for (const p of [a, b]) await p.locator('.cf-paper').waitFor();
  assert(await a.locator('[data-act="form-read"]').isDisabled(), 'a medias no se presenta');
  const put = async (p, id, good) => {
    const x = form.blanks.find((y) => y.id === id);
    const v = good ? x.right[0] : x.options.find((o) => !x.right.includes(o) && (id.length > 5 || id === 'proof' ? o !== '-' : true));
    const opt = p.locator(`.cf-opts [data-opt="${v}"]`);
    if (!(await opt.count())) await p.locator(`[data-blank="${id}"]`).click();
    if (id === 'who' && good) await p.waitForTimeout(100);
    await opt.click();
    await p.locator('.cf-opts').waitFor({ state: 'detached' });
    await p.locator(`[data-blank="${id}"].set`).waitFor();
  };
  await a.locator('[data-blank="proof"]').click();
  await a.locator('[data-blank="proof"]').scrollIntoViewIfNeeded();
  await check(a, vp, 'opciones');
  // Entre los dos: Ana lo de arriba y Bea lo de los sospechosos, con tres fallos.
  const ids = form.blanks.map((x) => x.id);
  await put(a, 'proof', false);
  await put(a, 'who', true);
  await put(a, 'how', false);
  await put(a, 'why', false);
  for (const id of ids.slice(4)) await put(b, id, true);
  await a.locator(`[data-blank="${ids.at(-1)}"].set`).waitFor();
  await a.locator('.cf').evaluate((x) => x.scrollIntoView());
  await check(a, vp, 'relleno');
  if (tv) for (let i = 0; i < 40 && (await tv.locator('.spotlight, [data-twist]').count()); i++) await tv.waitForTimeout(500);
  await a.locator('[data-act="form-read"]:not([disabled])').click();
  await a.locator('[data-form-verdict="many"]').waitFor();
  if (tv) {
    await tv.locator('[data-tv-form="many"]').waitFor();
    await tv.waitForTimeout(500);
    await tv.screenshot({ path: `${OUT}tele-${L}-1.png` });
    const box = await tv.evaluate(() => [...document.querySelectorAll('.tv-form .cf-paper, .tv-form h2')].map((e) => e.getBoundingClientRect()).every((r) => r.left >= 0 && r.top >= 0 && r.right <= innerWidth && r.bottom <= innerHeight));
    assert(box, 'la hoja cabe entera en la tele');
  }
  assert((await a.locator('.cf .bad, .cf .good').count()) === 0, 'no dice cuáles están mal');
  await a.waitForTimeout(600);
  await check(a, vp, 'muchos');
  await put(b, 'why', true);
  await put(b, 'proof', true);
  await b.locator('[data-act="form-read"]:not([disabled])').click();
  await a.locator('[data-form-verdict="few"]').waitFor();
  await a.waitForTimeout(600);
  await a.screenshot({ path: `${OUT}${vp}-pocos.png` });
  assert((await a.locator('.cf .bad, .cf .good').count()) === 0, 'con dos o menos, tampoco');
  // La acusación sale con lo del informe.
  await a.locator('.sheet .icon-btn').first().click();
  await a.locator('[data-from-form]').waitFor();
  await a.locator('[data-from-form]').scrollIntoViewIfNeeded();
  assert((await a.locator('.pick-suspects .picked').count()) === 1, 'el acusado viene puesto');
  await check(a, vp, 'acusar');
  await a.locator('.accuse > .btn-danger').click();
  await a.locator('[data-act="confirm-ok"]').click();
  const review = a.locator('[data-form-review]');
  await review.waitFor({ timeout: 60_000 });
  const n = form.blanks.length - 1;
  assert((await review.getAttribute('data-form-review')) === String(n), 'la hoja corregida cuenta los buenos');
  await review.locator('summary').click();
  assert((await review.locator('.cf-field.bad').count()) === 1 && (await review.locator('.cf-right').count()) === 1, 'y dice cuál estaba mal y qué era');
  assert((await a.locator('[data-form-points]').innerText()).includes(String(n * FORM_POINTS)), 'con sus puntos');
  await review.scrollIntoViewIfNeeded();
  await check(a, vp, 'corregido');
  assert(!errors.length, errors.join('\n'));
  if (issues.length) console.log(report(issues));
  assert(!issues.length, `${issues.length} incidencias`);
  console.log(`OK form (${CASE}, ${vp})`);
} finally {
  await browser.close();
}
