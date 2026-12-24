// Prueba de los documentos (fase 21) en casos generados v7: el archivista compara la firma de la autorización con
// las auténticas del archivo (transparencia y lupa), averigua de dónde salió (los puntos amarillos de la impresora o
// los tipos de la máquina de escribir) y, en Leyenda, encuentra con luz UV y rasante la hora retocada del registro.
// Inspector: la transparencia se centra sola y la app suma las columnas; Leyenda: todo a mano.
// Uso: `npm run dev` y luego `npm run e2e:documents` (SHOTS=1 para fotos, también a lo ancho).
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
import { createServer } from 'vite';
import { solvePrintDots, solveSignature, solveTypewriter, solveUv } from './docSolver.mjs';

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
const DOC = await vite.ssrLoadModule('/src/game/documents.ts');

/** El primer caso de esa dificultad cuyo documento salió de `from` ('printdots' o 'typewriter'). */
function findCase(difficulty, from, start) {
  for (let seed = start; seed < start + 400; seed++) {
    const gen = { seed, difficulty, minutes: difficulty === 3 ? 60 : 90, v: 7 };
    const ref = { id: `gen-${seed.toString(36)}`, gen };
    const c = buildCase(ref, 'es');
    if (c.tasks.some((t) => t.kind === from)) return { ref, c, seed };
  }
  throw new Error(`sin caso ${difficulty}/${from}`);
}

const browser = await chromium.launch();
try {
  for (const [difficulty, from, start, viewport] of [
    [3, 'printdots', 100, { width: 390, height: 844 }],
    [3, 'typewriter', 200, { width: 390, height: 844 }],
    [4, 'printdots', 300, { width: 390, height: 844 }],
    [4, 'typewriter', 400, { width: 1280, height: 800 }],
  ]) {
    const { ref, c, seed } = findCase(difficulty, from, start);
    const sig = c.tasks.find((t) => t.id === 'g-sig');
    const src = c.tasks.find((t) => t.kind === from);
    const uv = c.tasks.find((t) => t.id === 'g-uv');
    assert(sig?.kind === 'signature' && src && (difficulty >= 4) === !!uv, `caso v7 de dificultad ${difficulty} con sus documentos`);
    const A = `doc-test-${seed}-${difficulty}-${viewport.width}`;
    const code = (await post({ playerId: A, action: { type: 'create', caseRef: ref, name: 'Ana' } })).state.code;
    await post({ code, playerId: `${A}-b`, action: { type: 'join', name: 'Bea' } });
    for (const r of ['inspector', 'forensic', 'csi', 'interrogator', 'analyst', 'archivist']) await post({ code, playerId: A, action: { type: 'role', role: r, take: true } });
    await post({ code, playerId: A, action: { type: 'start' } });
    // La ficha de la víctima (lectura) abre la firma.
    await post({ code, playerId: A, action: { type: 'solve', taskId: 'g-vfile' } });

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
    await page.locator('.role-chips .chip', { hasText: 'Archivista' }).click();
    const tag = `${difficulty}-${from}-${viewport.width}`;
    const open = async (t) => {
      await page.locator(`.task-card.open[data-task="${t.id}"]`).click();
      await page.locator('.sheet').waitFor();
    };
    const close = () => page.locator('.sheet .icon-btn').click();
    const state = async () => (await (await fetch(`${BASE}/api/game?code=${code}`)).json()).state;
    const revealed = async (t) => {
      await page.locator('.sheet .revealed').first().waitFor({ timeout: 5000 });
      const txt = (await page.locator('.sheet .revealed').allTextContents()).join(' ');
      assert(t.reveals.every((id) => txt.includes(c.clues[id].text)), `${t.id}: salen sus pistas`);
    };

    await open(sig);
    const s1 = await solveSignature(page, sig, DOC, { label: `doc-firma-${tag}`, shot, assert });
    await revealed(sig);
    await close();
    await open(src);
    const s2 = from === 'printdots' ? await solvePrintDots(page, src, DOC, { label: `doc-puntos-${tag}`, shot, assert }) : await solveTypewriter(page, src, DOC, { label: `doc-maquina-${tag}`, shot, assert });
    await revealed(src);
    await close();
    let s3 = null;
    if (uv) {
      await open(uv);
      s3 = await solveUv(page, uv, DOC, { label: `doc-uv-${tag}`, shot, assert });
      await revealed(uv);
      await close();
    }

    const st = await state();
    for (const t of [sig, src, uv].filter(Boolean)) {
      assert(st.solved[t.id], `${t.id} resuelta`);
      assert(!st.errs?.[t.id], `${t.id} sin fallos en la respuesta`);
    }
    assert(errors.length === 0, `errores: ${errors.join(' | ')}`);
    console.log(
      `OK: dificultad ${difficulty} (${viewport.width} px, caso ${seed}) · firma calcada de 1 de ${s1.exemplars}${s1.manual ? ' (transparencia a mano)' : ''} · ` +
        (from === 'printdots' ? `impresora ${s2.serial}${s2.manual ? ' (sumas a mano)' : ''}` : `máquina por ${s2.odd} letras raras de ${s2.machines} máquinas`) +
        (s3 ? ` · registro: ${s3.from} → ${s3.now}` : ''),
    );
    await ctx.close();
  }
} finally {
  await browser.close();
  await vite.close();
}
