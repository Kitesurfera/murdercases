// La puerta precintada y el paseo por la escena (fase 59): la inspectora lee el número con la linterna y abre; la
// criminalista entra andando, coge cada prueba y la marca; la tele lo ve por su cámara de pecho y otro móvil avisa.
// Uso: arranca `npm run dev` y luego `npm run e2e:walk` (SHOTS=carpeta guarda capturas; CASE=otro caso).
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
import { createServer } from 'vite';

const { chromium } = createRequire(import.meta.url)('playwright');
const BASE = process.env.BASE_URL ?? 'http://127.0.0.1:5173';
const SHOTS = process.env.SHOTS;
const LOOK = process.env.LOOK;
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
const CASE = process.env.CASE ?? 'ascensor-7';
const c = buildCase({ id: CASE }, 'es');
await vite.close();
const door = c.tasks.find((t) => t.kind === 'diorama');
const search = c.tasks.find((t) => t.kind === 'search');
const items = search.scene.items;

const A = `walk-${Date.now().toString(36)}`;
const B = `${A}-b`;
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const errors = [];
async function open(id, name, path, viewport, mobile = true) {
  const ctx = await browser.newContext({ viewport, isMobile: mobile, hasTouch: mobile, deviceScaleFactor: SHOTS && mobile ? 2 : 1, locale: 'es-ES' });
  await ctx.addInitScript(
    ([id, name]) => {
      if (!id) return;
      localStorage.setItem('murdercase:session', '{"guest":true}');
      if (!localStorage.getItem('murdercase:v1')) localStorage.setItem('murdercase:v1', JSON.stringify({ profile: { guide: 'off', playerId: id, name, lang: 'es', vibrate: false, sound: false }, badges: [], assigned: [] }));
    },
    [id, name],
  );
  const p = await ctx.newPage();
  p.on('pageerror', (e) => errors.push(`${name}: ${e.message}`));
  p.setDefaultTimeout(45_000);
  await p.goto(`${BASE}${path}`);
  return p;
}
const shot = async (p, name) => SHOTS && (await p.screenshot({ path: `${SHOTS}/${name}.png`, timeout: 90_000 }));
const look = (p, k) => LOOK && p.evaluate(([k, l]) => (k === '__door' ? window[k].viewer : window[k].viewer).setLook(l), [k, LOOK]);

try {
  const code = (await post({ playerId: A, action: { type: 'create', caseRef: { id: CASE }, name: 'Ana' } })).state.code;
  await post({ code, playerId: B, action: { type: 'join', name: 'Bea' } });
  for (const r of ['csi', 'analyst', 'archivist']) await post({ code, playerId: B, action: { type: 'role', role: r, take: true } });
  for (const r of ['inspector', 'forensic', 'interrogator']) await post({ code, playerId: A, action: { type: 'role', role: r, take: true } });
  await post({ code, playerId: A, action: { type: 'start' } });

  // ——— La puerta ———
  const ana = await open(A, 'Ana', `/room/${code}`, { width: 390, height: 844 });
  await ana.locator('[data-act="briefing-ok"]').click({ timeout: 6000 }).catch(() => {});
  await ana.locator('.role-chips .chip', { hasText: 'Inspector' }).click();
  await ana.locator(`.task-card.open[data-task="${door.id}"]`).click();
  await ana.locator('.door3d[data-ready="1"]').waitFor();
  await look(ana, '__door');
  const box = await ana.locator('.door3d canvas').boundingBox();
  // Al llegar, la luz está en el suelo: el número no se ve. Se lleva hasta el precinto.
  await ana.waitForTimeout(1200);
  await shot(ana, '1-puerta-a-oscuras');
  await ana.mouse.move(box.x + box.width * 0.5, box.y + box.height * 0.47);
  await ana.waitForFunction(() => {
    const d = window.__door;
    d.want.x = 0.02; d.want.y = 0.02;
    return Math.hypot(d.viewer.aim.x, d.viewer.aim.y) < 0.12;
  });
  await ana.waitForTimeout(900);
  await shot(ana, '2-precinto');
  for (const n of door.answer) await ana.locator('.keypad button', { hasText: new RegExp(`^${n}$`) }).click();
  await ana.locator('.k-ok').click();
  await ana.locator('.door3d[data-door="open"]').waitFor();
  await ana.waitForTimeout(SHOTS ? 5200 : 2600);
  await shot(ana, '3-abierta');
  assert(await ana.locator('[data-act="go-in"]').count() === 0, 'quien no lleva la científica no entra');
  assert((await get(code)).solved[door.id], 'la puerta queda abierta para todos');
  await ana.locator('.sheet .icon-btn, .sheet-close').first().click();

  // ——— La tele y la escena ———
  const tv = await open(null, 'tele', `/tv/${code}`, { width: 1920, height: 1080 }, false);
  await tv.locator('.tv-screen').waitFor();
  await ana.waitForTimeout(1500);
  const bea = await open(B, 'Bea', `/room/${code}`, { width: 390, height: 844 });
  await bea.locator('[data-act="briefing-ok"]').click({ timeout: 6000 }).catch(() => {});
  await bea.locator('.role-chips .chip', { hasText: 'Criminalista' }).click();
  await bea.locator(`.task-card.open[data-task="${search.id}"]`).click();
  await bea.locator('[data-act="walk"]').waitFor();
  await shot(bea, '4-entrar');
  await bea.locator('[data-act="walk"]').click();
  await bea.locator('.walk.ready').waitFor();
  await look(bea, '__walk');
  await bea.waitForTimeout(1500);
  await shot(bea, '5-dentro');

  // La palanca mueve de verdad (y no atraviesa nada)
  const at = () => bea.evaluate(() => ({ ...window.__walk.pose }));
  const p0 = await at();
  const st = await bea.locator('.walk-stick').boundingBox();
  const m = bea.mouse;
  await m.move(st.x + st.width / 2, st.y + st.height / 2);
  await m.down();
  await m.move(st.x + st.width / 2, st.y + 8, { steps: 3 });
  await bea.waitForFunction(([x, z]) => Math.hypot(window.__walk.pose.x - x, window.__walk.pose.z - z) > 0.25, [p0.x, p0.z]);
  await m.up();
  const p1 = await at();
  // Arrastrar la imagen gira la cabeza
  await m.move(200, 330);
  await m.down();
  await m.move(120, 330, { steps: 4 });
  await m.up();
  await bea.waitForTimeout(300);
  assert(Math.abs((await at()).yaw - p1.yaw) > 0.05, 'arrastrar mira alrededor');

  await tv.locator('.walk-tv[data-ready="1"]').waitFor();
  await look(tv, '__walkTv');
  // Ana avisa desde su móvil: sale en la tele y en el de Bea
  await ana.locator('[data-shout="left"]').click();
  await bea.locator('.walk-say', { hasText: 'Ana' }).waitFor();
  await tv.locator('.walk-tv-say', { hasText: 'Ana' }).waitFor();
  await shot(tv, '6-tele-aviso');
  await shot(ana, '6-movil-avisar');

  // Cada prueba: se planta delante, la examina y la marca
  const near = (id) =>
    bea.evaluate((id) => {
      const w = window.__walk;
      const s = w.spots.find((x) => x.id === id);
      // Un sitio libre a poco más de un metro, mirándola
      for (let r = 1; r < 2.4; r += 0.1)
        for (let a = 0; a < 48; a++) {
          const x = s.x + Math.cos((a * Math.PI) / 24) * r;
          const z = s.z + Math.sin((a * Math.PI) / 24) * r;
          const ok = !w.g.rects.some(([p, q, u, v]) => Math.hypot(Math.max(p - x, 0, x - q), Math.max(u - z, 0, z - v)) < 0.2) && Math.abs(x) < w.g.half - 0.31 && Math.abs(z) < w.g.half - 0.31;
          if (!ok) continue;
          w.pose = { x, z, yaw: Math.atan2(-(s.x - x), -(s.z - z)), pitch: Math.atan2(s.y - 1.6, r) };
          return s.uv;
        }
      throw new Error(`no se llega a ${id}`);
    }, id);
  for (const [i, it] of items.entries()) {
    const uv = await near(it.id);
    if (uv) {
      await bea.waitForTimeout(500);
      assert(!(await bea.locator('[data-act="examine"]').count()), 'un rastro limpiado no se ve con la linterna');
    }
    await bea.locator(`[data-light="${uv ? 'uv' : 'torch'}"]`).click();
    await bea.locator('[data-act="examine"]').waitFor();
    await bea.waitForTimeout(SHOTS ? 900 : 100);
    await shot(bea, `7-${i + 1}a-delante`);
    if (i === 0 && SHOTS) {
      await tv.waitForTimeout(4500);
      await shot(tv, '7-tele');
    }
    await bea.locator('[data-act="examine"]').click();
    await bea.locator(`[data-held="${it.id}"]`).waitFor();
    await tv.locator('.walk-tv-item', { hasText: it.label }).waitFor();
    await bea.waitForTimeout(SHOTS ? 2200 : 700);
    await shot(bea, `7-${i + 1}b-en-la-mano`);
    if (i === 0) await shot(tv, '7-tele-prueba');
    await bea.locator('[data-act="mark"]').click();
    await bea.locator(`.walk-count[data-found="${i + 1}"]`).waitFor();
    await bea.waitForFunction(() => !window.__walk.held);
  }
  await bea.locator('[data-done]').waitFor();
  await bea.waitForTimeout(800);
  await shot(bea, '8-registrada');
  await bea.waitForFunction(() => window.__walk.viewer.lightMode === 'day');
  const st1 = await get(code);
  assert(st1.solved[search.id]?.by === B, 'la búsqueda queda resuelta');
  await bea.locator('[data-act="walk-done"]').click();
  await bea.locator('.walk').waitFor({ state: 'detached' });
  await bea.locator('.scene.lit').waitFor();
  // Al cerrar la tarea, la tele vuelve al corcho
  await bea.locator('.sheet .icon-btn, .sheet-close').first().click();
  await tv.locator('.walk-tv').waitFor({ state: 'detached' });
  assert(!errors.length, errors.join('\n'));
  console.log('✅ puerta precintada, paseo, cámara de pecho y avisos');
} catch (e) {
  for (const x of errors) console.log('error de página:', x);
  if (SHOTS) for (const ctx of browser.contexts()) for (const p of ctx.pages()) await p.screenshot({ path: `${SHOTS}/zz-${p.url().includes('tv') ? 'tv' : p.viewportSize().width}-${Math.random().toString(36).slice(2, 5)}.png` }).catch(() => {});
  throw e;
} finally {
  await browser.close();
}
