/// <reference types="node" />
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import basicSsl from '@vitejs/plugin-basic-ssl';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync } from 'node:fs';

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
      // Los efectos grabados son pequeños (unos 175 KB): se guardan con la app para que suenen sin red.
      const sfxFiles = existsSync('public/sfx') ? readdirSync('public/sfx').filter((f) => f.endsWith('.mp3')).map((f) => `sfx/${f}`) : [];
      const publicFiles = ['manifest.webmanifest', 'favicon.svg', 'icon-192.png', 'icon-512.png', ...sfxFiles];
      const list = ['/', ...[...files, ...publicFiles].map((f) => `/${f}`)];
      // La música no va en la lista (son megas): se guarda aparte cuando suena (ver lib/music).
      const music = existsSync('public/music') ? readdirSync('public/music').filter((f) => f.endsWith('.mp3')).map((f) => `/music/${f}`) : [];
      // Las voces grabadas tampoco (un paquete por caso e idioma): se guardan al entrar en la sala (ver lib/voicePack).
      const voice = existsSync('public/voice')
        ? readdirSync('public/voice').flatMap((l) => (existsSync(`public/voice/${l}`) ? readdirSync(`public/voice/${l}`).map((f) => `/voice/${l}/${f}`) : []))
        : [];
      // Los sonidos de la escena 3D (fase 43, unos 2 MB): se guardan aparte al entrar en un caso (ver ar/sceneSound).
      const scene = existsSync('public/scene') ? readdirSync('public/scene').filter((f) => f.endsWith('.mp3')).map((f) => `/scene/${f}`) : [];
      // Las cabezas 3D (fase 50, unos 17 MB en total): se guarda cada pieza cuando hace falta (ver head3d/pack).
      const heads = existsSync('public/heads/index.json') ? (JSON.parse(readFileSync('public/heads/index.json', 'utf8')).v as string) : '';
      const version = createHash('sha256').update([...list, ...music, ...voice, ...scene, heads].join('|')).digest('hex').slice(0, 12);
      this.emitFile({ type: 'asset', fileName: 'sw.js', source: swSource(version, list, music, voice, scene, heads) });
    },
  };
}

function swSource(version: string, list: string[], music: string[], voice: string[], scene: string[], heads: string) {
  return `// Generado al compilar (vite.config.mts). Versión ${version}.
const CACHE = 'mc-${version}';
const PRECACHE = ${JSON.stringify(list)};
// La música tiene su propio almacén, que sobrevive a las versiones de la app (los archivos llevan huella).
const MUSIC = 'murdercase-music';
const MUSIC_FILES = ${JSON.stringify(music)};
// Las voces grabadas: los paquetes llevan huella (lo guardado primero); los índices, la red primero.
const VOICE = 'murdercase-voice';
const GEN_VOICE = 'murdercase-gen-voice';
const VOICE_FILES = ${JSON.stringify(voice)};
// Las grabaciones de la escena 3D: su propio almacén, como la música.
const SCENE = 'murdercase-scene';
const SCENE_FILES = ${JSON.stringify(scene)};
// Las cabezas 3D: piezas con la versión en la dirección (?v=); al cambiar de versión se tiran las viejas.
const HEADS = 'murdercase-heads';
const HEADS_V = ${JSON.stringify(heads)};
self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(PRECACHE)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((ks) => Promise.all(ks.filter((k) => k.startsWith('mc-') && k !== CACHE).map((k) => caches.delete(k))))
      // Fuera las piezas que ya no existen (una versión anterior de la banda sonora).
      .then(() => caches.open(MUSIC))
      .then((c) => c.keys().then((rs) => Promise.all(rs.filter((r) => !MUSIC_FILES.includes(new URL(r.url).pathname)).map((r) => c.delete(r)))))
      .then(() => caches.open(VOICE))
      .then((c) => c.keys().then((rs) => Promise.all(rs.filter((r) => !VOICE_FILES.includes(new URL(r.url).pathname)).map((r) => c.delete(r)))))
      .then(() => caches.open(SCENE))
      .then((c) => c.keys().then((rs) => Promise.all(rs.filter((r) => !SCENE_FILES.includes(new URL(r.url).pathname)).map((r) => c.delete(r)))))
      .then(() => caches.open(HEADS))
      .then((c) => c.keys().then((rs) => Promise.all(rs.filter((r) => { const u = new URL(r.url); return !u.pathname.endsWith('.json') && u.searchParams.get('v') !== HEADS_V; }).map((r) => c.delete(r)))))
      .then(() => self.clients.claim()),
  );
});
self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  // Voces de Azure de un caso generado (Fase 40): una tanda no cambia nunca, así que se guarda para jugar sin
  // conexión, en su propio almacén (el de las voces escritas se limpia en cada versión) y solo las 60 últimas.
  if (url.origin === location.origin && url.pathname === '/api/voice' && url.searchParams.has('pack')) {
    e.respondWith(
      caches.open(GEN_VOICE).then((c) =>
        c.match(req, { ignoreVary: true }).then(
          (hit) =>
            hit ||
            fetch(req).then((res) => {
              if (res.status === 200)
                c.put(req, res.clone()).then(() => c.keys()).then((ks) => Promise.all(ks.slice(0, Math.max(0, ks.length - 60)).map((k) => c.delete(k))));
              return res;
            }),
        ),
      ),
    );
    return;
  }
  // La API siempre va a la red: las salas son en vivo.
  if (url.origin !== location.origin || url.pathname.startsWith('/api/')) return;
  if (url.pathname.startsWith('/heads/')) {
    const net = (c) =>
      fetch(req).then((res) => {
        if (res.status === 200) c.put(req, res.clone());
        return res;
      });
    // El índice, la red primero; las piezas, lo guardado primero.
    e.respondWith(
      caches.open(HEADS).then((c) =>
        url.pathname.endsWith('.json')
          ? net(c).catch(() => c.match(req, { ignoreVary: true }).then((hit) => hit || Response.error()))
          : c.match(req, { ignoreVary: true }).then((hit) => hit || net(c)),
      ),
    );
    return;
  }
  if (url.pathname.startsWith('/music/') || url.pathname.startsWith('/scene/')) {
    // Música y sonidos de la escena: lo guardado primero; si no, se descarga entero y se guarda. Las peticiones
    // parciales van a la red.
    if (req.headers.has('range')) return;
    e.respondWith(
      caches.open(url.pathname.startsWith('/scene/') ? SCENE : MUSIC).then((c) =>
        c.match(req, { ignoreVary: true }).then(
          (hit) =>
            hit ||
            fetch(req).then((res) => {
              if (res.status === 200) c.put(req, res.clone());
              return res;
            }),
        ),
      ),
    );
    return;
  }
  if (url.pathname.startsWith('/voice/')) {
    if (req.headers.has('range')) return;
    if (url.pathname.endsWith('.json')) {
      // Índice de un caso: la red primero (puede haber grabaciones nuevas); sin red, el guardado.
      e.respondWith(
        caches.open(VOICE).then((c) =>
          fetch(req)
            .then((res) => {
              if (res.status === 200) c.put(req, res.clone());
              return res;
            })
            .catch(() => c.match(req, { ignoreVary: true }).then((hit) => hit || Response.error())),
        ),
      );
      return;
    }
    e.respondWith(
      caches.open(VOICE).then((c) =>
        c.match(req, { ignoreVary: true }).then(
          (hit) =>
            hit ||
            fetch(req).then((res) => {
              if (res.status === 200) c.put(req, res.clone());
              return res;
            }),
        ),
      ),
    );
    return;
  }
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

// En `npm run dev`, sirve /api/game, /api/voice y /api/account desde el propio servidor de Vite (sin Vercel CLI).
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
      server.middlewares.use('/api/voice', async (req, res) => {
        try {
          const mod = await server.ssrLoadModule('/server/tts.ts');
          await send(res, await mod.handleVoice(await toRequest(req)));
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
