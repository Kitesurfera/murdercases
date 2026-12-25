// Prueba de la fotografía forense (fase 45): el criminalista hace el reportaje de la carpa de «Viento de levante» con la
// cámara del visor 3D (una foto mala que no cuenta, el general y, por marcador, el plano medio y el detalle con escala).
// Las fotos buenas van al servidor, la tarea se resuelve sola, salen en el tablón del móvil y la tele las revela.
// Uso: `npm run dev` y luego `npm run e2e:photo` (SHOTS=1 para fotos; también a lo ancho y en inglés).
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
import { createServer } from 'vite';
import { solvePhoto } from './photoSolver.mjs';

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
const { STRINGS } = await vite.ssrLoadModule('/src/i18n/strings.ts');

const RUNS = [
  [{ width: 390, height: 844 }, 'es', true],
  [{ width: 1280, height: 800 }, 'en', false],
];

const browser = await chromium.launch();
try {
  for (const [viewport, lang, withTv] of RUNS) {
    const ref = { id: 'viento-levante' };
    const c = buildCase(ref, lang);
    const task = c.tasks.find((t) => t.kind === 'photo');
    assert(task && task.role === 'csi', 'el caso tiene la tarea de fotografía');
    const A = `photo-test-${viewport.width}-${Date.now().toString(36)}`;
    const code = (await post({ playerId: A, action: { type: 'create', caseRef: ref, name: 'Ana' } })).state.code;
    await post({ code, playerId: `${A}-b`, action: { type: 'join', name: 'Bea' } });
    for (const r of ['inspector', 'forensic', 'csi', 'interrogator', 'analyst', 'archivist']) await post({ code, playerId: A, action: { type: 'role', role: r, take: true } });
    await post({ code, playerId: A, action: { type: 'start' } });
    const answers = { [c.tasks.find((t) => t.kind === 'diorama').id]: '6142', 'vl-c1': ['epoxy', 'spatula', 'rope'] };
    for (const req of task.requires ?? []) {
      for (const pre of c.tasks.find((x) => x.id === req).requires ?? []) await post({ code, playerId: A, action: { type: 'solve', taskId: pre, answer: answers[pre] } });
      await post({ code, playerId: A, action: { type: 'solve', taskId: req, answer: answers[req] } });
    }
    const errors = [];

    // La tele, mirando
    let tv = null;
    if (withTv) {
      const tvCtx = await browser.newContext({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1, locale: lang });
      await tvCtx.addInitScript(() => localStorage.setItem('mc:tv:paged', '0'));
      tv = await tvCtx.newPage();
      tv.on('pageerror', (e) => errors.push(`tele: ${e.message}`));
      await tv.goto(`${BASE}/tv/${code}`);
      await tv.locator('.tv-play').waitFor({ timeout: 20000 });
    }

    const ctx = await browser.newContext({ viewport, isMobile: viewport.width < 600, hasTouch: true, deviceScaleFactor: 1, locale: lang });
    const page = await ctx.newPage();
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
    await page.locator('.role-chips .chip', { hasText: STRINGS[lang].roles.csi }).click();
    await page.locator(`.task-card.open[data-task="${task.id}"]`).click();
    const label = `photo-${viewport.width}`;
    await solvePhoto(page, task, { label, shot, assert });

    const state = (await (await fetch(`${BASE}/api/game?code=${code}`)).json()).state;
    assert(state.solved[task.id], 'la tarea queda resuelta');
    assert(!state.errs?.[task.id], 'las fotos malas no cuentan como fallo');
    const kept = state.photos?.[task.id] ?? [];
    assert(kept.length >= 1 + 2 * task.marks.length && kept.every((p) => p.by === A), `el servidor guarda las fotos buenas (${kept.length})`);

    // El tablón del móvil: la pared de fotos, que se abren en grande
    await page.locator('.sheet [data-act="close"]').first().click();
    await page.locator('.tabbar button').nth(1).click();
    const wall = page.locator('.board-view .photo-wall');
    await wall.waitFor();
    assert((await wall.locator('.polaroid').count()) === 1 + 2 * task.marks.length, 'el tablón tiene el reportaje');
    await wall.locator('.polaroid[data-ready="1"]').first().waitFor({ timeout: 20000 });
    await wall.locator('.polaroid').nth(2).click();
    await page.locator('.pz-big .polaroid[data-ready="1"]').waitFor({ timeout: 20000 });
    await shot(page, `${label}-6-tablon`);

    if (tv) {
      // La tele revela cada foto nueva del reportaje
      const spot = tv.locator('.tv-photo-spot');
      await spot.waitFor({ timeout: 15000 });
      await spot.locator('.polaroid[data-ready="1"]').waitFor({ timeout: 30000 });
      await shot(tv, `${label}-7-tele`);
      assert((await spot.locator('.pz-cap').textContent()).length > 4, 'la foto de la tele lleva su pie');
    }
    assert(errors.length === 0, `errores: ${errors.join(' | ')}`);
    console.log(`OK: reportaje en ${viewport.width} px (${lang}) · ${kept.length} fotos guardadas${tv ? ' · la tele las revela' : ''}`);
    await ctx.close();
  }
} finally {
  await browser.close();
  await vite.close();
}
