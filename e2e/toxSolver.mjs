// Resuelve en la interfaz la tarea de toxicología (fase 24), como lo haría un jugador:
//  1. Cromatograma: toca cada pico, elige en la tabla la sustancia que no cuadra (en manual, primero una parecida y
//     una de la ficha, que no valen).
//  2. Recta: en manual, el cociente de áreas y la concentración; luego a los umbrales.
//  3. Umbrales: el nivel de la dosis (en manual, primero uno equivocado).
//  4. Semivida: en manual, cuántas semividas; después, cuánto antes de morir se la dieron.
// Lo usan e2e/tox.mjs y la partida completa.

export async function solveTox(page, task, TOX, { shot, label, assert }) {
  const sheet = page.locator('.sheet');
  const d = task.tox;
  const manual = d.calc === 'manual';
  const ratio = TOX.areaRatio(d);
  const conc = TOX.concentration(d);
  const k = TOX.halvings(d);
  const level = TOX.levelOf(d.target, conc);
  const next = () => sheet.locator('[data-act="bpa-next"]').click();
  const round = (v, n) => Math.round(v * 10 ** n) / 10 ** n;

  // 1. Cromatograma
  await sheet.locator('.tox-chart').waitFor();
  for (let i = 0; i < d.peaks.length; i++) await sheet.locator(`[data-peak="${i}"]`).click();
  if (manual) {
    const look = TOX.LOOKALIKE[d.target];
    if (look && d.library.includes(look)) {
      await sheet.locator(`[data-q="odd"] [data-opt="${look}"]`).click();
      assert(!(await sheet.locator('[data-odd]').count()), 'la parecida no vale como respuesta');
    }
    const usual = d.usual[0];
    await sheet.locator(`[data-q="odd"] [data-opt="${usual}"]`).click();
    assert(!(await sheet.locator('[data-odd]').count()), 'lo de la ficha médica no vale');
  }
  await sheet.locator(`[data-q="odd"] [data-opt="${d.target}"]`).click();
  await sheet.locator(`[data-odd="${d.target}"]`).waitFor();
  await shot(page, `${label}-1-cromatograma`);
  await next();

  // 2. Recta de calibrado
  if (manual) {
    await sheet.locator('input[data-input="ratio"]').fill(String(round(ratio + 0.2, 3)));
    await sheet.locator('[data-act="ok-ratio"]').click();
    assert(await sheet.locator('input[data-input="ratio"]').count(), 'un cociente equivocado no se acepta');
    await sheet.locator('input[data-input="ratio"]').fill(String(ratio));
    await sheet.locator('[data-act="ok-ratio"]').click();
    await sheet.locator('input[data-input="conc"]').fill(String(round(conc * 1.5, 3)));
    await sheet.locator('[data-act="ok-conc"]').click();
    assert(await sheet.locator('input[data-input="conc"]').count(), 'una concentración equivocada no se acepta');
    await sheet.locator('input[data-input="conc"]').fill(String(conc));
    await sheet.locator('[data-act="ok-conc"]').click();
  }
  await sheet.locator('[data-conc]').waitFor();
  assert(Math.abs(Number(await sheet.locator('[data-conc]').getAttribute('data-conc')) - conc) < 1e-6, 'la concentración medida');
  await shot(page, `${label}-2-recta`);
  await next();

  // 3. Umbrales
  const wrongLevel = ['therapeutic', 'toxic', 'lethal'].find((l) => l !== level);
  if (manual) {
    await sheet.locator(`[data-q="level"] [data-opt="${wrongLevel}"]`).click();
    assert(!(await sheet.locator('[data-act="bpa-next"][data-level]').count()), 'un nivel equivocado no deja seguir');
  }
  await sheet.locator(`[data-q="level"] [data-opt="${level}"]`).click();
  await sheet.locator(`[data-act="bpa-next"][data-level="${level}"]`).waitFor();
  await shot(page, `${label}-3-umbrales`);
  await next();

  // 4. Semivida
  if (manual) {
    await sheet.locator('input[data-input="halvings"]').fill(String(k + 1));
    await sheet.locator('[data-act="ok-halvings"]').click();
    assert(await sheet.locator('input[data-input="halvings"]').count(), 'unas semividas equivocadas no se aceptan');
    await sheet.locator('input[data-input="halvings"]').fill(String(k));
    await sheet.locator('[data-act="ok-halvings"]').click();
  }
  await sheet.locator(`[data-q="when"] [data-opt="${task.answer}"]`).click();
  await shot(page, `${label}-4-semivida`);
  await sheet.locator('[data-act="check"]').click();
  await sheet.locator('.sheet .revealed, .revealed').first().waitFor({ timeout: 5000 });
  return { substance: d.target, level, conc, halvings: k, delta: TOX.toxDelta(d), calc: d.calc };
}
