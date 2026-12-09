// Resuelve en la interfaz la tarea de ADN (fase 33), como lo haría el forense: desliza las fichas de referencia sobre
// el electroferograma (la del centro se superpone) y acusa a la que cabe entera. En manual, antes prueba una que casi
// encaja (fuera por un marcador) para comprobar que resta puntos; y deja la de la víctima sin botón de acusar.
// Lo usan e2e/dna.mjs y la partida completa.

export async function solveDna(page, task, DNA, { shot, label, assert, tryWrong = false }) {
  const sheet = page.locator('.sheet');
  const d = task.dna;
  const view = sheet.locator('.dna-view');
  await view.waitFor();
  await page.waitForTimeout(450); // la hoja termina de subir
  const rail = sheet.locator('.dna-rail');
  await shot(page, `${label}-1-perfil`);

  // Con la víctima en la mezcla, su ficha va la primera y no se puede acusar.
  if (d.mixed) {
    await rail.locator('[data-ref="victim"]').click();
    await sheet.locator('.dna-view[data-cur="victim"]').waitFor();
    assert(!(await sheet.locator('[data-act="dna-pick"]').count()), 'la víctima no se puede acusar');
    assert((await view.getAttribute('data-fit')) === String(d.loci.length), 'la víctima cabe entera en la mezcla');
  }

  // Deslizar el carrusel de verdad (rueda/scroll) hasta la última ficha: la superpuesta cambia sola.
  const last = d.refs[d.refs.length - 1].id;
  await page.waitForTimeout(950); // como una persona: desliza un rato después de tocar
  await rail.evaluate((el) => el.scrollTo({ left: el.scrollWidth, behavior: 'auto' }));
  await sheet.locator(`.dna-view[data-cur="${last}"]`).waitFor({ timeout: 3000 });
  const fitLast = Number(await view.getAttribute('data-fit'));
  assert(fitLast === DNA.dnaFitCount(d, d.refs[d.refs.length - 1]), `la ficha deslizada se superpone (${fitLast} marcadores)`);

  if (tryWrong) {
    // Una que casi encaja: la de más marcadores sin ser la buena.
    const near = d.refs.filter((r) => r.id !== d.match).sort((a, b) => DNA.dnaFitCount(d, b) - DNA.dnaFitCount(d, a))[0];
    await rail.locator(`[data-ref="${near.id}"]`).click();
    await sheet.locator(`[data-act="dna-pick"][data-pick="${near.id}"]`).click();
    await page.waitForTimeout(400);
    assert(!(await sheet.locator('[data-match]').count()), 'una referencia que no cabe entera no resuelve');
  }

  await rail.locator(`[data-ref="${d.match}"]`).click();
  await sheet.locator(`.dna-view[data-cur="${d.match}"]`).waitFor();
  assert((await view.getAttribute('data-fit')) === String(d.loci.length), 'la buena cabe entera');
  if (d.calc === 'auto') assert((await sheet.locator('.dna-locus.nofit').count()) === 0, 'en automático, todo ✓ en la buena');
  await page.waitForTimeout(700); // el carrusel termina de deslizar
  assert((await view.getAttribute('data-cur')) === d.match, 'tras deslizar, sigue superpuesta la buena');
  assert((await rail.locator('.dna-card.on').getAttribute('data-ref')) === d.match, 'la ficha marcada es la superpuesta');
  await shot(page, `${label}-2-coincide`);
  await sheet.locator(`[data-act="dna-pick"][data-pick="${d.match}"]`).click();
  await sheet.locator('.sheet .revealed, .revealed').first().waitFor({ timeout: 5000 });
  return { match: d.match, loci: d.loci.length, mixed: d.mixed, calc: d.calc };
}
