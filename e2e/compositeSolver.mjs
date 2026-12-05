// Resuelve en la interfaz el retrato robot (fase 28), como lo haría el interrogador:
//  - Lee la declaración del testigo y elige cada rasgo (pelo, ojos, nariz, detalle).
//  - En manual (Inspector/Leyenda) prueba primero un rasgo equivocado y luego el bueno; en automático la app ya
//    los apunta, pero igual se confirman.
//  - Cuando el montaje coincide con la cara descrita, entrega el retrato.
// Lo usan e2e/composite.mjs y la partida completa.

export async function solveComposite(page, task, _C, { shot, label, assert }) {
  const sheet = page.locator('.sheet');
  await sheet.locator('.cmp-sketch').waitFor();
  await shot(page, `${label}-1-inicio`);

  for (const sl of task.slots) {
    if (task.calc === 'manual') {
      const wrong = sl.options.find((o) => o.id !== sl.answer);
      if (wrong) await sheet.locator(`[data-q="${sl.key}"] [data-opt="${wrong.id}"]`).click();
    }
    await sheet.locator(`[data-q="${sl.key}"] [data-opt="${sl.answer}"]`).click();
  }

  assert((await sheet.locator('.cmp-sketch').getAttribute('data-code')) === task.answer, 'el montaje coincide con la cara descrita');
  await shot(page, `${label}-2-montaje`);

  await sheet.locator('[data-act="check"]').click();
  await sheet.locator('.sheet .revealed, .revealed').first().waitFor({ timeout: 5000 });
  return { calc: task.calc, code: task.answer };
}
