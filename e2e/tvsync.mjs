// La voz y la imagen de la tele, a la vez: una partida entera vista por la tele, con las grabaciones de verdad. Se
// apunta cuándo sale cada texto y cuándo empieza y acaba su voz: la voz nunca sale antes que su texto, el texto no se
// va hasta que la voz acaba, y en la reconstrucción 3D el golpe cae cuando el narrador lo cuenta.
// Uso: arranca `npm run dev` y luego `npm run e2e:tvsync` (CASE para otro caso). Las dos mitades (apertura y pistas; desenlace) van
// en dos salas a la vez, porque la voz va a su ritmo.
import { createRequire } from 'node:module';
import { createServer } from 'vite';

const { chromium } = createRequire(import.meta.url)('playwright');
const BASE = process.env.BASE_URL ?? 'http://127.0.0.1:5173';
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
const { boardClues, taskStatus } = await vite.ssrLoadModule('/src/game/engine.ts');
const { STRIKES } = await vite.ssrLoadModule('/src/game/cases/strikes.ts');
const c = buildCase({ id: CASE }, 'es');
await vite.close();

// Como una tele en modo quiosco: la voz suena sin que nadie toque la página.
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'] });
const errors = [];
const answerOf = (t) => (t.kind === 'search' ? t.scene.items.map((i) => i.id) : t.kind === 'read' ? undefined : t.answer);

/** Una sala con su equipo (todos los roles los lleva Ana) y su tele, con el cuaderno en marcha. */
async function table(k) {
  const A = `sync${k}-${Date.now().toString(36)}`;
  const code = (await post({ playerId: A, action: { type: 'create', caseRef: { id: CASE }, name: 'Ana' } })).state.code;
  for (const [i, name] of ['Bea', 'Carlos'].entries()) await post({ code, playerId: `${A}-${i}`, action: { type: 'join', name } });
  for (const role of ['inspector', 'forensic', 'csi', 'analyst', 'archivist', 'interrogator']) await post({ code, playerId: A, action: { type: 'role', role, take: true } });
  // Pequeña a propósito: aquí no se miran píxeles, y el WebGL por software va más suelto.
  const ctx = await browser.newContext({ viewport: { width: 640, height: 360 }, deviceScaleFactor: 1, locale: 'es-ES', serviceWorkers: 'block' });
  await ctx.addInitScript(() => localStorage.setItem('mc:tv:paged', '0'));
  const tv = await ctx.newPage();
  tv.on('pageerror', (e) => errors.push(e.message));
  await tv.goto(`${BASE}/tv/${code}`);
  await tv.locator('.tv-lobby').waitFor();
  // El cuaderno: cada 40 ms, qué texto hay en pantalla y qué voz suena.
  await tv.evaluate(() => {
    const T = (window.__sync = { shown: {}, gone: {}, ended: {}, voice: [], strike: null });
    const seen = new Set();
    let n = 0;
    let was;
    let wasOut = false;
    setInterval(() => {
      const now = performance.now();
      const live = new Set([...document.querySelectorAll('.tv-op-title h1, .tv-op-sub, .tv-spot-note p, .tw-text, .tv-twist p')].map((e) => e.textContent.trim()));
      for (const t of live) if (!seen.has(t)) (seen.add(t), (T.shown[t] ??= now));
      for (const t of seen) if (!live.has(t)) (T.gone[t] ??= now);
      const log = window.__voice.log;
      for (; n < log.length; n++) T.voice.push({ at: now, text: log[n].text, via: log[n].via });
      const on = window.__voice.now?.();
      if (was && was !== on) T.ended[was] ??= now;
      was = on;
      const r = window.__recon;
      if (r) {
        const out = r.at() >= r.script.strike;
        if (out && !wasOut && document.querySelector('.tv-recon[data-recon="story"]')) T.strike ??= { at: now, recon: r.at(), script: r.script.strike, dur: r.script.duration };
        wasOut = out;
      }
    }, 40);
  });
  const heard = (text, timeout = 60_000) => tv.waitForFunction((t) => window.__sync.voice.some((v) => v.text === t), text, { timeout, polling: 200 });

  return { A, code, tv, heard, state: (await post({ code, playerId: A, action: { type: 'start' } })).state };
}

/** Cada texto leído: la voz sale después de él y el texto no se va hasta que acaba. */
function check(r, list, rows) {
  for (const [what, text] of list) {
    const v = r.voice.find((x) => x.text === text);
    const shown = r.shown[text] ?? r.shown[text.replace(/\.$/, '')];
    assert(v, `la voz lee «${what}»`);
    assert(v.via === 'clip', `«${what}» suena con su grabación`);
    assert(shown, `«${what}» sale en pantalla`);
    const after = (v.at - shown) / 1000;
    rows.push(`${what} +${after.toFixed(1)} s`);
    // (la pista lleva delante «Nueva pista:» y un giro, su montaje)
    assert(after > 0.2 && after < (what.startsWith('pista') ? 6 : 2.5), `«${what}»: la voz empieza ${after.toFixed(2)} s después de su texto`);
  }
  // Ninguna frase empieza mientras se ve el texto anterior.
  for (let i = 1; i < list.length; i++) {
    const [a, b] = [list[i - 1], list[i]].map((x) => x[1]);
    assert(r.voice.find((x) => x.text === b).at > (r.gone[a] ?? r.gone[a.replace(/\.$/, '')]), `la voz no pasa a «${list[i][0]}» antes que la imagen`);
  }
}

/** La apertura (el título con el título y cada párrafo con su subtítulo) y dos pistas seguidas. */
async function first() {
  const { A, code, tv, heard, state } = await table('a');
  let s = state;
  await heard(c.intro[c.intro.length - 1], 90_000);
  await tv.locator('.tv-opening[data-opening="victim"]').waitFor({ timeout: 40_000 });
  await tv.locator('[data-act="skip-opening"]').click();
  await tv.locator('.tv-cork').waitFor();
  const had = new Set();
  const spoken = [];
  for (let guard = 0; guard < 80 && spoken.length < 2; guard++) {
    const t = c.tasks.find((x) => taskStatus(c, s, x) === 'open');
    s = (await post({ code, playerId: A, action: { type: 'solve', taskId: t.id, answer: answerOf(t) } })).state;
    for (const b of boardClues(c, s)) if (!had.has(b.clue.id)) (had.add(b.clue.id), spoken.push(b.clue.text));
  }
  spoken.length = 2;
  for (const t of spoken) await heard(t, 45_000);
  await tv.waitForFunction((t) => window.__sync.gone[t], spoken[1], { timeout: 45_000 });
  const rows = [];
  const r = await tv.evaluate(() => window.__sync);
  check(r, [['título', `${c.title}.`], ...c.intro.map((p, i) => [`parte ${i + 1}`, p])], rows);
  check(r, spoken.sort((a, b) => r.shown[a] - r.shown[b]).map((p, i) => [`pista ${i + 1}`, p]), rows);
  return rows.join(', ');
}

/** El desenlace: cada párrafo con su voz y, detrás, el golpe cuando se cuenta. */
async function last() {
  const { A, code, tv, state } = await table('b');
  let s = state;
  for (let guard = 0; guard < 80; guard++) {
    const t = c.tasks.find((x) => taskStatus(c, s, x) === 'open');
    if (!t) break;
    s = (await post({ code, playerId: A, action: { type: 'solve', taskId: t.id, answer: answerOf(t) } })).state;
  }
  s = (await post({ code, playerId: A, action: { type: 'accuse', suspectId: c.solution.suspectId, methodId: c.solution.methodId, motiveId: c.solution.motiveId } })).state;
  assert(s.phase === 'ended', 'acabada');
  await tv.locator('.tv-recon[data-recon="story"]').waitFor({ timeout: 25_000 });
  await tv.locator('.tv-recon[data-recon="lineup"]').waitFor({ timeout: 200_000 });
  const rows = [];
  const r = await tv.evaluate(() => window.__sync);
  check(r, c.solution.story.map((p, i) => [`historia ${i + 1}`, p]), rows);
  assert(r.strike, 'el golpe se ve');
  const [p, k] = STRIKES[CASE];
  const from = r.voice.find((x) => x.text === c.solution.story[p]).at;
  const told = from + k * (r.ended[c.solution.story[p]] - from);
  const late = (r.strike.at - told) / 1000;
  assert(late > -1 && late < 2, `el golpe cae ${late.toFixed(1)} s después de contarlo`);
  return `${rows.join(', ')}; el golpe, ${late.toFixed(1)} s después de contarlo (reconstrucción de ${r.strike.dur.toFixed(1)} s)`;
}

try {
  const [a, b] = await Promise.all([first(), last()]);
  assert(!errors.length, `sin errores en la página: ${errors.join(' | ')}`);
  console.log(`OK: voz e imagen a la vez en «${c.title}» — la voz empieza ${a}, ${b}`);
} finally {
  await browser.close();
}
