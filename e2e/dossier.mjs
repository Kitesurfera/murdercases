// Expediente del detective (fase 18): dos partidas de verdad (una resuelta, otra perdida) acaban en el expediente,
// con su experiencia, rango, récords, el caso pendiente con «Reintentar», el retrato elegido (que sobrevive a una
// recarga) y la ficha para compartir.
// Uso: arranca `npm run dev` y luego `npm run e2e:dossier`.
import { createRequire } from 'node:module';
import { createServer } from 'vite';

const { chromium } = createRequire(import.meta.url)('playwright');
const BASE = process.env.BASE_URL ?? 'http://127.0.0.1:5173';
const post = async (body) =>
  (await fetch(`${BASE}/api/game`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })).json();
function assert(c, m) {
  if (!c) throw new Error(`ASSERT: ${m}`);
}

const vite = await createServer({ server: { middlewareMode: true, hmr: false }, appType: 'custom', logLevel: 'silent' });
const { buildCase } = await vite.ssrLoadModule('/src/game/catalog.ts');
const { taskStatus } = await vite.ssrLoadModule('/src/game/engine.ts');
const { xpOf, rankOf, SPECIALTIES } = await vite.ssrLoadModule('/src/game/dossier.ts');
const { decodeAvatar } = await vite.ssrLoadModule('/src/game/avatar.ts');

const A = `dossier-${Date.now().toString(36)}`;
const B = `${A}-b`;

/** Juega un caso entero por la API; `win` decide si se acusa bien o se agotan las acusaciones. */
async function play(id, win) {
  const created = await post({ playerId: A, action: { type: 'create', caseRef: { id }, name: 'Ana' } });
  const code = created.state.code;
  await post({ code, playerId: B, action: { type: 'join', name: 'Bea' } });
  await post({ code, playerId: A, action: { type: 'role', role: 'inspector', take: true } });
  let s = (await post({ code, playerId: A, action: { type: 'start' } })).state;
  const c = buildCase({ id }, 'es');
  const owner = (role) => s.players.find((p) => p.roles.includes(role)).id;
  for (let guard = 0; Object.keys(s.solved).length < c.tasks.length && guard < 40; guard++) {
    for (const x of c.tasks) {
      if (taskStatus(c, s, x) !== 'open') continue;
      const answer = x.kind === 'search' ? x.scene.items.map((i) => i.id) : x.kind === 'read' ? undefined : x.answer;
      const r = await post({ code, playerId: owner(x.role), action: { type: 'solve', taskId: x.id, answer } });
      if (r.state) s = r.state;
    }
  }
  assert(Object.keys(s.solved).length === c.tasks.length, `${id}: todas las tareas resueltas por la API`);
  if (win) s = (await post({ code, playerId: A, action: { type: 'accuse', ...c.solution } })).state;
  else
    for (const x of c.suspects.filter((x) => x.id !== c.solution.suspectId)) {
      if (s.phase === 'ended') break;
      s = (await post({ code, playerId: A, action: { type: 'accuse', suspectId: x.id, methodId: c.solution.methodId, motiveId: c.solution.motiveId } })).state;
    }
  assert(s.phase === 'ended' && s.result.solved === win, `${id}: partida ${win ? 'resuelta' : 'perdida'}`);
  return code;
}

const won = await play('ascensor-7', true);
const lost = await play('ultimo-brindis', false);

const browser = await chromium.launch();
try {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 1, locale: 'es-ES' });
  await ctx.addInitScript((id) => {
    localStorage.setItem('murdercase:session', '{"guest":true}');
    if (!localStorage.getItem('murdercase:v1'))
      localStorage.setItem('murdercase:v1', JSON.stringify({ profile: { guide: 'off', playerId: id, name: 'Ana', lang: 'es', vibrate: false, sound: false }, badges: [], assigned: [] }));
  }, A);
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  const stored = () => page.evaluate(() => JSON.parse(localStorage.getItem('murdercase:v1')));

  // 1. Al ver el resultado de cada sala, la partida entra en el expediente (también la perdida)
  for (const code of [won, lost]) {
    await page.goto(`${BASE}/room/${code}`);
    await page.locator('.result').waitFor();
  }
  await page.waitForFunction(() => JSON.parse(localStorage.getItem('murdercase:v1')).records?.length === 2);
  const { records } = await stored();
  assert(records.filter((r) => r.solved).length === 1, 'un registro resuelto y otro perdido');
  const total = records.reduce((a, r) => a + xpOf(r), 0);
  const win = records.find((r) => r.solved);
  assert(win.caseRef.id === 'ascensor-7' && win.roles.includes('inspector') && win.score > 0, 'el registro resuelto lleva caso, rol y puntuación');
  assert(Object.values(win.tasks).reduce((a, n) => a + n, 0) > 0, 'el registro cuenta las tareas resueltas por tipo');

  // 2. Logros: rango y experiencia
  await page.goto(`${BASE}/?tab=achievements`);
  await page.locator('[data-dossier]').waitFor();
  assert(Number(await page.locator('[data-xp]').getAttribute('data-xp')) === total, `la experiencia es la suma de las partidas (${total})`);
  assert(Number(await page.locator('[data-rank]').getAttribute('data-rank')) === rankOf(total).index, 'el rango sale de la experiencia');

  // 3. Avatar (fase 51): mujer, de prensa, pelo pelirrojo y ojos verdes → sigue igual tras recargar
  await page.locator('[data-act="dossier"]').click();
  await page.locator('[data-dossier-sheet]').waitFor();
  const before = await page.locator('[data-look]').getAttribute('data-look');
  await page.locator('[data-act="avatar-edit"]').click();
  const pick = async (tab, trait, v) => {
    await page.locator(`[data-av-tab="${tab}"]`).click();
    await page.locator(`[data-trait="${trait}"] [data-v="${v}"]`).click();
    await page.locator(`[data-trait="${trait}"] [data-v="${v}"][aria-pressed="true"]`).waitFor();
  };
  await pick('face', 'body', 'f');
  await pick('clothes', 'wear', 'press');
  await pick('hair', 'hair', 'waves');
  await pick('hair', 'hairC', 'red');
  await pick('eyes', 'iris', 'green');
  const edited = await page.locator('[data-avatar]').getAttribute('data-avatar');
  await page.locator('[data-act="av-random"]').click();
  assert((await page.locator('[data-avatar]').getAttribute('data-avatar')) !== edited, 'al azar cambia el avatar');
  await page.locator('[data-act="av-undo"]').click();
  assert((await page.locator('[data-avatar]').getAttribute('data-avatar')) === edited, 'deshacer lo devuelve');
  await page.locator('[data-act="av-done"]').click();
  await page.locator('[data-dossier-sheet]').waitFor();
  const chosen = await page.locator('[data-look]').getAttribute('data-look');
  assert(chosen !== before && chosen === edited, `el avatar cambia (${before} → ${chosen})`);
  const a = decodeAvatar(chosen);
  assert(a.body === 'f' && a.wear === 'press' && a.hair === 'waves' && a.hairC === 'red' && a.iris === 'green', 'lleva lo que se ha elegido');
  assert((await stored()).profile.look?.av === chosen, 'el avatar se guarda en el perfil');
  await page.reload();
  await page.locator('[data-act="dossier"]').click();
  assert((await page.locator('[data-look]').getAttribute('data-look')) === chosen, 'el avatar sobrevive a la recarga');

  // 4. Hoja: récords, especialidades, roles, distinciones y el caso pendiente
  const sheet = page.locator('[data-dossier-sheet]');
  assert((await sheet.locator('[data-record="ascensor-7"]').count()) === 1, 'el récord del tutorial está en la lista');
  assert((await sheet.locator('[data-spec]').count()) === SPECIALTIES.length, 'todas las especialidades');
  assert(Number(await sheet.locator('[data-role-row="inspector"]').getAttribute('data-games')) === 2, 'dos partidas como inspector');
  assert((await sheet.locator('[data-missed="ultimo-brindis"]').count()) === 1, 'el caso perdido queda pendiente');
  assert((await sheet.locator('[data-missed="ascensor-7"]').count()) === 0, 'el resuelto no está pendiente');

  // 5. Ficha para compartir: imagen de 1080 × 1350
  await page.locator('[data-act="dossier-card"]').click();
  const img = page.locator('[data-card-img]');
  await img.waitFor({ timeout: 15000 });
  await page.waitForFunction(() => document.querySelector('[data-card-img]')?.naturalWidth > 0);
  const size = await img.evaluate((el) => [el.naturalWidth, el.naturalHeight]);
  assert(size[0] === 1080 && size[1] === 1350, `la ficha mide 1080 × 1350 (${size})`);
  assert((await page.locator('[data-act="card-download"]').getAttribute('download')).endsWith('.png'), 'la ficha se descarga como PNG');

  // 6. «Reintentar» abre la ficha del caso perdido, con el récord en el tutorial
  await sheet.locator('[data-missed="ultimo-brindis"] [data-act="retry"]').click();
  await page.locator('.case-sheet').first().waitFor();
  const lostTitle = buildCase({ id: 'ultimo-brindis' }, 'es').title;
  assert((await page.getByRole('dialog').last().textContent()).includes(lostTitle), `«Reintentar» abre la ficha de «${lostTitle}»`);
  await page.goto(`${BASE}/?open=ascensor-7`);
  await page.locator('[data-case-best]').waitFor();
  assert((await page.locator('[data-case-best]').textContent()).includes('Tu récord'), 'la ficha del caso enseña tu mejor marca');

  assert(errors.length === 0, `sin errores de página: ${errors.join(' | ')}`);
  console.log('expediente OK:', { xp: total, rank: rankOf(total).index, look: chosen, card: size.join('×') });
} finally {
  await browser.close();
  await vite.close();
}
