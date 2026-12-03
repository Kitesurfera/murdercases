// Prueba de las tareas de balística (fase 16) en casos generados con disparo: uno fácil (la app hace las
// cuentas, sin ventana), uno intermedio (ventana; herida sin tatuaje que medir) y uno difícil (inclinómetro,
// tangentes e interpolación a mano). Uso: `npm run dev` y luego `npm run e2e:ballistics` (SHOTS=1 para fotos).
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
import { createServer } from 'vite';
import { solveGunshot, solveTrajectory } from './ballisticsSolver.mjs';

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
const B = await vite.ssrLoadModule('/src/game/ballistics.ts');

/** Primer caso generado con disparo de esa dificultad cuya herida cumpla `want`. */
function findCase(difficulty, want) {
  for (let seed = 1; seed < 2000; seed++) {
    const gen = { seed, difficulty, minutes: [20, 40, 60, 90][difficulty - 1], v: 3 };
    const ref = { id: `gen-${seed.toString(36)}`, gen };
    const c = buildCase(ref, 'es');
    const gs = c.tasks.find((t) => t.kind === 'gunshot');
    if (gs && want(B.rangeLayout(gs.range).kind)) return { ref, c };
  }
  throw new Error(`sin caso de disparo de dificultad ${difficulty}`);
}

const measurable = (k) => k === 'close' || k === 'intermediate';
const browser = await chromium.launch();
try {
  for (const [difficulty, want] of [
    [1, measurable],
    [2, (k) => !measurable(k)],
    [3, measurable],
  ]) {
    const { ref, c } = findCase(difficulty, want);
    const A = `gun-test-${ref.gen.seed}-${difficulty}`;
    const created = await post({ playerId: A, action: { type: 'create', caseRef: ref, name: 'Ana' } });
    const code = created.state.code;
    await post({ code, playerId: `${A}-b`, action: { type: 'join', name: 'Bea' } });
    for (const r of ['inspector', 'forensic', 'csi', 'interrogator', 'analyst', 'archivist']) await post({ code, playerId: A, action: { type: 'role', role: r, take: true } });
    await post({ code, playerId: A, action: { type: 'start' } });
    const traj = c.tasks.find((t) => t.kind === 'trajectory');
    const gs = c.tasks.find((t) => t.kind === 'gunshot');
    for (const t of [traj, gs])
      for (const req of t.requires ?? []) {
        const r = c.tasks.find((x) => x.id === req);
        await post({ code, playerId: A, action: { type: 'solve', taskId: r.id, answer: r.answer } });
      }

    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 1, locale: 'es-ES' });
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

    // Criminalista: trayectorias
    const lay = B.trajectoryLayout(traj.room, traj.gun);
    const spot = B.shooterSpot(lay.holes);
    await page.locator('.role-chips .chip', { hasText: 'Criminalista' }).click();
    await page.locator(`.task-card.open[data-task="${traj.id}"]`).click();
    await solveTrajectory(page, traj, lay, spot, B, { label: `bala-${difficulty}`, check3d: difficulty === 2, assert, shot });
    await page.keyboard.press('Escape');
    await page.locator('.sheet').waitFor({ state: 'detached', timeout: 4000 }).catch(() => {});

    // Forense: distancia de disparo
    const rl = B.rangeLayout(gs.range);
    await page.locator('.role-chips .chip', { hasText: 'Forense' }).click();
    await page.locator(`.task-card.open[data-task="${gs.id}"]`).click();
    await solveGunshot(page, gs, rl, B, { label: `disparo-${difficulty}`, assert, shot });

    const state = await (await fetch(`${BASE}/api/game?code=${code}`)).json();
    assert(state.state.solved[traj.id] && state.state.solved[gs.id], 'las dos tareas quedan resueltas');
    assert(!state.state.mistakes, 'sin errores');
    assert(errors.length === 0, `errores: ${errors.join(' | ')}`);
    console.log(
      `OK: dificultad ${difficulty} (caso ${ref.gen.seed}) · trayectorias ${traj.gun.calc}, ${lay.holes.length} orificios${lay.glass ? ', ventana' : ''} → ${traj.answer} · distancia ${gs.range.calc}, ${rl.kind} (${gs.range.cm} cm, ${gs.range.weapon}) → ${gs.answer}.`,
    );
    await ctx.close();
  }
} finally {
  await browser.close();
  await vite.close();
}
