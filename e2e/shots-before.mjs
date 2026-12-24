// Capturas del «antes» del frente C: las seis hojas de técnica nuevas (insectos, toxicología,
// calzado, antenas, zumbido/ENF, retrato robot), tal cual las ve el jugador, a tamaño iPhone 15.
// Uso: arranca `npm run dev` y luego `node e2e/shots-before.mjs`. Deja los PNG en e2e/shots/before/.
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
import { createServer } from 'vite';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const BASE = process.env.BASE_URL ?? 'http://127.0.0.1:5173';
const OUT = new URL('./shots/before/', import.meta.url).pathname;
mkdirSync(OUT, { recursive: true });
const LANG = 'es';

const vite = await createServer({ server: { middlewareMode: true, hmr: false }, appType: 'custom', logLevel: 'silent' });
const { buildCase } = await vite.ssrLoadModule('/src/game/catalog.ts');
const { taskStatus } = await vite.ssrLoadModule('/src/game/engine.ts');
const { usesInsects, usesTox, usesShoe, usesAntenna, usesEnf, usesComposite } = await vite.ssrLoadModule('/src/game/gen/skeleton.ts');

const post = async (body) =>
  (await fetch(`${BASE}/api/game`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })).json();
const ROLES = ['inspector', 'forensic', 'csi', 'interrogator', 'analyst', 'archivist'];
const ME = 'shots-player-a';

async function room(caseRef) {
  const c = await post({ playerId: ME, action: { type: 'create', caseRef, name: 'Ana' } });
  const code = c.state.code;
  await post({ code, playerId: 'shots-player-b', action: { type: 'join', name: 'Bea' } });
  for (const r of ROLES) await post({ code, playerId: ME, action: { type: 'role', role: r, take: true } });
  await post({ code, playerId: ME, action: { type: 'start' } });
  return code;
}

// Busca una semilla Leyenda v8 que use cada técnica y tenga su tarea, luego construye la sala y resuelve los prerequisitos.
const TECHS = [
  { name: 'insectos', kind: 'insects', uses: usesInsects, seed: 4100 },
  { name: 'toxicologia', kind: 'tox', uses: usesTox, seed: 4100 },
  { name: 'calzado', kind: 'shoe', uses: usesShoe, seed: 4100 },
  { name: 'antenas', kind: 'antenna', uses: usesAntenna, seed: 4100 },
  { name: 'zumbido', kind: 'enf', uses: usesEnf, seed: 4100 },
  { name: 'retrato', kind: 'composite', uses: usesComposite, seed: 4300 },
];

const browser = await chromium.launch();
const ctx = await browser.newContext({
  viewport: { width: 393, height: 852 },
  isMobile: true,
  hasTouch: true,
  deviceScaleFactor: 2,
  locale: 'es-ES',
  permissions: ['camera', 'accelerometer', 'gyroscope'],
});
await ctx.addInitScript(() => {
  localStorage.setItem('murdercase:session', '{"guest":true}');
  if (!localStorage.getItem('murdercase:v1'))
    localStorage.setItem('murdercase:v1', JSON.stringify({ profile: { guide: 'off', playerId: 'shots-player-a', name: 'Ana', lang: 'es', vibrate: true }, badges: [], assigned: [], records: [] }));
});
const page = await ctx.newPage();

for (const t of TECHS) {
  let seed = t.seed;
  while (!(t.uses({ seed, difficulty: 4, minutes: 90, v: 8 }) && buildCase({ id: `gen-${seed.toString(36)}`, gen: { seed, difficulty: 4, minutes: 90, v: 8 } }, LANG).tasks.some((x) => x.kind === t.kind))) seed++;
  const ref = { id: `gen-${seed.toString(36)}`, gen: { seed, difficulty: 4, minutes: 90, v: 8 } };
  const k = buildCase(ref, LANG);
  const task = k.tasks.find((x) => x.kind === t.kind);
  const code = await room(ref);
  for (const id of task.requires ?? []) {
    const rq = k.tasks.find((x) => x.id === id);
    await post({ code, playerId: ME, action: { type: 'solve', taskId: id, answer: rq.kind === 'read' ? undefined : rq.answer } });
  }
  await page.goto(`${BASE}/room/${code}`);
  await page.locator('.play-head').waitFor();
  await page.locator('[data-act="briefing-ok"]').click({ timeout: 4000 }).catch(() => {});
  await page.locator('.role-chips .chip').nth(ROLES.indexOf(task.role)).click();
  await page.locator(`.task-card.open[data-task="${task.id}"]`).click();
  await page.locator('.sheet').waitFor();
  await page.waitForTimeout(600);
  await page.screenshot({ path: `${OUT}${t.name}.png` });
  console.log(`✓ ${t.name}  (seed gen-${seed.toString(36)}, tarea ${task.id})`);
  await page.locator('.sheet .icon-btn').first().click().catch(() => {});
}

await ctx.close();
await browser.close();
await vite.close();
console.log('listo →', OUT);
