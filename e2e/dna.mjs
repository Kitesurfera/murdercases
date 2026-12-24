// Prueba del ADN (fase 33) en casos generados v10: el forense desliza las referencias sobre el electroferograma
// (la del centro se superpone) y acusa a la que cabe entera. En Inspector y Leyenda la muestra es una mezcla con la
// víctima. Después, la pista con el nombre.
// Uso: `npm run dev` y luego `npm run e2e:dna` (SHOTS=1 para fotos, también a lo ancho).
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
import { createServer } from 'vite';
import { solveDna } from './dnaSolver.mjs';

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
const MOD = await vite.ssrLoadModule('/src/game/dna.ts');
const TXT = await vite.ssrLoadModule('/src/game/dnaText.ts');
const { buildSkeleton, usesDna } = await vite.ssrLoadModule('/src/game/gen/skeleton.ts');
const { STRINGS } = await vite.ssrLoadModule('/src/i18n/strings.ts');
const MIN = { 1: 15, 2: 40, 3: 60, 4: 90 };

/** Primera semilla desde `from` con la técnica. */
function seedFor(difficulty, from) {
  for (let seed = from; ; seed++) {
    const p = { seed, difficulty, minutes: MIN[difficulty], v: 10 };
    if (buildSkeleton(p).dna) return seed;
  }
}

const RUNS = [
  [1, seedFor(1, 100), { width: 390, height: 844 }, 'es', false],
  [2, seedFor(2, 300), { width: 390, height: 844 }, 'es', true],
  [4, seedFor(4, 500), { width: 390, height: 844 }, 'es', true],
  [3, seedFor(3, 900), { width: 1280, height: 800 }, 'en', false],
];

const browser = await chromium.launch();
try {
  for (const [difficulty, seed, viewport, lang, tryWrong] of RUNS) {
    const gen = { seed, difficulty, minutes: MIN[difficulty], v: 10 };
    assert(usesDna(gen), `la semilla ${seed} reparte la técnica`);
    const ref = { id: `gen-${seed.toString(36)}`, gen };
    const c = buildCase(ref, lang);
    const task = c.tasks.find((t) => t.kind === 'dna');
    assert(task && task.dna.calc === (difficulty >= 3 ? 'manual' : 'auto'), `caso v10 de dificultad ${difficulty} con la tarea`);
    const A = `dna-test-${seed}-${difficulty}-${viewport.width}`;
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
    await page.locator('.role-chips .chip', { hasText: STRINGS[lang].roles.forensic }).click();
    await page.locator(`.task-card.open[data-task="${task.id}"]`).click();
    const label = `dna-${difficulty}-${viewport.width}`;
    const r = await solveDna(page, task, MOD, { label, shot, assert, tryWrong });

    const state = (await (await fetch(`${BASE}/api/game?code=${code}`)).json()).state;
    assert(state.solved[task.id], 'la tarea queda resuelta');
    assert(tryWrong ? (state.errs?.[task.id] ?? 0) >= 1 : !state.errs?.[task.id], tryWrong ? 'el fallo cuenta como error' : 'sin fallos en la respuesta');
    const clue = c.clues[task.reveals[0]].text;
    const revealed = await page.locator('.sheet .revealed').textContent();
    assert(revealed.includes(clue), `la pista dice «${clue}»: ${revealed}`);
    assert(errors.length === 0, `errores: ${errors.join(' | ')}`);
    console.log(`OK: dificultad ${difficulty} (${viewport.width} px, ${lang}, caso ${seed}) · ` + `${r.calc} · ${r.loci} marcadores${r.mixed ? ' · mezcla' : ''} · ${r.match}`);
    await ctx.close();
  }
} finally {
  await browser.close();
  await vite.close();
}
