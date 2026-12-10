// Voces grabadas (Fase 39): las frases de los casos escritos, grabadas con voces neuronales (tools/voices).
//
// Por idioma y caso hay un índice (/voice/<idioma>/<caso>.json) y un paquete (/voice/<idioma>/<caso>.<huella>.mp3)
// con un MP3 completo por frase, uno detrás de otro. El paquete se descarga entero al empezar el caso (el service
// worker lo guarda: luego suena sin conexión) y de cada frase solo se descodifica su trozo.
// Una frase se busca por su clave (src/lib/voiceKey.ts: quién la dice y qué dice). Si el texto cambia, la clave
// ya no está y se usa la voz del aparato: nunca suena una grabación que no corresponde.
import { useEffect } from 'react';
import type { Lang } from '../game/types';
import { audio } from './sfx';
import { voiceKey } from './voiceKey';

interface Manifest {
  v: number;
  pack: string;
  bytes: number;
  /** Quién habla y con qué voz (solo informativo). */
  voices: Record<string, string>;
  /** Clave de frase → [inicio, bytes] dentro del paquete. */
  l: Record<string, [number, number]>;
}

interface Pack {
  lang: Lang;
  name: string;
  m: Manifest;
  data?: Promise<ArrayBuffer | null>;
}

export interface Clip {
  pack: Pack;
  key: string;
  off: number;
  len: number;
}

const packs = new Map<string, Pack>();
const loading = new Map<string, Promise<Pack | null>>();

/** Las frases comunes del idioma («Nueva pista:», «Caso resuelto»…). */
export const COMMON = '_common';

function url(lang: Lang, file: string) {
  return `/voice/${lang}/${file}`;
}

/** Carga el índice de un caso (y, con `prefetch`, descarga ya su paquete). null si no tiene grabaciones. */
export function loadPack(lang: Lang, name: string, prefetch = false): Promise<Pack | null> {
  const id = `${lang}/${name}`;
  let p = loading.get(id);
  if (!p) {
    p = fetch(url(lang, `${name}.json`))
      .then((r) => (r.ok && (r.headers.get('content-type') ?? '').includes('json') ? (r.json() as Promise<Manifest>) : null))
      .then((m) => {
        if (!m || m.v !== 1 || !m.pack || !m.l) return null;
        const pack: Pack = { lang, name, m };
        packs.set(id, pack);
        return pack;
      })
      .catch(() => null);
    // Un fallo de red no se queda guardado: se reintenta la próxima vez.
    p.then((x) => {
      if (!x) loading.delete(id);
    });
    loading.set(id, p);
  }
  return prefetch ? p.then((x) => (x && void packData(x), x)) : p;
}

function packData(p: Pack): Promise<ArrayBuffer | null> {
  if (!p.data) {
    p.data = fetch(url(p.lang, p.m.pack))
      .then((r) => (r.ok ? r.arrayBuffer() : null))
      .catch(() => null);
    p.data.then((d) => {
      if (!d) p.data = undefined;
    });
  }
  return p.data;
}

/** La grabación de una frase, si la hay entre los índices cargados (primero los del caso, luego los comunes). */
export function findClip(seed: string, text: string): Clip | null {
  const key = voiceKey(seed, text);
  if (!key) return null;
  let common: Clip | null = null;
  for (const pack of packs.values()) {
    const hit = pack.m.l[key];
    if (!hit) continue;
    const clip = { pack, key, off: hit[0], len: hit[1] };
    if (pack.name !== COMMON) return clip;
    common = clip;
  }
  return common;
}

// Las últimas frases descodificadas (repetir una respuesta no vuelve a descodificarla).
const decoded = new Map<string, Promise<AudioBuffer | null>>();

function timeout<T>(p: Promise<T>, ms: number, fallback: T): Promise<T> {
  return new Promise((res) => {
    const t = setTimeout(() => res(fallback), ms);
    p.then(
      (v) => (clearTimeout(t), res(v)),
      () => (clearTimeout(t), res(fallback)),
    );
  });
}

/** El audio de una frase. Espera al paquete como mucho `waitMs` (si tarda más, se usa la voz del aparato). */
export function clipBuffer(clip: Clip, waitMs = 4000): Promise<AudioBuffer | null> {
  const id = `${clip.pack.lang}/${clip.pack.name}/${clip.key}`;
  const hit = decoded.get(id);
  if (hit) return hit;
  const p = timeout(packData(clip.pack), waitMs, null).then(async (data) => {
    const ctx = audio();
    if (!data || !ctx) return null;
    const slice = data.slice(clip.off, clip.off + clip.len);
    try {
      // Safari antiguo solo tiene la forma con callbacks.
      return await new Promise<AudioBuffer>((res, rej) => {
        const r = ctx.decodeAudioData(slice, res, rej) as Promise<AudioBuffer> | undefined;
        r?.then(res, rej);
      });
    } catch {
      return null;
    }
  });
  decoded.set(id, p);
  p.then((b) => {
    if (!b) decoded.delete(id);
  });
  while (decoded.size > 16) decoded.delete(decoded.keys().next().value!);
  return p;
}

/** Mientras se juega un caso escrito: carga sus grabaciones y las comunes del idioma (y descarga el paquete). */
export function useVoicePack(caseId: string | undefined, lang: Lang, enabled: boolean) {
  useEffect(() => {
    if (!enabled || !caseId) return;
    loadPack(lang, COMMON, true);
    loadPack(lang, caseId, true);
  }, [caseId, lang, enabled]);
}

/** Para las pruebas: qué paquetes hay cargados. */
export function loadedPacks(): string[] {
  return [...packs.keys()];
}
