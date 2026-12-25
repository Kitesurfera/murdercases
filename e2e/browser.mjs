// El navegador de las pruebas. Cada una mira su herramienta con un solo jugador, así que «Prueba y manual» (fase 79) va
// apagado; `e2e/duo.mjs` lo prueba con dos móviles (`launch({ duo: true })`).
import { createRequire } from 'node:module';

const pw = createRequire(import.meta.url)('playwright');
export const { devices } = pw;
export const chromium = {
  async launch({ duo, ...opts } = {}) {
    const browser = await pw.chromium.launch(opts);
    if (duo) return browser;
    const make = browser.newContext.bind(browser);
    browser.newContext = async (o) => {
      const ctx = await make(o);
      await ctx.addInitScript(() => {
        try {
          localStorage.setItem('mc:duo', '0');
        } catch {
          /* about:blank */
        }
      });
      return ctx;
    };
    return browser;
  },
};
