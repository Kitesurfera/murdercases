// La sala de interrogatorios (fase 61): quien declara, sentado a la mesa y dibujado de cintura para arriba, con la misma
// cara viva de su retrato. La postura sale de los nervios: manos juntas, manos abiertas en la mesa, la mano en la sien y,
// cuando se cierra en banda, brazos cruzados. Va en capas (fondo, cuerpo, mesa, brazos y luz) para que al respirar o al
// hablar solo se repinte el cuerpo. En la tele se mira desde detrás del cristal; en el móvil, desde la silla de enfrente.
import { memo, useId, useRef, type CSSProperties, type ReactNode } from 'react';
import { era as eraOf } from '../ar/era';
import type { Person } from '../game/types';
import { mixHex, faceOf, type Face, type Mood } from './face';
import { liveLook, type LiveSpec } from './faceMotion';
import { Head, HeadBack } from './Head';
import { useLiveFace } from './LiveFace';
import { Folds, Hat, Outfit, torsoTone } from './Wear';

export type SitPose = 'calm' | 'tense' | 'cornered' | 'shut';
export const sitPose = (nerves: number): SitPose => (nerves >= 100 ? 'shut' : nerves >= 75 ? 'cornered' : nerves >= 45 ? 'tense' : 'calm');
export const ivMood = (nerves: number): Mood => (nerves >= 100 ? 'angry' : nerves >= 60 ? 'nervous' : 'calm');

type P = [number, number];
/** Una manga: de un punto a otro por una curva, cada vez más estrecha, con volumen y sin contorno donde se une a lo demás. */
function Limb({ p, w, c, lit, open = 0.22, cuff, folds }: { p: [P, P, P, P]; w: [number, number]; c: string; lit: 1 | -1; open?: number; cuff?: string; folds?: boolean }) {
  const N = 18;
  const pts = Array.from({ length: N + 1 }, (_, i) => {
    const t = i / N;
    const u = 1 - t;
    const at = (k: 0 | 1) => u * u * u * p[0][k] + 3 * u * u * t * p[1][k] + 3 * u * t * t * p[2][k] + t * t * t * p[3][k];
    const dv = (k: 0 | 1) => 3 * u * u * (p[1][k] - p[0][k]) + 6 * u * t * (p[2][k] - p[1][k]) + 3 * t * t * (p[3][k] - p[2][k]);
    const l = Math.hypot(dv(0), dv(1)) || 1;
    // Una arruga de nada en el borde, para que no parezca un tubo.
    const r = (w[0] + (w[1] - w[0]) * t) / 2 + Math.sin(t * 9 + p[0][0]) * 0.22;
    return { x: at(0), y: at(1), nx: -dv(1) / l, ny: dv(0) / l, r };
  });
  const side = (k: number, from = 0, to = N) => pts.slice(from, to + 1).map((q) => [q.x + q.nx * q.r * k, q.y + q.ny * q.r * k] as P);
  const line = (xs: P[]) => xs.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(2)} ${y.toFixed(2)}`).join('');
  const area = (a: number, b: number, from = 0, to = N) => `${line(side(a, from, to))}${line(side(b, from, to).reverse()).replace('M', 'L')}Z`;
  const o = Math.round(N * open);
  const ink = mixHex(c, '#000000', 0.62);
  const end = pts[N];
  const dark = lit > 0 ? -1 : 1;
  const e = pts[0];
  return (
    <g strokeLinecap="round" strokeLinejoin="round">
      <circle cx={e.x} cy={e.y} r={w[0] / 2} fill={c} />
      <path d={area(1, -1)} fill={c} />
      <path d={area(dark, dark * 0.1)} fill="#000" opacity={0.2} />
      <path d={area(dark, dark * 0.55)} fill="#000" opacity={0.17} />
      <path d={area(-dark * 0.86, -dark * 0.42)} fill="#fff" opacity={0.05} />
      <path d={line(side(1, o))} stroke={ink} strokeWidth={0.5} fill="none" />
      <path d={line(side(-1, o))} stroke={ink} strokeWidth={0.5} fill="none" />
      {folds &&
        [0.62, 0.72, 0.8].map((t, i) => {
          const q = pts[Math.round(N * t)];
          const g = q.r * (0.9 - i * 0.18) * dark;
          return <path key={t} d={`M${q.x + q.nx * g} ${q.y + q.ny * g} q${-q.nx * g * 0.7 + q.ny * 1.4} ${-q.ny * g * 0.7 + 1.2} ${-q.nx * g * 1.1} ${-q.ny * g * 1.1 + 0.5}`} stroke="#000" strokeWidth={0.55} opacity={0.3} fill="none" />;
        })}
      {cuff && (
        <g transform={`translate(${end.x} ${end.y}) rotate(${(Math.atan2(-end.nx, end.ny) * 180) / Math.PI})`}>
          <rect x={-1.2} y={-end.r - 0.25} width={3.4} height={end.r * 2 + 0.5} rx={0.9} fill={cuff} stroke={ink} strokeWidth={0.3} />
          <rect x={-1.2} y={end.r * 0.15 * dark - (dark > 0 ? 0 : end.r)} width={3.4} height={end.r} fill="#000" opacity={0.16} />
        </g>
      )}
    </g>
  );
}

/** Un dedo (o el pulgar): cápsula con su luz, su sombra y su uña. */
function Finger({ x, y, len, w, rot, f, nail, dark }: { x: number; y: number; len: number; w: number; rot: number; f: Face; nail?: boolean; dark?: boolean }) {
  const base = dark ? mixHex(f.skin, f.shade, 0.45) : f.skin;
  return (
    <g transform={`translate(${x} ${y}) rotate(${rot})`}>
      <rect x={-w / 2 - 0.25} y={-w * 0.3} width={w + 0.5} height={len + w * 0.3 + 0.3} rx={w / 2 + 0.2} fill={mixHex(f.shade, '#2a120e', 0.45)} />
      <rect x={-w / 2} y={-w * 0.3} width={w} height={len + w * 0.3} rx={w / 2} fill={base} />
      <rect x={-w / 2 + 0.25} y={0} width={w * 0.32} height={len - w * 0.5} rx={w * 0.16} fill="#fff" opacity={0.2} />
      <path d={`M${-w * 0.32} ${len * 0.42} q${w * 0.32} ${0.5} ${w * 0.64} 0 M${-w * 0.28} ${len * 0.48} q${w * 0.28} ${0.4} ${w * 0.56} 0`} stroke={f.shade} strokeWidth={0.24} fill="none" opacity={0.8} />
      {nail && <path d={`M${-w * 0.27} ${len - w * 0.85} q0 ${w * 0.72} ${w * 0.27} ${w * 0.72} q${w * 0.27} 0 ${w * 0.27} ${-w * 0.72} q${-w * 0.27} ${-w * 0.2} ${-w * 0.54} 0 Z`} fill={mixHex(f.skin, '#ffffff', 0.38)} stroke={f.shade} strokeWidth={0.14} />}
    </g>
  );
}

/** La mano apoyada en la mesa, los dedos hacia nosotros. `s`: −1 la de la izquierda de la imagen. */
function FlatHand({ f, x, y, s, rot = 0 }: { f: Face; x: number; y: number; s: 1 | -1; rot?: number }) {
  return (
    <g transform={`translate(${x} ${y}) rotate(${rot}) scale(${s} 1)`}>
      <ellipse cx={1} cy={8.6} rx={9.5} ry={3} fill="#000" opacity={0.35} />
      <Finger x={-5.6} y={1.2} len={7.4} w={2.7} rot={52} f={f} dark />
      <path d="M-6.4 -4.4 C-7 -0.6 -6 3.4 -4.4 5 L5.6 4.4 C7.2 2.4 7.4 -1.6 6.2 -5 Z" fill={f.skin} />
      <path d="M-6.4 -4.4 C-7 -0.6 -6 3.4 -4.4 5 L-1.6 4.9 C-3.4 2 -4 -1.4 -3.8 -4.6 Z" fill={f.shade} opacity={0.45} />
      <path d="M-2.4 3 C-2 0.6 -1.6 -1.6 -1.4 -3.6 M0.5 2.8 C0.6 0.4 0.6 -1.8 0.5 -3.8 M3.3 2.6 C3 0.4 2.6 -1.6 2.2 -3.6" stroke={f.shade} strokeWidth={0.42} fill="none" opacity={0.55} />
      <Finger x={-3.6} y={4} len={8} w={2.5} rot={9} f={f} nail />
      <Finger x={-0.9} y={4.3} len={8.8} w={2.6} rot={2} f={f} nail />
      <Finger x={1.9} y={4.1} len={8.2} w={2.5} rot={-4} f={f} nail />
      <Finger x={4.5} y={3.5} len={6.6} w={2.2} rot={-12} f={f} nail />
      {[-3.6, -0.9, 1.9, 4.5].map((k, i) => (
        <ellipse key={k} cx={k} cy={3.9 - (i === 3 ? 0.5 : 0)} rx={1.05} ry={0.7} fill="#fff" opacity={0.16} />
      ))}
    </g>
  );
}

/** Las dos manos entrelazadas, vistas de frente. */
function Clasped({ f, x, y, tight }: { f: Face; x: number; y: number; tight?: boolean }) {
  const line = mixHex(f.shade, '#2a120e', 0.5);
  const kn = tight ? mixHex(f.skin, '#ffffff', 0.32) : f.skin;
  return (
    <g transform={`translate(${x} ${y})`}>
      <ellipse cx={0} cy={8.4} rx={13} ry={2.8} fill="#000" opacity={0.4} />
      {/* dorsos */}
      <path d="M-14 -3.6 C-10.6 -7 -5 -7.4 -0.4 -5.6 L-0.4 6.6 C-5 8.4 -10.6 7.4 -13.4 4.4 Z" fill={mixHex(f.skin, f.shade, 0.25)} stroke={line} strokeWidth={0.3} />
      <path d="M14 -3.6 C10.6 -7 5 -7.4 0.4 -5.6 L0.4 6.6 C5 8.4 10.6 7.4 13.4 4.4 Z" fill={f.skin} stroke={line} strokeWidth={0.3} />
      <path d="M-13 -2 C-10 -5 -6 -5.6 -2 -4.6" stroke="#fff" strokeWidth={0.9} opacity={0.2} fill="none" />
      <path d="M13 -2 C10 -5 6 -5.6 2 -4.6" stroke="#fff" strokeWidth={0.9} opacity={0.3} fill="none" />
      {/* dedos alternos, en abanico */}
      {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => {
        const left = i % 2 === 0;
        const yy = -3.7 + i * 1.32;
        const L = 8.6 - Math.abs(i - 3.5) * 0.34;
        return (
          <g key={i} transform={`translate(${left ? -5.6 : 5.6} ${yy}) scale(${left ? 1 : -1} 1) rotate(${(i - 3.5) * 2.4 + 5})`}>
            <rect x={-0.5} y={-1.12} width={L + 0.4} height={2.24} rx={1.12} fill={line} />
            <rect x={-0.6} y={-0.94} width={L} height={1.86} rx={0.93} fill={left ? mixHex(f.skin, f.shade, 0.22) : f.skin} />
            <rect x={0.4} y={-0.72} width={L - 2.6} height={0.5} rx={0.25} fill="#fff" opacity={0.26} />
            <ellipse cx={0.4} cy={-0.1} rx={1.1} ry={0.8} fill={kn} opacity={0.8} />
          </g>
        );
      })}
      {/* pulgares cruzados encima */}
      <Finger x={-6.4} y={-5} len={8} w={2.7} rot={-76} f={f} dark />
      <Finger x={6.2} y={-5.6} len={8.4} w={2.7} rot={74} f={f} nail />
    </g>
  );
}

/** Los que llevan chaqueta: puño de camisa y botones. */
const JACKETS = ['suit', 'uniform', 'police', 'evening', 'guard'];

/** Quien declara, en el sistema del retrato (x = 50 al centro); el borde de la mesa, en y = 134. */
function Body({ f, uid, pose, mood, live }: { f: Face; uid: string; pose: SitPose; mood: Mood; live: boolean }) {
  const c = torsoTone(f);
  const sw = (f.female ? 28 : 32) * f.build;
  const nw = f.female ? 5.6 : 7.2;
  // Hombros: encogidos con los nervios, caídos al cerrarse.
  const up = pose === 'tense' ? -1.6 : pose === 'cornered' ? -2.6 : pose === 'shut' ? 0.6 : 0;
  const L = 50 - sw;
  const R = 50 + sw;
  const jacket = JACKETS.includes(String(f.outfit));
  const torso = `M${L + 4} 142 C${L + 3} 124 ${L + 1} 110 ${L - 3.4} ${98 + up} C${L - 4.4} ${90 + up} ${L + 1} ${85.4 + up} ${50 - nw - 5} 78.5 Q50 81 ${50 + nw + 5} 78.5 C${R - 1} ${85.4 + up} ${R + 4.4} ${90 + up} ${R + 3.4} ${98 + up} C${R - 1} 110 ${R - 3} 124 ${R - 4} 142 Z`;
  const tilt = pose === 'cornered' ? 7 : pose === 'shut' ? -4 : 0;
  const drop = pose === 'cornered' ? 7 : pose === 'tense' ? 4.5 : 4;
  const head = { transform: `translateY(${drop}px) rotate(${tilt}deg)`, transformOrigin: '50px 74px' };
  const cy = f.chinY + drop;
  return (
    <g>
      <g className="ivr-head" style={head}>
        <HeadBack f={f} />
      </g>
      <g className="lf-chest">
        <path d={`M${50 - nw} 58 C${50 - nw} 66 ${50 - nw - 0.6} 74 ${50 - nw - 1.8} 80 L${50 + nw + 1.8} 80 C${50 + nw + 0.6} 74 ${50 + nw} 66 ${50 + nw} 58 Z`} fill={f.skin} />
        <path d={`M${50 - nw} 60 L${50 + nw} 60 L${50 + nw + 0.3} ${cy + 3.4} Q${50 - f.light * 2} ${cy + 7} ${50 - nw - 0.3} ${cy + 2} Z`} fill={mixHex(f.shade, '#2a120e', 0.35)} opacity={0.7} />
        <clipPath id={`${uid}-torso`}>
          <path d={torso} />
        </clipPath>
        <path d={torso} fill={c} />
        <path d={torso} fill={`url(#${uid}-tor)`} />
        <Outfit f={f} sw={sw} nw={nw} uid={uid} />
        <Folds f={f} sw={sw} nw={nw} />
        {/* La ropa sigue hasta la mesa: cierre, botones y arrugas. */}
        {jacket && <path d="M50.4 97 C50.8 112 50.4 126 50 142" stroke="#000" strokeWidth={0.7} opacity={0.5} fill="none" />}
        <path d="M50.4 108 C52 118 57 126 62 132 M49.6 113 C46 122 42 127 37 131 M50 119 C55 126 60 130 66 133" stroke="#000" strokeWidth={0.9} opacity={0.2} fill="none" strokeLinecap="round" />
        {jacket &&
          [103, 114].map((y) => (
            <g key={y}>
              <circle cx={52.4} cy={y} r={1.15} fill="#0b0b0c" />
              <circle cx={52.1} cy={y - 0.3} r={0.3} fill="#fff" opacity={0.4} />
            </g>
          ))}
        {/* Del hombro al codo; el hombro no lleva contorno, que es el mismo de la chaqueta. */}
        <g key={pose} className="ivr-arm">
          <Limb c={c} lit={-1} w={[14.6, 11.6]} open={0.34} folds={pose !== 'shut'} p={pose === 'shut' ? [[L + 4, 94 + up], [L - 1, 103], [L - 4, 112], [L - 1, 122]] : [[L + 4, 94 + up], [L - 1, 106], [L - 5, 118], [L - 4, 131]]} />
          <Limb c={c} lit={1} w={[14.6, 11.6]} open={0.34} folds={pose !== 'shut'} p={pose === 'shut' ? [[R - 4, 94 + up], [R + 1, 103], [R + 4, 112], [R + 1, 122]] : [[R - 4, 94 + up], [R + 1, 106], [R + 5, 118], [R + 4, 131]]} />
        </g>
      </g>
      <g className="ivr-head" style={head}>
        <g className="lf-breathe">
          <g className="lf-sway">
            <g className="lf-nod">
              <Head f={f} uid={uid} mood={mood} pose={f.pose} live={live} />
              <Hat f={f} />
            </g>
          </g>
        </g>
      </g>
    </g>
  );
}

/** Del codo a las manos, por encima de la mesa. */
const Arms = memo(function Arms({ f: face, pose }: { f: Face; pose: SitPose }) {
  // Las manos están en el cerco de la lámpara: algo más claras, para que casen con la cara.
  const f: Face = { ...face, skin: mixHex(face.skin, '#fff1dc', 0.2), shade: mixHex(face.shade, face.skin, 0.4) };
  const c = torsoTone(face);
  const sw = (f.female ? 28 : 32) * f.build;
  const L = 50 - sw;
  const R = 50 + sw;
  const cuff = f.outfit === 'suit' || f.outfit === 'evening' ? '#e9e3d6' : mixHex(c, '#000000', 0.3);
  const ink = mixHex(f.shade, '#2a120e', 0.5);
  const w: [number, number] = [11.6, 7.8];
  const open = 0.3;
  switch (pose) {
    case 'calm':
      return (
        <g>
          <path d={`M${L - 8} 140 Q50 166 ${R + 8} 140 L${R} 152 Q50 164 ${L} 152 Z`} fill="#000" opacity={0.3} />
          <Limb c={c} lit={-1} w={w} open={open} cuff={cuff} p={[[L - 4, 131], [L - 2, 142], [L + 8, 147], [33.5, 147.4]]} />
          <Limb c={c} lit={1} w={w} open={open} cuff={cuff} p={[[R + 4, 131], [R + 2, 142], [R - 8, 147], [66.5, 147.4]]} />
          <Clasped f={f} x={50} y={147} />
        </g>
      );
    case 'tense':
      return (
        <g>
          <path d={`M${L - 8} 140 Q30 162 42 150 Q56 164 ${R + 8} 140 L${R} 153 Q50 160 ${L} 153 Z`} fill="#000" opacity={0.28} />
          <Limb c={c} lit={-1} w={w} open={open} cuff={cuff} p={[[L - 4, 131], [L - 3, 142], [L + 3, 146], [28, 146.6]]} />
          <Limb c={c} lit={1} w={w} open={open} cuff={cuff} p={[[R + 4, 131], [R + 3, 143], [R - 4, 149], [70, 149.4]]} />
          <g className="ivr-tap">
            <FlatHand f={f} x={36} y={149} s={-1} rot={-14} />
          </g>
          <FlatHand f={f} x={62} y={151} s={1} rot={12} />
        </g>
      );
    case 'cornered':
      // El codo en la mesa y la mano en la sien; la otra, en un puño.
      return (
        <g>
          <path d={`M${L - 8} 140 Q30 160 46 151 L46 155 Q28 162 ${L} 153 Z`} fill="#000" opacity={0.28} />
          <ellipse cx={R + 5} cy={141} rx={9} ry={3} fill="#000" opacity={0.35} />
          <Limb c={c} lit={-1} w={w} open={open} cuff={cuff} p={[[L - 4, 131], [L - 2, 143], [L + 4, 148], [29, 148.4]]} />
          <g transform="translate(38 148)">
            <path d="M-7.6 -4.6 C-3 -7.4 4 -7 7 -3.6 C8.8 -1 8.4 4 6.4 6 C2 8 -4 7.8 -7.4 5.4 Z" fill={f.skin} stroke={ink} strokeWidth={0.3} />
            {[0, 1, 2, 3].map((i) => (
              <Finger key={i} x={-4.4 + i * 3.1} y={-1.4 + (i === 0 || i === 3 ? 0.5 : 0)} len={7} w={2.9} rot={4 - i * 3} f={f} />
            ))}
            {[0, 1, 2, 3].map((i) => (
              <ellipse key={i} cx={-4.4 + i * 3.1} cy={-2} rx={1.2} ry={0.9} fill={mixHex(f.skin, '#ffffff', 0.4)} opacity={0.85} />
            ))}
            <Finger x={8.2} y={1.6} len={8.6} w={2.8} rot={76} f={f} nail />
          </g>
          <Limb c={c} lit={1} w={[12.4, 7.8]} open={0.12} cuff={cuff} p={[[R + 4, 136], [R + 1, 122], [R - 5, 104], [R - 11, 88]]} />
          <g transform={`translate(${R - 14} 79.5) rotate(-24)`}>
            <path d="M-4.6 6 C-6.6 1 -6 -6 -4 -8.6 L5 -8.8 C7 -5 6.6 2 4.8 6.4 Z" fill={f.skin} stroke={ink} strokeWidth={0.3} />
            <path d="M-2.4 -7 C-2.2 -4 -1.8 -2 -1 1 M0.6 -7.4 C0.6 -4.4 0.6 -2 0.8 1 M3.4 -7 C3.2 -4.4 2.8 -2 2.4 1" stroke={f.shade} strokeWidth={0.4} fill="none" opacity={0.6} />
            <Finger x={-3.6} y={-7} len={10.6} w={2.6} rot={164} f={f} />
            <Finger x={-1} y={-7.6} len={12} w={2.7} rot={172} f={f} />
            <Finger x={1.8} y={-7.6} len={11.4} w={2.6} rot={180} f={f} />
            <Finger x={4.2} y={-6.8} len={9.4} w={2.3} rot={190} f={f} />
            <Finger x={-4.6} y={0} len={9.6} w={2.9} rot={140} f={f} dark />
          </g>
        </g>
      );
    case 'shut':
      return (
        <g>
          <path d={`M${L + 4} 126 Q50 140 ${R - 4} 126 L${R - 6} 132 Q50 138 ${L + 6} 132 Z`} fill="#000" opacity={0.3} />
          <Limb c={c} lit={-1} w={[11.8, 8.8]} open={0.24} cuff={cuff} p={[[L - 1, 122], [L + 14, 129], [58, 121], [R - 8, 111]]} />
          <g transform={`translate(${R - 4} 108.4) rotate(66)`}>
            <path d="M-4.6 -3 C-2 -5 3 -5 5 -2.6 L5 4 L-4.6 4 Z" fill={f.skin} stroke={ink} strokeWidth={0.3} />
          </g>
          <Limb c={c} lit={1} w={[11.8, 8.8]} open={0.24} cuff={cuff} p={[[R + 1, 122], [R - 14, 131], [42, 125], [L + 8, 114]]} />
          <g transform={`translate(${L + 3.4} 111.5) rotate(-62)`}>
            <path d="M-5 -4 C-2 -6 3 -6 5 -3.6 L5.4 3 L-5 3 Z" fill={f.skin} stroke={ink} strokeWidth={0.3} />
            {[0, 1, 2, 3].map((i) => (
              <Finger key={i} x={-3.8 + i * 2.6} y={-3} len={6.6} w={2.4} rot={176 + i * 3} f={f} />
            ))}
          </g>
        </g>
      );
  }
});

function Defs({ uid }: { uid: string }) {
  return (
      <defs>
        <linearGradient id={`${uid}-wall`} x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor="#2b3a38" /><stop offset=".55" stopColor="#5d6f67" /><stop offset="1" stopColor="#46554f" /></linearGradient>
        <linearGradient id={`${uid}-dado`} x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor="#30423c" /><stop offset="1" stopColor="#18221f" /></linearGradient>
        <linearGradient id={`${uid}-mir`} x1="0" x2="1" y1="0" y2="1"><stop offset="0" stopColor="#1a2629" /><stop offset=".5" stopColor="#0c1315" /><stop offset="1" stopColor="#1d2a2c" /></linearGradient>
        <linearGradient id={`${uid}-table`} x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor="#8d9896" /><stop offset=".35" stopColor="#6b7573" /><stop offset="1" stopColor="#2b3130" /></linearGradient>
        <linearGradient id={`${uid}-tor`} x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor="#fff" stopOpacity=".07" /><stop offset=".45" stopColor="#000" stopOpacity=".05" /><stop offset="1" stopColor="#000" stopOpacity=".62" /></linearGradient>
        <linearGradient id={`${uid}-cone`} x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor="#ffeec2" stopOpacity=".62" /><stop offset=".55" stopColor="#ffe6b0" stopOpacity=".13" /><stop offset="1" stopColor="#ffe6b0" stopOpacity="0" /></linearGradient>
        <radialGradient id={`${uid}-pool`} cx="50%" cy="50%" r="50%"><stop offset="0" stopColor="#fff2d0" stopOpacity=".62" /><stop offset=".6" stopColor="#ffe7b5" stopOpacity=".2" /><stop offset="1" stopColor="#ffe7b5" stopOpacity="0" /></radialGradient>
        <radialGradient id={`${uid}-dark`} cx="50%" cy="46%" r="66%"><stop offset=".3" stopColor="#020507" stopOpacity="0" /><stop offset=".75" stopColor="#020507" stopOpacity=".62" /><stop offset="1" stopColor="#020507" stopOpacity=".94" /></radialGradient>
        <filter id={`${uid}-b8`} x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="8" /></filter>
        <filter id={`${uid}-b22`} x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="22" /></filter>
        <filter id={`${uid}-grit`} x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency=".012 .03" numOctaves="4" seed="4" /><feColorMatrix values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 2.2 -1.05" /></filter>
        <filter id={`${uid}-gr`} x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency=".8" numOctaves="2" seed="9" /><feColorMatrix type="saturate" values="0" /></filter>
      </defs>
  );
}

/** Pared, espejo (o la rejilla, si se mira desde detrás de él), puerta, reloj y la silla. */
const Back = memo(function Back({ uid, glass, room }: { uid: string; glass: boolean; room: string }) {
  return (
    <>
      <Defs uid={uid} />
      {/* pared, zócalo pintado y desconchones */}
      <rect x="-300" width="2300" height="900" fill={`url(#${uid}-wall)`} />
      <rect x="-300" width="2300" height="560" filter={`url(#${uid}-grit)`} opacity=".22" />
      <rect x="-300" y="548" width="2300" height="352" fill={`url(#${uid}-dado)`} />
      <rect x="-300" y="538" width="2300" height="12" fill="#1c2724" /><rect x="-300" y="538" width="2300" height="3" fill="#8aa097" opacity=".35" />
      {glass ? (
        <g>
          <rect x="196" y="120" width="250" height="128" rx="4" fill="#0d1312" />
          {Array.from({ length: 7 }, (_, i) => (
            <rect key={i} x="204" y={127 + i * 17} width="234" height="10" fill="#53635d" opacity=".8" />
          ))}
          {/* tablón de corcho con papeles */}
          <rect x="150" y="300" width="342" height="196" fill="#2a1d12" /><rect x="160" y="310" width="322" height="176" fill="#7b5a37" />
          <rect x="182" y="330" width="86" height="112" fill="#ddd6c4" transform="rotate(-3 225 386)" /><rect x="292" y="326" width="74" height="60" fill="#c9c2ae" transform="rotate(2 330 356)" /><rect x="288" y="402" width="92" height="68" fill="#e4ddcb" transform="rotate(-1 330 436)" /><rect x="396" y="334" width="68" height="96" fill="#cfd6d4" transform="rotate(4 430 382)" />
        </g>
      ) : (
      <g>
        <rect x="118" y="150" width="430" height="270" fill="#0a0d0e" rx="4" />
        <rect x="130" y="162" width="406" height="246" fill={`url(#${uid}-mir)`} />
        <clipPath id={`${uid}-mc`}><rect x="130" y="162" width="406" height="246" /></clipPath>
        <g clipPath={`url(#${uid}-mc)`}>
          <ellipse cx="352" cy="176" rx="46" ry="11" fill="#ffe9b4" opacity=".75" filter={`url(#${uid}-b8)`} />
          <path d="M338 176 L250 420 L460 420 L366 176 Z" fill="#ffe9b4" opacity=".09" />
          <path d="M226 420 C228 356 262 338 292 332 C282 300 288 262 320 260 C352 262 358 300 348 332 C378 338 410 356 414 420 Z" fill="#05090a" />
          <path d="M349 300 C352 318 350 326 348 332 C378 338 410 356 414 420" stroke="#ffe9b4" strokeWidth="3" opacity=".35" fill="none" />
          <path d="M130 330 L300 162 L350 162 L130 392 Z M420 408 L536 286 L536 316 L450 408 Z" fill="#cfe6ea" opacity=".07" />
        </g>
        <rect x="118" y="150" width="430" height="270" fill="none" stroke="#4e5b58" strokeWidth="7" /><rect x="114" y="146" width="438" height="278" fill="none" stroke="#000" strokeOpacity=".5" strokeWidth="2" />
      </g>
      )}
      {/* puerta con ventanilla y rótulo */}
      <g>
        <rect x="1190" y="96" width="262" height="640" fill="#1b2421" /><rect x="1204" y="110" width="234" height="626" fill="#40514b" />
        <path d="M1204 110 h234 v12 h-222 v614 h-12 Z" fill="#fff" opacity=".07" />
        <rect x="1270" y="176" width="104" height="130" fill="#0c1112" /><rect x="1278" y="184" width="88" height="114" fill="#8fa9a3" opacity=".42" />
        <path d={Array.from({ length: 7 }, (_, i) => `M${1278 + i * 14.6} 184 v114 M1278 ${190 + i * 17} h88`).join(' ')} stroke="#0c1112" strokeWidth="1.6" opacity=".7" />
        <rect x="1216" y="430" width="16" height="64" rx="5" fill="#a8b2ae" /><rect x="1216" y="436" width="46" height="11" rx="5.5" fill="#c9d2ce" />
        <rect x="1262" y="132" width="120" height="30" rx="2" fill="#d8d3c2" /><text x="1322" y="155" textAnchor="middle" fontFamily="Bebas Neue, sans-serif" fontSize="25" letterSpacing="2" fill="#1a1a1a">{room}</text>
      </g>
      {/* reloj y cámara */}
      <g transform="translate(1080 190)"><circle r="44" fill="#0f1414" /><circle r="38" fill="#d9d5c8" />{Array.from({ length: 12 }, (_, i) => <rect key={i} x="-1.4" y="-35" width="2.8" height={i % 3 ? 5 : 9} fill="#222" transform={`rotate(${i * 30})`} />)}<rect x="-2.4" y="-20" width="4.8" height="22" rx="2" fill="#111" transform="rotate(81)" /><rect x="-1.6" y="-30" width="3.2" height="33" rx="1.6" fill="#111" transform="rotate(246)" /><path d="M0 8 V-31" stroke="#b3261e" strokeWidth="1.4" transform="rotate(42)" /><circle r="3.4" fill="#111" /><path d="M-30 -20 A36 36 0 0 1 20 -31" stroke="#fff" strokeWidth="5" opacity=".35" fill="none" /></g>
      {/* sombra del sospechoso en la pared */}
      <path d="M560 760 C566 520 640 470 716 452 C690 350 700 236 812 230 C926 236 934 350 906 452 C985 470 1056 520 1066 760 Z" fill="#000" opacity=".42" filter={`url(#${uid}-b22)`} transform="translate(30 6)" />
      {/* respaldo de la silla */}
      <path d="M600 720 V520 Q600 488 632 488 H968 Q1000 488 1000 520 V720" fill="none" stroke="#0d1110" strokeWidth="20" /><path d="M606 700 V522 Q606 496 634 496 H760" fill="none" stroke="#a7b5b0" strokeOpacity=".35" strokeWidth="3" />
    </>
  );
});

/** La mesa y lo que hay encima: el expediente y la grabadora (o, antes de que las hubiera, el cuaderno del escribiente). */
const Table = memo(function Table({ uid, old }: { uid: string; old: boolean }) {
  return (
    <>
      <Defs uid={uid} />
      {/* mesa */}
      <path d="M150 704 H1450 L1720 900 H-120 Z" fill={`url(#${uid}-table)`} />
      <path d="M150 704 H1450" stroke="#dfe8e4" strokeOpacity=".5" strokeWidth="3" />
      <ellipse cx="800" cy="796" rx="560" ry="118" fill={`url(#${uid}-pool)`} />
      <path d={`M560 704 C600 760 700 790 800 792 C900 790 1000 760 1040 704 Z`} fill="#000" opacity=".34" filter={`url(#${uid}-b8)`} />
      <path d="M300 760 q40 14 90 6 M1180 846 l120 -20 M420 870 l66 -30 M1090 742 q30 8 74 2" stroke="#e8efec" strokeOpacity=".16" strokeWidth="1.6" fill="none" />
      {/* expediente abierto */}
      <g transform="translate(250 772) skewX(-24)">
        <path d="M6 10 h330 v96 h-330 Z" fill="#000" opacity=".4" filter={`url(#${uid}-b8)`} />
        <path d="M0 0 h322 v92 h-322 Z" fill="#c9a662" /><path d="M10 6 h146 v80 h-146 Z" fill="#f0ead9" /><path d="M166 6 h146 v80 h-146 Z" fill="#e6dfcb" />
        {Array.from({ length: 9 }, (_, i) => <rect key={i} x="176" y={14 + i * 7.6} width={i % 4 === 3 ? 70 : 124} height="2.6" fill="#4a463c" opacity=".6" />)}
        <rect x="22" y="13" width="54" height="66" fill="#fff" /><rect x="26" y="17" width="46" height="50" fill="#5a6468" /><path d="M32 67 q2 -20 17 -21 q15 1 17 21 Z M49 46 a9 10 0 1 1 .1 0" fill="#22292b" />
        <rect x="86" y="13" width="54" height="66" fill="#fff" /><rect x="90" y="17" width="46" height="50" fill="#3b4144" /><path d="M96 58 l30 -26 l6 7 l-28 24 Z" fill="#c9cfd1" />
      </g>
      {old ? (
        <g transform="translate(1068 762)">
          <path d="M0 14 L232 14 L262 100 L-14 100 Z" fill="#000" opacity=".4" filter={`url(#${uid}-b8)`} />
          <path d="M8 0 H224 L246 84 H-12 Z" fill="#3a2417" /><path d="M20 4 H112 L112 78 H2 Z" fill="#efe6cf" /><path d="M118 4 H212 L230 78 H118 Z" fill="#e6dcc2" />
          {Array.from({ length: 7 }, (_, i) => (
            <path key={i} d={`M${20 - i * 2} ${14 + i * 9} q16 -4 34 0 t${40 + i} 0 M126 ${14 + i * 9} q16 -4 34 0 t${38 + i * 2} 0`} stroke="#26313f" strokeWidth="1.5" opacity=".65" fill="none" />
          ))}
          <path d="M150 74 L236 -22" stroke="#1a1a1a" strokeWidth="6" strokeLinecap="round" /><path d="M150 74 l6 -7 l3 4 z" fill="#c9a662" />
          <ellipse cx="286" cy="58" rx="27" ry="9" fill="#0b0f12" /><path d="M262 26 h48 v32 q-24 12 -48 0 Z" fill="#1c2730" /><ellipse cx="286" cy="26" rx="24" ry="7" fill="#0a0c10" stroke="#8fa2ad" strokeOpacity=".5" strokeWidth="2" />
        </g>
      ) : (
        <>
      {/* grabadora de casete */}
      <g transform="translate(1068 756)">
        <path d="M6 16 L260 16 L292 104 L-10 104 Z" fill="#000" opacity=".45" filter={`url(#${uid}-b8)`} />
        <path d="M14 0 H236 L262 74 H-6 Z" fill="#2a2f31" /><path d="M-6 74 H262 V96 H-6 Z" fill="#14181a" /><path d="M14 0 H236 L238 5 H13 Z" fill="#8f9a9c" opacity=".6" />
        <path d="M44 10 H176 L188 50 H34 Z" fill="#0e1213" />
        {[78, 140].map((x) => (<g key={x} transform={`translate(${x} 30) scale(1 .52)`}><circle r="24" fill="#5a3a22" /><circle r="11" fill="#d9d5c8" /><g className="ivr-reel">{[0, 60, 120].map((r) => <rect key={r} x="-2" y="-9" width="4" height="18" fill="#222" transform={`rotate(${r})`} />)}</g></g>))}
        <circle cx="212" cy="18" r="6" fill="#ff3b30" className="ivr-led" /><circle cx="212" cy="18" r="15" fill="#ff3b30" opacity=".28" filter={`url(#${uid}-b8)`} />
        {Array.from({ length: 5 }, (_, i) => <rect key={i} x={14 + i * 38} y="79" width="31" height="11" rx="2" fill={i === 1 ? '#b3261e' : '#c6cbcb'} />)}
      </g>
        </>
      )}
    </>
  );
});

/** Lo que va por delante: el vaso (baja con los nervios), la lámpara con su cono y la penumbra. */
const Front = memo(function Front({ uid, hot, glass }: { uid: string; hot: number; glass: boolean }) {
  return (
    <>
      <Defs uid={uid} />
      {/* vaso de agua: baja con los nervios */}
      <g transform="translate(1010 748)">
        <ellipse cx="4" cy="66" rx="34" ry="9" fill="#000" opacity=".4" /><path d="M-22 -14 L-17 62 Q0 70 17 62 L22 -14 Z" fill="#dff0f2" opacity=".2" />
        <path d={`M${-20 + hot * 2} ${14 + hot * 26} L-17 62 Q0 70 17 62 L${20 - hot * 2} ${14 + hot * 26} Z`} fill="#bfe0e6" opacity=".42" /><ellipse cx="0" cy={14 + hot * 26} rx={19.6 - hot * 1.6} ry="4.4" fill="#eafcff" opacity=".5" />
        <ellipse cx="0" cy="-14" rx="22" ry="5.4" fill="none" stroke="#f3ffff" strokeOpacity=".75" strokeWidth="1.8" /><path d="M-15 -4 L-12 54" stroke="#fff" strokeWidth="3.4" opacity=".5" />
      </g>
      {/* lámpara y su cono */}
      <path d="M746 100 L330 900 H1270 L854 100 Z" fill={`url(#${uid}-cone)`} filter={`url(#${uid}-b22)`} opacity=".85" />
      <path d="M800 -10 V40" stroke="#0a0c0c" strokeWidth="6" />
      <path d="M772 34 H828 L896 104 H704 Z" fill="#26433a" /><path d="M772 34 H790 L742 104 H704 Z" fill="#fff" opacity=".13" /><path d="M828 34 L896 104 H860 L812 34 Z" fill="#000" opacity=".3" />
      <ellipse cx="800" cy="104" rx="96" ry="13" fill="#fff3cf" /><ellipse cx="800" cy="106" rx="150" ry="34" fill="#ffe9b4" opacity=".5" filter={`url(#${uid}-b22)`} />
      <rect x="-300" width="2300" height="900" fill={`url(#${uid}-dark)`} />
      {glass && (
        <>
          {/* quien pregunta, de espaldas y a contraluz */}
          <path d="M250 910 C262 800 330 742 414 722 C392 668 398 590 462 580 C530 588 538 668 514 722 C590 742 640 800 650 910 Z" fill="#040708" transform="translate(-40 0)" />
          <path d="M474 722 C550 742 600 800 610 910" stroke="#ffe9b4" strokeWidth="4" opacity=".28" fill="none" />
          {/* los reflejos del cristal */}
          <path d="M260 0 H470 L170 900 H-40 Z M560 0 H610 L310 900 H260 Z M1500 0 H1760 L1460 900 H1200 Z" fill="#dff1f4" opacity=".028" />
        </>
      )}
    </>
  );
});

const K: Record<SitPose, number> = { calm: 4.7, tense: 4.95, cornered: 4.9, shut: 4.6 };

/**
 * La sala con quien declara dentro. `nerves` manda en la postura, la cara y la luz. Lo que se ponga dentro (`children`)
 * va por encima: rótulos, medidor, lo que se dice.
 */
export function IvRoom({ caseId, suspect, nerves, pose = sitPose(nerves), mood = ivMood(nerves), tells, view, room, children }: { caseId: string; suspect: Person; nerves: number; pose?: SitPose; mood?: Mood; tells?: boolean; view: 'phone' | 'tv'; room: string; children?: ReactNode }) {
  const uid = useId().replace(/[^a-zA-Z0-9-]/g, '');
  const f = faceOf(suspect);
  const svg = useRef<SVGSVGElement>(null);
  const live: LiveSpec = { nerves, seed: suspect.name, tells };
  useLiveFace(svg, live, mood === 'angry');
  const look = liveLook(nerves);
  const vars = { '--breath': `${look.breath}s`, '--sway': look.sway, '--sweat': look.sweat, '--flush': look.flush } as CSSProperties;
  const glass = view === 'tv';
  const at = `translate(${800 - 50 * K[pose]} ${704 - 134 * K[pose]}) scale(${K[pose]})`;
  // En el móvil, de la coronilla a las manos; en la tele, la sala entera, con sitio a la derecha para lo que se dice.
  const box = { viewBox: glass ? '250 178 1700 676' : '424 188 752 640', preserveAspectRatio: 'xMidYMid slice' } as const;
  const hot = Math.round(Math.max(0, (nerves - 40) / 60) * 10) / 10;
  return (
    <div className={`ivr ivr-${view} ${pose}`} data-pose={pose} role="img" aria-label={suspect.name} style={{ '--hot': hot } as CSSProperties}>
      <svg {...box} aria-hidden>
        <Back uid={`${uid}a`} glass={glass} room={room} />
      </svg>
      <svg {...box} aria-hidden ref={svg} className="live-face" style={vars}>
        <Defs uid={`${uid}b`} />
        <g transform={at}>
          <Body f={f} uid={`${uid}b`} pose={pose} mood={mood} live />
        </g>
      </svg>
      <svg {...box} aria-hidden>
        <Table uid={`${uid}c`} old={eraOf(caseId) === 'old'} />
      </svg>
      <svg {...box} aria-hidden key={pose} className="ivr-arms">
        <g transform={at}>
          <Arms f={f} pose={pose} />
        </g>
      </svg>
      <svg {...box} aria-hidden className="ivr-front">
        <Front uid={`${uid}d`} hot={hot} glass={glass} />
      </svg>
      <span className="ivr-heat" aria-hidden />
      {children}
    </div>
  );
}
