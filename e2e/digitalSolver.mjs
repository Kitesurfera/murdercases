// Resuelve las tres tareas de informática forense (fase 20) como lo haría un jugador, comprobando cada paso.
// La usan e2e/digital.mjs, la partida completa y la auditoría.
//   solvePattern: luz rasante → leer las manchas (tramos y borrón de inicio) → un intento malo → dibujar arrastrando.
//   solveRecover: tocar donde se salta un número → encajar los restos → hora de invierno o de verano (a mano en Leyenda) → firmar.
//   solveExif: girar cada foto → estirar la recortada → sello (uno equivocado primero) → hora real.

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
  await page.waitForTimeout(450); // la hoja termina de subir
  /** Lleva la linterna a `deg` grados: agarrándola, por el arco, y el último ajuste con las flechas. */
  const torch = async (deg) => {
    const t = page.locator('[data-act="light"]');
    await screen.evaluate((el) => el.scrollIntoView({ block: 'center' }));
    const b = await screen.boundingBox();
    const k = Math.min(b.width / 392, b.height / 596);
    b.x += (b.width - 392 * k) / 2; // el dibujo va centrado en su caja
    b.y += (b.height - 596 * k) / 2;
    const at = (a) => [b.x + (30 + 150 + 182 * Math.sin((a * Math.PI) / 180)) * k, b.y + (22 + 330 - 330 * Math.cos((a * Math.PI) / 180)) * k];
    const now = Math.max(35, Number(await t.getAttribute('aria-valuenow'))); // se puede agarrar desde cualquier sitio
    await page.mouse.move(...at(now));
    await page.mouse.down();
    for (let i = 1; i <= 8; i++) await page.mouse.move(...at(now + ((deg - now) * i) / 8));
    await page.mouse.up();
    const got = Number(await t.getAttribute('aria-valuenow'));
    assert(Math.abs(got - deg) <= 3, `la linterna llega a ${deg}°: ${got}`);
  };
  // De frente, con las flechas
  await page.locator('[data-act="light"]').focus();
  for (let i = 0; i < 40 && (await page.locator('[data-act="light"]').getAttribute('aria-valuenow')) !== '0'; i++) await page.keyboard.press('ArrowLeft');
  assert(Number(await page.locator('.dig-smudges').getAttribute('data-vis')) === 0, 'con la luz de frente no se ven las manchas');
  await shot(page, `${label}-1-sinluz`);
  const best = task.smudge.faint ? DIG.BEST_LIGHT.faint : DIG.BEST_LIGHT.plain;
  await torch(best);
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
  await page.locator('.pm-thread').waitFor();
  const gaps = DIG.idGaps(db.rows);
  const found = async () => Number(await page.locator('[data-gaps-found]').getAttribute('data-gaps-found'));
  // Mirar donde no salta la numeración no cuenta.
  const plain = db.rows.find((r) => !gaps.some((g) => g[0] === r.id + 1) && db.rows.some((x) => x.id === r.id + 1));
  if (plain) {
    await page.locator(`[data-row="${plain.id}"]`).click();
    await pause(page);
    assert((await found()) === 0, 'sin hueco no cuenta');
  }
  for (const [a, b] of gaps) {
    const row = page.locator(`[data-row="${a - 1}"]`);
    await row.scrollIntoViewIfNeeded();
    await row.click();
    for (let id = a; id <= b; id++) await page.locator(`[data-slot="${id}"]`).waitFor();
  }
  assert((await found()) === gaps.length, 'todos los huecos');
  await shot(page, `${label}-1-huecos`);

  // Restos de la memoria: una versión vieja no vale; los que llenan huecos, sí.
  const old = db.carved.find((c) => c.kind === 'old');
  if (old) {
    await page.locator(`[data-carve="${old.off}"]`).click();
    await pause(page);
    assert((await page.locator('[data-recovered]').count()) === 0, 'la versión vieja no se recupera');
  }
  const deleted = db.carved.filter((c) => DIG.fillsGap(gaps, c));
  await shot(page, `${label}-2-restos`);
  for (const c of deleted) await page.locator(`[data-carve="${c.off}"]`).click();
  await page.locator('.pm-clocks').waitFor();
  assert((await page.locator('[data-recovered]').count()) === deleted.length, 'se recuperan los borrados');

  // Los relojes: el de Greenwich y el del móvil, en hora de invierno o de verano.
  const key = deleted.find((c) => c.id === task.key);
  const real = DIG.offsetAt(db.base, key.ts);
  const utc = DIG.dayMin(DIG.localMinutes(db.base, db.date, key.ts) - real);
  assert(Number(await page.locator('[data-utc]').getAttribute('data-utc')) === utc, `Greenwich marca ${clockText(utc)}`);
  if (db.calc === 'manual') {
    const wrong = real === db.base ? db.base + 60 : db.base;
    await page.locator(`[data-season="${wrong}"]`).click();
    await pause(page);
    assert(await page.locator('[data-act="check"]').isDisabled(), 'con la hora equivocada no se firma');
    await shot(page, `${label}-3-huso`);
    await page.locator(`[data-season="${real}"]`).click();
  }
  const want = DIG.dayMin(DIG.localMinutes(db.base, db.date, key.ts));
  assert(Number(await page.locator('[data-local]').getAttribute('data-local')) === want, `el móvil marca ${clockText(want)}`);
  const local = clockText(want);
  assert((await page.locator(`[data-msg="${key.id}"] time`).textContent()) === local, 'el mensaje enseña su hora');
  await pause(page, 900);
  await shot(page, `${label}-4-hora`);
  await page.locator('[data-act="check"]').click();
  return { gaps: gaps.length, deleted: deleted.length, carved: db.carved.length, calc: db.calc, utc: clockText(utc), local };
}

export async function solveExif(page, task, DIG, { shot = async () => {}, label = 'fotos', assert }) {
  await page.locator('.px-tabs').waitFor();
  const truth = (p) => (DIG.provesAlibi(p, task.base, task.summer) ? 'ok' : 'old');
  let first = true;
  for (const p of task.photos) {
    await page.locator(`[data-photo-tab="${p.owner}"]`).click();
    const card = page.locator(`[data-photo="${p.owner}"]`);
    await card.waitFor();
    const stamped = async () => (await card.getAttribute('data-done')) === '1';
    const v = truth(p);
    const other = v === 'ok' ? 'old' : 'ok';
    if (first) {
      // Sin mirarla por detrás no se le pone el sello.
      await card.locator(`[data-opt="${v}"]`).click();
      await pause(page);
      assert(!(await stamped()), 'sin girar la foto no hay sello');
    }
    await card.locator('[data-act="flip"]').click();
    await card.locator('.px-flip.back [data-back="1"]').waitFor();
    await pause(page, 750);
    assert(Number(await card.locator('[data-taken]').getAttribute('data-taken')) === p.taken, `por detrás pone cuándo se hizo la de ${p.ownerName}`);
    assert(Number(await card.locator('[data-gap]').getAttribute('data-gap')) === p.sentAt - p.taken, 'la línea enseña cuánto pasó');
    if (p.software) assert((await card.locator('.px-back').textContent()).includes(p.software), 'y con qué se retocó');
    if (first || p.thumbClock) await shot(page, `${label}-reverso-${p.owner}`);
    if (p.thumbClock) {
      await card.locator('[data-act="flip"]').click();
      await pause(page, 750);
      // La esquina se arrastra; si no llega, se toca.
      await card.locator('[data-act="uncrop"]').scrollIntoViewIfNeeded();
      await pause(page, 150);
      const b = await card.locator('[data-act="uncrop"] i').boundingBox();
      await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
      await page.mouse.down();
      await page.mouse.move(b.x + b.width / 2 + 34, b.y + b.height / 2 - 34, { steps: 5 });
      await page.mouse.up();
      await card.locator('.px-snap.open').waitFor();
      const real = DIG.photoTime(p, task.base, task.summer);
      assert(Number(await card.locator('.px-snap').getAttribute('data-clock')) === real, `el reloj de la pared marca la hora real: ${real}`);
      assert(Number(await card.locator('[data-gap]').getAttribute('data-gap')) === p.sentAt - real, 'y la línea la cuenta');
      await pause(page, 1000);
      await shot(page, `${label}-entera`);
    }
    if (first) {
      await card.locator(`[data-opt="${other}"]`).click();
      await pause(page);
      assert(!(await stamped()), 'el veredicto equivocado no vale');
    }
    first = false;
    await card.locator(`[data-opt="${v}"]`).click();
    await page.locator(`[data-photo-tab="${p.owner}"][data-done="${v}"]`).waitFor();
    if (v === 'old') (await pause(page, 500), await shot(page, `${label}-1-sello`));
  }
  const q = page.locator(`[data-q="time"] [data-opt="${task.answer}"]`);
  await q.scrollIntoViewIfNeeded();
  await q.click();
  await shot(page, `${label}-2-respuesta`);
  await page.locator('[data-act="check"]').click();
  const fake = task.photos.find((p) => truth(p) === 'old');
  return { photos: task.photos.length, fake: fake.ownerName, tampered: fake.offset === undefined };
}
