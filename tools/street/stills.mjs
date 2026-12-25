// Fotos fijas de la calle (fase 62) para las teles en modo ligero: public/street/<caso>-wide.jpg (la llegada) y
// -m.jpg / -f.jpg (la detención, según quién sea). Con el servidor de desarrollo en marcha:
//   BASE_URL=http://localhost:5173 node tools/street/stills.mjs [caso …]
import { existsSync, mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { createServer } from 'vite';

const { chromium } = createRequire(import.meta.url)('playwright');
const BASE = process.env.BASE_URL ?? 'http://localhost:5173';
const OUT = 'public/street';
mkdirSync(OUT, { recursive: true });
const only = process.argv.slice(2);
const vite = await createServer({ server: { middlewareMode: true, hmr: false }, appType: 'custom', logLevel: 'silent' });
const { BUILTIN_REFS, buildCase } = await vite.ssrLoadModule('/src/game/catalog.ts');
const { stillOf } = await vite.ssrLoadModule('/src/ar/nightPlan.ts');
const { GEN_VERSION } = await vite.ssrLoadModule('/src/game/gen/data.ts');

/** Clave → caso con el que se retrata y quién puede salir detenido. */
const jobs = new Map();
for (const r of BUILTIN_REFS) {
  const c = buildCase(r, 'es');
  jobs.set(stillOf(c), { id: r.id, who: [c.suspects.find((x) => x.id === c.solution.suspectId).gender === 'f' ? 'f' : 'm'] });
}
for (let seed = 1; seed <= 600; seed++) {
  const k = stillOf(buildCase({ id: `gen-${seed}`, gen: { seed, difficulty: 1 + (seed % 4), minutes: 60, v: GEN_VERSION } }, 'es'));
  if (!jobs.has(k)) jobs.set(k, { id: String(seed), who: ['m', 'f'] });
}
await vite.close();

const list = [...jobs].filter(([k]) => !only.length || only.includes(k));
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const run = async () => {
  for (let j; (j = list.shift()); ) {
    const [key, { id, who }] = j;
    for (const k of ['wide', ...who]) {
      const file = `${OUT}/${key}-${k}.jpg`;
      if (!only.length && existsSync(file)) continue;
      const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
      await page.goto(`${BASE}/dev/night?case=${id}${k === 'wide' ? '&shot=wide' : `&arrest&shot=arrest${k === 'f' ? '&f' : ''}`}`);
      await page.waitForFunction(() => window.__night, null, { timeout: 120_000, polling: 300 });
      await page.evaluate((a) => window.__night.at(...a), k === 'wide' ? ['wide', 0.4, 4] : ['arrest', 0, 7.7]);
      await page.screenshot({ path: file, type: 'jpeg', quality: 74, timeout: 90_000 });
      await page.close();
    }
    console.log(key);
  }
};
await Promise.all(Array.from({ length: Number(process.env.JOBS ?? 3) }, run));
await browser.close();
