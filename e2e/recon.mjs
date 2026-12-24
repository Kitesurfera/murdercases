// Fase 46: la reconstrucción 3D. Tres jugadores resuelven un caso por la API y acusan al culpable. En la tele, la
// reconstrucción se carga durante el título y, mientras se cuentan los subtítulos de la historia, los maniquíes
// repiten el crimen detrás (la víctima en gris, el culpable en rojo); en la rueda de reconocimiento ya no está.
// En el móvil, el resultado trae la tarjeta «Ver cómo pasó» (no se carga hasta tocarla) y se puede volver a ver;
// en la ficha del caso, el archivo también la trae.
// Uso: arranca `npm run dev` y luego `npm run e2e:recon` (SHOTS=1 guarda capturas en e2e/shots/recon/).
import { mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { createServer } from 'vite';

const { chromium } = createRequire(import.meta.url)('playwright');
const BASE = process.env.BASE_URL ?? 'http://127.0.0.1:5173';
const SHOTS = process.env.SHOTS ? 'e2e/shots/recon/' : null;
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
const { taskStatus } = await vite.ssrLoadModule('/src/game/engine.ts');
const { storySeconds } = await vite.ssrLoadModule('/src/lib/storyTime.ts');
const c = buildCase({ id: CASE }, 'es');
assert(c.tasks.some((t) => t.kind === 'diorama'), `«${CASE}» tiene habitación`);
const culprit = c.suspects.find((x) => x.id === c.solution.suspectId);

const A = `rec-${Date.now().toString(36)}`;
const B = `${A}-b`;
const C = `${A}-c`;
const ROLES = { [A]: ['inspector', 'forensic'], [B]: ['interrogator', 'csi'], [C]: ['analyst', 'archivist'] };
const owner = (role) => Object.keys(ROLES).find((p) => ROLES[p].includes(role)) ?? A;
const answerOf = (t) => (t.kind === 'search' ? t.scene.items.map((i) => i.id) : t.kind === 'read' ? undefined : t.answer);

// WebGL por software: sin GPU, como en las demás pruebas de 3D.
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const errors = [];
const shot = async (p, name, el) => SHOTS && (await (el ?? p).screenshot({ path: `${SHOTS}${name}.png` }));
/** Lo que pinta la reconstrucción ahora mismo (para saber que no está en blanco). */
const drawn = (p) =>
  p.evaluate(() => {
    const r = window.__recon;
    return r ? { tris: r.viewer.renderer.info.render.triangles, dur: r.script.duration, real: !!r.player.moves } : null;
  });

try {
  const code = (await post({ playerId: A, action: { type: 'create', caseRef: { id: CASE }, name: 'Ana' } })).state.code;
  await post({ code, playerId: B, action: { type: 'join', name: 'Bea' } });
  await post({ code, playerId: C, action: { type: 'join', name: 'Carlos' } });
  for (const [p, roles] of Object.entries(ROLES)) for (const role of roles) await post({ code, playerId: p, action: { type: 'role', role, take: true } });

  const phoneCtx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: SHOTS ? 2 : 1, locale: 'es-ES', serviceWorkers: 'block' });
  await phoneCtx.addInitScript(
    ([id]) => {
      localStorage.setItem('murdercase:session', '{"guest":true}');
      if (!localStorage.getItem('murdercase:v1'))
        localStorage.setItem('murdercase:v1', JSON.stringify({ profile: { guide: 'off', playerId: id, name: 'Ana', lang: 'es', vibrate: false, sound: false }, badges: [], assigned: [] }));
    },
    [A],
  );
  const ana = await phoneCtx.newPage();
  // Un giro (fase 49) sale a pantalla completa: se cierra con un toque, como haría cualquiera.
  await ana.addLocatorHandler(ana.locator('.gx-phone'), (el) => el.click());
  ana.on('pageerror', (e) => errors.push(`móvil: ${e.message}`));
  await ana.goto(`${BASE}/room/${code}`);

  const tvCtx = await browser.newContext({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1, locale: 'es-ES', serviceWorkers: 'block' });
  await tvCtx.addInitScript(() => {
    localStorage.setItem('mc:tv:paged', '0');
    localStorage.setItem('mc:tv:opening', '0');
    // Sin voz: la historia va al ritmo de lectura (con voz, lo mira tvsync.mjs).
    localStorage.setItem('murdercase:v1', JSON.stringify({ profile: { guide: 'off', playerId: 'tele', name: 'Tele', lang: 'es', vibrate: false, sound: false }, badges: [], assigned: [] }));
  });
  const tv = await tvCtx.newPage();
  tv.on('pageerror', (e) => errors.push(`tele: ${e.message}`));
  await tv.goto(`${BASE}/tv/${code}`);
  await tv.locator('.tv-lobby').waitFor();

  // 1. La partida, por la API, hasta acusar al culpable.
  let s = (await post({ code, playerId: A, action: { type: 'start' } })).state;
  for (let guard = 0; guard < 80; guard++) {
    const t = c.tasks.find((x) => taskStatus(c, s, x) === 'open');
    if (!t) break;
    const r = await post({ code, playerId: owner(t.role), action: { type: 'solve', taskId: t.id, answer: answerOf(t) } });
    assert(r.correct, `${t.id} (${t.kind}) se resuelve por la API`);
    s = r.state;
  }
  s = (await post({ code, playerId: A, action: { type: 'accuse', suspectId: culprit.id, methodId: c.solution.methodId, motiveId: c.solution.motiveId } })).state;
  assert(s.phase === 'ended' && s.result.solved, 'resuelto');

  // 2. En la tele: el título, y la reconstrucción cargándose detrás (aún sin verse).
  await tv.locator('.tv-recon[data-recon="title"]').waitFor({ timeout: 10_000 });
  await tv.locator('.tv-recon-3d[data-recon3d="wait"] .recon').waitFor({ timeout: 8000 });
  // 3. La historia: los maniquíes detrás de los subtítulos. Llega al acabar el título (4,5 s), sin atascarse: la
  // reconstrucción, en pausa detrás del título, no se repinta (con WebGL por software se acumulaban los fotogramas).
  await tv.locator('.tv-recon.with3d[data-recon="story"]').waitFor({ timeout: 40_000 });
  await tv.locator('.tv-recon-3d[data-recon3d="on"] .recon[data-recon="ready"]').waitFor({ timeout: 20_000 });
  const d = await drawn(tv);
  assert(d && d.tris > 2000, `la habitación se pinta (${d?.tris} triángulos)`);
  assert(d.real, 'los maniquíes son los de movimientos reales (fase 48)');
  // Si la voz cuenta el golpe muy al final, la 3D dura algo más y el último párrafo la espera (TvFinale, `spare`).
  assert(d.dur - storySeconds(c) > -1.5 && d.dur - storySeconds(c) < 8, `la reconstrucción dura lo que la historia (${d.dur.toFixed(1)} s / ${storySeconds(c).toFixed(1)} s)`);
  // Las fichas del arma y el móvil van en la banda negra de arriba (no tapan la imagen). Se miden de una vez: con
  // cada párrafo la escena se vuelve a montar y una ficha medida suelta puede no estar ya.
  const files = await tv.evaluate(() => [...document.querySelectorAll('.tv-recon-file')].map((e) => e.getBoundingClientRect().toJSON()));
  assert(files.length === 2, `las dos fichas (${files.length})`);
  for (const fb of files) assert(fb.y >= 0 && fb.y + fb.height <= 96 + 1, `la ficha va en la banda de arriba (${JSON.stringify(fb)})`);
  // El subtítulo también se vuelve a montar con cada párrafo: se busca y se mide a la vez.
  const sub = await (await tv.waitForFunction(() => document.querySelector('.tv-op-sub')?.getBoundingClientRect().toJSON(), null, { timeout: 5000 })).jsonValue();
  assert(sub && sub.y + sub.height <= 1080 - 96 + 1 && sub.y > 540, `el subtítulo va abajo, por encima de la banda (${JSON.stringify(sub)})`);
  await tv.waitForTimeout(2500);
  await shot(tv, 'tele-historia-1');
  // La flecha pasa al subtítulo siguiente y la reconstrucción se pone al día con él.
  const before = await tv.evaluate(() => window.__recon.player.s.duration);
  await tv.keyboard.press('ArrowRight');
  await tv.waitForTimeout(400);
  assert((await tv.evaluate(() => window.__recon?.player.s.duration)) === before, 'la misma reconstrucción sigue (no se vuelve a montar)');
  // Hasta que cae la primera prueba, con su número arriba a la izquierda (sin chocar con el subtítulo).
  const drop = tv.locator('.tv-recon-3d .recon-drop');
  for (let k = 0; k < 8 && !(await drop.count()); k++) {
    await tv.keyboard.press('ArrowRight');
    await tv.waitForTimeout(700);
    if ((await tv.locator('.tv-recon[data-recon="lineup"]').count()) > 0) break;
  }
  if (await drop.count()) {
    // Todo medido a la vez: el rótulo se va a los pocos segundos y el subtítulo cambia entretanto.
    const box = await tv.evaluate(() => {
      const d = document.querySelector('.tv-recon-3d .recon-drop')?.getBoundingClientRect();
      const sub = document.querySelector('.tv-op-sub')?.getBoundingClientRect();
      if (!d || !sub) return null;
      const hit = [...document.querySelectorAll('.tv-recon-file')].map((f) => f.getBoundingClientRect()).filter((f) => d.right > f.left && f.right > d.left && d.bottom > f.top && f.bottom > d.top).length;
      return { over: d.bottom >= sub.top, hit };
    });
    assert(!box?.over, 'el número de la prueba no tapa el subtítulo');
    const hit = box?.hit ?? 0;
    assert(hit === 0, 'el número de la prueba no choca con las fichas');
    await tv.waitForTimeout(800);
    await shot(tv, 'tele-historia-prueba');
  }
  // 4. La rueda de reconocimiento: la reconstrucción ya no está (y se libera).
  for (let k = 0; k < 12 && !(await tv.locator('.tv-recon[data-recon="lineup"]').count()); k++) {
    await tv.keyboard.press('ArrowRight');
    await tv.waitForTimeout(300);
  }
  await tv.locator('.tv-recon[data-recon="lineup"]').waitFor({ timeout: 5000 });
  assert((await tv.locator('.tv-recon-3d').count()) === 0, 'en la rueda, sin 3D');
  await tv.waitForFunction(() => !window.__recon, null, { timeout: 5000 });

  // 5. En el móvil: la tarjeta, sin cargar nada hasta tocarla.
  const card = ana.locator('.result .recon-card');
  await card.waitFor({ timeout: 10_000 });
  assert((await card.getAttribute('data-recon-card')) === 'poster', 'primero, el cartel');
  assert(!(await ana.evaluate(() => !!window.__recon)), 'sin tocarla, no se carga el 3D');
  await card.scrollIntoViewIfNeeded();
  await shot(ana, 'movil-cartel', card);
  await card.locator('[data-act="recon-play"]').click();
  await card.locator('.recon[data-recon="ready"]').waitFor({ timeout: 20_000 });
  await ana.waitForTimeout(3000);
  const m = await drawn(ana);
  assert(m && m.tris > 2000, `en el móvil se pinta (${m?.tris})`);
  await shot(ana, 'movil-reconstruccion', card);
  // Al final, «Otra vez» la vuelve a empezar.
  await ana.evaluate(() => window.__recon.seek(window.__recon.script.duration));
  await card.locator('[data-act="recon-again"]').waitFor({ timeout: 5000 });
  await card.locator('[data-act="recon-again"]').click();
  await card.locator('.recon[data-recon="ready"]').waitFor({ timeout: 20_000 });
  assert((await card.locator('[data-act="recon-again"]').count()) === 0, 'vuelve a empezar');

  // 6. En la ficha del caso, el archivo también la trae.
  await ana.goto(`${BASE}/?open=${CASE}`);
  await ana.locator('.case-sheet').waitFor();
  const arch = ana.locator('details[data-case-report]');
  await arch.waitFor();
  await arch.locator(':scope > summary').click();
  await arch.locator('.recon-card[data-recon-card="poster"]').waitFor();

  assert(!errors.length, `sin errores en las páginas: ${errors.join(' | ')}`);
  console.log(`OK: reconstrucción de «${c.title}» — en la tele detrás de los subtítulos (${d.tris} triángulos, ${d.dur.toFixed(1)} s), fuera en la rueda; en el móvil, cartel → reproducción → otra vez; en el archivo.`);
} finally {
  await browser.close();
  await vite.close();
}
