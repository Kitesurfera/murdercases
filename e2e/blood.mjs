// Prueba de la tarea de manchas de sangre (fase 15) en dos casos generados: uno fácil (la app hace las
// cuentas) y uno difícil (ángulos y alturas a mano, con la calculadora). Uso: `npm run dev` y luego
// `npm run e2e:blood` (SHOTS=1 para fotos; SHOTS=fig, solo la figura de cada paso).
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
import { createServer } from 'vite';
import { shooter } from './shotFig.mjs';
import { solveBlood } from './bloodSolver.mjs';

const { chromium } = createRequire(import.meta.url)('playwright');
const BASE = process.env.BASE_URL ?? 'http://127.0.0.1:5173';
const SHOTS = new URL('./shots/', import.meta.url).pathname;
mkdirSync(SHOTS, { recursive: true });

const post = async (body) =>
  (await fetch(`${BASE}/api/game`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })).json();
function assert(c, m) {
  if (!c) throw new Error(`ASSERT: ${m}`);
}

const vite = await createServer({ server: { middlewareMode: true, hmr: false }, appType: 'custom', logLevel: 'silent' });
const { buildCase } = await vite.ssrLoadModule('/src/game/catalog.ts');
const { bloodLayout, convergence } = await vite.ssrLoadModule('/src/game/blood.ts');

const browser = await chromium.launch();
try {
  for (const [seed, difficulty] of [
    [13, 1],
    [9, 3],
  ]) {
    const gen = { seed, difficulty, minutes: difficulty === 1 ? 20 : 60, v: 2 };
    const ref = { id: `gen-${seed.toString(36)}`, gen };
    const c = buildCase(ref, 'es');
    const task = c.tasks.find((t) => t.kind === 'blood');
    assert(task, `el caso ${seed}/${difficulty} tiene manchas de sangre`);
    const lay = bloodLayout(task.room, task.blood);
    const conv = convergence(lay.stains);

    const A = `blood-test-${seed}-${difficulty}`;
    const created = await post({ playerId: A, action: { type: 'create', caseRef: ref, name: 'Ana' } });
    const code = created.state.code;
    await post({ code, playerId: `${A}-b`, action: { type: 'join', name: 'Bea' } });
    for (const r of ['inspector', 'forensic', 'csi', 'interrogator', 'analyst', 'archivist']) await post({ code, playerId: A, action: { type: 'role', role: r, take: true } });
    await post({ code, playerId: A, action: { type: 'start' } });
    for (const req of task.requires ?? []) {
      const t = c.tasks.find((x) => x.id === req);
      await post({ code, playerId: A, action: { type: 'solve', taskId: t.id, answer: t.answer } });
    }

    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 1, locale: 'es-ES' });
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
    await page.locator('.role-chips .chip', { hasText: 'Forense' }).click();
    await page.locator(`.task-card.open[data-task="${task.id}"]`).click();
    const label = `sangre-${task.blood.calc}`;
    await solveBlood(page, task, lay, conv, {
      label,
      check3d: difficulty === 1,
      assert,
      shot: shooter(SHOTS),
    });
    const state = await (await fetch(`${BASE}/api/game?code=${code}`)).json();
    assert(state.state.solved[task.id], 'la tarea queda resuelta');
    assert(!state.state.mistakes, 'sin errores');
    assert(errors.length === 0, `errores: ${errors.join(' | ')}`);
    console.log(`OK: manchas de sangre (${task.blood.calc}), ${lay.stains.length} manchas, respuesta ${task.answer}.`);
    await ctx.close();
  }
} finally {
  await browser.close();
  await vite.close();
}
