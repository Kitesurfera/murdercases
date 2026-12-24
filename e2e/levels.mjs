// Campañas adaptativas: con una cuenta de rango alto, el capítulo sube de nivel en la tarjeta, en la ficha, en la sala
// (y cambia en directo según quién entra), queda fijado al empezar y se ve en el parte; en Ajustes se puede dejar
// «como está escrito».
// Uso: arranca `npm run dev` y luego `npm run e2e:levels` (SHOTS=carpeta guarda capturas).
import { mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';

const { chromium } = createRequire(import.meta.url)('playwright');
const BASE = process.env.BASE_URL ?? 'http://127.0.0.1:5173';
const SHOTS = process.env.SHOTS;
if (SHOTS) mkdirSync(SHOTS, { recursive: true });
const post = async (body) =>
  (await fetch(`${BASE}/api/game`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })).json();
function assert(c, m) {
  if (!c) throw new Error(`ASSERT: ${m}`);
}

const ME = `levels-${Date.now().toString(36)}`;
const B = `${ME}-b`;
// 16 casos difíciles resueltos sin ayudas: 16 × 700 = 11 200 XP → Leyenda (rango 8, el capítulo sube dos niveles).
const records = Array.from({ length: 16 }, (_, i) => ({
  room: `L${i}`,
  caseRef: { id: 'ascensor-7' },
  difficulty: 4,
  minutes: 30,
  solved: true,
  stars: 3,
  timeMs: 900_000,
  hints: 0,
  mistakes: 0,
  roles: ['inspector'],
  tasks: {},
  perRole: {},
  awards: [],
  at: Date.UTC(2026, 10, 1 + i),
}));

const browser = await chromium.launch();
try {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2, locale: 'es-ES' });
  await ctx.addInitScript(
    ({ me, records }) => {
      // Sesión de prueba: el servidor de cuentas no se toca (ver route más abajo), así que el token no caduca.
      localStorage.setItem('murdercase:session', JSON.stringify({ token: 'e2e-levels', user: 'Ana' }));
      if (!localStorage.getItem('murdercase:v1'))
        localStorage.setItem(
          'murdercase:v1',
          JSON.stringify({ profile: { guide: 'off', playerId: me, name: 'Ana', lang: 'es', vibrate: false, sound: false, music: false }, profileAt: 1, badges: [], assigned: [], records }),
        );
    },
    { me: ME, records },
  );
  await ctx.route('**/api/account', (r) => r.abort());
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  const shot = async (name) => SHOTS && page.screenshot({ path: `${SHOTS}/${name}.png` });

  // 1. Tarjeta de la campaña: «El Relojero», capítulo 1 (escrito Novato) → Experto para una Leyenda.
  await page.goto(`${BASE}/?tab=campaigns`);
  const next = page.locator('[data-act="campaign-next"][data-case="relojero-1"]');
  await next.waitFor();
  assert((await next.locator('.cn-meta').getAttribute('data-level')) === '3', 'la tarjeta muestra el capítulo 1 en nivel 3');
  assert((await next.locator('.cn-meta').innerText()).includes('⇅'), 'la tarjeta marca que el nivel está adaptado');
  await next.scrollIntoViewIfNeeded();
  await shot('1-campaign-card');

  // 2. Ficha del capítulo: nivel previsto, minutos ajustados y el aviso de que está escrito para Novato.
  await next.click();
  const meta = page.locator('.sheet .folder-meta.big');
  await meta.waitFor();
  assert((await meta.getAttribute('data-level')) === '3', 'la ficha muestra el nivel previsto');
  assert(await page.locator('.sheet .level-line.moved').isVisible(), 'la ficha explica el cambio de nivel');
  await shot('2-case-sheet');

  // 3. Sala: el nivel previsto cambia en directo según quién entra.
  await page.getByRole('button', { name: /Abrir sala/ }).first().click();
  await page.waitForURL(/\/room\//);
  const code = page.url().split('/room/')[1].slice(0, 4);
  const line = page.locator('.level-line');
  await line.waitFor();
  assert((await line.getAttribute('data-level-mode')) === 'team' && (await line.getAttribute('data-level')) === '3', 'sala: solo la Leyenda → nivel 3');
  assert((await page.locator('.lobby-case .folder-meta').getAttribute('data-level')) === '3', 'sala: la cabecera muestra el nivel previsto');
  await shot('3-lobby-alone');
  await post({ code, playerId: B, action: { type: 'join', name: 'Bea', rank: 0 } });
  await page.locator('.level-line[data-level="1"]').waitFor({ timeout: 8000 });
  assert(!(await line.getAttribute('class')).includes('moved'), 'Leyenda + Cadete (media 4) → como está escrito');
  await shot('4-lobby-mixed');
  await post({ code, playerId: B, action: { type: 'join', name: 'Bea', rank: 8 } });
  await page.locator('.level-line[data-level="3"]').waitFor({ timeout: 8000 });

  // 4. Al empezar queda fijado: el parte lo dice.
  await page.getByRole('button', { name: /Empezar/ }).click();
  const chip = page.locator('.level-chip');
  await chip.waitFor({ timeout: 10000 });
  assert((await chip.getAttribute('data-level')) === '3', 'el parte muestra el nivel adaptado');
  const st = await (await fetch(`${BASE}/api/game?code=${code}&rev=-1`)).json();
  assert(st.state.caseRef.lvl === 3, 'la sala guarda el nivel fijado en el caso');
  await shot('5-briefing');

  // 5. Ajustes: «Como está escrito» devuelve el nivel original en las tarjetas.
  await page.goto(`${BASE}/?tab=settings`);
  const sec = page.locator('[data-setting="campaign-level"]');
  await sec.scrollIntoViewIfNeeded();
  await shot('6-settings');
  await sec.locator('[data-act="level-written"]').click();
  await page.goto(`${BASE}/?tab=campaigns`);
  await next.waitFor();
  assert((await next.locator('.cn-meta').getAttribute('data-level')) === '1', 'como está escrito: la tarjeta vuelve a nivel 1');
  assert(!(await next.locator('.cn-meta').innerText()).includes('⇅'), 'como está escrito: sin marca de adaptado');

  assert(!errors.length, `sin errores en la página: ${errors.join(' | ')}`);
  console.log('OK · campañas adaptativas: tarjeta, ficha, sala en directo, parte y Ajustes');
} finally {
  await browser.close();
}
