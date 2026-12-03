// Resuelve en la interfaz la tarea de manchas de sangre (fase 15), como lo haría un jugador:
// calibre sobre cada foto, ángulos (y cuentas a mano si toca), hilos en la planta, convergencia,
// alturas por el método de las tangentes, postura y golpes. Lo usan e2e/blood.mjs y la partida completa.

const DEG = Math.PI / 180;

/** Mueve las mordazas a [a, b] (mm, en el eje del modo) y afina con ±0,1 mm hasta leer `target`. */
async function setCaliper(page, sheet, a, b, target, mode) {
  const svg = sheet.locator('svg.stain-photo');
  await svg.scrollIntoViewIfNeeded();
  const box = await svg.boundingBox();
  const [, , W, H] = (await svg.getAttribute('viewBox')).split(' ').map(Number);
  const at = (v) => (mode === 'l' ? [box.x + (v / W) * box.width, box.y + box.height * 0.3] : [box.x + box.width * 0.2, box.y + (v / H) * box.height]);
  for (const v of [a, b]) {
    const [x, y] = at(v);
    await page.mouse.click(x, y);
  }
  // La segunda mordaza queda seleccionada: se afina con los botones hasta la lectura buscada.
  await sheet.locator('[data-jaw="1"]').click();
  for (let i = 0; i < 40; i++) {
    const r = Number(await sheet.locator('.caliper-display').getAttribute('data-reading'));
    const diff = Math.round((target - r) * 10);
    if (diff === 0) return;
    // La mordaza 2 está a la derecha (o abajo) de la 1: abrir es +0,1.
    const sign = (b > a ? 1 : -1) * Math.sign(diff);
    await sheet.locator(sign > 0 ? '[data-act="nudge+"]' : '[data-act="nudge-"]').click();
  }
  throw new Error(`calibre: no llega a ${target}`);
}

export async function solveBlood(page, task, lay, conv, { shot, label, check3d = false, assert }) {
  const sheet = page.locator('.sheet');
  const manual = task.blood.calc === 'manual';
  // 1. Medir
  for (const st of lay.stains) {
    await sheet.locator(`[data-stain="${st.n}"]`).click();
    for (const mode of ['l', 'w']) {
      await sheet.locator(`[data-act="mode-${mode}"]`).click();
      const photo = sheet.locator('svg.stain-photo');
      const cx = Number(await photo.getAttribute('data-cx'));
      const cy = Number(await photo.getAttribute('data-cy'));
      const size = mode === 'l' ? st.l : st.w;
      const c = mode === 'l' ? cx : cy;
      await setCaliper(page, sheet, c - size / 2, c + size / 2, size, mode);
      if (st.n === 1 && mode === 'l') await shot(page, `${label}-sangre-calibre`);
      await sheet.locator('[data-act="record"]').click();
    }
  }
  await sheet.locator('.bpa-steps [data-step="1"][aria-selected="true"]').waitFor({ timeout: 4000 });
  // 2. Ángulos
  if (manual) {
    for (const st of lay.stains) {
      const a = Math.asin(st.w / st.l) / DEG;
      await sheet.locator(`[data-input="a${st.n}"]`).fill(a.toFixed(1));
      await sheet.locator(`[data-act="ok-a${st.n}"]`).click();
    }
    // La calculadora pericial: 4,2 ÷ 6,1 y sin⁻¹
    for (const k of ['4', '.', '2', '÷', '6', '.', '1', 'sin⁻¹']) await sheet.locator(`.calc [data-key="${k}"]`).click();
    const out = Number((await sheet.locator('[data-calc-display]').textContent()).replace(',', '.'));
    assert(Math.abs(out - Math.asin(4.2 / 6.1) / DEG) < 0.01, `calculadora: sin⁻¹(4,2 ÷ 6,1) = ${out}`);
  }
  await shot(page, `${label}-sangre-angulos`);
  await sheet.locator('[data-act="bpa-next"]').click();
  // 3. Hilos y convergencia
  for (const st of lay.stains) await sheet.locator(`[data-plan-stain="${st.n}"]`).click();
  const plan = sheet.locator('svg.bpa-plan');
  await plan.scrollIntoViewIfNeeded();
  const box = await plan.boundingBox();
  const h = lay.room.half;
  await page.mouse.click(box.x + ((conv.x + h) / (2 * h)) * box.width, box.y + ((conv.z + h) / (2 * h)) * box.height);
  await sheet.locator('[data-act="fix-conv"]').click();
  await sheet.locator('.plan-ring.ok').waitFor({ timeout: 4000 });
  await shot(page, `${label}-sangre-hilos`);
  await sheet.locator('[data-act="bpa-next"]').click();
  // 4. Origen
  if (manual) {
    for (const st of lay.stains) {
      const d = Math.hypot(st.x - conv.x, st.z - conv.z);
      const hh = d * Math.tan(Math.asin(st.w / st.l));
      await sheet.locator(`[data-input="h${st.n}"]`).fill(hh.toFixed(2));
      await sheet.locator(`[data-act="ok-h${st.n}"]`).click();
    }
  }
  const origin = Number(await sheet.locator('.bpa-origin').getAttribute('data-origin'));
  assert(Math.abs(origin - lay.origin.h) < 0.2, `zona de origen ${origin} m (real ${lay.origin.h.toFixed(2)} m)`);
  if (check3d) {
    await sheet.locator('[data-act="bpa-3d"]').click();
    await page.waitForFunction(() => document.querySelector('model-viewer[data-blood="1"]')?.loaded === true, null, { timeout: 30000 });
    if (!process.env.BASE_URL) {
      const usdz = await page.evaluate(async () => {
        const { USDZExporter } = await import('/node_modules/three/examples/jsm/exporters/USDZExporter.js');
        return (await new USDZExporter().parseAsync(window.__bloodRoom)).byteLength;
      });
      assert(usdz > 10000, `USDZ con los hilos (${usdz} bytes)`);
      console.log(`Manchas de sangre: escena con hilos para AR Quick Look (${Math.round(usdz / 1024)} KB)`);
    }
    await sheet.locator('model-viewer[data-blood="1"]').scrollIntoViewIfNeeded();
    await shot(page, `${label}-sangre-3d`);
  }
  const [posture, blows] = task.answer.split('-');
  await sheet.locator(`[data-q="posture"] [data-opt="${posture}"]`).click();
  await shot(page, `${label}-sangre-origen`);
  if (blows) {
    await sheet.locator('[data-act="bpa-next"]').click();
    await sheet.locator(`[data-q="blows"] [data-opt="${blows}"]`).click();
    await shot(page, `${label}-sangre-golpes`);
  }
  await sheet.locator('[data-act="check"]').click();
  await sheet.locator('.revealed').waitFor({ timeout: 5000 });
}
