// Resuelve las tres tareas de informática forense (fase 20) como lo haría un jugador, comprobando cada paso.
// La usan e2e/digital.mjs, la partida completa y la auditoría.
//   solvePattern: luz rasante → leer las manchas (tramos y borrón de inicio) → un intento malo → dibujar arrastrando.
//   solveRecover: huecos en los _id → registros del diario → conversor Unix → huso (a mano en Leyenda) → hora.
//   solveExif: EXIF y miniatura de cada foto → veredicto (uno equivocado primero) → hora real.

const pause = (page, ms = 120) => page.waitForTimeout(ms);

/** Deja la pantalla del móvil en el centro de la vista (los puntos, lejos de la cabecera y de los avisos). */
async function centerScreen(page) {
  await page.locator('svg.dig-screen').evaluate((el) => el.scrollIntoView({ block: 'center' }));
  await pause(page, 150);
}

/** Centro en pantalla de un punto del patrón (el <circle> visible dentro de [data-dot]). */
async function dotCenter(page, d) {
  const b = await page.locator(`[data-dot="${d}"] .dig-dot-hit`).boundingBox();
  return { x: b.x + b.width / 2, y: b.y + b.height / 2 };
}

export async function solvePattern(page, task, DIG, { shot = async () => {}, label = 'patron', assert }) {
  const screen = page.locator('svg.dig-screen');
  await screen.waitFor();
  await screen.scrollIntoViewIfNeeded();
  // Con la luz de frente no se ve nada.
  await page.locator('[data-act="light"]').fill('0');
  assert(Number(await page.locator('.dig-smudges').getAttribute('data-vis')) === 0, 'con la luz de frente no se ven las manchas');
  await shot(page, `${label}-1-sinluz`);
  const best = task.smudge.faint ? DIG.BEST_LIGHT.faint : DIG.BEST_LIGHT.plain;
  await page.locator('[data-act="light"]').fill(String(best));
  const vis = Number(await page.locator('.dig-smudges').getAttribute('data-vis'));
  assert(vis >= 0.6, `con luz rasante (${best}°) se ven las manchas: ${vis}`);
  await shot(page, `${label}-2-rasante`);

  // Leer las manchas: tramos (sin los señuelos, que llegan al borde) y el borrón grande donde empieza.
  const segs = await page.locator('[data-seg]').evaluateAll((els) => els.map((e) => e.getAttribute('data-seg').split('-').map(Number)));
  const decoys = await page.locator('[data-decoy]').count();
  assert(decoys === task.smudge.decoys.length, `señuelos: ${decoys}`);
  const start = Number(await page.locator('[data-start]').getAttribute('data-start'));
  const found = DIG.patternsMatching(segs, start);
  assert(found.length === 1 && found[0].join('') === task.answer, `las manchas dan un solo patrón: ${JSON.stringify(found)}`);

  // Un intento malo, tocando punto a punto (el del revés) y pulsando Desbloquear.
  const before = Number(await page.locator('[data-attempts]').getAttribute('data-attempts'));
  await centerScreen(page);
  for (const d of [...task.smudge.path].reverse()) {
    const c = await dotCenter(page, d);
    await page.mouse.click(c.x, c.y);
  }
  assert((await screen.getAttribute('data-drawn')) === [...task.smudge.path].reverse().join(''), 'los toques dibujan el patrón del revés');
  await page.locator('[data-act="unlock"]').click();
  await pause(page, 250);
  const after = Number(await page.locator('[data-attempts]').getAttribute('data-attempts'));
  assert(after === before - 1, `un fallo gasta un intento: ${before} → ${after}`);
  assert((await screen.getAttribute('data-drawn')) === '', 'tras fallar se borra el dibujo');

  // El bueno, arrastrando el dedo de punto en punto: se comprueba al levantarlo.
  await centerScreen(page);
  const path = task.smudge.path;
  let c = await dotCenter(page, path[0]);
  await page.mouse.move(c.x, c.y);
  await page.mouse.down();
  for (const d of path.slice(1)) {
    c = await dotCenter(page, d);
    await page.mouse.move(c.x, c.y, { steps: 4 });
  }
  assert((await screen.getAttribute('data-drawn')) === task.answer, `el dedo dibuja ${task.answer}: ${await screen.getAttribute('data-drawn')}`);
  await shot(page, `${label}-3-dibujado`);
  await page.mouse.up();
  await page.locator('.dig .good').waitFor({ timeout: 5000 });
  await shot(page, `${label}-4-abierto`);
  return { length: path.length, decoys, light: best };
}

export async function solveRecover(page, task, DIG, { shot = async () => {}, label = 'borrados', assert, clockText }) {
  const db = task.db;
  await page.locator('table.dig-db').waitFor();
  const gaps = DIG.idGaps(db.rows);
  // Un toque donde no salta la numeración no cuenta.
  const plain = db.rows.find((r) => !gaps.some((g) => g[0] === r.id + 1) && db.rows.some((x) => x.id === r.id + 1));
  if (plain) {
    await page.locator(`[data-row="${plain.id}"]`).click();
    await pause(page);
    assert(Number(await page.locator('[data-gaps-found]').getAttribute('data-gaps-found')) === 0, 'sin hueco no cuenta');
  }
  for (const [a] of gaps) {
    const row = page.locator(`[data-row="${a - 1}"]`);
    await row.scrollIntoViewIfNeeded();
    await row.click();
    await page.locator(`[data-gap^="${a}-"]`).waitFor();
  }
  assert(Number(await page.locator('[data-gaps-found]').getAttribute('data-gaps-found')) === gaps.length, 'todos los huecos');
  await shot(page, `${label}-1-huecos`);
  await page.locator('[data-act="bpa-next"]').click();

  // Diario: una versión vieja no vale; los que llenan huecos, sí.
  const old = db.carved.find((c) => c.kind === 'old');
  if (old) {
    await page.locator(`[data-carve="${old.off}"]`).click();
    await pause(page);
    assert((await page.locator(`[data-carve="${old.off}"]`).getAttribute('aria-pressed')) === 'false', 'la versión vieja no se recupera');
  }
  const deleted = db.carved.filter((c) => DIG.fillsGap(gaps, c));
  for (const c of deleted) await page.locator(`[data-carve="${c.off}"]`).click();
  await page.locator('[data-recovered]').first().waitFor();
  assert((await page.locator('[data-recovered]').count()) === deleted.length, 'se recuperan los borrados');
  await shot(page, `${label}-2-diario`);
  await page.locator('[data-act="bpa-next"]').click();

  // Conversor y huso.
  const key = deleted.find((c) => c.id === task.key);
  await page.locator(`[data-ts-row="${key.id}"]`).click();
  const utc = await page.locator('[data-utc]').getAttribute('data-utc');
  assert(utc === DIG.utcText(key.ts), `el conversor da ${DIG.utcText(key.ts)}: ${utc}`);
  const real = DIG.offsetAt(db.base, key.ts);
  if (db.calc === 'manual') {
    const wrong = real === db.base ? db.base + 60 : db.base;
    await page.locator(`[data-q="offset"] [data-opt="${wrong}"]`).click();
    await pause(page);
    assert((await page.locator('[data-offset]').count()) === 0, 'el huso equivocado no se acepta');
    await shot(page, `${label}-3-huso`);
    await page.locator(`[data-q="offset"] [data-opt="${real}"]`).click();
  }
  assert(Number(await page.locator('[data-offset]').getAttribute('data-offset')) === real, `huso UTC+${real / 60}`);
  const local = await page.locator(`[data-local-row="${key.id}"] [data-local]`).getAttribute('data-local');
  const want = clockText(DIG.dayMin(DIG.localMinutes(db.base, db.date, key.ts)));
  assert(local === want, `hora del móvil ${want}: ${local}`);
  await shot(page, `${label}-4-hora`);
  await page.locator('[data-act="bpa-next"]').click();

  await page.locator(`[data-q="time"] [data-opt="${task.answer}"]`).click();
  await shot(page, `${label}-5-respuesta`);
  await page.locator('[data-act="check"]').click();
  return { gaps: gaps.length, deleted: deleted.length, carved: db.carved.length, calc: db.calc, utc, local };
}

export async function solveExif(page, task, DIG, { shot = async () => {}, label = 'fotos', assert }) {
  await page.locator('.dig-photos').waitFor();
  const truth = (p) => (DIG.provesAlibi(p, task.base, task.summer) ? 'ok' : 'old');
  let wrongTried = false;
  for (const p of task.photos) {
    const li = page.locator(`li[data-photo="${p.owner}"]`);
    await li.scrollIntoViewIfNeeded();
    await li.locator('[data-act="exif"]').click();
    const exif = await li.locator('table.dig-exif').textContent();
    assert(exif.includes(DIG.exifDate(task.date, p.taken, 7 + (p.taken % 40))), `EXIF de ${p.ownerName} con DateTimeOriginal`);
    if (p.software) assert(exif.includes(p.software), 'Software en el EXIF');
    if (p.thumbClock) {
      await li.locator('[data-act="thumb"]').click();
      const clock = Number(await li.locator('svg[data-clock]:not([data-clock=""])').getAttribute('data-clock'));
      assert(clock === DIG.photoTime(p, task.base, task.summer), `la miniatura enseña la hora real: ${clock}`);
      await shot(page, `${label}-miniatura`);
    }
    const v = truth(p);
    if (!wrongTried) {
      wrongTried = true;
      await li.locator(`[data-opt="${v === 'ok' ? 'old' : 'ok'}"]`).click();
      await pause(page);
      assert((await li.getAttribute('data-done')) === '0', 'el veredicto equivocado no vale');
    }
    await li.locator(`[data-opt="${v}"]`).click();
    assert((await li.getAttribute('data-done')) === '1', `veredicto de ${p.ownerName}: ${v}`);
  }
  await shot(page, `${label}-1-veredictos`);
  const q = page.locator(`[data-q="time"] [data-opt="${task.answer}"]`);
  await q.scrollIntoViewIfNeeded();
  await q.click();
  await shot(page, `${label}-2-respuesta`);
  await page.locator('[data-act="check"]').click();
  const fake = task.photos.find((p) => truth(p) === 'old');
  return { photos: task.photos.length, fake: fake.ownerName, tampered: fake.offset === undefined };
}
