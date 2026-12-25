// La mesa de trabajo (fase 60). Un documento se resuelve subrayando el dato que importa o, si no hay nada que buscar,
// con el botón «Leído». Sin `hunt` (no se conocen los datos del caso) se prueba trozo a trozo, como quien juega a ciegas.
export async function readDoc(sheet, hunt) {
  const desk = sheet.locator('.mk-desk');
  await sheet.locator('.mk-desk, [data-act="read"]').first().waitFor();
  if (!(await desk.count())) return void (await sheet.locator('[data-act="read"]').click());
  const need = Number(await desk.getAttribute('data-need'));
  if (hunt) {
    for (const g of hunt.groups.slice(0, need)) await sheet.locator(`[data-unit="${g[0]}"]`).click();
    return;
  }
  const ids = await sheet.locator('[data-unit]').evaluateAll((els) => els.map((e) => e.dataset.unit));
  for (const id of ids) {
    if ((await sheet.locator('.mk.hit, .mk-row.hit').count()) >= need) return;
    const u = sheet.locator(`[data-unit="${id}"]`);
    if (await u.count()) await u.click({ timeout: 2000 }).catch(() => {});
  }
}
