// Prueba de la hora de la muerte (fase 19) en casos generados v4: Inspector (la app traza el nomograma) y Leyenda
// (factor, escalas, regla, arco, lectura y filas de los signos a mano). Después, la ventana llega a la cronología.
// Uso: `npm run dev` y luego `npm run e2e:deathtime` (SHOTS=1 para fotos, también a lo ancho).
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
import { createServer } from 'vite';
import { solveDeathTime } from './deathSolver.mjs';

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
const DT = await vite.ssrLoadModule('/src/game/deathtime.ts');
const { formatClock } = await vite.ssrLoadModule('/src/game/gen/index.ts');

const browser = await chromium.launch();
try {
  for (const [difficulty, seed, viewport] of [
    [3, 4242, { width: 390, height: 844 }],
    [4, 1929, { width: 390, height: 844 }],
    [4, 77, { width: 1280, height: 800 }],
  ]) {
    const gen = { seed, difficulty, minutes: difficulty === 3 ? 60 : 90, v: 4 };
    const ref = { id: `gen-${seed.toString(36)}`, gen };
    const c = buildCase(ref, 'es');
    const task = c.tasks.find((t) => t.kind === 'deathtime');
    assert(task && task.death.calc === (difficulty >= 4 ? 'manual' : 'auto'), `caso v4 de dificultad ${difficulty} con la tarea`);
    const A = `tod-test-${seed}-${difficulty}-${viewport.width}`;
    const code = (await post({ playerId: A, action: { type: 'create', caseRef: ref, name: 'Ana' } })).state.code;
    await post({ code, playerId: `${A}-b`, action: { type: 'join', name: 'Bea' } });
    for (const r of ['inspector', 'forensic', 'csi', 'interrogator', 'analyst', 'archivist']) await post({ code, playerId: A, action: { type: 'role', role: r, take: true } });
    await post({ code, playerId: A, action: { type: 'start' } });
    for (const req of task.requires ?? []) {
      const r = c.tasks.find((x) => x.id === req);
      await post({ code, playerId: A, action: { type: 'solve', taskId: r.id, answer: r.answer } });
    }

    const ctx = await browser.newContext({ viewport, isMobile: viewport.width < 600, hasTouch: true, deviceScaleFactor: 1, locale: 'es-ES' });
    const page = await ctx.newPage();
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.addInitScript((id) => {
      localStorage.setItem('murdercase:session', '{"guest":true}');
      localStorage.setItem('murdercase:v1', JSON.stringify({ profile: { playerId: id, name: 'Ana', lang: 'es', vibrate: false }, badges: [], assigned: [] }));
    }, A);
    const shot = process.env.SHOTS ? (p, name) => p.screenshot({ path: `${SHOTS}${name}.png` }) : async () => {};
    await page.goto(`${BASE}/room/${code}`);
    await page.locator('.play-head').waitFor();
    await page.locator('[data-act="briefing-ok"]').click({ timeout: 4000 }).catch(() => {});
    await page.locator('.role-chips .chip', { hasText: 'Forense' }).click();
    await page.locator(`.task-card.open[data-task="${task.id}"]`).click();
    const label = `muerte-${difficulty}-${viewport.width}`;
    await solveDeathTime(page, task, DT, { label, shot, assert });

    const state = (await (await fetch(`${BASE}/api/game?code=${code}`)).json()).state;
    assert(state.solved[task.id], 'la tarea queda resuelta');
    assert(!state.errs?.[task.id], 'sin fallos en la respuesta');
    // La ventana va a la pista y a la cronología de la partida.
    const w = DT.deathWindow(task.death);
    const clue = c.clues['c-tod'];
    assert(clue.time === w.from && clue.until === w.to, 'la pista lleva la ventana');
    const from = formatClock(w.from, 'es');
    const to = formatClock(w.to, 'es');
    const revealed = await page.locator('.sheet .revealed').textContent();
    assert(revealed.includes(from) && revealed.includes(to), `la pista dice ${from}–${to}: ${revealed}`);
    assert(errors.length === 0, `errores: ${errors.join(' | ')}`);
    const rd = DT.nomogramReading(task.death);
    console.log(
      `OK: dificultad ${difficulty} (${viewport.width} px, caso ${seed}) · ${task.death.calc} · ${task.death.rectal} °C / ${task.death.ambient} °C / ${task.death.weight} kg (${task.death.cover}) → ${rd.hours} ± ${rd.limit} h · ${task.death.signs.length} signos → ${from}–${to}`,
    );
    await ctx.close();
  }
} finally {
  await browser.close();
  await vite.close();
}
