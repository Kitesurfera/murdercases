// La ficha del detective para compartir (fase 18): una imagen de 1080×1350 con el retrato del jugador grapado
// a una ficha policial de cartulina, su rango, la experiencia, los números del expediente, sus tres mejores
// especialidades y las distinciones. Se dibuja como el cartel del caso (mismas tipografías y retrato).
import type { Dossier } from '../game/dossier';
import { lookPerson } from '../game/dossier';
import type { Look } from '../game/account';
import { fmt, type Strings } from '../i18n/strings';
import { formatDuration } from '../i18n';
import { HEAD, MONO, TYPE, fitLines, loadImage, portraitSvg, rng, spaced } from './poster';

export const CARD_W = 1080;
export const CARD_H = 1350;
const EMOJI = '"Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif';
const INK = '#1d1b19';
const RED = '#9c1b26';
const ROMAN = ['', 'I', 'II', 'III'];

export interface CardInfo {
  dossier: Dossier;
  look: Look;
  name: string;
  s: Strings;
  lang: string;
}

/** Número de la ficha: el mismo que la placa del retrato. */
export const fileNumber = (look: Look) => String((look.seed % 9000) + 1000);

export async function makeDossierCard({ dossier: d, look, name, s, lang }: CardInfo): Promise<Blob> {
  await Promise.all([`80px ${HEAD}`, `40px ${TYPE}`, `30px ${MONO}`].map((f) => document.fonts?.load(f).catch(() => undefined)));
  const person = lookPerson(look, name);
  const no = fileNumber(look);
  const portrait = await loadImage(`data:image/svg+xml;charset=utf-8,${encodeURIComponent(portraitSvg(person, 'calm'))}`);
  const cv = document.createElement('canvas');
  cv.width = CARD_W;
  cv.height = CARD_H;
  const ctx = cv.getContext('2d')!;
  const W = CARD_W;
  const H = CARD_H;
  const rand = rng(`card:${no}:${d.xp}`);

  // La mesa del despacho y la ficha de cartulina encima, algo torcida.
  const bg = ctx.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, '#0b0c10');
  bg.addColorStop(1, '#1d1013');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);
  const lamp = ctx.createRadialGradient(W * 0.35, H * 0.3, 60, W * 0.35, H * 0.3, 900);
  lamp.addColorStop(0, '#f2c23026');
  lamp.addColorStop(1, '#00000000');
  ctx.fillStyle = lamp;
  ctx.fillRect(0, 0, W, H);
  ctx.save();
  ctx.translate(W / 2, H / 2);
  ctx.rotate((-1.2 * Math.PI) / 180);
  ctx.translate(-W / 2, -H / 2);
  ctx.save();
  ctx.shadowColor = '#000d';
  ctx.shadowBlur = 60;
  ctx.shadowOffsetY = 18;
  ctx.fillStyle = '#e8dfc8';
  ctx.fillRect(60, 64, W - 120, H - 128);
  ctx.restore();
  // Pestaña de carpeta y manchas de café y de uso.
  ctx.fillStyle = '#d9cba8';
  ctx.fillRect(60, 64, W - 120, 22);
  // Papel gastado: vetas suaves y un cerco de taza de café en una esquina.
  for (let i = 0; i < 1400; i++) {
    ctx.fillStyle = `rgba(110, 85, 40, ${0.02 + rand() * 0.04})`;
    ctx.fillRect(60 + rand() * (W - 120), 64 + rand() * (H - 128), 1 + rand() * 3, 1 + rand() * 3);
  }
  ctx.strokeStyle = '#8a6a3a2a';
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.arc(W - 175, 640, 62, 0.6, Math.PI * 1.85);
  ctx.stroke();

  // Cabecera.
  ctx.textBaseline = 'alphabetic';
  ctx.textAlign = 'left';
  ctx.fillStyle = INK;
  const head = fitLines(ctx, s.dossier.cardTitle.toUpperCase(), HEAD, 92, 50, W - 220 - 360, 1);
  ctx.font = `${head.px}px ${HEAD}`;
  ctx.fillText(head.lines[0], 110, 168);
  ctx.fillRect(110, 190, W - 220, 4);
  ctx.fillRect(110, 200, W - 220, 1.5);

  // El retrato grapado, con su marco de foto.
  const px = 110;
  const py = 236;
  const pw = 380;
  const ph = 418;
  ctx.save();
  ctx.translate(px + pw / 2, py + ph / 2);
  ctx.rotate((2 * Math.PI) / 180);
  ctx.shadowColor = '#0006';
  ctx.shadowBlur = 16;
  ctx.fillStyle = '#f7f3ea';
  ctx.fillRect(-pw / 2 - 14, -ph / 2 - 14, pw + 28, ph + 28);
  ctx.shadowColor = 'transparent';
  ctx.drawImage(portrait, -pw / 2, -ph / 2, pw, ph);
  ctx.restore();
  // El clip.
  ctx.strokeStyle = '#8d9299';
  ctx.lineWidth = 7;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(px + 70, py + 70);
  ctx.lineTo(px + 70, py - 40);
  ctx.arc(px + 92, py - 40, 22, Math.PI, 0);
  ctx.lineTo(px + 114, py + 40);
  ctx.arc(px + 99, py + 40, 15, 0, Math.PI);
  ctx.lineTo(px + 84, py - 22);
  ctx.stroke();

  // A la derecha: nombre, rango, experiencia y rol favorito.
  const rx = 540;
  const rw = W - 110 - rx;
  ctx.fillStyle = '#4a443c';
  ctx.font = `26px ${MONO}`;
  ctx.fillText(fmt(s.dossier.cardFile, { n: no }), rx, 240);
  let y = 345;
  ctx.fillStyle = INK;
  const nm = fitLines(ctx, (name || s.dossier.cardTitle).toUpperCase(), HEAD, 100, 54, rw, 2);
  ctx.font = `${nm.px}px ${HEAD}`;
  for (const l of nm.lines) {
    ctx.fillText(l, rx, y);
    y += nm.px * 0.9;
  }
  y += 18;
  ctx.fillStyle = RED;
  const rk = fitLines(ctx, s.ach.ranks[d.rank.index], TYPE, 50, 30, rw, 2);
  ctx.font = `${rk.px}px ${TYPE}`;
  for (const l of rk.lines) {
    ctx.fillText(l, rx, y);
    y += rk.px * 1.1;
  }
  y += 14;
  ctx.fillStyle = INK;
  ctx.font = `34px ${MONO}`;
  ctx.fillText(fmt(s.dossier.xp, { n: d.xp.toLocaleString(lang) }), rx, y);
  y += 26;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3;
  ctx.strokeRect(rx, y, rw, 22);
  ctx.fillStyle = RED;
  ctx.fillRect(rx + 4, y + 4, Math.max(0, (rw - 8) * d.rank.progress), 14);
  y += 66;
  // Con un nombre largo (dos renglones) no queda sitio para el rol favorito antes de las casillas.
  if (d.favourite && y <= 660) {
    ctx.fillStyle = '#4a443c';
    ctx.font = `24px ${MONO}`;
    ctx.fillText(s.dossier.cardRole.toUpperCase(), rx, y);
    y += 44;
    ctx.fillStyle = INK;
    const fr = fitLines(ctx, s.roles[d.favourite], TYPE, 40, 26, rw, 1);
    ctx.font = `${fr.px}px ${TYPE}`;
    ctx.fillText(fr.lines[0], rx, y);
  }

  // Los números del expediente, en cuatro casillas.
  const boxes: [string, string][] = [
    [String(d.solved), s.dossier.solved],
    [String(d.stars), s.dossier.stars],
    [String(d.streak.best), s.dossier.bestStreak],
    [d.bestScore ? d.bestScore.toLocaleString(lang) : '—', s.dossier.best],
  ];
  const by = 720;
  const gap = 20;
  const bw = (W - 220 - gap * 3) / 4;
  ctx.textAlign = 'center';
  boxes.forEach(([v, label], i) => {
    const bx = 110 + i * (bw + gap);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.5;
    ctx.strokeRect(bx, by, bw, 140);
    ctx.fillStyle = INK;
    const vv = fitLines(ctx, v, HEAD, 78, 40, bw - 24, 1);
    ctx.font = `${vv.px}px ${HEAD}`;
    ctx.fillText(vv.lines[0], bx + bw / 2, by + 82);
    const ll = fitLines(ctx, label.toUpperCase(), MONO, 21, 14, bw - 16, 1);
    ctx.font = `${ll.px}px ${MONO}`;
    ctx.fillStyle = '#4a443c';
    ctx.fillText(ll.lines[0], bx + bw / 2, by + 120);
  });

  // Especialidades: las tres mejores (grado y número de tareas).
  y = by + 210;
  ctx.textAlign = 'left';
  ctx.fillStyle = INK;
  ctx.font = `44px ${HEAD}`;
  ctx.fillText(s.dossier.specialties.toUpperCase(), 110, y);
  ctx.fillRect(110, y + 12, W - 220, 2);
  const top = [...d.specialties].filter((x) => x.count > 0).sort((a, b) => b.tier - a.tier || b.count - a.count).slice(0, 3);
  y += 70;
  if (!top.length) {
    ctx.fillStyle = '#4a443c';
    ctx.font = `30px ${TYPE}`;
    ctx.fillText(s.dossier.cardNone, 110, y);
    y += 60;
  }
  for (const sp of top) {
    ctx.font = `42px ${EMOJI}`;
    ctx.fillText(sp.icon, 110, y);
    ctx.fillStyle = INK;
    const sn = fitLines(ctx, s.dossier.spec[sp.id][0], TYPE, 38, 24, 560, 1);
    ctx.font = `${sn.px}px ${TYPE}`;
    ctx.fillText(sn.lines[0], 180, y);
    if (sp.tier) {
      ctx.strokeStyle = RED;
      ctx.fillStyle = RED;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(W - 250, y - 13, 26, 0, Math.PI * 2);
      ctx.stroke();
      ctx.textAlign = 'center';
      ctx.font = `30px ${HEAD}`;
      ctx.fillText(ROMAN[sp.tier], W - 250, y - 2);
      ctx.textAlign = 'left';
    }
    ctx.fillStyle = '#4a443c';
    ctx.font = `26px ${MONO}`;
    ctx.textAlign = 'right';
    ctx.fillText(`× ${sp.count}`, W - 110, y);
    ctx.textAlign = 'left';
    ctx.fillStyle = INK;
    y += 62;
  }

  // Distinciones con su número.
  const aw = (Object.entries(d.awards) as [keyof typeof d.awards, number][]).filter(([, n]) => n > 0);
  if (aw.length) {
    const text = aw.map(([id, n]) => `${s.result.award[id][0]} ×${n}`).join('  ·  ');
    ctx.fillStyle = '#4a443c';
    const at = fitLines(ctx, text, TYPE, 28, 18, W - 220, 2);
    ctx.font = `${at.px}px ${TYPE}`;
    y += 6;
    for (const l of at.lines) {
      ctx.fillText(l, 110, y);
      y += at.px * 1.3;
    }
  }

  // Pie: fecha, horas de servicio y el sello.
  const date = new Date().toLocaleDateString(lang, { day: 'numeric', month: 'long', year: 'numeric' });
  ctx.fillStyle = '#4a443c';
  ctx.font = `24px ${MONO}`;
  ctx.fillText(`${fmt(s.dossier.cardIssued, { date })}  ·  ${s.dossier.duty}: ${formatDuration(d.dutyMs)}`, 110, H - 120);
  ctx.save();
  ctx.translate(W - 245, 132);
  ctx.rotate((-8 * Math.PI) / 180);
  ctx.font = `56px ${HEAD}`;
  const stamp = 'MURDERCASE';
  const sw = ctx.measureText(stamp).width + 40;
  ctx.globalAlpha = 0.78;
  ctx.strokeStyle = RED;
  ctx.fillStyle = RED;
  ctx.lineWidth = 7;
  ctx.strokeRect(-sw / 2, -48, sw, 70);
  ctx.textAlign = 'center';
  ctx.fillText(stamp, 0, 10);
  ctx.globalCompositeOperation = 'destination-out';
  ctx.globalAlpha = 1;
  for (let i = 0; i < 160; i++) {
    ctx.beginPath();
    ctx.arc((rand() - 0.5) * sw, -48 + rand() * 70, 1 + rand() * 2.4, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
  ctx.restore();
  // Lo que el sello agujereó: se vuelve a pintar la mesa debajo.
  ctx.save();
  ctx.globalCompositeOperation = 'destination-over';
  ctx.fillStyle = '#e8dfc8';
  ctx.translate(W / 2, H / 2);
  ctx.rotate((-1.2 * Math.PI) / 180);
  ctx.translate(-W / 2, -H / 2);
  ctx.fillRect(60, 64, W - 120, H - 128);
  ctx.restore();
  ctx.save();
  ctx.globalCompositeOperation = 'destination-over';
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);
  ctx.restore();

  ctx.fillStyle = '#c9bfae';
  ctx.font = `26px ${HEAD}`;
  ctx.textAlign = 'center';
  spaced(ctx, location.host.toUpperCase(), W / 2, H - 22, 5);

  for (let i = 0; i < 7000; i++) {
    ctx.fillStyle = rand() < 0.5 ? '#ffffff0b' : '#00000014';
    ctx.fillRect(rand() * W, rand() * H, 2, 2);
  }
  return new Promise((res, rej) => cv.toBlob((b) => (b ? res(b) : rej(new Error('blob'))), 'image/png'));
}

export const cardName = (name: string) =>
  `murdercase-${(name || 'detective')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')}.png`;
