// La mesa de trabajo (fase 60). Un documento se resuelve subrayando el dato que importa o, si no hay nada que buscar,
// con el botón «Leído». Sin `hunt` (no se conocen los datos del caso) se prueba trozo a trozo, como quien juega a ciegas.
export async function readDoc(sheet, hunt, o = {}) {
  await getPaper(sheet, o);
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

/** Fase 77: conseguir el papel: cajón y carpeta, sobre, trozos o polvo. Con el dedo, como quien juega. */
export async function getPaper(sheet, { onStage, clumsy } = {}) {
  await sheet.locator('[data-uw], .mk-desk, [data-act="read"]').first().waitFor();
  const uw = sheet.locator('[data-uw]');
  if (!(await uw.count())) return null;
  const page = sheet.page();
  const kind = await uw.getAttribute('data-uw');
  await page.waitForTimeout(450); // la hoja termina de subir
  const mid = async (l) => {
    await l.evaluate((el) => el.scrollIntoView({ block: 'center' }));
    return l.boundingBox();
  };
  await onStage?.(kind, 1);
  if (kind === 'drawer') {
    for (const i of [0, 1, 2]) {
      const d = uw.locator(`[data-drawer="${i}"]`);
      if (!(await d.count())) break;
      await d.click();
      await page.waitForTimeout(150);
      if (await uw.locator('[data-folder]').count()) break;
    }
    await page.waitForTimeout(500);
    await onStage?.(kind, 2);
    if (clumsy) await uw.locator('[data-folder]:not(.it)').first().click();
    await uw.locator('[data-folder].it').click();
  } else if (kind === 'envelope') {
    const k = uw.locator('[data-act="knife"] circle');
    await mid(uw.locator('svg'));
    const b = await k.boundingBox();
    const s = await uw.locator('svg').evaluate((el) => el.getScreenCTM().a);
    const [x, y] = [b.x + b.width / 2, b.y + b.height / 2];
    await page.mouse.move(x, y);
    await page.mouse.down();
    for (let i = 1; i <= 14; i++) {
      await page.mouse.move(x + (332 * s * i) / 14 + 2, y + 2);
      if (i === 8) await onStage?.(kind, 2);
    }
    await page.mouse.up();
    await page.waitForTimeout(1000);
    await onStage?.(kind, 3);
  } else if (kind === 'torn') {
    await mid(uw.locator('.uw-table'));
    for (let n = 0; n < 40; n++) {
      // El que esté más arriba del montón: se coge por un punto que se vea y se lleva a su sitio.
      const g = await uw.locator('.uw-table').evaluate((root) => {
        const ghost = root.querySelector('.uw-ghost').getBoundingClientRect();
        for (const el of [...root.querySelectorAll('[data-ok="0"]')]) {
          const r = el.parentElement.getBoundingClientRect();
          for (let i = 1; i < 14; i++)
            for (let j = 1; j < 14; j++) {
              const [x, y] = [r.left + (r.width * i) / 14, r.top + (r.height * j) / 14];
              if (x > 2 && x < innerWidth - 2 && y > 2 && y < innerHeight - 2 && document.elementFromPoint(x, y) === el) return { x, y, dx: ghost.left - r.left, dy: ghost.top - r.top };
            }
        }
        return null;
      });
      if (!g) break;
      await page.mouse.move(g.x, g.y);
      await page.mouse.down();
      for (let i = 1; i <= 8; i++) await page.mouse.move(g.x + (g.dx * i) / 8, g.y + (g.dy * i) / 8);
      await page.mouse.up();
      if (n === 2) await onStage?.(kind, 2);
    }
    await onStage?.(kind, 3);
  } else {
    const b = await mid(uw.locator('canvas'));
    const rows = 7;
    for (let r = 0; r < rows && (await uw.locator('canvas').count()); r++) {
      const y = b.y + (b.height * (r + 0.5)) / rows;
      await page.mouse.move(b.x + 4, y);
      await page.mouse.down();
      for (let i = 1; i <= 8; i++) await page.mouse.move(b.x + 4 + ((b.width - 8) * i) / 8, y);
      await page.mouse.up();
      if (r === 2) await onStage?.(kind, 2);
    }
  }
  await uw.waitFor({ state: 'detached', timeout: 6000 });
  return kind;
}
