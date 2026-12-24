// Campañas adaptativas (fase D): cada técnica con cálculo de los capítulos, en el navegador y en sus DOS modos.
// Primero como está escrita; después en el otro modo, por el camino por el que llega en una partida de verdad:
//  · rango del equipo: Cadetes bajan a Detective (la app hace las cuentas); Leyendas suben a Inspector (a mano);
//  · ajuste en directo: en los capítulos de Leyenda, tres errores al empezar pasan las técnicas bloqueadas a
//    automático.
// Las previas se resuelven por la API; la técnica, en el navegador con los solucionadores de siempre.
// Uso: arranca `npm run dev` y luego `npm run e2e:adapted` (SHOTS=carpeta guarda capturas).
import { mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { createServer } from 'vite';
import { solveDeathTime } from './deathSolver.mjs';
import { solveBlood } from './bloodSolver.mjs';
import { solveGunshot } from './ballisticsSolver.mjs';
import { solveEnf } from './enfSolver.mjs';
import { solveTox } from './toxSolver.mjs';
import { solveComposite } from './compositeSolver.mjs';
import { solveDna } from './dnaSolver.mjs';
import { solveFibres } from './fibresSolver.mjs';
import { solveMicro } from './microSolver.mjs';
import { solveTool } from './toolSolver.mjs';

const { chromium } = createRequire(import.meta.url)('playwright');
const BASE = process.env.BASE_URL ?? 'http://127.0.0.1:5173';
const SHOTS = process.env.SHOTS;
if (SHOTS) mkdirSync(SHOTS, { recursive: true });
const post = async (body) =>
  (await fetch(`${BASE}/api/game`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })).json();
const stateOf = async (code) => (await (await fetch(`${BASE}/api/game?code=${code}&rev=-1`)).json()).state;
function assert(c, m) {
  if (!c) throw new Error(`ASSERT: ${m}`);
}

const vite = await createServer({ server: { middlewareMode: true, hmr: false }, appType: 'custom', logLevel: 'silent' });
const { buildCase } = await vite.ssrLoadModule('/src/game/catalog.ts');
const { taskStatus } = await vite.ssrLoadModule('/src/game/engine.ts');
const { liveCase, calcOf } = await vite.ssrLoadModule('/src/game/adapt.ts');
const { STRINGS } = await vite.ssrLoadModule('/src/i18n/strings.ts');
const DT = await vite.ssrLoadModule('/src/game/deathtime.ts');
const BL = await vite.ssrLoadModule('/src/game/blood.ts');
const B = await vite.ssrLoadModule('/src/game/ballistics.ts');
const TOX = await vite.ssrLoadModule('/src/game/tox.ts');
const DNA = await vite.ssrLoadModule('/src/game/dna.ts');
const FIB = await vite.ssrLoadModule('/src/game/fibres.ts');
const MICRO = await vite.ssrLoadModule('/src/game/microscope.ts');
const TOOL = await vite.ssrLoadModule('/src/game/toolmark.ts');

/** Capítulo, técnica y cómo se llega al otro modo: rango de los dos jugadores o «stuck» (ajuste en directo). */
const RUNS = [
  ['relojero-5', 'r5-f2', 'stuck'],
  ['relojero-5', 'r5-f4', 'stuck'],
  ['barcelona-5', 'bc5-n4', 'stuck'],
  ['relojero-4', 'r4-f4', 0],
  ['belenista-3', 'b3-a4', 0],
  ['cupido-3', 'v3-f5', 0],
  ['europa-1', 'e1-f4', 8],
  ['barcelona-2', 'bc2-f4', 6],
  // «La Santa Compaña» (fase 35): ADN, fibras, microscopio y marcas también se adaptan.
  ['compana-4', 'cm4-f4', 'stuck'],
  ['compana-4', 'cm4-c2', 'stuck'],
  ['compana-3', 'cm3-c2', 0],
  ['compana-3', 'cm3-i2', 0],
  ['compana-2', 'cm2-f4', 8],
];

const answerOf = (t) => (t.kind === 'search' ? t.scene.items.map((i) => i.id) : t.kind === 'read' ? undefined : t.answer);

async function solveIn(page, t, o) {
  switch (t.kind) {
    case 'deathtime':
      return solveDeathTime(page, t, DT, o);
    case 'blood': {
      const lay = BL.bloodLayout(t.room, t.blood);
      return solveBlood(page, t, lay, BL.convergence(lay.stains), o);
    }
    case 'gunshot':
      return solveGunshot(page, t, B.rangeLayout(t.range), B, o);
    case 'enf':
      return solveEnf(page, t, null, o);
    case 'tox':
      return solveTox(page, t, TOX, o);
    case 'composite':
      return solveComposite(page, t, null, o);
    case 'dna':
      return solveDna(page, t, DNA, o);
    case 'fibres':
      return solveFibres(page, t, FIB, o);
    case 'microscope':
      return solveMicro(page, t, MICRO, o);
    case 'toolmark':
      return solveTool(page, t, TOOL, o);
  }
  throw new Error(`sin solucionador para ${t.kind}`);
}

/** Una partida: crea la sala (con o sin rangos), provoca el ajuste si toca, abre la técnica y la resuelve en el navegador. */
async function play(browser, id, taskId, how, n) {
  const A = `adapted-${n}-${Date.now().toString(36)}`;
  const rank = typeof how === 'number' ? { rank: how } : {};
  const code = (await post({ playerId: A, action: { type: 'create', caseRef: { id }, name: 'Ana', ...rank } })).state.code;
  await post({ code, playerId: `${A}-b`, action: { type: 'join', name: 'Bea', ...rank } });
  for (const r of ['inspector', 'forensic', 'csi', 'interrogator', 'analyst', 'archivist']) await post({ code, playerId: A, action: { type: 'role', role: r, take: true } });
  let s = (await post({ code, playerId: A, action: { type: 'start' } })).state;
  const base = buildCase(s.caseRef, 'es');
  // Errores al empezar en una tarea abierta: uno basta para que el equipo no vaya «sobrado»; tres lo atascan.
  const wrongOn = base.tasks.find((t) => (t.kind === 'code' || t.kind === 'choice') && taskStatus(base, s, t) === 'open');
  for (let i = 0; i < (how === 'stuck' ? 3 : 1); i++) s = (await post({ code, playerId: A, action: { type: 'solve', taskId: wrongOn.id, answer: 'zzz-wrong' } })).state;
  if (how === 'stuck') assert(s.live?.shift?.dir === -1, `${id}: tres errores suavizan el capítulo`);
  // Las previas de la técnica, de la más honda a la más cercana.
  const pre = [];
  const walk = (tid) => {
    for (const r of base.tasks.find((x) => x.id === tid).requires ?? []) {
      if (pre.includes(r)) continue;
      walk(r);
      pre.push(r);
    }
  };
  walk(taskId);
  for (const tid of pre) {
    if (s.solved[tid]) continue;
    const t = liveCase(base, s).tasks.find((x) => x.id === tid);
    const r = await post({ code, playerId: A, action: { type: 'solve', taskId: tid, answer: answerOf(t) } });
    assert(r.correct, `${id}: la previa ${tid} (${t.kind}) se resuelve por la API`);
    s = r.state;
  }
  const c = liveCase(base, s);
  const task = c.tasks.find((t) => t.id === taskId);
  assert(taskStatus(c, s, task) === 'open', `${id}: ${taskId} abierta`);

  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 1, locale: 'es-ES' });
  const page = await ctx.newPage();
  // Un giro (fase 49) sale a pantalla completa: se cierra con un toque, como haría cualquiera.
  await page.addLocatorHandler(page.locator('.gx-phone'), (el) => el.click());
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.addInitScript((pid) => {
    localStorage.setItem('murdercase:session', '{"guest":true}');
    localStorage.setItem('murdercase:v1', JSON.stringify({ profile: { guide: 'off', playerId: pid, name: 'Ana', lang: 'es', vibrate: false, sound: false, music: false }, badges: [], assigned: [] }));
  }, A);
  await page.goto(`${BASE}/room/${code}`);
  await page.locator('.play-head').waitFor();
  await page.locator('[data-act="briefing-ok"]').click({ timeout: 4000 }).catch(() => {});
  await page.locator('.role-chips .chip', { hasText: STRINGS.es.roles[task.role] }).click();
  await page.locator(`.task-card.open[data-task="${task.id}"]`).click();
  await page.locator('.sheet').waitFor();
  const label = `adapted-${id}-${task.kind}-${calcOf(task)}`;
  const shot = SHOTS ? (p, name) => p.screenshot({ path: `${SHOTS}/${name}.png` }) : async () => {};
  await solveIn(page, task, { label, shot, assert, check3d: false });
  const after = await stateOf(code);
  assert(after.solved[task.id], `${id}: ${task.id} resuelta`);
  assert(!after.errs?.[task.id], `${id}: ${task.id} sin errores`);
  assert(!errors.length, `${id}: sin errores en la página: ${errors.join(' | ')}`);
  await ctx.close();
  return { lvl: s.caseRef.lvl ?? base.difficulty, mode: calcOf(task), live: !!s.live?.calc?.[task.id] };
}

const browser = await chromium.launch();
try {
  let n = 0;
  for (const [id, taskId, how] of RUNS) {
    const written = buildCase({ id }, 'es');
    const wmode = calcOf(written.tasks.find((t) => t.id === taskId));
    const a = await play(browser, id, taskId, undefined, n++);
    assert(a.mode === wmode && !a.live, `${id}: como está escrito, ${taskId} en ${wmode}`);
    const b = await play(browser, id, taskId, how, n++);
    assert(b.mode !== wmode, `${id}: ${taskId} cambia de modo (${wmode} → ${b.mode})`);
    const why = how === 'stuck' ? 'ajuste en directo' : `rango ${how} → nivel ${b.lvl}`;
    console.log(`OK: ${id} · ${taskId} (${written.tasks.find((t) => t.id === taskId).kind}) · escrito ${written.difficulty} ${wmode} ✓ · ${why}: ${b.mode} ✓`);
  }
} finally {
  await browser.close();
  await vite.close();
}
