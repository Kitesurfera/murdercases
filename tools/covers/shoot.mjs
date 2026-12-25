// Las fotos de portada (fase 82): el lugar de cada caso escrito y de cada escenario del generador, en public/covers/.
// Las hace el mismo 3D del juego (/dev/gallery?cover=…). Uso: npm run covers [id…]   (sin ids, todas; ~6 s cada una)
import { mkdirSync, writeFileSync } from 'node:fs';
import { createServer } from 'vite';
import { chromium } from '../../e2e/browser.mjs';

/** Desde dónde se mira: P, donde empieza el paseo; I y D, las esquinas de la izquierda y de la derecha de la entrada. */
const POSE = { P: {}, I: { x: -1.55, z: 1.65, yaw: -0.62 }, D: { x: 1.55, z: 1.65, yaw: 0.62 } };
const AT = {
  P: 'ascensor-7 codigo-medianoche compana-1 compana-4 ultimo-brindis barcelona-5 belenista-1 belenista-2 europa-2 europa-3 ventisca gen:lodge:chalet gen:lodge:refuge',
  I: 'belenista-3 belenista-4 carnaval chef-cocina compana-2 compana-3 cupido-1 cupido-2 cupido-3 funcion-continuar jaque-mate punta-negra sala-12 vhs-1987 barcelona-1 barcelona-2 barcelona-3 barcelona-4 europa-4 europa-5 relojero-1 relojero-2 relojero-3 relojero-4 relojero-5 viento-levante gen:train:express gen:train:galicia gen:train:venezia gen:study:mansion gen:museum:egypt gen:theatre:salon gen:theatre:forest gen:theatre:tosca gen:salon:hotel gen:deck:yacht gen:set:studio',
  D: 'europa-1 ultimo-tren gen:study:library gen:museum:fine',
};
const all = Object.entries(AT).flatMap(([k, ids]) => ids.split(' ').map((id) => [id, POSE[k]]));
const want = process.argv.slice(2);
const out = new URL('../../public/covers/', import.meta.url);
mkdirSync(out, { recursive: true });

const vite = await createServer({ server: { port: 0, host: '127.0.0.1', hmr: false }, logLevel: 'error' });
await vite.listen();
const base = `http://127.0.0.1:${vite.httpServer.address().port}`;
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const todo = all.filter(([id]) => !want.length || want.includes(id));
let bad = 0;
await Promise.all(
  [0, 1].map(async () => {
    for (let t; (t = todo.shift()); ) {
      const [id, pose] = t;
      const p = await b.newPage({ viewport: { width: 960, height: 600 } });
      try {
        const q = Object.entries(pose).map(([k, v]) => `&${k}=${v}`).join('');
        await p.goto(`${base}/dev/gallery?cover=${id}${q}`);
        await p.waitForSelector('body[data-ready]', { timeout: 90_000 });
        const r = await p.evaluate(() => document.body.dataset.ready);
        if (!r.startsWith('{')) throw new Error(r);
        const png = (await p.screenshot()).toString('base64');
        const webp = await p.evaluate(async (d) => {
          const img = new Image();
          img.src = `data:image/png;base64,${d}`;
          await img.decode();
          // La grande, para la ficha, la sala y la tele; la pequeña (-s), para las listas
          return [960, 360].map((w) => {
            const c = Object.assign(document.createElement('canvas'), { width: w, height: (w * 5) / 8 });
            const g = c.getContext('2d');
            g.imageSmoothingQuality = 'high';
            g.drawImage(img, 0, 0, c.width, c.height);
            return c.toDataURL('image/webp', 0.76).split(',')[1];
          });
        }, png);
        const file = id.replaceAll(':', '-');
        writeFileSync(new URL(`${file}.webp`, out), Buffer.from(webp[0], 'base64'));
        writeFileSync(new URL(`${file}-s.webp`, out), Buffer.from(webp[1], 'base64'));
        console.log(file, `${webp.map((x) => Math.round((x.length * 0.75) / 1024)).join(' + ')} KB`);
      } catch (e) {
        bad++;
        console.log('MAL', id, String(e).slice(0, 160));
      }
      await p.close();
    }
  }),
);
await b.close();
await vite.close();
process.exit(bad ? 1 : 0);
