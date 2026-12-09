// Fotos de las pruebas e2e. Con SHOTS=1 se fotografía la pantalla entera; con SHOTS=fig, la figura principal de cada
// paso (la imagen más grande que se ve en la hoja: calibre, piel, nomograma, retrato…), encuadrada y sin avisos
// encima, para comparar antes/después en las pasadas de realismo. SHOTS_DIR cambia la carpeta (por defecto e2e/shots).
import { mkdirSync } from 'node:fs';

export function shooter(defaultDir, mode = process.env.SHOTS) {
  if (!mode) return async () => {};
  const dir = process.env.SHOTS_DIR && mode === process.env.SHOTS ? `${process.env.SHOTS_DIR.replace(/\/$/, '')}/` : defaultDir;
  mkdirSync(dir, { recursive: true });
  if (mode !== 'fig') return (page, name) => page.screenshot({ path: `${dir}${name}.png` });
  return async (page, name) => {
    await page.addStyleTag({ content: '.toasts{display:none!important}' }).catch(() => {});
    const found = await page.evaluate(() => {
      document.querySelectorAll('[data-shotfig]').forEach((el) => el.removeAttribute('data-shotfig'));
      const root = document.querySelector('.sheet') ?? document.body;
      const all = [...root.querySelectorAll('svg, canvas, .tech-view')].filter((el) => !el.parentElement?.closest('svg'));
      let best = null;
      let area = 0;
      for (const el of all) {
        const r = el.getBoundingClientRect();
        const a = r.width * r.height;
        if (r.width >= 120 && a > area) [best, area] = [el, a];
      }
      if (!best) return false;
      // Si la figura va dentro de una carcasa de instrumento, la foto incluye la carcasa.
      (best.closest('.tech-view') ?? best).setAttribute('data-shotfig', '1');
      return true;
    });
    if (!found) return page.screenshot({ path: `${dir}${name}.png` });
    const el = page.locator('[data-shotfig]').first();
    await el.scrollIntoViewIfNeeded().catch(() => {});
    await page.waitForTimeout(150);
    await el.screenshot({ path: `${dir}${name}.png` });
  };
}
