// Fase 32: jugar a distancia. Tres móviles, cada uno «en su casa» y sin tele:
// - En la sala de espera se elige «A distancia», sale la invitación por enlace y se pone el de la videollamada.
// - El tutorial dice «Pásaselo a Bea» y la pista 🔒 llega a su bandeja; desde allí abre el candado y la tiene dentro.
// - Bea pide el dato de otro candado; a Ana le sale la petición y, en cuanto tiene la pista, se la pasa con un toque.
// - Radio del equipo: mención con @, mensaje solo para una persona (el tercero no lo ve), walkie-talkie
//   (mantener pulsado; micrófono falso de Chromium) y el mensaje de voz se escucha en otro móvil.
// - «Mirad esto» en el tablón: banner en los demás, «Ver» lo resalta; también en la tele de una casa.
// - Interrogatorio emitido al equipo sin tele: los demás lo siguen y sugieren preguntas.
// - Pasar de «a distancia» a «misma habitación» a mitad de partida y volver; recargar no pierde nada.
// Uso: arranca `npm run dev` y luego `npm run e2e:remote` (SHOTS=1 guarda capturas en e2e/shots/remote/).
import { mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { createServer } from 'vite';

const { chromium } = createRequire(import.meta.url)('playwright');
const BASE = process.env.BASE_URL ?? 'http://127.0.0.1:5173';
const SHOTS = process.env.SHOTS ? 'e2e/shots/remote/' : null;
if (SHOTS) mkdirSync(SHOTS, { recursive: true });
const post = async (body) => {
  const r = await (await fetch(`${BASE}/api/game`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })).json();
  if (r.error) throw new Error(`${body.action.type}: ${r.error}`);
  return r;
};
const get = async (code) => (await (await fetch(`${BASE}/api/game?code=${code}`)).json()).state;
function assert(c, m) {
  if (!c) throw new Error(`ASSERT: ${m}`);
}
const until = async (fn, msg, ms = 8000) => {
  const end = Date.now() + ms;
  for (;;) {
    const v = await fn();
    if (v) return v;
    if (Date.now() > end) throw new Error(`TIMEOUT: ${msg}`);
    await new Promise((r) => setTimeout(r, 150));
  }
};

const vite = await createServer({ server: { middlewareMode: true, hmr: false }, appType: 'custom', logLevel: 'silent' });
const { buildCase } = await vite.ssrLoadModule('/src/game/catalog.ts');
const { STRINGS } = await vite.ssrLoadModule('/src/i18n/strings.ts');
await vite.close();
const S = STRINGS.es;
const c = buildCase({ id: 'ascensor-7' }, 'es');
const task = (id) => c.tasks.find((t) => t.id === id);
const answer = (t) => (t.kind === 'search' ? t.scene.items.map((i) => i.id) : t.kind === 'read' ? undefined : t.answer);

const A = `rm-${Date.now().toString(36)}`;
const B = `${A}-b`;
const C = `${A}-c`;

const browser = await chromium.launch({ args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream', '--autoplay-policy=no-user-gesture-required'] });
const errors = [];
async function phone(id, name) {
  const ctx = await browser.newContext({
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
    deviceScaleFactor: SHOTS ? 2 : 1,
    locale: 'es-ES',
    permissions: ['microphone'],
  });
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
const enter = async (p, code) => {
  await p.goto(`${BASE}/room/${code}`);
  await p.locator('.play-head').waitFor();
  await p.locator('[data-act="briefing-ok"]').click({ timeout: 4000 }).catch(() => {});
};
const tab = (p, i) => p.locator('.tabbar button').nth(i).click();
const toasts = (p) => p.locator('.toasts').innerText().catch(() => '');

try {
  // ---------- Sala de espera ----------
  const code = (await post({ playerId: A, action: { type: 'create', caseRef: { id: 'ascensor-7' }, name: 'Ana' } })).state.code;
  const ana = await phone(A, 'Ana');
  await ana.goto(`${BASE}/room/${code}`);
  await ana.locator('[data-mode="here"]').waitFor();
  assert(await ana.locator('.invite .qr, .invite svg, .invite canvas').count(), 'en la misma habitación, la invitación lleva QR');
  await shot(ana, '01-sala-misma-habitacion');
  await ana.locator('[data-mode="away"]').click();
  await ana.locator('[data-remote-invite]').waitFor();
  assert((await get(code)).remote === true, 'la sala pasa a «a distancia»');
  assert(await ana.locator('[data-mode="away"][aria-checked="true"]').count(), 'la opción queda marcada');
  assert((await ana.locator('.invite-link code').innerText()).includes(`/join/${code}`) || (await ana.locator('.invite-link code').innerText()).includes(code), 'el enlace lleva el código');
  // El enlace de la videollamada.
  await ana.locator('.invite [data-act="call"]').click();
  await ana.locator('[data-call-input]').fill('meet.example.com/abc-defg-hij');
  await ana.locator('[data-act="call-save"]').click();
  await until(async () => (await get(code)).call === 'https://meet.example.com/abc-defg-hij', 'se guarda el enlace (con https)');
  await ana.locator('[data-act="call-join"]').waitFor();
  await shot(ana, '02-llamada');
  await ana.keyboard.press('Escape');
  await ana.locator('.sheet').waitFor({ state: 'detached' }).catch(() => {});
  await shot(ana, '03-sala-a-distancia');
  // Un enlace que no es https no se guarda.
  const bad = await (await fetch(`${BASE}/api/game`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ code, playerId: A, action: { type: 'call', url: 'javascript:alert(1)' } }) })).json();
  assert(bad.error === 'bad-url', 'enlace no válido rechazado');

  await post({ code, playerId: B, action: { type: 'join', name: 'Bea' } });
  await post({ code, playerId: C, action: { type: 'join', name: 'Ciro' } });
  for (const [who, roles] of [
    [A, ['inspector', 'archivist']],
    [B, ['csi', 'analyst']],
    [C, ['forensic', 'interrogator']],
  ])
    for (const r of roles) await post({ code, playerId: who, action: { type: 'role', role: r, take: true } });
  await post({ code, playerId: A, action: { type: 'start' } });

  const bea = await phone(B, 'Bea');
  const ciro = await phone(C, 'Ciro');
  await enter(ana, code);
  await enter(bea, code);
  await enter(ciro, code);
  assert(await ana.locator('.play.remote').count(), 'la partida va en modo a distancia');
  assert(await ana.locator('.play-head [data-act="call"].call-btn.on').count(), 'botón de llamada con enlace');
  assert(await ana.locator('.play-head [data-act="walkie"]').count(), 'walkie en la cabecera');

  // ---------- Pasar una pista 🔒 (desde el tutorial), en otra sala: el tutorial solo tiene un dato que decir ----------
  {
  const code = (await post({ playerId: A, action: { type: 'create', caseRef: { id: 'ascensor-7' }, name: 'Ana' } })).state.code;
  await post({ code, playerId: B, action: { type: 'join', name: 'Bea' } });
  await post({ code, playerId: A, action: { type: 'options', remote: true } });
  for (const r of ['inspector', 'archivist', 'forensic', 'interrogator']) await post({ code, playerId: A, action: { type: 'role', role: r, take: true } });
  for (const r of ['csi', 'analyst']) await post({ code, playerId: B, action: { type: 'role', role: r, take: true } });
  await post({ code, playerId: A, action: { type: 'start' } });
  await enter(ana, code);
  await enter(bea, code);
  await post({ code, playerId: A, action: { type: 'solve', taskId: 't-r1', answer: answer(task('t-r1')) } });
  await ana.locator('[data-guide="share"] [data-act="guide-pass"]').waitFor();
  assert((await ana.locator('[data-guide="share"]').innerText()).includes('Bea'), 'la guía dice a quién pasársela');
  await shot(ana, '04-guia-pasar');
  await ana.locator('[data-act="guide-pass"]').click();
  await until(async () => (await get(code)).mail?.some((m) => m.kind === 'clue' && m.clue === 'c-birth' && m.to === B), 'la pista llega a Bea');
  // En la lista de Ana, la pista sale como pasada.
  await ana.locator('.role-chips .chip', { hasText: S.roles.archivist }).click();
  await ana.locator('[data-private="c-birth"] .passed').waitFor();
  // A Bea le llega a la bandeja y desde allí abre el candado.
  await bea.locator('[data-inbox="clue"]').waitFor();
  assert((await bea.locator('[data-inbox="clue"]').innerText()).includes(c.clues['c-birth'].text.slice(0, 20)), 'la bandeja enseña la pista');
  await shot(bea, '05-bandeja-pista');
  await bea.locator('[data-act="inbox-open"]').click();
  await bea.locator('.task[data-task="t-a1"]').waitFor();
  await bea.locator('[data-ask-panel="t-a1"] .got').waitFor();
  assert(!(await bea.locator('[data-ask-panel="t-a1"] [data-act="ask"]').count()), 'con la pista dentro ya no hace falta pedirla');
  await shot(bea, '06-candado-con-pista');
  await bea.locator('.sheet [aria-label]').last().click().catch(() => {});
  await bea.keyboard.press('Escape');
  }
  await enter(ana, code);
  await enter(bea, code);

  // ---------- Pedir un dato ----------
  // Bea abre el candado del móvil (analista): aún no tiene la fecha y la pide a Ana.
  await bea.locator('.role-chips .chip').nth(1).click();
  await bea.locator('.task-card[data-task="t-a1"]').click();
  await bea.locator('[data-ask-panel="t-a1"]').waitFor();
  assert(await bea.locator('[data-tip-kind="remote-ask"]').count(), 'el tutorial explica cómo pedirlo');
  await bea.locator('[data-ask-panel="t-a1"] [data-act="ask"]').click();
  await bea.locator(`.recipients [data-to="${A}"]`).click();
  await until(async () => (await get(code)).mail?.some((m) => m.kind === 'ask' && m.task === 't-a1' && m.to === A), 'la petición llega');
  await bea.locator('[data-ask-wait]').waitFor();
  await shot(bea, '07-pedido');
  // A Ana le sale la petición; todavía no tiene nada que le sirva.
  await ana.locator('[data-inbox="ask"]').waitFor();
  assert((await ana.locator('[data-inbox="ask"]').innerText()).includes(S.remote.youHaveNot), 'aún no tiene el dato');
  // Ana encuentra la fecha (archivero) y la petición ofrece pasarla.
  await post({ code, playerId: A, action: { type: 'solve', taskId: 't-r1', answer: answer(task('t-r1')) } });
  await ana.locator('[data-inbox="ask"] [data-act="inbox-pass"][data-clue="c-birth"]').waitFor();
  await shot(ana, '08-peticion');
  await ana.locator('[data-act="inbox-pass"][data-clue="c-birth"]').click();
  await until(async () => (await get(code)).mail?.some((m) => m.kind === 'ask' && m.task === 't-a1' && m.done), 'la petición queda contestada');
  await bea.locator('[data-ask-panel="t-a1"] .got').waitFor();
  await shot(bea, '09-dato-recibido');
  // Bea abre el candado con la fecha.
  await post({ code, playerId: B, action: { type: 'solve', taskId: 't-a1', answer: answer(task('t-a1')) } });
  await bea.keyboard.press('Escape');

  // ---------- Radio del equipo ----------
  await tab(ciro, 2);
  await ciro.locator('[data-team-radio]').waitFor();
  await ciro.locator('[data-radio-input]').fill('@Ana mira el cuadro del ascensor');
  await ciro.locator('[data-act="radio-send"]').click();
  await until(async () => (await get(code)).chat?.some((m) => m.text?.startsWith('@Ana')), 'el mensaje llega');
  await until(async () => (await toasts(ana)).includes(`Ciro te menciona`), 'a Ana le avisa la mención');
  await ana.locator('.tabbar [data-unread]').waitFor();
  // Mensaje solo para Bea: Ciro no lo ve.
  await tab(ana, 2);
  await ana.locator(`[data-radio-to="${B}"]`).click();
  await ana.locator('[data-radio-input]').fill('Bea, el sello coincide con tu caja');
  await ana.locator('[data-act="radio-send"]').click();
  await tab(bea, 2);
  await bea.locator('.tr-msg', { hasText: 'el sello coincide' }).waitFor();
  assert((await bea.locator('.tr-msg', { hasText: 'el sello coincide' }).innerText()).includes('solo para'), 'Bea ve que es privado');
  await ciro.waitForTimeout(2500);
  assert(!(await ciro.locator('.tr-msg', { hasText: 'el sello coincide' }).count()), 'Ciro no ve el mensaje privado');
  assert(await ciro.locator('.tr-mail').count(), 'la radio cuenta que se han pasado pistas');
  // Walkie-talkie: Bea mantiene pulsado y habla a todos.
  const w = bea.locator('.tr-form [data-act="walkie"]');
  const box = await w.boundingBox();
  await bea.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await bea.mouse.down();
  await bea.locator('[data-recording]').waitFor();
  await bea.waitForTimeout(400);
  await shot(bea, '10-walkie');
  await bea.waitForTimeout(1200);
  await bea.mouse.up();
  const voice = await until(async () => (await get(code)).chat?.find((m) => m.voice), 'llega el mensaje de voz');
  assert(voice.voice >= 1000 && voice.voice < 4000, `duración razonable (${voice.voice} ms)`);
  const clip = await (await fetch(`${BASE}/api/game?code=${code}&clip=${voice.id}`)).json();
  assert(clip.ok && clip.data.length > 2000, 'el audio se guarda aparte');
  await ana.locator(`[data-voice="${voice.id}"]`).waitFor();
  await ana.locator(`[data-voice="${voice.id}"]`).click();
  await ana.waitForTimeout(800);
  assert(!(await toasts(ana)).includes(S.remote.voiceFail), 'el mensaje de voz se reproduce');
  await shot(ana, '11-radio');
  // Arrastrar fuera cancela.
  const box2 = await w.boundingBox();
  await bea.mouse.move(box2.x + box2.width / 2, box2.y + box2.height / 2);
  await bea.mouse.down();
  await bea.locator('[data-recording]').waitFor();
  await bea.waitForTimeout(700);
  await bea.mouse.move(box2.x - 120, box2.y - 160, { steps: 5 });
  await bea.mouse.up();
  await bea.waitForTimeout(600);
  assert((await get(code)).chat.filter((m) => m.voice).length === 1, 'arrastrar fuera cancela el mensaje');

  // ---------- Interrogatorio emitido al equipo (sin tele) ----------
  await tab(ciro, 0);
  await ciro.locator('.role-chips .chip').nth(1).click();
  await ciro.locator('.task-card[data-task="t-n1"]').click();
  await ciro.locator('[data-cast="on"]').waitFor();
  assert((await ciro.locator('[data-cast="on"]').innerText()).includes(S.remote.liveTitle), 'se emite al equipo');
  const iv = task('t-n1');
  const q1 = iv.questions.find((q) => !q.after);
  await ciro.locator(`[data-q="${q1.id}"]`).click();
  await tab(ana, 0);
  await ana.locator(`[data-live="t-n1"] [data-act="live-watch"]`).waitFor();
  await ana.locator('[data-act="live-watch"]').click();
  await ana.locator('[data-live-watch="t-n1"] .lw-qa').first().waitFor();
  const q2 = iv.questions.find((q) => q.id !== q1.id && (!q.after || q.after === q1.id));
  await ana.locator(`.sheet [data-tip="${q2.id}"]`).click();
  await until(async () => (await get(code)).cast?.tips?.some((t) => t.q === q2.id && t.by === A), 'la sugerencia llega');
  await ana.locator(`.sheet [data-tip="${q2.id}"].tipped`).waitFor();
  await shot(ana, '12-interrogatorio');
  await ciro.locator(`[data-q="${q2.id}"].tipped`).waitFor();
  await shot(ciro, '12b-interrogador');
  await ciro.locator(`[data-q="${q2.id}"]`).click();
  await until(async () => (await get(code)).cast?.asked?.length >= 2 || (await get(code)).solved['t-n1'], 'Ciro hace la pregunta sugerida');
  // Ana la ve (o, si con ella termina el interrogatorio, el aviso se va solo).
  await until(
    async () => (await ana.locator('[data-live-watch="t-n1"] .lw-qa').count()) >= 2 || ((await get(code)).solved['t-n1'] && !(await ana.locator('[data-live="t-n1"]').count())),
    'Ana sigue el interrogatorio',
  );
  await ana.keyboard.press('Escape');
  await ciro.keyboard.press('Escape');
  await until(async () => !(await get(code)).cast, 'al cerrarlo deja de emitirse');

  // ---------- «Mirad esto» ----------
  await tab(ana, 1);
  const note = ana.locator('.note[data-clue="c-birth"], .note').first();
  const clueId = await note.getAttribute('data-clue');
  await note.locator('[data-act="look"]').click();
  await until(async () => (await get(code)).look?.clue === clueId, 'se señala la pista');
  await bea.locator(`[data-look="${clueId}"]`).waitFor();
  await shot(bea, '13-mirad-esto');
  await bea.locator('[data-act="look-see"]').click();
  await bea.locator(`.note.looked[data-clue="${clueId}"]`).waitFor();
  // También en la tele de la casa de Ciro.
  const tvCtx = await browser.newContext({ viewport: { width: 1280, height: 720 }, locale: 'es-ES' });
  const tv = await tvCtx.newPage();
  tv.on('pageerror', (e) => errors.push(`TV: ${e.message}`));
  await tv.goto(`${BASE}/tv/${code}`);
  await tv.locator(`.tv-note.looked[data-note="${clueId}"]`).waitFor();
  assert((await tv.locator('.tv-look').innerText()).includes('Ana'), 'la tele dice quién lo señala');
  await shot(tv, '14-tele-mirad-esto');
  // Un sospechoso también se puede señalar.
  const sid = c.suspects[0].id;
  await ana.locator(`.suspect-wrap:has([data-suspect="${sid}"]) [data-act="look"]`).click();
  await bea.locator(`[data-look="${sid}"]`).waitFor();
  await tv.locator(`.tv-suspect.looked[data-suspect="${sid}"]`).waitFor();
  await ana.locator('[data-act="look-clear"]').click();
  await until(async () => !(await get(code)).look, 'quien señala lo puede quitar');
  await tvCtx.close();

  // ---------- Cambiar de modo a mitad de partida ----------
  await bea.locator('[data-act="team"]').click();
  await bea.locator(`[data-player="${A}"] .rc-dot.on`).waitFor();
  await shot(bea, '15-equipo');
  await bea.locator('[data-act="remote-toggle"]').click();
  await until(async () => !(await get(code)).remote, 'vuelven a la misma habitación');
  await until(async () => (await toasts(ana)).includes(S.remote.switchedOff), 'los demás se enteran');
  assert(!(await ana.locator('.play.remote').count()), 'sin radio del equipo ni walkie');
  await bea.locator('[data-act="remote-toggle"]').click();
  await until(async () => (await get(code)).remote === true, 'y otra vez a distancia');
  await ana.locator('.play.remote').waitFor();
  await bea.keyboard.press('Escape');

  // ---------- Recargar no pierde nada ----------
  await bea.reload();
  await bea.locator('.play-head').waitFor();
  await bea.waitForTimeout(1500);
  assert(!(await bea.locator('[data-inbox]').count()), 'lo ya visto en la bandeja no vuelve a salir');
  await tab(bea, 2);
  await bea.locator(`[data-voice="${voice.id}"]`).waitFor();
  assert(await bea.locator('.tr-msg', { hasText: 'el sello coincide' }).count(), 'la radio sigue ahí');

  // ---------- Móvil en horizontal y pantalla estrecha: la cabecera cabe ----------
  await ana.setViewportSize({ width: 320, height: 640 });
  await tab(ana, 0);
  const over = await ana.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1);
  assert(!over, 'sin desbordes a 320 px');
  await shot(ana, '16-estrecho');

  assert(!errors.length, `sin errores en la página:\n${errors.join('\n')}`);
  console.log('✔ remote: sala, invitación, llamada, pasar y pedir pistas, radio, walkie, interrogatorio, «Mirad esto», tele, modos y recarga');
} finally {
  await browser.close();
}
