// Tele 1: escenario 1920×1080 que cabe en cualquier pantalla (720p, 1080p, 4K) sin desplazarse, pista
// nueva en grande, hilos que se tienden desde el móvil y aparecen en la tele, todas las pistas a la vez,
// mando a distancia, ayuda para conectar, /tv con código, modo ligero para Smart TV, un iPad que pregunta
// si es la pantalla del tablón o la de un jugador, el panel «Quién hace qué» y, en un iPad o un ordenador,
// el tablón por páginas (pestañas, pasan solas, se deslizan con el dedo o el ratón, hilos por encima).
// Uso: arranca `npm run dev` y luego `npm run e2e:tv`.
import { createRequire } from 'node:module';
import { createServer } from 'vite';

const { chromium, devices } = createRequire(import.meta.url)('playwright');
const BASE = process.env.BASE_URL ?? 'http://127.0.0.1:5173';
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
const c = buildCase({ id: 'europa-1' }, 'es');
const tasks = {
  order: c.tasks.map((t) => ({
    id: t.id,
    requires: t.requires ?? [],
    answer: t.kind === 'search' ? t.scene.items.map((i) => i.id) : t.kind === 'read' ? undefined : t.answer,
    reveals: (t.reveals ?? []).filter((id) => !c.clues[id].private),
  })),
  suspects: c.suspects.map((s) => s.id),
};

/** Cuántas pistas del tablón ha encontrado ya el equipo. */
const boardCount = (state) => new Set(tasks.order.filter((t) => state.solved[t.id]).flatMap((t) => t.reveals)).size;

const A = `tv-${Date.now().toString(36)}`;
const B = `${A}-b`;
const created = await post({ playerId: A, action: { type: 'create', caseRef: { id: 'europa-1' }, name: 'Ana' } });
const code = created.state.code;
await post({ code, playerId: B, action: { type: 'join', name: 'Bea' } });
for (const r of ['inspector', 'forensic', 'csi', 'interrogator', 'analyst', 'archivist']) await post({ code, playerId: A, action: { type: 'role', role: r, take: true } });

/** El tablón: todas las pistas a la vez (sin páginas), sin notas montadas ni texto que se salga de su nota. */
const boardCheck = (page) =>
  page.evaluate(() => {
    const cork = document.querySelector('.tv-page[aria-hidden="false"] .tv-cork') ?? document.querySelector('.tv-cork');
    const notes = [...cork.querySelectorAll('.tv-note')];
    const rects = notes.map((n) => n.getBoundingClientRect());
    let overlaps = 0;
    for (let i = 0; i < rects.length; i++)
      for (let j = i + 1; j < rects.length; j++) {
        const [a, b] = [rects[i], rects[j]];
        const pad = 8; // las notas van un poco giradas
        if (a.left + pad < b.right - pad && b.left + pad < a.right - pad && a.top + pad < b.bottom - pad && b.top + pad < a.bottom - pad) overlaps++;
      }
    const overflow = notes.filter((n) => {
      const p = n.querySelector('p');
      return p.scrollHeight > p.clientHeight + 1 && !p.classList.contains('clamp');
    }).length;
    const grid = cork.querySelector('.tv-notes-grid');
    return {
      n: Number(cork.dataset.notes),
      hidden: Number(cork.dataset.hidden ?? 0),
      moved: Number(cork.dataset.timelineMoved ?? 0),
      more: !!cork.querySelector('.tv-cork-more'),
      rendered: notes.length,
      dots: cork.querySelectorAll('.tv-dots').length,
      featured: cork.querySelectorAll('.tv-note.featured').length,
      overlaps,
      overflow,
      cols: Number(grid?.dataset.cols),
      rows: Number(grid?.dataset.rows),
      minFont: Math.min(...notes.map((n) => parseFloat(getComputedStyle(n.querySelector('p')).fontSize))),
    };
  });

/** Lo que se sale del escenario o de la ventana (en píxeles del escenario). */
const stageCheck = (page) =>
  page.evaluate(() => {
    const stage = document.querySelector('.tv-stage');
    const k = parseFloat(stage.dataset.scale);
    const [W, H] = [Number(stage.dataset.w), Number(stage.dataset.h)];
    const b = stage.getBoundingClientRect();
    const out = [];
    for (const el of stage.querySelectorAll('*')) {
      // La tira de páginas se desplaza entera (recortada por su marco): cuenta lo de la página que se ve.
      if (el.closest('.tv-strings, .siren, .tv-ticker-track, .tape, .tv-page[aria-hidden="true"]') || el.matches('.tv-pages-track')) continue;
      const r = el.getBoundingClientRect();
      if (!r.width || !r.height) continue;
      if ((r.left - b.left) / k < -2 || (r.top - b.top) / k < -2 || (r.right - b.left) / k > W + 2 || (r.bottom - b.top) / k > H + 2) out.push(String(el.className).split(' ')[0] || el.tagName);
    }
    return {
      k,
      portrait: stage.closest('.tv-screen').classList.contains('portrait'),
      cols: getComputedStyle(document.querySelector('.tv-notes-grid') ?? document.body).gridTemplateColumns.split(' ').length,
      w: b.width,
      h: b.height,
      scroll: [document.documentElement.scrollWidth - innerWidth, document.documentElement.scrollHeight - innerHeight],
      out,
    };
  });

const browser = await chromium.launch();
try {
  // 1. La sala de espera cabe entera a 720p, 1080p y 4K, con el escenario a escala.
  const tvCtx = await browser.newContext({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1, locale: 'es-ES' });
  await tvCtx.addInitScript(() => localStorage.setItem('mc:tv:paged', '0')); // Hace de tele: el tablón en una sola página (en un ordenador saldría por páginas).
  const tv = await tvCtx.newPage();
  const errors = [];
  tv.on('pageerror', (e) => errors.push(e.message));
  await tv.goto(`${BASE}/tv/${code}`);
  await tv.locator('.tv-lobby').waitFor();
  for (const [w, h, k] of [
    [1280, 720, 0.667],
    [1920, 1080, 1],
    [3840, 2160, 2],
  ]) {
    await tv.setViewportSize({ width: w, height: h });
    await tv.waitForTimeout(300);
    const r = await stageCheck(tv);
    assert(Math.abs(r.k - k) < 0.01, `escala ${r.k} a ${w}×${h}`);
    assert(Math.abs(r.w - w) < 2 && Math.abs(r.h - h) < 2, `el escenario ocupa toda la pantalla a ${w}×${h}`);
    assert(r.scroll[0] <= 0 && r.scroll[1] <= 0, `sin desplazamiento a ${w}×${h}: ${r.scroll}`);
    assert(r.out.length === 0, `nada se sale a ${w}×${h}: ${r.out.join(', ')}`);
  }
  await tv.setViewportSize({ width: 1280, height: 720 });
  assert(await tv.locator('.tv-lobby .qr').isVisible(), 'QR grande en la sala de espera');
  // Los botones van bajo el equipo, no en la cabecera: el título del caso se lee entero.
  assert((await tv.locator('.tv-side-col .tv-controls [data-act="tv-help"]').count()) === 1, 'los botones de la tele, bajo el equipo');
  const cut = await tv.evaluate(() => {
    const t = document.querySelector('.tv-case');
    return t.scrollWidth - t.clientWidth;
  });
  assert(cut <= 1, `el título del caso no se corta en la sala de espera (${cut} px)`);

  // 2. Mando a distancia: las flechas pasan por los controles y OK abre la ayuda; Atrás la cierra.
  await tv.keyboard.press('ArrowRight');
  let focused = await tv.evaluate(() => document.activeElement?.getAttribute('data-act'));
  assert(focused, 'la flecha enfoca un control');
  for (let i = 0; i < 6 && focused !== 'tv-help'; i++) {
    await tv.keyboard.press('ArrowRight');
    focused = await tv.evaluate(() => document.activeElement?.getAttribute('data-act'));
  }
  assert(focused === 'tv-help', 'se llega a «Cómo ponerla en la tele» con las flechas');
  await tv.keyboard.press('Enter');
  await tv.locator('.tv-overlay [data-method]').first().waitFor();
  assert((await tv.locator('.tv-overlay [data-method]').count()) === 4, 'cuatro formas de conectar (HDMI, Smart TV, AirPlay, Chromecast)');
  assert((await tv.locator('.tv-overlay').textContent()).includes(`/tv/${code}`), 'la ayuda trae la dirección con el código');
  await tv.keyboard.press('Escape');
  await tv.locator('.tv-overlay').waitFor({ state: 'detached' });

  // 3. Empieza la partida: cada pista nueva sale en grande, legible desde el sofá (≥ 24 px reales a 720p).
  await post({ code, playerId: A, action: { type: 'start' } });
  await tv.locator('.tv-cork').waitFor();
  // Quién hace qué: con la cronología cerrada, cada jugador con roles, su progreso y lo que le queda.
  await tv.locator(`.tv-team[data-team-mode="full"] li[data-player="${A}"]`).waitFor();
  assert((await tv.locator('.tv-team li').count()) === 1, 'solo salen los jugadores con roles');
  assert((await tv.locator('.tv-team .tt-count').textContent()).trim() === `0/${c.tasks.length}`, 'Ana lleva todas las tareas');
  const solved = new Set();
  const solveOne = async () => {
    const t = tasks.order.find((t) => !solved.has(t.id) && t.requires.every((r) => solved.has(r)) && t.reveals.length);
    await post({ code, playerId: A, action: { type: 'solve', taskId: t.id, answer: t.answer } });
    solved.add(t.id);
    return t;
  };
  const t1 = await solveOne();
  const spot = tv.locator(`.tv-spot[data-spot="${t1.reveals[0]}"]`);
  await spot.waitFor({ timeout: 6000 });
  const px = await tv.evaluate(() => {
    const p = document.querySelector('.tv-spot-note p');
    const k = parseFloat(document.querySelector('.tv-stage').dataset.scale);
    return parseFloat(getComputedStyle(p).fontSize) * k;
  });
  assert(px >= 24, `la pista nueva se lee desde el sofá (${px.toFixed(1)} px reales a 720p)`);
  await spot.waitFor({ state: 'detached', timeout: 30000 });
  await tv.locator(`.tv-note[data-note="${t1.reveals[0]}"]`).waitFor();

  // 4. Desde el móvil, Bea tiende un hilo de esa pista a un sospechoso: aviso y hilo rojo en la tele.
  const phoneCtx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 1, locale: 'es-ES' });
  await phoneCtx.addInitScript(
    ([id, name]) => {
      localStorage.setItem('murdercase:session', '{"guest":true}');
      if (!localStorage.getItem('murdercase:v1'))
        localStorage.setItem('murdercase:v1', JSON.stringify({ profile: { guide: 'off', playerId: id, name, lang: 'es', vibrate: false, sound: false }, badges: [], assigned: [] }));
    },
    [B, 'Bea'],
  );
  const phone = await phoneCtx.newPage();
  phone.on('pageerror', (e) => errors.push(`móvil: ${e.message}`));
  await phone.goto(`${BASE}/room/${code}`);
  await phone.locator('.play-head').waitFor();
  await phone.locator('[data-act="briefing-ok"]').click({ timeout: 4000 }).catch(() => {});
  await phone.locator('.tabbar button', { hasText: 'Tablón' }).click();
  const clue = t1.reveals[0];
  const sus = tasks.suspects[1];
  await phone.locator(`[data-clue="${clue}"] [data-act="pin"]`).click();
  await phone.locator(`.pin-picker [data-pin-suspect="${sus}"]`).click();
  await phone.locator(`[data-clue="${clue}"] .note-string.on`).waitFor();
  await tv.locator('.tv-banner[data-banner="pin"]').waitFor({ timeout: 6000 });
  await tv.locator(`.tv-strings [data-string="${clue}>${sus}"]`).waitFor({ state: 'attached', timeout: 6000 });
  assert((await get(code)).pins[clue] === sus, 'el hilo queda guardado en la sala');

  // Bea lo corta desde el móvil y desaparece de la tele.
  await phone.locator(`[data-clue="${clue}"] [data-act="pin"]`).click();
  await phone.locator('.pin-picker [data-act="unpin"]').click();
  await tv.locator(`.tv-strings [data-string="${clue}>${sus}"]`).waitFor({ state: 'detached', timeout: 6000 });

  // 5. Con muchas pistas, sigue siendo una sola página con la letra grande: se quedan las que caben,
  //    ninguna se monta sobre otra ni se sale de su nota, y la partida sigue sin salirse de la pantalla.
  for (let i = 0; i < 12; i++) await solveOne().catch(() => {});
  await tv.reload();
  await tv.locator('.tv-cork .tv-note').first().waitFor();
  await tv.waitForTimeout(800);
  let board;
  for (const [w, h] of [
    [1280, 720],
    [1920, 1080],
    [960, 540],
  ]) {
    await tv.setViewportSize({ width: w, height: h });
    await tv.waitForTimeout(500);
    const r = await stageCheck(tv);
    assert(r.scroll[0] <= 0 && r.scroll[1] <= 0 && r.out.length === 0, `la partida cabe a ${w}×${h}: ${r.out.join(', ')}`);
    board = await boardCheck(tv);
    assert(board.n >= 10, `hay muchas pistas en el tablón (${board.n})`);
    assert(board.rendered === board.n && board.dots === 0, `sin páginas (${board.rendered}/${board.n})`);
    // Letra grande (fase 47D): como mucho 15 notas; de las demás se dice cuántas hay en los móviles.
    assert(board.n <= 15 && board.n + board.hidden + board.moved === boardCount(await get(code)), `las que no caben se cuentan (${board.n} + ${board.hidden} + ${board.moved})`);
    assert(board.hidden === 0 || board.more, 'la etiqueta dice cuántas hay más en los móviles');
    assert(board.overlaps === 0, `ninguna nota se monta sobre otra (${board.overlaps})`);
    assert(board.overflow === 0, `ningún texto se sale de su nota (${board.overflow})`);
    assert(board.minFont >= 28, `la letra más pequeña se lee (${board.minFont} px del escenario)`);
    if (process.env.SHOTS && w === 1920) {
      await tv.locator('.tv-controls.idle').waitFor({ state: 'attached', timeout: 15000 }).catch(() => {});
      await tv.screenshot({ path: 'e2e/shots/tv-tablon-entero.png' });
    }
  }
  // Los hilos siguen llegando a su sospechoso con el tablón lleno.
  const many = t1.reveals[0];
  await post({ code, playerId: B, action: { type: 'pin', clueId: many, suspectId: sus } });
  await tv.locator(`.tv-strings [data-string="${many}>${sus}"]`).waitFor({ state: 'attached', timeout: 6000 });

  // 6. /tv sin código: se escribe con el mando y lleva a la sala.
  await tv.goto(`${BASE}/tv`);
  await tv.locator('#tv-code').waitFor();
  await tv.keyboard.type(code.toLowerCase());
  await tv.keyboard.press('Enter');
  await tv.waitForURL(`**/tv/${code}`);
  await tv.locator('.tv-cork').waitFor();

  // 7. Modo ligero: por defecto en una Smart TV, sin animaciones.
  const smart = await browser.newContext({ viewport: { width: 1280, height: 720 }, userAgent: 'Mozilla/5.0 (SMART-TV; Linux; Tizen 6.0) AppleWebKit/537.36 (KHTML, like Gecko) SamsungBrowser/4.0 Chrome/76.0.3809.146 TV Safari/537.36', locale: 'es-ES' });
  const stv = await smart.newPage();
  await stv.goto(`${BASE}/tv/${code}`);
  await stv.locator('.tv-screen.lite .tv-cork').waitFor();
  const anim = await stv.evaluate(() => getComputedStyle(document.querySelector('.tv-note')).animationName);
  assert(anim === 'none', `en modo ligero las notas no se mueven (${anim})`);
  assert((await stv.locator('.tv-ticker').count()) === 0, 'en la tele no hay cinta de radio (sitio para la letra)');
  await stv.locator('[data-act="tv-lite"]').click();
  await stv.locator('.tv-screen:not(.lite)').waitFor();
  // La tele pone la música policiaca (y se puede quitar desde sus botones).
  await stv.waitForFunction(() => globalThis.__mcMusic?.().playing, null, { timeout: 8000 });
  await stv.locator('[data-act="tv-music"][aria-pressed="true"]').waitFor();
  // Abrir la app en la tele: sin pedir cuenta, directa al tablón; ofrece volver a la sala de antes.
  await stv.goto(BASE);
  await stv.waitForURL(/\/tv$/);
  await stv.locator('.tv-enter').waitFor();
  assert(!(await stv.locator('.auth-card').count()), 'la tele no pide iniciar sesión');
  await stv.locator(`[data-act="tv-last"]`, { hasText: code }).waitFor();
  // El enlace (o el QR) de una sala abre su tablón.
  await stv.goto(`${BASE}/room/${code}`);
  await stv.waitForURL(`**/tv/${code}`);
  await stv.locator('.tv-cork').waitFor();
  // «No es una tele»: vuelve a la app normal y se recuerda.
  await stv.goto(`${BASE}/tv`);
  await stv.locator('[data-act="not-tv"]').click();
  await stv.locator('.auth-card').waitFor();
  await stv.reload();
  await stv.locator('.auth-card').waitFor();
  await smart.close();
  // En un portátil (HDMI) no se adivina: el acceso ofrece «Esta pantalla es la tele», y se recuerda.
  const laptop = await browser.newContext({ viewport: { width: 1280, height: 720 }, locale: 'es-ES' });
  const lap = await laptop.newPage();
  await lap.goto(BASE);
  await lap.locator('.auth-card').waitFor();
  await lap.locator('[data-act="as-tv"]').click();
  await lap.waitForURL(/\/tv$/);
  await lap.goto(BASE);
  await lap.waitForURL(/\/tv$/);
  await lap.locator('.tv-enter').waitFor();
  // Un ordenador que hace de tablón también va por páginas: se pasan con Av Pág / Re Pág o arrastrando con el ratón.
  await lap.goto(`${BASE}/tv/${code}`);
  await lap.locator('.tv-paged[data-page="1"] .tv-cork.straight .tv-note').first().waitFor();
  await lap.keyboard.press('PageDown');
  await lap.locator('.tv-paged[data-page="2"]').waitFor({ timeout: 3000 });
  const lb = await lap.locator('.tv-pages').boundingBox();
  await lap.mouse.move(lb.x + lb.width * 0.3, lb.y + lb.height / 2);
  await lap.mouse.down();
  await lap.mouse.move(lb.x + lb.width * 0.8, lb.y + lb.height / 2, { steps: 8 });
  await lap.mouse.up();
  await lap.locator('.tv-paged[data-page="1"]').waitFor({ timeout: 3000 });
  await lap.waitForTimeout(800); // que acabe de deslizarse
  const lr = await stageCheck(lap);
  assert(lr.out.length === 0 && lr.scroll[0] <= 0 && lr.scroll[1] <= 0, `en el ordenador, la página cabe entera: ${lr.out.join(', ')}`);
  await laptop.close();

  // 8. Un iPad que abre el enlace de la sala pregunta para qué es. «Tablón»: hace de tele, de pie o tumbado.
  const ipadCtx = await browser.newContext({ ...devices['iPad Pro 11'], locale: 'es-ES' });
  const ipad = await ipadCtx.newPage();
  ipad.on('pageerror', (e) => errors.push(`iPad: ${e.message}`));
  await ipad.goto(`${BASE}/join/${code}`);
  await ipad.locator('[data-screen-choice]').waitFor();
  assert((await ipad.locator('[data-screen-choice] h2').textContent()).includes('iPad'), 'la pregunta nombra el iPad');
  await ipad.locator('[data-screen="board"]').click();
  await ipad.waitForURL(`**/tv/${code}`);
  // Un iPad que hace de tablón lo reparte en páginas más grandes, con pestañas, que pasan solas y se deslizan.
  await ipad.locator('.tv-screen.portrait .tv-paged[data-page="1"] .tv-cork .tv-note').first().waitFor();
  await ipad.waitForTimeout(800);
  const pages = Number(await ipad.locator('.tv-paged').getAttribute('data-pages'));
  const boards = await ipad.locator('.tv-tab[data-page-tab^="board-"]').count();
  assert(pages >= 3 && boards >= 2 && (await ipad.locator('.tv-tab').count()) === pages, `una pestaña por página (${boards} del tablón de ${pages})`);
  let r = await stageCheck(ipad);
  let b2 = await boardCheck(ipad);
  assert(r.portrait && b2.n <= 6 && b2.rendered === b2.n && b2.overlaps === 0 && b2.overflow === 0, `de pie, pocas pistas por página y sin montarse (${b2.rendered})`);
  assert(r.scroll[0] <= 0 && r.scroll[1] <= 0 && r.out.length === 0, `de pie, la página cabe entera: ${r.out.join(', ')}`);
  const pagedFont = b2.minFont;
  // Pasa sola…
  await ipad.locator('.tv-paged[data-page="2"]').waitFor({ timeout: 20000 });
  // …y se desliza con el dedo (toques de verdad): a la izquierda, la siguiente; a la derecha, vuelve.
  const touch = await ipadCtx.newCDPSession(ipad);
  const swipe = async (x0, x1, y0, y1 = y0) => {
    await touch.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: x0, y: y0 }] });
    for (let i = 1; i <= 10; i++) await touch.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: x0 + ((x1 - x0) * i) / 10, y: y0 + ((y1 - y0) * i) / 10 }] });
    await touch.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  };
  const vp = await ipad.locator('.tv-pages').boundingBox();
  const [xl, xr, ym] = [vp.x + vp.width * 0.2, vp.x + vp.width * 0.8, vp.y + vp.height * 0.5];
  await swipe(xr, xl, ym);
  await ipad.locator('.tv-paged[data-page="3"]').waitFor({ timeout: 3000 });
  await swipe(xl, xr, ym);
  await ipad.locator('.tv-paged[data-page="2"]').waitFor({ timeout: 3000 });
  await swipe(xl, xl + 30, ym, ym + 200); // casi en vertical: no pasa
  await ipad.waitForTimeout(700);
  assert((await ipad.locator('.tv-paged').getAttribute('data-page')) === '2', 'un gesto vertical no pasa la página');
  // Las pestañas llevan a su página: la pista más antigua está en la última del tablón, con su hilo por encima
  // de las notas, que sale justo de la chincheta.
  await ipad.locator(`[data-page-tab="board-${boards}"]`).click();
  const str = ipad.locator(`.tv-page[aria-hidden="false"] .tv-cork.straight .tv-strings [data-string="${many}>${sus}"]`);
  await str.waitFor({ state: 'attached', timeout: 6000 });
  await ipad.waitForTimeout(700);
  const gap = await ipad.evaluate((id) => {
    const page = document.querySelector('.tv-page[aria-hidden="false"]');
    const c = (el) => {
      const b = el.getBoundingClientRect();
      return [b.left + b.width / 2, b.top + b.height / 2];
    };
    const [hx, hy] = c(page.querySelector(`[data-string^="${id}>"] .head`));
    const [px, py] = c(page.querySelector(`[data-note="${id}"] .pin`));
    return Math.hypot(hx - px, hy - py);
  }, many);
  assert(gap < 4, `el hilo sale de la chincheta (${gap.toFixed(1)} px)`);
  assert((await str.locator('path').getAttribute('d')).includes('Q'), 'en el iPad el hilo va tendido, con su comba');
  await ipad.locator('[data-page-tab="team"]').click();
  await ipad.locator(`.tv-page[aria-hidden="false"] .tv-team li[data-player="${A}"]`).waitFor();
  await ipad.waitForTimeout(800);
  r = await stageCheck(ipad);
  assert(r.out.length === 0, `la página del equipo cabe: ${r.out.join(', ')}`);
  // Tumbado: algo más de pistas por página, y tampoco se monta nada.
  await ipad.locator('[data-page-tab="board-1"]').click();
  await ipad.setViewportSize({ width: 1194, height: 834 });
  await ipad.waitForTimeout(900);
  r = await stageCheck(ipad);
  b2 = await boardCheck(ipad);
  assert(!r.portrait && b2.n <= 8 && b2.rendered === b2.n && b2.overlaps === 0 && b2.overflow === 0, `tumbado, por páginas y sin montarse (${b2.rendered})`);
  assert(r.scroll[0] <= 0 && r.scroll[1] <= 0 && r.out.length === 0, `tumbado, la página cabe entera: ${r.out.join(', ')}`);
  const pagedFontWide = b2.minFont;
  // Se puede volver al tablón de una sola página (y se recuerda).
  await ipad.mouse.move(300, 300);
  await ipad.locator('[data-act="tv-paged"]').click();
  await ipad.locator('.tv-paged').waitFor({ state: 'detached' });
  await ipad.locator('.tv-cork .tv-note').first().waitFor();
  await ipad.waitForTimeout(800);
  r = await stageCheck(ipad);
  b2 = await boardCheck(ipad);
  assert(!r.portrait && b2.cols >= b2.rows, `tumbado, al menos tantas columnas como filas (${b2.cols}×${b2.rows})`);
  assert(b2.rendered === b2.n && b2.overlaps === 0 && b2.overflow === 0, `tumbado, las notas sin montarse`);
  assert(r.scroll[0] <= 0 && r.scroll[1] <= 0 && r.out.length === 0, `tumbado cabe entero: ${r.out.join(', ')}`);
  // Fase 47: en una sola página van titulares (letra grande); por páginas, el texto entero.
  assert(await ipad.locator('.tv-cork.heads').count(), 'en una sola página, cada nota lleva su titular');
  assert(b2.minFont >= 28 && b2.minFont >= pagedFontWide, `los titulares se leen (${b2.minFont} px; por páginas, ${pagedFontWide} px)`);
  await ipad.setViewportSize({ width: 834, height: 1194 });
  await ipad.waitForTimeout(800);
  r = await stageCheck(ipad);
  b2 = await boardCheck(ipad);
  assert(r.portrait && b2.rows >= b2.cols, `de pie, el tablón tiene al menos tantas filas como columnas (${b2.cols}×${b2.rows})`);
  assert(b2.rendered === b2.n && b2.overlaps === 0 && b2.overflow === 0, `de pie, las notas sin montarse`);
  assert(r.scroll[0] <= 0 && r.scroll[1] <= 0 && r.out.length === 0, `de pie cabe entero: ${r.out.join(', ')}`);
  assert(b2.minFont >= 28 && b2.minFont >= pagedFont, `de pie, los titulares se leen (${b2.minFont} px; por páginas, ${pagedFont} px)`);
  assert(await ipad.locator('.tv-strings').count(), 'los hilos también se dibujan en el iPad');
  await ipad.reload();
  await ipad.locator('.tv-cork .tv-note').first().waitFor();
  assert((await ipad.locator('.tv-paged').count()) === 0, 'se recuerda el tablón de una sola página');
  const ctlH = await ipad.evaluate(() => document.querySelector('[data-act="tv-help"]').getBoundingClientRect().height);
  assert(ctlH >= 44, `los botones se pueden tocar con el dedo en el iPad (${ctlH.toFixed(0)} px)`);
  // Se recuerda: volver a abrir el enlace lleva directo al tablón, sin preguntar.
  await ipad.goto(`${BASE}/join/${code}`);
  await ipad.waitForURL(`**/tv/${code}`);
  // «Usar como jugador» lo convierte en un móvil más: pide nombre para unirse.
  await ipad.mouse.move(300, 300);
  await ipad.locator('[data-act="tv-as-player"]').click();
  await ipad.waitForURL(`**/join/${code}`);
  await ipad.locator('.auth-card, .join-gate').first().waitFor();
  assert((await ipad.locator('[data-screen-choice]').count()) === 0, 'como jugador ya no pregunta');
  await ipadCtx.close();
  // Un iPad que eligió ser jugador puede pasar a tablón desde la sala de espera (y deja de contar como jugador).
  const code2 = (await post({ playerId: `${A}-2`, action: { type: 'create', caseRef: { id: 'europa-1' }, name: 'Ana' } })).state.code;
  const ipad2Ctx = await browser.newContext({ ...devices['iPad Pro 11'], locale: 'es-ES' });
  await ipad2Ctx.addInitScript(() => {
    localStorage.setItem('murdercase:session', '{"guest":true}');
    if (!localStorage.getItem('murdercase:v1'))
      localStorage.setItem('murdercase:v1', JSON.stringify({ profile: { guide: 'off', playerId: 'ipad-e2e-' + Math.random().toString(36).slice(2), name: 'Iris', lang: 'es', vibrate: false, sound: false }, badges: [], assigned: [] }));
  });
  const ipad2 = await ipad2Ctx.newPage();
  ipad2.on('pageerror', (e) => errors.push(`iPad 2: ${e.message}`));
  await ipad2.goto(`${BASE}/join/${code2}`);
  await ipad2.locator('[data-screen="player"]').click();
  await ipad2.locator('.join-gate button.btn-primary').click();
  await ipad2.locator('[data-act="as-board"]').waitFor();
  assert((await get(code2)).players.length === 2, 'el iPad se ha unido como jugador');
  await ipad2.locator('[data-act="as-board"]').click();
  await ipad2.waitForURL(`**/tv/${code2}`);
  await ipad2.locator('.tv-lobby').waitFor();
  assert((await get(code2)).players.length === 1, 'como tablón ya no ocupa sitio de jugador');
  await ipad2Ctx.close();
  // En un móvil nunca se pregunta, ni se ofrece hacer de tele.
  const phone2 = await browser.newPage({ ...devices['iPhone 13'], locale: 'es-ES' });
  await phone2.goto(`${BASE}/join/${code}`);
  await phone2.locator('.auth-card, .join-gate').first().waitFor();
  assert((await phone2.locator('[data-screen-choice]').count()) === 0, 'el móvil no pregunta');
  assert((await phone2.locator('[data-act="as-tv"]').count()) === 0, 'el móvil no ofrece hacer de tele');
  await phone2.close();

  assert(errors.length === 0, `errores de página: ${errors.join(' | ')}`);
  console.log(`OK: tele a 720p/1080p/4K sin desbordes, pista en grande (${px.toFixed(0)} px), hilo desde el móvil, ${board.n} pistas a la vez en ${board.cols}×${board.rows}, mando, /tv, modo ligero, música, la tele entra sin cuenta (o el portátil, si se le dice) e iPad y ordenador (tablón por páginas que pasan solas y se deslizan, hilos desde la chincheta, o una sola página; o jugador).`);
} finally {
  await browser.close();
  await vite.close();
}
