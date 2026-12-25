// Lo que hace falta para levantar la comisaría (fase 88): las texturas, los objetos de cada caso con su etiqueta, la foto
// del equipo dibujada con los avatares, los diplomas, las placas de las campañas y las fotos de los últimos casos.
import { createElement } from 'react';
import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';
import type { BadgeEntry } from '../../game/account';
import { type Diploma, courseOf } from '../../game/diplomas';
import { encodeAvatar, randomAvatar } from '../../game/avatar';
import { hashString, rng } from '../../game/rng';
import { type Mate, mates, photoNames, photoPlace } from '../../game/station';
import type { Lang } from '../../game/types';
import { campaignText, formatDay } from '../../i18n';
import type { Strings } from '../../i18n/base';
import { STATION } from '../../i18n/station';
import { cardCase } from '../../lib/caseFiles';
import { medalsOf, stationItems } from '../../lib/station';
import { HEAD, MONO, TYPE, loadImage } from '../../lib/poster';
import { coverUrl } from '../../ui/Cover';
import { Portrait } from '../../ui/Portrait';
import { faceOfAvatar } from '../../ui/face';
import { loadTextures } from '../textures';
import { type StationIn, buildStation } from './build';

export interface StationData {
  badges: readonly BadgeEntry[];
  diplomas: readonly Diploma[];
  name: string;
  /** El avatar de quien mira, para que en la foto salga como es ahora. */
  me: string;
  lang: Lang;
  s: Strings;
  /** Cuándo se entró por última vez: lo de después destella. */
  seen: number;
  now: Date;
}

/** El avatar de alguien del equipo: el suyo si se guardó; si no, uno que siempre es el mismo para su nombre. */
export function avatarOfMate(m: Mate, name: string, me: string): string {
  if (m.name.toLowerCase() === name.trim().toLowerCase()) return me;
  if (m.av) return m.av;
  const r = rng(hashString(`mate:${m.name.toLowerCase()}`));
  return encodeAvatar(randomAvatar(() => r.next()));
}

function canvas(w: number, h: number) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return [c, c.getContext('2d')!] as const;
}

/** Escribe encogiendo la letra hasta que quepa; si aun así no, recorta. */
function fit(g: CanvasRenderingContext2D, text: string, x: number, y: number, max: number, px: number, font: string, min = px * 0.62) {
  for (; px > min; px -= 1) {
    g.font = font.replace('$', String(px));
    if (g.measureText(text).width <= max) break;
  }
  g.font = font.replace('$', String(px));
  let t = text;
  while (t.length > 3 && g.measureText(t).width > max) t = `${t.slice(0, -2).trimEnd()}…`;
  g.fillText(t, x, y);
}

function avatarImage(code: string): Promise<HTMLImageElement | null> {
  const div = document.createElement('div');
  const root = createRoot(div);
  flushSync(() => root.render(createElement('svg', { xmlns: 'http://www.w3.org/2000/svg', viewBox: '0 0 100 110', width: 400, height: 440 }, createElement(Portrait, { f: faceOfAvatar(code), uid: `station${code.replace(/\W/g, '')}`, kind: 'selfie', plain: true }))));
  const html = div.innerHTML;
  root.unmount();
  return loadImage(`data:image/svg+xml;charset=utf-8,${encodeURIComponent(html)}`).catch(() => null);
}

/** La foto de grupo: todos juntos, los de más casos delante, y los nombres escritos a mano debajo. */
async function teamPhoto(list: Mate[], name: string, me: string, title: string): Promise<HTMLCanvasElement> {
  const [c, g] = canvas(1200, 838);
  g.fillStyle = '#f4efe2';
  g.fillRect(0, 0, 1200, 838);
  const [px, py, pw, ph] = [44, 44, 1112, 620];
  g.save();
  g.beginPath();
  g.rect(px, py, pw, ph);
  g.clip();
  const bg = g.createLinearGradient(0, py, 0, py + ph);
  bg.addColorStop(0, '#5f7a83');
  bg.addColorStop(1, '#2c3b42');
  g.fillStyle = bg;
  g.fillRect(px, py, pw, ph);
  const halo = g.createRadialGradient(600, 300, 60, 600, 340, 640);
  halo.addColorStop(0, 'rgba(255,236,200,.5)');
  halo.addColorStop(1, 'rgba(255,236,200,0)');
  g.fillStyle = halo;
  g.fillRect(px, py, pw, ph);
  const faces = await Promise.all(list.map((m) => avatarImage(avatarOfMate(m, name, me))));
  // Con más de cinco, dos filas: detrás, más pequeños y más altos
  const front = list.length > 5 ? Math.ceil(list.length / 2) : list.length;
  const row = (from: number, n: number, size: number, bottom: number) => {
    const step = Math.min(size * 0.74, (pw - size * 0.8) / Math.max(1, n - 1));
    // Los de los lados primero, para que el del centro quede delante
    const order = Array.from({ length: n }, (_, i) => i).sort((a, b) => b - a);
    for (const i of order) {
      const im = faces[from + i];
      if (!im) continue;
      const k = photoPlace(i);
      const x = 600 + (k + (n % 2 ? 0 : 0.5)) * step;
      g.save();
      // Sin el fondo del avatar: solo el busto, con los hombros fundidos en la fila
      g.drawImage(im, x - size / 2, bottom - size * 1.1, size, size * 1.1);
      g.restore();
    }
  };
  if (list.length > front) {
    row(front, list.length - front, 370, py + ph - 186);
    g.fillStyle = 'rgba(18,26,30,.22)';
    g.fillRect(px, py, pw, ph);
  }
  row(0, front, list.length === 1 ? 540 : front > 3 || list.length > front ? 372 : 430, py + ph + 6);
  const vig = g.createRadialGradient(600, 340, 260, 600, 354, 720);
  vig.addColorStop(0, 'rgba(0,0,0,0)');
  vig.addColorStop(1, 'rgba(0,0,0,.5)');
  g.fillStyle = vig;
  g.fillRect(px, py, pw, ph);
  g.restore();
  g.fillStyle = '#17130f';
  g.textAlign = 'center';
  fit(g, photoNames(list, front).join(' · '), 600, 748, 1090, 66, `$px ${HEAD}`, 34);
  g.fillStyle = '#5c5040';
  fit(g, title, 600, 806, 1000, 38, `$px ${MONO}`);
  return c;
}

/** La etiqueta de latón y cartulina bajo cada objeto. */
function tag(no: number, title: string): HTMLCanvasElement {
  const [c, g] = canvas(430, 72);
  g.fillStyle = '#efe4c6';
  g.fillRect(0, 0, 430, 72);
  g.strokeStyle = 'rgba(80,56,24,.55)';
  g.lineWidth = 3;
  g.strokeRect(4, 4, 422, 64);
  g.fillStyle = '#9b2a20';
  g.textBaseline = 'middle';
  g.textAlign = 'left';
  g.font = `40px ${HEAD}`;
  const n = String(no);
  g.fillText(n, 16, 39);
  const x = 28 + g.measureText(n).width;
  g.fillStyle = '#2b2218';
  fit(g, title, x, 39, 414 - x, 37, `$px ${HEAD}`, 25);
  return c;
}

function diplomaPic(icon: string, course: string, title: string, name: string, date: string): HTMLCanvasElement {
  const [c, g] = canvas(600, 430);
  const bg = g.createRadialGradient(300, 200, 60, 300, 215, 420);
  bg.addColorStop(0, '#fbf3dd');
  bg.addColorStop(1, '#e2cf9f');
  g.fillStyle = bg;
  g.fillRect(0, 0, 600, 430);
  g.strokeStyle = '#9a7630';
  g.lineWidth = 6;
  g.strokeRect(20, 20, 560, 390);
  g.lineWidth = 2;
  g.strokeRect(32, 32, 536, 366);
  g.textAlign = 'center';
  g.fillStyle = '#6b4d17';
  fit(g, title.toUpperCase(), 300, 94, 480, 52, `$px ${HEAD}`);
  g.fillStyle = '#2b2116';
  fit(g, name, 300, 168, 480, 50, `$px ${TYPE}`);
  g.fillStyle = '#7d2019';
  fit(g, course, 300, 240, 490, 46, `$px ${HEAD}`);
  g.font = '64px sans-serif';
  g.fillText(icon, 300, 330);
  g.fillStyle = '#5a4a30';
  g.textAlign = 'left';
  fit(g, date, 60, 374, 230, 25, `$px ${MONO}`);
  g.fillStyle = '#a3241c';
  g.beginPath();
  for (let i = 0; i < 48; i++) {
    const a = (i / 48) * Math.PI * 2;
    const r = i % 2 ? 40 : 45;
    g.lineTo(502 + Math.cos(a) * r, 340 + Math.sin(a) * r);
  }
  g.fill();
  g.strokeStyle = 'rgba(255,214,190,.6)';
  g.lineWidth = 2;
  g.beginPath();
  g.arc(502, 340, 30, 0, 7);
  g.stroke();
  return c;
}

/** La placa de una campaña completada. */
function medalPic(emoji: string, name: string, done: string): HTMLCanvasElement {
  const [c, g] = canvas(640, 480);
  g.fillStyle = '#3a2417';
  g.fillRect(0, 0, 640, 480);
  const br = g.createLinearGradient(40, 40, 600, 440);
  br.addColorStop(0, '#f0d488');
  br.addColorStop(0.45, '#b98a3a');
  br.addColorStop(0.6, '#e8c877');
  br.addColorStop(1, '#8a6426');
  g.fillStyle = br;
  g.fillRect(36, 36, 568, 408);
  g.strokeStyle = 'rgba(60,36,10,.7)';
  g.lineWidth = 5;
  g.strokeRect(54, 54, 532, 372);
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.font = '150px sans-serif';
  g.fillText(emoji, 320, 172);
  g.fillStyle = '#2c1b0a';
  fit(g, name.toUpperCase(), 320, 310, 490, 78, `$px ${HEAD}`);
  fit(g, done, 320, 380, 490, 34, `$px ${MONO}`);
  return c;
}

export async function loadStation(d: StationData) {
  // Los retratos se dibujan con React, que no puede hacerlo mientras monta la pantalla que los pide
  await new Promise((r) => setTimeout(r));
  const { s, lang } = d;
  const T = STATION[lang];
  const items = stationItems(d.badges, lang, d.seen);
  const team = mates(d.badges);
  const fonts = Promise.all([HEAD, TYPE, MONO].map((f) => document.fonts?.load(`40px ${f}`))).catch(() => null);
  const last = [...items].sort((a, b) => b.first - a.first).slice(0, 6);
  const covers = Promise.all(
    last.map((x) => {
      const url = coverUrl(x.id, cardCase(x.best.caseRef, lang) ?? { emoji: '' }, true);
      return url ? loadImage(url).catch(() => null) : null;
    }),
  );
  const [tex, pics] = await Promise.all([loadTextures(), covers, fonts]);
  const inp: StationIn = {
    n: items.length,
    tex,
    min: d.now.getHours() * 60 + d.now.getMinutes(),
    month: d.now.getMonth() + 1,
    items: items.map((x) => ({ slot: x.slot, id: x.id, emoji: x.emoji, tag: tag(x.no, x.title), fresh: x.fresh })),
    team: team.length ? await teamPhoto(team, d.name, d.me, T.team) : null,
    covers: pics.filter((x): x is HTMLImageElement => !!x).slice(0, 3),
    diplomas: d.diplomas.map((x) => {
      const co = courseOf(x.id)!;
      return { id: x.id, at: x.at, pic: diplomaPic(co.icon, s.academy.courses[x.id as keyof typeof s.academy.courses].name, s.academy.diploma.title, d.name.trim() || s.academy.diploma.noName, formatDay(new Date(x.at), lang)) };
    }),
    medals: medalsOf(d.badges).map((def) => ({ id: def.id, pic: medalPic(def.emoji, campaignText(s, def.id).name, T.medal) })),
    sign: T.sign,
  };
  return { ...buildStation(inp), items, team };
}
