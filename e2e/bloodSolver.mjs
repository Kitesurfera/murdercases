// Resuelve en la interfaz la tarea de manchas de sangre (fases 15 y 69), como lo haría un jugador: estira el anillo
// sobre cada mancha, coloca el maniquí donde se cruzan los hilos, prueba posturas y repasa con el dedo las líneas de la
// pared. Lo usan e2e/blood.mjs, la Academia y la partida completa.

/** Dónde cae en la pantalla un punto del dibujo (cuenta con los márgenes del SVG). */
const onScreen = (svg, x, y) => svg.evaluate((el, [px, py]) => { const q = new DOMPoint(px, py).matrixTransform(el.getScreenCTM()); return [q.x, q.y]; }, [x, y]);

/** Arrastra el borde del anillo hasta que mida `len` mm de largo. */
async function stretch(page, ring, len) {
  const svg = ring.locator('svg').first();
  await svg.scrollIntoViewIfNeeded();
  const [, right] = (await ring.getAttribute('data-geom')).split(',').map(Number);
  const grip = await ring.locator('.hoop-grip').boundingBox();
  const [x, y] = await onScreen(svg, right - len, (await svg.getAttribute('viewBox')).split(' ')[3] / 2);
  await page.mouse.move(grip.x + grip.width / 2, y);
  await page.mouse.down();
  await page.mouse.move(x, y, { steps: 6 });
}

/** Arrastra el maniquí hasta `goal` (m) siguiendo la lectura de la sala, como quien lo lleva con la vista. */
export async function carry(page, room, goal) {
  await room.locator('svg').first().evaluate((el) => el.scrollIntoView({ block: 'center' }));
  const read = async () => (await room.getAttribute('data-man')).split(',').map(Number);
  const b = await room.locator('[data-grab]').last().boundingBox();
  let p = [b.x + b.width / 2, b.y + b.height / 2];
  await page.mouse.move(...p);
  await page.mouse.down();
  for (let i = 0; i < 12; i++) {
    const at = await read();
    const d = [goal.x - at[0], goal.z - at[1]];
    if (Math.hypot(...d) < 0.04) break;
    // Cuánto se mueve por píxel, en horizontal y en vertical
    const probe = async (dx, dy) => {
      await page.mouse.move(p[0] + dx, p[1] + dy);
      const q = await read();
      return [(q[0] - at[0]) / 8, (q[1] - at[1]) / 8];
    };
    const s = i % 2 ? -8 : 8;
    const u = (await probe(s, 0)).map((v) => v * Math.sign(s));
    const v = (await probe(0, s)).map((w) => w * Math.sign(s));
    const det = u[0] * v[1] - u[1] * v[0] || 1e-9;
    const mx = (d[0] * v[1] - d[1] * v[0]) / det;
    const my = (u[0] * d[1] - u[1] * d[0]) / det;
    const k = Math.min(1, 70 / Math.hypot(mx, my));
    p = [p[0] + mx * k, p[1] + my * k];
    await page.mouse.move(...p);
  }
  await page.mouse.up();
}

export async function solveBlood(page, task, lay, conv, { shot, label, check3d = false, assert }) {
  const sheet = page.locator('.sheet');
  const manual = task.blood.calc === 'manual';
  // 1. El anillo en cada mancha
  for (const st of lay.stains) {
    const ring = sheet.locator(`.gore-ring[data-ring="${st.n}"]`);
    await ring.waitFor({ timeout: 4000 });
    if (st.n === 1) {
      await stretch(page, ring, st.l + st.tail * 1.1 + 2);
      await shot(page, `${label}-sangre-1-largo`);
      await page.mouse.up();
      assert((await ring.getAttribute('data-ok')) === '0', 'con la cola dentro no encaja');
    }
    await stretch(page, ring, st.l);
    if (st.n === 2) await shot(page, `${label}-sangre-2-anillo`);
    await page.mouse.up();
    await sheet.locator(`.gore-ring[data-ring="${st.n}"][data-ok="1"]`).waitFor({ timeout: 3000 });
    await page.locator(`.gore[data-strung="${st.n}"]`).waitFor({ timeout: 4000 });
  }
  // 2. El maniquí
  const [posture, blows] = task.answer.split('-');
  const other = task.options.find((o) => o.id !== posture).id;
  const room = sheet.locator('.r3');
  await sheet.locator(`[data-q="posture"] [data-opt="${other}"]`).click();
  await room.scrollIntoViewIfNeeded();
  await shot(page, `${label}-sangre-3-postura-mal`);
  if (manual) {
    await sheet.locator('[data-act="pose-ok"]').click();
    assert((await room.getAttribute('data-pose')) === other && (await sheet.locator('.gore').getAttribute('data-near')) === '0', 'lejos del cruce no se acepta');
    await carry(page, room, conv);
    assert((await sheet.locator('.gore').getAttribute('data-near')) === '1', `el maniquí llega al cruce (${await room.getAttribute('data-man')} de ${conv.x.toFixed(2)},${conv.z.toFixed(2)})`);
  } else {
    const n = Number(await sheet.locator('[data-hits]').getAttribute('data-hits'));
    assert(n < lay.stains.length, `en otra postura no llegan todos los hilos (${n})`);
  }
  await sheet.locator(`[data-q="posture"] [data-opt="${posture}"]`).click();
  if (!manual) assert(Number(await sheet.locator('[data-hits]').getAttribute('data-hits')) === lay.stains.length, 'en la postura buena llegan todos');
  await room.scrollIntoViewIfNeeded();
  await shot(page, `${label}-sangre-4-postura`);
  await sheet.locator('[data-act="room-top"]').click();
  await shot(page, `${label}-sangre-5-arriba`);
  await sheet.locator('[data-act="room-top"]').click();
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
    await sheet.locator('[data-act="bpa-3d"]').click();
  }
  await sheet.locator('[data-act="pose-ok"]').click();
  // 3. Las líneas de la pared
  if (blows) {
    const wall = sheet.locator('svg.bpa-wall');
    await wall.scrollIntoViewIfNeeded();
    for (const [k, t] of lay.castoff.trails.entries()) {
      for (const [i, d] of t.entries()) {
        await page.mouse.move(...(await onScreen(wall, d.u, -d.v)), { steps: 2 });
        if (!i) await page.mouse.down();
      }
      if (!k) await shot(page, `${label}-sangre-6-pared`);
      await page.mouse.up();
      await sheet.locator(`svg.bpa-wall[data-found="${k + 1}"]`).waitFor({ timeout: 3000 });
    }
    await sheet.locator(`[data-q="blows"] [data-opt="${blows}"]`).click();
    await shot(page, `${label}-sangre-7-golpes`);
    await sheet.locator('[data-act="check"]').click();
  }
  await sheet.locator('.revealed').waitFor({ timeout: 5000 });
}
