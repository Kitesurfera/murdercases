// Fase 85: el caso exprés. Se pide desde Casos con un toque, se abre su ficha y se juega entero con dos móviles y la
// tele: sin aparatos cerrados, ni informe, ni recreación, con las dos llamadas y su giro. Al acabar, «Otro exprés» trae
// otro caso distinto.
// Uso: arranca `npm run dev` y luego `npm run e2e:express` (SHOTS=1 guarda capturas en e2e/shots/express/).
import { mkdirSync } from 'node:fs';
import { chromium } from './browser.mjs';
import { createServer } from 'vite';

const BASE = process.env.BASE_URL ?? 'http://127.0.0.1:5173';
const SHOTS = process.env.SHOTS ? 'e2e/shots/express/' : null;
if (SHOTS) mkdirSync(SHOTS, { recursive: true });
const post = async (body) => {
  const r = await (await fetch(`${BASE}/api/game`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })).json();
  if (r.error) throw new Error(`${body.action.type}: ${r.error}`);
  return r;
};
function assert(c, m) {
  if (!c) throw new Error(`ASSERT: ${m}`);
  console.log(`  ✓ ${m}`);
}
const vite = await createServer({ server: { middlewareMode: true, hmr: false }, appType: 'custom', logLevel: 'silent' });
const { buildCase } = await vite.ssrLoadModule('/src/game/catalog.ts');
const { boardClues, taskStatus } = await vite.ssrLoadModule('/src/game/engine.ts');
const answerOf = (t) => (t.kind === 'search' ? t.scene.items.map((i) => i.id) : t.kind === 'read' ? undefined : t.answer);
const ALL = ['inspector', 'forensic', 'csi', 'interrogator', 'analyst', 'archivist'];
const browser = await chromium.launch();
const errors = [];
const shot = async (p, name) => SHOTS && (await p.screenshot({ path: `${SHOTS}${name}.png` }));

try {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: SHOTS ? 2 : 1, locale: 'es-ES', serviceWorkers: 'block' });
  const me = `ex-${Date.now().toString(36)}`;
  await ctx.addInitScript((id) => {
    localStorage.setItem('murdercase:session', '{"guest":true}');
    if (!localStorage.getItem('murdercase:v1'))
      localStorage.setItem('murdercase:v1', JSON.stringify({ profile: { guide: 'off', playerId: id, name: 'Ana', lang: 'es', vibrate: false, sound: false }, badges: [], assigned: [] }));
  }, me);
  ctx.setDefaultTimeout(15_000);
  const p = await ctx.newPage();
  p.on('pageerror', (e) => errors.push(e.message));
  await p.goto(BASE);
  await p.locator('[data-act="express"]').scrollIntoViewIfNeeded();
  await shot(p, '1-casos');
  await p.locator('[data-act="express"]').click();
  await p.locator('.express-line').waitFor();
  await p.waitForTimeout(700);
  await shot(p, '2-ficha');
  const stored = () => p.evaluate(() => JSON.parse(localStorage.getItem('murdercase:v1')).assigned);
  const [mine] = await stored();
  assert(mine.ref.gen.express === true && mine.ref.gen.minutes === 10, 'un toque guarda un caso exprés de diez minutos y abre su ficha');
  await p.keyboard.press('Escape');
  await p.locator(`[data-case="${mine.ref.id}"] .tag-express`).waitFor();
  assert(true, 'en la lista lleva la etiqueta «Exprés»');

  const c = buildCase(mine.ref, 'es');
  let s = (await post({ playerId: me, action: { type: 'create', caseRef: mine.ref, name: 'Ana' } })).state;
  const B = `${me}-b`;
  await post({ code: s.code, playerId: B, action: { type: 'join', name: 'Bea' } });
  const who = (role) => (ALL.indexOf(role) % 2 ? B : me);
  for (const role of ALL) await post({ code: s.code, playerId: who(role), action: { type: 'role', role, take: true } });
  s = (await post({ code: s.code, playerId: me, action: { type: 'start' } })).state;

  const tvCtx = await browser.newContext({ viewport: { width: 1280, height: 720 }, locale: 'es-ES', serviceWorkers: 'block' });
  await tvCtx.addInitScript(() => localStorage.setItem('mc:tvlite', '0'));
  tvCtx.setDefaultTimeout(20_000);
  const tv = await tvCtx.newPage();
  tv.on('pageerror', (e) => errors.push(`tele: ${e.message}`));
  await tv.goto(`${BASE}/tv/${s.code}`);
  await p.goto(`${BASE}/room/${s.code}`);
  await p.getByRole('button', { name: /A trabajar/i }).click();
  await p.locator('.task-card').first().waitFor();
  await p.waitForTimeout(800);
  await shot(p, '3-tareas');
  assert(/^0\/(9|1[0-2]) /.test(await p.locator('body').innerText().then((t) => t.match(/\d+\/\d+ tareas/)?.[0] ?? '')), 'entre nueve y doce tareas para todo el equipo');

  let twist = false;
  for (let g = 0; g < 40; g++) {
    const t = c.tasks.find((x) => taskStatus(c, s, x) === 'open');
    if (!t) break;
    const last = !twist && boardClues(c, { solved: { ...s.solved, [t.id]: { by: 'x', at: Date.now() + 1e6 } } }).some((b) => b.clue.id === 'c-story-fall');
    if (last) {
      // La tele, al día: sin las tarjetas de las pistas anteriores en cola.
      await tv.reload();
      await tv.locator('.tv-note').first().waitFor();
    }
    const r = await post({ code: s.code, playerId: who(t.role), action: { type: 'solve', taskId: t.id, answer: answerOf(t) } });
    if (r.correct === false) throw new Error(`${t.id} no se resuelve`);
    s = r.state;
    if (last) {
      await tv.locator('[data-twist="c-story-fall"]').waitFor();
      twist = true;
      await tv.waitForTimeout(3500);
      await shot(tv, '4-giro');
    }
  }
  assert(c.tasks.every((t) => s.solved[t.id]), 'el caso se resuelve entero');
  assert(twist, 'la llamada que tira la coartada para la tele');
  s = (await post({ code: s.code, playerId: me, action: { type: 'accuse', ...c.solution } })).state;
  assert(s.phase === 'ended' || !!s.result, 'y se cierra con la acusación');
  await p.reload();
  const again = p.locator('[data-act="gen-another"]');
  await again.scrollIntoViewIfNeeded();
  await shot(p, '5-final');
  await again.click();
  await p.locator('.express-line').waitFor();
  const list = await stored();
  assert(list.length === 2 && list.every((a) => a.ref.gen.express) && list[0].ref.id !== list[1].ref.id, '«Otro exprés» trae otro caso distinto');
  assert(!errors.length, `sin errores ${errors.join(' | ')}`);
  console.log('OK: caso exprés (un toque, ficha, diez minutos, giro en la tele y otro más).');
} finally {
  await browser.close();
  await vite.close();
}
