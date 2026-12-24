// Prueba de las técnicas nuevas en los casos escritos difíciles (fase 22): firma calcada y máquina de escribir en
// «VHS, 1987», firma y puntos amarillos en «Carnaval», mensajes borrados en «Código Medianoche», hora de la muerte en
// «Relojero 5», patrón de manchas en «Última parada» y fotos con EXIF en «Viento de levante». Las tareas previas se
// resuelven por la API; las nuevas, en el navegador, con los mismos solucionadores que los casos generados.
// Dos casos van en otro idioma para ver que los textos traducidos llegan a la tarea.
// Uso: `npm run dev` y luego `npm run e2e:written` (SHOTS=1 para fotos).
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
import { createServer } from 'vite';
import { solvePrintDots, solveSignature, solveTypewriter } from './docSolver.mjs';
import { solveExif, solvePattern, solveRecover } from './digitalSolver.mjs';
import { solveDeathTime } from './deathSolver.mjs';
import { solveShoe } from './shoeSolver.mjs';
import { solveTox } from './toxSolver.mjs';
import { solveAntenna } from './antennaSolver.mjs';
import { solveEnf } from './enfSolver.mjs';
import { solveComposite } from './compositeSolver.mjs';
import { solveInsects } from './insectSolver.mjs';
import { solveDna } from './dnaSolver.mjs';
import { solveFibres } from './fibresSolver.mjs';
import { solveMicro } from './microSolver.mjs';
import { solveTool } from './toolSolver.mjs';

const { chromium } = createRequire(import.meta.url)('playwright');
const BASE = process.env.BASE_URL ?? 'http://127.0.0.1:5173';
const SHOTS = new URL('./shots/', import.meta.url).pathname;
mkdirSync(SHOTS, { recursive: true });

const post = async (body) =>
  (await fetch(`${BASE}/api/game`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })).json();
function assert(c, m) {
  if (!c) throw new Error(`ASSERT: ${m}`);
}

const vite = await createServer({ server: { middlewareMode: true, hmr: false }, appType: 'custom', logLevel: 'silent' });
const { buildCase } = await vite.ssrLoadModule('/src/game/catalog.ts');
const { registerDicts } = await vite.ssrLoadModule('/src/game/i18n.ts');
const { STRINGS } = await vite.ssrLoadModule('/src/i18n/strings.ts');
const DOC = await vite.ssrLoadModule('/src/game/documents.ts');
const DIG = await vite.ssrLoadModule('/src/game/digital.ts');
const DT = await vite.ssrLoadModule('/src/game/deathtime.ts');
const SHOE = await vite.ssrLoadModule('/src/game/shoe.ts');
const TOX = await vite.ssrLoadModule('/src/game/tox.ts');
const ANT = await vite.ssrLoadModule('/src/game/antenna.ts');
const INS = await vite.ssrLoadModule('/src/game/insects.ts');
const { clockText } = await vite.ssrLoadModule('/src/game/forensicText.ts');
const DNA = await vite.ssrLoadModule('/src/game/dna.ts');
const FIB = await vite.ssrLoadModule('/src/game/fibres.ts');
const MICRO = await vite.ssrLoadModule('/src/game/microscope.ts');
const TOOL = await vite.ssrLoadModule('/src/game/toolmark.ts');

const RUNS = [
  ['vhs-1987', ['vhs-r4', 'vhs-r5'], 'es', { width: 390, height: 844 }],
  ['carnaval', ['cv-r3', 'cv-r4'], 'es', { width: 1280, height: 800 }],
  ['codigo-medianoche', ['cm-a4', 'cm-a5'], 'es', { width: 390, height: 844 }],
  ['relojero-5', ['r5-f2'], 'es', { width: 390, height: 844 }],
  ['europa-5', ['e5-a0'], 'en', { width: 390, height: 844 }],
  ['viento-levante', ['vl-a4', 'vl-c4'], 'de', { width: 390, height: 844 }],
  ['belenista-3', ['b3-a4'], 'it', { width: 390, height: 844 }],
  ['cupido-3', ['v3-f5'], 'fr', { width: 390, height: 844 }],
  ['barcelona-5', ['bc5-n4'], 'pt', { width: 390, height: 844 }],
  // «La Santa Compaña» (fase 35): las cuatro técnicas nuevas dentro de una historia, en varios idiomas.
  ['compana-1', ['cm1-i2'], 'es', { width: 390, height: 844 }],
  ['compana-2', ['cm2-f4', 'cm2-c2'], 'en', { width: 390, height: 844 }],
  ['compana-3', ['cm3-i2', 'cm3-c2'], 'de', { width: 1280, height: 800 }],
  ['compana-4', ['cm4-f4', 'cm4-c2', 'cm4-c3'], 'fr', { width: 390, height: 844 }],
];

/** Respuesta por la API de las tareas previas (lecturas, códigos, el cuerpo). */
function apiAnswer(t) {
  if (t.kind === 'read') return undefined;
  if (t.kind === 'search') return t.scene.items.map((i) => i.id);
  return t.answer;
}

const browser = await chromium.launch();
try {
  for (const [id, ids, lang, viewport] of RUNS) {
    if (lang !== 'es') {
      const dict = (await vite.ssrLoadModule(`/src/game/cases/i18n/${lang}/index.ts`)).default;
      registerDicts(lang, dict);
    }
    const ref = { id };
    const c = buildCase(ref, lang);
    const tasks = ids.map((tid) => c.tasks.find((t) => t.id === tid));
    // Las previas, de la más honda a la más cercana.
    const pre = [];
    const walk = (tid) => {
      for (const r of c.tasks.find((x) => x.id === tid).requires ?? []) {
        if (pre.includes(r) || ids.includes(r)) continue;
        walk(r);
        pre.push(r);
      }
    };
    ids.forEach(walk);

    const A = `written-test-${id}-${lang}`;
    const code = (await post({ playerId: A, action: { type: 'create', caseRef: ref, name: 'Ana' } })).state.code;
    await post({ code, playerId: `${A}-b`, action: { type: 'join', name: 'Bea' } });
    for (const r of ['inspector', 'forensic', 'csi', 'interrogator', 'analyst', 'archivist']) await post({ code, playerId: A, action: { type: 'role', role: r, take: true } });
    await post({ code, playerId: A, action: { type: 'start' } });
    for (const tid of pre) {
      const t = c.tasks.find((x) => x.id === tid);
      const r = await post({ code, playerId: A, action: { type: 'solve', taskId: tid, answer: apiAnswer(t) } });
      assert(r.correct, `${id}: la previa ${tid} (${t.kind}) se resuelve por la API`);
    }

    const ctx = await browser.newContext({ viewport, isMobile: viewport.width < 600, hasTouch: true, deviceScaleFactor: 1, locale: lang });
    const page = await ctx.newPage();
    // Un giro (fase 49) sale a pantalla completa: se cierra con un toque, como haría cualquiera.
    await page.addLocatorHandler(page.locator('.gx-phone'), (el) => el.click());
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.addInitScript(
      ([pid, l]) => {
        localStorage.setItem('murdercase:session', '{"guest":true}');
        localStorage.setItem('murdercase:v1', JSON.stringify({ profile: { guide: 'off', playerId: pid, name: 'Ana', lang: l, vibrate: false }, badges: [], assigned: [] }));
      },
      [A, lang],
    );
    const shot = process.env.SHOTS ? (p, name) => p.screenshot({ path: `${SHOTS}${name}.png` }) : async () => {};
    await page.goto(`${BASE}/room/${code}`);
    await page.locator('.play-head').waitFor();
    await page.locator('[data-act="briefing-ok"]').click({ timeout: 4000 }).catch(() => {});
    const state = async () => (await (await fetch(`${BASE}/api/game?code=${code}`)).json()).state;
    const done = [];

    for (const t of tasks) {
      await page.locator('.role-chips .chip', { hasText: STRINGS[lang].roles[t.role] }).click();
      const card = page.locator(`.task-card.open[data-task="${t.id}"]`);
      await card.waitFor({ timeout: 5000 });
      // El título que ve el jugador es el traducido.
      assert((await card.textContent()).includes(t.title), `${t.id}: la tarjeta lleva el título «${t.title}»`);
      await card.click();
      await page.locator('.sheet').waitFor();
      const label = `escrito-${id}-${t.kind}`;
      const o = { label, shot, assert };
      let note = '';
      if (t.kind === 'signature') note = `firma calcada de 1 de ${(await solveSignature(page, t, DOC, o)).exemplars}`;
      else if (t.kind === 'typewriter') note = `máquina por ${(await solveTypewriter(page, t, DOC, o)).odd} letras raras`;
      else if (t.kind === 'printdots') note = `impresora ${(await solvePrintDots(page, t, DOC, o)).serial}`;
      else if (t.kind === 'recover') {
        const r = await solveRecover(page, t, DIG, { ...o, clockText: (m) => clockText(lang, m) });
        note = `${r.deleted}/${r.carved} registros, ${r.utc} UTC = ${r.local}`;
      } else if (t.kind === 'deathtime') {
        await solveDeathTime(page, t, DT, o);
        note = 'ventana de la hora de la muerte';
      } else if (t.kind === 'pattern') {
        const p = await solvePattern(page, t, DIG, o);
        note = `patrón de ${p.length} puntos con ${p.decoys} señuelo(s) a ${p.light}°`;
      } else if (t.kind === 'exif') {
        const e = await solveExif(page, t, DIG, o);
        note = `${e.photos} fotos, la de ${e.fake} es de antes`;
      } else if (t.kind === 'shoe') {
        const r = await solveShoe(page, t, SHOE, o);
        note = `huella talla ${r.size}, estatura ~${r.height}`;
      } else if (t.kind === 'tox') {
        const r = await solveTox(page, t, TOX, o);
        note = `${r.substance} (${r.level}), ${r.halvings} semividas`;
      } else if (t.kind === 'antenna') {
        const r = await solveAntenna(page, t, ANT, o);
        note = `móvil situado (servidora ${r.serving}, ${r.band}, ${r.places} antenas)`;
      } else if (t.kind === 'enf') {
        const r = await solveEnf(page, t, null, o);
        note = `grabación datada (${r.truth} min, ${r.marks} marcas)`;
      } else if (t.kind === 'composite') {
        const r = await solveComposite(page, t, null, o);
        note = `retrato ${r.code}`;
      } else if (t.kind === 'insects') {
        const r = await solveInsects(page, t, INS, o);
        note = `${r.species} → bloque ${r.block}`;
      } else if (t.kind === 'dna') {
        const r = await solveDna(page, t, DNA, o);
        note = `ADN ${r.loci} loci${r.mixed ? ', mezcla' : ''} → ${r.match}`;
      } else if (t.kind === 'fibres') {
        const r = await solveFibres(page, t, FIB, o);
        note = `pelo ${r.hair} de ${r.traces} restos`;
      } else if (t.kind === 'microscope') {
        const r = await solveMicro(page, t, MICRO, o);
        note = `${r.guns} armas, giro ${r.offset}`;
      } else if (t.kind === 'toolmark') {
        const r = await solveTool(page, t, TOOL, o);
        note = `${r.tools} herramientas, marca de ${r.width} mm (${r.place})`;
      } else throw new Error(`sin solucionador para ${t.kind}`);
      await page.waitForFunction(async ([u, tid]) => (await (await fetch(u)).json()).state.solved[tid], [`${BASE}/api/game?code=${code}`, t.id], { timeout: 5000 }).catch(() => {});
      if (t.reveals.length) {
        await page.locator('.sheet .revealed').first().waitFor({ timeout: 5000 });
        const txt = (await page.locator('.sheet .revealed').allTextContents()).join(' ');
        assert(t.reveals.every((r) => txt.includes(c.clues[r].text)), `${t.id}: salen sus pistas (${lang})`);
      }
      await page.locator('.sheet .icon-btn').click();
      done.push(`${t.id} (${t.kind}): ${note}`);
    }

    const st = await state();
    for (const t of tasks) {
      assert(st.solved[t.id], `${t.id} resuelta`);
      assert(!st.errs?.[t.id], `${t.id} sin fallos en la respuesta`);
    }
    assert(errors.length === 0, `errores: ${errors.join(' | ')}`);
    console.log(`OK: ${id} · ${lang} · ${viewport.width} px · ${done.join(' · ')}`);
    await ctx.close();
  }
} finally {
  await browser.close();
  await vite.close();
}
