// Resuelve en la interfaz la tarea de la hora de la muerte (fase 19), como lo haría un jugador:
//  1. Medidas y factor corrector (en manual: la fila de la tabla y el peso corregido a mano).
//  2. Nomograma: en manual, marcar las dos temperaturas en sus escalas (y afinar con − / +), girar la regla hasta el
//     cruce, elegir el arco del peso corregido, leer las horas en la lupa y el margen en el anillo.
//  3. Signos: examinar cada uno y, en manual, elegir su fila de la tabla.
//  4. Cruce: la ventana donde se solapan todos los intervalos.
// Lo usan e2e/deathtime.mjs y la partida completa.

/** Punto del viewBox → pantalla, respetando el encaje del SVG (xMidYMid meet). Si el punto queda fuera de la
 *  pantalla (móvil en horizontal: el nomograma es más alto que la vista), desplaza la hoja hasta centrarlo. */
async function toScreen(svg, x, y) {
  await svg.scrollIntoViewIfNeeded();
  const at = async () => {
    const box = await svg.boundingBox();
    const [x0, y0, W, H] = (await svg.getAttribute('viewBox')).split(' ').map(Number);
    const k = Math.min(box.width / W, box.height / H);
    return [box.x + (box.width - W * k) / 2 + (x - x0) * k, box.y + (box.height - H * k) / 2 + (y - y0) * k];
  };
  const p = await at();
  const vh = await svg.evaluate(() => window.innerHeight);
  if (p[1] > 90 && p[1] < vh - 40) return p;
  await svg.evaluate((el, dy) => {
    for (let n = el.parentElement; n; n = n.parentElement)
      if (n.scrollHeight > n.clientHeight + 4 && /auto|scroll/.test(getComputedStyle(n).overflowY)) return void (n.scrollTop += dy);
    window.scrollBy(0, dy);
  }, p[1] - vh / 2);
  return at();
}

/** Marca una temperatura tocando su escala y la afina con los botones − / +, como en el móvil. */
async function markTemp(page, sheet, nomo, key, x, y, want, stepSize) {
  const [sx, sy] = await toScreen(nomo, x, y);
  await page.mouse.click(sx, sy);
  const attr = key === 'tr' ? 'data-tr' : 'data-ta';
  for (let i = 0; i < 40; i++) {
    const v = Number(await nomo.locator(`[${attr}]`).getAttribute(attr));
    if (Math.abs(v - want) < 0.05) return i;
    await sheet.locator(`[data-act="${key}-${v < want ? 'plus' : 'minus'}"]`).click();
  }
  throw new Error(`no se pudo marcar ${key} = ${want}`);
}

export async function solveDeathTime(page, task, DT, { shot, label, assert }) {
  const sheet = page.locator('.sheet');
  const d = task.death;
  const manual = d.calc === 'manual';
  const rd = DT.nomogramReading(d);
  const cf = DT.cfOf(d.cover);
  const arcW = DT.nearestArc(d.weight * cf);

  // 1. Medidas y factor corrector
  await sheet.locator('[data-measures]').waitFor();
  assert(Number(await sheet.locator('[data-rectal]').getAttribute('data-rectal')) === d.rectal, 'la temperatura rectal del informe');
  if (manual) {
    // Una fila equivocada no avanza.
    const wrong = DT.COVERS.find((c) => c.id !== d.cover).id;
    await sheet.locator(`tr[data-cover="${wrong}"] .dtod-row`).click();
    assert(!(await sheet.locator('[data-input="wc"]').count()), 'una fila equivocada de la tabla no deja seguir');
    await sheet.locator(`tr[data-cover="${d.cover}"] .dtod-row`).click();
    await sheet.locator('input[data-input="wc"]').fill(String(DT.r1(d.weight * cf)).replace('.', ','));
    await sheet.locator('[data-act="ok-wc"]').click();
  }
  await sheet.locator('span.bpa-ok[data-input="wc"]').waitFor();
  await shot(page, `${label}-factor`);
  await sheet.locator('[data-act="bpa-next"]').click();

  // 2. Nomograma
  const nomo = sheet.locator('svg.dtod-nomo');
  const N = DT.NOMO;
  const target = DT.rulerAngle(DT.crossX(d.rectal, d.ambient));
  if (manual) {
    const n1 = await markTemp(page, sheet, nomo, 'tr', N.trX, DT.trY(d.rectal), d.rectal, 0.1);
    const n2 = await markTemp(page, sheet, nomo, 'ta', N.taX, DT.taY(d.ambient), d.ambient, 0.5);
    assert(n1 + n2 <= 6, `las escalas se marcan casi a la primera (${n1} + ${n2} toques de ajuste)`);
    // La regla: se toca un punto en su dirección, un poco por encima del cruce (lejos de los avisos de arriba),
    // y se ajusta sola. Si ese punto cae sobre la escala rectal, se toca el extremo.
    const cx = DT.crossX(d.rectal, d.ambient);
    let r = Math.hypot(cx - N.px, N.refY - N.py) + 50;
    let p = DT.arcPoint(0, target, r);
    if (Math.abs(p.x - N.trX) < 28 && p.y <= N.refY + 8) {
      r = N.ring + 6;
      while (N.px + r * Math.cos(target) < 8) r -= 10;
      p = DT.arcPoint(0, target, r);
    }
    const [sx, sy] = await toScreen(nomo, p.x, p.y);
    await page.mouse.click(sx, sy);
    assert(Math.abs(Number(await nomo.getAttribute('data-ruler')) - target) < 1e-3, 'la regla queda sobre el cruce');
    await sheet.locator('.nomo-ruler.ok').waitFor();
    await nomo.evaluate((el) => el.scrollIntoView({ block: 'start' }));
    await shot(page, `${label}-regla`);
    // Un arco equivocado no se marca.
    const wrongArc = DT.ARC_WEIGHTS.find((w) => w !== arcW);
    await sheet.locator(`[data-arc="${wrongArc}"]`).click();
    assert((await sheet.locator(`[data-arc="${wrongArc}"]`).getAttribute('aria-pressed')) === 'false', 'el arco equivocado no se marca');
    await sheet.locator(`[data-arc="${arcW}"]`).click();
    await sheet.locator('.dtod-loupe').waitFor();
    await sheet.locator('input[data-input="hours"]').fill(String(rd.hours).replace('.', ','));
    await sheet.locator('[data-act="ok-hours"]').click();
    await sheet.locator(`[data-q="limit"] [data-opt="${rd.limit}"]`).click();
  }
  const reading = sheet.locator('[data-reading]');
  await reading.waitFor();
  assert(Number(await reading.getAttribute('data-reading')) === rd.hours && Number(await reading.getAttribute('data-limit')) === rd.limit, `lectura ${rd.hours} ± ${rd.limit} h`);
  await shot(page, `${label}-nomograma`);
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
