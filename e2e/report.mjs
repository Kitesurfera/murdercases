// Fase 42: informe final de la partida. Tres jugadores resuelven «El último brindis» por la API; por el camino
// atan un hilo del señuelo a un inocente, fallan un código, piden una pista y acusan al inocente antes de dar con
// el culpable. Comprueba en la tele la repetición (el tablón se llena), «dónde os equivocasteis» (la prueba que lo
// dejaba libre y el señuelo) y un premio para cada uno; en el móvil, el informe; y en la ficha del caso, el archivo.
// Uso: arranca `npm run dev` y luego `npm run e2e:report` (SHOTS=1 guarda capturas en e2e/shots/report/).
// Con SHOTS, la partida (que el robot juega en segundos) se estira en lo que ven la tele y el móvil para que
// parezca una de unos 38 minutos; las comprobaciones no dependen de eso.
import { mkdirSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { createServer } from 'vite';

const { chromium } = createRequire(import.meta.url)('playwright');
const BASE = process.env.BASE_URL ?? 'http://127.0.0.1:5173';
const SHOTS = process.env.SHOTS ? 'e2e/shots/report/' : null;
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

const CASE = 'ultimo-brindis';
const vite = await createServer({ server: { middlewareMode: true, hmr: false }, appType: 'custom', logLevel: 'silent' });
const { buildCase } = await vite.ssrLoadModule('/src/game/catalog.ts');
const { taskStatus, discoveredClues } = await vite.ssrLoadModule('/src/game/engine.ts');
const { buildReport, reportData } = await vite.ssrLoadModule('/src/game/report.ts');
const c = buildCase({ id: CASE }, 'es');
const data = reportData(c);
const culprit = c.suspects.find((x) => x.id === c.solution.suspectId);
// El señuelo: una prueba que apunta a un inocente; a ese inocente lo acusarán por error.
const [decoy, innocentId] = Object.entries(data.decoys ?? {})[0];
const innocent = c.suspects.find((x) => x.id === innocentId);
assert(decoy && innocent, 'el caso tiene un señuelo contra un inocente');

const A = `rep-${Date.now().toString(36)}`;
const B = `${A}-b`;
const C = `${A}-c`;
const ROLES = { [A]: ['inspector', 'forensic'], [B]: ['interrogator', 'csi'], [C]: ['analyst', 'archivist'] };
const owner = (role) => Object.keys(ROLES).find((p) => ROLES[p].includes(role));
const answerOf = (t) => (t.kind === 'search' ? t.scene.items.map((i) => i.id) : t.kind === 'read' ? undefined : t.answer);

const browser = await chromium.launch();
const errors = [];
// Con SHOTS: lo que llega a la tele y al móvil de una partida terminada, estirado hasta unos 38 minutos.
async function stretch(ctx) {
  if (!SHOTS) return;
  // Tanto las consultas como las respuestas a las acciones (el móvil manda señales de vida que traen la sala).
  await ctx.route((url) => url.pathname === '/api/game' && !url.search.includes('clip='), async (route) => {
    const res = await route.fetch();
    let j;
    try {
      j = await res.json();
    } catch {
      return route.fulfill({ response: res });
    }
    const s = j?.state;
    if (s?.phase === 'ended' && s.startedAt && s.endedAt) {
      const k = (38 * 60_000) / Math.max(1, s.endedAt - s.startedAt);
      const T = (at) => Math.round(s.endedAt - (s.endedAt - at) * k);
      for (const v of Object.values(s.solved)) v.at = T(v.at);
      for (const e of s.log) e.at = T(e.at);
      for (const a of s.accusations) a.at = T(a.at);
      s.startedAt = T(s.startedAt);
      if (s.result) s.result.timeMs = s.endedAt - s.startedAt;
    }
    return route.fulfill({ response: res, json: j });
  });
}
async function phone(id, name) {
  // Sin service worker: así lo que pide el móvil pasa por `stretch` (el del modo sin conexión lo saltaría).
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: SHOTS ? 2 : 1, locale: 'es-ES', serviceWorkers: 'block' });
  await ctx.addInitScript(
    ([id, name]) => {
      localStorage.setItem('murdercase:session', '{"guest":true}');
      if (!localStorage.getItem('murdercase:v1'))
        localStorage.setItem('murdercase:v1', JSON.stringify({ profile: { guide: 'off', playerId: id, name, lang: 'es', vibrate: false, sound: false }, badges: [], assigned: [] }));
    },
    [id, name],
  );
  await stretch(ctx);
  const p = await ctx.newPage();
  p.on('pageerror', (e) => errors.push(`${name}: ${e.message}`));
  return p;
}
const shot = async (p, name, el) => SHOTS && (await (el ?? p).screenshot({ path: `${SHOTS}${name}.png` }));
/** Que nada de la escena se salga del escenario de la tele. */
const fits = (tv, sel) =>
  tv.evaluate((sel) => {
    const stage = document.querySelector('.tv-stage').getBoundingClientRect();
    return [...document.querySelectorAll(`${sel} *`)]
      .filter((el) => {
        const r = el.getBoundingClientRect();
        return r.width && (r.right > stage.right + 1 || r.bottom > stage.bottom + 1);
      })
      .map((el) => el.className || el.tagName)
      .slice(0, 5);
  }, sel);

try {
  const code = (await post({ playerId: A, action: { type: 'create', caseRef: { id: CASE }, name: 'Ana' } })).state.code;
  await post({ code, playerId: B, action: { type: 'join', name: 'Bea' } });
  await post({ code, playerId: C, action: { type: 'join', name: 'Carlos' } });
  for (const [p, roles] of Object.entries(ROLES)) for (const role of roles) await post({ code, playerId: p, action: { type: 'role', role, take: true } });

  const ana = await phone(A, 'Ana');
  await ana.goto(`${BASE}/room/${code}`);
  const tvCtx = await browser.newContext({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1, locale: 'es-ES', serviceWorkers: 'block' });
  await tvCtx.addInitScript(() => {
    localStorage.setItem('mc:tv:paged', '0');
    localStorage.setItem('mc:tv:opening', '0');
  });
  await stretch(tvCtx);
  const tv = await tvCtx.newPage();
  tv.on('pageerror', (e) => errors.push(`tele: ${e.message}`));
  await tv.goto(`${BASE}/tv/${code}`);
  await tv.locator('.tv-lobby').waitFor();

  // 1. La partida, por la API: Bea falla un código, Carlos pide una pista, Ana ata el señuelo al inocente
  //    y lo acusa a mitad de partida; luego resuelven el resto y Ana acusa al culpable.
  let s = (await post({ code, playerId: A, action: { type: 'start' } })).state;
  const open = () => c.tasks.filter((t) => taskStatus(c, s, t) === 'open');
  const slip = open().find((t) => (t.kind === 'code' || t.kind === 'choice') && owner(t.role) === B) ?? open().find((t) => t.kind === 'code' || t.kind === 'choice');
  if (slip) s = (await post({ code, playerId: owner(slip.role), action: { type: 'solve', taskId: slip.id, answer: 'zzz-mal' } })).state;
  const helped = open().find((t) => owner(t.role) === C);
  if (helped) s = (await post({ code, playerId: C, action: { type: 'hint', taskId: helped.id } })).state;
  let accusedWrong = false;
  for (let guard = 0; guard < 80; guard++) {
    const t = open()[0];
    if (!t) break;
    const r = await post({ code, playerId: owner(t.role), action: { type: 'solve', taskId: t.id, answer: answerOf(t) } });
    assert(r.correct, `${t.id} (${t.kind}) se resuelve por la API`);
    s = r.state;
    const found = discoveredClues(c, s);
    if (!accusedWrong && found.some((d) => d.clue.id === decoy) && Object.keys(s.solved).length >= c.tasks.length / 2) {
      s = (await post({ code, playerId: A, action: { type: 'pin', clueId: decoy, suspectId: innocent.id } })).state;
      s = (await post({ code, playerId: A, action: { type: 'accuse', suspectId: innocent.id, methodId: c.solution.methodId, motiveId: c.solution.motiveId } })).state;
      assert(s.phase === 'playing' && s.accusations.length === 1 && !s.accusations[0].correct, 'la acusación al inocente falla y la partida sigue');
      accusedWrong = true;
    }
  }
  assert(accusedWrong, 'el equipo acusó al inocente por el señuelo');
  s = (await post({ code, playerId: A, action: { type: 'accuse', suspectId: culprit.id, methodId: c.solution.methodId, motiveId: c.solution.motiveId } })).state;
  assert(s.phase === 'ended' && s.result.solved, 'el culpable, a la segunda');
  const final = await get(code, A);
  const rep = buildReport(c, final);
  assert(rep.wrong.length === 1 && rep.wrong[0].suspect === innocent.id && rep.wrong[0].fooledBy.includes(decoy), 'el informe sabe dónde se equivocaron y por qué');
  assert(rep.awards.length === 3 && new Set(rep.awards.map((a) => a.id)).size === 3, 'un premio distinto para cada uno');

  // 2. En la tele: reconstrucción, y después el informe.
  await tv.locator('.tv-recon').waitFor({ timeout: 8000 });
  await tv.locator('[data-act="skip-finale"]').click();
  const report = tv.locator('.tv-report[data-tv-report="replay"]');
  await report.waitFor({ timeout: 4000 });
  assert((await tv.locator('.tv-report .tv-note').count()) === 0, 'la repetición empieza con el tablón vacío');
  await tv.locator('.tv-rp-now[data-beat="solve"]').waitFor({ timeout: 6000 });
  // Se sigue la repetición: la pista decisiva, la acusación al inocente con su sello y, al final, el culpable.
  const seen = {};
  for (const end = Date.now() + 90_000; !seen.ok && Date.now() < end; ) {
    const now = tv.locator('.tv-rp-now');
    const cls = (await now.getAttribute('class', { timeout: 1000 }).catch(() => '')) ?? '';
    const notes = await tv.locator('.tv-report .tv-note').count();
    if (/\bkey\b/.test(cls) && seen.key === undefined) {
      seen.key = notes;
      assert((await tv.locator('.tv-rp-key p').textContent()).length > 0, 'la pista decisiva, en grande');
      await tv.waitForTimeout(900);
      await shot(tv, 'tele-repeticion-pista-decisiva');
      assert(!(await fits(tv, '.tv-report')).length, `la repetición cabe en la tele: ${await fits(tv, '.tv-report')}`);
    } else if (/\bko\b/.test(cls) && seen.ko === undefined) {
      seen.ko = notes;
      assert((await now.textContent()).includes(innocent.name), 'la repetición enseña a quién acusaron');
      await tv.waitForTimeout(1200);
      await shot(tv, 'tele-repeticion-acusacion');
    } else if (/\bok\b/.test(cls)) {
      seen.ok = notes;
      await tv.waitForTimeout(1300);
      await shot(tv, 'tele-repeticion-culpable');
    }
    await tv.waitForTimeout(150);
  }
  assert(seen.key > 0 && seen.ko > 0 && seen.ok >= Math.max(seen.key, seen.ko), `el tablón se va llenando (${JSON.stringify(seen)})`);
  const midNotes = Math.min(seen.key, seen.ko);
  await tv.locator('.tv-report[data-tv-report="wrong"]').waitFor({ timeout: 12_000 });

  // 3. «Dónde os equivocasteis»: el inocente, lo que lo dejaba libre y el señuelo.
  const wrong = tv.locator(`.tv-rp-wrong[data-wrong="${innocent.id}"][data-how="accused"]`);
  await wrong.waitFor();
  assert((await wrong.locator('h2').textContent()).includes(innocent.name), 'la escena nombra al inocente');
  assert((await wrong.locator(`.tv-rp-card.decoy[data-clue="${decoy}"]`).count()) === 1, 'el señuelo que los despistó');
  assert((await wrong.locator('.tv-rp-card.ok, .tv-rp-card.miss').count()) >= 1, 'la prueba que lo dejaba libre');
  if (SHOTS) {
    await tv.waitForTimeout(2200 + 900 * (await wrong.locator('.tv-rp-card').count()) + 1200);
    await shot(tv, 'tele-donde-os-equivocasteis');
  }
  assert(!(await fits(tv, '.tv-report')).length, `la escena del error cabe en la tele: ${await fits(tv, '.tv-report')}`);
  await tv.keyboard.press('ArrowRight');

  // 4. Un premio para cada uno.
  await tv.locator('.tv-report[data-tv-report="awards"]').waitFor({ timeout: 4000 });
  assert((await tv.locator('.tv-rp-award').count()) === 3, 'tres premios en la tele');
  for (const a of rep.awards) assert((await tv.locator(`.tv-rp-award[data-award="${a.id}"]`).count()) === 1, `premio ${a.id} en la tele`);
  if (SHOTS) {
    await tv.waitForTimeout(1300 + 3 * 1300 + 900);
    await shot(tv, 'tele-premios');
  }
  assert(!(await fits(tv, '.tv-report')).length, `los premios caben en la tele: ${await fits(tv, '.tv-report')}`);
  await tv.keyboard.press('ArrowRight');

  // 5. Las puntuaciones, con el premio de cada uno; desde ahí se vuelve a ver el informe.
  await tv.locator('.tv-scores[data-scores="win"]').waitFor({ timeout: 4000 });
  assert((await tv.locator('.tv-fs-award').count()) === 3, 'el premio de cada jugador en las puntuaciones');
  assert(!(await fits(tv, '.tv-scores')).length, `las puntuaciones caben en la tele: ${await fits(tv, '.tv-scores')}`);
  await tv.locator('.tv-fs-poster[data-poster="ready"] img').waitFor({ timeout: 15000 });
  const gap = await tv.evaluate(() => {
    const above = [...document.querySelectorAll('.tv-fs-team > :not(.tv-fs-poster)')].reduce((m, el) => Math.max(m, el.getBoundingClientRect().bottom), 0);
    return document.querySelector('.tv-fs-poster img').getBoundingClientRect().top - above;
  });
  assert(gap >= -2, `el cartel no tapa la lista del equipo (${Math.round(gap)} px)`);
  await shot(tv, 'tele-puntuaciones');
  await tv.locator('[data-act="replay-report"]').click();
  await tv.locator('.tv-report[data-tv-report="replay"]').waitFor();
  await tv.keyboard.press('Escape');
  await tv.locator('.tv-scores').waitFor();
  // Volver a ver la reconstrucción devuelve a las puntuaciones, sin repetir el informe.
  await tv.locator('[data-act="replay-finale"]').click();
  await tv.locator('.tv-recon').waitFor();
  await tv.locator('[data-act="skip-finale"]').click();
  await tv.locator('.tv-scores').waitFor();

  // 6. En el móvil: el informe en el resultado.
  await ana.locator('.result .report[data-report="solved"]').waitFor({ timeout: 10_000 });
  const pr = ana.locator('.result .report');
  assert((await pr.locator('.rp-award').count()) === 3, 'tres premios en el móvil');
  assert((await pr.locator(`.rp-wrong[data-wrong="${innocent.id}"] .rp-note.decoy[data-clue="${decoy}"]`).count()) === 1, 'el móvil explica el señuelo');
  assert((await pr.locator('.rp-note.key').count()) >= 1, 'las pruebas que lo destaparon');
  await pr.locator('.rp-steps > summary').click();
  assert((await pr.locator('.rp-beat').count()) === rep.beats.length, `los ${rep.beats.length} pasos de la investigación`);
  assert((await pr.locator('.rp-beat.k-accuse.ko').count()) === 1 && (await pr.locator('.rp-beat.k-mistake').count()) === (slip ? 1 : 0), 'el paso en falso y el error, en los pasos');
  if (SHOTS) {
    await pr.scrollIntoViewIfNeeded();
    await ana.waitForTimeout(600);
    await shot(ana, 'movil-informe', pr);
  }

  // 7. En la ficha del caso: el informe de la última partida, guardado en el móvil.
  // (Resuelto, el caso ya está en el cajón del archivo; la ficha se abre directamente.)
  await ana.goto(`${BASE}/?open=${CASE}`);
  await ana.locator('.case-sheet').waitFor();
  const arch = ana.locator('details[data-case-report]');
  await arch.waitFor();
  await arch.locator(':scope > summary').click();
  await arch.locator('.report[data-report="solved"] .rp-award').first().waitFor();
  assert((await arch.locator('.rp-award').count()) === 3, 'el archivo guarda los premios');
  assert((await arch.locator(`.rp-wrong[data-wrong="${innocent.id}"]`).count()) === 1, 'el archivo guarda dónde os equivocasteis');
  if (SHOTS) {
    await ana.waitForTimeout(900);
    await shot(ana, 'movil-archivo');
  }

  // iPad de pie: la escena del error y los premios también caben.
  if (SHOTS) {
    const ipadCtx = await browser.newContext({ viewport: { width: 820, height: 1180 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'es-ES', serviceWorkers: 'block' });
    await stretch(ipadCtx);
    const ipad = await ipadCtx.newPage();
    ipad.on('pageerror', (e) => errors.push(`ipad: ${e.message}`));
    await ipad.goto(`${BASE}/tv/${code}`);
    await ipad.locator('[data-act="skip-finale"]').click();
    await ipad.locator('.tv-rp-now.key').waitFor({ timeout: 60_000 });
    await ipad.waitForTimeout(900);
    await shot(ipad, 'ipad-repeticion');
    await ipad.keyboard.press('ArrowRight');
    await ipad.locator('.tv-report[data-tv-report="wrong"]').waitFor();
    await ipad.waitForTimeout(2200 + 900 * (await ipad.locator('.tv-rp-card').count()) + 1200);
    await shot(ipad, 'ipad-error');
    await ipadCtx.close();
  }

  assert(!errors.length, `sin errores en las páginas: ${errors.join(' | ')}`);
  console.log(
    `OK: informe de «${c.title}» — repetición en la tele (tablón vacío → ${midNotes}+ notas, pista decisiva, acusación al inocente con su sello), «dónde os equivocasteis» (${innocent.name}, ${rep.wrong[0].cleared.length} a su favor, señuelo ${decoy}), ${rep.awards.map((a) => a.id).join('/')} en la tele, puntuaciones y móvil; ${rep.beats.length} pasos; archivo en la ficha del caso.`,
  );
  if (SHOTS) writeFileSync(`${SHOTS}ok.txt`, 'ok');
} finally {
  await browser.close();
  await vite.close();
}
