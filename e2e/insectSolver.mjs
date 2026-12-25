// Resuelve en la interfaz la tarea de insectos (fases 23 y 68), como lo haría un jugador:
//  1. La mosca: primero una de la caja que no casa con la media atrapada y luego la buena.
//  2. Las larvas: cada plato bajo la lupa y, en manual, a su sitio de la línea de la vida (las grandes, midiéndolas).
//  3. Rebobinar: en manual, la temperatura del sitio; después se arrastra el tiempo hasta que solo quedan huevos.
// Lo usan e2e/insects.mjs, la Academia y la partida completa.

export async function solveInsects(page, task, INS, { shot, label, assert }) {
  const sheet = page.locator('.sheet');
  const d = task.insects;
  const manual = d.calc === 'manual';
  const old = INS.oldest(d.specimens);
  const need = INS.specimenAdh(d.species, old);
  const sp = INS.SPECIES[d.species];

  // 1. La mosca
  await sheet.locator(`[data-fly="${d.species}"]`).waitFor();
  const other = INS.SPECIES_IDS.find((x) => x !== d.species);
  await sheet.locator(`[data-fly-card="${other}"]`).click();
  await sheet.locator('[data-diff]').waitFor();
  assert(!(await sheet.locator('[data-specimen]').count()), 'con otra mosca no se pasa a las larvas');
  await shot(page, `${label}-1-no-casan`);
  await sheet.locator(`[data-fly-card="${d.species}"]`).click();
  await sheet.locator(`[data-species="${d.species}"]`).waitFor();

  // 2. Las larvas
  for (const [i, x] of d.specimens.entries()) {
    const dish = sheet.locator(`[data-specimen="${x.id}"]`);
    await dish.click();
    if (manual) {
      const slits = Number(await sheet.locator('.bug-scope [data-slits]').getAttribute('data-slits'));
      assert(slits === INS.slitsOf(x.stage), `la lupa enseña ${INS.slitsOf(x.stage)} ranuras en ${x.id}`);
      const wrong = INS.STAGES.find((k) => k !== x.stage && sp.adh[k] !== undefined);
      await sheet.locator(`[data-stage="${wrong}"]`).click();
      assert((await dish.getAttribute('data-done')) === '0', 'una edad que no cuadra con la lupa no se acepta');
      if (i === 0) await shot(page, `${label}-2-lupa`);
      await sheet.locator(`[data-stage="${x.stage}"]`).click();
      if (x.stage === 'l3') {
        const ruler = sheet.locator('.bug-ruler.live');
        await ruler.scrollIntoViewIfNeeded();
        const r = await ruler.boundingBox();
        const px = (mm) => r.x + (r.width * (16 + mm * 15)) / 347;
        const drag = async (mm) => {
          await page.mouse.move(px(2), r.y + r.height * 0.4);
          await page.mouse.down();
          await page.mouse.move(px(mm), r.y + r.height * 0.4, { steps: 6 });
          await page.mouse.up();
        };
        await drag(x.mm - 3);
        assert((await dish.getAttribute('data-done')) === '0', 'la marca de la regla tiene que llegar a la punta');
        await shot(page, `${label}-3-regla`);
        await drag(x.mm);
      }
    }
    await sheet.locator(`[data-specimen="${x.id}"][data-done="1"]`).waitFor();
  }
  await sheet.locator(`[data-oldest="${old.id}"]`).waitFor();
  await sheet.locator('.bug-line').scrollIntoViewIfNeeded();
  await shot(page, `${label}-4-linea`);

  // 3. Rebobinar
  if (manual) {
    await sheet.locator(`[data-offset="${d.offset ? 0 : 3}"]`).click();
    assert(!(await sheet.locator('.bug-rewind').count()), 'sin la temperatura del sitio no se rebobina');
    await shot(page, `${label}-5-temperatura`);
    await sheet.locator(`[data-offset="${d.offset}"]`).click();
  }
  const rew = sheet.locator('.bug-rewind');
  await rew.waitFor();
  assert(await sheet.locator('[data-act="check"]').isDisabled(), 'sin rebobinar no se firma');
  const svg = rew.locator('svg');
  await svg.scrollIntoViewIfNeeded();
  const cum = INS.cumulative(d, sp.base);
  const k = INS.insectBlock(d);
  const n = d.temps.length;
  const r = await svg.boundingBox();
  const x = (b) => r.x + (r.width * (8 + 344 - b * (344 / n))) / 360;
  const y = r.y + (r.height * 230) / 286;
  await page.mouse.move(x(0), y);
  await page.mouse.down();
  await page.mouse.move(x(Math.ceil(k / 2)), y, { steps: 8 });
  assert(Number(await rew.getAttribute('data-sum')) < need && (await rew.getAttribute('data-born')) === '0', 'a medio camino aún es una larva');
  await shot(page, `${label}-6-rebobinar`);
  await page.mouse.move(x(k + 2), y, { steps: 8 });
  await page.mouse.up();
  const at = Number(await rew.getAttribute('data-back'));
  if (at > k + 1) assert((await rew.getAttribute('data-born')) === '0', 'si se pasa, aún no había moscas');
  for (let i = at; i > k + 1; i--) await sheet.locator('[data-act="forward"]').click();
  for (let i = at; i < k + 1; i++) await sheet.locator('[data-act="back"]').click();
  assert(Number(await rew.getAttribute('data-sum')) === cum[k] && cum[k] >= need && (await rew.getAttribute('data-born')) === '1', `con ${cum[k]} grados-hora solo quedan huevos`);
  await shot(page, `${label}-7-huevos`);
  // En el examen de la Academia se entrega adrede otro tramo.
  const goal = d.temps.findIndex((_, i) => INS.blockId(INS.blockStart(d, i)) === task.answer);
  for (let i = k; i < goal; i++) await sheet.locator('[data-act="back"]').click();
  for (let i = k; i > goal; i--) await sheet.locator('[data-act="forward"]').click();
  await sheet.locator('[data-act="check"]').click();
  if (goal === k) await sheet.locator('.revealed').first().waitFor({ timeout: 5000 });
  return { species: d.species, stage: old.stage, mm: old.mm, need, block: k, rows: n, offset: d.offset };
}
