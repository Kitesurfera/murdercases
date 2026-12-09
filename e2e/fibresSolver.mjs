// Resuelve en la interfaz la tarea de pelos y fibras (fase 33), como lo haría el criminalista:
//  1. Cinta: frota la cinta sobre la manga arrastrando el dedo (un trazo en zigzag) hasta apretarla y la levanta.
//  2. Microscopio: mira cada resto; en manual, compara con la chuleta y la muestra de la víctima; elige el color del
//     pelo arrancado y entrega.
// Lo usan e2e/fibres.mjs y la partida completa.

export async function solveFibres(page, task, FIB, { shot, label, assert, tryWrong = false }) {
  const sheet = page.locator('.sheet');
  const d = task.fibres;
  const sleeve = sheet.locator('.fib-sleeve');
  await sleeve.waitFor();
  assert(await sheet.locator('[data-act="fib-lift"]').isDisabled(), 'sin apretar, la cinta no se levanta');

  // Frotar: tres pasadas de lado a lado con el ratón apretado.
  await sleeve.scrollIntoViewIfNeeded();
  const box = await sleeve.boundingBox();
  for (const fy of [0.32, 0.5, 0.7]) {
    await page.mouse.move(box.x + box.width * 0.1, box.y + box.height * fy);
    await page.mouse.down();
    for (let k = 0; k <= 24; k++) await page.mouse.move(box.x + box.width * (0.08 + (0.86 * k) / 24), box.y + box.height * fy, { steps: 2 });
    await page.mouse.up();
  }
  const pressed = Number(await sleeve.getAttribute('data-pressed'));
  assert(pressed >= 75, `la cinta queda apretada (${pressed} %)`);
  await shot(page, `${label}-1-cinta`);
  await sheet.locator('[data-act="fib-lift"]').click();

  // Microscopio: cada resto, de uno en uno.
  await sheet.locator('.fib-slide').waitFor();
  for (const t of d.traces) {
    await sheet.locator(`[data-trace="${t.id}"]`).click();
    await sheet.locator(`[data-zoom="${t.id}"]`).waitFor();
    const kind = await sheet.locator('.fib-scope .fib-zoom').getAttribute('data-kind');
    assert(kind === t.kind, `el resto ${t.id} se ve como ${t.kind}`);
  }
  const pulled = FIB.pulledTrace(d);
  await sheet.locator(`[data-trace="${pulled.id}"]`).click();
  const root = await sheet.locator('.fib-scope .fib-zoom').getAttribute('data-root');
  assert(root === 'pulled', 'el arrancado se ve con la raíz estirada');
  if (d.calc === 'manual') assert(await sheet.locator('.fib-refs .fib-key').count(), 'en manual, chuleta y muestras de referencia');
  else assert(await sheet.locator('.fib-tag.hot').count(), 'en automático, la app lo etiqueta');
  await shot(page, `${label}-2-microscopio`);

  if (tryWrong) {
    // El color de la víctima (o el del animal) no vale.
    const wrong = `h-${d.victimHair !== d.hair ? d.victimHair : d.traces.find((t) => t.kind === 'animal').colour}`;
    await sheet.locator(`[data-q="hair"] [data-opt="${wrong}"]`).click();
    await sheet.locator('[data-act="check"]').click();
    await page.waitForTimeout(400);
    assert(!(await sheet.locator('.revealed').count()), 'un color equivocado no resuelve');
  }
  await sheet.locator(`[data-q="hair"] [data-opt="${task.answer}"]`).click();
  await shot(page, `${label}-3-color`);
  await sheet.locator('[data-act="check"]').click();
  await sheet.locator('.sheet .revealed, .revealed').first().waitFor({ timeout: 5000 });
  return { hair: d.hair, calc: d.calc, traces: d.traces.length };
}
