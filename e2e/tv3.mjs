// Tele 3: apertura de película al empezar, votación secreta antes de acusar (los votos ajenos no se ven
// hasta abrir los sobres), reconstrucción final con el sello «CULPABLE», puntuaciones en la tele y el
// cartel del caso para guardar desde el móvil.
// Uso: arranca `npm run dev` y luego `npm run e2e:tv3` (SHOTS=1 guarda capturas en e2e/shots/tv3/).
import { mkdirSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { createServer } from 'vite';

const { chromium } = createRequire(import.meta.url)('playwright');
const BASE = process.env.BASE_URL ?? 'http://127.0.0.1:5173';
const SHOTS = process.env.SHOTS ? 'e2e/shots/tv3/' : null;
if (SHOTS) mkdirSync(SHOTS, { recursive: true });
const post = async (body) => {
  const r = await (await fetch(`${BASE}/api/game`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })).json();
  if (r.error) throw new Error(`${body.action.type}: ${r.error}`);
  return r;
};
const get = async (code, p) => (await (await fetch(`${BASE}/api/game?code=${code}${p ? `&p=${p}` : ''}`)).json()).state;
function assert(c, m) {
  if (!c) throw new Error(`ASSERT: ${m}`);
}

const vite = await createServer({ server: { middlewareMode: true, hmr: false }, appType: 'custom', logLevel: 'silent' });
const { buildCase } = await vite.ssrLoadModule('/src/game/catalog.ts');
const CASE = 'europa-2';
const c = buildCase({ id: CASE }, 'es');
await vite.close();
const culprit = c.suspects.find((x) => x.id === c.solution.suspectId);
const innocent = c.suspects.find((x) => x.id !== culprit.id);

const A = `tv3-${Date.now().toString(36)}`;
const B = `${A}-b`;

const browser = await chromium.launch();
const errors = [];
async function phone(id, name) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: SHOTS ? 2 : 1, locale: 'es-ES', acceptDownloads: true });
  await ctx.addInitScript(
    ([id, name]) => {
      localStorage.setItem('murdercase:session', '{"guest":true}');
      if (!localStorage.getItem('murdercase:v1'))
        localStorage.setItem('murdercase:v1', JSON.stringify({ profile: { guide: 'off', playerId: id, name, lang: 'es', vibrate: false, sound: false }, badges: [], assigned: [] }));
    },
    [id, name],
  );
  const p = await ctx.newPage();
  p.on('pageerror', (e) => errors.push(`${name}: ${e.message}`));
  return p;
}
const shot = async (p, name) => SHOTS && (await p.screenshot({ path: `${SHOTS}${name}.png` }));
const tab = (p, name) => p.locator('.tabbar button', { hasText: name }).click();

try {
  const code = (await post({ playerId: A, action: { type: 'create', caseRef: { id: CASE }, name: 'Ana' } })).state.code;
  await post({ code, playerId: B, action: { type: 'join', name: 'Bea' } });
  await post({ code, playerId: B, action: { type: 'role', role: 'interrogator', take: true } });
  for (const r of ['inspector', 'forensic', 'csi', 'analyst', 'archivist']) await post({ code, playerId: A, action: { type: 'role', role: r, take: true } });

  // 1. La tele espera en la sala; la apertura se puede quitar y volver a poner.
  const tvCtx = await browser.newContext({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1, locale: 'es-ES' });
  await tvCtx.addInitScript(() => localStorage.setItem('mc:tv:paged', '0')); // Hace de tele: el tablón en una sola página (en un ordenador saldría por páginas).
  const tv = await tvCtx.newPage();
  tv.on('pageerror', (e) => errors.push(`tele: ${e.message}`));
  await tv.goto(`${BASE}/tv/${code}`);
  await tv.locator('.tv-lobby').waitFor();
  const toggle = tv.locator('[data-act="tv-opening"]');
  assert((await toggle.getAttribute('aria-pressed')) === 'true', 'la apertura viene activada');
  await toggle.click();
  assert((await toggle.getAttribute('aria-pressed')) === 'false', 'la apertura se puede quitar');
  await toggle.click();
  assert((await tv.evaluate(() => localStorage.getItem('mc:tv:opening'))) === '1', 'la tele recuerda la apertura');
  await shot(tv, 'sala-espera');

  // 2. Empieza la partida: la tele presenta el caso como una película.
  await post({ code, playerId: A, action: { type: 'start' } });
  await tv.locator('.tv-opening').waitFor({ timeout: 6000 });
  await tv.locator('.tv-opening[data-opening="title"] h1').waitFor({ timeout: 8000 });
  assert((await tv.locator('.tv-opening h1').textContent()) === c.title, 'título del caso en grande');
  await shot(tv, 'apertura-titulo');
  await tv.locator('.tv-opening[data-opening="intro"] .tv-op-sub').waitFor({ timeout: 9000 });
  assert((await tv.locator('.tv-op-sub').textContent()) === c.intro[0], 'el parte, como subtítulos');
  await shot(tv, 'apertura-parte');
  // La flecha del mando pasa de escena: hasta la víctima y los sospechosos.
  for (let i = 0; i < c.intro.length; i++) await tv.keyboard.press('ArrowRight');
  await tv.locator('.tv-opening[data-opening="victim"]').waitFor({ timeout: 4000 });
  assert((await tv.locator('.tv-op-victim h2').textContent()) === c.victim.name, 'la víctima');
  await shot(tv, 'apertura-victima');
  await tv.keyboard.press('ArrowRight');
  await tv.locator('.tv-opening[data-opening="suspects"]').waitFor({ timeout: 4000 });
  assert((await tv.locator('.tv-op-suspects li').count()) === c.suspects.length, 'todos los sospechosos');
  if (SHOTS) {
    await tv.waitForTimeout(800 + 1100 * c.suspects.length);
    await shot(tv, 'apertura-sospechosos');
  }
  await tv.keyboard.press('ArrowRight');
  await tv.locator('.tv-opening[data-opening="team"]').waitFor({ timeout: 4000 });
  assert((await tv.locator('.tv-op-team li').count()) === 2, 'el equipo');
  if (SHOTS) {
    await tv.waitForTimeout(1500);
    await shot(tv, 'apertura-equipo');
  }
  await tv.locator('[data-act="skip-opening"]').click();
  await tv.locator('.tv-opening').waitFor({ state: 'detached' });
  await tv.locator('.tv-cork').waitFor();
  // Recargar la tele no repite la apertura.
  await tv.reload();
  await tv.locator('.tv-cork').waitFor();
  await tv.waitForTimeout(1500);
  assert(!(await tv.locator('.tv-opening').count()), 'la apertura sale una vez por partida');

  // 3. Votación secreta: Ana la abre desde Acusar; la tele y los dos móviles la ven.
  const ana = await phone(A, 'Ana');
  const bea = await phone(B, 'Bea');
  for (const p of [ana, bea]) {
    await p.goto(`${BASE}/room/${code}`);
    await p.locator('.play-head').waitFor();
    await p.locator('[data-act="briefing-ok"]').click({ timeout: 4000 }).catch(() => {});
  }
  await tab(ana, 'Acusar');
  await ana.locator('[data-vote-panel="none"]').waitFor();
  await shot(ana, 'movil-acusar');
  await ana.locator('[data-act="vote-open"]').click();
  await ana.locator('.vote-banner[data-vote="open"]').waitFor();
  await bea.locator('.vote-banner[data-vote="open"]').waitFor({ timeout: 6000 });
  await tv.locator('.tv-vote[data-tv-vote="open"]').waitFor({ timeout: 6000 });
  assert((await tv.locator('.tv-vote-count').textContent()) === '0/2', 'nadie ha votado aún');

  // Bea vota a un inocente y luego cambia de idea; Ana no puede ver a quién.
  await bea.locator('[data-act="vote"]').click();
  await bea.locator(`[data-ballot="${innocent.id}"]`).click();
  await bea.locator(`[data-mine="${innocent.id}"]`).waitFor();
  await shot(bea, 'movil-votar');
  await tv.locator('.tv-vote-envelopes li.sealed').waitFor({ timeout: 6000 });
  assert((await tv.locator('.tv-vote-count').textContent()) === '1/2', 'un sobre sellado');
  await shot(tv, 'votacion-abierta');
  const seenByAna = await get(code, A);
  assert(seenByAna.vote.ballots[B] === '', 'el voto de Bea es secreto para Ana');
  assert((await get(code, B)).vote.ballots[B] === innocent.id, 'Bea ve su propio voto');
  await bea.locator(`[data-ballot="${culprit.id}"]`).click();
  await bea.locator(`[data-mine="${culprit.id}"]`).waitFor();
  await bea.locator('.sheet .icon-btn').click();

  // Ana vota: con todos los votos, se abren los sobres solos.
  await ana.locator('[data-act="vote"]').click();
  await ana.locator(`[data-ballot="${culprit.id}"]`).click();
  await ana.locator('.vote-banner[data-vote="revealed"]').waitFor({ timeout: 6000 });
  await tv.locator('.tv-vote[data-tv-vote="revealed"]').waitFor({ timeout: 6000 });
  await tv.locator(`.tv-vote-col.lead[data-suspect="${culprit.id}"][data-votes="2"]`).waitFor();
  await tv.locator('.tv-vote-result').waitFor();
  await tv.waitForTimeout(2600);
  assert((await tv.locator('.tv-vote-result').textContent()).includes(culprit.name), 'la tele dice a quién señala el equipo');
  await shot(tv, 'votacion-revelada');
  const after = await get(code, B);
  assert(after.vote.ballots[A] === culprit.id && after.vote.ballots[B] === culprit.id, 'revelada, todos ven todos los votos');
  // En el móvil: el recuento y «Usar en la acusación».
  await ana.locator('.sheet[open], .sheet').first().waitFor();
  await ana.locator('[data-tally] li.lead[data-votes="2"]').waitFor();
  await shot(ana, 'movil-recuento');
  await ana.locator('.sheet .icon-btn').click();
  await ana.locator('[data-act="vote-use"]').click();
  await ana.locator('.pick-suspects .suspect.picked', { hasText: culprit.name }).waitFor();

  // iPad de pie con la votación en la tele.
  if (SHOTS) {
    const ipadCtx = await browser.newContext({ viewport: { width: 820, height: 1180 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'es-ES' });
    const ipad = await ipadCtx.newPage();
    await ipad.goto(`${BASE}/tv/${code}`);
    await ipad.locator('.tv-vote[data-tv-vote="revealed"]').waitFor();
    await ipad.waitForTimeout(3500);
    await shot(ipad, 'ipad-votacion');
    await ipadCtx.close();
  }

  // 3b. Votación en equipo (Ajustes): sin sobres, los votos se ven en directo en los móviles y en la tele.
  await ana.locator('[data-act="vote-result"]').click();
  await ana.locator('.vote-body [data-act="vote-close"]').click();
  await tv.locator('.tv-vote').waitFor({ state: 'detached', timeout: 6000 });
  await ana.goto(`${BASE}/`);
  await tab(ana, 'Ajustes');
  await ana.locator('[data-setting="vote-mode"]').scrollIntoViewIfNeeded();
  assert((await ana.locator('[data-act="vote-mode-secret"]').getAttribute('aria-pressed')) === 'true', 'por defecto, secreta');
  await ana.locator('[data-act="vote-mode-team"]').click();
  await ana.locator('[data-act="vote-mode-team"][aria-pressed="true"]').waitFor();
  await shot(ana, 'ajustes-votacion');
  await ana.goto(`${BASE}/room/${code}`);
  await ana.locator('.play-head').waitFor();
  await tab(ana, 'Acusar');
  await ana.locator('[data-vote-panel="none"][data-mode="team"]').waitFor();
  await ana.locator('[data-act="vote-open"]').click();
  await tv.locator('.tv-vote[data-tv-vote="open"][data-mode="team"]').waitFor({ timeout: 6000 });
  await bea.locator('.vote-banner[data-vote="open"][data-mode="team"]').waitFor({ timeout: 6000 });
  await bea.locator('[data-act="vote"]').click();
  await bea.locator(`[data-ballot="${innocent.id}"]`).click();
  // Sin sobres: Ana (y la tele) ven ya a quién ha votado Bea, antes de terminar.
  assert((await get(code, A)).vote.ballots[B] === innocent.id, 'en equipo, el voto de Bea se ve en directo');
  await tv.locator(`.tv-vote-col.lead[data-suspect="${innocent.id}"][data-votes="1"] .tv-vote-chip`, { hasText: 'Bea' }).waitFor({ timeout: 6000 });
  assert((await tv.locator('.tv-vote-count').textContent()) === '1/2', 'en equipo también cuenta quién falta');
  await bea.locator('.vote-body[data-mode="team"] [data-tally="live"] li.lead[data-votes="1"]').waitFor();
  await bea.locator('[data-waiting="1"]', { hasText: 'Ana' }).waitFor();
  await shot(bea, 'movil-votar-equipo');
  await tv.waitForTimeout(800);
  await shot(tv, 'votacion-equipo');
  // Bea termina antes de que vote Ana: «Dar el resultado ya».
  await bea.locator('[data-act="vote-reveal"]', { hasText: 'Dar el resultado ya' }).click();
  await tv.locator('.tv-vote[data-tv-vote="revealed"][data-mode="team"] .tv-vote-result', { hasText: innocent.name }).waitFor({ timeout: 6000 });
  const teamLog = (await get(code, A)).log.slice(-2);
  assert(teamLog[0].kind === 'vote' && teamLog[0].team && teamLog[1].kind === 'reveal' && teamLog[1].team, 'la radio sabe que fue en equipo');
  await bea.locator('.sheet .icon-btn').click();

  // 4. La acusación: la tele hace la reconstrucción y el sello cae sobre el culpable.
  await post({ code, playerId: A, action: { type: 'accuse', suspectId: c.solution.suspectId, methodId: c.solution.methodId, motiveId: c.solution.motiveId } });
  await tv.locator('.tv-recon[data-recon="title"]').waitFor({ timeout: 6000 });
  await shot(tv, 'reconstruccion-titulo');
  await tv.keyboard.press('ArrowRight');
  await tv.locator('.tv-recon[data-recon="story"] .tv-op-sub').waitFor();
  assert((await tv.locator('.tv-op-sub').textContent()) === c.solution.story[0], 'la historia, como subtítulos');
  await shot(tv, 'reconstruccion-historia');
  for (let i = 0; i < c.solution.story.length; i++) await tv.keyboard.press('ArrowRight');
  await tv.locator('.tv-recon[data-recon="lineup"]').waitFor({ timeout: 4000 });
  assert((await tv.locator('.tv-lineup-row li').count()) === c.suspects.length, 'rueda con todos los sospechosos');
  const stamp = tv.locator(`.tv-lineup-row li[data-guilty="yes"] .tv-guilty-stamp`);
  assert((await stamp.textContent()) === 'Culpable', 'el sello «CULPABLE» va sobre el culpable');
  assert(
    (await tv.locator('.tv-lineup-row li[data-guilty="yes"]').textContent()).includes(culprit.name),
    'el sello cae sobre quien fue',
  );
  await tv.waitForTimeout(1000 + 800 * c.suspects.length + 1600);
  await shot(tv, 'reconstruccion-culpable');
  await tv.locator('[data-act="skip-finale"]').click();
  // Después de la reconstrucción, el informe de la partida (fase 42; lo prueba a fondo e2e:report).
  await tv.locator('.tv-report').waitFor({ timeout: 4000 });
  await tv.locator('[data-act="skip-report"]').click();

  // 5. Las puntuaciones en el escenario de la tele, con el cartel.
  await tv.locator('.tv-scores[data-scores="win"]').waitFor();
  await tv.locator('.tv-fs-poster[data-poster="ready"] img').waitFor({ timeout: 15000 });
  const tvPoster = await tv.evaluate(() => {
    const img = document.querySelector('.tv-fs-poster img');
    return { w: img.naturalWidth, h: img.naturalHeight };
  });
  assert(tvPoster.w === 1080 && tvPoster.h === 1620, `cartel de 1080×1620 en la tele (${tvPoster.w}×${tvPoster.h})`);
  const out = await tv.evaluate(() => {
    const stage = document.querySelector('.tv-stage').getBoundingClientRect();
    return [...document.querySelectorAll('.tv-scores *')]
      .filter((el) => {
        const r = el.getBoundingClientRect();
        return r.width && (r.right > stage.right + 1 || r.bottom > stage.bottom + 1);
      })
      .map((el) => el.className || el.tagName)
      .slice(0, 5);
  });
  assert(!out.length, `las puntuaciones caben en la tele: ${out.join(', ')}`);
  await shot(tv, 'puntuaciones');
  // Se puede volver a ver la reconstrucción.
  await tv.locator('[data-act="replay-finale"]').click();
  await tv.locator('.tv-recon').waitFor();
  await tv.keyboard.press('Escape');
  await tv.locator('.tv-scores').waitFor();

  // 6. En el móvil: «Guardar el cartel».
  await ana.locator('.result').waitFor({ timeout: 8000 });
  await ana.locator('[data-act="poster"]').click();
  await ana.locator('[data-poster-img]').waitFor({ timeout: 15000 });
  const phonePoster = await ana.evaluate(() => {
    const img = document.querySelector('[data-poster-img]');
    return { w: img.naturalWidth, h: img.naturalHeight };
  });
  assert(phonePoster.w === 1080 && phonePoster.h === 1620, 'cartel de 1080×1620 en el móvil');
  const dl = ana.locator('[data-act="poster-download"]');
  assert((await dl.getAttribute('download')).endsWith(`${code}.png`), 'se descarga como PNG con el código de la sala');
  const [download] = await Promise.all([ana.waitForEvent('download'), dl.click()]);
  const path = SHOTS ? `${SHOTS}cartel.png` : null;
  if (path) await download.saveAs(path);
  await shot(ana, 'movil-cartel');

  // iPad de pie con las puntuaciones.
  if (SHOTS) {
    const ipadCtx = await browser.newContext({ viewport: { width: 820, height: 1180 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'es-ES' });
    const ipad = await ipadCtx.newPage();
    await ipad.goto(`${BASE}/tv/${code}`);
    // Otra pantalla: también empieza por la reconstrucción.
    await ipad.locator('[data-act="skip-finale"]').click();
    await ipad.locator('[data-act="skip-report"]').click();
    await ipad.locator('.tv-fs-poster[data-poster="ready"] img').waitFor({ timeout: 15000 });
    await shot(ipad, 'ipad-puntuaciones');
    await ipadCtx.close();
  }

  assert(!errors.length, `sin errores en las páginas: ${errors.join(' | ')}`);
  console.log(
    `OK: apertura (título, parte, víctima, ${c.suspects.length} sospechosos, equipo; se salta y no se repite), votación secreta (voto oculto hasta revelar, cambio de voto, sobres abiertos solos), votación en equipo desde Ajustes (votos en directo, resultado ya), reconstrucción con el sello sobre el culpable, puntuaciones en la tele y cartel de 1080×1620.`,
  );
  if (path) writeFileSync(`${SHOTS}ok.txt`, 'ok');
} finally {
  await browser.close();
}
