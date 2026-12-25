// Sonido 3D de las salas (fase 43): en la maqueta y en la escena a tamaño real suena lo que hay en la habitación
// (lluvia en la ventana, reloj, estufa, grifo, pasos), cada cosa desde su sitio, y el oído va con la cámara.
// Comprueba qué suena en dos casos, que las agujas del reloj van con los tics, que al andar por la escena a tamaño
// real se oyen los pasos propios y que al cerrar la hoja se calla. Uso: `npm run dev` y luego `npm run e2e:scene`
// (SHOTS=1 para fotos; REC=1 graba además lo que suena, en estéreo, en e2e/shots/scene/).
import { createRequire } from 'node:module';
import { mkdirSync, writeFileSync } from 'node:fs';
import { createServer } from 'vite';

const { chromium } = createRequire(import.meta.url)('playwright');
const BASE = process.env.BASE_URL ?? 'http://127.0.0.1:5173';
const OUT = new URL('./shots/scene/', import.meta.url).pathname;
const SHOTS = !!process.env.SHOTS;
const REC = !!process.env.REC;
if (SHOTS || REC) mkdirSync(OUT, { recursive: true });

const post = async (body) =>
  (
    await fetch(`${BASE}/api/game`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    })
  ).json();
function assert(c, m) {
  if (!c) throw new Error(`ASSERT: ${m}`);
}

const vite = await createServer({
  server: { middlewareMode: true, hmr: false },
  appType: 'custom',
  logLevel: 'silent',
});
const { buildCase } = await vite.ssrLoadModule('/src/game/catalog.ts');
const { soundPlan } = await vite.ssrLoadModule('/src/ar/soundPlan.ts');
const { era } = await vite.ssrLoadModule('/src/ar/era.ts');
const { placeOf } = await vite.ssrLoadModule('/src/game/places.ts');

/** Lo que va a parar a los altavoces se copia también aquí (para grabarlo y medirlo). */
function tap() {
  window.__rec = { on: false, L: [], R: [], rate: 0 };
  const orig = AudioNode.prototype.connect;
  const taps = new WeakMap();
  const tapOf = (ctx) => {
    let g = taps.get(ctx);
    if (!g) {
      g = ctx.createGain();
      const sp = ctx.createScriptProcessor(4096, 2, 2);
      orig.call(g, sp);
      orig.call(sp, ctx.destination);
      sp.onaudioprocess = (e) => {
        const r = window.__rec;
        if (!r.on) return;
        r.rate = ctx.sampleRate;
        r.L.push(new Float32Array(e.inputBuffer.getChannelData(0)));
        r.R.push(new Float32Array(e.inputBuffer.getChannelData(1)));
      };
      taps.set(ctx, g);
    }
    return g;
  };
  AudioNode.prototype.connect = function (dest, ...rest) {
    const r = orig.call(this, dest, ...rest);
    if (dest instanceof AudioDestinationNode) orig.call(this, tapOf(dest.context));
    return r;
  };
}

/** Graba `ms` milisegundos mientras corre `during` y devuelve el estéreo (Int16 en base64) y su nivel. */
async function record(page, ms, during) {
  await page.evaluate(() => Object.assign(window.__rec, { on: true, L: [], R: [] }));
  await Promise.all([during?.(), page.waitForTimeout(ms)]);
  return page.evaluate(() => {
    const r = window.__rec;
    r.on = false;
    const n = r.L.reduce((s, a) => s + a.length, 0);
    const pcm = new Int16Array(n * 2);
    let i = 0;
    let sum = 0;
    let peak = 0;
    let sl = 0;
    let sr = 0;
    for (let c = 0; c < r.L.length; c++) {
      const L = r.L[c];
      const R = r.R[c];
      for (let k = 0; k < L.length; k++) {
        pcm[i++] = Math.max(-32768, Math.min(32767, Math.round(L[k] * 32767)));
        pcm[i++] = Math.max(-32768, Math.min(32767, Math.round(R[k] * 32767)));
        sum += L[k] * L[k] + R[k] * R[k];
        sl += L[k] * L[k];
        sr += R[k] * R[k];
        peak = Math.max(peak, Math.abs(L[k]), Math.abs(R[k]));
      }
    }
    let s = '';
    const bytes = new Uint8Array(pcm.buffer);
    for (let k = 0; k < bytes.length; k += 0x8000) s += String.fromCharCode(...bytes.subarray(k, k + 0x8000));
    return {
      b64: btoa(s),
      rate: r.rate,
      rms: Math.sqrt(sum / Math.max(1, n * 2)),
      peak,
      lr: Math.sqrt(sl / Math.max(1, n)) / Math.max(1e-9, Math.sqrt(sr / Math.max(1, n))),
      seconds: n / (r.rate || 1),
    };
  });
}

function wav(path, { b64, rate }) {
  const data = Buffer.from(b64, 'base64');
  const h = Buffer.alloc(44);
  h.write('RIFF', 0);
  h.writeUInt32LE(36 + data.length, 4);
  h.write('WAVEfmt ', 8);
  h.writeUInt32LE(16, 16);
  h.writeUInt16LE(1, 20);
  h.writeUInt16LE(2, 22);
  h.writeUInt32LE(rate, 24);
  h.writeUInt32LE(rate * 4, 28);
  h.writeUInt16LE(4, 32);
  h.writeUInt16LE(16, 34);
  h.write('data', 36);
  h.writeUInt32LE(data.length, 40);
  writeFileSync(path, Buffer.concat([h, data]));
}

const dB = (x) => (20 * Math.log10(Math.max(1e-9, x))).toFixed(1);

/** Mira un objeto de la escena (por su nombre) desde delante, a `m` metros reales. */
async function lookAt(page, name, m, phi = 80, up = 0, scene = '__room') {
  return page.evaluate(
    ({ name, m, phi, up, scene }) => {
      const v = window.__viewer;
      const o = window[scene]?.getObjectByName(name);
      if (!v || !o) return false;
      const p = o.getWorldPosition(o.position.clone());
      const d = o.getWorldDirection(o.position.clone());
      const k = o.getWorldScale(o.position.clone()).x / (o.scale.x || 1);
      p.y += up * k;
      v.controls.target.copy(p);
      v.orbit((Math.atan2(d.x, d.z) * 180) / Math.PI, phi, m * k);
      return true;
    },
    { name, m, phi, up, scene },
  );
}

async function openDiorama(page, c, task, A) {
  const code = (
    await post({
      playerId: A,
      action: { type: 'create', caseRef: { id: c.id }, name: 'Ana' },
    })
  ).state.code;
  await post({
    code,
    playerId: `${A}-b`,
    action: { type: 'join', name: 'Bea' },
  });
  for (const r of ['inspector', 'forensic', 'csi', 'interrogator', 'analyst', 'archivist'])
    await post({
      code,
      playerId: A,
      action: { type: 'role', role: r, take: true },
    });
  await post({ code, playerId: A, action: { type: 'start' } });
  await page.goto(`${BASE}/room/${code}`);
  await page.locator('.play-head').waitFor();
  await page
    .locator('[data-act="briefing-ok"]')
    .click({ timeout: 4000 })
    .catch(() => {});
  const chips = page.locator('.role-chips .chip');
  const card = page.locator(`.task-card.open[data-task="${task.id}"]`);
  for (let i = 0; i < (await chips.count()) && !(await card.count()); i++) await chips.nth(i).click();
  await card.click();
  // Lo primero es la puerta precintada (fase 59): la maqueta, en su pestaña
  await page.locator('[data-act="scale-table"]').click();
  await page.locator('canvas[data-viewer="mesa"]').waitFor({ timeout: 30000 });
}

/** Sin rayos por su cuenta (la tormenta se prueba aparte, a demanda): que no se cuele un trueno en las medidas. */
async function calm(page, real = false) {
  await page.waitForFunction((real) => window.__viewer && (!real || window.__viewer.room === window.__room), real, { timeout: 30000 });
  await page.evaluate(() => {
    const st = window.__viewer.storm;
    if (st) st.next = Infinity;
  });
}

/** Espera a que suene lo que dice el plan (cada fuente en su sitio). */
async function waitPlaying(page, want, label) {
  await page
    .waitForFunction(
      (w) => {
        const d = window.__sceneSound?.debug();
        return d?.active && w.every((x) => d.playing.includes(x));
      },
      want,
      { timeout: 20000 },
    )
    .catch(async () => {
      throw new Error(`${label}: no suena ${JSON.stringify(want)}; suena ${JSON.stringify(await page.evaluate(() => window.__sceneSound?.debug()))}`);
    });
}

const browser = await chromium.launch({ args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'] });
try {
  for (const id of (process.env.CASES?.split(',') ?? ['belenista-2', 'ultimo-brindis']).filter((x) => x !== 'lente')) {
    const c = buildCase({ id }, 'es');
    const task = c.tasks.find((t) => t.kind === 'diorama');
    const plan = soundPlan({
      ambience: c.ambience,
      era: era(c.id),
      kind: task.scene.kind,
      seed: task.scene.seed,
      place: placeOf(c),
    });
    // Lo que suena siempre (los pasos del pasillo van y vienen)
    const loops = plan.sources.filter((s) => !s.every).map((s) => `${s.id}@${s.at}`);
    const A = `scene-${id}-${Date.now().toString(36)}`;

    const ctx = await browser.newContext({
      viewport: { width: 390, height: 844 },
      isMobile: true,
      hasTouch: true,
      deviceScaleFactor: SHOTS ? 2 : 1,
      locale: 'es-ES',
    });
    await ctx.addInitScript(tap);
    await ctx.addInitScript((id) => {
      localStorage.setItem('murdercase:session', '{"guest":true}');
      if (!localStorage.getItem('murdercase:v1'))
        localStorage.setItem(
          'murdercase:v1',
          JSON.stringify({
            profile: {
              guide: 'off', playerId: id,
              name: 'Ana',
              lang: 'es',
              vibrate: false,
              sound: true,
            },
            badges: [],
            assigned: [],
          }),
        );
      // Sin música ni narrador: solo la habitación
      if (!localStorage.getItem('mc:audio')) localStorage.setItem('mc:audio', JSON.stringify({ music: false, voice: false }));
    }, A);
    const page = await ctx.newPage();
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (m) => process.env.DEBUG && console.log('console', m.type(), m.text()));
    // Cuenta los archivos de sonido que se piden (deben venir de /scene/ y solo los del plan)
    const fetched = new Set();
    page.on('request', (r) => {
      const m = new URL(r.url()).pathname.match(/^\/scene\/([a-z]+)\./);
      if (m) fetched.add(m[1]);
    });

    await openDiorama(page, c, task, A);
    await calm(page);
    // Un toque en el lienzo (gesto del usuario: el navegador deja sonar el audio)
    const box = await page.locator('canvas[data-viewer="mesa"]').boundingBox();
    await page.mouse.click(box.x + 8, box.y + 8);
    await waitPlaying(page, loops, `${id} (maqueta)`);
    for (const s of plan.sources) assert(fetched.has(s.id), `${id}: se descarga ${s.id}`);
    console.log(`${id}: en la maqueta suena ${loops.join(', ')}${plan.sources.some((s) => s.every) ? ' (y de vez en cuando, pasos en el pasillo)' : ''}`);

    if (plan.clock) {
      // El reloj: las agujas avanzan con los tics que suenan
      const hand = () =>
        page.evaluate(() => {
          const h = window.__diorama.getObjectByName('aguja-s');
          return { rot: h.rotation.z, t: window.__sceneSound.clockSeconds() };
        });
      const a = await hand();
      await page.waitForTimeout(3200);
      const b = await hand();
      assert(b.t - a.t >= 2 && b.t - a.t <= 4, `${id}: el reloj ha dado ${b.t - a.t} tics en 3,2 s`);
      assert(Math.abs(b.rot - a.rot) > 0.15, `${id}: el segundero se mueve (${a.rot.toFixed(2)} → ${b.rot.toFixed(2)})`);
      console.log(`${id}: el segundero avanza con los tics (${b.t - a.t} en 3,2 s)`);
    }

    // Se oye, y a cada lado distinto: con la cámara girada media vuelta, el equilibrio izquierda/derecha cambia
    const r0 = await record(page, 2500, () => page.evaluate(() => window.__viewer.orbit(-60, 62, 1.2)));
    const r1 = await record(page, 2500, () => page.evaluate(() => window.__viewer.orbit(120, 62, 1.2)));
    assert(r0.rms > 0.002 && r1.rms > 0.002, `${id}: la maqueta suena (${dB(r0.rms)} / ${dB(r1.rms)} dBFS)`);
    assert(r0.peak < 0.99 && r1.peak < 0.99, `${id}: sin saturar (pico ${r0.peak.toFixed(2)} / ${r1.peak.toFixed(2)})`);
    console.log(`${id}: nivel ${dB(r0.rms)} dBFS; izquierda/derecha ${dB(r0.lr)} dB y, girando la cámara, ${dB(r1.lr)} dB`);
    assert(Math.abs(Number(dB(r0.lr)) - Number(dB(r1.lr))) > 1, `${id}: al girar la cámara el sonido cambia de lado`);

    if (REC && id === 'belenista-2') {
      // Muestra: media vuelta lenta alrededor de la maqueta
      const rec = await record(page, 14000, () =>
        page.evaluate(
          () =>
            new Promise((done) => {
              const t0 = performance.now();
              const step = () => {
                const f = (performance.now() - t0) / 13500;
                window.__viewer.orbit(30 + 360 * Math.min(1, f), 62, 1.1);
                if (f < 1) setTimeout(step, 50);
                else done();
              };
              step();
            }),
        ),
      );
      wav(`${OUT}${id}-maqueta.wav`, rec);
      console.log(`Grabado ${OUT}${id}-maqueta.wav (${rec.seconds.toFixed(1)} s)`);
    }
    if (SHOTS) await page.screenshot({ path: `${OUT}${id}-maqueta.png` });

    if (plan.storm) {
      // Tormenta (fase 44): cristal mojado; al caer un rayo, destello y, poco después, el trueno por la ventana.
      await page.waitForFunction(() => window.__sceneSound?.debug().storm, null, { timeout: 20000 });
      const w0 = await page.evaluate(() => window.__viewer.weather());
      assert(w0.glass && w0.storm, `${id}: cristal mojado y tormenta`);
      for (const t of ['thunder', 'rumble']) assert(fetched.has(t), `${id}: se descarga ${t}`);
      await page.evaluate(() => window.__viewer.orbit(20, 62, 1.2));
      const quiet = await record(page, 1500);
      const n0 = await page.evaluate(() => window.__sceneSound.debug().thunders);
      let flash = 0;
      let shaft = false;
      const storm = await record(page, 5000, async () => {
        await page.evaluate(() => window.__viewer.lightning(true));
        for (let i = 0; i < 10; i++) {
          const w = await page.evaluate(() => window.__viewer.weather());
          flash = Math.max(flash, w.flash);
          shaft ||= !!w.shaft;
          await page.waitForTimeout(40);
        }
      });
      const n1 = await page.evaluate(() => window.__sceneSound.debug().thunders);
      assert(n1 === n0 + 1, `${id}: suena un trueno (${n0} → ${n1})`);
      assert(flash > 0.2, `${id}: el relámpago ilumina (destello ${flash.toFixed(2)})`);
      if (w0.shaft !== null) assert(shaft, `${id}: con el relámpago se ve el rayo de luz por la ventana`);
      assert(storm.rms > quiet.rms * 1.4, `${id}: el trueno se oye (${dB(quiet.rms)} → ${dB(storm.rms)} dBFS)`);
      assert(storm.peak < 0.99, `${id}: el trueno no satura (pico ${storm.peak.toFixed(2)})`);
      console.log(`${id}: tormenta — destello ${flash.toFixed(2)}, trueno ${dB(quiet.rms)} → ${dB(storm.rms)} dBFS (pico ${storm.peak.toFixed(2)})`);
      if (REC) wav(`${OUT}${id}-trueno.wav`, storm);
      await calm(page);
    }

    // Polvo (fase 44C): con la linterna se ven las motas en el haz; con la lámpara, solo si entra el sol
    {
      const lit = await page.evaluate(async () => {
        const v = window.__viewer;
        v.setLight('torch');
        await new Promise((r) => setTimeout(r, 300));
        const w = v.weather();
        v.setLight('day');
        return w.dust;
      });
      assert(lit, `${id}: con la linterna se ve el polvo en el haz`);
    }

    // A tamaño real: los pasos propios al andar por dentro
    await page.locator('[data-act="scale-real"]').click();
    await page.waitForFunction(() => window.__room && window.__sceneSound?.debug().steps, null, { timeout: 30000 });
    await calm(page, true);
    await waitPlaying(page, loops, `${id} (tamaño real)`);
    let walked = 0;
    const walking = () =>
      page
        .evaluate(
          () =>
            new Promise((done) => {
              const v = window.__viewer;
              v.controls.target.set(-1.2, 1.55, 0.3);
              let x = -1.2;
              const t = setInterval(() => {
                x += 0.12;
                v.controls.target.x = x;
                v.orbit(90, 88, 0.05);
                if (x > 1.2) {
                  clearInterval(t);
                  setTimeout(() => done(window.__sceneSound.debug().stepsTaken), 300);
                }
              }, 80);
            }),
        )
        .then((n) => (walked = n));
    const w = await record(page, 2600, walking);
    assert(w.peak < 0.99, `${id}: dentro de la habitación, con pasos, sin saturar (pico ${w.peak.toFixed(2)})`);
    assert(walked >= 2, `${id}: al cruzar la habitación se oyen pasos (${walked})`);
    console.log(`${id}: a tamaño real, cruzando la habitación suenan ${walked} pasos (nivel ${dB(w.rms)} dBFS, pico ${w.peak.toFixed(2)})`);

    if (SHOTS && plan.clock) {
      assert(await lookAt(page, 'reloj', 0.9), 'hay reloj en la escena');
      await page.waitForTimeout(500);
      await page.screenshot({ path: `${OUT}${id}-reloj.png` });
    }
    if (plan.stove) {
      // La estufa de la habitación de siempre o la chimenea del lugar propio
      const fire = await page.evaluate(() => ['estufa', 'chimenea'].find((n) => window.__room.getObjectByName(n)));
      assert(fire, `${id}: hay un fuego que se ve`);
      if (SHOTS) {
        await lookAt(page, fire, 1.5, 48, 0.35);
        await page.waitForTimeout(400);
        await page.screenshot({ path: `${OUT}${id}-estufa.png` });
        await page.locator('button[data-light="torch"]').click();
        await page.waitForTimeout(700);
        await page.screenshot({ path: `${OUT}${id}-estufa-oscuras.png` });
        await page.locator('button[data-light="day"]').click();
      }
    }

    if (REC && id === 'belenista-2') {
      // Muestra: de pie en medio de la habitación, una vuelta entera y luego unos pasos
      await page.evaluate(() => window.__viewer.controls.target.set(0, 1.6, 0.4));
      const rec = await record(page, 18000, () =>
        page.evaluate(
          () =>
            new Promise((done) => {
              const v = window.__viewer;
              const t0 = performance.now();
              const step = () => {
                const f = (performance.now() - t0) / 12000;
                if (f < 1) {
                  v.orbit(180 + 360 * f, 88, 0.05);
                  setTimeout(step, 40);
                  return;
                }
                const g = (performance.now() - t0 - 12000) / 5000;
                v.controls.target.set(0 - 1.4 * Math.min(1, g), 1.6, 0.4 - 0.8 * Math.min(1, g));
                v.orbit(-120, 88, 0.05);
                if (g < 1) setTimeout(step, 40);
                else done();
              };
              step();
            }),
        ),
      );
      wav(`${OUT}${id}-dentro.wav`, rec);
      console.log(`Grabado ${OUT}${id}-dentro.wav (${rec.seconds.toFixed(1)} s)`);
    }

    // Al cerrar la hoja se calla (y el ambiente del caso vuelve a su volumen)
    await page.evaluate(() => (window.__lastScene = window.__sceneSound));
    await page.locator('.sheet .icon-btn').click();
    await page.waitForTimeout(2200);
    const gone = await page.evaluate(() => ({
      now: window.__sceneSound,
      d: window.__lastScene.debug(),
    }));
    assert(!gone.now && !gone.d.active && gone.d.playing.length === 0, `${id}: al cerrar la maqueta, la habitación deja de sonar (${JSON.stringify(gone.d)})`);
    assert(errors.length === 0, `errores: ${errors.join(' | ')}`);
    await ctx.close();
  }

  // La lente RA (fase 43C): la habitación suena alrededor; al girar el móvil, la lluvia de la ventana cambia de oído.
  if (!process.env.CASES || process.env.CASES.includes('lente')) {
    const id = 'belenista-2';
    const c = buildCase({ id }, 'es');
    const search = c.tasks.find((t) => t.kind === 'search');
    const { caseRoom, lensPlaces } = await vite.ssrLoadModule('/src/ar/soundPlan.ts');
    const room = caseRoom(c);
    const plan = soundPlan({ ambience: c.ambience, era: era(c.id), kind: room.kind, seed: room.seed, place: placeOf(c) });
    const loops = plan.sources.filter((s) => !s.every).map((s) => `${s.id}@${s.at}`);
    const A = `scene-lens-${Date.now().toString(36)}`;
    const code = (await post({ playerId: A, action: { type: 'create', caseRef: { id }, name: 'Ana' } })).state.code;
    await post({ code, playerId: `${A}-b`, action: { type: 'join', name: 'Bea' } });
    for (const r of ['inspector', 'forensic', 'csi', 'interrogator', 'analyst', 'archivist'])
      await post({ code, playerId: A, action: { type: 'role', role: r, take: true } });
    await post({ code, playerId: A, action: { type: 'start' } });
    for (const req of search.requires ?? []) {
      const t = c.tasks.find((x) => x.id === req);
      await post({ code, playerId: A, action: { type: 'solve', taskId: t.id, answer: t.answer } });
    }
    const ctx = await browser.newContext({
      viewport: { width: 390, height: 844 },
      isMobile: true,
      hasTouch: true,
      deviceScaleFactor: 1,
      locale: 'es-ES',
      permissions: ['camera', 'accelerometer', 'gyroscope', 'magnetometer'],
    });
    await ctx.addInitScript(tap);
    await ctx.addInitScript((id) => {
      localStorage.setItem('murdercase:session', '{"guest":true}');
      localStorage.setItem(
        'murdercase:v1',
        JSON.stringify({ profile: { guide: 'off', playerId: id, name: 'Ana', lang: 'es', vibrate: false, sound: true }, badges: [], assigned: [] }),
      );
      localStorage.setItem('mc:audio', JSON.stringify({ music: false, voice: false }));
    }, A);
    const page = await ctx.newPage();
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.goto(`${BASE}/room/${code}`);
    await page.locator('.play-head').waitFor();
    await page
      .locator('[data-act="briefing-ok"]')
      .click({ timeout: 4000 })
      .catch(() => {});
    const chips = page.locator('.role-chips .chip');
    const card = page.locator(`.task-card.open[data-task="${search.id}"]`);
    for (let i = 0; i < (await chips.count()) && !(await card.count()); i++) await chips.nth(i).click();
    await card.click();
    await page.locator('[data-act="ar"]').click();
    await page.locator('.ar-lens').waitFor();
    // El móvil de pie, mirando al norte: ese es el rumbo de partida (el cuerpo, delante)
    const orient = (alpha, beta = 88) =>
      page.evaluate(([a, b]) => window.dispatchEvent(new DeviceOrientationEvent('deviceorientation', { alpha: a, beta: b, gamma: 0 })), [alpha, beta]);
    for (let i = 0; i < 8; i++) await orient(0);
    await waitPlaying(page, loops, `${id} (lente RA)`);
    console.log(`Lente RA (${id}): suena ${loops.join(', ')} alrededor de la escena`);
    // alpha crece al girar a la izquierda: con la ventana a la espalda, mirando a la derecha queda a la derecha
    const face = async (alpha) => {
      for (let i = 0; i < 12; i++) await orient(alpha);
      await page.waitForTimeout(400);
    };
    const w = lensPlaces(room.seed).window.yaw;
    await face(-(w - 90));
    const right = await record(page, 2500);
    await face(-(w + 90));
    const left = await record(page, 2500);
    console.log(`Lente RA: con la ventana a la derecha, izquierda/derecha ${dB(right.lr)} dB; a la izquierda, ${dB(left.lr)} dB`);
    assert(Number(dB(right.lr)) < Number(dB(left.lr)) - 2, 'al girar el móvil, la ventana pasa de un oído al otro');
    assert(right.rms > 0.002 && right.peak < 0.99, `la lente suena sin saturar (${dB(right.rms)} dBFS, pico ${right.peak.toFixed(2)})`);
    if (REC) {
      // Muestra: una vuelta entera sobre uno mismo con el móvil delante
      const rec = await record(page, 12500, async () => {
        for (let k = 0; k <= 120; k++) {
          await orient((k * 3) % 360);
          await page.waitForTimeout(85);
        }
      });
      wav(`${OUT}${id}-lente.wav`, rec);
      console.log(`Grabado ${OUT}${id}-lente.wav (${rec.seconds.toFixed(1)} s)`);
    }
    await page.evaluate(() => (window.__lastScene = window.__sceneSound));
    await page.locator('.ar-lens .ar-top .icon-btn').click();
    await page.waitForTimeout(500);
    const gone = await page.evaluate(() => window.__lastScene.debug());
    assert(!gone.active && gone.playing.length === 0, 'al cerrar la lente, se calla');
    assert(errors.length === 0, `errores: ${errors.join(' | ')}`);
    await ctx.close();
  }
  console.log('OK: sonido 3D en las salas.');
} finally {
  await browser.close();
  await vite.close();
}
