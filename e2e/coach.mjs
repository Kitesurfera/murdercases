// Guía para jugadores nuevos en un caso que no es el tutorial: Bea juega por primera vez con Ana, que ya ha terminado
// alguno. A Bea le sale la bienvenida con sus roles, el recorrido por la pantalla (el foco cae sobre cada parte y se
// lee entero), la tarjeta «Ahora te toca», «Cómo se hace» dentro de la tarea y, al estrenar todos sus roles, el
// «ya te manejas». A Ana no le sale nada. Se quita con «Ya sé jugar» y se vuelve a poner en Ajustes.
// Uso: arranca `npm run dev` y luego `npm run e2e:coach` (SHOTS=1 guarda capturas en e2e/shots).
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
import { createServer } from 'vite';

const { chromium } = createRequire(import.meta.url)('playwright');
const BASE = process.env.BASE_URL ?? 'http://127.0.0.1:5173';
const SHOTS = process.env.SHOTS === '1' ? new URL('./shots/', import.meta.url).pathname : null;
if (SHOTS) mkdirSync(SHOTS, { recursive: true });
const CASE = process.env.CASE ?? 'carnaval';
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
const { coachStep, rolesToLearn } = await vite.ssrLoadModule('/src/game/coach.ts');
const { clueNeeds } = await vite.ssrLoadModule('/src/game/remote.ts');
const { COACH } = await vite.ssrLoadModule('/src/i18n/coach.ts');
await vite.close();
const T = COACH.es;
const c = buildCase({ id: CASE }, 'es');
const answer = (t) => (t.kind === 'search' ? t.scene.items.map((i) => i.id) : t.kind === 'read' ? undefined : t.answer);

const A = `coach-${Date.now().toString(36)}`;
const B = `${A}-b`;
let room = (await post({ playerId: A, action: { type: 'create', caseRef: { id: CASE }, name: 'Ana' } })).state;
const code = room.code;
const act = async (playerId, action) => (room = (await post({ code, playerId, action })).state);
await act(B, { type: 'join', name: 'Bea' });
for (const role of ['inspector', 'forensic', 'archivist']) await act(A, { type: 'role', role, take: true });
for (const role of ['csi', 'analyst', 'interrogator']) await act(B, { type: 'role', role, take: true });

const browser = await chromium.launch();
try {
  const phone = async (id, name, extra = {}, viewport = { width: 390, height: 844 }) => {
    const ctx = await browser.newContext({ viewport, isMobile: true, hasTouch: true, deviceScaleFactor: SHOTS ? 2 : 1, locale: 'es-ES' });
    await ctx.addInitScript(
      ([id, name, extra]) => {
        localStorage.setItem('murdercase:session', '{"guest":true}');
        if (!localStorage.getItem('murdercase:v1'))
          localStorage.setItem('murdercase:v1', JSON.stringify({ profile: { playerId: id, name, lang: 'es', vibrate: false, sound: false }, badges: [], assigned: [], ...extra }));
      },
      [id, name, extra],
    );
    const page = await ctx.newPage();
    page.errors = [];
    page.on('pageerror', (e) => page.errors.push(e.message));
    return page;
  };
  const shot = async (page, name) => {
    if (!SHOTS) return;
    await page.waitForTimeout(700);
    await page.screenshot({ path: `${SHOTS}guia-${name}.png` });
  };
  const badge = { room: 'VIEJA', caseRef: { id: 'ascensor-7' }, difficulty: 1, minutes: 25, stars: 3, timeMs: 1, hints: 0, mistakes: 0, roles: [], team: [], solvedAt: 1 };
  const a = await phone(A, 'Ana', { badges: [badge] });
  const b = await phone(B, 'Bea');

  // 1. En la sala de espera, el aviso solo le sale a quien empieza.
  for (const p of [a, b]) await p.goto(`${BASE}/room/${code}`);
  await b.locator('[data-coach-lobby]').waitFor();
  await a.locator('.role-grid').waitFor();
  assert((await a.locator('[data-coach-lobby]').count()) === 0, 'a Ana, que ya sabe, no le sale el aviso');
  await shot(b, 'sala');

  await act(A, { type: 'start' });
  for (const p of [a, b]) await p.locator('[data-act="briefing-ok"]').click({ timeout: 15000 });

  // 2. La bienvenida, con sus tres roles.
  await b.locator('[data-tour="hello"]').waitFor();
  const hello = await b.locator('[data-tour="hello"]').textContent();
  assert(hello.includes('Bea') && ['csi', 'analyst', 'interrogator'].every((r) => hello.includes(T.roles[r])), 'la bienvenida explica sus roles');
  assert(!hello.includes(T.roles.forensic), 'y no los de los demás');
  await shot(b, 'bienvenida');

  // 3. El recorrido: el foco cae sobre cada parte y la explicación se ve entera sin taparla.
  await b.locator('[data-act="tour-start"]').click();
  const stops = [];
  for (;;) {
    await b.waitForTimeout(350);
    const g = await b.evaluate(() => {
      const r = (q) => {
        const x = document.querySelector(q).getBoundingClientRect();
        return { t: x.top, b: x.bottom, l: x.left, r: x.right };
      };
      return { stop: document.querySelector('[data-tour]').dataset.tour, card: r('.coach-card'), spot: r('.coach-spot'), w: innerWidth, h: innerHeight };
    });
    stops.push(g.stop);
    assert(g.card.t >= 0 && g.card.b <= g.h && g.card.l >= 0 && g.card.r <= g.w, `${g.stop}: la explicación cabe en la pantalla (${JSON.stringify(g.card)})`);
    assert(g.card.t >= g.spot.b || g.card.b <= g.spot.t, `${g.stop}: la explicación no tapa lo que señala`);
    assert(g.spot.b > g.spot.t + 20 && g.spot.t >= 0 && g.spot.b <= g.h, `${g.stop}: el foco está en pantalla`);
    if (['tasks', 'private', 'board', 'notes'].includes(g.stop)) await shot(b, `recorrido-${g.stop}`);
    const last = (await b.locator('[data-act="tour-next"]').textContent()).includes(T.done);
    await b.locator('[data-act="tour-next"]').click();
    if (last) break;
  }
  assert(stops.join() === 'roles,guide,tasks,private,board,radio,accuse,team,notes', `todas las partes: ${stops}`);
  assert((await b.locator('.coach-tour').count()) === 0, 'el recorrido se cierra');
  assert((await a.locator('.coach-tour, .guide, .tut-tip').count()) === 0, 'a Ana no se le guía');

  // 4. La tarjeta: siempre lo que dice la lógica, hasta estrenar los tres roles.
  const needs = clueNeeds(c);
  const shared = new Set();
  let opened = false;
  for (let n = 0; n < 60; n++) {
    const step = coachStep(c, room, B, { shared, needs });
    const sel = `.guide[data-guide="${step.kind}"]${'task' in step ? `[data-target="${step.task.id}"]` : ''}`;
    await b.locator(sel).waitFor({ timeout: 8000 });
    if (step.kind === 'graduate') break;
    if (step.kind === 'share') {
      await shot(b, 'decir');
      await b.locator('[data-act="guide-shared"]').click();
      shared.add(step.clueId);
      continue;
    }
    if (step.kind === 'task') {
      if (!opened) await shot(b, 'tarjeta');
      const fresh = rolesToLearn(c, room, B).includes(step.task.role);
      await b.locator('[data-act="guide-open"]').click();
      const how = b.locator(`.sheet .coach-how[data-tip-kind="${step.task.kind}"]`);
      await how.waitFor();
      const known = c.tasks.some((x) => x.kind === step.task.kind && room.solved[x.id]?.by === B);
      assert((await how.evaluate((d) => d.open)) === !known, `«Cómo se hace» abierto solo la primera vez (${step.task.kind})`);
      assert((await how.locator('li').count()) === T.kinds[step.task.kind].length, 'con todos sus pasos');
      if (fresh) await shot(b, `como-${step.task.kind}`);
      opened = true;
      await b.locator('.sheet [data-act="close"]').first().click();
      await act(B, { type: 'solve', taskId: step.task.id, answer: answer(step.task) });
    } else {
      const other = c.tasks.find((t) => room.players[0].roles.includes(t.role) && !room.solved[t.id] && (t.requires ?? []).every((r) => room.solved[r]));
      if (other) await act(A, { type: 'solve', taskId: other.id, answer: answer(other) });
      else await act(B, { type: 'solve', taskId: step.task.id, answer: answer(step.task) });
    }
  }
  await b.locator('.guide[data-guide="graduate"]').waitFor();
  assert(rolesToLearn(c, room, B).length === 0, 'ha estrenado todos sus roles');
  await shot(b, 'ya-te-manejas');
  await b.locator('[data-act="coach-more"]').click();
  await b.locator('.guide:not([data-guide="graduate"])').waitFor();
  assert((await b.locator('.guide-progress').textContent()).startsWith('Tus tareas'), 'si quiere, se le sigue guiando');

  // 5. El recorrido no vuelve al recargar, pero se puede repasar y saltar con Escape.
  await b.reload();
  await b.locator('.guide').waitFor();
  assert((await b.locator('.coach-tour').count()) === 0, 'el recorrido sale una sola vez');
  await b.locator('[data-act="coach-tour"]').click();
  await b.locator('[data-tour="hello"]').waitFor();
  await b.keyboard.press('Escape');
  await b.locator('.coach-tour').waitFor({ state: 'detached' });

  // 6. «Ya sé jugar» la quita del todo; en Ajustes se vuelve a poner.
  await b.locator('.guide [data-act="coach-off"]').click();
  await b.locator('.guide').waitFor({ state: 'detached' });
  await b.goto(`${BASE}/?tab=settings`);
  const set = b.locator('[data-setting="guide"]');
  await set.scrollIntoViewIfNeeded();
  assert((await set.locator('[data-act="guide-off"]').getAttribute('aria-pressed')) === 'true', 'en Ajustes sale quitada');
  await shot(b, 'ajustes');
  await set.locator('[data-act="guide-auto"]').click();
  await b.goto(`${BASE}/room/${code}`);
  await b.locator('.guide').waitFor();

  // 7. En una pantalla ancha y con el móvil pequeño, el recorrido también cabe.
  for (const viewport of [{ width: 1180, height: 820 }, { width: 320, height: 568 }]) {
    const p = await phone(B, 'Bea', {}, viewport);
    await p.goto(`${BASE}/room/${code}`);
    await p.locator('[data-act="briefing-ok"]').click();
    await shot(p, `bienvenida-${viewport.width}`);
    await p.locator('[data-act="tour-start"]').click();
    for (let i = 0; ; i++) {
      await p.waitForTimeout(300);
      const ok = await p.evaluate(() => {
        const r = document.querySelector('.coach-card').getBoundingClientRect();
        const s = document.querySelector('.coach-spot').getBoundingClientRect();
        return { stop: document.querySelector('[data-tour]').dataset.tour, fits: r.top >= 0 && r.bottom <= innerHeight, clear: r.top >= s.bottom || r.bottom <= s.top };
      });
      assert(ok.fits && ok.clear, `${viewport.width}: ${JSON.stringify(ok)}`);
      if (i === 2) await shot(p, `recorrido-${viewport.width}`);
      const last = (await p.locator('[data-act="tour-next"]').textContent()).includes(T.done);
      await p.locator('[data-act="tour-next"]').click();
      if (last) break;
    }
    assert(!p.errors.length, p.errors.join('\n'));
    await p.context().close();
  }
  for (const p of [a, b]) assert(!p.errors.length, p.errors.join('\n'));
  console.log(`OK: guía para nuevos en «${c.title}»: bienvenida, ${stops.length} paradas, primera tarea de cada rol y fin.`);
} finally {
  await browser.close();
}
