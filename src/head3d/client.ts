// Fase 50C: lo que usan las pantallas para pedir una cara 3D. Ligero: three.js y las cabezas se cargan solo si el
// aparato puede con ellas. Sin WebGL (o en las pruebas sin pantalla) todo sigue con el retrato dibujado.
import { useEffect, useRef, useState, type RefObject } from 'react';
import type { Person } from '../game/types';
import type { Mood } from '../ui/face';
import type { LiveLook } from '../ui/faceMotion';
import type { Now } from './pose';

export type Who = Pick<Person, 'gender' | 'avatar' | 'age' | 'outfit'>;
export interface Shot {
  kind: 'id' | 'photo' | 'booking';
  mood?: Mood;
}

let can: boolean | null = null;
/** ¿Puede este aparato con las caras 3D? */
export function canHead3d(): boolean {
  if (can !== null) return can;
  if (typeof document === 'undefined' || typeof WebGL2RenderingContext === 'undefined') return (can = false);
  try {
    // Sin tarjeta gráfica (WebGL por software) cada foto pararía la pantalla: ahí, el dibujo. `mc:heads=1` lo fuerza (pruebas).
    const force = localStorage.getItem('mc:heads') === '1';
    const gl = document.createElement('canvas').getContext('webgl2', { failIfMajorPerformanceCaveat: !force });
    // Chrome no lo cuenta como «lento»: se mira el nombre de quien dibuja.
    const info = gl?.getExtension('WEBGL_debug_renderer_info');
    const soft = /swiftshader|llvmpipe|softpipe|software|basic render/i.test(String(gl && info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : ''));
    gl?.getExtension('WEBGL_lose_context')?.loseContext();
    can = !!gl && (force || !soft);
  } catch {
    can = false;
  }
  return can;
}

const load = () => import('./studio');

const SIZES = [200, 440, 880];
/** Fotos ya reveladas en esta visita. */
const done = new Map<string, string>();
const going = new Map<string, Promise<string>>();
const KEEP = 120;

function keyOf(who: Who, shot: Shot, w: number): string {
  return [who.gender, who.avatar, who.age ?? '', who.outfit ?? '', shot.kind, shot.mood ?? 'calm', w].join('.');
}

/** El retrato quieto (una URL). Falla si no se puede: entonces vale el dibujo. */
export function headPhoto(who: Who, shot: Shot, px: number): Promise<string> {
  const w = SIZES.find((s) => s >= px * 0.9) ?? SIZES[SIZES.length - 1];
  const key = keyOf(who, shot, w);
  const hit = done.get(key);
  if (hit) return Promise.resolve(hit);
  let p = going.get(key);
  if (!p) {
    p = (canHead3d() ? load().then((m) => m.photo(key, who, shot, w)) : Promise.reject(new Error('webgl'))).then((b) => {
      const url = URL.createObjectURL(b);
      done.set(key, url);
      for (const [k, u] of done) {
        if (done.size <= KEEP) break;
        done.delete(k);
        URL.revokeObjectURL(u);
      }
      return url;
    });
    p.finally(() => going.delete(key)).catch((e) => canHead3d() && console.warn('cara 3D:', e));
    going.set(key, p);
  }
  return p;
}

/** Foto 3D para un retrato: la URL cuando está, null mientras se revela, false si no se puede (se dibuja). */
export function useHeadPhoto(who: Who, shot: Shot, size: number): string | null | false {
  const dpr = typeof window === 'undefined' ? 1 : Math.min(2, window.devicePixelRatio || 1);
  const w = SIZES.find((s) => s >= size * dpr * 0.9) ?? SIZES[SIZES.length - 1];
  const key = keyOf(who, shot, w);
  const [got, set] = useState<{ key: string; url: string | false } | null>(null);
  const ready = done.get(key);
  useEffect(() => {
    if (!canHead3d()) return;
    let on = true;
    headPhoto(who, shot, size * dpr).then(
      (url) => on && set({ key, url }),
      () => on && set({ key, url: false }),
    );
    return () => {
      on = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  if (!canHead3d()) return false;
  if (ready) return ready;
  // Al cambiar de ánimo se queda la foto anterior hasta que está la nueva.
  if (got) return got.key === key || got.url ? got.url : null;
  return null;
}

/** Lee lo que FaceRig ha escrito en el retrato. */
function readNow(el: SVGSVGElement): Now {
  const v = (k: string, d: number) => {
    const x = parseFloat(el.style.getPropertyValue(k));
    return Number.isFinite(x) ? x : d;
  };
  const c = el.classList;
  return {
    gx: v('--gx', 0),
    gy: v('--gy', 0),
    lid: v('--lid', 0),
    open: v('--open', 0),
    mw: v('--mw', 1),
    talk: c.contains('lf-talk'),
    press: c.contains('lf-press'),
    flinch: c.contains('lf-flinch'),
    brow: c.contains('lf-brow-up'),
    swallow: c.contains('lf-swallow'),
  };
}

/** La cara viva en 3D sobre un lienzo. Devuelve si ya se está moviendo. */
export function useHeadLive(cv: RefObject<HTMLCanvasElement | null>, svg: RefObject<SVGSVGElement | null>, on: boolean, who: Who, shot: Shot, look: LiveLook | null): boolean {
  const [moving, setMoving] = useState(false);
  const latest = useRef({ look, mood: shot.mood });
  latest.current = { look, mood: shot.mood };
  const key = on ? keyOf(who, { kind: shot.kind }, 0) : '';
  useEffect(() => {
    const c = cv.current;
    const s = svg.current;
    if (!key || !c || !s || !canHead3d() || c.closest('.lite') || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    let stop: (() => void) | null = null;
    let gone = false;
    load().then(
      (m) => {
        if (gone) return;
        stop = m.live(
          c,
          who,
          { kind: shot.kind, now: () => readNow(s), look: () => latest.current.look ?? { breath: 4, sway: 0.5, sweat: 0, flush: 0 }, mood: () => latest.current.mood ?? 'calm' },
          () => setMoving(true),
          () => setMoving(false),
        );
      },
      () => {},
    );
    return () => {
      gone = true;
      stop?.();
      setMoving(false);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  return moving;
}
