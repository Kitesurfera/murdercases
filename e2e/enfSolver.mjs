// Resuelve en la interfaz la tarea del zumbido de la red (fase 27), como lo haría el analista:
//  1. Zumbido: en manual, la frecuencia de la red (50 o 60 Hz); primero la equivocada.
//  2. Enganche: en manual, desliza la curva con + hasta el minuto que encaja (desajuste 0).
//  3. Momento: de las horas marcadas, la del minuto que encaja, y entrega.
// Lo usan e2e/enf.mjs y la partida completa.

export async function solveEnf(page, task, _ENF, { shot, label, assert }) {
  const sheet = page.locator('.sheet');
  const d = task.enf;
  const manual = d.calc === 'manual';
  const next = () => sheet.locator('[data-act="enf-next"]').click();

  // 1. Zumbido
  await sheet.locator('.enf-chart, .enf-scope').first().waitFor();
  if (manual) {
    const wrong = d.base === 50 ? 60 : 50;
    await sheet.locator(`[data-q="hum"] [data-opt="${wrong}"]`).click();
    assert(!(await sheet.locator('[data-hum]').count()), 'un zumbido equivocado no deja seguir');
    await sheet.locator(`[data-q="hum"] [data-opt="${d.base}"]`).click();
  }
  await sheet.locator('[data-hum]').first().waitFor();
  await shot(page, `${label}-1-zumbido`);
  await next();

  // 2. Enganche
  if (manual) {
    if (d.truth > 0) assert(Number(await sheet.locator('[data-fit]').getAttribute('data-fit')) === 0, 'al principio no encaja');
    for (let i = 0; i < d.truth; i++) await sheet.locator('[data-act="off-inc"]').click();
    assert(Number(await sheet.locator('[data-off]').getAttribute('data-off')) === d.truth, `llega al minuto ${d.truth}`);
    assert(Number(await sheet.locator('[data-fit]').getAttribute('data-fit')) === 1, 'encaja (desajuste 0)');
  }
  await sheet.locator('[data-fit="1"]').first().waitFor();
  await shot(page, `${label}-2-enganche`);
  await next();

  // 3. Momento
  await sheet.locator(`[data-q="moment"] [data-opt="${task.answer}"]`).click();
  await shot(page, `${label}-3-momento`);
  await sheet.locator('[data-act="check"]').click();
  await sheet.locator('.sheet .revealed, .revealed').first().waitFor({ timeout: 5000 });
  return { calc: d.calc, base: d.base, truth: d.truth, marks: d.marks.length };
}
