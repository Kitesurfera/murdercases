// Resuelve en la interfaz la tarea de marcas de herramienta (fase 34), como lo haría el inspector:
//  1. Medir: arrastra la boca móvil de la pinza hasta el borde de la marca del molde (y la afina con las flechas) y
//     anota la medida.
//  2. Marcas de prueba: elige una herramienta de esa anchura, mantiene pulsada la placa de plomo para hacer la marca y
//     mira si las rayas caen en su sitio. Entrega la que casa.
// Lo usan e2e/toolmark.mjs y la partida completa.

/** Antes de cada foto, el visor arriba del todo de la hoja. */
const top = (sheet) => sheet.locator('.tool-view').evaluate((el) => el.scrollIntoView({ block: 'start' }));

export async function solveTool(page, task, TOOL, { shot, label, assert, tryWrong = false }) {
  const sheet = page.locator('.sheet');
  const d = task.toolmark;
  const view = sheet.locator('.tool-view');
  await view.waitFor();
  const width = TOOL.markWidth(d);
  const jaw = async () => Number(await view.getAttribute('data-jaw'));

  if (tryWrong) {
    // Medir sin mover la pinza: la medida no vale.
    await sheet.locator('[data-act="tool-measure"]').click();
    await sheet.locator('[data-bad-measure]').waitFor();
    assert((await view.getAttribute('data-step')) === '0', 'con la medida mal, no se pasa al paso 2');
  }

  // Arrastrar la boca móvil.
  const cal = sheet.locator('[data-act="tool-caliper"]');
  await cal.scrollIntoViewIfNeeded();
  const box = await cal.boundingBox();
  const k = box.width / 320;
  const x0 = box.x + (26 + (await jaw()) * 12) * k;
  const y = box.y + (18 / 120) * box.height;
  await page.mouse.move(x0, y);
  await page.mouse.down();
  await page.mouse.move(x0 + (width - (await jaw()) + 0.8) * 12 * k, y, { steps: 14 });
  await page.mouse.up();
  // Afinar con los botones (en automático, la pinza ya se ha enganchado al borde).
  for (let i = 0; i < 60 && (await jaw()) !== width; i++) await sheet.locator(`[data-act="${(await jaw()) < width ? 'jaw-right' : 'jaw-left'}"]`).click();
  assert((await jaw()) === width, `la pinza marca ${width} mm (${await jaw()})`);
  await top(sheet);
  await shot(page, `${label}-1-pinza`);
  await sheet.locator('[data-act="tool-measure"]').click();
  await sheet.locator('.tool-view[data-step="1"]').waitFor();

  // Las fichas: en automático, la app tacha las de otra anchura.
  const twins = d.tools.filter((t) => t.id !== d.match && t.width === width);
  assert(twins.length >= 1, 'hay otra herramienta de la misma anchura');
  if (d.calc === 'auto') for (const t of d.tools.filter((x) => x.width !== width)) assert(await sheet.locator(`.tool-card.off[data-tool="${t.id}"]`).count(), `tacha ${t.id} (otra anchura)`);
  else assert(!(await sheet.locator('.tool-card.off').count()), 'en manual, la app no tacha nada');

  const stamp = async (id) => {
    await sheet.locator(`.tool-card[data-tool="${id}"]`).click();
    const plate = sheet.locator('[data-act="tool-plate"]');
    await plate.scrollIntoViewIfNeeded();
    const b = await plate.boundingBox();
    await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
    await page.mouse.down();
    await page.waitForTimeout(900);
    await page.mouse.up();
    await sheet.locator('.tool-result').waitFor();
    return { hit: Number(await sheet.locator('.tool-result').getAttribute('data-hit')), total: Number(await sheet.locator('.tool-result').getAttribute('data-total')) };
  };

  if (tryWrong) {
    // La gemela: misma anchura, alguna raya fuera de su sitio. Entregarla es un fallo.
    const t = twins[0];
    const m = await stamp(t.id);
    assert(m.hit < m.total, `la de ${t.id} deja alguna raya fuera (${m.hit}/${m.total})`);
    await top(sheet);
  await shot(page, `${label}-2-gemela`);
    await sheet.locator(`[data-act="tool-pick"][data-pick="${t.id}"]`).click();
    await page.waitForTimeout(400);
    assert(!(await sheet.locator('.revealed').count()), 'una herramienta equivocada no resuelve');
  }

  const m = await stamp(d.match);
  assert(m.hit === m.total, `con la buena, todas las rayas en su sitio (${m.hit}/${m.total})`);
  if (d.calc === 'auto') assert(!(await sheet.locator('.tool-guides line.miss').count()), 'las guías de la app, todas en verde');
  await top(sheet);
  await shot(page, `${label}-3-prueba`);
  await sheet.locator(`[data-act="tool-pick"][data-pick="${d.match}"]`).click();
  await sheet.locator('.sheet .revealed, .revealed').first().waitFor({ timeout: 5000 });
  return { calc: d.calc, tools: d.tools.length, width, place: d.place };
}
