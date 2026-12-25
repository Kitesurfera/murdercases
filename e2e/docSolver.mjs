// Resuelve las cuatro tareas de documentos (fases 21 y 67) como lo haría un jugador, comprobando cada paso.
// La usan e2e/documents.mjs, la partida completa y la auditoría.
//   solveSignature: cada firma auténtica se arrastra encima de la dudosa → la lupa por las señales → informe firmado.
//   solveUv: la lámpara ultravioleta por el libro (una hora buena antes, no vale) → frotar la hoja de debajo → la hora.
//   solvePrintDots: luz azul → plantilla en su sitio → sumar los puntos (en Leyenda) → la impresora (otra antes, no vale).
//   solveTypewriter: una letra buena (no vale) → las raras de la carta → probarlas en cada máquina → la que las hace igual.

const pause = (page, ms = 120) => page.waitForTimeout(ms);
const centre = async (page, loc) => {
  await loc.evaluate((el) => el.scrollIntoView({ block: 'center' }));
  await pause(page, 150);
  return loc.boundingBox();
};
const tapFree = (loc) => loc.click();

export async function solveSignature(page, task, DOC, { shot = async () => {}, label = 'firma', assert }) {
  const svg = page.locator('[data-questioned] svg.docu-sig');
  await svg.waitFor();
  const forged = task.questioned.traced !== null;
  const ids = task.exemplars.map((e) => e.id);
  const set = DOC.signatureSet(task.sig.seed, task.sig.name, ids, task.questioned.traced);
  let compared = 0;
  // La plantilla del calco, la última: así se comprueban también las que no coinciden.
  for (const id of [...ids].sort((a, b) => (a === task.questioned.traced ? 1 : 0) - (b === task.questioned.traced ? 1 : 0))) {
    const ex = page.locator(`[data-exemplar="${id}"]`);
    await ex.scrollIntoViewIfNeeded();
    await tapFree(ex);
    await page.locator(`[data-overlay="${id}"]`).waitFor({ state: 'attached' });
    assert((await svg.getAttribute('data-centred')) === '0', 'la transparencia sale descolocada');
    const b = await centre(page, svg);
    const k = b.width / DOC.SIG_BOX.w;
    const [x, y] = [b.x + b.width / 2, b.y + b.height / 2];
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x - 34 * k, y + 20 * k, { steps: 8 });
    const match = Number(await page.locator('[data-match]').getAttribute('data-match'));
    if (id === task.questioned.traced) {
      assert(match > 90, `la plantilla coincide: ${match} %`);
      await shot(page, `${label}-1-transparencia`);
    } else assert(match < 75, `una firma auténtica no coincide del todo: ${match} %`);
    await page.mouse.up();
    compared++;
    if (compared < ids.length) await page.locator(`.dl-files[data-compared="${compared}"]`).waitFor();
  }
  if (task.loupe) {
    await page.locator('svg.docu-sig[data-loupe="1"]').waitFor();
    const b = await centre(page, svg);
    const k = b.width / DOC.SIG_BOX.w;
    const at = (p) => [b.x + p.x * k, b.y + (p.y + 40) * k];
    const [m, l] = set.questioned;
    const mid = (i) => ({ x: (m[i].x + m[i + 1].x) / 2, y: (m[i].y + m[i + 1].y) / 2 });
    const spots = [l[l.length - 1], ...(forged ? [mid(set.lifts[0])] : []), m[Math.round((m.length - 1) * 0.47)]];
    // Lejos de la firma no se encuentra nada.
    await page.mouse.move(...at({ x: 290, y: -34 }));
    await page.mouse.down();
    await pause(page, 600);
    assert(Number(await page.locator('[data-signs]').getAttribute('data-signs')) === 0, 'en el papel en blanco no hay señales');
    let n = 0;
    for (const p of spots) {
      await page.mouse.move(...at(p), { steps: 6 });
      await page.locator(`[data-signs="${++n}"]`).waitFor();
      if (n === 2) await shot(page, `${label}-2-lupa`);
    }
    await page.mouse.up();
    for (const x of DOC.signsOf(forged)) assert((await page.locator(`[data-sign="${x}"]`).count()) === 1, `señal ${x} anotada`);
  }
  const opt = page.locator(`[data-q="sig"] [data-opt="${task.answer}"]`);
  await opt.scrollIntoViewIfNeeded();
  await opt.click();
  await pause(page, 500);
  await shot(page, `${label}-3-informe`);
  await page.locator('[data-act="check"]').click();
  return { forged, exemplars: ids.length, manual: task.align === 'manual' };
}

export async function solveUv(page, task, DOC, { shot = async () => {}, label = 'uv', assert }) {
  await page.locator('.docu-register').waitFor();
  const r = task.rows.findIndex((x) => x.altered);
  const c = task.rows[r].altered.cell;
  const cell = page.locator(`[data-cell="${r}-${c}"]`);
  await page.locator(`[data-cell="${(r + 1) % task.rows.length}-${c}"]`).click();
  await pause(page);
  assert((await page.locator('.docu-cell.found').count()) === 0, 'una casilla sin retocar no vale');
  // La lámpara sigue al dedo: se lleva hasta la casilla retocada.
  const b = await centre(page, cell);
  const [x, y] = [b.x + b.width / 2, b.y + b.height / 2];
  await page.mouse.move(x + 60, y - 30);
  await page.mouse.down();
  await page.mouse.move(x + 14, y - 8, { steps: 6 });
  await page.mouse.up();
  const lamp = await page.locator('.docu-register .dl-lamp').boundingBox();
  assert(Math.hypot(lamp.x + lamp.width / 2 - x - 14, lamp.y + lamp.height / 2 - y + 8) < 4, 'la lámpara sigue al dedo');
  await shot(page, `${label}-1-ultravioleta`);
  await cell.click();
  await page.locator('.docu-cell.found').waitFor();
  // Frotar la hoja de debajo: de lado a lado.
  const toner = page.locator('.dl-toner');
  await toner.waitFor();
  await pause(page, 500);
  const t = await centre(page, toner);
  await page.mouse.move(t.x + t.width * 0.05, t.y + t.height * 0.4);
  await page.mouse.down();
  await page.mouse.move(t.x + t.width * 0.5, t.y + t.height * 0.55, { steps: 14 });
  assert((await toner.getAttribute('data-toner')) === '0', 'a medias aún no se lee');
  await shot(page, `${label}-2-toner`);
  await page.mouse.move(t.x + t.width * 0.96, t.y + t.height * 0.5, { steps: 14 });
  await page.mouse.up();
  await page.locator('.dl-toner[data-toner="1"]').waitFor();
  const q = page.locator(`[data-q="orig"] [data-opt="${task.answer}"]`);
  await q.scrollIntoViewIfNeeded();
  await q.click();
  await pause(page, 500);
  await shot(page, `${label}-3-hora`);
  await page.locator('[data-act="check"]').click();
  return { from: task.rows[r].altered.from, now: task.rows[r].cells[c], faint: task.faint };
}

export async function solvePrintDots(page, task, DOC, { shot = async () => {}, label = 'puntos', assert }) {
  const sheet = page.locator('.docu-print');
  await sheet.waitFor();
  assert((await page.locator('[data-act="zoom"]').count()) === 0, 'sin luz azul no hay puntos que ampliar');
  const b = await centre(page, sheet);
  await page.mouse.move(b.x + b.width * 0.8, b.y + b.height * 0.2);
  await page.mouse.down();
  await page.mouse.move(b.x + b.width * 0.45, b.y + b.height * 0.7, { steps: 8 });
  await page.mouse.up();
  await shot(page, `${label}-1-luz-azul`);
  await page.locator('[data-act="zoom"]').click();
  // La plantilla: soltada lejos no lee; en su sitio, sí.
  const mic = page.locator('.dl-mic');
  await mic.waitFor();
  await pause(page, 600);
  const m = await centre(page, mic);
  const k = m.width / 366;
  const [x, y] = [m.x + m.width * 0.5, m.y + m.height * 0.55];
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x - 20 * k, y - 10 * k, { steps: 5 });
  await page.mouse.up();
  assert((await mic.getAttribute('data-template')) === '0', 'la plantilla fuera de su sitio no lee');
  await shot(page, `${label}-2-plantilla`);
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x - (22 * 2.3 - 20) * k, y - 17 * k, { steps: 8 });
  await page.mouse.up();
  await page.locator('.dl-mic[data-template="1"]').waitFor();
  if (task.calc === 'manual') {
    assert((await page.locator('[data-printer]').count()) === 0, 'sin sumar los puntos no se busca la impresora');
    const bulbs = page.locator('[data-bulb]');
    for (let i = 0, n = await bulbs.count(); i < n; i++) await bulbs.nth(i).click();
  }
  const hh = (n) => String(n).padStart(2, '0');
  assert((await page.locator('[data-field="hour"]').textContent()) === hh(task.mic.hour), 'hora leída en la rejilla');
  assert((await page.locator('[data-field="minute"]').textContent()) === hh(task.mic.minute), 'minutos leídos en la rejilla');
  assert((await page.locator('[data-field="serial"]').textContent()).replace(/\s/g, '') === task.mic.serial, 'número de serie leído');
  await pause(page, 700);
  await shot(page, `${label}-3-datos`);
  const wrong = task.printers.find((p) => p.serial !== task.mic.serial);
  await page.locator(`[data-printer="${wrong.serial}"]`).click();
  await pause(page);
  assert((await page.locator('[data-act="check"]').count()) === 0, 'otra impresora no vale');
  await page.locator(`[data-printer="${task.mic.serial}"]`).click();
  await pause(page, 1500);
  await shot(page, `${label}-4-impresora`);
  await page.locator('[data-act="check"]').click();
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
  await page.locator('.dl-bench').waitFor();
  await pause(page, 600);
  // Sin probar las teclas no se firma.
  await page.locator('[data-act="check"]').click();
  await pause(page, 200);
  assert((await page.locator('.dl-bench [data-act="check"]').count()) === 1, 'sin probar las teclas no se firma');
  for (const m of [...task.machines].sort((a, b) => (a.id === used.id ? 1 : 0) - (b.id === used.id ? 1 : 0))) {
    await page.locator(`[data-machine="${m.id}"]`).click();
    for (const d of odd) await page.locator(`[data-key="${d.ch}"]`).click();
    const v = await page.locator(`[data-machine="${m.id}"]`).getAttribute('data-verdict');
    assert(v === (m.id === used.id ? 'yes' : 'no'), `${m.label}: ${v}`);
    if (m.id !== used.id) await shot(page, `${label}-2-otra`);
  }
  await pause(page, 300);
  await shot(page, `${label}-3-la-buena`);
  await page.locator('[data-act="check"]').click();
  return { odd: odd.length, machines: task.machines.length };
}
