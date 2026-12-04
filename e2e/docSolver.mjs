// Resuelve las cuatro tareas de documentos (fase 21) como lo haría un jugador, comprobando cada paso.
// La usan e2e/documents.mjs, la partida completa y la auditoría.
//   solveSignature: cada firma auténtica en transparencia (centrándola a mano si toca) → la lupa (un error primero) → informe.
//   solveUv: tocar sin ultravioleta (no vale) → la casilla buena con UV (una mala antes) → luz rasante → hora original.
//   solvePrintDots: luz azul → leer las columnas (a mano en Leyenda, una suma mal primero) → la impresora → informe.
//   solveTypewriter: una letra buena (no vale) → las letras raras de la carta → muestras → la máquina.

const pause = (page, ms = 120) => page.waitForTimeout(ms);
const next = async (page) => {
  const b = page.locator('.bpa-pane [data-act="next"]');
  await b.scrollIntoViewIfNeeded();
  await b.click();
  await pause(page);
};
const answer = async (page, name, id) => {
  const q = page.locator(`[data-q="${name}"] [data-opt="${id}"]`);
  await q.scrollIntoViewIfNeeded();
  await q.click();
  await page.locator('[data-act="check"]').click();
};

export async function solveSignature(page, task, DOC, { shot = async () => {}, label = 'firma', assert }) {
  await page.locator('[data-questioned]').waitFor();
  const forged = task.questioned.traced !== null;
  const ids = task.exemplars.map((e) => e.id);
  for (const id of ids) {
    const ex = page.locator(`[data-exemplar="${id}"]`);
    await ex.scrollIntoViewIfNeeded();
    await ex.click();
    await page.locator(`[data-overlay="${id}"]`).waitFor({ state: 'attached' });
    if (task.align === 'manual') {
      // La transparencia sale descolocada: se arrastra hasta que encaja.
      assert((await page.locator('svg.docu-sig[data-centred]').first().getAttribute('data-centred')) === '0', 'a mano, la transparencia sale descolocada');
      const svg = page.locator('[data-questioned] svg.docu-sig');
      // En el centro de la vista: lejos de la cabecera de la hoja, que taparía el arrastre.
      await svg.evaluate((el) => el.scrollIntoView({ block: 'center' }));
      await pause(page, 150);
      const b = await svg.boundingBox();
      const k = b.width / DOC.SIG_BOX.w;
      const [x, y] = [b.x + b.width / 2, b.y + b.height / 2];
      await page.mouse.move(x, y);
      await page.mouse.down();
      await page.mouse.move(x - 26 * k, y + 12 * k, { steps: 6 });
      await page.mouse.up();
      await pause(page);
      assert((await page.locator('[data-questioned] svg.docu-sig').getAttribute('data-centred')) === '1', `la transparencia ${id} encaja al soltarla cerca`);
    }
    if (id === (task.questioned.traced ?? ids[0])) await shot(page, `${label}-1-transparencia`);
  }
  assert(Number(await page.locator('[data-compared]').getAttribute('data-compared')) === ids.length, 'comparadas todas las firmas');
  await next(page);
  if (task.loupe) {
    await page.locator('[data-act="loupe"]').waitFor();
    const want = DOC.signsOf(forged);
    // Primero una señal equivocada: no vale.
    const wrong = DOC.SIG_SIGNS.find((x) => !want.includes(x));
    await page.locator(`[data-sign="${wrong}"]`).click();
    await page.locator('[data-act="check-signs"]').click();
    await pause(page);
    assert((await page.locator('[data-act="loupe"]').count()) === 1, 'con una señal equivocada no se pasa');
    await page.locator(`[data-sign="${wrong}"]`).click();
    for (const x of want) await page.locator(`[data-sign="${x}"]`).click();
    const lb = await page.locator('[data-act="loupe"]').boundingBox();
    await page.mouse.click(lb.x + lb.width * 0.45, lb.y + lb.height * 0.6);
    await shot(page, `${label}-2-lupa`);
    await page.locator('[data-act="check-signs"]').click();
    await pause(page);
  }
  await shot(page, `${label}-3-informe`);
  await answer(page, 'sig', task.answer);
  return { forged, exemplars: ids.length, manual: task.align === 'manual' };
}

export async function solveUv(page, task, DOC, { shot = async () => {}, label = 'uv', assert }) {
  await page.locator('.docu-register').waitFor();
  const r = task.rows.findIndex((x) => x.altered);
  const c = task.rows[r].altered.cell;
  const cell = page.locator(`[data-cell="${r}-${c}"]`);
  // Con luz blanca no se ve: no vale.
  await cell.scrollIntoViewIfNeeded();
  await cell.click();
  await pause(page);
  assert((await page.locator('.docu-cell.found').count()) === 0, 'con luz blanca no se encuentra el retoque');
  await page.locator('[data-lamp="uv"]').click();
  const other = page.locator(`[data-cell="${(r + 1) % task.rows.length}-${c}"]`);
  await other.click();
  await pause(page);
  assert((await page.locator('.docu-cell.found').count()) === 0, 'una casilla sin retocar no vale');
  await shot(page, `${label}-1-ultravioleta`);
  await cell.click();
  await page.locator('.docu-cell.found').waitFor();
  await next(page);
  await page.locator('[data-act="rake-angle"]').fill('30');
  assert((await page.locator('.docu-rake').getAttribute('data-rake')) === '0', 'con la luz alta no se leen los surcos');
  await page.locator('[data-act="rake-angle"]').fill(String(DOC.UV_RAKE_MIN + 8));
  await page.locator('.docu-rake[data-rake="1"]').waitFor();
  await shot(page, `${label}-2-rasante`);
  await next(page);
  await answer(page, 'orig', task.answer);
  return { from: task.rows[r].altered.from, now: task.rows[r].cells[c], faint: task.faint };
}

export async function solvePrintDots(page, task, DOC, { shot = async () => {}, label = 'puntos', assert }) {
  await page.locator('[data-print]').waitFor();
  await page.locator('[data-act="blue"]').click();
  await shot(page, `${label}-1-luz-azul`);
  await next(page);
  const grid = DOC.encodeMic(task.mic);
  const need = [DOC.MIC_FIELD_COL.minute, DOC.MIC_FIELD_COL.hour, ...DOC.MIC_FIELD_COL.serial];
  let wrongTried = false;
  for (const c of need) {
    await page.locator(`[data-col="${c + 1}"]`).dispatchEvent('click');
    await page.locator(`[data-colread="${c + 1}"]`).waitFor();
    const v = DOC.micColumnValue(grid, c);
    if (task.calc === 'manual') {
      if (!wrongTried) {
        wrongTried = true;
        await page.locator('[data-act="col-value"]').fill(String(v + 1));
        await page.locator('[data-act="col-check"]').click();
        await pause(page);
        assert((await page.locator('[data-act="col-value"]').count()) === 1, 'una suma equivocada no vale');
      }
      await page.locator('[data-act="col-value"]').fill(String(v));
      await page.locator('[data-act="col-check"]').click();
      await pause(page);
    }
  }
  const hh = (n) => String(n).padStart(2, '0');
  assert((await page.locator('[data-field="hour"]').textContent()) === `${hh(task.mic.hour)}:${hh(task.mic.minute)}`, 'hora leída en la rejilla');
  assert((await page.locator('[data-field="serial"]').textContent()).replace(/\s/g, '') === task.mic.serial, 'número de serie leído');
  await shot(page, `${label}-2-rejilla`);
  await next(page);
  const wrong = task.printers.find((p) => p.serial !== task.mic.serial);
  await page.locator(`[data-printer="${wrong.serial}"]`).click();
  await pause(page);
  assert((await page.locator(`[data-printer="${wrong.serial}"][aria-pressed="true"]`).count()) === 0, 'otra impresora no vale');
  await page.locator(`[data-printer="${task.mic.serial}"]`).click();
  await next(page);
  await answer(page, 'print', task.answer);
  return { serial: task.mic.serial, manual: task.calc === 'manual' };
}

export async function solveTypewriter(page, task, DOC, { shot = async () => {}, label = 'maquina', assert }) {
  await page.locator('[data-letter]').waitFor();
  const used = task.machines.find((m) => m.id === task.used);
  const text = task.doc.lines.join('\n').toLowerCase();
  const odd = used.defects.filter((d) => text.includes(d.ch));
  // Una letra que sale bien: no vale.
  const fine = [...new Set(text.replace(/[^a-z]/g, ''))].find((ch) => !DOC.defectOf(used.defects, ch));
  if (fine) {
    await page.locator(`[data-letter] [data-ch="${fine}"]`).first().click();
    await pause(page);
    assert(Number(await page.locator('[data-found]').getAttribute('data-found')) === 0, 'una letra que sale bien no cuenta');
  }
  for (const d of odd) {
    const ch = page.locator(`[data-letter] [data-ch="${d.ch}"]`).first();
    await ch.scrollIntoViewIfNeeded();
    await ch.click();
    await pause(page, 80);
  }
  assert(Number(await page.locator('[data-found]').getAttribute('data-found')) === odd.length, `letras raras: ${odd.length}`);
  await shot(page, `${label}-1-carta`);
  await next(page);
  await page.locator('.docu-samples').waitFor();
  await shot(page, `${label}-2-muestras`);
  await next(page);
  await answer(page, 'machine', task.answer);
  return { odd: odd.length, machines: task.machines.length };
}
