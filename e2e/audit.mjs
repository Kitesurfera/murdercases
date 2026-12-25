// Auditoría de usabilidad y accesibilidad: recorre todas las pantallas en varios tamaños de iPhone,
// en horizontal y en la tele. Detecta desbordamientos horizontales, botones pequeños para el dedo,
// errores de consola y fallos de accesibilidad (axe-core). Genera e2e/shots/audit/report.md.
// Uso: arranca `npm run dev` y luego `npm run audit` (VIEWPORTS=se,i15 para limitar;
// así se pueden pasar varios tamaños a la vez, cada uno con su report-<tamaños>.md; `tv` es la tele).
import { createRequire } from 'node:module';
import { mkdirSync, writeFileSync } from 'node:fs';
import { createServer } from 'vite';
import { solveDeathTime } from './deathSolver.mjs';
import { solveExif, solvePattern, solveRecover } from './digitalSolver.mjs';
import { solvePrintDots, solveSignature, solveTypewriter, solveUv } from './docSolver.mjs';
import { solveInsects } from './insectSolver.mjs';
import { solveTox } from './toxSolver.mjs';
import { solveShoe } from './shoeSolver.mjs';
import { solveAntenna } from './antennaSolver.mjs';
import { solveEnf } from './enfSolver.mjs';
import { solveComposite } from './compositeSolver.mjs';
import { solveDna } from './dnaSolver.mjs';
import { solveFibres } from './fibresSolver.mjs';
import { solveMicro } from './microSolver.mjs';
import { solveTool } from './toolSolver.mjs';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const AXE = require.resolve('axe-core/axe.min.js');
const BASE = process.env.BASE_URL ?? 'http://127.0.0.1:5173';
const OUT = new URL('./shots/audit/', import.meta.url).pathname;
mkdirSync(OUT, { recursive: true });

const VIEWPORTS = {
  se: { viewport: { width: 375, height: 667 }, isMobile: true, hasTouch: true },
  i15: { viewport: { width: 393, height: 852 }, isMobile: true, hasTouch: true },
  max: { viewport: { width: 430, height: 932 }, isMobile: true, hasTouch: true },
  land: { viewport: { width: 852, height: 393 }, isMobile: true, hasTouch: true },
  // Portátil o monitor: la portada, la sala y la partida a lo ancho.
  laptop: { viewport: { width: 1366, height: 768 } },
};
const only = process.env.VIEWPORTS?.split(',');

const vite = await createServer({ server: { middlewareMode: true, hmr: false }, appType: 'custom', logLevel: 'silent' });
const { buildCase } = await vite.ssrLoadModule('/src/game/catalog.ts');
// AUDIT_LANG=de: audita la interfaz en otro idioma (los textos largos son los que desbordan).
const LANG = process.env.AUDIT_LANG ?? 'es';
const S = (await vite.ssrLoadModule('/src/i18n/strings.ts')).STRINGS[LANG];
if (!S) throw new Error(`AUDIT_LANG desconocido: ${LANG}`);
if (LANG !== 'es') {
  const { registerDicts } = await vite.ssrLoadModule('/src/game/i18n.ts');
  registerDicts(LANG, (await vite.ssrLoadModule(`/src/game/cases/i18n/${LANG}/index.ts`)).default);
}
const { similarParams } = await vite.ssrLoadModule('/src/game/gen/index.ts');
const { taskStatus } = await vite.ssrLoadModule('/src/game/engine.ts');
const DT = await vite.ssrLoadModule('/src/game/deathtime.ts');
const DIG = await vite.ssrLoadModule('/src/game/digital.ts');
const DOC = await vite.ssrLoadModule('/src/game/documents.ts');
const INS = await vite.ssrLoadModule('/src/game/insects.ts');
const TOX = await vite.ssrLoadModule('/src/game/tox.ts');
const SHOE = await vite.ssrLoadModule('/src/game/shoe.ts');
const ANT = await vite.ssrLoadModule('/src/game/antenna.ts');
const ENF = await vite.ssrLoadModule('/src/game/enf.ts');
const { usesInsects, usesTox, usesShoe, usesAntenna, usesEnf, usesComposite, buildSkeleton } = await vite.ssrLoadModule('/src/game/gen/skeleton.ts');
const DNA = await vite.ssrLoadModule('/src/game/dna.ts');
const FIB = await vite.ssrLoadModule('/src/game/fibres.ts');
const MIC = await vite.ssrLoadModule('/src/game/microscope.ts');
const TMK = await vite.ssrLoadModule('/src/game/toolmark.ts');
const { clockText } = await vite.ssrLoadModule('/src/game/forensicText.ts');

const post = async (body) =>
  (await fetch(`${BASE}/api/game`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })).json();
const ROLES = ['inspector', 'forensic', 'csi', 'interrogator', 'analyst', 'archivist'];
const ME = 'audit-player-a';

async function room(caseRef, { start = true, solveUntil = 0, accuse = false, cards = false, untilSearch = false } = {}) {
  const c = await post({ playerId: ME, action: { type: 'create', caseRef, name: 'Ana' } });
  const code = c.state.code;
  await post({ code, playerId: 'audit-player-b', action: { type: 'join', name: 'Bea' } });
  if (cards) await post({ code, playerId: ME, action: { type: 'options', cards: true } });
  if (!start) return code;
  for (const r of ROLES) await post({ code, playerId: ME, action: { type: 'role', role: r, take: true } });
  await post({ code, playerId: ME, action: { type: 'start' } });
  const k = buildCase(caseRef, 'es');
  let state = (await post({ code, playerId: ME, action: { type: 'ping' } })).state;
  let solved = 0;
  const searchOpen = () => k.tasks.some((t) => t.kind === 'search' && taskStatus(k, state, t) === 'open');
  if (untilSearch) solveUntil = 99;
  for (let round = 0; round < 12 && solved < solveUntil && !(untilSearch && searchOpen()); round++) {
    for (const t of k.tasks) {
      if (solved >= solveUntil || taskStatus(k, state, t) !== 'open' || (untilSearch && (t.kind === 'search' || searchOpen()))) continue;
      const answer = t.kind === 'search' ? t.scene.items.map((i) => i.id) : t.kind === 'read' ? undefined : t.answer;
      const r = await post({ code, playerId: ME, action: { type: 'solve', taskId: t.id, answer } });
      if (r.correct) {
        state = r.state;
        solved++;
      }
    }
  }
  if (accuse) await post({ code, playerId: ME, action: { type: 'accuse', ...k.solution } });
  return code;
}

const issues = [];
const note = (vp, screen, kind, detail) => issues.push({ vp, screen, kind, detail });

async function check(page, vp, screen) {
  await page.waitForTimeout(450);
  await page.screenshot({ path: `${OUT}${vp}-${screen}.png` });
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  if (overflow > 1) note(vp, screen, 'overflow', `${overflow}px de desbordamiento horizontal`);
  const small = await page.evaluate(() => {
    const out = [];
    const scope = document.querySelector('.ar-lens') ?? document.querySelector('.sheet') ?? document;
    for (const el of scope.querySelectorAll('button, a[href], input, select, [role="button"]')) {
      const r = el.getBoundingClientRect();
      const st = getComputedStyle(el);
      if (r.width === 0 || r.height === 0 || st.visibility === 'hidden' || st.opacity === '0') continue;
      if (r.bottom < 0 || r.top > innerHeight) continue;
      if (el.closest('.alphabet, .ar-lens')) continue;
      // Las chinchetas del mapa: se ven de 26 px, pero su zona táctil (::before) es de 44
      if (el.matches('.city-p')) continue;
      if (r.width < 40 || r.height < 40) {
        const label = (el.getAttribute('aria-label') || el.textContent || el.getAttribute('data-act') || el.className).trim().slice(0, 30);
        out.push(`${el.tagName.toLowerCase()}.${String(el.className).split(' ')[0]} «${label}» ${Math.round(r.width)}×${Math.round(r.height)}`);
      }
    }
    return [...new Set(out)];
  });
  for (const s of small) note(vp, screen, 'tap', s);
  await page.addScriptTag({ path: AXE });
  const axe = await page.evaluate(async () => {
    const r = await window.axe.run(document, { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa'] }, resultTypes: ['violations'] });
    return r.violations.map((v) => ({ id: v.id, n: v.nodes.length, sample: v.nodes[0]?.target?.join(' ') ?? '' }));
  });
  for (const v of axe) note(vp, screen, `axe:${v.id}`, `${v.n} nodos (p. ej. ${v.sample})`);
}

const browser = await chromium.launch({ args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'] });
try {
  const tutorial = { id: 'ascensor-7' };
  const genP = { ...similarParams({ difficulty: 4, minutes: 90 }, 'audit-leyenda'), minutes: 90 };
  const legend = { id: `gen-${genP.seed.toString(36)}`, gen: genP };
  const lobby = await room(tutorial, { start: false });
  const joinOnly = (await post({ playerId: 'audit-other', action: { type: 'create', caseRef: tutorial, name: 'Otro' } })).state.code;
  const fresh = await room(tutorial);
  const mid = await room(tutorial, { solveUntil: 13 });
  const cardsLobby = await room(tutorial, { start: false, cards: true });
  const cardsPlay = await room(tutorial, { cards: true, untilSearch: true });
  const ended = await room(tutorial, { solveUntil: 99, accuse: true });
  const leg = await room(legend);
  // A distancia (fase 32): sala con invitación y llamada, y una partida con petición, pistas pasadas y radio.
  const BEA = 'audit-player-b';
  const remoteLobby = await room(tutorial, { start: false });
  await post({ code: remoteLobby, playerId: ME, action: { type: 'options', remote: true } });
  await post({ code: remoteLobby, playerId: ME, action: { type: 'call', url: 'https://meet.example.com/abc-defg-hij' } });
  const remotePlay = (await post({ playerId: ME, action: { type: 'create', caseRef: tutorial, name: 'Ana' } })).state.code;
  await post({ code: remotePlay, playerId: BEA, action: { type: 'join', name: 'Bea' } });
  await post({ code: remotePlay, playerId: ME, action: { type: 'options', remote: true } });
  for (const r of ['inspector', 'forensic', 'interrogator', 'archivist']) await post({ code: remotePlay, playerId: ME, action: { type: 'role', role: r, take: true } });
  for (const r of ['csi', 'analyst']) await post({ code: remotePlay, playerId: BEA, action: { type: 'role', role: r, take: true } });
  await post({ code: remotePlay, playerId: ME, action: { type: 'start' } });
  {
    const k = buildCase(tutorial, 'es');
    const by = (id) => k.tasks.find((t) => t.id === id);
    await post({ code: remotePlay, playerId: ME, action: { type: 'solve', taskId: 't-i0', answer: by('t-i0').answer } });
    await post({ code: remotePlay, playerId: ME, action: { type: 'solve', taskId: 't-r1' } });
    await post({ code: remotePlay, playerId: BEA, action: { type: 'ask', taskId: 't-a1', to: ME } });
    await post({ code: remotePlay, playerId: BEA, action: { type: 'say', text: '@Ana ¿tienes la fecha de nacimiento de Víctor?' } });
    await post({ code: remotePlay, playerId: ME, action: { type: 'say', text: 'Ahora te la paso', to: BEA } });
    // Un mensaje de voz (medio segundo de silencio en ADPCM: lo que cuenta aquí es cómo se ve).
    await post({ code: remotePlay, playerId: BEA, action: { type: 'voice', ms: 2300, data: Buffer.alloc(9200, 0x88).toString('base64') } });
  }
  // Caso con disparo (fase 16): se resuelven las tareas previas para abrir trayectorias y distancia de disparo.
  const gunP = { ...similarParams({ difficulty: 4, minutes: 90 }, 'audit-leyenda-9'), minutes: 90 };
  const gunCase = buildCase({ id: `gen-${gunP.seed.toString(36)}`, gen: gunP }, LANG);
  const gun = await room({ id: `gen-${gunP.seed.toString(36)}`, gen: gunP });
  const solveReq = async (t) => {
    for (const id of t.requires ?? []) await solveReq(gunCase.tasks.find((x) => x.id === id));
    const answer = t.kind === 'search' ? t.scene.items.map((i) => i.id) : t.kind === 'read' ? undefined : t.answer;
    if (!['trajectory', 'gunshot'].includes(t.kind)) await post({ code: gun, playerId: ME, action: { type: 'solve', taskId: t.id, answer } });
  };
  for (const t of gunCase.tasks.filter((x) => x.kind === 'trajectory' || x.kind === 'gunshot')) await solveReq(t);
  // Hora de la muerte (fase 19): un caso Leyenda con el nomograma (los insectos lo sustituyen, así que se busca uno que
  // lo lleve); una sala por pantalla, con la autopsia hecha, para recorrer los cuatro pasos.
  let todSeed = 4100;
  while (!buildCase({ id: `gen-${todSeed.toString(36)}`, gen: { seed: todSeed, difficulty: 4, minutes: 90, v: 8 } }, LANG).tasks.some((x) => x.kind === 'deathtime')) todSeed++;
  const todRef = { id: `gen-${todSeed.toString(36)}`, gen: { seed: todSeed, difficulty: 4, minutes: 90, v: 8 } };
  const todTask = buildCase(todRef, LANG).tasks.find((x) => x.kind === 'deathtime');
  const todRoom = async () => {
    const code = await room(todRef);
    const k = buildCase(todRef, LANG);
    for (const id of todTask.requires ?? []) {
      const rq = k.tasks.find((x) => x.id === id);
      await post({ code, playerId: ME, action: { type: 'solve', taskId: id, answer: rq.kind === 'read' ? undefined : rq.answer } });
    }
    return code;
  };
  // Insectos (fase 23): un caso Leyenda v8 con el cuerpo escondido; una sala por pantalla, con la autopsia leída.
  let insSeed = 4100;
  while (!usesInsects({ seed: insSeed, difficulty: 4, minutes: 90, v: 8 })) insSeed++;
  const insRef = { id: `gen-${insSeed.toString(36)}`, gen: { seed: insSeed, difficulty: 4, minutes: 90, v: 8 } };
  const insTask = buildCase(insRef, LANG).tasks.find((x) => x.kind === 'insects');
  const insRoom = async () => {
    const code = await room(insRef);
    const k = buildCase(insRef, LANG);
    for (const id of insTask.requires ?? []) {
      const rq = k.tasks.find((x) => x.id === id);
      await post({ code, playerId: ME, action: { type: 'solve', taskId: id, answer: rq.kind === 'read' ? undefined : rq.answer } });
    }
    return code;
  };
  // Toxicología (fase 24): un caso Leyenda v8 con la víctima sedada; a mano, con la autopsia leída.
  let toxSeed = 4100;
  while (!(usesTox({ seed: toxSeed, difficulty: 4, minutes: 90, v: 8 }) && buildCase({ id: `gen-${toxSeed.toString(36)}`, gen: { seed: toxSeed, difficulty: 4, minutes: 90, v: 8 } }, LANG).tasks.some((x) => x.kind === 'tox'))) toxSeed++;
  const toxRef = { id: `gen-${toxSeed.toString(36)}`, gen: { seed: toxSeed, difficulty: 4, minutes: 90, v: 8 } };
  const toxTask = buildCase(toxRef, LANG).tasks.find((x) => x.kind === 'tox');
  const toxRoom = async () => {
    const code = await room(toxRef);
    const k = buildCase(toxRef, LANG);
    for (const id of toxTask.requires ?? []) {
      const rq = k.tasks.find((x) => x.id === id);
      await post({ code, playerId: ME, action: { type: 'solve', taskId: id, answer: rq.kind === 'read' ? undefined : rq.answer } });
    }
    return code;
  };
  // Huellas de calzado (fase 25): un caso Leyenda v8 con huella; a mano (estatura por el paso).
  let shoeSeed = 4100;
  while (!(usesShoe({ seed: shoeSeed, difficulty: 4, minutes: 90, v: 8 }) && buildCase({ id: `gen-${shoeSeed.toString(36)}`, gen: { seed: shoeSeed, difficulty: 4, minutes: 90, v: 8 } }, LANG).tasks.some((x) => x.kind === 'shoe'))) shoeSeed++;
  const shoeRef = { id: `gen-${shoeSeed.toString(36)}`, gen: { seed: shoeSeed, difficulty: 4, minutes: 90, v: 8 } };
  const shoeTask = buildCase(shoeRef, LANG).tasks.find((x) => x.kind === 'shoe');
  const shoeRoom = async () => {
    const code = await room(shoeRef);
    const k = buildCase(shoeRef, LANG);
    for (const id of shoeTask.requires ?? []) {
      const rq = k.tasks.find((x) => x.id === id);
      await post({ code, playerId: ME, action: { type: 'solve', taskId: id, answer: rq.kind === 'read' ? undefined : rq.answer } });
    }
    return code;
  };
  // Antenas de telefonía (fase 26): un caso Leyenda v8 con antenas; a mano (distancia por el avance de tiempo).
  let antSeed = 4100;
  while (!(usesAntenna({ seed: antSeed, difficulty: 4, minutes: 90, v: 8 }) && buildCase({ id: `gen-${antSeed.toString(36)}`, gen: { seed: antSeed, difficulty: 4, minutes: 90, v: 8 } }, LANG).tasks.some((x) => x.kind === 'antenna'))) antSeed++;
  const antRef = { id: `gen-${antSeed.toString(36)}`, gen: { seed: antSeed, difficulty: 4, minutes: 90, v: 8 } };
  const antTask = buildCase(antRef, LANG).tasks.find((x) => x.kind === 'antenna');
  const antRoom = async () => {
    const code = await room(antRef);
    const k = buildCase(antRef, LANG);
    for (const id of antTask.requires ?? []) {
      const rq = k.tasks.find((x) => x.id === id);
      await post({ code, playerId: ME, action: { type: 'solve', taskId: id, answer: rq.kind === 'read' ? undefined : rq.answer } });
    }
    return code;
  };
  // Zumbido de la red (fase 27): un caso Leyenda v8 con el zumbido; a mano (enganche de la curva en el registro).
  let enfSeed = 4100;
  while (!(usesEnf({ seed: enfSeed, difficulty: 4, minutes: 90, v: 8 }) && buildCase({ id: `gen-${enfSeed.toString(36)}`, gen: { seed: enfSeed, difficulty: 4, minutes: 90, v: 8 } }, LANG).tasks.some((x) => x.kind === 'enf'))) enfSeed++;
  const enfRef = { id: `gen-${enfSeed.toString(36)}`, gen: { seed: enfSeed, difficulty: 4, minutes: 90, v: 8 } };
  const enfTask = buildCase(enfRef, LANG).tasks.find((x) => x.kind === 'enf');
  const enfRoom = async () => {
    const code = await room(enfRef);
    const k = buildCase(enfRef, LANG);
    for (const id of enfTask.requires ?? []) {
      const rq = k.tasks.find((x) => x.id === id);
      await post({ code, playerId: ME, action: { type: 'solve', taskId: id, answer: rq.kind === 'read' ? undefined : rq.answer } });
    }
    return code;
  };
  // Retrato robot (fase 28): un caso Leyenda v8 con el retrato; a mano (armar la cara descrita por el testigo).
  let cmpSeed = 4300;
  while (!(usesComposite({ seed: cmpSeed, difficulty: 4, minutes: 90, v: 8 }) && buildCase({ id: `gen-${cmpSeed.toString(36)}`, gen: { seed: cmpSeed, difficulty: 4, minutes: 90, v: 8 } }, LANG).tasks.some((x) => x.kind === 'composite'))) cmpSeed++;
  const cmpRef = { id: `gen-${cmpSeed.toString(36)}`, gen: { seed: cmpSeed, difficulty: 4, minutes: 90, v: 8 } };
  const cmpTask = buildCase(cmpRef, LANG).tasks.find((x) => x.kind === 'composite');
  const cmpRoom = async () => {
    const code = await room(cmpRef);
    const k = buildCase(cmpRef, LANG);
    for (const id of cmpTask.requires ?? []) {
      const rq = k.tasks.find((x) => x.id === id);
      await post({ code, playerId: ME, action: { type: 'solve', taskId: id, answer: rq.kind === 'read' ? undefined : rq.answer } });
    }
    return code;
  };
  // ADN y pelos y fibras (fase 33, v10) y microscopio y marcas de herramienta (fase 34, v11): un caso Leyenda con cada
  // técnica, a mano (mezcla con la víctima; trampa; bala deformada; herramientas a un milímetro).
  const SKEL = { dna: 'dna', fibres: 'fibres', microscope: 'micro', toolmark: 'toolmark' };
  const techRoom = (kind, from, v = 10) => {
    let seed = from;
    const has = (sk) => sk[SKEL[kind]];
    while (!has(buildSkeleton({ seed, difficulty: 4, minutes: 90, v }))) seed++;
    const ref = { id: `gen-${seed.toString(36)}`, gen: { seed, difficulty: 4, minutes: 90, v } };
    const k = buildCase(ref, LANG);
    const task = k.tasks.find((x) => x.kind === kind);
    const open = async () => {
      const code = await room(ref);
      for (const id of task.requires ?? []) {
        const rq = k.tasks.find((x) => x.id === id);
        await post({ code, playerId: ME, action: { type: 'solve', taskId: id, answer: rq.kind === 'read' ? undefined : rq.answer } });
      }
      return code;
    };
    return { task, open };
  };
  const dnaT = techRoom('dna', 4500);
  const fibT = techRoom('fibres', 4700);
  const micT = techRoom('microscope', 4900, 11);
  const tmkT = techRoom('toolmark', 5100, 11);
  const tutorialCase = buildCase(tutorial, LANG);
  const legendCase = buildCase(legend, LANG);

  for (const [vp, opts] of Object.entries(VIEWPORTS)) {
    if (only && !only.includes(vp)) continue;
    const ctx = await browser.newContext({ ...opts, deviceScaleFactor: 1, locale: 'es-ES', permissions: ['camera', 'accelerometer', 'gyroscope'] });
    await ctx.addInitScript(([id, lang]) => {
      if (!sessionStorage.getItem('audit-auth')) localStorage.setItem('murdercase:session', '{"guest":true}');
      if (!localStorage.getItem('murdercase:v1'))
        localStorage.setItem(
          'murdercase:v1',
          JSON.stringify({
            profile: { guide: 'off', playerId: id, name: 'Ana', lang, vibrate: true },
            badges: [{ room: 'ABCD', caseRef: { id: 'ascensor-7' }, difficulty: 1, minutes: 25, stars: 3, timeMs: 900000, hints: 1, mistakes: 0, roles: ['inspector'], team: ['Ana', 'Bea'], solvedAt: Date.now(), score: 2400 }],
            assigned: [],
            diplomas: [{ id: 'blood', at: Date.now() - 86400000 }],
            // Expediente: una partida resuelta con tareas y otra perdida (caso pendiente con «Reintentar»).
            records: [
              { room: 'EFGH', caseRef: { id: 'ultimo-brindis' }, difficulty: 1, minutes: 30, solved: true, stars: 2, timeMs: 1500000, score: 1900, hints: 0, mistakes: 1, roles: ['forensic'], tasks: { body: 2, blood: 1 }, perRole: { forensic: { t: 3, e: 1, h: 0 } }, awards: ['mvp'], at: Date.now() - 7200000 },
              { room: 'IJKL', caseRef: { id: 'sala-12' }, difficulty: 2, minutes: 35, solved: false, stars: 0, timeMs: 2100000, hints: 2, mistakes: 3, roles: ['csi'], tasks: { search: 1 }, perRole: { csi: { t: 1, e: 3, h: 2 } }, awards: [], at: Date.now() - 3600000 },
            ],
          }),
        );
    }, [ME, LANG]);
    const page = await ctx.newPage();
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
    page.on('dialog', (d) => d.dismiss());

    // Pantalla de acceso
    await page.goto(BASE);
    await page.evaluate(() => {
      sessionStorage.setItem('audit-auth', '1');
      localStorage.removeItem('murdercase:session');
    });
    await page.reload();
    await page.locator('.auth-card').waitFor();
    await check(page, vp, '00-acceso');
    await page.evaluate(() => sessionStorage.removeItem('audit-auth'));
    await page.goto(BASE);
    await page.locator('.folder').first().waitFor();
    await check(page, vp, '01-inicio');
    await page.goto(`${BASE}/?tab=campaigns`);
    await page.locator('.campaign .track-node').first().waitFor();
    await check(page, vp, '01b-campanas');
    await page.locator('.campaign .dossier summary').first().click();
    await check(page, vp, '01c-campana-abierta');
    await page.goto(`${BASE}/?tab=achievements`);
    await page.locator('[data-dossier]').waitFor();
    await check(page, vp, '02-logros');
    await page.locator('[data-act="dossier"]').click();
    await page.locator('.sheet [data-dossier-sheet]').waitFor();
    await check(page, vp, '02b-expediente');
    // La pared de diplomas con el de sangre abierto entero.
    await page.locator('.sheet [data-frame="blood"]').click();
    await page.locator('.sheet [data-hall-view] figure.diploma').waitFor();
    await check(page, vp, '02c-expediente-diploma');
    await page.locator('.sheet .icon-btn').click();
    await page.goto(`${BASE}/?tab=settings`);
    await check(page, vp, '03-ajustes');
    // Academia: cursos por rol, una lección con figura, la práctica con pistas y un examen en marcha.
    await page.goto(`${BASE}/?tab=academy`);
    await page.locator('[data-academy] .academy-seal').first().waitFor();
    await check(page, vp, '03b-academia');
    await page.goto(`${BASE}/?tab=academy&course=deathtime`);
    await page.locator('.lesson-card .lesson-fig').first().waitFor();
    await check(page, vp, '03c-academia-leccion');
    await page.goto(`${BASE}/?tab=academy&course=tox&view=practice`);
    await page.locator('.academy-task').waitFor();
    await check(page, vp, '03d-academia-practica');
    await page.goto(`${BASE}/?tab=academy&course=dna&view=exam`);
    await page.locator('[data-act="exam-start"]').click();
    await page.locator('.academy-task').waitFor();
    await check(page, vp, '03e-academia-examen');
    // Criminalista y Analista: el registro de la operadora (tabla) y el microscopio en práctica.
    await page.goto(`${BASE}/?tab=academy&course=antenna`);
    for (let i = 0; i < 3; i++) await page.locator('[data-act="lesson-next"]').click();
    await page.locator('.lesson-cdr').waitFor();
    await check(page, vp, '03f-academia-antenas');
    await page.goto(`${BASE}/?tab=academy&course=microscope&view=practice`);
    await page.locator('.academy-task').waitFor();
    await check(page, vp, '03g-academia-microscopio');
    await page.goto(BASE);
    await page.locator('.folder').first().click();
    await check(page, vp, '04-ficha-caso');
    await page.goto(`${BASE}/join/${joinOnly}`);
    await page.locator('.join-gate').waitFor();
    await check(page, vp, '05-unirse');
    await page.goto(`${BASE}/room/${lobby}`);
    await page.locator('.lobby').waitFor();
    await check(page, vp, '06-sala-espera');
    // Cómo poner la partida en la tele (HDMI, Smart TV, AirPlay, Chromecast).
    await page.locator('[data-act="tv-help"]').click();
    await page.locator('.sheet [data-tv-help]').waitFor();
    await check(page, vp, '06e-ayuda-tele');
    await page.locator('.sheet .icon-btn').click();
    // Partida con tarjetas impresas: sala de espera, hoja para imprimir y búsqueda con la cámara.
    await page.goto(`${BASE}/room/${cardsLobby}`);
    await page.locator('[data-act="cards-toggle"][aria-checked="true"]').waitFor();
    await check(page, vp, '06b-sala-tarjetas');
    await page.goto(`${BASE}/cards?ref=${encodeURIComponent(JSON.stringify(tutorial))}`);
    await page.locator('.print-qr svg').first().waitFor();
    await check(page, vp, '06c-hoja-tarjetas');
    await page.goto(`${BASE}/room/${cardsPlay}`);
    await page.locator('.play-head').waitFor();
    await page.locator('[data-act="briefing-ok"]').click({ timeout: 4000 }).catch(() => {});
    {
      const search = tutorialCase.tasks.find((t) => t.kind === 'search');
      await page.locator('.role-chips .chip').nth(ROLES.indexOf(search.role)).click();
      await page.locator(`.task-card[data-task="${search.id}"]`).click();
      await page.locator('[data-act="scan"]').waitFor();
      await check(page, vp, '06d-busqueda-tarjetas');
      await page.locator('.sheet .icon-btn').click();
    }

    await page.goto(`${BASE}/room/${fresh}`);
    await page.locator('.play-head').waitFor();
    // El parte, con su botón «Escuchar».
    if (await page.locator('.briefing').waitFor({ timeout: 4000 }).then(() => true, () => false)) {
      await page.locator('.briefing-text').click();
      await check(page, vp, '07a-parte');
    }
    await page.locator('[data-act="briefing-ok"]').click({ timeout: 4000 }).catch(() => {});
    await check(page, vp, '07-juego-tareas');
    // Una hoja por cada tipo de tarea del tutorial
    const seen = new Set();
    await page.goto(`${BASE}/room/${mid}`);
    await page.locator('.play-head').waitFor();
    await page.locator('[data-act="briefing-ok"]').click({ timeout: 4000 }).catch(() => {});
    for (const role of ROLES) {
      const chip = page.locator('.role-chips .chip').nth(ROLES.indexOf(role));
      await chip.click();
      // Las resueltas van plegadas en «Resueltas»: se despliegan para auditar también sus hojas.
      await page.locator('details.done-tasks').evaluateAll((els) => els.forEach((e) => (e.open = true)));
      for (const id of await page.locator('.task-card:not(.locked)').evaluateAll((els) => els.map((e) => e.getAttribute('data-task')))) {
        const t = tutorialCase.tasks.find((x) => x.id === id);
        if (!t || seen.has(`sheet-${t.kind}`)) continue;
        seen.add(`sheet-${t.kind}`);
        await page.locator(`.task-card[data-task="${id}"]`).click();
        if (t.kind === 'diorama') await page.waitForFunction(() => document.querySelector('model-viewer')?.loaded, null, { timeout: 30000 }).catch(() => {});
        await check(page, vp, `10-tarea-${t.kind}`);
        await page.locator('.sheet .icon-btn').click();
      }
    }
    await page.getByRole('button', { name: S.play.board }).click();
    await check(page, vp, '11-tablon');
    // Tender un hilo de una pista a un sospechoso.
    await page.locator('.note [data-act="pin"]').first().click();
    await page.locator('.pin-picker').waitFor();
    await check(page, vp, '11b-hilo');
    await page.locator('.sheet .icon-btn').click();
    await page.locator('.board-seg button').nth(1).click();
    await check(page, vp, '12-cronologia');
    await page.getByRole('button', { name: S.play.radio }).click();
    await check(page, vp, '13-radio');
    await page.getByRole('button', { name: S.play.accuse }).click();
    await check(page, vp, '14-acusar');
    await page.locator('.play-head .icon-btn:not(.music-btn)').click();
    await check(page, vp, '15-equipo');
    await page.locator('.sheet .icon-btn').click();

    // A distancia (fase 32)
    await page.goto(`${BASE}/room/${remoteLobby}`);
    await page.locator('[data-remote-invite]').waitFor();
    await check(page, vp, '19-sala-distancia');
    await page.locator('.invite [data-act="call"]').click();
    await page.locator('[data-act="call-join"]').waitFor();
    await check(page, vp, '19b-llamada');
    await page.locator('.sheet .icon-btn').click();
    await page.goto(`${BASE}/room/${remotePlay}`);
    await page.locator('.play-head').waitFor();
    await page.locator('[data-act="briefing-ok"]').click({ timeout: 4000 }).catch(() => {});
    await page.locator('[data-inbox="ask"]').waitFor();
    await check(page, vp, '19c-distancia-peticion');
    await page.locator('[data-act="inbox-no"]').click();
    // La pista privada (la fecha de nacimiento) es del archivo: se mira con ese rol.
    await page.locator('.role-chips .chip').last().click();
    await page.locator('[data-private] [data-act="pass"]').first().click();
    await page.locator('.sheet .recipients').waitFor();
    await check(page, vp, '19d-pasar-pista');
    await page.locator('.sheet .icon-btn').click();
    await page.getByRole('button', { name: S.play.radio }).click();
    await page.locator('[data-team-radio] [data-voice]').waitFor();
    await check(page, vp, '19e-radio-equipo');
    await post({ code: remotePlay, playerId: BEA, action: { type: 'look', suspectId: tutorialCase.suspects[0].id } });
    await page.getByRole('button', { name: S.play.board }).click();
    await page.locator('[data-look]').waitFor();
    await check(page, vp, '19f-mirad-esto');

    // Minijuegos del caso Leyenda (sin resolver)
    await page.goto(`${BASE}/room/${leg}`);
    await page.locator('.play-head').waitFor();
    await page.locator('[data-act="briefing-ok"]').click({ timeout: 4000 }).catch(() => {});
    for (const kind of ['prints', 'cipher', 'frames', 'match', 'body', 'interview']) {
      const t = legendCase.tasks.find((x) => x.kind === kind && !(x.requires ?? []).length);
      if (!t) continue;
      await page.locator('.role-chips .chip').nth(ROLES.indexOf(t.role)).click();
      const card = page.locator(`.task-card[data-task="${t.id}"]`);
      if (!(await card.isEnabled())) continue;
      await card.click();
      await check(page, vp, `16-leyenda-${kind}`);
      await page.locator('.sheet .icon-btn').click();
    }

    // Balística (fase 16)
    await page.goto(`${BASE}/room/${gun}`);
    await page.locator('.play-head').waitFor();
    await page.locator('[data-act="briefing-ok"]').click({ timeout: 4000 }).catch(() => {});
    for (const kind of ['trajectory', 'gunshot']) {
      const t = gunCase.tasks.find((x) => x.kind === kind);
      await page.locator('.role-chips .chip').nth(ROLES.indexOf(t.role)).click();
      await page.locator(`.task-card.open[data-task="${t.id}"]`).click();
      await page.locator(kind === 'gunshot' ? '.sheet svg.wound-photo' : '.sheet [data-hole]').first().waitFor();
      await check(page, vp, `17-balistica-${kind}`);
      await page.locator('.sheet .icon-btn').click();
    }

    // Hora de la muerte (fase 19): factor, nomograma, signos y cruce, en modo manual
    await page.goto(`${BASE}/room/${await todRoom()}`);
    await page.locator('.play-head').waitFor();
    await page.locator('[data-act="briefing-ok"]').click({ timeout: 4000 }).catch(() => {});
    await page.locator('.role-chips .chip').nth(ROLES.indexOf(todTask.role)).click();
    await page.locator(`.task-card.open[data-task="${todTask.id}"]`).click();
    await solveDeathTime(page, todTask, DT, { label: '18-muerte', shot: (p, name) => check(p, vp, name), assert: (c, m) => c || note(vp, '18-muerte', 'resolutor', m) });
    await page.locator('.sheet .icon-btn').click();

    // Informática forense (fase 20): patrón por las manchas, mensajes borrados y fotos, en Leyenda
    await page.goto(`${BASE}/room/${await room({ id: `gen-${gunP.seed.toString(36)}`, gen: gunP })}`);
    await page.locator('.play-head').waitFor();
    await page.locator('[data-act="briefing-ok"]').click({ timeout: 4000 }).catch(() => {});
    await page.locator('.role-chips .chip').nth(ROLES.indexOf('analyst')).click();
    for (const [id, solve] of [
      ['g-phone', solvePattern],
      ['g-chat', solveRecover],
      ['g-photo', solveExif],
    ]) {
      const t = gunCase.tasks.find((x) => x.id === id);
      const label = `19-digital-${t.kind}`;
      await page.locator(`.task-card.open[data-task="${id}"]`).click();
      await solve(page, t, DIG, { label, shot: (p, name) => check(p, vp, name), assert: (c, m) => c || note(vp, label, 'resolutor', m), clockText: (m) => clockText(LANG, m) });
      await page.waitForTimeout(400);
      await page.locator('.sheet .icon-btn').click();
    }

    // Documentos (fase 21): firma con transparencias a mano, de dónde salió y el registro retocado, en Leyenda
    const docRoom = await room({ id: `gen-${gunP.seed.toString(36)}`, gen: gunP });
    await post({ code: docRoom, playerId: ME, action: { type: 'solve', taskId: 'g-vfile' } });
    await page.goto(`${BASE}/room/${docRoom}`);
    await page.locator('.play-head').waitFor();
    await page.locator('[data-act="briefing-ok"]').click({ timeout: 4000 }).catch(() => {});
    await page.locator('.role-chips .chip').nth(ROLES.indexOf('archivist')).click();
    for (const [kind, solve] of [
      ['signature', solveSignature],
      ['printdots', solvePrintDots],
      ['typewriter', solveTypewriter],
      ['uvdoc', solveUv],
    ]) {
      const t = gunCase.tasks.find((x) => x.kind === kind);
      if (!t) continue;
      const label = `20-documentos-${kind}`;
      await page.locator(`.task-card.open[data-task="${t.id}"]`).click();
      await solve(page, t, DOC, { label, shot: (p, name) => check(p, vp, name), assert: (c, m) => c || note(vp, label, 'resolutor', m) });
      await page.waitForTimeout(400);
      await page.locator('.sheet .icon-btn').click();
    }

    // Insectos (fase 23): especie, muestras, grados-hora y temperaturas, a mano
    await page.goto(`${BASE}/room/${await insRoom()}`);
    await page.locator('.play-head').waitFor();
    await page.locator('[data-act="briefing-ok"]').click({ timeout: 4000 }).catch(() => {});
    await page.locator('.role-chips .chip').nth(ROLES.indexOf(insTask.role)).click();
    await page.locator(`.task-card.open[data-task="${insTask.id}"]`).click();
    await solveInsects(page, insTask, INS, { label: '20b-insectos', shot: (p, name) => check(p, vp, name), assert: (c, m) => c || note(vp, '20b-insectos', 'resolutor', m) });
    await page.locator('.sheet .icon-btn').click();

    // Toxicología (fase 24): cromatograma, recta, umbrales y semividas, a mano
    await page.goto(`${BASE}/room/${await toxRoom()}`);
    await page.locator('.play-head').waitFor();
    await page.locator('[data-act="briefing-ok"]').click({ timeout: 4000 }).catch(() => {});
    await page.locator('.role-chips .chip').nth(ROLES.indexOf(toxTask.role)).click();
    await page.locator(`.task-card.open[data-task="${toxTask.id}"]`).click();
    await solveTox(page, toxTask, TOX, { label: '20c-toxicologia', shot: (p, name) => check(p, vp, name), assert: (c, m) => c || note(vp, '20c-toxicologia', 'resolutor', m) });
    await page.locator('.sheet .icon-btn').click();

    // Huellas de calzado (fase 25): catálogo, desgaste, estatura por el paso y talla, a mano
    await page.goto(`${BASE}/room/${await shoeRoom()}`);
    await page.locator('.play-head').waitFor();
    await page.locator('[data-act="briefing-ok"]').click({ timeout: 4000 }).catch(() => {});
    await page.locator('.role-chips .chip').nth(ROLES.indexOf(shoeTask.role)).click();
    await page.locator(`.task-card.open[data-task="${shoeTask.id}"]`).click();
    await solveShoe(page, shoeTask, SHOE, { label: '20d-calzado', shot: (p, name) => check(p, vp, name), assert: (c, m) => c || note(vp, '20d-calzado', 'resolutor', m) });
    await page.locator('.sheet .icon-btn').click();

    // Antenas de telefonía (fase 26): sector y distancia de tres antenas → cruce → sitio, a mano
    await page.goto(`${BASE}/room/${await antRoom()}`);
    await page.locator('.play-head').waitFor();
    await page.locator('[data-act="briefing-ok"]').click({ timeout: 4000 }).catch(() => {});
    await page.locator('.role-chips .chip').nth(ROLES.indexOf(antTask.role)).click();
    await page.locator(`.task-card.open[data-task="${antTask.id}"]`).click();
    await solveAntenna(page, antTask, ANT, { label: '20e-antenas', shot: (p, name) => check(p, vp, name), assert: (c, m) => c || note(vp, '20e-antenas', 'resolutor', m) });
    await page.locator('.sheet .icon-btn').click();

    // Zumbido de la red (fase 27): la curva de frecuencia engancha en el registro → la hora de verdad, a mano
    await page.goto(`${BASE}/room/${await enfRoom()}`);
    await page.locator('.play-head').waitFor();
    await page.locator('[data-act="briefing-ok"]').click({ timeout: 4000 }).catch(() => {});
    await page.locator('.role-chips .chip').nth(ROLES.indexOf(enfTask.role)).click();
    await page.locator(`.task-card.open[data-task="${enfTask.id}"]`).click();
    await solveEnf(page, enfTask, ENF, { label: '20f-zumbido', shot: (p, name) => check(p, vp, name), assert: (c, m) => c || note(vp, '20f-zumbido', 'resolutor', m) });
    await page.locator('.sheet .icon-btn').click();

    // Retrato robot (fase 28): el testigo describe la cara → armar el montaje con sus rasgos, a mano
    await page.goto(`${BASE}/room/${await cmpRoom()}`);
    await page.locator('.play-head').waitFor();
    await page.locator('[data-act="briefing-ok"]').click({ timeout: 4000 }).catch(() => {});
    await page.locator('.role-chips .chip').nth(ROLES.indexOf(cmpTask.role)).click();
    await page.locator(`.task-card.open[data-task="${cmpTask.id}"]`).click();
    await solveComposite(page, cmpTask, null, { label: '20g-retrato', shot: (p, name) => check(p, vp, name), assert: (c, m) => c || note(vp, '20g-retrato', 'resolutor', m) });
    await page.locator('.sheet .icon-btn').click();

    // ADN (fase 33): el electroferograma con la mezcla y el carrusel de referencias, a mano
    await page.goto(`${BASE}/room/${await dnaT.open()}`);
    await page.locator('.play-head').waitFor();
    await page.locator('[data-act="briefing-ok"]').click({ timeout: 4000 }).catch(() => {});
    await page.locator('.role-chips .chip').nth(ROLES.indexOf(dnaT.task.role)).click();
    await page.locator(`.task-card.open[data-task="${dnaT.task.id}"]`).click();
    await solveDna(page, dnaT.task, DNA, { label: '20h-adn', shot: (p, name) => check(p, vp, name), assert: (c, m) => c || note(vp, '20h-adn', 'resolutor', m) });
    await page.locator('.sheet .icon-btn').click();

    // Pelos y fibras (fase 33): la cinta sobre la manga y los restos al microscopio, a mano y con la trampa
    await page.goto(`${BASE}/room/${await fibT.open()}`);
    await page.locator('.play-head').waitFor();
    await page.locator('[data-act="briefing-ok"]').click({ timeout: 4000 }).catch(() => {});
    await page.locator('.role-chips .chip').nth(ROLES.indexOf(fibT.task.role)).click();
    await page.locator(`.task-card.open[data-task="${fibT.task.id}"]`).click();
    await solveFibres(page, fibT.task, FIB, { label: '20i-fibras', shot: (p, name) => check(p, vp, name), assert: (c, m) => c || note(vp, '20i-fibras', 'resolutor', m) });
    await page.locator('.sheet .icon-btn').click();

    // Microscopio de comparación (fase 34): el ocular partido, a mano y con la bala deformada
    await page.goto(`${BASE}/room/${await micT.open()}`);
    await page.locator('.play-head').waitFor();
    await page.locator('[data-act="briefing-ok"]').click({ timeout: 4000 }).catch(() => {});
    await page.locator('.role-chips .chip').nth(ROLES.indexOf(micT.task.role)).click();
    await page.locator(`.task-card.open[data-task="${micT.task.id}"]`).click();
    await solveMicro(page, micT.task, MIC, { label: '20j-microscopio', shot: (p, name) => check(p, vp, name), assert: (c, m) => c || note(vp, '20j-microscopio', 'resolutor', m) });
    await page.locator('.sheet .icon-btn').click();

    // Marcas de herramienta (fase 34): la pinza sobre el molde y la placa de plomo, a mano
    await page.goto(`${BASE}/room/${await tmkT.open()}`);
    await page.locator('.play-head').waitFor();
    await page.locator('[data-act="briefing-ok"]').click({ timeout: 4000 }).catch(() => {});
    await page.locator('.role-chips .chip').nth(ROLES.indexOf(tmkT.task.role)).click();
    await page.locator(`.task-card.open[data-task="${tmkT.task.id}"]`).click();
    await solveTool(page, tmkT.task, TMK, { label: '20k-herramienta', shot: (p, name) => check(p, vp, name), assert: (c, m) => c || note(vp, '20k-herramienta', 'resolutor', m) });
    await page.locator('.sheet .icon-btn').click();

    await page.goto(`${BASE}/room/${ended}`);
    await page.locator('.result').waitFor();
    await check(page, vp, '21-resultado');

    for (const e of errors) note(vp, 'consola', 'error', e.slice(0, 160));
    await ctx.close();
  }

  // Pantalla compartida
  if (!only || only.includes('tv')) {
  const tvCtx = await browser.newContext({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1, locale: 'es-ES' });
  await tvCtx.addInitScript(() => localStorage.setItem('mc:tv:paged', '0')); // Hace de tele: el tablón en una sola página (en un ordenador saldría por páginas).
  const tv = await tvCtx.newPage();
  for (const [code, name] of [[lobby, 'tv-espera'], [mid, 'tv-juego'], [ended, 'tv-resultado']]) {
    await tv.goto(`${BASE}/tv/${code}`);
    await tv.locator('.tv-head').waitFor();
    await check(tv, 'tv', name);
  }
  // Tele 3: tras la reconstrucción, las puntuaciones en el escenario de la tele.
  await tv.goto(`${BASE}/tv/${ended}`);
  await tv.locator('[data-act="skip-finale"]').click({ timeout: 4000 }).catch(() => {});
  await tv.locator('.tv-scores').waitFor();
  await check(tv, 'tv', 'tv-puntuaciones');
  // El informe de la partida, desde las puntuaciones.
  await tv.locator('[data-act="replay-report"]').click();
  await tv.locator('.tv-report').waitFor();
  await check(tv, 'tv', 'tv-informe');
  await tv.goto(`${BASE}/tv/${mid}`);
  await tv.locator('[data-act="tv-help"]').click();
  await tv.locator('.tv-overlay [data-tv-help]').waitFor();
  await check(tv, 'tv', 'tv-ayuda');
  // Tele 2: un interrogatorio en directo, con una pregunta hecha y otra sugerida por Bea.
  const tut = buildCase(tutorial, 'es');
  const iv = tut.tasks.find((t) => t.kind === 'interview');
  if (iv) {
    const free = iv.questions.filter((q) => !q.after);
    await post({ code: mid, playerId: ME, action: { type: 'cast', taskId: iv.id, asked: [free[0].id] } });
    if (free[1]) await post({ code: mid, playerId: 'audit-player-b', action: { type: 'tip', questionId: free[1].id } });
    await tv.goto(`${BASE}/tv/${mid}`);
    await tv.locator('.tv-cast').waitFor();
    await check(tv, 'tv', 'tv-directo');
    await post({ code: mid, playerId: ME, action: { type: 'cast', taskId: null } });
  }
  // Tele 3: votación secreta abierta, con un sobre sellado.
  {
    const st = (await (await fetch(`${BASE}/api/game?code=${mid}`)).json()).state;
    const sus = buildCase(st.caseRef, 'es').suspects[0].id;
    await post({ code: mid, playerId: ME, action: { type: 'vote', op: 'open' } });
    await post({ code: mid, playerId: ME, action: { type: 'vote', op: 'cast', suspectId: sus } });
    await tv.goto(`${BASE}/tv/${mid}`);
    await tv.locator('.tv-vote').waitFor();
    await check(tv, 'tv', 'tv-votacion');
    await post({ code: mid, playerId: ME, action: { type: 'vote', op: 'close' } });
  }
  await tv.goto(`${BASE}/tv`);
  await tv.locator('#tv-code').waitFor();
  await check(tv, 'tv', 'tv-entrar');
  await tvCtx.close();
  }

  const byKind = {};
  for (const i of issues) (byKind[i.kind] ??= []).push(i);
  let md = `# Auditoría (${new Date().toISOString()})\n\n${issues.length} incidencias\n\n`;
  for (const [kind, list] of Object.entries(byKind).sort()) {
    md += `## ${kind} (${list.length})\n\n`;
    const uniq = new Map();
    for (const i of list) {
      const key = `${i.screen}: ${i.detail}`;
      uniq.set(key, [...(uniq.get(key) ?? []), i.vp]);
    }
    for (const [k, vps] of uniq) md += `- ${k} [${vps.join(', ')}]\n`;
    md += '\n';
  }
  writeFileSync(`${OUT}report${only ? `-${only.join('-')}` : ''}.md`, md);
  console.log(md.slice(0, 6000));
} finally {
  await browser.close();
  await vite.close();
}
