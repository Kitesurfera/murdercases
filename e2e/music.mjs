// Música policiaca con piezas grabadas: la tele descarga y toca una pieza tranquila (en un capítulo de campaña,
// su tema), entre pieza y pieza hay silencio y no se repite; cuando el caso avanza la música se anima, la votación entra al momento con
// «Veredicto» (fundido cruzado), al cerrarla vuelve el silencio, y se puede quitar desde la tele. En un móvil,
// los efectos grabados: pista nueva, acusación equivocada y caso resuelto.
// Uso: arranca `npm run dev` y luego `npm run e2e:music`.
import { createRequire } from 'node:module';
import { createServer } from 'vite';

const { chromium } = createRequire(import.meta.url)('playwright');
const BASE = process.env.BASE_URL ?? 'http://127.0.0.1:5173';
const CASE = process.env.CASE ?? 'europa-1';
const post = async (body) => {
  const r = await (await fetch(`${BASE}/api/game`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })).json();
  if (r.error) throw new Error(`${body.action.type}: ${r.error}`);
  return r;
};
const get = async (code) => (await (await fetch(`${BASE}/api/game?code=${code}`)).json()).state;
function assert(c, m) {
  if (!c) throw new Error(`ASSERT: ${m}`);
}

const vite = await createServer({ server: { middlewareMode: true, hmr: false }, appType: 'custom', logLevel: 'silent' });
const { buildCase } = await vite.ssrLoadModule('/src/game/catalog.ts');
const { MUSIC_TRACKS } = await vite.ssrLoadModule('/src/lib/musicTracks.ts');
const { campaignOf } = await vite.ssrLoadModule('/src/game/campaign.ts');
const c = buildCase({ id: CASE }, 'es');
const campaign = campaignOf(CASE)?.id ?? null;
const ok = (id, mood) => MUSIC_TRACKS.some((t) => t.id === id && t.moods.includes(mood) && (!t.campaign || t.campaign === campaign));

const A = `music-${Date.now().toString(36)}`;
const B = `${A}-b`;
const code = (await post({ playerId: A, action: { type: 'create', caseRef: { id: CASE }, name: 'Ana' } })).state.code;
await post({ code, playerId: B, action: { type: 'join', name: 'Bea' } });
await post({ code, playerId: B, action: { type: 'role', role: 'interrogator', take: true } });
for (const r of ['inspector', 'forensic', 'csi', 'analyst', 'archivist']) await post({ code, playerId: A, action: { type: 'role', role: r, take: true } });
await post({ code, playerId: A, action: { type: 'start' } });

const browser = await chromium.launch();
const errors = [];
try {
  const ctx = await browser.newContext({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1, locale: 'es-ES' });
  await ctx.addInitScript(() => localStorage.setItem('mc:tv:paged', '0')); // Hace de tele: el tablón en una sola página (en un ordenador saldría por páginas).
  const tv = await ctx.newPage();
  tv.on('pageerror', (e) => errors.push(e.message));
  const fetched = [];
  tv.on('request', (r) => r.url().includes('/music/') && fetched.push(new URL(r.url()).pathname));
  const music = () => tv.evaluate(() => globalThis.__mcMusic());
  const until = (fn, arg, timeout = 15000) => tv.waitForFunction(fn, arg, { timeout });

  // 1. Al empezar: una pieza tranquila, descargada entera y sonando (el tiempo avanza) con su volumen.
  await tv.goto(`${BASE}/tv/${code}`);
  await tv.locator('.tv-cork').waitFor();
  await until(() => globalThis.__mcMusic?.().state === 'playing' && globalThis.__mcMusic().time > 0.6);
  let m = await music();
  assert(m.mood === 'calm' && ok(m.track, 'calm'), `empieza tranquila (${JSON.stringify(m)})`);
  assert(m.gain > 0.05 && m.gain < 1.2, `con volumen (${m.gain}; más bajo si narra la tele)`);
  assert(fetched.some((f) => f.startsWith(`/music/${m.track}.`)), `se descarga la pieza (${fetched})`);
  const first = m.track;
  // En un capítulo de campaña, la primera es el tema de la campaña.
  const theme = MUSIC_TRACKS.find((t) => t.campaign && t.campaign === campaign);
  if (theme) assert(first === theme.id, `en un capítulo de «${campaign}» empieza su tema (${first})`);

  // 2. Al acabar, silencio (solo el ambiente) y otra distinta, que ya se iba descargando.
  await tv.evaluate(() => globalThis.__mcMusicTest.skip());
  await until(() => globalThis.__mcMusic().state === 'rest');
  m = await music();
  assert(m.track === null && m.queued && m.queued !== first, `entre pieza y pieza, silencio y otra en cola (${JSON.stringify(m)})`);
  await tv.evaluate(() => globalThis.__mcMusicTest.restScale(0.001));
  await until((f) => globalThis.__mcMusic().state === 'playing' && globalThis.__mcMusic().track !== f && globalThis.__mcMusic().time > 0.3, first);
  m = await music();
  assert(ok(m.track, 'calm') && m.track !== first, `la siguiente es otra tranquila (${m.track})`);

  // 3. Con medio caso resuelto la música se anima: la pieza que suena termina y la siguiente es movida.
  const need = (id, seen) => (seen.has(id) ? [] : (seen.add(id), [...(c.tasks.find((t) => t.id === id).requires ?? []).flatMap((r) => need(r, seen)), id]));
  const seen = new Set();
  const order = c.tasks.flatMap((t) => need(t.id, seen));
  for (const id of order) {
    if (Object.keys((await get(code)).solved).length >= c.tasks.length / 2) break;
    const t = c.tasks.find((x) => x.id === id);
    const answer = t.kind === 'search' ? t.scene.items.map((i) => i.id) : t.kind === 'read' ? undefined : t.answer;
    await post({ code, playerId: t.role === 'interrogator' ? B : A, action: { type: 'solve', taskId: id, answer } }).catch(() => {});
  }
  await until(() => globalThis.__mcMusic().mood === 'hot', null, 20000);
  await tv.evaluate(() => globalThis.__mcMusicTest.skip());
  await until(() => globalThis.__mcMusic().state === 'playing' && globalThis.__mcMusic().mood === 'hot' && globalThis.__mcMusic().time > 0.3 && globalThis.__mcMusic().recent.length >= 3);
  m = await music();
  assert(ok(m.track, 'hot'), `con el caso avanzado, pieza movida (${m.track})`);

  // 4. La votación entra al momento con su pieza; al cerrarla, la votación se apaga y vuelve el silencio.
  await post({ code, playerId: A, action: { type: 'vote', op: 'open' } });
  await until(() => globalThis.__mcMusic().mood === 'verdict' && globalThis.__mcMusic().state === 'playing' && globalThis.__mcMusic().time > 0.3, null, 20000);
  m = await music();
  assert(ok(m.track, 'verdict'), `en la votación, «Veredicto» (${m.track})`);
  await post({ code, playerId: A, action: { type: 'vote', op: 'close' } });
  await until(() => globalThis.__mcMusic().mood !== 'verdict' && globalThis.__mcMusic().state === 'rest', null, 20000);

  // 5. Desde los botones de la tele se quita y se vuelve a poner.
  await tv.locator('[data-act="tv-music"]').dispatchEvent('click'); // los avisos de pistas nuevas tapan los botones
  await until(() => !globalThis.__mcMusic().playing);
  await tv.locator('[data-act="tv-music"]').dispatchEvent('click'); // los avisos de pistas nuevas tapan los botones
  await until(() => globalThis.__mcMusic().playing);

  // 6. Efectos grabados en un móvil (sin tele): se descargan con el primer toque y suenan al llegar una pista
  //    de otro, con una acusación equivocada y al resolver el caso.
  const code2 = (await post({ playerId: A, action: { type: 'create', caseRef: { id: CASE }, name: 'Ana' } })).state.code;
  await post({ code: code2, playerId: B, action: { type: 'join', name: 'Bea' } });
  await post({ code: code2, playerId: B, action: { type: 'role', role: 'interrogator', take: true } });
  for (const r of ['inspector', 'forensic', 'csi', 'analyst', 'archivist']) await post({ code: code2, playerId: A, action: { type: 'role', role: r, take: true } });
  await post({ code: code2, playerId: A, action: { type: 'start' } });
  const pctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, locale: 'es-ES' });
  await pctx.addInitScript((id) => {
    localStorage.setItem('murdercase:session', '{"guest":true}');
    localStorage.setItem('murdercase:v1', JSON.stringify({ profile: { guide: 'off', playerId: id, name: 'Ana', lang: 'es', vibrate: false, sound: true }, badges: [], assigned: [] }));
  }, A);
  const ph = await pctx.newPage();
  ph.on('pageerror', (e) => errors.push(`móvil: ${e.message}`));
  await ph.goto(`${BASE}/room/${code2}`);
  await ph.locator('.play-head').waitFor();
  await ph.locator('[data-act="briefing-ok"]').click({ timeout: 4000 }).catch(() => ph.mouse.click(5, 300));
  await ph.waitForFunction(() => globalThis.__mcSfx?.().ready.length === globalThis.__mcSfx().total, null, { timeout: 15000 });
  const fx = (k) => ph.waitForFunction((k) => globalThis.__mcSfx().last === k && globalThis.__mcSfx().played > 0, k, { timeout: 15000 });
  const byBea = c.tasks.find((t) => t.role === 'interrogator' && !(t.requires ?? []).length);
  await post({ code: code2, playerId: B, action: { type: 'solve', taskId: byBea.id, answer: byBea.answer } });
  await fx('clue');
  const innocent = c.suspects.find((x) => x.id !== c.solution.suspectId);
  await post({ code: code2, playerId: A, action: { type: 'accuse', suspectId: innocent.id, methodId: c.solution.methodId, motiveId: c.solution.motiveId } });
  await fx('wrong');
  await post({ code: code2, playerId: A, action: { type: 'accuse', suspectId: c.solution.suspectId, methodId: c.solution.methodId, motiveId: c.solution.motiveId } });
  await fx('solved');
  const played = (await ph.evaluate(() => globalThis.__mcSfx())).played;

  assert(errors.length === 0, `errores de página: ${errors.join(' | ')}`);
  console.log(`OK: música grabada en la tele (${first} → … → ${m.track}), silencios sin repetir, se anima con el caso, la votación con «Veredicto» y se puede quitar; ${played} efectos grabados en el móvil (pista, acusación equivocada, caso resuelto).`);
} finally {
  await browser.close();
  await vite.close();
}
