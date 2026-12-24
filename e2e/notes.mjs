// Herramienta «Notas»: botón flotante redondo (no al iniciar sesión ni en la sala de espera), bloc personal que sobrevive a recargar,
// notas del equipo que ven todos (también en la tele) y botón que se puede arrastrar.
// Uso: arranca `npm run dev` y luego `npm run e2e:notes`.
import { createRequire } from 'node:module';

const { chromium } = createRequire(import.meta.url)('playwright');
const BASE = process.env.BASE_URL ?? 'http://127.0.0.1:5173';
const post = async (body) =>
  (await fetch(`${BASE}/api/game`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })).json();
function assert(c, m) {
  if (!c) throw new Error(`ASSERT: ${m}`);
}

const A = `notes-${Date.now().toString(36)}`;
const B = `${A}-b`;
const created = await post({ playerId: A, action: { type: 'create', caseRef: { id: 'ascensor-7' }, name: 'Ana' } });
const code = created.state.code;
await post({ code, playerId: B, action: { type: 'join', name: 'Bea' } });

const browser = await chromium.launch();
try {
  const phone = async (id, name) => {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 1, locale: 'es-ES' });
    await ctx.addInitScript(
      ([id, name]) => {
        localStorage.setItem('murdercase:session', '{"guest":true}');
        if (!localStorage.getItem('murdercase:v1'))
          localStorage.setItem('murdercase:v1', JSON.stringify({ profile: { guide: 'off', playerId: id, name, lang: 'es', vibrate: false, sound: false }, badges: [], assigned: [] }));
      },
      [id, name],
    );
    const page = await ctx.newPage();
    page.errors = [];
    page.on('pageerror', (e) => page.errors.push(e.message));
    return page;
  };
  const a = await phone(A, 'Ana');
  const b = await phone(B, 'Bea');
  const fab = (p) => p.locator('.notes-fab');
  const close = (p) => p.locator('.sheet .icon-btn').click();

  // 1. En el inicio: bloc general, que sobrevive a recargar
  await a.goto(BASE);
  await fab(a).click();
  await a.locator('.notes-paper').fill('Recordar: el PIN suele ser una fecha');
  await close(a);
  await a.reload();
  await fab(a).click();
  assert((await a.locator('.notes-paper').inputValue()) === 'Recordar: el PIN suele ser una fecha', 'el bloc general sigue tras recargar');
  await close(a);

  // 1b. Ni al iniciar sesión ni en la sala de espera hay botón (todavía no hay nada que apuntar)
  const anon = await browser.newPage({ viewport: { width: 390, height: 844 } });
  await anon.goto(BASE);
  await anon.locator('.auth-card').waitFor();
  assert((await anon.locator('.notes-fab').count()) === 0, 'al iniciar sesión no hay botón de notas');
  await anon.close();
  await a.goto(`${BASE}/room/${code}`);
  await a.locator('.lobby, .lobby-case').first().waitFor();
  await a.waitForTimeout(400);
  assert((await fab(a).count()) === 0, 'en la sala de espera no hay botón de notas');

  // 2. En la partida: bloc propio de la sala (distinto del general) y notas del equipo
  for (const r of ['inspector', 'forensic', 'csi', 'interrogator', 'analyst', 'archivist']) await post({ code, playerId: A, action: { type: 'role', role: r, take: true } });
  await post({ code, playerId: A, action: { type: 'start' } });
  await a.locator('.play-head').waitFor();
  await a.locator('[data-act="briefing-ok"]').click({ timeout: 4000 }).catch(() => {});
  const box0 = await fab(a).boundingBox();
  assert(Math.abs(box0.width - box0.height) < 2 && box0.width <= 60, `el botón es redondo y pequeño (${box0.width}×${box0.height})`);
  await fab(a).click();
  assert((await a.locator('.notes-seg button').count()) === 2, 'dentro de la sala hay «Mías» y «Equipo»');
  assert((await a.locator('.notes-paper').inputValue()) === '', 'el bloc de la sala empieza vacío');
  await a.locator('.notes-paper').fill('Sospecho del portero');
  await a.locator('.notes-seg button', { hasText: 'Equipo' }).click();
  await a.locator('.team-note-form textarea').fill('PIN del móvil: 1984');
  await a.locator('.team-note-form button').click();
  await a.locator('.team-notes li', { hasText: 'PIN del móvil: 1984' }).waitFor();
  await close(a);

  // 3. La otra persona ve el globo de nota nueva y la nota, pero no el bloc privado de Ana
  await b.goto(`${BASE}/room/${code}`);
  await b.locator('.play-head').waitFor();
  await b.locator('[data-act="briefing-ok"]').click({ timeout: 4000 }).catch(() => {});
  await b.locator('.notes-badge', { hasText: '1' }).waitFor();
  await fab(b).click();
  await b.locator('.team-notes li', { hasText: 'PIN del móvil: 1984' }).waitFor();
  assert((await b.locator('.tn-del').count()) === 0, 'no se pueden borrar las notas de otro');
  await b.locator('.team-note-form textarea').fill('Ojo con la hora del ascensor');
  await b.keyboard.press('Enter');
  await b.locator('.team-notes li', { hasText: 'Ojo con la hora' }).waitFor();
  await close(b);
  assert((await b.locator('.notes-badge').count()) === 0, 'al leerlas desaparece el globo');

  // 4. Ana borra su nota; el bloc privado de la sala sigue tras recargar
  await a.locator('.notes-badge', { hasText: '1' }).waitFor();
  await fab(a).click();
  await a.locator('.team-notes li.mine .tn-del').click();
  await a.locator('.team-notes li', { hasText: 'PIN del móvil' }).waitFor({ state: 'detached' });
  await a.locator('.notes-seg button', { hasText: 'Mías' }).click();
  await close(a);
  await a.reload();
  await a.locator('.play-head').waitFor();
  await fab(a).click();
  assert((await a.locator('.notes-paper').inputValue()) === 'Sospecho del portero', 'el bloc de la sala sigue tras recargar');
  await close(a);

  // 5. El botón se puede arrastrar sin abrir el bloc
  const box = await fab(a).boundingBox();
  await a.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await a.mouse.down();
  await a.mouse.move(box.x + box.width / 2, box.y - 200, { steps: 8 });
  await a.mouse.up();
  const moved = await fab(a).boundingBox();
  assert(moved.y < box.y - 150, 'el botón sube al arrastrarlo');
  assert((await a.locator('.sheet').count()) === 0, 'arrastrar no abre el bloc');
  await a.reload();
  await a.locator('.play-head').waitFor();
  assert(Math.abs((await fab(a).boundingBox()).y - moved.y) < 4, 'el botón recuerda dónde lo dejaste');

  // 6. La tele enseña las notas del equipo
  const tv = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  await tv.addInitScript(() => localStorage.setItem('mc:tv:paged', '0')); // Hace de tele: el tablón en una sola página (en un ordenador saldría por páginas).
  await tv.goto(`${BASE}/tv/${code}`);
  await tv.locator('.tv-team-notes li', { hasText: 'Ojo con la hora' }).waitFor();
  assert((await tv.locator('.notes-fab').count()) === 0, 'la tele no tiene botón de notas');

  const errors = [...a.errors, ...b.errors];
  assert(errors.length === 0, `errores de página: ${errors.join(' | ')}`);
  console.log('OK: notas personales (generales y por sala), notas del equipo, globo de nuevas, botón arrastrable y tele.');
} finally {
  await browser.close();
}
