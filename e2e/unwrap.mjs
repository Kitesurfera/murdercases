// Fase 77: conseguir el papel antes de leerlo. Recorre los documentos de archivo de varios casos: archivador, sobre,
// trozos y polvo, con el dedo y con el teclado; y comprueba que al recargar no hay que repetirlo.
// Uso: arranca `npm run dev` y luego `node e2e/unwrap.mjs` (SHOTS=carpeta/; L=es; VW, VH; CASES=id,semilla).
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
import { createServer } from 'vite';
import { getPaper, readDoc } from './deskSolver.mjs';

const { chromium } = createRequire(import.meta.url)('playwright');
const BASE = process.env.BASE_URL ?? 'http://127.0.0.1:5173';
const L = process.env.L ?? 'es';
const viewport = { width: +(process.env.VW ?? 390), height: +(process.env.VH ?? 844) };
const SHOTS = process.env.SHOTS;
if (SHOTS) mkdirSync(SHOTS.replace(/[^/]*$/, ''), { recursive: true });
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
const { unwrapOf } = await vite.ssrLoadModule('/src/game/unwrap.ts');
const { keyHunt } = await vite.ssrLoadModule('/src/game/keyline.ts');
await vite.close();
const answerOf = (t) => (t.kind === 'search' ? t.scene.items.map((i) => i.id) : t.kind === 'read' ? undefined : t.answer);

const browser = await chromium.launch();
const errors = [];
const done = [];
try {
  for (const id of (process.env.CASES ?? '504,relojero-2').split(',')) {
    const ref = /^\d+$/.test(id) ? { id: `gen-${(+id).toString(36)}`, gen: { seed: +id, difficulty: +(process.env.D ?? 3), minutes: 60, v: 13 } } : { id };
    const c = buildCase(ref, L);
    const A = `uw-${Date.now().toString(36)}`;
    let s = (await post({ playerId: A, action: { type: 'create', caseRef: ref, name: 'Ana' } })).state;
    const code = s.code;
    await post({ code, playerId: `${A}-b`, action: { type: 'join', name: 'Bea' } });
    for (const role of ['inspector', 'forensic', 'csi', 'interrogator', 'analyst', 'archivist']) await post({ code, playerId: A, action: { type: 'role', role, take: true } });
    s = (await post({ code, playerId: A, action: { type: 'start' } })).state;
    const ctx = await browser.newContext({ viewport, isMobile: true, hasTouch: true, deviceScaleFactor: SHOTS ? 2 : 1, locale: L, serviceWorkers: 'block' });
    await ctx.addInitScript(
      ([id, L]) => {
        if (location.protocol === 'about:') return;
        localStorage.setItem('murdercase:session', '{"guest":true}');
        if (!localStorage.getItem('murdercase:v1')) localStorage.setItem('murdercase:v1', JSON.stringify({ profile: { guide: 'off', playerId: id, name: 'Ana', lang: L, vibrate: false, sound: false }, badges: [], assigned: [] }));
      },
      [A, L],
    );
    const page = await ctx.newPage();
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (m) => m.type() === 'error' && /React|validateDOM|hydrat|nest/i.test(m.text()) && errors.push(m.text().slice(0, 200)));
    const want = c.tasks.filter((t) => unwrapOf(c, t)).slice(0, +(process.env.MAX ?? 4));
    for (const [n, t] of want.entries()) {
      for (let g = 0; g < 90 && taskStatus(c, s, t) !== 'open'; g++) {
        const x = c.tasks.find((x) => x.id !== t.id && !want.includes(x) && taskStatus(c, s, x) === 'open') ?? c.tasks.find((x) => taskStatus(c, s, x) === 'open');
        assert(x, `${id}: se llega a «${t.title}»`);
        s = (await post({ code, playerId: A, action: { type: 'solve', taskId: x.id, answer: answerOf(x) } })).state;
      }
      const open = async () => {
        await page.goto(`${BASE}/room/${code}`);
        await page.locator('.play-head').waitFor();
        await page.locator('[data-act="briefing-ok"]').click({ timeout: 1500 }).catch(() => {});
        // Al recargar, la hoja que estaba abierta vuelve sola; si no, se abre desde su rol.
        const mine = page.locator(`.sheet [data-task="${t.id}"]`);
        const card = page.locator(`.task-card.open[data-task="${t.id}"]`);
        await page.waitForTimeout(700);
        for (let i = 0; i < 40 && !(await mine.count()); i++) {
          if (await page.locator('.sheet .icon-btn').count()) await page.locator('.sheet .icon-btn').first().click({ timeout: 1500 }).catch(() => {});
          else if (await card.isVisible().catch(() => false)) await card.click({ timeout: 1500 }).catch(() => {});
          else await page.locator('.role-chips .chip').nth(i % 6).click({ timeout: 1500 }).catch(() => {});
          await page.waitForTimeout(150);
        }
        await mine.waitFor();
      };
      if (!(await page.locator(`.sheet [data-uw]`).count())) await open();
      const sheet = page.locator('.sheet');
      const kind = unwrapOf(c, t);
      const shot = async (k, i) => {
        const wide = await sheet.evaluate((el) => [...el.querySelectorAll('.uw, .uw *')].every((e) => e.closest('.uw-table, svg') || e.getBoundingClientRect().right <= innerWidth + 1));
        assert(wide, `${id}/${t.id}: ${k} cabe a lo ancho`);
        if (SHOTS) await page.screenshot({ path: `${SHOTS}${id}-${n}-${k}-${i}.png` });
      };
      await sheet.locator(`[data-uw="${kind}"]`).waitFor();
      if (id === '504' || n % 2 === 0) assert((await getPaper(sheet, { onStage: shot, clumsy: true })) === kind, `${id}/${t.id}: ${kind}`);
      else {
        // Con el teclado.
        for (let i = 0; i < 40 && (await sheet.locator('[data-uw]').count()); i++) {
          const el = { drawer: sheet.locator('.uw-folders .it, [data-drawer]').nth(i % 3), envelope: sheet.locator('[data-act="knife"]'), torn: sheet.locator('[data-ok="0"]').first(), dust: sheet.locator('[data-act="wipe"]') }[kind];
          await el.focus({ timeout: 400 }).catch(() => {});
          await page.keyboard.press(kind === 'envelope' ? 'ArrowRight' : 'Enter');
          await page.waitForTimeout(80);
        }
        await sheet.locator('[data-uw]').waitFor({ state: 'detached', timeout: 5000 });
      }
      await open();
      assert(!(await sheet.locator('[data-uw]').count()), `${id}/${t.id}: al recargar, el papel ya está`);
      await readDoc(sheet, keyHunt(c, t));
      for (let i = 0; i < 40; i++) {
        s = (await (await fetch(`${BASE}/api/game?code=${code}`)).json()).state;
        if (s.solved[t.id]) break;
        await page.waitForTimeout(150);
      }
      assert(s.solved[t.id], `${id}/${t.id}: resuelta`);
      await page.goto('about:blank');
      done.push(kind);
      console.log(`  ✓ ${id} · ${t.title}: ${kind}`);
    }
    await ctx.close();
  }
  assert(!errors.length, `sin errores de página: ${errors.join(' | ')}`);
  console.log(`OK: papeles conseguidos (${done.join(', ')})`);
} finally {
  await browser.close();
}
