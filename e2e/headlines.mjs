// Los titulares del corcho de la tele en los demás idiomas (fase 47C): en cada idioma, un caso resuelto por la API con la
// tele delante. Cada nota del corcho lleva el titular escrito en ese idioma y no el español ni un recorte con «…».
// Uso: arranca `npm run dev` y luego `npm run e2e:headlines` (SHOTS=1 guarda capturas en e2e/shots/headlines/).
import { mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { createServer } from 'vite';

const { chromium } = createRequire(import.meta.url)('playwright');
const BASE = process.env.BASE_URL ?? 'http://127.0.0.1:5173';
const SHOTS = process.env.SHOTS ? 'e2e/shots/headlines/' : null;
if (SHOTS) mkdirSync(SHOTS, { recursive: true });
/** Uno escrito en ese idioma, y campañas y casos traducidos con diccionario. */
const PLAN = { en: 'vhs-1987', fr: 'europa-1', pt: 'compana-1', it: 'barcelona-3', de: 'relojero-5' };
const post = async (body) => {
  const r = await (await fetch(`${BASE}/api/game`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })).json();
  if (r.error) throw new Error(`${body.action.type}: ${r.error}`);
  return r;
};
function assert(c, m) {
  if (!c) throw new Error(`ASSERT: ${m}`);
}
const vite = await createServer({ server: { middlewareMode: true, hmr: false }, appType: 'custom', logLevel: 'silent' });
const { buildCase } = await vite.ssrLoadModule('/src/game/catalog.ts');
const { boardClues, taskStatus } = await vite.ssrLoadModule('/src/game/engine.ts');
const HEADS = {};
for (const l of Object.keys(PLAN)) HEADS[l] = (await vite.ssrLoadModule(`/src/game/cases/headlines/${l}.ts`)).default;
await vite.close();
const answerOf = (t) => (t.kind === 'search' ? t.scene.items.map((i) => i.id) : t.kind === 'read' ? undefined : t.answer);

const browser = await chromium.launch();
const errors = [];
async function one([lang, id]) {
  const c = buildCase({ id }, 'es');
  const A = `tit-${lang}-${Date.now().toString(36)}`;
  const code = (await post({ playerId: A, action: { type: 'create', caseRef: { id }, name: 'Ana' } })).state.code;
  for (const [i, name] of ['Bea', 'Carlos'].entries()) await post({ code, playerId: `${A}-${i}`, action: { type: 'join', name } });
  for (const role of ['inspector', 'forensic', 'csi', 'analyst', 'archivist', 'interrogator']) await post({ code, playerId: A, action: { type: 'role', role, take: true } });
  let s = (await post({ code, playerId: A, action: { type: 'start' } })).state;
  // Media partida: el corcho con unas cuantas notas.
  for (let guard = 0; guard < 80 && boardClues(c, s).length < 10; guard++) {
    const t = c.tasks.find((x) => taskStatus(c, s, x) === 'open');
    if (!t) break;
    s = (await post({ code, playerId: A, action: { type: 'solve', taskId: t.id, answer: answerOf(t) } })).state;
  }
  const ctx = await browser.newContext({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1, locale: lang, serviceWorkers: 'block' });
  await ctx.addInitScript((lang) => {
    localStorage.setItem('mc:tv:paged', '0');
    localStorage.setItem('murdercase:v1', JSON.stringify({ profile: { guide: 'off', playerId: 'tele', name: 'Tele', lang, vibrate: false, sound: false }, badges: [], assigned: [] }));
  }, lang);
  const tv = await ctx.newPage();
  tv.on('pageerror', (e) => errors.push(`${lang}: ${e.message}`));
  await tv.goto(`${BASE}/tv/${code}`);
  // El idioma llega aparte: se espera a que todas las notas estén en él (las llamadas de un giro van con su texto).
  const heads = HEADS[lang][id];
  const bad = () =>
    tv.evaluate((heads) => {
      // La tele junta con espacios duros los números y su unidad («22 h 45»).
      const plain = (t) => t.replace(/\u2060/g, '').replace(/\s+/g, ' ').trim();
      const notes = [...document.querySelectorAll('.tv-cork .tv-note')].filter((e) => heads[e.dataset.note]);
      return notes.length < 6 ? ['aún no hay notas'] : notes.filter((e) => plain(e.querySelector('p').textContent) !== plain(heads[e.dataset.note])).map((e) => `${e.dataset.note}: «${e.querySelector('p').textContent}» en vez de «${heads[e.dataset.note]}»`);
    }, heads);
  let left = await bad();
  for (let k = 0; k < 60 && left.length; k++) {
    await tv.waitForTimeout(500);
    left = await bad();
  }
  assert(!left.length, `${lang} · ${id}: ${left.join(' | ')}`);
  const n = await tv.locator('.tv-cork .tv-note').count();
  if (SHOTS) await tv.screenshot({ path: `${SHOTS}${lang}.png` });
  await ctx.close();
  return `${lang} (${id}) ${n} notas`;
}
try {
  const out = await Promise.all(Object.entries(PLAN).map(one));
  assert(!errors.length, `sin errores: ${errors.join(' | ')}`);
  console.log(`OK: titulares del corcho en su idioma — ${out.join(', ')}`);
} finally {
  await browser.close();
}
