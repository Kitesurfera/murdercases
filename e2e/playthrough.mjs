// Partida completa con dos móviles emulados y una pantalla compartida:
// primero el tutorial y luego el caso nuevo que asigna la central al resolverlo.
// El resolutor es genérico: lee los datos del caso con Vite (ssrLoadModule) y actúa en la interfaz.
// Uso: arranca `npm run dev` y luego `npm run e2e` (BASE_URL para otra dirección).
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
import { createServer } from 'vite';

// Playwright viene preinstalado en el entorno; si no, instálalo con npm i -D playwright.
const { chromium } = createRequire(import.meta.url)('playwright');

const BASE = process.env.BASE_URL ?? 'http://127.0.0.1:5173';
const SHOTS = new URL('./shots/', import.meta.url).pathname;
mkdirSync(SHOTS, { recursive: true });

const vite = await createServer({ server: { middlewareMode: true, hmr: false }, appType: 'custom', logLevel: 'silent' });
const { buildCase } = await vite.ssrLoadModule('/src/game/catalog.ts');

const phone = { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 1, locale: 'es-ES' };

let shotN = 0;
const shot = async (page, name) => {
  await page.waitForTimeout(400); // deja terminar las animaciones de entrada
  await page.screenshot({ path: `${SHOTS}${String(++shotN).padStart(2, '0')}-${name}.png` });
};
function assert(cond, msg) {
  if (!cond) throw new Error(`ASSERT: ${msg}`);
}

/** Resuelve la tarea abierta en la hoja. Devuelve false si aún no se puede (careo sin prueba en el tablón). */
async function solveTask(page, task, label) {
  const sheet = page.locator('.sheet');
  switch (task.kind) {
    case 'read':
      await sheet.locator('[data-act="read"]').click();
      break;
    case 'code':
      for (const d of task.answer) await sheet.locator('.keypad button', { hasText: new RegExp(`^${d}$`) }).click();
      await sheet.locator('.k-ok').click();
      break;
    case 'choice':
      await sheet.locator(`[data-opt="${task.answer}"]`).click();
      break;
    case 'search': {
      const n = await sheet.locator('.evidence').count();
      for (let i = 0; i < n; i++) await sheet.locator('.evidence').nth(i).click({ force: true });
      await shot(page, `${label}-escena`);
      break;
    }
    case 'confront': {
      const card = sheet.locator(`[data-clue="${task.answer}"]`);
      if (!(await card.count())) return false;
      await card.click();
      await sheet.locator('[data-act="present"]').click();
      break;
    }
    case 'order':
      for (const id of task.answer) await sheet.locator(`.order-list [data-item="${id}"]`).click();
      await shot(page, `${label}-cronologia-tarea`);
      await sheet.locator('[data-act="check"]').click();
      break;
    case 'match':
      for (const [row, opt] of Object.entries(task.answer)) await sheet.locator(`select[data-row="${row}"]`).selectOption(opt);
      await shot(page, `${label}-llamadas`);
      await sheet.locator('[data-act="check"]').click();
      break;
  }
  await sheet.locator('.revealed, .lock.open, .speech.reply, .option.right, .scene.lit, .order-item:disabled, select:disabled').first().waitFor({ timeout: 5000 }).catch(() => {});
  return true;
}

async function solveAvailable(page, c, label) {
  let progress = false;
  const chips = page.locator('.role-chips .chip');
  const roles = Math.max(1, await chips.count());
  for (let r = 0; r < roles; r++) {
    if (await chips.count()) await chips.nth(r).click();
    for (;;) {
      const open = page.locator('.task-card.open');
      const count = await open.count();
      let did = false;
      for (let i = 0; i < count; i++) {
        const id = await open.nth(i).getAttribute('data-task');
        const task = c.tasks.find((t) => t.id === id);
        await open.nth(i).click();
        const ok = await solveTask(page, task, label);
        await page.locator('.sheet .icon-btn').click();
        if (ok) {
          did = progress = true;
          break;
        }
      }
      if (!did) break;
      await page.waitForTimeout(150);
    }
  }
  return progress;
}

async function solveAll(A, B, c) {
  for (let round = 0; round < 10; round++) {
    const a = await solveAvailable(A, c, 'A');
    const b = await solveAvailable(B, c, 'B');
    await A.waitForTimeout(1700); // el sondeo trae el estado nuevo
    const m = (await A.locator('.play-sub').innerText()).match(/(\d+)\/(\d+)/);
    if (m && m[1] === m[2]) return;
    if (!a && !b && round > 2) break;
  }
  const progress = (await A.locator('.play-sub').innerText()).split('\n')[0];
  throw new Error(`No se resolvieron todas las tareas: ${progress}`);
}

async function accuse(A, c) {
  const pick = (list, id) => list.find((x) => x.id === id);
  await A.getByRole('button', { name: /Acusar/ }).click();
  await A.locator('.pick-suspects .suspect', { hasText: pick(c.suspects, c.solution.suspectId).name }).click();
  await A.locator('.accuse .option', { hasText: pick(c.methods, c.solution.methodId).label }).click();
  await A.locator('.accuse .option', { hasText: pick(c.motives, c.solution.motiveId).label }).click();
  await A.getByRole('button', { name: /Presentar la acusación/ }).click();
}

const browser = await chromium.launch();
try {
  const ctxA = await browser.newContext(phone);
  const ctxB = await browser.newContext(phone);
  const ctxTv = await browser.newContext({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1, locale: 'es-ES' });
  const A = await ctxA.newPage();
  const B = await ctxB.newPage();
  const TV = await ctxTv.newPage();
  for (const p of [A, B]) p.on('dialog', (d) => d.accept());
  const errors = [];
  for (const p of [A, B, TV]) p.on('pageerror', (e) => errors.push(e.message));

  // ================= 1. Tutorial =================
  const tutorial = buildCase({ id: 'ascensor-7' }, 'es');
  await A.goto(BASE);
  await A.locator('.folder').first().waitFor();
  await shot(A, 'inicio');
  await A.locator('.folder', { hasText: 'Ascensor 7' }).click();
  await A.locator('.case-sheet input').fill('Ana');
  await A.getByRole('button', { name: /Abrir sala/ }).click();
  await A.waitForURL(/\/room\/[A-Z]{4}$/);
  const code = A.url().split('/').pop();
  console.log('Tutorial, sala', code);

  await TV.goto(`${BASE}/tv/${code}`);
  await B.goto(`${BASE}/join/${code}`);
  await B.locator('.join-gate input').fill('Bea');
  await B.getByRole('button', { name: /Entrar en la sala/ }).click();
  await B.waitForURL(/\/room\//);
  await A.locator('.players li', { hasText: 'Bea' }).waitFor();
  await A.locator('.role-card', { hasText: 'Inspector/a jefe' }).click();
  await A.locator('.role-card.mine', { hasText: 'Inspector/a jefe' }).waitFor();
  await shot(A, 'sala-espera');
  await B.getByRole('button', { name: /Empezar la investigación/ }).click();
  await A.locator('.play-head').waitFor();
  await B.locator('.play-head').waitFor();

  // Ayudas progresivas: B pide dos niveles en una tarea con ayudas (si no hay ninguna abierta, lee un documento antes).
  let hinted = false;
  const chipCount = await B.locator('.role-chips .chip').count();
  for (let attempt = 0; attempt < 4 && !hinted; attempt++) {
    let readOne = null;
    for (let r = 0; r < Math.max(1, chipCount) && !hinted; r++) {
      if (chipCount) await B.locator('.role-chips .chip').nth(r).click();
      for (const id of await B.locator('.task-card.open').evaluateAll((els) => els.map((e) => e.getAttribute('data-task')))) {
        const t = tutorial.tasks.find((x) => x.id === id);
        if (t?.kind === 'read' && !readOne) readOne = { r, id };
        if (!t?.hints?.length) continue;
        await B.locator(`.task-card[data-task="${id}"]`).click();
        await B.locator('[data-act="hint"]').click();
        await B.locator('.hint-box p').first().waitFor();
        await B.locator('[data-act="hint"]').click();
        await B.locator('.hint-box p').nth(1).waitFor();
        await shot(B, 'ayudas');
        await B.locator('.sheet .icon-btn').click();
        hinted = true;
        break;
      }
    }
    if (!hinted && readOne) {
      if (chipCount) await B.locator('.role-chips .chip').nth(readOne.r).click();
      await B.locator(`.task-card[data-task="${readOne.id}"]`).click();
      await B.locator('[data-act="read"]').click();
      await B.locator('.sheet .icon-btn').click();
      await B.waitForTimeout(300);
    }
  }
  assert(hinted, 'B ha pedido ayudas');

  // Cronología bloqueada antes de que el inspector reconstruya la noche.
  await B.getByRole('button', { name: /Tablón/ }).click();
  await B.locator('.board-seg button', { hasText: 'Cronología' }).click();
  assert(await B.locator('.notice', { hasText: 'reconstruir la noche' }).count(), 'cronología bloqueada');
  await B.getByRole('button', { name: /Tareas/ }).click();

  await solveAll(A, B, tutorial);
  console.log('Tutorial: todas las tareas resueltas');

  await A.getByRole('button', { name: /Tablón/ }).click();
  await A.locator('.board-seg button', { hasText: 'Cronología' }).click();
  await A.locator('.timeline li.tod').waitFor();
  await shot(A, 'cronologia');
  await shot(TV, 'tv-juego');

  await accuse(A, tutorial);
  await A.locator('.result').waitFor();
  await B.locator('.result').waitFor({ timeout: 8000 });
  await A.locator('.score').scrollIntoViewIfNeeded();
  await shot(A, 'puntuacion');
  await TV.locator('.result').waitFor({ timeout: 8000 });

  const localA = await A.evaluate(() => JSON.parse(localStorage.getItem('expediente-nocturno:v1')));
  const localB = await B.evaluate(() => JSON.parse(localStorage.getItem('expediente-nocturno:v1')));
  assert(localA.badges.length === 1 && localB.badges.length === 1, 'una chapa por móvil');
  assert(typeof localA.badges[0].score === 'number' && localA.badges[0].score > 0, 'la chapa guarda la puntuación');
  assert(localA.assigned[0].ref.id === localB.assigned[0].ref.id, 'mismo caso nuevo en los dos móviles');
  const nextRef = localA.assigned[0].ref;
  console.log('Puntuación', localA.badges[0].score, '· caso nuevo', nextRef.id, JSON.stringify(nextRef.gen));

  // ================= 2. Caso generado =================
  const gen = buildCase(nextRef, 'es');
  console.log(`Generado: «${gen.title}» · ${gen.tasks.length} tareas · tipos: ${[...new Set(gen.tasks.map((t) => t.kind))].join(', ')}`);
  await A.getByRole('button', { name: /Abrir el nuevo caso/ }).click();
  await A.locator('.case-sheet').waitFor();
  await A.getByRole('button', { name: /Abrir sala/ }).click();
  await A.waitForURL(/\/room\/[A-Z]{4}$/);
  const code2 = A.url().split('/').pop();
  await B.goto(`${BASE}/join/${code2}`);
  await B.getByRole('button', { name: /Entrar en la sala/ }).click();
  await A.locator('.players li', { hasText: 'Bea' }).waitFor();
  await A.locator('.role-card', { hasText: 'Inspector/a jefe' }).click();
  await A.locator('.role-card.mine', { hasText: 'Inspector/a jefe' }).waitFor();
  await A.getByRole('button', { name: /Empezar la investigación/ }).click();
  await B.locator('.play-head').waitFor();
  await shot(A, 'generado-juego');
  await solveAll(A, B, gen);
  console.log('Generado: todas las tareas resueltas');
  await A.getByRole('button', { name: /Tablón/ }).click();
  await A.locator('.board-seg button', { hasText: 'Cronología' }).click();
  await A.locator('.timeline li.tod').waitFor();
  await shot(A, 'generado-cronologia');
  await accuse(A, gen);
  await A.locator('.result.win').waitFor();
  await A.locator('.score').scrollIntoViewIfNeeded();
  await shot(A, 'generado-puntuacion');

  const after = await A.evaluate(() => JSON.parse(localStorage.getItem('expediente-nocturno:v1')));
  assert(after.badges.length === 2, 'dos chapas');
  assert(after.assigned.length === 2, 'otro caso nuevo asignado');
  console.log('Segundo caso nuevo', after.assigned[0].ref.id, JSON.stringify(after.assigned[0].ref.gen));

  await A.getByRole('button', { name: /Ver mis logros/ }).click();
  await A.locator('.badge-btn').nth(1).waitFor();
  await shot(A, 'logros');

  assert(errors.length === 0, `errores de página: ${errors.join(' | ')}`);
  console.log('OK: dos partidas completas.');
} finally {
  await browser.close();
  await vite.close();
}
