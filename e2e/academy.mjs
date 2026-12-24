// Prueba de la Academia (fase 38): lecciones con figuras, práctica con pistas y solución, y un examen aprobado de
// verdad en cada curso con los mismos solucionadores que en las partidas. El diploma se guarda en el perfil y suma
// experiencia al Expediente. Un examen con un fallo no da diploma.
// Uso: `npm run e2e:academy` (arranca su propio servidor; BASE_URL para otra dirección; SHOTS=1 para fotos).
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
import { createServer } from 'vite';
import { shooter } from './shotFig.mjs';
import { solveBlood } from './bloodSolver.mjs';
import { solveGunshot, solveTrajectory } from './ballisticsSolver.mjs';
import { solveDeathTime } from './deathSolver.mjs';
import { solveInsects } from './insectSolver.mjs';
import { solveTox } from './toxSolver.mjs';
import { solveDna } from './dnaSolver.mjs';
import { solveMicro } from './microSolver.mjs';
import { solveAntenna } from './antennaSolver.mjs';
import { solveEnf } from './enfSolver.mjs';

const { chromium } = createRequire(import.meta.url)('playwright');
const SHOTS = new URL('./shots/', import.meta.url).pathname;
mkdirSync(SHOTS, { recursive: true });
const shot = shooter(SHOTS);
const shotsOn = !!process.env.SHOTS;
const SHOT_DIR = process.env.SHOTS_DIR ? `${process.env.SHOTS_DIR.replace(/\/$/, '')}/` : SHOTS;

function assert(c, m) {
  if (!c) throw new Error(`ASSERT: ${m}`);
}

const PORT = 5188;
const vite = await createServer({ server: { host: '127.0.0.1', port: PORT, strictPort: true, hmr: false }, logLevel: 'silent' });
if (!process.env.BASE_URL) await vite.listen();
const BASE = process.env.BASE_URL ?? `http://127.0.0.1:${PORT}`;
const AC = await vite.ssrLoadModule('/src/game/academy.ts');
const { COURSES } = await vite.ssrLoadModule('/src/game/diplomas.ts');
const { bloodLayout, convergence } = await vite.ssrLoadModule('/src/game/blood.ts');
const B = await vite.ssrLoadModule('/src/game/ballistics.ts');
const DT = await vite.ssrLoadModule('/src/game/deathtime.ts');
const INS = await vite.ssrLoadModule('/src/game/insects.ts');
const TOX = await vite.ssrLoadModule('/src/game/tox.ts');
const DNA = await vite.ssrLoadModule('/src/game/dna.ts');
const MICRO = await vite.ssrLoadModule('/src/game/microscope.ts');
const ANT = await vite.ssrLoadModule('/src/game/antenna.ts');
const ENF = await vite.ssrLoadModule('/src/game/enf.ts');

// Los solucionadores buscan la tarea en la hoja de la sala (`.sheet`) y esperan las pistas nuevas (`.revealed`).
// En la Academia la tarea está en la página y lo que aparece es el aviso de práctica o el resultado del examen.
function academyPage(page) {
  const map = (sel) => (sel === '.sheet' ? 'main, body' : sel.includes('.revealed') ? '[data-practice-ok], [data-exam-result]' : sel);
  const wrap = (loc) =>
    new Proxy(loc, {
      get(t, k) {
        if (k === 'locator') return (sel, o) => wrap(t.locator(map(sel), o));
        const v = t[k];
        return typeof v === 'function' ? v.bind(t) : v;
      },
    });
  return new Proxy(page, {
    get(t, k) {
      if (k === 'locator') return (sel, o) => wrap(t.locator(map(sel) === 'main, body' ? 'body' : map(sel), o));
      const v = t[k];
      return typeof v === 'function' ? v.bind(t) : v;
    },
  });
}

async function solve(page, ex, label, { wrong = false } = {}) {
  const P = academyPage(page);
  const task = wrong ? { ...ex.task, answer: ex.task.options.find((o) => o.id !== ex.task.answer).id } : ex.task;
  const o = { label, shot, assert };
  switch (task.kind) {
    case 'blood': {
      const lay = bloodLayout(task.room, task.blood);
      return solveBlood(P, task, lay, convergence(lay.stains), o);
    }
    case 'gunshot':
      return solveGunshot(P, task, B.rangeLayout(task.range), B, o);
    case 'deathtime':
      return solveDeathTime(P, task, DT, o);
    case 'insects':
      return solveInsects(P, task, INS, o);
    case 'tox':
      return solveTox(P, task, TOX, o);
    case 'dna':
      return solveDna(P, task, DNA, o);
    case 'trajectory': {
      const lay = B.trajectoryLayout(task.room, task.gun);
      return solveTrajectory(P, task, lay, B.shooterSpot(lay.holes), B, o);
    }
    case 'microscope':
      return solveMicro(P, task, MICRO, o);
    case 'antenna':
      return solveAntenna(P, task, ANT, o);
    case 'enf':
      return solveEnf(P, task, ENF, o);
  }
  throw new Error(`sin solucionador para ${task.kind}`);
}

async function exercise(page, course, mode) {
  const seed = Number(await page.locator('.academy-task').getAttribute('data-seed'));
  const ex = AC.academyExercise(course, mode, seed, 'es');
  assert((await page.locator('.academy-task').getAttribute('data-task')) === ex.task.id, `${course}: la tarea en pantalla es la del ejercicio ${seed}`);
  return ex;
}

async function elementShot(loc, name) {
  if (!shotsOn) return;
  await loc.scrollIntoViewIfNeeded();
  await loc.screenshot({ path: `${SHOT_DIR}${name}.png` });
}

const noOverflow = (page) => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1);

const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
try {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: shotsOn ? 2 : 1, locale: 'es-ES' });
  await ctx.addInitScript(() => {
    if (localStorage.getItem('murdercase:v1')) return;
    localStorage.setItem('murdercase:session', '{"guest":true}');
    localStorage.setItem('murdercase:v1', JSON.stringify({ profile: { guide: 'off', playerId: 'acad-e2e', name: 'Ana', lang: 'es', vibrate: false, sound: false }, badges: [], assigned: [] }));
  });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && !/Failed to load resource|favicon/.test(m.text()) && errors.push(m.text()));

  // 1. La pestaña: los cursos de cada rol, en orden y agrupados, ninguno aprobado
  await page.goto(`${BASE}/?tab=academy`);
  await page.locator('[data-academy]').waitFor({ timeout: 20000 });
  const cards = await page.locator('.academy-card[data-course]').evaluateAll((els) => els.map((e) => e.getAttribute('data-course')));
  assert(cards.join() === COURSES.map((c) => c.id).join(), `cursos en pantalla: ${cards.join()}`);
  assert((await page.locator('.academy-seal').count()) === 0, 'sin diplomas todavía');
  const roles = await page.locator('.academy-role[data-role]').evaluateAll((els) => els.map((e) => e.getAttribute('data-role')));
  assert(roles.join() === [...new Set(COURSES.map((c) => c.role))].join(), `un apartado por rol: ${roles.join()}`);
  for (const r of roles) {
    const inRole = await page.locator(`.academy-role[data-role="${r}"] .academy-card`).evaluateAll((els) => els.map((e) => e.getAttribute('data-course')));
    assert(inRole.join() === COURSES.filter((c) => c.role === r).map((c) => c.id).join(), `cursos de ${r}: ${inRole.join()}`);
  }
  assert(await noOverflow(page), 'la Academia cabe a lo ancho');
  await shot(page, 'academia-inicio');
  console.log(`Academia: ${cards.length} cursos (${cards.join(', ')})`);

  // 2. Lecciones: cuatro pasos con su figura y el ejemplo resuelto al final
  for (const c of COURSES) {
    await page.goto(`${BASE}/?tab=academy&course=${c.id}`);
    await page.locator('.lesson-card[data-step="0"]').waitFor({ timeout: 20000 });
    let steps = 0;
    for (;;) {
      const card = page.locator('.lesson-card');
      const n = Number(await card.getAttribute('data-step'));
      assert(n === steps, `${c.id}: paso ${steps}`);
      const figs = card.locator('.lesson-fig');
      const nf = await figs.count();
      assert(nf >= 1 && nf <= 4, `${c.id}: figura en el paso ${n + 1} (${nf})`);
      const boxes = await figs.evaluateAll((els) => els.map((e) => e.getBoundingClientRect()).map((r) => [r.width, r.height]));
      const wide = boxes.reduce((a, [w]) => a + w, 0);
      assert(wide > 200 && boxes.every(([w, h]) => w > 100 && h > 80), `${c.id}: la figura del paso ${n + 1} se ve (${JSON.stringify(boxes)})`);
      assert(await noOverflow(page), `${c.id}: el paso ${n + 1} cabe a lo ancho`);
      await elementShot(card, `academia-${c.id}-leccion-${n + 1}`);
      steps++;
      const next = page.locator('[data-act="lesson-next"]');
      if (await next.isDisabled()) break;
      await next.click();
    }
    assert(steps === 4, `${c.id}: cuatro pasos (${steps})`);
    await page.locator('[data-act="lesson-example"]').click();
    await page.locator('[data-example] .academy-task').waitFor();
    if (['blood', 'deathtime', 'trajectory', 'antenna'].includes(c.id)) {
      await page.locator('[data-example] .academy-task').scrollIntoViewIfNeeded();
      await shot(page, `academia-${c.id}-ejemplo`);
    }
    console.log(`Lección ${c.id}: ${steps} pasos con figura y ejemplo resuelto`);
  }

  // 3. Práctica: pistas una a una hasta la solución, otro ejercicio, y uno resuelto (a mano y en automático)
  await page.goto(`${BASE}/?tab=academy&course=tox&view=practice`);
  await page.locator('[data-practice="tox"][data-mode="manual"] .academy-task').waitFor({ timeout: 20000 });
  let ex = await exercise(page, 'tox', 'manual');
  const hints = ex.task.hints?.length ?? 0;
  for (let k = 0; k <= hints; k++) await page.locator('[data-act="practice-hint"]').click();
  await page.locator('[data-solution]').waitFor();
  assert((await page.locator('[data-hints] > p:not([data-solution])').count()) === hints, `${hints} pistas antes de la solución`);
  assert((await page.locator('[data-solution]').textContent()).includes(AC.exerciseSolution(ex)), 'la solución es la del ejercicio');
  await page.locator('[data-hints]').scrollIntoViewIfNeeded();
  await shot(page, 'academia-practica-pistas');
  await page.locator('[data-act="practice-another"]').click();
  const ex2 = await exercise(page, 'tox', 'manual');
  assert(ex2.seed !== ex.seed, 'otro ejercicio con datos nuevos');
  assert((await page.locator('[data-solution]').count()) === 0, 'el nuevo empieza sin pistas');
  await solve(page, ex2, 'academia-practica');
  await page.locator('[data-practice-ok]').waitFor();
  await page.locator('[data-practice-ok]').scrollIntoViewIfNeeded();
  await shot(page, 'academia-practica-bien');
  console.log(`Práctica tox: ${hints} pistas + solución; ejercicio ${ex2.seed} resuelto a mano`);

  await page.goto(`${BASE}/?tab=academy&course=deathtime&view=practice`);
  await page.locator('[data-mode="auto"]').first().waitFor({ timeout: 20000 });
  await page.locator('.practice-bar [data-mode="auto"]').click();
  await page.locator('[data-practice="deathtime"][data-mode="auto"] .academy-task').waitFor();
  ex = await exercise(page, 'deathtime', 'auto');
  assert(ex.task.death.calc === 'auto' && ex.c.difficulty === 3, 'en automático, nivel 3 y la app calcula');
  await solve(page, ex, 'academia-auto');
  await page.locator('[data-practice-ok]').waitFor();
  console.log(`Práctica deathtime en automático: ejercicio ${ex.seed} resuelto`);

  // 4. Un examen con un fallo no da diploma
  await page.goto(`${BASE}/?tab=academy&course=insects&view=exam`);
  await page.locator('[data-act="exam-start"]').click();
  ex = await exercise(page, 'insects', 'manual');
  await solve(page, ex, 'academia-examen-mal', { wrong: true });
  await page.locator('[data-exam-result="bad"]').waitFor();
  assert((await page.locator('.exam-verdict').textContent()).includes(AC.exerciseSolution(ex)), 'el fallo enseña la solución');
  await shot(page, 'academia-examen-fallo');
  for (let i = 1; i < 3; i++) {
    await page.locator('[data-act="exam-next"]').click();
    ex = await exercise(page, 'insects', 'manual');
    await solve(page, ex, `academia-examen-mal-${i}`);
    await page.locator('[data-exam-result="ok"]').waitFor();
  }
  await page.locator('[data-act="exam-next"]').click();
  await page.locator('[data-exam="done"][data-passed="0"]').waitFor();
  assert((await page.locator('.diploma').count()) === 0, 'sin diploma con 2 de 3');
  await shot(page, 'academia-examen-suspenso');
  console.log('Examen insects con un fallo: 2/3, sin diploma');

  // 5. Examen aprobado en cada curso: tres ejercicios nuevos sin pistas → diploma
  for (const c of COURSES) {
    await page.goto(`${BASE}/?tab=academy&course=${c.id}&view=exam`);
    await page.locator('[data-act="exam-start"]').click();
    const seeds = [];
    for (let i = 0; i < 3; i++) {
      await page.locator(`[data-exam="run"][data-exercise="${i}"] .academy-task`).waitFor({ timeout: 20000 });
      assert((await page.locator('[data-act="practice-hint"]').count()) === 0, 'en el examen no hay pistas');
      const e = await exercise(page, c.id, 'manual');
      seeds.push(e.seed);
      await solve(page, e, `academia-examen-${c.id}-${i}`);
      await page.locator('[data-exam-result="ok"]').waitFor();
      await page.locator('[data-act="exam-next"]').click();
    }
    assert(new Set(seeds).size === 3, `${c.id}: tres ejercicios distintos`);
    await page.locator('[data-exam="done"][data-passed="1"]').waitFor();
    const dip = page.locator('figure.diploma[data-diploma]');
    await dip.waitFor();
    assert((await dip.textContent()).includes('Ana'), 'el diploma lleva el nombre');
    if (['blood', 'dna', 'microscope', 'enf'].includes(c.id)) {
      await page.waitForTimeout(900); // la animación del sello
      await elementShot(dip, `academia-diploma-${c.id}`);
    }
    const stored = await page.evaluate(() => JSON.parse(localStorage.getItem('murdercase:v1')).diplomas.map((d) => d.id));
    assert(stored.includes(c.id), `${c.id}: diploma guardado (${stored.join()})`);
    console.log(`Examen ${c.id}: 3/3 (${seeds.join(', ')}) → diploma`);
  }

  // 6. Repetir un examen aprobado no duplica el diploma ni la fecha
  const before = await page.evaluate(() => JSON.parse(localStorage.getItem('murdercase:v1')).diplomas);
  await page.goto(`${BASE}/?tab=academy&course=dna&view=exam`);
  await page.locator('[data-exam="intro"] .notice').waitFor();
  const after = await page.evaluate(() => JSON.parse(localStorage.getItem('murdercase:v1')).diplomas);
  assert(JSON.stringify(after) === JSON.stringify(before) && after.length === COURSES.length, 'un diploma por curso');

  // 6b. El Expediente: el cuarto dato cuenta los diplomas y la pared los cuelga; cada uno se abre entero
  await page.goto(`${BASE}/?tab=achievements`);
  await page.locator('[data-dossier]').waitFor({ timeout: 20000 });
  assert(Number(await page.locator('[data-dossier] [data-diplomas]').getAttribute('data-diplomas')) === COURSES.length, 'Expediente: contador de diplomas');
  await page.locator('[data-act="dossier"]').click();
  const hall = page.locator('[data-dossier-sheet] [data-hall]');
  await hall.waitFor();
  assert(Number(await hall.getAttribute('data-hall')) === COURSES.length, 'pared: todos los diplomas');
  const frames = await hall.locator('[data-frame]').evaluateAll((els) => els.map((e) => e.getAttribute('data-frame')));
  assert(frames.join() === COURSES.map((c) => c.id).join(), `pared: un marco por curso (${frames.join()})`);
  assert((await hall.locator('[data-frame-empty]').count()) === 0, 'pared: sin huecos');
  await elementShot(hall, 'expediente-pared-diplomas');
  await hall.locator('[data-frame="antenna"]').click();
  const opened = hall.locator('[data-hall-view="antenna"] figure.diploma[data-diploma="antenna"]');
  await opened.waitFor();
  assert((await opened.textContent()).includes('Ana'), 'pared: el diploma abierto lleva el nombre');
  await elementShot(hall.locator('[data-hall-view]'), 'expediente-diploma-abierto');
  await hall.locator('[data-act="hall-close"]').click();
  assert((await hall.locator('[data-hall-view]').count()) === 0, 'pared: el diploma se cierra');
  assert(await noOverflow(page), 'Expediente: cabe a lo ancho');
  await hall.locator('[data-act="to-academy"]').click();
  await page.locator('[data-academy]').waitFor();
  console.log(`Expediente: ${COURSES.length} diplomas en la pared y uno abierto`);

  // 6c. En la partida: 🎓 junto al nombre en el equipo; al tocarlo, los cursos
  await page.goto(`${BASE}/`);
  await page.locator('.folder', { hasText: 'Ascensor 7' }).click();
  await page.locator('[data-act="solo"]').click();
  await page.waitForURL(/\/room\/\d{4}$/);
  await page.locator('.play-head').waitFor();
  await page.locator('[data-act="briefing-ok"]').click({ timeout: 4000 }).catch(() => {});
  await page.locator('[data-act="team"]').click();
  const chip = page.locator('.sheet .dipl-chip[data-dipl]');
  await chip.waitFor();
  assert(Number(await chip.getAttribute('data-dipl')) === COURSES.length, 'equipo: distintivo con todos los diplomas');
  await chip.locator('summary').click();
  const pop = await chip.locator('.dipl-pop li').evaluateAll((els) => els.map((e) => e.getAttribute('data-course')));
  assert(pop.join() === COURSES.map((c) => c.id).join(), `equipo: los cursos del distintivo (${pop.join()})`);
  await elementShot(page.locator('.sheet'), 'equipo-distintivo-diplomas');
  await page.locator('.sheet .role-grid').click({ position: { x: 4, y: 4 } });
  assert(!(await chip.evaluate((d) => d.open)), 'equipo: un toque fuera cierra la lista');
  console.log('Partida: distintivo 🎓 junto al nombre');

  // 7. Inicio con los seis sellos; en alemán (el idioma más largo) todo cabe
  await page.goto(`${BASE}/?tab=academy`);
  await page.locator('[data-academy]').waitFor();
  assert((await page.locator('.academy-seal').count()) === COURSES.length, 'un sello por curso aprobado');
  assert(Number(await page.locator('[data-diplomas]').getAttribute('data-diplomas')) === COURSES.length, 'contador de diplomas');
  await shot(page, 'academia-inicio-diplomas');
  await page.evaluate(() => {
    const d = JSON.parse(localStorage.getItem('murdercase:v1'));
    d.profile.lang = 'de';
    localStorage.setItem('murdercase:v1', JSON.stringify(d));
  });
  for (const c of COURSES) {
    await page.goto(`${BASE}/?tab=academy&course=${c.id}`);
    await page.locator('.lesson-card').waitFor({ timeout: 20000 });
    for (let n = 0; n < 4; n++) {
      assert(await noOverflow(page), `de/${c.id}: el paso ${n + 1} cabe a lo ancho`);
      if (n < 3) await page.locator('[data-act="lesson-next"]').click();
    }
  }
  await page.goto(`${BASE}/?tab=academy`);
  await page.locator('[data-academy]').waitFor();
  assert(await noOverflow(page), 'de: la Academia cabe a lo ancho');
  const tabs = await page.locator('.tabbar button').evaluateAll((els) => els.map((e) => e.scrollWidth <= e.clientWidth + 1));
  assert(tabs.every(Boolean), 'de: las cinco pestañas caben');
  await shot(page, 'academia-inicio-de');
  console.log('Alemán: lecciones y pestañas caben a lo ancho');

  assert(errors.length === 0, `errores en la página: ${errors.join(' | ')}`);
  console.log('Academia OK');
  await ctx.close();
} finally {
  await browser.close();
  await vite.close();
}
