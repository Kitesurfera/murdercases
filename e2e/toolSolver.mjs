// Resuelve en la interfaz la tarea de marcas de herramienta (fases 34 y 72), como lo haría el inspector:
//  1. Coge una herramienta y empuja la punta dentro de la marca: no cabe, baila o encaja.
//  2. La arrastra por la plancha de plomo.
//  3. Mira si todas las rayas siguen (en manual, pasando el hilo) y entrega la buena.
// Lo usan e2e/toolmark.mjs y la partida completa.

export async function solveTool(page, task, TOOL, { shot, label, assert, tryWrong = false }) {
  const sheet = page.locator('.sheet');
  const d = task.toolmark;
  const auto = d.calc === 'auto';
  const width = TOOL.markWidth(d);
  const lab = sheet.locator('.toolm');
  await lab.waitFor();
  await page.waitForTimeout(450); // la hoja termina de subir
  const mid = (l) => l.evaluate((el) => el.scrollIntoView({ block: 'center' }));

  /** Arrastra de arriba abajo (o al revés) por el dibujo, en unidades del viewBox. */
  const pull = async (view, y0, y1) => {
    const v = sheet.locator(`[data-view="${view}"]`);
    await v.waitFor();
    await mid(v);
    const b = await v.boundingBox();
    await page.mouse.move(b.x + b.width / 2, b.y + (y0 / 250) * b.height);
    await page.mouse.down();
    await page.mouse.move(b.x + b.width / 2, b.y + (y1 / 250) * b.height, { steps: 12 });
    await page.mouse.up();
  };
  const take = async (id) => {
    await sheet.locator(`[data-card="${id}"]`).click();
    await sheet.locator(`.toolm[data-tool="${id}"][data-fit=""]`).waitFor();
    await page.waitForTimeout(80);
    await pull('jamb', 200, 60);
    await sheet.locator(`.toolm[data-tool="${id}"]:not([data-fit=""])`).waitFor({ timeout: 3000 });
    return lab.getAttribute('data-fit');
  };
  const scrape = async () => {
    await pull('lead', 130, 262);
    await sheet.locator('.toolm[data-made="1"]').waitFor({ timeout: 3000 });
    const r = sheet.locator('[data-hit]');
    return { hit: Number(await r.getAttribute('data-hit')), total: Number(await r.getAttribute('data-total')) };
  };

  assert(await sheet.locator('[data-act="tool-pick"]').isDisabled(), 'sin rayas en el plomo no se puede entregar');
  // Las que no encajan
  for (const t of d.tools.filter((x) => x.width !== width)) {
    const fit = await take(t.id);
    assert(fit === (t.width > width ? 'wide' : 'loose'), `${t.id} (${t.width} mm en ${width}): ${fit}`);
    if (fit === 'wide' || auto) assert((await sheet.locator(`[data-card="${t.id}"]`).getAttribute('data-out')) === '1', `${t.id} queda descartada`);
    else assert(await sheet.locator('[data-view="lead"]').count(), 'en manual, una más estrecha también se puede probar en el plomo');
  }
  await shot(page, `${label}-1-no`);

  const twins = d.tools.filter((t) => t.id !== d.match && t.width === width);
  assert(twins.length >= 1, 'hay otra herramienta de la misma anchura');
  if (tryWrong) {
    // La gemela: misma anchura, alguna raya fuera de su sitio. Entregarla es un fallo.
    const t = twins[0];
    assert((await take(t.id)) === 'fits', `${t.id} encaja`);
    const m = await scrape();
    assert(m.hit < m.total, `la de ${t.id} deja alguna raya fuera (${m.hit}/${m.total})`);
    if (auto) assert(await sheet.locator('.tmk-guides [data-ok="0"]').count(), 'la app marca en rojo la que se corta');
    else assert(!(await sheet.locator('.tmk-guides').count()), 'en manual, la app no dice nada');
    await shot(page, `${label}-2-gemela`);
    await sheet.locator(`[data-act="tool-pick"][data-pick="${t.id}"]`).click();
    await page.waitForTimeout(400);
    assert(!(await sheet.locator('.revealed').count()), 'una herramienta equivocada no resuelve');
  }

  await sheet.locator(`[data-card="${d.match}"]`).click();
  await sheet.locator(`.toolm[data-tool="${d.match}"]`).waitFor();
  await shot(page, `${label}-1-marca`);
  assert((await take(d.match)) === 'fits', 'la buena encaja');
  await sheet.locator('[data-view="lead"]').waitFor();
  await pull('lead', 130, 190);
  await shot(page, `${label}-2-plomo`);
  const m = await scrape();
  assert(m.hit === m.total, `con la buena, todas las rayas siguen (${m.hit}/${m.total})`);
  if (auto) assert(!(await sheet.locator('.tmk-guides [data-ok="0"]').count()), 'todas en verde');
  else {
    // El hilo, sobre la primera raya
    const v = sheet.locator('[data-view="compare"]');
    await mid(v);
    const b = await v.boundingBox();
    await page.mouse.click(b.x + b.width * ((160 - width * 6 + (TOOL.markTool(d).nicks[0] / 100) * width * 12) / 320), b.y + b.height * 0.7);
  }
  await shot(page, `${label}-3-rayas`);
  await sheet.locator(`[data-act="tool-pick"][data-pick="${d.match}"]`).click();
  await sheet.locator('.sheet .revealed, .revealed').first().waitFor({ timeout: 5000 });
  return { calc: d.calc, tools: d.tools.length, width, place: d.place };
}
