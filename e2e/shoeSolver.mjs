// Resuelve en la interfaz la tarea de huella de calzado (fase 25), como lo haría el criminalista:
//  1. Catálogo: toca el modelo que cuadra con el dibujo de la escena (en manual, primero el parecido, que no vale).
//  2. Desgaste: marca la zona más gastada de la suela (en manual, primero una equivocada).
//  3. Zancada: en manual, la estatura por la longitud del paso.
//  4. Talla: elige la talla por la longitud de la huella y entrega.
// Lo usan e2e/shoe.mjs y la partida completa.

export async function solveShoe(page, task, SHOE, { shot, label, assert }) {
  const sheet = page.locator('.sheet');
  const d = task.shoe;
  const manual = d.calc === 'manual';
  const look = SHOE.lookalikeOf(d.model);
  const height = SHOE.heightFromStep(d.step);
  const next = () => sheet.locator('[data-act="bpa-next"]').click();
  const wears = ['heel-out', 'heel-in', 'forefoot', 'even'];

  // 1. Catálogo
  await sheet.locator('.shoe-catalog').waitFor();
  if (manual) {
    await sheet.locator(`[data-q="model"] [data-opt="${look}"]`).click();
    assert(!(await sheet.locator('[data-model]').count()), 'el modelo parecido no vale como respuesta');
  }
  await sheet.locator(`[data-q="model"] [data-opt="${d.model}"]`).click();
  await sheet.locator(`[data-model="${d.model}"]`).waitFor();
  await shot(page, `${label}-1-catalogo`);
  await next();

  // 2. Desgaste
  const wrongWear = wears.find((w) => w !== d.wear);
  if (manual) {
    await sheet.locator(`[data-q="wear"] [data-opt="${wrongWear}"]`).click();
    assert(!(await sheet.locator('[data-wear]').count()), 'un desgaste equivocado no deja seguir');
  }
  await sheet.locator(`[data-q="wear"] [data-opt="${d.wear}"]`).click();
  await sheet.locator(`[data-wear="${d.wear}"]`).waitFor();
  await shot(page, `${label}-2-desgaste`);
  await next();

  // 3. Zancada
  if (manual) {
    await sheet.locator('input[data-input="height"]').fill(String(height + 6));
    await sheet.locator('[data-act="ok-height"]').click();
    assert(await sheet.locator('input[data-input="height"]').count(), 'una estatura equivocada no se acepta');
    await sheet.locator('input[data-input="height"]').fill(String(height));
    await sheet.locator('[data-act="ok-height"]').click();
  }
  await sheet.locator('[data-height]').first().waitFor();
  await shot(page, `${label}-3-zancada`);
  await next();

  // 4. Talla
  await sheet.locator(`[data-q="size"] [data-opt="${task.answer}"]`).click();
  await shot(page, `${label}-4-talla`);
  await sheet.locator('[data-act="check"]').click();
  await sheet.locator('.sheet .revealed, .revealed').first().waitFor({ timeout: 5000 });
  return { model: d.model, size: d.size, height, wear: d.wear, calc: d.calc };
}
