// Banco de capturas de las tareas de investigación: fotografía cada minijuego tal cual lo ve el
// jugador, a tamaño iPhone 15, para comparar antes/después en las pasadas de realismo visual.
// Uso:  arranca `npm run dev`  y luego
//   SET=tox,enf,antenna,insects,shoe,blood,trajectory,gunshot,deathtime,composite \
//   LABEL=before  OUT=/ruta/salida  node e2e/shots-tasks.mjs
// Variables: SET (kinds separados por coma), LABEL (subcarpeta, p.ej. before/after), DIFF (1..4, def 4),
//   OUT (carpeta base), MINUTES (def 90), MAXSEED (def 40000).
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
import { createServer } from 'vite';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const BASE = process.env.BASE_URL ?? 'http://127.0.0.1:5173';
const LABEL = process.env.LABEL ?? 'before';
const OUT = `${process.env.OUT ?? '/tmp/shots'}/${LABEL}/`;
mkdirSync(OUT, { recursive: true });
const DIFF = Number(process.env.DIFF ?? 4);
const MINUTES = Number(process.env.MINUTES ?? 90);
const MAXSEED = Number(process.env.MAXSEED ?? 40000);
const LANG = 'es';
const SET = (process.env.SET ?? 'tox,enf,antenna,insects,shoe,blood,trajectory,gunshot,deathtime,composite').split(',').map((s) => s.trim()).filter(Boolean);

const vite = await createServer({ server: { middlewareMode: true, hmr: false }, appType: 'custom', logLevel: 'silent' });
const { buildCase } = await vite.ssrLoadModule('/src/game/catalog.ts');

const post = async (body) =>
  (await fetch(`${BASE}/api/game`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })).json();
const ROLES = ['inspector', 'forensic', 'csi', 'interrogator', 'analyst', 'archivist'];
const ME = 'shots-player-a';

// Busca una semilla cuyo caso (nivel DIFF, v9) contenga una tarea de ese tipo.
function findCase(kind) {
  for (let seed = 1000; seed < 1000 + MAXSEED; seed++) {
    const ref = { id: `gen-${seed.toString(36)}`, gen: { seed, difficulty: DIFF, minutes: MINUTES, v: 9 } };
    const k = buildCase(ref, LANG);
    const task = k.tasks.find((t) => t.kind === kind);
    if (task) return { ref, k, task };
  }
  return null;
}

async function room(caseRef) {
  const c = await post({ playerId: ME, action: { type: 'create', caseRef, name: 'Ana' } });
  const code = c.state.code;
  await post({ code, playerId: 'shots-player-b', action: { type: 'join', name: 'Bea' } });
  for (const r of ROLES) await post({ code, playerId: ME, action: { type: 'role', role: r, take: true } });
  await post({ code, playerId: ME, action: { type: 'start' } });
  return code;
}

const browser = await chromium.launch();
const ctx = await browser.newContext({
  viewport: { width: 393, height: 852 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2,
  locale: 'es-ES', permissions: ['camera', 'accelerometer', 'gyroscope'],
});
await ctx.addInitScript(() => {
  localStorage.setItem('murdercase:session', '{"guest":true}');
  if (!localStorage.getItem('murdercase:v1'))
    localStorage.setItem('murdercase:v1', JSON.stringify({ profile: { playerId: 'shots-player-a', name: 'Ana', lang: 'es', vibrate: true }, badges: [], assigned: [], records: [] }));
});
const page = await ctx.newPage();

for (const kind of SET) {
  const found = findCase(kind);
  if (!found) { console.log(`✗ ${kind}: sin semilla en ${MAXSEED}`); continue; }
  const { ref, k, task } = found;
  const code = await room(ref);

  const solved = new Set();
  const solvePrereqs = async (taskId) => {
    const t = k.tasks.find((x) => x.id === taskId);
    for (const dep of t.requires ?? []) {
      if (solved.has(dep)) continue;
      await solvePrereqs(dep);
      const rq = k.tasks.find((x) => x.id === dep);
      await post({ code, playerId: ME, action: { type: 'solve', taskId: dep, answer: rq.kind === 'read' ? undefined : rq.answer } });
      solved.add(dep);
    }
  };
  await solvePrereqs(task.id);

  const clearModals = async () => {
    for (let i = 0; i < 4; i++) {
      if (!(await page.locator('.sheet-backdrop').count())) return;
      await page.keyboard.press('Escape').catch(() => {});
      await page.waitForTimeout(250);
    }
  };

  try {
    await page.goto(`${BASE}/room/${code}`);
    await page.locator('.play-head').waitFor();
    await page.locator('[data-act="briefing-ok"]').click({ timeout: 3000 }).catch(() => {});
    await clearModals();
    await page.locator('.role-chips .chip').nth(ROLES.indexOf(task.role)).click();
    await page.waitForTimeout(350);
    await page.locator(`.task-card.open[data-task="${task.id}"]`).click();
    await page.locator('.sheet').waitFor();
    await page.waitForTimeout(800);
    await page.screenshot({ path: `${OUT}${kind}.png` });
    console.log(`✓ ${kind}  (${task.role} · ${task.id} · ${ref.id})`);
    await clearModals();
  } catch (e) {
    console.log(`✗ ${kind}: ${String(e).split('\n')[0]}`);
  }
}

await browser.close();
await vite.close();
console.log(`\nPNG en ${OUT}`);
