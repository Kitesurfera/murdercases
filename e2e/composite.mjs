// Prueba del retrato robot (fase 28) en casos generados v8: el interrogador arma la cara que describe el testigo; bien
// armada, el montaje señala al único sospechoso que encaja. A mano en Inspector y Leyenda.
// Uso: `npm run dev` y luego `npm run e2e:composite` (SHOTS=1 para fotos, también a lo ancho).
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
import { createServer } from 'vite';
import { solveComposite } from './compositeSolver.mjs';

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
const { usesComposite } = await vite.ssrLoadModule('/src/game/gen/skeleton.ts');
const { faceCode } = await vite.ssrLoadModule('/src/game/composite.ts');
const { faceOf } = await vite.ssrLoadModule('/src/ui/face.ts');
const { STRINGS } = await vite.ssrLoadModule('/src/i18n/strings.ts');

/** Primera semilla desde `from` cuyo caso generado lleva retrato robot. */
function seedFor(difficulty, from, lang) {
  for (let seed = from; ; seed++) {
    const p = { seed, difficulty, minutes: 40, v: 8 };
    if (!usesComposite(p)) continue;
    const ref = { id: `gen-${seed.toString(36)}`, gen: p };
    if (buildCase(ref, lang).tasks.some((t) => t.kind === 'composite')) return seed;
  }
}

const RUNS = [
  [2, seedFor(2, 100, 'es'), { width: 390, height: 844 }, 'es'],
  [4, seedFor(4, 500, 'es'), { width: 390, height: 844 }, 'es'],
  [3, seedFor(3, 900, 'en'), { width: 1280, height: 800 }, 'en'],
];

const browser = await chromium.launch();
try {
  for (const [difficulty, seed, viewport, lang] of RUNS) {
    const gen = { seed, difficulty, minutes: 40, v: 8 };
    const ref = { id: `gen-${seed.toString(36)}`, gen };
    const c = buildCase(ref, lang);
    const task = c.tasks.find((t) => t.kind === 'composite');
    assert(task && task.calc === (difficulty >= 3 ? 'manual' : 'auto'), `caso v8 de dificultad ${difficulty} con el retrato`);
    // El culpable es el único cuya cara da el código montado.
    const culprit = c.suspects.find((x) => x.id === c.solution.suspectId);
    assert(faceCode(faceOf(culprit)) === task.answer, 'el retrato es la cara del culpable');
    assert(c.suspects.filter((x) => faceCode(faceOf(x)) === task.answer).length === 1, 'solo el culpable encaja');

    const A = `cmp-test-${seed}-${difficulty}-${viewport.width}`;
    const code = (await post({ playerId: A, action: { type: 'create', caseRef: ref, name: 'Ana' } })).state.code;
    await post({ code, playerId: `${A}-b`, action: { type: 'join', name: 'Bea' } });
    for (const r of ['inspector', 'forensic', 'csi', 'interrogator', 'analyst', 'archivist']) await post({ code, playerId: A, action: { type: 'role', role: r, take: true } });
    await post({ code, playerId: A, action: { type: 'start' } });
    for (const req of task.requires ?? []) await post({ code, playerId: A, action: { type: 'solve', taskId: req, answer: c.tasks.find((x) => x.id === req).answer } });

    const ctx = await browser.newContext({ viewport, isMobile: viewport.width < 600, hasTouch: true, deviceScaleFactor: viewport.width < 600 ? 2 : 1, locale: lang });
    const page = await ctx.newPage();
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.addInitScript(
      ([id, l]) => {
        localStorage.setItem('murdercase:session', '{"guest":true}');
        localStorage.setItem('murdercase:v1', JSON.stringify({ profile: { playerId: id, name: 'Ana', lang: l, vibrate: false }, badges: [], assigned: [] }));
      },
      [A, lang],
    );
    const shot = process.env.SHOTS ? (p, name) => p.screenshot({ path: `${SHOTS}${name}.png` }) : async () => {};
    await page.goto(`${BASE}/room/${code}`);
    await page.locator('.play-head').waitFor();
    await page.locator('[data-act="briefing-ok"]').click({ timeout: 4000 }).catch(() => {});
    await page.locator('.role-chips .chip', { hasText: STRINGS[lang].roles.interrogator }).click();
    await page.locator(`.task-card.open[data-task="${task.id}"]`).click();
    const label = `composite-${difficulty}-${viewport.width}`;
    const r = await solveComposite(page, task, null, { label, shot, assert });

    const state = (await (await fetch(`${BASE}/api/game?code=${code}`)).json()).state;
    assert(state.solved[task.id], 'la tarea queda resuelta');
    assert(!state.errs?.[task.id], 'sin fallos en la respuesta');
    // La pista describe el retrato: el rasgo del pelo aparece tal cual en la descripción.
    const hairLabel = task.slots[0].options.find((o) => o.id === task.slots[0].answer).label;
    const revealed = await page.locator('.sheet .revealed').textContent();
    assert(revealed.toLowerCase().includes(hairLabel.toLowerCase()), `la pista describe el retrato («${hairLabel}»): ${revealed}`);
    assert(errors.length === 0, `errores: ${errors.join(' | ')}`);
    console.log(`OK: dificultad ${difficulty} (${viewport.width} px, ${lang}, caso ${seed}) · ${r.calc} · ${r.code}`);
    await ctx.close();
  }
} finally {
  await browser.close();
  await vite.close();
}
