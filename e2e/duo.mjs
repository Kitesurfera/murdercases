// Fase 79: «Prueba y manual» con dos móviles. Quien lleva la tarea ve el aparato; a la otra persona le llega el aviso y
// abre el manual. Se falla una vez (el aparato cambia, el manual no), se abre con lo que dice la página y aparece la
// tarea. Después, jugando solo: el manual debajo, y se puede forzar. Además, las comprobaciones de la auditoría.
// Uso: arranca `npm run dev` y luego `node e2e/duo.mjs` (SHOTS=carpeta/; L=es; VW, VH; CASES=id,semilla-nivel).
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
import { createServer } from 'vite';
import { chromium } from './browser.mjs';
import { makeCheck, report } from './auditCheck.mjs';

const BASE = process.env.BASE_URL ?? 'http://127.0.0.1:5173';
const L = process.env.L ?? 'es';
const viewport = { width: +(process.env.VW ?? 390), height: +(process.env.VH ?? 844) };
const SHOTS = process.env.SHOTS;
const OUT = SHOTS ?? new URL('./shots/duo/', import.meta.url).pathname;
mkdirSync(OUT.replace(/[^/]*$/, ''), { recursive: true });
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
const { taskStatus } = await vite.ssrLoadModule('/src/game/engine.ts');
const duo = await vite.ssrLoadModule('/src/game/duo.ts');
await vite.close();
const answerOf = (t) => (t.kind === 'search' ? t.scene.items.map((i) => i.id) : t.kind === 'read' ? undefined : t.answer);

const issues = [];
const check = makeCheck({ OUT, AXE: createRequire(import.meta.url).resolve('axe-core/axe.min.js'), note: (vp, screen, kind, detail) => issues.push({ vp, screen, kind, detail }) });
const vp = `${viewport.width}-${L}`;
const errors = [];
const seen = new Set();
const browser = await chromium.launch({ duo: true });
const phone = async (id, name) => {
  const ctx = await browser.newContext({ viewport, isMobile: true, hasTouch: true, deviceScaleFactor: SHOTS ? 2 : 1, locale: L, serviceWorkers: 'block' });
  await ctx.addInitScript(
    ([id, name, L]) => {
      if (location.protocol === 'about:') return;
      localStorage.setItem('murdercase:session', '{"guest":true}');
      if (!localStorage.getItem('murdercase:v1')) localStorage.setItem('murdercase:v1', JSON.stringify({ profile: { guide: 'off', playerId: id, name, lang: L, vibrate: false, sound: false }, badges: [], assigned: [] }));
    },
    [id, name, L],
  );
  const page = await ctx.newPage();
  page.setDefaultTimeout(12000);
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && /React|validateDOM|hydrat|nest/i.test(m.text()) && errors.push(m.text().slice(0, 200)));
  return page;
};
const enter = async (page, code) => {
  await page.goto(`${BASE}/room/${code}`);
  await page.locator('.play-head').waitFor();
  await page.locator('[data-act="briefing-ok"]').click({ timeout: 1500 }).catch(() => {});
};
const openTask = async (page, t) => {
  await page.waitForTimeout(1200);
  const mine = page.locator(`.sheet [data-task="${t.id}"]`);
  const card = page.locator(`.task-card.open[data-task="${t.id}"]`);
  for (let i = 0; i < 40 && !(await mine.count()); i++) {
    if (await page.locator('[data-twist-card]').count()) await page.locator('[data-twist-card]').click({ timeout: 1500 }).catch(() => {});
    else if (await page.locator('.sheet .icon-btn').count()) await page.locator('.sheet .icon-btn').first().click({ timeout: 1500 }).catch(() => {});
    else if (await card.isVisible().catch(() => false)) await card.click({ timeout: 1500 }).catch(() => {});
    else await page.locator('.role-chips .chip').nth(i % 6).click({ timeout: 1000 }).catch(() => {});
    await page.waitForTimeout(200);
  }
  await mine.waitFor();
};

/** Lo que lee en voz alta quien tiene el manual, mirando su página (no el juego). */
const readManual = async (page, kind, c, t, miss) => {
  const m = page.locator('[data-manual]');
  assert((await m.getAttribute('data-manual')) === kind, 'es el manual de este aparato');
  if (kind === 'signs') {
    const { keys } = duo.signsBox(c, t.id, miss);
    const cols = await m.locator('.dm-cols ol').evaluateAll((l) => l.map((o) => [...o.querySelectorAll('[data-sign]')].map((x) => x.dataset.sign)));
    const col = cols.filter((x) => keys.every((k) => x.includes(k)));
    assert(col.length === 1, 'solo una columna vale');
    return col[0].filter((k) => keys.includes(k));
  }
  if (kind === 'reagents') {
    const { looks } = duo.reagentsBox(c, t.id, miss);
    const man = duo.reagentsManual(c);
    const out = [];
    for (const x of looks) {
      const b = (await m.locator(`tr[data-tint="${x.tint}"] td`).nth(man.textures.indexOf(x.texture)).innerText()).trim();
      out.push(man.hot && x.temp >= duo.HOT ? man.bottles[(man.bottles.indexOf(b) + 1) % man.bottles.length] : b);
    }
    return out;
  }
  const man = duo.wiresManual(c);
  assert((await m.locator('.dm-rules > li').count()) === man.rules.length, 'todas las reglas');
  return duo.wiresAnswer(man, duo.wiresBox(c, t.id, miss));
};
const steps = {
  signs: async (page, a) => {
    for (const k of a) await page.locator(`[data-key="${k}"]`).click();
  },
  reagents: async (page, a) => {
    for (const x of a) {
      const n = +(await page.locator('.lab-rack').getAttribute('data-drops'));
      await page.locator(`[data-bottle="${x}"]`).click();
      await page.locator('[data-act="duo-drop"]').click();
      await page.waitForFunction((n) => !document.querySelector('.lab-rack') || +document.querySelector('.lab-rack').dataset.drops !== n || document.querySelector('.duo.open'), n);
      await page.waitForTimeout(150);
    }
  },
  wires: async (page, a) => {
    for (const i of a) {
      await page.locator(`[data-wire="${i}"] > rect`).click();
      await page.locator('[data-act="duo-cut"]').click();
      await page.waitForTimeout(150);
    }
  },
};

try {
  for (const id of (process.env.CASES ?? '8-3,relojero-5,gen-solo').split(',')) {
    const solo = id === 'gen-solo';
    const g = /^(\d+)-(\d)$/.exec(solo ? '5-2' : id);
    const ref = g ? { id: `gen-${(+g[1]).toString(36)}`, gen: { seed: +g[1], difficulty: +g[2], minutes: 60, v: 13 } } : { id };
    const c = buildCase(ref, L);
    const A = `du-${Date.now().toString(36)}`;
    const B = `${A}-b`;
    let s = (await post({ playerId: A, action: { type: 'create', caseRef: ref, name: 'Ana' } })).state;
    const code = s.code;
    await post({ code, playerId: B, action: { type: 'join', name: 'Bea' } });
    s = (await post({ code, playerId: A, action: { type: 'start' } })).state;
    // Se empieza siempre con alguien más, pero puede irse a media partida.
    if (solo) {
      await post({ code, playerId: B, action: { type: 'leave' } });
      s = (await (await fetch(`${BASE}/api/game?code=${code}`)).json()).state;
    }
    const who = (t) => s.players.find((p) => p.roles.includes(t.role)).id;
    const pages = { [A]: await phone(A, 'Ana') };
    await enter(pages[A], code);
    if (!solo) {
      pages[B] = await phone(B, 'Bea');
      await enter(pages[B], code);
    }
    for (const [tid, kind] of duo.duosOf(c)) {
      const t = c.tasks.find((x) => x.id === tid);
      for (let n = 0; n < 90 && taskStatus(c, s, t) === 'locked'; n++) {
        const x = c.tasks.find((x) => !duo.duosOf(c).has(x.id) && taskStatus(c, s, x) === 'open') ?? c.tasks.find((x) => x.id !== tid && taskStatus(c, s, x) === 'open');
        s = (await post({ code, playerId: who(x), action: { type: 'solve', taskId: x.id, answer: answerOf(x) } })).state;
      }
      const me = who(t);
      const other = solo ? me : me === A ? B : A;
      const P = pages[me];
      const Q = pages[other];
      await openTask(P, t);
      const box = P.locator(`[data-duo="${kind}"]`);
      await box.waitFor();
      assert((await P.locator('.sheet .hint-box').count()) === 0, 'la tarea no asoma mientras está cerrada');
      const name = `${solo ? 'solo-' : ''}${kind}`;
      if (solo) {
        assert(await P.locator('.sheet [data-manual]').count(), 'jugando solo, el manual está debajo');
        await check(P, vp, `${name}-caja`);
        await P.locator('[data-manual]').scrollIntoViewIfNeeded();
        await P.screenshot({ path: `${OUT}${vp}-${name}-manual.png` });
        await P.locator('[data-act="duo-force"]').click();
        await P.locator('[data-act="confirm-ok"]').click();
      } else {
        assert((await P.locator('.sheet [data-manual]').count()) === 0, 'quien tiene el aparato no ve el manual');
        assert((await box.innerText()).includes(me === A ? 'Bea' : 'Ana'), 'dice quién tiene el manual');
        // Si tenía otra hoja abierta, la cierra: el aviso está en todas las pestañas.
        const banner = Q.locator(`[data-duo-for="${tid}"]`);
        await banner.waitFor({ timeout: 15000 });
        for (let i = 0; i < 6 && (await Q.locator('[data-twist-card]').count()); i++) await Q.locator('[data-twist-card]').click({ timeout: 1500 }).catch(() => {});
        if (await Q.locator('.sheet .icon-btn').count()) await Q.locator('.sheet .icon-btn').first().click();
        await Q.waitForTimeout(400);
        await Q.screenshot({ path: `${OUT}${vp}-${name}-aviso.png` });
        await banner.locator('[data-act="duo-manual"]').click();
        await Q.locator('[data-manual]').waitFor();
        await check(P, vp, `${name}-caja`);
        await check(Q, vp, `${name}-manual`);
        // Un fallo a propósito: lo contrario de lo que toca.
        const first = await readManual(Q, kind, c, t, 0);
        const wrong = kind === 'signs' ? [...first].reverse() : kind === 'reagents' ? [duo.reagentsManual(c).bottles.find((x) => x !== first[0])] : [duo.wiresBox(c, tid, 0).wires.findIndex((_, i) => i !== first[0])];
        await steps[kind](P, wrong);
        await P.locator(`[data-duo="${kind}"].bad`).waitFor();
        await P.screenshot({ path: `${OUT}${vp}-${name}-fallo.png` });
        await P.locator(`[data-duo="${kind}"][data-miss="1"]`).waitFor();
        const right = await readManual(Q, kind, c, t, 1);
        assert(right.join() !== first.join(), 'tras el fallo, el aparato es otro');
        await steps[kind](P, right.slice(0, -1));
        await P.screenshot({ path: `${OUT}${vp}-${name}-medias.png` });
        await steps[kind](P, right.slice(-1));
        await P.locator('.duo.open').waitFor();
        await P.waitForTimeout(700);
        await P.screenshot({ path: `${OUT}${vp}-${name}-abierto.png` });
        await banner.waitFor({ state: 'detached', timeout: 15000 });
        await Q.locator('[data-manual]').waitFor({ state: 'detached' });
      }
      await box.waitFor({ state: 'detached', timeout: 8000 });
      await P.locator('.sheet .hint-box').waitFor();
      s = (await (await fetch(`${BASE}/api/game?code=${code}`)).json()).state ?? s;
      seen.add(name);
      await P.screenshot({ path: `${OUT}${vp}-${name}-tarea.png` });
      s = (await post({ code, playerId: me, action: { type: 'solve', taskId: tid, answer: answerOf(t) } })).state;
      assert(s.solved[tid] && (solo ? s.duo[tid].forced : s.duo[tid].miss === 1), 'el servidor lo ha apuntado');
      console.log(`✓ ${id} · ${kind} (${t.kind})`);
    }
    for (const p of Object.values(pages)) await p.context().close();
  }
  if (!process.env.CASES) for (const k of ['signs', 'reagents', 'wires', 'solo-reagents']) assert(seen.has(k), `se ha probado ${k}`);
  assert(!errors.length, errors.join('\n'));
  if (issues.length) console.log(report(issues));
  assert(!issues.length, `${issues.length} incidencias`);
  console.log('OK duo');
} finally {
  await browser.close();
}
