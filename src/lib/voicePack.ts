// Voces grabadas (Fase 39): las frases de los casos escritos, grabadas con voces neuronales (tools/voices).
//
// Por idioma y caso hay un índice (/voice/<idioma>/<caso>.json) y un paquete (/voice/<idioma>/<caso>.<huella>.mp3)
// con un MP3 completo por frase, uno detrás de otro. El paquete se descarga entero al empezar el caso (el service
// worker lo guarda: luego suena sin conexión) y de cada frase solo se descodifica su trozo.
// Una frase se busca por su clave (src/lib/voiceKey.ts: quién la dice y qué dice). Si el texto cambia, la clave
// ya no está y se usa la voz del aparato: nunca suena una grabación que no corresponde.
import { useEffect } from 'react';
import type { CaseRef, Lang } from '../game/types';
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
/** Tandas de voces de Azure de un caso generado (Fase 40): se llaman así en `packs`. */
const GEN = 'gen:';
/** Hay voces de Azure en este caso: su narrador dice también las frases comunes (no se mezclan dos narradores). */
let azureNarrator = false;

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
    p.data = fetch(p.m.pack.startsWith('/') ? p.m.pack : url(p.lang, p.m.pack))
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
    if (!azureNarrator) common = clip;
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

interface GenStatus {
  ok: boolean;
  state: 'off' | 'quota' | 'working' | 'ready';
  packs: { id: string; pack: string; bytes: number; l: Manifest['l'] }[];
  left: number;
}

/** Una tanda que ya está grabada: se apunta y se empieza a descargar. */
function addPack(lang: Lang, name: string, m: Manifest) {
  const id = `${lang}/${name}`;
  if (packs.has(id)) return;
  const pack: Pack = { lang, name, m };
  packs.set(id, pack);
  void packData(pack);
}

function dropGenPacks() {
  for (const [id, p] of packs) if (p.name.startsWith(GEN)) packs.delete(id);
  azureNarrator = false;
}

/** Cuántas veces se reintenta si /api/voice no contesta (después, la voz del aparato). */
const GEN_RETRIES = 5;

/**
 * Fase 40: en un caso generado en español, las voces que graba el servidor con Azure (/api/voice), según van
 * estando. Cada llamada graba alguna tanda más (si hay varios móviles, cada uno graba una distinta) y devuelve las
 * que ya están; se sigue preguntando hasta tenerlas todas. Lo que falte lo dice la voz del aparato.
 */
export function useGenVoices(ref: CaseRef | undefined, lang: Lang, enabled: boolean) {
  const key = ref?.gen ? JSON.stringify({ id: ref.id, gen: ref.gen }) : '';
  useEffect(() => {
    if (!enabled || !key || lang !== 'es') return;
    const caseRef = JSON.parse(key) as CaseRef;
    let alive = true;
    let errors = 0;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const tick = async () => {
      const r = (await fetch('/api/voice', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ref: caseRef, lang }),
      })
        .then((x) => (x.ok ? x.json() : null))
        .catch(() => null)) as GenStatus | null;
      if (!alive) return;
      if (!r?.ok) {
        if (++errors <= GEN_RETRIES) timer = setTimeout(tick, 4000 * errors);
        return;
      }
      errors = 0;
      if (r.state === 'working' || r.state === 'ready' || r.packs.length) azureNarrator = true;
      for (const p of r.packs) addPack(lang, `${GEN}${p.id}`, { v: 1, pack: p.pack, bytes: p.bytes, voices: {}, l: p.l });
      if (r.state === 'working') timer = setTimeout(tick, 1200);
    };
    void tick();
    return () => {
      alive = false;
      clearTimeout(timer);
      dropGenPacks();
    };
  }, [key, lang, enabled]);
}

/** Lo que queda de la cuota de voces de Azure este mes (Ajustes). null si no hay voces de Azure. */
export async function genVoiceQuota(): Promise<{ used: number; cap: number } | null> {
  const r = (await fetch('/api/voice?quota')
    .then((x) => (x.ok ? x.json() : null))
    .catch(() => null)) as { ok?: boolean; on?: boolean; used?: number; cap?: number } | null;
  return r?.ok && r.on && r.cap ? { used: r.used ?? 0, cap: r.cap } : null;
}

/** Para las pruebas: qué paquetes hay cargados. */
export function loadedPacks(): string[] {
  return [...packs.keys()];
}

if (typeof window !== 'undefined') (window as any).__voicePacks = loadedPacks;
