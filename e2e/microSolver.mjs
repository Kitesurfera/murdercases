// Resuelve en la interfaz la tarea del microscopio de comparación (fase 34), como lo haría el criminalista:
//  1. Mira la clase de cada arma (en automático la app tacha las de otra clase; en manual, la chuleta).
//  2. Pone en la platina el arma buena y rueda la bala de prueba arrastrando el campo arriba o abajo, y la afina con
//     las flechas hasta que las estrías siguen al otro lado de la raya.
//  3. Entrega el arma.
// Lo usan e2e/microscope.mjs y la partida completa.

/** Diferencia con signo más corta (−180..180) para llegar de `a` a `b`. */
const delta = (a, b) => ((((b - a) % 360) + 540) % 360) - 180;

/** Antes de cada foto, el visor arriba del todo de la hoja. */
const top = (sheet) => sheet.locator('.micro-view').evaluate((el) => el.scrollIntoView({ block: 'start' }));

export async function solveMicro(page, task, MICRO, { shot, label, assert, tryWrong = false }) {
  const sheet = page.locator('.sheet');
  const d = task.micro;
  const view = sheet.locator('.micro-view');
  await view.waitFor();
  const ev = MICRO.matchGun(d);
  const same = d.guns.filter((g) => g.id !== d.match && MICRO.sameClass(g, ev));
  const other = d.guns.filter((g) => !MICRO.sameClass(g, ev));
  assert(same.length >= 1, 'hay un arma inocente de la misma clase');
  if (d.calc === 'auto') {
    for (const g of other) assert(await sheet.locator(`.micro-gun.off[data-gun="${g.id}"]`).count(), `la app tacha ${g.id} (otra clase)`);
    for (const g of same) assert(!(await sheet.locator(`.micro-gun.off[data-gun="${g.id}"]`).count()), `no tacha ${g.id} (misma clase)`);
  } else {
    assert(await sheet.locator('.micro-key .fib-key').count(), 'en manual, la chuleta de la clase');
    assert(!(await sheet.locator('.micro-gun.off').count()), 'en manual, la app no tacha nada');
    assert(await sheet.locator('.micro-damage').count(), 'en manual, la bala del cuerpo viene deformada');
  }

  const field = sheet.locator('[data-act="micro-field"]');
  const roll = async () => Number(await view.getAttribute('data-roll'));

  if (tryWrong) {
    // Un arma de la misma clase: ni rodándola entera casa.
    const w = same[0];
    await sheet.locator(`.micro-gun[data-gun="${w.id}"]`).click();
    const best = MICRO.bestScore(d, w.id);
    assert(best.score <= 0.5, `${w.id} nunca pasa de la mitad (${best.score.toFixed(2)})`);
    await sheet.locator(`[data-act="micro-pick"][data-pick="${w.id}"]`).click();
    await page.waitForTimeout(400);
    assert(!(await sheet.locator('.revealed').count()), 'un arma equivocada no resuelve');
  }

  // El arma buena en la platina.
  await sheet.locator(`.micro-gun[data-gun="${d.match}"]`).click();
  assert((await view.getAttribute('data-gun')) === d.match, 'el arma buena en la platina');
  await top(sheet);
  await shot(page, `${label}-1-sin-alinear`);

  // Arrastrar: de una o dos pasadas, lo grueso.
  await field.scrollIntoViewIfNeeded();
  const box = await field.boundingBox();
  const pxPerDeg = (2.2 * box.height) / 260;
  for (let pass = 0; pass < 3; pass++) {
    const need = delta(await roll(), d.offset);
    if (Math.abs(need) <= 6) break;
    const deg = Math.max(-90, Math.min(90, need));
    const x = box.x + box.width * 0.7;
    const y0 = box.y + box.height / 2 + (deg * pxPerDeg) / 2;
    await page.mouse.move(x, y0);
    await page.mouse.down();
    // Arriba sube el giro.
    await page.mouse.move(x, y0 - deg * pxPerDeg, { steps: 12 });
    await page.mouse.up();
  }
  // Afinar con el teclado (y en automático, la bala se engancha sola cuando está cerca).
  await field.focus();
  for (let k = 0; k < 40; k++) {
    const need = delta(await roll(), d.offset);
    if (need === 0) break;
    if (Math.abs(need) >= 10) await page.keyboard.press(need > 0 ? 'Shift+ArrowUp' : 'Shift+ArrowDown');
    else await page.keyboard.press(need > 0 ? 'ArrowUp' : 'ArrowDown');
  }
  assert((await roll()) === d.offset, `la bala queda en ${d.offset}° (${await roll()})`);
  assert((await view.getAttribute('data-aligned')) === '1', 'alineada');
  if (d.calc === 'auto') assert(Number(await view.getAttribute('data-score')) >= 95, 'la app marca la concordancia');
  await top(sheet);
  await shot(page, `${label}-2-alineada`);

  await sheet.locator(`[data-act="micro-pick"][data-pick="${d.match}"]`).click();
  await sheet.locator('.sheet .revealed, .revealed').first().waitFor({ timeout: 5000 });
  return { calc: d.calc, guns: d.guns.length, same: same.length, offset: d.offset };
}
