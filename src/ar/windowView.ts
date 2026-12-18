// Fase 44: lo que se ve por la ventana de la habitación 3D a la hora del crimen. Ciudad (de 1929, de los
// ochenta o de hoy), campo gallego, mar con su faro o montaña nevada; de día, al atardecer o de noche, con luna,
// estrellas, nubes o el cielo cubierto. Se pinta en un lienzo: va en el GLB como una textura más.
import type * as THREE from 'three';
import { rng } from '../game/rng';
import type { Era } from './era';
import { canvasTex } from './furniture';
import type { Sky } from './sky';

type G = CanvasRenderingContext2D;

const rgb = (c: string) => {
  const p = parseInt(c.slice(1), 16);
  return [(p >> 16) & 255, (p >> 8) & 255, p & 255];
};
const mixc = (a: string, b: string, t: number) => {
  const [r1, g1, b1] = rgb(a);
  const [r2, g2, b2] = rgb(b);
  const m = (x: number, y: number) => Math.round(x + (y - x) * t);
  return `rgb(${m(r1, r2)},${m(g1, g2)},${m(b1, b2)})`;
};
const hexOf = (c: string) => {
  if (c.startsWith('#')) return c;
  const [r, g, b] = c.match(/\d+/g)!.map(Number);
  return '#' + ((r << 16) | (g << 8) | b).toString(16).padStart(6, '0');
};
const rgba = (c: string, a: number) => {
  const [r, g, b] = rgb(hexOf(c));
  return `rgba(${r},${g},${b},${a})`;
};

/** Textura de la ventana (ancho × alto en metros, para no deformar el paisaje). */
export function windowTexture(sky: Sky, era: Era, seed: number, w: number, h: number): THREE.CanvasTexture {
  const W = 512;
  const H = Math.round((512 * h) / w);
  const r = rng((seed ^ 0x51c7a9) >>> 0).next;
  return canvasTex(W, H, (g) => paint(g, sky, era, r, W, H));
}

function paint(g: G, sky: Sky, era: Era, r: () => number, W: number, H: number) {
  const { elev, overcast } = sky;
  const night = elev < -8;
  const horizonY = H * (sky.view === 'snow' ? 0.5 : sky.view === 'city' ? 0.6 : 0.56);
  // Cielo
  const grad = g.createLinearGradient(0, 0, 0, horizonY);
  grad.addColorStop(0, sky.top);
  grad.addColorStop(1, sky.horizon);
  g.fillStyle = grad;
  g.fillRect(0, 0, W, H);
  const sunX = W * (0.2 + r() * 0.6);
  // Resplandor del sol bajo (o del que se acaba de poner)
  if (elev < 14 && elev > -7 && overcast < 0.8) {
    const sy = horizonY - Math.max(0, elev / 14) * H * 0.28;
    const glow = g.createRadialGradient(sunX, sy, 4, sunX, sy, W * 0.65);
    glow.addColorStop(0, `rgba(255,214,150,${0.75 - overcast * 0.6})`);
    glow.addColorStop(0.25, `rgba(255,150,90,${0.32 - overcast * 0.25})`);
    glow.addColorStop(1, 'rgba(255,120,80,0)');
    g.fillStyle = glow;
    g.fillRect(0, 0, W, H);
    if (elev > 0) {
      g.fillStyle = '#fff4d6';
      g.shadowColor = 'rgba(255,230,170,1)';
      g.shadowBlur = 30;
      g.beginPath();
      g.arc(sunX, sy, 13, 0, Math.PI * 2);
      g.fill();
      g.shadowBlur = 0;
    }
  }
  // Estrellas (pocas en la ciudad) y luna
  if (night && overcast < 0.6) {
    const n = sky.view === 'city' ? 40 : 120;
    for (let i = 0; i < n; i++) {
      g.fillStyle = `rgba(235,240,255,${0.25 + r() * 0.65 * (1 - overcast)})`;
      const s = r() < 0.9 ? 1 : 1.8;
      g.fillRect(r() * W, r() * horizonY * 0.9, s, s);
    }
  }
  const moonX = W * (0.18 + r() * 0.64);
  const moonY = H * (0.12 + r() * 0.1);
  if (elev < 2 && overcast < 0.7 && sky.moon >= 0.15) drawMoon(g, moonX, moonY, W * 0.036, sky.moon, night ? 1 : 0.55);
  // Resplandor de las luces de la ciudad (o del pueblo) en el aire, de noche
  if (elev < -4 && sky.view !== 'snow') {
    const city = sky.view === 'city';
    const lp = g.createLinearGradient(0, horizonY - H * 0.3, 0, horizonY + H * 0.05);
    lp.addColorStop(0, 'rgba(255,150,80,0)');
    lp.addColorStop(1, `rgba(255,${city ? 150 : 170},${city ? 80 : 110},${(city ? 0.2 : 0.08) * (sky.overcast >= 1 ? 1.6 : 1)})`);
    g.fillStyle = lp;
    g.fillRect(0, horizonY - H * 0.3, W, H * 0.35);
  }
  // Nubes
  clouds(g, sky, r, W, horizonY);
  // Paisaje
  if (sky.view === 'city') city(g, sky, era, r, W, H, horizonY);
  else if (sky.view === 'sea') sea(g, sky, r, W, H, horizonY, elev > -6 ? sunX : moonX);
  else if (sky.view === 'snow') snow(g, sky, r, W, H, horizonY);
  else country(g, sky, r, W, H, horizonY);
  // Bruma de lluvia o de ventisca
  if (overcast >= 1) {
    g.fillStyle = rgba(sky.horizon, sky.snow ? 0.22 : 0.16);
    g.fillRect(0, 0, W, H);
  }
  // Reflejo en el cristal y la sombra del hueco en los bordes
  const sh = g.createLinearGradient(0, 0, W, H);
  sh.addColorStop(0.3, 'rgba(255,255,255,0)');
  sh.addColorStop(0.45, `rgba(255,255,255,${night ? 0.07 : 0.1})`);
  sh.addColorStop(0.6, 'rgba(255,255,255,0)');
  g.fillStyle = sh;
  g.fillRect(0, 0, W, H);
  const v = g.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.35, W / 2, H / 2, Math.max(W, H) * 0.75);
  v.addColorStop(0, 'rgba(0,0,0,0)');
  v.addColorStop(1, 'rgba(0,0,0,0.28)');
  g.fillStyle = v;
  g.fillRect(0, 0, W, H);
}

/** La luna en su fase: el disco, la parte en sombra y un halo. */
function drawMoon(g: G, x: number, y: number, R: number, f: number, a: number) {
  const halo = g.createRadialGradient(x, y, R, x, y, R * 6);
  halo.addColorStop(0, `rgba(200,215,255,${0.3 * a * f})`);
  halo.addColorStop(1, 'rgba(200,215,255,0)');
  g.fillStyle = halo;
  g.fillRect(x - R * 6, y - R * 6, R * 12, R * 12);
  // Solo la parte iluminada (la otra deja ver el cielo): medio disco a la derecha más una elipse (gibosa) o
  // menos una elipse (creciente).
  g.save();
  g.globalAlpha = a;
  g.fillStyle = '#f3efe2';
  const rx = Math.max(0.01, R * Math.abs(1 - 2 * f));
  if (f >= 0.5) {
    g.beginPath();
    g.arc(x, y, R, -Math.PI / 2, Math.PI / 2);
    g.fill();
    g.beginPath();
    g.ellipse(x, y, rx, R, 0, 0, Math.PI * 2);
    g.fill();
  } else {
    g.beginPath();
    g.rect(x, y - R, R + 1, 2 * R);
    g.clip();
    g.beginPath();
    g.arc(x, y, R, -Math.PI / 2, Math.PI / 2);
    g.closePath();
    g.moveTo(x + rx, y);
    g.ellipse(x, y, rx, R, 0, 0, Math.PI * 2);
    g.fill('evenodd');
  }
  // Mares (en la luna casi llena)
  if (f > 0.6) {
    g.fillStyle = 'rgba(120,125,140,0.22)';
    for (const [dx, dy, s] of [
      [0.2, -0.3, 0.32],
      [0.45, 0.15, 0.22],
      [-0.1, 0.25, 0.26],
    ]) {
      g.beginPath();
      g.arc(x + dx * R * (f > 0.9 ? 1 : 0.6) + (f > 0.9 ? 0 : R * 0.3), y + dy * R, s * R, 0, Math.PI * 2);
      g.fill();
    }
  }
  g.restore();
  g.globalAlpha = 1;
}

/** Nubes sueltas o, con el cielo cubierto, una capa gris con bandas. */
function clouds(g: G, sky: Sky, r: () => number, W: number, horizonY: number) {
  const { elev, overcast } = sky;
  const lit = elev > 12 ? '#ffffff' : elev > 0 ? '#ffc9a0' : elev > -8 ? '#c98a8e' : '#34405a';
  const shade = elev > 12 ? '#a9b3bf' : elev > 0 ? '#8a6a78' : elev > -8 ? '#4a3c58' : '#151b2a';
  if (overcast >= 1) {
    for (let i = 0; i < 26; i++) {
      const y = r() * horizonY;
      const light = r() < 0.5;
      g.fillStyle = rgba(light ? lit : shade, 0.05 + r() * 0.07);
      g.beginPath();
      g.ellipse(r() * W, y, W * (0.3 + r() * 0.5), 6 + r() * 16, 0, 0, Math.PI * 2);
      g.fill();
    }
    return;
  }
  const n = Math.round(1 + overcast * 14);
  for (let i = 0; i < n; i++) {
    const cx = r() * W;
    const cy = horizonY * (0.15 + r() * 0.7);
    const s = 18 + r() * 34 * (0.6 + overcast);
    const a = elev < -8 ? 0.45 : 0.8;
    for (let k = 0; k < 7; k++) {
      const x = cx + (r() - 0.5) * s * 3;
      const y = cy + (r() - 0.5) * s * 0.5;
      const rr = s * (0.5 + r() * 0.6);
      const cg = g.createRadialGradient(x, y - rr * 0.3, rr * 0.1, x, y, rr);
      cg.addColorStop(0, rgba(lit, a));
      cg.addColorStop(0.6, rgba(mixc(lit, shade, 0.5), a * 0.7));
      cg.addColorStop(1, rgba(shade, 0));
      g.fillStyle = cg;
      g.beginPath();
      g.ellipse(x, y, rr * 1.5, rr * 0.75, 0, 0, Math.PI * 2);
      g.fill();
    }
  }
}

const FACADE: Record<Era, string[]> = {
  old: ['#bba78b', '#a98f72', '#cbbca3', '#9e866a', '#c2a585'],
  '80s': ['#948e84', '#a8705a', '#7f7b76', '#b3a58d', '#8c6650'],
  modern: ['#cbc6bc', '#9aa4ad', '#bbad96', '#dad4c8', '#73818f'],
  rustic: ['#9a8f80', '#8a8070', '#a89c88'],
};

/** Luz de una fachada según la hora: tal cual de día, dorada al atardecer, casi negra de noche. */
function facadeLight(c: string, sky: Sky, far: boolean) {
  const { elev } = sky;
  let col: string;
  if (elev >= 25) col = mixc(c, '#ffffff', 0.05);
  else if (elev >= 15) col = mixc(c, '#ffc48a', 0.12 + (25 - elev) * 0.012);
  else if (elev >= 3) col = mixc(c, '#ff9a60', 0.25);
  else if (elev >= -8) col = mixc(c, '#1c1a26', 0.55 + (3 - elev) * 0.03);
  else col = mixc(c, '#07090e', 0.86);
  if (sky.overcast >= 1 && elev > 0) col = mixc(hexOf(col), '#8c939b', 0.3);
  return far ? mixc(hexOf(col), sky.horizon, elev > 0 ? 0.45 : 0.3) : col;
}

function windowsOn(g: G, sky: Sky, r: () => number, x: number, y: number, w: number, h: number, cw: number, rh: number, ww: number, wh: number, far: boolean, balcony: boolean) {
  const { elev } = sky;
  for (let yy = y + rh * 0.6; yy + wh < y + h; yy += rh)
    for (let xx = x + (cw - ww) / 2 + 3; xx + ww < x + w - 2; xx += cw) {
      const on = r() < sky.lit;
      if (on) {
        const warm = r() < 0.75;
        g.fillStyle = warm ? (r() < 0.5 ? '#f2c066' : '#ffd99a') : '#a9c0e0';
        g.shadowColor = g.fillStyle;
        g.shadowBlur = far ? 3 : 7;
        g.globalAlpha = 0.65 + r() * 0.35;
      } else {
        g.fillStyle = elev >= 3 ? mixc(sky.horizon, '#28303a', far ? 0.5 : 0.62) : elev >= -8 ? mixc(sky.horizon, '#121418', 0.55) : '#080a0f';
        g.globalAlpha = 1;
      }
      g.fillRect(xx, yy, ww, wh);
      g.shadowBlur = 0;
      g.globalAlpha = 1;
      if (!far && !on && elev >= 3 && r() < 0.3) {
        // Cortina o persiana a medio bajar
        g.fillStyle = 'rgba(230,220,200,0.55)';
        g.fillRect(xx, yy, ww, wh * (0.3 + r() * 0.5));
      }
      if (balcony && !far) {
        g.fillStyle = elev >= 3 ? 'rgba(30,30,34,0.8)' : 'rgba(0,0,0,0.85)';
        g.fillRect(xx - 3, yy + wh, ww + 6, 2);
        for (let k = 0; k <= 4; k++) g.fillRect(xx - 3 + (k * (ww + 5)) / 4, yy + wh - 6, 1, 6);
      }
    }
}

function city(g: G, sky: Sky, era: Era, r: () => number, W: number, H: number, horizonY: number) {
  const pal = FACADE[era];
  const { elev } = sky;
  // Fila del fondo: bloques más bajos y desvaídos; una torre o una cúpula.
  let x = -10;
  while (x < W) {
    const w = 40 + r() * 70;
    const top = horizonY - H * (0.02 + r() * 0.14);
    g.fillStyle = facadeLight(pal[Math.floor(r() * pal.length)], sky, true);
    g.fillRect(x, top, w + 1, H - top);
    windowsOn(g, sky, r, x, top, w, H - top, 12, 16, 5, 8, true, false);
    x += w;
  }
  const lx = W * (0.15 + r() * 0.7);
  g.fillStyle = facadeLight(pal[0], sky, true);
  if (era === 'old') {
    // Campanario o cúpula
    g.fillRect(lx - 10, horizonY - H * 0.26, 20, H * 0.26);
    g.beginPath();
    g.moveTo(lx - 13, horizonY - H * 0.26);
    g.lineTo(lx, horizonY - H * 0.34);
    g.lineTo(lx + 13, horizonY - H * 0.26);
    g.fill();
  } else if (era === 'modern') {
    // Torre de cristal
    const tw = 46;
    const tt = horizonY - H * 0.33;
    g.fillStyle = elev >= 3 ? mixc(sky.top, '#5a6672', 0.4) : facadeLight('#3a4450', sky, true);
    g.fillRect(lx - tw / 2, tt, tw, H - tt);
    g.fillStyle = elev >= 3 ? 'rgba(255,255,255,0.12)' : 'rgba(255,255,255,0.04)';
    for (let k = 0; k < 6; k++) g.fillRect(lx - tw / 2 + 4 + k * 7.5, tt, 1.5, H - tt);
    if (elev < 3) windowsOn(g, sky, r, lx - tw / 2, tt, tw, H - tt, 7.5, 9, 4, 5, true, false);
    g.fillStyle = elev < 0 ? '#ff3b30' : 'rgba(0,0,0,0)';
    g.fillRect(lx - 1.5, tt - 4, 3, 3);
  }
  // Fila de delante: edificios grandes con ventanas, cornisa y cosas en el tejado.
  x = -20 + r() * 20;
  while (x < W) {
    const w = 110 + r() * 120;
    const top = H * (0.36 + r() * 0.2);
    const base = mixc(pal[Math.floor(r() * pal.length)], r() < 0.5 ? '#ffffff' : '#3a3530', r() * 0.18);
    const col = facadeLight(hexOf(base), sky, false);
    g.fillStyle = col;
    g.fillRect(x, top, w + 1, H - top);
    // De día, la fachada se oscurece hacia la calle y le da el sol de lado
    if (elev >= 3) {
      const fg = g.createLinearGradient(0, top, 0, H);
      fg.addColorStop(0, 'rgba(255,255,255,0.08)');
      fg.addColorStop(1, 'rgba(20,20,30,0.28)');
      g.fillStyle = fg;
      g.fillRect(x, top, w + 1, H - top);
    }
    // Cornisa y medianera en sombra
    g.fillStyle = 'rgba(0,0,0,0.18)';
    g.fillRect(x, top, 6, H - top);
    g.fillStyle = elev >= 3 ? 'rgba(255,255,255,0.18)' : 'rgba(0,0,0,0.25)';
    g.fillRect(x - 3, top - 4, w + 6, era === 'old' ? 7 : 4);
    const cw = era === 'old' ? 34 : era === '80s' ? 26 : 30;
    windowsOn(g, sky, r, x + 6, top + 6, w - 8, H - top, cw, era === 'old' ? 46 : 36, era === 'old' ? 14 : 15, era === 'old' ? 26 : 19, false, era === 'old' || (era === '80s' && r() < 0.5));
    // Tejado: antena, chimenea o depósito de agua (siluetas)
    g.fillStyle = elev >= 3 ? mixc(base, '#2a2a30', 0.6) : '#050608';
    const k = r();
    if (k < 0.4) {
      g.fillRect(x + w * 0.3, top - 26, 1.5, 26);
      g.fillRect(x + w * 0.3 - 10, top - 22, 20, 1.5);
      g.fillRect(x + w * 0.3 - 7, top - 15, 14, 1.5);
    } else if (k < 0.75) g.fillRect(x + w * 0.65, top - 16, 10, 16);
    else {
      g.fillRect(x + w * 0.5, top - 20, 22, 14);
      g.fillRect(x + w * 0.5 + 3, top - 6, 2, 6);
      g.fillRect(x + w * 0.5 + 17, top - 6, 2, 6);
    }
    x += w + 2 + r() * 18;
  }
  // Resplandor de las farolas desde la calle
  if (elev < -2) {
    const s = g.createLinearGradient(0, H * 0.7, 0, H);
    s.addColorStop(0, 'rgba(255,160,70,0)');
    s.addColorStop(1, `rgba(255,160,70,${0.25 + (sky.overcast >= 1 ? 0.1 : 0)})`);
    g.fillStyle = s;
    g.fillRect(0, H * 0.7, W, H * 0.3);
  }
}

/** Una cresta irregular de montes de `y0` (base) con picos de hasta `amp` px. */
function ridge(g: G, r: () => number, W: number, H: number, y0: number, amp: number, step: number, fill: string | CanvasGradient) {
  g.fillStyle = fill;
  g.beginPath();
  g.moveTo(0, H);
  let y = y0 - r() * amp;
  for (let x = 0; x <= W + step; x += step) {
    y = Math.max(y0 - amp, Math.min(y0, y + (r() - 0.5) * amp * 0.6));
    g.lineTo(x, y);
  }
  g.lineTo(W, H);
  g.fill();
}

function country(g: G, sky: Sky, r: () => number, W: number, H: number, horizonY: number) {
  const { elev, overcast } = sky;
  const day = elev >= 3;
  const far = day ? mixc(sky.horizon, '#5f7080', 0.45) : elev >= -8 ? mixc(sky.horizon, '#20202c', 0.55) : '#0b0f16';
  ridge(g, r, W, H, horizonY, H * 0.08, 24, far);
  if (overcast >= 0.45) {
    // Niebla entre los montes (Galicia)
    const m = g.createLinearGradient(0, horizonY - H * 0.06, 0, horizonY + H * 0.06);
    m.addColorStop(0, rgba(sky.horizon, 0));
    m.addColorStop(0.5, rgba(day ? '#e4e8ea' : sky.horizon, day ? 0.55 : 0.35));
    m.addColorStop(1, rgba(sky.horizon, 0));
    g.fillStyle = m;
    g.fillRect(0, horizonY - H * 0.06, W, H * 0.12);
  }
  const mid = day ? (overcast >= 1 ? '#56684a' : '#5f8046') : elev >= -8 ? '#2a2a26' : '#080b09';
  ridge(g, r, W, H, horizonY + H * 0.1, H * 0.06, 32, mid);
  // Prados y muros de piedra
  if (day) {
    g.strokeStyle = 'rgba(70,70,60,0.45)';
    g.lineWidth = 1.2;
    for (let i = 0; i < 4; i++) {
      const y = horizonY + H * (0.12 + i * 0.06);
      g.beginPath();
      g.moveTo(0, y + r() * 6);
      g.lineTo(W, y + r() * 10);
      g.stroke();
    }
  }
  // Una aldea en la ladera de enfrente: de noche, puntos de luz y alguna farola
  if (!day) {
    const vx = W * (0.15 + r() * 0.5);
    for (let i = 0; i < 16; i++) {
      const lx = vx + r() * W * 0.35;
      const ly = horizonY + H * (0.015 + r() * 0.06);
      const warm = r() < 0.8;
      g.fillStyle = warm ? '#ffc879' : '#dfe8ff';
      g.shadowColor = g.fillStyle;
      g.shadowBlur = 6;
      g.globalAlpha = 0.45 + r() * 0.5 * (sky.overcast >= 1 ? 0.7 : 1);
      g.fillRect(lx, ly, 1.8, 1.8);
    }
    g.globalAlpha = 1;
    g.shadowBlur = 0;
  }
  // Casas de piedra con tejado; de noche, con la ventana encendida
  for (let i = 0; i < 3; i++) {
    const hx = W * (0.08 + r() * 0.8);
    const hy = horizonY + H * (0.09 + r() * 0.05);
    const s = 0.7 + r() * 0.6;
    g.fillStyle = day ? mixc('#8d8478', '#a89c8a', r()) : '#040505';
    g.fillRect(hx, hy - 16 * s, 28 * s, 16 * s);
    g.beginPath();
    g.moveTo(hx - 3 * s, hy - 16 * s);
    g.lineTo(hx + 14 * s, hy - 26 * s);
    g.lineTo(hx + 31 * s, hy - 16 * s);
    g.fillStyle = day ? '#7a4a3a' : '#040505';
    g.fill();
    if (!day && r() < 0.8) {
      g.fillStyle = '#ffc56a';
      g.shadowColor = '#ffb050';
      g.shadowBlur = 10;
      g.fillRect(hx + 6 * s, hy - 11 * s, 5 * s, 5 * s);
      if (r() < 0.5) g.fillRect(hx + 17 * s, hy - 11 * s, 5 * s, 5 * s);
      g.shadowBlur = 0;
    }
  }
  // Monte de delante con pinos y robles
  const near = day ? (overcast >= 1 ? '#3e4e34' : '#46623a') : elev >= -8 ? '#151612' : '#030504';
  ridge(g, r, W, H, H * 0.86, H * 0.08, 40, near);
  for (let i = 0; i < 18; i++) {
    const tx = r() * W;
    const ty = H * (0.8 + r() * 0.15);
    const th = 30 + r() * 50;
    g.fillStyle = day ? mixc('#24361f', '#3b5230', r()) : '#020302';
    if (r() < 0.6) {
      g.beginPath();
      g.moveTo(tx, ty - th);
      g.lineTo(tx - th * 0.22, ty);
      g.lineTo(tx + th * 0.22, ty);
      g.fill();
    } else {
      g.beginPath();
      g.ellipse(tx, ty - th * 0.6, th * 0.3, th * 0.35, 0, 0, Math.PI * 2);
      g.fill();
      g.fillRect(tx - 1.5, ty - th * 0.3, 3, th * 0.3);
    }
  }
}

function sea(g: G, sky: Sky, r: () => number, W: number, H: number, horizonY: number, glintX: number) {
  const { elev, overcast } = sky;
  const day = elev >= 3;
  const water = g.createLinearGradient(0, horizonY, 0, H);
  water.addColorStop(0, day ? mixc(sky.horizon, '#3c6a86', 0.55) : elev >= -8 ? mixc(sky.horizon, '#1a2030', 0.5) : '#0a1018');
  water.addColorStop(1, day ? (overcast >= 1 ? '#2c3a44' : '#1d4a66') : elev >= -8 ? '#141826' : '#03060a');
  g.fillStyle = water;
  g.fillRect(0, horizonY, W, H - horizonY);
  // Olas: rayas cortas, más finas y juntas hacia el horizonte
  for (let i = 0; i < 140; i++) {
    const t = r();
    const y = horizonY + (H - horizonY) * t * t;
    const len = 6 + t * 40;
    g.fillStyle = day ? `rgba(255,255,255,${0.08 + t * 0.12})` : `rgba(160,180,220,${0.04 + t * 0.06})`;
    g.fillRect(r() * W, y, len, 1 + t * 1.5);
  }
  // Camino de luz del sol o de la luna sobre el agua
  const moonLit = elev < 0 && sky.moon >= 0.4;
  if (overcast < 0.7 && (elev > -6 || moonLit)) {
    const col = elev > 12 ? '255,250,235' : elev > -6 ? '255,190,120' : '220,228,255';
    for (let i = 0; i < 60; i++) {
      const t = r();
      const y = horizonY + 2 + (H - horizonY) * t;
      const spread = 6 + t * 60;
      g.fillStyle = `rgba(${col},${(0.5 - t * 0.35) * (moonLit && elev < -6 ? sky.moon : 1)})`;
      g.fillRect(glintX + (r() - 0.5) * spread * 2, y, 4 + t * 18, 1.5);
    }
  }
  // Cabo con faro a un lado
  const left = r() < 0.5;
  const rock = day ? (overcast >= 1 ? '#3c3a36' : '#4a4236') : '#040506';
  g.fillStyle = rock;
  g.beginPath();
  const x0 = left ? 0 : W;
  const s = left ? 1 : -1;
  g.moveTo(x0, horizonY - H * 0.07);
  g.lineTo(x0 + s * W * 0.18, horizonY - H * 0.06);
  g.lineTo(x0 + s * W * 0.3, horizonY + H * 0.02);
  g.lineTo(x0 + s * W * 0.42, H);
  g.lineTo(x0, H);
  g.fill();
  const fx = x0 + s * W * 0.1;
  const ft = horizonY - H * 0.16;
  g.fillStyle = day ? '#e8e4dc' : '#0c0d10';
  g.beginPath();
  g.moveTo(fx - 5, ft + H * 0.1);
  g.lineTo(fx - 3.5, ft + 4);
  g.lineTo(fx + 3.5, ft + 4);
  g.lineTo(fx + 5, ft + H * 0.1);
  g.fill();
  g.fillRect(fx - 5, ft - 1, 10, 3);
  if (day) {
    g.fillStyle = '#b8352a';
    g.fillRect(fx - 4, ft + H * 0.03, 8, 5);
  } else {
    // El haz del faro
    const beam = g.createLinearGradient(fx, ft, fx - s * W * 0.9, ft);
    beam.addColorStop(0, 'rgba(255,240,190,0.6)');
    beam.addColorStop(0.5, 'rgba(255,240,190,0.18)');
    beam.addColorStop(1, 'rgba(255,240,190,0)');
    g.fillStyle = beam;
    g.beginPath();
    g.moveTo(fx, ft);
    g.lineTo(fx - s * W * 0.95, ft - 46);
    g.lineTo(fx - s * W * 0.95, ft + 40);
    g.fill();
    const halo = g.createRadialGradient(fx, ft, 1, fx, ft, 40);
    halo.addColorStop(0, 'rgba(255,240,190,0.8)');
    halo.addColorStop(1, 'rgba(255,240,190,0)');
    g.fillStyle = halo;
    g.fillRect(fx - 40, ft - 40, 80, 80);
    g.fillStyle = '#fff6d8';
    g.fillRect(fx - 3, ft - 3, 6, 6);
  }
}

function snow(g: G, sky: Sky, r: () => number, W: number, H: number, horizonY: number) {
  const { elev } = sky;
  const day = elev >= 3;
  const snowC = day ? '#e9eef4' : elev >= -8 ? '#8c90a8' : '#3a4458';
  const shadeC = day ? '#9aa8b8' : elev >= -8 ? '#4a4c64' : '#1c2432';
  const back = g.createLinearGradient(0, horizonY - H * 0.25, 0, horizonY + H * 0.1);
  back.addColorStop(0, snowC);
  back.addColorStop(1, shadeC);
  ridge(g, r, W, H, horizonY + H * 0.05, H * 0.28, 22, back);
  ridge(g, r, W, H, H * 0.82, H * 0.12, 30, mixc(snowC, shadeC, 0.4));
  for (let i = 0; i < 22; i++) {
    const tx = r() * W;
    const ty = H * (0.74 + r() * 0.22);
    const th = 26 + r() * 44;
    g.fillStyle = day ? '#1f2e26' : '#06090c';
    g.beginPath();
    g.moveTo(tx, ty - th);
    g.lineTo(tx - th * 0.2, ty);
    g.lineTo(tx + th * 0.2, ty);
    g.fill();
    g.fillStyle = rgba(snowC, 0.8);
    g.beginPath();
    g.moveTo(tx, ty - th);
    g.lineTo(tx - th * 0.08, ty - th * 0.6);
    g.lineTo(tx + th * 0.08, ty - th * 0.6);
    g.fill();
  }
  // Ventisca: copos por todo el cristal
  for (let i = 0; i < 380; i++) {
    g.fillStyle = `rgba(240,244,255,${0.25 + r() * 0.6})`;
    const s = 0.8 + r() * 2.2;
    g.beginPath();
    g.ellipse(r() * W, r() * H, s * 1.6, s, -0.5, 0, Math.PI * 2);
    g.fill();
  }
}
