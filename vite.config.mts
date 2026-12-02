/// <reference types="node" />
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import basicSsl from '@vitejs/plugin-basic-ssl';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { createHash } from 'node:crypto';

async function toRequest(req: IncomingMessage): Promise<Request> {
  const chunks: Buffer[] = [];
  for await (const c of req) chunks.push(c as Buffer);
  const body = chunks.length ? Buffer.concat(chunks) : undefined;
  const url = `http://${req.headers.host ?? 'localhost'}${req.url}`;
  return new Request(url, {
    method: req.method,
    headers: req.headers as Record<string, string>,
    body: req.method === 'GET' || req.method === 'HEAD' ? undefined : body,
  });
}

async function send(res: ServerResponse, response: Response) {
  res.statusCode = response.status;
  response.headers.forEach((v, k) => res.setHeader(k, v));
  res.end(Buffer.from(await response.arrayBuffer()));
}

// Modo sin conexión: al compilar se genera /sw.js con la lista de todos los archivos de la app, para que
// el service worker los guarde en el móvil la primera vez y la app abra después sin red.
function serviceWorkerPlugin(): Plugin {
  return {
    name: 'murdercase-sw',
    apply: 'build',
    enforce: 'post',
    generateBundle(_, bundle) {
      const files = Object.keys(bundle).filter((f) => !f.endsWith('.map') && f !== 'sw.js');
      const publicFiles = ['manifest.webmanifest', 'favicon.svg', 'icon-192.png', 'icon-512.png'];
      const list = ['/', ...[...files, ...publicFiles].map((f) => `/${f}`)];
      const version = createHash('sha256').update(list.join('|')).digest('hex').slice(0, 12);
      this.emitFile({ type: 'asset', fileName: 'sw.js', source: swSource(version, list) });
    },
  };
}

function swSource(version: string, list: string[]) {
  return `// Generado al compilar (vite.config.mts). Versión ${version}.
const CACHE = 'mc-${version}';
const PRECACHE = ${JSON.stringify(list)};
self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(PRECACHE)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((ks) => Promise.all(ks.filter((k) => k.startsWith('mc-') && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});
self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  // La API siempre va a la red: las salas son en vivo.
  if (url.origin !== location.origin || url.pathname.startsWith('/api/')) return;
  if (req.mode === 'navigate') {
    // Páginas: primero la red (para coger versiones nuevas); sin red, la app guardada.
    e.respondWith(
      fetch(req)
        .then((res) => {
          if (res.ok) {
            const copy = res.clone();
            caches.open(CACHE).then((c) => c.put('/index.html', copy));
          }
          return res;
        })
        .catch(() => caches.match('/index.html', { ignoreVary: true }).then((r) => r || caches.match('/', { ignoreVary: true }))),
    );
    return;
  }
  // Archivos (con huella en el nombre): primero lo guardado.
  e.respondWith(
    // ignoreVary: los scripts de módulo llevan cabecera Origin y la respuesta guardada puede tener «Vary».
    caches.match(req, { ignoreVary: true }).then(
      (hit) =>
        hit ||
        fetch(req).then((res) => {
          if (res.ok && url.pathname.startsWith('/assets/')) {
            const copy = res.clone();
            caches.open(CACHE).then((c) => c.put(req, copy));
          }
          return res;
        }),
    ),
  );
});
`;
}

// En `npm run dev`, sirve /api/game desde el propio servidor de Vite (sin Vercel CLI).
function apiDevPlugin(): Plugin {
  return {
    name: 'murdercase-api-dev',
    configureServer(server) {
      server.middlewares.use('/api/game', async (req, res) => {
        try {
          const mod = await server.ssrLoadModule('/server/handler.ts');
          await send(res, await mod.handleGame(await toRequest(req)));
        } catch (e) {
          console.error(e);
          res.statusCode = 500;
          res.end('dev api error');
        }
      });
      server.middlewares.use('/api/account', async (req, res) => {
        try {
          const mod = await server.ssrLoadModule('/server/account.ts');
          await send(res, await mod.handleAccount(await toRequest(req)));
        } catch (e) {
          console.error(e);
          res.statusCode = 500;
          res.end('dev api error');
        }
      });
    },
  };
}

export default defineConfig({
  // HTTPS=1 (npm run dev:https): certificado de prueba para que la cámara y el giroscopio funcionen en el iPhone por la red local.
  plugins: [react(), apiDevPlugin(), serviceWorkerPlugin(), ...(process.env.HTTPS ? [basicSsl()] : [])],
  server: { port: 5173 },
  // Bundle principal ~190 kB gzip; la maqueta 3D (three.js + model-viewer) va en un fragmento diferido de ~295 kB gzip.
  build: { chunkSizeWarningLimit: 1100 },
  test: {
    include: ['tests/**/*.test.ts'],
    environment: 'node',
  },
} as any);
