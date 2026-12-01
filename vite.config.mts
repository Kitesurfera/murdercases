/// <reference types="node" />
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import basicSsl from '@vitejs/plugin-basic-ssl';
import type { IncomingMessage, ServerResponse } from 'node:http';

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

// En `npm run dev`, sirve /api/game desde el propio servidor de Vite (sin Vercel CLI).
function apiDevPlugin(): Plugin {
  return {
    name: 'expediente-api-dev',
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
  plugins: [react(), apiDevPlugin(), ...(process.env.HTTPS ? [basicSsl()] : [])],
  server: { port: 5173 },
  // Bundle principal ~190 kB gzip; la maqueta 3D (three.js + model-viewer) va en un fragmento diferido de ~295 kB gzip.
  build: { chunkSizeWarningLimit: 1100 },
  test: {
    include: ['tests/**/*.test.ts'],
    environment: 'node',
  },
} as any);
