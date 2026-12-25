// Resuelve en la interfaz la tarea de ADN (fase 74), como lo haría el forense: pasa el bastoncillo por las cuatro uñas,
// y va arrastrando la lámina de cada persona sobre la placa de luz hasta dar con la que tiene luz en todos los marcos.
// En manual, antes acusa a alguien que casi encaja (fuera por un marcador) para comprobar que resta puntos.
// Lo usan e2e/dna.mjs, la Academia y la partida completa.

export async function solveDna(page, task, DNA, { shot, label, assert, tryWrong = false }) {
  const sheet = page.locator('.sheet');
  const d = task.dna;
  const lab = sheet.locator('.dna');
  await lab.waitFor();
  await page.waitForTimeout(450); // la hoja termina de subir
  const center = (l) => l.evaluate((el) => el.scrollIntoView({ block: 'center' }));

  // 1. Las uñas
  const nails = sheet.locator('[data-act="dna-swab"]');
  if (await nails.count()) {
    await center(nails);
    await shot(page, `${label}-1-unas`);
    const b = await nails.boundingBox();
    const k = b.width / 320;
    const at = (x, y) => [b.x + x * k, b.y + y * k];
    await page.mouse.move(...at(156, 146));
    await page.mouse.down();
    let half = false;
    for (const [x, y] of [[48, 74], [120, 56], [192, 60], [264, 82]]) {
      await page.mouse.move(...at(x, y), { steps: 8 });
      if (!half && x === 120) (half = true), await shot(page, `${label}-1-bastoncillo`);
    }
    await page.mouse.up();
    await sheet.locator('.dna[data-phase="plate"]').waitFor({ timeout: 4000 });
    await page.waitForTimeout(700);
  }

  // 2. Las láminas
  const film = sheet.locator('[data-act="dna-film"]');
  const card = (id) => sheet.locator(`.tmk-rack [data-card="${id}"]`);
  const lay = async (id, name) => {
    await card(id).click();
    await sheet.locator(`.dna[data-cur="${id}"]`).waitFor();
    await center(film);
    if ((await lab.getAttribute('data-laid')) === '1') return;
    const b = await film.boundingBox();
    const k = b.width / 320;
    const x = b.x + b.width * 0.62;
    const y = b.y + b.height * 0.55;
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x - 60 * k, y - 8 * k, { steps: 6 });
    if (name) await shot(page, name);
    await page.mouse.move(x - 118 * k, y - 16 * k, { steps: 8 });
    await page.mouse.up();
    await sheet.locator(`.dna[data-cur="${id}"][data-laid="1"]`).waitFor({ timeout: 3000 });
  };
  const n = String(d.loci.length);

  if (d.mixed) {
    await lay('victim');
    assert(await sheet.locator('[data-act="dna-pick"]').isDisabled(), 'la víctima no se puede acusar');
    assert((await lab.getAttribute('data-fit')) === n, 'la víctima cabe entera en la mezcla');
    await shot(page, `${label}-2-victima`);
  }
  // Una que casi encaja: la de más marcadores sin ser la buena.
  const near = d.refs.filter((r) => r.id !== d.match).sort((a, b) => DNA.dnaFitCount(d, b) - DNA.dnaFitCount(d, a))[0];
  await lay(near.id, `${label}-3-lamina`);
  assert(Number(await lab.getAttribute('data-fit')) === DNA.dnaFitCount(d, near), 'cuántas filas encajan');
  assert((await card(near.id).getAttribute('data-out')) === (d.calc === 'auto' ? '1' : '0'), 'en automático, la app la descarta');
  if (d.calc === 'auto') assert(await sheet.locator('.dnx-frame.miss').count(), 'marcos sin luz, en rojo');
  await shot(page, `${label}-4-no`);
  if (tryWrong) {
    await sheet.locator(`[data-act="dna-pick"][data-pick="${near.id}"]`).click();
    await page.waitForTimeout(400);
    assert(!(await sheet.locator('.revealed').count()), 'una lámina que no encaja entera no resuelve');
  }

  await lay(d.match);
  assert((await lab.getAttribute('data-fit')) === n, 'la buena encaja entera');
  if (d.calc === 'auto') assert(!(await sheet.locator('.dnx-frame.miss').count()), 'todo en verde en la buena');
  await shot(page, `${label}-5-coincide`);
  await sheet.locator(`[data-act="dna-pick"][data-pick="${d.match}"]`).click();
  await sheet.locator('.revealed').first().waitFor({ timeout: 5000 });
  return { match: d.match, loci: d.loci.length, mixed: d.mixed, calc: d.calc };
}
