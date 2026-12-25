// Auditoría de las pantallas con escenas y objetos que se tocan (fases 59 a 77): la puerta y el paseo, los papeles de
// archivo, «Recrear el crimen», cada clase de tarea de un caso generado, la ficha «En libertad» y, en la tele, la
// llegada, el interrogatorio, la recreación, la acusación equivocada y la detención. Mismas comprobaciones que audit.mjs.
// Uso: arranca `npm run dev` y luego `node e2e/audit-scenes.mjs` (VIEWPORTS=se,tv; PARTS=door,docs,tasks,theory,freed,opening,cast,end;
// AUDIT_LANG=de; SEED=504; D=3). Guarda e2e/shots/audit/scenes-<tamaños>-<partes>.md.
import { createRequire } from 'node:module';
import { mkdirSync, writeFileSync } from 'node:fs';
import { createServer } from 'vite';
import { makeCheck, report } from './auditCheck.mjs';
import { getPaper, readDoc } from './deskSolver.mjs';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const BASE = process.env.BASE_URL ?? 'http://127.0.0.1:5173';
const OUT = new URL('./shots/audit/', import.meta.url).pathname;
mkdirSync(OUT, { recursive: true });
const L = process.env.AUDIT_LANG ?? 'es';
const VIEWPORTS = { se: [375, 667], mini: [320, 568], i15: [393, 852], max: [430, 932], land: [852, 393], laptop: [1366, 768], tv: [1280, 720], tvhd: [1920, 1080] };
const vps = (process.env.VIEWPORTS ?? 'se,i15,land,laptop,tv').split(',');
const parts = (process.env.PARTS ?? 'door,docs,tasks,theory,freed,opening,cast,end').split(',');
const SEED = +(process.env.SEED ?? 504);
const ref = { id: `gen-${SEED.toString(36)}`, gen: { seed: SEED, difficulty: +(process.env.D ?? 3), minutes: 60, v: 13 } };

const vite = await createServer({ server: { middlewareMode: true, hmr: false }, appType: 'custom', logLevel: 'silent' });
const { buildCase } = await vite.ssrLoadModule('/src/game/catalog.ts');
const { taskStatus } = await vite.ssrLoadModule('/src/game/engine.ts');
const { unwrapOf } = await vite.ssrLoadModule('/src/game/unwrap.ts');
const { keyHunt } = await vite.ssrLoadModule('/src/game/keyline.ts');
const { piecesOf } = await vite.ssrLoadModule('/src/game/theory.ts');
await vite.close();
const c = buildCase(ref, L);
const answerOf = (t) => (t.kind === 'search' ? t.scene.items.map((i) => i.id) : t.kind === 'read' ? undefined : t.answer);
const post = async (body) => {
  const r = await (await fetch(`${BASE}/api/game`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })).json();
  if (r.error) throw new Error(`${body.action.type}: ${r.error}`);
  return r;
};
const ROLES = ['inspector', 'forensic', 'csi', 'interrogator', 'analyst', 'archivist'];
let n = 0;
/** Sala nueva con todos los roles; `until(t)`: hasta dónde se resuelve por la API. */
async function room(start = true) {
  const me = `aus-${Date.now().toString(36)}-${n++}`;
  let s = (await post({ playerId: me, action: { type: 'create', caseRef: ref, name: 'Ana' } })).state;
  const code = s.code;
  await post({ code, playerId: `${me}-b`, action: { type: 'join', name: 'Bea' } });
  for (const role of ROLES) await post({ code, playerId: me, action: { type: 'role', role, take: true } });
  const go = async () => (s = (await post({ code, playerId: me, action: { type: 'start' } })).state);
  if (start) await go();
  const solve = async (t) => (s = (await post({ code, playerId: me, action: { type: 'solve', taskId: t.id, answer: answerOf(t) } })).state);
  return {
    me, code, solve, go,
    status: (t) => taskStatus(c, s, t),
    refresh: async () => (s = (await (await fetch(`${BASE}/api/game?code=${code}`)).json()).state),
    solveUntil: async (stop, keep = () => false) => {
      for (let g = 0; g < 90 && !stop(); g++) {
        const open = c.tasks.filter((x) => taskStatus(c, s, x) === 'open');
        const t = open.find((x) => !keep(x)) ?? open[0];
        if (!t) return;
        await solve(t);
      }
    },
  };
}

const issues = [];
const note = (vp, screen, kind, detail) => issues.push({ vp, screen, kind, detail });
const check = makeCheck({ OUT, AXE: require.resolve('axe-core/axe.min.js'), note });
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'] });
let last;
async function open(vp, r, path, lite = false) {
  const [width, height] = VIEWPORTS[vp];
  const mobile = !/^(tv|laptop)/.test(vp);
  const ctx = await browser.newContext({ viewport: { width, height }, isMobile: mobile, hasTouch: mobile, deviceScaleFactor: 1, locale: L, serviceWorkers: 'block' });
  await ctx.addInitScript(
    ([id, L, lite]) => {
      localStorage.setItem('mc:gpu', '1');
      localStorage.setItem('mc:tv:paged', '0');
      if (!lite) localStorage.setItem('mc:tvlite', '0');
      localStorage.setItem('murdercase:session', '{"guest":true}');
      if (!localStorage.getItem('murdercase:v1')) localStorage.setItem('murdercase:v1', JSON.stringify({ profile: { guide: 'off', playerId: id, name: 'Ana', lang: L, vibrate: false, sound: false }, badges: [], assigned: [] }));
    },
    [r.me, L, lite],
  );
  const p = await ctx.newPage();
  last = p;
  p.setDefaultTimeout(vp.startsWith('tv') ? 60_000 : 25_000);
  p.on('pageerror', (e) => note(vp, 'consola', 'error', e.message.slice(0, 160)));
  p.on('console', (m) => m.type() === 'error' && !/WebGL|GPU stall/.test(m.text()) && note(vp, 'consola', 'error', m.text().slice(0, 160)));
  await p.goto(`${BASE}${path}`);
  if (!path.startsWith('/tv')) {
    await p.locator('.play-head').waitFor();
    await p.locator('[data-act="briefing-ok"]').click({ timeout: 4000 }).catch(() => {});
  }
  return p;
}
/** Abre la hoja de una tarea desde su rol, cerrando antes la que hubiera. */
async function sheet(p, t) {
  for (let i = 0; i < 12 && (await p.locator('.sheet, [data-twist-card]').count()); i++) {
    // Un giro de la trama tapa la pantalla entera: se toca para seguir.
    await p.locator('[data-twist-card]').click({ timeout: 800 }).catch(() => {});
    await p.locator('.sheet .icon-btn').first().click({ timeout: 800 }).catch(() => {});
  }
  await p.locator('.role-chips .chip').nth(ROLES.indexOf(t.role)).click();
  await p.locator('details.done-tasks').evaluateAll((els) => els.forEach((e) => (e.open = true)));
  await p.locator(`.task-card[data-task="${t.id}"]`).click();
  await p.locator('.sheet').waitFor();
}
/** Todo lo que se toca o se lee dentro de la hoja tiene que caber (o poder llegar a ello bajando). */
const scrolled = async (p, vp, name) => {
  await check(p, vp, name);
  const more = await p.evaluate(() => {
    const el = [...document.querySelectorAll('.sheet, .sheet *')].filter((e) => e.scrollHeight - e.clientHeight > 40 && /auto|scroll/.test(getComputedStyle(e).overflowY)).sort((a, b) => b.clientHeight - a.clientHeight)[0];
    if (!el) return 0;
    el.scrollTop = el.scrollHeight;
    return el.scrollTop;
  });
  if (more > 40) {
    await p.waitForTimeout(250);
    await p.screenshot({ path: `${OUT}${vp}-${name}-abajo.png` });
  }
};
const run = async (vp, name, f) => {
  if (!parts.includes(name)) return;
  const t0 = Date.now();
  await f().catch(async (e) => {
    await last?.screenshot({ path: `${OUT}${vp}-s-fallo-${name}.png` }).catch(() => {});
    await last?.context().close().catch(() => {});
    note(vp, name, 'fallo', e.message.split('\n').filter((l) => !/waiting for/.test(l)).slice(0, 9).join(' ').slice(0, 420));
  });
  console.log(`  ${vp} · ${name}: ${Math.round((Date.now() - t0) / 1000)} s, ${issues.length} incidencias`);
};

try {
  for (const vp of vps) {
    if (vp.startsWith('tv')) {
      await run(vp, 'opening', async () => {
        // La llegada solo sale si la tele ya estaba en la sala de espera.
        const r = await room(false);
        const tv = await open(vp, r, `/tv/${r.code}`);
        const lite = await open(vp, r, `/tv/${r.code}`, true);
        await tv.waitForTimeout(1500);
        await r.go();
        await tv.locator('[data-act="skip-opening"]').waitFor();
        await lite.waitForTimeout(2500);
        await check(lite, vp, 's-tv-llegada-foto');
        await lite.context().close();
        for (const k of 'abcd') {
          await check(tv, vp, `s-tv-llegada-${k}`);
          await tv.waitForTimeout(3500);
        }
        await tv.context().close();
      });
      await run(vp, 'cast', async () => {
        const r = await room();
        const iv = c.tasks.find((t) => t.kind === 'interview');
        const cf = c.tasks.find((t) => t.kind === 'confront');
        await r.solveUntil(() => r.status(iv) === 'open', (x) => x === iv || x === cf);
        const tv = await open(vp, r, `/tv/${r.code}`);
        await tv.locator('[data-act="skip-opening"]').click({ timeout: 6000 }).catch(() => {});
        await post({ code: r.code, playerId: r.me, action: { type: 'cast', taskId: iv.id, asked: [iv.questions.find((q) => !q.after).id] } });
        await tv.locator('.tv-cast').waitFor();
        await tv.waitForTimeout(2500);
        await check(tv, vp, 's-tv-interrogatorio');
        await r.solveUntil(() => r.status(cf) === 'open', (x) => x === cf);
        await post({ code: r.code, playerId: r.me, action: { type: 'cast', taskId: cf.id } });
        await tv.waitForTimeout(3000);
        await check(tv, vp, 's-tv-careo');
        await tv.context().close();
      });
      await run(vp, 'end', async () => {
        const r = await room();
        await r.solveUntil(() => false);
        const tv = await open(vp, r, `/tv/${r.code}`);
        await tv.locator('[data-act="skip-opening"]').click({ timeout: 6000 }).catch(() => {});
        await tv.waitForTimeout(1500);
        await check(tv, vp, 's-tv-tablon-lleno');
        const who = c.suspects.find((x) => x.id !== c.solution.suspectId);
        await post({ code: r.code, playerId: r.me, action: { type: 'accuse', suspectId: who.id, methodId: c.methods[0].id, motiveId: c.motives[0].id } });
        for (const k of ['room', 'proof', 'paper']) {
          await tv.locator(`[data-tv-wrong="${k}"]`).waitFor({ timeout: 30_000 });
          await tv.waitForTimeout(k === 'paper' ? 2400 : 1500);
          await check(tv, vp, `s-tv-error-${k}`);
        }
        await tv.locator('[data-tv-wrong]').waitFor({ state: 'detached' });
        await post({ code: r.code, playerId: r.me, action: { type: 'accuse', ...c.solution } });
        await tv.locator('[data-act="skip-finale"]').waitFor();
        for (let i = 1; i <= 9 && (await tv.locator('[data-act="skip-finale"]').count()); i++) {
          await check(tv, vp, `s-tv-final-${i}`);
          await tv.waitForTimeout(4500);
        }
        await tv.context().close();
      });
      continue;
    }

    await run(vp, 'door', async () => {
      const r = await room();
      const door = c.tasks.find((t) => t.kind === 'diorama');
      const search = c.tasks.find((t) => t.kind === 'search');
      const p = await open(vp, r, `/room/${r.code}`);
      if (door) {
        await r.solveUntil(() => r.status(door) === 'open', (x) => x === door || x === search);
        await sheet(p, door);
        await p.locator('.door3d[data-ready="1"]').waitFor();
        await p.waitForTimeout(1200);
        await scrolled(p, vp, 's-puerta');
      }
      await r.solveUntil(() => r.status(search) === 'open', (x) => x === search);
      await p.waitForTimeout(1500);
      await sheet(p, search);
      await p.locator('[data-act="walk"]').waitFor();
      await scrolled(p, vp, 's-paseo-entrar');
      await p.locator('[data-act="walk"]').click();
      await p.locator('.walk.ready').waitFor();
      await p.waitForTimeout(1200);
      await check(p, vp, 's-paseo-dentro');
      const id = search.scene.items[0].id;
      await p.evaluate((id) => {
        const w = window.__walk;
        const s = w.spots.find((x) => x.id === id);
        for (let d = 1; d < 2.4; d += 0.1)
          for (let a = 0; a < 48; a++) {
            const x = s.x + Math.cos((a * Math.PI) / 24) * d;
            const z = s.z + Math.sin((a * Math.PI) / 24) * d;
            if (w.g.rects.some(([p, q, u, v]) => Math.hypot(Math.max(p - x, 0, x - q), Math.max(u - z, 0, z - v)) < 0.2) || Math.abs(x) > w.g.half - 0.31 || Math.abs(z) > w.g.half - 0.31) continue;
            w.pose = { x, z, yaw: Math.atan2(-(s.x - x), -(s.z - z)), pitch: Math.atan2(s.y - 1.6, d) };
            return;
          }
      }, id);
      await p.locator('[data-act="examine"]').waitFor({ timeout: 15_000 }).catch(() => {});
      await check(p, vp, 's-paseo-delante');
      if (await p.locator('[data-act="examine"]').count()) {
        await p.locator('[data-act="examine"]').click();
        await p.locator('[data-act="mark"]').waitFor();
        await p.waitForTimeout(800);
        await check(p, vp, 's-paseo-mano');
      }
      await p.context().close();
    });

    await run(vp, 'docs', async () => {
      const r = await room();
      const want = c.tasks.filter((t) => unwrapOf(c, t)).slice(0, 4);
      const p = await open(vp, r, `/room/${r.code}`);
      for (const t of want) {
        await r.refresh();
        await r.solveUntil(() => r.status(t) === 'open', (x) => want.includes(x));
        await p.waitForTimeout(1800);
        await sheet(p, t);
        const k = unwrapOf(c, t);
        await p.locator(`.sheet [data-uw="${k}"]`).waitFor();
        await scrolled(p, vp, `s-papel-${k}`);
        await getPaper(p.locator('.sheet'));
        await p.waitForTimeout(500);
        await scrolled(p, vp, `s-papel-${k}-leer`);
        await readDoc(p.locator('.sheet'), keyHunt(c, t));
        await p.waitForTimeout(1600);
        await scrolled(p, vp, `s-papel-${k}-hecho`);
      }
      await p.context().close();
    });

    await run(vp, 'tasks', async () => {
      const r = await room();
      const p = await open(vp, r, `/room/${r.code}`);
      const seen = new Set(['read', 'search', 'diorama']);
      for (let g = 0; g < 40; g++) {
        const open = c.tasks.filter((x) => r.status(x) === 'open');
        if (!open.length) break;
        const t = open.find((x) => !seen.has(x.kind));
        if (t) {
          seen.add(t.kind);
          if (process.env.KINDS && !process.env.KINDS.split(',').includes(t.kind)) {
            await r.solve(t);
            continue;
          }
          await p.waitForTimeout(1600);
          await sheet(p, t);
          await p.waitForTimeout(1200);
          await scrolled(p, vp, `s-tarea-${t.kind}`);
          await r.solve(t);
          // La hoja, ya resuelta: el sello y «¿A quién afecta?».
          await p.waitForTimeout(2200);
          if (await p.locator('.sheet').count()) await scrolled(p, vp, `s-tarea-${t.kind}-hecha`);
        } else await r.solve(open[0]);
      }
      await p.context().close();
    });

    await run(vp, 'theory', async () => {
      const r = await room();
      const p = await open(vp, r, `/room/${r.code}`);
      const bench = async () => {
        await p.locator('.tabbar [data-tab="accuse"]').click();
        await p.locator('[data-act="theory-open"]').click();
        await p.locator('.theory-list').waitFor();
      };
      await bench();
      await scrolled(p, vp, 's-recrear-cerradas');
      await r.solveUntil(() => false);
      await p.reload();
      await p.locator('.play-head').waitFor();
      await p.waitForTimeout(1500);
      await bench();
      const ps = piecesOf(c);
      for (const [i, x] of ps.entries()) {
        const v = i ? x.answer : x.options.find((o) => o.id !== x.answer).id;
        await p.locator(`[data-piece="${x.id}"] [data-opt="${v}"]`).click();
        await p.locator(`[data-piece="${x.id}"] [data-opt="${v}"].on`).waitFor();
      }
      await p.locator('.theory-stage canvas').first().waitFor();
      await p.waitForTimeout(1500);
      await scrolled(p, vp, 's-recrear-piezas');
      await p.locator('[data-act="theory-run"]:not([disabled])').click();
      await p.waitForTimeout(5000);
      await check(p, vp, 's-recrear-pelicula');
      await p.locator('[data-verdict]').waitFor({ timeout: 90_000 });
      await p.waitForTimeout(800);
      await scrolled(p, vp, 's-recrear-no-encaja');
      await p.context().close();
    });

    await run(vp, 'freed', async () => {
      const r = await room();
      await r.solveUntil(() => false);
      const p = await open(vp, r, `/room/${r.code}`);
      await p.locator('.tabbar [data-tab="accuse"]').click();
      const who = c.suspects.find((x) => x.id !== c.solution.suspectId);
      await post({ code: r.code, playerId: r.me, action: { type: 'accuse', suspectId: who.id, methodId: c.methods[0].id, motiveId: c.motives[0].id } });
      await p.locator('[data-freed]').waitFor();
      await p.locator('[data-freed]').scrollIntoViewIfNeeded();
      await p.waitForTimeout(900);
      await check(p, vp, 's-en-libertad');
      await p.context().close();
    });
  }
  const md = report(issues);
  writeFileSync(`${OUT}scenes-${vps.join('-')}-${parts.join('-')}.md`, md);
  console.log(md.slice(0, 6000));
} finally {
  await browser.close();
}
