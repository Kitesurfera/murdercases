// Los nombres de las fichas de la tele, enteros: los casos con más sospechosos y nombres más largos (escritos y uno
// generado), con pocas pistas, a media partida y al final con la cronología, con la tele apaisada y de pie.
// Uso: arranca `npm run dev` y luego `npm run e2e:names` (SHOTS=1 guarda capturas en e2e/shots/names/).
import { mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { createServer } from 'vite';

const { chromium } = createRequire(import.meta.url)('playwright');
const BASE = process.env.BASE_URL ?? 'http://127.0.0.1:5173';
const SHOTS = process.env.SHOTS ? 'e2e/shots/names/' : null;
if (SHOTS) mkdirSync(SHOTS, { recursive: true });
const post = async (body) => {
  const r = await (await fetch(`${BASE}/api/game`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })).json();
  if (r.error) throw new Error(`${body.action.type}: ${r.error}`);
  return r;
};
const vite = await createServer({ server: { middlewareMode: true, hmr: false }, appType: 'custom', logLevel: 'silent' });
const { buildCase, BUILTIN_REFS } = await vite.ssrLoadModule('/src/game/catalog.ts');
const { boardClues, taskStatus } = await vite.ssrLoadModule('/src/game/engine.ts');
const { splitName } = await vite.ssrLoadModule('/src/lib/tvLayout.ts');
const { GEN_VERSION } = await vite.ssrLoadModule('/src/game/gen/data.ts');
const longest = (c) => Math.max(...[c.victim, ...c.suspects].map((x) => splitName(x.name)[0].length));
const worst = (refs, k) => {
  const by = {};
  for (const ref of refs) {
    const c = buildCase(ref, 'es');
    (by[c.suspects.length] ??= []).push({ ref, c });
  }
  return Object.values(by).flatMap((v) => v.sort((a, b) => longest(b.c) - longest(a.c)).slice(0, k));
};
// De cada número de sospechosos, los de nombre más largo; de los generados, el de más gente.
const gen = worst(Array.from({ length: 120 }, (_, i) => 991 * i + 3).map((seed, i) => ({ id: `gen-${seed.toString(36)}`, gen: { seed, difficulty: (i % 4) + 1, minutes: [15, 40, 60, 90][i % 4], v: GEN_VERSION } })), 1);
const jobs = [...worst(BUILTIN_REFS, 2), ...gen.slice(-1)];
await vite.close();
const answerOf = (t) => (t.kind === 'search' ? t.scene.items.map((i) => i.id) : t.kind === 'read' ? undefined : t.answer);

const browser = await chromium.launch();
const cut = [];
let boards = 0;
async function one({ ref, c }) {
  const A = `nom-${Math.random().toString(36).slice(2)}`;
  const code = (await post({ playerId: A, action: { type: 'create', caseRef: ref, name: 'Ana' } })).state.code;
  for (const i of [1, 2]) await post({ code, playerId: `${A}-${i}`, action: { type: 'join', name: `Bea ${i}` } });
  for (const role of ['inspector', 'forensic', 'csi', 'analyst', 'archivist', 'interrogator']) await post({ code, playerId: A, action: { type: 'role', role, take: true } });
  let s = (await post({ code, playerId: A, action: { type: 'start' } })).state;
  const ctx = await browser.newContext({ viewport: { width: 1920, height: 1080 }, serviceWorkers: 'block' });
  await ctx.addInitScript(() => {
    localStorage.setItem('mc:tv:paged', '0');
    localStorage.setItem('murdercase:v1', JSON.stringify({ profile: { guide: 'off', playerId: 'tele', name: 'Tele', lang: 'es', vibrate: false, sound: false }, badges: [], assigned: [] }));
  });
  const tv = await ctx.newPage();
  for (const [stage, want] of [['pocas', 4], ['media', 11], ['final', 99]]) {
    for (let guard = 0; guard < 90 && boardClues(c, s).length < want; guard++) {
      const t = c.tasks.find((x) => taskStatus(c, s, x) === 'open');
      if (!t) break;
      s = (await post({ code, playerId: A, action: { type: 'solve', taskId: t.id, answer: answerOf(t) } })).state;
    }
    for (const [way, width, height] of [['apaisada', 1920, 1080], ['de pie', 1080, 1920]]) {
      await tv.setViewportSize({ width, height });
      await tv.goto(`${BASE}/tv/${code}`);
      await tv.waitForSelector('.tv-suspect .fn', { timeout: 20_000 });
      await tv.waitForTimeout(1200);
      const bad = await tv.evaluate(() => [...document.querySelectorAll('.tv-suspect .fn, .tv-suspect .ln')].filter((e) => e.offsetParent && e.scrollWidth > e.clientWidth + 1).map((e) => e.textContent));
      boards++;
      if (bad.length) cut.push(`${c.id} (${c.suspects.length} sospechosos, ${stage}, ${way}): ${bad.join(', ')}`);
      if (SHOTS) await tv.screenshot({ path: `${SHOTS}${c.id}-${stage}-${way.replace(' ', '-')}.png` });
    }
  }
  await ctx.close();
}
try {
  const all = jobs.map((j) => `${j.c.id} (${j.c.suspects.length})`);
  const run = async () => {
    for (let j; (j = jobs.shift()); ) await one(j);
  };
  await Promise.all([run(), run(), run()]);
  if (cut.length) throw new Error(`ASSERT: nombres cortados en la tele:\n  ${cut.join('\n  ')}`);
  console.log(`OK: nombres enteros en las fichas de la tele — ${boards} tableros: ${all.join(', ')}`);
} finally {
  await browser.close();
}
process.exit(0);
