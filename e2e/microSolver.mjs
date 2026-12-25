// Resuelve en la interfaz la tarea del microscopio de comparación (fase 73), como lo haría el criminalista:
//  1. Dispara cada arma en el tanque de agua y mira su bala (en automático la app descarta las de otra clase de cañón).
//  2. Con el arma buena, gira la bala de prueba arrastrando arriba o abajo, y la afina con las flechas hasta que las
//     rayas siguen al otro lado.
//  3. Entrega el arma.
// Lo usan e2e/microscope.mjs, la Academia y la partida completa.

/** Diferencia con signo más corta (−180..180) para llegar de `a` a `b`. */
const delta = (a, b) => ((((b - a) % 360) + 540) % 360) - 180;

export async function solveMicro(page, task, MICRO, { shot, label, assert, tryWrong = false }) {
  const sheet = page.locator('.sheet');
  const d = task.micro;
  const lab = sheet.locator('.micro');
  await lab.waitFor();
  await page.waitForTimeout(450); // la hoja termina de subir
  const ev = MICRO.matchGun(d);
  const same = d.guns.filter((g) => g.id !== d.match && MICRO.sameClass(g, ev));
  const other = d.guns.filter((g) => !MICRO.sameClass(g, ev));
  assert(same.length >= 1, 'hay un arma inocente de la misma clase');
  if (d.calc !== 'auto') assert(await sheet.locator('.micro-damage').count(), 'en manual, la bala del cuerpo viene aplastada');

  const field = sheet.locator('[data-act="micro-field"]');
  const card = (g) => sheet.locator(`.tmk-rack [data-card="${g.id}"]`);
  const roll = async () => Number(await lab.getAttribute('data-roll'));
  const center = (l) => l.evaluate((el) => el.scrollIntoView({ block: 'center' }));
  const fire = async (g, name) => {
    await card(g).click();
    if (name) {
      await page.waitForTimeout(500);
      await center(sheet.locator('.mcx-view'));
      await shot(page, name);
    }
    await sheet.locator(`.micro[data-gun="${g.id}"][data-fired="1"]`).waitFor({ timeout: 4000 });
  };
  /** Arrastra `deg` grados (como mucho 80 de una vez); hacia arriba sube el giro. */
  const drag = async (deg) => {
    const box = await field.boundingBox();
    const px = (2 * box.height) / 240;
    const x = box.x + box.width * 0.7;
    const y0 = box.y + box.height / 2 + (deg * px) / 2;
    await page.mouse.move(x, y0);
    await page.mouse.down();
    await page.mouse.move(x, y0 - deg * px, { steps: 12 });
    await page.mouse.up();
  };

  if (other.length) {
    await fire(other[0], `${label}-1-tanque`);
    const out = await card(other[0]).getAttribute('data-out');
    assert(out === (d.calc === 'auto' ? '1' : '0'), `otra clase de cañón: ${d.calc} → ${out}`);
    await center(field);
    await shot(page, `${label}-2-otra`);
  }
  if (tryWrong) {
    // Un arma de la misma clase: ni dándole la vuelta entera casa.
    const w = same[0];
    await fire(w);
    const best = MICRO.bestScore(d, w.id);
    assert(best.score <= 0.5, `${w.id} nunca pasa de la mitad (${best.score.toFixed(2)})`);
    if (d.calc === 'auto') {
      assert((await card(w).getAttribute('data-out')) === '0', 'sin girarla no se descarta');
      await center(field);
      for (let k = 0; k < 5; k++) await drag(76);
      assert((await card(w).getAttribute('data-out')) === '1', 'tras la vuelta entera, descartada');
      await shot(page, `${label}-3-vuelta`);
    }
    await sheet.locator(`[data-act="micro-pick"][data-pick="${w.id}"]`).click();
    await page.waitForTimeout(400);
    assert(!(await sheet.locator('.revealed').count()), 'un arma equivocada no resuelve');
  }

  // El arma buena.
  await fire(d.guns.find((g) => g.id === d.match));
  assert((await card({ id: d.match }).getAttribute('data-out')) === '0', 'la buena no se descarta');
  await center(field);
  await shot(page, `${label}-4-sin-alinear`);
  for (let pass = 0; pass < 4; pass++) {
    const need = delta(await roll(), d.offset);
    if (Math.abs(need) <= 6) break;
    await drag(Math.max(-80, Math.min(80, need)));
  }
  // Afinar con el teclado (en automático se engancha sola cuando está cerca).
  await field.focus();
  for (let k = 0; k < 40; k++) {
    const need = delta(await roll(), d.offset);
    if (need === 0) break;
    if (Math.abs(need) >= 10) await page.keyboard.press(need > 0 ? 'Shift+ArrowUp' : 'Shift+ArrowDown');
    else await page.keyboard.press(need > 0 ? 'ArrowUp' : 'ArrowDown');
  }
  assert((await roll()) === d.offset, `la bala queda en ${d.offset}° (${await roll()})`);
  assert((await lab.getAttribute('data-aligned')) === '1', 'alineada');
  assert(Number(await lab.getAttribute('data-score')) >= 95, 'las rayas casan');
  await center(field);
  await shot(page, `${label}-5-alineada`);

  await sheet.locator(`[data-act="micro-pick"][data-pick="${d.match}"]`).click();
  await sheet.locator('.revealed').first().waitFor({ timeout: 5000 });
  return { calc: d.calc, guns: d.guns.length, same: same.length, offset: d.offset };
}
