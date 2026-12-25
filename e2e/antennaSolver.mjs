// Resuelve en la interfaz la tarea de antenas de telefonía (fases 26 y 54), como lo haría el analista: enciende las tres
// antenas, de la más lejana a la más cercana (en manual, marcando el lado y la distancia; la primera vez, mal), y elige el
// sitio donde coinciden las tres luces.
// Lo usan e2e/antenna.mjs y la partida completa.

export async function solveAntenna(page, task, ANT, { shot, label, assert }) {
  const sheet = page.locator('.sheet');
  const d = task.antenna;
  const manual = d.calc === 'manual';
  const order = [...d.towers].sort((a, b) => b.dist - a.dist);
  const lit = () => sheet.locator('.city').getAttribute('data-lit');
  const on = sheet.locator('[data-act="ant-on"]');
  const settle = () => (process.env.SHOTS ? page.waitForTimeout(1900) : null);

  await sheet.locator('.city').waitFor();
  await sheet.locator('.city-t').first().waitFor({ timeout: 20000 });
  await shot(page, `${label}-0-inicio`);
  for (const [i, t] of order.entries()) {
    if (manual) {
      const far = sheet.locator('[data-input="ant-far"]');
      if (i === 0) {
        assert(await on.isDisabled(), 'sin lado ni distancia no se enciende');
        await sheet.locator(`[data-dir="${(t.sector + 3) % 8}"]`).click();
        await far.fill(String(t.ta));
        await on.click();
        assert((await lit()) === '0', 'un lado equivocado no se acepta');
      }
      await sheet.locator(`[data-dir="${t.sector}"]`).click();
      await far.fill(String(t.ta === 9 ? 8 : t.ta + 1));
      if (i === 0) {
        await on.click();
        assert((await lit()) === '0', 'una distancia equivocada no se acepta');
      }
      await far.fill(String(t.ta));
      if (i === 1) await shot(page, `${label}-1-apuntando`);
    }
    await on.click();
    // En la Academia la tarea no va en una ficha: el localizador vale en los dos sitios.
    await sheet.locator(`.city[data-lit="${i + 1}"]`).waitFor();
    await settle();
    await shot(page, `${label}-${i + 2}-antena`);
    if (!manual) {
      // Los sitios que no encajan con lo encendido, tachados; la escena, nunca.
      for (const p of d.places) {
        const fits = order.slice(0, i + 1).every((x) => ANT.fitsTower(d, x, p));
        assert((await sheet.locator(`[data-pin="${p.id}"]`).getAttribute('data-out')) === (fits ? '0' : '1'), `«${p.id}» ${fits ? 'sigue' : 'se tacha'} con ${i + 1} antenas`);
      }
    }
  }
  await sheet.locator(`.city [data-pin="${task.answer}"]`).click();
  assert((await sheet.locator(`[data-q="place"] [data-opt="${task.answer}"]`).getAttribute('class')).includes('active') || (await sheet.locator(`.city [data-pin="${task.answer}"]`).getAttribute('aria-pressed')) === 'true', 'el sitio se elige en el mapa');
  await shot(page, `${label}-5-lugar`);
  await sheet.locator('[data-act="check"]').click();
  await sheet.locator('.sheet .revealed, .revealed').first().waitFor({ timeout: 5000 });
  return { calc: d.calc, serving: order[0].id, dist: order[0].dist, places: d.places.length };
}
