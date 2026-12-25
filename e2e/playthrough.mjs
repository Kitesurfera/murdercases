// Partida completa con dos móviles emulados y una pantalla compartida:
// primero el tutorial y luego un caso pedido al generador (nivel y duración) desde el resultado.
// El resolutor es genérico: lee los datos del caso con Vite (ssrLoadModule) y actúa en la interfaz.
// Uso: arranca `npm run dev` y luego `npm run e2e` (BASE_URL para otra dirección).
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
import { createServer } from 'vite';
import { solveBlood } from './bloodSolver.mjs';
import { solveGunshot, solveTrajectory } from './ballisticsSolver.mjs';
import { solveDeathTime } from './deathSolver.mjs';
import { solveInsects } from './insectSolver.mjs';
import { solveTox } from './toxSolver.mjs';
import { solveShoe } from './shoeSolver.mjs';
import { solveAntenna } from './antennaSolver.mjs';
import { solveEnf } from './enfSolver.mjs';
import { solveComposite } from './compositeSolver.mjs';
import { solveDna } from './dnaSolver.mjs';
import { solveFibres } from './fibresSolver.mjs';
import { solveMicro } from './microSolver.mjs';
import { solveTool } from './toolSolver.mjs';
import { solveExif, solvePattern, solveRecover } from './digitalSolver.mjs';
import { solvePrintDots, solveSignature, solveTypewriter, solveUv } from './docSolver.mjs';
import { solvePhoto } from './photoSolver.mjs';

// Playwright viene preinstalado en el entorno; si no, instálalo con npm i -D playwright.
import { readDoc } from './deskSolver.mjs';
const { chromium } = createRequire(import.meta.url)('playwright');

const BASE = process.env.BASE_URL ?? 'http://127.0.0.1:5173';
const BASE_IS_REMOTE = !!process.env.BASE_URL;
const SHOTS = new URL('./shots/', import.meta.url).pathname;
mkdirSync(SHOTS, { recursive: true });

const vite = await createServer({ server: { middlewareMode: true, hmr: false }, appType: 'custom', logLevel: 'silent' });
const { buildCase } = await vite.ssrLoadModule('/src/game/catalog.ts');
// E2E_LANG=it (con CASES=…): juega los casos en otro idioma, con los textos de la interfaz de ese idioma.
const LANG = process.env.E2E_LANG ?? 'es';
const { STRINGS } = await vite.ssrLoadModule('/src/i18n/strings.ts');
const S = STRINGS[LANG];
if (!S) throw new Error(`E2E_LANG desconocido: ${LANG}`);
if (LANG !== 'es') {
  const { registerDicts } = await vite.ssrLoadModule('/src/game/i18n.ts');
  registerDicts(LANG, (await vite.ssrLoadModule(`/src/game/cases/i18n/${LANG}/index.ts`)).default);
}
// CARDS=1 (con CASES=…): partida con tarjetas impresas; una cámara simulada enseña cada tarjeta.
const CARDS = process.env.CARDS === '1';
const { keyHunt } = await vite.ssrLoadModule('/src/game/keyline.ts');
const { caseCards } = await vite.ssrLoadModule('/src/game/cards.ts');
const { nextChapter, campaignOf, CAMPAIGNS } = await vite.ssrLoadModule('/src/game/campaign.ts');
const QRCode = createRequire(import.meta.url)('qrcode');
/** Sustituye la cámara por un lienzo que pinta la tarjeta que diga `window.__showCard(dataUrl)`, algo girada. */
// Voz simulada (fase 10): apunta lo que se dice (texto, voz, tono) en window.__spoken; cada frase «dura» 10 ms.
const FAKE_VOICES = [
  { name: 'Mónica', lang: 'es-ES', localService: true, default: true, voiceURI: 'monica' },
  { name: 'Jorge', lang: 'es-ES', localService: true, default: false, voiceURI: 'jorge' },
  { name: 'Daniel', lang: 'en-GB', localService: true, default: false, voiceURI: 'daniel' },
];
// Esta prueba comprueba la voz del aparato: las voces grabadas (fase 39) se apagan aquí y se prueban en voices.mjs.
const fakeSpeech = (voices) => {
  try {
    localStorage.setItem('mc:audio', JSON.stringify({ ...JSON.parse(localStorage.getItem('mc:audio') ?? '{}'), realVoice: false }));
  } catch {}
  window.__spoken = [];
  window.SpeechSynthesisUtterance = class {
    constructor(text) {
      Object.assign(this, { text, volume: 1, pitch: 1, rate: 1, voice: null, lang: '' });
    }
  };
  const queue = [];
  let busy = false;
  const synth = {
    speaking: false,
    pending: false,
    paused: false,
    getVoices: () => voices,
    speak(u) {
      queue.push(u);
      if (!busy) next();
    },
    cancel() {
      for (const u of queue.splice(0)) u.onerror?.({ error: 'canceled' });
    },
    pause() {},
    resume() {},
    addEventListener() {},
    removeEventListener() {},
  };
  const next = () => {
    const u = queue.shift();
    busy = !!u;
    synth.speaking = busy;
    if (!u) return;
    if (u.volume > 0 && u.text.trim()) window.__spoken.push({ text: u.text, voice: u.voice?.name ?? null, pitch: u.pitch, rate: u.rate });
    setTimeout(() => {
      u.onend?.();
      next();
    }, 10);
  };
  Object.defineProperty(window, 'speechSynthesis', { value: synth, configurable: true });
};
const { pickVoice, splitForSpeech } = await vite.ssrLoadModule('/src/lib/voice.ts');
const spoken = (p) => p.evaluate(() => window.__spoken);

let cards3dLogged = false;
let uvSeen = false;

const fakeCamera = () => {
  let img = null;
  window.__showCard = (url) => {
    if (!url) return (img = null);
    const i = new Image();
    i.onload = () => (img = i);
    i.src = url;
  };
  navigator.mediaDevices.getUserMedia = async () => {
    const canvas = document.createElement('canvas');
    canvas.width = 1280;
    canvas.height = 720;
    canvas.style.cssText = 'position:fixed;left:-4000px;top:0;';
    document.body.appendChild(canvas);
    const ctx = canvas.getContext('2d');
    let t = 0;
    const draw = () => {
      t++;
      ctx.fillStyle = '#6b5a48';
      ctx.fillRect(0, 0, 1280, 720);
      if (img) {
        ctx.save();
        ctx.translate(640 + Math.sin(t / 9) * 40, 360);
        ctx.rotate(0.15 + Math.sin(t / 13) * 0.05);
        ctx.fillStyle = '#fff';
        ctx.fillRect(-230, -230, 460, 460);
        ctx.drawImage(img, -200, -200, 400, 400);
        ctx.restore();
      }
    };
    draw();
    setInterval(draw, 66);
    return canvas.captureStream(15);
  };
};
const esc = (t) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const { similarParams } = await vite.ssrLoadModule('/src/game/gen/index.ts');
const { bloodLayout, convergence } = await vite.ssrLoadModule('/src/game/blood.ts');
const { liveTask } = await vite.ssrLoadModule('/src/game/adapt.ts');
const BAL = await vite.ssrLoadModule('/src/game/ballistics.ts');
const DT = await vite.ssrLoadModule('/src/game/deathtime.ts');
const INS = await vite.ssrLoadModule('/src/game/insects.ts');
const TOX = await vite.ssrLoadModule('/src/game/tox.ts');
const SHOE = await vite.ssrLoadModule('/src/game/shoe.ts');
const ANT = await vite.ssrLoadModule('/src/game/antenna.ts');
const ENF = await vite.ssrLoadModule('/src/game/enf.ts');
const DNA = await vite.ssrLoadModule('/src/game/dna.ts');
const FIB = await vite.ssrLoadModule('/src/game/fibres.ts');
const MIC = await vite.ssrLoadModule('/src/game/microscope.ts');
const TMK = await vite.ssrLoadModule('/src/game/toolmark.ts');
const DIG = await vite.ssrLoadModule('/src/game/digital.ts');
const DOC = await vite.ssrLoadModule('/src/game/documents.ts');
const { clockText } = await vite.ssrLoadModule('/src/game/forensicText.ts');

const phone = { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 1, locale: 'es-ES' };

let shotN = 0;
let dioramaChecked = false;
const shot = async (page, name) => {
  await page.waitForTimeout(400); // deja terminar las animaciones de entrada
  await page.screenshot({ path: `${SHOTS}${String(++shotN).padStart(2, '0')}-${name}.png` });
};
/** Entra en la partida: espera la cabecera y cierra el informe inicial. */
async function enterPlay(page) {
  await page.locator('.play-head').waitFor();
  await page.locator('[data-act="briefing-ok"]').click({ timeout: 4000 }).catch(() => {});
}
async function confirmOk(page) {
  await page.locator('[data-act="confirm-ok"]').click();
}

function assert(cond, msg) {
  if (!cond) throw new Error(`ASSERT: ${msg}`);
}

/** Escanea las tarjetas de una escena: primero una de despiste, luego las que esconden las pruebas. */
async function scanCards(page, task, label) {
  const ref = page.__caseRef;
  const cards = caseCards(page.__case, ref);
  const sheet = page.locator('.sheet');
  await sheet.locator('[data-act="scan"]').click();
  const scanner = page.locator('.card-scanner');
  await scanner.waitFor();
  const show = async (k) => {
    await page.evaluate((u) => window.__showCard(u), await QRCode.toDataURL(k.payload, { margin: 1, width: 400 }));
    await page.locator(`.card-scanner[data-seen="${k.n}"]`).waitFor({ timeout: 8000 }).catch(async (e) => {
      await shot(page, `${label}-tarjeta-sin-leer`);
      console.log('lector:', await page.evaluate(() => {
        const v = document.querySelector('.card-video');
        return { ready: v?.readyState, w: v?.videoWidth, h: v?.videoHeight, paused: v?.paused, kind: document.querySelector('.card-scanner')?.dataset.kind };
      }));
      throw e;
    });
  };
  const decoy = cards.find((k) => !k.itemId);
  await show(decoy);
  assert((await scanner.getAttribute('data-kind')) === 'decoy', 'tarjeta de despiste');
  await page.waitForFunction(() => getComputedStyle(document.querySelector('.card-overlay')).opacity === '1');
  await shot(page, `${label}-tarjeta-despiste`);
  // En los casos con dos escenas, una tarjeta de la otra escena no cuenta aquí.
  const other = cards.find((k) => k.itemId && k.taskId !== task.id);
  if (other) {
    await show(other);
    assert((await scanner.getAttribute('data-kind')) === 'scene', 'tarjeta de la otra escena');
  }
  for (const k of cards.filter((x) => x.taskId === task.id)) {
    await show(k);
    // Rastro de luminol: sin luz ultravioleta la tarjeta parece vacía; con ella, aparece la prueba.
    if (task.scene.items.find((it) => it.id === k.itemId)?.uv) {
      assert((await scanner.getAttribute('data-kind')) === 'uv-hidden', 'el rastro de luminol no se ve sin luz UV');
      await scanner.locator('[data-act="uv"]').click();
      await page.locator('.card-scanner.uv-on[data-kind="evidence"], .card-scanner.uv-on[data-kind="found"]').waitFor({ timeout: 8000 });
      await shot(page, `${label}-tarjeta-luminol`);
    }
    if (!cards3dLogged && (await scanner.getAttribute('data-3d')) === '1') {
      cards3dLogged = true;
      await page.waitForFunction(() => Number(document.querySelector('.card-scanner')?.dataset.pose) > 0, null, { timeout: 5000 });
      console.log(`Tarjetas: la prueba se levanta en 3D sobre la tarjeta (WebGL; distancia estimada ${await scanner.getAttribute('data-pose')} lados de QR)`);
    }
    await shot(page, `${label}-tarjeta-${k.n}`);
  }
  await page.evaluate(() => window.__showCard(null));
  await scanner.waitFor({ state: 'detached', timeout: 6000 });
}

/** Resuelve la tarea abierta en la hoja. Devuelve false si aún no se puede (careo sin prueba en el tablón). */
/** La tele de la sala, cuando la hay: los interrogatorios y careos se siguen en ella. */
let liveTv = null;

async function solveTask(page, task, label, c) {
  const sheet = page.locator('.sheet');
  switch (task.kind) {
    case 'read':
      await readDoc(sheet, keyHunt(c, task));
      break;
    case 'code':
      for (const d of task.answer) await sheet.locator('.keypad button', { hasText: new RegExp(`^${d}$`) }).click();
      await sheet.locator('.k-ok').click();
      break;
    case 'diorama': {
      // Lo primero es la puerta precintada (fase 59); la maqueta y el tamaño real, en sus pestañas.
      if (!dioramaChecked) {
        await sheet.locator('.door3d[data-ready="1"]').waitFor({ timeout: 30000 });
        await shot(page, `${label}-puerta`);
      }
      await sheet.locator('[data-act="scale-table"]').click();
      // La maqueta se genera en el móvil y model-viewer la carga (en el iPhone, AR Quick Look).
      await page.waitForFunction(() => document.querySelector('model-viewer')?.loaded === true, null, { timeout: 30000 }).catch(async (e) => {
        console.log('model-viewer:', await page.evaluate(() => {
          const mv = document.querySelector('model-viewer');
          return mv ? { src: String(mv.src).slice(0, 30), loaded: mv.loaded, visible: mv.modelIsVisible, rect: JSON.stringify(mv.getBoundingClientRect()) } : 'none';
        }));
        throw e;
      });
      if (!dioramaChecked) {
        dioramaChecked = true;
        // El exportador USDZ se importa desde node_modules: solo existe con el servidor de desarrollo.
        if (!process.env.BASE_URL) {
          const usdz = await page.evaluate(async () => {
            const { USDZExporter } = await import('/node_modules/three/examples/jsm/exporters/USDZExporter.js');
            const out = await new USDZExporter().parseAsync(window.__diorama);
            return out.byteLength;
          });
          assert(usdz > 10000, `USDZ generado (${usdz} bytes)`);
          console.log(`Maqueta: USDZ para AR Quick Look generado en el navegador (${Math.round(usdz / 1024)} KB)`);
        }
        await shot(page, `${label}-maqueta`);
        // Fase 37D: el visor propio. Tocar un marcador abre su ficha y acerca la cámara; la cinta mide en metros
        // reales (la maqueta está a escala); la linterna apaga la habitación.
        if (await sheet.locator('canvas[data-viewer="mesa"]').count()) {
          // El primero que se vea: desde la vista inicial, un mueble puede tapar alguno (en «Carnaval», la estantería).
          // Tampoco vale uno al que otro marcador le quede justo delante.
          await sheet.locator('.dv-tent:visible').first().waitFor({ state: 'visible', timeout: 10000 });
          await sheet.locator('canvas[data-viewer="mesa"]').scrollIntoViewIfNeeded();
          const n = await sheet.locator('.dv-tent:visible').evaluateAll(
            (els) =>
              els
                .find((e) => {
                  const r = e.getBoundingClientRect();
                  return document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)?.closest('.dv-tent') === e;
                })
                ?.getAttribute('data-tent') ?? null,
          );
          assert(n, 'hay algún marcador a la vista que se pueda tocar');
          const tent = sheet.locator(`.dv-tent[data-tent="${n}"]`);
          await tent.click();
          await sheet.locator(`.dv-card[data-tent="${n}"]`).waitFor({ timeout: 5000 });
          await page.waitForTimeout(900);
          await shot(page, `${label}-maqueta-marcador`);
          await sheet.locator('[data-act="close-card"]').click();
          await page.waitForTimeout(900); // la cámara vuelve a la vista de toda la maqueta
          await sheet.locator('[data-act="tape"]').click();
          const box = await sheet.locator('canvas[data-viewer="mesa"]').boundingBox();
          // Dos puntos de la maqueta: si en uno hay un marcador o el vacío (un acantilado), se prueba con otro.
          for (const [fx, fy] of [[0.4, 0.62], [0.62, 0.55], [0.5, 0.7], [0.45, 0.5], [0.56, 0.62]]) {
            await page.mouse.click(box.x + box.width * fx, box.y + box.height * fy);
            await page.waitForTimeout(250);
            if (await sheet.locator('[data-tape-m]').count()) break;
          }
          const m = Number(await sheet.locator('[data-tape-m]').getAttribute('data-tape-m'));
          assert(m > 0.05 && m < 6, `cinta métrica: ${m.toFixed(2)} m reales`);
          await sheet.locator('[data-act="tape"]').click();
          await sheet.locator('button[data-light="torch"]').click();
          assert((await sheet.locator('.diorama-stage').getAttribute('data-light')) === 'torch', 'linterna encendida');
          await page.waitForTimeout(600);
          await shot(page, `${label}-maqueta-linterna`);
          await sheet.locator('button[data-light="day"]').click();
          console.log(`Maqueta: marcador ${n} con su ficha, cinta métrica (${m.toFixed(2)} m) y linterna`);
        }
        // Girar la maqueta para ver la parte de atrás, donde está el precinto.
        await page.evaluate(() => {
          const mv = document.querySelector('model-viewer');
          mv.cameraOrbit = '180deg 70deg 0.8m';
          mv.jumpCameraToGoal();
          window.__viewer?.orbit(180, 70, 0.8);
        });
        await shot(page, `${label}-maqueta-detras`);
        // Fase 14: la misma escena a tamaño real, para entrar caminando (escala fija en la RA).
        await sheet.locator('[data-act="scale-real"]').click();
        await page.waitForFunction(() => document.querySelector('model-viewer[data-scale="real"]')?.loaded === true, null, { timeout: 30000 });
        assert((await page.locator('model-viewer').getAttribute('ar-scale')) === 'fixed', 'la escena a tamaño real no se puede encoger en la RA');
        if (!process.env.BASE_URL) {
          const usdz = await page.evaluate(async () => {
            const { USDZExporter } = await import('/node_modules/three/examples/jsm/exporters/USDZExporter.js');
            return (await new USDZExporter().parseAsync(window.__room)).byteLength;
          });
          assert(usdz > 10000, `USDZ a tamaño real generado (${usdz} bytes)`);
          console.log(`Escena a tamaño real: USDZ para AR Quick Look (${Math.round(usdz / 1024)} KB)`);
        }
        await shot(page, `${label}-tamano-real`);
        await sheet.locator('[data-act="scale-table"]').click();
        await page.waitForFunction(() => document.querySelector('model-viewer[data-scale="mesa"]')?.loaded === true, null, { timeout: 30000 });
      }
      for (const d of task.answer) await sheet.locator('.keypad button', { hasText: new RegExp(`^${d}$`) }).click();
      await sheet.locator('.k-ok').click();
      break;
    }
    case 'choice':
      await sheet.locator(`[data-opt="${task.answer}"]`).click();
      await sheet.locator('[data-act="sign"]').click();
      break;
    case 'search': {
      if (CARDS) {
        await scanCards(page, task, label);
        break;
      }
      // Primero lo que se ve con la linterna; luego, con luz ultravioleta, los rastros de luminol.
      const uvItems = task.scene.items.filter((it) => it.uv);
      // Andar por la escena se prueba en e2e/walk.mjs; aquí, el dibujo de siempre.
      if (await sheet.locator('[data-act="flat"]').count()) await sheet.locator('[data-act="flat"]').click();
      for (const it of task.scene.items.filter((x) => !x.uv)) {
        const el = sheet.locator(`.evidence[data-item="${it.id}"]`);
        if (!(await el.evaluate((e) => e.classList.contains('found')))) await el.click({ force: true });
      }
      if (uvItems.length) {
        const pending = [];
        for (const it of uvItems) if (!(await sheet.locator(`.evidence.found[data-item="${it.id}"]`).count())) pending.push(it);
        if (pending.length) {
          assert(!(await sheet.locator(`.evidence[data-item="${pending[0].id}"]:not(.hinted)`).count()), 'el rastro de luminol no se ve sin luz UV');
          await sheet.locator('[data-act="uv"]').click();
          await sheet.locator('.scene.uv').waitFor();
          // La linterna UV, sobre el rastro.
          const box = await sheet.locator('.scene').boundingBox();
          await page.mouse.move(box.x + (box.width * pending[0].x) / 100, box.y + (box.height * pending[0].y) / 100);
          await shot(page, `${label}-luminol`);
          for (const it of pending) await sheet.locator(`.evidence[data-item="${it.id}"]`).click({ force: true });
          uvSeen = true;
        }
      }
      await shot(page, `${label}-escena`);
      break;
    }
    case 'confront': {
      const card = sheet.locator(`[data-clue="${task.answer}"]`);
      if (!(await card.count())) return false;
      if (liveTv) await liveTv.locator(`[data-cast="${task.id}"]`).waitFor();
      await card.click();
      await sheet.locator('[data-act="present"]').click();
      break;
    }
    case 'order':
      for (const id of task.answer) await sheet.locator(`.order-list [data-item="${id}"]`).click();
      await shot(page, `${label}-cronologia-tarea`);
      await sheet.locator('[data-act="check"]').click();
      break;
    case 'match':
      for (const [row, opt] of Object.entries(task.answer)) {
        await sheet.locator(`[data-row="${row}"]`).click();
        await sheet.locator(`[data-option="${opt}"]`).click();
      }
      await shot(page, `${label}-llamadas`);
      await sheet.locator('[data-act="check"]').click();
      break;
    case 'body':
      for (const z of task.answer) {
        await sheet.locator(`[data-chip="${z}"]`).click();
        await sheet.locator('[data-act="mark"]').click();
      }
      await sheet.locator(`[data-chip="${task.regions.find((r) => !task.answer.includes(r.id)).id}"]`).click();
      await shot(page, `${label}-autopsia`);
      await sheet.locator('[data-act="check"]').click();
      break;
    case 'prints':
      await sheet.locator(`[data-opt="${task.answer}"]`).click();
      await shot(page, `${label}-huellas`);
      await sheet.locator('[data-act="check"]').click();
      break;
    case 'cipher':
      for (let i = 0; i < Number(task.answer); i++) await sheet.locator('.dial-btn[aria-label="+"]').click();
      await shot(page, `${label}-cifrado`);
      await sheet.locator('[data-act="check"]').click();
      break;
    case 'frames':
      for (let i = 0; i < 6; i++) await sheet.locator('.scrub .dial-btn[aria-label="▶"]').click();
      await shot(page, `${label}-camara`);
      await sheet.locator(`[data-opt="${task.answer}"]`).click();
      break;
    case 'interview':
      // Con la tele abierta, el interrogatorio es en directo: se pregunta mirando la tele (Tele 2).
      if (liveTv) await liveTv.locator(`[data-cast="${task.id}"]`).waitFor();
      for (const q of task.answer) {
        await sheet.locator(`[data-q="${q}"]`).click();
        if (liveTv) await liveTv.locator('.tv-iv-now .q', { hasText: task.questions.find((x) => x.id === q).text }).waitFor();
      }
      await shot(page, `${label}-entrevista`);
      break;
    case 'blood': {
      // Manchas de sangre (fase 15): calibre, ángulos, hilos, origen, postura y golpes, como un jugador.
      const lay = bloodLayout(task.room, task.blood);
      await solveBlood(page, task, lay, convergence(lay.stains), {
        label,
        shot,
        assert,
      });
      break;
    }
    case 'trajectory': {
      // Trayectorias de bala (fase 16): varillas, láseres, altura del cañón y, con ventana, el cristal.
      const lay = BAL.trajectoryLayout(task.room, task.gun);
      await solveTrajectory(page, task, lay, BAL.shooterSpot(lay.holes), BAL, { label, shot, assert });
      break;
    }
    case 'gunshot':
      // Distancia de disparo (fase 16): hollín, tatuaje, calibre y disparos de prueba.
      await solveGunshot(page, task, BAL.rangeLayout(task.range), BAL, { label, shot, assert });
      break;
    case 'deathtime':
      // Hora de la muerte (fase 19): factor corrector, nomograma de Henssge, signos y cruce de intervalos.
      await solveDeathTime(page, task, DT, { label, shot, assert });
      break;
    case 'insects':
      // Insectos (fase 23): clave de la especie, muestras con la lupa, grados-hora y temperaturas.
      await solveInsects(page, task, INS, { label, shot, assert });
      break;
    case 'tox':
      // Toxicología (fase 24): cromatograma, recta de calibrado, umbrales y semividas.
      await solveTox(page, task, TOX, { label, shot, assert });
      break;
    case 'shoe':
      // Huellas de calzado (fase 25): catálogo de suelas, desgaste, estatura por el paso y talla.
      await solveShoe(page, task, SHOE, { label, shot, assert });
      break;
    case 'antenna':
      // Antenas de telefonía (fase 26): sector y distancia de tres antenas → cruce → sitio.
      await solveAntenna(page, task, ANT, { label, shot, assert });
      break;
    case 'enf':
      // Zumbido de la red (fase 27): la curva de frecuencia engancha en el registro → la hora de verdad.
      await solveEnf(page, task, ENF, { label, shot, assert });
      break;
    case 'composite':
      // Retrato robot (fase 28): el testigo describe la cara → armar el montaje con sus rasgos.
      await solveComposite(page, task, null, { label, shot, assert });
      break;
    case 'dna':
      // ADN (fase 33): deslizar las referencias sobre el electroferograma y acusar a la que cabe entera.
      await solveDna(page, task, DNA, { label, shot, assert });
      break;
    case 'fibres':
      // Pelos y fibras (fase 33): frotar la cinta, levantarla y mirar los restos al microscopio.
      await solveFibres(page, task, FIB, { label, shot, assert });
      break;
    case 'microscope':
      // Microscopio de comparación (fase 34): rodar la bala de prueba hasta que las estrías casan.
      await solveMicro(page, task, MIC, { label, shot, assert });
      break;
    case 'toolmark':
      // Marcas de herramienta (fase 34): medir con la pinza y hacer marcas de prueba en el plomo.
      await solveTool(page, task, TMK, { label, shot, assert });
      break;
    case 'pattern':
      // Informática forense (fase 20): luz rasante, manchas del patrón, un fallo y el dibujo arrastrando el dedo.
      await solvePattern(page, task, DIG, { label, shot, assert });
      break;
    case 'recover':
      await solveRecover(page, task, DIG, { label, shot, assert, clockText: (m) => clockText(LANG, m) });
      break;
    case 'exif':
      await solveExif(page, task, DIG, { label, shot, assert });
      break;
    case 'signature':
      // Documentos (fase 21): transparencias sobre la firma dudosa, la lupa y el informe.
      await solveSignature(page, task, DOC, { label, shot, assert });
      break;
    case 'uvdoc':
      await solveUv(page, task, DOC, { label, shot, assert });
      break;
    case 'printdots':
      await solvePrintDots(page, task, DOC, { label, shot, assert });
      break;
    case 'typewriter':
      await solveTypewriter(page, task, DOC, { label, shot, assert });
      break;
    case 'photo':
      // Fotografía forense (fase 45): el reportaje con la cámara del visor (general, medio y detalle con escala).
      await solvePhoto(page, task, { label, shot, assert });
      break;
  }
  await sheet.locator('.revealed, .lock.open, .speech.reply, .option.right, .scene.lit, .order-item:disabled, select:disabled').first().waitFor({ timeout: 5000 }).catch(() => {});
  return true;
}

/** El estado de la sala del móvil (lo mismo que trae su sondeo). */
async function roomState(page) {
  const code = page.url().match(/\/room\/([A-Z]{4})/)?.[1];
  if (!code) return null;
  const r = await (await fetch(`${BASE}/api/game?code=${code}`)).json().catch(() => null);
  return r?.state ?? null;
}

async function solveAvailable(page, c, label) {
  let progress = false;
  const chips = page.locator('.role-chips .chip');
  const roles = Math.max(1, await chips.count());
  for (let r = 0; r < roles; r++) {
    if (await chips.count()) await chips.nth(r).click();
    for (;;) {
      const open = page.locator('.task-card.open');
      const count = await open.count();
      let did = false;
      for (let i = 0; i < count; i++) {
        const id = await open.nth(i).getAttribute('data-task');
        // En los capítulos de campaña el juego ajusta el nivel en directo: si el equipo va sobrado, las tareas aún
        // cerradas pasan a hacer las cuentas a mano. Se resuelve la tarea tal y como se juega ahora.
        const task = liveTask(c.tasks.find((t) => t.id === id), (await roomState(page))?.live, c.difficulty);
        await open.nth(i).click();
        const ok = await solveTask(page, task, label, c);
        await page.locator('.sheet .icon-btn').click();
        if (ok) {
          did = progress = true;
          break;
        }
      }
      if (!did) break;
      await page.waitForTimeout(150);
    }
  }
  return progress;
}

async function solveAll(A, B, c) {
  for (let round = 0; round < 10; round++) {
    const a = await solveAvailable(A, c, 'A');
    const b = await solveAvailable(B, c, 'B');
    await A.waitForTimeout(1700); // el sondeo trae el estado nuevo
    const m = (await A.locator('.play-sub').innerText()).match(/(\d+)\/(\d+)/);
    if (m && m[1] === m[2]) return;
    if (!a && !b && round > 2) break;
  }
  const progress = (await A.locator('.play-sub').innerText()).split('\n')[0];
  throw new Error(`No se resolvieron todas las tareas: ${progress}`);
}

async function accuse(A, c) {
  const pick = (list, id) => list.find((x) => x.id === id);
  await A.getByRole('button', { name: new RegExp(esc(S.play.accuse)) }).click();
  await A.locator('.pick-suspects .suspect', { hasText: pick(c.suspects, c.solution.suspectId).name }).click();
  await A.locator('.accuse .option', { hasText: pick(c.methods, c.solution.methodId).label }).click();
  await A.locator('.accuse .option', { hasText: pick(c.motives, c.solution.motiveId).label }).click();
  await A.getByRole('button', { name: new RegExp(esc(S.accuse.submit)) }).click();
  await confirmOk(A);
}

/** A abre la sala desde la ficha del caso ya visible, B se une, A acusa. */
async function playFromSheet(A, B, c, tag) {
  await A.locator('.case-sheet').waitFor();
  await A.getByRole('button', { name: new RegExp(esc(S.cases.openRoom)) }).click();
  await A.waitForURL(/\/room\/[A-Z]{4}$/);
  const code = A.url().split('/').pop();
  await B.goto(`${BASE}/join/${code}`);
  await B.getByRole('button', { name: new RegExp(esc(S.join.enter)) }).click();
  await A.locator('.players li', { hasText: 'Bea' }).waitFor();
  if (CARDS) {
    await A.locator('[data-act="cards-toggle"]').click();
    await B.locator('[data-act="cards-toggle"][aria-checked="true"]').waitFor();
    for (const p of [A, B]) Object.assign(p, { __case: c, __caseRef: { id: tag } });
    // La hoja para imprimir: una tarjeta por prueba más las de despiste, con su QR.
    const [sheet] = await Promise.all([A.context().waitForEvent('page'), A.locator('[data-act="print-cards"]').click()]);
    await sheet.locator('.print-card .print-qr svg').first().waitFor();
    const n = await sheet.locator('.print-card').count();
    assert(n === caseCards(c, { id: tag }).length, `hoja de tarjetas: ${n}`);
    assert((await sheet.locator('.print-qr svg').count()) === n, 'cada tarjeta tiene su QR');
    await shot(sheet, `${tag}-hoja-tarjetas`);
    await sheet.close();
  }
  await A.locator('.role-card', { hasText: S.roles.inspector }).click();
  await A.locator('.role-card.mine', { hasText: S.roles.inspector }).waitFor();
  await A.getByRole('button', { name: new RegExp(esc(S.lobby.start)) }).click();
  await enterPlay(A);
  await enterPlay(B);
  await solveAll(A, B, c);
  console.log(`${tag}: todas las tareas resueltas`);
  await A.getByRole('button', { name: new RegExp(esc(S.play.board)) }).click();
  await A.locator('.board-seg button', { hasText: S.play.timelineTab }).click();
  await A.locator('.timeline li.tod').waitFor();
  await shot(A, `${tag}-cronologia`);
  await accuse(A, c);
  await A.locator('.result.win').waitFor();
  await A.locator('.score').scrollIntoViewIfNeeded();
  await shot(A, `${tag}-puntuacion`);
  if (c.campaign) {
    // Capítulo de la campaña: la pista nueva del expediente y el botón al siguiente capítulo, que ya está abierto.
    const box = A.locator('[data-campaign-result]');
    await box.scrollIntoViewIfNeeded();
    assert((await box.innerText()).includes(c.campaign.dossier), `${tag}: falta la pista del expediente`);
    await shot(A, `${tag}-expediente`);
    const next = nextChapter(tag);
    if (next) {
      await A.locator('[data-act="next-chapter"]').click();
      await A.locator('.case-sheet', { hasText: buildCase({ id: next }, LANG).intro[0].slice(0, 40) }).waitFor();
      assert(!(await A.locator('.case-sheet [data-locked]').count()), `${next} sigue bloqueado`);
    } else {
      assert(!(await A.locator('[data-act="next-chapter"]').count()), 'el último capítulo no tiene siguiente');
      await A.goto(`${BASE}/?tab=achievements`);
      await A.locator(`[data-medal-campaign="${c.campaign.id}"][data-medal="won"]`).waitFor();
      await shot(A, `${c.campaign.id}-medalla`);
    }
  }
}

const browser = await chromium.launch();
try {
  const ctxA = await browser.newContext(phone);
  const ctxB = await browser.newContext(phone);
  const ctxTv = await browser.newContext({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1, locale: 'es-ES' });
  await ctxTv.addInitScript(() => localStorage.setItem('mc:tv:paged', '0')); // Hace de tele: el tablón en una sola página (en un ordenador saldría por páginas).
  const A = await ctxA.newPage();
  const B = await ctxB.newPage();
  const TV = await ctxTv.newPage();
  // Un giro (fase 49) sale a pantalla completa: se cierra con un toque, como haría cualquiera.
  await A.addLocatorHandler(A.locator('.gx-phone'), (el) => el.click());
  await B.addLocatorHandler(B.locator('.gx-phone'), (el) => el.click());
  for (const p of [A, B]) p.on('dialog', (d) => d.accept());
  for (const p of [A, B, TV]) await p.addInitScript(fakeSpeech, FAKE_VOICES);
  const errors = [];
  for (const p of [A, B, TV]) p.on('pageerror', (e) => errors.push(e.message));

  // CASES=ultimo-brindis,… (o CASES=all): solo juega esos casos escritos a mano, con dos móviles sin cuenta.
  const ONLY = process.env.CASES;
  if (ONLY) {
    const { BUILTIN_REFS } = await vite.ssrLoadModule('/src/game/catalog.ts');
    const ids = ONLY === 'all' ? BUILTIN_REFS.map((r) => r.id).filter((id) => id !== 'ascensor-7' || LANG !== 'es') : ONLY.split(',');
    for (const [p, name, id] of [
      [A, 'Ana', 'cases-aaaa'],
      [B, 'Bea', 'cases-bbbb'],
    ])
      await p.addInitScript(
        ([name, id, lang]) => {
          localStorage.setItem('murdercase:session', '{"guest":true}');
          if (!localStorage.getItem('murdercase:v1'))
            localStorage.setItem('murdercase:v1', JSON.stringify({ profile: { guide: 'off', playerId: `${id}-${Date.now()}`, name, lang, vibrate: false, sound: false }, badges: [], assigned: [] }));
        },
        [name, id, LANG],
      );
    if (CARDS) for (const p of [A, B]) await p.addInitScript(fakeCamera);
    const seasonChecked = new Set();
    for (const id of ids) {
      const c = buildCase({ id }, LANG);
      assert(c, `caso desconocido: ${id}`);
      assert(!c.onlyLang, `«${id}» no está traducido a ${LANG}`);
      console.log(`«${c.title}» · ${c.tasks.length} tareas · tipos: ${[...new Set(c.tasks.map((t) => t.kind))].join(', ')}`);
      // Campañas de temporada: fuera de sus fechas el capítulo sale cerrado; luego se juega «en temporada»
      // (la fecha se fija con localStorage «mc:today», que la app solo lee en desarrollo).
      const season = c.campaign ? campaignOf(id)?.season : undefined;
      if (season && !BASE_IS_REMOTE) {
        const ymd = (dt) => `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
        const start = new Date(2026, season.from[0] - 1, season.from[1]);
        if (!A.url().startsWith(BASE)) await A.goto(BASE);
        if (!seasonChecked.has(c.campaign.id)) {
          await A.evaluate((d) => localStorage.setItem('mc:today', d), ymd(new Date(start.getTime() - 86_400_000)));
          await A.goto(`${BASE}/?open=${id}`);
          await A.locator('.case-sheet [data-season-closed]').waitFor();
          assert(!(await A.getByRole('button', { name: new RegExp(esc(S.cases.openRoom)) }).count()), `${id}: se puede abrir fuera de temporada`);
          seasonChecked.add(c.campaign.id);
        }
        await A.evaluate((d) => localStorage.setItem('mc:today', d), ymd(new Date(start.getTime() + 5 * 86_400_000)));
      }
      const next = c.campaign ? nextChapter(id) : null;
      if (next) {
        // El capítulo siguiente sigue cerrado hasta resolver este.
        await A.goto(`${BASE}/?open=${next}`);
        await A.locator('.case-sheet [data-locked]').waitFor();
      }
      await A.goto(`${BASE}/?open=${id}`);
      await playFromSheet(A, B, c, id);
    }
  }

  if (!ONLY) {
  // ================= 1. Tutorial =================
  const tutorial = buildCase({ id: 'ascensor-7' }, 'es');
  await A.goto(BASE);
  // Acceso: A crea una cuenta (su progreso se guardará en el servidor); B jugará sin cuenta
  const user = `Ana ${Date.now().toString(36)}`;
  await A.locator('.auth-card').waitFor();
  await shot(A, 'registro');
  await A.locator('input[name="username"]').fill(user);
  await A.locator('input[name="password"]').fill('secreto-1');
  await A.locator('input[name="password2"]').fill('secreto-2');
  await A.locator('[data-act="auth-submit"]').click();
  await A.locator('.auth-error').waitFor();
  await A.locator('input[name="password2"]').fill('secreto-1');
  await A.locator('[data-act="auth-submit"]').click();
  await A.locator('.folder').first().waitFor();
  await shot(A, 'inicio');
  // Casos y campañas, en pestañas distintas: el primer caso se ve sin deslizar y las campañas tienen la suya.
  assert(!(await A.locator('.campaign').count()), 'las campañas no van en «Casos»');
  const firstTop = await A.locator('.folder').first().evaluate((el) => el.getBoundingClientRect().top);
  assert(firstTop < A.viewportSize().height - 120, `el primer caso se ve sin deslizar (${Math.round(firstTop)} px)`);
  await A.locator('.tabbar [data-tab="campaigns"]').click();
  await A.locator('[data-campaign="relojero"] [data-act="campaign-next"][data-case="relojero-1"]').waitFor();
  assert((await A.locator('.campaign').count()) === CAMPAIGNS.length, 'todas las campañas en su pestaña');
  assert(await A.locator('[data-campaign="relojero"] .track-node[data-node="2"]').isDisabled(), 'el capítulo 2 empieza cerrado');
  await shot(A, 'campanas');
  await A.locator('.tabbar [data-tab="cases"]').click();
  await A.locator('.folder', { hasText: 'Ascensor 7' }).click();
  await A.locator('.case-sheet input').fill('Ana');
  await A.getByRole('button', { name: /Abrir sala/ }).click();
  await A.waitForURL(/\/room\/[A-Z]{4}$/);
  const code = A.url().split('/').pop();
  console.log('Tutorial, sala', code);

  await TV.goto(`${BASE}/tv/${code}`);
  liveTv = TV;
  await B.goto(`${BASE}/join/${code}`);
  await B.locator('[data-act="guest"]').click();
  await B.locator('.join-gate input').fill('Bea');
  await B.getByRole('button', { name: /Entrar en la sala/ }).click();
  await B.waitForURL(/\/room\//);
  await A.locator('.players li', { hasText: 'Bea' }).waitFor();
  await A.locator('.role-card', { hasText: 'Inspector/a jefe' }).click();
  await A.locator('.role-card.mine', { hasText: 'Inspector/a jefe' }).waitFor();
  await shot(A, 'sala-espera');
  await B.getByRole('button', { name: /Empezar la investigación/ }).click();
  await enterPlay(A);
  await enterPlay(B);
  // Voz: la tele lee el parte con la voz del narrador.
  await TV.waitForFunction((t) => window.__spoken.some((x) => x.text.includes(t)), tutorial.title);
  const narrator = pickVoice(FAKE_VOICES, 'es', { narrator: true, seed: 'narrador' });
  assert((await spoken(TV)).every((x) => x.voice === narrator.voice.name && x.rate === narrator.rate), 'el narrador tiene su voz');

  // Ayudas progresivas: B pide dos niveles en una tarea con ayudas (si no hay ninguna abierta, lee un documento antes).
  let hinted = false;
  const chipCount = await B.locator('.role-chips .chip').count();
  for (let attempt = 0; attempt < 4 && !hinted; attempt++) {
    let readOne = null;
    for (let r = 0; r < Math.max(1, chipCount) && !hinted; r++) {
      if (chipCount) await B.locator('.role-chips .chip').nth(r).click();
      for (const id of await B.locator('.task-card.open').evaluateAll((els) => els.map((e) => e.getAttribute('data-task')))) {
        const t = tutorial.tasks.find((x) => x.id === id);
        if (t?.kind === 'read' && !readOne) readOne = { r, id };
        if (!t?.hints?.length) continue;
        await B.locator(`.task-card[data-task="${id}"]`).click();
        await B.locator('[data-act="hint"]').click();
        await confirmOk(B);
        await B.locator('.hint-box p').first().waitFor();
        await B.locator('[data-act="hint"]').click();
        await confirmOk(B);
        await B.locator('.hint-box p').nth(1).waitFor();
        await shot(B, 'ayudas');
        await B.locator('.sheet .icon-btn').click();
        hinted = true;
        break;
      }
    }
    if (!hinted && readOne) {
      if (chipCount) await B.locator('.role-chips .chip').nth(readOne.r).click();
      await B.locator(`.task-card[data-task="${readOne.id}"]`).click();
      await B.locator('[data-act="read"]').click();
      await B.locator('.sheet .icon-btn').click();
      await B.waitForTimeout(300);
    }
  }
  assert(hinted, 'B ha pedido ayudas');

  // Cronología bloqueada antes de que el inspector reconstruya la noche.
  await B.getByRole('button', { name: /Tablón/ }).click();
  await B.locator('.board-seg button', { hasText: 'Cronología' }).click();
  assert(await B.locator('.notice', { hasText: 'reconstruir la noche' }).count(), 'cronología bloqueada');
  await B.getByRole('button', { name: /Tareas/ }).click();

  await solveAll(A, B, tutorial);
  console.log('Tutorial: todas las tareas resueltas');
  assert(uvSeen, 'el tutorial enseña la luz ultravioleta (luminol)');

  // Voz: la tele anuncia las pistas nuevas; en los interrogatorios y careos, cada sospechoso habla con su voz.
  const tvSaid = (await spoken(TV)).map((x) => x.text);
  const clueLines = tvSaid.filter((x) => x.startsWith('Nueva pista:'));
  assert(clueLines.length >= 3, `la tele anuncia las pistas nuevas (${clueLines.length})`);
  // Con la tele abierta, interrogatorios y careos se ven (y se oyen) en la tele: el móvil hace de mando (Tele 2).
  const phoneSaid = [...(await spoken(A)), ...(await spoken(B))];
  const tvSuspect = await spoken(TV);
  let onTv = 0;
  for (const t of tutorial.tasks.filter((x) => x.kind === 'interview' || x.kind === 'confront')) {
    const who = tutorial.suspects.find((x) => x.id === t.suspectId);
    const v = pickVoice(FAKE_VOICES, 'es', { gender: who.gender, seed: who.name });
    const lines = t.kind === 'interview' ? t.questions.map((q) => q.reply) : [t.statement, t.reply];
    const said = (x) => lines.some((l) => splitForSpeech(l)[0] === x.text);
    const tvHeard = tvSuspect.filter(said);
    const heard = [...phoneSaid.filter(said), ...tvHeard];
    onTv += tvHeard.length;
    assert(heard.length > 0, `${who.name} habla en «${t.title}»`);
    // Su voz y su tono; los nervios del interrogatorio solo lo suben (como mucho 0,12: lib/voiceFx).
    assert(heard.every((x) => x.voice === v.voice.name && x.pitch >= v.pitch && x.pitch <= v.pitch + 0.12 + 1e-9), `${who.name} tiene su propia voz`);
    if (t.kind === 'interview') assert(tvHeard.length > 0, `con tele, «${t.title}» se oye en la tele`);
  }
  console.log(`Voz: parte, ${clueLines.length} pistas en la tele, ${onTv} frases de sospechosos en la tele y ${phoneSaid.length} en los móviles`);

  liveTv = null;
  await A.getByRole('button', { name: /Tablón/ }).click();
  await A.locator('.board-seg button', { hasText: 'Cronología' }).click();
  await A.locator('.timeline li.tod').waitFor();
  await shot(A, 'cronologia');
  await shot(TV, 'tv-juego');

  await accuse(A, tutorial);
  await A.locator('.result').waitFor();
  await B.locator('.result').waitFor({ timeout: 8000 });
  await A.locator('.score').scrollIntoViewIfNeeded();
  await shot(A, 'puntuacion');
  // Tele 3: la tele hace la reconstrucción final (y luego las puntuaciones en su escenario).
  await TV.locator('.tv-recon, .tv-scores').first().waitFor({ timeout: 8000 });
  // Voz: la tele lee el desenlace; en el móvil, el botón «Escuchar» lo lee bajo demanda.
  await TV.waitForFunction((t) => window.__spoken.some((x) => x.text.includes(t)), STRINGS.es.result.solved);
  const before = (await spoken(A)).length;
  await A.locator('.story [data-act="listen"]').click();
  await A.waitForFunction((n) => window.__spoken.length > n, before);
  assert((await spoken(A)).slice(before).some((x) => x.text.includes(STRINGS.es.result.solved)), 'Escuchar lee el desenlace');

  const localA = await A.evaluate(() => JSON.parse(localStorage.getItem('murdercase:v1')));
  const localB = await B.evaluate(() => JSON.parse(localStorage.getItem('murdercase:v1')));
  assert(localA.badges.length === 1 && localB.badges.length === 1, 'una chapa por móvil');
  assert(typeof localA.badges[0].score === 'number' && localA.badges[0].score > 0, 'la chapa guarda la puntuación');
  assert(!localA.assigned.length && !localB.assigned.length, 'resolver ya no crea casos nuevos solos');
  console.log('Puntuación', localA.badges[0].score);

  // ================= 2. Caso pedido al generador =================
  // Desde el resultado, «Generar otro caso» abre el generador con el nivel del caso resuelto.
  await A.locator('[data-act="gen-another"]').click();
  await A.locator('.gen-sheet').waitFor();
  assert((await A.locator('.gen-level[data-level="1"]').getAttribute('aria-checked')) === 'true', 'empieza en el nivel del caso resuelto');
  await A.locator('.gen-level[data-level="2"]').click();
  assert((await A.locator('.gen-len').evaluateAll((els) => els.map((e) => e.getAttribute('data-len')))).join() === '30,40,45', 'duraciones de Detective');
  await A.locator('.gen-len[data-len="40"]').click();
  await shot(A, 'generador');
  await A.locator('[data-act="generate"]').click();
  await A.locator('.case-sheet').waitFor();
  const made = await A.evaluate(() => JSON.parse(localStorage.getItem('murdercase:v1')));
  assert(made.assigned.length === 1 && made.assigned[0].from.id === 'generator', 'el generador guarda el caso');
  const nextRef = made.assigned[0].ref;
  assert(nextRef.gen.difficulty === 2 && nextRef.gen.minutes === 40, `nivel y duración elegidos: ${JSON.stringify(nextRef.gen)}`);
  console.log('Generado', nextRef.id, JSON.stringify(nextRef.gen));
  const gen = buildCase(nextRef, 'es');
  console.log(`Generado: «${gen.title}» · ${gen.tasks.length} tareas · tipos: ${[...new Set(gen.tasks.map((t) => t.kind))].join(', ')}`);
  await playFromSheet(A, B, gen, 'generado');

  const after = await A.evaluate(() => JSON.parse(localStorage.getItem('murdercase:v1')));
  assert(after.badges.length === 2, 'dos chapas');
  assert(after.assigned.length === 1, 'resolverlo no crea otro');

  // Archivo: los dos casos resueltos salen de la lista y van al cajón de abajo; se pueden volver a jugar.
  await A.goto(BASE);
  await A.locator('.archive[data-archive="2"]').waitFor();
  assert(!(await A.locator('.folders .folder', { hasText: 'Ascensor 7' }).count()), 'el tutorial resuelto ya no está en la lista');
  await A.locator('.archive > summary').click();
  await A.locator('.archive-row[data-case="ascensor-7"]').scrollIntoViewIfNeeded();
  await shot(A, 'archivo');
  await A.locator('.archive-row[data-case="ascensor-7"]').click();
  await A.locator('.case-sheet').waitFor();
  await A.keyboard.press('Escape');

  // El botón del generador en la lista: un caso corto de Leyenda, en un escenario que no esté ya pendiente; y descartarlo.
  await A.locator('[data-act="generator"]').click();
  await A.locator('.gen-level[data-level="4"]').click();
  await A.locator('.gen-len[data-len="80"]').click();
  await A.locator('[data-act="generate"]').click();
  await A.locator('.case-sheet').waitFor();
  const third = (await A.evaluate(() => JSON.parse(localStorage.getItem('murdercase:v1')))).assigned[0].ref;
  assert(third.gen.difficulty === 4 && third.gen.minutes === 80, 'Leyenda corto');
  await A.locator('[data-act="discard"]').click();
  await A.locator('[data-act="confirm-ok"]').click();
  await A.locator('.case-sheet').waitFor({ state: 'detached' });
  // De la papelera se recupera, y se vuelve a eliminar desde la propia lista (sin abrir la ficha).
  await A.locator('details.trash > summary').click();
  await A.locator(`[data-restore="${third.id}"]`).click();
  await A.locator(`.folders .folder[data-case="${third.id}"]`).waitFor();
  await A.locator(`[data-del="${third.id}"]`).click();
  await A.locator('[data-act="confirm-ok"]').click();
  await A.locator(`[data-trashed="${third.id}"]`).waitFor({ state: 'attached' });
  assert(!(await A.locator(`.folders .folder[data-case="${third.id}"]`).count()), 'el caso descartado sale de la lista');
  const hidden = (await A.evaluate(() => JSON.parse(localStorage.getItem('murdercase:v1')))).assigned.find((x) => x.ref.id === third.id);
  assert(typeof hidden.hidden === 'number', 'queda marcado como descartado (no vuelve al sincronizar)');

  // ================= 3. Caso Leyenda (con todos los minijuegos) =================
  const legParams = { ...similarParams({ difficulty: 4, minutes: 90 }, 'e2e-leyenda-2'), minutes: 90 };
  const legRef = { id: `gen-${legParams.seed.toString(36)}`, gen: legParams };
  const legend = buildCase(legRef, 'es');
  console.log(`Leyenda: «${legend.title}» · ${legend.tasks.length} tareas · tipos: ${[...new Set(legend.tasks.map((t) => t.kind))].join(', ')}`);
  await A.evaluate((ref) => {
    const k = 'murdercase:v1';
    const d = JSON.parse(localStorage.getItem(k));
    d.assigned.unshift({ ref, from: ref, createdAt: Date.now() });
    localStorage.setItem(k, JSON.stringify(d));
  }, legRef);
  await A.goto(`${BASE}/?open=${legRef.id}`);
  await playFromSheet(A, B, legend, 'leyenda');

  await A.getByRole('button', { name: /Ver mis logros/ }).click();
  await A.locator('.badge-btn').nth(2).waitFor();
  await shot(A, 'logros');

  // ================= 4. La cuenta guarda el progreso =================
  const badgesA = await A.evaluate(() => JSON.parse(localStorage.getItem('murdercase:v1')).badges.length);
  await A.waitForTimeout(1500); // deja terminar la sincronización
  const ctxC = await browser.newContext(phone);
  const C = await ctxC.newPage();
  // Un giro (fase 49) sale a pantalla completa: se cierra con un toque, como haría cualquiera.
  await C.addLocatorHandler(C.locator('.gx-phone'), (el) => el.click());
  await C.addInitScript(fakeSpeech, FAKE_VOICES);
  C.on('pageerror', (e) => errors.push(e.message));
  await C.goto(BASE);
  await C.locator('[data-act="mode-login"]').click();
  await C.locator('input[name="username"]').fill(user.toUpperCase());
  await C.locator('input[name="password"]').fill('clave-mala');
  await C.locator('[data-act="auth-submit"]').click();
  await C.locator('.auth-error').waitFor();
  await C.locator('input[name="password"]').fill('secreto-1');
  await C.locator('[data-act="auth-submit"]').click();
  await C.locator('.folder').first().waitFor();
  await C.goto(`${BASE}/?tab=achievements`);
  await C.locator('.badge-btn').nth(badgesA - 1).waitFor();
  const badgesC = await C.locator('.badge-btn').count();
  assert(badgesC === badgesA, `chapas en el móvil nuevo: ${badgesC}, esperadas ${badgesA}`);
  await C.reload();
  await C.locator('.badge-btn').first().waitFor();
  await C.goto(`${BASE}/?tab=settings`);
  await C.locator('[data-act="account-name"]').waitFor();
  // Ajustes de voz: probarla, y el narrador del móvil (para jugar sin tele).
  await C.locator('[data-act="test-voice"]').click();
  await C.waitForFunction((t) => window.__spoken.some((x) => x.text === t), STRINGS.es.settings.voiceSample);
  await C.locator('[data-act="narrator-on"]').click();
  assert(await C.evaluate(() => JSON.parse(localStorage.getItem('mc:audio')).narrator === true), 'narrador activado');
  await shot(C, 'cuenta');
  await C.locator('[data-act="logout"]').click();
  await confirmOk(C);
  await C.locator('.auth-card').waitFor();
  const wiped = await C.evaluate(() => JSON.parse(localStorage.getItem('murdercase:v1')).badges.length);
  assert(wiped === 0, 'al cerrar sesión el móvil olvida el progreso');
  console.log(`Cuenta: ${badgesA} chapas recuperadas en otro móvil; la sesión sobrevive a recargar.`);

  }

  assert(errors.length === 0, `errores de página: ${errors.join(' | ')}`);
  console.log(ONLY ? `OK: ${ONLY === 'all' ? 'todos los casos escritos a mano' : ONLY} resueltos de principio a fin.` : 'OK: tres partidas completas.');
} finally {
  await browser.close();
  await vite.close();
}
