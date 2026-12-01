/// <reference types="node" />
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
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
    },
  };
}

export default defineConfig({
  plugins: [react(), apiDevPlugin()],
  server: { port: 5173 },
  // Los textos del generador en 4 idiomas engordan el bundle (~165 kB gzip): aceptable.
  build: { chunkSizeWarningLimit: 800 },
  test: {
    include: ['tests/**/*.test.ts'],
    environment: 'node',
  },
} as any);
