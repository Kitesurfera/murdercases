// Resuelve en la interfaz las tareas de balística (fases 16 y 70), como lo haría un jugador.
//  Trayectorias: girar cada varilla hasta el arañazo, llevar al tirador al cruce de los láseres y probar posturas; con
//  ventana, dar la vuelta al cristal (por dónde saltó) y repasar las grietas (cuáles se paran).
//  Distancia de disparo: frotar con la gasa y disparar a la piel de prueba a la misma distancia.
// Lo usan e2e/ballistics.mjs, la Academia y la partida completa.
import { carry } from './bloodSolver.mjs';

/** Punto de un SVG → pantalla (con su matriz real: vale aunque el dibujo no llene la caja). */
async function onScreen(svg, x, y) {
  return svg.evaluate((el, [a, b]) => {
    const m = el.getScreenCTM();
    return [m.a * a + m.c * b + m.e, m.b * a + m.d * b + m.f];
  }, [x, y]);
}

/** Gira la varilla de un orificio hasta ponerla en su arañazo. */
async function turnRod(page, sheet, n, { manual, assert }) {
  const box = sheet.locator(`[data-scrape="${n}"]`);
  await box.waitFor({ timeout: 6000 });
  const svg = box.locator('svg').first();
  // En el centro: en la Academia la barra de abajo taparía el borde de la foto
  await svg.evaluate((el) => el.scrollIntoView({ block: 'center' }));
  const goal = (Number(await box.getAttribute('data-goal')) * Math.PI) / 180;
  const at = (a) => onScreen(svg, Math.cos(a) * 60, -Math.sin(a) * 60);
  await page.mouse.move(...(await at(goal + 1.6)));
  await page.mouse.down();
  await page.mouse.move(...(await at(goal + 0.9)), { steps: 3 });
  await page.mouse.up();
  assert((await box.getAttribute('data-ok')) === '0', 'fuera del arañazo no encaja');
  await page.mouse.move(...(await at(goal + 0.9)));
  await page.mouse.down();
  await page.mouse.move(...(await at(goal + (manual ? 0.05 : 0.1))), { steps: 5 });
  await page.mouse.up();
  await sheet.locator(`[data-scrape="${n}"][data-ok="1"]`).waitFor({ timeout: 3000 });
}

export async function solveTrajectory(page, task, lay, spot, B, { shot, label, check3d = false, assert }) {
  const sheet = page.locator('.sheet');
  const manual = task.gun.calc === 'manual';
  const [posture, side, first] = task.answer.split('-');
  // 1. Las varillas
  for (const [i, h] of lay.holes.entries()) {
    if (i === 1) await shot(page, `${label}-1-varilla`);
    await turnRod(page, sheet, h.n, { manual, assert });
  }
  // 2. El tirador: postura, y arrastrarlo al cruce
  const gun = sheet.locator('.bpa.gun');
  await sheet.locator(`.bpa.gun[data-lit="${lay.holes.length}"] [data-q="posture"]`).waitFor({ timeout: 5000 });
  await sheet.locator(`[data-q="posture"] [data-opt="${posture}"]`).click();
  await carry(page, sheet.locator('.r3'), spot);
  assert((await gun.getAttribute('data-near')) === '1', 'el tirador está en el cruce de los láseres');
  const truth = posture === task.gun.posture;
  if (!manual) assert((Number(await sheet.locator('[data-hits]').getAttribute('data-hits')) === lay.holes.length) === truth, 'los láseres dan todos en la pistola solo con la postura buena');
  await shot(page, `${label}-2-tirador`);
  if (check3d) await room3d(page, sheet, lay, { shot, label, assert });
  await sheet.locator('[data-act="pose-ok"]').click();
  // 3. El cristal
  if (lay.glass) {
    const pane = sheet.locator('.gun-pane');
    await pane.waitFor({ timeout: 4000 });
    if (await pane.locator('svg[data-crater="0"]').count()) await sheet.locator('[data-act="flip"]').click();
    await pane.locator('svg[data-crater="1"]').waitFor({ timeout: 3000 });
    const face = await sheet.locator('[data-glass]').getAttribute('data-glass');
    assert((face === 'out' ? 'in' : 'out') === task.gun.glass.from, 'el lado que saltó dice desde dónde se disparó');
    await sheet.locator(`[data-q="side"] [data-opt="${side}"]`).click();
    // Pasar el dedo por una grieta que se para
    const i = lay.glass.cracks.findIndex((c) => c.stopped);
    const c = lay.glass.cracks[i];
    const [px, py] = c.pts[c.pts.length - 1];
    const s = pane.locator('svg').first();
    await s.scrollIntoViewIfNeeded();
    await page.mouse.click(...(await onScreen(s, (face === 'in' ? px : lay.glass.w - px) * 100, (lay.glass.h - py) * 100)));
    assert(Number(await sheet.locator('[data-lit].gore-hits').getAttribute('data-lit')) >= 1, 'la grieta se ilumina');
    await s.evaluate((el) => el.scrollIntoView({ block: 'center' }));
    await shot(page, `${label}-3-grieta`);
    await sheet.locator(`[data-q="first"] [data-opt="${first}"]`).click();
    await shot(page, `${label}-3-cristal`);
    await sheet.locator('[data-act="check"]').click();
  }
  await sheet.locator('.revealed').waitFor({ timeout: 5000 });
}

async function room3d(page, sheet, lay, { shot, label, assert }) {
  await sheet.locator('[data-act="gun-3d"]').click();
  // model-viewer solo carga el modelo cuando está a la vista.
  await sheet.locator('model-viewer[data-gun="1"]').scrollIntoViewIfNeeded();
  await page.waitForFunction(() => document.querySelector('model-viewer[data-gun="1"]')?.loaded === true, null, { timeout: 30000 });
  const parts = await page.evaluate(() => {
    const names = [];
    window.__gunRoom.traverse((o) => names.push(o.name));
    return { rods: names.filter((n) => n === 'varilla').length, lasers: names.filter((n) => n === 'laser').length, glass: names.includes('cristal'), shooter: names.includes('tirador') };
  });
  assert(parts.rods === lay.holes.length && parts.lasers === lay.holes.length && parts.shooter, `escena 3D con varillas, láseres y tirador (${JSON.stringify(parts)})`);
  assert(parts.glass === !!lay.glass, 'la ventana solo si la tarea la lleva');
  if (!process.env.BASE_URL) {
    const usdz = await page.evaluate(async () => {
      const { USDZExporter } = await import('/node_modules/three/examples/jsm/exporters/USDZExporter.js');
      return (await new USDZExporter().parseAsync(window.__gunRoom)).byteLength;
    });
    assert(usdz > 10000, `USDZ con el láser (${usdz} bytes)`);
    console.log(`Trayectorias: escena con varillas y láser para AR Quick Look (${Math.round(usdz / 1024)} KB)`);
  }
  await sheet.locator('model-viewer[data-gun="1"]').scrollIntoViewIfNeeded();
  await shot(page, `${label}-3d`);
}

export async function solveGunshot(page, task, lay, B, { shot, label, assert }) {
  const sheet = page.locator('.sheet');
  const manual = task.range.calc === 'manual';
  // 1. La gasa: se frota de lado a lado
  const photo = sheet.locator('.gauze-photo');
  await photo.waitFor();
  await photo.evaluate((el) => el.scrollIntoView({ block: 'center' }));
  await page.waitForTimeout(300);
  const [, , W] = (await photo.getAttribute('viewBox')).split(' ').map(Number);
  await page.mouse.move(...(await onScreen(photo, W * 0.26, 0)));
  await page.mouse.down();
  for (let i = 0; i < 12 && (await photo.count()); i++) {
    if (Number(await photo.getAttribute('data-wipe', { timeout: 1000 }).catch(() => 1)) >= 1) break;
    if (i === 3) await shot(page, `${label}-1-gasa`);
    await page.mouse.move(...(await onScreen(photo, (i % 2 ? 1 : -1) * W * 0.2, (i % 3) * 3 - 3)), { steps: 4 });
  }
  await page.mouse.up();
  await sheet.locator('.gsr-found').waitFor({ timeout: 4000 });
  assert((await sheet.locator('[data-kind]').getAttribute('data-kind')) === lay.kind, 'lo que queda tras la gasa');
  // 2. Disparos de prueba: primero uno que no es y luego el bueno
  const range = sheet.locator('.gun-range');
  const go = async (id) => {
    await range.evaluate((el) => el.scrollIntoView({ block: 'center' }));
    const b = await range.locator(`[data-stop="${id}"]`).boundingBox();
    await page.mouse.click(b.x + b.width / 2, b.y + b.height * 0.7);
    await sheet.locator(`.gun-range[data-at="${id}"]`).waitFor({ timeout: 2000 });
    await sheet.locator('[data-act="fire"]').click();
    await sheet.locator(`.gun-halves[data-fired="${id}"]`).waitFor({ timeout: 2000 });
  };
  const truth = B.rangeAnswer(task.range);
  const other = task.options.map((o) => o.id).find((id) => id !== truth);
  await go(other);
  if (!manual) assert((await sheet.locator('[data-like]').getAttribute('data-like')) !== '2', 'a otra distancia no se parecen');
  await shot(page, `${label}-2-distinto`);
  await go(truth);
  if (!manual) assert((await sheet.locator('[data-like]').getAttribute('data-like')) === '2', 'a la misma distancia son iguales');
  await page.waitForTimeout(450);
  await shot(page, `${label}-3-igual`);
  if (task.answer !== truth) await go(task.answer);
  await sheet.locator('[data-act="check"]').click();
  await sheet.locator('.revealed').waitFor({ timeout: 5000 });
}
