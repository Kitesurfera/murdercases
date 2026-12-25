// Fase 86: «Suena el teléfono». Dos móviles y la tele: a mitad del caso suena solo el de quien lleva el rol con menos
// tareas; el otro recibe las cabinas; la tele enseña el teléfono. Se contesta, se escucha con más voz o más fondo, se
// falla una vez, se acierta y la pista llega al tablón. Con una tarea abierta, el aviso va arriba. En solitario, las
// cabinas salen en el mismo móvil.
// Uso: arranca `npm run dev` y luego `npm run e2e:call` (SHOTS=1 guarda capturas en e2e/shots/call/).
import { mkdirSync } from 'node:fs';
import { chromium } from './browser.mjs';
import { createServer } from 'vite';

const BASE = process.env.BASE_URL ?? 'http://127.0.0.1:5173';
const SHOTS = process.env.SHOTS ? 'e2e/shots/call/' : null;
if (SHOTS) mkdirSync(SHOTS, { recursive: true });
const post = async (body) => {
  const r = await (await fetch(`${BASE}/api/game`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })).json();
  if (r.error) throw new Error(`${body.action.type}: ${r.error}`);
  return r;
};
function assert(c, m) {
  if (!c) throw new Error(`ASSERT: ${m}`);
  console.log(`  ✓ ${m}`);
}
const vite = await createServer({ server: { middlewareMode: true, hmr: false }, appType: 'custom', logLevel: 'silent' });
const { buildCase } = await vite.ssrLoadModule('/src/game/catalog.ts');
const { taskStatus } = await vite.ssrLoadModule('/src/game/engine.ts');
const answerOf = (t) => (t.kind === 'search' ? t.scene.items.map((i) => i.id) : t.kind === 'read' ? undefined : t.answer);
const ALL = ['inspector', 'forensic', 'csi', 'interrogator', 'analyst', 'archivist'];
const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
const errors = [];
const shot = async (p, name) => SHOTS && (await p.screenshot({ path: `${SHOTS}${name}.png` }));

const phone = async (id, name, { tv, sound = true } = {}) => {
  const ctx = await browser.newContext(
    tv
      ? { viewport: { width: 1920, height: 1080 }, locale: 'es-ES', serviceWorkers: 'block' }
      : { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: SHOTS ? 2 : 1, locale: 'es-ES', serviceWorkers: 'block' },
  );
  ctx.setDefaultTimeout(15_000);
  await ctx.addInitScript(
    ([id, name, sound]) => {
      localStorage.setItem('murdercase:session', '{"guest":true}');
      localStorage.setItem('mc:tvlite', '0');
      localStorage.setItem('mc:tv:paged', '0');
      if (!localStorage.getItem('murdercase:v1'))
        localStorage.setItem('murdercase:v1', JSON.stringify({ profile: { guide: 'off', playerId: id, name, lang: 'es', vibrate: false, sound }, badges: [], assigned: [] }));
    },
    [id, name, sound],
  );
  const p = await ctx.newPage();
  p.on('pageerror', (e) => errors.push(e.message));
  return p;
};

/** Una partida con llamada, resuelta hasta que falta una tarea para que suene. `make` crea la sala. */
const solveUntil = async (code, c, who, n) => {
  let s = (await post({ code, playerId: who('inspector'), action: { type: 'ping' } })).state;
  while (Object.keys(s.solved).length < n) {
    const t = c.tasks.find((x) => x.kind !== 'call' && x.kind !== 'photo' && taskStatus(c, s, x) === 'open');
    s = (await post({ code, playerId: who(t.role), action: { type: 'solve', taskId: t.id, answer: answerOf(t) } })).state;
  }
  return s;
};

try {
  const A = `ca-${Date.now().toString(36)}`;
  const B = `${A}-b`;
  const who = (role) => (ALL.indexOf(role) % 2 ? B : A);
  const start = async (ref) => {
    let s = (await post({ playerId: A, action: { type: 'create', caseRef: ref, name: 'Ana' } })).state;
    await post({ code: s.code, playerId: B, action: { type: 'join', name: 'Bea' } });
    for (const role of ALL) await post({ code: s.code, playerId: who(role), action: { type: 'role', role, take: true } });
    s = (await post({ code: s.code, playerId: A, action: { type: 'start', call: true } })).state;
    return { s, c: buildCase(s.caseRef, 'es') };
  };
  const { s: s0, c } = await start({ id: 'carnaval' });
  const call = c.tasks.find((t) => t.kind === 'call');
  assert(s0.caseRef.call === true && !!call, 'la partida empieza con la llamada preparada');
  const holder = who(call.role);
  await solveUntil(s0.code, c, who, call.after - 1);

  const [mine, other, tv] = await Promise.all([phone(holder, holder === A ? 'Ana' : 'Bea'), phone(holder === A ? B : A, holder === A ? 'Bea' : 'Ana', { sound: false }), phone('tv', 'tv', { tv: true })]);
  for (const p of [mine, other]) {
    await p.goto(`${BASE}/room/${s0.code}`);
    await p.locator('[data-act="briefing-ok"]').click();
  }
  await tv.goto(`${BASE}/tv/${s0.code}`);
  await tv.locator('.tv-play, .tv-note').first().waitFor();
  await mine.waitForTimeout(800);
  assert((await mine.locator('[data-task="x-call"]').count()) === 0 && (await mine.locator('[data-call]').count()) === 0, 'antes de sonar, no hay rastro de ella');
  const before = await mine.locator('.play-sub > span').first().innerText();

  await solveUntil(s0.code, c, who, call.after);
  await Promise.all([mine.locator('.call-in.full').waitFor(), other.locator('[data-call="banner"]').waitFor(), tv.locator('[data-call="tv-ring"]').waitFor()]);
  assert((await other.locator('.call-in').count()) === 0, 'suena en un solo móvil');
  assert(before !== (await mine.locator('.play-sub > span').first().innerText()), 'la cuenta de tareas la incluye desde que suena');
  await mine.waitForTimeout(500);
  await shot(mine, '1-suena');
  await shot(tv, '2-tele');
  await shot(other, '3-aviso');

  await other.locator('[data-act="booths"]').click();
  await other.locator('.booths li').first().waitFor();
  assert((await other.locator('.booths li').count()) === call.booths.length, 'el otro móvil tiene la lista de cabinas');
  await other.waitForTimeout(400);
  await shot(other, '4-cabinas');

  await mine.locator('[data-act="call-answer"]').click();
  await mine.locator('.recorder[data-playing="true"]').waitFor();
  await tv.locator('[data-call="tv-talk"]').waitFor();
  assert((await mine.locator('.booths').count()) === 0, 'quien la recibe no ve las cabinas');
  // Suena de verdad: las barras se mueven.
  await mine.waitForFunction(() => [...document.querySelectorAll('.rec-wave rect')].some((r) => Number(r.getAttribute('transform').split(' ').at(-1).replace(')', '')) > 0.3), null, { timeout: 12_000 });
  assert(true, 'al contestar, empieza a oírse');
  await mine.locator('[data-input="call-mix"]').fill('1');
  await mine.locator(`[data-noise]`).nth(2).click();
  await shot(mine, '5-llamada');
  await shot(tv, '6-tele-franja');
  await mine.locator('[data-act="call-play"]').click();
  assert((await mine.locator('.recorder').getAttribute('data-playing')) === 'false', 'se puede parar');

  const type = async (p, n) => {
    for (const d of n) await p.locator('.lock .keypad button, .lock-keys button, .lock button').filter({ hasText: new RegExp(`^${d}$`) }).first().click();
    await p.locator('.lock button').filter({ hasText: '✔' }).first().click();
  };
  const bad = call.booths.find((b) => b.number !== call.answer).number;
  await type(mine, bad);
  await mine.waitForTimeout(900);
  let s = (await post({ code: s0.code, playerId: A, action: { type: 'ping' } })).state;
  assert(s.mistakes === 1 && !s.solved['x-call'], 'una cabina equivocada cuenta como un error');
  await type(mine, call.answer);
  await mine.locator('.booth-found').waitFor();
  await mine.locator('.revealed').scrollIntoViewIfNeeded();
  await mine.waitForTimeout(400);
  await shot(mine, '7-encontrada');
  await other.locator('[data-call="banner"]').waitFor({ state: 'detached' });
  await tv.locator('[data-call]').waitFor({ state: 'detached' });
  assert(true, 'con la buena, llega la patrulla y se quitan los avisos');
  await tv.locator('[data-spot="c-x-call"]').waitFor({ timeout: 90_000 });
  await tv.waitForTimeout(900);
  await shot(tv, '8-tele-pista');
  assert(true, 'la declaración sale en la tele');

  // Con una tarea abierta: arriba. «Ahora no» la calla y se queda en la lista.
  {
    const { s: s1, c: c1 } = await start({ id: 'gen-call', gen: { seed: 7132, difficulty: 2, minutes: 45, v: 13 } });
    const t1 = c1.tasks.find((t) => t.kind === 'call');
    await solveUntil(s1.code, c1, who, t1.after - 1);
    const p = who(t1.role) === holder ? mine : other;
    await p.goto(`${BASE}/room/${s1.code}`);
    await p.locator('[data-act="briefing-ok"]').click();
    if (!(await p.locator('.task-card.open').count())) await p.locator('.done-tasks > summary').click();
    await p.locator('.task-card:not([disabled]):visible').first().click();
    await p.locator('.sheet').waitFor();
    await solveUntil(s1.code, c1, who, t1.after);
    await p.locator('.call-in.small').waitFor();
    await p.waitForTimeout(500);
    await shot(p, '9-con-tarea');
    await p.locator('[data-act="call-later"]').click();
    await p.locator('.call-in').waitFor({ state: 'detached' });
    await p.locator('.sheet .close, .sheet-head button').last().click();
    const tab = p.locator('.role-chips .chip');
    for (let i = 0; i < (await tab.count()) && !(await p.locator('[data-task="x-call"]').count()); i++) await tab.nth(i).click();
    await p.locator('[data-task="x-call"].ringing').waitFor();
    assert(true, 'con una tarea abierta el aviso va arriba, y «Ahora no» la deja en la lista');
    await p.locator('[data-task="x-call"]').scrollIntoViewIfNeeded();
    await shot(p, '10-lista');
  }
  // Un solo móvil: las cabinas salen debajo de la grabadora, y todo pasa sin servidor.
  {
    const p = await phone(`${A}-solo`, 'Eva');
    await p.goto(BASE);
    const code = await p.evaluate(async () => {
      localStorage.setItem('mc:duo', '1');
      const { createLocalRoom, loadLocalRoom } = await import('/src/lib/localRoom.ts');
      const { ensureCase } = await import('/src/lib/caseFiles.ts');
      const { buildCase } = await import('/src/game/caseBook.ts');
      const ref = { id: 'gen-solo', gen: { seed: 7263, difficulty: 3, minutes: 60, v: 13 } };
      await ensureCase?.(ref, 'es');
      const code = createLocalRoom(ref, 'Eva');
      const s = loadLocalRoom(code);
      const c = buildCase(s.caseRef, 'es');
      const call = c.tasks.find((t) => t.kind === 'call');
      for (const t of c.tasks.filter((x) => x.kind !== 'call').slice(0, call.after)) s.solved[t.id] = { by: s.players[0].id, at: Date.now() - 60_000 };
      localStorage.setItem(`mc:local:${code}`, JSON.stringify(s));
      localStorage.setItem('mc:duo', '0');
      return code;
    });
    await p.goto(`${BASE}/room/${code}`);
    await p.locator('[data-act="briefing-ok"]').click();
    await p.locator('[data-act="call-answer"]').click();
    await p.locator('.call-exam .booths li').first().waitFor();
    assert((await p.locator('[data-call="banner"]').count()) === 0 && (await p.locator('.call-exam .booths li').count()) === 5, 'jugando solo, las cabinas salen en la misma llamada');
    await p.locator('.call-exam .booths').scrollIntoViewIfNeeded();
    await shot(p, '11-solo');
  }
  assert(errors.length === 0, `sin errores de página ${errors.join(' | ')}`);
  console.log('\n✅ e2e call OK');
} finally {
  await browser.close();
  await vite.close();
}
