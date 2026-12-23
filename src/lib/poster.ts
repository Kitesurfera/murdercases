// El cartel del caso (Tele 3): una imagen de 1080×1620, como el póster de una película, para guardarla al
// terminar: el culpable con el sello, el título, el equipo como reparto, estrellas, tiempo y fecha.
// Se dibuja en un lienzo con las tipografías de la app; el retrato sale del mismo SVG que en la partida.
import { createElement } from 'react';
import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';
import type { Case, Person, RoomState } from '../game/types';
import { fmt, type Strings } from '../i18n/strings';
import { formatDuration } from '../i18n';
import { Portrait } from '../ui/Portrait';
import { faceOf } from '../ui/face';
import { headPhoto } from '../head3d/client';
import { PLAYER_COLORS } from '../ui/Art';

export const POSTER_W = 1080;
export const POSTER_H = 1620;

export const HEAD = '"Bebas Neue", "Arial Narrow", sans-serif';
export const TYPE = '"Special Elite", "Courier New", monospace';
export const MONO = '"Courier Prime", "Courier New", monospace';

/** El retrato de la ficha policial como SVG suelto (para dibujarlo en el lienzo). */
export function portraitSvg(p: Pick<Person, 'gender' | 'avatar' | 'age' | 'outfit'>, mood: 'calm' | 'nervous' | 'angry'): string {
  const div = document.createElement('div');
  const root = createRoot(div);
  flushSync(() =>
    root.render(
      createElement(
        'svg',
        { xmlns: 'http://www.w3.org/2000/svg', viewBox: '0 0 100 110', width: 500, height: 550 },
        createElement(Portrait, { f: faceOf(p), uid: `poster${p.avatar}`, mood, placard: String((p.avatar % 9000) + 1000) }),
      ),
    ),
  );
  const html = div.innerHTML;
  root.unmount();
  return html;
}

/** El retrato para el cartel y la tarjeta: la foto 3D (fase 50) o, si el aparato no puede, el dibujo. */
export async function portraitImage(p: Pick<Person, 'gender' | 'avatar' | 'age' | 'outfit'>, mood: 'calm' | 'nervous' | 'angry'): Promise<HTMLImageElement | HTMLCanvasElement> {
  try {
    const photo = await loadImage(await headPhoto(p, { kind: 'booking', mood }, 880));
    const cv = document.createElement('canvas');
    cv.width = 880;
    cv.height = 968;
    const g = cv.getContext('2d')!;
    g.drawImage(photo, 0, 0, 880, 968);
    g.fillStyle = '#d8d2c2';
    g.fillRect(273, 836, 334, 97);
    g.fillStyle = '#111';
    g.font = `56px ${MONO}`;
    g.textAlign = 'center';
    g.fillText(String((p.avatar % 9000) + 1000), 440, 904);
    return cv;
  } catch {
    return loadImage(`data:image/svg+xml;charset=utf-8,${encodeURIComponent(portraitSvg(p, mood))}`);
  }
}

export function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((res, rej) => {
    const img = new Image();
    img.onload = () => res(img);
    img.onerror = () => rej(new Error('img'));
    img.src = src;
  });
}

/** Números pseudoaleatorios repetibles (la lluvia y el grano del cartel salen siempre iguales para una sala). */
export function rng(seed: string) {
  let h = 2166136261;
  for (const ch of seed) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  return () => {
    h = Math.imul(h ^ (h >>> 15), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    return ((h ^= h >>> 16) >>> 0) / 4294967296;
  };
}

/** Texto en una caja: baja el tamaño hasta que cabe en `maxLines` renglones de `width`. */
export function fitLines(ctx: CanvasRenderingContext2D, text: string, family: string, size: number, min: number, width: number, maxLines: number) {
  for (let px = size; px >= min; px -= 2) {
    ctx.font = `${px}px ${family}`;
    const lines = wrap(ctx, text, width);
    if (lines.length <= maxLines) return { px, lines };
  }
  ctx.font = `${min}px ${family}`;
  return { px: min, lines: wrap(ctx, text, width).slice(0, maxLines) };
}

export function wrap(ctx: CanvasRenderingContext2D, text: string, width: number): string[] {
  const out: string[] = [];
  let line = '';
  for (const w of text.split(/\s+/)) {
    const next = line ? `${line} ${w}` : w;
    if (ctx.measureText(next).width > width && line) {
      out.push(line);
      line = w;
    } else line = next;
  }
  if (line) out.push(line);
  return out;
}

/** Letras espaciadas a mano (no todos los navegadores tienen `letterSpacing` en el lienzo). */
export function spaced(ctx: CanvasRenderingContext2D, text: string, cx: number, y: number, gap: number) {
  const chars = [...text];
  const w = chars.reduce((a, ch) => a + ctx.measureText(ch).width, 0) + gap * (chars.length - 1);
  let x = cx - w / 2;
  ctx.textAlign = 'left';
  for (const ch of chars) {
    ctx.fillText(ch, x, y);
    x += ctx.measureText(ch).width + gap;
  }
  ctx.textAlign = 'center';
}

export interface PosterInfo {
  c: Case;
  state: RoomState;
  s: Strings;
  lang: string;
}

/** Dibuja el cartel y lo devuelve como PNG. */
export async function makePoster({ c, state, s, lang }: PosterInfo): Promise<Blob> {
  const r = state.result;
  const solved = !!r?.solved;
  const culprit = c.suspects.find((x) => x.id === c.solution.suspectId)!;
  await Promise.all(
    [`80px ${HEAD}`, `40px ${TYPE}`, `30px ${MONO}`].map((f) => document.fonts?.load(f).catch(() => undefined)),
  );
  const portrait = await portraitImage(culprit, solved ? 'nervous' : 'calm');

  const cv = document.createElement('canvas');
  cv.width = POSTER_W;
  cv.height = POSTER_H;
  const ctx = cv.getContext('2d')!;
  const rand = rng(`${state.code}:${c.id}`);
  const W = POSTER_W;
  const H = POSTER_H;

  // Fondo: noche, foco detrás del retrato, lluvia y viñeta.
  const bg = ctx.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, '#07080c');
  bg.addColorStop(0.55, '#141018');
  bg.addColorStop(1, '#22090d');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);
  const spot = ctx.createRadialGradient(W / 2, 560, 40, W / 2, 560, 620);
  spot.addColorStop(0, '#f2c23033');
  spot.addColorStop(1, '#00000000');
  ctx.fillStyle = spot;
  ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = '#9fb3c826';
  ctx.lineWidth = 2;
  for (let i = 0; i < 170; i++) {
    const x = rand() * W;
    const y = rand() * H;
    const l = 30 + rand() * 70;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x - l * 0.18, y + l);
    ctx.stroke();
  }

  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';

  // Arriba: «Murdercase presenta».
  ctx.fillStyle = '#c9bfae';
  ctx.font = `38px ${HEAD}`;
  spaced(ctx, s.opening.presents.toUpperCase(), W / 2, 92, 9);

  // El retrato, con su marco de ficha y el sello.
  const pw = 520;
  const ph = 572;
  const px = (W - pw) / 2;
  const py = 140;
  ctx.save();
  ctx.shadowColor = '#000c';
  ctx.shadowBlur = 50;
  ctx.fillStyle = '#d8d2c2';
  ctx.fillRect(px - 16, py - 16, pw + 32, ph + 32);
  ctx.restore();
  ctx.drawImage(portrait, px, py, pw, ph);
  ctx.save();
  ctx.translate(W / 2, py + ph * 0.62);
  ctx.rotate((-12 * Math.PI) / 180);
  const stamp = s.finale.guilty.toUpperCase();
  ctx.font = `132px ${HEAD}`;
  const sw = ctx.measureText(stamp).width + 70;
  ctx.globalAlpha = 0.9;
  ctx.strokeStyle = '#e0303f';
  ctx.fillStyle = '#e0303f';
  ctx.lineWidth = 12;
  ctx.strokeRect(-sw / 2, -96, sw, 150);
  ctx.fillText(stamp, 0, 40);
  // Tinta gastada: agujeros al azar en el sello.
  ctx.globalCompositeOperation = 'destination-out';
  ctx.globalAlpha = 1;
  for (let i = 0; i < 260; i++) {
    ctx.beginPath();
    ctx.arc((rand() - 0.5) * sw, -96 + rand() * 150, 1 + rand() * 3.2, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
  // Los agujeros del sello también se llevan el retrato: se vuelve a pintar debajo.
  ctx.save();
  ctx.globalCompositeOperation = 'destination-over';
  ctx.drawImage(portrait, px, py, pw, ph);
  ctx.fillStyle = '#d8d2c2';
  ctx.fillRect(px - 16, py - 16, pw + 32, ph + 32);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);
  ctx.restore();

  ctx.fillStyle = '#f2e9d8';
  ctx.font = `40px ${TYPE}`;
  ctx.fillText(culprit.name, W / 2, py + ph + 70);

  // El título, en grande.
  let y = py + ph + 150;
  ctx.fillStyle = '#f2c230';
  const title = fitLines(ctx, c.title.toUpperCase(), HEAD, 150, 70, W - 120, 2);
  ctx.font = `${title.px}px ${HEAD}`;
  for (const l of title.lines) {
    y += title.px * 0.82;
    ctx.fillText(l, W / 2, y);
  }
  ctx.fillStyle = '#d9cfbd';
  const tag = fitLines(ctx, c.tagline, TYPE, 34, 24, W - 160, 2);
  ctx.font = `${tag.px}px ${TYPE}`;
  y += 26;
  for (const l of tag.lines) {
    y += tag.px * 1.25;
    ctx.fillText(l, W / 2, y);
  }

  // El reparto: el equipo, con el color de cada uno.
  y += 70;
  ctx.fillStyle = '#9a9184';
  ctx.font = `30px ${HEAD}`;
  spaced(ctx, s.poster.starring.toUpperCase(), W / 2, y, 6);
  const names = state.players.map((p) => p.name.toUpperCase());
  const cast = fitLines(ctx, names.join('   ·   '), HEAD, 64, 36, W - 120, 2);
  ctx.font = `${cast.px}px ${HEAD}`;
  for (const l of cast.lines) {
    y += cast.px * 0.95;
    // Cada nombre con su color: se dibuja palabra a palabra.
    const parts = l.split('   ·   ');
    const sep = '   ·   ';
    const total = ctx.measureText(l).width;
    let x = W / 2 - total / 2;
    ctx.textAlign = 'left';
    parts.forEach((name, k) => {
      const p = state.players.find((pl) => pl.name.toUpperCase() === name);
      ctx.fillStyle = p ? PLAYER_COLORS[p.color] : '#f2e9d8';
      ctx.fillText(name, x, y);
      x += ctx.measureText(name).width;
      if (k < parts.length - 1) {
        ctx.fillStyle = '#6d665c';
        ctx.fillText(sep, x, y);
        x += ctx.measureText(sep).width;
      }
    });
    ctx.textAlign = 'center';
  }

  // Los créditos de un póster (cada rol con su jugador), justo debajo del reparto y sin llegar a las
  // estrellas: si no caben, se achican; si ni así, no se ponen.
  const roles = state.players
    .flatMap((p) => p.roles.map((role) => `${s.roles[role].toUpperCase()} ${p.name.toUpperCase()}`))
    .join('  ·  ');
  const avail = H - 225 - (y + 24);
  for (let px = 28; px >= 18; px -= 2) {
    ctx.font = `${px}px ${HEAD}`;
    const lines = wrap(ctx, roles, W - 160);
    if (lines.length > 3 || lines.length * px * 1.15 > avail) continue;
    ctx.fillStyle = '#7d7568';
    let cy = y + 24;
    for (const l of lines) {
      cy += px * 1.15;
      ctx.fillText(l, W / 2, cy);
    }
    break;
  }

  ctx.font = `64px ${HEAD}`;
  ctx.fillStyle = '#f2c230';
  const stars = r ? '★'.repeat(r.stars) + '☆'.repeat(Math.max(0, 3 - r.stars)) : '';
  ctx.fillText(stars, W / 2, H - 160);

  ctx.font = `46px ${HEAD}`;
  ctx.fillStyle = solved ? '#80ed99' : '#e0303f';
  spaced(ctx, (solved ? s.poster.closed : s.poster.open).toUpperCase(), W / 2, H - 104, 8);

  const date = new Date(state.endedAt ?? Date.now()).toLocaleDateString(lang, { day: 'numeric', month: 'long', year: 'numeric' });
  ctx.font = `24px ${MONO}`;
  ctx.fillStyle = '#9a9184';
  // La ficha: expediente, tiempo, fecha y la dirección del juego (si no cabe, sin la dirección).
  const parts = [fmt(s.poster.file, { code: state.code }), r ? formatDuration(r.timeMs) : '', date].filter(Boolean);
  let meta = [...parts, location.host].join('  ·  ');
  if (ctx.measureText(meta).width > W - 100) meta = parts.join('  ·  ');
  for (let px = 24; px > 16 && ctx.measureText(meta).width > W - 100; px -= 2) ctx.font = `${px - 2}px ${MONO}`;
  ctx.fillText(meta, W / 2, H - 56);

  // Grano de película por encima de todo.
  for (let i = 0; i < 9000; i++) {
    ctx.fillStyle = rand() < 0.5 ? '#ffffff0d' : '#0000001a';
    ctx.fillRect(rand() * W, rand() * H, 2, 2);
  }
  // Viñeta.
  const vig = ctx.createRadialGradient(W / 2, H / 2, H * 0.35, W / 2, H / 2, H * 0.78);
  vig.addColorStop(0, '#00000000');
  vig.addColorStop(1, '#000000b3');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, W, H);

  return new Promise((res, rej) => cv.toBlob((b) => (b ? res(b) : rej(new Error('blob'))), 'image/png'));
}

/** Nombre del archivo del cartel. */
export const posterName = (c: Case, code: string) =>
  `murdercase-${c.title
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')}-${code}.png`;
