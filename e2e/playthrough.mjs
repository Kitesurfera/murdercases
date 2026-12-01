// Partida completa del tutorial con dos móviles emulados y una pantalla compartida.
// Uso: arranca `npm run dev` y luego `npm run e2e` (BASE_URL para otra dirección).
import { createRequire } from 'node:module';
// Playwright viene preinstalado en el entorno; si no, instálalo con npm i -D playwright.
const { chromium } = createRequire(import.meta.url)('playwright');
import { mkdirSync } from 'node:fs';

const BASE = process.env.BASE_URL ?? 'http://127.0.0.1:5173';
const SHOTS = new URL('./shots/', import.meta.url).pathname;
mkdirSync(SHOTS, { recursive: true });

const phone = { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 1, locale: 'es-ES' };

const ANSWERS = {
  code: { 'Maletín de pruebas': '4127', 'Móvil de la víctima': '1403' },
  choice: { 'Hora de la muerte': '21:50', 'La mano del agresor': 'Con la izquierda', 'Causa de la muerte': 'Golpe con objeto contundente' },
  confront: { 'Interrogatorio: Tomás Vidal': 'Cámara 1 (recepción)', 'Interrogatorio: Carla Montero': 'Carla Montero sale por el garaje' },
};

let shotN = 0;
const shot = async (page, name) => {
  await page.waitForTimeout(400); // deja terminar las animaciones de entrada
  await page.screenshot({ path: `${SHOTS}${String(++shotN).padStart(2, '0')}-${name}.png`, fullPage: false });
};

function assert(cond, msg) {
  if (!cond) throw new Error(`ASSERT: ${msg}`);
}

async function solveOne(page, label) {
  const sheet = page.locator('.sheet');
  const title = (await sheet.locator('.sheet-title').innerText()).replace(/^\S+\s/, '').trim();
  if (await sheet.locator('.keypad').count()) {
    const code = ANSWERS.code[title];
    assert(code, `no code for ${title}`);
    for (const d of code) await sheet.locator('.keypad button', { hasText: new RegExp(`^${d}$`) }).click();
    await sheet.locator('.k-ok').click();
  } else if (await sheet.locator('.scene').count()) {
    const n = await sheet.locator('.evidence').count();
    for (let i = 0; i < n; i++) await sheet.locator('.evidence').nth(i).click({ force: true });
    await shot(page, `${label}-escena`);
  } else if (await sheet.locator('.confront').count()) {
    const text = ANSWERS.confront[title];
    assert(text, `no confront answer for ${title}`);
    const card = sheet.locator('.clue-card.selectable', { hasText: text });
    if (!(await card.count())) return false; // la prueba aún no está en el tablón
    await card.click();
    await sheet.getByRole('button', { name: /Presentar/ }).click();
  } else if (await sheet.locator('.choice').count()) {
    const opt = ANSWERS.choice[title];
    assert(opt, `no choice answer for ${title}`);
    await sheet.locator('.option', { hasText: opt }).click();
  } else {
    await sheet.getByRole('button', { name: /Anotado/ }).click();
  }
  await sheet.locator('.revealed, .lock.open, .speech.reply, .option.right, .scene.lit').first().waitFor({ timeout: 5000 }).catch(() => {});
  return true;
}

async function solveAvailable(page, label) {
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
        await open.nth(i).click();
        const ok = await solveOne(page, label);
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

  // --- Inicio y creación de sala ---
  await A.goto(BASE);
  await A.locator('.folder').first().waitFor();
  await shot(A, 'inicio');
  await A.locator('.folder', { hasText: 'Ascensor 7' }).click();
  await A.locator('.case-sheet input').fill('Ana');
  await shot(A, 'ficha-caso');
  await A.getByRole('button', { name: /Abrir sala/ }).click();
  await A.waitForURL(/\/room\/[A-Z]{4}$/);
  const code = A.url().split('/').pop();
  console.log('Sala', code);

  await TV.goto(`${BASE}/tv/${code}`);
  await B.goto(`${BASE}/join/${code}`);
  await B.locator('.join-gate input').fill('Bea');
  await shot(B, 'unirse');
  await B.getByRole('button', { name: /Entrar en la sala/ }).click();
  await B.waitForURL(/\/room\//);
  await A.locator('.players li', { hasText: 'Bea' }).waitFor();
  await A.locator('.role-card', { hasText: 'Inspector/a jefe' }).click();
  await A.locator('.role-card.mine', { hasText: 'Inspector/a jefe' }).waitFor();
  await shot(A, 'sala-espera');
  await TV.locator('.players li', { hasText: 'Bea' }).waitFor();
  await shot(TV, 'tv-espera');

  await B.getByRole('button', { name: /Empezar la investigación/ }).click();
  await A.locator('.play-head').waitFor();
  await B.locator('.play-head').waitFor();
  await shot(A, 'juego-inspector');
  await shot(B, 'juego-forense');

  // Un documento abierto de cada estilo, para revisión visual.
  await B.locator('.role-chips .chip', { hasText: 'Archivista' }).click();
  await B.locator('.task-card', { hasText: 'Fichas de personal' }).click();
  await shot(B, 'doc-fichas');
  await B.locator('.sheet .icon-btn').click();

  // --- Resolver todas las tareas alternando móviles ---
  for (let round = 0; round < 8; round++) {
    const a = await solveAvailable(A, 'A');
    const b = await solveAvailable(B, 'B');
    await A.waitForTimeout(1700); // dejar que el sondeo traiga el estado nuevo
    if (!a && !b) {
      const remaining = (await A.locator('.play-sub').innerText()).match(/(\d+)\/(\d+)/);
      if (remaining && remaining[1] === remaining[2]) break;
    }
  }
  const progress = await A.locator('.play-sub').innerText();
  console.log('Progreso', progress.split('\n')[0]);
  assert(/15\/15/.test(progress), 'todas las tareas resueltas');

  await A.getByRole('button', { name: /Tablón/ }).click();
  await A.locator('.suspect', { hasText: 'Tomás Vidal' }).click();
  await A.locator('.suspect', { hasText: 'Tomás Vidal' }).click();
  await A.waitForTimeout(400);
  await shot(A, 'tablon');
  await shot(TV, 'tv-juego');
  await B.getByRole('button', { name: /Radio/ }).click();
  await shot(B, 'radio');

  // --- Acusación ---
  await B.getByRole('button', { name: /Acusar/ }).click();
  await shot(B, 'acusar-no-inspector');
  await A.getByRole('button', { name: /Acusar/ }).click();
  await A.locator('.pick-suspects .suspect', { hasText: 'Carla Montero' }).click();
  await A.locator('.accuse .option', { hasText: 'Golpe con objeto contundente' }).click();
  await A.locator('.accuse .option', { hasText: 'Ocultar un desfalco' }).click();
  await shot(A, 'acusar');
  await A.getByRole('button', { name: /Presentar la acusación/ }).click();

  await A.locator('.result').waitFor();
  await B.locator('.result').waitFor({ timeout: 8000 });
  await A.waitForTimeout(900);
  await shot(A, 'resultado');
  await A.locator('.new-case').scrollIntoViewIfNeeded();
  await shot(A, 'resultado-nuevo-caso');
  await TV.locator('.result').waitFor({ timeout: 8000 });
  await shot(TV, 'tv-resultado');

  const local = await B.evaluate(() => JSON.parse(localStorage.getItem('expediente-nocturno:v1')));
  assert(local.badges.length === 1, 'B tiene una chapa');
  assert(local.assigned.length === 1, 'B tiene un caso asignado');
  const localA = await A.evaluate(() => JSON.parse(localStorage.getItem('expediente-nocturno:v1')));
  assert(localA.assigned[0].ref.id === local.assigned[0].ref.id, 'A y B reciben el mismo caso nuevo');
  console.log('Chapa', local.badges[0].stars, 'estrellas; nuevo caso', local.assigned[0].ref.id, local.assigned[0].ref.gen);

  // --- Logros y caso nuevo ---
  await A.getByRole('button', { name: /Ver mis logros/ }).click();
  await A.locator('.badge-btn').first().waitFor();
  await shot(A, 'logros');
  await A.locator('.badge-btn').first().click();
  await shot(A, 'chapa');
  await A.locator('.sheet .icon-btn').click();
  await A.getByRole('button', { name: /Casos/ }).click();
  await A.locator('.tag-new').waitFor();
  await shot(A, 'casos-con-nuevo');
  await A.locator('.folder', { has: A.locator('.tag-new') }).click();
  await shot(A, 'ficha-caso-nuevo');
  await A.locator('.sheet .icon-btn').click();

  // --- Idiomas ---
  await A.getByRole('button', { name: /Ajustes/ }).click();
  await shot(A, 'ajustes');
  for (const lang of ['English', 'Français', 'Português']) {
    await A.getByRole('button', { name: lang }).click();
    await A.locator('.tabbar button').first().click();
    await shot(A, `casos-${lang}`);
    await A.locator('.tabbar button').nth(2).click();
  }
  await A.getByRole('button', { name: 'Español' }).click();

  assert(errors.length === 0, `errores de página: ${errors.join(' | ')}`);
  console.log('OK: partida completa.');
} finally {
  await browser.close();
}
