// El visor de la cámara de fotos (fase 45A), común al visor 3D y a la lente RA (fase 45C): el encuadre encima del
// lienzo, la altura de la cámara, la distancia a lo que hay en el centro, la inclinación y qué plano saldría.
import { judgePhoto } from '../game/photo';
import type { Lang } from '../game/types';
import type { Strings } from '../i18n/strings';
import type { SceneViewer } from './sceneViewer';

export interface FinderText {
  s: Strings;
  f: (t: string, vars: Record<string, string | number>) => string;
  lang: Lang;
}

/** Coloca el encuadre (`el`) sobre el lienzo y, unas pocas veces por segundo, pone sus lecturas. */
export function updateFinder(el: HTMLElement | null, v: SceneViewer, half: number, flash: boolean, t: FinderText, last: { at: number }) {
  const rect = v.frameRect();
  if (!el || !rect) return;
  const c = v.renderer.domElement;
  el.style.transform = `translate(${(c.offsetLeft + rect.x).toFixed(1)}px, ${(c.offsetTop + rect.y).toFixed(1)}px)`;
  el.style.width = `${rect.w.toFixed(1)}px`;
  el.style.height = `${rect.h.toFixed(1)}px`;
  // Las lecturas cuestan un rayo por la escena: unas pocas veces por segundo basta.
  const now = performance.now();
  if (now - last.at < 160) return;
  last.at = now;
  const { s, f, lang } = t;
  const info = v.lensInfo();
  const m1 = (x: number) => new Intl.NumberFormat(lang, { minimumFractionDigits: 1, maximumFractionDigits: 1 }).format(x);
  const parts = [`${info.mm} mm`, f(s.cam.height, { m: `${m1(info.height)} m` })];
  if (info.dist !== null) parts.push(f(s.cam.dist, { m: `${m1(info.dist)} m` }));
  parts.push(f(s.cam.tilt, { d: Math.round(info.tilt) }));
  const read = el.querySelector<HTMLElement>('.dv-read');
  if (read) read.textContent = parts.join(' · ');
  const spec = v.photoSpec(flash, false);
  const kind = el.querySelector<HTMLElement>('.dv-kind');
  if (kind && spec) {
    const j = judgePhoto({ ...spec, id: 'live' }, half);
    kind.textContent = j.n === null ? '—' : j.kind === 'general' ? s.cam.general : f(s.cam.ofMarker, { kind: s.cam[j.kind], n: j.n });
    kind.dataset.kind = j.kind;
    // Perpendicular: la burbuja del nivel se pone verde
    el.dataset.level = info.tilt <= 15 ? '1' : '0';
  }
}
