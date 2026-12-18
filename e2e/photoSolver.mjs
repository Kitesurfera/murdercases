// Resuelve en la interfaz la tarea de fotografía forense (fase 45), como lo haría el criminalista:
//  1. Saca la cámara en la sala a tamaño real.
//  2. Una foto mala a propósito (detalle sin escala): no cuenta y el instructor dice por qué.
//  3. Plano general desde una esquina (24 mm, a la altura de los ojos) hasta que salen los marcadores pedidos.
//  4. Por cada marcador: plano medio (50 mm, a un metro) y detalle perpendicular con la escala junto a la prueba.
// La cámara se coloca con el visor (como si el jugador la moviera con el dedo). Lo usan e2e/photo.mjs y la partida completa.

/** Coloca la cámara (metros de la habitación) mirando a un punto. */
const aim = (page, pos, at) =>
  page.evaluate(
    ([pos, at]) => {
      const v = window.__viewer;
      const room = v.room;
      const P = room.localToWorld(v.camera.position.clone().set(...pos));
      const T = room.localToWorld(v.camera.position.clone().set(...at));
      const off = P.clone().sub(T);
      const r = off.length();
      v.controls.target.copy(T);
      v.orbit((Math.atan2(off.x, off.z) * 180) / Math.PI, (Math.acos(Math.min(1, off.y / r)) * 180) / Math.PI, r);
    },
    [pos, at],
  );

export async function solvePhoto(page, task, { shot, label, assert }) {
  const sheet = page.locator('.sheet');
  await sheet.locator('.photo-task').waitFor();
  // El visor de esta tarea (se borra al cerrarse otro): la sala puede llevar sangre o disparos, así que no basta con mirar `__room`.
  await page.waitForFunction(() => window.__viewer && window.__viewer.room?.parent, null, { timeout: 60000 });
  await page.waitForTimeout(800);
  await page.evaluate(() => {
    if (window.__viewer.storm) window.__viewer.storm.next = Infinity;
  });
  assert(await sheet.locator('[data-act="camera"].hot').count(), 'el botón de la cámara se hace notar');
  await shot(page, `${label}-1-tarea`);
  await sheet.locator('[data-act="camera"]').click();
  await page.locator('.dv-finder').waitFor();
  const zoom = (mm) => page.locator('.dv-zoom input').fill(String(mm));
  const fire = async () => {
    await page.waitForTimeout(400);
    await page.locator('[data-act="shutter"]').click();
    await page.waitForTimeout(500);
    return page.evaluate(() => window.__lastShot);
  };
  const marks = await page.evaluate(() => {
    const v = window.__viewer;
    return v.markers.map((m) => {
      const f = v.room.worldToLocal(m.focus.clone());
      return { n: m.n, f: [f.x, f.z] };
    });
  });
  const want = marks.filter((m) => task.marks.includes(m.n));
  assert(want.length === task.marks.length, 'están todos los marcadores pedidos');
  const progress = () => sheet.locator('.pt-progress').getAttribute('data-progress');

  // Una mala: el detalle sin escala no entra
  const m0 = want[0];
  await zoom(50);
  await aim(page, [m0.f[0], 0.6, m0.f[1] + 0.001], [m0.f[0], 0, m0.f[1]]);
  const bad = await fire();
  assert(!bad.verdict.ok && bad.verdict.problems.includes('scale'), 'un detalle sin escala no vale');
  await page.locator('.dv-verdict[data-ok="0"]').waitFor();
  await shot(page, `${label}-2-mala`);
  assert((await progress()).startsWith('0/'), 'la foto mala no cuenta');

  // El plano general: de esquina en esquina hasta que salen todos
  await zoom(24);
  const half = task.room.kind === 'elevator' ? 1.1 : 1.8;
  const c = Math.min(half - 0.3, 1.5);
  const seen = new Set();
  for (const pos of [[-c, 1.6, c], [c, 1.6, c], [-c, 1.6, -c], [c, 1.6, -c]]) {
    await aim(page, pos, [0, 0.2, 0]);
    const s = await fire();
    if (s.verdict.ok) s.verdict.covers.forEach((n) => seen.add(n));
    if (task.marks.every((n) => seen.has(n))) break;
  }
  assert(task.marks.every((n) => seen.has(n)), 'el plano general enseña los marcadores');
  await shot(page, `${label}-3-general`);

  // Lo que diría el instructor del encuadre de ahora, sin disparar (como quien mira por el visor antes)
  const judge = async () => {
    await page.waitForTimeout(120);
    return page.evaluate(() => window.__judgeNow?.());
  };
  // Por cada marcador, el plano medio y el detalle con escala
  for (const m of want) {
    const [x, z] = m.f;
    let ok = false;
    for (const mm of [50, 40])
      for (const [dx, dz] of [[0.4, 1.1], [-0.4, 1.1], [1.1, 0.3], [-1.1, 0.3], [0.3, -1.1], [-0.3, -1.1]]) {
        if (ok) break;
        await zoom(mm);
        await aim(page, [x + dx, 1.2, z + dz], [x, 0, z]);
        const j = await judge();
        if (j && !j.ok) continue;
        ok = (await fire()).verdict.ok;
      }
    assert(ok, `plano medio del marcador ${m.n}`);
    // El detalle: en vertical sobre la prueba, con su número y la escala dentro. Si no caben, un poco más arriba,
    // más abierto o corrido hacia el marcador (sin que la prueba deje de estar en el centro).
    const top = await page.evaluate((n) => {
      const v = window.__viewer;
      const t = v.room.worldToLocal(v.markers.find((q) => q.n === n).top.clone());
      return [t.x, t.z];
    }, m.n);
    await page.evaluate(([x, z]) => window.__viewer.setScale({ x: x - 0.12, z: z + 0.1, rot: 0 }), [x, z]);
    let d = null;
    search: for (const h of [0.6, 0.72, 0.85])
      for (const mm of [50, 40, 35])
        for (const k of [0, 0.3]) {
          const cx = x + (top[0] - x) * k;
          const cz = z + (top[1] - z) * k;
          await zoom(mm);
          await aim(page, [cx, h, cz + 0.001], [cx, 0, cz]);
          const j = await judge();
          if (j && !(j.ok && j.kind === 'detail')) continue;
          d = await fire();
          if (d.verdict.ok) break search;
        }
    assert(d?.verdict.ok && d.verdict.kind === 'detail', `detalle del marcador ${m.n}: ${d?.verdict.problems.join(',') ?? 'ningún encuadre vale'}`);
    await page.evaluate(() => window.__viewer.setScale(null));
  }
  await shot(page, `${label}-4-ultima`);
  await sheet.locator('[data-act="camera"]').click();
  if (await page.locator('.diorama-stage.big').count()) await page.locator('[data-act="expand"]').click();
  await sheet.locator('.notice.good').waitFor({ timeout: 10000 });
  const total = task.marks.length * 3;
  assert((await progress()) === `${total}/${total}`, 'reportaje completo');
  assert((await sheet.locator('.pt-tick.on').count()) === total, 'la tabla, entera en verde');
  await sheet.locator('.photo-wall .polaroid').first().waitFor();
  assert((await sheet.locator('.photo-wall .polaroid').count()) === 1 + 2 * task.marks.length, 'la pared de fotos tiene el reportaje');
  await shot(page, `${label}-5-hecho`);
}
