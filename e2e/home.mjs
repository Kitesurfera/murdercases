// Fase 87: «Registro en casa». Dos móviles y la tele: con dos pistas se pide la orden; el juez no firma la primera (y
// cuenta como un error) y sí la segunda; la tele enseña el papel con el sello; quien lleva criminalística entra con la
// linterna, abre los seis sitios y se lleva lo importante; la tele lo ve por la cámara de pecho y el otro móvil avisa
// («a la izquierda»). También sin 3D y en un móvil solo.
// Uso: arranca `npm run dev` y luego `npm run e2e:home` (SHOTS=1 guarda capturas en e2e/shots/home/).
import { mkdirSync } from 'node:fs';
import { chromium } from './browser.mjs';
import { createServer } from 'vite';

const BASE = process.env.BASE_URL ?? 'http://127.0.0.1:5173';
const SHOTS = process.env.SHOTS ? 'e2e/shots/home/' : null;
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
const { canAsk, weakness } = await vite.ssrLoadModule('/src/game/home.ts');
const answerOf = (t) => (t.kind === 'search' ? t.scene.items.map((i) => i.id) : t.kind === 'read' ? undefined : t.answer);
const ALL = ['inspector', 'forensic', 'csi', 'interrogator', 'analyst', 'archivist'];
const browser = await chromium.launch();
// La tele, en otro navegador: así cada 3D tiene su proceso y no se esperan
const salon = await chromium.launch();
const errors = [];
const shot = async (p, name) => SHOTS && (await p.screenshot({ path: `${SHOTS}${name}.png` }));

const phone = async (id, name, { tv, gpu = '1' } = {}) => {
  const ctx = await (tv ? salon : browser).newContext(
    tv
      ? { viewport: { width: 1920, height: 1080 }, locale: 'es-ES', serviceWorkers: 'block' }
      : { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: SHOTS ? 2 : 1, locale: 'es-ES', serviceWorkers: 'block' },
  );
  ctx.setDefaultTimeout(30_000);
  await ctx.addInitScript(
    ([id, name, gpu]) => {
      localStorage.setItem('murdercase:session', '{"guest":true}');
      localStorage.setItem('mc:tvlite', '0');
      localStorage.setItem('mc:tv:paged', '0');
      localStorage.setItem('mc:gpu', gpu);
      if (!localStorage.getItem('murdercase:v1'))
        localStorage.setItem('murdercase:v1', JSON.stringify({ profile: { guide: 'off', playerId: id, name, lang: 'es', vibrate: false, sound: false }, badges: [], assigned: [] }));
    },
    [id, name, gpu],
  );
  const p = await ctx.newPage();
  p.on('pageerror', (e) => errors.push(e.message));
  if (process.env.DEBUG) p.on('console', (m) => /error|warn/.test(m.type()) && console.log(`[${name}]`, m.text().slice(0, 300)));
  return p;
};
const openTask = async (p, id) => {
  await p.locator('[data-tab="tasks"]').click();
  const chip = p.locator('.role-chips .chip');
  for (let i = 0; i < (await chip.count()) && !(await p.locator(`[data-task="${id}"]`).count()); i++) await chip.nth(i).click();
  await p.locator(`[data-task="${id}"]`).click();
};
const board = (p) => p.locator('[data-tab="board"]').click();

try {
  const A = `ho-${Date.now().toString(36)}`;
  const B = `${A}-b`;
  // Ana lleva criminalística; Bea, el resto de la mitad
  const who = (role) => (ALL.indexOf(role) % 2 ? B : A);
  const make = async (ref, ready) => {
    let s = (await post({ playerId: A, action: { type: 'create', caseRef: ref, name: 'Ana' } })).state;
    await post({ code: s.code, playerId: B, action: { type: 'join', name: 'Bea' } });
    for (const role of ALL) await post({ code: s.code, playerId: who(role), action: { type: 'role', role, take: true } });
    s = (await post({ code: s.code, playerId: A, action: { type: 'start', home: true } })).state;
    const c = buildCase(s.caseRef, 'es');
    while (!ready(c, s)) {
      const t = c.tasks.find((x) => x.kind !== 'photo' && taskStatus(c, s, x) === 'open');
      s = (await post({ code: s.code, playerId: who(t.role), action: { type: 'solve', taskId: t.id, answer: answerOf(t) } })).state;
    }
    return { s, c };
  };
  const good = (c, s, x) => boardClues(c, s).map((b) => b.clue.id).filter((id) => !weakness(c, id, x));
  const target = (c) => c.solution.suspectId;
  const { s: s0, c } = await make({ id: 'carnaval' }, (c, s) => canAsk(c, s) && good(c, s, target(c)).length >= 2);
  assert(s0.caseRef.home === true, 'la partida empieza con las casas preparadas');
  const x = target(c);
  const task = c.tasks.find((t) => t.kind === 'home' && t.suspect === x);
  const [ana, bea, tv] = await Promise.all([phone(A, 'Ana'), phone(B, 'Bea'), phone(`${A}-tele`, 'tele', { tv: true })]);
  for (const p of [ana, bea]) {
    await p.goto(`${BASE}/room/${s0.code}`);
    await p.locator('[data-act="briefing-ok"]').click();
  }
  await tv.goto(`${BASE}/tv/${s0.code}`);
  await tv.locator('.tv-play, .tv-note').first().waitFor();

  // ——— La orden ———
  await board(bea);
  await bea.locator('[data-warrant-offer]').scrollIntoViewIfNeeded();
  await shot(bea, '1-oferta');
  await bea.locator('[data-act="warrant"]').click();
  const send = bea.locator('[data-act="warrant-send"]');
  assert(await send.isDisabled(), 'sin elegir a nadie ni dos pistas, no se envía');
  const ok = good(c, s0, x);
  const bad = boardClues(c, s0).map((b) => b.clue.id).find((id) => weakness(c, id, x));
  await bea.locator(`.warrant-form [data-suspect="${x}"]`).click();
  await bea.locator(`.warrant-form [data-clue="${ok[0]}"]`).click();
  await bea.locator(`.warrant-form [data-clue="${bad}"]`).click();
  await shot(bea, '2-elegir');
  await send.click();
  await bea.locator('[data-warrant="reading"]').waitFor();
  await bea.locator('[data-warrant="no"]').waitFor();
  await tv.locator('[data-tv-warrant="no"] [data-warrant="no"]').waitFor();
  await bea.waitForTimeout(500);
  await shot(bea, '3-denegada');
  await shot(tv, '3-tele-denegada');
  let s = (await post({ code: s0.code, playerId: A, action: { type: 'ping' } })).state;
  assert(s.mistakes === 1 && !s.warrant, 'si una pista no vale, el juez no firma y cuenta como un error');
  await bea.locator('[data-act="warrant-again"]').click();
  assert((await ana.locator('[data-task^="x-home-"]').count()) === 0, 'sin orden no hay ninguna casa en la lista');
  for (const id of ok.slice(0, 2)) await bea.locator(`.warrant-form [data-clue="${id}"]`).click();
  await send.click();
  await bea.locator('[data-warrant="ok"]').waitFor();
  await tv.locator('[data-tv-warrant="ok"] [data-warrant="ok"]').waitFor();
  await bea.waitForTimeout(1100);
  await shot(bea, '4-firmada');
  await shot(tv, '4-tele-orden');
  await bea.locator('[data-act="warrant-ok"]').click();
  await bea.locator(`[data-warrant-for="${x}"]`).waitFor();
  assert((await bea.locator('[data-act="warrant"]').count()) === 0, 'firmada, ya no se puede pedir otra');

  // ——— La casa ———
  await openTask(ana, task.id);
  await ana.locator('[data-act="walk"]').waitFor();
  await shot(ana, '5-tarea');
  await ana.locator('[data-act="walk"]').click();
  await ana.locator('.home-walk.ready').waitFor({ timeout: 60_000 });
  await ana.waitForTimeout(SHOTS ? 1500 : 300);
  await shot(ana, '6-dentro');
  await tv.locator('[data-home][data-ready="1"]').waitFor({ timeout: 60_000 });
  assert(true, 'al entrar, la tele enseña la cámara de pecho');
  await bea.locator(`[data-live="${task.id}"]`).waitFor();
  await bea.locator('[data-shout="left"]').click();
  await ana.locator('.walk-say', { hasText: 'Bea' }).waitFor();
  assert(true, 'desde el otro móvil se le avisa de por dónde ir');
  await shot(bea, '7-avisar');
  if (SHOTS) {
    await tv.waitForTimeout(2500);
    await shot(tv, '7-tele-casa');
  }
  const near = (id) =>
    ana.evaluate((id) => {
      const w = window.__walk;
      const s = w.spots.find((q) => q.id === id);
      const p = w.stand(s);
      w.pose = { ...p, yaw: Math.atan2(-(s.x - p.x), -(s.z - p.z)), pitch: Math.atan2(s.y - 1.6, Math.hypot(s.x - p.x, s.z - p.z)) };
    }, id);
  const order = [...task.spots].sort((a, b) => (a.id === task.answer ? 1 : 0) - (b.id === task.answer ? 1 : 0)).filter((q, i) => SHOTS || i < 2 || q.id === task.answer);
  let spotted;
  for (const [i, sp] of order.entries()) {
    await near(sp.id);
    const go = ana.locator('[data-act="examine"]');
    await go.waitFor();
    if (SHOTS) await ana.waitForTimeout(900);
    await shot(ana, `8-${i + 1}-${sp.id}`);
    await go.click();
    if (SHOTS) {
      await ana.waitForTimeout(850);
      await shot(ana, `8-${i + 1}-${sp.id}-abre`);
    }
    await ana.locator(`[data-held="${sp.id}"]`).waitFor();
    if (SHOTS) await ana.waitForTimeout(700);
    await shot(ana, `8-${i + 1}-${sp.id}-mano`);
    if (sp.id !== task.answer) {
      assert((await ana.locator('[data-act="take"]').count()) === 0, `${sp.id}: lo que no viene a cuento solo se puede dejar`);
      await ana.locator('[data-act="leave"]').click();
      await ana.waitForFunction(() => !window.__walk.held);
    } else {
      await tv.locator('.walk-tv-item', { hasText: sp.label }).waitFor();
      if (SHOTS) await tv.waitForTimeout(1200);
      await shot(tv, '9-tele-hallazgo');
      // La nota dura unos segundos en la tele: se espera desde ya
      spotted = tv
        .locator(`[data-spot="c-x-home-${x}"]`)
        .waitFor({ timeout: 90_000 })
        .then(() => tv.waitForTimeout(900))
        .then(() => shot(tv, '12-tele-pista'));
      await ana.locator('[data-act="take"]').click();
      await ana.locator('.home-walk [data-done]').waitFor();
    }
  }
  await ana.waitForTimeout(700);
  await shot(ana, '10-hecho');
  s = (await post({ code: s0.code, playerId: A, action: { type: 'ping' } })).state;
  assert(!!s.solved[task.id] && s.mistakes === 1, 'con lo importante en la bolsa, la tarea queda resuelta y sin más errores');
  await ana.locator('[data-act="walk-done"]').click();
  await ana.locator('.revealed .clue-card').waitFor();
  await ana.locator('.revealed').scrollIntoViewIfNeeded();
  await shot(ana, '11-pista');
  await spotted;
  assert(true, 'lo encontrado sale en la tele');
  await ana.locator('[data-act="walk"]').click();
  await ana.locator('.home-walk.ready .walk-stick').waitFor({ timeout: 60_000 });
  assert((await ana.locator('.home-walk [data-done]').count()) === 0, 'resuelta, se puede volver a pasear por la casa');
  await ana.locator('[data-act="walk-close"]').click();

  // ——— Sin 3D y en un móvil solo ———
  {
    const p = await phone(`${A}-solo`, 'Eva', { gpu: '0' });
    await p.goto(BASE);
    const { code, id, answer } = await p.evaluate(async () => {
      localStorage.setItem('mc:duo', '1');
      const { createLocalRoom, loadLocalRoom } = await import('/src/lib/localRoom.ts');
      const { ensureCase } = await import('/src/lib/caseFiles.ts');
      const { buildCase } = await import('/src/game/caseBook.ts');
      const ref = { id: 'gen-solo', gen: { seed: 7263, difficulty: 3, minutes: 60, v: 13 } };
      await ensureCase?.(ref, 'es');
      const code = createLocalRoom(ref, 'Eva');
      const s = loadLocalRoom(code);
      const c = buildCase(s.caseRef, 'es');
      const inno = c.suspects.find((x) => x.id !== c.solution.suspectId).id;
      for (const t of c.tasks.filter((x) => x.kind !== 'call' && x.kind !== 'home').slice(0, 12)) s.solved[t.id] = { by: s.players[0].id, at: Date.now() - 60_000 };
      s.warrant = { at: Date.now() - 60_000, by: s.players[0].id, suspect: inno, clues: [] };
      if (s.caseRef.call) s.pickup = { at: Date.now(), by: s.players[0].id };
      localStorage.setItem(`mc:local:${code}`, JSON.stringify(s));
      localStorage.setItem('mc:duo', '0');
      const t = c.tasks.find((x) => x.kind === 'home' && x.suspect === inno);
      return { code, id: t.id, answer: t.answer };
    });
    await p.goto(`${BASE}/room/${code}`);
    await p.locator('[data-act="briefing-ok"]').click();
    await openTask(p, id);
    await p.locator('[data-place="coat"]').click();
    await p.locator('[data-found-in="coat"]').waitFor();
    assert((await p.locator('[data-act="take"]').count()) === 0, 'sin 3D se elige dónde mirar en una lista');
    await p.locator(`[data-place="${answer}"]`).click();
    await shot(p, '13-lista');
    await p.locator('[data-act="take"]').click();
    await p.locator(`[data-seen="${answer}"]`).waitFor();
    await p.locator('.revealed .clue-card').waitFor();
    await shot(p, '14-libra');
    assert(true, 'y en casa de quien no fue, lo encontrado libra');
  }
  assert(errors.length === 0, `sin errores de página ${errors.join(' | ')}`);
  console.log('\n✅ e2e home OK');
} catch (e) {
  // Con SHOTS, lo que se veía en cada pantalla al fallar
  let i = 0;
  if (SHOTS) for (const x of [...browser.contexts(), ...salon.contexts()]) for (const p of x.pages()) await p.screenshot({ path: `${SHOTS}fallo-${i++}.png` }).catch(() => {});
  throw e;
} finally {
  await browser.close();
  await salon.close();
  await vite.close();
}
