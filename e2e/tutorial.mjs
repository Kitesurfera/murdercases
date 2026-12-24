// Tutorial guiado («Ascensor 7»): la tarjeta «Ahora te toca…» de cada móvil va diciendo qué hacer (abrir una
// tarea, decir en voz alta una pista 🔒 a quien la necesita, pedir un código, esperar, ir al tablón, acusar),
// señala la tarea en la lista, cambia de rol si hace falta, y los consejos salen una vez y no vuelven.
// La tele, en vez de la radio, da el consejo que toca. Los demás casos no llevan guía.
// Uso: arranca `npm run dev` y luego `npm run e2e:tutorial` (SHOTS=1 guarda capturas en e2e/shots).
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
import { createServer } from 'vite';

const { chromium } = createRequire(import.meta.url)('playwright');
const BASE = process.env.BASE_URL ?? 'http://127.0.0.1:5173';
const SHOTS = process.env.SHOTS === '1' ? new URL('./shots/', import.meta.url).pathname : null;
if (SHOTS) mkdirSync(SHOTS, { recursive: true });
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
const { STRINGS } = await vite.ssrLoadModule('/src/i18n/strings.ts');
await vite.close();
const S = STRINGS.es;
const c = buildCase({ id: 'ascensor-7' }, 'es');
const answer = (t) => (t.kind === 'search' ? t.scene.items.map((i) => i.id) : t.kind === 'read' ? undefined : t.answer);

const A = `tut-${Date.now().toString(36)}`;
const B = `${A}-b`;
const code = (await post({ playerId: A, action: { type: 'create', caseRef: { id: 'ascensor-7' }, name: 'Ana' } })).state.code;
await post({ code, playerId: B, action: { type: 'join', name: 'Bea' } });
for (const r of ['inspector', 'forensic', 'archivist']) await post({ code, playerId: A, action: { type: 'role', role: r, take: true } });
for (const r of ['csi', 'analyst', 'interrogator']) await post({ code, playerId: B, action: { type: 'role', role: r, take: true } });
const solve = async (who, id) => {
  const t = c.tasks.find((x) => x.id === id);
  const r = await post({ code, playerId: who, action: { type: 'solve', taskId: id, answer: answer(t) } });
  assert(r.correct !== false, `se resuelve ${id}`);
};

const browser = await chromium.launch();
try {
  const phone = async (id, name) => {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: SHOTS ? 2 : 1, locale: 'es-ES' });
    await ctx.addInitScript(
      ([id, name]) => {
        localStorage.setItem('murdercase:session', '{"guest":true}');
        if (!localStorage.getItem('murdercase:v1'))
          localStorage.setItem('murdercase:v1', JSON.stringify({ profile: { playerId: id, name, lang: 'es', vibrate: false, sound: false }, badges: [], assigned: [] }));
      },
      [id, name],
    );
    const page = await ctx.newPage();
    page.errors = [];
    page.on('pageerror', (e) => page.errors.push(e.message));
    return page;
  };
  const shot = async (page, name) => {
    if (!SHOTS) return;
    await page.waitForTimeout(700); // que termine la animación de entrada (y el desplazamiento suave)
    await page.screenshot({ path: `${SHOTS}${name}.png` });
  };
  /** La tarjeta se ve entera bajo la cabecera (vuelve a la vista al cambiar el paso). */
  const inView = async (p) => {
    await p.waitForTimeout(800);
    return p.evaluate(() => {
      const r = document.querySelector('.guide').getBoundingClientRect();
      const head = document.querySelector('.play-head').getBoundingClientRect().bottom;
      return r.top >= head - 1 && r.top < innerHeight - 100;
    });
  };
  const guide = (p) => p.locator('.guide');
  const guideIs = async (p, kind, target) => {
    const sel = `.guide[data-guide="${kind}"]${target ? `[data-target="${target}"]` : ''}`;
    await p.locator(sel).waitFor({ timeout: 6000 }).catch(async () => {
      throw new Error(`ASSERT: se esperaba la guía ${kind} ${target ?? ''}; hay ${await guide(p).getAttribute('data-guide')} ${await guide(p).getAttribute('data-target')}`);
    });
  };
  const closeSheet = (p) => p.locator('.sheet .icon-btn').click();

  const a = await phone(A, 'Ana');
  const b = await phone(B, 'Bea');
  await post({ code, playerId: A, action: { type: 'start' } });
  for (const p of [a, b]) {
    await p.goto(`${BASE}/room/${code}`);
    await p.locator('.play-head').waitFor();
    await p.locator('[data-act="briefing-ok"]').click({ timeout: 4000 }).catch(() => {});
  }

  // 1. Cada uno empieza por lo que más ayuda al equipo; la tarea va señalada en la lista.
  await guideIs(a, 'task', 't-i0');
  assert((await guide(a).textContent()).includes(S.tut.kinds.diorama), 'la tarjeta explica cómo se juega la maqueta');
  assert(await a.locator('.task-card.guide-target[data-task="t-i0"]').isVisible(), 'la maqueta está resaltada en la lista');
  assert((await a.locator('.task-card.guide-target').count()) === 1, 'solo una tarea resaltada');
  assert((await guide(a).textContent()).includes('Tus tareas: 0 de 10'), 'progreso de Ana: 0 de 10');
  await shot(a, 'tutorial-guia-tarea');
  // El inspector tiene una tarea bloqueada: sale el consejo una vez.
  await a.locator('[data-tip="locked"]').waitFor();
  await a.locator('[data-tip="locked"] [data-act="tip-ok"]').click();
  assert((await a.locator('[data-tip="locked"]').count()) === 0, 'el consejo de las bloqueadas se cierra');
  // Abrir desde la tarjeta: dentro, el consejo de cómo se juega y el de las pistas.
  await a.locator('[data-act="guide-open"]').click();
  await a.locator('.sheet .task-diorama .tut-how[data-tip-kind="diorama"]').waitFor();
  await a.locator('.sheet [data-tip="hint"]').waitFor();
  await a.locator('.sheet [data-tip="hint"] [data-act="tip-ok"]').click();
  await closeSheet(a);

  // Bea empieza en el criminalista, pero su primera tarea es del analista: «Abrir» cambia de rol.
  await guideIs(b, 'task', 't-a3');
  assert((await b.locator('.role-chips .chip.active').textContent()).includes(S.roles.csi), 'Bea empieza viendo el criminalista');
  await b.locator('[data-act="guide-open"]').click();
  await b.locator('.sheet .task[data-task="t-a3"]').waitFor();
  assert((await b.locator('.role-chips .chip.active').textContent()).includes(S.roles.analyst), 'la guía cambia al rol de la tarea');
  await closeSheet(b);

  // La tele, en el tutorial, da consejos en la cinta de abajo.
  const tv = await (await browser.newContext({ viewport: { width: 1920, height: 1080 }, locale: 'es-ES' })).newPage();
  await tv.addInitScript(() => localStorage.setItem('mc:tv:paged', '0')); // Hace de tele: el tablón en una sola página (en un ordenador saldría por páginas).
  await tv.goto(`${BASE}/tv/${code}`);
  await tv.locator('.tv-ticker.tip[data-tvtip="start"]').waitFor();
  assert((await tv.locator('.tv-ticker-tip').textContent()) === S.tut.tv.start, 'consejo de inicio en la tele');
  const tipFits = () => tv.evaluate(() => {
    const t = document.querySelector('.tv-ticker-tip');
    return t.scrollHeight <= t.clientHeight + 1;
  });
  assert(await tipFits(), 'el consejo de la tele cabe en la cinta');

  // 2. Ana resuelve la maqueta: encuentra el número del precinto (🔒) y la guía le dice que se lo diga a Bea.
  await solve(A, 't-i0');
  await guideIs(a, 'share');
  assert(await inView(a), 'al cambiar el paso, la tarjeta vuelve a la vista aunque se hubiera bajado por la lista');
  const shareText = await guide(a).textContent();
  assert(shareText.includes('Bea') && shareText.includes(c.clues['c-seal'].text), 'pide decirle a Bea la pista 🔒, que se ve en la tarjeta');
  await tv.locator('.tv-ticker.tip[data-tvtip="private"]').waitFor();
  await shot(a, 'tutorial-guia-decir');
  if (SHOTS) await tv.screenshot({ path: `${SHOTS}tutorial-tele-consejo.png` });
  await a.locator('[data-act="guide-shared"]').click();
  await guideIs(a, 'task');
  await a.reload();
  await a.locator('.play-head').waitFor();
  await guideIs(a, 'task');
  assert((await a.locator('[data-tip="locked"]').count()) === 0, 'el consejo cerrado no vuelve al recargar');

  // 3. Bea hace lo suyo y, para el maletín, la guía le dice a quién pedir el código.
  for (const id of ['t-a3', 't-n1', 't-n2', 't-n3']) await solve(B, id);
  await guideIs(b, 'ask', 't-c1');
  assert((await guide(b).textContent()).includes('Ana'), 'el código se lo pide a Ana');
  await shot(b, 'tutorial-guia-pedir');
  await b.locator('[data-act="guide-open"]').click();
  await b.locator('.sheet .task-code .tut-how[data-tip-kind="code"]').waitFor();
  await closeSheet(b);

  // 4. El tablón: consejo de una vez (y la tele pasa a hablar de los hilos cuando ya no queda nada por decir).
  await b.locator('.tabbar button', { hasText: S.play.board }).click();
  await b.locator('[data-tip="board"]').waitFor();
  await b.locator('[data-tip="board"] [data-act="tip-ok"]').click();
  await solve(B, 't-c1');
  await tv.locator('.tv-ticker.tip[data-tvtip="pins"]').waitFor();

  // 5. Cuando a Ana solo le queda lo bloqueado, la guía dice qué falta y quién lo tiene.
  for (const id of ['t-i1', 't-f0', 't-f1', 't-f2', 't-f3', 't-f4', 't-r1', 't-r2']) await solve(A, id);
  // Antes, decirle a Bea la fecha de nacimiento (🔒) que abre el móvil de la víctima.
  await guideIs(a, 'share');
  assert((await guide(a).textContent()).includes(c.clues['c-birth'].text), 'ahora toca decir la fecha de nacimiento');
  await a.locator('[data-act="guide-shared"]').click();
  await guideIs(a, 'wait', 't-i2');
  assert((await guide(a).textContent()).includes('Bea'), 'la espera dice quién tiene lo que falta');

  // 6. Al acabar: Bea, al tablón; Ana (inspectora), en cuanto está la cronología, a acusar.
  for (const id of ['t-a1', 't-a2', 't-c2']) await solve(B, id);
  await solve(A, 't-i2');
  await b.locator('.tabbar button', { hasText: S.play.tasks }).click();
  await guideIs(b, 'board');
  await guideIs(a, 'accuse');
  assert((await guide(a).textContent()).includes('Tus tareas: 10 de 10'), 'Ana ha hecho sus 10 tareas');
  await tv.locator('.tv-ticker.tip[data-tvtip="accuse"]').waitFor();
  assert(await tipFits(), 'el último consejo de la tele también cabe');
  await shot(a, 'tutorial-guia-acusar');
  await a.locator('[data-act="guide-accuse"]').click();
  await a.locator('[data-tip="accuse"]').waitFor();

  // 7. Sin desbordes en un móvil pequeño.
  await a.setViewportSize({ width: 320, height: 568 });
  await a.locator('.tabbar button', { hasText: S.play.tasks }).click();
  const over = await a.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  assert(over <= 0, `la tarjeta no desborda a 320 px (${over})`);

  // 8. Un caso normal no lleva guía ni consejos, tampoco en la tele.
  const C = `${A}-c`;
  const code2 = (await post({ playerId: C, action: { type: 'create', caseRef: { id: 'europa-1' }, name: 'Carla' } })).state.code;
  await post({ code: code2, playerId: `${C}-d`, action: { type: 'join', name: 'Dani' } });
  for (const r of ['inspector', 'forensic', 'csi', 'interrogator', 'analyst', 'archivist']) await post({ code: code2, playerId: C, action: { type: 'role', role: r, take: true } });
  await post({ code: code2, playerId: C, action: { type: 'start' } });
  const cpage = await phone(C, 'Carla');
  // Carla ya sabe jugar (a quien empieza se le guía en cualquier caso: e2e/coach.mjs).
  await cpage.addInitScript(() => {
    const d = JSON.parse(localStorage.getItem('murdercase:v1'));
    localStorage.setItem('murdercase:v1', JSON.stringify({ ...d, profile: { ...d.profile, guide: 'off' } }));
  });
  await cpage.goto(`${BASE}/room/${code2}`);
  await cpage.locator('.task-card').first().waitFor();
  assert((await cpage.locator('.guide, .tut-tip').count()) === 0, 'un caso normal no lleva guía');
  await tv.goto(`${BASE}/tv/${code2}`);
  await tv.locator('.tv-cork').waitFor();
  assert((await tv.locator('.tv-ticker').count()) === 0, 'un caso normal no lleva consejos en la tele (ni radio: el sitio es para la letra)');

  const errors = [...a.errors, ...b.errors, ...cpage.errors];
  assert(!errors.length, `sin errores de página: ${errors.join(' | ')}`);
  console.log('OK: tutorial guiado (qué toca, tarea señalada y cambio de rol, decir la pista 🔒 en voz alta, pedir el código, esperar, tablón y acusar), consejos de una vez, la tele da consejos y los casos normales no llevan guía.');
} finally {
  await browser.close();
}
