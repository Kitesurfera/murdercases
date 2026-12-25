// Banco de capturas de las tareas de investigación: fotografía cada minijuego tal cual lo ve el
// jugador, a tamaño iPhone 15, para comparar antes/después en las pasadas de realismo visual.
// Uso:  arranca `npm run dev`  y luego
//   SET=tox,enf,antenna,insects,shoe,blood,trajectory,gunshot,deathtime,composite \
//   LABEL=before  OUT=/ruta/salida  node e2e/shots-tasks.mjs
// También guarda kind-fig.png con solo la figura principal (calibre, foto, documento…).
// Variables: SET (kinds separados por coma), LABEL (subcarpeta, p.ej. before/after), DIFF (1..4, def 4),
//   OUT (carpeta base), MINUTES (def 90), MAXSEED (def 40000).
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
import { createServer } from 'vite';
import { shooter } from './shotFig.mjs';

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
    localStorage.setItem('murdercase:v1', JSON.stringify({ profile: { guide: 'off', playerId: 'shots-player-a', name: 'Ana', lang: 'es', vibrate: true }, badges: [], assigned: [], records: [] }));
});
const page = await ctx.newPage();
// Además de la pantalla entera, la figura principal de la tarea encuadrada (kind-fig.png).
const figShot = shooter(OUT, 'fig');
// Ajustes previos por tipo para que la foto enseñe lo interesante (p.ej. un fotograma con alguien).
const PREP = {
  frames: async (task) => {
    const i = task.frames.findIndex((f) => f.fig);
    if (i > 0) await page.locator('[data-act="scrub"]').fill(String(i));
  },
  // Dos preguntas hechas, para que se vea la tira del polígrafo reaccionar.
  interview: async () => {
    for (let k = 0; k < 2; k++) await page.locator('.questions [data-q]').last().click().catch(() => {});
    await page.waitForTimeout(400);
    await page.locator('.polygraph').scrollIntoViewIfNeeded().catch(() => {});
  },
  // Lámpara casi rasante: se ven las manchas de grasa del patrón.
  pattern: async () => {
    await page.locator('.dig-lamp input[type="range"]').fill('75').catch(() => {});
    await page.waitForTimeout(300);
  },
  // LIT=1: encuentra todo para ver la escena iluminada.
  search: async () => {
    if (!process.env.LIT) return;
    await page.locator('[data-act="flat"]').click().catch(() => {});
    await page.locator('[data-act="uv"]').click().catch(() => {});
    for (const b of await page.locator('.scene .evidence').all()) await b.click({ force: true }).catch(() => {});
    await page.locator('[data-act="uv"]').click().catch(() => {});
    for (const b of await page.locator('.scene .evidence:not(.found)').all()) await b.click({ force: true }).catch(() => {});
    await page.waitForTimeout(600);
  },
};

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
      const answer = rq.kind === 'read' ? undefined : rq.kind === 'search' ? rq.scene.items.map((i) => i.id) : rq.answer;
      await post({ code, playerId: ME, action: { type: 'solve', taskId: dep, answer } });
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
    await PREP[kind]?.(task);
    await page.screenshot({ path: `${OUT}${kind}.png` });
    await figShot(page, `${kind}-fig`);
    console.log(`✓ ${kind}  (${task.role} · ${task.id} · ${ref.id})`);
    await clearModals();
  } catch (e) {
    console.log(`✗ ${kind}: ${String(e).split('\n')[0]}`);
  }
}

await browser.close();
await vite.close();
console.log(`\nPNG en ${OUT}`);
