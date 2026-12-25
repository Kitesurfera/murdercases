// Fase 76: la acusación equivocada. Se acusa a un inocente y la tele lo cuenta en tres planos (la sala, la prueba que le
// exculpa y el periódico); en el móvil queda su ficha «En libertad». La prueba se dice según lo que lleve el equipo:
// en el tablón, en el cuaderno de alguien o por encontrar. Al volver a abrir la tele, no se repite.
// Uso: arranca `npm run dev` y luego `node e2e/wrong.mjs` (SHOTS=carpeta/ guarda capturas; TV=1920x1080, L=es).
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
import { createServer } from 'vite';

const { chromium } = createRequire(import.meta.url)('playwright');
const BASE = process.env.BASE_URL ?? 'http://127.0.0.1:5173';
const L = process.env.L ?? 'es';
const [TW, TH] = (process.env.TV ?? '1280x720').split('x').map(Number);
const SHOTS = process.env.SHOTS;
if (SHOTS) mkdirSync(SHOTS.replace(/[^/]*$/, ''), { recursive: true });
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
const { taskStatus } = await vite.ssrLoadModule('/src/game/engine.ts');
const { alibiOf } = await vite.ssrLoadModule('/src/game/report.ts');
await vite.close();
const answerOf = (t) => (t.kind === 'search' ? t.scene.items.map((i) => i.id) : t.kind === 'read' ? undefined : t.answer);

const browser = await chromium.launch();
const errors = [];
const open = async (id, tv) => {
  const ctx = await browser.newContext({ viewport: tv ? { width: TW, height: TH } : { width: +(process.env.VW ?? 390), height: +(process.env.VH ?? 844) }, isMobile: !tv, hasTouch: !tv, deviceScaleFactor: 1, locale: L, serviceWorkers: 'block' });
  await ctx.addInitScript(
    ([id, L]) => {
      localStorage.setItem('murdercase:session', '{"guest":true}');
      if (!localStorage.getItem('murdercase:v1')) localStorage.setItem('murdercase:v1', JSON.stringify({ profile: { guide: 'off', playerId: id, name: 'Ana', lang: L, vibrate: false, sound: false }, badges: [], assigned: [] }));
    },
    [id, L],
  );
  const p = await ctx.newPage();
  p.on('pageerror', (e) => errors.push(e.message));
  return p;
};
const seenKinds = new Set();
try {
  for (const [id, stop] of (process.env.CASES ?? 'carnaval:end,compana-1:start').split(',').map((x) => x.split(':'))) {
    const c = buildCase({ id }, L);
    const A = `wr-${Date.now().toString(36)}-${id}`;
    let s = (await post({ playerId: A, action: { type: 'create', caseRef: { id }, name: 'Ana' } })).state;
    const code = s.code;
    await post({ code, playerId: `${A}-b`, action: { type: 'join', name: 'Bea' } });
    for (const role of ['inspector', 'forensic', 'csi', 'interrogator', 'analyst', 'archivist']) await post({ code, playerId: A, action: { type: 'role', role, take: true } });
    s = (await post({ code, playerId: A, action: { type: 'start' } })).state;
    // Se busca un inocente cuya prueba esté donde toca en este momento de la partida.
    const want = { end: 'board', start: 'missing', mid: 'kept' }[stop];
    let who = null;
    for (let g = 0; g < 90 && !who; g++) {
      if (stop !== 'end' || !c.tasks.some((x) => taskStatus(c, s, x) === 'open')) who = c.suspects.find((x) => x.id !== c.solution.suspectId && alibiOf(c, s, x.id)?.k === want);
      const t = c.tasks.find((x) => taskStatus(c, s, x) === 'open');
      if (who || !t) break;
      s = (await post({ code, playerId: A, action: { type: 'solve', taskId: t.id, answer: answerOf(t) } })).state;
    }
    if (!who) {
      console.log(`  · ${id}: nadie con la prueba «${want}»`);
      who = c.suspects.find((x) => x.id !== c.solution.suspectId);
    }
    const kind = alibiOf(c, s, who.id)?.k ?? 'none';
    seenKinds.add(kind);
    const [tv, ph] = [await open('tele', true), await open(A, false)];
    await tv.goto(`${BASE}/tv/${code}`);
    await tv.locator('.tv-staged.is-playing').waitFor();
    await tv.locator('[data-act="skip-opening"]').click({ timeout: 2500 }).catch(() => {});
    assert((await tv.locator('[data-tv-wrong]').count()) === 0, `${id}: antes de acusar, nada`);
    await ph.goto(`${BASE}/room/${code}`);
    await ph.locator('.play-head').waitFor();
    await ph.locator('[data-act="briefing-ok"]').click({ timeout: 2500 }).catch(() => {});
    await ph.locator('.tabbar [data-tab="accuse"]').click();
    await post({ code, playerId: A, action: { type: 'accuse', suspectId: who.id, methodId: c.methods[0].id, motiveId: c.motives[0].id } });
    const at = async (k) => {
      await tv.locator(`[data-tv-wrong="${k}"]`).waitFor({ timeout: 25_000 });
      await tv.waitForTimeout(k === 'paper' ? 2600 : 1900);
      if (SHOTS) await tv.screenshot({ path: `${SHOTS}${id}-${k}.png` });
      const out = await tv.evaluate(() => {
        const root = document.querySelector('[data-tv-wrong]').getBoundingClientRect();
        return [...document.querySelectorAll('.tv-wrong h2, .tv-wrong p, .tv-wrong strong, .tv-wrong header')].filter((e) => {
          const r = e.getBoundingClientRect();
          return r.left < root.left - 1 || r.right > root.right + 1 || r.top < root.top - 1 || r.bottom > root.bottom + 1;
        }).map((e) => e.textContent);
      });
      assert(!out.length, `${id}: «${k}» cabe en la tele ${out.join(' | ')}`);
    };
    await at('room');
    if (kind !== 'none') {
      await at('proof');
      assert((await tv.locator('[data-alibi]').getAttribute('data-alibi')) === kind, `${id}: la prueba, donde está (${kind})`);
    }
    await at('paper');
    await tv.locator('[data-tv-wrong]').waitFor({ state: 'detached', timeout: 25_000 });
    assert(true, `${id}: la tele vuelve al tablón`);
    const card = ph.locator('[data-freed]');
    await card.waitFor();
    assert((await card.getAttribute('data-freed')) === who.id && (await card.getAttribute('data-alibi')) === kind, `${id}: su ficha en el móvil`);
    await card.scrollIntoViewIfNeeded();
    assert(await ph.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${id}: cabe a lo ancho`);
    if (SHOTS) await ph.screenshot({ path: `${SHOTS}${id}-movil.png` });
    await tv.reload();
    await tv.locator('.tv-staged.is-playing').waitFor();
    await tv.waitForTimeout(1500);
    assert((await tv.locator('[data-tv-wrong]').count()) === 0, `${id}: al recargar no se repite`);
    await tv.context().close();
    await ph.context().close();
  }
  assert(!errors.length, `sin errores de página ${errors.join(' | ')}`);
  console.log(`OK: acusación equivocada (${[...seenKinds].join(', ')})`);
} finally {
  await browser.close();
}
