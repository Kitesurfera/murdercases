// Prueba de la fotografía forense en la lente RA (fase 45C), con la cámara falsa de Chromium y el giroscopio simulado.
// El criminalista abre la lente desde la tarea de «Viento de levante», se mueve tocando el plano y apunta el móvil:
// una foto mala (agachado, el plano general no vale), el general desde una esquina y, por marcador, el plano medio y
// el detalle asomado por encima de la prueba con la escala al lado. Las fotos van a la tarea, que se resuelve sola.
// Uso: `npm run dev` y luego `npm run e2e:photo-lens` (SHOTS=1 para fotos).
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
import { createServer } from 'vite';

const { chromium } = createRequire(import.meta.url)('playwright');
const BASE = process.env.BASE_URL ?? 'http://127.0.0.1:5173';
const SHOTS = new URL('./shots/', import.meta.url).pathname;
mkdirSync(SHOTS, { recursive: true });
const DEG = Math.PI / 180;

const post = async (body) =>
  (await fetch(`${BASE}/api/game`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })).json();
function assert(c, m) {
  if (!c) throw new Error(`ASSERT: ${m}`);
}

const vite = await createServer({ server: { middlewareMode: true, hmr: false }, appType: 'custom', logLevel: 'silent' });
const { buildCase } = await vite.ssrLoadModule('/src/game/catalog.ts');
const { STRINGS } = await vite.ssrLoadModule('/src/i18n/strings.ts');
const { REACH, EYE_STAND } = await vite.ssrLoadModule('/src/ar/lensPose.ts');
await vite.close();

const lang = 'es';
const ref = { id: 'viento-levante' };
const c = buildCase(ref, lang);
const task = c.tasks.find((t) => t.kind === 'photo');
const A = `lens-photo-${Date.now().toString(36)}`;
const code = (await post({ playerId: A, action: { type: 'create', caseRef: ref, name: 'Ana' } })).state.code;
await post({ code, playerId: `${A}-b`, action: { type: 'join', name: 'Bea' } });
for (const r of ['inspector', 'forensic', 'csi', 'interrogator', 'analyst', 'archivist']) await post({ code, playerId: A, action: { type: 'role', role: r, take: true } });
await post({ code, playerId: A, action: { type: 'start' } });
const answers = { [c.tasks.find((t) => t.kind === 'diorama').id]: '6142', 'vl-c1': ['epoxy', 'spatula', 'rope'] };
for (const req of task.requires ?? []) {
  for (const pre of c.tasks.find((x) => x.id === req).requires ?? []) await post({ code, playerId: A, action: { type: 'solve', taskId: pre, answer: answers[pre] } });
  await post({ code, playerId: A, action: { type: 'solve', taskId: req, answer: answers[req] } });
}

const browser = await chromium.launch({ args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'] });
try {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 1, locale: 'es-ES', permissions: ['camera', 'accelerometer', 'gyroscope', 'magnetometer'] });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.addInitScript((id) => {
    localStorage.setItem('murdercase:session', '{"guest":true}');
    localStorage.setItem('murdercase:v1', JSON.stringify({ profile: { guide: 'off', playerId: id, name: 'Ana', lang: 'es', vibrate: false }, badges: [], assigned: [] }));
  }, A);
  const shot = process.env.SHOTS ? (name) => page.screenshot({ path: `${SHOTS}lens-${name}.png` }) : async () => {};
  await page.goto(`${BASE}/room/${code}?ar=1`);
  await page.locator('.play-head').waitFor();
  await page.locator('[data-act="briefing-ok"]').click({ timeout: 4000 }).catch(() => {});
  await page.locator('.role-chips .chip', { hasText: STRINGS[lang].roles.csi }).click();
  await page.locator(`.task-card.open[data-task="${task.id}"]`).click();
  const sheet = page.locator('.sheet');
  await sheet.locator('.photo-task').waitFor();
  const progress = () => sheet.locator('.pt-progress').getAttribute('data-progress');

  // La lente: la cámara de verdad de fondo y el móvil apuntando al frente
  await sheet.locator('[data-act="photo-lens"]').click();
  const lens = page.locator('.photo-lens');
  await lens.waitFor();
  const orient = (alpha, beta) =>
    page.evaluate(
      ([a, b]) => {
        for (let i = 0; i < 18; i++) window.dispatchEvent(new DeviceOrientationEvent('deviceorientation', { alpha: a, beta: b, gamma: 0 }));
      },
      [alpha, beta],
    );
  await orient(0, 90);
  await page.locator('.photo-lens[data-ready="1"]').waitFor();
  await page.waitForFunction(() => window.__viewer && window.__photoLens && window.__viewer.markers.length > 0, null, { timeout: 60000 });
  await page.waitForTimeout(600);
  const lensInfo = () => page.evaluate(() => ({ feet: window.__photoLens.pos(), cam: window.__photoLens.cam(), base: window.__photoLens.base() }));

  /** Apunta el móvil a un punto de la habitación (se vuelve a apuntar: al mirar abajo, uno se asoma y la cámara se mueve). */
  async function aim(at) {
    for (let k = 0; k < 3; k++) {
      const { cam, base } = await lensInfo();
      const dx = at[0] - cam[0];
      const dz = at[2] - cam[2];
      const rho = Math.atan2(dx, -dz) / DEG;
      const down = Math.atan2(cam[1] - at[1], Math.hypot(dx, dz)) / DEG;
      await orient(-(base + rho), 90 - down);
      await page.waitForTimeout(220);
    }
  }
  /** Toca el plano en un punto (metros) y espera a llegar. */
  async function walk(x, z) {
    const pt = await page.evaluate(
      ([x, z]) => {
        const p = new DOMPoint(x, z).matrixTransform(document.querySelector('.pl-map').getScreenCTM());
        return { x: p.x, y: p.y };
      },
      [x, z],
    );
    await page.mouse.click(pt.x, pt.y);
    await page.waitForTimeout(100);
    await page.waitForFunction(() => !window.__photoLens.walking(), null, { timeout: 20000 });
    await page.waitForTimeout(200);
    return (await lensInfo()).feet;
  }
  const zoom = (mm) => lens.locator('.dv-zoom input').fill(String(mm));
  const fire = async () => {
    await page.waitForTimeout(350);
    await lens.locator('[data-act="shutter"]').click();
    await page.waitForTimeout(450);
    return page.evaluate(() => window.__lastShot);
  };

  const marks = await page.evaluate(() => {
    const v = window.__viewer;
    return v.markers.map((m) => {
      const f = v.room.worldToLocal(m.focus.clone());
      return { n: m.n, f: [f.x, f.z] };
    });
  });
  const want = marks.filter((m) => task.marks.includes(m.n));
  assert(want.length === task.marks.length, 'están todos los marcadores pedidos');
  assert((await lens.locator('.pl-map .pl-tent').count()) === marks.length, 'el plano enseña los marcadores');
  assert((await lens.locator('.pl-hint').textContent()).includes('plano'), 'la lente explica cómo moverse');
  const cx = want.reduce((a, m) => a + m.f[0], 0) / want.length;
  const cz = want.reduce((a, m) => a + m.f[1], 0) / want.length;

  // Una mala: el plano general agachado no vale (no es la altura de los ojos)
  await zoom(24);
  await lens.locator('[data-act="crouch"]').click();
  await page.waitForTimeout(800);
  await aim([cx, 0.1, cz]);
  await shot('1-agachado');
  const bad = await fire();
  assert(!bad.verdict.ok && bad.verdict.problems.includes('height'), `agachado, el general no vale (${bad.verdict.problems})`);
  await lens.locator('.pl-verdict[data-ok="0"]').waitFor();
  assert((await progress()).startsWith('0/'), 'la foto mala no cuenta');
  await lens.locator('[data-act="crouch"]').click();
  await page.waitForTimeout(800);

  // El plano general: de esquina en esquina hasta que salen todos
  const half = 1.8;
  const k = half - 0.45;
  const seen = new Set();
  for (const [x, z] of [[k, k], [-k, k], [k, -k], [-k, -k]]) {
    await walk(x, z);
    await aim([cx, 0.1, cz]);
    const s = await fire();
    if (s.verdict.ok) s.verdict.covers.forEach((n) => seen.add(n));
    if (task.marks.every((n) => seen.has(n))) break;
  }
  assert(task.marks.every((n) => seen.has(n)), `el plano general enseña los marcadores (${[...seen]})`);
  await shot('2-general');

  // Por cada marcador: el plano medio a metro y pico y el detalle asomado por encima, con la escala al lado
  for (const m of want) {
    const [x, z] = m.f;
    await zoom(45);
    let ok = false;
    for (let a = 0; a < 360 && !ok; a += 45) {
      await walk(x + Math.sin(a * DEG) * 1.3, z - Math.cos(a * DEG) * 1.3);
      await aim([x, 0, z]);
      const s = await fire();
      ok = s.verdict.ok && s.verdict.kind === 'mid' && s.verdict.n === m.n;
    }
    assert(ok, `plano medio del marcador ${m.n}`);
    if (m === want[0]) await shot('3-medio');

    await zoom(60);
    let done = false;
    for (let a = 0; a < 360 && !done; a += 30) {
      const feet = await walk(x + Math.sin(a * DEG) * 0.45, z - Math.cos(a * DEG) * 0.45);
      const D = Math.hypot(x - feet.x, z - feet.z);
      if (D < 0.2 || D > 0.75) continue;
      // Mirando hacia la prueba y casi en vertical: la cámara se asoma por encima
      const { base } = await lensInfo();
      const rho = Math.atan2(x - feet.x, -(z - feet.z)) / DEG;
      await orient(-(base + rho), Math.atan((D - REACH) / EYE_STAND) / DEG);
      await page.waitForTimeout(350);
      // La escala, tocando el suelo un poco por debajo del centro del encuadre
      await lens.locator('[data-act="scale"]').click();
      let placed = false;
      for (const [ox, oy] of [[0, 70], [0, -70], [70, 0], [-70, 0], [0, 100]]) {
        await page.touchscreen.tap(195 + ox, 422 + oy);
        await page.waitForTimeout(250);
        if ((await lens.locator('[data-act="scale"]').getAttribute('aria-pressed')) === 'false') {
          placed = true;
          break;
        }
      }
      if (!placed) {
        await lens.locator('[data-act="scale"]').click();
        continue;
      }
      const s = await fire();
      done = s.verdict.ok && s.verdict.kind === 'detail' && s.verdict.n === m.n;
      if (!done) console.log(`  detalle ${m.n} desde ${a}°: ${s.verdict.kind} ${s.verdict.n} ${s.verdict.problems}`);
    }
    assert(done, `detalle del marcador ${m.n}`);
    if (m === want[0]) await shot('4-detalle');
  }

  // Reportaje completo: la lente se cierra sola y la tarea queda resuelta
  await lens.waitFor({ state: 'detached', timeout: 10000 });
  await sheet.locator('.notice.good').waitFor({ timeout: 10000 });
  const total = task.marks.length * 3;
  assert((await progress()) === `${total}/${total}`, 'reportaje completo');
  await sheet.locator('.photo-wall .polaroid').first().waitFor();
  assert((await sheet.locator('.photo-wall .polaroid').count()) === 1 + 2 * task.marks.length, 'la pared de fotos tiene el reportaje');
  await page.waitForFunction(() => [...document.querySelectorAll('.photo-wall .polaroid')].every((p) => p.dataset.ready === '1'), null, { timeout: 30000 });
  await shot('5-hecho');
  const state = (await (await fetch(`${BASE}/api/game?code=${code}`)).json()).state;
  assert(state.solved[task.id], 'la tarea queda resuelta en el servidor');
  assert(!state.errs?.[task.id], 'las fotos malas no cuentan como fallo');
  assert(errors.length === 0, `sin errores en la página: ${errors.join(' | ')}`);
  console.log(`OK: reportaje en la lente RA · ${(state.photos?.[task.id] ?? []).length} fotos guardadas`);
} finally {
  await browser.close();
}
