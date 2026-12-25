// Resuelve en la interfaz la tarea de pelos y fibras (fases 33 y 71), como lo haría el criminalista:
//  1. Cinta: la arrastra por la manga hasta que se lleva todos los restos.
//  2. Microscopio: arrastra cada resto bajo la lente hasta verle la raíz; en manual, lo pone en su bandeja.
//  3. Mechones: compara el pelo arrancado con cada muestra y entrega la que es igual.
// Lo usan e2e/fibres.mjs y la partida completa.

const trayOf = (t) => (t.kind === 'fibre' ? 'cloth' : t.kind === 'animal' ? 'animal' : t.from === 'victim' ? 'victim' : 'other');

export async function solveFibres(page, task, FIB, { shot, label, assert, tryWrong = false }) {
  const sheet = page.locator('.sheet');
  const d = task.fibres;
  const manual = d.calc === 'manual';
  const mid = (l) => l.evaluate((el) => el.scrollIntoView({ block: 'center' }));

  // 1. La cinta, resto a resto
  const sleeve = sheet.locator('.fbx-sleeve');
  await sleeve.waitFor();
  await page.waitForTimeout(450); // la hoja termina de subir
  await mid(sleeve);
  let box = await sleeve.boundingBox();
  const px = (x, y) => [box.x + (x / 320) * box.width, box.y + (y / 214) * box.height];
  const at = (t) => px(18 + (t.x / 100) * 256, 26 + (t.y / 100) * 162);
  await page.mouse.move(...px(160, 180));
  await page.mouse.down();
  for (const [i, t] of d.traces.entries()) {
    await page.mouse.move(...at(t), { steps: 8 });
    if (i === d.traces.length - 2) await shot(page, `${label}-1-cinta`);
  }
  await page.mouse.up();

  // 2. Cada resto bajo la lente
  await sheet.locator('.fbx-slide').waitFor();
  const look = async (t) => {
    await sheet.locator(`[data-trace="${t.id}"]`).click();
    const sc = sheet.locator(`.fbx-scope[data-zoom="${t.id}"]`);
    await sc.waitFor();
    assert((await sc.getAttribute('data-kind')) === t.kind, `el resto ${t.id} se ve como ${t.kind}`);
    if ((await sc.getAttribute('data-seen')) === '0') {
      await mid(sc);
      box = await sc.boundingBox();
      await page.mouse.move(box.x + box.width * 0.06, box.y + box.height * 0.5);
      await page.mouse.down();
      await page.mouse.move(box.x + box.width * 0.96, box.y + box.height * 0.5, { steps: 10 });
      await page.mouse.up();
    }
    await sheet.locator(`.fbx-scope[data-zoom="${t.id}"][data-seen="1"]`).waitFor({ timeout: 2000 });
  };
  const pulled = FIB.pulledTrace(d);
  let wrongs = 0;
  for (const t of d.traces) {
    await look(t);
    if (t === pulled) await shot(page, `${label}-2-raiz`);
    if (t.kind === 'animal') await shot(page, `${label}-2-animal`);
    if (t.kind === 'fibre') await shot(page, `${label}-2-hilo`);
    if (manual) {
      const right = trayOf(t);
      if (tryWrong && !wrongs++) {
        // Una bandeja equivocada explica por qué y no lo guarda
        await sheet.locator(`[data-tray="${right === 'animal' ? 'cloth' : 'animal'}"]`).click();
        await page.locator('.toast').first().waitFor({ timeout: 2000 });
        assert((await sheet.locator(`[data-trace="${t.id}"]`).getAttribute('data-done')) === '0', 'la bandeja equivocada no lo guarda');
      }
      await sheet.locator(`[data-tray="${right}"]`).click();
    } else await sheet.locator(`[data-saw="${t.id}"]`).waitFor();
    if (t !== d.traces.at(-1)) await sheet.locator(`[data-trace="${t.id}"][data-done="1"]`).waitFor({ timeout: 3000 });
  }

  // La trampa: dos pelos de otras personas y solo uno arrancado
  const strangers = d.traces.filter((t) => trayOf(t) === 'other');
  if (strangers.length > 1) {
    await sheet.locator('[data-act="torn"]').waitFor();
    const no = strangers.find((t) => t !== pulled);
    await sheet.locator(`[data-trace="${no.id}"]`).click();
    await sheet.locator('[data-act="torn"]').click();
    assert(await sheet.locator('[data-act="torn"]').count(), 'el que se cayó solo no vale');
    await look(pulled);
    await sheet.locator('[data-act="torn"]').click();
  }

  // 3. Los mechones
  const locks = sheet.locator('.fbx-locks');
  await locks.waitFor();
  const wrong = `h-${d.victimHair !== d.hair ? d.victimHair : d.traces.find((t) => t.kind === 'animal').colour}`;
  await locks.locator(`[data-opt="${wrong}"]`).click();
  await sheet.locator('[data-same="0"]').waitFor();
  await page.waitForTimeout(400);
  await shot(page, `${label}-3-distinto`);
  if (tryWrong) {
    await sheet.locator('[data-act="check"]').click();
    await page.waitForTimeout(400);
    assert(!(await sheet.locator('.revealed').count()), 'un color equivocado no resuelve');
  }
  await locks.locator(`[data-opt="${task.answer}"]`).click();
  await sheet.locator('[data-same="1"]').waitFor();
  await page.waitForTimeout(400);
  await shot(page, `${label}-3-igual`);
  await sheet.locator('[data-act="check"]').click();
  await sheet.locator('.sheet .revealed, .revealed').first().waitFor({ timeout: 5000 });
  return { hair: d.hair, calc: d.calc, traces: d.traces.length };
}
