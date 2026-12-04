// Resuelve en la interfaz la tarea de insectos (fase 23), como lo haría un jugador:
//  1. Especie: la clave pregunta a pregunta (en manual, primero una respuesta equivocada que no deja seguir).
//  2. Muestras: la lupa en cada una y, en manual, su fase y la longitud de las larvas de tercer estadio; luego, la
//     más vieja.
//  3. Grados-hora: en manual, los de la muestra más vieja leídos en la tabla.
//  4. Temperaturas: en manual, la corrección del lugar, el umbral y los dos primeros bloques; después, el bloque de la
//     puesta en la tabla.
// Lo usan e2e/insects.mjs y la partida completa.

export async function solveInsects(page, task, INS, { shot, label, assert }) {
  const sheet = page.locator('.sheet');
  const d = task.insects;
  const manual = d.calc === 'manual';
  const old = INS.oldest(d.specimens);
  const need = INS.specimenAdh(d.species, old);
  const sp = INS.SPECIES[d.species];
  const next = () => sheet.locator('[data-act="bpa-next"]').click();

  // 1. Especie
  await sheet.locator(`[data-fly="${d.species}"]`).waitFor();
  const path = INS.keyPath(d.species);
  for (const [i, k] of path.entries()) {
    const li = sheet.locator(`.ins-key li[data-key="${k.q}"]`);
    if (manual && i === 0) {
      const wrong = String(k.q === 'color' ? (k.a === 'blue' ? 'green' : 'blue') : !k.a);
      await li.locator(`[data-ans="${wrong}"]`).click();
      assert(!(await sheet.locator('[data-species]').count()) && (await sheet.locator('.ins-key li').count()) === 1, 'una respuesta equivocada de la clave no deja seguir');
    }
    await li.locator(`[data-ans="${String(k.a)}"]`).click();
  }
  await sheet.locator(`[data-species="${d.species}"]`).waitFor();
  await shot(page, `${label}-1-especie`);
  await next();

  // 2. Muestras
  for (const x of d.specimens) {
    const li = sheet.locator(`[data-specimen="${x.id}"]`);
    await li.locator('[data-act="lens"]').click();
    const slits = Number(await li.locator('[data-slits]').getAttribute('data-slits'));
    assert(slits === INS.slitsOf(x.stage), `la lupa enseña ${INS.slitsOf(x.stage)} ranuras en ${x.id}`);
    if (manual) {
      const wrong = INS.STAGES.find((k) => k !== x.stage && sp.adh[k] !== undefined);
      await li.locator(`[data-stage="${wrong}"]`).click();
      assert(await li.locator(`[data-stage="${x.stage}"]`).count(), 'una fase equivocada no se acepta');
      await li.locator(`[data-stage="${x.stage}"]`).click();
      if (x.stage === 'l3') {
        await li.locator(`input[data-input="mm-${x.id}"]`).fill(String(x.mm));
        await li.locator(`[data-act="ok-mm-${x.id}"]`).click();
      }
    }
    await li.locator('.dtod-iv').waitFor();
    if (x.stage === 'l3') await li.locator(`[data-input="mm-${x.id}"].bpa-ok`).waitFor();
  }
  if (manual) {
    const younger = d.specimens.find((x) => x.id !== old.id);
    await sheet.locator(`[data-q="oldest"] [data-opt="${younger.id}"]`).click();
    assert(!(await sheet.locator('[data-act="bpa-next"]').count()), 'una muestra más joven no vale como la más vieja');
  }
  await sheet.locator(`[data-q="oldest"] [data-opt="${old.id}"]`).click();
  await shot(page, `${label}-2-muestras`);
  await next();

  // 3. Grados-hora
  assert(Number(await sheet.locator('[data-base]').getAttribute('data-base')) === sp.base, 'el umbral de la especie');
  if (manual) {
    await sheet.locator('input[data-input="need"]').fill(String(need + 10));
    await sheet.locator('[data-act="ok-need"]').click();
    assert(!(await sheet.locator('[data-need]').count()), 'unos grados-hora equivocados no se aceptan');
    await sheet.locator('input[data-input="need"]').fill(String(need));
    await sheet.locator('[data-act="ok-need"]').click();
  }
  assert(Number(await sheet.locator('[data-need]').getAttribute('data-need')) === need, `la muestra necesita ${need} grados-hora`);
  await shot(page, `${label}-3-tabla`);
  await next();

  // 4. Temperaturas
  if (manual) {
    await sheet.locator('input[data-input="offset"]').fill(String(d.offset));
    await sheet.locator('[data-act="ok-offset"]').click();
    await sheet.locator('input[data-input="base"]').fill(String(sp.base));
    await sheet.locator('[data-act="ok-base"]').click();
    for (const k of [0, 1]) {
      const v = INS.blockAdh(INS.sceneTemp(d, k), sp.base);
      // Sin restar el umbral sale otra cifra (si la temperatura pasa del umbral).
      if (v > 0) {
        await sheet.locator(`input[data-input="row-${k}"]`).fill(String(INS.sceneTemp(d, k) * 6));
        await sheet.locator(`[data-act="ok-row-${k}"]`).click();
        assert(await sheet.locator(`input[data-input="row-${k}"]`).count(), 'sin restar el umbral no se acepta');
      }
      await sheet.locator(`input[data-input="row-${k}"]`).fill(String(v));
      await sheet.locator(`[data-act="ok-row-${k}"]`).click();
    }
  }
  const cum = INS.cumulative(d, sp.base);
  const k = INS.insectBlock(d);
  const shown = Number(await sheet.locator(`tr[data-block="${k}"] [data-cum]`).getAttribute('data-cum'));
  assert(shown === cum[k] && shown >= need, `la tabla suma ${cum[k]} en el bloque de la puesta`);
  if (k > 0) assert(Number(await sheet.locator(`tr[data-block="${k - 1}"] [data-cum]`).getAttribute('data-cum')) < need, 'el bloque anterior aún no llega');
  await sheet.locator(`[data-q="block"] [data-opt="${task.answer}"]`).click();
  await shot(page, `${label}-4-temperaturas`);
  await sheet.locator('[data-act="check"]').click();
  await sheet.locator('.sheet .revealed, .revealed').first().waitFor({ timeout: 5000 });
  return { species: d.species, stage: old.stage, mm: old.mm, need, block: k, rows: d.temps.length, offset: d.offset };
}
