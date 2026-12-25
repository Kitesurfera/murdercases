// Las pantallas, cada una en su descarga: quien entra con el QR no baja la portada, ni la tele baja las herramientas.
import { lazy, type ComponentType } from 'react';

const auth = () => import('./Auth');
const home = () => import('./Home');
const room = () => import('./Room');
const tv = () => import('./Tv');
const cards = () => import('./CardSheet');
const notes = () => import('../ui/Notes');
export const loadPlay = () => import('./Play');

const pick = <M, K extends keyof M>(load: () => Promise<M>, k: K) =>
  lazy(() => load().then((m) => ({ default: m[k] as M[K] & ComponentType<any> })));

export const screens = {
  Auth: pick(auth, 'Auth'),
  Home: pick(home, 'Home'),
  Room: pick(room, 'Room'),
  Shell: pick(room, 'Shell'),
  Tv: pick(tv, 'Tv'),
  TvEnter: pick(tv, 'TvEnter'),
  CardSheet: pick(cards, 'CardSheet'),
  NotesFab: pick(notes, 'NotesFab'),
};

/** Lo que va a hacer falta en un momento, bajándose mientras tanto. */
export const prefetchRoom = () => void Promise.all([room(), loadPlay()]).catch(() => {});

/** Si se publicó una versión nueva con la app abierta, sus archivos viejos ya no están: se vuelve a cargar (una vez por
 *  minuto como mucho). La partida sigue donde estaba, porque vive en el servidor o en este móvil. */
export function reloadOnStaleChunks() {
  window.addEventListener('vite:preloadError', (e) => {
    try {
      const last = Number(sessionStorage.getItem('mc:stale') ?? 0);
      if (!navigator.onLine || Date.now() - last < 60_000) return;
      sessionStorage.setItem('mc:stale', String(Date.now()));
    } catch {
      return;
    }
    e.preventDefault();
    location.reload();
  });
}
