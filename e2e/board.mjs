// Tablón del móvil (fase 83): titulares, texto plegado, relacionar con un sospechoso y el filtro por caras.
// Uso: BASE_URL=http://localhost:5173 npm run e2e:board
import { createServer } from 'vite';
import { chromium } from './browser.mjs';

const BASE = process.env.BASE_URL ?? 'http://localhost:5173';
const CASE = 'jaque-mate';
const assert = (c, m) => {
  if (!c) throw new Error(`ASSERT: ${m}`);
};
const post = async (b) => (await fetch(`${BASE}/api/game`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(b) })).json();
const vite = await createServer({ server: { middlewareMode: true, hmr: false }, appType: 'custom', logLevel: 'silent' });
const { buildCase } = await vite.ssrLoadModule('/src/game/catalog.ts');
const { boardClues, taskStatus } = await vite.ssrLoadModule('/src/game/engine.ts');
const { clueHeadline } = await vite.ssrLoadModule('/src/game/headline.ts');
const c = buildCase({ id: CASE }, 'es');
await vite.close();

const [A, B] = ['board-player-a', 'board-player-b'];
let s = (await post({ playerId: A, action: { type: 'create', caseRef: { id: CASE }, name: 'Ana' } })).state;
const { code } = s;
const act = async (id, action) => (s = (await post({ code, playerId: id, action })).state);
await act(B, { type: 'join', name: 'Bea' });
await act(A, { type: 'start' });
for (let i = 0; i < 12; i++) {
  const t = c.tasks.find((x) => taskStatus(c, s, x) === 'open');
  await act(s.players.find((q) => q.roles.includes(t.role)).id, { type: 'solve', taskId: t.id, answer: t.kind === 'search' ? t.scene.items.map((x) => x.id) : t.kind === 'read' ? undefined : t.answer });
}
const clues = boardClues(c, s).map((x) => x.clue);
assert(clues.length >= 8, `pistas en el corcho: ${clues.length}`);

const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 360, height: 740 }, isMobile: true, hasTouch: true });
await ctx.addInitScript((id) => {
  localStorage.setItem('murdercase:session', '{"guest":true}');
  localStorage.setItem('murdercase:v1', JSON.stringify({ profile: { guide: 'off', playerId: id, name: 'Ana', lang: 'es', vibrate: false, sound: false }, badges: [], assigned: [] }));
}, A);
const p = await ctx.newPage();
await p.goto(`${BASE}/room/${code}`);
await p.locator('.play-head').waitFor();
await p.locator('[data-act="briefing-ok"]').click({ timeout: 4000 }).catch(() => {});
for (let i = 0; i < 6 && (await p.locator('[data-twist-card]').count()); i++) await p.locator('[data-twist-card]').click({ timeout: 1500 }).catch(() => {});
await p.locator('.tabbar button').nth(1).click();
await p.locator('.cork .note').first().waitFor();
const count = () => p.locator('.cork .note').count();
assert((await count()) === clues.length, 'están todas');
assert((await p.locator('[data-board-filter]').count()) === 0, 'sin nada relacionado no hay filtro');

// El titular de una pista larga, y el texto entero al pedirlo
const long = clues.find((x) => x.headline && x.text.length > 150);
const note = p.locator(`.note[data-clue="${long.id}"]`);
const norm = (t) => t.replace(/[\s\u00a0\u2060]+/g, ' ').trim();
assert(norm(await note.locator('.note-head').textContent()) === norm(clueHeadline(long)), 'titular');
const cut = () => note.locator('p').evaluate((e) => e.scrollHeight - e.clientHeight);
assert((await cut()) > 4, 'el texto largo sale plegado');
await note.locator('.note-more').click();
assert((await cut()) <= 1 && (await note.locator('.note-more').count()) === 0, 'y se abre entero');

// Relacionar dos pistas: una desde aquí y otra desde otro móvil
const sus = c.suspects[1];
await p.locator(`[data-clue="${clues[0].id}"] [data-act="pin"]`).click();
await p.locator(`.pin-picker [data-pin-suspect="${sus.id}"]`).click();
await p.locator(`[data-clue="${clues[0].id}"] .note-string.on`).waitFor();
await act(B, { type: 'pin', clueId: clues[2].id, suspectId: sus.id });
const chip = p.locator(`[data-board-filter] [data-show="${sus.id}"]`);
await p.waitForFunction((id) => document.querySelector(`[data-board-filter] [data-show="${id}"] b`)?.textContent === '2', sus.id);
await chip.click();
assert((await count()) === 2, 'solo las suyas');
await p.locator('[data-show="loose"]').click();
assert((await count()) === clues.length - 2, 'las que nadie ha relacionado');
await p.locator(`[data-show="${c.suspects[0].id}"]`).click();
assert((await count()) === 0 && (await p.locator('.board-view p.muted').textContent()).includes(c.suspects[0].name), 'sin ninguna, se dice');
await p.locator('[data-show="all"]').click();
assert((await count()) === clues.length, 'y otra vez todas');
assert((await p.evaluate(() => document.documentElement.scrollWidth - innerWidth)) <= 0, 'nada se sale de lado');
await browser.close();
console.log(`OK: tablón del móvil — ${clues.length} pistas, titular y texto plegado, filtro por sospechoso al día con el otro móvil.`);
process.exit(0);
