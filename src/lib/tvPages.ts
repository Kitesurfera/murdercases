// Tablón por páginas: cuando el tablón es un iPad o un ordenador (no una tele), las pistas se reparten en varias
// páginas más grandes, con la cronología y el equipo en las suyas. Pasan solas y también se deslizan con el dedo
// o el ratón. En una tele no hay con qué deslizar: allí sigue todo en una sola página.
import { useState } from 'react';
import type { Pt } from './tvLayout';
import { isSmartTv } from './tvDevice';

export type TvPage = { kind: 'board'; index: number; from: number; to: number } | { kind: 'timeline' } | { kind: 'team' };

/** Notas por página: con pocas, cada una se lee de lejos. */
export const BOARD_PER_PAGE = { landscape: 8, portrait: 6 } as const;
/** Cada página se queda este tiempo; si alguien la ha pasado a mano, el doble y un poco más. */
export const AUTO_MS = 15_000;
export const PAUSE_MS = 40_000;

/** Las páginas: las del tablón (de la pista más nueva a la más vieja), la cronología si ya está abierta y el equipo. */
export function tvPages(clues: number, perPage: number, timeline: boolean): TvPage[] {
  const n = Math.max(1, Math.ceil(clues / perPage));
  const out: TvPage[] = Array.from({ length: n }, (_, i) => ({ kind: 'board' as const, index: i, from: i * perPage, to: Math.min(clues, (i + 1) * perPage) }));
  if (timeline) out.push({ kind: 'timeline' });
  out.push({ kind: 'team' });
  return out;
}

/** A qué página lleva un deslizamiento de `dx` (px del escenario, positivo hacia la derecha) en una página de ancho `w`. */
export function swipeTarget(page: number, pages: number, dx: number, w: number): number {
  const min = Math.min(140, w * 0.12);
  if (dx <= -min) return Math.min(pages - 1, page + 1);
  if (dx >= min) return Math.max(0, page - 1);
  return page;
}

/** Hilo tendido por encima de todo, de la chincheta a la ficha, con la comba de un hilo de verdad. */
export function sagPath(a: Pt, b: Pt): string {
  const d = Math.hypot(b.x - a.x, b.y - a.y);
  const sag = Math.min(70, d * 0.12);
  const mx = (a.x + b.x) / 2;
  const my = (a.y + b.y) / 2 + sag;
  const f = (n: number) => Math.round(n * 10) / 10;
  return `M${f(a.x)},${f(a.y)} Q${f(mx)},${f(my)} ${f(b.x)},${f(b.y)}`;
}

const PAGED_KEY = 'mc:tv:paged';

/** ¿Tablón por páginas en esta pantalla? Por defecto, sí en un iPad o un ordenador (aunque se haya dicho «Esta
 *  pantalla es la tele»: con ratón o con el dedo se puede deslizar) y no en una Smart TV, donde no hay con qué. */
export function pagedDefault(): boolean {
  try {
    const v = localStorage.getItem(PAGED_KEY);
    if (v !== null) return v === '1';
  } catch {
    /* sin almacenamiento */
  }
  return !isSmartTv();
}

export function usePagedBoard(): [boolean, (v: boolean) => void] {
  const [on, setOn] = useState(pagedDefault);
  const set = (v: boolean) => {
    setOn(v);
    try {
      localStorage.setItem(PAGED_KEY, v ? '1' : '0');
    } catch {
      /* sin almacenamiento */
    }
  };
  return [on, set];
}
