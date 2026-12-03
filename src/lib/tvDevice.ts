// La tele como aparato: escenario de 1920×1080 que se escala a cualquier pantalla, pantalla completa,
// que no se apague, modo ligero para Smart TV lentas y mando a distancia (flechas + OK).
import { useEffect, useState, type RefObject } from 'react';

export const STAGE_W = 1920;
export const STAGE_H = 1080;

/** Navegadores de Smart TV y similares: suelen ir justos de potencia. */
export function isSmartTv(ua = typeof navigator === 'undefined' ? '' : navigator.userAgent): boolean {
  return /SMART-TV|SmartTV|SMART TV|Tizen|Web0S|webOS|NetCast|HbbTV|BRAVIA|VIDAA|AFT[A-Z]|CrKey|GoogleTV|Android TV|AndroidTV|Viera|Roku|PlayStation|Xbox/i.test(ua);
}

const LITE_KEY = 'mc:tvlite';

/** Modo ligero: sin animaciones ni sombras. Por defecto, activado en las Smart TV. */
export function useTvLite(): [boolean, (v: boolean) => void] {
  const [lite, setLite] = useState(() => {
    try {
      const v = localStorage.getItem(LITE_KEY);
      if (v !== null) return v === '1';
    } catch {
      /* sin almacenamiento */
    }
    return isSmartTv() || new URLSearchParams(location.search).has('lite');
  });
  const set = (v: boolean) => {
    setLite(v);
    try {
      localStorage.setItem(LITE_KEY, v ? '1' : '0');
    } catch {
      /* sin almacenamiento */
    }
  };
  return [lite, set];
}

/** Escala del escenario para que quepa entero (con bandas si la pantalla no es 16:9). */
export function useStageScale(): number {
  const calc = () => Math.min(window.innerWidth / STAGE_W, window.innerHeight / STAGE_H);
  const [k, setK] = useState(calc);
  useEffect(() => {
    const on = () => setK(calc());
    window.addEventListener('resize', on);
    window.visualViewport?.addEventListener('resize', on);
    return () => {
      window.removeEventListener('resize', on);
      window.visualViewport?.removeEventListener('resize', on);
    };
  }, []);
  return k;
}

type FsDoc = Document & { webkitFullscreenElement?: Element; webkitExitFullscreen?: () => void };
type FsEl = HTMLElement & { webkitRequestFullscreen?: () => void };

export function fullscreenSupported(): boolean {
  const el = document.documentElement as FsEl;
  return !!(el.requestFullscreen || el.webkitRequestFullscreen);
}

export function toggleFullscreen() {
  const d = document as FsDoc;
  const el = document.documentElement as FsEl;
  if (d.fullscreenElement || d.webkitFullscreenElement) (d.exitFullscreen?.bind(d) ?? d.webkitExitFullscreen?.bind(d))?.();
  else (el.requestFullscreen?.bind(el) ?? el.webkitRequestFullscreen?.bind(el))?.();
}

export function useIsFullscreen(): boolean {
  const get = () => !!((document as FsDoc).fullscreenElement || (document as FsDoc).webkitFullscreenElement);
  const [on, setOn] = useState(get);
  useEffect(() => {
    const u = () => setOn(get());
    document.addEventListener('fullscreenchange', u);
    document.addEventListener('webkitfullscreenchange', u);
    return () => {
      document.removeEventListener('fullscreenchange', u);
      document.removeEventListener('webkitfullscreenchange', u);
    };
  }, []);
  return on;
}

/** Que la pantalla no se apague mientras la tele está abierta (si el navegador lo permite). */
export function useWakeLock(active: boolean) {
  useEffect(() => {
    const nav = navigator as Navigator & { wakeLock?: { request: (t: 'screen') => Promise<{ release: () => Promise<void> }> } };
    if (!active || !nav.wakeLock) return;
    let lock: { release: () => Promise<void> } | null = null;
    let alive = true;
    const take = () => {
      if (document.visibilityState !== 'visible') return;
      nav.wakeLock!
        .request('screen')
        .then((l) => {
          if (alive) lock = l;
          else l.release().catch(() => {});
        })
        .catch(() => {});
    };
    take();
    document.addEventListener('visibilitychange', take);
    return () => {
      alive = false;
      document.removeEventListener('visibilitychange', take);
      lock?.release().catch(() => {});
    };
  }, [active]);
}

/** Sin tocar el ratón ni el mando durante `ms`, los controles se esconden. */
export function useIdle(ms = 4000): boolean {
  const [idle, setIdle] = useState(false);
  useEffect(() => {
    let t: ReturnType<typeof setTimeout>;
    const wake = () => {
      setIdle(false);
      clearTimeout(t);
      t = setTimeout(() => setIdle(true), ms);
    };
    wake();
    const evs = ['pointermove', 'pointerdown', 'keydown', 'focusin'] as const;
    for (const e of evs) window.addEventListener(e, wake);
    return () => {
      clearTimeout(t);
      for (const e of evs) window.removeEventListener(e, wake);
    };
  }, [ms]);
  return idle;
}

/** Mando a distancia: las flechas pasan de un control a otro ([data-tvnav]) y OK lo pulsa. */
export function useRemoteNav(root: RefObject<HTMLElement | null>, onBack?: () => void) {
  useEffect(() => {
    const on = (e: KeyboardEvent) => {
      if (e.key === 'Escape' || e.key === 'GoBack' || e.key === 'BrowserBack') {
        if (onBack) {
          onBack();
          e.preventDefault();
        }
        return;
      }
      const dir = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
      if (!dir || !root.current) return;
      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA') && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) return;
      const items = [...root.current.querySelectorAll<HTMLElement>('[data-tvnav]')].filter((el) => !(el as HTMLButtonElement).disabled && el.offsetParent !== null);
      if (!items.length) return;
      const i = items.indexOf(document.activeElement as HTMLElement);
      const next = i < 0 ? items[0] : items[(i + dir + items.length) % items.length];
      next.focus();
      e.preventDefault();
    };
    window.addEventListener('keydown', on);
    return () => window.removeEventListener('keydown', on);
  }, [root, onBack]);
}

/**
 * Baja la letra de cada elemento hasta que su texto quepa en su caja (sin pasar de `min` px). Si ni así
 * cabe, lo marca con `.clip` para que se desvanezca por abajo en vez de cortarse en seco.
 */
export function fitText(els: Iterable<HTMLElement>, min: number) {
  for (const el of els) {
    el.style.fontSize = '';
    el.classList.remove('clip');
    let size = parseFloat(getComputedStyle(el).fontSize);
    while (el.scrollHeight > el.clientHeight + 1 && size > min) {
      size = Math.max(min, size - 1.5);
      el.style.fontSize = `${size}px`;
    }
    if (el.scrollHeight > el.clientHeight + 1) el.classList.add('clip');
  }
}

/** Vuelve a ajustar cuando llegan las fuentes (la máquina de escribir ocupa más que la de reserva). */
export function onFontsReady(fn: () => void): () => void {
  let alive = true;
  document.fonts?.ready.then(() => alive && fn()).catch(() => {});
  return () => {
    alive = false;
  };
}
