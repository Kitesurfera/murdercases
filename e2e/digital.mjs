// Prueba de la informática forense (fase 20) en casos generados v5: el analista abre el móvil por las manchas del
// patrón, recupera los mensajes borrados del diario de la base de datos y mira los metadatos de las fotos del grupo.
// Inspector: patrón corto y la app pone el huso; Leyenda: manchas tenues, más señuelos, el huso a mano y una foto con
// la fecha cambiada (hay que leer el GPS y la miniatura).
// Uso: `npm run dev` y luego `npm run e2e:digital` (SHOTS=1 para fotos, también a lo ancho).
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
import { createServer } from 'vite';
import { solveExif, solvePattern, solveRecover } from './digitalSolver.mjs';

const { chromium } = createRequire(import.meta.url)('playwright');
const BASE = process.env.BASE_URL ?? 'http://127.0.0.1:5173';
const SHOTS = new URL('./shots/', import.meta.url).pathname;
mkdirSync(SHOTS, { recursive: true });

const post = async (body) =>
  (await fetch(`${BASE}/api/game`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })).json();
function assert(c, m) {
  if (!c) throw new Error(`ASSERT: ${m}`);
}

const vite = await createServer({ server: { middlewareMode: true, hmr: false }, appType: 'custom', logLevel: 'silent' });
const { buildCase } = await vite.ssrLoadModule('/src/game/catalog.ts');
const DIG = await vite.ssrLoadModule('/src/game/digital.ts');
const { clockText } = await vite.ssrLoadModule('/src/game/forensicText.ts');

const browser = await chromium.launch();
try {
  for (const [difficulty, seed, viewport] of [
    [3, 4242, { width: 390, height: 844 }],
    [4, 1929, { width: 390, height: 844 }],
    [4, 77, { width: 1280, height: 800 }],
  ]) {
    const gen = { seed, difficulty, minutes: difficulty === 3 ? 60 : 90, v: 5 };
    const ref = { id: `gen-${seed.toString(36)}`, gen };
    const c = buildCase(ref, 'es');
    const phone = c.tasks.find((t) => t.id === 'g-phone');
    const chat = c.tasks.find((t) => t.id === 'g-chat');
    const photo = c.tasks.find((t) => t.id === 'g-photo');
    assert(phone?.kind === 'pattern' && chat?.kind === 'recover' && photo?.kind === 'exif', `caso v5 de dificultad ${difficulty} con las tres tareas`);
    const A = `dig-test-${seed}-${difficulty}-${viewport.width}`;
    const code = (await post({ playerId: A, action: { type: 'create', caseRef: ref, name: 'Ana' } })).state.code;
    await post({ code, playerId: `${A}-b`, action: { type: 'join', name: 'Bea' } });
    for (const r of ['inspector', 'forensic', 'csi', 'interrogator', 'analyst', 'archivist']) await post({ code, playerId: A, action: { type: 'role', role: r, take: true } });
    await post({ code, playerId: A, action: { type: 'start' } });

    const ctx = await browser.newContext({ viewport, isMobile: viewport.width < 600, hasTouch: true, deviceScaleFactor: 1, locale: 'es-ES' });
    const page = await ctx.newPage();
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.addInitScript((id) => {
      localStorage.setItem('murdercase:session', '{"guest":true}');
      localStorage.setItem('murdercase:v1', JSON.stringify({ profile: { guide: 'off', playerId: id, name: 'Ana', lang: 'es', vibrate: false }, badges: [], assigned: [] }));
    }, A);
    const shot = process.env.SHOTS ? (p, name) => p.screenshot({ path: `${SHOTS}${name}.png` }) : async () => {};
    await page.goto(`${BASE}/room/${code}`);
    await page.locator('.play-head').waitFor();
    await page.locator('[data-act="briefing-ok"]').click({ timeout: 4000 }).catch(() => {});
    await page.locator('.role-chips .chip', { hasText: 'Analista' }).click();
    const tag = `${difficulty}-${viewport.width}`;
    const open = async (t) => {
      await page.locator(`.task-card.open[data-task="${t.id}"]`).click();
      await page.locator('.sheet').waitFor();
    };
    const close = () => page.locator('.sheet .icon-btn').click();
    const state = async () => (await (await fetch(`${BASE}/api/game?code=${code}`)).json()).state;

    // 1) Patrón
    await open(phone);
    const pat = await solvePattern(page, phone, DIG, { label: `dig-patron-${tag}`, shot, assert });
    await page.waitForFunction(async ([u, id]) => (await (await fetch(u)).json()).state.solved[id], [`${BASE}/api/game?code=${code}`, phone.id]).catch(() => {});
    assert((await state()).solved[phone.id], 'el móvil queda abierto');
    await close();

    // 2) Mensajes borrados
    await open(chat);
    const rec = await solveRecover(page, chat, DIG, { label: `dig-borrados-${tag}`, shot, assert, clockText: (m) => clockText('es', m) });
    await page.locator('.sheet .revealed').first().waitFor({ timeout: 5000 });
    const revealedChat = await page.locator('.sheet .revealed').allTextContents();
    assert(chat.reveals.every((id) => revealedChat.join(' ').includes(c.clues[id].text)), 'las pistas de los móviles salen al recuperar');
    await close();

    // 3) Fotos
    await open(photo);
    const ex = await solveExif(page, photo, DIG, { label: `dig-fotos-${tag}`, shot, assert });
    await page.locator('.sheet .revealed').first().waitFor({ timeout: 5000 });
    const culprit = c.suspects.find((x) => x.id === c.solution.suspectId);
    const revealed = (await page.locator('.sheet .revealed').allTextContents()).join(' ');
    assert(revealed.includes(c.clues[`c-photo-${culprit.id}`].text), 'la pista dice que la foto del culpable es de antes');
    await close();

    const st = await state();
    for (const t of [phone, chat, photo]) {
      assert(st.solved[t.id], `${t.id} resuelta`);
      assert(!st.errs?.[t.id], `${t.id} sin fallos en la respuesta`);
    }
    assert(errors.length === 0, `errores: ${errors.join(' | ')}`);
    console.log(
      `OK: dificultad ${difficulty} (${viewport.width} px, caso ${seed}) · patrón de ${pat.length} puntos con ${pat.decoys} señuelo(s) a ${pat.light}° · ` +
        `${rec.gaps} hueco(s), ${rec.deleted}/${rec.carved} registros, huso ${rec.calc} → ${rec.utc} UTC = ${rec.local} · ` +
        `${ex.photos} fotos, la de ${ex.fake} es de antes${ex.tampered ? ' (fecha cambiada: GPS y miniatura)' : ''}`,
    );
    await ctx.close();
  }
} finally {
  await browser.close();
  await vite.close();
}
