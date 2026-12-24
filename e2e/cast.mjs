// Tele 2: «Enviar a la tele». Con una tele abierta en la sala, el interrogatorio va en directo (nervios,
// preguntas y respuestas en la tele, y los demás sugieren preguntas desde su móvil), la cámara solo se ve
// en la tele y el móvil hace de mando, el careo suena en la tele, y cualquier prueba se puede enviar.
// Sin tele, todo sigue en el móvil como siempre.
// Uso: arranca `npm run dev` y luego `npm run e2e:cast` (SHOTS=1 guarda capturas en e2e/shots/tv2/).
import { mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { createServer } from 'vite';

const { chromium } = createRequire(import.meta.url)('playwright');
const BASE = process.env.BASE_URL ?? 'http://127.0.0.1:5173';
const SHOTS = process.env.SHOTS ? 'e2e/shots/tv2/' : null;
if (SHOTS) mkdirSync(SHOTS, { recursive: true });
const post = async (body) => {
  const r = await (await fetch(`${BASE}/api/game`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })).json();
  if (r.error) throw new Error(`${body.action.type}: ${r.error}`);
  return r;
};
const get = async (code) => (await (await fetch(`${BASE}/api/game?code=${code}`)).json()).state;
function assert(c, m) {
  if (!c) throw new Error(`ASSERT: ${m}`);
}

const vite = await createServer({ server: { middlewareMode: true, hmr: false }, appType: 'custom', logLevel: 'silent' });
const { buildCase } = await vite.ssrLoadModule('/src/game/catalog.ts');
const c = buildCase({ id: 'europa-1' }, 'es');
const byKind = (k) => c.tasks.find((t) => t.kind === k && !(t.requires ?? []).length);
const interview = byKind('interview');
const frames = byKind('frames');
const body = byKind('body');
const confront = c.tasks.find((t) => t.kind === 'confront');
assert(interview && frames && body && confront, 'el caso tiene interrogatorio, cámara, autopsia y careo');

const A = `cast-${Date.now().toString(36)}`;
const B = `${A}-b`;
async function room() {
  const code = (await post({ playerId: A, action: { type: 'create', caseRef: { id: 'europa-1' }, name: 'Ana' } })).state.code;
  await post({ code, playerId: B, action: { type: 'join', name: 'Bea' } });
  // Bea interroga; Ana lleva todo lo demás.
  await post({ code, playerId: B, action: { type: 'role', role: 'interrogator', take: true } });
  for (const r of ['inspector', 'forensic', 'csi', 'analyst', 'archivist']) await post({ code, playerId: A, action: { type: 'role', role: r, take: true } });
  await post({ code, playerId: A, action: { type: 'start' } });
  return code;
}

const browser = await chromium.launch();
const errors = [];
async function phone(id, name, sound = false) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: SHOTS ? 2 : 1, locale: 'es-ES' });
  await ctx.addInitScript(
    ([id, name, sound]) => {
      localStorage.setItem('murdercase:session', '{"guest":true}');
      if (!localStorage.getItem('murdercase:v1'))
        localStorage.setItem('murdercase:v1', JSON.stringify({ profile: { guide: 'off', playerId: id, name, lang: 'es', vibrate: false, sound }, badges: [], assigned: [] }));
    },
    [id, name, sound],
  );
  const p = await ctx.newPage();
  p.on('pageerror', (e) => errors.push(`${name}: ${e.message}`));
  return p;
}
async function openTask(p, code, taskId, playerId) {
  await p.goto(`${BASE}/room/${code}`);
  await p.locator('.play-head').waitFor();
  await p.locator('[data-act="briefing-ok"]').click({ timeout: 4000 }).catch(() => {});
  const t = c.tasks.find((x) => x.id === taskId);
  const roles = (await get(code)).players.find((x) => x.id === playerId).roles;
  if (roles.length > 1) await p.locator('.role-chips .chip').nth(roles.indexOf(t.role)).click();
  await p.locator(`.task-card[data-task="${taskId}"]`).click();
  await p.locator(`.task[data-task="${taskId}"]`).waitFor();
}
const shot = async (p, name) => SHOTS && (await p.screenshot({ path: `${SHOTS}${name}.png` }));

const need = (id, seen = new Set()) => (seen.has(id) ? [] : (seen.add(id), [...(c.tasks.find((t) => t.id === id).requires ?? []).flatMap((r) => need(r, seen)), id]));

try {
  const code = await room();
  // Lo que hace falta para el careo, resuelto antes de abrir la tele (así no salen pistas nuevas a mitad).
  for (const id of need(confront.id).slice(0, -1)) {
    const t = c.tasks.find((x) => x.id === id);
    const answer = t.kind === 'search' ? t.scene.items.map((i) => i.id) : t.kind === 'read' ? undefined : t.answer;
    await post({ code, playerId: t.role === 'interrogator' ? B : A, action: { type: 'solve', taskId: id, answer } });
  }
  // 1. La tele se abre y avisa de que está ahí.
  const tvCtx = await browser.newContext({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1, locale: 'es-ES' });
  await tvCtx.addInitScript(() => localStorage.setItem('mc:tv:paged', '0')); // Hace de tele: el tablón en una sola página (en un ordenador saldría por páginas).
  const tv = await tvCtx.newPage();
  tv.on('pageerror', (e) => errors.push(`tele: ${e.message}`));
  await tv.goto(`${BASE}/tv/${code}`);
  await tv.locator('.tv-cork').waitFor();
  for (let i = 0; i < 20 && !(await get(code)).tvAt; i++) await tv.waitForTimeout(250);
  assert((await get(code)).tvAt, 'la tele avisa a la sala de que está abierta');

  // Música policiaca: con tele, suena en la tele (ya animada: hay tareas resueltas) y en ningún móvil.
  await tv.waitForFunction(() => globalThis.__mcMusic?.().playing, null, { timeout: 8000 });
  const tvMusic = await tv.evaluate(() => globalThis.__mcMusic());
  assert(tvMusic.seed === 'europa-1' && tvMusic.intensity > 0, `música en la tele (${JSON.stringify(tvMusic)})`);
  const anaMusic = await phone(A, 'Ana', true);
  await anaMusic.goto(`${BASE}/room/${code}`);
  await anaMusic.locator('.play-head').waitFor();
  await anaMusic.waitForTimeout(1500);
  assert(!(await anaMusic.evaluate(() => globalThis.__mcMusic().playing)), 'con tele, el móvil de quien abrió la sala no pone música');
  assert(!(await anaMusic.locator('[data-act="music"]').count()), 'con tele, el móvil no enseña el botón de música');
  await anaMusic.context().close();

  // 2. Bea abre el interrogatorio: va en directo a la tele sin tocar nada.
  const bea = await phone(B, 'Bea');
  await openTask(bea, code, interview.id, B);
  await bea.locator('.cast-bar.on').waitFor({ timeout: 6000 });
  await tv.locator(`.tv-cast[data-cast="${interview.id}"] .tv-cast-badge.live`).waitFor({ timeout: 6000 });
  assert(await tv.locator('.tv-iv-intro').isVisible(), 'antes de preguntar, la tele enseña la presentación');

  // 3. Ana lo ve en su móvil y le sugiere una pregunta.
  const ana = await phone(A, 'Ana');
  await ana.goto(`${BASE}/room/${code}`);
  await ana.locator('.play-head').waitFor();
  await ana.locator('[data-act="briefing-ok"]').click({ timeout: 4000 }).catch(() => {});
  await ana.locator(`.live-banner[data-live="${interview.id}"]`).waitFor({ timeout: 6000 });
  await shot(ana, 'movil-en-directo');
  await ana.locator('.live-banner [data-act="suggest"]').click();
  const tipBtn = ana.locator('.suggest-list [data-tip]').first();
  const tipQ = await tipBtn.getAttribute('data-tip');
  await tipBtn.click();
  await tv.locator('.tv-tips li').first().waitFor({ timeout: 6000 });
  await bea.locator(`.questions [data-q="${tipQ}"].tipped .tip-badge`).waitFor({ timeout: 6000 });
  assert((await bea.locator(`[data-q="${tipQ}"] .tip-badge`).textContent()).includes('Ana'), 'Bea ve quién se la sugiere');
  await shot(bea, 'movil-sugerencia');

  // 4. Bea la hace: pregunta y respuesta en grande en la tele, y la sugerencia desaparece.
  await bea.locator(`[data-q="${tipQ}"]`).click();
  const reply = interview.questions.find((q) => q.id === tipQ).reply;
  await tv.locator('.tv-iv-now .a', { hasText: reply.slice(0, 30) }).waitFor({ timeout: 6000 });
  await tv.locator('.tv-tips').waitFor({ state: 'detached', timeout: 6000 });
  const nerves = Number(await tv.locator('.tv-iv').getAttribute('data-nerves'));
  assert(nerves > interview.start || interview.questions.find((q) => q.id === tipQ).delta === 0, `los nervios suben en la tele (${nerves})`);
  // Otra pregunta más para la captura, y la sugerencia de Ana vuelve a salir.
  await ana.locator('.live-banner [data-act="suggest"]').click();
  await ana.locator('.suggest-list [data-tip]').first().click();
  await tv.locator('.tv-tips li').first().waitFor({ timeout: 6000 });
  await tv.waitForTimeout(600);
  await shot(tv, 'tele-interrogatorio');
  if (SHOTS) {
    // También en un iPad de pie haciendo de tablón.
    await tv.setViewportSize({ width: 820, height: 1180 });
    await tv.waitForTimeout(700);
    await shot(tv, 'ipad-interrogatorio');
    await tv.setViewportSize({ width: 1920, height: 1080 });
  }

  // 5. Al cerrar la tarea, la tele vuelve al tablón.
  await bea.keyboard.press('Escape');
  await tv.locator('.tv-cast').waitFor({ state: 'detached', timeout: 6000 });
  await ana.locator('.live-banner').waitFor({ state: 'detached', timeout: 6000 });

  // 6. La cámara: con tele, solo se ve allí; el móvil de Ana hace de mando.
  await openTask(ana, code, frames.id, A);
  await ana.locator('[data-remote]').waitFor({ timeout: 6000 });
  assert((await ana.locator('.frames .cctv svg').count()) === 0, 'la grabación no se ve en el móvil');
  await tv.locator(`.tv-cast[data-cast="${frames.id}"] .tv-cctv[data-frame="0"]`).waitFor({ timeout: 6000 });
  await tv.waitForTimeout(500);
  await ana.locator('.scrub .dial-btn').last().click();
  await ana.locator('.scrub .dial-btn').last().click();
  await tv.locator('.tv-cctv[data-frame="2"]').waitFor({ timeout: 6000 });
  await shot(tv, 'tele-camara');
  await shot(ana, 'movil-mando');
  // «Ver también aquí»: la grabación vuelve al móvil y sigue en la tele.
  await ana.locator('[data-act="show-here"]').click();
  await ana.locator('.frames .cctv svg').waitFor();
  await ana.keyboard.press('Escape');
  await tv.locator('.tv-cast').waitFor({ state: 'detached', timeout: 6000 });

  // 7. La autopsia no va sola: «Enviar a la tele» y «Quitar de la tele».
  await openTask(ana, code, body.id, A);
  await ana.locator('.cast-bar [data-act="cast"]').click();
  await tv.locator(`.tv-cast.kind-body[data-cast="${body.id}"] .tv-corpse [data-autopsy="ready"] canvas`).waitFor({ timeout: 20000 });
  await tv.waitForTimeout(600);
  await shot(tv, 'tele-autopsia');
  await ana.locator('.cast-bar [data-act="uncast"]').click();
  await tv.locator('.tv-cast').waitFor({ state: 'detached', timeout: 6000 });
  await ana.keyboard.press('Escape');

  // 8. El careo suena en la tele; el móvil lo vuelve a poner.
  await openTask(bea, code, confront.id, B);
  await tv.locator(`.tv-cast.kind-confront[data-cast="${confront.id}"] .tv-quote`).waitFor({ timeout: 6000 });
  assert((await get(code)).cast.play === 1, 'al abrir el careo se reproduce en la tele');
  await bea.locator('[data-act="play-on-tv"]').click();
  for (let i = 0; i < 20 && (await get(code)).cast?.play !== 2; i++) await bea.waitForTimeout(200);
  assert((await get(code)).cast.play === 2, '«Reproducir en la tele» lo vuelve a poner');
  await tv.waitForTimeout(600);
  await shot(tv, 'tele-careo');
  await bea.keyboard.press('Escape');
  await tv.locator('.tv-cast').waitFor({ state: 'detached', timeout: 6000 });

  // 9. Sin tele en la sala, la cámara se ve en el móvil como siempre y no hay botón de enviar.
  const code2 = await room();
  const solo = await phone(A, 'Ana');
  await openTask(solo, code2, frames.id, A);
  await solo.locator('.frames .cctv svg').waitFor();
  assert((await solo.locator('.cast-bar').count()) === 0, 'sin tele no se ofrece enviar');
  // Sin tele, la música suena solo en el móvil de quien abrió la sala, que la puede callar.
  const host = await phone(A, 'Ana', true);
  const guest = await phone(B, 'Bea', true);
  for (const p of [host, guest]) {
    await p.goto(`${BASE}/room/${code2}`);
    await p.locator('.play-head').waitFor();
    await p.locator('[data-act="briefing-ok"]').click({ timeout: 4000 }).catch(() => {});
  }
  await host.waitForFunction(() => globalThis.__mcMusic?.().playing, null, { timeout: 8000 });
  await guest.waitForTimeout(1000);
  assert(!(await guest.evaluate(() => globalThis.__mcMusic().playing)), 'sin tele, los demás móviles no ponen música');
  assert(!(await guest.locator('[data-act="music"]').count()), 'el botón de música solo sale donde suena');
  await host.locator('[data-act="music"]').click();
  await host.waitForFunction(() => !globalThis.__mcMusic().playing);
  await host.locator('[data-act="music"][aria-pressed="false"]').waitFor();

  assert(errors.length === 0, `errores de página: ${errors.join(' | ')}`);
  console.log('OK: tele presente, interrogatorio en directo con sugerencias, cámara con el móvil de mando, autopsia enviada y quitada, careo en la tele, sin tele todo en el móvil, y la música en la tele o en un solo móvil.');
} finally {
  await browser.close();
  await vite.close();
}
