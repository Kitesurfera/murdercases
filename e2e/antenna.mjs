// Prueba de las antenas de telefonía (fase 26) en casos generados v8: el analista cruza el sector y la distancia (por el
// avance de tiempo) de tres antenas para situar el móvil del culpable en la escena. A mano en Inspector y Leyenda.
// Uso: `npm run dev` y luego `npm run e2e:antenna` (SHOTS=1 para fotos, también a lo ancho).
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
import { createServer } from 'vite';
import { solveAntenna } from './antennaSolver.mjs';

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
const ANT = await vite.ssrLoadModule('/src/game/antenna.ts');
const { buildSkeleton, usesAntenna } = await vite.ssrLoadModule('/src/game/gen/skeleton.ts');
const { STRINGS } = await vite.ssrLoadModule('/src/i18n/strings.ts');

/** Primera semilla desde `from` con antenas de telefonía. */
function seedFor(difficulty, from) {
  for (let seed = from; ; seed++) {
    const p = { seed, difficulty, minutes: 40, v: 8 };
    if (usesAntenna(p) && buildSkeleton(p).antenna) return seed;
  }
}

const RUNS = [
  [2, seedFor(2, 100), { width: 390, height: 844 }, 'es'],
  [4, seedFor(4, 500), { width: 390, height: 844 }, 'es'],
  [3, seedFor(3, 900), { width: 1280, height: 800 }, 'en'],
];

const browser = await chromium.launch();
try {
  for (const [difficulty, seed, viewport, lang] of RUNS) {
    const gen = { seed, difficulty, minutes: 40, v: 8 };
    const ref = { id: `gen-${seed.toString(36)}`, gen };
    const c = buildCase(ref, lang);
    const task = c.tasks.find((t) => t.kind === 'antenna');
    assert(task && task.antenna.calc === (difficulty >= 3 ? 'manual' : 'auto'), `caso v8 de dificultad ${difficulty} con la tarea`);
    const A = `ant-test-${seed}-${difficulty}-${viewport.width}`;
    const code = (await post({ playerId: A, action: { type: 'create', caseRef: ref, name: 'Ana' } })).state.code;
    await post({ code, playerId: `${A}-b`, action: { type: 'join', name: 'Bea' } });
    for (const r of ['inspector', 'forensic', 'csi', 'interrogator', 'analyst', 'archivist']) await post({ code, playerId: A, action: { type: 'role', role: r, take: true } });
    await post({ code, playerId: A, action: { type: 'start' } });
    for (const req of task.requires ?? []) await post({ code, playerId: A, action: { type: 'solve', taskId: req, answer: c.tasks.find((x) => x.id === req).answer } });

    const ctx = await browser.newContext({ viewport, isMobile: viewport.width < 600, hasTouch: true, deviceScaleFactor: 1, locale: lang });
    const page = await ctx.newPage();
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.addInitScript(
      ([id, l]) => {
        localStorage.setItem('murdercase:session', '{"guest":true}');
        localStorage.setItem('murdercase:v1', JSON.stringify({ profile: { guide: 'off', playerId: id, name: 'Ana', lang: l, vibrate: false }, badges: [], assigned: [] }));
      },
      [A, lang],
    );
    const shot = process.env.SHOTS ? (p, name) => p.screenshot({ path: `${SHOTS}${name}.png` }) : async () => {};
    await page.goto(`${BASE}/room/${code}`);
    await page.locator('.play-head').waitFor();
    await page.locator('[data-act="briefing-ok"]').click({ timeout: 4000 }).catch(() => {});
    await page.locator('.role-chips .chip', { hasText: STRINGS[lang].roles.analyst }).click();
    await page.locator(`.task-card.open[data-task="${task.id}"]`).click();
    const label = `antenna-${difficulty}-${viewport.width}`;
    const r = await solveAntenna(page, task, ANT, { label, shot, assert });

    const state = (await (await fetch(`${BASE}/api/game?code=${code}`)).json()).state;
    assert(state.solved[task.id], 'la tarea queda resuelta');
    assert(!state.errs?.[task.id], 'sin fallos en la respuesta');
    const sceneLabel = task.options.find((o) => o.id === 'scene').label;
    const revealed = await page.locator('.sheet .revealed').textContent();
    assert(revealed.includes(sceneLabel.split(/\s+/).pop()), `la pista sitúa el móvil en «${sceneLabel}»: ${revealed}`);
    assert(errors.length === 0, `errores: ${errors.join(' | ')}`);
    console.log(
      `OK: dificultad ${difficulty} (${viewport.width} px, ${lang}, caso ${seed}) · ${r.calc} · servidora ${r.serving} a ${r.dist} m · banda ${r.band} · ${r.places} sitios`,
    );
    await ctx.close();
  }
} finally {
  await browser.close();
  await vite.close();
}
