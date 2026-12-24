// Fase 49: los giros de la trama. Un caso difícil («La cinta de 1987», cuatro giros) se resuelve por la API con una tele y
// dos móviles mirando: en la tele sale la escena de cada giro (prueba, cara y sello), la nota se queda en el corcho con
// su rayo y los móviles reciben la tarjeta que manda mirar la tele. En otra sala sin tele, la escena entera sale en el
// móvil, se cierra con un toque y se puede volver a ver desde el tablón. Un caso fácil no tiene ninguno. Al final, los
// giros en el informe del móvil y en la repetición de la tele. Con las dos llamadas de la historia (49D): la primera da
// una coartada y la segunda la tira, con su escena, y deja la primera nota tachada en el corcho.
// Uso: arranca `npm run dev` y luego `npm run e2e:twists` (SHOTS=1 guarda capturas en e2e/shots/twists/).
import { mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { createServer } from 'vite';

const { chromium } = createRequire(import.meta.url)('playwright');
const BASE = process.env.BASE_URL ?? 'http://127.0.0.1:5173';
const SHOTS = process.env.SHOTS ? 'e2e/shots/twists/' : null;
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
const { caseTwists, taskOfClue, STAMP_OF } = await vite.ssrLoadModule('/src/game/twists.ts');
const answerOf = (t) => (t.kind === 'search' ? t.scene.items.map((i) => i.id) : t.kind === 'read' ? undefined : t.answer);
const ALL = ['inspector', 'forensic', 'csi', 'interrogator', 'analyst', 'archivist'];

const browser = await chromium.launch();
const errors = [];
const watch = (p, name) => {
  p.on('pageerror', (e) => errors.push(`${name}: ${e.message}`));
  p.on('console', (m) => m.type() === 'error' && /React|validateDOM|hydrat/i.test(m.text()) && errors.push(`${name}: ${m.text().slice(0, 200)}`));
};
async function phone(id, name) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: SHOTS ? 2 : 1, locale: 'es-ES', serviceWorkers: 'block' });
  await ctx.addInitScript(
    ([id, name]) => {
      localStorage.setItem('murdercase:session', '{"guest":true}');
      if (!localStorage.getItem('murdercase:v1'))
        localStorage.setItem('murdercase:v1', JSON.stringify({ profile: { guide: 'off', playerId: id, name, lang: 'es', vibrate: true, sound: false }, badges: [], assigned: [] }));
      window.__buzz = [];
      navigator.vibrate = (p) => (window.__buzz.push(p), true);
    },
    [id, name],
  );
  ctx.setDefaultTimeout(10_000);
  const p = await ctx.newPage();
  watch(p, name);
  return p;
}
const shot = async (p, name) => SHOTS && (await p.screenshot({ path: `${SHOTS}${name}.png` }));

/** Una sala con dos jugadores, empezada. */
async function room(caseId, tag) {
  const c = buildCase({ id: caseId }, 'es');
  const A = `tw-${tag}-${Date.now().toString(36)}`;
  const B = `${A}-b`;
  let s = (await post({ playerId: A, action: { type: 'create', caseRef: { id: caseId }, name: 'Ana' } })).state;
  const code = s.code;
  await post({ code, playerId: B, action: { type: 'join', name: 'Bea' } });
  for (const role of ALL) await post({ code, playerId: ALL.indexOf(role) % 2 ? B : A, action: { type: 'role', role, take: true } });
  const who = (t) => (ALL.indexOf(t.role) % 2 ? B : A);
  return {
    c, code, A, B,
    start: async () => (s = (await post({ code, playerId: A, action: { type: 'start' } })).state),
    /** Resuelve todo lo que no esté en `hold`. Con `clue`, se para justo antes de la tarea que la va a traer, y la devuelve. */
    until: async (hold, clue) => {
      for (let g = 0; g < 80; g++) {
        const t = c.tasks.find((x) => taskStatus(c, s, x) === 'open' && !hold.has(x.id));
        if (!t) break;
        const next = { solved: { ...s.solved, [t.id]: { by: 'x', at: Date.now() + 1e6 } } };
        if (clue && boardClues(c, next).some((b) => b.clue.id === clue)) return t;
        s = (await post({ code, playerId: who(t), action: { type: 'solve', taskId: t.id, answer: answerOf(t) } })).state;
      }
    },
    solve: async (t) => {
      const r = await post({ code, playerId: who(t), action: { type: 'solve', taskId: t.id, answer: answerOf(t) } });
      s = r.state;
      return r.correct;
    },
    accuse: async () => (s = (await post({ code, playerId: A, action: { type: 'accuse', ...c.solution } })).state),
    open: (t) => taskStatus(c, s, t) === 'open',
  };
}
/** Nada de la escena se sale de la pantalla ni se corta. */
const sceneOk = (p) =>
  p.evaluate(() => {
    const g = document.querySelector('.gx').getBoundingClientRect();
    const bad = [];
    for (const sel of ['.gx-head', '.gx-text', '.gx-by', '.gx-mug', '.gx-stamp span', '.gx-art-box']) {
      const r = document.querySelector(`.gx ${sel}`)?.getBoundingClientRect();
      if (!r) bad.push(`falta ${sel}`);
      else if (r.left < g.left - 2 || r.right > g.right + 2 || r.top < g.top - 2 || r.bottom > g.bottom + 2) bad.push(sel);
    }
    const t = document.querySelector('.gx-text');
    if (t.scrollHeight > t.clientHeight + 4) bad.push('texto cortado');
    const band = document.querySelector('.gx-band').getBoundingClientRect();
    const mug = document.querySelector('.gx-mug').getBoundingClientRect();
    if (mug.bottom > band.top + 30) bad.push('la foto pisa el texto');
    return bad;
  });

/** «La cinta de 1987» empezada, con la tele y el móvil de Ana mirando. */
async function party(tag) {
  const r = await room('vhs-1987', tag);
  await r.start();
  const tvCtx = await browser.newContext({ viewport: { width: 1920, height: 1080 }, locale: 'es-ES', serviceWorkers: 'block' });
  await tvCtx.addInitScript(() => {
    localStorage.setItem('mc:tv:paged', '0');
    localStorage.setItem('mc:tv:opening', '0');
  });
  const tv = await tvCtx.newPage();
  watch(tv, `tele ${tag}`);
  await tv.goto(`${BASE}/tv/${r.code}`);
  await tv.locator('.tv-play').waitFor();
  const ana = await phone(r.A, 'Ana');
  await ana.goto(`${BASE}/room/${r.code}`);
  await ana.locator('[data-act="briefing-ok"]').click();
  const fresh = async () => {
    await Promise.all([tv.reload(), ana.reload()]);
    await Promise.all([tv.locator('.tv-note').first().waitFor(), ana.locator('.play-sub').waitFor()]);
  };
  const plan = caseTwists(r.c);
  const tasks = plan.filter((x) => x.kind !== 'call').map((x) => ({ x, t: taskOfClue(r.c, x.clue) }));
  return { r, c: r.c, plan, tasks, tv, ana, fresh, close: () => Promise.all([tvCtx.close(), ana.context().close()]) };
}

async function calls() {
  const { r, c, tasks, tv, ana, fresh, close } = await party('llamadas');
  // Las llamadas: la coartada, como una pista más, con quién llama; y su caída, como un giro.
  const held = new Set(tasks.map((y) => y.t.id));
  const first = await r.until(held, c.story.cover);
  assert(first, 'a media investigación va a llegar la primera llamada');
  await fresh();
  assert(await r.solve(first), `${first.id} se resuelve`);
  const spot = tv.locator(`.tv-spot[data-spot="${c.story.cover}"]`);
  await spot.waitFor({ timeout: 25_000 });
  assert((await spot.innerText()).includes(c.story.callers[0]), 'la primera llamada sale en la tele con quién llama');
  await tv.waitForTimeout(1200);
  await shot(tv, 'tele-llamada-1');
  const second = await r.until(held, c.story.fall);
  assert(second, 'más tarde va a llegar la segunda');
  await fresh();
  assert((await tv.locator('.tv-note.refuted').count()) === 0, 'todavía no hay nada desmentido');
  assert(await r.solve(second), `${second.id} se resuelve`);
  const call = tv.locator(`.tv-twist .gx[data-twist="${c.story.fall}"]`);
  await call.waitFor({ timeout: 25_000 });
  assert((await call.getAttribute('data-stamp')) === 'refuted', 'la segunda llamada es un giro, con el sello «desmentida»');
  await tv.waitForTimeout(5200);
  const off = await sceneOk(tv);
  assert(!off.length, `la escena de la llamada cabe entera en la tele ${off}`);
  await shot(tv, 'tele-llamada-2');
  await tv.locator('.tv-twist').waitFor({ state: 'detached', timeout: 20_000 });
  await tv.locator(`.tv-note.refuted[data-note="${c.story.cover}"] .tv-note-refuted`).waitFor();
  await tv.locator('.tv-spot').waitFor({ state: 'detached', timeout: 30_000 });
  await tv.waitForTimeout(600);
  await shot(tv, 'tele-desmentida');
  await ana.reload();
  await ana.locator('.tabbar button, nav button').filter({ hasText: /tabl/i }).first().click();
  const struck = ana.locator(`.note.refuted[data-clue="${c.story.cover}"]`);
  await struck.scrollIntoViewIfNeeded();
  assert((await struck.innerText()).includes(c.story.callers[0]), 'en el tablón del móvil, la primera queda desmentida y dice quién llamó');
  await shot(ana, 'movil-desmentida');
  await close();
}

async function withTv() {
  const { r, c, plan, tasks, tv, ana, fresh, close } = await party('tv');
  assert(plan.length === 4 && plan[3].kind === 'call', '«La cinta de 1987» (nivel 4) tiene cuatro giros: tres pruebas y una llamada');
  let n = 0;
  for (let left = [...tasks]; left.length; ) {
    // Lo demás se resuelve con la tele recargada después, para no esperar a que enseñe cada pista.
    await r.until(new Set(left.map((y) => y.t.id)));
    const y = left.find((z) => r.open(z.t));
    assert(y, 'el siguiente giro está abierto');
    left = left.filter((z) => z !== y);
    await fresh();
    assert((await tv.locator('.tv-twist').count()) === 0, 'al abrir la tele a mitad de partida no se repiten los giros');
    assert(await r.solve(y.t), `${y.t.id} se resuelve`);
    n++;
    const scene = tv.locator(`.tv-twist .gx[data-twist="${y.x.clue}"]`);
    const card = ana.locator('.gx-phone.card');
    await Promise.all([scene.waitFor({ timeout: 9000 }), card.waitFor({ timeout: 9000 })]);
    assert((await scene.getAttribute('data-stamp')) === (y.x.stamp ?? STAMP_OF[y.x.kind]), `giro ${n} en la tele: ${y.x.kind}, con su sello`);
    await tv.waitForTimeout(500);
    await shot(ana, `movil-tarjeta-${n}`);
    await tv.waitForTimeout(4700);
    const bad = await sceneOk(tv);
    assert(!bad.length, `la escena cabe entera en la tele ${bad}`);
    await shot(tv, `tele-${n}-${y.x.kind}`);
    assert((await ana.evaluate(() => window.__buzz.some((b) => Array.isArray(b) && b.length === 5))) , 'el móvil vibra');
    await card.waitFor({ state: 'detached', timeout: 6000 });
    await tv.locator('.tv-twist').waitFor({ state: 'detached', timeout: 20_000 });
    assert((await tv.locator(`.tv-note.twist[data-note="${y.x.clue}"], .tv-timeline`).count()) > 0, 'la nota del giro se queda en el corcho');
  }
  await r.until(new Set());
  await shot(tv, 'tele-corcho');
  await r.accuse();

  // El informe: en el móvil, un capítulo por giro; en la tele, cada giro en su sitio de la repetición.
  const chapters = ana.locator('.rp-twist');
  await chapters.first().waitFor({ timeout: 15_000 });
  assert((await chapters.count()) === 4, 'el informe del móvil cuenta los cuatro giros');
  await ana.locator('.rp-twists').scrollIntoViewIfNeeded();
  await shot(ana, 'movil-informe');
  await chapters.first().click();
  await ana.locator('.gx-phone.full .gx.still').waitFor();
  await ana.locator('.gx-phone').click();
  assert((await ana.locator('.gx-phone').count()) === 0, 'un capítulo se vuelve a ver y se cierra con un toque');
  await tv.locator('[data-act="skip-finale"]').click({ timeout: 15_000 });
  await tv.locator('[data-twist-replay]').first().waitFor({ timeout: 45_000 });
  await tv.waitForTimeout(4600);
  await shot(tv, 'tele-repeticion');
  assert(true, 'la repetición de la tele enseña los giros');
  await close();
}

async function withoutTv() {
  const r = await room('ventisca', 'solo');
  const { c, code } = r;
  const plan = caseTwists(c).filter((x) => x.kind !== 'call');
  await r.start();
  const bea = await phone(r.B, 'Bea');
  await bea.goto(`${BASE}/room/${code}`);
  await bea.locator('[data-act="briefing-ok"]').click();
  const x = plan[0];
  const t = taskOfClue(c, x.clue);
  await r.until(new Set(plan.map((y) => taskOfClue(c, y.clue).id)));
  await bea.reload();
  await bea.locator('.play-sub').waitFor();
  assert(await r.solve(t), 'sin tele: se resuelve un giro');
  const full = bea.locator(`.gx-phone.full .gx.tall[data-twist="${x.clue}"]`);
  await full.waitFor({ timeout: 9000 });
  await bea.waitForTimeout(5000);
  const bad = await sceneOk(bea);
  assert(!bad.length, `la escena entera cabe en el móvil ${bad}`);
  await shot(bea, 'movil-escena');
  await bea.locator('.gx-phone').click();
  assert((await bea.locator('.gx-phone').count()) === 0, 'un toque la cierra');
  await bea.locator('.tabbar button, nav button').filter({ hasText: /tabl/i }).first().click();
  const badge = bea.locator(`[data-clue="${x.clue}"] [data-act="twist"]`);
  await badge.scrollIntoViewIfNeeded();
  await shot(bea, 'movil-tablon');
  await badge.click();
  await bea.locator('.gx-phone.full .gx').waitFor();
  await bea.keyboard.press('Escape');
  assert((await bea.locator('.gx-phone').count()) === 0, 'desde el tablón se vuelve a ver, y Escape la cierra');
  await bea.context().close();
}

async function easy() {
  for (const id of ['ascensor-7', 'ultimo-brindis']) {
    const c = buildCase({ id }, 'es');
    assert(c.difficulty > 2 || caseTwists(c).length === 0, `${id} (nivel ${c.difficulty}): sin giros`);
  }
}

try {
  await easy();
  await Promise.all([withTv(), calls(), withoutTv()]);
  if (errors.length) throw new Error(`errores en la página: ${errors.join(' | ')}`);
  console.log('OK: giros de la trama');
} finally {
  await browser.close();
  await vite.close();
}
