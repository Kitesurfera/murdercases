// Fase 88: «Vuestra comisaría». Con la vitrina vacía, con doce casos (se coge un objeto, la foto del equipo, un diploma),
// sin 3D, y el aviso al resolver un caso de verdad: el objeto va a la vitrina y, con el tercero, llega la cafetera.
// Uso: arranca `npm run dev` y luego `npm run e2e:station` (SHOTS=1 guarda capturas en e2e/shots/station/).
import { mkdirSync } from 'node:fs';
import { chromium } from './browser.mjs';
import { createServer } from 'vite';

const BASE = process.env.BASE_URL ?? 'http://127.0.0.1:5173';
const SHOTS = process.env.SHOTS ? 'e2e/shots/station/' : null;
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
const { buildCase, BUILTIN_IDS } = await vite.ssrLoadModule('/src/game/catalog.ts');
const { taskStatus } = await vite.ssrLoadModule('/src/game/engine.ts');
const { souvenirAt, CORK, ROOM, frameAt } = await vite.ssrLoadModule('/src/game/station.ts');
const { look } = await vite.ssrLoadModule('/src/game/walk.ts');
const { encodeAvatar, randomAvatar } = await vite.ssrLoadModule('/src/game/avatar.ts');
const { rng } = await vite.ssrLoadModule('/src/game/rng.ts');
const answerOf = (t) => (t.kind === 'search' ? t.scene.items.map((i) => i.id) : t.kind === 'read' ? undefined : t.answer);
const ALL = ['inspector', 'forensic', 'csi', 'interrogator', 'analyst', 'archivist'];
const browser = await chromium.launch();
const errors = [];
const shot = async (p, name) => SHOTS && (await p.screenshot({ path: `${SHOTS}${name}.png` }));
const TEAM = ['Ana', 'Bea', 'Carlos', 'Dani'];
const r = rng(4);
const looks = TEAM.map(() => encodeAvatar(randomAvatar(() => r.next())));
const badges = (n) =>
  BUILTIN_IDS.slice(0, n).map((id, i) => ({ room: `AB${i}`, caseRef: { id }, difficulty: 2, minutes: 60, stars: 1 + (i % 3), timeMs: 2_400_000, hints: 0, mistakes: 0, roles: ['csi'], team: TEAM.slice(0, 2 + (i % 3)), looks: looks.slice(0, 2 + (i % 3)), solvedAt: Date.parse('2026-03-01') + i * 5e8 })).reverse();

const phone = async (id, { n = 0, gpu = '1', diplomas = [], size = { width: 390, height: 844 } } = {}) => {
  const ctx = await browser.newContext({ viewport: size, isMobile: true, hasTouch: true, deviceScaleFactor: SHOTS ? 2 : 1, locale: 'es-ES', serviceWorkers: 'block' });
  ctx.setDefaultTimeout(30_000);
  await ctx.addInitScript(
    ([id, badges, diplomas, gpu]) => {
      localStorage.setItem('murdercase:session', '{"guest":true}');
      localStorage.setItem('mc:gpu', gpu);
      if (!localStorage.getItem('murdercase:v1'))
        localStorage.setItem('murdercase:v1', JSON.stringify({ profile: { guide: 'off', playerId: id, name: 'Ana', lang: 'es', vibrate: false, sound: false }, badges, assigned: [], diplomas }));
    },
    [id, badges(n), diplomas, gpu],
  );
  const p = await ctx.newPage();
  p.on('pageerror', (e) => errors.push(e.message));
  if (process.env.DEBUG) p.on('console', (m) => /error|warn/.test(m.type()) && console.log(m.text().slice(0, 300)));
  return p;
};
/** Se planta delante de algo y lo mira. */
const face = async (p, from, at, id) => {
  // La cámara vuelve a su sitio al dejar algo: hasta entonces no se puede mirar a otro lado
  await p.waitForFunction(() => !window.__walk.held);
  await p.evaluate(([from, l]) => Object.assign(window.__walk.pose, from, l), [from, look(from.x, from.z, at)]);
  await p.waitForFunction((id) => window.__walk.near?.id === id, id);
};
const enter = async (p) => {
  await p.locator('[data-act="station"]').click();
  await p.locator('.station-walk.ready').waitFor({ timeout: 60_000 });
};
const use = async (p, held) => {
  await p.locator('[data-act="examine"]').click();
  await p.locator(`[data-held="${held}"]`).waitFor();
  await p.waitForTimeout(SHOTS ? 1200 : 400);
};

try {
  const A = `st-${Date.now().toString(36)}`;
  // ——— Recién estrenada ———
  {
    const p = await phone(`${A}-0`);
    await p.goto(`${BASE}/?tab=achievements`);
    await p.locator('[data-station-card="0"]').waitFor();
    assert((await p.locator('[data-goal="coffee"]').textContent()).includes('3'), 'sin casos, la portada dice que con tres llega la cafetera');
    await shot(p, '1-vacia');
    await enter(p);
    await p.waitForTimeout(SHOTS ? 1200 : 200);
    await shot(p, '2-vacia-dentro');
    assert((await p.locator('.walk-tip').textContent()).length > 20, 'y dentro explica cómo se llena la vitrina');
    await p.locator('[data-act="walk-close"]').click();
    await p.locator('.station-walk').waitFor({ state: 'detached' });
    await p.context().close();
  }

  // ——— Con doce casos ———
  {
    const p = await phone(`${A}-1`, { n: 12, diplomas: [{ id: 'blood', at: Date.parse('2026-04-01') }] });
    await p.goto(`${BASE}/?tab=achievements`);
    await p.locator('[data-station-card="12"]').waitFor();
    assert((await p.locator('.station-last span').count()) === 7 && (await p.locator('[data-goal="sofa"]').count()) === 1, 'con doce casos, los últimos objetos y lo que falta para el sofá');
    await p.waitForFunction(() => document.querySelector('.station-card-home img')?.naturalWidth > 0);
    await p.waitForTimeout(SHOTS ? 600 : 0);
    await shot(p, '3-portada');
    await enter(p);
    await p.waitForTimeout(SHOTS ? 1500 : 200);
    await shot(p, '4-dentro');
    const id = BUILTIN_IDS[1];
    await face(p, { x: -1.75, z: souvenirAt(1).z }, souvenirAt(1), id);
    await use(p, id);
    await shot(p, '5-objeto');
    const card = await p.locator(`[data-held="${id}"]`).textContent();
    assert(card.includes('El último brindis') && card.includes('Ana, Bea, Carlos'), 'al coger un objeto se lee de qué caso es y quién lo resolvió');
    await p.locator('[data-act="leave"]').click();
    await p.locator('[data-held]').waitFor({ state: 'detached' });
    await p.locator('[data-act="examine"]').waitFor();
    assert(true, 'se deja en su sitio y se puede volver a coger');
    await face(p, { x: -1.4, z: -0.9 }, { x: CORK.x - 0.26, y: CORK.y, z: ROOM.z0 }, 'team');
    await use(p, 'team');
    assert((await p.locator('.station-team li').count()) === 4 && (await p.locator('.station-team').textContent()).includes('12 casos'), 'en la foto están los cuatro, con los casos resueltos juntos');
    await shot(p, '6-equipo');
    await p.locator('[data-act="leave"]').click();
    await p.locator('[data-held]').waitFor({ state: 'detached' });
    await face(p, { x: 2.2, z: frameAt(0).z + 0.2 }, { x: ROOM.x1, ...frameAt(0) }, 'dipl:blood');
    await use(p, 'dipl:blood');
    await shot(p, '7-diploma');
    assert((await p.locator('.station-card .diploma').count()) === 1, 'los diplomas de la Academia cuelgan de la pared');
    await p.locator('[data-act="leave"]').click();
    await p.locator('[data-act="walk-close"]').click();
    await p.locator('[data-act="station"]').waitFor();
    assert(Number(await p.evaluate(() => localStorage.getItem('mc:station'))) > 0, 'al salir queda apuntada la visita');
    await p.context().close();
  }

  // ——— Sin 3D ———
  {
    const p = await phone(`${A}-2`, { n: 5, gpu: '0' });
    await p.goto(`${BASE}/?tab=achievements`);
    await p.locator('[data-station-card="5"]').waitFor();
    assert((await p.locator('[data-act="station"]').count()) === 0, 'sin 3D no hay puerta, pero sí la lista de objetos');
    await p.context().close();
  }

  // ——— Al resolver un caso ———
  {
    const B = `${A}-3`;
    const p = await phone(B, { n: 2 });
    let s = (await post({ playerId: B, action: { type: 'create', caseRef: { id: 'chef-cocina' }, name: 'Ana' } })).state;
    const O = `${A}-otra`;
    await post({ code: s.code, playerId: O, action: { type: 'join', name: 'Bea' } });
    const who = (role) => (ALL.indexOf(role) % 2 ? O : B);
    for (const role of ALL) await post({ code: s.code, playerId: who(role), action: { type: 'role', role, take: true } });
    s = (await post({ code: s.code, playerId: B, action: { type: 'start' } })).state;
    const c = buildCase(s.caseRef, 'es');
    for (let t; (t = c.tasks.find((x) => taskStatus(c, s, x) === 'open')); ) s = (await post({ code: s.code, playerId: who(t.role), action: { type: 'solve', taskId: t.id, answer: answerOf(t) } })).state;
    const { suspectId, methodId, motiveId } = c.solution;
    s = (await post({ code: s.code, playerId: B, action: { type: 'accuse', suspectId, methodId, motiveId } })).state;
    assert(s.result?.solved, 'caso resuelto');
    await p.goto(`${BASE}/room/${s.code}`);
    const news = p.locator('[data-act="to-station"]');
    await news.waitFor({ timeout: 60_000 });
    await news.scrollIntoViewIfNeeded();
    await shot(p, '8-aviso');
    assert((await news.textContent()).includes('cafetera'), 'el resultado dice qué va a la vitrina y que llega la cafetera');
    const saved = await p.evaluate(() => JSON.parse(localStorage.getItem('murdercase:v1')).badges[0]);
    assert(saved.looks?.length === 2 && saved.looks.every((x) => typeof x === 'string'), 'con la chapa se guarda el aspecto de cada quien, para la foto');
    await news.click();
    await p.locator('.station-walk.ready').waitFor({ timeout: 60_000 });
    assert((await p.locator('.station-walk').getAttribute('data-station')) === '3', 'y un toque lleva dentro, con el objeto nuevo');
    await p.waitForTimeout(SHOTS ? 1500 : 200);
    await shot(p, '9-nuevo');
    await p.context().close();
  }
  assert(errors.length === 0, `sin errores de página ${errors.join(' | ')}`);
  console.log('\n✅ e2e station OK');
} catch (e) {
  let i = 0;
  if (SHOTS) for (const x of browser.contexts()) for (const p of x.pages()) await p.screenshot({ path: `${SHOTS}fallo-${i++}.png` }).catch(() => {});
  throw e;
} finally {
  await browser.close();
  await vite.close();
}
