// Resuelve en la interfaz la tarea de la hora de la muerte (fase 19), como lo haría un jugador:
//  1. Medidas: en manual, elegir el dibujo que describe cómo estaba el cuerpo.
//  2. Enfriamiento: en manual, mover las horas hasta que el termómetro marca lo medido.
//  3. Signos: examinar cada uno y, en manual, elegir su fila de la tabla.
//  4. Cruce: la ventana donde se solapan todos los intervalos.
// Lo usan e2e/deathtime.mjs y la partida completa.

export async function solveDeathTime(page, task, DT, { shot, label, assert }) {
  const sheet = page.locator('.sheet');
  const d = task.death;
  const manual = d.calc === 'manual';
  const rd = DT.nomogramReading(d);

  // 1. Medidas y factor corrector
  await sheet.locator('[data-measures]').waitFor();
  assert(Number(await sheet.locator('[data-rectal]').getAttribute('data-rectal')) === d.rectal, 'la temperatura rectal del informe');
  if (manual) {
    // Una fila equivocada no avanza.
    const wrong = DT.COVERS.find((c) => c.id !== d.cover).id;
    await sheet.locator(`[data-cover="${wrong}"]`).click();
    assert(!(await sheet.locator('[data-act="bpa-next"]').count()), 'un dibujo equivocado no deja seguir');
    await sheet.locator(`[data-cover="${d.cover}"]`).click();
  }
  await sheet.locator('[data-cf]').waitFor();
  await shot(page, `${label}-factor`);
  await sheet.locator('[data-act="bpa-next"]').click();

  // 2. Enfriamiento
  if (manual) {
    const bar = sheet.locator('[data-act="cool"]');
    const slide = (v) => bar.evaluate((el, x) => { Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(el, x); el.dispatchEvent(new Event('input', { bubbles: true })); }, String(v));
    await slide(Math.max(0, rd.hours - 1));
    assert(!(await sheet.locator('[data-reading]').count()), 'una hora antes aún no está a la temperatura medida');
    await slide(rd.hours);
  }
  const reading = sheet.locator('[data-reading]');
  await reading.waitFor();
  assert(Number(await reading.getAttribute('data-reading')) === rd.hours && Number(await reading.getAttribute('data-limit')) === rd.limit, `lectura ${rd.hours} ± ${rd.limit} h`);
  await shot(page, `${label}-enfriamiento`);
  await sheet.locator('[data-act="bpa-next"]').click();

  // 3. Signos
  const signs = sheet.locator('li.dtod-sign');
  assert((await signs.count()) === d.signs.length, `${d.signs.length} signos`);
  for (const [i, x] of d.signs.entries()) {
    const li = signs.nth(i);
    await li.locator('[data-act="examine"]').click();
    if (manual) await li.locator(`[data-row="${x.state}"]`).click();
    assert((await li.getAttribute('data-done')) === '1', `signo ${x.kind}: ${x.state}`);
  }
  await shot(page, `${label}-signos`);
  await sheet.locator('[data-act="bpa-next"]').click();

  // 4. Cruce: la franja donde se solapan los intervalos es la respuesta
  const chart = sheet.locator('svg.dtod-cross');
  await chart.waitFor();
  const lo = Number(await chart.getAttribute('data-lo'));
  const hi = Number(await chart.getAttribute('data-hi'));
  const round5 = (m) => Math.round(m / 5) * 5;
  const pick = `w${round5(d.at - hi * 60)}_${round5(d.at - lo * 60)}`;
  assert(pick === task.answer, `ventana del cruce ${pick} (respuesta ${task.answer})`);
  await sheet.locator(`[data-q="window"] [data-opt="${pick}"]`).click();
  await shot(page, `${label}-cruce`);
  await sheet.locator('[data-act="check"]').click();
  await sheet.locator('.revealed').waitFor({ timeout: 5000 });
}
