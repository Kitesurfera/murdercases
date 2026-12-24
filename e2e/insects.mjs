// Prueba de los insectos del cadáver (fase 23) en casos generados v8 con el cuerpo escondido: en Detective la app
// hace las cuentas; en Inspector y Leyenda, fase y longitud de las muestras, grados-hora, corrección del lugar, umbral y
// los dos primeros bloques a mano. Después, la pista con el día y la hora a la que llegaron las primeras moscas.
// Uso: `npm run dev` y luego `npm run e2e:insects` (SHOTS=1 para fotos, también a lo ancho).
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
import { createServer } from 'vite';
import { solveInsects } from './insectSolver.mjs';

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
const INS = await vite.ssrLoadModule('/src/game/insects.ts');
const { insectWhen } = await vite.ssrLoadModule('/src/game/insectText.ts');
const { buildSkeleton, usesInsects } = await vite.ssrLoadModule('/src/game/gen/skeleton.ts');
const { STRINGS } = await vite.ssrLoadModule('/src/i18n/strings.ts');

/** Primera semilla desde `from` con cuerpo escondido (y, si se pide, pupas debajo del cuerpo). */
function seedFor(difficulty, from, pupae = false) {
  for (let seed = from; ; seed++) {
    const p = { seed, difficulty, minutes: 60, v: 8 };
    if (!usesInsects(p)) continue;
    const h = buildSkeleton(p).hidden;
    if (h && (!pupae || h.insects.specimens.some((x) => x.stage === 'pupa'))) return seed;
  }
}

const RUNS = [
  [2, seedFor(2, 100), { width: 390, height: 844 }, 'es'],
  [4, seedFor(4, 500, true), { width: 390, height: 844 }, 'es'],
  [3, seedFor(3, 900), { width: 1280, height: 800 }, 'en'],
];

const browser = await chromium.launch();
try {
  for (const [difficulty, seed, viewport, lang] of RUNS) {
    const gen = { seed, difficulty, minutes: 60, v: 8 };
    const ref = { id: `gen-${seed.toString(36)}`, gen };
    const c = buildCase(ref, lang);
    const task = c.tasks.find((t) => t.kind === 'insects');
    assert(task && task.insects.calc === (difficulty >= 3 ? 'manual' : 'auto'), `caso v8 de dificultad ${difficulty} con la tarea`);
    assert(!c.tasks.some((t) => t.kind === 'deathtime'), 'sin nomograma: el cuerpo lleva días muerto');
    const A = `ins-test-${seed}-${difficulty}-${viewport.width}`;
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
    const label = `insectos-${difficulty}-${viewport.width}`;
    const r = await solveInsects(page, task, INS, { label, shot, assert });

    const state = (await (await fetch(`${BASE}/api/game?code=${code}`)).json()).state;
    assert(state.solved[task.id], 'la tarea queda resuelta');
    assert(!state.errs?.[task.id], 'sin fallos en la respuesta');
    const when = insectWhen(lang, task.insects);
    const revealed = await page.locator('.sheet .revealed').textContent();
    assert(revealed.includes(when), `la pista dice «${when}»: ${revealed}`);
    // La cronología necesita saber de qué noche hablamos.
    assert(c.tasks.find((t) => t.id === 'g-timeline').requires.includes(task.id), 'la cronología espera a los insectos');
    assert(errors.length === 0, `errores: ${errors.join(' | ')}`);
    console.log(
      `OK: dificultad ${difficulty} (${viewport.width} px, ${lang}, caso ${seed}) · ${task.insects.calc} · ${r.species} · ${r.stage}${r.stage === 'l3' ? ` ${r.mm} mm` : ''} → ${r.need} GH · ${r.rows} bloques, corrección ${r.offset} → ${when}`,
    );
    await ctx.close();
  }
} finally {
  await browser.close();
  await vite.close();
}
