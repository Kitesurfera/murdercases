// Resuelve en la interfaz las tareas de balística (fase 16), como lo haría un jugador.
//  Trayectorias: varillas en los orificios (y lectura del inclinómetro si toca), láseres, punto del tirador,
//  alturas del cañón, postura y, con ventana, el lado (por el cráter) y el primer orificio.
//  Distancia de disparo: lo que se ve alrededor de la herida, calibre sobre el tatuaje, interpolación e informe.
// Lo usan e2e/ballistics.mjs y la partida completa.

const DEG = Math.PI / 180;

/** Punto (x, z) de la planta o (x, y) de una foto → coordenadas de pantalla, a partir del viewBox del SVG. */
async function toScreen(svg, x, y) {
  await svg.scrollIntoViewIfNeeded();
  const box = await svg.boundingBox();
  const [x0, y0, W, H] = (await svg.getAttribute('viewBox')).split(' ').map(Number);
  return [box.x + ((x - x0) / W) * box.width, box.y + ((y - y0) / H) * box.height];
}

export async function solveTrajectory(page, task, lay, spot, B, { shot, label, check3d = false, assert }) {
  const sheet = page.locator('.sheet');
  const manual = task.gun.calc === 'manual';
  // 1. Varillas (e inclinómetro)
  const read = {};
  for (const h of lay.holes) {
    await sheet.locator(`[data-hole="${h.n}"]`).click();
    if (manual) {
      const v = Number(await sheet.locator('.incl').getAttribute('data-incl'));
      read[h.n] = Math.round(v);
      await sheet.locator(`[data-input="e${h.n}"]`).fill(String(read[h.n]).replace('.', ','));
      await sheet.locator(`[data-act="ok-e${h.n}"]`).click();
    } else read[h.n] = h.elev;
  }
  await shot(page, `${label}-varillas`);
  await sheet.locator('[data-act="bpa-next"]').click();
  // 2. Láseres y punto del tirador
  for (const h of lay.holes) await sheet.locator(`[data-plan-hole="${h.n}"]`).click();
  const plan = sheet.locator('svg.gun-plan');
  const [px, py] = await toScreen(plan, spot.x, spot.z);
  await page.mouse.click(px, py);
  await sheet.locator('[data-act="fix-spot"]').click();
  await sheet.locator('.plan-ring.ok').waitFor({ timeout: 4000 });
  await shot(page, `${label}-laser`);
  await sheet.locator('[data-act="bpa-next"]').click();
  // 3. Altura de la boca del cañón
  const hs = lay.holes.map((h) => B.muzzleHeight(h.y, B.planDist(h, spot), read[h.n]));
  if (manual) {
    for (const [i, h] of lay.holes.entries()) {
      await sheet.locator(`[data-input="h${h.n}"]`).fill(hs[i].toFixed(2));
      await sheet.locator(`[data-act="ok-h${h.n}"]`).click();
    }
    // La calculadora: tan(12) × 2,5
    for (const k of ['1', '2', 'tan', '×', '2', '.', '5', '=']) await sheet.locator(`.calc [data-key="${k}"]`).click();
    const out = Number((await sheet.locator('[data-calc-display]').textContent()).replace(',', '.'));
    assert(Math.abs(out - Math.tan(12 * DEG) * 2.5) < 0.001, `calculadora: tan(12) × 2,5 = ${out}`);
  }
  const muzzle = Number(await sheet.locator('.bpa-origin').getAttribute('data-muzzle'));
  assert(Math.abs(muzzle - lay.shooter.h) < 0.12, `boca del cañón ${muzzle} m (real ${lay.shooter.h.toFixed(2)} m)`);
  assert(B.shooterPostureFor(muzzle) === task.gun.posture, `la altura ${muzzle} da la postura ${task.gun.posture}`);
  if (check3d) {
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
  await sheet.locator(`[data-q="posture"] [data-opt="${task.gun.posture}"]`).click();
  await shot(page, `${label}-altura`);
  if (lay.glass) {
    await sheet.locator('[data-act="bpa-next"]').click();
    // El cráter está en la cara de salida: si está en la de fuera, se disparó desde dentro.
    const craterFace = await sheet.locator('.glass-faces figure:has([data-crater])').first().getAttribute('data-face');
    const side = craterFace === 'out' ? 'in' : 'out';
    assert(side === task.gun.glass.from, 'el cráter dice el lado');
    await sheet.locator(`[data-q="side"] [data-opt="${side}"]`).click();
    await sheet.locator(`[data-q="first"] [data-opt="${task.gun.glass.first}"]`).click();
    await shot(page, `${label}-cristal`);
  }
  await sheet.locator('[data-act="check"]').click();
  await sheet.locator('.revealed').waitFor({ timeout: 5000 });
}

export async function solveGunshot(page, task, lay, B, { shot, label, assert }) {
  const sheet = page.locator('.sheet');
  const manual = task.range.calc === 'manual';
  // 1. Examinar (con la herida limpia se ve el tatuaje bajo el hollín)
  await sheet.locator('svg.wound-photo').waitFor();
  await page.waitForTimeout(400);
  await shot(page, `${label}-herida`);
  await sheet.locator('[data-act="clean"]').click();
  const truth = { collar: true, soot: lay.soot > 0, stipple: lay.dots.length > 0, imprint: lay.imprint };
  for (const [k, v] of Object.entries(truth)) if (v) await sheet.locator(`[data-feat="${k}"]`).click();
  await sheet.locator('[data-act="check-features"]').click();
  assert((await sheet.locator('[data-kind]').getAttribute('data-kind')) === lay.kind, 'la lectura de la herida');
  await shot(page, `${label}-examinar`);
  await sheet.locator('[data-act="bpa-next"]').click();
  let estimate = lay.estimate;
  if (lay.dots.length) {
    // 2. Calibre sobre los puntos más alejados
    const photo = sheet.locator('svg.wound-photo.stain-photo');
    const xs = lay.dots.map((d) => d.x);
    for (const x of [Math.min(...xs), Math.max(...xs)]) {
      const [sx, sy] = await toScreen(photo, x, 0);
      await page.mouse.click(sx, sy);
    }
    const reading = Number(await sheet.locator('.caliper-display').getAttribute('data-reading'));
    assert(Math.abs(reading - lay.diameter) <= 1.5, `calibre ${reading} mm (real ${lay.diameter} mm)`);
    await shot(page, `${label}-calibre`);
    await sheet.locator('[data-act="record"]').click();
    await sheet.locator('[data-act="bpa-next"]').click();
    // 3. Disparos de prueba
    estimate = B.interpolate(lay.chart, reading);
    if (manual) {
      await sheet.locator('[data-input="cm"]').fill(String(Math.round(estimate)));
      await sheet.locator('[data-act="ok-cm"]').click();
    } else {
      const shown = Number(await sheet.locator('[data-estimate]').getAttribute('data-estimate'));
      assert(Math.abs(shown - estimate) < 0.1, `distancia interpolada ${shown} cm`);
    }
    await shot(page, `${label}-comparar`);
    await sheet.locator('[data-act="bpa-next"]').click();
  }
  // 4. Informe: la opción más cercana a lo calculado
  const ids = task.options.map((o) => o.id);
  const pick =
    lay.kind === 'contact'
      ? 'contact'
      : lay.kind === 'distant'
        ? 'distant'
        : ids.filter((id) => id.startsWith('d')).reduce((a, b) => (Math.abs(Number(b.slice(1)) - estimate) < Math.abs(Number(a.slice(1)) - estimate) ? b : a));
  assert(pick === task.answer, `informe: ${pick} (respuesta ${task.answer})`);
  await sheet.locator(`[data-q="distance"] [data-opt="${pick}"]`).click();
  await shot(page, `${label}-informe`);
  await sheet.locator('[data-act="check"]').click();
  await sheet.locator('.revealed').waitFor({ timeout: 5000 });
}
