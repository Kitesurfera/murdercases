// Fase 50: las caras 3D en la partida.
//  1. En el móvil, las fichas de los sospechosos salen con su foto 3D (no el dibujo).
//  2. En el interrogatorio, la cara se mueve en 3D, y al contestar mueve la boca; también en la tele.
//  3. Sin WebGL, todo sigue con el retrato dibujado.
// Uso: arranca `npm run dev` y luego `npm run e2e:heads` (SHOTS=1 guarda capturas en e2e/shots/heads/).
import { mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { createServer } from 'vite';

const { chromium } = createRequire(import.meta.url)('playwright');
const BASE = process.env.BASE_URL ?? 'http://127.0.0.1:5173';
const SHOTS = process.env.SHOTS ? 'e2e/shots/heads/' : null;
if (SHOTS) mkdirSync(SHOTS, { recursive: true });
const post = async (body) => {
  const r = await (await fetch(`${BASE}/api/game`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })).json();
  if (r.error) throw new Error(`${body.action.type}: ${r.error}`);
  return r;
};
function assert(c, m) {
  if (!c) throw new Error(`ASSERT: ${m}`);
}
const vite = await createServer({ server: { middlewareMode: true, hmr: false }, appType: 'custom', logLevel: 'silent' });
const { buildCase } = await vite.ssrLoadModule('/src/game/catalog.ts');
const c = buildCase({ id: 'europa-1' }, 'es');
const iv = c.tasks.find((t) => t.kind === 'interview' && !(t.requires ?? []).length);
const A = `heads-${Date.now().toString(36)}`;
const code = (await post({ playerId: A, action: { type: 'create', caseRef: { id: c.id }, name: 'Ana' } })).state.code;
await post({ code, playerId: `${A}-b`, action: { type: 'join', name: 'Bea' } });
await post({ code, playerId: A, action: { type: 'role', role: 'interrogator', take: true } });
for (const r of ['inspector', 'forensic', 'csi', 'analyst', 'archivist']) await post({ code, playerId: `${A}-b`, action: { type: 'role', role: r, take: true } });
await post({ code, playerId: A, action: { type: 'start' } });

const errors = [];
const GL = ['--autoplay-policy=no-user-gesture-required', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'];
async function phone(browser) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: SHOTS ? 2 : 1, locale: 'es-ES' });
  await ctx.addInitScript((id) => {
    localStorage.setItem('mc:heads', '1');
    localStorage.setItem('murdercase:session', '{"guest":true}');
    localStorage.setItem('murdercase:v1', JSON.stringify({ profile: { playerId: id, name: 'Ana', lang: 'es', vibrate: false, sound: true, music: false }, badges: [], assigned: [] }));
  }, A);
  const p = await ctx.newPage();
  p.on('pageerror', (e) => errors.push(e.message));
  await p.goto(`${BASE}/room/${code}`);
  await p.locator('.play-head').waitFor();
  await p.locator('[data-act="briefing-ok"]').click({ timeout: 4000 }).catch(() => {});
  return p;
}
const tab = (p, name) => p.locator('nav button', { hasText: name }).first().click();
const heads = (p, sel = '.mugshot') => p.locator(sel).evaluateAll((els) => els.map((e) => e.dataset.head ?? 'dibujo'));
/** Cuánto cambia la zona de la boca del lienzo en un rato. */
const motion = (p, sel, ms) =>
  p.locator(`${sel} .mug-live`).first().evaluate(async (cv, ms) => {
    const grab = () => cv.getContext('2d').getImageData(cv.width * 0.3, cv.height * 0.5, cv.width * 0.4, cv.height * 0.25).data;
    const a = grab();
    let most = 0;
    for (const t0 = performance.now(); performance.now() - t0 < ms; ) {
      await new Promise((r) => setTimeout(r, 120));
      const b = grab();
      let d = 0;
      for (let i = 0; i < a.length; i += 4) d += Math.abs(a[i] - b[i]);
      most = Math.max(most, d / (a.length / 4));
    }
    return most;
  }, ms);
const shot = async (p, name) => SHOTS && (await p.screenshot({ path: `${SHOTS}${name}.png` }));

const [b, plain] = await Promise.all([chromium.launch({ args: GL }), chromium.launch({ args: ['--disable-gpu', '--disable-3d-apis'] })]);
try {
  const [p, q] = await Promise.all([phone(b), phone(plain)]);
  // 1. Las fichas
  await tab(p, 'Tablón');
  await p.locator('.mugshot').first().waitFor({ timeout: 8000 });
  await p.waitForFunction(() => { const m = [...document.querySelectorAll('.mugshot')]; return m.length && m.every((e) => e.dataset.head === 'photo'); }, null, { timeout: 45000 });
  await p.waitForTimeout(600);
  await shot(p, 'fichas');
  // 2. El interrogatorio
  const tvCtx = await b.newContext({ viewport: { width: 1920, height: 1080 }, locale: 'es-ES' });
  await tvCtx.addInitScript(() => { localStorage.setItem('mc:tv:paged', '0'); localStorage.setItem('mc:heads', '1'); });
  await tab(p, 'Tareas');
  await p.locator(`.task-card[data-task="${iv.id}"]`).click();
  await p.waitForFunction(() => document.querySelector('.iv-cam .mugshot')?.dataset.head === 'live', null, { timeout: 45000 });
  await p.waitForTimeout(700);
  await shot(p, 'interrogatorio');
  const quiet = await motion(p, '.iv-cam .mugshot', 1500);
  assert(quiet > 0.05, `la cara respira y mira (${quiet.toFixed(2)})`);
  await p.locator('.questions [data-q]').first().click();
  await p.locator('.iv-cam svg.lf-talk').waitFor({ timeout: 8000 });
  await p.waitForTimeout(500);
  await shot(p, 'contesta');
  const talk = await motion(p, '.iv-cam .mugshot', 1800);
  assert(talk > 1, `al contestar mueve la boca (${talk.toFixed(2)}; callada, ${quiet.toFixed(2)})`);
  if (SHOTS) for (let i = 0; i < 6; i++) await p.locator('.iv-cam').screenshot({ path: `${SHOTS}boca${i}.png` });
  const tv = await tvCtx.newPage();
  tv.on('pageerror', (e) => errors.push(`tele: ${e.message}`));
  await tv.goto(`${BASE}/tv/${code}`);
  await tv.locator('.tv-iv-suspect .mugshot').waitFor({ timeout: 15000 });
  await tv.waitForFunction(() => ['live', 'photo'].includes(document.querySelector('.tv-iv-suspect .mugshot')?.dataset.head), null, { timeout: 45000 });
  await tv.waitForTimeout(1500);
  await shot(tv, 'tele');
  // 3. Sin WebGL
  await tab(q, 'Tablón');
  await q.locator('.mugshot').first().waitFor({ timeout: 8000 });
  await q.waitForTimeout(800);
  assert((await heads(q)).every((h) => h === 'dibujo') && (await q.locator('.mugshot svg path').count()) > 20, 'sin WebGL se ve el dibujo');
  assert(!errors.length, errors.join('\n'));
  console.log(`✓ caras 3D: fichas, interrogatorio (callada ${quiet.toFixed(1)}, hablando ${talk.toFixed(1)}), tele (${await heads(tv, '.tv-iv-suspect .mugshot')}) y dibujo sin WebGL`);
} catch (e) {
  for (const [i, x] of b.contexts().flatMap((k) => k.pages()).entries()) await x.screenshot({ path: `${SHOTS ?? 'e2e/shots/'}fallo-heads-${i}.png` }).catch(() => {});
  throw e;
} finally {
  await Promise.all([b.close(), plain.close(), vite.close()]);
}
