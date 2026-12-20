// La tele como aparato: escenario de 1920×1080 que se escala a cualquier pantalla, pantalla completa,
// que no se apague, modo ligero para Smart TV lentas y mando a distancia (flechas + OK).
import { useEffect, useState, type RefObject } from 'react';

export const STAGE_W = 1920;
export const STAGE_H = 1080;

/** Navegadores de Smart TV y similares (Samsung, LG, Sony, Philips, Hisense, Fire TV, Android TV, Chromecast,
 *  consolas…): suelen ir justos de potencia y nadie inicia sesión en ellos. */
export function isSmartTv(ua = typeof navigator === 'undefined' ? '' : navigator.userAgent): boolean {
  // Un móvil o una tableta de esas marcas (Hisense, Xiaomi…) no es una tele.
  if (/Mobile|iPhone|iPad/i.test(ua) && !/SMART-TV|SmartTV|Web0S/i.test(ua)) return false;
  return /TV Safari|SMART-TV|SmartTV|SMART TV|Tizen|Web0S|webOS|NetCast|LG Browser|HbbTV|BRAVIA|SonyDTV|VIDAA|Hisense|NETTV|NetTV|TPVision|Opera TV|OMI\/|SmartHub|Large Screen|AFT[A-Z]|Fire TV|CrKey|GoogleTV|Google TV|Android TV|AndroidTV|SHIELD Android TV|Mi TV|MiTV|BeyondTV|Viera|Roku|AppleTV|PlayStation|Xbox|; TV;/i.test(ua);
}

const DEVICE_KEY = 'mc:device';

/** ¿Este aparato es la tele? Por su navegador o porque alguien lo dijo («Esta pantalla es la tele» / «No es una tele»).
 *  Una tele no inicia sesión: hace de tablón para todos (`/tv`). */
export function isTvDevice(): boolean {
  try {
    const v = localStorage.getItem(DEVICE_KEY);
    if (v === 'tv') return true;
    if (v === 'other') return false;
  } catch {
    /* sin almacenamiento */
  }
  return isSmartTv();
}

export function setTvDevice(tv: boolean) {
  try {
    localStorage.setItem(DEVICE_KEY, tv ? 'tv' : 'other');
  } catch {
    /* sin almacenamiento */
  }
}

/** Un móvil (no un portátil, tableta ni tele): no se le ofrece hacer de tele en el acceso. */
export function isPhone(ua = typeof navigator === 'undefined' ? '' : navigator.userAgent): boolean {
  return /iPhone|iPod|Android.*Mobile|Mobile.*Android|Windows Phone/i.test(ua);
}

const LAST_KEY = 'mc:tv:last';

/** La última sala que enseñó esta tele (para ofrecer volver a ella). */
export function lastTvRoom(): string | null {
  try {
    const v = JSON.parse(localStorage.getItem(LAST_KEY) ?? 'null') as { code: string; at: number } | null;
    return v && Date.now() - v.at < 8 * 3600_000 ? v.code : null;
  } catch {
    return null;
  }
}
export function setLastTvRoom(code: string | null) {
  try {
    if (code) localStorage.setItem(LAST_KEY, JSON.stringify({ code, at: Date.now() }));
    else localStorage.removeItem(LAST_KEY);
  } catch {
    /* sin almacenamiento */
  }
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

const OPENING_KEY = 'mc:tv:opening';

/** Apertura de película al empezar (Tele 3): activada salvo que esta tele la haya quitado. */
export function useTvOpening(): [boolean, (v: boolean) => void] {
  const [on, setOn] = useState(() => {
    try {
      return localStorage.getItem(OPENING_KEY) !== '0';
    } catch {
      return true;
    }
  });
  const set = (v: boolean) => {
    setOn(v);
    try {
      localStorage.setItem(OPENING_KEY, v ? '1' : '0');
    } catch {
      /* sin almacenamiento */
    }
  };
  return [on, set];
}

/** Una vez por partida y aparato, aunque se recargue (la apertura, la reconstrucción). */
export function oncePerRoom(key: string): boolean {
  try {
    if (sessionStorage.getItem(key)) return false;
    sessionStorage.setItem(key, '1');
  } catch {
    /* sin sessionStorage: se enseña igual */
  }
  return true;
}

export interface Stage {
  /** Escala del escenario a la pantalla. */
  k: number;
  /** Tamaño del escenario en sus propios píxeles. */
  w: number;
  h: number;
  /** Pantalla en vertical (iPad de pie): tablón arriba y paneles debajo. */
  portrait: boolean;
}

/**
 * Escenario según la forma de la pantalla. En horizontal mide 1920 de ancho y crece hacia abajo en
 * pantallas más altas que 16:9 (un iPad es 4:3), para no dejar bandas negras; en vertical mide 1200 de
 * ancho. Siempre cabe entero.
 */
export function stageFor(vw: number, vh: number): Stage {
  if (vh > vw * 1.05) {
    const w = 1200;
    const h = Math.round(Math.min(2200, Math.max(1500, (w * vh) / vw)));
    return { w, h, k: Math.min(vw / w, vh / h), portrait: true };
  }
  const w = STAGE_W;
  const h = Math.round(Math.min(1500, Math.max(STAGE_H, (w * vh) / vw)));
  return { w, h, k: Math.min(vw / w, vh / h), portrait: false };
}

export function useStage(): Stage {
  const calc = () => stageFor(window.innerWidth, window.innerHeight);
  const [st, setSt] = useState(calc);
  useEffect(() => {
    const on = () => setSt(calc());
    window.addEventListener('resize', on);
    window.visualViewport?.addEventListener('resize', on);
    return () => {
      window.removeEventListener('resize', on);
      window.visualViewport?.removeEventListener('resize', on);
    };
  }, []);
  return st;
}

/** iPad (también el iPadOS que se hace pasar por Mac) y tabletas Android. */
export function isTablet(ua = typeof navigator === 'undefined' ? '' : navigator.userAgent, touch = typeof navigator === 'undefined' ? 0 : navigator.maxTouchPoints ?? 0): boolean {
  // Android TV también dice «Android» sin «Mobile»: es una tele, no una tableta.
  if (isSmartTv(ua)) return false;
  if (/iPad/.test(ua)) return true;
  if (/Macintosh/.test(ua) && touch > 1) return true;
  return /Android/.test(ua) && !/Mobile/.test(ua);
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
      // Con una ventana encima (ayuda, apertura, reconstrucción), las flechas solo se mueven dentro de ella.
      const modal = [...root.current.querySelectorAll<HTMLElement>('[aria-modal="true"]')].pop();
      const items = [...(modal ?? root.current).querySelectorAll<HTMLElement>('[data-tvnav]')].filter((el) => !(el as HTMLButtonElement).disabled && el.offsetParent !== null);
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
  // No cabe si se sale por abajo o si una palabra larga se sale por el lado (donde no se parten las palabras).
  const over = (el: HTMLElement) => el.scrollHeight > el.clientHeight + 1 || el.scrollWidth > el.clientWidth + 1;
  for (const el of els) {
    el.style.fontSize = '';
    el.classList.remove('clip');
    let size = parseFloat(getComputedStyle(el).fontSize);
    while (over(el) && size > min) {
      size = Math.max(min, size - 1.5);
      el.style.fontSize = `${size}px`;
    }
    if (over(el)) el.classList.add('clip');
  }
}

/** Quita el recorte de `clampClipped` antes de volver a medir. */
export function unclamp(el: HTMLElement, target: HTMLElement = el) {
  target.style.webkitLineClamp = '';
  target.style.maxHeight = '';
  target.classList.remove('clamp');
}

/**
 * Si un texto no cabe ni con la letra más pequeña (`clip` de `fitText`), se corta en la última línea entera con
 * «…» (clase `clamp`). La altura se queda en las líneas enteras: el recorte con «…» no esconde las de después.
 * Si la caja tiene relleno, el recorte va en un texto de dentro (`target`), para que no asome media línea por él.
 */
export function clampClipped(el: HTMLElement, target: HTMLElement = el) {
  if (!el.classList.contains('clip')) return;
  el.classList.remove('clip');
  const cs = getComputedStyle(el);
  const lh = parseFloat(cs.lineHeight) || parseFloat(cs.fontSize) * 1.2 || 18;
  const pad = parseFloat(cs.paddingTop) + parseFloat(cs.paddingBottom);
  const lines = Math.max(1, Math.floor((el.clientHeight - pad + 1) / lh));
  target.style.webkitLineClamp = String(lines);
  target.style.maxHeight = `${lines * lh}px`;
  target.classList.add('clamp');
}

/** Vuelve a ajustar cuando llegan las fuentes (la máquina de escribir ocupa más que la de reserva). */
export function onFontsReady(fn: () => void): () => void {
  let alive = true;
  document.fonts?.ready.then(() => alive && fn()).catch(() => {});
  return () => {
    alive = false;
  };
}
