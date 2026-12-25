// Música policiaca: piezas de jazz de cine negro compuestas para Murdercase (tools/music) y tocadas con
// instrumentos de verdad (el banco de sonidos MuseScore General). Van por ambientes: «calm» mientras se
// investiga, «hot» cuando el caso está avanzado y «verdict» en la votación final.
// Para que no canse en partidas de una hora: varias piezas que se turnan sin repetirse, silencios entre una
// y otra (solo queda el ambiente del caso) y arreglos suaves. Las campañas tienen además su propio tema.
// Suena en la tele; sin tele, solo en el móvil de quien abrió la sala (varios móviles a destiempo se pisan).
// Los archivos solo se descargan con la música activada, y el service worker los guarda para jugar sin red.
//
// Cómo suena: dos reproductores <audio> que se pasan el relevo (fundido cruzado), conectados a Web Audio
// para controlar el volumen también en el iPhone. Cada pieza se descarga entera (blob) antes de sonar: así
// funciona igual con y sin red, y sin las peticiones parciales que Safari pide a los <audio>.
import { useEffect } from 'react';
import type { RoomState } from '../game/types';
import { tvPresent } from '../game/cast';
import { campaignOf } from '../game/campaign';
import { MUSIC_TRACKS, type MusicMood, type MusicTrack } from './musicTracks';
import { musicMood, pickTrack, remember, restMs } from './musicPlan';
import { audio, audioPrefs, onAudioRebuild, silentWav, useAudioPrefs } from './sfx';
import { local, useLocal } from './storage';
import { onSpeaking } from './voice';
import { setAmbientPad } from './ambient';

export { musicMood } from './musicPlan';
export type { MusicMood, MusicTrack };

const VOLUME = 0.7;
/** Un jugador cuenta como conectado si el servidor lo ha visto hace menos de esto. */
const HOST_STALE_MS = 60_000;
const RECENT_KEY = 'mc:music:recent';
/** Piezas descargadas que se guardan en memoria (las de la votación, siempre). */
const KEEP_BLOBS = 4;

type Phase = 'idle' | 'loading' | 'playing' | 'rest' | 'blocked';
interface Deck {
  el: HTMLAudioElement;
  gain: GainNode | null;
  track: MusicTrack | null;
  stopTimer?: ReturnType<typeof setTimeout>;
  volTimer?: ReturnType<typeof setInterval>;
}

let want: { seed: string; intensity: number; level: number } | null = null;
let seed: string | null = null;
let mood: MusicMood = 'calm';
let phase: Phase = 'idle';
let decks: Deck[] = [];
let active: Deck | null = null;
let queued: MusicTrack | null = null;
let restTimer: ReturnType<typeof setTimeout> | null = null;
let restEnds = 0;
let prefetchTimer: ReturnType<typeof setTimeout> | null = null;
let gen = 0;
let duck = 1;
let hiddenPause = false;
/** Solo para las pruebas: acorta los silencios. */
let restScale = 1;
let recent: string[] = loadRecent();

function loadRecent(): string[] {
  try {
    const r = JSON.parse(localStorage.getItem(RECENT_KEY) ?? '[]');
    return Array.isArray(r) ? r.filter((x) => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

function played(id: string) {
  recent = remember(recent, id);
  try {
    localStorage.setItem(RECENT_KEY, JSON.stringify(recent));
  } catch {
    /* nada */
  }
}

function enabled() {
  return !!want && audioPrefs().music && local.get().profile.sound;
}

function campaign() {
  return seed ? (campaignOf(seed)?.id ?? null) : null;
}

function targetGain(d: Deck) {
  return d.track ? VOLUME * (want?.level ?? 1) * duck * Math.pow(10, d.track.gain / 20) : 0;
}

// ---------- Descargas ----------

const blobs = new Map<string, Promise<string>>();
const pinned = new Set(MUSIC_TRACKS.filter((t) => t.moods.includes('verdict')).map((t) => t.file));

function load(t: MusicTrack): Promise<string> {
  let p = blobs.get(t.file);
  if (!p) {
    p = fetch(t.file)
      .then((r) => {
        if (!r.ok) throw new Error(`música ${r.status}`);
        return r.blob();
      })
      .then((b) => URL.createObjectURL(b));
    blobs.set(t.file, p);
    p.catch(() => blobs.delete(t.file));
    prune();
  }
  return p;
}

function prune() {
  const inUse = new Set([...decks.map((d) => d.track?.file), queued?.file]);
  for (const [file, p] of blobs) {
    if (blobs.size <= KEEP_BLOBS) break;
    if (inUse.has(file) || pinned.has(file)) continue;
    blobs.delete(file);
    p.then((u) => URL.revokeObjectURL(u)).catch(() => {});
  }
}

// ---------- Reproductores ----------

function makeDecks() {
  if (decks.length || typeof Audio === 'undefined') return;
  const a = audio();
  for (let i = 0; i < 2; i++) {
    const el = new Audio();
    el.preload = 'auto';
    el.setAttribute('playsinline', '');
    let gain: GainNode | null = null;
    if (a) {
      try {
        const src = a.createMediaElementSource(el);
        gain = a.createGain();
        gain.gain.value = 0;
        src.connect(gain).connect(a.destination);
      } catch {
        gain = null;
      }
    }
    if (!gain) el.volume = 0;
    decks.push({ el, gain, track: null });
  }
}

function fade(d: Deck, to: number, secs: number) {
  const a = d.gain ? audio() : null;
  if (d.gain && a) {
    const g = d.gain.gain;
    try {
      g.cancelScheduledValues(a.currentTime);
      g.setValueAtTime(g.value, a.currentTime);
      g.linearRampToValueAtTime(to, a.currentTime + Math.max(0.02, secs));
    } catch {
      g.value = to;
    }
    return;
  }
  // Sin Web Audio: el volumen del propio <audio>, poco a poco.
  clearInterval(d.volTimer);
  const from = d.el.volume;
  const t0 = Date.now();
  d.volTimer = setInterval(() => {
    const x = Math.min(1, (Date.now() - t0) / Math.max(20, secs * 1000));
    d.el.volume = Math.max(0, Math.min(1, from + (to - from) * x));
    if (x >= 1) clearInterval(d.volTimer);
  }, 50);
}

function mute(d: Deck) {
  clearInterval(d.volTimer);
  const a = d.gain ? audio() : null;
  if (d.gain && a) {
    d.gain.gain.cancelScheduledValues(a.currentTime);
    d.gain.gain.setValueAtTime(0, a.currentTime);
  } else d.el.volume = 0;
}

function stopDeck(d: Deck, secs: number) {
  fade(d, 0, secs);
  clearTimeout(d.stopTimer);
  d.stopTimer = setTimeout(() => {
    if (d === active) return;
    d.el.pause();
    d.track = null;
    d.el.removeAttribute('src');
    d.el.load();
  }, secs * 1000 + 150);
}

function tryPlay(d: Deck) {
  const p = d.el.play();
  p?.then(() => {
    if (active === d && phase === 'blocked') phase = 'playing';
  }).catch(() => {
    // El navegador no deja sonar sin un toque: se reintenta en el siguiente (ver `onGesture`).
    if (active === d && phase === 'playing') phase = 'blocked';
  });
}

async function startTrack(t: MusicTrack, at = 0) {
  const my = ++gen;
  clearRest();
  phase = 'loading';
  let url: string;
  try {
    url = await load(t);
  } catch {
    if (my === gen && enabled()) rest(20_000);
    return;
  }
  if (my !== gen || !enabled()) return;
  makeDecks();
  if (!decks.length) return;
  const d = decks.find((x) => x !== active) ?? decks[0];
  if (active && active !== d) stopDeck(active, mood === 'verdict' ? 1.5 : 3);
  clearTimeout(d.stopTimer);
  d.track = t;
  d.el.src = url;
  try {
    d.el.currentTime = at;
  } catch {
    /* aún sin datos: empieza desde el principio */
  }
  mute(d);
  fade(d, targetGain(d), at ? 2 : 0.4);
  active = d;
  if (!at) played(t.id);
  d.el.onended = () => {
    if (active !== d || my !== gen) return;
    active = null;
    d.track = null;
    rest(restMs(mood) * restScale);
  };
  phase = 'playing';
  hiddenPause = false;
  tryPlay(d);
  // La pieza de la votación, descargada de antemano (para que entre en cuanto se abre).
  if (!prefetchTimer && mood !== 'verdict')
    prefetchTimer = setTimeout(() => {
      prefetchTimer = null;
      const v = pickTrack(MUSIC_TRACKS, 'verdict', campaign(), recent);
      if (v && enabled()) load(v).catch(() => {});
    }, 20_000);
}

function clearRest() {
  if (restTimer) clearTimeout(restTimer);
  restTimer = null;
}

/** Silencio y luego la siguiente (que ya se va descargando). */
function rest(ms: number) {
  clearRest();
  phase = 'rest';
  restEnds = Date.now() + ms;
  queued = pickTrack(MUSIC_TRACKS, mood, campaign(), recent);
  if (queued) load(queued).catch(() => {});
  restTimer = setTimeout(() => {
    restTimer = null;
    next();
  }, ms);
}

function next() {
  const t = queued && queued.moods.includes(mood) ? queued : pickTrack(MUSIC_TRACKS, mood, campaign(), recent);
  queued = null;
  if (t) void startTrack(t);
  else rest(30_000);
}

function stopAll() {
  gen++;
  clearRest();
  if (prefetchTimer) clearTimeout(prefetchTimer);
  prefetchTimer = null;
  queued = null;
  if (active) stopDeck(active, 1.5);
  active = null;
  phase = 'idle';
  seed = null;
  setAmbientPad(true);
}

function apply() {
  if (!enabled()) {
    if (phase !== 'idle') stopAll();
    return;
  }
  const w = want!;
  const m = musicMood(w.intensity);
  if (seed !== w.seed || phase === 'idle') {
    if (phase !== 'idle') stopAll();
    seed = w.seed;
    mood = m;
    // La base del ambiente calla mientras la música está puesta (dos armonías a la vez chocan).
    setAmbientPad(false);
    next();
    return;
  }
  if (m !== mood) {
    const old = mood;
    mood = m;
    if (m === 'verdict') {
      // La votación entra ya, con un fundido cruzado.
      queued = null;
      next();
    } else if (old === 'verdict') {
      if (active) stopDeck(active, 3);
      active = null;
      gen++;
      rest(restMs(m) * restScale);
    } else if (phase === 'rest') {
      // Si se anima durante un silencio, el silencio se acorta (la pieza que suena, en cambio, termina).
      const r = restMs(m) * restScale;
      if (r < restEnds - Date.now()) rest(r);
    }
  }
  if (active) fade(active, targetGain(active), 0.8);
}

/** Pone la música de un caso (o la quita con null). `intensity` de 0 a 1; `level` escala el volumen. */
export function playMusic(caseId: string | null, intensity = 0, lvl = 1) {
  want = caseId ? { seed: caseId, intensity: Math.max(0, Math.min(1, intensity)), level: lvl } : null;
  apply();
}

/** Música mientras el componente está montado. */
export function useMusic(caseId: string | null | undefined, intensity: number, lvl = 1) {
  const prefs = useAudioPrefs();
  const { profile } = useLocal();
  const step = Math.round(intensity * 20) / 20;
  useEffect(() => {
    playMusic(caseId ?? null, step, lvl);
  }, [caseId, step, lvl, prefs.music, profile.sound]);
  useEffect(() => () => playMusic(null), []);
}

onSpeaking((on) => {
  duck = on ? 0.3 : 1;
  if (active) fade(active, targetGain(active), on ? 0.3 : 1.5);
});

/** Se está escuchando una llamada (lib/callSound): la música casi se calla. */
export function setMusicDuck(on: boolean) {
  duck = on ? 0.06 : 1;
  if (active) fade(active, targetGain(active), on ? 0.3 : 1.5);
}

// Si iOS obliga a rehacer el contexto de audio, los reproductores van con el viejo: se rehacen y la pieza sigue.
onAudioRebuild(() => {
  const resume = active?.track && phase !== 'idle' ? { track: active.track, at: active.el.currentTime } : null;
  for (const d of decks) {
    clearTimeout(d.stopTimer);
    clearInterval(d.volTimer);
    d.el.pause();
    d.el.removeAttribute('src');
  }
  decks = [];
  active = null;
  if (resume && enabled()) void startTrack(resume.track, resume.at);
});

if (typeof window !== 'undefined') {
  // iPhone: cada <audio> tiene que sonar una vez dentro de un toque para poder sonar después sin él. En el
  // primer toque se «desbloquean» los dos con un silencio, y si una pieza no pudo empezar, empieza ahora.
  const unlocked = new WeakSet<HTMLAudioElement>();
  const onGesture = () => {
    if (!enabled()) return;
    makeDecks();
    for (const d of decks) {
      if (d === active || unlocked.has(d.el)) continue;
      unlocked.add(d.el);
      if (!d.el.getAttribute('src')) {
        d.el.src = silentWav();
        d.el
          .play()
          .then(() => {
            if (d !== active && d.el.src.startsWith('data:')) {
              d.el.pause();
              d.el.removeAttribute('src');
            }
          })
          .catch(() => unlocked.delete(d.el));
      }
    }
    if (active && (phase === 'blocked' || active.el.paused) && phase !== 'rest' && !hiddenPause) tryPlay(active);
  };
  for (const ev of ['pointerdown', 'touchend', 'keydown'] as const) window.addEventListener(ev, onGesture, { capture: true, passive: true });
  // En segundo plano el audio se suspende: la pieza se pausa y sigue donde estaba al volver.
  document.addEventListener('visibilitychange', () => {
    if (!active || phase === 'idle' || phase === 'rest') return;
    if (document.hidden) {
      hiddenPause = !active.el.paused;
      active.el.pause();
    } else if (hiddenPause) {
      hiddenPause = false;
      tryPlay(active);
    }
  });
}

/** Cómo va la investigación: de 0 a 1 según las tareas resueltas, y a tope en la votación final. */
export function musicIntensity(state: RoomState, totalTasks: number) {
  if (state.vote && !state.vote.revealedAt) return 1;
  const solved = Object.keys(state.solved).length;
  return totalTasks ? Math.min(0.95, solved / totalTasks) : 0;
}

/** Sin tele, la música suena en un solo móvil: el del primer jugador conectado (normalmente quien abrió la sala). */
export function musicHost(state: RoomState, now: number) {
  return state.players.find((p) => now - p.seenAt < HOST_STALE_MS)?.id ?? state.players[0]?.id;
}

/**
 * ¿Suena la música en este móvil? Con tele, nunca (suena allí); sin tele, solo en el del anfitrión.
 * A distancia cada uno está en su casa: suena en todos los móviles (y cada uno la calla con 🎷).
 */
export function musicHere(state: RoomState, playerId: string, now: number) {
  if (state.remote) return state.players.some((p) => p.id === playerId);
  return !tvPresent(state, now) && musicHost(state, now) === playerId;
}

// Para las pruebas automáticas.
(globalThis as any).__mcMusic = () => ({
  playing: phase !== 'idle',
  state: phase,
  seed: want?.seed ?? null,
  intensity: want?.intensity ?? 0,
  mood,
  track: active?.track?.id ?? null,
  queued: queued?.id ?? null,
  time: active ? active.el.currentTime : 0,
  gain: active?.gain ? active.gain.gain.value : null,
  recent: [...recent],
});
(globalThis as any).__mcMusicTest = {
  /** Lleva la pieza que suena a su último segundo. */
  skip() {
    if (active && Number.isFinite(active.el.duration)) active.el.currentTime = Math.max(0, active.el.duration - 1);
  },
  /** Escala los silencios (0.001 en las pruebas). */
  restScale(x: number) {
    restScale = x;
    if (phase === 'rest') rest(Math.max(0, restEnds - Date.now()) * x);
  },
};
