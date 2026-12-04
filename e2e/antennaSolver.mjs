// Resuelve en la interfaz la tarea de antenas de telefonía (fase 26), como lo haría el analista:
//  1. Alcance: en manual, la distancia a la antena servidora (avance de tiempo × 550 m); primero una equivocada.
//  2. Cruce: en manual, el anillo (banda) de la segunda antena a partir de su distancia; primero uno equivocado.
//  3. Lugar: de los sitios marcados, el que cae en el cruce de las tres antenas, y entrega.
// Lo usan e2e/antenna.mjs y la partida completa.

export async function solveAntenna(page, task, ANT, { shot, label, assert }) {
  const sheet = page.locator('.sheet');
  const d = task.antenna;
  const manual = d.calc === 'manual';
  const next = () => sheet.locator('[data-act="bpa-next"]').click();
  const serving = ANT.servingTower(d);
  const others = d.towers.filter((t) => t.id !== serving.id).sort((a, b) => a.dist - b.dist);
  const second = others[0];
  const goodBand = ANT.bandOf(second.dist);
  const wrongBand = [0, 1, 2].find((b) => b !== goodBand);

  // 1. Alcance
  await sheet.locator('.ant-map').waitFor();
  if (manual) {
    await sheet.locator('input[data-input="dist"]').fill(String(serving.dist + 500));
    await sheet.locator('[data-act="ok-dist"]').click();
    assert(await sheet.locator('input[data-input="dist"]').count(), 'una distancia equivocada no se acepta');
    await sheet.locator('input[data-input="dist"]').fill(String(serving.dist));
    await sheet.locator('[data-act="ok-dist"]').click();
  }
  await sheet.locator('[data-dist]').first().waitFor();
  await shot(page, `${label}-1-alcance`);
  await next();

  // 2. Cruce
  if (manual) {
    await sheet.locator(`[data-q="band"] [data-opt="${wrongBand}"]`).click();
    assert(!(await sheet.locator('[data-band]').count()), 'un anillo equivocado no deja seguir');
    await sheet.locator(`[data-q="band"] [data-opt="${goodBand}"]`).click();
  }
  await sheet.locator('[data-band]').first().waitFor();
  await shot(page, `${label}-2-cruce`);
  await next();

  // 3. Lugar
  await sheet.locator(`[data-q="place"] [data-opt="${task.answer}"]`).click();
  await shot(page, `${label}-3-lugar`);
  await sheet.locator('[data-act="check"]').click();
  await sheet.locator('.sheet .revealed, .revealed').first().waitFor({ timeout: 5000 });
  return { calc: d.calc, serving: serving.id, dist: serving.dist, band: goodBand, places: d.places.length };
}
